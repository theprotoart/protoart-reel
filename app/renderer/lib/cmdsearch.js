// (1.19) The search box in the top bar finds things to DO, not just help: every menu command, tool-bar button and
// panel key, by its own name, by what its tooltip says, or by the words people use for it elsewhere ("green screen",
// "chroma key" and "transparent" all find Remove background). Pure: the editor builds the list and runs the pick.

/** Other words for a command (other apps' names for it, plain descriptions). Keyed by command name. */
export const ALSO = {
  spotlight: 'spotlight spot light highlight window lit swap side versus focus dim',
  'privacy-check': 'privacy private personal info information email password api key token secret blur redact hide pixelate censor screen notification check before export',
  'names-from-screen': 'name rounds chapters titles from screen read screen ocr window title heading suggest names',
  'youtube-description': 'youtube description chapters timestamps timecodes upload video description',
  'censor-bleep': 'censor censorship bleep beep swear curse cuss word profanity block out explicit', // (1.23)
  'censor-mute': 'censor censorship mute silence word drop out swear cuss',
  bleep: 'censor swearing profanity curse cuss explicit find swear words',
  'remove-background': 'green screen chroma key keyer key out keying transparent see through cut out cutout matte mask background removal lift subject blue screen',
  'green-screen': 'chroma key keyer key out colour key color key blue screen transparent',
  'clone-voice': 'clone voice copy my voice voice clone train voice voice training voice model',
  voices: 'text to speech tts narrator narration read aloud speak ai voice kitten',
  tts: 'text to speech read aloud speak',
  'voice-over': 'narration narrate record voice mic microphone vo',
  settings: 'preferences prefs options setup configure',
  export: 'render save video save movie mp4 share upload youtube publish output bounce out',
  record: 'screen recording capture camera webcam start recording',
  split: 'cut razor blade slice splice',
  'ripple-delete': 'delete and close gap remove gap',
  'close-gaps': 'remove gaps tighten silence',
  ums: 'filler words um uh clean up speech remove ums',
  'auto-captions': 'subtitles transcribe transcription captions cc speech to text',
  captions: 'subtitles',
  stabilize: 'stabilise shaky steady wobble',
  'match-colour': 'match color colour match grade',
  'colour-wheels': 'color wheels grading lift gamma gain colour correction color correction',
  speed: 'speed up slow down slow motion retime fast forward',
  'speed-custom': 'speed up slow down slow motion retime change speed',
  reverse: 'backwards play backwards rewind effect',
  freeze: 'freeze frame hold frame still',
  pip: 'picture in picture inset corner webcam overlay',
  'versus-reline': 'line up versus sync sounds graphics out of sync drifted realign fix sound timing',
  'versus-clear': 'clear all rounds remove rounds delete rounds reset versus start over take rounds out',
  'part-here': 'step add step insert step new step chapter part moment tutorial documentary review reaction section',
  'story-items': 'items what you need materials list supplies tools ingredients checklist tutorial',
  'insert-story': 'insert tip warning rating verdict pros cons spec price unboxing quote date archive photo timeline interview map replay instant face cam reaction hot take pause point hype meter sponsor subscribe countdown blooper chapters youtube before after keyboard shortcut checkpoint progress',
  'hype-calm': 'hype calm quiet soft gentle energy mood tone down subtle',
  'hype-lively': 'hype lively normal energy mood default',
  'hype-hype': 'hype loud punchy energy mood intense arcade more fun exciting',
  'import-animation': 'import animation hyperframes html web page motion graphics scene gsap lottie',
  versus: 'versus vs comparison compare a vs b rounds scoreboard winner battle head to head',
  'toggle-layout': 'new layout classic layout stages calm simpler interface',
  'characters': 'character poses mascot avatar me',
  'find-shorts': 'shorts clips highlights best moments tiktok reels opus clip repurpose viral',
  'make-vertical': 'vertical 9:16 tiktok reels shorts portrait reframe',
  transitions: 'fade crossfade dissolve wipe',
  titles: 'title text lower third heading',
  'insert-text': 'text title words caption type',
  thumbnail: 'thumbnail youtube cover image',
  aiimage: 'generate image ai picture ernie make a picture',
  spectral: 'noise removal denoise de-noise clicks hum audio repair rx',
  'auto-mix': 'level loudness ducking balance mix normalize',
  'music-fit': 'fit music to length extend music shorten music',
  'punch-zoom': 'zoom in punch in focus area magnify',
  'auto-zoom': 'smart zoom automatic zoom follow cursor',
  'dynamic-zoom': 'ken burns pan and zoom',
  undo: 'undo go back',
  redo: 'redo',
  marker: 'marker bookmark flag note',
  flip: 'mirror flip horizontal',
  'detach-audio': 'separate audio split audio extract sound',
  'save-frame': 'screenshot still export frame snapshot',
  import: 'add media import files open video add files',
  'delete-unused': 'clean up media remove unused files',
  timelapse: 'time lapse timelapse speed ramp',
};

const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9:]+/g, ' ').trim();
// "colour" and "color", "stabilise" and "stabilize" match each other
const variants = w => [w, w.replace(/our/g, 'or'), w.replace(/or\b/g, 'our'), w.replace(/ise/g, 'ize'), w.replace(/ize/g, 'ise')];

/**
 * entries: [{ id, label, where?, keys?, text? }] (text: the tooltip or description). query: what was typed.
 * → the entries that match, best first, each with its score. Every typed word has to be found somewhere; a word found
 * at the start of a word of the name counts most, then a word of the other names, then of the description.
 */
export function searchCommands(entries, query, { limit = 8 } = {}) {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const out = [];
  for (const e of entries) {
    const name = norm(e.label), also = norm(ALSO[e.cmd || e.id] || ''), text = norm(e.text), where = norm(e.where);
    const nameW = name.split(' '), alsoW = also.split(' ');
    let score = 0, ok = true;
    for (const w0 of words) {
      const vs = variants(w0);
      const best = Math.max(...vs.map(w =>
        nameW.some(x => x === w) ? 10 : nameW.some(x => x.startsWith(w)) ? 8 : name.includes(w) && w.length > 2 ? 5
          : alsoW.some(x => x === w) ? 7 : alsoW.some(x => x.startsWith(w)) && w.length > 1 ? 6
            : text.split(' ').some(x => x.startsWith(w)) && w.length > 2 ? 2 : where.includes(w) && w.length > 2 ? 1 : 0));
      if (!best) { ok = false; break; }
      score += best;
    }
    if (!ok) continue;
    // the whole phrase in the name or other names: what was meant
    const phrase = words.join(' ');
    if (name.startsWith(phrase)) score += 6; else if (name.includes(phrase)) score += 4; else if (also.includes(phrase)) score += 4;
    out.push({ ...e, score });
  }
  // shorter names first among equals (Export before Export captions)
  out.sort((a, b) => b.score - a.score || norm(a.label).length - norm(b.label).length);
  return out.slice(0, limit);
}

/** One list from the menus, the buttons and the keys: one entry a command (the clearest name kept). */
export function mergeEntries(...lists) {
  const by = new Map();
  for (const list of lists) for (const e of list || []) {
    const id = e.cmd || e.id;
    if (!id || !norm(e.label)) continue;
    const have = by.get(id);
    if (!have) { by.set(id, { ...e }); continue; }
    if (!have.keys && e.keys) have.keys = e.keys;
    if (e.text && !norm(have.text).includes(norm(e.text))) have.text = [have.text, e.text].filter(Boolean).join(' · ');
    if (!have.where && e.where) have.where = e.where;
  }
  return [...by.values()];
}
