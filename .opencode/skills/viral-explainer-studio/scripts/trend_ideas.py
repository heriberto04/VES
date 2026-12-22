"""Fetch public audience-interest signals and turn them into explainer briefs."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import json
import os
import re
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
import xml.etree.ElementTree as ET


TRENDS = 'Google Trending Now'
YOUTUBE = 'YouTube popular-video chart'
EVERGREEN = 'Evergreen topic'
TRENDS_URL = 'https://trends.google.com/trending/rss'
YOUTUBE_API = 'https://www.googleapis.com/youtube/v3/videos'
TRENDS_NS = '{https://trends.google.com/trending/rss}'
MAX_BYTES = 2_000_000
ENGLISH_MARKETS = ('US','CA','GB','AU')
SPORTS_SOURCES = re.compile(r'\b(espn|nba|nfl|mlb|nhl|ncaa|sportsnet|sky sports|fox sports|the athletic|bleacher report)\b',re.I)
TOPIC_PATTERNS = {
    'Sports': r'\b(vs\.?|versus|basketball|football|baseball|cricket|tennis|formula 1|ferrari|playoffs|coach|olympics|pdc|nba|nfl|nhl|mlb|fc)\b',
    'Science & nature': r'\b(nasa|space|moon|wildlife|bears?|ocean|climate|hurricane|storm|volcano|earthquake|astronom\w+|animal\w*|weather|biology)\b',
    'Technology': r'\b(artificial intelligence|ai|chip\w*|app|software|robot\w*|internet|apple|google|microsoft|openai|meta|nvidia|iphone)\b',
    'Money & business': r'\b(trade|tariff\w*|inflation|stock\w*|market\w*|mortgage|tax\w*|bank\w*|econom\w*|interest rates?|prices?|jobs)\b',
    'Entertainment': r'\b(movie\w*|film\w*|netflix|concert\w*|music|album|actor|actress|cast|trailer|hollywood|tv|season|series|celebrity)\b',
    'Health & food': r'\b(vaccine\w*|disease\w*|health|nutrition|sleep|food|diet|recipe\w*|exercise|recall)\b',
}

# These are sourced curiosity prompts, not trend claims. Topic variety should
# survive a narrow daily feed or a failed request.
EVERGREEN_IDEAS = (
    ('Science & nature','Why most coasts get two high tides per day','https://oceanservice.noaa.gov/facts/tides.html'),
    ('Technology','Why GPS satellites need clocks corrected for relativity','https://gssc.esa.int/navipedia/index.php/Relativistic_Clock_Correction'),
    ('Money & business','Why falling inflation does not mean prices are falling','https://www.bankofengland.co.uk/explainers/what-is-inflation'),
    ('Health & food','What pasteurization changes about milk','https://www.fda.gov/food/buy-store-serve-safe-food/raw-milk-misconceptions-and-danger-raw-milk-consumption'),
    ('History & culture','Why the Gregorian calendar skips some leap years','https://aa.usno.navy.mil/faq/leap_years'),
    ('Engineering','How an airplane wing generates lift','https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/what-is-lift/'),
    ('Science & nature','Why the sky turns red at sunset','https://spaceplace.nasa.gov/blue-sky/en/'),
    ('Technology','How a QR code can still scan when part of it is damaged','https://www.qrcode.com/en/about/error_correction.html'),
    ('Money & business','Why a small difference in fees can change savings over time','https://www.investor.gov/introduction-investing/getting-started/understanding-fees'),
    ('History & culture','Why different maps make countries look different sizes','https://proj.org/en/stable/operations/projections/index.html'),
    ('Science & nature','Why astronauts feel weightless even though gravity still pulls them','https://www.nasa.gov/learning-resources/for-kids-and-students/what-is-microgravity-2/'),
    ('Engineering','How a refrigerator moves heat out of a cold box','https://openstax.org/books/university-physics-volume-2/pages/4-3-refrigerators-and-heat-pumps'),
)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch(url, headers=None):
    request = Request(url, headers={'User-Agent':'ViralExplainerStudio/1.0', **(headers or {})})
    with build_opener(NoRedirect()).open(request,timeout=6) as response:
        data = response.read(MAX_BYTES+1)
    if len(data)>MAX_BYTES:
        raise ValueError('Research response exceeds the size limit')
    return data


def clean(value, length):
    return ' '.join(value.split())[:length] if isinstance(value,str) else ''


def fresh(date, now, days):
    return date.tzinfo is not None and now-timedelta(days=days) <= date <= now+timedelta(hours=2)


def category_for(title, publisher=''):
    if SPORTS_SOURCES.search(publisher):
        return 'Sports'
    return next((category for category,pattern in TOPIC_PATTERNS.items()
                 if re.search(pattern,title,re.I)), 'News & culture')


def google_signals(region, now):
    url = f'{TRENDS_URL}?{urlencode({"geo":region})}'
    root = ET.fromstring(fetch(url))
    rows = []
    for item in root.findall('./channel/item'):
        term = clean(item.findtext('title'),120)
        traffic = clean(item.findtext(f'{TRENDS_NS}approx_traffic'),18)
        try:
            date = parsedate_to_datetime(item.findtext('pubDate',''))
        except (TypeError,ValueError,OverflowError):
            continue
        if not term or not fresh(date,now,3):
            continue
        count = traffic.replace(',','').removesuffix('+')
        metric = f'{traffic} estimated searches' if re.fullmatch(r'[\d,]+\+?',traffic) else 'Recent search spike'
        publishers = ' '.join(
            entry.text or '' for entry in item.findall(f'{TRENDS_NS}news_item/{TRENDS_NS}news_item_source'))
        rows.append((int(count) if count.isascii() and count.isdigit() else 0,date,
                     {'source':TRENDS,'title':term,'url':url,'date':date.isoformat(),'metric':metric,
                      'region':region,'category':category_for(term,publishers)}))
    return [row[2] for row in sorted(rows,key=lambda row:(row[0],row[1]),reverse=True)]


def youtube_signals(region, now, key):
    query = urlencode({'part':'snippet,statistics','chart':'mostPopular','regionCode':region,'maxResults':30})
    data = json.loads(fetch(f'{YOUTUBE_API}?{query}',{'X-Goog-Api-Key':key}))
    rows = []
    for item in data['items']:
        if not isinstance(item,dict):
            continue
        identifier = item.get('id')
        snippet = item.get('snippet')
        if not isinstance(identifier,str) or not re.fullmatch(r'[\w-]{11}',identifier,re.ASCII) or not isinstance(snippet,dict):
            continue
        title = clean(snippet.get('title'),150)
        date_text = clean(snippet.get('publishedAt'),36)
        try:
            date = datetime.fromisoformat(date_text.replace('Z','+00:00'))
        except ValueError:
            continue
        if not title or not fresh(date,now,7):
            continue
        stats = item.get('statistics') or {}
        views = stats.get('viewCount','') if isinstance(stats,dict) else ''
        metric = f'{int(views):,} total views' if isinstance(views,str) and re.fullmatch(r'[0-9]{1,15}',views) else 'On the regional popular chart'
        categories = {'1':'Entertainment','10':'Entertainment','17':'Sports','20':'Gaming','28':'Technology'}
        category = categories.get(str(snippet.get('categoryId')),category_for(title))
        rows.append({'source':YOUTUBE,'title':title,'url':f'https://www.youtube.com/watch?v={identifier}',
                     'date':date.isoformat(),'metric':metric,'region':region,'category':category})
    return rows


def topic_key(title):
    sides = re.split(r'\s+v(?:s\.?|ersus)\s+',title.casefold())
    return ' vs '.join(sorted(' '.join(re.findall(r'\w+',side)) for side in sides))


def suggestion(row, fmt):
    title = row['title']
    if row['source']==YOUTUBE:
        topic = (f'Explain the subject behind this popular YouTube video: “{title}”. '
                 'Find a factual angle of your own; use the video only as a demand signal.')
    elif row['source']==TRENDS:
        topic = f'Explain the story behind the trending search “{title}”. Verify why people are searching for it.'
    else:
        topic = f'Create an evergreen explainer: {title}. Use the linked reference to check the core explanation.'
    if fmt=='short-form':
        topic += ' Open with one surprising verified detail and resolve it in a single Short.'
    else:
        topic += ' Build a YouTube explainer around how it works, why it matters, and a concrete example.'
    return {'id':topic_key(title),'topic':topic,'category':row['category'],'evidence':row}


def interleave(groups):
    for index in range(max(map(len,groups),default=0)):
        for rows in groups:
            if index < len(rows):
                yield rows[index]


def discover(fmt):
    region = os.environ.get('VES_TRENDS_REGION','US').upper()
    if not re.fullmatch(r'[A-Z]{2}',region):
        raise ValueError('VES_TRENDS_REGION must be a two-letter country code')
    now = datetime.now(timezone.utc)
    key = os.environ.get('VES_YOUTUBE_API_KEY')
    markets = tuple(dict.fromkeys((region,*ENGLISH_MARKETS)))
    with ThreadPoolExecutor(max_workers=len(markets)+bool(key)) as workers:
        pending = {f'{TRENDS} ({market})':workers.submit(google_signals,market,now) for market in markets}
        if key:
            pending[YOUTUBE] = workers.submit(youtube_signals,region,now,key)
        results = []
        unavailable = []
        for source,future in pending.items():
            try:
                rows = future.result()
            except (OSError,ValueError,ET.ParseError,KeyError,TypeError):
                rows = []
            if rows:
                results.append(rows)
            else:
                unavailable.append(source)
    evergreen = [
        {'source':EVERGREEN,'title':title,'url':url,'metric':'Sourced topic, not a trend', 'category':category}
        for category,title,url in EVERGREEN_IDEAS
    ]
    grouped = defaultdict(list)
    seen = set()
    # Keep each feed's own ranking. A search estimate, lifetime views and
    # an evergreen reference are not comparable popularity scores.
    for row in interleave([*results,evergreen]):
        card = suggestion(row,fmt)
        if card['id'] and card['id'] not in seen:
            seen.add(card['id'])
            grouped[card['category']].append(card)
    return {'ideas':list(interleave(list(grouped.values())))[:60],'region':region,'unavailable':unavailable}


def evidence_from_form(value):
    """Accept only bounded evidence pointing back to a supported public feed."""
    if value is None:
        return None
    if not isinstance(value,dict):
        raise ValueError('Invalid trend evidence')
    evidence = {name:clean(value.get(name),limit) for name,limit in
                [('source',48),('title',150),('url',180),('date',36),('metric',60),('region',2),
                 ('category',32)]}
    if evidence['source']==EVERGREEN:
        key = (evidence['category'],evidence['title'],evidence['url'])
        if key not in EVERGREEN_IDEAS:
            raise ValueError('Invalid evergreen reference')
        return {**dict(zip(('category','title','url'),key)),'source':EVERGREEN,
                'metric':'Sourced topic, not a trend'}
    url = urlsplit(evidence['url'])
    valid_url = (
        evidence['source']==TRENDS and url.netloc=='trends.google.com' and url.path=='/trending/rss'
        and url.query==f'geo={evidence["region"]}'
    ) or (
        evidence['source']==YOUTUBE and url.netloc=='www.youtube.com' and url.path=='/watch'
        and re.fullmatch(r'v=[A-Za-z0-9_-]{11}',url.query)
    )
    if (not all(evidence[name] for name in ('source','title','url','date','metric','region'))
            or not re.fullmatch(r'[A-Z]{2}',evidence['region'])
            or url.scheme!='https' or url.fragment or not valid_url):
        raise ValueError('Invalid trend evidence')
    return evidence
