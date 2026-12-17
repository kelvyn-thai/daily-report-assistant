import { isValidValue, MAX_VALUES } from '../config.js';
import { t } from './i18n.js';

const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...kids.filter((x) => x !== null && x !== undefined && x !== false));
  return e;
};

export function multiSelect(root, spec) {
  const st = { open: false, q: '', act: -1, announced: null };
  const live = el('span', { class: 'sr', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const inputId = `ms-${spec.id}-in`;
  const listId = `ms-${spec.id}-list`;
  const show = (v) => spec.show?.(v) ?? v;
  const selected = () => spec.get();
  const rows = () => {
    const q = st.q.trim().toLowerCase();
    const out = spec.options().filter((o) => !q || show(o.value).toLowerCase().includes(q)).map((o) => ({ kind: 'opt', o }));
    const raw = st.q.trim();
    const taken = (v) => v.toLowerCase() === raw.toLowerCase();
    if (spec.custom && isValidValue(raw) && !spec.options().some((o) => taken(o.value)) && !selected().some(taken)) out.push({ kind: 'add', value: raw, why: spec.lock?.(raw) ?? null });
    return out;
  };
  const locked = (v) => (selected().includes(v) ? null : spec.lock?.(v) ?? null);
  const usable = (r) => (r.kind === 'add' ? !r.why : !locked(r.o.value));
  const first = () => rows().findIndex(usable);
  const toggle = (v) => spec.change((l) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]));
  const addCustom = (v) => {
    st.q = '';
    spec.change((l) => (l.some((x) => x.toLowerCase() === v.toLowerCase()) ? l : [...l, v]));
  };
  const move = (d) => {
    const r = rows();
    for (let n = 0, i = st.act; n < r.length; n += 1) {
      i = (i + d + r.length) % r.length;
      if (usable(r[i])) { st.act = i; return; }
    }
  };
  const openList = () => { st.open = true; if (st.act < 0) st.act = first(); };

  function render() {
    const had = root.contains(document.activeElement);
    const sel = selected();
    const known = new Set(spec.options().map((o) => o.value));
    const r = rows();
    const expanded = st.open || sel.length <= 3;
    const input = el('input', {
      class: 'ms-input', type: 'text', id: inputId, role: 'combobox', autocomplete: 'off', spellcheck: 'false',
      'aria-expanded': String(st.open), 'aria-controls': listId, 'aria-autocomplete': 'list', 'aria-haspopup': 'listbox',
      'aria-activedescendant': st.open && st.act >= 0 ? `ms-${spec.id}-o${st.act}` : '',
      placeholder: sel.length ? '' : spec.empty(),
    });
    input.value = st.q;
    input.oninput = () => { st.q = input.value; st.open = true; st.act = first(); render(); };
    input.onkeydown = (e) => {
      const k = e.key;
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (st.open) move(k === 'ArrowDown' ? 1 : -1); else openList();
        render();
      } else if ((k === 'Home' || k === 'End') && st.open) {
        e.preventDefault();
        st.act = k === 'Home' ? -1 : 0;
        move(k === 'Home' ? 1 : -1);
        render();
      } else if (k === 'Enter') {
        e.preventDefault();
        const row = rows()[st.act];
        if (st.open && row) { if (!usable(row)) return; if (row.kind === 'add') addCustom(row.value); else toggle(row.o.value); } else { openList(); render(); }
      } else if (k === 'Escape' && st.open) {
        e.preventDefault();
        st.open = false;
        st.q = '';
        render();
      } else if (k === 'Backspace' && !st.q && sel.length) {
        spec.change((l) => l.slice(0, -1));
      }
    };
    const custom = (v) => spec.custom && !known.has(v) && spec.optionsState() === 'ready';
    const tags = (expanded ? sel : sel.slice(0, 3)).map((v) => el('span', { class: `ms-tag${custom(v) ? ' custom' : ''}`, title: custom(v) ? t('msCustom') : '' },
      el('span', {}, show(v)),
      el('button', { type: 'button', 'aria-label': t('msRemove', { v: show(v) }), onclick: (ev) => { ev.stopPropagation(); spec.change((l) => l.filter((x) => x !== v)); } }, '×')));
    const more = !expanded && el('button', { type: 'button', class: 'ms-more', onclick: () => { openList(); render(); } }, t('msMore', { n: sel.length - 3 }));
    const caret = el('button', {
      type: 'button', class: 'ms-caret', 'aria-label': t('msShow'), tabindex: '-1',
      onmousedown: (e) => e.preventDefault(),
      onclick: () => { if (st.open) { st.open = false; } else openList(); render(); },
    }, st.open ? '▴' : '▾');
    const field = el('div', { class: 'ms-field', onclick: (e) => { if (!e.target.closest('button')) { openList(); render(); } } }, ...tags, more, input, caret);
    const w = spec.warn?.();
    const kids = [el('label', { for: inputId }, spec.label()), field];
    if (st.open) {
      const room = Math.max(0, MAX_VALUES - sel.length);
      const usableOpts = r.filter((x) => x.kind === 'opt' && usable(x) && !sel.includes(x.o.value)).map((x) => x.o.value).slice(0, room);
      const btn = (label, fn) => el('button', { type: 'button', class: 'btn', onmousedown: (e) => e.preventDefault(), onclick: fn }, label);
      const tools = el('div', { class: 'ms-tools' },
        usableOpts.length === 0 ? null : btn(t('msSelectAll', { n: usableOpts.length }), () => spec.change((l) => [...l, ...usableOpts.filter((v) => !l.includes(v))].slice(0, MAX_VALUES))),
        btn(t('msClearAll'), () => spec.change(() => [])),
        el('span', { class: 'cnt' }, t('msSelected', { n: sel.length })));
      const ul = el('ul', { class: 'ms-list', role: 'listbox', id: listId, 'aria-multiselectable': 'true', 'aria-label': spec.label() });
      if (!r.length) ul.append(el('li', { class: 'ms-none', role: 'presentation' }, t('msNoMatch')));
      let group = null;
      r.forEach((row, i) => {
        const rid = `ms-${spec.id}-o${i}`;
        const cls = `ms-opt${i === st.act ? ' act' : ''}`;
        if (row.kind === 'add') {
          ul.append(el('li', { class: cls, role: 'option', id: rid, 'aria-selected': 'false', 'aria-disabled': String(Boolean(row.why)), onmousedown: (e) => { e.preventDefault(); if (!row.why) addCustom(row.value); } }, el('span', { class: 'ms-box', 'aria-hidden': 'true' }, '+'), t('msAdd', { v: row.value }), row.why && el('span', { class: 'why' }, t(row.why))));
          return;
        }
        if (row.o.group && row.o.group !== group) { group = row.o.group; ul.append(el('li', { class: 'ms-grp', role: 'presentation' }, spec.groupLabel?.(group) ?? group)); }
        const on = sel.includes(row.o.value);
        const why = locked(row.o.value);
        ul.append(el('li', { class: cls, role: 'option', id: rid, 'aria-selected': String(on), 'aria-disabled': String(Boolean(why)), onmousedown: (e) => { e.preventDefault(); if (!why) toggle(row.o.value); } },
          el('span', { class: 'ms-box', 'aria-hidden': 'true' }, on ? '✓' : ''), show(row.o.value), why && el('span', { class: 'why' }, t(why))));
      });
      kids.push(el('div', { class: 'ms-pop' }, tools, ul));
    }
    if (w) kids.push(el('p', { class: 'ms-warnbox', role: 'status' }, el('span', {}, t(w.key, w.vars)), w.fix && el('button', { type: 'button', class: 'btn', onclick: w.fix }, t(w.fixLabel))));
    else if (!sel.length && spec.hint) {
      const suggested = spec.suggest?.() ?? [];
      kids.push(el('p', { class: 'ms-hint' }, t(spec.hint), suggested.length > 0 && el('button', { type: 'button', class: 'btn', onclick: () => spec.change(() => suggested) }, t('msUseSuggested', { v: suggested.join(', ') }))));
    }
    root.className = `ms${w ? ' warn' : ''}`;
    const announce = t('msSelected', { n: sel.length });
    if (st.announced !== null && st.announced !== announce) live.textContent = announce;
    st.announced = announce;
    st.rendering = true;
    root.replaceChildren(...kids, live);
    st.rendering = false;
    if (had) {
      const i = document.getElementById(inputId);
      i.focus();
      i.setSelectionRange(i.value.length, i.value.length);
    }
    document.getElementById(`ms-${spec.id}-o${st.act}`)?.scrollIntoView?.({ block: 'nearest' });
  }

  root.addEventListener('focusout', (e) => {
    if (st.open && !st.rendering && !root.contains(e.relatedTarget)) { st.open = false; st.q = ''; render(); }
  });
  document.addEventListener('mousedown', (e) => {
    if (st.open && !root.contains(e.target)) { st.open = false; st.q = ''; render(); }
  });
  return { render };
}
