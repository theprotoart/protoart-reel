//! Drawing a frame (picture export, step 5): the layers lib/frameplan.js works out (each a picture placed, scaled,
//! cropped, turned and faded on the canvas) drawn over the background, bottom first, the way the browser's canvas
//! draws them: source-over, smooth edges, and a picture made smaller averaged over each pixel's footprint rather
//! than sampled at one point (no shimmer on a scaled-down screen recording). Pixels are RGBA, 8 bits, the canvas
//! opaque.

pub struct Picture { pub w: usize, pub h: usize, pub rgba: Vec<u8> }

/// One picture on the canvas: `m` maps its pixels to the canvas's (x' = a x + c y + e, y' = b x + d y + f), `rect`
/// the part of it shown (x0, y0, x1, y1 in its pixels), `alpha` how solid.
pub struct Layer { pub src: usize, pub alpha: f64, pub m: [f64; 6], pub rect: [f64; 4], pub look: Option<Look>, pub fill: Option<[u8; 3]>, pub filter: Option<Filter>, pub grade: Option<crate::grade::Grade>, pub ink: Option<Box<crate::ink::Ink>>, pub mask: Option<Vec<MaskShape>> }

/// A transition's shape that a layer is seen through (compositor.js maskPath), canvas px: outlines (as many as a
/// blinds wipe has) and circles (the iris). Inside any of them, the layer shows.
/// (1.15) Slot(k): the editor's drawing in slot k, white where the layer's kept (the text reveal's words), laid over
/// black: its brightness is the mask.
pub enum MaskShape { Poly(Vec<(f64, f64)>), Circle { x: f64, y: f64, r: f64 }, Slot(usize) }

/// Keeps what a layer drew only inside its mask: everything else back as it was before it (smooth edges). `slots`:
/// the slot masks' drawings, over black, in mask order.
fn apply_mask(acc: &mut [[f64; 3]], before: &[[f64; 3]], w: usize, mask: &[MaskShape], slots: &[Vec<[f64; 3]>]) {
    par_rows(acc, w, |y, row| {
        let cy = y as f64 + 0.5;
        for (x, px) in row.iter_mut().enumerate() {
            let cx = x as f64 + 0.5;
            let mut cov: f64 = 0.0;
            let mut si = 0;
            for s in mask {
                let c = match s {
                    MaskShape::Poly(p) => (0.5 - crate::ink::poly_dist(p, cx, cy)).clamp(0.0, 1.0),
                    MaskShape::Circle { x, y, r } => (0.5 - ((cx - x).hypot(cy - y) - r)).clamp(0.0, 1.0),
                    MaskShape::Slot(_) => { let v = slots.get(si).map_or(0.0, |b| b[y * w + x][0] / 255.0); si += 1; v.clamp(0.0, 1.0) }
                };
                cov = cov.max(c);
                if cov >= 1.0 { break; }
            }
            if cov >= 1.0 { continue; }
            let b = before[y * w + x];
            for c in 0..3 { px[c] = b[c] + (px[c] - b[c]) * cov; }
        }
    });
}

/// The canvas filter a picture is drawn with (1.6), as compositor.js sets it: `blur(blur px) brightness(bright)
/// saturate(sat)`, in that order (the CSS filter functions, on the picture before it's laid down at its opacity).
pub struct Filter { pub blur: f64, pub bright: f64, pub sat: f64 }

/// The filter on a picture drawn on its own layer (premultiplied RGBA, 0..255, bw wide): a Gaussian blur (sigma =
/// blur px, as CSS), then brightness (each colour times bright) and saturate (the CSS matrix), each kept within 0..255.
fn apply_filter(buf: &mut [[f64; 4]], bw: usize, bh: usize, f: &Filter) {
    if f.blur > 0.05 {
        let sigma = f.blur;
        let r = (sigma * 3.0).ceil() as i64;
        let k: Vec<f64> = (-r..=r).map(|i| (-(i * i) as f64 / (2.0 * sigma * sigma)).exp()).collect();
        let ks: f64 = k.iter().sum();
        let mut t = vec![[0f64; 4]; bw * bh];
        // along the rows, then down the columns: each pass's rows shared out over the cores
        let src: &[[f64; 4]] = buf;
        // (1.15: the same sums in the same order, without a bounds check on each tap in the middle of a row, and down
        // the columns a whole row at a time, so memory is read in order)
        let ru = r as usize;
        par_rows(&mut t, bw, |y, row| {
            let line = &src[y * bw..(y + 1) * bw];
            let mut x = 0;
            while x < bw {
                // (1.19) eight pixels side by side in the middle of the row: each one's sum still taken tap by tap in
                // the same order (so the same number), but eight sums at once keep the processor busy instead of
                // waiting on each addition in turn
                if x >= ru && x + 7 + ru < bw {
                    let mut acc = [[0.0f64; 4]; 8];
                    for (j, kv) in k.iter().enumerate() {
                        let base = x + j - ru;
                        for (i, a) in acc.iter_mut().enumerate() { let q = line[base + i]; for c in 0..4 { a[c] += q[c] * kv; } }
                    }
                    for (i, a) in acc.iter().enumerate() { for c in 0..4 { row[x + i][c] = a[c] / ks; } }
                    x += 8;
                    continue;
                }
                let mut acc = [0.0; 4];
                if x >= ru && x + ru < bw { for (j, kv) in k.iter().enumerate() { let q = line[x + j - ru]; for c in 0..4 { acc[c] += q[c] * kv; } } }
                else { for (j, kv) in k.iter().enumerate() { let xx = x as i64 + j as i64 - r; if xx >= 0 && (xx as usize) < bw { let q = line[xx as usize]; for c in 0..4 { acc[c] += q[c] * kv; } } } }
                for c in 0..4 { row[x][c] = acc[c] / ks; }
                x += 1;
            }
        });
        let t = &t;
        par_rows(buf, bw, |y, row| {
            let mut acc = vec![[0.0f64; 4]; bw];
            for (j, kv) in k.iter().enumerate() {
                let yy = y as i64 + j as i64 - r;
                if yy < 0 || yy as usize >= bh { continue; }
                let line = &t[yy as usize * bw..(yy as usize + 1) * bw];
                for (a, q) in acc.iter_mut().zip(line) { for c in 0..4 { a[c] += q[c] * kv; } }
            }
            for (o, a) in row.iter_mut().zip(&acc) { for c in 0..4 { o[c] = a[c] / ks; } }
        });
    }
    let (b, s) = (f.bright, f.sat);
    if (b - 1.0).abs() < 1e-9 && (s - 1.0).abs() < 1e-9 { return; }
    let m = [
        [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
        [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
    ];
    par_rows(buf, bw, |_, row| for q in row.iter_mut() {
        let a = q[3];
        if a <= 1e-9 { continue; }
        let mut c = [0.0; 3];
        for i in 0..3 { c[i] = (q[i] / a * b).clamp(0.0, 255.0); }
        let mut o = [0.0; 3];
        for i in 0..3 { o[i] = (m[i][0] * c[0] + m[i][1] * c[1] + m[i][2] * c[2]).clamp(0.0, 255.0); }
        for i in 0..3 { q[i] = o[i] * a; }
    });
}

/// A layer that's no picture but a colour over the whole canvas (1.5: a dip to black or white), `alpha` solid.
pub fn fill_layer(rgb: [u8; 3], alpha: f64) -> Layer { Layer { src: usize::MAX, alpha, m: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], rect: [0.0, 0.0, 1.0, 1.0], look: None, fill: Some(rgb), filter: None, grade: None, ink: None, mask: None } }

/// How the clip's box looks (1.4): the box (b maps -0.5..0.5 of it to the canvas, w × h canvas pixels), its rounded
/// corners (radius, px), a border drawn on its edge (border px wide, in border_rgb) and a soft shadow under it (blur
/// px as the canvas's shadowBlur, moved down dy px), as compositor.js drawMedia draws them; cut (1.5): the picture is
/// cut to the box even with square corners (a stabilized picture moves inside its box).
/// only_border (1.15): just the border, nothing else of the layer (drawn over the pointer effects on the picture, as
/// the editor draws the border last); only_shadow (1.15): just the shadow and the black under the box (under a
/// device frame, which goes between it and the picture)
pub struct Look { pub b: [f64; 6], pub w: f64, pub h: f64, pub radius: f64, pub border: f64, pub border_rgb: [u8; 3], pub shadow: f64, pub dy: f64, pub cut: bool, pub only_border: bool, pub only_shadow: bool }

/// Signed distance (canvas px) from a point of the box (px from its middle) to its rounded edge: < 0 inside.
fn rr_dist(x: f64, y: f64, w: f64, h: f64, r: f64) -> f64 {
    let r = r.max(0.0).min(w / 2.0).min(h / 2.0);
    let (qx, qy) = (x.abs() - (w / 2.0 - r), y.abs() - (h / 2.0 - r));
    let out = (qx.max(0.0)).hypot(qy.max(0.0));
    out + qx.max(qy).min(0.0) - r
}
/// The box-local point (px from its middle) under canvas pixel centre (cx, cy).
fn box_at(lk: &Look, ib: &[f64; 6], cx: f64, cy: f64) -> (f64, f64) {
    let (u, v) = (ib[0] * cx + ib[2] * cy + ib[4], ib[1] * cx + ib[3] * cy + ib[5]);
    (u * lk.w, v * lk.h)
}
fn invert(m: &[f64; 6]) -> Option<[f64; 6]> {
    let [a, b, c, d, e, f] = *m;
    let det = a * d - b * c;
    if det.abs() < 1e-12 { return None; }
    let (ia, ib, ic, id) = (d / det, -b / det, -c / det, a / det);
    Some([ia, ib, ic, id, -(ia * e + ic * f), -(ib * e + id * f)])
}
/// The canvas pixels the box covers (with `pad` more round it), clamped to the canvas: x0, x1, y0, y1.
fn box_bounds(lk: &Look, pad: f64, w: usize, h: usize) -> (usize, usize, usize, usize) {
    let [a, b, c, d, e, f] = lk.b;
    let pts = [(-0.5, -0.5), (0.5, -0.5), (-0.5, 0.5), (0.5, 0.5)];
    let (mut x0, mut x1, mut y0, mut y1) = (f64::MAX, f64::MIN, f64::MAX, f64::MIN);
    for (u, v) in pts { let (x, y) = (a * u + c * v + e, b * u + d * v + f); x0 = x0.min(x); x1 = x1.max(x); y0 = y0.min(y); y1 = y1.max(y); }
    let cl = |v: f64, n: usize| v.max(0.0).min(n as f64) as usize;
    (cl((x0 - pad).floor(), w), cl((x1 + pad).ceil(), w), cl((y0 - pad).floor(), h), cl((y1 + pad).ceil(), h))
}

/// The shadow under a box: its rounded shape, softened (a Gaussian, sigma = blur / 2, as the canvas's shadowBlur),
/// moved down dy, black at 55% of the layer's alpha, laid over acc.
fn shadow(acc: &mut [[f64; 3]], w: usize, h: usize, lk: &Look, alpha: f64) { soft_box(acc, w, h, lk, (lk.shadow / 2.0).max(0.01), lk.dy, 0.55 * alpha); }
/// The box's shape blurred (a Gaussian, sigma px), moved down dy, darkening what's under it by strength (1.15: also
/// the black box and its shadow under a blurred picture, which the canvas blurs before casting the shadow).
fn soft_box(acc: &mut [[f64; 3]], w: usize, h: usize, lk: &Look, sigma: f64, dy: f64, strength: f64) {
    let Some(sm) = ShadowMap::get(lk, w, h, sigma, dy, strength) else { return };
    par_rows(&mut acc[sm.y0 * w..sm.y1 * w], w, |y, row| {
        let d = &sm.uniq[sm.row_of[y] as usize];
        for (x, &a) in d.iter().enumerate() {
            if a == 0.0 { continue; }
            let o = &mut row[sm.x0 + x];
            for ch in 0..3 { o[ch] *= 1.0 - a; }
        }
    });
}

/// (1.19) A soft box's darkening, worked out once (its blurred shape, column by column as runs) and asked pixel by
/// pixel: the same sums as before, kept for the next frame while the box doesn't move (a screen recording's framing
/// stays put for long stretches), so a shadow costs nearly nothing on those frames.
pub struct ShadowMap { x0: usize, y0: usize, y1: usize, bw: usize, r: i64, n: i64, ks: f64, pc: Vec<f64>, cols: Vec<Vec<(usize, usize, f64)>>, strength: f64, uniq: Vec<Vec<f64>>, row_of: Vec<u32> }
type ShadowKey = [u64; 13];
static SHADOW_CACHE: std::sync::Mutex<Vec<(ShadowKey, std::sync::Arc<ShadowMap>)>> = std::sync::Mutex::new(Vec::new());
impl ShadowMap {
    /// The map for this box, from the cache when the very same one was made before.
    fn get(lk: &Look, w: usize, h: usize, sigma: f64, dy: f64, strength: f64) -> Option<std::sync::Arc<ShadowMap>> {
        let mut key: ShadowKey = [0; 13];
        for (i, v) in lk.b.iter().chain([lk.w, lk.h, lk.radius, sigma, dy, strength].iter()).enumerate() { key[i] = v.to_bits(); }
        key[12] = ((w as u64) << 32) | h as u64;
        if let Ok(c) = SHADOW_CACHE.lock() { if let Some((_, m)) = c.iter().find(|(k, _)| *k == key) { return Some(m.clone()); } }
        let m = std::sync::Arc::new(ShadowMap::make(lk, w, h, sigma, dy, strength)?);
        if let Ok(mut c) = SHADOW_CACHE.lock() { if c.len() >= 4 { c.remove(0); } c.push((key, m.clone())); }
        Some(m)
    }
    fn make(lk: &Look, w: usize, h: usize, sigma: f64, dy: f64, strength: f64) -> Option<ShadowMap> {
        let ib = invert(&lk.b)?;
        let pad = (sigma * 3.0).ceil() + 2.0;
        let (x0, x1, y0, y1) = box_bounds(lk, pad, w, h + dy.abs().ceil() as usize + pad as usize);
        let (y0, y1) = ((y0 as f64 + dy).max(0.0) as usize, ((y1 as f64 + dy).min(h as f64)).max(0.0) as usize);
        if x1 <= x0 || y1 <= y0 { return None; }
        let (bw, bh) = (x1 - x0, y1 - y0);
        // the shape (smooth edges), at its place before it moves down
        let mut m = vec![0f64; bw * bh];
        par_rows(&mut m, bw, |y, row| { for (x, o) in row.iter_mut().enumerate() {
            let (cx, cy) = ((x0 + x) as f64 + 0.5, (y0 + y) as f64 + 0.5 - dy);
            let (bx, by) = box_at(lk, &ib, cx, cy);
            *o = (0.5 - rr_dist(bx, by, lk.w, lk.h, lk.radius)).clamp(0.0, 1.0);
        } });
        // blurred: a Gaussian along each axis. The shape is runs of equal values (0s, a pixel or two of edge, 1s…), so
        // each sum is taken a run at a time from the kernel's running total (1.15: the same sums, ~20× faster on a
        // large box), and the rows that are the same as the one above (the box's straight sides) are worked out once
        let r = (sigma * 3.0).ceil() as i64;
        let k: Vec<f64> = (-r..=r).map(|i| (-(i * i) as f64 / (2.0 * sigma * sigma)).exp()).collect();
        let mut pc = vec![0f64; k.len() + 1];
        for i in 0..k.len() { pc[i + 1] = pc[i] + k[i]; }
        let (n, ks) = (k.len() as i64, pc[k.len()]);
        let mut sm = ShadowMap { x0, y0, y1, bw, r, n, ks, pc, cols: Vec::new(), strength, uniq: Vec::new(), row_of: Vec::new() };
        let mut t = vec![0f64; bw * bh];
        for y in 0..bh {
            if y > 0 && m[y * bw..(y + 1) * bw] == m[(y - 1) * bw..y * bw] { t.copy_within((y - 1) * bw..y * bw, y * bw); continue; }
            let rs = Self::runs(bw, &|x| m[y * bw + x]);
            if rs.is_empty() { continue; }
            for x in 0..bw { t[y * bw + x] = sm.conv_runs(&rs, x); }
        }
        sm.cols = (0..bw).map(|x| Self::runs(bh, &|y| t[y * bw + x])).collect();
        // (1.19) the darkening itself, row by row, with the rows that come out the same (the middle of the box, far
        // from its top and bottom edges) kept once: then a frame just multiplies, the sums are never redone
        let rows: Vec<Vec<f64>> = { let s = &sm; let mut v: Vec<Vec<f64>> = vec![Vec::new(); bh];
            par_rows(&mut v, 1, |y, o| o[0] = (0..bw).map(|x| s.conv(x, y) * s.strength).collect()); v };
        for row in rows {
            if sm.uniq.last().map_or(false, |l| *l == row) { sm.row_of.push((sm.uniq.len() - 1) as u32); continue; }
            sm.row_of.push(sm.uniq.len() as u32); sm.uniq.push(row);
        }
        Some(sm)
    }
    /// runs of equal non-zero values along a line: (start, end, value)
    fn runs(len: usize, at: &dyn Fn(usize) -> f64) -> Vec<(usize, usize, f64)> { let mut o: Vec<(usize, usize, f64)> = Vec::new(); for i in 0..len { let v = at(i); if v == 0.0 { continue; } match o.last_mut() { Some(l) if l.1 == i && l.2 == v => l.1 = i + 1, _ => o.push((i, i + 1, v)) } } o }
    /// the kernel's weight over source positions [s, e) seen from position x
    #[inline] fn win(&self, s: usize, e: usize, x: usize) -> f64 { self.pc[(e as i64 - x as i64 + self.r).clamp(0, self.n) as usize] - self.pc[(s as i64 - x as i64 + self.r).clamp(0, self.n) as usize] }
    #[inline] fn conv_runs(&self, rs: &[(usize, usize, f64)], x: usize) -> f64 { let r = self.r as usize; let mut s = 0.0; for &(a, b, v) in rs { if b + r <= x || a > x + r { continue; } s += v * self.win(a, b, x); } s / self.ks }
    /// the blurred shape at column x, row y of the map (before `strength`)
    #[inline] fn conv(&self, x: usize, y: usize) -> f64 { self.conv_runs(&self.cols[x], y) }
    /// canvas row y's darkening (from column x0 on), None outside the map: the very numbers soft_box multiplies by
    #[inline] fn row(&self, y: usize) -> Option<&[f64]> { if y < self.y0 || y >= self.y1 { None } else { Some(&self.uniq[self.row_of[y - self.y0] as usize]) } }
    /// how much canvas pixel (x, y) is darkened (0 outside the map), as soft_box darkens it
    #[allow(dead_code)] #[inline] pub fn at(&self, x: usize, y: usize) -> f64 {
        if x < self.x0 || x >= self.x0 + self.bw || y < self.y0 || y >= self.y1 { return 0.0; }
        self.conv(x - self.x0, y - self.y0) * self.strength
    }
}


/// (1.19) For an unturned box: on canvas row cy, the columns [a, b) certainly well inside it (where the cut to its
/// shape is exactly 1, so it needn't be measured), or None near the top and bottom or for a turned box.
fn clip_inner<'a>(lk: &'a Look, ib: &'a [f64; 6], px0: usize, px1: usize) -> impl Fn(f64) -> Option<(usize, usize)> + Sync + 'a {
    move |cy: f64| {
        if !(ib[1] == 0.0 && ib[2] == 0.0 && ib[0] > 0.0) { return None; }
        let reach = lk.radius + 2.0;
        let by = (ib[3] * cy + ib[5]) * lk.h;
        if lk.h / 2.0 - by.abs() <= reach { return None; }
        let lim = lk.w / 2.0 - reach;
        if lim <= 0.0 { return None; }
        let c = |bx: f64| (bx / lk.w - ib[4]) / ib[0] - 0.5;
        let (a, b) = ((c(-lim).ceil().max(px0 as f64) as usize) + 1, (c(lim).floor().min(px1 as f64) as usize).saturating_sub(1));
        if b > a { Some((a, b)) } else { None }
    }
}

/// A box's border: a line border px wide along its edge, half in, half out.
fn draw_border(acc: &mut [[f64; 3]], w: usize, h: usize, lk: &Look, ib: &[f64; 6], alpha: f64) {
    if lk.border <= 0.0 { return; }
    let half = lk.border / 2.0;
    let (x0, x1, y0, y1) = box_bounds(lk, half + 2.0, w, h);
    if x1 <= x0 || y1 <= y0 { return; }
    // (1.19) shared out over the cores, and on an unturned box only the band along its edge is looked at: further in,
    // the line can't reach (each pixel is worked out as before, so the same answer)
    let unturned = ib[1] == 0.0 && ib[2] == 0.0;
    let reach = half + lk.radius + 2.0;
    par_rows(&mut acc[y0 * w..y1 * w], w, |yy, row| { let y = y0 + yy;
        let mut skip: Option<(usize, usize)> = None;
        if unturned {
            // canvas columns whose box x is further than reach inside both sides, on a row that's that far inside too
            let by = ib[1] * (x0 as f64 + 0.5) + ib[3] * (y as f64 + 0.5) + ib[5];
            let byd = by * lk.h;
            if (lk.h / 2.0 - byd.abs()) > reach {
                let sx = ib[0] * lk.w; // box units per canvas px, as a size
                if sx > 0.0 {
                    // box x of a column: ((x + 0.5) * ib[0] + ib[4]) * lk.w; inside by more than reach where |bx| < lk.w/2 − reach
                    let lim = lk.w / 2.0 - reach;
                    let c = |bx: f64| (bx / lk.w - ib[4]) / ib[0] - 0.5;
                    let (a, b) = (c(-lim).ceil().max(x0 as f64) as usize + 1, (c(lim).floor().min(x1 as f64) as usize).saturating_sub(1));
                    if b > a { skip = Some((a, b)); }
                }
            }
        }
        for x in x0..x1 {
            if let Some((a, b)) = skip { if x >= a && x < b { continue; } }
            let (bx, by) = box_at(lk, ib, x as f64 + 0.5, y as f64 + 0.5);
            // (square corners: the canvas joins the lines mitred, so the border's outer corner is square too, 1.15)
            let d = if lk.radius > 0.0 { rr_dist(bx, by, lk.w, lk.h, lk.radius) } else { (bx.abs() - lk.w / 2.0).max(by.abs() - lk.h / 2.0) }.abs();
            let cov = (half - d + 0.5).clamp(0.0, 1.0).min(lk.border) * alpha;
            if cov <= 0.0 { continue; }
            let o = &mut row[x];
            for ch in 0..3 { o[ch] = lk.border_rgb[ch] as f64 * cov + o[ch] * (1.0 - cov); }
        }
    });
}

/// A box's border through the picture's filter (1.15: the canvas filters the stroke too): drawn on a layer of its own,
/// filtered, then laid down at the opacity.
fn filtered_border(acc: &mut [[f64; 3]], w: usize, h: usize, lk: &Look, ib: &[f64; 6], alpha: f64, fl: &Filter) {
    let half = lk.border / 2.0;
    let pad = if fl.blur > 0.05 { (fl.blur * 3.0).ceil() + 1.0 } else { 0.0 };
    let (x0, x1, y0, y1) = box_bounds(lk, half + 2.0 + pad, w, h);
    if x1 <= x0 || y1 <= y0 { return; }
    let (bw, bh) = (x1 - x0, y1 - y0);
    let mut buf = vec![[0.0f64; 4]; bw * bh];
    for y in 0..bh { for x in 0..bw {
        let (bx, by) = box_at(lk, ib, (x0 + x) as f64 + 0.5, (y0 + y) as f64 + 0.5);
        let d = if lk.radius > 0.0 { rr_dist(bx, by, lk.w, lk.h, lk.radius) } else { (bx.abs() - lk.w / 2.0).max(by.abs() - lk.h / 2.0) }.abs();
        let cov = (half - d + 0.5).clamp(0.0, 1.0).min(lk.border);
        if cov > 0.0 { buf[y * bw + x] = [lk.border_rgb[0] as f64 * cov, lk.border_rgb[1] as f64 * cov, lk.border_rgb[2] as f64 * cov, cov]; }
    } }
    apply_filter(&mut buf, bw, bh, fl);
    for y in 0..bh { for x in 0..bw {
        let q = buf[y * bw + x];
        if q[3] <= 0.0 { continue; }
        let o = &mut acc[(y0 + y) * w + x0 + x];
        for ch in 0..3 { o[ch] = q[ch] * alpha + o[ch] * (1.0 - q[3] * alpha); }
    } }
}

/// A new Vec of n values, each row of `width` written by f(row index, row) over the cores (1.15): written once, not
/// zeroed first. f must write every value of its row.
pub fn par_new<T: Send>(n: usize, width: usize, f: impl Fn(usize, &mut [std::mem::MaybeUninit<T>]) + Sync) -> Vec<T> {
    let mut v: Vec<T> = Vec::with_capacity(n);
    par_rows(&mut v.spare_capacity_mut()[..n], width, f);
    // every row was written by f (par_rows covers them all)
    unsafe { v.set_len(n); }
    v
}

/// Runs f(row index, row) over the rows of `data` (rows of `width`), shared out over the cores. Each row is only
/// ever touched by one thread, so the result is the same as going row by row.
pub fn par_rows<T: Send>(data: &mut [T], width: usize, f: impl Fn(usize, &mut [T]) + Sync) {
    if width == 0 || data.is_empty() { return; }
    let rows = data.len() / width;
    let n = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(1).min(16).min(rows).max(1);
    // small jobs aren't worth the threads
    if n == 1 || data.len() < 32_768 {
        for (y, row) in data.chunks_mut(width).enumerate() { f(y, row); }
        return;
    }
    let per = rows.div_ceil(n);
    std::thread::scope(|sc| {
        for (i, chunk) in data.chunks_mut(per * width).enumerate() {
            let f = &f;
            sc.spawn(move || { for (j, row) in chunk.chunks_mut(width).enumerate() { f(i * per + j, row); } });
        }
    });
}

/// Bilinear sample of premultiplied colour at (u, v) (pixel centres at .5), kept inside the shown part `r`.
fn sample(p: &Picture, r: &[f64; 4], u: f64, v: f64) -> [f64; 4] {
    let u = u.clamp(r[0] + 0.5, (r[2] - 0.5).max(r[0] + 0.5)) - 0.5;
    let v = v.clamp(r[1] + 0.5, (r[3] - 0.5).max(r[1] + 0.5)) - 0.5;
    let (x0, y0) = (u.floor(), v.floor());
    let (fx, fy) = (u - x0, v - y0);
    let (w, h) = (p.w as i64, p.h as i64);
    let px = |x: i64, y: i64| -> [f64; 4] {
        let (x, y) = (x.clamp(0, w - 1) as usize, y.clamp(0, h - 1) as usize);
        let o = (y * p.w + x) * 4;
        let a = p.rgba[o + 3] as usize; let a = A255[a];
        [p.rgba[o] as f64 * a, p.rgba[o + 1] as f64 * a, p.rgba[o + 2] as f64 * a, a]
    };
    let (x0, y0) = (x0 as i64, y0 as i64);
    let (a, b, c, d) = (px(x0, y0), px(x0 + 1, y0), px(x0, y0 + 1), px(x0 + 1, y0 + 1));
    let mut o = [0.0; 4];
    for k in 0..4 { o[k] = (a[k] * (1.0 - fx) + b[k] * fx) * (1.0 - fy) + (c[k] * (1.0 - fx) + d[k] * fx) * fy; }
    o
}

/// Draws the layers over `bg` onto a new w × h canvas (RGBA, opaque).
#[cfg_attr(not(test), allow(dead_code))]
pub fn draw(w: usize, h: usize, bg: [u8; 3], pictures: &[Picture], layers: &[Layer]) -> Vec<u8> { draw_then(w, h, bg, pictures, layers, |_, _| {}) }

/// (1.16) The usual frame of a screen recording: one picture, only moved and scaled, with nothing else on it and
/// nothing laid over it. Drawn straight to bytes, row by row, instead of through the working canvas (three 64-bit
/// numbers a pixel: 170 MB at 4K, filled, drawn into and read back every frame). The same sums in the same order as
/// draw(), so the same bytes; None when the frame isn't that simple (draw() then).
pub fn draw_plain(w: usize, h: usize, bg: [u8; 3], pictures: &[Picture], layers: &[Layer]) -> Option<Vec<u8>> { draw_plain_over(w, h, bg, pictures, layers, &[]) }

/// draw_plain, with the editor's pictures (titles and the rest: (x, y, w, h, RGBA)) laid over it in order, as
/// overlay::apply_group lays them over the working canvas: the same sums for each pixel, so the same bytes (1.16).
pub fn draw_plain_over(w: usize, h: usize, bg: [u8; 3], pictures: &[Picture], layers: &[Layer], over: &[(usize, usize, usize, usize, &[u8])]) -> Option<Vec<u8>> {
    // (1.16) any number of plain pictures (a screen recording with the camera in a corner), each laid over the ones
    // before it pixel by pixel, as draw() lays them over the whole canvas one after another
    if layers.is_empty() { return None; }
    // (1.19) one picture: in its box, or made smaller, or with titles over it, in one pass (the tight loop below is
    // quicker still for one at about its own size with nothing over it)
    if let [l] = layers { if let Some(px) = draw_framed(w, h, bg, pictures, l, over, None) { return Some(px); } }
    struct Plain<'a> { p: &'a Picture, k: f64, r: [f64; 4], px0: usize, px1: usize, py0: usize, py1: usize, nu: usize, nv: usize,
        ucol: Vec<f64>, vrow: Vec<f64>, tu: Vec<(usize, usize, f64)>, tv: Vec<(usize, usize, f64)> }
    let mut plains: Vec<Plain> = Vec::with_capacity(layers.len());
    for l in layers {
        if l.src >= SLOT || l.ink.is_some() || l.fill.is_some() || l.grade.is_some() || l.look.is_some() || l.mask.is_some() { return None; }
        if l.filter.as_ref().is_some_and(|f| f.blur > 0.05 || (f.bright - 1.0).abs() > 1e-9 || (f.sat - 1.0).abs() > 1e-9) { return None; }
        let Some(p) = pictures.get(l.src) else { continue };
        let [a, b, c, d, e, f] = l.m;
        if !(b == 0.0 && c == 0.0) { return None; }
        let det = a * d - b * c;
        if p.w == 0 || p.h == 0 || l.alpha <= 0.0 || det.abs() < 1e-12 { continue; }
        let (ia, ib, ic, id) = (d / det, -b / det, -c / det, a / det);
        let (ie, if_) = (-(ia * e + ic * f), -(ib * e + id * f));
        let (su, sv) = (a.hypot(b), c.hypot(d));
        let r = l.rect;
        let corners = [(r[0], r[1]), (r[2], r[1]), (r[0], r[3]), (r[2], r[3])];
        let xs = corners.iter().map(|&(u, v)| a * u + c * v + e);
        let ys = corners.iter().map(|&(u, v)| b * u + d * v + f);
        let (x0, x1) = xs.fold((f64::MAX, f64::MIN), |(lo, hi), x| (lo.min(x), hi.max(x)));
        let (y0, y1) = ys.fold((f64::MAX, f64::MIN), |(lo, hi), y| (lo.min(y), hi.max(y)));
        let (px0, px1) = ((x0.floor() - 1.0).max(0.0) as usize, ((x1.ceil() + 1.0).min(w as f64)).max(0.0) as usize);
        let (py0, py1) = ((y0.floor() - 1.0).max(0.0) as usize, ((y1.ceil() + 1.0).min(h as f64)).max(0.0) as usize);
        let spread = |s: f64| { let w = (1.0 / s - 1.0).max(0.0); if w < 1e-3 { (1usize, 0.0) } else { ((w.ceil() as usize + 1).min(9), w) } };
        let ((nu, wu), (nv, wv)) = (spread(su), spread(sv));
        let at = |i: usize, n: usize, w: f64| if n == 1 { 0.0 } else { -w / 2.0 + w * i as f64 / (n - 1) as f64 };
        let taps = |q: f64, n: usize, span: f64, lo: f64, hi: f64, size: usize| -> Vec<(usize, usize, f64)> {
            (0..n).map(|i| {
                let q = if n == 1 { q } else { q + at(i, n, span) };
                let qq = q.clamp(lo + 0.5, (hi - 0.5).max(lo + 0.5)) - 0.5;
                let q0 = qq.floor();
                let (i0, i1) = ((q0 as i64).clamp(0, size as i64 - 1) as usize, (q0 as i64 + 1).clamp(0, size as i64 - 1) as usize);
                (i0, i1, qq - q0)
            }).collect()
        };
        let (mut ucol, mut vrow, mut tu, mut tv) = (Vec::new(), Vec::new(), Vec::new(), Vec::new());
        for x in px0..px1 { let u = ia * (x as f64 + 0.5) + ic * 0.5 + ie; ucol.push(u); tu.extend(taps(u, nu, wu, r[0], r[2], p.w)); }
        for y in py0..py1 { let v = ib * 0.5 + id * (y as f64 + 0.5) + if_; vrow.push(v); tv.extend(taps(v, nv, wv, r[1], r[3], p.h)); }
        plains.push(Plain { p, k: 1.0 * l.alpha, r, px0, px1, py0, py1, nu, nv, ucol, vrow, tu, tv });
    }
    let fetch = |p: &Picture, x: usize, y: usize| -> [f64; 4] {
        let o = (y * p.w + x) * 4;
        let a = p.rgba[o + 3] as usize; let a = A255[a];
        [p.rgba[o] as f64 * a, p.rgba[o + 1] as f64 * a, p.rgba[o + 2] as f64 * a, a]
    };
    let bgf = [bg[0] as f64, bg[1] as f64, bg[2] as f64];
    // the editor's pictures over one pixel, in order
    let lay = |x: usize, y: usize, out: &mut [f64; 3]| {
        for &(ox, oy, ow, oh, rgba) in over {
            if x < ox || x >= ox + ow || y < oy || y >= oy + oh { continue; }
            let o = ((y - oy) * ow + (x - ox)) * 4;
            let a = rgba[o + 3] as usize; let a = A255[a];
            if a <= 0.0 { continue; }
            for c in 0..3 { out[c] = rgba[o + c] as f64 * a + out[c] * (1.0 - a); }
        }
    };
    // (1.16) the usual frame (one picture at about its own size, nothing over it) row by row in a tight loop: the
    // background either side, the picture between, the same sums as below so the same bytes
    if let ([q], true) = (plains.as_slice(), over.is_empty()) {
        if q.nu == 1 && q.nv == 1 {
            let bgb = [bg[0], bg[1], bg[2], 255];
            // the columns whose centre falls inside the picture (u only grows, or only shrinks, along a row)
            let inside: Vec<usize> = (q.px0..q.px1).filter(|&x| { let u = q.ucol[x - q.px0]; u >= q.r[0] && u < q.r[2] }).collect();
            let (xa, xb) = match (inside.first(), inside.last()) { (Some(&a), Some(&b)) if b + 1 - a == inside.len() => (a, b + 1), (None, _) => (0, 0), _ => (usize::MAX, 0) };
            if xa != usize::MAX {
                let k = q.k;
                return Some(par_new(w * h * 4, w * 4, |y, row| {
                    let v = if y >= q.py0 && y < q.py1 { q.vrow[y - q.py0] } else { f64::NAN };
                    if !(v >= q.r[1] && v < q.r[3]) || xa >= xb {
                        for o in row.chunks_exact_mut(4) { for c in 0..4 { o[c].write(bgb[c]); } }
                        return;
                    }
                    let (y0, y1, fy) = q.tv[y - q.py0];
                    let (lo, hi) = (q.tu[xa - q.px0].0.min(q.tu[xb - 1 - q.px0].0), q.tu[xa - q.px0].1.max(q.tu[xb - 1 - q.px0].1));
                    // (as fetch, with x / 255 looked up: the same number, without a division a pixel)
                    let pre = |sy: usize| -> Vec<[f64; 4]> {
                        let row = &q.p.rgba[(sy * q.p.w + lo) * 4..(sy * q.p.w + hi + 1) * 4];
                        row.chunks_exact(4).map(|px| { let a = A255[px[3] as usize]; [px[0] as f64 * a, px[1] as f64 * a, px[2] as f64 * a, a] }).collect()
                    };
                    let (ra, rb) = (pre(y0), pre(y1));
                    let (gy, hy) = (1.0 - fy, fy);
                    for (x, o) in row.chunks_exact_mut(4).enumerate() {
                        if x < xa || x >= xb { for c in 0..4 { o[c].write(bgb[c]); } continue; }
                        let (x0, x1, fx) = q.tu[x - q.px0];
                        let (a, b, c, d) = (ra[x0 - lo], ra[x1 - lo], rb[x0 - lo], rb[x1 - lo]);
                        let gx = 1.0 - fx;
                        let s3 = (a[3] * gx + b[3] * fx) * gy + (c[3] * gx + d[3] * fx) * hy;
                        let keep = 1.0 - s3 * k;
                        for ch in 0..3 {
                            let sc = (a[ch] * gx + b[ch] * fx) * gy + (c[ch] * gx + d[ch] * fx) * hy;
                            o[ch].write((sc * k + bgf[ch] * keep).round().clamp(0.0, 255.0) as u8);
                        }
                        o[3].write(255);
                    }
                }));
            }
        }
    }
    Some(par_new(w * h * 4, w * 4, |y, row| {
        // each one-tap picture's two source rows this canvas row reads, as premultiplied numbers, made once (not four
        // times a pixel)
        let rows: Vec<Option<(Vec<[f64; 4]>, Vec<[f64; 4]>)>> = plains.iter().map(|q| {
            if q.nu == 1 && q.nv == 1 && y >= q.py0 && y < q.py1 {
                let (y0, y1, _) = q.tv[y - q.py0];
                Some(((0..q.p.w).map(|sx| fetch(q.p, sx, y0)).collect(), (0..q.p.w).map(|sx| fetch(q.p, sx, y1)).collect()))
            } else { None }
        }).collect();
        for (x, o) in row.chunks_exact_mut(4).enumerate() {
            let mut out = bgf;
            for (q, cached) in plains.iter().zip(&rows) {
                if y < q.py0 || y >= q.py1 || x < q.px0 || x >= q.px1 { continue; }
                let (u, v) = (q.ucol[x - q.px0], q.vrow[y - q.py0]);
                if !(u >= q.r[0] && u < q.r[2] && v >= q.r[1] && v < q.r[3]) { continue; }
                let mut s = [0.0; 4];
                if let Some((ra, rb)) = cached {
                    let (_, _, fy) = q.tv[y - q.py0];
                    let (x0, x1, fx) = q.tu[x - q.px0];
                    let (a, b, c, d) = (ra[x0], ra[x1], rb[x0], rb[x1]);
                    for k in 0..4 { s[k] += (a[k] * (1.0 - fx) + b[k] * fx) * (1.0 - fy) + (c[k] * (1.0 - fx) + d[k] * fx) * fy; }
                } else {
                    for j in 0..q.nv {
                        let (y0, y1, fy) = q.tv[(y - q.py0) * q.nv + j];
                        for i in 0..q.nu {
                            let (x0, x1, fx) = q.tu[(x - q.px0) * q.nu + i];
                            let (a, b, c, d) = (fetch(q.p, x0, y0), fetch(q.p, x1, y0), fetch(q.p, x0, y1), fetch(q.p, x1, y1));
                            for k in 0..4 { s[k] += (a[k] * (1.0 - fx) + b[k] * fx) * (1.0 - fy) + (c[k] * (1.0 - fx) + d[k] * fx) * fy; }
                        }
                    }
                    if q.nu * q.nv > 1 { let n = (q.nu * q.nv) as f64; for k in 0..4 { s[k] /= n; } }
                }
                for ch in 0..3 { out[ch] = s[ch] * q.k + out[ch] * (1.0 - s[3] * q.k); }
            }
            if !over.is_empty() { lay(x, y, &mut out); }
            for ch in 0..3 { o[ch].write(out[ch].round().clamp(0.0, 255.0) as u8); }
            o[3].write(255);
        }
    }))
}

/// (1.19) One picture in its box (rounded, bordered, shadowed or cut; moved and scaled, not turned, no filter), and
/// the editor's pictures over it: every step draw() takes for it (the background, the shadow, the black under the
/// box, the picture cut to the box, the border, the editor's pictures, the bytes) done pixel by pixel in one pass,
/// in the same order with the same sums, so the same bytes without going over the whole canvas five times.
/// With `into`, the numbers are written there (the working canvas, for draw() to go on with the layers after it) and
/// the bytes left empty.
fn draw_framed(w: usize, h: usize, bg: [u8; 3], pictures: &[Picture], l: &Layer, over: &[(usize, usize, usize, usize, &[u8])], into: Option<&mut [[f64; 3]]>) -> Option<Vec<u8>> {
    if slow_only() { return None; }
    // no box: a box that cuts nothing and draws nothing (no radius, border, shadow or cut), the same steps as draw()
    let nolook = Look { b: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], w: 1.0, h: 1.0, radius: 0.0, border: 0.0, border_rgb: [0; 3], shadow: 0.0, dy: 0.0, cut: false, only_border: false, only_shadow: false };
    let lk = l.look.as_ref().unwrap_or(&nolook);
    if l.src >= SLOT || l.ink.is_some() || l.fill.is_some() || l.grade.is_some() || l.mask.is_some() || lk.only_border || lk.only_shadow { return None; }
    if l.filter.as_ref().is_some_and(|f| f.blur > 0.05 || (f.bright - 1.0).abs() > 1e-9 || (f.sat - 1.0).abs() > 1e-9) { return None; }
    let p = pictures.get(l.src)?;
    let [a, b, c, d, e, f] = l.m;
    if !(b == 0.0 && c == 0.0) { return None; }
    let det = a * d - b * c;
    if p.w == 0 || p.h == 0 || l.alpha <= 0.0 || det.abs() < 1e-12 { return None; }
    let ib = invert(&lk.b)?;
    let alpha = l.alpha;
    let (ia, ibb, ic, id) = (d / det, -b / det, -c / det, a / det);
    let (ie, if_) = (-(ia * e + ic * f), -(ibb * e + id * f));
    let (su, sv) = (a.hypot(b), c.hypot(d));
    let r = l.rect;
    let corners = [(r[0], r[1]), (r[2], r[1]), (r[0], r[3]), (r[2], r[3])];
    let (x0, x1) = corners.iter().map(|&(u, v)| a * u + c * v + e).fold((f64::MAX, f64::MIN), |(lo, hi), x| (lo.min(x), hi.max(x)));
    let (y0, y1) = corners.iter().map(|&(u, v)| b * u + d * v + f).fold((f64::MAX, f64::MIN), |(lo, hi), y| (lo.min(y), hi.max(y)));
    let (px0, px1) = ((x0.floor() - 1.0).max(0.0) as usize, ((x1.ceil() + 1.0).min(w as f64)).max(0.0) as usize);
    let (py0, py1) = ((y0.floor() - 1.0).max(0.0) as usize, ((y1.ceil() + 1.0).min(h as f64)).max(0.0) as usize);
    let spread = |s: f64| { let w = (1.0 / s - 1.0).max(0.0); if w < 1e-3 { (1usize, 0.0) } else { ((w.ceil() as usize + 1).min(9), w) } };
    let ((nu, wu), (nv, wv)) = (spread(su), spread(sv));
    let at = |i: usize, n: usize, w: f64| if n == 1 { 0.0 } else { -w / 2.0 + w * i as f64 / (n - 1) as f64 };
    let taps = |q: f64, n: usize, span: f64, lo: f64, hi: f64, size: usize| -> Vec<(usize, usize, f64)> {
        (0..n).map(|i| {
            let q = if n == 1 { q } else { q + at(i, n, span) };
            let qq = q.clamp(lo + 0.5, (hi - 0.5).max(lo + 0.5)) - 0.5;
            let q0 = qq.floor();
            let (i0, i1) = ((q0 as i64).clamp(0, size as i64 - 1) as usize, (q0 as i64 + 1).clamp(0, size as i64 - 1) as usize);
            (i0, i1, qq - q0)
        }).collect()
    };
    if l.look.is_none() && nu == 1 && nv == 1 && over.is_empty() && into.is_none() { return None; }
    let (mut ucol, mut vrow, mut tu, mut tv) = (Vec::new(), Vec::new(), Vec::new(), Vec::new());
    for x in px0..px1 { let u = ia * (x as f64 + 0.5) + ic * 0.5 + ie; ucol.push(u); tu.extend(taps(u, nu, wu, r[0], r[2], p.w)); }
    for y in py0..py1 { let v = ibb * 0.5 + id * (y as f64 + 0.5) + if_; vrow.push(v); tv.extend(taps(v, nv, wv, r[1], r[3], p.h)); }
    let (lo, hi) = tu.iter().fold((usize::MAX, 0), |(lo, hi), t: &(usize, usize, f64)| (lo.min(t.0).min(t.1), hi.max(t.1).max(t.0)));
    let fetch = |x: usize, y: usize| -> [f64; 4] {
        let o = (y * p.w + x) * 4;
        let a = A255[p.rgba[o + 3] as usize];
        [p.rgba[o] as f64 * a, p.rgba[o + 1] as f64 * a, p.rgba[o + 2] as f64 * a, a]
    };
    // the shadow and the black box (as draw(): only with a shadow)
    let sm = if lk.shadow > 0.0 { ShadowMap::get(lk, w, h, (lk.shadow / 2.0).max(0.01), lk.dy, 0.55 * alpha) } else { None };
    let bb = if lk.shadow > 0.0 { Some(box_bounds(lk, 1.0, w, h)) } else { None };
    let binner = clip_inner(lk, &ib, 0, w);
    let clipped = lk.radius > 0.0 || lk.border > 0.0 || lk.cut;
    let half = lk.border / 2.0;
    let bord = if lk.border > 0.0 { Some(box_bounds(lk, half + 2.0, w, h)) } else { None };
    let reach = half + lk.radius + 2.0;
    let bgf = [bg[0] as f64, bg[1] as f64, bg[2] as f64];
    let div = if nu * nv > 1 { Some((nu * nv) as f64) } else { None };
    let cut_at = |x: usize, cy: f64| { let (bx, by) = box_at(lk, &ib, x as f64 + 0.5, cy); (0.5 - rr_dist(bx, by, lk.w, lk.h, lk.radius)).clamp(0.0, 1.0) };
    let row_px = |y: usize, put: &mut dyn FnMut(usize, [f64; 3])| {
        let cy = y as f64 + 0.5;
        let span = binner(cy);
        let inside = |x: usize| span.is_some_and(|(a, b)| x >= a && x < b);
        let shade = sm.as_ref().and_then(|m| m.row(y).map(|d| (m.x0, d)));
        let bbrow = bb.filter(|&(_, _, y0, y1)| y >= y0 && y < y1);
        let prow = y >= py0 && y < py1 && { let v = vrow[y - py0]; v >= r[1] && v < r[3] };
        let srows: Vec<(Vec<[f64; 4]>, Vec<[f64; 4]>, f64)> = if prow { let j = y - py0; (0..nv).map(|t| { let (y0, y1, fy) = tv[j * nv + t];
            let pre = |sy: usize| -> Vec<[f64; 4]> { (lo..=hi).map(|sx| fetch(sx, sy)).collect() };
            (pre(y0), if y1 == y0 { Vec::new() } else { pre(y1) }, fy) }).collect() } else { Vec::new() };
        let brow = bord.filter(|&(_, _, y0, y1)| y >= y0 && y < y1);
        // the border can't reach the middle of the box (as draw_border skips it)
        let bskip = brow.and_then(|_| { if !(ib[1] == 0.0 && ib[2] == 0.0) { return None; }
            let by = (ib[1] * 0.5 + ib[3] * cy + ib[5]) * lk.h;
            if (lk.h / 2.0 - by.abs()) <= reach { return None; }
            let sx = ib[0] * lk.w; if sx <= 0.0 { return None; }
            let lim = lk.w / 2.0 - reach;
            let c = |bx: f64| (bx / lk.w - ib[4]) / ib[0] - 0.5;
            let (a, b) = (c(-lim).ceil().max(0.0) as usize + 1, (c(lim).floor().min(w as f64) as usize).saturating_sub(1));
            if b > a { Some((a, b)) } else { None } });
        for x in 0..w {
            let mut out = bgf;
            if let Some((sx0, dk)) = shade { if x >= sx0 && x < sx0 + dk.len() { let a = dk[x - sx0]; if a != 0.0 { for ch in 0..3 { out[ch] *= 1.0 - a; } } } }
            if let Some((bx0, bx1, _, _)) = bbrow { if x >= bx0 && x < bx1 {
                let cov = if inside(x) { 1.0 * alpha } else { cut_at(x, cy) * alpha };
                for ch in 0..3 { out[ch] *= 1.0 - cov; }
            } }
            if prow && x >= px0 && x < px1 { let u = ucol[x - px0]; if u >= r[0] && u < r[2] {
                let cov = if !clipped || inside(x) { 1.0 } else { cut_at(x, cy) };
                if cov > 0.0 {
                    let mut s = [0.0; 4];
                    for (ra, rb, fy) in &srows {
                        let rb = if rb.is_empty() { ra } else { rb };
                        let fy = *fy;
                        for i in 0..nu {
                            let (x0, x1, fx) = tu[(x - px0) * nu + i];
                            let (a, b, c, d) = (ra[x0 - lo], ra[x1 - lo], rb[x0 - lo], rb[x1 - lo]);
                            for k in 0..4 { s[k] += (a[k] * (1.0 - fx) + b[k] * fx) * (1.0 - fy) + (c[k] * (1.0 - fx) + d[k] * fx) * fy; }
                        }
                    }
                    if let Some(n) = div { for k in 0..4 { s[k] /= n; } }
                    let k = cov * alpha;
                    for ch in 0..3 { out[ch] = s[ch] * k + out[ch] * (1.0 - s[3] * k); }
                }
            } }
            if let Some((bx0, bx1, _, _)) = brow { if x >= bx0 && x < bx1 && !bskip.is_some_and(|(a, b)| x >= a && x < b) {
                let (bx, by) = box_at(lk, &ib, x as f64 + 0.5, cy);
                let dd = if lk.radius > 0.0 { rr_dist(bx, by, lk.w, lk.h, lk.radius) } else { (bx.abs() - lk.w / 2.0).max(by.abs() - lk.h / 2.0) }.abs();
                let cov = (half - dd + 0.5).clamp(0.0, 1.0).min(lk.border) * alpha;
                if cov > 0.0 { for ch in 0..3 { out[ch] = lk.border_rgb[ch] as f64 * cov + out[ch] * (1.0 - cov); } }
            } }
            for &(ox, oy, ow, oh, rgba) in over {
                if x < ox || x >= ox + ow || y < oy || y >= oy + oh { continue; }
                let q = ((y - oy) * ow + (x - ox)) * 4;
                let a = A255[rgba[q + 3] as usize];
                if a <= 0.0 { continue; }
                for ch in 0..3 { out[ch] = rgba[q + ch] as f64 * a + out[ch] * (1.0 - a); }
            }
            put(x, out);
        }
    };
    match into {
        Some(acc) => { par_rows(acc, w, |y, row| row_px(y, &mut |x, out| row[x] = out)); Some(Vec::new()) }
        None => Some(par_new(w * h * 4, w * 4, |y, row| row_px(y, &mut |x, out| {
            let o = &mut row[x * 4..x * 4 + 4];
            for ch in 0..3 { o[ch].write(out[ch].round().clamp(0.0, 255.0) as u8); }
            o[3].write(255);
        }))),
    }
}

// tests only: draw every picture the long way, to check the short ways give the same bytes
thread_local! { pub static SLOW_ONLY: std::cell::Cell<bool> = const { std::cell::Cell::new(false) }; }
fn slow_only() -> bool { SLOW_ONLY.with(|c| c.get()) }
/// x / 255 for each byte, as `x as f64 / 255.0` gives it (made at compile time)
static A255: [f64; 256] = { let mut t = [0.0; 256]; let mut i = 0; while i < 256 { t[i] = i as f64 / 255.0; i += 1; } t };

/// A layer that's a place in the stack for the editor's own drawing (1.13: a background graphic): src SLOT + which.
pub const SLOT: usize = 1 << 40;
/// The slot layer `k` (its drawing comes on the overlay stream, marked for it).
pub fn slot_layer(k: usize) -> Layer { Layer { src: SLOT + k, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], rect: [0.0, 0.0, 1.0, 1.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None } }
/// draw, with `then` laying more over the canvas (RGB 0..255) before it's made bytes (1.12: the editor's drawing).
/// `at(Some(k), acc)` where slot layer k is (the editor's drawing in the stack), `at(None, acc)` over everything at the end.
pub fn draw_then(w: usize, h: usize, bg: [u8; 3], pictures: &[Picture], layers: &[Layer], mut at: impl FnMut(Option<usize>, &mut [[f64; 3]])) -> Vec<u8> {
    // (1.15: filled and read out over the cores)
    let bgf = [bg[0] as f64, bg[1] as f64, bg[2] as f64];
    // (1.19) the frame's working buffer is kept between frames: a fresh one is ~170 MB at 4K that the system has to
    // hand over (and take back) every frame, which cost as much as drawing it. Filled anew each time.
    let mut acc: Vec<[f64; 3]> = ACC_POOL.lock().ok().and_then(|mut p| p.pop()).unwrap_or_default();
    if acc.len() != w * h { acc.clear(); acc.resize(w * h, bgf); }
    // (1.19) the first layer a picture in its box: the background and it in one pass, then the rest as before
    let first = match layers.first() { Some(l) if l.mask.is_none() => draw_framed(w, h, bg, pictures, l, &[], Some(&mut acc)).is_some(), _ => false };
    if !first { par_rows(&mut acc, w, |_, row| row.fill(bgf)); }
    let out = draw_into(&mut acc, w, h, pictures, if first { &layers[1..] } else { layers }, &mut at);
    if let Ok(mut p) = ACC_POOL.lock() { if p.len() < 2 { p.push(acc); } }
    out
}

/// (1.19) working buffers kept for the next frame (two: an export draws one frame at a time; a part's next core may overlap)
static ACC_POOL: std::sync::Mutex<Vec<Vec<[f64; 3]>>> = std::sync::Mutex::new(Vec::new());

fn draw_into(mut acc: &mut Vec<[f64; 3]>, w: usize, h: usize, pictures: &[Picture], layers: &[Layer], at: &mut impl FnMut(Option<usize>, &mut [[f64; 3]])) -> Vec<u8> {
    for l in layers {
        // a transition's shape (1.13): what the layer draws is kept only inside it, as the canvas's clip
        let before = l.mask.as_ref().map(|_| acc.clone());
        'one: {
        // pointer effects (1.11): shapes over what's drawn so far
        if l.src >= SLOT && l.src != usize::MAX { at(Some(l.src - SLOT), &mut acc); break 'one; }
        if let Some(ink) = &l.ink { crate::ink::draw(&mut acc, w, h, ink, l.alpha.clamp(0.0, 1.0)); break 'one; }
        if let Some(rgb) = l.fill {
            let a = l.alpha.clamp(0.0, 1.0);
            if a > 0.0 { for o in acc.iter_mut() { for ch in 0..3 { o[ch] = rgb[ch] as f64 * a + o[ch] * (1.0 - a); } } }
            break 'one;
        }
        let Some(p) = pictures.get(l.src) else { break 'one };
        // its filters first (1.7), at the size it's shown, as the editor's GPU pass does
        let graded;
        let p = match &l.grade { Some(g) => { graded = crate::grade::grade(p, g, g.matte.and_then(|(s, _)| pictures.get(s))); &graded } None => p };
        if p.w == 0 || p.h == 0 || l.alpha <= 0.0 { break 'one; }
        let [a, b, c, d, e, f] = l.m;
        let det = a * d - b * c;
        if det.abs() < 1e-12 { break 'one; }
        // canvas → source
        let (ia, ib, ic, id) = (d / det, -b / det, -c / det, a / det);
        let (ie, if_) = (-(ia * e + ic * f), -(ib * e + id * f));
        // how many canvas pixels one source pixel spans, along the source's two axes
        let (su, sv) = (a.hypot(b), c.hypot(d));
        let r = l.rect;
        // the box: its shadow and the black under it first (as the canvas fills the shape with the shadow on)
        let look = l.look.as_ref().and_then(|lk| invert(&lk.b).map(|ib| (lk, ib)));
        if let Some((lk, ib)) = &look { if lk.only_border { draw_border(&mut acc, w, h, lk, ib, l.alpha); break 'one; } }
        // a filtered picture is drawn on a layer of its own first (with room round it for the blur to spread into)
        let filt = l.filter.as_ref().filter(|f| f.blur > 0.05 || (f.bright - 1.0).abs() > 1e-9 || (f.sat - 1.0).abs() > 1e-9);
        let fblur = filt.map(|f| if f.blur > 0.05 { f.blur } else { 0.0 }).unwrap_or(0.0);
        if let Some((lk, ib)) = &look {
            if lk.shadow > 0.0 && fblur > 0.0 {
                // (1.15) blurred, as the canvas draws it: the black box blurred, its shadow cast from that
                soft_box(&mut acc, w, h, lk, ((lk.shadow / 2.0).powi(2) + fblur * fblur).sqrt(), lk.dy, 0.55 * l.alpha);
                soft_box(&mut acc, w, h, lk, fblur, 0.0, l.alpha);
            } else if lk.shadow > 0.0 {
                shadow(&mut acc, w, h, lk, l.alpha);
                // (1.19) shared out over the cores: each pixel on its own, so the same answer
                let (x0, x1, y0, y1) = box_bounds(lk, 1.0, w, h);
                let inner = clip_inner(lk, ib, x0, x1);
                let slow = slow_only();
                if x1 > x0 && y1 > y0 { let alpha = l.alpha; par_rows(&mut acc[y0 * w..y1 * w], w, |yy, row| { let y = y0 + yy;
                    let span = if slow { None } else { inner(y as f64 + 0.5) };
                    for x in x0..x1 {
                    let cov = if span.is_some_and(|(a, b)| x >= a && x < b) { 1.0 * alpha } else {
                        let (bx, by) = box_at(lk, ib, x as f64 + 0.5, y as f64 + 0.5);
                        (0.5 - rr_dist(bx, by, lk.w, lk.h, lk.radius)).clamp(0.0, 1.0) * alpha };
                    let o = &mut row[x];
                    for ch in 0..3 { o[ch] *= 1.0 - cov; }
                } }); }
            }
        }
        if look.as_ref().is_some_and(|(lk, _)| lk.only_shadow) { break 'one; }
        let clip = look.as_ref().filter(|(lk, _)| lk.radius > 0.0 || lk.border > 0.0 || lk.cut);
        let square = (b.abs() < 1e-9 && c.abs() < 1e-9) || (a.abs() < 1e-9 && d.abs() < 1e-9);
        let corners = [(r[0], r[1]), (r[2], r[1]), (r[0], r[3]), (r[2], r[3])];
        let xs = corners.iter().map(|&(u, v)| a * u + c * v + e);
        let ys = corners.iter().map(|&(u, v)| b * u + d * v + f);
        let (x0, x1) = xs.fold((f64::MAX, f64::MIN), |(lo, hi), x| (lo.min(x), hi.max(x)));
        let (y0, y1) = ys.fold((f64::MAX, f64::MIN), |(lo, hi), y| (lo.min(y), hi.max(y)));
        let (px0, px1) = ((x0.floor() - 1.0).max(0.0) as usize, ((x1.ceil() + 1.0).min(w as f64)).max(0.0) as usize);
        let (py0, py1) = ((y0.floor() - 1.0).max(0.0) as usize, ((y1.ceil() + 1.0).min(h as f64)).max(0.0) as usize);
        // a picture made smaller is averaged over each canvas pixel's footprint: bilinear samples spread over the part
        // of it that one bilinear sample doesn't already cover (1/s − 1 source pixels: none at full size, 1 at half
        // size, which makes an exact 2 × 2 average, 3 at a quarter, an exact 4 × 4)
        let spread = |s: f64| { let w = (1.0 / s - 1.0).max(0.0); if w < 1e-3 { (1usize, 0.0) } else { ((w.ceil() as usize + 1).min(9), w) } };
        let ((nu, wu), (nv, wv)) = (spread(su), spread(sv));
        let at = |i: usize, n: usize, w: f64| if n == 1 { 0.0 } else { -w / 2.0 + w * i as f64 / (n - 1) as f64 };
        let pad = filt.map(|f| (f.blur * 3.0).ceil() as usize + 1).unwrap_or(0);
        let (bx0, bx1, by0, by1) = (px0.saturating_sub(pad), (px1 + pad).min(w), py0.saturating_sub(pad), (py1 + pad).min(h));
        let bw = bx1.saturating_sub(bx0);
        let mut buf: Vec<[f64; 4]> = if filt.is_some() { vec![[0.0; 4]; bw * by1.saturating_sub(by0)] } else { Vec::new() };
        // one pixel of the picture: its colour (premultiplied) and how much of the canvas pixel it covers. Every pixel
        // is worked out on its own, so the rows are shared out over the cores (1.9) and the answer is the same
        // a picture that's only moved and scaled (the usual case): where each column and each row samples the source
        // is the same all the way down and across, so it's worked out once per column and per row, not per pixel. The
        // same sums in the same order as sample(), so the same answer, several times faster (1.9)
        let sep = b == 0.0 && c == 0.0;
        let taps = |q: f64, n: usize, span: f64, lo: f64, hi: f64, size: usize| -> Vec<(usize, usize, f64)> {
            (0..n).map(|i| {
                let q = if n == 1 { q } else { q + at(i, n, span) };
                let qq = q.clamp(lo + 0.5, (hi - 0.5).max(lo + 0.5)) - 0.5;
                let q0 = qq.floor();
                let (i0, i1) = ((q0 as i64).clamp(0, size as i64 - 1) as usize, (q0 as i64 + 1).clamp(0, size as i64 - 1) as usize);
                (i0, i1, qq - q0)
            }).collect()
        };
        let (mut ucol, mut vrow, mut tu, mut tv) = (Vec::new(), Vec::new(), Vec::new(), Vec::new());
        if sep {
            for x in px0..px1 { let u = ia * (x as f64 + 0.5) + ic * 0.5 + ie; ucol.push(u); tu.extend(taps(u, nu, wu, r[0], r[2], p.w)); }
            for y in py0..py1 { let v = ib * 0.5 + id * (y as f64 + 0.5) + if_; vrow.push(v); tv.extend(taps(v, nv, wv, r[1], r[3], p.h)); }
        }
        let fetch = |x: usize, y: usize| -> [f64; 4] {
            let o = (y * p.w + x) * 4;
            let a = p.rgba[o + 3] as usize; let a = A255[a];
            [p.rgba[o] as f64 * a, p.rgba[o + 1] as f64 * a, p.rgba[o + 2] as f64 * a, a]
        };
        // (1.15) filtered: cut to the box after the filter, as the canvas clips what its filter made
        let pclip = if filt.is_some() { None } else { clip };
        let pixel = |x: usize, y: usize| -> Option<([f64; 4], f64)> {
                let (cx, cy) = (x as f64 + 0.5, y as f64 + 0.5);
                if sep {
                    let (u, v) = (ucol[x - px0], vrow[y - py0]);
                    if !(u >= r[0] && u < r[2] && v >= r[1] && v < r[3]) { return None; }
                    let cov = match &pclip { Some((lk, ib)) => { let (bx, by) = box_at(lk, ib, cx, cy); (0.5 - rr_dist(bx, by, lk.w, lk.h, lk.radius)).clamp(0.0, 1.0) } None => 1.0 };
                    if cov <= 0.0 { return None; }
                    let mut s = [0.0; 4];
                    for j in 0..nv {
                        let (y0, y1, fy) = tv[(y - py0) * nv + j];
                        for i in 0..nu {
                            let (x0, x1, fx) = tu[(x - px0) * nu + i];
                            let (a, b, c, d) = (fetch(x0, y0), fetch(x1, y0), fetch(x0, y1), fetch(x1, y1));
                            for k in 0..4 { s[k] += (a[k] * (1.0 - fx) + b[k] * fx) * (1.0 - fy) + (c[k] * (1.0 - fx) + d[k] * fx) * fy; }
                        }
                    }
                    if nu * nv > 1 { let n = (nu * nv) as f64; for k in 0..4 { s[k] /= n; } }
                    return Some((s, cov));
                }
                let (u, v) = (ia * cx + ic * cy + ie, ib * cx + id * cy + if_);
                // how much of this canvas pixel the picture covers. Straight (not turned, or turned a quarter): a pixel is
                // in when its centre is, hard edges, as the browser's canvas draws it; turned: each edge smooth.
                let cov = if square {
                    if u >= r[0] && u < r[2] && v >= r[1] && v < r[3] { 1.0 } else { 0.0 }
                } else {
                    (0.5 + (u - r[0]) * su).clamp(0.0, 1.0) * (0.5 + (r[2] - u) * su).clamp(0.0, 1.0)
                        * (0.5 + (v - r[1]) * sv).clamp(0.0, 1.0) * (0.5 + (r[3] - v) * sv).clamp(0.0, 1.0)
                };
                // rounded corners (or a border): the picture is cut to the box with smooth edges
                let cov = match &pclip { Some((lk, ib)) => { let (bx, by) = box_at(lk, ib, cx, cy); cov * (0.5 - rr_dist(bx, by, lk.w, lk.h, lk.radius)).clamp(0.0, 1.0) } None => cov };
                if cov <= 0.0 { return None; }
                let mut s = [0.0; 4];
                if nu == 1 && nv == 1 { s = sample(p, &r, u, v); } else {
                    for j in 0..nv {
                        for i in 0..nu {
                            let q = sample(p, &r, u + at(i, nu, wu), v + at(j, nv, wv));
                            for k in 0..4 { s[k] += q[k]; }
                        }
                    }
                    let n = (nu * nv) as f64;
                    for k in 0..4 { s[k] /= n; }
                }
                Some((s, cov))
        };
        // (1.19) a picture only moved and scaled: the source rows a canvas row reads (two a tap) are made
        // premultiplied once per row, and the box's edge is only measured near it. The same sums in the same order as
        // pixel(), so the same bytes. Hands each pixel the picture covers to `emit`, as pixel() would give it
        let fast = sep && px1 > px0 && !slow_only();
        let inner = pclip.as_ref().map(|(lk, ib)| clip_inner(lk, ib, px0, px1));
        let (lo, hi) = tu.iter().fold((usize::MAX, 0), |(lo, hi), t| (lo.min(t.0).min(t.1), hi.max(t.1).max(t.0)));
        let row_of = |j: usize, emit: &mut dyn FnMut(usize, [f64; 4], f64)| {
            let y = py0 + j;
            if !fast { for x in px0..px1 { if let Some((s, cov)) = pixel(x, y) { emit(x, s, cov); } } return; }
            let v = vrow[j];
            if !(v >= r[1] && v < r[3]) { return; }
            let pre = |sy: usize| -> Vec<[f64; 4]> { (lo..=hi).map(|sx| fetch(sx, sy)).collect() };
            let srows: Vec<(Vec<[f64; 4]>, Vec<[f64; 4]>, f64)> = (0..nv).map(|t| { let (y0, y1, fy) = tv[j * nv + t]; (pre(y0), if y1 == y0 { Vec::new() } else { pre(y1) }, fy) }).collect();
            let cy = y as f64 + 0.5;
            let span = inner.as_ref().and_then(|f| f(cy));
            let div = if nu * nv > 1 { Some((nu * nv) as f64) } else { None };
            for x in px0..px1 {
                let u = ucol[x - px0];
                if !(u >= r[0] && u < r[2]) { continue; }
                let cov = match &pclip {
                    Some((lk, ib)) => if span.is_some_and(|(a, b)| x >= a && x < b) { 1.0 } else {
                        let (bx, by) = box_at(lk, ib, x as f64 + 0.5, cy); (0.5 - rr_dist(bx, by, lk.w, lk.h, lk.radius)).clamp(0.0, 1.0) },
                    None => 1.0 };
                if cov <= 0.0 { continue; }
                let mut s = [0.0; 4];
                for (ra, rb, fy) in &srows {
                    let rb = if rb.is_empty() { ra } else { rb };
                    let fy = *fy;
                    for i in 0..nu {
                        let (x0, x1, fx) = tu[(x - px0) * nu + i];
                        let (a, b, c, d) = (ra[x0 - lo], ra[x1 - lo], rb[x0 - lo], rb[x1 - lo]);
                        for k in 0..4 { s[k] += (a[k] * (1.0 - fx) + b[k] * fx) * (1.0 - fy) + (c[k] * (1.0 - fx) + d[k] * fx) * fy; }
                    }
                }
                if let Some(n) = div { for k in 0..4 { s[k] /= n; } }
                emit(x, s, cov);
            }
        };
        if filt.is_some() {
            if py1 > py0 && bw > 0 {
                let (r0, r1) = ((py0 - by0) * bw, (py1 - by0) * bw);
                par_rows(&mut buf[r0..r1], bw, |j, row| row_of(j, &mut |x, s, cov| row[x - bx0] = [s[0] * cov, s[1] * cov, s[2] * cov, s[3] * cov]));
            }
        } else if py1 > py0 {
            let alpha = l.alpha;
            par_rows(&mut acc[py0 * w..py1 * w], w, |j, row| row_of(j, &mut |x, s, cov| {
                let k = cov * alpha;
                let o = &mut row[x];
                for ch in 0..3 { o[ch] = s[ch] * k + o[ch] * (1.0 - s[3] * k); }
            }));
        }
        // the filter, then the layer laid down at its opacity (1.19: the rows shared out over the cores, the cut to
        // the box only measured near its edge; a cut of exactly 1 leaves the numbers as they are)
        if let Some(fl) = filt {
            let bh = by1.saturating_sub(by0);
            apply_filter(&mut buf, bw, bh, fl);
            let cinner = clip.as_ref().map(|(lk, ib)| clip_inner(lk, ib, bx0, bx1));
            let (alpha, buf, slow) = (l.alpha, &buf, slow_only());
            if bh > 0 && bw > 0 { par_rows(&mut acc[by0 * w..(by0 + bh) * w], w, |y, arow| {
                let cy = (by0 + y) as f64 + 0.5;
                let span = if slow { None } else { cinner.as_ref().and_then(|f| f(cy)) };
                for x in 0..bw {
                    let mut q = buf[y * bw + x];
                    if q[3] <= 0.0 { continue; }
                    if let Some((lk, ib)) = &clip {
                        if !span.is_some_and(|(a, b)| bx0 + x >= a && bx0 + x < b) {
                            let (bx, by) = box_at(lk, ib, (bx0 + x) as f64 + 0.5, cy);
                            let k = (0.5 - rr_dist(bx, by, lk.w, lk.h, lk.radius)).clamp(0.0, 1.0);
                            if k <= 0.0 { continue; }
                            for v in q.iter_mut() { *v *= k; }
                        }
                    }
                    let o = &mut arow[bx0 + x];
                    for ch in 0..3 { o[ch] = q[ch] * alpha + o[ch] * (1.0 - q[3] * alpha); }
                }
            }); }
        }
        // the border: a line border px wide along the box's edge, half in, half out
        if let Some((lk, ib)) = &look {
            match filt { Some(fl) if lk.border > 0.0 => filtered_border(&mut acc, w, h, lk, ib, l.alpha, fl), _ => draw_border(&mut acc, w, h, lk, ib, l.alpha) }
        }
        }
        if let (Some(mask), Some(before)) = (&l.mask, before) {
            // slot masks (1.15): the editor's drawing for each, over black
            let slots: Vec<Vec<[f64; 3]>> = mask.iter().filter_map(|s| if let MaskShape::Slot(k) = s { let mut b = vec![[0.0f64; 3]; w * h]; at(Some(*k), &mut b); Some(b) } else { None }).collect();
            apply_mask(&mut acc, &before, w, mask, &slots);
        }
    }
    at(None, acc);
    let acc = &*acc;
    par_new(w * h * 4, w * 4, |y, row| for (x, o) in row.chunks_exact_mut(4).enumerate() {
        let c = acc[y * w + x];
        for ch in 0..3 { o[ch].write(c[ch].round().clamp(0.0, 255.0) as u8); }
        o[3].write(255);
    })
}

#[cfg(test)]
mod look_exact {
    use super::*;
    // the border as it was drawn before 1.19 (every pixel of the box, one core): the new one must give the same bytes
    fn border_ref(acc: &mut [[f64; 3]], w: usize, h: usize, lk: &Look, ib: &[f64; 6], alpha: f64) {
        let half = lk.border / 2.0;
        let (x0, x1, y0, y1) = box_bounds(lk, half + 2.0, w, h);
        for y in y0..y1 { for x in x0..x1 {
            let (bx, by) = box_at(lk, ib, x as f64 + 0.5, y as f64 + 0.5);
            let d = if lk.radius > 0.0 { rr_dist(bx, by, lk.w, lk.h, lk.radius) } else { (bx.abs() - lk.w / 2.0).max(by.abs() - lk.h / 2.0) }.abs();
            let cov = (half - d + 0.5).clamp(0.0, 1.0).min(lk.border) * alpha;
            if cov <= 0.0 { continue; }
            let o = &mut acc[y * w + x];
            for ch in 0..3 { o[ch] = lk.border_rgb[ch] as f64 * cov + o[ch] * (1.0 - cov); }
        } }
    }
    #[test]
    fn row_path_same_as_pixel_path() {
        // pictures of every kind of alpha, at and above their own size, plain, rounded, bordered, shadowed, cut,
        // flipped, under half opacity: the per-row path (1.19) against the per-pixel one
        let (sw, sh, w, h) = (157usize, 103usize, 331usize, 219usize);
        let pic = Picture { w: sw, h: sh, rgba: (0..sw * sh).flat_map(|i| [(i * 7) as u8, (i >> 3) as u8, (i * 13 >> 2) as u8, if i % 5 == 0 { 255 } else { (i * 31) as u8 }]).collect() };
        let pics = [pic];
        let mut n = 0;
        for k in [1.0, 1.37, 1.9, 0.85, 0.5, 0.31] { for (radius, border, shadow, cut) in [(0.0, 0.0, 0.0, false), (14.0, 0.0, 0.0, false), (9.0, 3.0, 0.0, false), (20.0, 0.0, 12.0, false), (0.0, 0.0, 0.0, true), (40.0, 2.0, 8.0, true)] {
            for flip in [false, true] { for alpha in [1.0, 0.6] { for filter in [None, Some(Filter { blur: 0.0, bright: 1.3, sat: 0.7 }), Some(Filter { blur: 2.5, bright: 1.0, sat: 1.0 })] {
                let (bw, bh) = (sw as f64 * k, sh as f64 * k);
                let sx = if flip { -k } else { k };
                let m = [sx, 0.0, 0.0, k, (w as f64 - bw) / 2.0 + if flip { bw } else { 0.0 } + 3.3, (h as f64 - bh) / 2.0 - 1.7];
                let bx = [if flip { -bw } else { bw }, 0.0, 0.0, bh, w as f64 / 2.0 + 3.3, h as f64 / 2.0 - 1.7];
                let lk = Look { b: bx, w: bw, h: bh, radius, border, border_rgb: [255, 200, 9], shadow, dy: shadow * 0.25, cut, only_border: false, only_shadow: false };
                let lay = Layer { src: 0, alpha, m, rect: [0.0, 0.0, sw as f64, sh as f64], look: if radius + border + shadow > 0.0 || cut { Some(lk) } else { None }, fill: None, filter, grade: None, ink: None, mask: None };
                let fast = draw(w, h, [20, 30, 40], &pics, std::slice::from_ref(&lay));
                SLOW_ONLY.with(|c| c.set(true));
                let slow = draw(w, h, [20, 30, 40], &pics, std::slice::from_ref(&lay));
                SLOW_ONLY.with(|c| c.set(false));
                assert!(fast == slow, "differs: k {k} radius {radius} border {border} shadow {shadow} cut {cut} flip {flip} alpha {alpha}");
                n += 1;
            } } }
        } }
        assert_eq!(n, 432);
    }
    #[test]
    fn blur_same_as_before() {
        // the blur as it was before 1.19 (one pixel at a time along the rows): the new one must give the same numbers
        fn blur_ref(buf: &mut [[f64; 4]], bw: usize, bh: usize, sigma: f64) {
            let r = (sigma * 3.0).ceil() as i64;
            let k: Vec<f64> = (-r..=r).map(|i| (-(i * i) as f64 / (2.0 * sigma * sigma)).exp()).collect();
            let ks: f64 = k.iter().sum();
            let mut t = vec![[0f64; 4]; bw * bh];
            for y in 0..bh { for x in 0..bw {
                let mut acc = [0.0; 4];
                for (j, kv) in k.iter().enumerate() { let xx = x as i64 + j as i64 - r; if xx >= 0 && (xx as usize) < bw { let q = buf[y * bw + xx as usize]; for c in 0..4 { acc[c] += q[c] * kv; } } }
                for c in 0..4 { t[y * bw + x][c] = acc[c] / ks; }
            } }
            for y in 0..bh { let mut acc = vec![[0.0f64; 4]; bw];
                for (j, kv) in k.iter().enumerate() { let yy = y as i64 + j as i64 - r; if yy < 0 || yy as usize >= bh { continue; }
                    for x in 0..bw { let q = t[yy as usize * bw + x]; for c in 0..4 { acc[x][c] += q[c] * kv; } } }
                for x in 0..bw { for c in 0..4 { buf[y * bw + x][c] = acc[x][c] / ks; } } }
        }
        for (bw, bh, sigma) in [(301usize, 97usize, 6.0), (40, 33, 2.5), (9, 7, 4.0), (513, 200, 11.3)] {
            let src: Vec<[f64; 4]> = (0..bw * bh).map(|i| [(i * 7 % 255) as f64 * 0.7, (i * 3 % 255) as f64, ((i >> 2) % 255) as f64 * 0.3, (i % 13) as f64 / 12.0]).collect();
            let (mut a, mut b) = (src.clone(), src);
            apply_filter(&mut a, bw, bh, &Filter { blur: sigma, bright: 1.0, sat: 1.0 });
            blur_ref(&mut b, bw, bh, sigma);
            assert!(a == b, "blur differs at {bw}x{bh} sigma {sigma}");
        }
    }
    #[test]
    fn border_same_as_before() {
        let (w, h) = (403usize, 297usize);
        let boxes = [[300.3, 0.0, 0.0, 200.7, 201.1, 150.4], [-300.0, 0.0, 0.0, 200.0, 200.0, 150.0], [290.0, 12.0, -8.0, 190.0, 205.0, 148.0], [500.0, 0.0, 0.0, 400.0, 180.0, 120.0], [30.0, 0.0, 0.0, 20.0, 60.0, 70.0]];
        for b in boxes { for (radius, border) in [(0.0, 3.0), (18.0, 4.5), (60.0, 1.0), (0.0, 30.0)] {
            let lk = Look { b, w: b[0].hypot(b[1]), h: b[2].hypot(b[3]), radius, border, border_rgb: [250, 20, 90], shadow: 0.0, dy: 0.0, cut: false, only_border: false, only_shadow: false };
            let ib = invert(&lk.b).unwrap();
            let mut a = vec![[0.3f64, 0.5, 0.7]; w * h]; let mut c = a.clone();
            draw_border(&mut a, w, h, &lk, &ib, 0.8); border_ref(&mut c, w, h, &lk, &ib, 0.8);
            assert!(a == c, "border differs for box {b:?} radius {radius} border {border}");
        } }
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_blurred_picture_in_a_rounded_box_is_cut_to_it_after_the_blur() {
        // white 20 × 20 in a box at (10, 10) on black, corners 4, blurred 3 px: nothing spills outside the box (as the
        // canvas clips what its filter made), and inside, near the edge, the blur has pulled in the black round it
        let pic = Picture { w: 20, h: 20, rgba: vec![255; 20 * 20 * 4] };
        let lk = Look { b: [20.0, 0.0, 0.0, 20.0, 20.0, 20.0], w: 20.0, h: 20.0, radius: 4.0, border: 0.0, border_rgb: [0, 0, 0], shadow: 0.0, dy: 0.0, cut: false, only_border: false, only_shadow: false };
        let out = draw(40, 40, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 10.0, 10.0], rect: [0.0, 0.0, 20.0, 20.0], look: Some(lk), fill: None, filter: Some(Filter { blur: 3.0, bright: 1.0, sat: 1.0 }), grade: None, ink: None, mask: None }]);
        let px = |x: usize, y: usize| out[(y * 40 + x) * 4];
        assert_eq!((px(8, 20), px(20, 8)), (0, 0), "nothing outside");
        assert!(px(20, 20) > 250 && px(10, 20) < 200 && px(10, 20) > 60, "soft inside the edge: {} {}", px(20, 20), px(10, 20));
    }

    #[test]
    fn slot_mask_cuts_by_the_editors_drawing() {
        // a red fill seen through slot 3: white, half grey and nothing over three pixels; the slot itself never drawn
        let mut l = fill_layer([255, 0, 0], 1.0);
        l.mask = Some(vec![MaskShape::Slot(3)]);
        let px = draw_then(3, 1, [0, 0, 255], &[], &[l], |k, acc| if k == Some(3) { acc[0] = [255.0; 3]; acc[1] = [127.5; 3]; });
        assert_eq!(&px[0..3], &[255, 0, 0], "all red where white");
        assert_eq!(&px[4..7], &[128, 0, 128], "half where grey");
        assert_eq!(&px[8..11], &[0, 0, 255], "the blue under it where nothing");
    }

    use super::*;
    #[test]
    fn the_plain_frame_is_draws_own_to_the_byte() {
        // pictures with see-through pixels, made bigger, smaller (averaged), moved off the edges, faded; and frames that
        // aren't plain answer None
        let pic = |w: usize, h: usize| Picture { w, h, rgba: (0..w * h).flat_map(|i| [(i * 37) as u8, (i * 11 + 5) as u8, (i >> 3) as u8, if i % 7 == 0 { 90 } else { 255 }]).collect() };
        for (k, (sw, sh, sx, sy, e, f, alpha)) in [(64, 40, 1.0, 1.0, 3.0, 2.0, 1.0), (64, 40, 1.37, 1.37, -10.3, 4.7, 1.0), (97, 61, 0.43, 0.43, 5.5, 1.25, 0.8),
            (97, 61, 0.21, 0.3, 0.0, 0.0, 1.0), (40, 40, 2.6, 1.9, -20.0, -15.0, 0.55), (33, 17, 1.02, 1.02, 0.0, 9.2, 1.0),
            // flipped side to side (1.17: a clip's Flip): the picture mirrored, the right way up
            (64, 40, -1.0, 1.0, 70.0, 2.0, 1.0), (97, 61, -0.43, 0.43, 60.5, 1.25, 0.8), (40, 40, -2.6, 1.9, 90.0, -15.0, 0.55)].into_iter().enumerate() {
            let p = pic(sw, sh);
            let l = Layer { src: 0, alpha, m: [sx, 0.0, 0.0, sy, e, f], rect: [0.0, 0.0, sw as f64, sh as f64], look: None, fill: None, filter: Some(Filter { blur: 0.0, bright: 1.0, sat: 1.0 }), grade: None, ink: None, mask: None };
            let want = draw(80, 50, [12, 200, 77], std::slice::from_ref(&p), std::slice::from_ref(&l));
            let got = draw_plain(80, 50, [12, 200, 77], std::slice::from_ref(&p), std::slice::from_ref(&l)).expect("plain");
            assert!(got == want, "case {k} differs");
        }
        let p = pic(10, 10);
        let turned = Layer { src: 0, alpha: 1.0, m: [0.9, 0.1, -0.1, 0.9, 0.0, 0.0], rect: [0.0, 0.0, 10.0, 10.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
        assert!(draw_plain(20, 20, [0; 3], std::slice::from_ref(&p), std::slice::from_ref(&turned)).is_none());
        let blurred = Layer { filter: Some(Filter { blur: 2.0, bright: 1.0, sat: 1.0 }), m: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], ..turned };
        assert!(draw_plain(20, 20, [0; 3], std::slice::from_ref(&p), std::slice::from_ref(&blurred)).is_none());
        assert!(draw_plain(20, 20, [0; 3], &[], &[]).is_none());
        // the screen with the camera in a corner, half see-through, made smaller
        let cam = pic(40, 30);
        let mk = |src: usize, alpha: f64, m: [f64; 6], rect: [f64; 4]| Layer { src, alpha, m, rect, look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
        let both = || [mk(0, 1.0, [1.1, 0.0, 0.0, 1.1, 2.0, 1.5], [0.0, 0.0, 10.0, 10.0]), mk(1, 0.7, [0.45, 0.0, 0.0, 0.45, 50.0, 30.0], [0.0, 0.0, 40.0, 30.0])];
        let ps = [p, cam];
        let want = draw(80, 50, [1, 2, 3], &ps, &both());
        assert!(draw_plain(80, 50, [1, 2, 3], &ps, &both()).expect("plain") == want, "two layers differ");
    }
    #[test]
    fn framed_in_one_pass_same_as_draw() {
        use crate::overlay::{apply_group, Step};
        let (sw, sh, w, h) = (157usize, 103usize, 331usize, 219usize);
        let pic = Picture { w: sw, h: sh, rgba: (0..sw * sh).flat_map(|i| [(i * 7) as u8, (i >> 3) as u8, (i * 13 >> 2) as u8, if i % 5 == 0 { 255 } else { (i * 31) as u8 }]).collect() };
        let pics = [pic];
        let soft = |w: usize, h: usize, s: usize| -> Vec<u8> { (0..w * h).flat_map(|i| [(i * 13 + s) as u8, 200, (i * 3) as u8, ((i * 29 + s) % 256) as u8]).collect() };
        let steps = vec![Step::Picture { x: 15, y: 13, w: 90, h: 40, rgba: soft(90, 40, 1) }, Step::Picture { x: 200, y: 150, w: 131, h: 69, rgba: soft(131, 69, 9) }];
        let over = crate::vexport::plain_over(&steps).expect("only pictures");
        let mut n = 0;
        for k in [1.0, 1.37, 0.85, 0.5] { for (radius, border, shadow, cut) in [(14.0, 0.0, 0.0, false), (9.0, 3.0, 0.0, false), (20.0, 0.0, 12.0, false), (0.0, 0.0, 0.0, true), (40.0, 2.0, 8.0, true), (0.0, 5.0, 30.0, false), (300.0, 1.0, 4.0, false), (-1.0, 0.0, 0.0, false)] {
            for flip in [false, true] { for alpha in [1.0, 0.6] { for dx in [3.3, -120.0] {
                let (bw, bh) = (sw as f64 * k, sh as f64 * k);
                let sx = if flip { -k } else { k };
                let m = [sx, 0.0, 0.0, k, (w as f64 - bw) / 2.0 + if flip { bw } else { 0.0 } + dx, (h as f64 - bh) / 2.0 - 1.7];
                let bx = [if flip { -bw } else { bw }, 0.0, 0.0, bh, w as f64 / 2.0 + dx, h as f64 / 2.0 - 1.7];
                let lk = Look { b: bx, w: bw, h: bh, radius, border, border_rgb: [255, 200, 9], shadow, dy: shadow * 0.25, cut, only_border: false, only_shadow: false };
                let lay = Layer { src: 0, alpha, m, rect: [0.0, 0.0, sw as f64, sh as f64], look: if radius < 0.0 { None } else { Some(lk) }, fill: None, filter: None, grade: None, ink: None, mask: None };
                SLOW_ONLY.with(|c| c.set(true));
                let want = draw(w, h, [20, 30, 40], &pics, std::slice::from_ref(&lay));
                let want2 = draw_then(w, h, [20, 30, 40], &pics, std::slice::from_ref(&lay), |g, acc| apply_group(acc, w, h, &steps, g));
                // and with pointer effects over it (the framed picture first, then the rest as before)
                let spot = crate::ink::Ink { m: [1.0, 0.0, 0.0, 1.0, w as f64 / 2.0, h as f64 / 2.0], clip: Some([-bw / 2.0, -bh / 2.0, bw / 2.0, bh / 2.0]), cut: None,
                    shapes: vec![crate::ink::Shape::Grad { x: 20.0, y: -10.0, r0: 33.0, r1: 50.0, c0: [0.0; 4], c1: [0.0, 0.0, 0.0, 0.6] }] };
                let two = [Layer { src: 0, alpha, m, rect: [0.0, 0.0, sw as f64, sh as f64], look: if radius < 0.0 { None } else { Some(Look { b: bx, w: bw, h: bh, radius, border, border_rgb: [255, 200, 9], shadow, dy: shadow * 0.25, cut, only_border: false, only_shadow: false }) }, fill: None, filter: None, grade: None, ink: None, mask: None },
                    Layer { ink: Some(Box::new(spot)), ..fill_layer([0, 0, 0], 1.0) }];
                let want3 = draw(w, h, [20, 30, 40], &pics, &two);
                SLOW_ONLY.with(|c| c.set(false));
                assert!(draw(w, h, [20, 30, 40], &pics, &two) == want3, "with a spotlight over it, differs: k {k} radius {radius} border {border} shadow {shadow}");
                assert!(draw(w, h, [20, 30, 40], &pics, std::slice::from_ref(&lay)) == want, "draw() differs: k {k} radius {radius} border {border} shadow {shadow}");
                let got = draw_plain(w, h, [20, 30, 40], &pics, std::slice::from_ref(&lay)).expect("framed");
                assert!(got == want, "differs: k {k} radius {radius} border {border} shadow {shadow} cut {cut} flip {flip} alpha {alpha} dx {dx}");
                let want = want2;
                let got = draw_plain_over(w, h, [20, 30, 40], &pics, std::slice::from_ref(&lay), &over).expect("framed");
                assert!(got == want, "with titles over it, differs: k {k} radius {radius} border {border} shadow {shadow}");
                n += 1;
            } } }
        } }
        assert_eq!(n, 256);
        // what it leaves to draw(): turned, filtered, just the border or the shadow
        let base = || Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], rect: [0.0, 0.0, sw as f64, sh as f64], look: Some(Look { b: [sw as f64, 0.0, 0.0, sh as f64, sw as f64 / 2.0, sh as f64 / 2.0], w: sw as f64, h: sh as f64, radius: 5.0, border: 0.0, border_rgb: [0; 3], shadow: 0.0, dy: 0.0, cut: false, only_border: false, only_shadow: false }), fill: None, filter: None, grade: None, ink: None, mask: None };
        assert!(draw_plain(w, h, [0; 3], &pics, std::slice::from_ref(&Layer { m: [0.99, 0.1, -0.1, 0.99, 0.0, 0.0], ..base() })).is_none());
        assert!(draw_plain(w, h, [0; 3], &pics, std::slice::from_ref(&Layer { filter: Some(Filter { blur: 0.0, bright: 1.2, sat: 1.0 }), ..base() })).is_none());
    }
    #[test]
    fn titles_over_the_plain_frame_are_the_working_canvass_to_the_byte() {
        use crate::overlay::{apply_group, Step};
        let pic = |w: usize, h: usize, s: usize| Picture { w, h, rgba: (0..w * h).flat_map(|i| [(i * 37 + s) as u8, (i * 11 + 5) as u8, (i >> 3) as u8, if i % 7 == 0 { 90 } else { 255 }]).collect() };
        let p = pic(64, 40, 0);
        let soft = |w: usize, h: usize, s: usize| -> Vec<u8> { (0..w * h).flat_map(|i| [(i * 13 + s) as u8, 200, (i * 3) as u8, ((i * 29 + s) % 256) as u8]).collect() };
        let steps = vec![Step::Picture { x: 5, y: 3, w: 30, h: 12, rgba: soft(30, 12, 1) }, Step::Mark(Some(2)), Step::Picture { x: 0, y: 0, w: 80, h: 50, rgba: vec![255; 80 * 50 * 4] }, Step::Mark(None),
            Step::Picture { x: 20, y: 10, w: 60, h: 40, rgba: soft(60, 40, 9) }];
        for (sx, e, f, alpha) in [(1.0, 3.0, 2.0, 1.0), (1.37, -10.3, 4.7, 0.8), (0.43, 5.5, 1.25, 1.0)] {
            let l = Layer { src: 0, alpha, m: [sx, 0.0, 0.0, sx, e, f], rect: [0.0, 0.0, 64.0, 40.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
            let want = draw_then(80, 50, [12, 200, 77], std::slice::from_ref(&p), std::slice::from_ref(&l), |g, acc| apply_group(acc, 80, 50, &steps, g));
            let over = crate::vexport::plain_over(&steps).expect("only pictures");
            assert_eq!(over.len(), 2, "the slot's picture isn't laid over the frame");
            let got = draw_plain_over(80, 50, [12, 200, 77], std::slice::from_ref(&p), std::slice::from_ref(&l), &over).unwrap();
            assert!(got == want, "differs at scale {sx}");
        }
        assert!(crate::vexport::plain_over(&[Step::Blur { sigma: 2.0, alpha: 1.0, pts: vec![(0.0, 0.0), (5.0, 0.0), (5.0, 5.0)] }]).is_none());
    }
    fn solid(w: usize, h: usize, c: [u8; 4]) -> Picture { Picture { w, h, rgba: (0..w * h).flat_map(|_| c).collect() } }
    #[test]
    fn a_picture_placed_at_half_size_and_half_faded() {
        let pic = solid(4, 4, [200, 100, 0, 255]);
        let out = draw(8, 8, [0, 0, 255], &[pic], &[Layer { src: 0, alpha: 0.5, m: [1.0, 0.0, 0.0, 1.0, 2.0, 2.0], rect: [0.0, 0.0, 4.0, 4.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None }]);
        let at = |x: usize, y: usize| &out[(y * 8 + x) * 4..(y * 8 + x) * 4 + 3];
        assert_eq!(at(3, 3), &[100, 50, 128]); // half the picture over half the blue
        assert_eq!(at(0, 0), &[0, 0, 255]);
        assert_eq!(at(6, 6), &[0, 0, 255]);
    }
    #[test]
    fn a_straight_picture_has_hard_edges_at_pixel_centres() {
        // placed from x 0.4 to 2.4: pixels 0 and 1 have their centres inside, pixel 2 (centre 2.5) doesn't
        let pic = solid(2, 2, [255, 255, 255, 255]);
        let out = draw(4, 1, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 0.4, -0.5], rect: [0.0, 0.0, 2.0, 2.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None }]);
        assert_eq!((out[0], out[4], out[8], out[12]), (255, 255, 0, 0));
    }
    #[test]
    fn a_turned_picture_has_smooth_edges() {
        // a big square turned 45° about the middle of a 9 × 9 canvas: the pixels its edge crosses are partly covered
        let pic = solid(6, 6, [255, 255, 255, 255]);
        let (co, si) = (std::f64::consts::FRAC_1_SQRT_2, std::f64::consts::FRAC_1_SQRT_2);
        let m = [co, si, -si, co, 4.5 - (co * 3.0 - si * 3.0), 4.5 - (si * 3.0 + co * 3.0)];
        let out = draw(9, 9, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m, rect: [0.0, 0.0, 6.0, 6.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None }]);
        assert_eq!(out[(4 * 9 + 4) * 4], 255);
        assert!((0..81).any(|i| out[i * 4] > 20 && out[i * 4] < 235), "some edge pixels are in between");
    }
    #[test]
    fn rounded_corners_cut_the_picture_and_a_border_goes_round_it() {
        // a 20 × 20 white picture filling a 20 × 20 box at (10, 10) on a black 40 × 40 canvas, corners 6 px, a red 2 px border
        let pic = solid(20, 20, [255, 255, 255, 255]);
        let lk = Look { b: [20.0, 0.0, 0.0, 20.0, 20.0, 20.0], w: 20.0, h: 20.0, radius: 6.0, border: 0.0, border_rgb: [255, 0, 0], shadow: 0.0, dy: 0.0, cut: false, only_border: false, only_shadow: false };
        let out = draw(40, 40, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 10.0, 10.0], rect: [0.0, 0.0, 20.0, 20.0], look: Some(lk), fill: None, filter: None, grade: None, ink: None, mask: None }]);
        let at = |x: usize, y: usize| out[(y * 40 + x) * 4];
        assert_eq!(at(20, 20), 255);
        assert_eq!(at(10, 10), 0, "the corner is cut off");
        assert_eq!(at(20, 10), 255, "the straight edge isn't");
        let pic = solid(20, 20, [255, 255, 255, 255]);
        let lk = Look { b: [20.0, 0.0, 0.0, 20.0, 20.0, 20.0], w: 20.0, h: 20.0, radius: 0.0, border: 2.0, border_rgb: [255, 0, 0], shadow: 0.0, dy: 0.0, cut: false, only_border: false, only_shadow: false };
        let out = draw(40, 40, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 10.0, 10.0], rect: [0.0, 0.0, 20.0, 20.0], look: Some(lk), fill: None, filter: None, grade: None, ink: None, mask: None }]);
        let px = |x: usize, y: usize| [out[(y * 40 + x) * 4], out[(y * 40 + x) * 4 + 1]];
        assert_eq!(px(9, 20), [255, 0], "the border outside the edge");
        assert_eq!(px(10, 20), [255, 0], "and inside it");
        assert_eq!(px(12, 20), [255, 255], "then the picture");
    }
    #[test]
    fn a_shadow_falls_below() {
        let pic = solid(10, 10, [255, 255, 255, 255]);
        let lk = Look { b: [10.0, 0.0, 0.0, 10.0, 20.0, 15.0], w: 10.0, h: 10.0, radius: 0.0, border: 0.0, border_rgb: [0, 0, 0], shadow: 8.0, dy: 2.0, cut: false, only_border: false, only_shadow: false };
        let out = draw(40, 40, [200, 200, 200], &[pic], &[Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 15.0, 10.0], rect: [0.0, 0.0, 10.0, 10.0], look: Some(lk), fill: None, filter: None, grade: None, ink: None, mask: None }]);
        let at = |x: usize, y: usize| out[(y * 40 + x) * 4];
        assert!(at(20, 22) < 170, "darker just under it: {}", at(20, 22));
        assert!(at(20, 7) > at(20, 22), "less above than below");
        assert_eq!(at(2, 2), 200, "nothing far away");
    }
    #[test]
    fn a_dip_lays_a_colour_over_everything() {
        let pic = solid(4, 4, [0, 0, 255, 255]);
        let out = draw(4, 4, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], rect: [0.0, 0.0, 4.0, 4.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None }, fill_layer([255, 255, 255], 0.25)]);
        assert_eq!(&out[0..3], &[64, 64, 255]);
    }
    #[test]
    fn a_stabilized_picture_is_cut_to_its_box() {
        // the picture drawn twice its size around the box's middle, but cut to the 10 × 10 box at (5, 5)
        let pic = solid(10, 10, [255, 255, 255, 255]);
        let lk = Look { b: [10.0, 0.0, 0.0, 10.0, 10.0, 10.0], w: 10.0, h: 10.0, radius: 0.0, border: 0.0, border_rgb: [0, 0, 0], shadow: 0.0, dy: 0.0, cut: true, only_border: false, only_shadow: false };
        let out = draw(20, 20, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [2.0, 0.0, 0.0, 2.0, 0.0, 0.0], rect: [0.0, 0.0, 10.0, 10.0], look: Some(lk), fill: None, filter: None, grade: None, ink: None, mask: None }]);
        let at = |x: usize, y: usize| out[(y * 20 + x) * 4];
        assert_eq!(at(10, 10), 255);
        assert_eq!(at(2, 2), 0, "outside the box: cut");
        assert_eq!(at(17, 17), 0);
    }
    #[test]
    fn brightness_and_saturate_are_the_css_ones() {
        // brightness(2) then saturate(0): (100, 50, 0) → (200, 100, 0) → the CSS grey 0.213·200 + 0.715·100 = 114.1
        let pic = solid(4, 4, [100, 50, 0, 255]);
        let out = draw(4, 4, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0], rect: [0.0, 0.0, 4.0, 4.0], look: None, fill: None, filter: Some(Filter { blur: 0.0, bright: 2.0, sat: 0.0 }), grade: None, ink: None, mask: None }]);
        assert_eq!(&out[4 * 5..4 * 5 + 3], &[114, 114, 114]);
    }
    #[test]
    fn a_blur_spreads_a_picture_softly() {
        let pic = solid(10, 10, [255, 255, 255, 255]);
        let out = draw(30, 30, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [1.0, 0.0, 0.0, 1.0, 10.0, 10.0], rect: [0.0, 0.0, 10.0, 10.0], look: None, fill: None, filter: Some(Filter { blur: 2.0, bright: 1.0, sat: 1.0 }), grade: None, ink: None, mask: None }]);
        let at = |x: usize, y: usize| out[(y * 30 + x) * 4];
        assert!(at(15, 15) > 240, "the middle stays white: {}", at(15, 15));
        assert!((100..160).contains(&at(10, 15)), "half at the edge: {}", at(10, 15));
        assert!(at(6, 15) > 0 && at(6, 15) < 30, "a little spills out: {}", at(6, 15));
    }
    #[test]
    fn a_fine_pattern_made_smaller_averages_to_grey() {
        let mut pic = solid(64, 64, [0, 0, 0, 255]);
        for y in 0..64 { for x in 0..64 { if (x + y) % 2 == 0 { let o = (y * 64 + x) * 4; pic.rgba[o..o + 3].copy_from_slice(&[255, 255, 255]); } } }
        let out = draw(16, 16, [0, 0, 0], &[pic], &[Layer { src: 0, alpha: 1.0, m: [0.25, 0.0, 0.0, 0.25, 0.0, 0.0], rect: [0.0, 0.0, 64.0, 64.0], look: None, fill: None, filter: None, grade: None, ink: None, mask: None }]);
        for px in out.chunks(4) { assert!((px[0] as i32 - 128).abs() <= 8, "{}", px[0]); }
    }
}

#[cfg(test)]
mod bench {
    use super::*;
    /// cargo test --release bench_draw -- --ignored --nocapture
    #[test]
    #[ignore]
    fn bench_draw() {
        let (sw, sh) = if std::env::var_os("SMALL").is_some() { (720usize, 450usize) } else { (2880usize, 1800usize) };
        let pic = Picture { w: sw, h: sh, rgba: (0..sw * sh).flat_map(|i| [(i * 7) as u8, (i >> 9) as u8, 128, 255]).collect() };
        let k = 1080.0 / sh as f64 * 1.4;
        let l = Layer { src: 0, alpha: 1.0, m: [k, 0.0, 0.0, k, 960.0 - sw as f64 * k / 2.0, 540.0 - sh as f64 * k / 2.0], rect: [0.0, 0.0, sw as f64, sh as f64], look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
        let t = std::time::Instant::now();
        for _ in 0..5 { let _ = draw(1920, 1080, [0, 0, 0], std::slice::from_ref(&pic), std::slice::from_ref(&l)); }
        eprintln!("draw 1080p from 2880×1800 at 1.4×: {:.1} ms", t.elapsed().as_secs_f64() * 1000.0 / 5.0);
        let t = std::time::Instant::now();
        for _ in 0..10 { std::hint::black_box(draw_then(1920, 1080, [10, 20, 30], &[], &[], |_, _| {})); }
        eprintln!("empty 1080p frame: {:?}", t.elapsed() / 10);
        // (1.16) a 4K screen recording shown nearly full on a 3274 × 2160 export, as Reel's own projects are
        let (sw, sh, w, h) = (3210usize, 1884usize, 3274usize, 2160usize);
        let pic = Picture { w: sw, h: sh, rgba: (0..sw * sh).flat_map(|i| [(i * 7) as u8, (i >> 9) as u8, 128, 255]).collect() };
        let k = 1.0199;
        let l = Layer { src: 0, alpha: 1.0, m: [k, 0.0, 0.0, k, 0.0, 119.2], rect: [0.0, 0.0, sw as f64, sh as f64], look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
        let t = std::time::Instant::now();
        for _ in 0..5 { std::hint::black_box(draw(w, h, [0, 0, 0], std::slice::from_ref(&pic), std::slice::from_ref(&l))); }
        eprintln!("draw 3274×2160 from 3210×1884 at 1.02×: {:.1} ms", t.elapsed().as_secs_f64() * 1000.0 / 5.0);
        let t = std::time::Instant::now();
        for _ in 0..5 { std::hint::black_box(draw_plain(w, h, [0, 0, 0], std::slice::from_ref(&pic), std::slice::from_ref(&l))); }
        eprintln!("the same, plain (1.16): {:.1} ms", t.elapsed().as_secs_f64() * 1000.0 / 5.0);
        let t = std::time::Instant::now();
        for _ in 0..5 { std::hint::black_box(draw_then(w, h, [10, 20, 30], &[], &[], |_, _| {})); }
        eprintln!("empty 3274×2160 frame: {:?}", t.elapsed() / 5);
    }

    /// (1.19) the general path's costs, one feature at a time, on the 3274 × 2160 export of a 4K screen recording:
    /// cargo test --release bench_features -- --ignored --nocapture
    #[test]
    #[ignore]
    fn bench_features() {
        let (sw, sh, w, h) = (3210usize, 1884usize, 3274usize, 2160usize);
        let pic = Picture { w: sw, h: sh, rgba: (0..sw * sh).flat_map(|i| [(i * 7) as u8, (i >> 9) as u8, 128, 255]).collect() };
        let k = 0.85;
        let (bw, bh) = (sw as f64 * k, sh as f64 * k);
        let m = [k, 0.0, 0.0, k, (w as f64 - bw) / 2.0, (h as f64 - bh) / 2.0];
        let base = || Layer { src: 0, alpha: 1.0, m, rect: [0.0, 0.0, sw as f64, sh as f64], look: None, fill: None, filter: None, grade: None, ink: None, mask: None };
        let bx = [bw, 0.0, 0.0, bh, w as f64 / 2.0, h as f64 / 2.0];
        let look = |radius: f64, border: f64, shadow: f64, cut: bool| Look { b: bx, w: bw, h: bh, radius, border, border_rgb: [255, 255, 255], shadow, dy: shadow * 0.25, cut, only_border: false, only_shadow: false };
        let time = |name: &str, layers: &[Layer]| {
            let n = 3;
            let t = std::time::Instant::now();
            for _ in 0..n { std::hint::black_box(draw_plain(w, h, [0, 0, 0], std::slice::from_ref(&pic), layers).unwrap_or_else(|| draw(w, h, [0, 0, 0], std::slice::from_ref(&pic), layers))); }
            eprintln!("{name:<44} {:>8.1} ms", t.elapsed().as_secs_f64() * 1000.0 / n as f64);
        };
        time("picture alone (warm-up)", &[base()]);
        time("picture alone, made smaller", &[base()]);
        time("rounded corners 24 px", &[Layer { look: Some(look(24.0, 0.0, 0.0, false)), ..base() }]);
        time("rounded + border 4 px", &[Layer { look: Some(look(24.0, 4.0, 0.0, false)), ..base() }]);
        time("rounded + shadow 40 px", &[Layer { look: Some(look(24.0, 0.0, 40.0, false)), ..base() }]);
        {   // the shadow alone, the first time (worked out) and after (kept)
            let lk = look(24.0, 0.0, 40.0, false);
            let mut acc = vec![[0.5f64; 3]; w * h];
            for i in 0..4 { let t = std::time::Instant::now(); shadow(&mut acc, w, h, &lk, 1.0); eprintln!("shadow alone, frame {i}                         {:>8.1} ms", t.elapsed().as_secs_f64() * 1000.0); }
        }
        {   // the usual screen recording: the screen in a rounded, shadowed box and the camera in a round bubble with a border
            let cam = Picture { w: 1280, h: 720, rgba: (0..1280 * 720).flat_map(|i| [(i * 3) as u8, (i >> 7) as u8, 90, 255]).collect() };
            let pics = [Picture { w: sw, h: sh, rgba: pic.rgba.clone() }, cam];
            let (cw, chh) = (420.0, 420.0);
            let cl = Layer { src: 1, alpha: 1.0, m: [chh / 720.0, 0.0, 0.0, chh / 720.0, w as f64 - 500.0 - (1280.0 * chh / 720.0 - cw) / 2.0, h as f64 - 500.0], rect: [(1280.0 - 720.0) / 2.0, 0.0, (1280.0 + 720.0) / 2.0, 720.0],
                look: Some(Look { b: [cw, 0.0, 0.0, chh, w as f64 - 500.0 + cw / 2.0, h as f64 - 500.0 + chh / 2.0], w: cw, h: chh, radius: 210.0, border: 6.0, border_rgb: [255; 3], shadow: 30.0, dy: 8.0, cut: true, only_border: false, only_shadow: false }),
                fill: None, filter: None, grade: None, ink: None, mask: None };
            let layers = [Layer { look: Some(look(24.0, 0.0, 40.0, false)), ..base() }, cl];
            let n = 4; let t = std::time::Instant::now();
            for _ in 0..n { std::hint::black_box(draw(w, h, [0, 0, 0], &pics, &layers)); }
            eprintln!("{:<44} {:>8.1} ms", "screen + camera bubble", t.elapsed().as_secs_f64() * 1000.0 / n as f64);
        }
        time("blur 6 px", &[Layer { filter: Some(Filter { blur: 6.0, bright: 1.0, sat: 1.0 }), ..base() }]);
        time("brightness 1.3", &[Layer { filter: Some(Filter { blur: 0.0, bright: 1.3, sat: 1.0 }), ..base() }]);
        time("stabilized cut (zoomed, turned 1°)", &[Layer { m: [k * 1.08 * 0.99985, k * 1.08 * 0.01745, -k * 1.08 * 0.01745, k * 1.08 * 0.99985, m[4] - 100.0, m[5] - 80.0], look: Some(look(0.0, 0.0, 0.0, true)), ..base() }]);
        let ink = crate::ink::Ink { m: [1.0, 0.0, 0.0, 1.0, w as f64 / 2.0, h as f64 / 2.0], clip: Some([-bw / 2.0, -bh / 2.0, bw / 2.0, bh / 2.0]), cut: None,
            shapes: vec![crate::ink::Shape::Grad { x: 200.0, y: -100.0, r0: 330.0, r1: 506.0, c0: [0.0; 4], c1: [0.0, 0.0, 0.0, 0.6] }] };
        time("spotlight (pointer effect)", &[base(), Layer { ink: Some(Box::new(ink)), ..fill_layer([0, 0, 0], 1.0) }]);
        let hl = crate::ink::Ink { m: [1.0, 0.0, 0.0, 1.0, w as f64 / 2.0, h as f64 / 2.0], clip: None, cut: None,
            shapes: vec![crate::ink::Shape::Grad { x: 200.0, y: -100.0, r0: 0.0, r1: 51.0, c0: [255.0, 214.0, 10.0, 0.45], c1: [255.0, 214.0, 10.0, 0.0] }, crate::ink::Shape::Ring { x: 200.0, y: -100.0, r: 40.0, w: 6.0, c: [255.0, 214.0, 10.0, 0.7] }] };
        time("highlight + click ring", &[base(), Layer { ink: Some(Box::new(hl)), ..fill_layer([0, 0, 0], 1.0) }]);
    }
}
