"""Fetch public audience-interest signals and turn them into explainer briefs."""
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
TRENDS_URL = 'https://trends.google.com/trending/rss'
YOUTUBE_API = 'https://www.googleapis.com/youtube/v3/videos'
TRENDS_NS = '{https://trends.google.com/trending/rss}'
MAX_BYTES = 2_000_000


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
        rows.append((int(count) if count.isascii() and count.isdigit() else 0,date,
                     {'source':TRENDS,'title':term,'url':url,'date':date.isoformat(),'metric':metric,'region':region}))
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
        rows.append({'source':YOUTUBE,'title':title,'url':f'https://www.youtube.com/watch?v={identifier}',
                     'date':date.isoformat(),'metric':metric,'region':region})
    return rows


def topic_key(title):
    return ' '.join(re.findall(r'\w+',title.casefold()))


def suggestion(row, fmt):
    title = row['title']
    if row['source']==YOUTUBE:
        topic = (f'Explain the subject behind this popular YouTube video: “{title}”. '
                 'Find a factual angle of your own; use the video only as a demand signal.')
    else:
        topic = f'Explain the story behind the trending search “{title}”. Verify why people are searching for it.'
    if fmt=='short-form':
        topic += ' Open with one surprising verified detail and resolve it in a single Short.'
    else:
        topic += ' Build a YouTube explainer around what happened, why it matters, and what is still uncertain.'
    return {'id':topic_key(title),'topic':topic,'evidence':row}


def discover(fmt):
    region = os.environ.get('VES_TRENDS_REGION','US').upper()
    if not re.fullmatch(r'[A-Z]{2}',region):
        raise ValueError('VES_TRENDS_REGION must be a two-letter country code')
    now = datetime.now(timezone.utc)
    key = os.environ.get('VES_YOUTUBE_API_KEY')
    with ThreadPoolExecutor(max_workers=2) as workers:
        pending = {TRENDS:workers.submit(google_signals,region,now)}
        if key:
            pending[YOUTUBE] = workers.submit(youtube_signals,region,now,key)
        results = {}
        unavailable = []
        for source,future in pending.items():
            try:
                rows = future.result()
            except (OSError,ValueError,ET.ParseError,KeyError,TypeError):
                rows = []
            if rows:
                results[source] = rows
            else:
                unavailable.append(source)
    ideas = {}
    # Interleave rankings: a search estimate and a video's lifetime view count
    # are not directly comparable.
    for index in range(max(map(len,results.values()),default=0)):
        for rows in results.values():
            if index < len(rows):
                card = suggestion(rows[index],fmt)
                if card['id']:
                    ideas.setdefault(card['id'],card)
    return {'ideas':list(ideas.values())[:40],'region':region,'unavailable':unavailable}


def evidence_from_form(value):
    """Accept only bounded evidence pointing back to a supported public feed."""
    if value is None:
        return None
    if not isinstance(value,dict):
        raise ValueError('Invalid trend evidence')
    evidence = {name:clean(value.get(name),limit) for name,limit in
                [('source',48),('title',150),('url',180),('date',36),('metric',60),('region',2)]}
    url = urlsplit(evidence['url'])
    valid_url = (
        evidence['source']==TRENDS and url.netloc=='trends.google.com' and url.path=='/trending/rss'
        and url.query==f'geo={evidence["region"]}'
    ) or (
        evidence['source']==YOUTUBE and url.netloc=='www.youtube.com' and url.path=='/watch'
        and re.fullmatch(r'v=[A-Za-z0-9_-]{11}',url.query)
    )
    if (not all(evidence.values()) or not re.fullmatch(r'[A-Z]{2}',evidence['region'])
            or url.scheme!='https' or url.fragment or not valid_url):
        raise ValueError('Invalid trend evidence')
    return evidence
