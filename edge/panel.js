import { PROVIDERS, listModels } from './providers.js';
import { extractPage, extractForms, extractHtml, extractElements, runActions, fillForm } from './extract.js';
import { renderMarkdown, esc } from './markdown.js';
import { setLang, getLang, t, applyI18n, LANGUAGE_NAMES_FOR_AI } from './i18n.js';

const $ = (s, r = document) => r.querySelector(s);
const FONT_SIZES = [12, 13, 14, 16, 18];

const DEFAULTS = {
  active: 'openrouter',
  providers: {},
  profile: '',
  systemPrompt: '',
  maxChars: 40000,
  language: 'auto',
  fontIndex: 2,
  stealth: false,
  mode: 'side',
  shotMode: 'visible',
};

let cfg = structuredClone(DEFAULTS);
let chats = [];
let current = newChat();
let session = null;
let liveJob = null;
let controller = null;
const ctx = { page: true, forms: false, shot: false, html: false, act: false };
let elementMap = {};
const ACTION_RE = /\b(clic\w*|click|aponte\w*|point (to|at)|show me where|destaque\w*|highlight|troque\w*|mude\w*|change the colou?r|pinte|paint|role at\w*|scroll to|inscrev\w*|haz clic|resalta\w*|muestra d[oó]nde|cambia\w* el color|cliquez|surlign\w*|montre\w*|d[oó]nde est[aá]|onde est[aá]|where is)\b|\bcor\b/i;
const MAX_SHOTS = 8;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Keeps the current chat at the top of the saved list and writes it to storage.
async function commitCurrent() {
  current.ts = Date.now();
  chats = [current, ...chats.filter((x) => x.id !== current.id)];
  await saveChats();
}

let draftTimer;
function persistSession(now = false) {
  const write = () => chrome.storage.local.set({
    session: { currentId: current.id, draft: $('#input').value, ctx: { ...ctx } },
  });
  clearTimeout(draftTimer);
  if (now) return write();
  draftTimer = setTimeout(write, 300);
}

// Renders markup we already escaped ourselves without assigning to innerHTML.
function setHtml(el, html) {
  el.replaceChildren(...new DOMParser().parseFromString(html, 'text/html').body.childNodes);
}

function newChat() {
  return { id: crypto.randomUUID(), title: '', url: '', ts: Date.now(), messages: [] };
}

/* ---------- storage ---------- */
async function load() {
  const s = await chrome.storage.local.get(['cfg', 'chats', 'session', 'job']);
  session = s.session || null;
  liveJob = s.job || null;
  cfg = { ...structuredClone(DEFAULTS), ...(s.cfg || {}) };
  chats = s.chats || [];
}
const saveCfg = () => chrome.storage.local.set({ cfg });
const saveChats = () => chrome.storage.local.set({ chats: chats.slice(0, 60) });

function pcfg(id = cfg.active) {
  return (cfg.providers[id] ||= { apiKey: '', model: PROVIDERS[id].models[0], baseUrl: PROVIDERS[id].baseUrl, models: [] });
}
const isReady = () => {
  const p = pcfg();
  return !!p.model && (!!p.apiKey || PROVIDERS[cfg.active].editableUrl);
};

/* ---------- tab access ---------- */
async function getTab() {
  let [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab;
}

const RESTRICTED = /^(chrome|edge|about|moz-extension|chrome-extension|view-source|devtools):|^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore|microsoftedge\.microsoft\.com\/addons|addons\.mozilla\.org)/i;

async function inject(tab, func, args = []) {
  if (!tab?.id || !tab.url || RESTRICTED.test(tab.url)) {
    throw new Error(`${t('restricted')}${tab?.url ? `\n${tab.url}` : ''}`);
  }
  try {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func, args });
    return res.result;
  } catch (e) {
    const err = new Error(t('noAccess'));
    err.needsGrant = true;
    err.cause = e;
    throw err;
  }
}

async function injectAll(tab, func, args = []) {
  if (!tab?.id || !tab.url || RESTRICTED.test(tab.url)) {
    throw new Error(`${t('restricted')}${tab?.url ? `\n${tab.url}` : ''}`);
  }
  try {
    return await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func, args });
  } catch (e) {
    const err = new Error(t('noAccess'));
    err.needsGrant = true;
    throw err;
  }
}

async function captureShots(tab) {
  const grab = () => chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 70 });
  if (cfg.shotMode !== 'full') return [await grab()];
  const d = await inject(tab, () => ({
    h: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0),
    vh: innerHeight, y: scrollY,
  }));
  const ys = new Set();
  for (let i = 0; i < Math.min(Math.ceil(d.h / d.vh), MAX_SHOTS); i++) ys.add(Math.min(i * d.vh, Math.max(0, d.h - d.vh)));
  const out = [];
  try {
    for (const y of ys) {
      await inject(tab, (yy) => window.scrollTo(0, yy), [y]);
      await sleep(700); // captureVisibleTab is rate limited
      out.push(await grab());
    }
  } finally {
    await inject(tab, (yy) => window.scrollTo(0, yy), [d.y]).catch(() => {});
  }
  return out;
}

async function grantAll() {
  return chrome.permissions.request({ origins: ['<all_urls>'] });
}

/* ---------- context building ---------- */
function formsToMarkdown(data) {
  if (!data.forms.length) return t('noForms');
  return data.forms.map((f) => {
    const rows = f.fields.map((x) => {
      const bits = [`id: \`${x.id}\``, x.type];
      if (x.required) bits.push('required');
      if (x.disabled) bits.push('disabled');
      let line = `- **${x.label || '(no label)'}** (${bits.join(', ')})`;
      if (x.options?.length) line += `\n  - options: ${x.options.map((o) => `\`${o}\``).join(', ')}`;
      if (x.placeholder) line += `\n  - placeholder: ${x.placeholder}`;
      line += `\n  - current value: ${x.value ? `\`${x.value}\`` : '_empty_'}`;
      return line;
    });
    return `### ${f.name}\n\n${rows.join('\n')}`;
  }).join('\n\n');
}

async function gatherContext(tab) {
  const parts = [];
  const tags = [];
  let images = [];
  if (ctx.page) {
    const frames = await injectAll(tab, extractPage, [cfg.maxChars]);
    const main = (frames.find((f) => f.frameId === 0) || frames[0]).result;
    const subs = frames.filter((f) => f.frameId !== 0 && f.result?.text?.length > 40);
    parts.push(`## Page\nTitle: ${main.title}\nURL: ${main.url}${main.description ? `\nDescription: ${main.description}` : ''}` +
      (main.selection ? `\n\n### Text selected by the user\n${main.selection}` : '') +
      `\n\n### Content\n${main.text}${main.truncated ? `\n\n[${t('truncated')}]` : ''}` +
      subs.map((f) => `\n\n### Embedded frame: ${f.result.url}\n${f.result.text.slice(0, Math.floor(cfg.maxChars / 2))}`).join(''));
    tags.push(t('page'));
  }
  if (ctx.html) {
    const h = await inject(tab, extractHtml, [cfg.maxChars]);
    parts.push(`## Page HTML (cleaned, includes hidden elements)\nURL: ${h.url}\n\n\`\`\`html\n${h.html}\n\`\`\`${h.truncated ? `\n\n[${t('truncated')}]` : ''}`);
    tags.push('HTML');
  }
  if (ctx.act) {
    const r = await inject(tab, extractElements, [400]);
    elementMap = Object.fromEntries(r.items.map((x) => [x.id, x]));
    parts.push('## Page elements (for `act` blocks)\nFormat: id | role | text | hints' + (r.total > r.items.length ? ` (showing ${r.items.length} of ${r.total})` : '') + '\n\n' +
      r.items.map((x) => `${x.id} | ${x.role} | ${x.text} | ${x.hints}`).join('\n'));
    tags.push(t('actions'));
  }
  if (ctx.forms) {
    const f = await inject(tab, extractForms);
    parts.push(`## Form fields (Markdown)\nTo fill fields, reply with a \`fill\` block (see system instructions).\n\n${formsToMarkdown(f)}`);
    tags.push(t('forms'));
  }
  if (ctx.shot) {
    try {
      images = await captureShots(tab);
      tags.push(images.length > 1 ? `${t('screenshot')} ×${images.length}` : t('screenshot'));
    } catch (e) {
      if (e.needsGrant) throw e;
      const err = new Error(t('noAccess'));
      err.needsGrant = true;
      throw err;
    }
  }
  return { text: parts.join('\n\n---\n\n'), tags, images };
}

function systemPrompt() {
  const lang = cfg.language === 'auto' ? 'the same language the user writes in' : LANGUAGE_NAMES_FOR_AI[getLang()];
  return [
    'You are AI Navigator, an assistant inside the user\'s browser. The user is looking at a web page; its content, form fields and/or a screenshot are attached to their message. Answer from that content, and say so when something is not in it. Be concise and use Markdown.',
    `Reply in ${lang}.`,
    'When the user asks you to fill in a form, reply with a short explanation and then ONE fenced block with the language `fill` containing a JSON object that maps field ids (from the "Form fields" section) to values, e.g.\n```fill\n{"f1": "Jane Doe", "f2": "jane@example.com"}\n```\nUse exact option texts for selects and radios, "true"/"false" for checkboxes. Only include fields you are sure about. Never invent personal data; use only what the user gave you. Never fill passwords, card numbers or one-time codes.',
    'When the user asks you to point at, highlight, recolor, scroll to or click something on the page, and a "Page elements" section is attached, reply with a short explanation and then ONE fenced block with the language `act` containing a JSON array of actions on element ids from that section, e.g.\n```act\n[{"id":"e12","do":"highlight"},{"id":"e7","do":"style","css":"background:#ffeb3b"},{"id":"e3","do":"click"}]\n```\nAllowed "do" values: highlight (red outline), style (needs "css"), scroll, click, type (needs "value"). Only use ids that exist in the list. Never click buttons that pay, delete, send or submit unless the user clearly asked for exactly that. Never type into password fields.',
    cfg.profile.trim() && `User data available for filling forms:\n${cfg.profile.trim()}`,
    cfg.systemPrompt.trim() && `Extra instructions from the user:\n${cfg.systemPrompt.trim()}`,
  ].filter(Boolean).join('\n\n');
}

/* ---------- rendering ---------- */
const messagesEl = $('#messages');

function scrollDown() {
  const v = $('#viewChat');
  v.scrollTop = v.scrollHeight;
}

function fillCard(code) {
  let data;
  try { data = JSON.parse(code); } catch { return `<pre><code>${esc(code)}</code></pre>`; }
  const rows = Object.entries(data).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(String(v))}</td></tr>`).join('');
  return `<div class="fill-card" data-fill="${esc(JSON.stringify(data))}"><table>${rows}</table>` +
    `<div class="fill-foot"><span class="fill-status"></span><button class="primary" data-apply>${esc(t('apply'))}</button></div></div>`;
}

const ACT_ICON = { highlight: '🔴', style: '🎨', scroll: '↕️', click: '👆', type: '⌨️' };

function actCard(code) {
  let list;
  try { list = JSON.parse(code); } catch { return null; }
  if (!Array.isArray(list)) return null;
  const rows = list.map((a) => {
    const el = elementMap[a.id];
    const target = el ? `${el.text || el.role}` : a.id;
    const detail = a.do === 'style' ? a.css : a.do === 'type' ? a.value : '';
    return `<tr><td>${ACT_ICON[a.do] || '•'} ${esc(String(a.do))}${a.do === 'click' ? ' ⚠' : ''}</td><td>${esc(target)}${detail ? `<br><code>${esc(String(detail))}</code>` : ''}</td></tr>`;
  }).join('');
  return `<div class="fill-card" data-act="${esc(JSON.stringify(list))}"><table>${rows}</table>` +
    `<div class="fill-foot"><span class="fill-status"></span><button class="primary" data-run>${esc(t('run'))}</button></div></div>`;
}

const onBlock = (lang, code) => (lang === 'fill' ? fillCard(code) : lang === 'act' ? actCard(code) : null);

function addMessage(role, text = '', tags = []) {
  $('#welcome').hidden = true;
  const el = document.createElement('div');
  el.className = `msg ${role}`;
  if (role === 'user') {
    el.textContent = text;
    if (tags.length) {
      const wrap = document.createElement('div');
      wrap.className = 'tags';
      setHtml(wrap, tags.map((x) => `<span class="tag">${esc(x)}</span>`).join(''));
      el.append(wrap);
    }
  } else if (role === 'assistant') {
    setHtml(el, renderMarkdown(text, { onBlock }));
  } else {
    el.textContent = text;
  }
  messagesEl.append(el);
  scrollDown();
  return el;
}

function addActions(el, text) {
  const bar = document.createElement('div');
  bar.className = 'msg-actions';
  const b = document.createElement('button');
  b.textContent = t('copy');
  b.onclick = async () => {
    await navigator.clipboard.writeText(text);
    b.textContent = t('copied');
    setTimeout(() => (b.textContent = t('copy')), 1200);
  };
  bar.append(b);
  el.append(bar);
}

messagesEl.addEventListener('click', async (e) => {
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    await navigator.clipboard.writeText(copy.parentElement.querySelector('code').textContent);
    copy.textContent = t('copied');
    setTimeout(() => (copy.textContent = 'copy'), 1200);
    return;
  }
  const run = e.target.closest('[data-run]');
  if (run) {
    const card = run.closest('.fill-card');
    const status = $('.fill-status', card);
    try {
      const r = await inject(await getTab(), runActions, [JSON.parse(card.dataset.act)]);
      status.textContent = t('ran', { n: r.done }) + (r.failed.length ? ' ' + r.failed.join('; ') : '');
    } catch (err) {
      status.textContent = err.message;
    }
    return;
  }
  const apply = e.target.closest('[data-apply]');
  if (apply) {
    const card = apply.closest('.fill-card');
    const status = $('.fill-status', card);
    try {
      const tab = await getTab();
      const r = await inject(tab, fillForm, [JSON.parse(card.dataset.fill)]);
      status.textContent = t('applied', { n: r.filled }) + (r.missing.length ? ' ' + t('notFilled', { list: r.missing.join(', ') }) : '');
    } catch (err) {
      status.textContent = err.message;
    }
  }
});

function renderChat() {
  messagesEl.innerHTML = '';
  $('#welcome').hidden = current.messages.length > 0;
  for (const m of current.messages) if (!m.partial) addMessage(m.role, m.text, m.tags);
  for (const el of messagesEl.querySelectorAll('.msg.assistant')) addActions(el, el.textContent);
}

/* ---------- sending ---------- */
function setBusy(busy) {
  $('#btnSend').classList.toggle('busy', busy);
  $('#input').disabled = busy;
}

const STALE_MS = 25000;

const clearBadge = () => { try { chrome.action.setBadgeText({ text: '' }); } catch { /* optional */ } };

function watchJob(jobId, onText) {
  return new Promise((resolve) => {
    let lastTs = Date.now();
    let lastText = '';
    const done = (job) => {
      chrome.storage.onChanged.removeListener(listener);
      clearInterval(stale);
      resolve(job);
    };
    const handle = (job) => {
      if (!job || job.id !== jobId) return;
      lastTs = job.ts;
      lastText = job.text || '';
      onText(lastText);
      if (job.status !== 'streaming') done(job);
    };
    const listener = (changes, area) => { if (area === 'local' && changes.job) handle(changes.job.newValue); };
    chrome.storage.onChanged.addListener(listener);
    chrome.storage.local.get('job').then(({ job }) => handle(job));
    // If the background worker died, the heartbeat stops and we give up.
    const stale = setInterval(() => {
      if (Date.now() - lastTs > STALE_MS) done({ id: jobId, status: 'stale', text: lastText });
    }, 5000);
  });
}

// Shows a running (or just finished) background job and finalizes the chat when it ends.
async function followJob(jobId) {
  setBusy(true);
  controller = { abort: () => chrome.runtime.sendMessage({ type: 'chat-abort', id: jobId }) };
  const out = addMessage('assistant');
  out.classList.add('cursor');
  let raf = 0;
  let shown = '';
  const job = await watchJob(jobId, (text) => {
    shown = text;
    if (!raf) {
      raf = requestAnimationFrame(() => {
        raf = 0;
        setHtml(out, renderMarkdown(shown, { onBlock }));
        scrollDown();
      });
    }
  });
  out.classList.remove('cursor');

  // The background worker saved the final answer into storage; reload it.
  const s = await chrome.storage.local.get('chats');
  chats = s.chats || chats;
  const saved = chats.find((c) => c.id === current.id);
  if (saved) current = structuredClone(saved);

  let text = job.text || '';
  if (job.status === 'stale') {
    const last = current.messages.at(-1);
    text = text ? `${text}\n\n_⚠ ${t('interrupted')}_` : '';
    if (last?.partial) {
      delete last.partial;
      last.text = text;
      if (!text) current.messages.pop();
      await commitCurrent();
    }
  }
  if (text) {
    setHtml(out, renderMarkdown(text, { onBlock }));
    addActions(out, text);
  } else {
    out.remove();
  }
  await chrome.storage.local.set({ job: { ...job, seen: true } });
  clearBadge();
  if (job.status === 'error') throw new Error(job.error);
}

async function resumeJob() {
  const job = liveJob;
  if (!job || job.chatId !== current.id) return;
  const fresh = Date.now() - job.ts < STALE_MS;
  if (job.status === 'streaming' && fresh) {
    try {
      await followJob(job.id);
    } catch (err) {
      addMessage('error', err.message);
    } finally {
      controller = null;
      setBusy(false);
    }
  } else if (job.status === 'error' && !job.seen) {
    addMessage('error', job.error);
    await chrome.storage.local.set({ job: { ...job, seen: true } });
  }
}

async function send(question) {
  question = question.trim();
  if (!question || controller) return;
  if (!isReady()) {
    const el = addMessage('error', `${t('noKey')} (${PROVIDERS[cfg.active].name})`);
    const b = document.createElement('button');
    b.className = 'primary';
    b.textContent = t('openSettings');
    b.style.marginLeft = '8px';
    b.onclick = () => showView('settings');
    el.append(b);
    return;
  }

  $('#input').value = '';
  autoGrow();
  setBusy(true);
  controller = new AbortController();

  let userEl;
  try {
    const tab = await getTab();
    const wasAct = ctx.act;
    if (!ctx.act && ACTION_RE.test(question)) ctx.act = true;
    let c;
    try { c = await gatherContext(tab); } finally { ctx.act = wasAct; }
    userEl = addMessage('user', question, c.tags);

    const history = current.messages.filter((m) => m.text).map((m) => ({ role: m.role, text: m.text }));
    const body = c.text ? `${c.text}\n\n---\n\n## Question\n${question}` : question;
    const messages = [...history, { role: 'user', text: body, images: c.images }];

    if (!current.messages.length) {
      current.title = question.slice(0, 80);
      current.url = c.tags.length ? tab.url : '';
    }
    const record = { role: 'assistant', text: '', partial: true };
    current.messages.push({ role: 'user', text: question, tags: c.tags }, record);
    await commitCurrent();
    persistSession(true);

    // The request runs in the background, so closing this panel does not stop it.
    const jobId = crypto.randomUUID();
    const p = pcfg();
    const following = followJob(jobId);
    await chrome.runtime.sendMessage({
      type: 'chat',
      job: { id: jobId, chatId: current.id, provider: cfg.active, cfg: p, model: p.model, system: systemPrompt(), messages },
    });
    await following;
  } catch (err) {
    if (!userEl) userEl = addMessage('user', question);
    const last = current.messages.at(-1);
    if (last?.partial) {
      delete last.partial;
      if (!last.text) current.messages.pop();
      await commitCurrent();
    }
    const el = addMessage('error', err.message);
    if (err.needsGrant) {
      const b = document.createElement('button');
      b.className = 'primary';
      b.textContent = t('grant');
      b.style.marginLeft = '8px';
      b.onclick = async () => { if (await grantAll()) { el.remove(); send(question); } };
      el.append(b);
    }
  } finally {
    controller = null;
    setBusy(false);
    persistSession(true);
    $('#input').focus();
    scrollDown();
  }
}

/* ---------- views ---------- */
function showView(name) {
  for (const v of ['Chat', 'History', 'Settings']) $(`#view${v}`).hidden = v.toLowerCase() !== name;
  document.body.classList.toggle('sheet-open', name !== 'chat');
  $('#btnSettings').classList.toggle('active', name === 'settings');
  $('#btnHistory').classList.toggle('active', name === 'history');
  if (name === 'settings') renderSettings();
  if (name === 'history') renderHistory();
  if (name === 'chat') refreshChatState();
}

function refreshChatState() {
  $('#noKey').hidden = isReady();
  renderModelSelect();
}

function renderHistory() {
  const ul = $('#historyList');
  ul.innerHTML = '';
  if (!chats.length) {
    setHtml(ul, `<li style="cursor:default;color:var(--muted)">${esc(t('emptyHistory'))}</li>`);
    return;
  }
  for (const c of chats) {
    const li = document.createElement('li');
    setHtml(li, `<div class="h-main"><div class="h-title">${esc(c.title || '…')}</div>` +
      `<div class="h-meta">${esc(new Date(c.ts).toLocaleString())}${c.url ? ' · ' + esc(c.url) : ''}</div></div>` +
      `<button class="h-del" title="${esc(t('delete'))}">✕</button>`);
    li.onclick = () => { current = structuredClone(c); renderChat(); showView('chat'); persistSession(true); };
    $('.h-del', li).onclick = async (e) => {
      e.stopPropagation();
      chats = chats.filter((x) => x.id !== c.id);
      await saveChats();
      renderHistory();
    };
    ul.append(li);
  }
}

function activateCard(card) {
  card.open = true;
  $('input[type=radio]', card).checked = true;
  document.querySelectorAll('#providerCards .card').forEach((c) => {
    const on = c === card;
    const b = $('.badge', c);
    b.classList.toggle('is-active', on);
    b.textContent = on ? t('active') : ($('.apiKey', c).value ? '🔑' : '');
  });
}

function renderSettings() {
  const host = $('#providerCards');
  host.innerHTML = '';
  for (const [id, prov] of Object.entries(PROVIDERS)) {
    const p = pcfg(id);
    const node = $('#tplProvider').content.cloneNode(true);
    const card = $('.card', node);
    card.dataset.id = id;
    card.open = id === cfg.active;
    $('.pname', card).textContent = prov.name;
    const radio = $('input[type=radio]', card);
    radio.value = id;
    radio.checked = id === cfg.active;
    radio.onclick = (e) => { e.stopPropagation(); activateCard(card); };
    const badge = $('.badge', card);
    badge.textContent = id === cfg.active ? t('active') : (p.apiKey ? '🔑' : '');
    badge.classList.toggle('is-active', id === cfg.active);
    $('.picon', card).textContent = prov.name[0];
    $('.url-field', card).hidden = !prov.editableUrl;
    $('.baseUrl', card).value = p.baseUrl || prov.baseUrl;
    const key = $('.apiKey', card);
    key.value = p.apiKey;
    key.placeholder = prov.editableUrl ? '(optional)' : '';
    key.addEventListener('input', () => { if (key.value.trim()) activateCard(card); });
    $('.toggle-key', card).onclick = () => { key.type = key.type === 'password' ? 'text' : 'password'; };
    const gk = $('.getkey', card);
    if (prov.keyUrl) gk.href = prov.keyUrl; else gk.hidden = true;
    const model = $('.model', card);
    model.value = p.model;
    const status = $('.models-status', card);
    const listBox = $('.model-list', card);
    const filter = $('.model-filter', card);
    const options = $('.model-options', card);
    const renderList = () => {
      const all = [...new Set(p.models || [])];
      listBox.hidden = !all.length;
      const q = filter.value.trim().toLowerCase();
      const shown = all.filter((m) => m.toLowerCase().includes(q) || m === model.value);
      setHtml(options, shown.map((m) => `<option value="${esc(m)}"${m === model.value ? ' selected' : ''}>${esc(m)}</option>`).join(''));
      options.querySelector('[selected]')?.scrollIntoView({ block: 'nearest' });
    };
    options.onchange = () => { model.value = options.value; status.textContent = `✓ ${options.value}`; };
    filter.oninput = renderList;
    model.oninput = renderList;
    renderList();
    $('.load-models', card).onclick = async () => {
      status.textContent = '…';
      try {
        const draft = { apiKey: key.value.trim(), baseUrl: $('.baseUrl', card).value.trim() };
        p.models = await listModels(id, draft);
        status.textContent = `${p.models.length} ${t('loaded')}`;
        renderList();
      } catch (e) {
        status.textContent = e.message;
      }
    };
    applyI18n(node);
    host.append(node);
  }
}

async function saveSettings() {
  for (const card of document.querySelectorAll('#providerCards .card')) {
    const id = card.dataset.id;
    const p = pcfg(id);
    p.apiKey = $('.apiKey', card).value.trim();
    p.model = $('.model', card).value.trim() || PROVIDERS[id].models[0];
    p.baseUrl = $('.baseUrl', card).value.trim() || PROVIDERS[id].baseUrl;
    if ($('input[type=radio]', card).checked) cfg.active = id;
  }
  if (!isReady()) {
    const withKey = Object.keys(PROVIDERS).find((id) => pcfg(id).apiKey);
    if (withKey) {
      cfg.active = withKey;
      activateCard($(`#providerCards .card[data-id="${withKey}"]`));
    }
  }
  cfg.profile = $('#profile').value;
  cfg.systemPrompt = $('#systemPrompt').value;
  cfg.maxChars = Math.max(2000, +$('#maxChars').value || DEFAULTS.maxChars);
  cfg.language = $('#language').value;
  cfg.mode = $('#mode').value;
  cfg.shotMode = $('#shotMode').value;
  if (PROVIDERS[cfg.active].editableUrl) {
    try {
      const origin = new URL(pcfg().baseUrl).origin + '/*';
      await chrome.permissions.request({ origins: [origin] });
    } catch { /* invalid URL: fetch will report it */ }
  }
  await saveCfg();
  setLang(cfg.language);
  applyI18n();
  $('#saveStatus').textContent = t('saved');
  setTimeout(() => {
    $('#saveStatus').textContent = '';
    if (isReady() && !$('#viewSettings').hidden) showView('chat');
  }, 700);
}

function renderModelSelect() {
  const sel = $('#modelSelect');
  const p = pcfg();
  const list = [...new Set([p.model, ...PROVIDERS[cfg.active].models, ...(p.models || [])].filter(Boolean))];
  setHtml(sel, list.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('') || `<option>${esc(t('noModels'))}</option>`);
  sel.value = p.model;
}

/* ---------- ui wiring ---------- */
function autoGrow() {
  const el = $('#input');
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 180) + 'px';
}

function applyStealth() {
  document.body.classList.toggle('stealth', !!cfg.stealth);
  $('#btnStealth').classList.toggle('active', !!cfg.stealth);
}

function applyFont() {
  document.documentElement.style.setProperty('--fs', FONT_SIZES[cfg.fontIndex] + 'px');
}

async function updatePageChip() {
  try {
    const tab = await getTab();
    $('#pageTitle').textContent = tab?.title || 'AI Navigator';
    $('#pageChip').title = tab?.url || '';
    $('#pageIcon').src = tab?.favIconUrl || 'icons/icon-32.png';
  } catch { /* panel closing */ }
}

function toggleCtx(key, on) {
  ctx[key] = on ?? !ctx[key];
  $(`[data-ctx="${key}"]`).classList.toggle('on', ctx[key]);
  persistSession();
}

const QUICK = {
  summarize: () => { toggleCtx('page', true); send(t('summarizePrompt')); },
  extract: () => { toggleCtx('forms', true); send(t('extractPrompt')); },
  fill: () => { toggleCtx('forms', true); send(t('fillPrompt')); },
  screen: () => { toggleCtx('shot', true); send(t('explainPrompt')); },
};

function restoreSession() {
  if (!session) return;
  const saved = chats.find((c) => c.id === session.currentId);
  if (saved) {
    current = structuredClone(saved);
    const last = current.messages.at(-1);
    const live = liveJob?.status === 'streaming' && liveJob.chatId === saved.id && Date.now() - liveJob.ts < STALE_MS;
    if (last?.partial && !live) { // the worker died while the answer was streaming
      delete last.partial;
      if (last.text) last.text += `\n\n_⚠ ${t('interrupted')}_`; else current.messages.pop();
    }
  }
  $('#input').value = session.draft || '';
  Object.assign(ctx, session.ctx || {});
}

async function init() {
  await load();
  setLang(cfg.language);
  restoreSession();
  applyI18n();
  applyFont();
  applyStealth();
  renderModelSelect();
  refreshChatState();
  updatePageChip();
  for (const k of Object.keys(ctx)) $(`[data-ctx="${k}"]`)?.classList.toggle('on', ctx[k]);
  renderChat();
  autoGrow();
  $('#profile').value = cfg.profile;
  $('#systemPrompt').value = cfg.systemPrompt;
  $('#maxChars').value = cfg.maxChars;
  $('#language').value = cfg.language;
  $('#mode').value = cfg.mode;
  $('#shotMode').value = cfg.shotMode;
  document.body.classList.toggle('popup', location.search.includes('popup=1'));

  $('#btnSettings').onclick = () => showView($('#viewSettings').hidden ? 'settings' : 'chat');
  $('#btnOpenSettings').onclick = () => showView('settings');
  $('#btnHistory').onclick = () => showView($('#viewHistory').hidden ? 'history' : 'chat');
  $('#btnNew').onclick = () => { current = newChat(); renderChat(); showView('chat'); $('#input').value = ''; autoGrow(); persistSession(true); $('#input').focus(); };
  document.querySelectorAll('[data-back]').forEach((b) => (b.onclick = () => showView('chat')));
  $('#btnSave').onclick = saveSettings;
  $('#btnClearHistory').onclick = async () => { chats = []; await saveChats(); renderHistory(); };
  $('#btnStealth').onclick = async () => {
    cfg.stealth = !cfg.stealth;
    applyStealth();
    await saveCfg();
  };
  $('#btnFont').onclick = async () => {
    cfg.fontIndex = (cfg.fontIndex + 1) % FONT_SIZES.length;
    applyFont();
    await saveCfg();
  };
  document.querySelectorAll('[data-ctx]').forEach((b) => (b.onclick = () => toggleCtx(b.dataset.ctx)));
  document.querySelectorAll('[data-quick]').forEach((b) => (b.onclick = () => QUICK[b.dataset.quick]()));
  $('#modelSelect').onchange = async (e) => { pcfg().model = e.target.value; await saveCfg(); };
  $('#btnSend').onclick = () => (controller ? controller.abort() : send($('#input').value));
  $('#input').addEventListener('input', () => { autoGrow(); persistSession(); });
  addEventListener('pagehide', () => persistSession(true));
  $('#input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send($('#input').value); }
  });

  chrome.tabs.onActivated.addListener(updatePageChip);
  chrome.tabs.onUpdated.addListener((_id, info) => { if (info.status === 'complete' || info.title) updatePageChip(); });
  chrome.windows?.onFocusChanged?.addListener(updatePageChip);

  if (!isReady()) showView('settings');
  clearBadge();
  resumeJob();
}

init();
