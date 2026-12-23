const form = document.querySelector('#brief');
const idea = document.querySelector('#idea');
const style = document.querySelector('#style');
const message = document.querySelector('#form-message');
const start = document.querySelector('#start');
const suggest = document.querySelector('#suggest');
const trendEvidence = document.querySelector('#trend-evidence');
const previews = document.querySelector('#recommendations');
const captionFont = document.querySelector('#caption-font');
const musicBed = document.querySelector('#music-bed');
const musicVolume = document.querySelector('#music-volume');
const sfxVolume = document.querySelector('#sfx-volume');
const connection = document.querySelector('#connection');
const queue = document.querySelector('#jobs');
const clearFinished = document.querySelector('#clear-finished');
const clearStatus = document.querySelector('#clear-status');
let options;
let optionsRequest = 0;
let recommendationTimer;
let jobsSignature = '';
let jobsRequest = 0;
let clearing = false;
let timers = [];
let selectedTrend = null;
let suggestionRequest = 0;
const seenTrends = new Set();
const shownCategories = new Map();
let lastCategory;
const studyLabels = {
  'cinematic-documentary':'Orbital scene with dramatic lighting',
  'modern-motion':'Staged process diagram',
  'detailed-3d-inspired':'Perspective model with panel and battery',
  'premium-25d':'Layered landscape with depth',
  'editorial-cutout':'Layered receipt and storefront collage',
  'hand-drawn':'Botanical pencil study',
  'premium-infographic':'Structured data comparison',
  'lemo:urban-sketch':'Pen-and-wash rooftop',
  'lemo:dataviz':'Plotted curve and drafting pencil'
};

function element(tag, text, className) {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function choice(name) {
  return form.elements.namedItem(name).value;
}

async function api(path, request) {
  const response = await fetch(path, request);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The dashboard request failed.');
  return data;
}

function highlightStyle() {
  const value = style.value.trim().toLowerCase();
  for (const card of previews.querySelectorAll('button')) {
    const selected = [card.dataset.style,card.dataset.label].some(name => name.toLowerCase() === value);
    card.setAttribute('aria-pressed',String(selected));
  }
  const selected = options?.styles.find(item => [item.id,item.label].some(name => name.toLowerCase() === value));
  const help = document.querySelector('#style-help');
  if (selected?.status === 'Available') {
    help.textContent = 'Preview only. This style has no installed local renderer yet.';
  } else if (selected?.status === 'Integrating') {
    help.textContent = 'This renderer is under development and has not finished validation.';
  } else if (selected?.status === 'Blocked') {
    help.textContent = selected.limitation || 'This style is blocked by an unavailable local dependency.';
  } else if (selected?.status === 'Limited') {
    help.textContent = [selected.authoring,selected.limitation].filter(Boolean).join('. ')
      || 'This renderer supports a limited set of scenes.';
  } else {
    help.textContent = 'Choose a preview, type another style name, or leave “auto” for the recommended look.';
  }
  const modeHelp = document.querySelector('#mode-help');
  if (modeHelp && selected) {
    modeHelp.textContent = selected.filmMode
      ? 'Film mode verified for this style (long-form): bespoke scene code, 30–60 min of agent work for a short film. Fast mode renders in minutes.'
      : 'Film mode is not verified for this style yet (no ported engine); it stays fast mode. Film mode today: Crayon World 3D, long-form.';
  }
}

function renderOptions() {
  const datalist = document.querySelector('#style-list');
  datalist.replaceChildren(...options.styles.map(item => {
    const entry = document.createElement('option');
    entry.value = item.label;
    entry.label = item.status ? `${item.id} · ${item.status}` : item.id;
    return entry;
  }));
  if (options.captionFonts) {
    const chosen = captionFont.value || 'auto';
    captionFont.replaceChildren(...options.captionFonts.map(item => {
      const entry = document.createElement('option');
      entry.value = item.id;
      entry.textContent = item.label;
      return entry;
    }));
    captionFont.value = options.captionFonts.some(item => item.id === chosen) ? chosen : 'auto';
  }
  if (options.musicBeds && musicBed) {
    const chosen = musicBed.value || 'auto';
    musicBed.replaceChildren(...options.musicBeds.map(item => {
      const entry = document.createElement('option');
      entry.value = item.id;
      entry.textContent = item.label;
      return entry;
    }));
    musicBed.value = options.musicBeds.some(item => item.id === chosen) ? chosen : 'auto';
  }
  document.querySelector('#authoring').textContent =
    'Your AI agent authors the script and storyboard; narration and rendering run here. ' +
    'New jobs wait for the agent — paste the instruction on the job card to your AI.';
  renderCards();
}

function renderCards() {
  if (!options) return;
  const official = choice('library') === 'official';
  const typed = style.value.trim().toLowerCase();
  const chosen = options.styles.find(item => item.demoUrl && [item.label,item.id,item.id.split(':')[1]]
    .some(name => name.toLowerCase() === typed));
  const cards = official ? [
    ...(chosen ? [chosen] : []), ...options.cards.filter(item => item.id !== chosen?.id)
  ].slice(0,3) : options.builtInCards;
  document.querySelector('#preview-note').textContent = official
    ? 'Original previews from Lemo-Opuscar. Check each style’s local rendering status before choosing it.'
    : 'Local render samples for styles already built into VES.';
  previews.replaceChildren(...cards.map(item => {
    const container = element('div',null,'style-card');
    const card = element('button',null,'preview');
    card.type = 'button';
    card.dataset.style = item.id;
    card.dataset.label = item.label;
    card.title = item.reason || item.label;
    const image = document.createElement('img');
    image.alt = '';
    image.referrerPolicy = 'no-referrer';
    const picture = element('div',null,'preview-image');
    image.addEventListener('error',() => picture.replaceChildren(element('span','Preview unavailable offline','unavailable')));
    image.src = item.preview;
    picture.append(image);
    card.append(picture,element('strong',item.label));
    card.append(element('small',official ? [item.category,item.status].join(' · ') : studyLabels[item.id]));
    card.addEventListener('click',() => {
      style.value = item.label;
      highlightStyle();
    });
    container.append(card);
    if (item.demoUrl) {
      const demo = element('a',item.demo ? `Watch ${item.demo} ↗` : 'Watch original demo ↗');
      demo.href = item.demoUrl;
      demo.target = '_blank';
      demo.rel = 'noopener noreferrer';
      container.append(demo);
    }
    return container;
  }));
  highlightStyle();
}

async function refreshOptions() {
  const sequence = ++optionsRequest;
  try {
    const query = new URLSearchParams({topic:idea.value,format:choice('format')});
    const result = await api(`/api/options?${query}`);
    if (sequence === optionsRequest) {
      options = {...result,format:choice('format')};
      renderOptions();
    }
  } catch (error) {
    if (sequence === optionsRequest) message.textContent = error.message;
  }
}

function refreshTimers() {
  for (const [label,job] of timers) {
    const now = job.finished ?? Date.now()/1000;
    const seconds = Math.max(0,Math.floor(now-(job.started ?? job.created)));
    const minutes = Math.floor(seconds/60);
    label.textContent = `${String(minutes).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
  }
}

function copyButton(label, text) {
  const button = element('button',label,'copy');
  button.type = 'button';
  button.addEventListener('click',async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.append(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    button.textContent = 'Copied';
    setTimeout(() => { button.textContent = label; },1600);
  });
  return button;
}

function publishBlock(publish) {
  const block = element('div',null,'publish');
  const head = element('div',null,'publish-head');
  head.append(element('small','Publish title — SEO'),copyButton('Copy title',publish.title));
  block.append(head,element('strong',publish.title));
  if (publish.description) {
    const row = element('div',null,'publish-row');
    row.append(element('p',publish.description),copyButton('Copy description',publish.description));
    block.append(row);
  }
  if (publish.tags?.length) {
    const tags = publish.tags.join(', ');
    const row = element('div',null,'publish-row');
    row.append(element('small',tags),copyButton('Copy tags',tags));
    block.append(row);
  }
  return block;
}

const statuses = {
  queued:'Queued',running:'Creating',done:'Complete',review:'Exported · review needed',
  blocked:'Needs preparation',failed:'Failed',interrupted:'Interrupted',
  'waiting-agent':'Waiting for AI agent',authoring:'AI agent authoring'
};

function authoringBlock(authoring) {
  const block = element('div',null,'publish');
  const head = element('div',null,'publish-head');
  head.append(element('small','Paste this to your AI agent'),
              copyButton('Copy instruction',authoring.instruction));
  block.append(head,element('p',authoring.instruction));
  return block;
}

async function refreshJobs() {
  const request = ++jobsRequest;
  try {
    const jobs = await api('/api/jobs');
    if (request !== jobsRequest) return;
    connection.textContent = '● Local workspace';
    clearFinished.disabled = clearing || !jobs.some(job => job.clearable);
    const signature = JSON.stringify(jobs);
    if (signature === jobsSignature) return;
    jobsSignature = signature;
    document.querySelector('#queue-count').textContent = jobs.filter(job => ['queued','running','waiting-agent','authoring'].includes(job.status)).length;
    timers = [];
    queue.replaceChildren(...jobs.map(job => {
      const item = element('li',null,'job');
      item.append(element('strong',job.topic));
      item.append(element('small',job.format === 'short-form' ? 'Short · 9:16' : 'Long-form · 16:9'));
      const meta = element('div',null,'job-meta');
      const timer = element('time',null,'timer');
      timer.setAttribute('aria-label',job.started ? 'Production time' : 'Time waiting in queue');
      timers.push([timer,job]);
      meta.append(element('span',statuses[job.status] || job.status),timer);
      item.append(meta,element('p',job.stage));
      if (job.mode === 'film') item.append(element('small','Film mode · bespoke scene code'));
      if (job.music_bed) {
        const volumes = [job.music_volume, job.sfx_volume].every(v => v !== null && v !== undefined)
          ? ` · music ${Number(job.music_volume).toFixed(2)} · SFX ${Number(job.sfx_volume).toFixed(2)}` : '';
        item.append(element('small',`Music bed: ${job.music_bed}${volumes}`));
      }
      if (job.film?.phase) {
        const phases = element('p',null,'film-phases');
        phases.textContent = job.film.phase.phases.map((name,i) =>
          (i === job.film.phase.index ? '● ' : '○ ') + name).join(' → ');
        item.append(phases);
      }
      if (job.film?.frames?.length) {
        const sheet = job.film.frames.find(f => f.endsWith('contact-sheet.jpg'));
        if (sheet) {
          const img = document.createElement('img');
          img.src = sheet; img.alt = 'Film style frames contact sheet';
          img.className = 'style-frames';
          item.append(img);
        }
      }
      if (job.authoring?.instruction) item.append(authoringBlock(job.authoring));
      if (job.videoSizeBytes) item.append(element('small',
        'Final MP4 · ' + (job.videoSizeBytes / 1e6).toFixed(1) + ' MB'));
      if (job.storyWarnings?.length) {
        const block = element('div',null,'publish');
        const head = element('div',null,'publish-head');
        head.append(element('small','Story structure — soft warnings'));
        block.append(head);
        for (const warning of job.storyWarnings) block.append(element('p',warning));
        item.append(block);
      }
      if (job.publish?.title) item.append(publishBlock(job.publish));
      if (['blocked','failed','interrupted','waiting-agent','authoring'].includes(job.status)) {
        const retry = element('button',job.authoring ? 'Validate & resume' : 'Retry job');
        retry.type = 'button';
        retry.addEventListener('click',async () => {
          retry.disabled = true;
          try {
            await api(`/api/jobs/${job.id}/resume`,{method:'POST'});
            await refreshJobs();
          } catch (error) {
            clearStatus.textContent = error.message;
            retry.disabled = false;
          }
        });
        item.append(retry);
      }
      for (const [key,label] of [['video','Download video'],['subtitles','SRT'],['log','View log']]) {
        if (!job.files[key]) continue;
        const link = element('a',label);
        link.href = job.files[key];
        if (key === 'log') {
          link.target = '_blank';
          link.rel = 'noopener';
        }
        item.append(link);
      }
      return item;
    }));
    if (jobs.length === 0) queue.append(element('li','Your videos will appear here after you start creating.','empty'));
    refreshTimers();
  } catch {
    if (request !== jobsRequest) return;
    connection.textContent = '○ Dashboard disconnected';
    clearFinished.disabled = true;
  }
}

clearFinished.addEventListener('click',async () => {
  clearing = true;
  clearFinished.disabled = true;
  clearStatus.textContent = 'Clearing finished jobs…';
  try {
    const {removed} = await api('/api/jobs/clear-finished',{method:'POST'});
    clearStatus.textContent = removed === 1 ? 'Cleared 1 job.' : `Cleared ${removed} jobs.`;
  } catch (error) {
    clearStatus.textContent = error.message;
  } finally {
    clearing = false;
    await refreshJobs();
  }
});

idea.addEventListener('input',() => {
  selectedTrend = null;
  trendEvidence.hidden = true;
  clearTimeout(recommendationTimer);
  recommendationTimer = setTimeout(refreshOptions,220);
});
form.addEventListener('change',event => {
  if (event.target.name === 'format') refreshOptions();
  if (event.target.name === 'library') renderCards();
});
style.addEventListener('input',highlightStyle);
style.addEventListener('change',renderCards);
suggest.addEventListener('click',async () => {
  const format = choice('format');
  const previous = idea.value;
  const request = ++suggestionRequest;
  suggest.disabled = true;
  message.textContent = 'Checking live search and video trends…';
  try {
    const results = await api(`/api/trend-ideas?${new URLSearchParams({format})}`);
    if (request !== suggestionRequest || choice('format') !== format || idea.value !== previous) return;
    const unseen = results.ideas.filter(item => !seenTrends.has(item.id));
    const differentCategory = unseen.filter(item => item.category !== lastCategory);
    let next;
    for (const item of differentCategory.length ? differentCategory : unseen) {
      if (!next || (shownCategories.get(item.category) ?? 0) < (shownCategories.get(next.category) ?? 0)) {
        next = item;
      }
    }
    if (!next) {
      message.textContent = results.ideas.length
        ? 'You’ve seen the current batch. Try again after the trend feeds update.'
        : 'No research suggestions are available right now.';
      return;
    }
    seenTrends.add(next.id);
    lastCategory = next.category;
    shownCategories.set(next.category,(shownCategories.get(next.category) ?? 0)+1);
    selectedTrend = next;
    idea.value = next.topic;
    const source = element('a',next.evidence.source);
    source.href = next.evidence.url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    const date = next.evidence.date ? new Date(next.evidence.date).toLocaleDateString() : '';
    const details = [next.category,next.evidence.region,next.evidence.metric,date].filter(Boolean);
    trendEvidence.replaceChildren(source,document.createTextNode(
      ` · ${details.join(' · ')}`));
    trendEvidence.hidden = false;
    message.textContent = date
      ? 'Live research suggestion. You can edit the idea before creating.'
      : 'Evergreen suggestion from a public reference. You can edit the idea before creating.';
    refreshOptions();
  } catch (error) {
    if (request === suggestionRequest) message.textContent = error.message;
  } finally {
    suggest.disabled = false;
    if (message.textContent === 'Checking live search and video trends…') message.textContent = '';
  }
});

document.querySelector('#new-video').addEventListener('click',() => {
  suggestionRequest++;
  selectedTrend = null;
  trendEvidence.hidden = true;
  form.reset();
  syncSoundOutputs();
  message.textContent = '';
  document.querySelector('main').scrollIntoView({block:'start',behavior:'smooth'});
  idea.focus();
  refreshOptions();
});

form.addEventListener('submit',async event => {
  event.preventDefault();
  suggestionRequest++;
  start.disabled = true;
  message.textContent = 'Adding to the queue…';
  try {
    await api('/api/jobs',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({topic:idea.value,format:choice('format'),style:style.value,captions:choice('captions'),mode:choice('mode'),
        captionFont:captionFont.value || 'auto',
        musicBed:musicBed?.value || 'auto',
        musicVolume:Number(musicVolume?.value ?? 1),
        sfxVolume:Number(sfxVolume?.value ?? 1),
        trendEvidence:selectedTrend?.topic === idea.value ? selectedTrend.evidence : null})});
    form.reset();
    syncSoundOutputs();
    selectedTrend = null;
    trendEvidence.hidden = true;
    message.textContent = 'Video added. If it is waiting for your AI agent, paste the instruction on its card.';
    refreshJobs();
    refreshOptions();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    start.disabled = false;
  }
});

function syncSoundOutputs() {
  for (const [slider,output] of [[musicVolume,'#music-volume-value'],[sfxVolume,'#sfx-volume-value']]) {
    const label = document.querySelector(output);
    if (slider && label) label.textContent = Number(slider.value).toFixed(2);
  }
}
for (const slider of [musicVolume,sfxVolume]) {
  slider?.addEventListener('input',syncSoundOutputs);
}
syncSoundOutputs();

refreshOptions();
refreshJobs();
setInterval(refreshJobs,2200);
setInterval(refreshTimers,1000);
