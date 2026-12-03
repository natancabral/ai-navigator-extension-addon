// AI providers. Anthropic uses its own Messages API; every other provider
// speaks the OpenAI-compatible /chat/completions format.

export const PROVIDERS = {
  anthropic: {
    name: 'Claude (Anthropic)',
    format: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    models: ['claude-sonnet-5-5', 'claude-opus-5-5', 'claude-haiku-5-5'],
  },
  openai: {
    name: 'OpenAI',
    format: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    keyUrl: 'https://platform.openai.com/api-keys',
    models: ['gpt-5', 'gpt-5-mini', 'gpt-4.1', 'gpt-4o-mini'],
  },
  google: {
    name: 'Google Gemini',
    format: 'openai',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyUrl: 'https://aistudio.google.com/apikey',
    models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-lite'],
  },
  openrouter: {
    name: 'OpenRouter',
    format: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    keyUrl: 'https://openrouter.ai/keys',
    models: ['anthropic/claude-sonnet-5.5', 'openai/gpt-5', 'google/gemini-2.5-flash', 'meta-llama/llama-3.3-70b-instruct:free'],
  },
  custom: {
    name: 'Custom (OpenAI-compatible)',
    format: 'openai',
    baseUrl: 'http://localhost:11434/v1',
    keyUrl: '',
    editableUrl: true,
    models: ['llama3.2', 'qwen2.5'],
  },
};

function headers(id, cfg) {
  if (PROVIDERS[id].format === 'anthropic') {
    return {
      'content-type': 'application/json',
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    };
  }
  const h = { 'content-type': 'application/json' };
  if (cfg.apiKey) h.authorization = `Bearer ${cfg.apiKey}`;
  if (id === 'openrouter') {
    h['HTTP-Referer'] = 'https://github.com/natancabral/ai-navigator-extension-addon';
    h['X-Title'] = 'AI Navigator';
  }
  return h;
}

export function baseUrlOf(id, cfg) {
  return ((PROVIDERS[id].editableUrl && cfg.baseUrl) || PROVIDERS[id].baseUrl).replace(/\/+$/, '');
}

export async function listModels(id, cfg) {
  const res = await fetch(`${baseUrlOf(id, cfg)}/models${id === 'anthropic' ? '?limit=100' : ''}`, {
    headers: headers(id, cfg),
  });
  if (!res.ok) throw new Error(await errorText(res));
  const json = await res.json();
  return (json.data || json.models || [])
    .map((m) => String(m.id || m.name || '').replace(/^models\//, ''))
    .filter(Boolean)
    .sort();
}

async function errorText(res) {
  const body = await res.text();
  try {
    const j = JSON.parse(body);
    return `${res.status}: ${j.error?.message || j.message || j.error || body}`;
  } catch {
    return `${res.status}: ${body.slice(0, 300) || res.statusText}`;
  }
}

// Converts internal messages to the provider format.
// Internal message: { role: 'user'|'assistant', text, images?: [dataUrl] }
function toOpenAI(system, messages) {
  return [
    { role: 'system', content: system },
    ...messages.map((m) => (m.images?.length
      ? { role: m.role, content: [{ type: 'text', text: m.text },
        ...m.images.map((url) => ({ type: 'image_url', image_url: { url } }))] }
      : { role: m.role, content: m.text })),
  ];
}

function toAnthropic(messages) {
  return messages.map((m) => ({
    role: m.role,
    content: [
      ...(m.images || []).map((url) => {
        const [, mediaType, data] = /^data:([^;]+);base64,(.*)$/.exec(url);
        return { type: 'image', source: { type: 'base64', media_type: mediaType, data } };
      }),
      { type: 'text', text: m.text },
    ],
  }));
}

async function* sseEvents(res) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      try { yield JSON.parse(data); } catch { /* keep-alive or partial line */ }
    }
  }
}

// Streams the answer; calls onText(fullTextSoFar) as tokens arrive.
export async function chat({ provider, cfg, model, system, messages, signal, onText }) {
  const isAnthropic = PROVIDERS[provider].format === 'anthropic';
  const url = `${baseUrlOf(provider, cfg)}/${isAnthropic ? 'messages' : 'chat/completions'}`;
  const body = isAnthropic
    ? { model, system, max_tokens: 8192, stream: true, messages: toAnthropic(messages) }
    : { model, stream: true, messages: toOpenAI(system, messages) };

  const res = await fetch(url, { method: 'POST', headers: headers(provider, cfg), body: JSON.stringify(body), signal });
  if (!res.ok) throw new Error(await errorText(res));

  let text = '';
  for await (const ev of sseEvents(res)) {
    if (ev.error) throw new Error(ev.error.message || JSON.stringify(ev.error));
    const delta = isAnthropic
      ? (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' ? ev.delta.text : '')
      : ev.choices?.[0]?.delta?.content || '';
    if (delta) {
      text += delta;
      onText(text);
    }
  }
  return text;
}
