// (1.20) FIND SHORTS, the pure parts: titles for the moments found.

/** A plain title from the opening line: its first words, tidied (used when the writer isn't set up). */
export function plainTitle(text, most = 8) {
  const first = String(text || '').split(/(?<=[.?!])\s/)[0].replace(/^(so|and|but|okay|ok|um|uh|well|like),?\s+/i, '').trim();
  const words = first.split(/\s+/).filter(Boolean);
  const t = words.slice(0, most).join(' ').replace(/[,;:]$/, '');
  return t ? t[0].toUpperCase() + t.slice(1) + (words.length > most ? '…' : '') : 'Short';
}

/** The writer's answer: one title a line, numbered like the request ("1. …"); missing ones left out. */
export function parseTitles(text, n) {
  const out = new Array(n).fill(null);
  for (const line of String(text || '').split('\n')) {
    const m = line.match(/^\s*(\d+)[.):-]\s*(.+?)\s*$/);
    if (!m) continue;
    const i = Number(m[1]) - 1;
    if (i >= 0 && i < n && !out[i]) out[i] = m[2].replace(/^["“]|["”]$/g, '').replace(/^title:\s*/i, '').slice(0, 90);
  }
  return out;
}

