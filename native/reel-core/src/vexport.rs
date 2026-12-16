//! Exporting the picture (1.10): every frame of an export drawn here and handed straight to the Mac's encoder, so a
//! video export no longer goes through the editor's canvas. Reel's main process starts one decoder per clip
//! (native/reel-frames.swift --rgba: that clip's video, small enough for how big it's shown, as BGRA frames) and the
//! encoder (native/reel-encode.swift), and connects them to this: the decoders' frames come in on file descriptors
//! 3, 4, 5…, the drawn frames go out on stdout to the encoder, and progress and the answer go out on stderr.
//!
//! The job (stdin, all of it before the first frame): the canvas (W, H u32 · background r, g, b u8), the sources
//! (how many u32; each: its descriptor u32, its frames' width and height u32), how many frames u32, then each frame:
//! the sources it shows (how many u32; each: source u32 · the moment of it shown f64), and its layers as the frame
//! job has them (main.rs read_layer), each picture layer naming its source.
//!
//! A decoder's frames: time f64 · width × height × 4 bytes BGRA, to its end. The frame shown for a moment is the last
//! one starting by then (half a 120 fps frame's leeway), as the editor's own decoder picks it (lib/sources.js).

use crate::frame::{self, Picture};
use std::io::{BufReader, Read, Write};

const EPS: f64 = 0.5 / 120.0;

extern "C" { fn fcntl(fd: i32, cmd: i32, ...) -> i32; }
const F_GETFL: i32 = 3;
const F_SETFL: i32 = 4;
#[cfg(target_os = "macos")]
const O_NONBLOCK: i32 = 0x0004;
#[cfg(not(target_os = "macos"))]
const O_NONBLOCK: i32 = 0o4000;

/// Makes a descriptor wait for data instead of failing at once (Node hands its pipes over set not to wait).
pub fn blocking(fd: i32) {
    unsafe {
        let fl = fcntl(fd, F_GETFL);
        if fl >= 0 && fl & O_NONBLOCK != 0 { fcntl(fd, F_SETFL, fl & !O_NONBLOCK); }
    }
}

extern "C" { fn write(fd: i32, buf: *const u8, n: usize) -> isize; }
#[cfg(target_os = "macos")]
const ENOBUFS: i32 = 55;
#[cfg(not(target_os = "macos"))]
const ENOBUFS: i32 = 105;

/// The encoder's input (stdout), written so a long export can't fail on a passing hiccup (1.16): Node keeps its own
/// end of that connection open between a long edit's parts and can set it back to "don't wait", so a write may answer
/// "would block" — this then waits (setting it to wait again) instead of failing; and macOS can answer "no buffer
/// space" for a moment when memory is tight — this waits a little and tries again. A real end (the encoder gone)
/// still fails at once, and so does a minute with nothing taken.
pub struct FdOut { fd: i32 }
impl FdOut { pub fn new(fd: i32) -> Self { FdOut { fd } } }
impl Write for FdOut {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        if buf.is_empty() { return Ok(0); }
        let n = buf.len().min(1 << 20);
        let started = std::time::Instant::now();
        let mut nap = 1u64;
        loop {
            let r = unsafe { write(self.fd, buf.as_ptr(), n) };
            if r >= 0 { return Ok(r as usize); }
            let e = std::io::Error::last_os_error();
            let again = match e.kind() {
                std::io::ErrorKind::Interrupted => { continue; }
                std::io::ErrorKind::WouldBlock => { blocking(self.fd); true }
                _ => e.raw_os_error() == Some(ENOBUFS),
            };
            if !again || started.elapsed().as_secs() >= 60 { return Err(e); }
            std::thread::sleep(std::time::Duration::from_millis(nap));
            nap = (nap * 2).min(50);
        }
    }
    fn flush(&mut self) -> std::io::Result<()> { Ok(()) }
}

/// One clip's decoder. Its frames are read on a thread of their own (a few kept ready), so the decoder runs while the
/// frames before are drawn.
/// Two independent 64-bit hashes of a frame's bytes (a still screen gives the same pair; different pictures don't).
fn fingerprint(px: &[u8]) -> (u64, u64) {
    let (mut a, mut b) = (0x9e37_79b9_7f4a_7c15u64, 0xc2b2_ae3d_27d4_eb4fu64);
    let mut ch = px.chunks_exact(8);
    for c in &mut ch {
        let v = u64::from_le_bytes(c.try_into().unwrap());
        a = (a ^ v).wrapping_mul(0x100_0000_01b3).rotate_left(29);
        b = b.wrapping_add(v ^ 0xff51_afd7_ed55_8ccd).wrapping_mul(0xc4ce_b9fe_1a85_ec53).rotate_left(31);
    }
    for &x in ch.remainder() { a = (a ^ x as u64).wrapping_mul(0x100_0000_01b3); b = b.wrapping_add(x as u64).wrapping_mul(0xc4ce_b9fe_1a85_ec53); }
    (a ^ (px.len() as u64), b)
}

pub struct Source {
    rx: std::sync::mpsc::Receiver<Result<Option<(f64, Vec<u8>, bool)>, String>>,
    w: usize,
    h: usize,
    have: bool,
    next: Option<(f64, Vec<u8>, bool)>,
    ended: bool,
    /// (1.15) goes up each time the picture shown changes (a frame the same as the one before it doesn't count)
    pub gen: u64,
}

impl Source {
    pub fn new<R: Read + Send + 'static>(r: R, w: usize, h: usize) -> Source {
        // (1.15) one frame waiting, not three: a 4K clip's frame is 30 MB, and a part can read a dozen clips at once
        let (tx, rx) = std::sync::mpsc::sync_channel(1);
        std::thread::spawn(move || {
            let mut r = BufReader::with_capacity(1 << 20, r);
            // each frame marked when it's the same as the one before (a still screen): checked here, while the
            // frames before are drawn
            // (by a 128-bit fingerprint of the frame, not a copy of it: a copy per clip was 30 MB more each at 4K)
            let mut last: Option<(u64, u64)> = None;
            loop {
                let f = read_frame(&mut r, w, h).map(|o| o.map(|(t, px)| { let fp = fingerprint(&px); let same = last == Some(fp); last = Some(fp); (t, px, same) }));
                let end = !matches!(f, Ok(Some(_)));
                if tx.send(f).is_err() || end { break; }
            }
        });
        Source { rx, w, h, have: false, next: None, ended: false, gen: 0 }
    }
    fn read(&mut self) -> Result<Option<(f64, Vec<u8>, bool)>, String> {
        self.rx.recv().unwrap_or(Ok(None))
    }
    /// Puts the frame shown at moment `st` into `pic` (as RGBA). False when the decoder had no frames at all.
    pub fn frame_at(&mut self, st: f64, pic: &mut Picture) -> Result<bool, String> {
        if !self.have {
            let Some((_, px, _)) = self.read()? else { return Ok(false) };
            *pic = Picture { w: self.w, h: self.h, rgba: px };
            self.have = true;
            self.gen += 1;
        }
        loop {
            if self.next.is_none() && !self.ended {
                self.next = self.read()?;
                if self.next.is_none() { self.ended = true; }
            }
            match &self.next {
                Some((t, _, _)) if *t <= st + EPS => {
                    let (_, px, same) = self.next.take().unwrap();
                    if !same { *pic = Picture { w: self.w, h: self.h, rgba: px }; self.gen += 1; }
                }
                _ => break,
            }
        }
        Ok(true)
    }
}

/// The editor's drawing over the whole frame (the steps outside any slot), when it's only pictures: as (x, y, w, h,
/// RGBA) for frame::draw_plain_over. None when there's a magnifier or a blur in it (those need the working canvas).
pub fn plain_over(steps: &[crate::overlay::Step]) -> Option<Vec<(usize, usize, usize, usize, &[u8])>> {
    use crate::overlay::Step;
    let (mut now, mut v) = (None, Vec::new());
    for s in steps {
        match s {
            Step::Mark(g) => now = *g,
            _ if now.is_some() => {}
            Step::Picture { x, y, w, h, rgba } => v.push((*x, *y, *w, *h, rgba.as_slice())),
            _ => return None,
        }
    }
    Some(v)
}

/// One more moment laid over a motion-blurred frame at opacity a, kept in 8 bits as the canvas does.
/// (1.19: shared out over the cores, each byte on its own, so the same bytes; one core took ~40 ms a moment at 4K)
fn blend_into(avg: &mut [u8], px: &[u8], a: f64) {
    let n = avg.len().min(px.len());
    let row = (n / 64).max(4096).min(n.max(1));
    frame::par_rows(&mut avg[..n], row, |i, part| {
        let src = &px[i * row..i * row + part.len()];
        for (o, &p) in part.iter_mut().zip(src) { *o = (p as f64 * a + *o as f64 * (1.0 - a)).round().clamp(0.0, 255.0) as u8; }
    });
}

/// A decoder's next frame (made RGBA), or None at its end.
fn read_frame<R: Read>(r: &mut R, w: usize, h: usize) -> Result<Option<(f64, Vec<u8>)>, String> {
    let mut tb = [0u8; 8];
    match r.read(&mut tb[..1]) {
        Ok(0) => return Ok(None),
        Ok(_) => {}
        Err(e) => return Err(format!("couldn't read a clip's frames: {e}")),
    }
    r.read_exact(&mut tb[1..]).map_err(|_| "a clip's frame ended early")?;
    let t = f64::from_le_bytes(tb);
    if !t.is_finite() { return Err("a clip's frame has no time".into()); }
    let mut px = vec![0u8; w * h * 4];
    r.read_exact(&mut px).map_err(|_| "a clip's frame ended early")?;
    for q in px.chunks_exact_mut(4) { q.swap(0, 2); }
    Ok(Some((t, px)))
}

/// One frame of the job: the (source, moment) pairs it shows, and its layers.
/// overlay (1.12): the editor's drawing over this frame comes next on the overlay stream.
/// key (1.15): the frame's layers as they came (their bytes), so a frame the same as the one before is known
pub struct FramePlan { pub uses: Vec<(usize, f64)>, pub layers: Vec<frame::Layer>, pub overlay: bool, pub key: Vec<u8> }

/// Draws every frame, pulling each source's frame from its decoder, and writes them (BGRA) to `out` on a thread of
/// its own (so the encoder takes one frame while the next is drawn). progress(done, total) now and then. Returns how
/// many frames were written.
/// samples (1.13, motion blur): each frame written is the running average of that many plans in a row, as the
/// editor's export lays them one over another (each at 1 / (s + 1), in 8 bits).
#[allow(clippy::too_many_arguments)]
pub fn run<W: Write + Send>(w: usize, h: usize, bg: [u8; 3], sources: &mut [Source], plans: impl Iterator<Item = Result<FramePlan, String>>, total: usize, samples: usize, out: &mut W, mut overlay: Option<&mut dyn Read>, mut progress: impl FnMut(usize, usize)) -> Result<usize, String> {
    let mut pics: Vec<Picture> = sources.iter().map(|_| Picture { w: 0, h: 0, rgba: vec![] }).collect();
    // (1.16) frames go to the writer shared, not copied: a frame drawn again (a still screen) is the one already sent
    let (tx, rx) = std::sync::mpsc::sync_channel::<std::sync::Arc<Vec<u8>>>(2);
    let t0 = std::time::Instant::now();
    let (mut t_wait, mut t_draw, mut t_send) = (std::time::Duration::ZERO, std::time::Duration::ZERO, std::time::Duration::ZERO);
    let (mut n_drawn, mut n_plain) = (0usize, 0usize);
    let r: Result<(usize, std::time::Duration), String> = std::thread::scope(|sc| {
        let writer = sc.spawn(move || -> Result<std::time::Duration, String> {
            let mut k = 0usize;
            let mut bgra: Vec<u8> = Vec::new();
            let mut t_write = std::time::Duration::ZERO;
            for px in rx {
                // the encoder takes BGRA
                bgra.resize(px.len(), 0);
                // (1.19) over the cores: a 4K frame is 33 MB to turn round
                let row = ((px.len() / 4 / 64).max(1024) * 4).min(px.len().max(4));
                frame::par_rows(&mut bgra, row, |i, part| {
                    let src = &px[i * row..i * row + part.len()];
                    for (o, q) in part.chunks_exact_mut(4).zip(src.chunks_exact(4)) { o[0] = q[2]; o[1] = q[1]; o[2] = q[0]; o[3] = q[3]; }
                });
                let tw = std::time::Instant::now();
                out.write_all(&bgra).map_err(|e| format!("the encoder stopped taking frames after {k} of this part's frames ({e})"))?;
                t_write += tw.elapsed();
                k += 1;
            }
            out.flush().map_err(|e| format!("the encoder stopped taking frames at the end ({e})"))?;
            Ok(t_write)
        });
        let drawn = (|| -> Result<usize, String> {
            let (mut n, mut sub) = (0, 0usize);
            let mut avg: Vec<u8> = Vec::new();
            let mut prev = std::sync::Arc::new(Vec::new());
            let mut drawn_last: Option<(Vec<u8>, Vec<u64>, Option<std::sync::Arc<Vec<crate::overlay::Step>>>, std::sync::Arc<Vec<u8>>)> = None;
            let mut last = std::time::Instant::now();
            for plan in plans {
                let plan = plan?;
                let tw = std::time::Instant::now();
                for &(s, st) in &plan.uses {
                    if s >= sources.len() || !st.is_finite() { return Err("bad frame".into()); }
                    if !sources[s].frame_at(st, &mut pics[s])? { return Err("a clip's video gave no frames".into()); }
                }
                let steps = if plan.overlay {
                    let r: &mut dyn Read = overlay.as_deref_mut().ok_or_else(|| "no drawing from the editor came".to_string())?;
                    prev = crate::overlay::read(r, w, h, &prev)?;
                    Some(prev.clone())
                } else { None };
                t_wait += tw.elapsed();
                // (1.15) the same layers over the same pictures and the same drawing from the editor as the frame before
                // (a still screen, a pause): that frame again, not drawn
                let gens: Vec<u64> = plan.uses.iter().map(|&(s, _)| sources[s].gen).collect();
                let again = match (&drawn_last, &steps) {
                    (Some((k, g, o, _)), st) if *k == plan.key && *g == gens && match (o, st) { (None, None) => true, (Some(a), Some(b)) => std::sync::Arc::ptr_eq(a, b), _ => false } => true,
                    _ => false,
                };
                let px = if again { drawn_last.as_ref().unwrap().3.clone() } else {
                    let td = std::time::Instant::now();
                    // (1.16) the usual frame drawn the quick way, with the editor's titles laid over it when they're only pictures
                    let plain = match &steps {
                        None => frame::draw_plain(w, h, bg, &pics, &plan.layers),
                        Some(st) => plain_over(st).and_then(|over| frame::draw_plain_over(w, h, bg, &pics, &plan.layers, &over)),
                    };
                    n_plain += plain.is_some() as usize;
                    let px = std::sync::Arc::new(plain.unwrap_or_else(|| frame::draw_then(w, h, bg, &pics, &plan.layers, |g, acc| { if let Some(s) = &steps { crate::overlay::apply_group(acc, w, h, s, g); } })));
                    t_draw += td.elapsed();
                    n_drawn += 1;
                    drawn_last = Some((plan.key, gens, steps.clone(), px.clone()));
                    px
                };
                if samples > 1 {
                    if sub == 0 { avg = std::sync::Arc::unwrap_or_clone(px); } else { blend_into(&mut avg, &px, 1.0 / (sub + 1) as f64); }
                    sub += 1;
                    if sub < samples { continue; }
                    sub = 0;
                    let ts = std::time::Instant::now();
                    if tx.send(std::sync::Arc::new(std::mem::take(&mut avg))).is_err() { break; }
                    t_send += ts.elapsed();
                } else {
                    let ts = std::time::Instant::now();
                    if tx.send(px).is_err() { break; } // the writer stopped: its reason follows
                    t_send += ts.elapsed();
                }
                n += 1;
                if last.elapsed().as_millis() > 400 { last = std::time::Instant::now(); progress(n, total); }
            }
            Ok(n)
        })();
        drop(tx);
        let wrote = writer.join().unwrap_or(Err("the writer stopped".into()));
        let n = drawn?;
        let t_write = wrote?;
        Ok((n, t_write))
    });
    let (n, t_write) = r?;
    // (1.16) where the time went, for the export log: waiting for the clips' frames (and the editor's drawing), drawing,
    // waiting for the encoder to take a frame, and the writing itself
    let ms = |d: std::time::Duration| d.as_millis();
    let _ = writeln!(std::io::stderr().lock(), "{{\"timing\":{{\"frames\":{n},\"drawn\":{n_drawn},\"plain\":{n_plain},\"total_ms\":{},\"wait_ms\":{},\"draw_ms\":{},\"send_ms\":{},\"write_ms\":{}}}}}", ms(t0.elapsed()), ms(t_wait), ms(t_draw), ms(t_send), ms(t_write));
    Ok(n)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn stream(frames: &[(f64, [u8; 4])], w: usize, h: usize) -> Vec<u8> {
        let mut o = vec![];
        for (t, c) in frames { o.extend(t.to_le_bytes()); for _ in 0..w * h { o.extend(c); } }
        o
    }
    #[test]
    fn picks_the_frame_showing_as_the_editor_does() {
        // BGRA: blue, then green, then red frames at 0, 0.1, 0.2
        let data = stream(&[(0.0, [255, 0, 0, 255]), (0.1, [0, 255, 0, 255]), (0.2, [0, 0, 255, 255])], 2, 2);
        let mut s = Source::new(std::io::Cursor::new(data), 2, 2);
        let mut p = Picture { w: 0, h: 0, rgba: vec![] };
        assert!(s.frame_at(0.05, &mut p).unwrap());
        assert_eq!(&p.rgba[0..4], &[0, 0, 255, 255], "blue, as RGBA");
        s.frame_at(0.1 - EPS / 2.0, &mut p).unwrap();
        assert_eq!(&p.rgba[0..4], &[0, 255, 0, 255], "within the leeway: the next one");
        s.frame_at(5.0, &mut p).unwrap();
        assert_eq!(&p.rgba[0..4], &[255, 0, 0, 255], "past the end: the last one");
    }
    #[test]
    fn draws_and_writes_bgra() {
        let data = stream(&[(0.0, [0, 0, 255, 255])], 4, 4); // red
        let mut srcs = vec![Source::new(std::io::Cursor::new(data), 4, 4)];
        let layer = frame::Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], rect: [0.0, 0.0, 4.0, 4.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
        let plans = vec![Ok(FramePlan { uses: vec![(0, 0.0)], layers: vec![layer], overlay: false, key: vec![] })];
        let mut out = vec![];
        let n = run(4, 4, [0, 0, 0], &mut srcs, plans.into_iter(), 1, 1, &mut out, None, |_, _| {}).unwrap();
        assert_eq!(n, 1);
        assert_eq!(&out[0..4], &[0, 0, 255, 255], "red, as BGRA");
    }
    #[test]
    fn blending_over_the_cores_is_byte_for_byte() {
        let n = 3 * 1_000_003;
        let a: Vec<u8> = (0..n).map(|i| (i * 7 % 251) as u8).collect();
        let b: Vec<u8> = (0..n).map(|i| (i * 13 % 247) as u8).collect();
        let want: Vec<u8> = a.iter().zip(&b).map(|(&o, &p)| (p as f64 * 0.3 + o as f64 * (1.0 - 0.3)).round().clamp(0.0, 255.0) as u8).collect();
        let mut got = a.clone();
        blend_into(&mut got, &b, 0.3);
        assert!(got == want);
    }
    #[test]
    fn motion_blur_averages_the_moments() {
        // four moments a frame: black, white, white, white (fills), averaged as the canvas lays them one on another
        let fill = |v: u8| frame::fill_layer([v, v, v], 1.0);
        let plans: Vec<Result<FramePlan, String>> = [0u8, 255, 255, 255, 255, 255, 255, 255].iter().map(|&v| Ok(FramePlan { uses: vec![], layers: vec![fill(v)], overlay: false, key: vec![v] })).collect();
        let mut out = vec![];
        let n = run(2, 2, [0, 0, 0], &mut [], plans.into_iter(), 2, 4, &mut out, None, |_, _| {}).unwrap();
        assert_eq!(n, 2, "two frames written");
        // 0, then 255 at ½ → 128, at ⅓ → 170, at ¼ → 191
        assert_eq!(out[0], 191);
        assert_eq!(out[2 * 2 * 4], 255, "the second frame: all white");
    }
    #[test]
    fn a_still_frame_is_written_again_and_a_change_is_drawn() {
        // red, red again (a still screen), then blue: the same layer each frame
        let data = stream(&[(0.0, [0, 0, 255, 255]), (0.1, [0, 0, 255, 255]), (0.2, [255, 0, 0, 255])], 2, 2);
        let mut srcs = vec![Source::new(std::io::Cursor::new(data), 2, 2)];
        let layer = || frame::Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], rect: [0.0, 0.0, 2.0, 2.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
        let plans: Vec<Result<FramePlan, String>> = [0.0, 0.1, 0.2, 0.2].iter().enumerate().map(|(i, &t)| Ok(FramePlan { uses: vec![(0, t)], layers: if i < 3 { vec![layer()] } else { vec![layer(), frame::fill_layer([0, 255, 0], 1.0)] }, overlay: false, key: vec![(i == 3) as u8] })).collect();
        let mut out = vec![];
        run(2, 2, [0, 0, 0], &mut srcs, plans.into_iter(), 4, 1, &mut out, None, |_, _| {}).unwrap();
        assert_eq!(srcs[0].gen, 2, "the repeated frame didn't count as a change");
        let f = |i: usize| &out[i * 16..i * 16 + 4];
        assert_eq!((f(0), f(1), f(2), f(3)), (&[0u8, 0, 255, 255][..], &[0u8, 0, 255, 255][..], &[255u8, 0, 0, 255][..], &[0u8, 255, 0, 255][..]), "red, red, blue, then the green over it (other layers)");
    }
}

#[cfg(test)]
mod fdout_tests {
    use super::*;
    use std::os::unix::io::AsRawFd;
    #[test]
    fn waits_out_a_connection_set_not_to_wait() {
        let (a, mut b) = std::os::unix::net::UnixStream::pair().unwrap();
        a.set_nonblocking(true).unwrap();
        let data: Vec<u8> = (0..24 << 20).map(|i| (i * 7 % 251) as u8).collect();
        let want = data.clone();
        let reader = std::thread::spawn(move || {
            let mut got = Vec::new();
            let mut buf = vec![0u8; 1 << 16];
            loop {
                std::thread::sleep(std::time::Duration::from_micros(200));
                match b.read(&mut buf) { Ok(0) => break, Ok(n) => got.extend_from_slice(&buf[..n]), Err(e) => panic!("{e}") }
            }
            got
        });
        let fd = a.as_raw_fd();
        let mut out = std::io::BufWriter::with_capacity(8 << 20, FdOut::new(fd));
        out.write_all(&data).unwrap();
        out.flush().unwrap();
        drop(out);
        drop(a);
        assert!(reader.join().unwrap() == want);
    }
    #[test]
    fn a_gone_reader_still_fails() {
        let (a, b) = std::os::unix::net::UnixStream::pair().unwrap();
        drop(b);
        unsafe { signal(13, 1) }; // SIGPIPE ignored, as the core runs
        let mut out = FdOut::new(a.as_raw_fd());
        assert!(out.write_all(&[0u8; 1 << 16]).is_err());
    }
    extern "C" { fn signal(sig: i32, h: usize) -> usize; }
}

#[cfg(test)]
mod stage_bench {
    #[test]
    #[ignore]
    fn bench_stages_4k() {
        use crate::frame::{draw_plain, Layer, Picture};
        let (sw, sh, w, h) = (3210usize, 1884usize, 3274usize, 2160usize);
        let mut src: Vec<u8> = (0..sw * sh * 4).map(|i| (i * 7) as u8).collect();
        let t = std::time::Instant::now();
        for _ in 0..5 { for q in src.chunks_exact_mut(4) { q.swap(0, 2); } }
        eprintln!("source swap: {:.1} ms", t.elapsed().as_secs_f64() * 200.0);
        let t = std::time::Instant::now();
        for _ in 0..5 { std::hint::black_box(super::fingerprint(&src)); }
        eprintln!("fingerprint: {:.1} ms", t.elapsed().as_secs_f64() * 200.0);
        let pic = Picture { w: sw, h: sh, rgba: src };
        let k = 1.0199;
        let l = Layer { src: 0, alpha: 1.0, m: [k, 0.0, 0.0, k, 0.0, 119.2], rect: [0.0, 0.0, sw as f64, sh as f64], look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
        let t = std::time::Instant::now();
        let mut px = Vec::new();
        for _ in 0..5 { px = draw_plain(w, h, [0, 0, 0], std::slice::from_ref(&pic), std::slice::from_ref(&l)).unwrap(); }
        eprintln!("draw_plain: {:.1} ms", t.elapsed().as_secs_f64() * 200.0);
        let mut bgra = vec![0u8; px.len()];
        let t = std::time::Instant::now();
        for _ in 0..5 { for (o, q) in bgra.chunks_exact_mut(4).zip(px.chunks_exact(4)) { o[0] = q[2]; o[1] = q[1]; o[2] = q[0]; o[3] = q[3]; } }
        eprintln!("writer BGRA: {:.1} ms", t.elapsed().as_secs_f64() * 200.0);
        std::hint::black_box(&bgra);
    }
}
