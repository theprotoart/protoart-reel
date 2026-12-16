//! What the editor draws over an export (1.12): titles, call-outs, graphics, shapes, drawings and burned captions
//! stay the editor's own drawing (so they look just as they do in the preview), and come to the core as pictures to
//! lay over each frame it draws. They arrive on a descriptor of their own, as the export runs, one entry for each
//! frame that has any:
//!
//!   how many steps u32 (0xffffffff: the same steps as the frame before), then each step: a kind u8 and
//!   0 · a picture: x, y, w, h u32 (where on the frame) · w × h × 4 bytes RGBA (straight alpha, as the canvas gives it)
//!   1 · a lens (a magnifying call-out): its middle cx, cy · zoom · shadow blur px · opacity f64 · its outline (how
//!       many points u32 · x, y f64 each, canvas pixels): what's under its middle, made zoom times bigger, inside
//!       the outline, with a soft shadow round it — as compositor.js drawCallout draws its magnifier
//!
//!   2 · a blur (a call-out that blurs what's round it, 1.13): its blur sigma px · opacity f64 · its outline (as the
//!       lens's): everything outside the outline blurred, as compositor.js drawCallout (the canvas's blur filter
//!       over a copy of the frame, the focus area put back sharp)
//!
//!   3 · a mark (1.13): which slot layer the steps after it belong to u32 (a background graphic's place in the
//!       stack, frame.rs SLOT), or 0xffffffff: over everything again. Steps before any mark go over everything.
//!
//! Pictures are laid down in order, so a lens or a blur sees what came before it.

use crate::frame::par_rows;
use std::io::Read;

pub enum Step {
    Picture { x: usize, y: usize, w: usize, h: usize, rgba: Vec<u8> },
    Lens { cx: f64, cy: f64, zoom: f64, blur: f64, alpha: f64, pts: Vec<(f64, f64)> },
    Blur { sigma: f64, alpha: f64, pts: Vec<(f64, f64)> },
    /// (1.21) a call-out's dimming: black at opacity alpha everywhere outside the outline (smooth edge)
    Dim { alpha: f64, pts: Vec<(f64, f64)> },
    Mark(Option<usize>),
}

/// An outline: how many points u32, then x, y f64 each.
fn read_pts(r: &mut dyn Read, bad: &dyn Fn() -> String) -> Result<Vec<(f64, f64)>, String> {
    let (mut b4, mut b8) = ([0u8; 4], [0u8; 8]);
    r.read_exact(&mut b4).map_err(|_| bad())?;
    let np = u32::from_le_bytes(b4) as usize;
    if !(3..=1024).contains(&np) { return Err(bad()); }
    let mut pts = Vec::with_capacity(np);
    for _ in 0..np {
        let mut p = [0.0; 2];
        for v in p.iter_mut() { r.read_exact(&mut b8).map_err(|_| bad())?; *v = f64::from_le_bytes(b8); }
        if !p[0].is_finite() || !p[1].is_finite() || p[0].abs() > 1e6 || p[1].abs() > 1e6 { return Err(bad()); }
        pts.push((p[0], p[1]));
    }
    Ok(pts)
}

/// Reads one frame's steps (None at the end of the stream). `last`: the frame before's, for a repeat.
pub fn read(r: &mut dyn Read, fw: usize, fh: usize, last: &std::sync::Arc<Vec<Step>>) -> Result<std::sync::Arc<Vec<Step>>, String> {
    let bad = || "the editor's drawing over the frame came in wrong".to_string();
    let mut b4 = [0u8; 4];
    let mut b8 = [0u8; 8];
    let mut u32_ = |r: &mut dyn Read| -> Result<usize, String> { r.read_exact(&mut b4).map_err(|_| bad())?; Ok(u32::from_le_bytes(b4) as usize) };
    let n = u32_(r)?;
    if n == u32::MAX as usize { return Ok(last.clone()); }
    if n > 64 { return Err(bad()); }
    let mut steps = Vec::with_capacity(n);
    for _ in 0..n {
        let mut k = [0u8; 1];
        r.read_exact(&mut k).map_err(|_| bad())?;
        match k[0] {
            0 => {
                let (x, y, w, h) = (u32_(r)?, u32_(r)?, u32_(r)?, u32_(r)?);
                if w == 0 || h == 0 || x + w > fw || y + h > fh { return Err(bad()); }
                let mut rgba = vec![0u8; w * h * 4];
                r.read_exact(&mut rgba).map_err(|_| bad())?;
                steps.push(Step::Picture { x, y, w, h, rgba });
            }
            1 => {
                let mut f = [0.0; 5];
                for v in f.iter_mut() { r.read_exact(&mut b8).map_err(|_| bad())?; *v = f64::from_le_bytes(b8); }
                let np = u32_(r)?;
                if !(3..=1024).contains(&np) || f.iter().any(|v| !v.is_finite()) || f[2] < 1.0 || f[2] > 50.0 || !(0.0..=1.0).contains(&f[4]) || !(0.0..=1000.0).contains(&f[3]) { return Err(bad()); }
                let mut pts = Vec::with_capacity(np);
                for _ in 0..np {
                    let mut p = [0.0; 2];
                    for v in p.iter_mut() { r.read_exact(&mut b8).map_err(|_| bad())?; *v = f64::from_le_bytes(b8); }
                    if !p[0].is_finite() || !p[1].is_finite() || p[0].abs() > 1e6 || p[1].abs() > 1e6 { return Err(bad()); }
                    pts.push((p[0], p[1]));
                }
                steps.push(Step::Lens { cx: f[0], cy: f[1], zoom: f[2], blur: f[3], alpha: f[4], pts });
            }
            2 => {
                let mut f = [0.0; 2];
                for v in f.iter_mut() { r.read_exact(&mut b8).map_err(|_| bad())?; *v = f64::from_le_bytes(b8); }
                if f.iter().any(|v| !v.is_finite()) || !(0.0..=500.0).contains(&f[0]) || !(0.0..=1.0).contains(&f[1]) { return Err(bad()); }
                let pts = read_pts(r, &bad)?;
                steps.push(Step::Blur { sigma: f[0], alpha: f[1], pts });
            }
            4 => {
                r.read_exact(&mut b8).map_err(|_| bad())?;
                let alpha = f64::from_le_bytes(b8);
                if !(0.0..=1.0).contains(&alpha) { return Err(bad()); }
                let pts = read_pts(r, &bad)?;
                steps.push(Step::Dim { alpha, pts });
            }
            3 => { let k = u32_(r)?; steps.push(Step::Mark(if k == u32::MAX as usize { None } else if k < 64 { Some(k) } else { return Err(bad()) })); }
            _ => return Err(bad()),
        }
    }
    Ok(std::sync::Arc::new(steps))
}

/// Lays the steps over acc (w × h, opaque RGB 0..255): those over everything.
#[allow(dead_code)]
pub fn apply(acc: &mut [[f64; 3]], w: usize, h: usize, steps: &[Step]) { apply_group(acc, w, h, steps, None) }
/// Lays the steps of one group over acc: slot layer k's (Some(k)), or those over everything (None).
pub fn apply_group(acc: &mut [[f64; 3]], w: usize, h: usize, steps: &[Step], group: Option<usize>) {
    let mut now = None;
    for s in steps {
        if let Step::Mark(g) = s { now = *g; continue; }
        if now != group { continue; }
        match s {
            Step::Mark(_) => {}
            Step::Picture { x, y, w: pw, h: ph, rgba } => {
                let (x, y, pw) = (*x, *y, *pw);
                par_rows(&mut acc[y * w..(y + ph) * w], w, |j, row| {
                    for i in 0..pw {
                        let o = (j * pw + i) * 4;
                        let a = rgba[o + 3] as f64 / 255.0;
                        if a <= 0.0 { continue; }
                        let px = &mut row[x + i];
                        for c in 0..3 { px[c] = rgba[o + c] as f64 * a + px[c] * (1.0 - a); }
                    }
                });
            }
            Step::Lens { cx, cy, zoom, blur, alpha, pts } => lens(acc, w, h, *cx, *cy, *zoom, *blur, *alpha, pts),
            Step::Blur { sigma, alpha, pts } => blur_outside(acc, w, h, *sigma, *alpha, pts),
            Step::Dim { alpha, pts } => dim_outside(acc, w, h, *alpha, pts),
        }
    }
}

/// The magnifier: the outline filled black with a soft shadow round it (rgba(0,0,0,0.5), the canvas's shadowBlur),
/// then what was under its middle, zoom times bigger, inside it; all at opacity alpha.
#[allow(clippy::too_many_arguments)]
fn lens(acc: &mut [[f64; 3]], w: usize, h: usize, cx: f64, cy: f64, zoom: f64, blur: f64, alpha: f64, pts: &[(f64, f64)]) {
    let (mut x0, mut x1, mut y0, mut y1) = (f64::MAX, f64::MIN, f64::MAX, f64::MIN);
    for &(x, y) in pts { x0 = x0.min(x); x1 = x1.max(x); y0 = y0.min(y); y1 = y1.max(y); }
    let sigma = (blur / 2.0).max(0.01);
    let pad = if blur > 0.0 { (sigma * 3.0).ceil() + 2.0 } else { 1.0 };
    let cl = |v: f64, n: usize| v.max(0.0).min(n as f64) as usize;
    let (bx0, bx1, by0, by1) = (cl((x0 - pad).floor(), w), cl((x1 + pad).ceil(), w), cl((y0 - pad).floor(), h), cl((y1 + pad).ceil(), h));
    if bx1 <= bx0 || by1 <= by0 { return; }
    let (bw, bh) = (bx1 - bx0, by1 - by0);
    // (1.21) its working room kept from frame to frame (a 4K lens's is ~200 MB: made fresh each frame, the system set
    // its pages up again every time, ~0.07 s)
    let (mut cov, mut snap) = LENS_ROOM.with(|r| std::mem::take(&mut *r.borrow_mut()));
    // how much of each pixel the outline covers
    cov.clear(); cov.resize(bw * bh, 0.0);
    par_rows(&mut cov, bw, |j, row| crate::ink::poly_cov_row(pts, (by0 + j) as f64 + 0.5, bx0, bx0 + bw, row));
    // what's under its middle, taken before anything of the lens is drawn (only the part it shows)
    let (sx0, sx1) = (cl((cx + (x0 - cx) / zoom - 2.0).floor(), w), cl((cx + (x1 - cx) / zoom + 2.0).ceil(), w));
    let (sy0, sy1) = (cl((cy + (y0 - cy) / zoom - 2.0).floor(), h), cl((cy + (y1 - cy) / zoom + 2.0).ceil(), h));
    let sw = sx1.saturating_sub(sx0);
    // (1.21) copied a row at a time into room made for it (was ~0.1 s a 4K frame, a pixel at a time)
    snap.clear(); snap.reserve(sw * sy1.saturating_sub(sy0));
    for y in sy0..sy1 { snap.extend_from_slice(&acc[y * w + sx0..y * w + sx1]); }
    let sh = sy1.saturating_sub(sy0);
    // the shadow: the outline's cover, softened, darkening what's round it. (1.16) Over the cores, and where the
    // answer is known without the sums (nothing under the window: 0; all covered: the kernel's own total) it's taken
    // as is: the same numbers in the same order, so the same picture, in a fraction of the time
    if blur > 0.0 {
        // (1.21) the outline's cover softened by three box blurs (as the canvas makes its shadowBlur), not the full
        // Gaussian sums: ~190 sums a pixel at 4K before, which made every zoomed call-out frame ~10× slower to draw.
        // Within a level or two of the Gaussian, and nearer what the editor shows.
        // worked out on a copy f× smaller (it's very soft: sigma is ~32 px at 4K), with room round it (nothing there) so
        // what the boxes spread past an edge comes back as it would in one sum; read back smoothly
        let f = if sigma >= 8.0 { ((sigma / 4.0).floor() as usize).clamp(2, 4) } else { 1 };
        let ff = f as f64;
        let s2 = if f > 1 { (sigma * sigma - (ff * ff - 1.0) / 12.0 - ff * ff / 6.0).max(sigma * sigma / 4.0) } else { sigma * sigma };
        let bx = boxes(s2.sqrt() / ff);
        let (lw, lh) = (bw.div_ceil(f), bh.div_ceil(f));
        let m = bx.iter().map(|d| d / 2).sum::<usize>() + 1;
        let (pw, ph) = (lw + 2 * m, lh + 2 * m);
        let mut a = vec![[0.0f32; 3]; pw * ph];
        for ly in 0..lh {
            let (y0, y1) = (ly * f, ((ly + 1) * f).min(bh));
            for lx in 0..lw {
                let (x0, x1) = (lx * f, ((lx + 1) * f).min(bw));
                let mut t = 0.0;
                for y in y0..y1 { for v in &cov[y * bw + x0..y * bw + x1] { t += v; } }
                a[(ly + m) * pw + lx + m][0] = (t / ((y1 - y0) * (x1 - x0)) as f64) as f32;
            }
        }
        let mut b = vec![[0.0f32; 3]; pw * ph];
        for &d in &bx { box_rows(&a, &mut b, pw, d); std::mem::swap(&mut a, &mut b); }
        for &d in &bx { box_cols(&a, &mut b, pw, ph, d); std::mem::swap(&mut a, &mut b); }
        drop(b);
        let at = |i: usize, n: usize| -> (usize, usize, f32) {
            let u = ((i as f64 + 0.5) / ff - 0.5).clamp(0.0, (n - 1) as f64);
            let u0 = u.floor() as usize;
            (u0, (u0 + 1).min(n - 1), (u - u0 as f64) as f32)
        };
        let cols: Vec<(usize, usize, f32)> = (0..bw).map(|x| at(x, lw)).collect();
        let (shade, covr, cols) = (&a, &cov, &cols);
        par_rows(&mut acc[by0 * w..by1 * w], w, |y, arow| {
            let (v0, v1, fy) = at(y, lh);
            let (r0, r1) = (&shade[(v0 + m) * pw + m..], &shade[(v1 + m) * pw + m..]);
            for x in 0..bw {
                // where the lens covers the pixel fully, its picture replaces whatever the shadow made of it
                if covr[y * bw + x] * alpha == 1.0 { continue; }
                let (u0, u1, fx) = cols[x];
                let s = ((r0[u0][0] * (1.0 - fx) + r0[u1][0] * fx) * (1.0 - fy) + (r1[u0][0] * (1.0 - fx) + r1[u1][0] * fx) * fy) as f64;
                if s <= 1e-6 { continue; }
                let a = s.min(1.0) * 0.5 * alpha;
                let o = &mut arow[bx0 + x];
                for c in 0..3 { o[c] *= 1.0 - a; }
            }
        });
    }
    // the black under it, then the picture made bigger
    // (1.21) where each column and each row reads from, worked out once each (the same numbers as per pixel)
    let place = |p: f64, c: f64, o: usize, n: usize| -> (usize, usize, f64) {
        if n == 0 { return (0, 0, 0.0); }
        let u = ((c + (p - c) / zoom) - o as f64 - 0.5).clamp(0.0, (n - 1) as f64);
        let a = u.floor() as usize;
        (a, (a + 1).min(n - 1), u - a as f64)
    };
    let xs: Vec<(usize, usize, f64)> = (0..bw).map(|x| place((bx0 + x) as f64 + 0.5, cx, sx0, sw)).collect();
    let xs = &xs;
    par_rows(&mut acc[by0 * w..by1 * w], w, |y, arow| {
        let (ya, yb, fy) = place((by0 + y) as f64 + 0.5, cy, sy0, sh);
        for x in 0..bw {
            let k = cov[y * bw + x] * alpha;
            if k <= 0.0 { continue; }
            let s = if sw == 0 || sh == 0 { [0.0; 3] } else {
                let (xa, xb, fx) = xs[x];
                let p = |x: usize, y: usize| snap[y * sw + x];
                let (a, b, c, d) = (p(xa, ya), p(xb, ya), p(xa, yb), p(xb, yb));
                let mut o = [0.0; 3];
                for i in 0..3 { o[i] = (a[i] * (1.0 - fx) + b[i] * fx) * (1.0 - fy) + (c[i] * (1.0 - fx) + d[i] * fx) * fy; }
                o
            };
            let o = &mut arow[bx0 + x];
            for c in 0..3 { let black = o[c] * (1.0 - k); o[c] = s[c] * k + black * (1.0 - k); }
        }
    });
    LENS_ROOM.with(|r| *r.borrow_mut() = (cov, snap));
}

thread_local! {
    /// The lens's working room (its cover, the picture under it), kept for the next frame on this thread.
    static LENS_ROOM: std::cell::RefCell<(Vec<f64>, Vec<[f64; 3]>)> = const { std::cell::RefCell::new((Vec::new(), Vec::new())) };
}

/// A call-out's dimming (1.21): black at opacity alpha laid over everything outside the outline (the canvas's evenodd
/// fill of the frame with the outline cut out), the outline's edge smooth. The editor used to paint this as a whole
/// frame's picture (~35 MB a frame at 4K) for the core to lay over.
fn dim_outside(acc: &mut [[f64; 3]], w: usize, h: usize, alpha: f64, pts: &[(f64, f64)]) {
    if alpha <= 0.0 || w == 0 || h == 0 { return; }
    let (mut x0, mut x1, mut y0, mut y1) = (f64::MAX, f64::MIN, f64::MAX, f64::MIN);
    for &(x, y) in pts { x0 = x0.min(x); x1 = x1.max(x); y0 = y0.min(y); y1 = y1.max(y); }
    let (cx0, cx1) = ((x0 - 1.5).ceil().max(0.0) as usize, ((x1 + 0.5).floor() + 1.0).clamp(0.0, w as f64) as usize);
    par_rows(acc, w, |y, row| {
        let near_y = (y as f64 + 0.5) >= y0 - 1.0 && (y as f64 + 0.5) <= y1 + 1.0;
        if !near_y || cx1 <= cx0 { for px in row.iter_mut() { for c in px.iter_mut() { *c *= 1.0 - alpha; } } return; }
        let mut covs = vec![0.0f64; cx1 - cx0];
        crate::ink::poly_cov_row(pts, y as f64 + 0.5, cx0, cx1, &mut covs);
        for (x, px) in row.iter_mut().enumerate() {
            let cov = if x >= cx0 && x < cx1 { covs[x - cx0] } else { 0.0 };
            let k = 1.0 - alpha * (1.0 - cov);
            for c in px.iter_mut() { *c *= k; }
        }
    });
}

/// blur_outside, its blur worked out on a copy f× smaller (each f×f block averaged), read back bilinearly.
fn blur_outside_small(acc: &mut [[f64; 3]], w: usize, h: usize, sigma: f64, alpha: f64, pts: &[(f64, f64)], f: usize) {
    let (lw, lh) = (w.div_ceil(f), h.div_ceil(f));
    let mut a = vec![[0.0f32; 3]; lw * lh];
    {
        let src = &*acc;
        par_rows(&mut a, lw, |ly, row| {
            let (y0, y1) = (ly * f, ((ly + 1) * f).min(h));
            for (lx, o) in row.iter_mut().enumerate() {
                let (x0, x1) = (lx * f, ((lx + 1) * f).min(w));
                let mut s = [0.0f64; 3];
                for y in y0..y1 { for p in &src[y * w + x0..y * w + x1] { for c in 0..3 { s[c] += p[c]; } } }
                let n = ((y1 - y0) * (x1 - x0)) as f64;
                *o = [(s[0] / n) as f32, (s[1] / n) as f32, (s[2] / n) as f32];
            }
        });
    }
    // the averaging and the read-back soften a little themselves (a box f wide, a tent 2f wide): that much less blur
    let ff = f as f64;
    let s2 = (sigma * sigma - (ff * ff - 1.0) / 12.0 - ff * ff / 6.0).max(sigma * sigma / 4.0);
    let bx = boxes(s2.sqrt() / ff);
    let mut b = vec![[0.0f32; 3]; lw * lh];
    for &d in &bx { box_rows(&a, &mut b, lw, d); std::mem::swap(&mut a, &mut b); }
    for &d in &bx { box_cols(&a, &mut b, lw, lh, d); std::mem::swap(&mut a, &mut b); }
    drop(b);
    let blurred = a;
    let (wx, wy) = (edge_weights(lw, &bx), edge_weights(lh, &bx));
    // where each full-size pixel reads from on the small copy: the two places either side and how far between
    let at = |i: usize, n: usize| -> (usize, usize, f32) {
        let u = ((i as f64 + 0.5) / f as f64 - 0.5).clamp(0.0, (n - 1) as f64);
        let u0 = u.floor() as usize;
        (u0, (u0 + 1).min(n - 1), (u - u0 as f64) as f32)
    };
    let cols: Vec<(usize, usize, f32)> = (0..w).map(|x| at(x, lw)).collect();
    let (mut x0, mut x1, mut y0, mut y1) = (f64::MAX, f64::MIN, f64::MAX, f64::MIN);
    for &(x, y) in pts { x0 = x0.min(x); x1 = x1.max(x); y0 = y0.min(y); y1 = y1.max(y); }
    let (cx0, cx1) = ((x0 - 1.5).ceil().max(0.0) as usize, ((x1 + 0.5).floor() + 1.0).clamp(0.0, w as f64) as usize);
    let al = alpha;
    par_rows(acc, w, |y, row| {
        let near_y = (y as f64 + 0.5) >= y0 - 1.0 && (y as f64 + 0.5) <= y1 + 1.0;
        let mut covs = vec![0.0f64; if near_y && cx1 > cx0 { cx1 - cx0 } else { 0 }];
        if !covs.is_empty() { crate::ink::poly_cov_row(pts, y as f64 + 0.5, cx0, cx1, &mut covs); }
        let (v0, v1, fy) = at(y, lh);
        let wyv = wy[v0] * (1.0 - fy) + wy[v1] * fy;
        let (r0, r1) = (&blurred[v0 * lw..(v0 + 1) * lw], &blurred[v1 * lw..(v1 + 1) * lw]);
        for (x, px) in row.iter_mut().enumerate() {
            let cov = if near_y && (x as f64 + 0.5) >= x0 - 1.0 && (x as f64 + 0.5) <= x1 + 1.0 {
                if x >= cx0 && x < cx1 { covs[x - cx0] } else { (0.5 - crate::ink::poly_dist(pts, x as f64 + 0.5, y as f64 + 0.5)).clamp(0.0, 1.0) }
            } else { 0.0 };
            if cov >= 1.0 { continue; }
            let (u0, u1, fx) = cols[x];
            let mut q = [0.0f32; 3];
            for c in 0..3 { q[c] = (r0[u0][c] * (1.0 - fx) + r0[u1][c] * fx) * (1.0 - fy) + (r1[u0][c] * (1.0 - fx) + r1[u1][c] * fx) * fy; }
            let wxv = wx[u0] * (1.0 - fx) + wx[u1] * fx;
            let keep = 1.0 - (wxv * wyv * alpha as f32) as f64;
            for c in 0..3 {
                let o = q[c] as f64 * al + px[c] * keep;
                px[c] = px[c] * cov + o * (1.0 - cov);
            }
        }
    });
}

/// Box widths for three box blurs that together make a Gaussian of `sigma` (as the canvas's own blur does it).
fn boxes(sigma: f64) -> [usize; 3] {
    let wi = (12.0 * sigma * sigma / 3.0 + 1.0).sqrt().floor() as i64;
    let wl = if wi % 2 == 0 { wi - 1 } else { wi }.max(1);
    let wu = wl + 2;
    let m = ((12.0 * sigma * sigma - 3.0 * (wl * wl) as f64 - 12.0 * wl as f64 - 9.0) / (-4.0 * wl as f64 - 4.0)).round() as i64;
    let mut out = [0usize; 3];
    for (i, o) in out.iter_mut().enumerate() { *o = (if (i as i64) < m { wl } else { wu }) as usize; }
    out
}
/// One box blur along each row (width d, odd), nothing beyond the edges (it counts as transparent).
fn box_rows(src: &[[f32; 3]], dst: &mut [[f32; 3]], w: usize, d: usize) {
    let r = d / 2;
    let k = 1.0 / d as f32;
    par_rows(dst, w, |y, out| {
        let row = &src[y * w..(y + 1) * w];
        let mut s = [0.0f32; 3];
        for p in row.iter().take(r.min(w.saturating_sub(1)) + 1) { for c in 0..3 { s[c] += p[c]; } }
        for x in 0..w {
            out[x] = [s[0] * k, s[1] * k, s[2] * k];
            if let Some(p) = row.get(x + r + 1) { for c in 0..3 { s[c] += p[c]; } }
            if x >= r { let p = row[x - r]; for c in 0..3 { s[c] -= p[c]; } }
        }
    });
}
/// How much of the picture the three boxes see at each of n places along a line (1 away from the ends).
fn edge_weights(n: usize, bx: &[usize; 3]) -> Vec<f32> {
    let mut a = vec![1.0f32; n];
    for &d in bx {
        let r = d / 2;
        let mut b = vec![0.0f32; n];
        let mut s: f32 = a.iter().take(r.min(n.saturating_sub(1)) + 1).sum();
        for x in 0..n {
            b[x] = s / d as f32;
            if let Some(v) = a.get(x + r + 1) { s += v; }
            if x >= r { s -= a[x - r]; }
        }
        a = b;
    }
    a
}
/// box_rows down each column (of a w × h picture): for every column the same sums in the same order as box_rows
/// along that column turned into a row; bands of columns over the cores, each going down its rows together.
fn box_cols(src: &[[f32; 3]], dst: &mut [[f32; 3]], w: usize, h: usize, d: usize) {
    if w == 0 || h == 0 { return; }
    let r = d / 2;
    let k = 1.0 / d as f32;
    struct Out(*mut [f32; 3]);
    unsafe impl Send for Out {}
    unsafe impl Sync for Out {}
    let out = Out(dst.as_mut_ptr());
    let n = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(1).min(16).min(w).max(1);
    let per = w.div_ceil(n);
    std::thread::scope(|sc| {
        for band in 0..n {
            let (x0, x1) = (band * per, ((band + 1) * per).min(w));
            if x0 >= x1 { continue; }
            let out = &out;
            sc.spawn(move || {
                let bw = x1 - x0;
                let mut s = vec![[0.0f32; 3]; bw];
                for y in 0..(r.min(h.saturating_sub(1)) + 1) {
                    let row = &src[y * w + x0..y * w + x1];
                    for (acc, p) in s.iter_mut().zip(row) { for c in 0..3 { acc[c] += p[c]; } }
                }
                for y in 0..h {
                    // each band writes only its own columns
                    let o = unsafe { std::slice::from_raw_parts_mut(out.0.add(y * w + x0), bw) };
                    for (q, acc) in o.iter_mut().zip(&s) { *q = [acc[0] * k, acc[1] * k, acc[2] * k]; }
                    if y + r + 1 < h { let row = &src[(y + r + 1) * w + x0..(y + r + 1) * w + x1]; for (acc, p) in s.iter_mut().zip(row) { for c in 0..3 { acc[c] += p[c]; } } }
                    if y >= r { let row = &src[(y - r) * w + x0..(y - r) * w + x1]; for (acc, p) in s.iter_mut().zip(row) { for c in 0..3 { acc[c] -= p[c]; } } }
                }
            });
        }
    });
}
#[allow(dead_code)]
fn transpose(src: &[[f32; 3]], w: usize, h: usize) -> Vec<[f32; 3]> {
    let mut t = vec![[0.0; 3]; w * h];
    par_rows(&mut t, h, |x, col| { for y in 0..h { col[y] = src[y * w + x]; } });
    t
}

/// A call-out that blurs what's round it: the frame blurred (the edges fading as the canvas's blur does, over the
/// frame itself), at opacity alpha, everywhere outside the outline.
fn blur_outside(acc: &mut [[f64; 3]], w: usize, h: usize, sigma: f64, alpha: f64, pts: &[(f64, f64)]) {
    if sigma < 0.05 || alpha <= 0.0 || w == 0 || h == 0 { return; }
    // (1.21) a wide blur (8 px and up) worked out on a copy 2–4× smaller and read back smoothly: the same softness, a
    // fraction of the sums (a 4K frame's blur was ~0.25 s). Below 8 px it's done at full size as before.
    let f = if sigma >= 8.0 { ((sigma / 4.0).floor() as usize).clamp(2, 4) } else { 1 };
    if f > 1 && w >= f * 4 && h >= f * 4 { return blur_outside_small(acc, w, h, sigma, alpha, pts, f); }
    let bx = boxes(sigma);
    let mut a: Vec<[f32; 3]> = acc.iter().map(|p| [p[0] as f32, p[1] as f32, p[2] as f32]).collect();
    let mut b = vec![[0.0; 3]; w * h];
    for &d in &bx { box_rows(&a, &mut b, w, d); std::mem::swap(&mut a, &mut b); }
    // (1.16) down the columns where they are (the same sums, in the same order, as turning the picture and going
    // along its rows, without turning it twice)
    for &d in &bx { box_cols(&a, &mut b, w, h, d); std::mem::swap(&mut a, &mut b); }
    drop(b);
    let blurred = a;
    // how much of the frame the blur saw at each pixel (less by the edges): it's the same along each row and column
    let (wx, wy) = (edge_weights(w, &bx), edge_weights(h, &bx));
    // the outline's box: the focus area is only ever inside it
    let (mut x0, mut x1, mut y0, mut y1) = (f64::MAX, f64::MIN, f64::MAX, f64::MIN);
    for &(x, y) in pts { x0 = x0.min(x); x1 = x1.max(x); y0 = y0.min(y); y1 = y1.max(y); }
    let (a32, al) = (alpha as f32, alpha);
    // the outline's columns (the focus area is only ever inside them), worked out a row at a time (1.16)
    let (cx0, cx1) = ((x0 - 1.5).ceil().max(0.0) as usize, ((x1 + 0.5).floor() + 1.0).clamp(0.0, w as f64) as usize);
    par_rows(acc, w, |y, row| {
        let near_y = (y as f64 + 0.5) >= y0 - 1.0 && (y as f64 + 0.5) <= y1 + 1.0;
        let mut covs = vec![0.0f64; if near_y && cx1 > cx0 { cx1 - cx0 } else { 0 }];
        if !covs.is_empty() { crate::ink::poly_cov_row(pts, y as f64 + 0.5, cx0, cx1, &mut covs); }
        for (x, px) in row.iter_mut().enumerate() {
            let cov = if near_y && (x as f64 + 0.5) >= x0 - 1.0 && (x as f64 + 0.5) <= x1 + 1.0 {
                if x >= cx0 && x < cx1 { covs[x - cx0] } else { (0.5 - crate::ink::poly_dist(pts, x as f64 + 0.5, y as f64 + 0.5)).clamp(0.0, 1.0) }
            } else { 0.0 };
            if cov >= 1.0 { continue; }
            let q = blurred[y * w + x];
            let keep = 1.0 - (wx[x] * wy[y] * a32) as f64;
            for c in 0..3 {
                let o = q[c] as f64 * al + px[c] * keep;
                px[c] = px[c] * cov + o * (1.0 - cov);
            }
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pictures_laid_over_and_repeated() {
        let mut data = vec![];
        data.extend(1u32.to_le_bytes()); data.push(0);
        for v in [1u32, 1, 2, 1] { data.extend(v.to_le_bytes()); }
        data.extend([255, 0, 0, 255, 0, 0, 255, 128]);
        data.extend(u32::MAX.to_le_bytes());
        let mut r = std::io::Cursor::new(data);
        let none = std::sync::Arc::new(vec![]);
        let a = read(&mut r, 4, 4, &none).unwrap();
        let b = read(&mut r, 4, 4, &a).unwrap();
        assert!(std::sync::Arc::ptr_eq(&a, &b), "the same steps again");
        let mut acc = vec![[100.0; 3]; 16];
        apply(&mut acc, 4, 4, &b);
        assert_eq!(acc[5], [255.0, 0.0, 0.0]);
        assert!((acc[6][2] - (255.0 * 128.0 / 255.0 + 100.0 * (1.0 - 128.0 / 255.0))).abs() < 1e-9);
        assert_eq!(acc[0], [100.0; 3]);
    }
    #[test]
    fn a_blur_softens_outside_only() {
        // a sharp edge down the middle; a blur outside a box on the right
        let (w, h) = (60, 20);
        let mut acc: Vec<[f64; 3]> = (0..w * h).map(|i| if i % w < 20 { [0.0; 3] } else { [200.0; 3] }).collect();
        blur_outside(&mut acc, w, h, 3.0, 1.0, &[(40.0, 0.0), (60.0, 0.0), (60.0, 20.0), (40.0, 20.0)]);
        // by the edge (outside the box): softened both sides
        let (l, r) = (acc[10 * w + 19][0], acc[10 * w + 20][0]);
        assert!(l > 20.0 && l < 100.0 && r > 100.0 && r < 190.0, "{l} {r}");
        // far from the edge: as it was; inside the box: untouched
        assert!((acc[10 * w + 5][0]).abs() < 1.0);
        assert_eq!(acc[10 * w + 50], [200.0; 3]);
        // read back from the stream
        let mut data = vec![]; data.extend(1u32.to_le_bytes()); data.push(2);
        for v in [3.0f64, 0.5] { data.extend(v.to_le_bytes()); }
        data.extend(3u32.to_le_bytes()); for v in [0.0f64, 0.0, 5.0, 0.0, 0.0, 5.0] { data.extend(v.to_le_bytes()); }
        let s = read(&mut std::io::Cursor::new(data), 10, 10, &std::sync::Arc::new(vec![])).unwrap();
        assert!(matches!(s[0], Step::Blur { sigma, alpha, .. } if sigma == 3.0 && alpha == 0.5));
    }
    #[test]
    fn a_dim_darkens_outside_only() {
        // (1.21) black at .75 outside a box; read from the stream as the editor writes it (kind 4)
        let mut data = vec![]; data.extend(1u32.to_le_bytes()); data.push(4);
        data.extend(0.75f64.to_le_bytes());
        data.extend(4u32.to_le_bytes()); for v in [2.0f64, 1.0, 6.0, 1.0, 6.0, 4.0, 2.0, 4.0] { data.extend(v.to_le_bytes()); }
        let s = read(&mut std::io::Cursor::new(data), 8, 6, &std::sync::Arc::new(vec![])).unwrap();
        let mut acc = vec![[200.0; 3]; 48];
        apply(&mut acc, 8, 6, &s);
        assert_eq!(acc[2 * 8 + 3], [200.0; 3], "inside: as it was");
        assert_eq!(acc[0], [50.0; 3], "outside: a quarter left");
        assert_eq!(acc[5 * 8 + 7], [50.0; 3]);
        // an alpha out of range is refused
        let mut bad = vec![]; bad.extend(1u32.to_le_bytes()); bad.push(4); bad.extend(1.5f64.to_le_bytes());
        bad.extend(3u32.to_le_bytes()); for v in [0.0f64, 0.0, 1.0, 0.0, 0.0, 1.0] { bad.extend(v.to_le_bytes()); }
        assert!(read(&mut std::io::Cursor::new(bad), 8, 6, &std::sync::Arc::new(vec![])).is_err());
    }
    #[test]
    fn marked_steps_go_in_their_slot() {
        // a picture over everything, then a mark for slot 0 and a picture there, then a mark back to the top
        let mut data = vec![]; data.extend(4u32.to_le_bytes());
        data.push(0); for v in [0u32, 0, 1, 1] { data.extend(v.to_le_bytes()); } data.extend([255, 0, 0, 255]);
        data.push(3); data.extend(0u32.to_le_bytes());
        data.push(0); for v in [1u32, 0, 1, 1] { data.extend(v.to_le_bytes()); } data.extend([0, 255, 0, 255]);
        data.push(3); data.extend(u32::MAX.to_le_bytes());
        let s = read(&mut std::io::Cursor::new(data), 2, 1, &std::sync::Arc::new(vec![])).unwrap();
        let mut acc = vec![[0.0; 3]; 2];
        apply_group(&mut acc, 2, 1, &s, Some(0));
        assert_eq!(acc, vec![[0.0; 3], [0.0, 255.0, 0.0]], "only the slot's");
        apply_group(&mut acc, 2, 1, &s, None);
        assert_eq!(acc[0], [255.0, 0.0, 0.0], "then the top's");
        // and in a frame: the slot drawn where its layer is, under a fill laid over it at half
        let layers = vec![crate::frame::slot_layer(0), crate::frame::fill_layer([0, 0, 0], 0.5)];
        let px = crate::frame::draw_then(2, 1, [0, 0, 255], &[], &layers, |g, acc| apply_group(acc, 2, 1, &s, g));
        assert_eq!(&px[4..8], &[0, 128, 0, 255], "green in its slot (over the blue), halved by the fill over it");
        assert_eq!(&px[0..4], &[255, 0, 0, 255], "red over everything");
    }
    #[test]
    fn a_lens_shows_the_middle_bigger() {
        // a left half dark, right half light; a lens at the middle, twice as big, on a square outline
        let (w, h) = (40, 20);
        let mut acc: Vec<[f64; 3]> = (0..w * h).map(|i| if i % w < 20 { [0.0; 3] } else { [200.0; 3] }).collect();
        lens(&mut acc, w, h, 20.0, 10.0, 2.0, 0.0, 1.0, &[(10.0, 2.0), (30.0, 2.0), (30.0, 18.0), (10.0, 18.0)]);
        // 6 px right of the middle inside the lens shows what was 3 px right of it: light; 6 px left: dark
        assert_eq!(acc[10 * w + 26], [200.0; 3]);
        assert_eq!(acc[10 * w + 13], [0.0; 3]);
        // outside the lens: as it was
        assert_eq!(acc[10 * w + 5], [0.0; 3]);
        assert_eq!(acc[10 * w + 35], [200.0; 3]);
    }
}
#[cfg(test)]
mod bench {
    #[test]
    #[ignore]
    fn blur_1080p_speed() {
        let (w, h) = (1920, 1080);
        let mut acc: Vec<[f64; 3]> = (0..w * h).map(|i| [(i % 251) as f64, 100.0, 50.0]).collect();
        let t = std::time::Instant::now();
        for _ in 0..10 { super::blur_outside(&mut acc, w, h, 20.0, 1.0, &[(600.0, 300.0), (1200.0, 300.0), (1200.0, 700.0), (600.0, 700.0)]); }
        eprintln!("blur 1080p: {:.1} ms a frame", t.elapsed().as_secs_f64() * 100.0);
        let (w, h) = (3274usize, 2160usize);
        let mut acc: Vec<[f64; 3]> = (0..w * h).map(|i| [(i % 251) as f64, 100.0, 50.0]).collect();
        let t = std::time::Instant::now();
        for _ in 0..3 { super::blur_outside(&mut acc, w, h, 2.0 * 3274.0 / 1920.0, 1.0, &[(1000.0, 600.0), (3274.0, 600.0), (3274.0, 2160.0), (1000.0, 2160.0)]); }
        eprintln!("blur 4K: {:.1} ms a frame", t.elapsed().as_secs_f64() * 1000.0 / 3.0);
    }
}

#[cfg(test)]
mod lens_same {
    use crate::frame::par_rows;
    // the magnifier as it was before 1.16 (one core, every sum done), to check the quicker one against
    #[allow(clippy::too_many_arguments)]
    pub fn lens_before(acc: &mut [[f64; 3]], w: usize, h: usize, cx: f64, cy: f64, zoom: f64, blur: f64, alpha: f64, pts: &[(f64, f64)]) {
        let (mut x0, mut x1, mut y0, mut y1) = (f64::MAX, f64::MIN, f64::MAX, f64::MIN);
        for &(x, y) in pts { x0 = x0.min(x); x1 = x1.max(x); y0 = y0.min(y); y1 = y1.max(y); }
        let sigma = (blur / 2.0).max(0.01);
        let pad = if blur > 0.0 { (sigma * 3.0).ceil() + 2.0 } else { 1.0 };
        let cl = |v: f64, n: usize| v.max(0.0).min(n as f64) as usize;
        let (bx0, bx1, by0, by1) = (cl((x0 - pad).floor(), w), cl((x1 + pad).ceil(), w), cl((y0 - pad).floor(), h), cl((y1 + pad).ceil(), h));
        if bx1 <= bx0 || by1 <= by0 { return; }
        let (bw, bh) = (bx1 - bx0, by1 - by0);
        // how much of each pixel the outline covers
        let mut cov = vec![0f64; bw * bh];
        par_rows(&mut cov, bw, |j, row| {
            for (i, v) in row.iter_mut().enumerate() {
                *v = (0.5 - crate::ink::poly_dist(pts, (bx0 + i) as f64 + 0.5, (by0 + j) as f64 + 0.5)).clamp(0.0, 1.0);
            }
        });
        // what's under its middle, taken before anything of the lens is drawn (only the part it shows)
        let (sx0, sx1) = (cl((cx + (x0 - cx) / zoom - 2.0).floor(), w), cl((cx + (x1 - cx) / zoom + 2.0).ceil(), w));
        let (sy0, sy1) = (cl((cy + (y0 - cy) / zoom - 2.0).floor(), h), cl((cy + (y1 - cy) / zoom + 2.0).ceil(), h));
        let sw = sx1.saturating_sub(sx0);
        let snap: Vec<[f64; 3]> = (sy0..sy1).flat_map(|y| acc[y * w + sx0..y * w + sx1].iter().copied()).collect();
        let sh = sy1.saturating_sub(sy0);
        // the shadow: the outline's cover, softened, darkening what's round it
        if blur > 0.0 {
            let r = (sigma * 3.0).ceil() as i64;
            let k: Vec<f64> = (-r..=r).map(|i| (-(i * i) as f64 / (2.0 * sigma * sigma)).exp()).collect();
            let ks: f64 = k.iter().sum();
            let mut t = vec![0f64; bw * bh];
            for y in 0..bh { for x in 0..bw {
                let mut s = 0.0;
                for (j, kv) in k.iter().enumerate() { let xx = x as i64 + j as i64 - r; if xx >= 0 && (xx as usize) < bw { s += cov[y * bw + xx as usize] * kv; } }
                t[y * bw + x] = s / ks;
            } }
            for y in 0..bh { for x in 0..bw {
                let mut s = 0.0;
                for (j, kv) in k.iter().enumerate() { let yy = y as i64 + j as i64 - r; if yy >= 0 && (yy as usize) < bh { s += t[yy as usize * bw + x] * kv; } }
                let a = (s / ks) * 0.5 * alpha;
                let o = &mut acc[(by0 + y) * w + bx0 + x];
                for c in 0..3 { o[c] *= 1.0 - a; }
            } }
        }
        // the black under it, then the picture made bigger
        let sample = |u: f64, v: f64| -> [f64; 3] {
            if sw == 0 || sh == 0 { return [0.0; 3]; }
            let (u, v) = ((u - sx0 as f64 - 0.5).clamp(0.0, (sw - 1) as f64), (v - sy0 as f64 - 0.5).clamp(0.0, (sh - 1) as f64));
            let (xa, ya) = (u.floor() as usize, v.floor() as usize);
            let (xb, yb) = ((xa + 1).min(sw - 1), (ya + 1).min(sh - 1));
            let (fx, fy) = (u - xa as f64, v - ya as f64);
            let p = |x: usize, y: usize| snap[y * sw + x];
            let (a, b, c, d) = (p(xa, ya), p(xb, ya), p(xa, yb), p(xb, yb));
            let mut o = [0.0; 3];
            for i in 0..3 { o[i] = (a[i] * (1.0 - fx) + b[i] * fx) * (1.0 - fy) + (c[i] * (1.0 - fx) + d[i] * fx) * fy; }
            o
        };
        for y in 0..bh { for x in 0..bw {
            let k = cov[y * bw + x] * alpha;
            if k <= 0.0 { continue; }
            let (px, py) = ((bx0 + x) as f64 + 0.5, (by0 + y) as f64 + 0.5);
            let s = sample(cx + (px - cx) / zoom, cy + (py - cy) / zoom);
            let o = &mut acc[(by0 + y) * w + bx0 + x];
            for c in 0..3 { let black = o[c] * (1.0 - k); o[c] = s[c] * k + black * (1.0 - k); }
        } }
    }
    
    
    #[test]
    fn the_quicker_lens_draws_nearly_the_same() {
        let (w, h) = (331usize, 197usize);
        for (k, (cx, cy, zoom, blur, alpha, pts)) in [
            (160.0, 100.0, 1.55, 51.0, 1.0, vec![(20.5, 15.0), (300.0, 15.0), (300.0, 180.0), (20.5, 180.0)]),
            (90.0, 60.0, 2.2, 13.7, 0.7, vec![(40.0, 30.0), (150.0, 22.0), (170.0, 120.0), (60.0, 140.0)]),
            (10.0, 10.0, 1.8, 0.0, 1.0, vec![(-20.0, -10.0), (60.0, -10.0), (60.0, 50.0), (-20.0, 50.0)]),
            (300.0, 190.0, 1.3, 30.0, 0.4, vec![(250.0, 150.0), (340.0, 150.0), (340.0, 210.0), (250.0, 210.0)]),
        ].into_iter().enumerate() {
            let base: Vec<[f64; 3]> = (0..w * h).map(|i| [(i * 37 % 256) as f64, (i * 11 % 256) as f64 * 0.5, ((i / w) * 3 % 256) as f64]).collect();
            let (mut a, mut b) = (base.clone(), base);
            super::lens(&mut a, w, h, cx, cy, zoom, blur, alpha, &pts);
            lens_before(&mut b, w, h, cx, cy, zoom, blur, alpha, &pts);
            // (1.21) its shadow is three boxes on a smaller copy now, not the Gaussian sums: within a few levels of it (a soft shadow at half strength)
            let worst = a.iter().zip(&b).flat_map(|(p, q)| p.iter().zip(q).map(|(x, y)| (x - y).abs())).fold(0.0, f64::max);
            assert!(worst <= 5.0, "case {k} differs by {worst:.2}");
            if blur == 0.0 { assert!(a.iter().zip(&b).all(|(p, q)| p.iter().zip(q).all(|(x, y)| x.to_bits() == y.to_bits())), "case {k} (no shadow) differs"); }
        }
    }
    #[test]
    #[ignore]
    fn lens_4k_speed() {
        let (w, h) = (3274usize, 2160usize);
        let mut acc: Vec<[f64; 3]> = (0..w * h).map(|i| [(i % 251) as f64, 100.0, 50.0]).collect();
        let pts = vec![(-200.0, 300.0), (3400.0, 300.0), (3400.0, 2300.0), (-200.0, 2300.0)];
        let t = std::time::Instant::now();
        super::lens(&mut acc, w, h, 2793.0, 1527.0, 1.55, 51.0, 1.0, &pts);
        eprintln!("lens 4K now: {:.0} ms", t.elapsed().as_secs_f64() * 1000.0);
        let t = std::time::Instant::now();
        lens_before(&mut acc, w, h, 2793.0, 1527.0, 1.55, 51.0, 1.0, &pts);
        eprintln!("lens 4K before: {:.0} ms", t.elapsed().as_secs_f64() * 1000.0);
    }
}

#[cfg(test)]
mod cols_same {
    #[test]
    fn down_the_columns_is_turning_and_going_along_the_rows() {
        for (w, h, d) in [(37usize, 23usize, 5usize), (64, 9, 7), (5, 40, 3), (300, 200, 11), (8, 8, 21)] {
            let src: Vec<[f32; 3]> = (0..w * h).map(|i| [(i * 37 % 256) as f32 * 0.7, (i * 11 % 97) as f32, ((i / w) * 3 % 256) as f32 + 0.25]).collect();
            let mut a = vec![[0.0f32; 3]; w * h];
            super::box_cols(&src, &mut a, w, h, d);
            let t = super::transpose(&src, w, h);
            let mut tb = vec![[0.0f32; 3]; w * h];
            super::box_rows(&t, &mut tb, h, d);
            let b = super::transpose(&tb, h, w);
            assert!(a.iter().zip(&b).all(|(p, q)| p.iter().zip(q).all(|(x, y)| x.to_bits() == y.to_bits())), "{w}x{h} d {d} differs");
        }
    }
}

#[cfg(test)]
mod blur_same {
    use crate::frame::par_rows;
    use super::{boxes, box_rows, transpose, edge_weights};
    pub fn blur_outside_before(acc: &mut [[f64; 3]], w: usize, h: usize, sigma: f64, alpha: f64, pts: &[(f64, f64)]) {
        if sigma < 0.05 || alpha <= 0.0 || w == 0 || h == 0 { return; }
        let bx = boxes(sigma);
        let mut a: Vec<[f32; 3]> = acc.iter().map(|p| [p[0] as f32, p[1] as f32, p[2] as f32]).collect();
        let mut b = vec![[0.0; 3]; w * h];
        for &d in &bx { box_rows(&a, &mut b, w, d); std::mem::swap(&mut a, &mut b); }
        let mut t = transpose(&a, w, h);
        let mut tb = vec![[0.0; 3]; w * h];
        for &d in &bx { box_rows(&t, &mut tb, h, d); std::mem::swap(&mut t, &mut tb); }
        drop(tb);
        let blurred = transpose(&t, h, w);
        // how much of the frame the blur saw at each pixel (less by the edges): it's the same along each row and column
        let (wx, wy) = (edge_weights(w, &bx), edge_weights(h, &bx));
        // the outline's box: the focus area is only ever inside it
        let (mut x0, mut x1, mut y0, mut y1) = (f64::MAX, f64::MIN, f64::MAX, f64::MIN);
        for &(x, y) in pts { x0 = x0.min(x); x1 = x1.max(x); y0 = y0.min(y); y1 = y1.max(y); }
        let (a32, al) = (alpha as f32, alpha);
        par_rows(acc, w, |y, row| {
            let near_y = (y as f64 + 0.5) >= y0 - 1.0 && (y as f64 + 0.5) <= y1 + 1.0;
            for (x, px) in row.iter_mut().enumerate() {
                let cov = if near_y && (x as f64 + 0.5) >= x0 - 1.0 && (x as f64 + 0.5) <= x1 + 1.0 {
                    (0.5 - crate::ink::poly_dist(pts, x as f64 + 0.5, y as f64 + 0.5)).clamp(0.0, 1.0)
                } else { 0.0 };
                if cov >= 1.0 { continue; }
                let q = blurred[y * w + x];
                let keep = 1.0 - (wx[x] * wy[y] * a32) as f64;
                for c in 0..3 {
                    let o = q[c] as f64 * al + px[c] * keep;
                    px[c] = px[c] * cov + o * (1.0 - cov);
                }
            }
        });
    }
    
    #[test]
    fn the_quicker_blur_draws_the_same_to_the_bit() {
        let (w, h) = (403usize, 251usize);
        let round = |cx: f64, cy: f64, rw: f64, rh: f64, r: f64| -> Vec<(f64, f64)> {
            let mut v = vec![];
            for (qx, qy, a0) in [(cx + rw - r, cy - rh + r, -90.0f64), (cx + rw - r, cy + rh - r, 0.0), (cx - rw + r, cy + rh - r, 90.0), (cx - rw + r, cy - rh + r, 180.0)] {
                for k in 0..=8 { let a = (a0 + k as f64 * 90.0 / 8.0).to_radians(); v.push((qx + r * a.cos(), qy + r * a.sin())); }
            }
            v
        };
        for (k, (sigma, alpha, pts)) in [(3.4, 1.0, round(200.0, 130.0, 150.0, 90.0, 20.0)), (7.0, 0.6, round(60.0, 40.0, 90.0, 70.0, 5.0)),
            (1.2, 1.0, vec![(10.0, 10.0), (390.0, 15.0), (380.0, 240.0), (12.0, 230.0)]), (5.0, 1.0, round(380.0, 230.0, 60.0, 50.0, 30.0))].into_iter().enumerate() {
            let base: Vec<[f64; 3]> = (0..w * h).map(|i| [(i * 37 % 256) as f64, (i * 11 % 256) as f64 * 0.5, ((i / w) * 3 % 256) as f64]).collect();
            let (mut a, mut b) = (base.clone(), base);
            super::blur_outside(&mut a, w, h, sigma, alpha, &pts);
            blur_outside_before(&mut b, w, h, sigma, alpha, &pts);
            assert!(a.iter().zip(&b).all(|(p, q)| p.iter().zip(q).all(|(x, y)| x.to_bits() == y.to_bits())), "case {k} differs");
        }
    }
    #[test]
    fn a_wide_blur_on_a_smaller_copy_looks_the_same() {
        // (1.21) 8 px and up: worked out 2–4× smaller. A smooth picture (as a screen mostly is) with a few hard edges
        let (w, h) = (640usize, 400usize);
        let base: Vec<[f64; 3]> = (0..w * h).map(|i| { let (x, y) = (i % w, i / w);
            [((x as f64 / 9.0).sin() * 90.0 + 120.0), if (x / 80 + y / 60) % 2 == 0 { 40.0 } else { 210.0 }, (y as f64 * 0.6) % 255.0] }).collect();
        let pts = vec![(200.0, 120.0), (460.0, 120.0), (460.0, 300.0), (200.0, 300.0)];
        for sigma in [8.0, 13.0, 30.0] {
            let (mut a, mut b) = (base.clone(), base.clone());
            super::blur_outside(&mut a, w, h, sigma, 1.0, &pts);
            blur_outside_before(&mut b, w, h, sigma, 1.0, &pts);
            let d: Vec<f64> = a.iter().zip(&b).flat_map(|(p, q)| p.iter().zip(q).map(|(x, y)| (x - y).abs())).collect();
            let (worst, mean) = (d.iter().cloned().fold(0.0, f64::max), d.iter().sum::<f64>() / d.len() as f64);
            assert!(mean < 1.0 && worst < 12.0, "sigma {sigma}: mean {mean:.2} worst {worst:.2}");
            // inside the box: untouched
            assert_eq!(a[200 * w + 330], base[200 * w + 330]);
        }
    }
}
