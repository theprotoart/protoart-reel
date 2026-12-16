// HELP: how Reel works, as topics you can search. Type a question or a word ("pause", "claps", "shortcut",
// "plug-in") and the topics that answer it stay, with the words lit. The window scrolls; nothing is cut off.
// Text markup: **bold** and `key`.
import { el, modal } from './ui.js';

// Each topic: [title, extra words people might search for, paragraphs, group]. Group 'how' = how to,
// 'fix' = troubleshooting (written as the problem you see, then what to do).
export const TOPICS = [
  // ------------------------------------------------------------------ how to
  ['Getting started', 'start begin new project edit record simple full guide keys panel layout add home projects', [
    'Press the red **● RECORD** key (top right, `⌘R`) to record your screen, a window, or two windows side by side. To edit a video you have, bring it in from **Add › Your videos & pictures**. **‹ PROJECTS** (top left) goes back to your projects; Reel saves first.',
    'Everything you can put in your video is in **Add**, on the left: Text, Animations, Graphics, Zoom & highlight, Your character, Music & sounds, Your videos & pictures. Click one and it fills the panel; **‹ ADD** goes back. **Fix & finish** under it has **Sound** (Auto mix, the Mixer, clean-up) and **Repair**. **More tools** at the bottom has the rest.',
    'Over the picture: **Zoom**, **Highlight**, **Arrow**, **Text** and **Draw**. On the right: whatever you selected, or your next steps when nothing is. Every tool, the way Reel used to look: **More tools › Classic layout**.',
    'Turn on **EXPLAIN** (`⌘/`) and rest the pointer on anything to see what it does. Or type what you want in the search box in the top bar (`⌘F`): “versus”, “remove background”, “export”. It lists the commands that do it; press Return for the first.'], 'how', 'record'],
  ['Record two windows side by side', 'two windows dual screen both apps side by side split screen compare record second window multiple screens', [
    'In **New recording** (● RECORD), pick **⧉ Two windows, side by side** next to “What to record”, then click two windows: **①** goes on the left, **②** on the right. Each is recorded to its own file and lands on its own track, side by side.',
    'Reel records both without the pointer and draws one itself, on the window you’re working in (where they overlap: the one you last clicked in), so it never shows twice.',
    'For a comparison video, leave **Make it a versus video** on (it is when you pick two windows): see “Make a versus video”.'], 'how', 'record'],
  ['Make a versus video', 'versus vs comparison compare a vs b rounds scoreboard winner battle head to head spotlight results', [
    'Record two windows side by side (● RECORD › **⧉ Two windows, side by side**) with **Make it a versus video** on. Type your rounds (one a line) and pick each side’s colour.',
    'While you record, press **MARK** on the floating panel (`⌥⇧⌘M`) or clap three times each time you move to the next round.',
    'When you stop, Reel asks who won each round (A / B / Tie). Fix the names, **＋ Add a round**, type where one starts, or take one out with ×. Then **Build the versus video**: the A vs B intro, a title for each round, a scoreboard that ticks up, a spotlight on the window you’re in, the results and the winner, with sounds. (Your character isn’t added: put it in yourself if you want it.)',
    'Already recorded two windows? Press **Open it** here, or `⌘F` › “versus”. To change a winner later, click any piece of it on the timeline: each round’s winner, the **Overall winner**, **⇄ Swap sides** and **Repair** (puts back a piece that went missing) are at the top on the right, and **＋ Character** puts your character on its own Character track, pointing at the winner (it isn’t added unless you ask); **Names, rounds…** opens the rest.',
    '**From separate recordings** (handy when you re-record one side): click a recording on the timeline and set its **Versus side** to **Left**; another to **Right** (or select both and press **Put side by side**). Then **Make the versus video**. Re-recorded a part? Click the old clip › **Swap in a new recording…**, then **Repair**.',
    '**Round by round** (the simplest way, as you add parts): select the clips of a part, or put the playhead on it, and press **⚔ VS ROUND** in the tool bar under the picture (or right-click the clip, or a section’s name on the ruler, › **⚔ Make … a versus round**; or **＋ Make this a round** on the right). Name it, pick who won, done: a ROUND splash at its start, who won at its end, the scoreboard over it, and the results and winner after the last round. Then the next part, the same way. Any recordings work: one window, two, or separate takes.',
    '**At a cut**: put the playhead on the cut (or right-click the clip there › **⚔ A new round starts here**) and press **⚔ VS ROUND**: a new round starts right there, with its ROUND splash at the cut (after the last round: it runs to the end). Rounds hold on to their clips: move or ripple the clips and press **LINE UP** (in the Versus box, a versus piece’s right-click, or ⌘F “line up”) and the splashes, energy bars and results follow. Drag a ROUND splash to where its round should start, then LINE UP. **+ Add a round** in the setup adds it at the end.',
    '**Fixing it**: click any versus piece; at the top of the Versus box, **⟲ LINE UP EVERYTHING** puts every round, splash, energy bar and result back in place, and **CLEAR ALL ROUNDS…** (also on the right-click menu of any ⚔ section on the ruler) takes every round and versus graphic out (your recordings stay; ⌘Z puts it back). **×** next to a round takes just that round out; so does deleting its ROUND splash on the timeline (deleting a ROUND WON splash leaves that round undecided), and the energy bars follow. Right-clicking a versus piece has both too.',
    'A round not decided yet: pick **—** for it (no point, no splash, not in the results). Several versus videos in one project (each with its own intro and energy bars)? **Join all into one** at the top of the Versus box (or ⌘F “join versus”) makes it one fight with the energy bars all the way through.',
    '**Look**: **Arcade** (the default: fighting-game title screens, with ROUND 1 … FIGHT!, energy bars that drop a segment each time the other side wins a round, WIN stamps and a WINNER! screen, PERFECT! when one side takes every round) or **Clean**. Change it in the setup, on any versus piece, under **Project** on the right (nothing selected), or `⌘F` › “versus look”: it changes every versus graphic in the project at once, an old project’s too, keeping the names, winners and timing.',
    'Its three **Versus** tracks hold only the versus pieces, and they stay on them: a new recording never lands there. Pictures in the A vs B intro: drop one from Finder or MEDIA, then **Fit** (Auto, Whole, Fill) and **Size**.'], 'how', 'versus'],
  ['Story templates: plan it, then record it', 'template story plan versus tutorial product review reaction steps parts rounds record panel who won mark', [
    'Projects › **FROM TEMPLATE…** › **Story**: Versus, Tutorial, Product review or Reaction. Name the parts (one a line; a versus video also takes the two sides’ names) and press **Make it and record**.',
    'While you record, the floating panel shows the part you’re on (“STEP 2 · PICK A MODEL”). Press **MARK** as the next one starts. In a versus video, pick **who won** the round right on the panel; when you stop, the rounds come in already decided.',
    'Each part lands on the ruler as a section with its name. **Next steps** shows which part to record next.'], 'how', 'record'],
  ['Versus extras: final round, streaks, crowd, character, shorts', 'final round combo streak in a row crowd cheer applause character react highlight shorts reels tiktok vertical', [
    'The last of three or more rounds says **FINAL ROUND**. A side that wins rounds in a row gets **2 IN A ROW!**, **3 IN A ROW!** on its splash.',
    'In the Versus box: **📣 CROWD** turns an arena cheer on for each round won and the winner; **＋ CHARACTER** puts your character on the winner card and has it turn to each round’s winner as it’s won; **▮ HIGHLIGHT SHORTS…** exports each round’s finish and the winner as vertical shorts.'], 'how', 'versus'],
  ['＋ INSERT: tips, ratings, replays, countdowns…', 'insert tip warning before after zoom keyboard shortcut checkpoint progress done rating verdict pro con spec unboxing price date place archive photo quote timeline year interview map travel replay face cam reaction shocked laughing mind blown hot take pause point hype meter sponsor subscribe countdown blooper youtube chapters', [
    '**＋ INSERT ▾** on the tool bar puts something in at the playhead. Your style’s things come first (Tutorial, Review, Documentary, Reaction, Versus), then the ones for any video; **From the other styles…** has the rest.',
    '**Tutorial**: tip, warning, before/after, zoom on this, keyboard shortcut, checkpoint, the steps’ progress bar, a “You did it!” card. **Review**: a rating (they add up to the **verdict stamp**: BUY IT, WAIT FOR A SALE, SKIP IT), pros and cons (one running list in the corner), a spec counting up, an unboxing, a price tag.',
    '**Documentary**: date and place typed out, an archive photo, a quote, a year on a timeline, an interview name, travel on a map. **Reaction**: **instant replay** (the last 3 seconds again, slowed; the rest moves over), face cam pop, shocked / laughing / mind-blown stamps, a hot take, pause & point, the hype meter.',
    '**Any video**: a sponsor spot (it remembers your sponsor), a subscribe nudge, a countdown, a **blooper** (the clip goes to a blooper reel at the end) and **Copy YouTube chapters** (every round, step and section as timestamps for your description).'], 'how', 'edit'],
  ['Steps, chapters and parts (＋ STEP)', 'step add step insert tutorial chapter documentary part review moment reaction items what you need list section', [
    'In a Tutorial, Documentary, Review or Reaction project (pick it on the home screen, or Project › Style), the tool bar has **＋ STEP** (＋ CHAPTER, ＋ PART, ＋ MOMENT). Put the playhead where it starts and press it.',
    '**In it**: the clips already there, **a recording put in here** (everything after it moves over to make room), or **record it now** (the same, once you stop).',
    'Each is a section on the ruler: drag it, drag its edges, double-click to rename; its graphics follow. A tutorial’s step gets its title, a STEP badge in the corner (with a picture of what it makes, if you pick one), and **What you’ll need** (Next steps) lists your items, ticked off at step 1.'], 'how', 'edit'],
  ['Hype: Calm, Lively or Hype', 'hype energy calm lively loud punchy quiet soft mood louder softer more fun look sounds zooms arcade clean', [
    'One control for how loud the whole video feels, at the top of **Next steps** (click an empty part of the timeline to see it), in the **Project** box and in the Versus box.',
    '**Calm**: the clean versus look, sound effects softer, zooms gentler. **Lively** (where every project starts): arcade graphics, sounds and zooms as you made them. **Hype**: arcade, harder hits, bigger zooms.',
    'It changes everything already in the video and what you add later. Your own levels are kept underneath, so going back to Lively is exact; `⌘Z` undoes a change. Also `⌘F` › “hype”.'], 'how', 'edit'],
  ['Recording', 'record rec screen window camera microphone mic computer audio countdown stop pause resume menu bar icon', [
    'Press the big **REC** key (`⌘R`), pick a screen or a window, and choose camera, microphone and computer audio. After the countdown Reel hides. The REC key stays down with its lamp blinking while you record.',
    'While recording, the panel at the bottom of the screen has **MARK**, **PAUSE** and **STOP** (`⌥⇧⌘M`, `⌥⇧⌘2`, `⇧⌘2`). Clicking the red icon in the menu bar opens its menu (Resume, Stop…). A pause is simply left out of the recording, however long it is. If the Mac locks or sleeps during a pause, RESUME carries on in a new part placed right after the first.',
    'Each source is saved as its own file (screen and camera as MP4, sound as lossless WAV). A recording’s clips come in **grouped**: move or trim one and the others follow. **UNGROUP** splits them.',
    'New recordings appear at the **top of the Media list** with a **NEW** tag for 10 minutes.'], 'how'],
  ['Takes: clap when a line goes wrong', 'takes take clap claps mistake retake bad keep drop mark marker fluff redo', [
    'Messed up a line? **Clap three times** (or press `⌥⇧⌘M` / **MARK**), pause, and say it again. When you stop, Reel listens to the microphone and splits the recording into takes at each clap.',
    '**✂ TAKES** lists them. The take before each clap is marked **DROP**; the last one is kept. Play any take with ▶, switch **KEEP / DROP**, then **REMOVE DROPPED TAKES** cuts them, claps and all, and closes the gaps (`⌘Z` brings them back).',
    'For other footage: select a clip and press **LISTEN FOR CLAPS** in TAKES (or Edit › Find Clap Markers…). **Auto Edit** can find and cut claps too (its **Claps** setting).'], 'how'],
  ['Video shows black (proxies)', 'black screen preview not showing video missing picture blank dark frozen stuck proxy proxies preview copy damaged corrupt recording slow choppy', [
    'If a video shows black or freezes in the preview: right-click the clip › 🩹 Picture black or frozen? Make a clean preview copy. macOS makes a clean, smaller copy that the preview plays from then on. Your recording isn’t changed, and export still uses it. Reel also offers this on the preview by itself when it spots a video it can’t show.',
    'PROXY (under the picture-size menu, beside the tape speed; also in ⚙ ▾) sets the preview copies: Automatic (big, HEVC and ProRes videos), every video, or off; half or quarter size (quarter for slower Macs). 🩺 Check & repair lists any video that may show black, with the fix.'], 'how'],
  ['Labels and moving a section', 'label labels name section bookmark chapter come back move rearrange reorder scoot shift section earlier later swap', [
    'Labels: double-click the ruler (or right-click it › 🏷 Add a label here) to put a named, coloured label along the top of the timeline. Click a label to put the playhead where you click (as on the ruler). Drag it and that whole section of the edit moves with it: everything under it (picture, sound and titles, with their cuts and fades), the rest closing up and making room. ⌥-drag moves just the label; drag either end to make it longer or shorter; double-click to rename; right-click for its colour.',
    'Moving a section without a label: set In and Out around it (I and O), then PARTS ▾ › ↔ Move In–Out section… The section (picture, sound and titles, with their cuts and fades) follows the pointer: click where it should start. The rest closes up and makes room. Lock a track (music under everything, say) to keep it where it is. ⌘Z puts it back.'], 'how'],
  ['Nested clips (compound clips)', 'nest nested compound clip fold group several clips into one combine merge break apart unnest', [
    'Select the clips (drag a box round them, or ⌘-click), then **▣ NEST** on the tool bar or ⌥⌘N: they fold into one violet ▣ clip on the topmost of their tracks. Move, trim, split, delete or copy it like any clip; everything inside plays and exports exactly as before.',
    'To change what’s inside: select it and **▣ BREAK APART** (the same button, ⌥⌘N, or in the inspector). The clips come back as they play, on the tracks they came from. Edit them, then nest them again.'], 'how'],
  ['Record a voice-over', 'voice over voiceover narrate narration record mic microphone new track', [
    '**🎙 VOICE-OVER** on the tool bar (beside ✚ CLIPS) opens the voice-over recorder: it records your voice from the playhead and puts the take on a Voice-over track of its own. Nothing else in the edit changes: no tracks are hidden or muted.'], 'how'],
  ['Put parts together (compound clip)', 'compound clip put together assemble string out parts nest hide mute others', [
    '**PARTS ▾ › ▣ Put parts together (compound clip)**, **▣ PUT PARTS TOGETHER** on the guide bar when you’ve kept parts, or right-click the ruler copies the parts you kept (the green PART boxes, or the clips you selected) end to end from the start into one nested clip on a new track. Every other track is hidden and muted.',
    'Your original edit isn’t changed, only hidden and muted: ⌘Z, or right-click the ruler › **Show the original tracks**, brings it back.'], 'how'],
  ['Jump between parts', 'jump next previous part parts kept clip clips selected marker skip go to navigate scroll find auto edit green', [
    'The **◀ PART 2/11 ▶** control in the top bar (beside FRAME GUIDE), or ⌘← and ⌘→, puts the playhead on the previous or next part you kept for Auto Edit (the green PART boxes) and scrolls the timeline there, so you don’t have to scroll to find them.',
    'With no parts kept it steps through the clips you’ve selected instead (select several first), then the markers, then every cut. The middle shows which one you’re on.'], 'how'],
  ['Frame guide for vertical videos', 'frame guide vertical 9:16 tiktok reels shorts portrait 4:5 square 1:1 safe area box crop framing outline green line', [
    'Click **FRAME GUIDE** in the top bar (beside CLOSE), or **▯** on the right of the picture (under 🔍), or press ⌥⌘G, and pick 9:16 (TikTok, Reels, Shorts), 4:5 (Instagram feed) or 1:1 (square). A faint green box shows what that shape keeps of your wide project, and the rest dims a little. Move and scale your clips so what matters sits inside it. The guide is only on the screen; it’s never in an export.',
    'To export exactly what’s inside the 9:16 box: in Export pick a vertical preset (★ TikTok · Reels · Shorts), tick **Make it vertical for this export**, and choose **What’s inside the viewer’s 9:16 guide** (picked for you while the guide is showing). Your project stays wide, so a wide version and this vertical one can go in one batch.'], 'how'],
  ['Punch in on an area', 'punch in out push zoom area box spot point direct viewer focus highlight quick push', [
    'To point the viewer at part of the screen: put the playhead where it should happen and click **🎯** on the preview (under ✎), **🎯 PUNCH IN ON AN AREA…** in the Video motion tab, EFFECTS ▾, or right-click the clip. Drag a box around what to show: the picture pushes in until the box fills the screen, holds, and comes back out. **IN & BACK OUT** on the bar switches to pushing in and staying.',
    'Its zoom, speed and hold are under **🎯 Punch in & out** in the Video motion tab (the next one starts with the same settings), and its two halves show as bars on the timeline. **⤢ Punch in & out** does one with a click, toward the pointer in a recording, or on the middle.'], 'how'],
  ['Dynamic zoom and the Zoom lane (like DaVinci Resolve)', 'dynamic zoom ken burns zoom in pan keyframe keyframes start end frame ease in out resolve automate zoom curve lane scale', [
    'Select a video or picture and choose **🔍 Dynamic zoom** (EFFECTS ▾, the inspector, right-click the clip, or `⌥⌘Z`). The preview shows the whole picture with a green **START** frame (what fills the screen when the clip begins) and a red **END** frame (what fills it at the end); an arrow shows the move. Pick the frame to adjust in the bar at the bottom (or click the other frame’s label or edge), then drag inside it to move it, or drag a corner to resize it from the opposite corner (`⇧` from the centre). Frames can go past the edges, and grow bigger than the picture to zoom out. Each label shows its zoom (100% is the whole picture). **Done** or `Esc` when it looks right; drag the bar by its title if it’s in the way.',
    'It zooms over **part of the clip**: your In–Out range (I and O) if you set one, otherwise two seconds from the playhead. Before that part the clip shows START, after it END. In the inspector, **START AT PLAYHEAD** and **END AT PLAYHEAD** move it, **WHOLE CLIP** spreads it over the clip, and **↩ ZOOM BACK OUT** returns to START after a second.',
    'In the inspector pick the **Ease**: Linear, Ease in, Ease out or Ease in & out. **⇄ Swap** zooms out instead of in; **Remove** takes it off.',
    'To shape the zoom by hand, press **▸ ◆ KEYS** on the track (it opens by itself when you add a dynamic zoom) and pick **Show: Zoom**. Volume and Pan show there too, like Audition’s envelopes. The lane under the track shows each clip’s zoom as a line: click it to add a key, drag a key sideways (when) or up and down (how far in), `⌥`-click or double-click to delete, right-click for its curve. The middle of the screen stays put as the zoom changes. The diamonds on the clip move them too, and `⌘Z` undoes.'], 'how'],
  ['The tool panel: fold, move and choose the tool groups', 'tool panel tools keys deck fold collapse hide rearrange reorder modules groups customise right panel', [
    'The keys on the right sit in groups (**Edit, Voice, Style, Sound, Picture**) between **REC** and **EXPORT**, which always show.',
    'Click a group’s title to fold it away (its keys are listed small beside the title), or **▾ TOOLS** to fold them all. Drag a group’s title onto another to move it. **⚙** shows or hides groups, folds or unfolds them all, and resets the panel. Reel remembers the layout.'], 'how'],
  ['Ums: find and cut um, uh and fillers', 'um umm uh er erm hmm filler fillers ums uhs like you know stutter hesitation clean speech remove filler guest', [
    'Press **💬 FILLER WORDS** (beside TAKES, or Edit › Filler Words…, `⌥⌘U`), pick the track with the voice and press **LISTEN FOR FILLERS**. Reel listens to the speech on this Mac and lists every **um**, **uh**, **er** and **hmm**, plus fillers like **"you know"** and a standalone **"like"**.',
    'It also lists short **sounds between words** in italics: often an um the speech recogniser didn’t write down. Um and uh start as **CUT**; fillers and sounds start as **KEEP**, so play them (▶ plays a second either side) before you switch them.',
    '**🗑** removes one now. **REMOVE** cuts the ones shown marked CUT and closes the gaps on every track. **ALL CUT / ALL KEEP** switches the ones shown. `⌘Z` brings anything back, and the list moves along as you edit.',
    '**Filter** with the chips (Um · uh, Like · you know, Sounds), the track menu, and **Only the selected clip** (select a clip on the timeline). **Find a word** (the, like, so…) lists every time it’s said, to keep or cut.',
    '**🏷 MARK** puts a marker on the ruler at each um shown, instead of cutting, so you can edit them by hand. They aren’t chapters.'], 'how'],
  ['Editing on the timeline', 'edit cut split splice blade trim delete move snap group ungroup select forward toolbar tool bar', [
    'Drag media from the left onto the timeline. Upper tracks draw on top. `S` splices at the playhead, `T` is the blade, `⌫` deletes, `⇧⌫` deletes and closes the gap, `M` adds a marker, `Space` plays.',
    'Tracks name themselves **Video 1, Video 2…** then **Audio 1, Audio 2…**, top to bottom, until you rename one (double-click its name). Right-click the track names, or an empty part of the timeline, for **Delete empty tracks**.',
    'Drag a clip’s edges to trim it; a group (screen + its sound) trims together. `⌥` while trimming moves only that clip, or rolls a cut between two touching clips. **SNAP** makes clips land flush against each other, markers and the playhead.',
    '**Hold SELECT** for two tools: **→ SELECT** (one item at a time) and **⇉ SELECT FORWARD**: click anywhere and everything to the right of it, on every track, is selected, ready to drag. `A` is the normal select tool, `⇧A` select forward. The other selections (all video, all audio…) are under MORE SELECTIONS.',
    'The tool bar: SELECT ▾ · BLADE · SPLICE · DELETE · **GAPS ▾** · + INSERT ▾ · ▣ PIP · EFFECTS ▾ · AUDIO ▾ · TEXT ▾ · PARTS ▾ · SNAP · **🎵 REMIX** · ⚙ ▾.',
    'Drag the top corners of a clip to **fade** it, sideways for the length and up or down to **curve** it (see Fade curves).'], 'how'],
  ['Gaps, ripple and closing empty space', 'gap gaps ripple close empty space auto delete hole silence black', [
    '**GAPS ▾ › CLOSE GAPS** (`⌥⌫`) removes every empty stretch of the edit (where nothing plays on any track) and slides everything after it up, so all the tracks stay in sync. Markers, captions and parts move with it; locked tracks are never moved.',
    'Turn on **AUTO** in GAPS ▾ and Delete closes the gap it leaves, like RIPPLE.'], 'how'],
  ['Smooth cuts, fades and crossfades', 'smooth cut cuts fade fades crossfade cross fade overlap click pop jump', [
    'Where two clips meet after a cut (a delete, ripple, Close Gaps or Auto Edit joined them), Reel adds a short **crossfade** so the sound doesn’t click and the picture doesn’t jar; next to a gap the sound fades out and in. A plain split of continuous footage needs nothing.',
    'Change it in **Settings › Timeline › Smooth every cut**: Off, Short (0.1 s), Medium, Long.',
    '**Drag one clip over another** on the same track and Reel crossfades them across the overlap. A cut set to **NONE** in Transitions stays a hard cut.'], 'how'],
  ['Transitions', 'transition transitions dissolve wipe none cut every all one this apply shutter radial iris aperture camera', [
    'Click the **⧓** on any cut, or EFFECTS ▾ › Transitions & fades. The **APPLY TO** switch at the top says where a click goes: **THIS CUT** or **EVERY CUT**.',
    '**NONE (Cut)** with EVERY CUT takes every transition off.'], 'how'],
  ['Undo and redo', 'undo redo history back mistake', [
    '`⌘Z` undoes and `⇧⌘Z` redoes, with no limit to how far back. Each time, a note says exactly what changed (“↶ Undo: Move 2 clips”).'], 'how'],
  ['Markers', 'marker markers flag chapter remove delete rename jump', [
    '`M` adds a marker at the playhead. Each marker has a **flag** on the timeline: click it to jump there, right-click to rename or delete it (or delete them all), `⌥`-click deletes it.',
    'The project panel on the right lists every marker with a **×** to remove it. Markers become YouTube chapters in the export notes.'], 'how'],
  ['Speed', 'speed fast slow faster time-lapse timelapse 100x 64x 16x', [
    'Click a clip’s speed badge (or Clip › Speed) to change it: slow motion down to a few percent, fast up to **100×** (buttons for 16×, 32× and 64×).',
    'The preview plays up to 16× and keeps up beyond that, without sound; the export uses the exact speed.'], 'how'],
  ['Clips: keep only some parts of a long video', 'clips clip part parts section sections keep region in out snap', [
    'Press **✚ CLIPS** (the green key on the timeline tool bar, or in the Auto Edit window) and drag across each part you want. Part edges snap to other parts, clips, markers and the playhead, and two parts can meet exactly end to end. Auto Edit then blends the parts into one edit.'], 'how'],
  ['Call-outs, titles and the end screen', 'callout callouts call-out title text arrow end screen card picture image box watch next subscribe', [
    'Text, call-outs (spotlight, blur, magnify), arrows and end screens are in **+ INSERT ▾** and **EFFECTS ▾ › CALL-OUTS**. They always draw above the video, whatever track they are on, and their words update as you type.',
    '**Double-click** any clip to edit it: its settings open with the cursor in its text.',
    '**End screen pictures:** select the end screen and, in the panel on the right, drop an image from Media onto a box, or press **CHOOSE…** next to it (or *Add a picture from this Mac…*). The picture fills the box, with your caption over it. **CLEAR** takes it out.'], 'how'],
  ['Auto Edit', 'auto edit automatic tiktok shorts youtube podcast tutorial best moments cut ums pauses clean claps voice one clip', [
    '**⚡ AUTO EDIT** (`⌥⌘E`) edits a video for TikTok / Reels, Shorts, several Shorts, a podcast clip, a **Tutorial** or a YouTube video. You preview it and choose **KEEP IT**, **DISCARD** or **TRY ANOTHER**.',
    '**Tutorial:** finds your clap signals and cuts them out (each leaves a take marker for ✂ TAKES), puts the **Tutorial voice** chain on your voice (De-click → De-ess → Auto Level), evens the volume, cuts ums and long pauses, adds gentle zooms and chapters.',
    'Every recipe has settings you can change: Zooms, **Motion** (Punchy: quick push-ins and push-outs for Shorts and TikTok; Ken Burns: slow drifts for tutorials; Follow the action), Transitions, Sound effects, Captions, Clean up, **Claps** (Leave / Mark / Cut them out), **Voice** (any effects preset, including your own saved ones), Volume and Call-outs.',
    '**Keep sped-up clips whole** (on by default): cutting dead air never cuts into clips with a speed change, like time-lapses. To use only some parts of a long video, choose **✚ CLIPS** (the green key on the timeline tool bar, or in the Auto Edit window) and drag across each part first. **One clip only:** right-click a clip › **⚡ Auto Edit this clip…**.'], 'how'],
  ['AUTO MIX: levels for dialogue, music and sound effects', 'auto mix automix level levels balance dialogue music sound effects sfx duck dip colour color blue orange green tidy remove quieter louder clean declick', [
    'Give each sound track its colour with the tag on its header: **blue DIALOGUE**, **orange MUSIC**, **green SOUND FX** (several tracks can share one). Then **⚖ AUTO MIX** (`⌥⌘M`, or the key in the panel) sets each to its level: voices clear, music under them, effects heard without jumping out.',
    'Pick a style (Podcast, YouTube, Cinematic). The **Music** and **Sound FX** sliders go from **−30 dB** to +12 dB, with quick buttons (−30, −20, −12, −6, −3, 0, +3, +6).',
    '**Clean the dialogue:** tick **De-click** (on by default), **De-ess** or **Noise gate**; they go on the dialogue tracks before Auto Level, where you can adjust them.',
    'Other options: dip the music while someone talks, even out the dialogue, and **Tidy tracks** (same-colour tracks share one track). **▶ HEAR AUTO MIX** plays the result; nothing is kept until **KEEP IT**. **REMOVE AUTO MIX** (open AUTO MIX again, or right-click a track) puts everything back.'], 'how'],
  ['Sound, mixer and plug-ins', 'sound audio mixer level volume pan eq plug-in plugin waves izotope fabfilter cedar live spectral denoise loudness auto level duck vst au audio unit', [
    '**MIXER** (`⇧⌘M`) has a strip for every track: level, pan, mute, solo, effects. Each track also has an **ƒx rack** (the fx button on its header): built-in effects (EQ, Compressor, De-esser, **De-click**, Noise gate, Reverb, Delay, Limiter, Auto Level, Gain) and **★ Your plug-ins** (Audio Units: Waves, iZotope, FabFilter, CEDAR…).',
    '**Hear a plug-in live:** open its window, then press `Space`. The LISTEN LIVE bar can **RENDER INTO TRACK** (a rendered copy on a new track below, the original muted, like Pro Tools) or leave it to render at export.',
    '**SPECTRAL** (`⌥⌘S`) repairs sound: de-noise, de-click, de-ess, de-bark. Music marked to dip under the voice gets quieter while you talk.'], 'how'],
  ['De-click (mouth clicks and pops)', 'declick de-click click clicks mouth lip smack pop pops crackle', [
    'On a track: **ƒx rack › + add effect › De-click**. Presets: *Mouth clicks (voice)*, *Pops & crackle*, *Gentle*. **Sensitivity** finds more clicks when higher; **Longest click** is how long a click can be.',
    'It also comes in the **Tutorial voice**, **Podcast voice** and **Clean dialogue** presets, in AUTO MIX (Clean the dialogue) and in Auto Edit (Voice). The track plays about 1 ms late, far less than a video frame.',
    'On the **whole mix**: **MASTER… › De-click** runs first in the master at export (on in every master), before the level comes up; raise its Sensitivity if you still hear a pop.'], 'how'],
  ['Customize the tool bar (your own buttons)', 'customize toolbar tool bar buttons pin favourite favorite shortcut button menu', [
    '**Right-click the tool bar › Customize Tool Bar…** and tick any tool from the EFFECTS, AUDIO, TEXT, PARTS and ⚙ menus to put it on the bar itself as a button of its own. Untick it to take it off; **TAKE ALL OFF** puts the bar back as it was.'], 'how'],
  ['Chapters and captions inside the movie', 'chapters chapter markers captions subtitles inside movie mp4 m4v mov quicktime tv iphone vlc embed embedded soft subtitles', [
    'Your markers become **chapters** and your captions **subtitles you can turn on**, inside the exported movie (QuickTime, the TV app, iPhone, VLC). Export › **Chapters & captions inside** (on). Save as **.m4v** or **.mov** too: pick it in the save dialog.'], 'how'],
  ['Effects presets (save a chain of plug-ins)', 'preset presets chain save rack configuration plug-in plugin settings voice tutorial podcast noisy room reuse', [
    'Each track’s ƒx rack has **PRESETS ▾**. Built in: **Tutorial voice** (De-click → De-ess → Auto Level), **Clean dialogue (light)**, **Podcast voice** (De-click → EQ → Compressor → De-ess → Auto Level) and **Noisy room**.',
    '**Save this rack as a preset…** keeps everything on the track, including your own plug-ins with their settings (set CEDAR up once, save it). Your presets are on every track’s PRESETS ▾ (★) and in **Auto Edit › Voice**. *Delete a preset…* removes one.'], 'how'],
  ['Bounce to a new track (render effects in place)', 'bounce render in place freeze flatten commit print apply permanently destructive new track effects plug-ins hear while editing audiosuite original mute grey', [
    'To hear and mix with the fully processed sound while you edit (like Bounce in Place or Freeze in a DAW): select sound clips and choose **AUDIO ▾ › ⤓ Bounce to new track**, or right-click a clip › **⤓ Bounce to new track**, or right-click a track’s name › **⤓ Bounce track to a new track**.',
    'Reel renders everything that shapes the sound before the fader: each clip’s volume, fades, crossfades, pan, speed and its own effects, then the track’s effects and plug-ins. The result is a new WAV on a new **“· rendered”** track right under the original, cut into clips at exactly the same times and lengths. The plug-ins no longer need to run for it.',
    'The originals stay where they were, **muted and greyed out** with a **RENDERED ↓** tag; the new clips are tagged **BOUNCED**. The new track keeps the original’s fader, pan and automation, so the mix sounds the same.',
    'To go back: right-click either clip (or the track) › **↩ Back to the original sound**, or `⌘Z`. The rendered WAV stays in the project folder.'], 'how'],
  ['Retake: throw a take away while recording', 'retake discard redo again restart delete take recording start over mistake new take', [
    'On the recording panel, press **↺ RETAKE**, then press it again (it asks **SURE?** for 3 seconds, so one slip can’t lose a take). That take’s files are deleted and a fresh take starts after a 3-second count on the panel, with the same screen, camera and microphone. You don’t go back to the editor.',
    'The menu-bar icon has **Discard This Take and Start Again** too. To keep a take and redo just a line, clap three times instead (see Takes).'], 'how'],
  ['Speech from text and Kitten voices (clone your own voice)', 'speech text to speech tts voice voices kitten natural narrator read aloud clone cloning my voice own voice fix line word emotion laugh sigh emphasis language german spanish french', [
    '**🗣 VOICES** (the violet key in the panel on the right, or TEXT ▾ › 🗣 Speech from text, or Insert › Kitten Voices…). To clone your voice: press **🎙 CLONE MY VOICE** beside it and read the passage into your microphone (or select a clip of you talking first, to use that). Type the words, choose an engine, then **ADD AT PLAYHEAD**: the speech lands on a free sound track, marked as voice so music ducks under it.',
    '**Mac voices** are the ones built into macOS: instant, nothing to install. **Kitten voices (natural)** are KittenTTS 2, made on this Mac’s graphics chip: 115 voices (characters such as Victor, Maeve or Marcus, and voices that speak 20 languages). The first time, press **GET KITTEN VOICES** (one download of about 3 GB; it then works offline and nothing is uploaded).',
    'Choose an **Emotion** (joyful, sad, stern, excited…) and **Delivery** (Steady, or Expressive for livelier reads). The **Add** buttons put a beat where the cursor is: <laugh>, <sigh>, <pause>, <um>… Select a word and press **(((stress)))** to stress it.',
    '**Clone a voice** (your own, to fix a line without re-recording): select a clip of one person talking with no music, put the playhead where they start, then **＋ Clone a voice from the selected clip**. Reel uses 15 seconds from there and hears what’s said (on this Mac); name it and it’s first in the voice list. Only clone voices you have permission to use. **Remove** moves a saved voice’s recording to the Trash.'], 'how'],
  ['Green screen, background removal and picture in picture', 'green screen chroma key key out keyer transparent see-through subject object lift blue screen keying background remove cut out person pip picture in picture corner camera overlay inset', [
    'Select the clip, and on its **Video** tab (the first tab on the right) turn **REMOVE BACKGROUND** on, like ScreenFlow. **Automatic** finds the subject of a picture (a person, a product, a pet…) or the person in a video and removes the rest, on this Mac. **Colour key** is for a green or blue screen or a plain background: press **⌖ PICK**, click the background in the preview, and raise Tolerance until it’s gone. Turn it off to put the background back. **EFFECTS ▾ › ✂ Remove background** or right-clicking the clip turns it on too. Put the new background on the track below.',
    '**▣ Picture in picture** puts the selected clip small in a corner with rounded corners and a shadow; choose it again to move it round the corners, or drag it in the preview.'], 'how'],
  ['Stabilize a shaky video', 'stabilize stabilise stabilization shaky shake wobble handheld steady smooth camera jitter tripod gimbal warp', [
    'Select a video clip › **EFFECTS ▾ › 🎥 Stabilize** (or right-click the clip). Reel follows the camera’s shake once (on small frames, on this Mac), keeps slow intended moves such as a pan, takes out the jitter, and zooms in a little so the moving edges stay hidden. The original file isn’t changed.',
    'In the clip’s **Stabilize** section: **Smoothness** (higher is steadier, like a tripod), **Strength**, **Zoom** (Automatic, or less to crop less), on/off, **Measure again** and **Remove**. It plays in the preview and exports the same.'], 'how'],
  ['Copy and paste effects', 'copy paste effects zooms actions filters sound effects plug-ins pointer reuse apply same', [
    'Right-click a clip › **Copy effects** copies its zoom and pan actions, picture filters, sound effects (built-in and your plug-ins) and pointer effects. Select other clips › right-click › **Paste effects**. Right-click one action on a clip › **Copy this action**, then **Paste action at playhead** on any clip. Pasted sound effects show **FX !** until you press RENDER EFFECTS.'], 'how'],
  ['Cinematic transitions and filters', 'cinematic film transitions fade lens defocus exposure burn flare letterbox grain halation chromatic aberration split dreamy dip punch zoom movie look', [
    'Transitions: **Cinematic fade**, **Dip to film**, **Dreamy glow**, **Letterbox close**, and on cuts **Lens defocus**, **Exposure burn**, **Lens flare sweep**, **Punch zoom**, **Chromatic split** and **Radial shutter** (a camera iris: seven metal blades close over the clip going out and open on the next, with a shutter click if sounds are on), beside the light leaks and film burns. Auto Edit’s packs include **Filmic** and **Social (fast)**.',
    'More cut transitions (1.6.3): **Fast wipe** (a hard, quick sweep with a bright edge), **Glitch blocks** (pieces of the picture jump and flash), **Warp zoom** (rushes into one point of the frame, and the next shot zooms back out from it), **Slide + shake** (CapCut’s slide: the new shot pushes the old one off, then lands with a quick shake), **Vintage film burn** (old film catching fire in the gate, with flicker and grain), **Movement match cut** (both shots carry on moving one way and hand over mid-move: cut from a moving shot to another moving the same way), **Graphic match cut** (the middles line up and the old shot melts into the new: put a round thing where a round thing was) and **Vertigo ramp** (a dolly zoom that speeds up: the middle holds still while the rest rushes at you). Fast wipe, Slide + shake and the match cuts play both shots at once, so they use a little of each clip past the cut. Auto Edit has two new packs: **Trending** and **Vintage**.',
    'Filters (clip settings › Filters › Add): **Film grain**, **Letterbox bars** (2.39, 2, 1.85, 2.76 : 1), **Halation glow** and **Chromatic aberration**.'], 'how'],
  ['Device frames, motion backgrounds and audio visualizers', 'device frame browser window mac window phone laptop mockup motion background animated background gradient bokeh grid waves audio visualizer bars wave ring spectrum', [
    '**Frame** (clip settings › Position) puts a picture inside a **Browser window** (with an address), a **Mac window** (with a title), a **Phone** or a **Laptop**, dark or light.',
    '**★ Presets › Backgrounds**: Gradient flow, Bokeh lights, Tech grid, Soft waves: animated, on their own track under everything; scale your video down (or use Picture in picture) to see them. **Audio visualizers** (bars, wave, ring) follow the sound under the playhead when you add them.'], 'how'],
  ['Pointer spotlight and magnifier', 'pointer cursor spotlight dim magnifier magnify lens zoom follow mouse highlight', [
    'Select a screen recording › **Pointer effects**: besides the highlight and click rings, **Spotlight** dims everything except a circle round the pointer, and **Magnifier** shows a round lens that follows the pointer, larger (choose its size and zoom).'], 'how'],
  ['Rendering a plug-in onto a clip (like AudioSuite)', 'render rendered rendering effects clip apply permanent audiosuite progress meter badge a/b compare processed cedar', [
    'Select a sound clip; in its **Effects** section add a built-in tool or **+ PLUG-IN**, set it, then press **RENDER EFFECTS**. A meter shows the percentage, and the clip on the timeline says **RENDERING 42%**.',
    'When it’s done the clip plays a **new processed file**: it gets a green **FX ✓** badge and its waveform is redrawn from the processed sound. **A: ORIGINAL / B: EFFECTS** switches between the two to compare. An amber **FX !** means the effects aren’t rendered yet; **FX ○** means they’re bypassed.',
    'If the plug-in’s window is still open, Reel uses the settings in that window.'], 'how'],
  ['Plug-ins on the master bus', 'master bus plug-in plugin mastering limiter loudness whole mix export ozone tg mastering', [
    'Your own plug-ins on the **whole mix**: in **EXPORT**, the Master row has **+ PLUG-IN**. Also **MASTER…** there, **★ MASTER PLUG-INS** in the MIXER, and **File › Master Bus & Plug-ins…**. They are applied when you export.',
    'Reel loads **Audio Unit** plug-ins. Most VST3 plug-ins install an Audio Unit version too, and that one shows up. Plug-ins that are only VST3 are listed under the plug-in list but can’t load yet. Pro Tools AudioSuite / AAX plug-ins only run in apps Avid licenses.'], 'how'],
  ['Voice over and ADR', 'voice over voiceover narration record mic punch adr dialogue align guide vocalign lip sync mute', [
    '**AUDIO ▾ › Voice over** (`⇧⌘R`) records your mic while the edit plays, from the playhead. **PUNCH IN** re-records just between In (`I`) and Out (`O`).',
    '**ADR:** tick “ADR: align each take to the original dialogue” and pick the **Guide** track that holds the original line, or leave it automatic. To align two clips you already have, select both and use AUDIO ▾ › ADR (`⌥⌘A`).'], 'how'],
  ['Captions and editing by text', 'captions subtitles srt vtt transcript text edit words ums delete all', [
    '**TEXT ▾ › Auto captions** listens to the speech and writes timed captions. Import or export SRT / WebVTT from the File menu. **🗑 DELETE ALL CAPTIONS** is in the Captions section on the right (also File › Delete All Captions…; ⌘Z brings them back).',
    '**TEXT ▾ › Edit by text** shows a transcript: delete words to cut them, and remove ums and long pauses.'], 'how'],
  ['Titles, description and chapters (Qwen writer)', 'qwen ai writer title titles description chapters chapter names youtube seo write language model llm local', [
    '**TEXT ▾ › ✍ Title, description & chapters** (also in Export, beside the chapters): Qwen, a small language model on this Mac, writes 5 title ideas, a description and a name for each chapter from what’s said in your video. Nothing is uploaded. Copy them, name the project with a title, or put the chapters on the timeline as markers.',
    'Three sizes: **1.5B** (any Mac), **3B** (16 GB of memory or more) and **7B** (32 GB or more); press **GET** to download one. A size your Mac can’t run is greyed out with the reason. With a model, **Auto Edit** names its chapters the same way. It runs in Protoart Studio’s Python, so Protoart Studio needs to be installed.'], 'how'],
  ['Keyboard shortcuts', 'keyboard shortcut shortcuts keys hotkey custom change assign', [
    '**Settings › Keyboard Shortcuts** lists every command. Click one and press the keys you want; Reel warns if they’re taken. Clear or reset any of them.',
    'Common ones: `Space` play, `J` `K` `L` shuttle, `←` `→` one frame, `I` / `O` In and Out, `[` `]` trim to the playhead, `⌘Z` undo, `⌘S` save, `⌘E` export.'], 'how'],
  ['Thumbnails and pictures', 'thumbnail image ernie flux ai picture title youtube', [
    '**THUMBNAIL** (`⌘T`) opens the Thumbnail Studio: start from any frame, paint new art with ERNIE and add a big title. **AI IMAGE** makes a picture for the edit. They run on this Mac through ProtoArt Studio; nothing is uploaded.'], 'how'],
  ['Export presets (HandBrake-style) and file size limits', 'preset presets handbrake general web devices hardware production social email discord apple android chromecast roku xbox playstation fire videotoolbox fast hq super file size limit 25 mb 25mb 10mb 8mb fit import json quality', [
    'The **Preset** menu in Export has Reel’s own presets and HandBrake’s collection: **General** (Very Fast, Fast, HQ, Super HQ at 4K, 1080p, 720p, 576p, 480p), **Web** (Creator, YouTube HQ, Social 25 MB, Discord, Email 25 MiB), **Devices** (Apple, Android, Chromecast, Amazon Fire, PlayStation, Roku, Xbox), **Hardware** (VideoToolbox) and **Production**.',
    '**Quality** picks a level (Very fast to Production) or a fixed bitrate. **File size limit** makes the whole export fit (Social 25 MB, Email 25 MiB, Discord 10 MB…): Reel works out the bitrate, and warns if that’s too little for the size. A preset’s frame rate is a peak, never more than your project’s.',
    '**Import HandBrake…** brings in your own HandBrake presets: in HandBrake’s Presets window choose a preset (or a folder) › **Export…**, then pick that .json file. **Save as preset…** keeps your current settings. Reel makes MP4 (H.264 or HEVC) with stereo AAC, so AV1, MKV or surround presets are made as the nearest of those, and Reel says so.'], 'how'],
  ['Exporting', 'export render save video mp4 hevc h264 audio sound only aac m4a wav wave chapters loudness gif', [
    '**EXPORT** (`⌘E`, the big green key) renders exactly what the preview shows: **H.264** plays everywhere, **HEVC** is smaller, **Sound only · AAC (.m4a)**, **Sound only · WAV** (uncompressed 24-bit, 48 kHz, for mastering or editing elsewhere), Animated GIF or PNG.',
    'The progress line shows frames for video, and “Sound 1:23 of 10:11” for sound only; **Cancel** stops it. Markers become YouTube chapter text. Plug-ins on tracks and on the master are applied at the end.'], 'how'],
  ['Colour schemes, light and dark', 'colour color colours colors change make mode scheme schemes theme themes skin skins look appearance light dark night powder amber cream slate ember dandelion blue orange red', [
    '**Settings › Appearance** has the faceplate, **Dark**, **Light** or **Match macOS** (switch quickly with `⇧⌘L`), and the **Colour scheme**: the same five as ProtoArt Dandelion.',
    '**Amber** (Reel’s original: charcoal and amber), **Powder** (blue powder coat on Light, burnt orange on Dark, white printing, yellow lamps), **Cream** (warm cream, yellow lamps, deep red), **Slate** (blue-grey steel, ivory lamps) and **Ember** (black and red-orange). Keys and lamps light up in the scheme’s colour; knobs, meters, the tape reels and the LED displays keep their own.'], 'how'],
  ['Saving, settings and where things are', 'save saved autosave settings preferences storage folder where projects movies proxy remember', [
    '**SAVE** (`⌘S`) saves now; the SAVED lamp lights when everything is saved. Reel also saves automatically (Settings › General).',
    'Projects live in Movies › ProtoArt Reel (change it in Settings › Media & Storage), one .reel folder per project with its media inside. **⚙ ▾ › Proxy** plays smaller copies of big videos so editing stays smooth; export always uses the originals.'], 'how'],
  ['Delete several projects at once', 'delete remove trash several many multiple projects select drag box marquee lasso home clean up', [
    'On the home screen, **drag a box across the projects** (start on a project or the empty space beside them): every project it touches is picked. Hold **⇧** or **⌘** while dragging to add to what’s picked; **⌘-click** picks one, **⇧-click** picks a run, **⌘A** picks them all.',
    'Then press **⌫** (or **MOVE TO TRASH…**, or right-click a picked project). Reel asks first, and the projects go to the Trash with their recordings, so you can put them back until you empty it. **Esc** or a click on empty space clears the picks.'], 'how'],

  ['Show notes on screen with a clap (ingredients, steps, tips)', 'clap claps note notes on screen instructions ingredients recipe cooking steps list callout card tip text', [
    'Clap three times, then say what should appear on screen: “Ingredients: two eggs, a cup of flour and a pinch of salt.” **AUTO EDIT › Claps › Show as notes** turns each clap into a **note card** (a title and a list, one item at a time) with what you said, and cuts the claps out. Words like Ingredients, You’ll need, Step 2, Tip or Oven become the card’s title.',
    '**Notes: Keep what I say** leaves your voice in; **Cut what I say (text only)** removes it, so the note only shows as text. Without Auto Edit: AUDIO ▾ › Find clap markers… › **📝 Make on-screen notes**. Click a card to edit its title and list (one item per line) in the inspector; drag it anywhere.'], 'how'],
  ['Picture in picture', 'pip picture in picture corner small overlay webcam inset facecam', [
    'Select a video or picture and press **▣ PiP** on the tool strip (press again for the next corner), or use the **PICTURE IN PICTURE** corners at the top of the inspector (**FULL** puts it back). It gets rounded corners and a shadow.',
    'If a full-frame video on a track above would hide it, Reel moves it to a track of its own on top. Right-click the preview for it too.',
    'Resize it with the handles in the preview: a corner or side handle grows it from the opposite corner, which stays put; hold **⇧ Shift** to grow it from the centre. Drag the middle to move it. To undo picture in picture, right-click it in the preview › **Full frame**, or press **FULL** in the inspector (also when it’s selected with its sound).'], 'how'],
  ['Text reveal transition (video through text)', 'text reveal transition through words letters zoom fill screen title cut', [
    'Click a cut’s **⧓** and choose **Text reveal**: the next clip shows through big bold words over the one before, then the words zoom into a letter until the new clip fills the screen.',
    'Type the words in the inspector › Transitions › **Reveal text** (one or two short words work best). It uses the clip before as a crossfade, so both keep playing during it.'], 'how'],
  ['Thumbnail from a frame of the video', 'thumbnail frame still youtube cover pick best frame screenshot pop', [
    'Right-click the preview › **Use this frame for the thumbnail…**, or THUMBNAIL › Background › Video frame. Reel shows the best-looking frames to click (★ is the sharpest and most colourful), and ◀ ▶ steps a frame or a second at a time.',
    '**Pop** adds contrast and colour, the way thumbnails usually look. No ERNIE art is needed; add a title, a badge and save as JPG for YouTube.'], 'how'],
  ['Match colour and colour wheels', 'colour color match grade grading wheels lift gamma gain shadows midtones highlights look like same reference correction', [
    '**EFFECTS ▾ › 🎨 Match colour…**: pick the shot the others should look like; Reel measures the colours of each clip and shifts them to the same warmth, brightness and contrast. Match the selected clips or every clip; Filters › Match colour has the Amount and Match again.',
    '**◐ Colour wheels** (EFFECTS ▾, or Filters › Add): Shadows, Midtones and Highlights. Drag a dot toward a colour, use the slider under a wheel for darker or brighter, double-click to reset. They run on the graphics chip in the preview and the export.'], 'how'],
  ['Move, resize and rotate on the preview', 'handles transform rotate rotation resize scale move centre center davinci box drag corner', [
    'Select a clip and drag it on the preview. The **corner and edge handles** resize it (from the centre), the handle on the stem above it **rotates** it (hold ⇧ for 15° steps; straight and square are sticky), and the dot in the middle moves it.',
    'Double-click the rotation handle to straighten it, or the centre dot to centre it in the frame. Hold ⌥ Option and drag a handle to crop. Right-click for Fit, Fill and resets.'], 'how'],

  ['🎵 REMIX: drag the end of a song to extend it seamlessly (like Audition’s Remix)', 'remix remix switch toggle drag end edge extend lengthen shorten music song instrumental loop seamless audition trim crop normal', [
    'The **🎵 REMIX** switch sits next to **SNAP** on the tool bar (on to start with). **On:** the right end of any music or sound clip becomes a **♪** strip. Drag it out to make the song longer, or in to make it shorter (it snaps to the end of the video). When you let go, Reel re-fits the song to that length: it repeats or skips sections where the song repeats on the beat, joins them with short crossfades and keeps the real ending. Drag again as often as you like; ⌘Z undoes it.',
    '**Off:** the end of a music clip trims it like any other clip. Turn REMIX off when you just want to crop the music. Video clips always trim normally. Reel remembers the switch (also in Settings › Timeline).',
    'Other ways to fit music: the **MUSIC** tab in the panel on the right (**🎵 FIT TO THE VIDEO** in one click, or **Other length…**), **AUDIO ▾ › Fit music to a length…**, and right-click the clip.'], 'how'],
  ['The panel on the right: tabs follow what you select', 'inspector panel right tabs tab audio video music speed fx all automatic selected select clip', [
    'Click a clip and the panel on the right opens on the tab that suits it: **AUDIO** for a sound clip (with **MUSIC** next to it), **VIDEO** for a video or a picture, **ALL** when you pick a mix. Pick another tab by hand and it stays while the same clips are selected.',
    '**SPEED** holds speed, duration and the Retime curve; **VIDEO** holds position, crop, colour, Stabilize and picture in picture; **FX** the effects and plug-ins.'], 'how'],
  ['Renaming a project', 'rename name project title untitled projects screen folder', [
    'Click the project’s name in the top bar, type a new one and press Return (or **SAVE**). When you close the project (or quit), its folder is renamed to match, so the **Projects** screen and Finder show the new name. If another project already has that name, the folder keeps its old one.'], 'how'],
  ['The tape reels on the deck', 'reels reel tape deck spin winding play transport scrub jog', [
    'The two reels beside the transport keys show where you are: the left reel holds the tape still to play and the right reel the tape played, winding across as the edit plays (the emptier reel spins faster, like real tape). **Grab a reel and turn it** to scrub: clockwise forward, counter-clockwise back.'], 'how'],
  ['👻 Isolate or remove a sound by describing it (like AudioGhost AI)', 'isolate separate separation remove extract sound noise dog barking keyboard typing music voice vocals background stem stems ghost audioghost sam audio meta describe text prompt unmix', [
    'Select a clip with sound, then **AUDIO ▾ › 👻 Isolate or remove a sound…** (or right-click the clip, or the **AUDIO** tab in the panel on the right). Type what you hear (**dog barking**, **keyboard typing**, **music**, **voice**…) or tap an idea, then choose **Keep only this sound** or **Remove this sound**, and press **SEPARATE**.',
    'The result goes on a **new track under the clip**, in step and grouped with it, and the clip’s own sound is muted: unmute it to compare, and ⌘Z undoes it all. Tick **Also put the other part on its own track** to get both halves. **Best** quality is cleaner but about 4× slower.',
    'The first time, press **GET** on a model: **Small** (about 2 GB, any Apple silicon Mac) or **Large** (about 7 GB, Macs with 32 GB or more). It installs into Reel’s own folder and then works offline; nothing is uploaded. It uses Meta’s SAM-Audio through mlx-audio on the Mac’s graphics chip; Small takes about as long as the clip plays.'], 'how'],
  ['Clip volume line (like Audition’s yellow line)', 'volume line envelope rubber band clip gain keyframe point automation audition yellow louder quieter duck dip', [
    'Every sound clip shows its volume as a **yellow line**. Drag the line up or down to make the whole clip louder or quieter (a quarter of a dB a pixel; hold `⇧` for fine steps).',
    '**Click the line** to add a point there; drag a point sideways and up or down to dip or lift the sound at that moment. `⌥`-click or double-click a point to delete it, and right-click for its curve (Linear, Smooth, Ease in, Ease out, Hold).',
    'Right-click the line to remove all its points or reset it to 0 dB. `⌘Z` undoes.'], 'how'],
  ['The effects rack: fold it and reorder it', 'effects rack fx fold collapse reorder order drag slot insert chain audition', [
    'Press **fx** on a track to open its rack: one slot for each effect and one to add another. Click **▾ ƒx EFFECTS** to fold it to one line that lists its effects (they keep playing); click again to open it.',
    'Drag a slot onto another to change the order (the sound goes through them top to bottom).'], 'how'],
  ['Fade curves: drag a fade, then bend it (like Audition)', 'fade fades curve curved shape log logarithmic exponential linear fade in fade out handle bend smooth audition', [
    'Hover a clip: a small square sits at each top corner. **Drag it sideways** to set the fade’s length, and **up or down** to curve it (sound clips): up gives a **fast start** (the sound comes up early, smooth for music), down a **slow start** (it creeps in late). A label by the pointer shows the length and the curve.',
    'The clip shows the fade’s shape. **Double-click the handle** for a straight fade again. The AUDIO tab also has **Fade in curve** and **Fade out curve** sliders. Playback and export use the same curve.'], 'how'],
  ['Make music fit the video (extend or shorten a song)', 'music extend lengthen shorten fit song length loop remix seamless ending background track end of video', [
    'Select the music clip, then the **MUSIC** tab in the panel on the right › **🎵 FIT TO THE VIDEO** (one click), or **Other length…**; the same is in **AUDIO ▾ › 🎵 Fit music to a length…** and on the right-click menu. Choose **the end of the video**, the In–Out, or a length you type. Reel finds the beat and the places where the song repeats itself, then plays a section again (or skips one) right there, with short crossfades, so the joins can’t be heard. The intro and the real ending stay.',
    '**🎵 REMIX** (the switch next to SNAP) turns this on and off for dragging: on, the right end of any music or sound clip is a ♪, so dragging it re-fits the song; off, the end trims the clip as normal (turn it off when you just want to crop).',
    '**Or just drag the ♪ on the end of the music** to where it should stop (it snaps to the end of the video): when you let go, the song is re-fitted to that length the same way, longer or shorter, as often as you like. The result is ordinary clips, grouped: move or trim any join if you want it elsewhere, and ⌘Z undoes it. If a fit is a fraction of a second off, Reel speeds the music up or slows it down by at most 3%, with the pitch kept.'], 'how'],
  ['Elastic Wave: stretch part of a sound without changing its pitch', 'elastic wave stretch warp marker audio timing pitch fairlight davinci retime sync word beat', [
    'Right-click an audio clip › **〰 Elastic Wave**. Then **press on the waveform and drag**: the moment you grabbed (a word, a beat) moves, and the sound before and after it stretches or squeezes to meet it, with the pitch kept. Each grab leaves a marker you can drag again; double-click to add one without moving anything. The clip’s start and end stay put; drag its name strip to move the whole clip.',
    'Each part shows its speed (73%, 133%…). Double-click a marker to remove it; right-click › Remove Elastic Wave / retime for an even speed again.'], 'how'],
  ['Retime curve: speed ramps and precise timing', 'retime curve speed ramp ease slow motion timing keyframe time remap curve', [
    'Select a clip and open **Retime curve** in the inspector (or right-click › ⤳ Retime curve…). Clip time runs across and source time up: steeper plays faster, flatter slower; the dashed line is normal speed. Drag a point, or press anywhere on the line and drag it into a new point; double-click a point to remove it.',
    'Presets: **Ease in**, **Ease out**, **Speed ramp** (fast through the middle), **Slow-mo middle**, **Straight**. The clip keeps its length; picture and sound follow the curve, and the sound keeps its pitch (turn Keep pitch off in Speed for a tape effect).'], 'how'],

  ['🎬 Style packs: a whole look in one click', 'style styles pack packs look documentary nature discovery commercial soda fizz trailer movie vhs retro tape sports highlight replay score travel vlog map route news breaking ticker theme preset beat', [
    '**🎬 STYLE PACKS** (the key on the right, **EFFECTS ▾**, or **★ Presets › STYLE PACKS**): **Nature Documentary**, **Fizz Commercial**, **Movie Trailer**, **Retro VHS**, **Sports Highlight**, **Travel Vlog** and **Breaking News**. Point at one to see it play.',
    'One click sets the transitions on every cut, a colour look and film grain or letterbox, camera moves (Ken Burns, punch-ins, pans), titles and title cards, graphics (gold lower thirds and a typed location stamp; fizz bubbles; black trailer cards; the VHS screen; a score bug and an instant replay at half speed; a travel route map; a news ticker) and sound effects (booms, hits, a tape stop).',
    '**Snap the cuts to the beat** (with music in the edit) moves each cut up to a third of a second onto the nearest beat, as a roll edit, so nothing else moves. **🎲 Randomize** mixes up the transitions (see below). The graphics go on **Style** tracks at the top; change any words, colours or transitions after. Applying another style replaces it; **Remove style** (in the same window) takes its titles, graphics, look, moves and sounds off; ⌘Z undoes the whole thing.'], 'how'],
  ['🎲 Randomize transitions', 'random randomize randomise shuffle mix variety surprise transitions pack packs auto vary', [
    'Where transitions go on every cut (**★ Presets › AUTO** packs, **STYLE PACKS**, Auto L & J cuts), the **🎲 Randomize** slider decides how strictly the pack is followed: **Off** uses its transitions in order; **A little** swaps some for others of the same feel (soft, medium or hard); **Lots** lets a few surprises in; **Surprise me** is a mix of everything. Lengths vary a little too, so a long edit doesn’t feel mechanical. It’s also in Settings › Timeline.'], 'how'],
  ['🎞 Film cuts: L-cut, J-cut, smash cut, jump cut, cut on action, cutaway, cross-cut', 'film cuts l-cut l cut j-cut j cut split edit smash cut jump cut cut on action match cutaway insert b-roll cross-cut cross cutting parallel editing dialogue sound before after', [
    '**🎞 FILM CUTS** (the key on the right, **EFFECTS ▾**, **★ Presets › FILM CUTS**, or **Clip › Film Cuts** in the menu bar). Put the playhead near a cut:',
    '**L-cut**: the picture changes first and the sound of the shot before carries on under the next one. **J-cut**: you hear the next shot before you see it. Both put the two clips’ sounds on clips of their own (the pictures go quiet, grouped with them) and move the sound’s edit point by the **L / J sound overlap** (0.5 to 3 s), with a short blend; drag that edit point to change it. Do one again to switch L to J.',
    '**Smash cut**: a hard cut with a hit. **Cut on action**: the next shot starts a couple of frames earlier in its move, with a quick blur, so the cut hides in the movement. **Jump cut** (at the playhead, inside a clip): skips ahead a little and punches in; do it again further on to punch back out.',
    '**Cutaway / insert**: select the shot to cut away to, put the playhead over the main shot: a 2.5 s copy goes over it on a track above, muted, so the main sound carries on. **Cross-cut**: select two clips that follow each other (scene A, then scene B): they’re cut into pieces and laid out turn about, each a little shorter, in the same place.',
    '**⚡ Auto L & J cuts** does J- and L-cuts, taking turns, on every cut between clips with sound: the way dialogue scenes are cut.'], 'how'],
  // ------------------------------------------------------------------ troubleshooting
  ['A menu does nothing when I click it', 'menu menus unresponsive nothing happens dead broken click settings file edit not working stuck', [
    'Fixed in 1.5.5: after a recording, the floating recording panel left Reel’s menu bar (starting with the **ProtoArt Reel** menu) unresponsive until you clicked another app and back. Reel also used to rebuild the menu bar after each edit, which could swallow a click.',
    'If a menu still won’t open: click another app (or the desktop), then click Reel’s window again. If Reel isn’t answering at all, it may be busy with a big task (an export or a render): wait for its progress bar to finish.'], 'fix'],
  ['Export seems frozen or stuck on “Starting…”', 'export frozen freeze freezes stuck hang hangs starting slow not exporting by itself alone sound only audio wav aac progress', [
    'Sound-only exports now show progress (“Sound 1:23 of 10:11…”). If the line says it is **waiting for a plug-in render**, a track plug-in is still rendering; it continues on its own.',
    'If an AAC export stops with “The AAC sound encoder stopped responding”, choose **Sound only · WAV** instead. **Cancel** always stops an export.',
    'Very long edits with plug-ins on tracks take longer the first time; each recording is rendered once per plug-in setting and reused after that.'], 'fix'],
  ['Export failed: “Video decoding failed”', 'video decoding failed decoding error export failed decoder', [
    'Fixed in 1.5.3: clips now release their video decoder as soon as they’re off screen. If it still happens, close other apps that play or edit video, turn on **⚙ ▾ › Proxy** while editing, and export again.',
    'Since 1.11: a recording damaged in places no longer stops the export. Its picture holds still over the damaged moment, the rest exports normally, and a message says which recording and where. To fix the picture itself: right-click the clip › 🩹 Picture black…, or replace it with a repaired copy.'], 'fix'],
  ['I rendered a plug-in but it sounds the same', 'no difference same nothing happened render plug-in plugin cedar effect not working not applied audiosuite', [
    'Look at the clip: a green **FX ✓** means it now plays the processed file; amber **FX !** means it isn’t rendered yet (press **RENDER EFFECTS**); grey **FX ○** means it’s bypassed: press **A: ORIGINAL** to switch back to **B: EFFECTS**.',
    'Before 1.5.5 a plug-in’s settings were only saved when its window closed, so rendering with the window open used its default settings. Now the open window’s settings are used. Use **A / B** to compare, and check the plug-in itself is set to do something (some start at zero).',
    'Some plug-ins need their licence app running (iLok License Manager, Waves Central).'], 'fix'],
  ['“The plug-in host stopped (a plug-in may have crashed)”', 'plug-in host stopped crashed crash fx:edit error invoking remote method render into track mono stereo waves', [
    'Fixed in 1.5.7: a plug-in that only takes stereo (like the stereo half of a Waves shell) crashed Reel’s plug-in helper when given a mono microphone recording, again for every clip. Reel now checks first and feeds such plug-ins the recording as stereo; if a plug-in can’t take the sound at all, it says which one, and it stops instead of retrying every clip.'], 'fix'],
  ['My plug-in isn’t in the list', 'plug-in plugin missing not listed vst vst3 only aax audiosuite au audio unit find load install', [
    'Reel lists **Audio Unit** plug-ins. If yours is only installed as VST3, it’s named at the bottom of the plug-in list; install the maker’s Audio Unit version (most offer one) and it appears. AudioSuite / AAX (Pro Tools only) can’t be loaded.'], 'fix'],
  ['My recording stopped or was lost during a pause', 'recording lost stopped pause paused long cancelled locked sleep', [
    'Since 1.5.4 a recording that has started is never thrown away: if macOS stops the screen capture while you’re paused (the Mac locked), everything recorded is kept and saved when you resume or stop.'], 'fix'],
  ['Clicks or pops at cuts, or mouth clicks', 'click clicks pop pops cut cuts noise mouth', [
    'At cuts: turn on **Settings › Timeline › Smooth every cut** (adds short crossfades). Mouth clicks: put **De-click** on the voice track, or use the **Tutorial voice** preset.'], 'fix'],
  ['Music too loud or too quiet after AUTO MIX', 'music too loud quiet sound effects balance auto mix level', [
    'Open **⚖ AUTO MIX** again and move **Music** (or **Sound FX**) down, as far as −30 dB, or use the quick buttons, then **▶ HEAR AUTO MIX**. Check every music track is tagged **orange MUSIC**.'], 'fix'],
  ['Titles or call-outs don’t show', 'callout call-out title text not showing invisible hidden missing behind video', [
    'Since 1.5.4 they always draw above the video, whatever track they are on. If one is still missing, check its track isn’t hidden (the H button) and that the playhead is over the clip.'], 'fix'],
  ['A transition keeps coming back', 'transition comes back dissolve none every cut reappears', [
    'In Transitions, choose **APPLY TO: EVERY CUT** and then **NONE (Cut)** to take every transition off; **THIS CUT** changes only the selected cut.'], 'fix'],
  ['Clips or parts don’t line up', 'snap snapping gap align misaligned not lining up parts overlap', [
    'Turn on **SNAP**. Drag a clip into its neighbour and it lands flush. Parts snap to each other end to end. **GAPS ▾ › CLOSE GAPS** removes empty space between them.'], 'fix'],
  ['Buttons overlap when the window is small', 'small window narrow shrink overlap overlapping timecode transport keys zoom hidden cut off resize', [
    'Fixed in 1.5.6: in a narrow window the deck gives way step by step (meters, tape counter, tape speed, reels, then the frame keys; `←` `→` still step a frame) instead of the time sliding over the transport keys, and the zoom bar stays visible under the tools.'], 'fix'],
  ['I can’t find my new recording', 'recording find missing where new media list', [
    'New recordings are at the **top of the Media list** with a NEW tag. Use the Media search box or the VIDEO / AUDIO filters.'], 'fix'],
  ['No sound when a clip is sped up a lot', 'speed fast no sound silent muted 16x 32x 64x 100x', [
    'Above 16× the preview plays without sound, to keep up. The export uses the exact speed.'], 'fix'],
  ['Speech and waveform are out of sync', 'waveform sync latency delay out of sync early late audio buffer interface hear', [
    'Reel plays sound early by your sound card’s delay so the sound, playhead and waveform line up. If speech still looks early or late, set **Settings › Playback & Recording › Sound sync** by hand.'], 'fix'],
];

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** **bold** and `key` → elements, with matches of `words` lit. */
function rich(text, words) {
  const out = [];
  const re = /\*\*(.+?)\*\*|`(.+?)`/g;
  let last = 0, m;
  const lit = s => {
    if (!words.length) return [s];
    const parts = s.split(new RegExp(`(${words.map(esc).join('|')})`, 'gi'));
    return parts.map((p, i) => (i % 2 ? el('mark', { text: p }) : p));
  };
  while ((m = re.exec(text))) {
    out.push(...lit(text.slice(last, m.index)));
    out.push(m[1] ? el('b', {}, ...lit(m[1])) : el('kbd', { text: m[2] }));
    last = re.lastIndex;
  }
  out.push(...lit(text.slice(last)));
  return out;
}

// words that mean the same thing when you're describing a problem
const SAME = [
  ['freeze', 'frozen', 'freezes', 'freezing', 'stuck', 'hang', 'hangs', 'hung', 'stall', 'stalls', 'stalled', 'slow', 'forever', 'waiting'],
  ['unresponsive', 'dead', 'nothing', 'broken', 'working', 'respond', 'responding', 'answer', 'ignored'],
  ['missing', 'gone', 'lost', 'disappeared', 'vanished', 'invisible', 'hidden', 'showing', 'show', 'find'],
  ['plugin', 'plug-in', 'plugins', 'plug-ins', 'vst', 'vst3', 'au', 'audiosuite', 'aax', 'effect', 'effects', 'fx'],
  ['sound', 'audio', 'voice', 'dialogue', 'dialog', 'speech'],
  ['loud', 'louder', 'quiet', 'quieter', 'volume', 'level', 'levels', 'db', 'balance', 'gain'],
  ['click', 'clicks', 'declick', 'de-click', 'pop', 'pops', 'crackle', 'smack'],
  ['export', 'exporting', 'mp4', 'm4a', 'aac'],
  ['callout', 'callouts', 'call-out', 'call-outs', 'title', 'titles', 'text'],
  ['preset', 'presets', 'chain', 'configuration', 'config', 'setup', 'template'],
  ['automix', 'auto-mix', 'mix'],
  ['crossfade', 'fade', 'fades', 'crossfades', 'smooth', 'transition'],
  ['clap', 'claps', 'clapping', 'take', 'takes'],
];
const STOP = new Set(['how', 'do', 'i', 'the', 'a', 'an', 'to', 'can', 'is', 'my', 'in', 'of', 'what', 'where', 'and', 'or', 'it', 'on', 'for', 'with', 'why', 'does', 'when', 'this', 'that', 'there', 'be', 'are', 'was', 'not', 'no', "doesn't", 'dont', "don't", 'cant', "can't", 'won’t', "won't", 'get', 'got', 'keeps', 'keep', 'im', "i'm", 'me', 'you', 'reel', 'app']);
/** "freezes" → "freez": enough to match freeze / frozen / freezing in the text. */
const stem = w => (w.length > 4 ? w.replace(/(ing|ies|ied|es|ed|s)$/, '').replace(/e$/, '') : w);
const alts = w => { const g = SAME.find(list => list.includes(w)); return [...new Set([w, stem(w), ...(g || []).map(stem)])].filter(x => x.length > 1); };

/**
 * Topics that answer a question or describe a problem. Each word (and its everyday synonyms) that appears in a
 * topic scores; a word in the title or the topic's own keywords counts more. Most of the words (60%) must match,
 * so "export stuck on starting" and "menu does nothing" both find their answer.
 */
export function searchTopics(q, group = null) {
  const pool = group ? TOPICS.filter(t => (t[3] || 'how') === group) : TOPICS;
  const words = q.toLowerCase().replace(/[’']/g, "'").split(/[^a-z0-9⌘⇧⌥⌫'.-]+/).map(w => w.replace(/^[.'-]+|[.'-]+$/g, '')).filter(w => w && !STOP.has(w));
  if (!words.length) return { words: [], hits: pool };
  const scored = pool.map(t => {
    const title = t[0].toLowerCase(), keys = t[1].toLowerCase(), hay = (title + ' ' + keys + ' ' + t[2].join(' ')).toLowerCase();
    let score = 0, matched = 0;
    for (const w of words) {
      const forms = alts(w);
      const inTitle = forms.some(f => title.includes(f)), inKeys = forms.some(f => keys.includes(f)), inText = inTitle || inKeys || forms.some(f => hay.includes(f));
      if (!inText) continue;
      matched++;
      const whole = new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`);
      score += 1 + (inKeys ? 2 : 0) + (inTitle ? 3 : 0) + (hay.includes(w) ? 1 : 0) + (whole.test(title + ' ' + keys) ? 3 : 0);
    }
    if (matched < Math.max(1, Math.ceil(words.length * 0.6))) return null;
    // "how do I…" leans to how-to
    if ((t[3] || 'how') === 'how' && /^\s*how\b/i.test(q)) score += 3;
    // a problem-sounding question leans to troubleshooting
    if ((t[3] || 'how') === 'fix' && /\b(not|doesn|won|can'?t|nothing|stuck|frozen|freez|fail|error|wrong|broken|missing|lost|same)/.test(q.toLowerCase())) score += 2;
    return [score + matched * 2, t];
  }).filter(Boolean).sort((a, b) => b[0] - a[0]);
  const lit = [...new Set(words.flatMap(w => [w, stem(w)]))].filter(w => w.length > 2);
  return { words: lit, hits: scored.map(([, t]) => t) };
}

/** HELP: How-to and Troubleshooting, searchable. Opens straight to a search when given one. */
export function showAbout(query = '', group = null) {
  const search = el('input', { type: 'search', class: 'help-search', value: query, placeholder: 'Search help or describe a problem: “export stuck”, “menu does nothing”, “de-click”, “save a preset”…' });
  const body = el('div', { class: 'help-body' });
  let tab = group; // null = all
  const tabs = el('div', { class: 'seg help-tabs' }, ...[[null, 'ALL'], ['how', 'HOW TO'], ['fix', 'TROUBLESHOOTING']].map(([g, t]) => {
    const b = el('button', { type: 'button', text: t, onclick: () => { tab = g; draw(); } }); b._g = g; return b;
  }));
  const draw = () => {
    for (const b of tabs.children) b.classList.toggle('on', b._g === tab);
    const { words, hits } = searchTopics(search.value, tab);
    if (!hits.length) {
      body.replaceChildren(el('p', { class: 'note', text: 'Nothing found. Try fewer or other words (“export”, “plug-in”, “clicks”), look under TROUBLESHOOTING, or turn on EXPLAIN and rest the pointer on a control.' }));
      return;
    }
    const q = search.value.trim();
    body.replaceChildren(...[
      q ? el('p', { class: 'note help-count', text: `${hits.length} topic${hits.length === 1 ? '' : 's'} for “${q}”` }) : null,
      ...hits.flatMap(([title, , paras, g, cmd]) => [
        el('h3', {}, g === 'fix' ? el('span', { class: 'help-tag fix', text: 'FIX' }) : null, ...rich(title, words),
          cmd && window.app?.doc ? el('button', { class: 'mini help-open', type: 'button', text: 'Open it', onclick: () => { dlg.close(); window.app.cmd(cmd); } }) : null),
        ...paras.map(p => el('p', {}, ...rich(p, words)))])].filter(Boolean));
    body.scrollTop = 0;
  };
  search.addEventListener('input', draw);
  draw();
  const dlg = modal('How ProtoArt Reel works', el('div', { class: 'about help' },
    el('p', { class: 'note', text: 'Model PR-1 · a screen recorder and editor in the spirit of ScreenFlow, with ERNIE thumbnails. Everything stays on your Mac.' }),
    search, tabs, body), [], { wide: true });
  setTimeout(() => { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }, 50);
}
