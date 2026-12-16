// (1.19) The top bar's search box: type what you want to do and pick it (or press Return for the first). It finds every
// menu command, tool-bar button and panel key, by name or by other words for it, and always offers the help too.
import { el } from './ui.js';
import { HELP } from './explain.js';
import { searchCommands, mergeEntries } from './lib/cmdsearch.js';

const KEY = { Command: '⌘', Cmd: '⌘', CommandOrControl: '⌘', Control: '⌃', Ctrl: '⌃', Alt: '⌥', Option: '⌥', Shift: '⇧', Backspace: '⌫', Delete: '⌦', Return: '↩', Enter: '↩', Escape: 'Esc', Space: 'Space', Up: '↑', Down: '↓', Left: '←', Right: '→' };
/** "Command+Shift+E" → "⇧⌘E" (the Mac's order: ⌃⌥⇧⌘). */
export function prettyKeys(acc) {
  if (!acc) return '';
  const parts = String(acc).split('+');
  const key = parts.pop();
  const order = ['Control', 'Ctrl', 'Alt', 'Option', 'Shift', 'Command', 'Cmd', 'CommandOrControl'];
  return parts.sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(p => KEY[p] || p).join('') + (KEY[key] || key.toUpperCase());
}

export function installCommandSearch(app, input, showHelp) {
  let menu = null; // the menus' commands, asked for once
  const entries = async () => {
    if (!menu) {
      try { const r = await app.api.shortcutsGet(); menu = (r?.menu || []).map(c => ({ cmd: c.cmd, label: c.label, where: c.menu, keys: prettyKeys(c.def) })); }
      catch { menu = []; }
    }
    const buttons = [...document.querySelectorAll('[data-cmd]')].filter(b => !b.closest('.cmd-pop')).map(b => ({
      cmd: b.dataset.cmd, label: (b.textContent || '').replace(/\s+/g, ' ').replace(/[▾…]/g, '').trim() || b.title, text: b.title || '',
      where: b.closest('.tgroup')?.querySelector('.tgroup-btn')?.textContent.replace(/[▾\s]+$/, '').trim() || 'Tool bar' }));
    // the panel keys and other main controls (VOICES, AI, THUMB…): pressed for you
    const keys = Object.entries(HELP).filter(([sel]) => /^#btn-/.test(sel) && document.querySelector(sel)).map(([sel, [name, text]]) => ({ id: sel, label: name, text, where: 'Panel' }));
    return mergeEntries(menu, buttons, keys);
  };
  const pop = el('div', { class: 'cmd-pop', role: 'listbox', hidden: true });
  document.body.append(pop);
  let found = [], sel = 0, seq = 0;
  const close = () => { pop.hidden = true; found = []; };
  const run = e => {
    const q = input.value;
    input.value = ''; input.blur(); close();
    if (!e) return;
    if (e.help) { showHelp(q); return; }
    if (e.cmd) app.cmd(e.cmd);
    else document.querySelector(e.id)?.click();
  };
  const draw = () => {
    pop.replaceChildren(...found.map((e, i) => el('div', {
      class: 'cmd-row' + (i === sel ? ' sel' : '') + (e.help ? ' help' : ''), role: 'option', 'aria-selected': String(i === sel),
      onmousedown: ev => { ev.preventDefault(); run(e); }, onmousemove: () => { if (sel !== i) { sel = i; draw(); } } },
      el('span', { class: 'cmd-name', text: e.label }),
      e.where ? el('span', { class: 'cmd-where', text: e.where }) : null,
      e.keys ? el('kbd', { text: e.keys }) : null)));
    const r = input.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + 6)}px`;
    pop.style.left = `${Math.round(Math.max(8, Math.min(r.right - 380, window.innerWidth - 388)))}px`;
    pop.hidden = !found.length;
  };
  const update = async () => {
    const q = input.value.trim(), my = ++seq;
    if (!q) { close(); return; }
    const list = await entries();
    if (my !== seq) return;
    found = searchCommands(list, q, { limit: 8 });
    found.push({ help: true, label: `Search the help for “${q}”`, where: 'Help' });
    sel = 0;
    draw();
  };
  input.placeholder = 'Find a command or help  ⌘F';
  input.setAttribute('aria-label', 'Search for something to do, or for help');
  input.title = 'Type what you want to do (“remove background”, “export”, “clone voice”) and press Return, or pick from the list. The help is at the bottom of the list.';
  input.addEventListener('input', update);
  input.addEventListener('focus', () => { if (input.value.trim()) update(); });
  input.addEventListener('blur', () => setTimeout(close, 120));
  input.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'ArrowDown' && found.length) { e.preventDefault(); sel = (sel + 1) % found.length; draw(); }
    else if (e.key === 'ArrowUp' && found.length) { e.preventDefault(); sel = (sel - 1 + found.length) % found.length; draw(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (input.value.trim()) run(found[sel] || { help: true }); }
    else if (e.key === 'Escape') { input.value = ''; input.blur(); close(); }
  });
  window.addEventListener('resize', () => { if (!pop.hidden) draw(); });
  return { entries, close };
}
