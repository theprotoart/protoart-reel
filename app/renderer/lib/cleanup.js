// (1.12) What CLEAN UP does to one recording after it's written down word for word: the ums marked CUT, and the long
// pauses shortened, inside that recording's own clips only (never across into something else on the timeline), with
// sped-up clips left whole (time-lapses are quiet on purpose). Pure: the panel asks, then cuts these ranges.
import { mergeRanges, pauseRanges, withoutSpans } from './words.js';

export const PAUSES = { normal: { longer: 0.9, keep: 0.35 }, tight: { longer: 0.45, keep: 0.2 } };

/**
 * ums: the list found ({ t, end, cut, kind }…, timeline seconds); words: the recording's words on the timeline;
 * spans: its clips as [start, end]; protect: spans to leave alone (sped-up clips).
 * → { cuts: the ums to cut, kept: the ones to listen to first, pauses: ranges, ranges: all of it merged, seconds }
 */
export function cleanupPlan(ums, words, spans, protect = [], { pauses = 'normal' } = {}) {
  const inside = (t, end) => spans.some(([a, b]) => t >= a - 0.01 && end <= b + 0.01);
  const mine = ums.filter(u => inside(u.t, u.end));
  const cuts = mine.filter(u => u.cut), kept = mine.filter(u => !u.cut);
  let ps = [];
  if (pauses !== 'off') {
    const opt = PAUSES[pauses] || PAUSES.normal;
    // each clip's own words: a gap between two clips of the recording isn't a pause (something may sit there)
    for (const [a, b] of spans) {
      const w = words.filter(x => x.t >= a - 0.01 && x.end <= b + 0.01).sort((p, q) => p.t - q.t);
      if (w.length) ps.push(...pauseRanges(w, opt));
    }
    ps = withoutSpans(ps, protect).filter(r => r.end - r.t >= 0.1);
  }
  const ranges = mergeRanges(withoutSpans([...cuts, ...ps], protect));
  const seconds = ranges.reduce((n, r) => n + (r.end - r.t), 0);
  return { cuts, kept, pauses: ps, ranges, seconds };
}
