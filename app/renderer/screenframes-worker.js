// (1.23) Frames of a screen recording for screen reading (module Web Worker): each asked-for moment as a JPEG at most
// maxW wide (for the model), and a tiny grey copy (to tell when the screen changed). Never touches the project.
import { openVideo, forgetVideos } from './lib/sources.js';

self.onmessage = async e => {
  const m = e.data;
  if (m.type !== 'start') return;
  let src = null;
  try {
    src = await openVideo(m.url);
    if (!src) throw new Error('No picture in this clip');
    let big = null, small = null;
    for (let i = 0; i < m.times.length; i++) {
      const f = await src.frameAt(m.times[i]);
      if (!f) { self.postMessage({ type: 'frame', i, jpeg: null, grey: null }); continue; }
      const w0 = f.displayWidth || f.width, h0 = f.displayHeight || f.height;
      const W = Math.min(m.maxW || 1280, w0), H = Math.max(2, Math.round(W * h0 / Math.max(1, w0)));
      if (!big || big.width !== W || big.height !== H) big = new OffscreenCanvas(W, H);
      big.getContext('2d').drawImage(f, 0, 0, W, H);
      const tw = 48, th = Math.max(2, Math.round(tw * h0 / Math.max(1, w0)));
      if (!small || small.height !== th) small = new OffscreenCanvas(tw, th);
      const sc = small.getContext('2d', { willReadFrequently: true }); sc.drawImage(f, 0, 0, tw, th);
      const px = sc.getImageData(0, 0, tw, th).data, grey = new Uint8Array(tw * th);
      for (let k = 0; k < grey.length; k++) grey[k] = (px[k * 4] * 3 + px[k * 4 + 1] * 6 + px[k * 4 + 2]) / 10;
      const jpeg = m.greyOnly ? null : new Uint8Array(await (await big.convertToBlob({ type: 'image/jpeg', quality: 0.88 })).arrayBuffer());
      f.close?.();
      self.postMessage({ type: 'frame', i, jpeg, grey, w: W, h: H }, [jpeg?.buffer, grey.buffer].filter(Boolean));
    }
    self.postMessage({ type: 'done' });
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err?.message || err) });
  } finally { try { src?.close?.(); } catch { /* fine */ } forgetVideos(); }
};
