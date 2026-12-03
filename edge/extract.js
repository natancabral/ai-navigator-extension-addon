// Functions injected into the page with scripting.executeScript.
// Each one must be fully self-contained: no closures, no imports.

export function extractPage(maxChars) {
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'CANVAS', 'IFRAME', 'TEMPLATE']);
  const BLOCK = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'MAIN', 'HEADER', 'FOOTER', 'ASIDE', 'NAV', 'FORM', 'FIGURE', 'FIGCAPTION', 'BLOCKQUOTE', 'DL', 'DT', 'DD', 'BR', 'HR']);

  const visible = (el) => {
    const s = getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && el.getAttribute('aria-hidden') !== 'true';
  };
  const clean = (t) => t.replace(/\s+/g, ' ').trim();

  function table(el) {
    const rows = [...el.querySelectorAll('tr')].slice(0, 60).map((tr) =>
      [...tr.children].map((c) => clean(c.innerText || '').replace(/\|/g, '\\|')));
    if (!rows.length) return '';
    const n = Math.max(...rows.map((r) => r.length));
    const line = (r) => '| ' + Array.from({ length: n }, (_, i) => r[i] || '').join(' | ') + ' |';
    return '\n\n' + [line(rows[0]), '|' + ' --- |'.repeat(n), ...rows.slice(1).map(line)].join('\n') + '\n\n';
  }

  function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent.replace(/\s+/g, ' ');
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = node.tagName;
    if (SKIP.has(tag) || !visible(node)) return '';
    if (tag === 'INPUT') {
      const ty = node.type;
      if (ty === 'hidden' || ty === 'password') return '';
      if (ty === 'radio' || ty === 'checkbox') return node.checked ? ' [x] ' : ' [ ] ';
      if (ty === 'button' || ty === 'submit') return node.value ? ` [${node.value}] ` : '';
      return node.value ? ` [${node.value}] ` : '';
    }
    if (tag === 'TEXTAREA') return node.value ? ` [${node.value}] ` : '';
    if (tag === 'SELECT') {
      const sel = [...node.selectedOptions].map((o) => o.text).join(', ');
      return ` [${sel} — options: ${[...node.options].map((o) => o.text.trim()).filter(Boolean).join(' | ')}] `.slice(0, 400);
    }
    if (tag === 'TABLE') return table(node);
    if (tag === 'PRE') return '\n\n```\n' + node.innerText.trim() + '\n```\n\n';
    if (tag === 'IMG') return node.alt ? ` [image: ${clean(node.alt)}] ` : '';
    let inner = '';
    for (const child of node.shadowRoot ? node.shadowRoot.childNodes : node.childNodes) inner += walk(child);
    const m = /^H([1-6])$/.exec(tag);
    if (m) return `\n\n${'#'.repeat(+m[1])} ${clean(inner)}\n\n`;
    if (tag === 'LI') return `\n- ${clean(inner)}`;
    if (tag === 'STRONG' || tag === 'B') return inner.trim() ? ` **${inner.trim()}** ` : '';
    if (tag === 'CODE') return '`' + inner + '`';
    if (BLOCK.has(tag)) return `\n\n${inner}\n\n`;
    return inner;
  }

  const root = document.querySelector('article, main, [role="main"]') || document.body;
  let text = walk(root).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (root !== document.body && text.length < 500) {
    text = walk(document.body).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const truncated = text.length > maxChars;
  const desc = document.querySelector('meta[name="description"]')?.content || '';
  return {
    title: document.title,
    url: location.href,
    description: desc,
    selection: String(getSelection() || '').trim().slice(0, 10000),
    text: truncated ? text.slice(0, maxChars) : text,
    truncated,
  };
}

export function extractForms() {
  const clean = (t) => (t || '').replace(/\s+/g, ' ').trim();
  const visible = (el) => {
    if (el.type === 'hidden') return false;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (r.width > 0 || r.height > 0) && s.visibility !== 'hidden' && s.display !== 'none';
  };

  function labelOf(el) {
    if (el.id) {
      const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (l) return clean(l.innerText);
    }
    const wrap = el.closest('label');
    if (wrap) return clean(wrap.innerText);
    if (el.getAttribute('aria-labelledby')) {
      const t = el.getAttribute('aria-labelledby').split(/\s+/)
        .map((id) => document.getElementById(id)?.innerText || '').join(' ');
      if (clean(t)) return clean(t);
    }
    if (el.getAttribute('aria-label')) return clean(el.getAttribute('aria-label'));
    // Nearest preceding text in the same container
    let p = el.parentElement;
    for (let i = 0; i < 3 && p; i++, p = p.parentElement) {
      const t = clean([...p.childNodes].filter((n) => n !== el && !n.contains?.(el))
        .map((n) => n.textContent).join(' '));
      if (t && t.length < 120) return t;
    }
    return clean(el.placeholder || el.name || el.id || '');
  }

  // The counter lives on the isolated world's window, so IDs stay unique across extractions.
  const nextId = (el) => {
    if (!el.dataset.ainId) {
      window.__ainSeq = (window.__ainSeq || 0) + 1;
      el.dataset.ainId = 'f' + window.__ainSeq;
    }
    return el.dataset.ainId;
  };

  const groups = new Map();
  const containers = [...document.forms];
  const fields = [...document.querySelectorAll('input, select, textarea, [contenteditable="true"]')]
    .filter((el) => !['submit', 'button', 'reset', 'image', 'file'].includes(el.type) && visible(el));

  for (const el of fields) {
    const form = el.form || el.closest('form');
    const key = form ? containers.indexOf(form) : -1;
    if (!groups.has(key)) {
      groups.set(key, {
        name: form ? clean(form.getAttribute('aria-label') || form.name || form.id ||
          form.querySelector('h1,h2,h3,legend')?.innerText || `Form ${key + 1}`) : 'Fields outside a form',
        fields: [],
        radios: new Map(),
      });
    }
    const g = groups.get(key);
    const base = { label: labelOf(el), required: el.required || el.getAttribute('aria-required') === 'true', disabled: el.disabled };

    if (el.type === 'radio') {
      const name = el.name || nextId(el);
      if (!g.radios.has(name)) {
        const fieldset = el.closest('fieldset');
        const f = { ...base, id: nextId(el), type: 'radio',
          label: clean(fieldset?.querySelector('legend')?.innerText) || name, options: [], value: '' };
        g.radios.set(name, f);
        g.fields.push(f);
      }
      const f = g.radios.get(name);
      el.dataset.ainId = f.id;
      f.options.push(base.label || el.value);
      if (el.checked) f.value = base.label || el.value;
    } else if (el.tagName === 'SELECT') {
      g.fields.push({ ...base, id: nextId(el), type: el.multiple ? 'multiselect' : 'select',
        options: [...el.options].map((o) => clean(o.text)).filter(Boolean).slice(0, 80),
        value: [...el.selectedOptions].map((o) => clean(o.text)).join(', ') });
    } else if (el.type === 'checkbox') {
      g.fields.push({ ...base, id: nextId(el), type: 'checkbox', value: el.checked ? 'checked' : 'unchecked' });
    } else {
      g.fields.push({ ...base, id: nextId(el),
        type: el.isContentEditable && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA' ? 'richtext' : (el.tagName === 'TEXTAREA' ? 'textarea' : el.type || 'text'),
        placeholder: el.placeholder || '', value: el.isContentEditable ? clean(el.innerText).slice(0, 500) : (el.type === 'password' ? (el.value ? '••••' : '') : el.value) });
    }
  }
  return { title: document.title, url: location.href,
    forms: [...groups.values()].map(({ radios, ...g }) => g) };
}

export function fillForm(values) {
  const setNative = (el, v) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype
      : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    setter ? setter.call(el, v) : (el.value = v);
  };
  const fire = (el) => {
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  };
  const norm = (s) => String(s ?? '').trim().toLowerCase();
  const truthy = (v) => ['true', 'yes', 'sim', 'checked', '1', 'on', 'x'].includes(norm(v));
  const mark = (el) => {
    el.style.outline = '2px solid #FFC400';
    el.style.outlineOffset = '1px';
    setTimeout(() => { el.style.outline = ''; el.style.outlineOffset = ''; }, 4000);
  };

  let filled = 0;
  const missing = [];
  for (const [id, value] of Object.entries(values)) {
    const els = [...document.querySelectorAll(`[data-ain-id="${CSS.escape(id)}"]`)];
    if (!els.length) { missing.push(id); continue; }
    const el = els[0];
    try {
      if (el.disabled || el.readOnly) { missing.push(id); continue; }
      if (el.type === 'radio') {
        const label = (r) => norm(r.closest('label')?.innerText || (r.id && document.querySelector(`label[for="${CSS.escape(r.id)}"]`)?.innerText) || r.value);
        const target = els.find((r) => norm(r.value) === norm(value) || label(r) === norm(value))
          || els.find((r) => label(r).includes(norm(value)));
        if (!target) { missing.push(id); continue; }
        target.click();
        mark(target);
      } else if (el.type === 'checkbox') {
        if (el.checked !== truthy(value)) el.click();
        mark(el);
      } else if (el.tagName === 'SELECT') {
        const wanted = Array.isArray(value) ? value.map(norm) : [norm(value)];
        let hit = false;
        for (const o of el.options) {
          const on = wanted.includes(norm(o.value)) || wanted.includes(norm(o.text));
          if (el.multiple) o.selected = on;
          else if (on && !hit) { setNative(el, o.value); hit = true; }
          hit = hit || on;
        }
        if (!hit) { missing.push(id); continue; }
        fire(el);
        mark(el);
      } else if (el.isContentEditable && el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA') {
        el.focus();
        el.innerText = String(value);
        fire(el);
        mark(el);
      } else {
        el.focus();
        setNative(el, String(value));
        fire(el);
        mark(el);
      }
      filled++;
    } catch {
      missing.push(id);
    }
  }
  return { filled, missing };
}

// Cleaned HTML of the whole document, including hidden elements, shadow roots and same-origin iframes.
export function extractHtml(maxChars) {
  const DROP = new Set(['script', 'style', 'noscript', 'svg', 'link', 'meta', 'template', 'canvas', 'video', 'audio', 'source', 'path', 'head']);
  const KEEP = new Set(['id', 'name', 'type', 'value', 'for', 'href', 'alt', 'aria-label', 'role', 'placeholder', 'title', 'disabled', 'required', 'colspan', 'rowspan']);
  const VOID = new Set(['input', 'br', 'hr', 'img']);
  const WRAP = new Set(['div', 'span', 'section']);

  function ser(node) {
    if (node.nodeType === 3) {
      const t = node.textContent.replace(/\s+/g, ' ');
      return t.trim() ? t : '';
    }
    if (node.nodeType !== 1) return '';
    const tag = node.tagName.toLowerCase();
    if (DROP.has(tag)) return '';
    let attrs = '';
    for (const a of node.attributes) {
      if (!KEEP.has(a.name)) continue;
      const v = a.name === 'href' ? a.value.slice(0, 120) : a.value;
      attrs += ` ${a.name}="${v.replace(/"/g, '&quot;')}"`;
    }
    if (tag === 'input' && node.checked) attrs += ' checked';
    if (tag === 'input' && node.type !== 'password' && node.value && !/ value=/.test(attrs) && !(['radio', 'checkbox'].includes(node.type) && node.value === 'on')) attrs += ` value="${node.value.replace(/"/g, '&quot;')}"`;
    if (getComputedStyle(node).display === 'none') attrs += ' hidden';
    let inner = '';
    for (const c of node.shadowRoot ? node.shadowRoot.childNodes : node.childNodes) inner += ser(c);
    if (tag === 'iframe') {
      try { if (node.contentDocument?.body) inner += ser(node.contentDocument.body); } catch { /* cross-origin */ }
    }
    if (tag === 'textarea' && node.value) inner += node.value;
    if (VOID.has(tag)) return `<${tag}${attrs}>`;
    if (!inner.trim() && !attrs) return '';
    if (WRAP.has(tag) && !attrs) return `\n${inner}\n`;
    return `<${tag}${attrs}>${inner}</${tag}>`;
  }

  let html = ser(document.documentElement).replace(/[ \t]*\n[ \t\n]*/g, '\n').trim();
  const truncated = html.length > maxChars;
  return { title: document.title, url: location.href, html: truncated ? html.slice(0, maxChars) : html, truncated };
}

// Numbered list of elements the AI can point at (ids live in data-ain-id, prefix "e").
export function extractElements(limit) {
  const clean = (t) => (t || '').replace(/\s+/g, ' ').trim();
  const SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=radio],[onclick],h1,h2,h3,h4,nav,header,footer,main,aside,dialog,[role=dialog],[role=grid],[role=navigation],table,form,img[alt],[aria-label],[id*=calend i],[class*=calend i],[class*=date i],[class*=menu i],[class*=modal i]';
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const items = [];
  let total = 0;
  for (const el of document.querySelectorAll(SEL)) {
    if (!visible(el) || el.type === 'password') continue;
    const text = clean(el.innerText || el.value || el.alt || el.getAttribute('aria-label') || '').slice(0, 70);
    const hints = [];
    if (el.id) hints.push('id=' + el.id.slice(0, 30));
    if (typeof el.className === 'string' && el.className.trim()) hints.push('class=' + el.className.trim().split(/\s+/).slice(0, 2).join('.').slice(0, 40));
    if (el.getAttribute('aria-label') && el.getAttribute('aria-label') !== text) hints.push('aria=' + clean(el.getAttribute('aria-label')).slice(0, 40));
    if (el.tagName === 'A') hints.push('href=' + (el.getAttribute('href') || '').slice(0, 50));
    if (el.tagName === 'INPUT') hints.push('type=' + el.type);
    if (!text && !hints.length) continue;
    total++;
    if (items.length >= limit) continue;
    if (!el.dataset.ainId || !el.dataset.ainId.startsWith('e')) {
      window.__ainElSeq = (window.__ainElSeq || 0) + 1;
      el.dataset.ainId = 'e' + window.__ainElSeq;
    }
    items.push({ id: el.dataset.ainId, role: el.getAttribute('role') || el.tagName.toLowerCase(), text, hints: hints.join(' ') });
  }
  return { items, total };
}

export function runActions(actions) {
  const BAD = /url\s*\(|@import|expression\s*\(|javascript:/i;
  const find = (id) => document.querySelector(`[data-ain-id="${CSS.escape(String(id))}"]`);
  let done = 0;
  const failed = [];
  for (const a of actions) {
    const el = find(a.id);
    if (!el) { failed.push(`${a.id}: not found`); continue; }
    try {
      if (a.do === 'highlight') {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        const prev = [el.style.outline, el.style.outlineOffset];
        el.style.outline = '4px solid #ff2d2d';
        el.style.outlineOffset = '3px';
        setTimeout(() => { el.style.outline = prev[0]; el.style.outlineOffset = prev[1]; }, 10000);
      } else if (a.do === 'style') {
        if (!a.css || BAD.test(a.css)) throw new Error('css not allowed');
        for (const decl of String(a.css).split(';')) {
          const i = decl.indexOf(':');
          if (i > 0) el.style.setProperty(decl.slice(0, i).trim(), decl.slice(i + 1).replace(/!important/i, '').trim(), 'important');
        }
      } else if (a.do === 'scroll') {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } else if (a.do === 'click') {
        el.scrollIntoView({ block: 'center' });
        el.click();
      } else if (a.do === 'type') {
        if (el.type === 'password') throw new Error('password fields are never filled');
        el.focus();
        const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(a.value ?? ''));
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } else {
        throw new Error('unknown action');
      }
      done++;
    } catch (err) {
      failed.push(`${a.id}: ${err.message}`);
    }
  }
  return { done, failed };
}
