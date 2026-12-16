# ProtoArt Reel: how the app is built (as of 1.11 / core 1.16)

This document describes ProtoArt Reel as it stands, for review. It says what each part does, where it lives,
and how the parts talk to each other. File paths are relative to the repository root.

## 1. What the app is

ProtoArt Reel is a macOS (Apple silicon) screen recorder and video editor, in the spirit of ScreenFlow. One
person uses it on their own Mac. It records the screen, a camera, a microphone and per-app computer sound to
separate files, edits them on a multi-track timeline, and exports MP4 (H.264 or HEVC), sound-only files, GIF and
APNG. It also has AI features that run on the same Mac: speech-to-text captions, filler-word finding, voice
cleaning, thumbnail painting (ERNIE), text-to-speech (Kitten). There are no accounts and no network use.

The person who owns it is not a programmer. Most work is done by an AI assistant that edits the code in a cloud
copy, runs the tests there, and copies changed files to the Mac. The owner builds with a double-click script
(`Build ProtoArt Reel.command`) and tests by using the app.

## 2. Processes

| Process | Code | Job |
| --- | --- | --- |
| Main (Electron, Node) | `app/main.js` (2,566 lines), `app/engine/*.js`, `app/store.js`, `app/validate.js` | Windows, files, IPC handlers, starting helpers, recording files, exports' files. |
| Editor (Electron renderer) | `app/renderer/*.js` (about 120 files), `app/renderer/lib/*.js` (51) | All UI, the timeline, preview playback, the usual export. Talks to main only through `app/preload.js` (`window.reel`). |
| Workers in the editor | `export-worker.js`, `peaks-worker.js`, `proxy-worker.js`, `stab-worker.js`, `spectral-worker.js` and others | Off the UI thread: the usual export, waveforms, proxies, stabilizing, spectral repair. |
| Recording panel | `app/renderer/hud.html/.js`, `app/hud-preload.js` | Small floating window while recording: timer, mic meter, MARK, PAUSE, STOP. |
| Rust core | `native/reel-core/src/*.rs` (`reel-core`) | Mixing, mastering, loudness, effects, watching videos (motion, cuts), and drawing export frames. Run once per job: job on stdin, answer on stdout/stderr. |
| Swift helpers | `native/reel-audio.swift`, `reel-frames.swift`, `reel-encode.swift`, `reel-speech.swift`, voice helpers | Mac-only work: per-app audio taps and Audio Unit plug-ins (reel-audio), decoding video frames (reel-frames), encoding MP4 with AVAssetWriter (reel-encode), Apple speech recognition. |
| Python helpers | `app/ai/*.py` | Optional AI models (ERNIE thumbnails, Kitten voices, CrisperWhisper word-for-word speech). Use Protoart Studio's Python when present. |

The build script compiles each helper separately. A helper that fails to compile is left out with a note in a
log file (`*-helper-log.txt`); the app then uses a slower fallback for that feature. The Rust core is built only
if its tests against the JavaScript pass.

## 3. The project

A project is a folder `Name.reel/` with `project.json` (the document) and `media/` (recordings, imports, rendered
audio, proxies). The document is plain JSON: `media[]`, `tracks[]`, `clips[]`, `markers[]`, `captions[]`, `canvas`
(size, frame rate, background), `master`, `range` (In/Out). Clip types: `media`, `text`, `callout`, `element`
(graphics), `shape`. Clip properties can be keyframed (`keys`). Editing is pure functions over the document in
`app/renderer/model.js`, with undo as whole-document snapshots. Saving writes `project.json` and keeps backups in
`Backups/`.

## 4. Recording

`app/renderer/recorder.js` uses Electron's screen capture (`getDisplayMedia`) and `MediaRecorder` for screen and
camera, an AudioWorklet (`rec-worklet.js`) for the microphone written as WAV, and `reel-audio` for per-app sound.
Chunks go to main through IPC (`rec:chunk`) and are appended to files. The pointer is recorded to
`*-cursor.json`. Afterwards the MP4 is repaired/remuxed if needed. A disk watch warns at 5 GB free and stops at
1.5 GB. After a recording the microphone can be transcribed in the background (`vbbackground.js`).

## 5. Preview and editing

The editor draws the preview on a canvas with `app/renderer/compositor.js` (`drawFrame`), decoding video with
WebCodecs (`lib/sources.js`: `VideoSource` per clip, with recovery from bad frames). Audio plays through Web Audio
(`player.js`), with track effects in an AudioWorklet. The timeline UI is `timeline.js` (2,420 lines). `app.js`
(2,438 lines) wires everything together.

## 6. Export

There are two ways to export a movie.

### 6.1 The usual way (JavaScript)

`app/renderer/exporter.js` opens the export (main: `export:begin` makes a hidden `.part` file next to the
destination), starts `export-worker.js`, which draws every frame with `drawFrame`, encodes with WebCodecs
(`VideoEncoder`, `AudioEncoder`), muxes with `lib/mp4.js` (`Muxer`), and sends the body to main in chunks. At the
end main writes the head (`ftyp`, `moov`) in front of the body (`export:finish`; `engine/prepend.js` when space is
short). Sound is mixed in JavaScript, or by the core (`core:mixToMedia`) and handed to the worker as a file.

### 6.2 Through the Rust core (default on since 1.15; `rustVideo` setting)

1. `lib/videoplan.js` (`videoJob`) plans every frame with `lib/frameplan.js` (`framePlan`): which clips show,
   where, with what look, filters, effects ("ink" shapes from `lib/fxshapes.js`) and masks. A frame the core
   can't draw gets a reason (`why`) and is drawn whole by the editor instead ("whole frames"). The plan is
   split into parts: a new part starts when the next frame would need more than 48 decoders, more than about 3
   GB of decoded pictures, or a clip that goes backwards. More than one part per 2 s of video, or more than half
   whole frames, sends the export the usual way.
2. The sound is mixed and mastered by the core first (`core:mixToMedia`), to a WAV.
3. Main (`core:videoExport`, `engine/videoexport.js`) starts one `reel-encode` (AVAssetWriter), then for each
   part: one `reel-frames --rgba` per source clip (decoding to raw BGRA at the size needed), and one `reel-core`
   reading the decoders on file descriptors 3, 4, …, the job on stdin, and the editor's drawing on the last
   descriptor. The core writes raw frames to the encoder's stdin. The parts run one after another into the same
   encoder.
4. The editor draws what the core can't (titles, call-outs, graphics, device frames, the text reveal's words)
   with `drawFrame(..., { overlayOnly: true, slot })` in `exporter.js` (`sendOverlays`), packs each frame's
   drawing as pictures with positions (overlay.rs format), and sends them through IPC (`core:overlay`) to main,
   which writes them into the core's pipe. "Slots" let a drawing go under or between core layers.
5. If anything fails, the export restarts the usual way from the beginning, with the reason shown.
6. Afterwards chapters and captions can be added inside the MP4 (`engine/mp4text.js`), and a .mov/.m4v gets its
   file type set.

Frames are compared to the editor's drawing in tests to within a few levels (PSNR around 50 dB).

## 7. Sound

Mixing (`lib/mixplan.js` plans it; the core or JavaScript runs it): clips with gain, fades, pan, ducking, speed
and time maps (pitch kept or tape), track effects (EQ, compressor, de-click, de-esser, gate, Voice Clean
(RNNoise), DeReverb), a mix bus, then the master (`lib/master.js`, `native/reel-core/src/master.rs`): de-click,
input, tone, compressor/limiter, filters, stereo, then a loudness target (BS.1770) and a true-peak ceiling. Audio
Unit plug-ins run in `reel-audio` (separate process). JavaScript and Rust are tested to give the same samples.

## 8. Settings, safety and privacy

Settings are in `localStorage` (`prefs.js`). Main checks every IPC call comes from the editor window
(`fromEditor`) and validates arguments (`validate.js`). Files the editor can reach are limited to the project's
media and files the person picked. Electron fuses are set (no RunAsNode, no inspect). The app is signed ad hoc.

## 9. Testing

`tests/*.test.mjs` (86 files, `node --test`) cover the model, plans, mixing (sample-exact against Rust), muxing,
frame drawing (Rust vs the editor's maths), and pieces of the main process. `cargo test` covers the core. There is
no test that runs the real Electron app, the Swift helpers, or the full Rust export on macOS; those are checked
by the owner using the app. Pixel comparisons with Chromium run in the assistant's scratch area, not in the repo.

## 10. Known recent failures (November 2026)

- The Swift frame reader stopped compiling (a vImage call), silently disabling the Rust export.
- `core:overlay` rejected every call (it expected a string id; export ids are numbers), so the core waited for
  ever; found only by sampling the process on the Mac.
- A long 4K export through the core used 45 GB of memory and froze the Mac (48 decoders at once).
- A 2-minute wait added as a safety net stopped long exports that were working.
