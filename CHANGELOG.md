# Changelog

## 1.14.0 — 2026-12-22

**Versus with three or more (up to eight)**
- **Contestants** in the Versus box: each one's **picture** (click it: from the project or your Mac; it goes into every versus graphic that shows them), **name** and **colour**; **＋ ADD A CONTESTANT**, and × to take one out.
- Everyone competes each round: pick any of them as a round's winner, or Tie. The **scoreboard** becomes one row (each one's picture, name and points, a **+1** as a point lands, a crown over the leader); the **intro** brings each one in with VS between; the **results** list each round and who took it, then the points; the **winner** screen names the one with the most (or the ones level at the top).
- The **spotlight** goes to any of them: a key for each in Next steps, and under each round in the Versus box.
- Select **3 to 8 recordings** and **PUT IN A GRID**: under the scoreboard (3 across; 2×2; 3×2; 4×2), all starting together, each on a track of its own.
- With three or more there are no energy bars, K.O. or glass shatter (they're head-to-head); a round won still gets its hit, splash and sounds.
- **The pointer shows only in the window it's over**, for windows recorded on their own too: several recorded at the same time no longer all show it.

- **A round's spotlight in one press:** in the Versus box, under each round's winner, **◐ Spotlight: [one] · [the other] · None** lights that window all through the round (or none). Where the round has no spotlight yet, one is put in. ⌘Z undoes it.
- Fixed: the spotlight's frame could miss its window (the video spilling out of it) when the two windows were recorded on their own, or the spotlight was made before 1.13.1. It now finds the windows on screen at that moment, wherever they've moved, however big.
- Fixed: choosing which window the spotlight lights (Left · Neither · Right, ⇄) could make the whole spotlight disappear. It now changes the spotlight right there, in one step (⌘Z undoes it), and is kept for later rebuilds; a rebuild that can't make the spotlight again keeps the one you had.
- **⌥-drag a clip to copy it:** a copy stays where it was and the clip goes where you drop it (as in Finder and other editors). A copy of a versus piece (a spotlight, say) is yours: it stays on its track, a rebuild keeps it, and the spotlight keys light it right there.
- A versus video's pieces are **locked to their own tracks**, as a character's poses are: the spotlight on Versus · spotlight, the scoreboard on Versus · score. One that strayed onto another track (a paste, a duplicate, an older version) goes back, at the same time, as soon as the project opens.
- Fixed: a project name pasted from a web page or a chat kept its own (dark) colour and was unreadable until the project was opened again. The name takes plain words only, on one line.
**Versus extras** (＋ INSERT, in a versus video): graphics for telling it honestly, in your versus colours, names and pictures.
- **Stopwatch** (big for the cold open, or small in a corner through a timed round), **Age bar** (how long each has been around, with an "in a year" ghost), **Stamp** (NO SPIN), **"Made by me" tag**.
- **The rules** ticked off one by one, a **Same-seed badge**, a **Category card** (FIRST PICTURE…), a **Speed race**, a **Fan-out** (11 upscalers), a **Memory meter** (does the model fit your Mac?), **Before / after wipe**, a **Round lost** card.
- **Rough edges** (✗ list), the **Privacy row**, the **Weighted scorecard** (the round count, then weighted by what matters most, and the lead flips; it starts from your rounds), **Two trophies**, **Who should pick which**, the **Shared models folder**, and **Ask the viewers**.

## 1.13.1 — 2026-12-21

- **SPOTLIGHT: three keys** in Next steps (and the inspector): **Left · Neither · Right**, for the stretch the playhead is in, with the one lit now on. **⇄ The other window, all the way through** swaps it everywhere.
- The spotlight **frames the windows where they are now**: moved, resized or zoomed after it was made, it follows them.
- The spotlight follows each piece of your recordings: cut a recording, or cut the spotlight itself, and it stays on the right window (it used to start over from the beginning after a cut). Rounds recorded one by one each get theirs.
- Fixed: changing which window is lit could make the whole spotlight disappear.
- Projects with the old spotlight are lined up when they open.

## 1.13.0 — 2026-12-21

**Screen reading, on your Mac** (VisionPsy2 with llama.cpp: downloaded once when you first use it, checked against its published checksums, and nothing leaves your Mac)
- **🔒 Privacy check** (Export, Repair, Next steps, ⌘F): looks through your recordings for email addresses, phone numbers, passwords, API keys, account numbers, addresses, names and pop-up notifications, lists what it found with times, and puts a pixelated **Privacy blur** over the ones you pick, on a Privacy track.
- **Names from the screen:** names your rounds, parts and chapters from what's on screen.
- **YouTube description…:** a description with your chapters, the rounds and the final score, ready to copy.

**Bleep or mute a word**
- Select the word (In–Out, or the clip) and **Bleep This Word** (⌃⌘B) or **Mute This Word**: the bleep goes on a **Censor** track right under your voice track, and the voice dips under it. **Take this bleep out** brings the voice back. Also in Sound tools and on the clip's right-click.

**Windows and panels**
- **Export opens in a window of its own**, so it can go anywhere on your desktop, and Esc in the editor can't cancel it. Any box can pop out into its own window (⧉, or drag it past the edge of Reel's window).
- Panel windows no longer flash unstyled as they open.
- Fixed: an "Unknown file handle" export error, where one task could close another's file; the message is clearer if it ever comes back.

**Home and timeline**
- The style carousel turns in a ring, the styles hiding behind each other, and it's narrower; **▾ HIDE** folds it away (remembered).
- **One home screen:** the styles, **Record my screen**, **Edit a video**, Open / Empty / From template and your projects are in one panel under a slim ProtoArt Reel plate, so your projects show without scrolling.
- **◐ SPOTLIGHT** on the tool bar (with a versus video), in the Versus box and on the spotlight's right-click: light the **left** or **right** window (or neither) from the playhead to where the light next moves, **⇄ swap** the lit window everywhere, undo your changes, or turn the spotlight off. Your choices stay through a rebuild.
- Versus pieces stay on their own tracks: dropping one over another no longer moves it onto a new video track.
- The comic words follow the spotlight's side at the right time.
- Small tracks show their buttons (M, H, lock, volume) while the pointer is on the track's header.
- **Fix & finish** (Sound, Repair) stack one per row when the Add panel is narrow, so their text no longer overlaps.

## 1.12.0 — 2026-12-16

**Versus videos, round by round**
- **⚔ Rounds on the ruler.** Each round is a bright label on the ruler: drag it to move the round (everything in it goes with it), drag an end to change where it starts or ends, right-click to pick who won, rename it, recolour it (one round or all of them) or take it out. **⚔ VS ROUND** on the tool bar (and **⚔ ＋ ROUND** on the playhead) starts a new round at the playhead; **Put a recording in here** or **Record it now** puts a take in and everything after it moves over.
- **Arcade fight look:** a fight-night **weigh-in**, a split-screen **glass shatter** (just once, near the end, unless you pick every round), a **K.O.** on the last round, hit-stop and screen shake, **POW** comic words, speed lines, confetti, a spotlight and a crown for the winner, and **FLAWLESS** gold for a clean sweep. **HYPE** (Calm, Lively, Hype) sets how hard it all hits.
- **Energy bars** run from the intro to the Out point, count every round, and the loser's bar empties completely at the K.O.
- **Sound effects:** Off, **Just the slam** (to start with) or All of them, an **Effects volume**, and **Use my own sounds…** to swap in your own for any of them. They're quieter than before, and each sound is grouped with its graphic so the two move together.
- **⟲ RESYNC** (tool bar, Next steps, the Versus box and right-click) puts every graphic and its sound back in line with your ⚔ rounds. Projects that drifted are lined up when they open.
- **Trim any versus piece** and its animation fits the new length; trim the intro and everything after it follows, with no gap. Drag a cut's ⧓ sideways to trim the clip before it.
- **Highlight shorts:** each round's finish and the winner as vertical shorts.

**Story styles and inserts**
- A **style carousel** on the home screen (arcade cabinets, and a film reel for Documentary): Versus, Tutorial, Review, Documentary and Reaction. The style drives the titles, graphics and transitions, and the other styles' pieces stay one click away.
- **＋ INSERT**: steps, chapters, parts and moments, What you'll need, and 26 more inserts for any video.

**Editing**
- **Clip and track colours** (right-click a clip, or a track's name).
- **Transitions on THIS TRACK** as well as this cut or every cut.
- **Several highlights at once** in the picture.
- **Voice-over** is first under Sound, and in Next steps.
- **Fit the music to the whole video** in Next steps (it picks the song for you); the **REMIX** switch says ON or OFF and only goes on music, never on your voice.
- Each track's **⊙** turns its speed controls and time stretching on or off.
- Fixed: a waveform could look silent after a take was recorded again under the same name.


- **Fixed: “versus” found nothing.** The versus video is now in the menu bar (**Insert › Versus Video…**, with **Animation from a File…**), so `⌘F` finds it by “versus”, “vs”, “comparison” or “scoreboard”. HELP has **Make a versus video** and **Record two windows side by side**, each with an **Open it** button; **Getting started** describes the new layout.
- **Fixed: two pointers when recording two windows.** Where the windows overlapped on screen, macOS drew the pointer into both. Both windows are now recorded without it, and Reel draws one pointer, on the window it's over (where they overlap: the one you last clicked in). The spotlight follows the same rule. **Make it a versus video** is now on when you pick two windows (you can switch it off), and a two-window take without it says where to make one: ⌘F › Versus video.
- **Versus videos, built for you** (New recording › Two windows › “Make it a versus video”; later: ⌘F › Versus video, or **Winners and names…** on any piece of it). Before you record: the rounds (one a line) and each side's colour. While recording: press MARK (⌥⇧⌘M) or clap three times as you move to the next round. When you stop, Reel asks who won each round (A / B / Tie; fix the names; **＋ Add a round**, type where one starts, or take one out with ×), then lays it all over the take:
  - the **A vs B intro** (3 s, made room for before the take) with a hit,
  - a **Round title** for each round (a band whips across with ROUND n and its name) with a whoosh,
  - a **Scoreboard** at the top that ticks up with a ding as each round's point lands,
  - a **Spotlight** that follows your pointer: the window you're working in stays bright with a frame in its colour, the other dims (Reel now tracks where both windows are while recording),
  - the **results table** (a ✓ for each round's winner) and the **Winner** badge with sparkle, and your character pointing at the winner.
  The two windows sit a little lower, under the scoreboard. Everything is an ordinary clip on three Versus tracks; changing a winner, a name, a colour or the rounds builds them again (the take isn't moved twice). Scoreboard and Round title are in Graphics › Compare too.
- **Record two windows at once, side by side** (New recording: the **One screen or window | Two windows, side by side** choice beside “What to record”). Click two windows: ① goes on the left, ② on the right. Each is recorded to its own file and lands on its own track, fitted into its half of the picture and grouped with the rest of the take (UNGROUP to rearrange or swap them). Both use the usual recorder, so they start, pause and stop together; closing either window ends the take. A new project with two windows is 1920×1080.
- **Fixed:** adding an animation could fail with “The page didn’t draw anything” (seen on an Intel Mac on macOS 12): the hidden window that draws it is now told to start drawing, gets up to 3 seconds for its first picture, and falls back to a snapshot of the page. If it still can't, the message says what the window reported.
- **An edition for older Macs: Intel, macOS 12 (Monterey) and 13 (Ventura).** Double-click **Make DMG for older Macs.command**: it makes `dist/ProtoArt-Reel-<version>-Intel-macOS12.dmg` (the app is built in `dist/older-macs/`, so your own app isn't touched). It uses Electron 43.9.1 for Intel (the last Electron for Monterey; it gets security fixes until January 2027), downloaded once and checked against its published checksum, and builds the helpers for Intel and macOS 12. On those Macs:
  - macOS 12 records the screen and the microphone; the sound the Mac plays needs macOS 13 (New recording says so, and greys it out).
  - Recording or mixing one app's sound needs macOS 14.2 (the SOUND console and New recording say so, as before).
  - Cutting out a picture's subject needs macOS 14 (Colour key still works).
  - The AI tools (AI pictures, isolate a sound, Kitten voices, word-for-word speech) need Apple silicon; their buttons say so.
  - The Rust core is built for Intel and shipped only if it matches the JavaScript (checked under Rosetta).
- **A simpler editor, made for someone opening Reel for the first time** (the new layout; now what a new install opens in, while anyone who picked Classic keeps it). The deck's analog look stays: tape reels, the glowing clock, the transport keys.
  - **Add**, on the left: Text, Animations, Graphics, Zoom & highlight, Your character, Music & sounds, Your videos & pictures. Click one and it fills the panel; ‹ ADD goes back. **More tools** has everything else (recording, voice, captions, sound clean-up, film cuts, the frame guide, the Classic layout).
  - **Five quick tools over the picture**: Zoom, Highlight, Arrow, Text, Draw.
  - **Next steps** (nothing selected): three, and the rest one click away.
  - The top bar: **‹ PROJECTS** (back to the Projects screen; it saves first), the name, Save, Undo, Redo, search, Help, a red **● RECORD** key and Export. The five steps are gone.
  - On the timeline, a track's buttons and knobs show when the pointer is on it (or when one is on: solo, mute…).
  - **Fix & finish**, under Add: **Sound** (Auto mix, the Mixer, Clean up the sound, fit the music, voice-over, voices, bleeping, the master) and **Repair** (Check & repair, sound back in sync, steadying, troubleshooting).
  - **Track sizes:** every track has the same ⌃ ⌄ keys in its top-right corner when the pointer is on it, and a handle on its lower edge to drag (double-click it: back to the others' height). Track names always show; ↑ and × leave the header (drag ☰ to move a track, right-click to delete one).
  - **Animations** has a page of its own (two tiles a row), in the Classic layout's tabs too.
- **Fixed:** in the new layout, the logo plate didn't move the window.
- **Ready-made animations** (Graphics, at the top: a picture of each). Click one and it's added at the playhead; its words and colour are right there in the panel, and it draws itself again a moment after you stop typing ("Updating the animation…"). Six to start: **Step title**, **Arrow with a note**, **Words pop in**, **Look here (pulsing)** (it loops; starts 4 s long), **Name and title**, and **Countdown 3 · 2 · 1**. Move and size them on the picture like any graphic. Each change makes a fresh drawing, so ⌘Z brings the old words back.
- **Animation from a file** (Graphics › From a file…, or Insert › Animation…). Pick a HyperFrames scene, or any web page that animates, and Reel draws it a frame at a time into the project, see-through wherever the page is, then puts it at the playhead as a graphic you move, size, trim and export like any other (Loop to play it round again). Reel draws the page itself in a hidden window (it's Chromium): no Node, Chrome or FFmpeg to install. It understands a paused timeline on `window.__timelines` (as HyperFrames scenes have), CSS animations and Web Animations, and clips with `data-start` / `data-duration`; up to 2 minutes, up to 4K. The scene's folder is copied in with its frames (the project's Animations folder), and copied projects and archives take it along.
- **Tutorial graphics** (Graphics › Tutorial, first in the list), for showing an AI picture app:
  - **Diffusion reveal**: your picture comes out of noise a step at a time, the step count ticking (STEP 3/4 … DONE ✓), the model under it.
  - **Prompt → picture**: the prompt types itself, the pointer presses Generate, the settings pop in as chips, the picture comes out of noise beside it.
  - **Click path**: "Models › Right-click › Keep a copy on this Mac", each step lit as the pointer clicks it.
  - **Upscale loupe**: a round lens of the upscaled picture sweeps across the original (or a softened copy, with just one picture), with its "4×" label.
  - **Edit with words**: the picture, the change you asked for typed in a bubble, an arrow, the changed picture wiping in.
  - **Model badge**: a model's name and its facts (download size, the Mac it needs, its speed).
  - **One picture → training set**: the one picture in the middle, a dozen more flying out round it (yours, or the one picture seen differently).
  - **Section title card**: "PART 5", the title wiping in, a line under it, an emoji popping.
- **Compare graphics** (Graphics › Compare, near the top), for comparison videos. Drop your pictures in the boxes (from MEDIA, or CHOOSE…) and type the words in the inspector:
  - **Side by side** with two or three pictures, or a **grid of four**: a heading, each picture's name, and a winner (its number, or a * after its name) that gets a ring and a crown. The boxes take your pictures' shape, so square ones stay square.
  - **Before / after wipe**: the line sweeps across to the after and back to halfway, with a handle and both labels.
  - **Versus (A vs B)**: two sides slam in, a VS lands in the middle with a flash.
  - **Pros and cons**: two columns that take turns coming in, ticks and crosses.
  - **Comparison table**: "what | left | right" a row at a time; a * marks the better value, yes / no become ✓ / ✗.
  - **Winner badge**: a crown drops in, a banner unrolls with the name, sparkles round it.
- **Exports with Spot call-outs about twice as fast** (reel-core 1.21; rebuild to get it). A 6-minute 4K tutorial full of call-outs took nearly an hour: each call-out frame was ~10× slower to draw than a plain one. Now:
  - the zoom's soft shadow is three quick box blurs on a smaller copy (as the browser draws it), not ~190 sums a pixel;
  - a wide background blur (8 px and up) is worked out on a 2–4× smaller copy;
  - the dimming is drawn by the core from the call-out's outline, instead of the editor painting a whole 4K frame of black (~35 MB) and sending it every frame;
  - the editor no longer reads its canvas back when nothing's been drawn on it.
  - the zoom: which pixels the outline covers is checked in long runs first (the same answer, a fraction of the checks), and its working room (~200 MB at 4K) is kept from frame to frame rather than made fresh each time.
  The look is the same: the shadow within a few levels of 255, the blur within one on average, the zoom to the bit. A call-out frame went from ~0.74 s to ~0.35 s on a 2-core test machine (its zoom from ~0.39 s to ~0.07 s).
- **New recording in a window of its own**, like Settings: it moves anywhere on the screen, outside Reel’s window too, and opens where you left it (it was a box inside Reel’s window, stuck at its edges). It’s never offered as a window to record.
- **Your character's poses, yours to change:** **+ ADD POSES** adds pictures as new poses (to your own characters and to Reel's own; they show under No category, right-click to sort them). Right-click a pose: **Remove this pose** takes it off the list (⋯ › Removed poses brings it back), **Delete for good…** sends one you added to the Trash, or takes one of Reel's own off the list for good. Videos already using a pose keep it. In the new layout the left panel's tab rows are gone (the stages have those tools).
- **Drawing: take marks off right on the picture.** While drawing, **↶ Undo mark** (or ⌘Z) takes the last mark off and **Clear all** takes them all off, beside Done. A drawing left with no marks isn't kept as an empty clip.
- **Your character: 61 new poses, 17 repeats gone** (232 now). New: laughing and crouching points at you, chef's kiss, sunglasses, arms crossed, jumps and cheers, facepalm, mind blown, dab, shrug, angry fists, hand to ear, scratching head, falling back, peeking from the right and over the edge, hugging a heart, pleading, daydreaming, and outfit changes (red hoodie, denim, varsity, puffer, tracksuit, leather jacket, king on a throne, shopping bags, sneaker boxes). Each is sorted into its categories and pointing direction. Poses that were near-copies of another were taken out; clips already using one keep their picture.
- **A new layout to try** (the NEW LAYOUT key in the top bar; Classic layout switches back, and the classic one stays the default):
  - Five stages across the top: **Record, Edit, Explain, Polish, Share.** The left panel shows only that stage's tools, above the media.
  - **The tools beside the preview**, labelled and always there: Zoom, Spot, Circle, Loupe (the four that sat on the picture's edge), then Arrow, Note, Text, Me (your character's poses), Draw, Markup and the frame Guide. Each lands at the playhead.
  - With nothing selected, the right panel opens on a **Finish this tutorial** checklist: ums, gaps, captions, music, a vertical version, chapters, thumbnail.
  - **Me** opens your character's poses at the top of the left panel: the stage's tools fold to one line while poses (or any presets) show (click it, or a stage, to have them back), and the how-to text moves into each pose's tooltip.
  - The key strip in the right column is folded away: Takes, Fillers, Media, Auto, Voices, Clone, Styles, Cuts, Mix, Mixer, Spectral, AI picture and Thumbnail each sit in their stage.
  - The top bar keeps the project, the stages, Save, Close, the search (⌘F) and Export; the tool bar under the preview keeps the everyday keys. Everything else is in a stage, ⌘F or right-click. Nothing about projects changes.
- Shorts, from studying the AutoClip apps:
  - **Make Vertical follows whoever is speaking.** On camera clips Reel finds the faces (on this Mac, Apple Vision) and frames the one whose mouth is moving, staying on them through a nod or a laugh from the other side and moving across once the other person has talked a while. Screen recordings still follow the pointer; with no faces it follows movement as before.
  - **Never pans across a cut.** The shots are found first and framed one by one: at a cut the frame jumps with the picture.
  - **Highlights cut in the pauses.** Auto Edit's best moments start a breath before the first word and end a beat after the last, inside the pause (its middle when people talk fast), instead of a fixed pad that could clip the next word.
  - **✂ Find Shorts** (EFFECTS ▾ under Make vertical, or search “shorts”): the 3, 5 or 8 best moments of a long video, 15–60 s, ranked, each with a title (the writer's when it's set up, else its opening words) and ▶ to check it. Mark them on the timeline as labels, or export the ticked ones as vertical shorts in one batch. Nothing on the timeline is cut.
- Remove background, refined like Photoshop (reel-core 1.20):
  - **Colour key:** ⌖+ adds more colours to take out (a gradient background, a shadow), ⌖− picks colours that must stay (white stripes on the subject), like Color Range's Add / Subtract from Sample; each shows as a chip, click to drop it. **Match brightness** tells light and dark of the same hue apart (for plain light backgrounds). The same in the preview and the export.
  - **Automatic, on a picture:** a **Pinch ◂ Edge ▸ Expand** slider (−30…+30 px), **▭ Pick the object** (drag a box round the one to keep), **✎ Lasso: keep** and **✎ Lasso: take out** (draw on the preview), and **↺ Start over**. Each is worked from the original picture again, on this Mac.
- Add-on packages locked: `tools/Lock AI packages.command` records the exact package versions of a working Kitten / transcription / sound-separation install; GET then installs exactly those on every Mac (same Python version), so a package released later can't change or break them. The built app no longer carries compiled Python caches (they held this Mac's folder paths).
- AI downloads: a writer model whose download was cut short (its small files there, its weights not) no longer counts as ready, and a model in several parts needs every part. Pressing GET again while one is downloading says so instead of claiming it's ready. Tested with a download that fails halfway, one started twice, and one stopped (tests/aidownload.test.mjs).
- Electron 44.11.6 (security fixes). The first build after this asks you to double-click tools/Get Electron.command once.
- The search box in the top bar finds things to do (`⌘F`, or Help › Find a Command…): type “green screen”, “clone voice”, “preferences” or “export” and it lists every command, tool-bar button and panel key that does it, with its shortcut; Return runs the first. The help is still at the bottom of the list.
- Click-through tests of the editor itself (tests/ui.test.mjs: opening a project, the search box, Remove background, renaming, dragging a marker, every tool-bar button wired up), run where Playwright is installed.
- ✂ Remove background is a switch now, like ScreenFlow's: select a picture or video clip, and **REMOVE BACKGROUND** is first on its Video tab. **Automatic** cuts out a picture's subject (new: Apple's subject lift, on this Mac) or the person in a video; **Colour key** (what was Green screen, now here rather than in Filters) removes a green or blue screen or a plain background, with ⌖ PICK, Tolerance and Softness right under it. Off puts the background back; on again is instant. EFFECTS ▾ › ✂ Remove background and the clip's right-click menu turn it on.
- Export: faster framing in the Rust core (reel-core 1.19). A clip in a rounded, bordered or shadowed box, a clip made smaller to fit, and one with titles over it are drawn in one pass now, about twice as fast (a 4K frame: 270 → 130 ms on two cores); brightness or saturation, about a third faster. The shadow is worked out once while the box stays put. The frames come out byte for byte as before (checked against the old way in over 700 cases).
- Export: pointer effects (spotlight, highlight, clicks, magnifier, the pointer) on a **flipped**, **stabilized**, **brightened** or **(de)saturated** clip are drawn by the Rust core now, mirrored, moved and coloured with the picture as the editor draws them (they made those frames go the slow way).
- **Pitch on its own**: the clip speed panel (click a clip’s ⊙ chip) has a **PITCH** row: up or down in semitones (−12 to +12 on the slider, ±24 typed; buttons for ±1, ±2, ±5, an octave), the speed and length unchanged. Heard live while you play, and exported. A pitched clip shows ♪+5 on the timeline. The Rust core (reel-core 1.18) shifts the pitch itself in the export, the very same as the JavaScript (checked to the 24-bit sample), so a pitched clip no longer sends the sound to the slower path.
- **Each new recording gets a label** on the ruler: the name you type in the recorder’s new **Label** box (“Intro”, “Step 3: export”), or else “Recording 6 · 10:16 PM” as in the media list: drag the label to move the whole take, double-click to rename it. Settings › Playback & Recording turns it off.
- **⊙ on each track** turns the clips’ speed controls on or off: off hides the ⊙ 100% chip and the stretch handle on that track (and ⌘-drag retiming), so nothing gets sped up by accident. Speeds already set stay as they are.
- **Voices: clone one person out of a podcast.** Select several clips of just that person (splice out a few of their lines, ⇧-click the pieces) and press **＋ Clone from the selected clip(s)**: up to 25 seconds of them are joined into one voice, with what each says heard by the Mac. One clip with In and Out marked inside it uses exactly that part.
- **Voices: 📂 Clone from a sound file…**: pick a recording of someone talking (a voice memo, an interview, a video); it’s added to the project’s media, the silence at its start skipped, and about 15 seconds of the speech used.
- Fixed: ● Record my voice did nothing when the microphone saved for recording was gone (unplugged, or given a new id by macOS); it said the microphone wasn’t allowed. It now uses the Mac’s own microphone, and its messages show right under the RECORD button.
- **Settings in a window of its own**: it moves anywhere on the screen, outside Reel’s window too (it was a panel inside the window, cut off at its edges when dragged), stays over Reel, and opens where you left it. Done, Esc or the window’s close button closes it.
- **macOS’s own screen recorder (new, off by default)**: Settings › Playback & Recording › “Record the screen with macOS’s own recorder”. The screen is captured by ScreenCaptureKit and written by the Mac’s encoder (H.264, or HEVC about a third smaller) through a new helper, reel-capture, instead of the browser’s recorder: the frame rate you pick, Retina-sharp, a resized window scaled instead of smeared, and the Mac’s sound recorded with it. The microphone, camera, apps’ sound, pointer, pause, retake and markers work as before. The file is written in 4-second pieces, so a take cut short is still readable. If macOS won’t let it start, Reel says why and records the usual way.
- **Drag markers** by their flag to move them (they snap to clip edges, other markers and the playhead; hold ⇧ to place freely). A click without dragging still jumps there.
- **Markers into splices**: the ◆ Mark markers you drop while recording (⌥⇧⌘M) and ✂ Clap markers can be turned into splices. Right-click a marker › **✂ Splice here**, **Splice at all ◆ Mark / ✂ Clap markers** or **Splice at all markers**; also **✂ SPLICE AT MARKS** in ✂ TAKES and a button under Markers in the project settings. Every track is spliced there (picture and sound stay together), the markers stay, nothing is removed; ⌘Z takes it back.
- **⟷ Join the splice**: right-click a clip next to a splice to make the two pieces one clip again, with the recording’s picture and sound joined together (only where nothing was taken out between them; ⌘Z splits it back).
- Fixed: deleting the project’s name to type a new one made the name box disappear. It stays now; Enter keeps the new name, Esc (or leaving it empty) puts the old one back.
- **Clean up after recording**: once a new recording is written down word for word (in the background, with ⭐ word-for-word speech set up), Reel lists its fillers in 💬 FILLERS and asks “Clean up?”, with how many ums and long pauses it found and how much shorter the recording gets. **Clean up** cuts the ums and uhs and shortens long pauses (or tight pauses, or ums only) in that recording only, picture and sound together, in one ⌘Z; “like”, “you know” and sounds stay in the list to listen to first. **Show me the list** opens 💬 FILLERS instead; **Not now** leaves it. It always asks and never cuts by itself. Settings › Processing turns the question off.
- Switched-off tracks are unmistakable: **H** lights purple, **M** orange and **S** yellow when on (before, H looked the same on or off in the light theme); a hidden, muted or solo-silenced track says so on its lane (“HIDDEN & MUTED · click to turn back on”); and while any track is off, a bar over the timeline names them, with **SHOW & UNMUTE ALL** (and ↩ SHOW THE ORIGINAL TRACKS after Put parts together).
- Characters: poses never get crossfades (smoothing cuts and EVERY CUT leave Character tracks alone; ones already there go when the project opens). Right-click a track › **☺ Use for characters** to make any track a Character track (☺ by its name): new poses, and Auto Edit's, go on it. A new pose lasts as long as the clip under the playhead (to its end), not a fixed 4 s. Right-click a track › **Remove transitions & crossfades on this track** clears them from the whole track (and they stay off).
- Right-click a track › **Remove picture effects on this track**: takes the looks and filters, colour levels, zooms and pans, device frames, pointer effects, and rounded corners, shadows and borders off every clip on it (size, place, crop, flip, cut-outs and stabilizing stay). ⌘Z brings them back.
- 16 **Like & subscribe** poses (188 in all; a new category): The ProtoArt with LIKE and SUBSCRIBE buttons, signs and thumbs-ups. Auto Edit puts one in when you ask people to like or subscribe, and may end on one; each pose Auto Edit picks for something particular now starts with the sentence that says it (before, a short sentence before it could start it early) and doesn't linger over the next one.
- The ProtoArt has 32 more poses (172): more pointing (left, right, up), shrugs, gasps, shocked, wondering with a question mark, facepalm, double thumbs up, cheering, flexing, sunglasses, call-me, and four **Peeking** poses (a new category): peeking in from the left or right goes flush against that side of the frame, peeking over the edge sits on the bottom. Auto Edit leaves the peeking poses out (they need their edge).
- Fixed: the Rust export failed (“Bad export source”) when a clip that starts at its very beginning crossfades in, as character poses do: during the crossfade it was asked for a moment before its own start. It now holds its first frame there, as the editor does.
- **🎙 VOICE-OVER** only records: it opens the voice-over recorder at the playhead and the take goes on a Voice-over track of its own. Nothing is hidden, muted or put together any more. Putting parts together is its own command: **PARTS ▾ › ▣ Put parts together (compound clip)** (or ▣ PUT PARTS TOGETHER on the guide bar, or right-click the ruler).
- New clips never land on the Character track: a recording’s sound now goes on an ordinary track (before, a microphone could end up among the poses).
- The ProtoArt REEL logo plate in the top bar moves the window again, like the rest of the bar (it wasn't counted as part of the bar you can drag by).
- **Auto Edit › Character** (Off / Calm / Lively): your character through the whole video, in the bottom-right corner, changing pose with what you say: waving hello at the start, counting at “step one… step two”, pointing at the screen at “look here” or “click this”, surprised at “wow”, thinking at a question, frustrated at “ugh, an error”, and goodbye or Like and Subscribe at the end; plain talking poses in between, never the same one twice in a row. Calm changes about every sentence or two, Lively every few seconds. Running Auto Edit again (or REDO ONLY › Character poses) replaces them.
- Where the character stands: **Character stands** in Auto Edit, and **New poses stand** on the ☺ CHARACTER tab: ◧ Left, ▣ Centre or ◨ Right along the bottom. A character in the middle points up at the screen (and isn't turned); one in a corner points across at it. Changing a pose keeps it where it is, so you can drag it anywhere and it stays there.
- **☺ CHARACTER** (a new tab in the Media panel): poses of a character for talking-head videos. Reel comes with The ProtoArt (100 poses) sorted into categories (Pointing, Happy, Thumbs up, Thinking, Explaining, Confused, Surprised, Frustrated, Cool, Stop, Shh, Come here, Working, Bye), and pointing poses by direction. Click a pose to put it in at the playhead, standing in the bottom-right corner on its own Character track; stop on the character and click another pose to change it from there (or select its clip to change the whole clip). The new pose takes the same place, with its head the same size (sitting and crouching poses are drawn bigger to match), and pointing poses turn to point at the middle. **+ ADD YOUR CHARACTER** brings in a folder of your own poses; right-click any pose to set its categories and which way it points.
- The ProtoArt has 20 more poses (120): four talking poses, counting 1–4, holding up a blank sign, phone and tablet, watching the laptop, walking in and out, heart hands, an idea, clapping, OK, sleepy and listening; with new categories Counting, Holding up and Bored (Bye is now Hi & bye). Each pose can carry its own size, so his head stays the same size from pose to pose however the picture was cropped.
- And 20 more (140): ten face close-ups (smile, big smile, surprised, talking, skeptical, wink, ooh, angry, cringe, content), thinking, cheering, explaining, shh, a Like and Subscribe sign, hands up, finger guns, stressed, sad and cool with sunglasses.
- 🎙 VOICE-OVER with nothing selected and no parts kept now offers to record a voice-over over the whole edit (from the playhead) instead of only showing a note.
- Several pictures selected together now resize together: dragging the box in the viewer grows, moves or turns all of them (each from where it was; ⌥-drag crops them all), and the inspector’s new **Position & size (all N)** section sets one scale, place, rotation and opacity for all of them (with Fit the frame, Centre, Reset rotation and ↔ Flip). The right-click menu on the box (Centre, Fit, Fill, Remove crop, Reset rotation and opacity) and double-clicking the centre dot or the turn handle do all of them too. Before, only the one under the playhead changed.
- **↔ FLIP** (on the tool bar beside ▣ NEST, ⌥⌘F, right-click a clip, or ↔ Flip side to side under Position & size): the selected picture or video mirrored side to side, so a person or character faces the other way; press again to put it back. Works with crop, turning, rounded corners, shadows and borders, in the preview and in both kinds of export (the Rust core draws it too; checked against the editor’s drawing). Pointer effects on a flipped recording are drawn by the editor in the export.
- Rust core: a call-out that blurs what’s round it, about 3× quicker at 4K (800 → 280 ms a frame on 2 cores): the blur goes down the columns where they are instead of turning the whole picture twice, and how much of each pixel the outline covers is worked out 16 pixels at a time where it can be (the magnifier uses that too). The same picture to the bit (tests compare with the old way).
- Rust core: a magnifying call-out (Callout · Area or Magnify with zoom) took up to 2 s a 4K frame in the core (its soft shadow worked out on one core, every pixel, 155 points each); now over all the cores, skipping where the answer is known (nothing under the shadow, or the magnified picture covering it): the same picture to the bit, about 6.5× quicker on a 2-core machine and more on a Mac’s 8. The export log showed it: the plain frames took 16 ms each, those took 2 s.
- Rust core: the usual frame (one picture at about its own size, nothing over it) drawn in a tighter loop, row by row: background either side, the picture between, the source’s x/255 looked up instead of divided; the same bytes, about 20% quicker again on the test machine.
- A damaged recording gets a preview copy after all: when macOS’s converter stops at a frame it can’t decode (“Cannot Decode”), Reel’s helper rescues the copy frame by frame, skipping past each damaged moment (the preview holds the picture there) and says how much it skipped. Only a file with no readable picture at all is refused now, with a plainer message, and 🩺 Check & repair lists a video whose copy couldn’t be made (it said NOTHING TO REPAIR).
- Rust core 1.17: a text reveal with a radial shutter at the same time is drawn by the core too (the words cut to the iris by the editor, the blades through the words; checked against the editor’s drawing, PSNR 52.6 dB). The um matcher is gone from the core with the feature (its `umfind` job, about 260 lines).
- Teaching Reel your ums by ear is gone: 🎙 TEACH MY UMS (the key, the menu item, the button in the Ums panel), the 〰 FILLER marking tool and its red bands on the timeline, and the ✦ / ✗ teach buttons on each found filler. It never found them reliably; fillers are now found from what was said, by the ⭐ word-for-word speech model (and the short sounds between words, from the waveform), in 💬 FILLER WORDS and Auto Edit as before.
- **Nested clips** (▣ NEST on the tool bar, or ⌥⌘N): the selected clips fold into one clip (violet, ▣) that moves, trims, splits, deletes and copies as one, with everything inside playing and exporting exactly as before (their tracks, cuts, fades, sound settings). The inspector names it and says what’s inside; ▣ BREAK APART (⌥⌘N again) puts the clips back as they play. Nests can hold nests. Files used only inside a nest still count as used (Delete unused media, the library’s Unused, Check & repair, archives). Put parts together for a voice-over now makes one nested clip.
- Put parts together for a voice-over (**🎙 VOICE-OVER** on the tool bar beside ✚ CLIPS, **🎙 PUT TOGETHER FOR A VOICE-OVER** on the guide bar when parts are kept, PARTS ▾, or right-click the ruler; **↩ SHOW THE ORIGINAL TRACKS** on the guide bar goes back): the parts kept (or the selected clips) are copied end to end from the start onto new tracks under everything, grouped so they move as one; the other tracks are hidden and muted, an empty Voice-over track is added, and Reel offers to record the voice-over. Nothing original is changed (⌘Z or “Show the original tracks” brings it back). A take never lands on a muted voice track now, and a sound clip’s sync partner is the picture shown as it is (not one on a hidden track).
- Jump: **◀ PART 2/11 ▶** in the top bar (or ⌘← / ⌘→) puts the playhead on the previous or next part kept for Auto Edit and scrolls the timeline to it; with no parts kept, it steps through the selected clips, then markers, then cuts.
- Frame guide: the **FRAME GUIDE** button in the top bar (beside CLOSE; it lights and reads “9:16 GUIDE ON”), **▯** on the right of the picture, or ⌥⌘G, shows a faint green 9:16, 4:5 or square box over the viewer, the rest dimmed, so clips can be framed for TikTok, Reels and Shorts while you edit. Never exported. Export’s vertical version has a new choice, **What’s inside the viewer’s 9:16 guide**, which keeps exactly that box (the project stays wide).
- Rust core export, faster: the usual frame of a screen recording (one picture, moved and scaled, nothing on it: 86% of a typical edit’s frames) is drawn straight to the finished picture instead of through the working canvas, about twice as fast at 4K and the same to the byte; a frame drawn again is shared with the encoder instead of copied. The export log now says where each part’s time went (waiting for clips, drawing, waiting for the encoder).
- Rust core export: a clip read at its own size (a screen recording shown about full size, the usual case) skips the high-quality scaler in the Mac’s frame reader and copies its rows as they are.
- Rust core export, sturdier: when the Mac’s video decoder turns a clip away part way (“Cannot Decode”, often because another app needed it), the clip’s reader starts again where it was instead of failing the export.
- Exports go the usual way again by default (Settings › Processing › “Draw MP4 exports with the Rust core” is now off, also for anyone who had it on by default). A 6-minute 4K edit took 24½ min through the Rust core against 14 min the usual way, because the core does colour looks on the processor; it will be switched back on once it’s faster.
- Fixed (the real cause of long Rust core exports failing and of the 45 GB freeze): the Mac encoder helper (reel-encode) kept every 4K frame it read (28 MB each) until the export ended, so a few minutes in it had taken tens of gigabytes and macOS stopped it without a word (“the encoder stopped taking frames”). It now reuses one frame buffer and lets each frame’s leftovers go as it goes; the frame reader (reel-frames) lets each frame’s leftovers go too. If macOS ever stops the encoder again, the message says so.
- Fixed: a Rust core export longer than a few minutes (one cut into parts) could stop with “the encoder stopped taking frames” and start over the usual way. Between parts the app keeps its own end of the encoder’s input open, and that end can be set not to wait, so the core’s next frame was refused instead of waited for; macOS can also refuse a write for a moment when memory is tight. The core now waits and tries again in both cases; only an encoder that has really gone stops the export.
- Fixed: in a long Rust core export (several parts) with titles, the end of one part’s title drawing could close the next part’s instead, when that part had already started; the next part’s titles then never arrived. Each part’s drawing now goes to its own part, in order.
- When the Mac’s encoder stops partway through a Rust core export, the message now gives the encoder’s own reason and how far it got, and every Rust core export is noted in ~/Library/Logs/ProtoArt Reel/rust-export.log (sizes, parts, how it ended), so a failure can be traced afterwards.
- Safety net: while the Rust core exports, the app checks every 3 seconds how much memory the export is using (its helpers and the app’s own windows). Past half the Mac’s memory (at least 4 GB) it stops that export before the Mac can freeze, says how much it was using, and exports the usual way instead.
- Fixed: a long 4K export through the Rust core could fill the Mac’s memory (tens of GB) and freeze it: each part of the edit read up to 48 clips at once, each holding several 4K frames. A part now reads only as many clips as fit in about 3 GB (about 16 at 4K, more at 1080p), and each clip holds one frame waiting instead of three; the still-frame check keeps a fingerprint instead of a copy.
- Fixed: the frame reader (reel-frames) didn’t build with the current Xcode tools (a vImage call it used is no longer available to Swift), so the Rust core export had no decoder and every export went the usual way, reported as “the Rust core failed”. When the core can’t run, the export now says why, and a failure’s reason stays on the Export window.
- Tool bar: right-click it › Customize Tool Bar… to put any tool from its menus (EFFECTS, AUDIO, TEXT, PARTS, ⚙) on the bar as a button of its own. Help has it, and the master’s De-click and the chapters and captions inside the movie.
- Recording: the floating panel has a microphone meter (green, amber, red) while you record, and MIC? blinks when nothing has been heard for 10 seconds, so an unplugged or muted mic is caught early instead of after the take.
- Rust core export: a device frame (phone, laptop, browser, window) on a clip with a drop shadow is drawn by the core too, the shadow under the frame as in the editor.
- Rust core export: blur, exposure and colour moves (the blur, whip, zoom-through, dreamy, lens defocus, exposure burn, cine fade transitions, and a clip’s own blur) on a rounded, bordered, shadowed or stabilized picture are drawn by the core: the picture cut to its box after the blur, the shadow and border through the filter too, as the editor draws them. The usual screen-recording look with a blur transition no longer hands those frames to the editor.
- Rust core export: the pointer magnifier on a rounded or bordered picture is drawn by the core, cut to the box’s outline as in the editor.
- Rust core export: pointer effects (spotlight, highlight, click rings, the pointer itself) on a picture with a border are drawn by the core, the border over them as in the editor; and a square-cornered border now has square outer corners, as the editor draws it (they were slightly rounded).
- Export: a movie can be saved as .m4v (Apple’s) or .mov (QuickTime) as well as .mp4: pick it in the save dialog. The same movie inside, its file type set to match.
- Export: your markers go inside the movie as chapters, and your captions as subtitles you can turn on (QuickTime, the TV app, iPhone, VLC), with the new “Chapters & captions inside” option (on). The picture and sound are untouched; the .srt beside the movie and the YouTube chapter list are still there.
- Master: a De-click stage runs first on the whole mix (on in every master, old projects included), taking out clicks and pops (an edit without a fade, a plug-pop, a mouth click) before the master and the loudness target bring the level up and make them stand out. Gentle by default so drum hits are left alone; Sensitivity in Master settings if you still hear some. The Rust core does the same, sample for sample.
- Click sounds on a clip with a time map (Elastic Wave, a retime curve) now sound with their picture: each press is placed where the map plays it, in the preview and the export, instead of as if the clip played at its average speed. The Rust core adds them too now.
- Rust core export is on by default (Settings › Processing). Anything it can’t draw still exports the usual way by itself.
- Rust core export skips drawing a frame that would come out the same as the one before (a still screen, a paused moment: the same pictures, the same layout and the same titles), and writes that frame again, so the quiet stretches of a screen recording export much faster.
- Rust core export is faster on the usual screen-recording look: a rounded picture with a drop shadow takes about a quarter of the time it did per frame (the shadow’s blur is worked out a stretch at a time instead of pixel by pixel), and colour filters and looks about half (the core was working out five powers per pixel for gamma even when there was no gamma to apply, then throwing them away). The frames come out exactly the same, to the byte.
- Rust core export: colour, looks, vignette, sharpen and the other filters on a turned phone video are drawn by the core (the same as the editor to within 1/255), instead of those frames being drawn whole by the editor.
- Rust core export: glitch, light leak, film burn, lens flare, radial shutter, letterbox and the other transition effects on a title or graphic are painted by the core too (the editor draws the titles, the core the effects over them), instead of those frames being drawn whole by the editor.
- Rust core 1.15: the text reveal transition is drawn by the core too. The editor draws just the words (and their soft shadow) and the core cuts the clip to them, so those frames no longer have to be drawn whole by the editor (checked against the editor’s drawing: the same to within a shade).
- Rust core export of a long edit: an edit with more than 48 clips used to go the usual way (“too many clips”). Now it’s cut into parts of up to 48 clips each, which the core draws one after another into the same encoder: one export, the same to the byte as in one go (and a clip that repeats starts a new part rather than sending it all the usual way).
- Export on a nearly full drive: finishing an MP4 used to write a whole second copy of it (to put its index in front), so a drive with room for the export but not twice it failed at the very end (“ENOSPC: no space left on device”) after the whole export. Now, when space is short, the index goes in front of the export where it is, needing a couple of MB instead of the export’s size again; and Reel warns before it starts when the drive doesn’t have room for the export at all.
- Labels move their section: drag a 🏷 label on the ruler and everything under it (picture, sound and titles, with their cuts and fades) goes with it, the rest closing up and making room, labels and markers and all. ⌥-drag moves just the label; drag either end to resize it; a click puts the playhead where you click, as on the ruler. In and Out are plain points again (no ◀ MOVE ▶ grip).
- Click the playhead time to type one and jump there: as it shows (02:48:21 is 2 min 48 s, frame 21), or 2:48, or seconds; +5 / −5 moves from where it is.
- Rust core export: turned phone videos (checked against the editor’s drawing, the same to the pixel) and SVG and GIF pictures (handed to the core as a PNG of what the editor shows, removed after the export) are now the core’s too. Only the text reveal and transitions on titles are still drawn by the editor.
- With word-for-word speech set up, a new recording’s microphone is written down in the background while you’re not working (after 15 s without a click, never while playing), so 💬 FILLER WORDS on it is instant. Settings › Processing turns it off.
- GET WORD-FOR-WORD SPEECH still finishes if Hugging Face starts asking for a login or licence agreement before the CrisperWhisper 2.0 download: it gets the first CrisperWhisper instead (open to download, same licence), and says so.
- Recording watches the free space on the drive it records to: below 5 GB it says so (with about how many minutes are left at the rate it’s filling), and at 1.5 GB it stops and saves the recording by itself, before a full drive can cut it off and damage it.
- Reel’s window no longer uses about half a processor core while it’s just sitting there: the FILLERS counter’s glow and the current step in the guide pulsed endlessly in a way that repainted the window 60 times a second. The counter now glows steadily and the guide’s step breathes a few times, then stays lit (0.3% instead of 55% in testing), leaving more of the Mac for exports and the speech model.
- Rust core 1.14: light leak, film burn, vintage film burn, glitch, lens flare sweep, fast wipe, letterbox, radial shutter, glitch blocks and vertigo ramp transitions, and film grain, are drawn by the core itself (checked against the editor’s drawing). Only the text reveal is still drawn by the editor in a core export (with turned phone videos, SVG and GIF pictures, and transitions on titles).
- Rust core export (Settings › Processing, experimental): an edit with a text reveal, a glitch, film burn, light leak, vertigo or radial-shutter transition, a turned phone video, an SVG or GIF, or a clip played backwards no longer sends the whole export the usual way. Just those moments are drawn by the editor and handed to the core; the rest is the core’s. The finished export says how many frames the editor drew.
- Export no longer stops with “Video decoding failed: Decoding error” at a damaged part of a recording: the decoder tries again in software, and if that part still won’t decode, the picture holds its last good frame until the recording is readable again. A message says which recording and where in the edit. (Fixed the same night: a damaged spot could still stop it with “Cannot call ‘decode’ on a closed codec”, as the Mac closes the decoder a moment before it says why.)
- A track plug-in rendering on its own (after you add or change one) shows a clear strip over the timeline: the plug-in and track, clip n of N, a bar, about how long is left, and STOP (what’s left then renders at export). Before, the only sign was a small “RENDERING 49%” on one clip.
- RENDER INTO TRACK works like Pro Tools: the track is rendered through its plug-ins onto a new “· rendered” track right below it, with a window showing how far it’s got, and the original clips are muted and greyed out (kept, plug-in and all; right-click › Back to the original sound, or ⌘Z, undoes it).
- Fixed: after clicking or dragging a graphic or title preset, each press of Space (play) added another copy of it. Space plays again; Return still applies a focused preset. The box drawn for an Area or Magnify callout also can’t be added twice any more.
- Word-for-word speech on an 8 or 16 GB Mac frees Reel’s other AI models from memory before it starts (as recording and export do), and says while it works whether it’s on the graphics chip or the processor; if it had to fall back to the processor (short of memory), Reel says so and suggests quitting other apps.
- Word-for-word speech writes down only the selected clip’s part of the recording (inside the scanned range), not the whole recording: a 2-minute clip takes a couple of minutes, not the time for all 12. What’s written down is kept, and scanning more of the same recording only does the new parts.
- 💬 FILLER WORDS is taller (down to near the bottom of the window, and its corner drags), and while it listens it shows a bar, how far it has got and about how long is left. Word-for-word speech reports every minute of talk ("4:12 of 11:20 of talk") instead of every five, with a moving bar while the model loads. The 🎙 scan button fills along its bottom edge as it goes.
- Word-for-word speech: setup failed its test with "'EncoderDecoderCache' object has no attribute 'layers'" (the newest Transformers changed how Whisper keeps its cache). Its Python environment is now pinned to versions that work together (Transformers 4.49, PyTorch 2.5.1) and is made again once; the model already downloaded is kept. Download sizes corrected (Turbo about 3.3 GB).
- ⭐ Word-for-word speech for FILLER WORDS: nyra's CrisperWhisper 2.0 (the most accurate model for writing down ums, uhs and other disfluencies) set up once on this Mac from the FILLER WORDS panel (⭐ GET WORD-FOR-WORD SPEECH: Large on 16 GB Macs and up, Turbo below; PyTorch on the graphics chip, then offline). With it, fillers are read off what was actually said ([um], [uh], "you know", and sounds like [breath] or [laughter] to keep or cut), timed to the word, instead of guessed by ear. Each recording is written down once and kept beside it.
- Fillers: a taught sound that overlaps ordinary words (all of them together) for more than a quarter of its length is dropped (before, only one word covering half of it counted, so a 1.4 s "um" over "so this is the lighting source" got through); and it can't run longer than 1.4× your longest take of it.
- The 15-times drill counts each one as you say it (a big counter beside RECORD), stops by itself at the count, and after a 3-second countdown goes straight on to the next word still short of 15. ■ STOP ends the run. A word that has its 15 shows "47 ✓" instead of "47/15"; the old one-take-at-a-time list is folded away.
- Teach Reel your ums: 🔁 SAY EACH ONE 15 TIMES — pick a sound (um, uh, or any word or sound you add, like “you know” or a breath), press RECORD and say it over and over with a pause between, soft, normal and loud, slow and quick; Reel splits the recording at the pauses and learns every one (sound and waveform shape). Each shows how many of its 15 it has, the ones still short first.
- Teaching fillers with 〰 FILLER now keeps how each one looks on the waveform too (its loudness from start to end: a steady ummm is a plateau, an uh a quick hump, speech a row of peaks), and a match has to look like one of your takes as well as sound like it. Takes taught before this have only their sound: re-mark a few with 〰 FILLER to give Reel their shape.
- Fillers, a second check besides the sound: taught words and phrases ("you know", "but yeah") are found where speech recognition wrote them, not by ear; taught sounds (um, uh, breaths…) must also have the shape of what you taught — as steady as your takes — so a word said in passing isn't listed as an "ummm".
- Fillers: a sound you taught is only listed when it's about as long as you said it when teaching, and not on top of an ordinary word the speech recogniser heard clearly. (Before, a few takes of "you know" made Reel list dozens of 0.2 s scraps of ordinary speech as "you know".)
- Recording: if the window being recorded changes size during a take (which can damage the screen picture), a notification says so straight away, so it can be stopped and recorded again.
- Recording: as soon as a take is saved, Reel checks the Mac can actually play its screen picture (a moment at its start, middle and end). A damaged take is said at once — an alarm, a notification and a ⚠ window with ● RECORD AGAIN — instead of turning up black or smeared later in the edit.
- Rust core 1.13: LUT files and background removal are done by the core too (the LUT's table sent once with the job; the matte read alongside its clip), matching the editor's GPU pass to a level.
- Fixed: a LUT of the usual odd sizes (17, 33, 65) could come out black in the preview and the editor's export (its table was uploaded as if its rows were padded).
- Rust core 1.13: device frames (phone, laptop, browser, window) no longer send an export the slow way: the editor draws the frame into a slot just under its picture. (A framed clip that also has a shadow or a blur still goes the usual way.)
- Replace file… (and a clean preview copy) now chimes when it's done, says what changed and in how many clips, and lights up the media item and its clips for a moment.
- Moving a section, easier: set In and Out (I, O) and a ◀ MOVE ▶ grip appears on the ruler between them: drag it left or right (the timeline scrolls on at its edges, so the end can go to the start in one drag); a yellow line shows where it goes in. Also PARTS ▾ › ↔ Move In–Out section…
- Clean preview copy: uses a copy already in the project's media folder (any size) before asking macOS, and the preview's own proxy maker does too when it can't read a video. A recording macOS can't read at all now says so plainly.
- Teach Reel your ums: asks for at least 10 takes of each sound (new ones you add too), and marks any sound with fewer as needing more, with how many.
- Rust core 1.13: background graphics (Gradient flow, Tech grid, Bokeh…) no longer send an export the slow way: the editor draws them into their own place in the core's stack (under or between the videos, as on the timeline).
- Rust core 1.13: Motion blur on export is drawn by the core too (four moments a frame, averaged exactly as before), so ticking it no longer sends the whole export the slow way.
- Rust core 1.13: blurring call-outs (Blur outside) and the shaped transitions (wipes, iris, clock, barn doors, blinds, diagonal, fast wipe) are drawn by the core, so an export with them no longer falls back to the slower drawing. Matches the preview to within a level or two (checked frame against frame). Your Video 3 project now exports entirely through the core. Needs Build ProtoArt Reel.
- Callout inspector: Magnify, Dim outside and Blur outside now sit at the top, right under Shape.
- Arrows and lines bend: a green handle in the middle (like Preview's); drag it to curve the arrow, double-click it to make it straight again. The head follows the curve, in the preview and the export.
- FILLERS list: 🧹 CLEAR empties the list, and LISTEN AGAIN is now 🧹 CLEAR & RESCAN (or RESCAN CLIP with "Only the selected clip" ticked): the old list goes and it listens again with everything taught since.
- PROXY is now on the deck under the picture-size menu (as well as ⚙ ▾), with its lamp: green on, amber while it makes a copy.
- A video the preview can't show (black or frozen): a strip on the preview says so, with 🩹 FIX: MAKE A CLEAN COPY (macOS makes a clean, smaller copy the preview plays; the recording isn't changed and export still uses it). Also on a clip's or media item's right-click menu, in PROXY ▾ and in 🩺 Check & repair. Needs the helper rebuilt (Build ProtoArt Reel).
- Fillers counter: a scan of a selected clip counts just that clip (IN CLIP under the drums), a scan of the whole project counts it all. Right-click the counter to reset it to 0000, count the selected clip or the whole project, or clear the list.
- Inspector: when it's narrow, sliders go on their own line under their name instead of shrinking to a sliver.
- 🏷 Labels along the top of the timeline: double-click the ruler (or right-click › Add a label here), name it, colour it; click to go there, drag to move or lengthen.
- ↔ Move a section: In–Out or a label's stretch of the whole edit (picture, sound, titles, with their cuts and fades) moved earlier or later; the rest closes up and makes room. Locked tracks stay put.
- Fillers: what a scan finds shows on the timeline (a strip on its track: red when marked CUT, amber when kept; click to hear it, right-click to cut, keep or drop it). Music and sound-effects clips are no longer searched (beats were being listed as ums). ▶ in the list plays just that one.
- Teaching Reel your fillers now makes it find more, not fewer:
  - What you taught is matched all along your speech, so an um or uh said straight into the next word (no pause around it) is found. Before, only sounds with a pause either side were ever compared with what you taught.
  - A filler marked on the timeline is learned from exactly what you marked (its quiet ends trimmed), not from a nearby "burst" that could take in part of the next word.
  - Each teaching used to make Reel stricter about ordinary speech (it kept the lowest it had ever seen), so the more you taught, the less it found. It now goes by the middle, and it's never stricter than your own taught fillers are with each other.
  - Which filler it is (um or uh…) is decided by the nearest few of each you taught, not the single nearest, so one stray take doesn't mislabel the rest.
- Speech: the Mac's recogniser sometimes gave up part way through a stretch and left up to half a minute of speech with no words (in Video 3, 29 s after “…floating in the air” had none, the “uh” there included). The speech helper now listens again from where it stopped, in half-minute stretches; transcripts made before are made again once. Fixes missed fillers and missing captions there.
- Fillers with your ums taught: the sounds in the pauses your voice didn't match are listed too (kept until you choose CUT). Before, teaching Reel turned that search off, so an um said into the next word or on another mic wasn't found at all.
- Reel remembers where you stopped: a project opens with the playhead where it was when you last left it (Home goes to the start).
- Fillers: the ums the speech recogniser leaves out of its words are found more often: softly said ones (a third of the speech level, not half), longer ones, ones in slightly longer pauses, and the one a cut often leaves at the very start or end of a clip.
- SNAP: a clip moved along the timeline snaps by its end too (a callout's end onto the end of the clip under it). It used to snap only by its start, unless the start happened to be nearer something.
- REW and F.FWD go back or on 5 seconds a press (playing carries on from there) instead of jumping to the very start or end; double-click them (or Home / End) for that.
- 🎙 on a selected clip listens to just that clip's few seconds of its recording, not the whole recording (much faster the first time). While it listens the button says ■ STOP: click it again to stop, and nothing changes.
- 🎙 with a clip selected listens to just that clip's recording (it was listening to every recording on the track). With a recording's picture and microphone selected together, it listens to the microphone.
- Rust-drawn exports now also cover a loudness target (the core mixes and masters the sound to it) and the keystroke display. Only master plug-ins with a loudness target still export the usual way.
- A word cut off by mistake: drag the clip's edge out past the clip next to it and that clip (with its sound, and everything after it on those tracks) moves along instead of being cut off or stopping the drag. Out past the clip before works too: the clip and what follows move right.
- The 🎙 button now looks like a shotgun mic in a long furry windshield on its pistol grip.
- 🎙 Scan for fillers: a shotgun mic in its furry windshield beside the cassette. It listens to the selected clips (or the whole project) and counts the fillers on the counter beside the time, which now stays up while the project has fillers listed; click the counter for the FILLERS list.
- Rust core 1.12: exports with titles, call-outs (Area and Magnify too), graphics, shapes, drawings and burned captions can now go through the Rust core. The editor draws those exactly as in the preview and hands them over frame by frame; the core lays them over the video it draws (a magnifier's lens is drawn by the core, from the frame under it). Checked side by side against the editor's own frames. Still the usual way: keystrokes, background graphics, blurring call-outs and transitions that read the picture under them.
- Presets search: what you type shows (the box was white with light text), and it finds things on the other pages too: “subscribe” on Motion shows the Subscribe graphics.
- Wide and vertical in one go: a vertical preset on a wide project now makes the export vertical by itself (following the action, or over a blurred or zoomed copy, or with bars), and the project stays wide. In Export, ＋ Wide + vertical pair puts ★ YouTube 1080p and ★ TikTok · Reels · Shorts in the batch; EXPORT BATCH… and leave it. The Mac stays awake while exports run and says when the batch is done.
- Make Vertical with In and Out set watches only the clips between them (the part you're exporting); the rest are reframed on their middle straight away.
- The callouts used most are on the preview now, under ✎ and 🎯: ▭ Area and 🔍 Magnify (drag a box right on the picture and it's added at the playhead for 4 s) and 〰 Freehand (draw round what matters).
- Rust core 1.11: MP4 exports drawn by the Rust core (Settings › Processing) now include pointer effects: the spotlight, highlight, click rings, ripples and dots, the magnifier, and the pointer drawn from a recording that kept it separate. They match the editor's own drawing (checked side by side in Chrome). Keystrokes, titles and transitions still export the usual way.
- The deck's buttons (REW, FRAME, PLAY…) no longer stay lit after a click, and Space always plays / stops instead of pressing the last button again.
- 🎯 Punch in on an area: click 🎯 on the preview (under ✎), the new button at the top of Video motion, EFFECTS ▾ or the clip's right-click menu, and drag a box around what to show. The picture pushes in until the box fills the screen, holds and comes back out (or stays in). Quick push is now called 🎯 Punch in & out, and its zoom goes up to 500%.
- A rectangle or ellipse callout (Area, Magnify) now has only sizing handles: drag any corner or side to size it (the opposite side stays put, ⇧ sizes from the centre). Moving single points is just for Freehand shapes.
- Make Vertical and Auto Edit no longer stall on a recording the Mac's decoder gets stuck on: after 15 s with no frames it's stopped and that clip is watched by playing, and Make Vertical gives each clip a time limit, framing it from what was seen.
- ★ Recommended export presets at the top of the list: **YouTube 1080p** (up to 60 fps), **YouTube 4K** (HEVC), **TikTok · Reels · Shorts** (vertical 1080p, 30 fps) and **Instagram feed** (1080p, 30 fps). Each uses Apple's hardware encoder (the fastest) at a high bitrate (the sites re-encode, so starting sharp matters) with high-bitrate sound, and says so under the menu. Choosing the vertical one on a wide project offers Make Vertical first.
- Exports drawn by the Rust core now include still pictures (photos, logos, screenshots: read the right way up by the Mac's image reader); SVG and GIF pictures still export the usual way.
- 🎵 Remix (Fit the music, and the ♪ handle on a music clip) rebuilt so an extension sounds like the song, not a section pasted back to back: Reel now follows the song's beat as it drifts and finds its bars; a join is only made between bar starts whose two bars either side match in sound **and** chords (and loudness); a search picks several different joins spread through the song (playing whole sections again, not one short stretch over and over), never fewer than two bars between joins; and each join is lined up to the sample (the waveforms matched within ±25 ms) with a 40–80 ms crossfade instead of up to half a second, so drums at a join hit once. When the song only repeats in whole phrases and can't land exactly, it plays to the target and fades out over the last bars rather than adding a messy join.
- 🎵 Remix controls as in Premiere: **Segments** (Fit the music: fewer joins for a simple song, more for a busy one), **Match joins on** (sound and chords, the lead, or the chords), and **Variations** (MUSIC tab › 🔀 TRY ANOTHER: the same length joined at other places, up to six). Each join shows as a zigzag mark on the clip; click one to play across it. A fitted song keeps its settings when the ♪ handle re-fits it. TRY ANOTHER is also on a remixed clip's right-click menu, and works on songs fitted before these settings existed. The REMIX switch in the toolbar is now a small boombox: lit amber when on, dark when off. Beside it, a cassette lights up whenever there's a remixed song (the selected one, or the project's only one): one click tries another variation, its reels turning while it works.
- Exports drawn by the Rust core (experimental, **off by default**: Settings › Processing & Performance › Draw MP4 exports with the Rust core). When it's on and an MP4 export uses only what the core draws (video clips with their size, place, crop, rounded corners, borders, shadows, fades, dips, blur and colour filters), the sound is mixed first, then the Mac's decoder reads each clip (reel-frames --rgba, at the size it's shown), Rust core 1.10 draws every frame (each clip read on its own thread, the finished frames written on another) and the Mac's encoder writes the MP4 with the sound (new reel-encode helper). Anything it can't do (titles, pointer effects, still pictures, transitions, motion blur, a loudness target) exports the usual way, and so does any export it fails on. Checked frame for frame: every frame it draws is the frame the core's own frame job draws from the same pictures.
- Rust core 1.9: the frame drawing uses every core of the Mac (the picture's rows shared out between them), and a picture that's only moved and scaled, the usual case, works out where each row and column samples the source once instead of for every pixel. The same frames to the last byte (checked against 1.8 on seven kinds of frame), drawn about 4× faster on one core before the extra cores are counted. Not used for exports yet.
- ✎ **Markup**, Preview's way: the pencil at the top right of the picture opens a markup bar over it. **Sketch** (✎): draw a shape roughly and it comes out clean: a box, an oval, a triangle or other polygon, a star, a line, or an arrow (draw the line, then a quick hook for its head). A chip under it offers **Keep my drawing** for 5 s if you'd rather have it as drawn; a scribble that isn't a shape stays a drawing. **Shapes** (◯ ▾): line, arrow, rectangle, rounded rectangle, oval, star, polygon, speech bubble, thought bubble, the loupe (a round magnifier) and the highlight (everything else dims), added at the playhead. Then the **line** (thickness; solid, dashed or dotted), **outline colour** and **fill colour** (or none) change whatever shapes are selected, and are what new shapes get. Each shape is an ordinary clip: drag it on the picture to move it, its round handles to reshape it; the Shape tab has the same settings plus a star's points and a polygon's sides.
- The tape counter is now the **fillers counter**: it's gone from beside the time until Reel scans for filler words (💬 FILLERS › LISTEN FOR FILLERS, Auto Edit's filler cutting, Remove fillers in the text editor). Then it slides in at 0000, lit amber and labelled FILLERS, and rolls up as fillers are found (the ones heard as words first, then the ones found by ear in your voice), stays on the final count for a few seconds and slides away. Removing fillers (🗑 or REMOVE) brings it back counting down to how many are left, down to 0000 when they're all gone. Click it to put it away sooner; hover it for what it counted.
- 💬 FILLERS shows each filler in its sentence: under every row, the words said just before and after it, with what was picked up lit (struck through once it's marked CUT), and the whole word or phrase written out instead of cut short (“you know”, “kind of”). Click the sentence to go there.

## 1.11.0 — 2026-11-16
- Auto Edit and Smart Zoom watch videos much faster (Rust core 1.8 and a new frame reader): instead of playing each video in the editor at 8–16× and looking at it, Reel has the Mac's own video decoder read the frames as fast as it can and hands them straight to the Rust core, which measures the motion and finds the pointer on every core of the Mac. Same answers as before (checked frame for frame against the JavaScript), and cuts are now found to the exact frame without seeking back. Finding the pointer in an older tutorial runs about 4–6× quicker per frame on top of not waiting for playback. If the frame reader or the core isn't in a build, Reel watches by playing, as before. A video Smart Zoom looks for the pointer in is read once: the same pass gives the picture-watching zooms too.
- Rust core 1.7: the frame drawing does a clip's filters too, line for line as the editor's GPU pass: colour (exposure, contrast, saturation, vibrance, temperature, tint, highlights, shadows), the looks, levels, colour wheels, colour match, black & white, vignette, sharpen, chromatic aberration and green-screen keying, at the size the picture is shown, as the editor does. Checked against the editor's own GPU drawing (53–72 dB alike). LUT files and background removal stay with the JavaScript. Not used for exports yet.
- Bringing in a file that's already in the project (the same name and size, or the same name, kind and length; or the same file twice in one go) asks first: “Already in the project? … Add it again anyway?” SKIP leaves it out (only the copy Reel just made goes; the file you brought in is never touched), ADD ANYWAY brings it in again.
- Remove from project (right-click a file in the media bin) just takes it out of the project's media list: no question, nothing goes to the Trash. The file you brought in stays where it was (the desktop, an external drive; Reel always worked from its own copy), and ⌘Z puts it back.
- Tell Reel what a sound is before you use it: every sound in the media bin has a kind chip (🎙 DIALOGUE, 🎵 MUSIC, 💥 SFX, or ＋ KIND). Click it to go round them, or right-click the sound. Reel guesses where it can (your mic recordings are dialogue, its own sound effects are effects; shown dashed). Dragged onto the timeline (or double-clicked), a sound with a kind goes on a track of that kind: dropped on a track marked for something else (music on the dialogue track), it goes on the right one instead, made and named if there's none (Music, Dialogue, Sound FX), and Reel says where it went.
- Rust core 1.6: the frame drawing does blur, exposure and colour moves (and the transitions made of them, like exposure burn) the way the editor's canvas filter does: a soft blur that spreads past the edges, brightness, then saturation, by the CSS formulas. Checked against the editor's drawing (over 50 dB alike). Not used for exports yet.
- Rust core 1.5: the frame drawing does dips to black and to white (and the flash transitions' white) and stabilized clips (the picture moved against the shake inside its box, which cuts it), the way the editor draws them. Checked against the editor's drawing. Not used for exports yet.
- Callout shapes you can move point by point: a callout shows its real shape on the picture (not just a box), with a handle on every point: drag any of them anywhere; double-click a point to take it out, the outline to add one. A rectangle (8 points) or ellipse (12) becomes free points the moment you drag one, a rectangle keeping sharp corners. A freehand shape keeps what you drew, corners and all, cut down to the points that shape it (no more snapping to a box). New callouts last 4 s and the playhead goes past their fade-in, so they show at once.
- Double-click any slider, anywhere in Reel, to reset it: to its default where it has one (Build in 0.3 s, volume 0 dB, pan centre, scale and opacity 100%, corners 0, push zoom 150%…), else to where it was before you touched it.
- Track heights like ScreenFlow: the corner above the track names has S · M · L (every track small, medium or large) and FIT, instead of the TRACKS slider in the tool bar; ⌃ ⌄ on a track step that one through small, medium, large and extra large. Dragging a track's lower edge and ⌘-scroll still give any size.
- Rust core 1.4: the frame drawing does rounded corners, borders and drop shadows too (picture in picture's look), the way the editor draws them: smooth rounded edges, the border on the picture's edge, the shadow soft and a little below. Checked against the editor's own drawing (over 50 dB alike). Not used for exports yet.
- Callouts, ScreenFlow's way: select a video and open its **Callout** tab: 🖱 **Mouse cursor** (a spotlight that follows the pointer), ▭ **Area** (a box you drag and size on the picture), ✎ **Freehand** (draw around what matters, right on the picture) or 🔍 **Magnify** (a box that magnifies what's under it, with an outline). One click adds it at the playhead over that clip; then dim, blur, magnify, outline, corners, **feather** (new) and build in/out are in its own Callout tab. The callouts already over the clip are listed there to pick.
- Pointer effects (spotlight, magnifier, highlight, click rings) now show on window recordings made before 1.11. Their pointer file didn't know where the window was, so the effects had nowhere to draw. The Screen recording tab says so and finds the pointer in the picture by itself as soon as pointer effects are on (with its progress; or 🔎 FIND THE POINTER IN THE PICTURE), keeping the clicks and keys you recorded; the effects follow it from then on.
- Where did that title's look come from? Select a title (the talking text Auto Edit made, or any other) and the Text tab says which look it is (“Look: Spoken words · green”), with ☆ to keep it in ★ FAVS and FIND IT to show it lit up in Presets › TITLES. Right-click the title on the timeline for the same. Titles made before this are recognised by their animation, font and colours.
- SAVE AS MY LOOK keeps a title's exact style (font, colours, size, animation, not the words) under a name of your own: it goes in ★ FAVS and first on TITLES, for every project on this Mac.
- The inspector, done ScreenFlow's way: a row of icon tabs (Video, Audio, Speed, Video motion, Screen, Callout, Text, Filters & effects), the tab's name, and **+ Action** (⌘K) at the top of every picture tab: put the playhead somewhere, press it, and change any setting on that tab; it animates there. While an action is selected, an amber bar under the header shows what it is, its length and feel, and Done. Sections fold from their titles (remembered), and **Fold all / Unfold all** does a whole tab at once. Names and buttons are plain words now, not all capitals.
- ⤢ **Quick push** (Video motion tab, first thing): **Push in & out** at the playhead (toward the pointer when the recording has one), or just **In** or **Out**. Then set the push's Zoom, In speed, Hold and Out speed (and its feel) with sliders: both halves change together. 🎯 Aim it shows it on the picture to drag; its bars on the timeline drag and trim too. New pushes use your last settings.
- The tools on the right are a slim strip of small keys under REC and EXPORT (Takes, Fillers, Media, Auto, Voices…), so the inspector gets the room; ⚙ › Big tool keys brings the big ones back, now with FOLD ALL / UNFOLD ALL.
- Each track its own height, like ScreenFlow: ⌃ ⌄ on a track's header make that one taller or shorter (⌥-click: back to the others' height), or drag its lower edge. TRACKS, ⌘-scroll and FIT still size them all, keeping each track's own proportion. Saved with the project.
- The library's call-outs (Like, Subscribe, lower thirds, arrows…) are called **Graphics** now (✦ GRAPHICS on the tool bar, GRAPHICS in the presets), so “callout” can mean ScreenFlow's kind: a highlight on the picture.
- 🤬 Bleep swearing (AUDIO ▾, or Edit › Bleep Swearing…), for podcasts and interviews: Reel listens on this Mac, finds the swear words (and slurs; the mild ones like damn and hell too if you ask, plus your own words, and any you'd rather leave in) and bleeps them: the voice is muted for the word on every clip of that recording (the mic and the camera's own sound), with a 1 kHz bleep over it on a Bleeps track. Or just mute them. Captions show the words starred (f***). The bleeps are ordinary clips and the mutes are points on the clip's volume line, so each can be changed; run it again to redo it, REMOVE BLEEPS to take them out, ⌘Z to undo.
- Auto Edit has it too: a Swearing row (Leave it · Bleep · Mute), on by default for Podcast clip, and “Bleeps (swearing)” among the parts you can redo on their own. The captions and talking text it makes show the words starred.
- Zoom moves on the timeline: each one's bar (now amber, with its zoom and length written on it: “🔍 200% · 1.2 s”) has a handle at each end. Drag the right end to make the zoom quicker or slower; drag the left end to start it earlier or later (its end stays); drag the middle to move it. Other actions' bars get the same handles.
- 🔎 Smart Zoom and Auto Edit find the pointer in older videos: a tutorial recorded before Reel, or with another app, has no pointer file, so Reel now looks for the Mac's arrow in the picture itself (it plays the video through once, at 8×), keeps what it found with the video, and follows it the way it follows a Reel recording's pointer. A video with no pointer in its first minute (a camera video) is left to the picture-watching zooms as before. Window recordings made before 1.11 get the same: their pointer is found in the picture, and the clicks and keys you recorded are kept.
- Auto Edit's zooms are much quicker, redoing them above all: each recording is watched once for all its clips (Auto Edit's cuts leave dozens; each used to be opened and played on its own), and what was seen is remembered while the project is open, so redoing just the zooms doesn't watch anything again.
- Zoom moves: playing while the 🎯 editor is open shows the moves as they'll be (it used to keep showing the whole picture, for placing the frames, so nothing seemed to move). Pause, and the frames come back to adjust.
- Rust core 1.3, picture export continues: the core draws a frame itself, each picture placed, scaled, cropped, turned (a phone video too) and faded over the background, where the editor draws it: hard edges for straight pictures and smooth ones for turned pictures, as the editor's canvas does, and a picture made smaller is averaged properly (no shimmer). Not used for exports yet; anything more than pictures (titles, filters, rounded corners…) says so and stays with the JavaScript.
- Smart Zoom and Auto Edit follow your pointer in recordings of a single window too. Reel now notes where the window is on screen while it records (twice a second, only its position and size, never its picture or title), so the pointer lands on the right spot of the window's picture even if you move the window. Before, a window recording had no pointer to follow and the zooms were guessed from the picture, often drifting to the left. Recordings made before this still use the guess.
- Zooms into a recording that doesn't fill the frame (a window that isn't 16:9, with bars beside it) now land on the pointer instead of overshooting past it.
- 🎯 Zoom moves you can see and steer: select a clip with push-ins or pans (like Auto Edit's) and click 🎯 N ZOOM MOVES · EDIT on the picture (or the Zoom moves list in the ACTIONS tab). Each move is a numbered frame on the picture with an arrow from where it was looking to where it goes, its zoom and time; drag a frame to aim it at what matters, drag a corner to zoom in or out. ◀ ▶ step between moves, with its length, ease, ＋ ADD a move at the playhead and 🗑. DONE or Esc to finish.
- Redo only some of Auto Edit: tick “Redo only these parts” and pick the chips (zooms and moves, ums and pauses, transitions, captions, talking text, graphics, call to action, voice). Only those are done again; the rest of your edit stays as it is. Handy after teaching Reel new ums: redo just the cleanup and it finds them.
- Delete every zoom move on every clip, or every action on every clip, from the right-click menu of a clip or an action. It says how many first and asks; ⌘Z brings them back. Removing only the zoom moves keeps your fades and other actions.
- Rust core 1.2, picture export begins: the core reads MP4 and MOV files itself (tracks, codecs, every frame's place and timing; fragmented files, edit lists, B-frames, turned phone videos) and writes MP4 files, the same as the JavaScript to the sample and to the byte. Not used for exports yet: it's what decoding and encoding in Rust build on.
- Rust core 1.1: clips with a time map (Elastic Wave, retime curves) are mixed by the core in sound-only exports too, with their pitch kept or played like tape: the same file as the JavaScript export, to the 24-bit sample. Sound-only export now goes through Rust for everything except master plug-ins (Audio Units) and click sounds on a time-mapped clip.
- ▶ Listen before you place: every sound (and video with sound) in the media panel has a ▶ on its picture. It plays right there, with a bar under the name to jump around in it (click or drag) and the time; click again to pause. Starting another one, playing the timeline or leaving the MEDIA page stops it. Nothing goes on the timeline until you drag it there.
- ↕ TRACKS, the timeline's vertical zoom (beside ZOOM): − / slider / + make every track shorter or taller (22 to 160 px); FIT puts every track in view at once, and a second click goes back. Also ⌘-scroll (or pinch) over the track names, and ⌥⌘− / ⌥⌘= / ⌥⌘0 (View menu). Short tracks fold their headers down to the name and keys, and their clips to just the name. Remembered for next time; Settings › Track height still sets it.
- Auto Edit no longer seems to freeze on “Adding zooms”: it says which clip it's on (“clip 49 of 140”), STOP stops it straight away, a clip that won't play smoothly gets a time limit (its zooms come from what was seen in time) and one that can't be read is skipped instead of stopping the rest. Each recording's pointer file is read once instead of once per clip.
- Swap a title or callout for another: drag a title or element from Presets onto one already on the timeline. “Swap it?” asks first: SWAP keeps your words (both lines), its place, size, timing, length and your own colours; ADD AS NEW INSTEAD puts it beside as before. ⌘Z undoes a swap. Tick “Don’t ask again” to skip the question (Settings › SHOW TIPS AGAIN brings it back).
- ★ Favorites: a ☆ in the corner of every title, element and callout, transition, motion and sound (point at a tile to see it). Click it and that preset is kept on the new ★ FAVS page of the left panel, for every project on this Mac, and comes first on its own page. Click ★ to take it off.
- Number counter: type the number the way you'd say it — 2.84K, 1.2M, 3B, $1,500, 98%, +312%, 4.5 stars — and it counts up to that amount (852 → 1.42K → 2.84K) and lands on exactly what you typed. (It used to read 2.84K as 2.8.)
- Elements: drag one longer and its animation takes longer (typing, counting, drawing, the pointer's clicks, confetti…): past its usual 4 s it plays that much slower. Loops, clocks, tickers, backgrounds and audio visualizers keep their real speed; lower thirds slow more gently.
- 14 new title looks in Presets › TITLES, after the styles of the most-watched channels: Big bold pop, Spoken words (green, yellow, boxed: each word lights up as it's said), One word at a time, Sticker label, Highlighter pen, Underline swipe, Crossed out, Split reveal, Clean slide up, Big question, Tip in a box, Big number. Six new animations (Spoken words, One word at a time, Punch in, Sticker, Split reveal, Clean slide up) and three new accent looks for *starred* words (Highlighter pen, Underline swipe, Crossed out).
- 💬 Talking text (TEXT ▾, or Text › Talking Text…): for videos where people hear you but don't see you. What you say runs along the bottom, a few words at a time, each word lighting up as you say it (timed to your voice); the key words (a question, a number, a tip, a "never") pop up big in the middle, now and then with an emoji. On their own tracks; run it again to make them fresh.
- Auto Edit uses it: Tutorial and the Shorts / TikTok recipes put your words and the key words on screen, Podcast clip the spoken words in a box, YouTube video the key words only. Where the talking text shows your words, captions go in the subtitle file rather than being burned in twice.
- Snapping: a bright line shows where a dragged edge has caught another clip's edge (an element to an element, a callout to a clip…), a marker or the playhead, and edges catch from a little further away.
- ABC✓ Check spelling for the whole video (File › Check Spelling…, or ABC✓ SPELLING in the media panel): every title, element and callout, caption, reveal word and chapter marker, read with the Mac’s own dictionary. Each word it doesn’t know is listed once with every place it’s used; click the right spelling and it’s fixed everywhere at once (⌘Z undoes), or “✓ It’s right” to keep it. Click a place to go to it. Check & Repair now says how many words may be misspelt too.
- The folded media / presets strip is a lit amber key with dark lettering and ▶ arrows, so it’s easy to spot on the dark and the light look alike.
- TT and ABC✓ beside every box you type words into (titles, elements and callouts, captions, reveal text, thumbnail text). TT makes the words ALL CAPS in one click; click it again (Tt) to get back what you typed. ABC✓ checks the spelling with the Mac’s own dictionary (nothing leaves your Mac): it lists each word it doesn’t know, shown as you spelt it, with the likely right spellings to click, one after the other, or “is right: keep it”. Right-clicking a red-underlined word shows the same fixes, plus Cut, Copy and Paste.
- Number counter: it counts across the clip’s whole length and lands on the number just before the end, so dragging the clip longer makes it count slower (it used to finish in 2 seconds whatever the length).
- Double-click an element or callout on the timeline: the inspector opens its CALLOUT tab with the cursor in its text box, ready to type (a title opens TEXT).
- Teach Reel your ums: cut fillers right from its list: SEND TO TRAINING first, then ✂ CUT … FROM THE RECORDING beside it (what you sent stays ticked, so it’s one more click), or ✂ on each one (everything after closes up, picture and sound together; ⌘Z undoes). The list is one tidy line per filler, also in the narrow panel.
- How-to notes (FILLER, CLIPS) show the first three times only, with DON’T SHOW AGAIN; click any note to close it; Settings › General › SHOW TIPS AGAIN brings them back. After the first two fillers, marking one just says “Filler 3 marked”.
- The media / presets panel folds away: ◀ in its top bar hides it to a thin strip at the side (remembered); click the strip to open it. Asking for presets (CALLOUTS, STYLE PACKS…) opens it again.
- Rust (reel-core 1.0): the built-in master (input, tape EQ, tone, filters, compressor, spread, fader) is run by the Rust core too, with or without a loudness target, then the true-peak limiter. A sound-only export now goes through the Rust core for everything except master plug-ins (Audio Units) and time maps. Identical to the JavaScript, tested to the 24-bit sample.
- Rust (reel-core 0.9): track effects (EQ, compressor, de-esser, gate, reverb, delay, limiter, Auto Level, gain, de-click) and every mix-bus effect are run by the Rust core in a sound-only export, identical to the JavaScript to the 24-bit sample, so projects with a voice preset or Auto Edit’s voice chain no longer fall back to the slower mixer.
- Rust (reel-core 0.8): sped-up or slowed clips that keep their pitch (the default) are stretched and mixed by the Rust core in a sound-only export, the same WSOLA as before, identical to the JavaScript to the 24-bit sample.
- Rust (reel-core 0.7): click sounds in a sound-only export are added by the Rust core too, so screen recordings with click sounds no longer fall back to the JavaScript mixer. Identical to it, tested to the 24-bit sample.
- Teach Reel your ums: click a sound under REEL KNOWS to take back what was taught by mistake: the newest take, the last 3 or 5, or forget that sound altogether (the rest stays).
- 📣 CALLOUTS on the timeline tool bar (beside FILLER): opens the call-outs and graphics in the left panel, ready to drag onto the timeline.

## 1.10.0 — 2026-11-16
- Rust, step 3 continued (reel-core 0.6): a sound-only export with a loudness target (YouTube −14, Apple −16, broadcast −23…) is now measured, matched and true-peak limited by the Rust core, with no temporary mix file in between. It writes exactly the same file as before (tested to the 24-bit sample). With the built-in master or master plug-ins on, the JavaScript does it as before; if the core can’t, the JavaScript masters it, so the target is never skipped.
- More variety in Auto Edit: a Variety row for transitions (Same few / Mixed / Surprise me; Mixed by default, so it no longer repeats the same two or three), a new “Mix it up” transition style with fourteen punchy ones (whips, glitches, flashes, shutter, warp zoom, light leaks…), and a Mixed graphics look (the default) that rotates every kinetic title, accent and graphic.
- Fixed (the cause of sound drifting minutes away from its picture): deleting with the gap closed (⇧⌫, or with “close gaps when deleting” on) closed the gap on each track separately, by each clip’s own length, so a screen and its slightly longer mic, or a picture deleted without its sound, slid apart. Now the gap closes on every track by the same amount, as far as every track has room; music, titles and sound effects playing across it keep their place; and if the deleted clip’s own sound (or picture) is still playing there, the gap stays open and Reel tells you to delete both.
- 🩺 Check & Repair (File menu, Edit menu, or the button in the media panel): one look at the whole project. Is every file still in the project folder; every recording with its screen and mic and whether each is on the timeline; sound that has slipped out of sync with its picture; picture that has lost its microphone. REPAIR saves a backup of the edit (the project’s Backups folder), then moves every sound back under its picture (a whole run that slipped together goes back together) and puts back missing microphone from the same recording, in sync, as one ⌘Z. Media files are never changed.
- Fixed: a recording whose sound had slipped minutes away (with no other clips to compare) looked “in sync”. One recording’s files start within a second or two of each other, so anything more is now caught.
- The media panel, redone: a clear list by default (grid if you like): each file with its picture, its name, what it is (SCREEN, MIC…, video or sound, size, length) and whether it’s ON TIMELINE (and how many times), NOT USED or a MISSING FILE. Files are grouped by recording (Recording 3 · 04:21 PM), and DRAG ALL puts a whole recording on the timeline with every file lined up in sync and grouped. A summary on top counts what’s not used and what’s missing (click to see them). Drag the panel’s edge to make it wider. Fixed: with many files the boxes squashed into thin bars.
- Kinetic titles, the short-form look: Slam stack (lines slam in, each sized to fill the width), Speed smear (words shoot in with streaks and a glowing line), Slice glitch, Shatter out and Neon flicker. Accent any word in a title by putting it between stars (*like this*): accent colour, italic serif, highlight box or pill tag. Ready-made looks in TITLES: Pill words, Serif accent, Highlighted word, Slam stack · red word.
- New graphics in ELEMENTS: Starburst, Light streak, HUD frame, Growth chart (counting figure, bars, ring), Word switcher, Scattered cards, Particle ring, and two backgrounds: Glowing horizon and 3D wave grid.
- Auto Edit adds motion graphics: it finds the punchy lines in what you say (questions, “never”, numbers, big claims) and puts them on screen as kinetic titles, with a starburst behind a question, a chart for a percentage and light streaks. Graphics: Off / A few / Lots; look: Bold, Clean or Tech. They go on their own Graphics tracks.
- Every progress bar shows how far along it is and about how long is left (Auto Edit, Smart Zoom, transcribing, exports of sound, conversions…). Auto Edit’s bar now moves while it watches each clip for zooms, the long part on a long recording, and never jumps backwards.
- The presets live in the left panel, CapCut style: tabs beside MEDIA for TITLES, TRANSITIONS, CUTS, ELEMENTS, MOTION, SOUNDS, STYLES, FILM and AUTO. Drag a title, element or sound onto the timeline to put it there (on the track you drop it on), a transition onto a clip (near its start or end), a cut transition onto a cut, a motion preset onto a clip. Clicking still works as before.
- ⇆ Picture and sound back in sync: a sound clip that has slipped out of sync with its recording's picture gets a red badge showing how far (+ late, − early); click it to put it back. Right-click › Put back in sync, or Edit › Put Sound Back in Sync for every clip at once. New recordings remember exactly when each file started, so this is exact for them.
- The clip settings show only what fits the clip you clicked: a sound clip only sound settings (AUDIO, MUSIC, SPEED, FX), a picture only picture settings. Clicking a recording's sound shows the sound's settings even though its picture is selected with it. No more ALL tab mixing everything together.
- Transitions on the timeline, ScreenFlow style: each one is a labelled block at the start or end of its clip. Drag its edge to make it longer or shorter, double-click or right-click it to change or remove it, and drag any transition from ⧓ TRANSITIONS onto a clip (near its start to open with it, near its end to close with it).
- 🎙 TEACH MY UMS folds open as a panel right under its key (press it again, ×, or Esc to fold it away) instead of a window over the editor; it stays open while you mark fillers, and new ones appear in it as you mark them.

- **💬 FILLER WORDS** (was 💬 UMS): it lists ums, uhs, filler words and every sound you taught Reel.
- **Breaths and other soft sounds you taught are found**, even one that runs straight into the next word: Reel listens a second time with a lower bar, for your own
  sounds only (so soft syllables are never taken for ums). Same answers in the Rust core (version 0.5.0).
- **Teach Reel your ums, clearer**: once Reel knows your voice, the recording steps fold away (optional, not a
  do-over). At the bottom, WHAT REEL KNOWS lists every sound taught and how many takes, which need more (3 or
  more is best) and common ones not taught yet, in the bottom row with ↻ at the far left to read it again. Particular words (curse words…) point to
  Find a word, which goes by spelling.
- The trainer's steps show what's learned at a glance: **green** learned (3 or more takes), **blue** started (1 or 2),
  **yellow with a black zig-zag** not taught yet. The chips in REEL KNOWS match.
- **Fixed**: a sound taught from the timeline with a name of its own (yawning, breath…) was learned as an um. It now
  keeps its name.
- **FORGET MY UMS** is red and asks first (it erases everything Reel learned, for every project, and can't be undone).
- **Fixed**: "5 found" with an empty list: when the filter, track or selected clip would hide everything found, the
  list now shows it all.

## 1.9.1 — Rust core (ums, waveforms and loudness, sound-only export), clearer export status, fixes

- **The first piece of Reel in Rust**: `reel-core` (native/reel-core, no third-party crates) now finds your ums
  by ear. It gives exactly the same answers as the JavaScript, about 3× faster, and the editor no longer
  stalls while it listens. Built when Rust is installed (`tools/Get Rust.command`) and shipped only if it
  matches the JavaScript; otherwise Reel uses the JavaScript as before. The plan is in ROADMAP.md.
- **Rust, step 2**: the timeline's waveforms and AUTO MIX's loudness now come from the Rust core, which reads
  the media file itself (WAV in Rust; AAC and the rest through Apple's own decoder, not the browser's) and does
  both in one pass, about 2.7× faster. Same answers as before; the JavaScript workers stay as the fallback.
- **Rust, step 3**: sound-only exports (WAV, and AAC through Apple's own encoder instead of the browser's) are mixed
  and written by the Rust core when the project uses nothing it can't do yet: the same file to the 24-bit
  sample, about 2.2× faster. Projects with track effects, mastering, pitch-kept speed changes or click sounds
  export as before.
- 〰 FILLER: right-click › ✂ Cut this filler (or all of them) cuts the sound out of the recording, keeping what
  Reel learned from it; Unmark keeps the sound. Fillers now move with the clip they were marked on (moved,
  trimmed, re-timed or split).
- **No more clicks at cuts**: every clip's sound starts and ends with a tiny 6 ms fade (in playback and export), and
  in playback a clip leaving the playhead fades out in a few ms instead of stopping dead.
- **Teach Reel other sounds**: besides um and uh, name your own (breath, sneeze, cough, lip smack…) in the
  trainer's list or a filler's right-click menu. Like ums, they're marked CUT in 💬 UMS (REMOVE cuts them) and Auto
  Edit cuts them; set any one to KEEP to leave it in.
- **Long recordings come back faster**: STOP brings the editor back at once with "Saving your N-minute
  recording…", and the recording is rewritten in large reads (a few hundred, not one per frame).
- The tape reels turn counterclockwise, as on a real deck.
- **Iris** and **Letterbox** in the transitions picker (Iris was called Circle; Letterbox closes black bars in from the
  top and bottom).
- A sound-only export now says which mixer made it: "mixed by the Rust core", or "mixed the usual way" and why
  (a loudness target, track effects…).
- **Fixed**: a stray "null" under the export Preset (and, in some cases, in the voice list and the title writer).

## 1.9.0 — Teach Reel your ums, 〰 FILLER, track names and a RESUME that always resumes

- **🎙 Teach Reel your ums**: record "umm" and "uh" a few times (slow, normal, quick) and read one sentence. Reel
  learns them in your voice (a sound fingerprint, compared with dynamic time warping, calibrated against your own
  speech) and finds them by ear in 💬 UMS and AUTO EDIT, even where speech recognition wrote nothing. On this Mac.
- **💬 UMS filters**: chips for Um · uh, Like · you know, Your ums and Sounds; the track menu filters the list;
  **Only the selected clip**; and **Find a word** (the, like, so…) to keep or cut every time it's said.
- **Far fewer false "sounds"**: only short pauses between heard words are checked (a long stretch with no words was
  turning every syllable into a "sound").
- **〰 FILLER**, like ✚ CLIPS for ums: drag across each um on the voice track (a red band with a black zig-zag),
  hear it with ▶, fit its edges, then send the ones you tick to the trainer (FROM YOUR RECORDING: um, uh or "not
  an um" for each), so a guest who can't read lines still gets learned. ✦ on a found um teaches it too. ✗ on a match tells
  Reel "not an um" and it never matches that again. Every trainer step has ↺ to record it again.
- **🏷 MARK** in 💬 UMS puts markers on the ruler at the ums instead of cutting them (they aren't chapters).
- **Tracks name themselves**: Video 1, Video 2… then Audio 1, Audio 2…, top to bottom, until you rename one.
  Right-click the track names (or an empty part of the timeline) to **Delete empty tracks**.
- **RESUME always resumes**: the first click on the recording panel now presses its button even while another app
  is in front (macOS was spending it on bringing Reel forward), and the panel changes at once. If the Mac ended the
  screen capture during a pause (it locked or slept), RESUME saves what was recorded and carries straight on in a
  new part right after it, instead of stopping and going back to the editor.
- **Electron 44.11.2** (browser security fixes); `tools/Get Electron.command` fetches it into Reel's own folder.

## 1.8.1 — Section zoom, Audition-style volume and crossfades by dragging

- **Drag a clip partly over the next one to crossfade them**, picture and sound together, even for a recording's
  linked picture and microphone. Dropping a clip mostly on top of another still layers it on a new track.
- **Dynamic zoom on part of a clip**: it uses your In–Out range, or two seconds from the playhead. Move it with
  START / END AT PLAYHEAD, spread it over the WHOLE CLIP, or add ↩ ZOOM BACK OUT.
- **◆ KEYS on every track** opens its keyframe lane (Zoom, Volume or Pan, picked in the lane's Show menu), like
  Audition's envelopes. It opens by itself when you add a dynamic zoom.
- **A volume line on every sound clip**, like Audition's: drag it up or down (¼ dB a pixel, ⇧ for fine), click to add
  points, drag them, ⌥-click to delete, right-click for curves.
- **Smoother fades**: dragging a fade redraws only that clip, so the handle follows the mouse.
- **The effects rack** is only as tall as its effects (plus one empty slot), folds to one line listing them, and
  slots drag into another order.
- **REC and EXPORT side by side** at the top of the tool panel.
- **Easier to read**: every label checked for contrast in the light and dark finishes, and the faint ones made
  darker (the light finish's dim text, track buttons, tool group names, knob values, REC / EXPORT subtitles…).

## 1.8.0 — Dynamic zoom, Ums, Clips and a modular tool panel

- **🔍 Dynamic zoom**, like DaVinci Resolve (EFFECTS ▾, the inspector, right-click a clip, ⌥⌘Z):
  - a green **START** frame and a red **END** frame over the whole picture; the clip zooms and pans from one to
    the other, with an arrow showing the move and each frame's zoom on its label;
  - one frame is active at a time (the bar at the bottom switches them), so they never get in each other's way;
    drag inside to move, a corner to resize (⇧ from the centre); frames can go past the edges and zoom out;
  - **Linear, Ease in, Ease out or Ease in & out**, and **⇄ Swap**.
- **Zoom lane**: pick **Zoom (keyframes)** under a track to see each clip's zoom as a line. Click to add a key, drag
  keys sideways and up and down, ⌥-click to delete, right-click for the curve. Ease in and Ease out curves now
  work on every keyframe.
- **💬 UMS** (beside TAKES, Edit › Ums and Fillers…, ⌥⌘U): Reel lists every um, uh, er and hmm, fillers like
  "you know" and a standalone "like", and short sounds between words (often ums the speech recogniser leaves out).
  Play each, switch CUT / KEEP, remove one with 🗑, or remove every one marked CUT at once. ⌘Z brings them back.
- **✚ CLIPS** (was Keep a part, hidden in PARTS ▾) is a green key on the timeline tool bar and a button in Auto
  Edit: drag across the timeline over each part of a long video you want.
- **The tool panel is modular**: its keys sit in groups (Edit, Voice, Style, Sound, Picture) that fold away, drag
  into another order, or hide (⚙), with REC and EXPORT always there. Labels no longer get cut short.
- **Windows move**: drag Auto Edit, every dialog and the TAKES and UMS panels by their title bar (double-click it
  to put one back).
- **Security audit** (SECURITY.md): checked the whole list for a desktop AI app, with tests that guard each finding.

## 1.7.0 — Style packs, film cuts and Randomize

- **🎬 Style packs**: a whole look in one click, with live previews: **Nature Documentary**, **Fizz Commercial**,
  **Movie Trailer**, **Retro VHS**, **Sports Highlight**, **Travel Vlog** and **Breaking News**.
  - Each sets the transitions on every cut, a colour look (with grain or letterbox), camera moves, titles and title
    cards, graphics, and sound effects.
  - Optionally it snaps the cuts to the music's beat, as roll edits so nothing else moves.
  - Applying another style replaces it. **Remove style** takes it off; ⌘Z undoes it.
- New graphics, used by the packs and also in Presets › Elements:
  - a documentary lower third with a gold rule;
  - a typed location stamp;
  - a map pin and a travel route map with a moving plane;
  - fizz bubbles, the VHS screen (tracking lines, PLAY ▶, date and tape counter);
  - a score bug, a replay badge, and a news ticker.
- New sound: **Tape stop**.
- **✂ Film cuts** (a key on the right, Presets › FILM CUTS, Clip › Film Cuts):
  - **L-cut**, **J-cut**, **Smash cut**, **Jump cut** (with punch-in), **Cut on action**, **Cutaway / insert** and
    **Cross-cut** (two scenes turn about, ever faster).
  - **⚡ Auto L & J cuts** puts them, taking turns, on every cut between clips with sound.
  - The L / J sound overlap is adjustable (0.5–3 s).
- Dragging a video or picture onto another one on the timeline (from Media, Finder, or moving a clip) now lays it
  on top: on a free track above, or a new track made just above. Before, it could slide to a later time or go on a
  track underneath, where it was hidden.
- Picture handles in the preview: dragging a corner or side resizes from the opposite corner (it stays put);
  hold ⇧ Shift to resize from the centre. They show when the picture is selected together with its sound, and the
  inspector shows its settings (with PICTURE IN PICTURE › FULL). Right-click a picture in picture › Full frame undoes it.
- Drag a selection box from anywhere in the empty timeline, including the space below the last track.
- **🎲 Randomize** for transitions on every cut (Auto packs, style packs, Settings › Timeline): from "in order"
  through "same feel" to "surprise me", with lengths varied a little too.

## 1.6.3 — Eight more transitions

- In the transition presets, the ⧓ picker on every cut and the clip's Transitions:
  - **Fast wipe**: a hard, quick sweep with a bright slanted edge.
  - **Glitch blocks**: pieces of the picture jump sideways and flash in colour.
  - **Warp zoom**: rushes into one point of the frame; the next shot zooms back out from it.
  - **Slide + shake** (like CapCut): the new shot pushes the old one off, then lands with a quick shake.
  - **Vintage film burn**: burning holes, projector flicker, grain and faded colour.
  - **Movement match cut**: both shots keep moving the same way and hand over mid-move.
  - **Graphic match cut**: the shots' middles line up and the old one melts into the new.
  - **Vertigo ramp**: a dolly zoom that speeds up; the middle holds still while the edges rush in.
- Fast wipe, Slide + shake and the two match cuts show both shots at once, so they use a little of each clip past
  the cut (like a crossfade).
- Auto Edit packs: **Trending** (slide + shake, fast wipes, warp zooms, glitch blocks) and **Vintage**.

## 1.6.2 — Radial shutter transition

- **Radial shutter** (a camera's iris), in the transition presets, the ⧓ picker on every cut and the clip's
  Transitions: seven metal blades turn and close over the clip going out until they meet in the middle, then open
  on the next clip. With sounds on, it gets a camera shutter click.

## 1.6.1 — Isolate or remove a sound by describing it

- **👻 Isolate a sound** (AUDIO ▾, right-click a clip, or the AUDIO tab in the panel on the right): type what you hear
  ("dog barking", "keyboard typing", "music", "voice") and Reel pulls just that sound out of the clip, or takes it
  out and keeps everything else. The result goes on a new track under the clip, in step and grouped with it, and the
  clip's own sound is muted (unmute it to compare; ⌘Z undoes). The idea of AudioGhost AI, using Meta's SAM-Audio
  on this Mac's graphics chip through mlx-audio (AudioGhost itself needs an NVIDIA card). One-time GET: Small
  (any Apple silicon Mac, about 2 GB) or Large (32 GB Macs, about 7 GB); then offline, nothing uploaded. Fast or
  Best quality; long clips are done in 10-second parts with a progress bar.

## 1.6.0 — Two lines of work together: clap notes, colour match, retime, fit music, voices

Brings together the two versions that were both called 1.5.9: the one with Kitten voices (released as 1.5.9 and
1.5.10, below) and the one with clap notes, colour match, retime and fit music (these notes). Plus:

- **Fade curves, like Audition**: drag a clip's fade handle (top corner) sideways for its length and up or down to
  curve it: from a fast start (rises early, smooth on music) through straight to a slow start. The shape is drawn
  on the clip and heard the same in playback and export; double-click the handle for a straight fade again. Also
  Fade in / out curve sliders in the AUDIO tab.
- **🎵 REMIX switch** next to SNAP (like Audition's Remix): on, the right end of any music or sound clip is the ♪,
  so dragging it makes the song longer or shorter seamlessly; off, the end trims the clip as normal. Remembered.
- **The panel on the right opens on the tab for what you select**: AUDIO for a sound clip, VIDEO for a video or a
  picture (ALL for a mix). A tab you pick by hand stays while the same clips are selected.
- **Fix: renaming a project** from its title now renames its folder too (when you close it or quit), so the
  Projects screen shows the new name.
- **Right-click menus** no longer show runs of empty divider lines.
- **🎵 Fit music to a length** (seamless music extension, like DaVinci Resolve): select the music › the **MUSIC** tab in
  the panel on the right (🎵 FIT TO THE VIDEO in one click), or AUDIO ▾ › Fit music to a length…, and choose the end of the video, the In–Out or a length you type. Reel finds the beat and where the
  song repeats itself, and plays a section again (or skips one) right there with short crossfades, so the join can't
  be heard; the intro and the real ending stay. The last fraction of a second is made up with a pitch-kept speed
  change of at most 3%. Or **drag the ♪ on the end of a music clip** to where the music should stop (it snaps to the end of the
  video): on release the song is re-fitted to that length, longer or shorter, again and again from its original source.
  The result is ordinary grouped clips (move a join, or ⌘Z).
- **〰 Elastic Wave** (like Fairlight's): right-click an audio clip › Elastic Wave, press on the waveform and drag (or
  double-click to drop a marker on a word or beat, and drag that): the sound on each side stretches or squeezes to meet it, pitch kept, the ends pinned.
  Each part shows its speed.
- **⤳ Retime curve** in the inspector: clip time across, source time up; drag points or press anywhere on the line
  and drag, double-click to add or remove,
  presets Ease in, Ease out, Speed ramp, Slow-mo middle and Straight. Picture and sound follow it in the preview and
  the export (sound pitch-kept with the same WSOLA stretch as speed changes; Keep pitch off gives a tape sound).
  Splits, trims, rolling edits and speed changes keep a clip's timing map in step.

- **Notes on screen with a clap** (cooking, crafts, tutorials). Clap, then say what should appear on screen:
  “Ingredients: two eggs, a cup of flour and a pinch of salt.” AUTO EDIT › Claps › **Show as notes** turns each
  clap into a note card (a title and a list that comes in one item at a time) with what you said, and cuts the claps
  out. Notes: **Keep what I say**, or **Cut what I say** so it only shows as text. Also in Find clap markers…
  (📝 Make on-screen notes). The card's list is editable in the inspector, one item per line.
- **Picture in picture is easy to find:** a **▣ PiP** key on the tool strip, and **PICTURE IN PICTURE** corners
  (↖ ↗ ↙ ↘, FULL) at the top of the inspector for any video or picture. A PiP clip under a full-frame video
  moves to a track of its own on top, so it always shows.
- **Text reveal transition:** the next clip plays through big bold words over the one before, then the words zoom
  into a letter until the new clip fills the screen. Type the words in Transitions › Reveal text.
- **Thumbnails from a frame of the video:** right-click the preview › Use this frame for the thumbnail…, or pick
  from the best-looking frames Thumbnail Studio finds (★ the sharpest, most colourful one), step a frame or a
  second at a time, and give it **Pop**. No AI art needed.
- **🎨 Match colour:** make clips look like a reference shot (the same warmth, brightness and contrast), measured
  on a few frames on this Mac; the selected clips or every clip, with an Amount. **◐ Colour wheels** for
  shadows, midtones and highlights (lift, gamma, gain). Both run on the graphics chip, in preview and export.
- **Transform handles like DaVinci Resolve:** round handles on the corners and sides, a **rotation handle** on a
  stem above the picture (⇧ for 15° steps; straight is sticky; double-click to straighten), and a centre dot
  (double-click to centre). The box turns with a rotated picture, and resizing follows its sides.
- **Proxy media & render cache settings** (Settings › Media & Storage, like an editor's optimized media and render
  cache page): proxies Automatic / Every video / Off; size **Choose automatically** (quarter for 4K, or on an
  8 GB Mac; the new default), Half or Quarter; **make proxies in the background** straight away, after 5, 15 or
  30 s without a click, or only when asked (never while Reel is playing); the proxy format; and this project's
  cache (media, proxies, rendered plug-in sound) with **Delete proxies…**. PROXY ▾ › Make proxies now starts at once.
- **Layout checks at 1280×720, 1440×900, 1920×1080 and a narrow window:** a clip's level and speed badges no longer
  sit under the ⧓ at a cut or the ⚙ of a selected clip, and the Transitions panel fits a 13" screen (its fades
  were off the bottom; it scrolls now).

## 1.5.10 — Tidier pop-ups and clearer voice progress

- **Pop-up windows stay clear of the Mac's window buttons** (red, yellow, green): the Mixer, Voices, Auto Edit and
  the rest no longer slide under them at the top-left corner.
- **Kitten voices show what they're doing**: "Loading the voice model…" then "Speaking…", with a seconds count,
  so a long first line no longer looks frozen; **Cancel** stops it.

## 1.5.9 — Kitten voices: natural speech, emotion and your own cloned voice

- **Kitten voices**: the violet **🗣 VOICES** and **🎙 CLONE MY VOICE** keys in the panel on the right (also TEXT ▾ › 🗣 Speech from text, and Insert › Kitten Voices… / Clone My Voice from the Selected Clip…): KittenTTS 2
  (KittenML, Apache 2.0) on this Mac's graphics chip. 115 voices (characters such as Victor, Maeve or Marcus, and
  voices for 20 languages), an **Emotion** (joyful, sad, stern, excited…), **Delivery** (Steady or Expressive),
  beats put in at the cursor (<laugh>, <sigh>, <pause>, <um>…) and (((stress))) on a selected word. The Mac's own
  voices stay as the other engine, one click away.
- **Clone a voice from a clip**: select a clip of one person talking, put the playhead where they start, and press
  ＋ Clone a voice. Reel takes 15 seconds from there, hears what's said with the Mac's speech recognition, and saves
  it under a name (in Reel's own folder; Remove moves it to the Trash). Use it to fix a line in your own voice.
- **● Record my voice**: clone your own voice right in Speech from text, no clip needed. Read the passage shown
  (about 15 seconds) into the recording microphone, press STOP, listen back and save it. The words you read are
  the voice's text, so nothing needs to be recognised; silence at the ends is trimmed.
- **GET KITTEN VOICES** sets it up once (about 3 GB): a Python environment of Reel's own made from a Python 3.10+
  already on the Mac (Protoart Studio's, Homebrew's or python.org's), KittenTTS pinned to one reviewed commit, and
  the model in the shared Hugging Face cache. Then it runs offline; the model is unloaded soon after use on 8–16 GB
  Macs, and before recording or export.

- **The deck's reels show the tape running**: while the edit plays, the brown tape pack shrinks on the left reel and
  grows on the right one (by area, like real tape), with silver showing through the windows of the emptier reel.

## 1.5.8 — Pick several projects by dragging

- **Drag a box across the projects on the home screen** to pick every one it touches (start on a project or the
  empty space beside them; hold ⇧ or ⌘ to add to what's picked). Press **⌫** to move them all to the Trash (Reel
  asks first), **⌘A** picks every project, and **Esc** or a click on empty space clears the picks.

## 1.5.7 — Cinematic transitions, device frames, visualizers, and a plug-in crash fixed

- **Fix: “The plug-in host stopped (a plug-in may have crashed)”.** A plug-in that only takes stereo (like the stereo
  half of a Waves shell) crashed Reel’s plug-in helper when given a mono microphone recording, again for every clip
  of a track (25 crashes for one Render Into Track). The helper now checks each plug-in’s format first, feeds stereo-only
  plug-ins the recording as stereo, and names a plug-in that can’t take the sound instead of crashing; Reel stops
  after a failure instead of retrying every clip. Error messages no longer start with “Error invoking remote method”.
- **Copy and paste effects.** Right-click a clip › Copy effects (zooms and pans, picture filters, sound effects, pointer
  effects), then Paste effects onto other clips. Right-click an action › Copy this action › Paste action at playhead.
- **Auto Edit keeps sped-up clips whole** when it cuts dead air (on by default), so time-lapses stay in the edit.
- **Auto Edit motion to suit the video.** A new Motion setting: Punchy (quick push-ins and push-outs: TikTok, Reels,
  Shorts), Ken Burns (slow, steady drifts: tutorials, YouTube; now their default) or Follow the action.
- **Green screen, background removal and picture in picture, easy to find:** EFFECTS ▾ and the clip’s right-click menu.
  Picture in picture puts the clip in a corner (rounded, with a shadow); again moves it round the corners.
- **Cinematic transitions:** Cinematic fade, Dip to film, Dreamy glow, Letterbox close, Lens defocus, Exposure burn,
  Lens flare sweep, Punch zoom, Chromatic split. New Auto Edit packs: Filmic and Social (fast).
- **Cinematic filters:** Film grain, Letterbox bars (2.39 / 2 / 1.85 / 2.76 : 1), Halation glow, Chromatic aberration
  (real colour fringing, on the graphics chip).
- **Device frames:** a picture inside a browser window (with an address), a Mac window, a phone or a laptop.
- **Motion backgrounds** (Gradient flow, Bokeh lights, Tech grid, Soft waves) on their own track under everything, and
  **audio visualizers** (bars, wave, ring) that follow the sound.
- **Pointer spotlight and magnifier** in Pointer effects.
- **🎥 Stabilize** (EFFECTS ▾, or right-click a video): follows the camera shake once on small frames, keeps intended
  moves, takes out the jitter and zooms in just enough to hide the edges. Smoothness, Strength and Zoom can be changed
  any time; nothing is re-encoded and the preview and export match.
- **When the projects drive isn’t connected**, making a project asks right there: Choose another folder… or Use
  Movies › ProtoArt Reel, then makes it (no trip to Settings). The home screen says where projects are saved, with Change….
- **✍ Title, description & chapters, written by Qwen on this Mac** (TEXT ▾, and in Export): 5 title ideas, a description
  and chapter names from what’s said. Three sizes, 1.5B, 3B and 7B, downloaded from Reel; a size this Mac doesn’t
  have the memory for is greyed out with the reason. Auto Edit names its chapters with it too.

## 1.5.6 — Bounce in place, retake while recording, HandBrake-style presets

- **Bounce to a new track (render effects in place).** Select sound clips › AUDIO ▾ › ⤓ Bounce to new track (or
  right-click a clip, or a track’s name › Bounce track to a new track). Reel renders everything that shapes the sound
  before the fader: each clip’s volume, fades, crossfades, pan, speed and own effects, then the track’s effects and
  plug-ins. The result is a new WAV on a new “· rendered” track right under the original, cut into clips at exactly
  the same times. You hear and mix the processed sound straight away; the plug-ins don’t run for it any more. The
  originals stay, muted and greyed out (RENDERED ↓). The new track keeps the fader, pan and automation, so the mix
  sounds the same. Right-click › ↩ Back to the original sound (or ⌘Z) undoes it at any time.
- **RETAKE on the recording panel.** Press ↺ RETAKE twice (it asks SURE? so one slip can’t lose a take): that take’s
  files are deleted and a fresh take starts after a 3-second count, with the same screen, camera and mic, without
  going back to the editor. Also in the menu-bar icon’s menu.
- **Export presets like HandBrake.** The Preset menu has HandBrake’s groups: General (Very Fast / Fast / HQ /
  Super HQ at 4K, 1080p, 720p, 576p, 480p), Web (Creator, YouTube HQ, Social 25 MB, Discord, Email 25 MiB), Devices
  (Apple, Android, Chromecast, Amazon Fire, PlayStation, Roku, Xbox), Hardware (VideoToolbox) and Production,
  beside Reel’s own and yours. New: a Quality level, a **File size limit** (Reel works out the bitrate to fit,
  and warns when that’s too little), frame rates that never go above your project’s, the bitrate in the summary,
  and **Import HandBrake…** for your own HandBrake preset files (AV1, MKV or surround are made as the nearest MP4).
- **Fix: in a narrow window the time display slid over the transport keys** and the zoom bar hid under the tools.
  The deck now gives way step by step, and the tool strip grows when it wraps.
- **Fix: after a recording, Reel’s menu bar stopped answering** (the menu bar showed another app’s menus) until you
  switched apps. Reel now stays a normal app throughout, and clicking its window always brings its menus back.

## 1.5.5 — Menus answer every time, WAV export, clear plug-in renders, de-click

- **Colour schemes from ProtoArt Dandelion.** Settings › Appearance › Colour scheme: **Amber** (Reel’s original),
  **Powder** (blue powder coat on Light, burnt orange on Dark, white printing), **Cream**, **Slate** and **Ember**,
  each with the Light or Dark faceplate. The faceplate metal, lettering and every lit key and lamp take the scheme.
- **Help covers everything, and you can search it by describing a problem.** A **Search help…** box sits in the
  top bar next to HELP: type “export stuck”, “menu does nothing”, “mouth clicks” or “save a preset” and Help
  opens on the answer. Help has **HOW TO** and **TROUBLESHOOTING** tabs (39 topics, every feature through 1.5.5),
  understands everyday words (stuck / frozen / hangs, plug-in / VST / AudioSuite…), and Help › Search Help… and
  Help › Troubleshooting… open it too.
- **The menu bar answers every time.** After a recording, the floating recording panel switched Reel into a
  background app and back (to float on every Space), which left the menu bar, starting with the ProtoArt Reel
  menu, dead until you clicked another app and back. It no longer does. Reel also used to rebuild the whole menu
  bar after each edit (to reword Undo / Redo), and a rebuild that landed as you clicked a menu made the click do nothing. It no longer does that: the Edit
  menu says plain Undo / Redo, and the toast after each undo says exactly what was undone.
- **Sound-only export no longer looks frozen.** It now shows “Sound 1:23 of 10:11 · 40× real time · about 15 s
  left” instead of sitting on “Starting…”, and Cancel works during it. If the AAC encoder ever stops responding,
  the export stops with a message instead of hanging. If a plug-in render is already running, the dialog says it’s
  waiting for it.
- **New: Sound only · WAV** (uncompressed 24-bit, 48 kHz stereo) in Export, for mastering or editing elsewhere.
- **You can see a plug-in render happen, and see that it worked.** RENDER EFFECTS shows a meter with the percentage,
  and the clip on the timeline shows RENDERING 42% with a bar. Afterwards the clip carries a green FX ✓ badge, its
  waveform is redrawn from the new processed file (like AudioSuite in Pro Tools), and A/B switches between the
  original and the processed sound. An amber FX ! means the effects aren’t rendered yet.
- **Renders use what’s in the open plug-in window.** A plug-in’s settings were only saved when its window closed,
  so rendering with CEDAR (or any plug-in) still open ran it on its default settings. That can sound like nothing
  happened. Reel now reads the open window’s settings first, for clips, tracks and the master.
- **Your plug-ins on the master bus, right in Export.** The Master row in the export dialog has + PLUG-IN, which
  puts one of your Audio Unit plug-ins (CEDAR, Waves, iZotope, FabFilter…) on the whole mix. The same list is in
  MASTER…, in the Mixer (★ MASTER PLUG-INS) and in Window › Master Bus & Plug-ins…
- **New built-in De-click** track effect: removes mouth clicks, lip smacks, pops and crackle (presets: Mouth clicks,
  Pops & crackle, Gentle).
- **AUTO MIX can clean the dialogue.** Tick De-click (on by default), De-ess or Noise gate. They go on the dialogue
  tracks before Auto Level, where you can adjust them, and Remove Auto Mix takes them off again.
- **Music and Sound FX can go much quieter in AUTO MIX.** The sliders now reach −30 dB (up to +12), with quick
  −30 / −20 / −12 / −6 / −3 / 0 / +3 / +6 buttons.
- **Effects presets for a whole rack.** Every track’s ƒx rack has PRESETS ▾: built-in chains (Tutorial voice:
  De-click → De-ess → Auto Level · Clean dialogue (light) · Podcast voice · Noisy room), and *Save this rack as a
  preset…*, which keeps your own plug-ins (CEDAR, Waves…) with their settings. Your presets are on every track.
- **Auto Edit › Tutorial.** A new recipe for screen tutorials: it finds your clap signals and cuts them out (each
  leaves a take marker for ✂ TAKES), puts the Tutorial voice chain on the speech, evens the volume, cuts ums and
  long pauses, adds gentle zooms and chapters. Every recipe now has **Claps** (Leave / Mark / Cut them out) and
  **Voice** (any effects preset, your own saved ones included).
- **End-screen picture boxes.** The end screen’s boxes take your own pictures: drop an image on a box in the
  inspector, or press CHOOSE…. The picture fills the box, with your caption over it.
- **New recordings are at the top of Media**, with a NEW tag for 10 minutes.

## 1.5.4 — Smooth cuts, a big REC key, and fixes you asked for

- **Every cut is smooth.** Where two clips meet after a cut (a delete, ripple, Close Gaps or Auto Edit joined them),
  Reel adds a short crossfade, so the sound doesn't click and the picture doesn't jar; next to a gap the sound fades
  out and in. A plain split of continuous footage needs nothing. Settings › Timeline › Smooth every cut: Off, Short
  (0.1 s), Medium, Long. A cut set to NONE in Transitions stays a hard cut.
- **REC is a big master key** like EXPORT: cream key, red jewel lamp, in its bezel at the top of the tool panel. It
  latches down with the lamp blinking while you record.
- **A long pause no longer loses a recording.** If macOS stops the screen capture during a pause (the Mac locked),
  everything recorded is kept and saved when you resume or stop. A recording that has started is never thrown away:
  if anything goes wrong, Reel saves what it has, or keeps the files. Clicking the menu-bar icon opens its menu
  (Resume, Stop…) instead of stopping straight away.
- **Settings… answers again.** Rebuilding the menus (for the Undo / Redo wording) while one was open swallowed the
  click; menus are now only rebuilt when none is open.
- **Transitions: THIS CUT or EVERY CUT.** A clear APPLY TO switch at the top of the panel says where a click goes.
  NONE (Cut) on EVERY CUT now takes every transition off (it used to put Dissolve back on).
- **Call-outs always show, live, and open with a double-click.** Titles, call-outs, elements, shapes and drawings are
  drawn above the video even on a track below it (they used to vanish under a full-frame video). Their words
  update as you type. Double-click any clip to edit it: its settings open with the cursor in its text.
- **Markers are easy to remove.** Each marker has a flag on the timeline: click to jump, right-click to rename or
  delete (or delete them all), ⌥-click deletes. The × beside each marker on the right is always visible now.
- **Faster speeds:** up to 100× (64×, 32× and 16× buttons). The preview plays up to 16× and keeps up beyond that;
  the export uses the exact speed.
- **Parts snap together.** Part edges snap to other parts, clips, markers and the playhead, and two parts can meet
  exactly end to end (they used to stop short or merge). Moving a whole part snaps too.
- **A tidier tool bar.** One row: SELECT ▾ · BLADE · SPLICE · DELETE · GAPS ▾ (ripple, close gaps, auto) · + INSERT ▾ ·
  EFFECTS ▾ (now with CALL-OUTS) · AUDIO ▾ · TEXT ▾ · PARTS ▾ · SNAP · ⚙ ▾. AUTO EDIT is in the tool panel.

## 1.5.3 — AUTO MIX, colour-coded tracks, and exports that finish

- **⚖ AUTO MIX: dialogue, music and sound effects levelled for you.** Every sound track has a colour-coded tag:
  **blue DIALOGUE**, **orange MUSIC**, **green SOUND FX** (click it to go round them; any number of tracks can share
  a colour, e.g. two orange music tracks). The track header, its mixer strip and its clips take the colour. AUTO MIX
  (mixer, track right-click, AUDIO tab, or ⌥⌘M) reads the colours, measures every clip's loudness (the broadcast
  LUFS meter the export uses), and sets each one to its colour's level: voices clear, music under them by a set
  amount, sound effects heard without jumping out. Pick a style (Podcast, YouTube, Cinematic), nudge music or
  effects louder or quieter, and preview with A/B before you keep it.
- **Music dips while someone talks, smoothly.** Music tracks fade down just before dialogue and back up after it,
  instead of jumping. It's set on the track, so music you add later dips too.
- **Tidy tracks (save space).** AUTO MIX can put tracks of the same colour together: clips from plain tracks move
  onto one track at the same times, and the empty tracks go. Tracks with their own effects or settings stay as
  they are. Generic names ("Track 3") become "Dialogue", "Music", "Sound FX".
- **A reminder to label.** When a project has several sound tracks without a colour, Reel asks once and makes
  the unlabelled tags pulse.
- **AUTO MIX is clear about what it did.** Press **▶ HEAR AUTO MIX**: the mixer closes, the result plays straight
  away, the clips it changed flash on the timeline, and coloured chips say what moved ("DIALOGUE ▲ +10 dB · 2
  clips", "MUSIC ▼ −15 dB"). Nothing is kept until you press KEEP IT.
- **Remove Auto Mix, any time.** AUTO MIX remembers your own levels and tracks. While a mix is on, the key reads
  ⚖ AUTO MIX ✓; open it (or right-click a track, or Edit menu) and REMOVE AUTO MIX puts every clip back at its own
  level and on its own track, even after other edits. Your colour labels stay.
- **A tidier top bar.** While you edit, the studio keys (REC, TAKES, ADD MEDIA, AUTO EDIT, AUTO MIX, MIXER,
  SPECTRAL, AI IMAGE, THUMBNAIL, EXPORT) sit in a panel at the top of the right-hand column; the top bar keeps
  just the project, SAVE, CLOSE, EXPLAIN and HELP. On the Projects screen they're back in the top bar.
- **CLOSE GAPS (⌥⌫), and AUTO to never leave empty space.** Next to RIPPLE: CLOSE GAPS removes every empty
  stretch of the edit (where nothing plays on any track, including before the first clip) and slides everything
  after it up, so all the tracks stay in sync; markers, captions and parts move with it. Turn on AUTO and Delete
  closes the gap it leaves, like RIPPLE. Locked tracks are never moved.
- **Two select tools: hold SELECT.** A small panel opens with **→ SELECT** (one item at a time, as before) and
  **⇉ SELECT FORWARD**: click anywhere on the timeline and everything to the right of it is selected, on every
  track (video, audio, text, all of it), ready to drag. The key shows ⇉ FORWARD while it's on; A goes back to
  the normal select tool, ⇧A picks forward. The other selections (select all, all video, all audio…) are under
  MORE SELECTIONS, and right-click still opens them directly.
- **EXPORT is the master key.** At the bottom of the tool panel: a chunky backlit key in a screwed bezel with a
  green jewel lamp and a MASTER OUT plate. It sinks into the bezel when you press it, like a tape machine's
  transport key, so it never gets lost among the other keys.
- **Transport keys in the centre.** Play, stop, rewind and frame keys sit in the middle of the deck, over the tape
  head; the tape-speed switch and picture size are on the left, the time and the tape counter on the right.
- **Undo and Redo say what they do.** "↶ Undo: Move 2 clips" appears when you press ⌘Z, and the Edit menu reads
  "Undo Move 2 Clips" / "Redo Auto Mix".
- **Mixer: channel names at the top**, above the inserts, with the colour tag under them, so you don't have to
  scroll down to see which strip is which.

- **Exports with a plug-in on a track no longer crawl or fill the disk.** Every clip used to render the plug-in over
  its whole source recording, so a recording cut into 90 pieces was processed 90 times (about 400 MB and a few
  minutes each with a heavy plug-in like dxRevive). Now each recording is rendered once per plug-in setting and
  every clip cut from it shares that render. Change the plug-in's settings and it renders once again.
- **Long exports no longer stop with "Video decoding failed: Decoding error".** Each clip kept its own video
  decoder open until the export ended; macOS has only a few, so an edit with dozens of clips cut from one recording
  ran out part-way. Clips now let go of their decoder as soon as they're off screen, and clips from the same
  recording share one reader instead of each reading the whole file's index.
- **Space back from older projects.** Opening a project that already has those duplicate renders points every clip
  at one copy and moves the spare copies to the Trash (empty the Trash to get the space back).

## 1.5.2 — Takes, a tidier tool bar, and edits that stay together

- **✂ TAKES, in the top bar next to REC.** Messed up a line while recording? Clap three times (or press ⌥⇧⌘M, or
  MARK on the recording panel) and say it again. When the recording ends, Reel splits it into takes at each clap,
  like the takes of a voice-over, and opens TAKES: the take before each clap is marked DROP, the last is kept.
  Play any take, switch KEEP / DROP, then **REMOVE DROPPED TAKES** cuts them, claps and all, and closes the gaps
  (⌘Z brings them back). The key shows how many takes the project has; also Edit › Takes… (⌥⌘T).
- **Auto Edit one clip.** Right-click a clip › **⚡ Auto Edit this clip…** (or Clip › Auto Edit This Clip…) tidies
  just that clip and the clips grouped with it: cut ums and pauses, zooms, transitions, captions. The rest of the
  project isn't touched; what comes after moves to fit. Compare or DISCARD it like any Auto Edit.
- **Grouped clips trim together.** Drag the edge of a recording's screen clip and its sound (and camera) trim
  with it, like ScreenFlow and Resolve. Trim to playhead does the same. ⌥ still trims one clip.
- **Snapping that connects.** Drag a clip into its neighbour and it lands flush against it in one move, instead
  of stopping short. Snapping also reaches a little further (14 pixels).
- **A tidier tool bar, on one row.** Editing tools stay in view; the rest are in EFFECTS ▾ (transitions, presets,
  Smart Zoom, time-lapse, vertical), AUDIO ▾ (voice over, ADR, takes), TEXT ▾ (captions, edit by text),
  PARTS ▾ (keep a part, In / Out) and ⚙ ▾ (proxies, scrub audio). A group lights up while one of its tools is on.
- **ADR guide track,** like VocALign: with ADR on in VOICE OVER, choose which track holds the original dialogue
  (or leave it on automatic).
- **Recording dialogue over sound:** the first time, VOICE OVER asks whether to mute the edit while you record (so
  it doesn't leak into the mic), and remembers your answer.
- **Reel remembers more:** the window's size and place, the screen or window you recorded last, and the size and
  frame rate you chose for a new project.
- **Your own keyboard shortcuts:** Settings › **Keyboard Shortcuts** lists every command (the editing keys like
  S, M, I / O and everything in the menus). Click one, press the keys you want; Reel warns if they're taken and
  offers to move them. ⌘ / ⌃ / ⌥ shortcuts show in the menus too. Search, clear, or reset any of them.
- **Fix: the menu bar (File, Edit…) wouldn't open, and Reel felt sluggish.** Each time the preview played, seeked
  or drew a waveform, Reel's main process read the rest of the media file into memory as fast as it could
  (gigabytes on a long recording), too busy to answer the menu bar. It now reads only as fast as the editor uses
  the data, a few MB ahead, which also saves a lot of memory on 8 GB Macs.
- **Lock a track.** The 🔒 button on a track's header (or right-click the track › Lock track) locks it: nothing on
  it can be moved, trimmed, cut or deleted, ripple edits and Auto Edit elsewhere leave it exactly as it is, and
  nothing new lands on it. It's hatched while locked. Unlocking gives the clips back as they were.
- **Plug-ins on the master bus, easy to find.** The MIXER's master section has ★ MASTER PLUG-INS… (also Clip ›
  Master Bus & Plug-ins…): your own plug-ins on the whole mix, plus loudness and a limiter, applied to the export.
  Before, they were only reachable from the Export window.
- **Drops land where you can see them.** A file dropped on the preview (or anywhere but the Media panel) goes on
  the timeline at the playhead; one dropped on a track goes on that track. The timeline then scrolls to it, selects
  it and makes it glow for a moment (a sound file can land on a track below the fold, which looked like nothing
  happened). Files dropped on the Media panel go into the Media list, and Reel says so.
- **Fix: dropping files said “Nothing in that could be imported”.** Reel now reads where each dropped file is at
  the very moment of the drop, one file at a time (falling back to the drop's file links), follows aliases and
  symlinks to the real file, and says exactly why a file was skipped.
- **Dropping WAV files and videos works, and shows progress.** WAVs from recorders and DAWs (big bext / iXML
  headers before the sound) failed with "Unreadable WAV"; they come in now, and unusual WAVs (8-bit, 64-bit,
  compressed) are converted. Files from another drive are copied with a progress bar instead of looking stuck,
  and the media list no longer redraws under a drag in progress.
- **Fix: waveforms on long recordings were squeezed.** A clip wider than 8000 pixels on the timeline (an hour of
  microphone at a normal zoom) drew its whole waveform into the first part of the clip, so speech showed where
  there was silence and jumped when you dragged a cut. Waveforms are now drawn in tiles, only where you can
  see them, and line up at every zoom.
- **Help you can search.** HELP (How ProtoArt Reel works) has a search box: type a question or a word ("pause",
  "claps", "shortcut", "plug-in") and the topics that answer it stay, with the words lit. It covers everything
  up to this build, and the key caps are readable in light mode.
- **Plug-ins: RENDER INTO TRACK, and closing keeps your settings.** The LISTEN LIVE bar (and right-click on a
  plug-in in the track's rack) can render the plug-in into the track's sound for good, taking it off the strip;
  or leave it, and it's applied at export. Fix: CLOSE PLUG-IN threw the plug-in's settings away and left the bar
  stuck on screen.
- **Auto Edit zooms that show.** Zooms are now planned on the whole take before the ums are cut (the pieces left
  afterwards were mostly too short to zoom in on), clips with nothing to follow get gentle push-ins, and the
  summary says how many zooms were added.
- **Fix: waveforms didn't match what you heard.** The playhead followed the sound as it left Reel, not as it
  reached your ears, so with a large playback buffer or an audio interface you heard words over what looked like
  silence. Sound clips now play early by your sound card's delay, so the sound, the playhead and the waveform
  line up. Settings › Playback & Recording › **Sound sync** can set it by hand.
- **Fix: Settings didn't open** (ProtoArt Reel › Settings…) while the Mac was slow to list its audio devices. It
  opens at once now and fills the device lists in when they arrive.

## 1.5.1 — Pause, clap markers, and a SAVE key

- **Pause a recording, like ScreenFlow.** The floating panel has **PAUSE / RESUME** (also ⌥⇧⌘2, the menu-bar icon,
  and File › Pause / Resume Recording). Screen, camera, microphone, computer sound and each app's sound all pause
  in the same instant, so the files simply leave the pause out and stay in sync. The panel's lamp turns amber and
  its counter shows only the time recorded. The pointer, clicks and keystrokes skip the pause too, and a
  "Stop after" timer counts recorded time.
- **Clap three times to mark a cut.** After each recording Reel listens to the microphone for three quick, even
  claps and puts a **✂ Clap** marker there, or cuts the claps out and leaves a marker at the cut (Settings ›
  Playback & Recording › *Clap three times to mark a cut*). Edit › **Find Clap Markers…** does the same for any
  clip, including imported ones. Single claps, applause, typing and speech are ignored.
- **Mark while recording:** press **⌥⇧⌘M** or **MARK** on the floating panel, and a marker lands at that moment.
- **A recording's clips are grouped.** Screen, camera, microphone and computer sound from one recording now come
  in grouped, so clicking or dragging one moves them all. UNGROUP splits them. Splitting a group gives each side
  its own group, and duplicating a group makes a new one.
- **A SAVE key** in the top bar, next to CLOSE (also File › Save, ⌘S). The SAVED lamp lights when it's done.
- **Fix: screen recordings showed tiny in the corner of the preview** while their proxy was in use. The proxy is
  now drawn at the full size of the original.

## 1.5.0 — Hear your plug-ins live, like a DAW

- **Plug-ins play live while you adjust them.** Put one of your own plug-ins (Waves, iZotope, FabFilter…) on a track in the mixer, click it to open its window, and press **Space**: that track plays through the plug-in in real time, so every knob you turn is heard right away. It follows the playhead from clip to clip and plays through your chosen output (your audio interface too).
- **A banner says exactly what's happening.** With a plug-in window open, an amber **LISTEN LIVE** banner tells you to press Space (or click ▶ PLAY). While it plays, a red pulsing **LIVE** lamp shows you're hearing it through the plug-in, and the plug-in on the mixer strip lights red. **CLOSE PLUG-IN** goes back to normal playback; your settings are kept.
- **Drag a clip over another to crossfade.** On the same track, drag a clip (sound or video) so it overlaps the one next to it: a tag shows "⤫ CROSSFADE 1.00 s — let go to blend", and when you let go the two blend smoothly, sound and picture. The more you overlap, the longer the crossfade. Drag them apart to remove it, or ⌘Z.
- **Delete all captions, easy to find.** A red 🗑 DELETE ALL CAPTIONS button at the top of the Captions section (with how many there are), in the CAPTIONS window, a red 🗑 DELETE ALL button on the caption lane (left of + and CC), right-click on the caption lane, and File › Delete All Captions. It asks first, and ⌘Z brings them back. Right-click a single caption to delete just that one.
- **Recordings come in lined up.** The screen, microphone, camera and computer-sound recorders start a split second apart, which left the clips' edges ragged. Reel now trims those slivers, so a new recording's clips start and end together, still in perfect sync.
- The export still applies every track plug-in at the end. One track at a time is live; the others play as usual.

## 1.4.9 — Auto level, and sound effects you control
- **Auto Level (even volume):** a new effect that rides the volume like an engineer on a fader. It turns quiet
  passages up and loud ones down toward an even level, and leaves silence and room noise alone, even right after
  a loud part. You can set the target level, how far it may turn up or down, and how fast it reacts. It comes
  with presets (Voice — even, Podcast — tight, Music — gentle), and playback and the export use the same code.
  - **Auto Edit:** a new **Volume: Leave it / Even it out** setting, on by default. It puts an Auto Level on each
    track with speech or music, never on sound effects.
  - **Anywhere:** "+ effect" on any track or the mix bus, or right-click a track › **Auto-level this track**.
- **Sound effects in Auto Edit: Off, Quiet, Normal or Loud.** They go on their own Sound FX track at that
  level, and the preview bar has a **🔊 SOUND FX ON / OFF** switch to hear the edit without them.
- **Your installed plug-ins are easy to reach:** the clip's **AUDIO** tab has a **+ PLUG-IN** button next to
  SPECTRAL, and every **+ effect** menu (mixer strips, track racks) has "Your plug-ins (Waves, iZotope,
  FabFilter…)". Reel runs the Audio Unit versions, which most makers install alongside their VST3. The plug-in
  list now names any plug-ins installed only as VST3, so it's clear why one is missing.
- **Your plug-ins as real inserts on mixer strips and track racks:** "+ effect › ★ Your plug-ins" puts the
  plug-in on the channel strip (shown as ★ name). Click it to open its window. It applies to every clip on that
  track, after the clip's own effects.
  - **Hear it live, like a DAW:** with the plug-in's window open (click it on the strip), press Space. The track
    plays through the plug-in in real time, so every knob you turn is heard as you turn it. It follows the
    playhead from clip to clip and through seeks, and plays through your chosen output at the clip's and
    track's level. Close the window to go back to normal playback.
  - **The export renders it at the very end,** so nothing renders while you edit. Right-click › **Render this
    track now** to hear it without its window open.
  - To render while you edit instead: Settings › Processing › **Your plug-ins on tracks**.
  - Bypassing, removing or undoing it, or moving a clip to another track, is followed automatically.
- **Fix: picking a plug-in did nothing.** The list counted its own closing as "cancel" before your choice went
  through. This affected the clip FX tab, the AUDIO tab and the mixer.
- **Auto Level anywhere:** right-click an audio clip › **Auto Level**, or the **Auto Level** switch in the clip's
  AUDIO tab. It works on the clip's track (shown by name), the same as right-click a track › Auto Level.
- **Light mode: New Recording (and other dark panels) were dark text on dark:** the option panels now take the
  light faceplate finish, with readable labels and descriptions.
- **Fix:** with sound effects on, the Clean and Smooth transition styles added no sounds at all, because their
  transitions (blur, dip to black…) had none. They now have soft swishes, as do the wipes, zooms and other
  transitions that were silent.

## 1.4.8 — Pick parts by dragging, transitions like CapCut, a fuller mixer
- **Pick parts without keyboard shortcuts:** the guide is now 1 Add a video → 2 Pick parts (optional) → 3 ⚡ Auto
  Edit → 4 Export.
  - Press the green **✚ KEEP A PART** button (or step 2) and drag across the timeline over each part you want.
    Kept parts are outlined in green, and everything else is greyed out. Each part has a × to drop it.
  - **Adjust a part after drawing it:** drag its green left or right edge to change where it starts or ends,
    or drag its PART tag (or inside it, while KEEP A PART is on) to move it. Parts never run into each other,
    and ⌘Z undoes each change. Dragging inside a kept part no longer adds another one on top of it.
  - There's no limit on how many parts you keep. Before, setting a new Out without a new In started the part at
    0:00, so it merged into the first part, and it looked like you couldn't add more. Fixed.
- **Transitions and fades are easy to find, like CapCut:**
  - Every cut between two clips has a **⧓** button; it's lit when there's a transition. Click it, or
    **⧓ TRANSITIONS** on the tool bar, to pick from 21 animated previews (hover to play one).
  - The panel has a length slider, **APPLY TO EVERY CUT**, and **Fades**: fade in, fade out, no fades, and
    **FADE THE WHOLE VIDEO** (in from black and out to black, sound too).
- **Clip speed like ScreenFlow:** the speed badge on a clip opens a panel with Duration, a Speed slider, a %
  field, preset speeds (the current one lights), and switches that stay lit for Keep pitch, Play in reverse and
  Locked.
- **Mixer:**
  - Every track's strip has its own meter, showing what that track is playing. Before, only tracks with an
    effect showed a level.
  - Every fader has a **CLIP** light (it lights at 0 dB and stays lit until you click it) and a peak-hold
    readout.
  - Double-clicking anywhere on a fader resets it to 0 dB.
  - The **mix bus has inserts**: add a leveler, compressor or EQ to the whole mix. A **limiter is on by
    default**, so the mix never clips; you can change or remove it. It applies to playback and the export.
- **Voice-over takes: KEEP or DISCARD.** After each take you can play it back and keep it or throw it away.
  Discarding removes it from the timeline and the project.
- **Vertical video without black bars:** Make Vertical and Auto Edit can put the whole picture over a **zoomed
  copy of itself** (it seems to carry on above and below), over a **blurred copy**, or with **black bars**, as
  well as cropping to follow the action. The fill goes on its own Background track.
- **EXPLAIN** is in the top bar in SIMPLE mode too.
- **The inspector no longer runs off the right edge:** side panels fit the window even after being dragged wide.
  The clip speed section had been forced too wide; that's fixed.

## 1.4.7 — Auto Edit several parts of a long video
- **Sections:** pick several parts of a long video, for example the first 10 minutes and a stretch at 30:00, and
  Auto Edit blends them into one edit.
  - **How to mark them:** set In and Out around a part, then press **X** (or **[ IN · OUT ] · + SECTION** on the
    tool bar, or Edit › Add In–Out as an Auto Edit Section). Repeat for each part.
  - **On the ruler:** sections show as numbered amber bands (§1, §2…). Right-click the ruler to remove one or
    clear them all. They move with your edits like markers do.
  - **In the Auto Edit window:** the parts are listed, each with a × to leave it out.
  - **Short recipes** (TikTok, Shorts, Podcast) take the best moment from each part, sized to the part, and
    join them in order. There's always a transition where two parts meet, on top of the amount you chose.
  - **Several Shorts** makes one short per part.
  - **YouTube video** joins the parts whole and tidies them.
  - The current In–Out is included too, even if you haven't pressed X for it yet.

## 1.4.6 — Auto Edit: how strong, and which part
- **Set how strong each effect is** in Auto Edit. Each recipe sets a starting point; change any of them, and
  your choices are remembered per recipe (Back to this recipe's settings resets them):
  - **Zooms:** Off, Subtle, Medium, Heavy.
  - **Transitions:** Off, A few, Some, Lots, in any style (Clean, Smooth, Punchy, Glitchy, Cinematic), with or
    without sound effects.
  - **Captions:** Off, Subtitle file, In the video, or Big & bold.
  - **Clean up:** Off, Gentle or Tight.
  - "Reel will" lists exactly what it's going to do.
- **Auto edit just part of a video:** set In (I) and Out (O) on the timeline, then AUTO EDIT. "Only the part
  between In and Out" is ticked for you, and best moments are picked from inside it. DISCARD brings the rest
  back.
- **Transitions on a single long take:** with nothing to cut between, Auto Edit now cuts between sentences
  (nothing is removed) at about the spacing you chose, so the transitions land where the talk changes. Before,
  "Lots" of transitions could give none.

## 1.4.5 — Preview Auto Edit before you keep it
- **Auto Edit now ends in a preview, not a window over the picture.** The result starts playing in the viewer,
  with a bar over it:
  - **▶ PLAY** watches it from the start.
  - **AUTO EDIT | ORIGINAL** flips between the result and your untouched video.
  - **DISCARD** goes back to the original.
  - **TRY ANOTHER…** goes back to the original and opens Auto Edit again, to try another recipe or length.
  - **EXPORT…** and **KEEP IT** finish up.
  - **▴** shrinks the bar to a small tab.
- **Change the result before you decide:** while the preview is open the whole editor works (trim or move clips,
  drag zooms, fix a caption). Your changes are kept when you flip to the original and back, and when you keep it.

## 1.4.4 — Simple enough for anyone
- **SIMPLE and FULL:** a switch in the top bar, and in Settings › General. New installs start in SIMPLE.
  - SIMPLE shows the essentials, with bigger keys: SELECT, BLADE, SPLICE, DELETE, INSERT, PRESETS, VOICE OVER,
    CAPTIONS, VERTICAL and zoom.
  - Everything else is one click away under MORE TOOLS (on the tool bar) and MORE (in the top bar).
  - FULL is the studio as before.
- **Colour by job:** REC is red, ADD MEDIA blue, ⚡ AUTO EDIT amber (now in the top bar too), and EXPORT green.
- **A 1 → 2 → 3 guide across the editor (SIMPLE):** Add a video → Edit (AUTO EDIT or by hand) → Export. The next
  step glows, a line says exactly what to do, and each step is a button.
- **An empty timeline says what to do:** "Drag a video here to start", with ADD A VIDEO and RECORD MY SCREEN
  buttons.
- **The start screen leads with two big buttons:**
  - **EDIT A VIDEO** picks a video and puts it straight on the timeline, shaped like the video, so a phone
    video stays vertical.
  - **RECORD MY SCREEN** starts a recording.
  - Open, empty project and templates sit underneath.

## 1.4.3 — AUTO EDIT
- **⚡ AUTO EDIT (⌥⌘E, in the tool bar and the Edit menu):** pick what you're making and Reel edits your video
  for it, using its own tools in order: it listens to the speech, picks the best moments, cuts ums and dead air,
  reframes, adds Smart Zoom, a transitions pack (with sound effects), captions, chapters and the right loudness.
  - **TikTok · Reels:** the best 15–60 s as a 9:16 short. It starts on a strong line, with heavy zooms, punchy
    transitions and big burned-in captions.
  - **YouTube Shorts:** the same, up to 60 s, mixed for YouTube.
  - **Several Shorts:** the 3 best moments, each marked "Short n", ready to export one at a time with In and
    Out.
  - **Podcast clip:** a 30–90 s highlight with the whole picture on a blurred background, gentle zooms and
    big captions.
  - **YouTube video:** the whole video, tidied. Ums and long pauses are cut, with medium zooms, smooth
    transitions, chapter markers, captions as an .srt and YouTube loudness.
  - Best moments come from what's said (lively delivery, hooks, questions, little dead air), always starting
    and ending on whole sentences. With no speech, Reel goes by where the picture moves most.
  - Transitions are spaced out, so the many small cuts left by removing ums don't each get one.
  - Each part can be switched off. **Undo Auto Edit** puts the project back exactly as it was, and everything
    it adds can be changed by hand.
- **Zooming the timeline keeps the playhead where it is:** −, + and the zoom slider zoom around the playhead
  (centring it if it was off screen), like MAX IN.

## 1.4.2 — Sound through your interface, clearer Make Vertical
- **Reel's sound could end up on the Mac's default output, with a slapback echo:** the per-app mixer (MIXER ›
  MAC APPS) could tap Reel itself. Once Reel had a setting there, its real output was muted and a delayed copy
  was replayed on the Mac's default output (a display's speakers), whatever output you'd picked.
  - Reel now never taps its own sound.
  - Any saved setting for Reel from older builds is removed at launch.
- **No more doubled sound from 1.4.1's output fix:** clips no longer switch their own output while their sound
  also goes through the mix.
- **The chosen output is found again by name** if macOS gives it a new ID (after replugging, for instance). If
  it isn't connected, Reel says so.
- **Make Vertical explains itself:** shape cards with a little frame of each ratio, three clear ways to fit the
  picture, a sentence saying exactly what will happen, and a picture of your current frame before and after
  (on a phone). The choices were unreadable in light mode; they aren't now, and neither are the cards in
  New Document, Smart Zoom and Time-lapse.
- **The zoom controls sit together in the middle of the tool bar:** MAX IN, −, the slider, + and FIT ALL, on
  their own row when the window is narrow.
- Canvas sizes include 1080 × 1350 (4:5 portrait).

## 1.4.1 — Removable inserts, track dragging, output routing
- **Sound now goes to the output you pick (Scarlett Solo, etc.):** playback used to start on the Mac's default
  output (a display's speakers) and then try to switch over, and if the switch failed it stayed there without a
  word. Reel now opens its sound straight on the chosen output, each clip's sound follows it, and if macOS
  refuses the output you're told why.
- **Mixer inserts can be removed:** each insert has a × button, and right-clicking it gives bypass, presets,
  duplicate, replace, move up/down and remove. The same menu is on the timeline's effect rack, and an effect's
  control window has a REMOVE key. All of it is undoable.
- **Drag tracks to reorder them, like ScreenFlow:** grab a track by its ☰ grip or its name and drop it where the
  line shows. Its clips, effects and settings go with it, and Esc cancels the drag.
- **A full menu for every track:** right-click a track header or mixer strip for rename, move up/down, new
  track above/below, duplicate track with its clips, bypass or remove all effects, remove automation, reset
  volume and pan, select its clips, and delete. A track that has clips can now be deleted too (it asks first,
  and undo brings it back).
- **Things you could add but not take off:**
  - Captions: Delete all.
  - Clips: Remove transitions (on everything selected, crossfades included), Remove all filters.
  - Media in use: Remove from project with its clips (undoable; the file stays in the project folder).
  - Projects screen: Rename and Duplicate.
- **Window sizes:** the top bar tightens first, then folds the keys that don't fit into MORE ▾ instead of
  cutting them off. The spectral editor's module rack no longer clips its keys and stacks on narrow windows.
- **Timeline zoom keys** (MAX IN, −, +, FIT ALL) are light blue so they're easy to find.

## 1.4.0 — Presets, mixer, light mode, captions, hour-long spectral editing
### Fixes
- **ScreenFlow imports were too dark and too saturated:** ScreenFlow stores full-range colour, and Reel's
  conversions labelled it as video range.
  - New imports convert it properly.
  - Videos imported before this are corrected exactly when their project opens: one bit in the file's
    colour label is fixed in place, with no re-encoding, and their proxies are made again.
- **ScreenFlow transitions no longer add layers:** a cross-fade between two clips used to go on an extra
  "(overlap)" track, because Reel couldn't overlap clips on one track.
  - Reel now has crossfades within a track, like a DAW: the clips meet at a cut and each plays a little past
    it (its handle) while picture and sound blend, equal-power so the level doesn't dip. A wedge on the clip
    edges shows each one.
  - Moving transitions (push, slide, zoom…) become the same transition at the cut, half on each side.
  - Projects imported before this are folded back onto their own tracks when they open; the "(overlap)"
    tracks disappear.
  - Splitting, moving or trimming a clip away removes its crossfade cleanly.
  - ScreenFlow zooms, pans and fades on one clip were already keyframes on that clip, never layers.
- **Mixer › MAC APPS:** only shows apps that are playing sound. Apps that are open but silent (QuickTime
  Player sitting idle, helpers) are behind the IDLE button.

### Settings like a DAW's Preferences, and a live mixer
- **Settings (⌘,) has ten pages:** General, Appearance, Audio Hardware, Playback & Recording, Timeline &
  Editing, Processing & Performance, Spectral Display, Media & Storage, Export and This Mac. Every setting
  changes something real:
  - Autosave interval, undo levels, time display and what opens at launch
  - Playback buffer, scrub sound, recording and voice-over defaults
  - Track height, snapping, default transition, picture and title lengths, and Smart Zoom on drop
  - Viewer quality, proxies, the spectral editor's memory, and hardware or software encoding
  - Spectral display defaults (FFT size, scale, colours, range, waveform)
  - Export sound quality and the loudness target for new projects
- Options a Mac can't run well are greyed out, with the reason. RESET ALL SETTINGS puts everything back.
- **The mixer follows the timeline live:**
  - A track added anywhere (on the timeline, by an import, or with + TRACK in the mixer) gets its strip
    at once, and a removed track (or an undo) takes its strip away.
  - Double-click a strip's name to rename the track.
  - The new MIX BUS fader sets the level of the whole edit, in playback and in the export. MONITOR still
    only changes what you hear.

### Hour-long spectral editing, and a light mode
- **The spectral editor now works on files hours long**, the way RX and Audition do: the sound stays on
  disk and is read in 10-second blocks as needed. Edits are kept as a list, and a block is made by applying
  the edits that reach it. A fixed-size cache and an overview of the whole file keep memory about the same
  for a 3-minute clip and a 3-hour podcast. A fix across the whole file applies at once; its picture fills
  in in the background while you keep working. The old 5-minute limit (20 minutes on 16 GB Macs) is gone.
- **Light mode:** Settings › Appearance (Dark, Light, or match macOS), or View › Light / Dark (⇧⌘L).
  - Light is a brushed-aluminium faceplate, like a light-grey large-format console, with dove-grey keys
    and paper scribble strips.
  - Knobs, faders, VU meters, lamps, LED displays and tape reels look the same in both modes.
  - The window's own title bar and menus follow the chosen mode.

### Fits the Mac it runs on
- Reel is built for an 8 GB M1. The few options that need more memory, or a newer macOS, stay visible but
  greyed out, with the reason on hover. On Macs that can run them, they're simply there:
  - Recording above 4K
  - Recording 60 fps at 4K
  - Accurate background removal
  - Pitch-kept speed changes over 10 minutes in the export
  - Per-app sound, which needs macOS 14.2
- **Settings › This Mac** shows the chip, the memory and macOS, lists which options are available, and can
  unlock the memory-hungry ones anyway.

### Presets library (★ PRESETS, ⌥⌘P)
- **One browser for every preset:** cut transitions, transitions, title animations, motion presets,
  animated elements and sound effects. Each tile plays a live preview when you point at it, and a click
  applies it to the selection, or adds it at the playhead. You can search the whole library.
- **Cut transitions** play across a cut, so the outgoing shot hands over to the incoming one: zoom through,
  spin through, whip through, blur through, light leak, film burn, flash, glitch and shake. A click puts one
  on the cut nearest the playhead; ⌥-click puts it on every cut.
- **20 animated elements**, each with editable words and colours:
  - Four lower thirds
  - A call-out label and a speech bubble
  - Shapes: burst, ring pop, hand-drawn circle and arrow, underline swipe, highlight box, check and cross marks
  - Particles: sparkles and confetti
  - A subscribe button with a click, an emoji pop, a number counter and a progress bar
- **13 sound effects** made by Reel, so they're free to use anywhere: whoosh, swish, riser, hit, boom, pop,
  click, ding, glitch, camera shutter, typing, sparkle and record scratch. Transitions can add a matching
  sound on a Sound FX track.
- **AUTO:** puts transitions on every cut in one of five styles (Clean, Smooth, Punchy, Glitchy, Cinematic),
  with matching sounds. It can first scan the clips and cut them where the shot changes.
- **Smart Zoom and Time-lapse** can do the same while they scan the video. Time-lapse only adds them where
  the speed jumps.

### Mixer, track effects and clip controls
- **SOUND is now MIXER.** TIMELINE TRACKS shows a channel strip for every track of the edit, in timeline order:
  inserts (effects), EQ, pan, mute, solo and a fader with a meter. These change the edit and the export.
  MIC INPUT is a channel of its own. MAC APPS holds each Mac app's sound.
- **Track effects:** the **fx** button on a track header opens a numbered rack under the track. Each slot has a
  power switch, the effect's controls and presets. The effects are EQ, compressor, de-esser, noise gate,
  reverb, delay, limiter and gain/polarity. The same code plays live and renders in the export.
- **SPECTRAL** has its own button next to MIXER and opens the spectral editor for the selected clip.
- **Clip badges** like a DAW's: drag the clip gain (dB) up or down, and click the speed % for choices.
  The ◢ handle at a clip's end stretches its speed; the white squares at the top corners are fades.
- **Disable a clip (V):** it stays on the timeline but isn't seen or heard.
- **Video levels** in the VIDEO tab: brightness, contrast, saturation, black and white levels, midtones,
  output levels and Auto levels.
- Speed has its own **SPEED** tab in the inspector; it used to be repeated on every tab.
- **Resizable panels:** drag the dividers between the media list, the viewer, the inspector and the timeline.
- **Zoom and hand:** a mouse wheel or trackpad pinch over the timeline zooms it, and ⇧-wheel scrolls
  sideways. Press the middle button and drag to move around the timeline or the viewer.

### Audio devices, recording and storage
- **Device names fixed:** Reel's permission check rejected its own pages, so only "Mac's input / output"
  showed. Interfaces like a Scarlett Solo now appear as inputs and as the monitor output.
- **Settings › Audio Hardware**, laid out like a DAW's preferences: default input and which input of it,
  default output with a test tone, sample rate, I/O buffer size, and the outputs macOS reports.
- **Record window:** mic input (input 1, input 2, both mixed, or stereo), sample rate and monitor output.
  A Scarlett's mic is now recorded centred, not on the left side only.
- **Settings › Storage:** choose where new projects and their recordings are saved, including an external
  drive. Projects saved in other places still show on the Projects screen.
- **Projects screen:** SELECT… shows checkboxes so several old projects can be moved to the Trash at once.

### Speech, captions and ADR
- **CAPTIONS (Auto Captions):** Reel listens to the speech and writes timed captions, in 16 languages.
  It uses macOS speech recognition, which runs on the Mac when the language allows.
- **TEXT EDIT (Edit by Text):** a transcript of the edit. Click a word to jump to it. Select words and
  press Delete to cut them from every track. REMOVE FILLERS cuts um, uh and "you know", and TIGHTEN PAUSES
  shortens long silences. You can also find a phrase and cut every place it's said.
- **ADR** has a toolbar button. Voice Over has an "ADR: align each take" option that lines each new take up
  with the original line under it.

### Formats, zoom and motion
- **VERTICAL (Make Vertical):** re-frames the edit for 9:16, 4:5 or 1:1. Choose Follow the action (the
  pointer, or where things move), Centre crop, or the full picture over a blurred copy of itself.
- **Smart Zoom intensity:** Subtle, Medium or Heavy, also available in Time-lapse.
- **31 transitions:** the new ones include flash, push, whip pan, rise, drop, spin, elastic, glitch, wipes
  in four directions, iris, clock wipe, barn doors, blinds and a diagonal wipe.
- **7 new title animations:** wave, blur in, scramble/decode, tracking in, swing, roll up and stamp.
- **Motion presets** in the MOTION tab: Ken Burns, pans, tilt, handheld, punch in and out, zoom hit,
  shake, pulse, float, swing, pop, spin, slide, drop in and rise out. Each is made of ordinary keyframes,
  so it can be fine-tuned afterwards.

### Fixes
- Playback sound no longer crackles or skips. The timeline now follows the audio clock instead of seeking
  the sound, and the audio graph only changes when something has actually changed.
- Holding Space no longer flickers playback on and off.
- **ScreenFlow import:**
  - Sped-up clips were 3–30× too long, which piled them onto extra "overlap" tracks and doubled the sound.
    They now keep the right length.
  - Pictures came out too dark: ScreenFlow stores full-range colour, which is now converted. Earlier
    imports are corrected on playback.
- Proxies made in an earlier session are reused instead of being made again as "proxy-2" copies.
- A long project name no longer runs under CLOSE.
- The tool strip wraps onto a second row instead of hiding tools off the edge.

## 1.3.0 — New Document, templates, proxy editing
- **New Document** (New Empty Project): pick a preset (1080 vertical, 1080p, 4K, 1440p, 720p, square,
  4:5, Mac screens) or type a width and height, and a frame rate (24–60).
- **Built-in templates** for YouTube, YouTube Shorts, TikTok, Instagram Reels, Instagram feed and square
  posts. Each has Titles, B-roll, Main video, Voice, Music (−9 dB) and Sound FX tracks, an animated
  title card, a placeholder for your video, an end card that fades the video out, and two markers.
  They're in New Document and in File › New from Template.
- **Proxy editing**: 4K, HEVC and ProRes videos get a half-size (or quarter-size) H.264 copy made in the
  background; the preview plays it so playback and scrubbing stay smooth. The sound is copied across
  untouched. Export, thumbnails and freeze frames always use the originals. PROXY button on the tool
  strip: Automatic / Every video / Off, Half / Quarter size, make now or stop. A missing proxy falls
  back to the original by itself.
- **Any media format**: drag in (or ADD MEDIA) almost any video, sound or picture. What the editor can't use as
  it is gets converted once, as it's added, and your original file is never touched:
  - **Pictures**: HEIC/HEIF, AVIF, TIFF, BMP, PSD/PSB, JPEG 2000, TGA, ICO/ICNS, EXR/HDR, PICT and camera RAW
    (DNG, CR2, CR3, NEF, ARW, RAF, ORF, RW2, PEF, SRW…) become JPEG (PNG when they have transparency), at full
    size, upright. SVG is used as it is.
  - **Sound**: MP3, AIFF, CAF, FLAC, Apple Lossless, AAC/ADTS, AC-3/E-AC-3, AMR, AU, W64/RF64… become 32-bit WAV;
    Ogg Vorbis, Opus and Speex through the editor's own decoder.
  - **Video**: ProRes and other MOV/MP4 the editor can't export, AVI, MPEG-1/2 (MPG, VOB, M2V), AVCHD/MTS/M2TS/TS,
    3GP, DV, MXF… become MP4 (H.264, or HEVC above 1080p) with AAC, using macOS's own converter.
  - **WebM / MKV / MKA** (OBS, browsers, screen recorders): H.264 / HEVC with AAC are repackaged into MP4 without
    re-encoding (fast, no quality loss); VP8, VP9 and AV1 with Opus, Vorbis, FLAC, MP3 or PCM are converted to
    H.264 + AAC; sound-only files become WAV.
  - A progress window shows while files convert. WMV, FLV, RealMedia, WMA and MIDI can't be read on a Mac without
    extra software, and Reel says so.
- **Microphone permission**: when macOS hasn't let Reel use the microphone (each rebuild can count as a
  new app), device lists showed only "Input 1". Reel now asks for it, and if macOS says no, SOUND,
  Settings and Voice over show *Allow the microphone* with OPEN (straight to Privacy & Security ›
  Microphone) and RETRY; the lists refill by themselves when you come back.
- **SOUND console is light again**: the LED ladders are drawn on one canvas per fader and only when a
  level crosses an LED; the knob tick rings are a static image; each strip paints on its own; the
  monitor meter updates 20 times a second instead of every frame. No more flicker, and DONE closes at once.
- **Space in SOUND** plays / pauses the edit (to watch the meters) instead of pressing the last button
  again (which re-sent every strip).
- **Pick your audio devices by name** (Scarlett Solo, AirPods, MacBook Speakers…): SOUND's master section
  now has INPUT (MIC), with a live level, and MONITOR OUT; Settings (⌘,) and Voice over list the same
  named devices. macOS only reveals device names once the microphone has been opened, so Reel opens it
  for a moment when the names are missing.
- **Every app's channel strip shows its level** while SOUND is open (listen-only taps that end when you
  close it), not only apps you've changed.
- **Template thumbnails**: New from Template shows each built-in template as a card with a picture of its
  frame, title card and platform (YouTube's progress bar, the side buttons of TikTok / Shorts / Reels);
  New Document's template buttons use the same pictures.
- **Spectral editor, round 2 (the RX / Audition way of working)**:
  - Click anywhere on the spectrogram (or the time ruler) to put the playhead there; drag to select.
    ▶ PLAY plays from the playhead (Space), ▶ SEL plays the selection (⇧Space), ⟲ LOOP repeats it (⌘L),
    |◀ goes to the start; the view follows the playhead; a readout shows the time and pitch under the pointer.
  - Fixes are modules: picking one only shows its settings. PREVIEW (P) plays the selection with the fix,
    looping if LOOP is on; BYPASS flips to the original in step so you can compare; RENDER (↩) applies it.
    INSTANT (off by default) renders as soon as a selection is drawn, like RX's instant process.
  - ATTENUATE gains RX's Direction (before/after, above/below for steady tones and whistles, or both),
    Surround length and a before ↔ after tilt; REPLACE has Surround and tilt too.
  - New DE-NOISE: select a stretch of just the noise, LEARN, then RENDER cleans the whole clip (or a
    selection) with Reduction, Threshold and Smoothing.
  - DE-HUM has Base (auto / 50 / 60) and Harmonics; DE-CLICK has Sensitivity.
  - INVERT (⌘I) selects everything except what you drew; ⌘A selects all.
- **Spectral editor** (right-click an audio clip › Spectral edit…, SPECTRAL… in the Inspector's Audio
  section, or ⌥⌘S), in the spirit of iZotope RX and Audition's Spectral Frequency Display: the clip's
  sound as a spectrogram (log/linear, Amber/Magma/Mono colours, FFT 1024–8192, dynamic range, waveform
  overlay), wheel zooms time, ⌥-wheel zooms pitch. Selections: TIME, FREQ, BOX, LASSO, BRUSH (⇧ adds),
  feathered edges and HARMONICS ×2…×6 to catch a voice's or a hum's overtones. Fixes: ATTENUATE (to the
  level around it), HEAL (rebuild from both sides), GAIN, REMOVE, KEEP ONLY, plus DE-HUM (auto 50/60 Hz
  and harmonics, with 3 Hz-narrow notches) and DE-CLICK. Space plays the selection; A/B compares with the
  original; every edit is listed and can be removed on its own (⌘Z for the last). APPLY renders a new
  WAV for the clip and keeps the original, so reopening lets you change or remove the edits. A video
  clip's sound is detached first so the picture stays untouched.
- **Voice over** (🎙 VOICE OVER on the tool strip, ⇧⌘R): a small floating panel with your mic, a level
  meter, a 3-2-1 countdown and RECORD. The edit plays from the playhead while you talk; the take lands on a
  Voice-over track exactly where you said it (input and output latency taken out). Space or STOP ends it,
  Esc throws it away; *Mute the edit* keeps the speakers out of the mic when you're not on headphones.
- **Punch in** (⇧⌘P, or PUNCH IN in the panel): mark In (I) and Out (O), and Reel plays a pre-roll of the
  old take, records, plays a short post-roll, then replaces only In→Out with 12 ms crossfades. Every take
  stays in the media list, and ⌘Z puts the old one back.
- **Settings (⌘,)**: pick the microphone (with a live level meter; the Record window starts with it)
  and where Reel plays its sound (Focusrite, headphones, AirPods…) with a TEST TONE. The output is the
  same as SOUND's MONITOR OUT; devices plugged in later appear by themselves.
- **SOUND is now a console**, laid out like an SSL / Allen & Heath desk: one channel strip per app,
  top to bottom: TRIM (+12 dB) and high-pass filter; a four-band EQ (HF shelf red, HMF green and LMF blue
  with frequency sweeps, LF shelf) with EQ IN; ROUTE (which speakers or headphones) and PAN in the
  middle; MUTE and SOLO; a long-throw fader with a real fader law (−∞ … 0 … +10 dB) and a green /
  yellow / red LED ladder; a white scribble strip with the app's name and icon. Knobs: drag up/down
  (⇧ fine), scroll, double-click to reset; the green LCD shows the control you're touching. The audio
  helper gained pan and a proper parametric strip EQ (RBJ shelves, peaks and a high-pass) next to the
  old 10-band EQ (a GEQ button appears where that's still on, to switch it off).
- The master section is Reel's own **monitor**: EQ, balance, mute, output device and a red master
  fader with meters. It shapes only what you hear while editing, never the export.
- macOS sound services and app helpers (com.apple.*, …Helper, arkaudiod…) are hidden; SYSTEM shows them.
  Solo is lifted when you close SOUND, so it never sticks.
- **ERNIE "isn't downloaded" when it is**: Reel now looks in every Hugging Face cache location (Studio's
  chosen folder, HF_HUB_CACHE, HF_HOME, ~/.cache) and, when it still can't find or read the model,
  says where it looked and why instead of asking you to download it again.
- **◀▶ MAX IN** next to the timeline zoom: zooms all the way in around the playhead (single frames);
  click again to go back. FIT ALL stays the all-the-way-out button. View menu: ⇧⌘=.
- **Press and hold SELECT** (or right-click it) for a menu: Select tool, Select all, All video, All
  audio, All text and titles, All pictures, All callouts/arrows/drawings, Everything on a track, from
  the playhead on, or before it, and Select none. Each shows how many clips it picks; drag any one of
  them (or ⌥← ⌥→) to move them all together.
- **Smart Zoom** (the tool strip's SMART ZOOM, was AUTO ZOOM) now works on **any video**, not just Reel
  recordings: it watches the picture, finds where things move, where the shots cut (to the frame) and
  where the detail is, and adds zoom and pan actions. Styles: *Follow the action* (tutorials),
  *Punchy* (social: quick punch-ins and jump zooms on cuts) and *Cinematic* (old footage: slow Ken Burns
  pushes). Amount slider, selected clips or every video, and an option to do it by itself for every
  video dropped on the timeline. Picture-in-picture clips zoom inside their own box; Reel recordings
  can still follow the pointer. Every zoom is an ordinary action you can adjust or delete.
- **Zoom the preview with the mouse wheel or a trackpad pinch**, around the pointer (25%–800%; it
  snaps to Fit and 100% on the way through). When zoomed in, drag the empty area around the picture,
  middle-drag, scroll sideways or ⇧-scroll to pan; double-click the empty area to fit. The size menu
  gains 25%, 200% and 400% and shows the wheel's zoom.

### Spectral editor: the rest of the RX toolkit
Reel's own processing (nothing taken from iZotope), each checked by a test on a sound built to have that problem:
- **De-plosive**: takes the thump out of P and B sounds, pops and mic knocks (sensitivity, strength, frequency limit).
- **De-wind**: flattens gusts and buffeting below a cutoff while steady low sound stays.
- **Mouth De-click**: lip smacks and tongue clicks (sensitivity, frequency skew, click widening).
- **De-ess**: classic (whole band) or spectral (only the harsh peaks); threshold, cutoff, speed.
- **Breath Control**: finds breaths between words; turns them down by a gain or to a target level.
- **Dialogue Isolate**: keeps the voice, turns traffic, crowds and rooms down.
- **Spectral Recovery**: finds where the highs were cut off (phone, Zoom, low-bitrate files) and rebuilds them.
- **Ambience Match**: LEARN a room tone, then fill a selection with it or fill every dead gap in the clip.
- **Pattern** and **Partials + Noise** repair modes: fill a hole from the best-matching stretch nearby, or carry
  tones straight across it (exact frequency, level and phase on both sides) over healed noise.
- **Find Similar** (⌘F): select one click, cough or beep and every similar one is selected; ◀ ▶ visit them.
- **Δ REMOVED**: while previewing, hear only what the fix takes out.
- The chosen module's settings sit in their own column beside the rack, so every module stays in view.

### Spectral editor: restoration in the CEDAR tradition
Reel's own processing, designed from what CEDAR's tools are documented to do (nothing taken from CEDAR), each tested:
- **GAIN** now sets a level inside the selection and another outside it (outside at −∞ keeps only the selection).
- **PATCH**: select a good stretch, SET SOURCE, select the bad spot; optional retune in semitones (clean resampling).
- **REVERT**: paint any area back to the original sound, keeping every edit outside it.
- **DE-CLIP**: redraws flattened peaks, including clipping that was compressed afterwards; output gain for headroom.
- **DECRACKLE**: low-level crackle and grit under what DE-CLICK catches.
- **AUTO DEHISS**: hiss reduction with no LEARN step (tracks the noise); Attenuation, Bias, LF bias.
- **DE-BUZZ**: hum and buzz up to 500 Hz, followed frame by frame when its pitch wanders.
- **DETHUMP**: replaces bumps and handling thumps with the low end that belongs there (ignores voices starting).
- **DE-BARK**: finds dog barks (automatically, or every bark like one you select) and pulls just the bark down,
  keeping the voice under it.
- **DIALOGUE ISOLATE** gains six band trims (bass to air), like a dialogue noise suppressor's band faders.
- REPLACE now bridges each separate part of a selection from its own surroundings (it treated them as one before).

### Import ScreenFlow projects
Drop a `.screenflow` project onto Reel (or choose it in Import) and it comes in already laid out:
- **Recordings** are converted: the screen to H.264 MP4 (ScreenFlow's own screen codec decoded by Reel: changed
  regions, block maps, flat / transform-coded blocks), the sound to WAV (ScreenFlow's lossless coder decoded), with
  the project's per-input mix applied (e.g. a mic on input 1 of a Scarlett plays in both ears).
- **The pointer** comes across as a separate track (positions, clicks, the window in front), so Reel draws it with
  its own pointer options instead of it being baked into the picture.
- **The timeline:** tracks in ScreenFlow's stacking order, clips with their timing, trims, speed, position, scale,
  rotation, opacity, crop and volume; cross-transitions (overlapping clips get a lane of their own with the fade);
  text with font, size, colour, alignment and background; zoom / pan video actions as keyframes; callouts
  (freehand area, pointer or front window) with dim, zoom, blur and outline; markers.
- Works with projects from every ScreenFlow document version (the format of each is built in). The canvas is set to
  the project's size when Reel's timeline is empty.
- Flattened `.screenflowf` files: Reel asks for a normal Save As first.

### Speed, the ScreenFlow way (and better)
- **Clip panel** laid out like ScreenFlow's Clip Inspector: Duration (type a length and the speed fits it),
  Speed as a slider (fine around 100 %, 5 % to 2000 %) and a typed %, preset chips, Keep pitch, Source duration,
  Play clip in reverse and Locked.
- **⌘-drag a clip's edge** to change its speed by eye (live % · × · length readout); plain drag still trims,
  ⌥-drag still rolls.
- **Speed Up ⌥⌘.**, **Slow Down ⌥⌘,**, **Speed…** and **Normal Speed** in the Edit menu and the clip menu, for
  every selected clip. Keyframes, actions and fades stretch with the clip; it never runs into the next clip.
- **⚙ on the selected clip** opens the clip menu (ScreenFlow's gear).
- **Export keeps the pitch** of sped-up or slowed sound (WSOLA time stretch), as the preview always did; turn
  Keep pitch off for the tape-style effect.
- ScreenFlow import: freehand callouts drawn with the square come in as rectangles (circles as ovals).

### Time-lapse presets
- **TIME-LAPSE** on the tool strip and Edit › Time-lapse…: pick a preset (YouTube 60 s / 3 min, Shorts 30 s,
  art time-lapse, skip the idle parts, fit a length, even speed) or type a length. Busy stretches (cursor,
  typing, picture changes, speech) play slower; idle stretches race through. Sound can be muted or kept at the
  same pitch, and Smart Zoom can follow the action in the same step.

### ADR: Align to Guide
- Select the re-recorded line and the original production dialogue and choose **Align to Guide (ADR)… ⌥⌘A**
  (Clip menu, or the clip menu when two clips are selected). The new take is matched to the guide syllable by
  syllable and re-timed onto it, pitch kept, so it fits the lips. Tightness (loose / normal / tight), a limit on
  how much speech may stretch (pauses can grow or shrink freely), and an option to mute the guide afterwards.
- A new aligned file is written; the original take is kept. Choose the command again on the aligned clip to
  restore the original take.

## 1.2.0 — ScreenFlow feel, round 2
- Tools: **A** select, **T** blade (click a clip to cut it where you click; ⌥-click cuts only that clip).
  SELECT / BLADE keys on the tool strip; a white line shows where the blade will cut.
- Canvas: eight handles; hold **⌥ Option** to turn them into crop handles (what's left stays in place).
  Moving and resizing snap to the frame's centre and edges, with pink guide lines.
- Fades: drag the little squares at the top corners of a clip to fade it in or out (sound and picture).
- Right-click menus on clips, keyframes, actions, clip markers, empty timeline and the canvas selection
  (delete keyframes or actions, fades, splice here, reverse, detach audio, lock, group, centre / fit / fill…).
- Transport: FRAME ◀ ▶ while playing shuttle 2× / 4× / 8× forward or rewind (J / L too); PLAY returns
  to normal. Grab either reel and turn it to scrub picture and sound.
- Inspector: ALL · VIDEO · AUDIO · MOTION · SCREEN · CALLOUT · TEXT · FX keys to show one kind of setting.
- Callout magnify goes to 10×.
- Projects: ⏏ CLOSE in the header (⌘W); ⌘-click / ⇧-click to pick several projects and move them to the Trash.
- AI Image: GENERATE explains right under it why it can't paint yet (and checks again when pressed);
  a small live preview shows the picture forming.
- Fixes: Play in Reverse on sound clips (now a WAV, with real progress); pan showed "RNaN" on older
  projects; the deck no longer spills over the inspector on narrower windows; the home-screen tape runs
  behind the reels.

## Reel-to-reel look
- The transport is now a tape deck: supply and take-up reels whose tape packs follow the playhead and
  turn while playing or scrubbing, piano-key transport buttons (PLAY latches down and lights green),
  a tape counter, two needle VU meters reading the preview mix, and a 3¾ · 7½ · 15 ips speed switch
  (½×, normal, 2× preview). The home screen carries a turning reel pair.
- Automation points: double-click, ⌫, or right-click › Delete point; right-click for curve shape.
- Idea notes turn dark slate with a blue outline on hover.
- Floating rack-style REC panel with STOP while recording; delete projects from the home screen.

## FLUX.2 [klein] as a second picture engine
- AI Image and Thumbnail Studio: ENGINE switch, ERNIE or FLUX. FLUX.2 [klein] 4B (Black Forest
  Labs, Apache 2.0) follows long, detailed prompts closely; 4 steps.
- Uses the 4-bit copy Protoart Studio already downloads (same pinned revision, shared cache, 4.4 GB);
  GET FLUX downloads it on a Mac where Studio hasn't.
- Built for 8 GB Macs like Studio: the text encoder is dropped once the prompt is encoded, prompts
  are cached across variations, LoRAs stay unbaked add-ons, only one picture engine is in memory at a
  time, and both unload 90 s after use on small Macs. Starting from a frame uses klein's edit mode.
- FLUX.2 LoRAs come from Protoart Studio's "FLUX.2" LoRA folder.

## ScreenFlow parity, round 1
- EXPLAIN button in the header (⌘/): rest the pointer on anything to see what it does.
- Timeline: rolling edit (⌥-drag where two clips touch), close gap on a track / on all tracks, close
  every gap on a track, insert a gap, ripple-delete In→Out or between markers, clip markers (⇧M),
  colour labels.
- Media library: search, kind / unused filter, rename, replace file, show in Finder, select clips
  using it, Global Library for media every project can use.
- Export: format, size, frame rate and quality settings; your own presets; iPhone / iPad and App Store
  presets; animated GIF and animated PNG (our own encoders, only changed areas stored); batch export
  to a folder; size and time estimate.
- File: Save as Template, New from Template (also on the home screen), Archive Project.

## Fixes from the first hands-on test
- Scrubbing: the sound no longer keeps playing after you let go; the picture no longer flickers
  (seeks are queued one at a time and the last frame stays up while the next one decodes).
- Typing in any text box no longer starts playback or triggers single-key shortcuts (Space, S, M, I,
  O, [, ], ⌫ were menu shortcuts that macOS fired even while typing; ⌥X / ⌥F now work on Mac keyboards).
- AI Image: picture on top, the three modules side by side in a vertical rack; notes and warnings
  are set in a clear typeface, dark on the tape.

## 1.1.0 (in progress)

- Voice Clean and DeReverb built in (RNNoise + our own late-reverb suppressor), per clip, with presets.
- Audio Unit hosting for clips and the master (out of process), e.g. CEDAR and Waves.
- Master: TG-style finishing chain, BS.1770 loudness targets and a true-peak limiter at export.
- Per-app recording and Sound mixer (Core Audio process taps).
- Thumbnail Studio: 9 size presets, 14 channel types with title looks, badges and picture ideas,
  ERNIE LoRA styles, add the thumbnail to the project.
- AI Image: generate pictures for the edit and add them to media or the timeline.
- Keyframes: ◆ next to position, scale, rotation, opacity, callout, text size, volume and pan sets a
  keyframe at the playhead; diamonds on clips (drag to retime, ⌥-click to delete); linear/smooth/hold.
- Track panel like Pro Tools / Audition: solo, mute, hide, volume and pan knobs, and automation lanes
  (volume, pan) with Read / Touch / Off modes; applied in preview and export.
- Scrub: drag the playhead or ruler, also while playing (playback continues where you let go); SCRUB
  toggle to hear the sound while dragging.
- Selection: ⌘A selects all, ⇧⌘A everything after the playhead, drag a box on empty timeline space,
  ⌥← ⌥→ nudge by a frame (⇧ for a second); dragging any selected clip moves them all.
- Zoom: − / + buttons and FIT ALL (⌘0) zoom all the way out to the whole project, however long.
- Fixed: some MP4s (negative frame offsets in a version-0 ctts) showed as hundreds of hours long;
  projects that saved the wrong length are repaired when opened.
- HELP moved to the top bar.
- Stage A (ScreenFlow parity): freeze frame (⌥F) that keeps every track in sync; play in reverse
  (⌥⌘R) via a reversed copy rendered in small windows (bounded memory); detach audio (⌃⇧S); lock
  (⌘L); group / ungroup (⌥⌘G); trim front / end to playhead ([ ]); mark in / out (I, O, ⌥X) with
  "In to Out" export; copy style / paste style / paste properties (⌥⌘C, ⌥⌘V, ⇧⌘V); save frame
  (⌥⌘F); delete unused media; SMPTE timecode and track height in the View menu. AI Image moved to ⌥⌘I.
- Stage B (screen-recording polish): record clicks (and, only if you turn it on, keystrokes) through a
  listen-only input monitor; click effects (ring, ripple, dot; right-click colour) and click sounds in
  preview and export; keystroke display (style, position, shortcuts only, hold time); "keep the pointer
  editable" recordings with a drawn pointer you can hide, enlarge or swap (when macOS honours it);
  callouts that follow the pointer, freehand callouts drawn on the preview, build in / out timing;
  snapback actions (⇧⌘K); recording "stop after" timer.
- Stage C (text, captions, titles): caption lane with SRT / WebVTT import and export, burn-in option
  and an .srt saved beside exported movies; letter-by-letter text animations (build, build scale,
  fade letters, character flip, gravity, move into place, break apart, bounce) with adjustable length;
  9 title templates with live previews; saved text styles (any project); annotation clips you draw on
  the preview that draw themselves on; speech from text with the Mac's own voices (offline); fill
  opacity for boxes. Toolbar: one + INSERT menu, and the header fits a 13-inch screen.
- Stage D (picture): GPU filter stack (one WebGL pass) in preview and export — colour (exposure,
  contrast, highlights, shadows, saturation, vibrance, temperature, tint), 8 built-in looks, .cube
  LUTs (copied into the project), sharpen, blur, vignette, black & white, green screen with spill
  removal and an eyedropper; background removal for people via Apple Vision (a mask video made once,
  on the Neural Engine); motion blur on export. Filters render at no more than the size shown.
- Studio-gear finish to match ProtoArt Press and Wake: brushed black faceplate, screws, lamps, bakelite
  buttons and fader caps, seven-segment timecode, rack-module windows, masking-tape notes.

## 1.0.0: PR-1 first version

- Recorder: screen or window, camera, microphone and computer audio to separate files; pointer track.
- Editor: tracks, trim/split/ripple, snapping, markers, undo; clip transforms, crop, corners, shadow,
  border; actions (zoom & pan) and Auto zoom; text, callouts, arrows; transitions; speed; audio fades,
  mute, ducking.
- Thumbnail Studio with ERNIE-Image Turbo (text-to-image and image-to-image from a frame) and prompt
  suggestions, using Protoart Studio's installed engines.
- Export: H.264 / HEVC + AAC MP4 or AAC audio with WebCodecs and our own MP4 muxer.
