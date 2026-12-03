// Runs AI requests in the background (service worker / event page) so they keep
// going when the popup or panel is closed. Progress is written to storage:
//   job   = { id, chatId, text, status: streaming|done|error|aborted, error?, ts }
//   chats = the finished answer is saved into the chat here, not by the panel.
import { chat } from './providers.js';

const running = new Map();

async function finalizeChat(job, text) {
  const { chats = [] } = await chrome.storage.local.get('chats');
  const c = chats.find((x) => x.id === job.chatId);
  const m = c?.messages.at(-1);
  if (!m?.partial) return;
  delete m.partial;
  m.text = text;
  if (!text) c.messages.pop();
  await chrome.storage.local.set({ chats });
}

async function run(job) {
  const ctl = new AbortController();
  running.set(job.id, ctl);
  let text = '';
  let last = 0;
  const write = (status, extra = {}) => chrome.storage.local.set({
    job: { id: job.id, chatId: job.chatId, text, status, ts: Date.now(), ...extra },
  });
  // The heartbeat also keeps the worker alive while the model is thinking.
  const beat = setInterval(() => write('streaming'), 5000);
  let status = 'done';
  let error;
  await write('streaming');
  try {
    text = await chat({
      provider: job.provider, cfg: job.cfg, model: job.model, system: job.system, messages: job.messages,
      signal: ctl.signal,
      onText(t) {
        text = t;
        if (Date.now() - last > 400) { last = Date.now(); write('streaming'); }
      },
    });
  } catch (e) {
    if (e.name === 'AbortError') status = 'aborted';
    else { status = 'error'; error = e.message; }
  } finally {
    clearInterval(beat);
    running.delete(job.id);
  }
  await finalizeChat(job, text);
  await write(status, error ? { error } : {});
  if (status !== 'aborted') await notifyDone(status);
}

// Badge on the toolbar icon so you know an answer arrived while the panel was closed.
async function notifyDone(status) {
  try {
    const { cfg } = await chrome.storage.local.get('cfg');
    if (cfg?.stealth) return; // stealth mode stays invisible
    await chrome.action.setBadgeBackgroundColor({ color: status === 'error' ? '#c4382c' : '#ffc400' });
    await chrome.action.setBadgeText({ text: status === 'error' ? '!' : '✓' });
  } catch { /* badge is optional */ }
}

export function registerJobs() {
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'chat') {
      run(msg.job).catch(() => {});
      sendResponse({ ok: true });
    } else if (msg?.type === 'chat-abort') {
      running.get(msg.id)?.abort();
      sendResponse({ ok: true });
    }
  });
}
