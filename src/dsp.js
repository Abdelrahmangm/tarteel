/* ترتيل — محرك معالجة الصوت (يشتغل بالكامل على الجهاز) */
const DSP = (() => {
  const tick = () => new Promise(r => setTimeout(r, 0));

  function makeFFT(n) {
    const levels = Math.round(Math.log2(n));
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    const rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) { let r = 0, x = i; for (let j = 0; j < levels; j++) { r = (r << 1) | (x & 1); x >>>= 1; } rev[i] = r; }
    return function (re, im, inverse) {
      for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let size = 2; size <= n; size <<= 1) {
        const half = size >> 1, step = n / size;
        for (let i = 0; i < n; i += size) {
          for (let j = i, k = 0; j < i + half; j++, k += step) {
            const xr = re[j + half], xi = im[j + half], c = cos[k], s = inverse ? -sin[k] : sin[k];
            const tr = xr * c + xi * s, ti = xi * c - xr * s;
            re[j + half] = re[j] - tr; im[j + half] = im[j] - ti; re[j] += tr; im[j] += ti;
          }
        }
      }
      if (inverse) { for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; } }
    };
  }

  function hann(n) { const w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); return w; }

  /* ---------- إزالة الوش: طرح طيفي بملف ضوضاء متعلَّم تلقائياً ---------- */
  async function denoise(x, sr, amt, onProg) {
    const N = sr > 32000 ? 2048 : 1024, H = N / 4, bins = N / 2 + 1;
    const fft = makeFFT(N), win = hann(N);
    const L = x.length, off = N, xp = new Float32Array(L + 2 * N); xp.set(x, off);
    const nF = Math.floor((xp.length - N) / H) + 1;
    const rms = new Float32Array(nF);
    for (let f = 0; f < nF; f++) { let s = 0; const b = f * H; for (let i = 0; i < N; i += 4) { const v = xp[b + i]; s += v * v; } rms[f] = Math.sqrt(s / (N / 4)); }
    const valid = []; for (let f = 0; f < nF; f++) if (rms[f] > 1e-6) valid.push(f);
    if (valid.length < 8) return x.slice();
    valid.sort((a, b) => rms[a] - rms[b]);
    const nq = Math.max(4, Math.floor(valid.length * 0.1));
    const noise = new Float64Array(bins), re = new Float64Array(N), im = new Float64Array(N);
    for (let q = 0; q < nq; q++) {
      const b = valid[q] * H;
      for (let i = 0; i < N; i++) { re[i] = xp[b + i] * win[i]; im[i] = 0; }
      fft(re, im, false);
      for (let k = 0; k < bins; k++) noise[k] += Math.sqrt(re[k] * re[k] + im[k] * im[k]);
    }
    const n2 = new Float64Array(bins), over = 1 + 2.5 * amt, floor = Math.pow(10, -(6 + 24 * amt) / 20);
    for (let k = 0; k < bins; k++) {
      let s = 0, c = 0; for (let j = -2; j <= 2; j++) { const kk = k + j; if (kk >= 0 && kk < bins) { s += noise[kk]; c++; } }
      const v = s / c / nq; n2[k] = v * v * over;
    }
    const prev = new Float64Array(bins).fill(1), g = new Float64Array(bins), gs = new Float64Array(bins);
    const out = new Float32Array(xp.length);
    for (let f = 0; f < nF; f++) {
      const b = f * H;
      for (let i = 0; i < N; i++) { re[i] = xp[b + i] * win[i]; im[i] = 0; }
      fft(re, im, false);
      for (let k = 0; k < bins; k++) {
        const p = re[k] * re[k] + im[k] * im[k];
        let v = 1 - n2[k] / (p + 1e-20); v = v > 0 ? Math.sqrt(v) : 0; if (v < floor) v = floor;
        const pv = prev[k]; v = v > pv ? pv + (v - pv) * 0.7 : pv + (v - pv) * 0.3;
        prev[k] = v; g[k] = v;
      }
      for (let k = 0; k < bins; k++) gs[k] = 0.25 * g[k > 0 ? k - 1 : k] + 0.5 * g[k] + 0.25 * g[k < bins - 1 ? k + 1 : k];
      for (let k = 0; k < bins; k++) { re[k] *= gs[k]; im[k] *= gs[k]; if (k > 0 && k < N / 2) { re[N - k] *= gs[k]; im[N - k] *= gs[k]; } }
      fft(re, im, true);
      for (let i = 0; i < N; i++) out[b + i] += re[i] * win[i];
      if ((f & 255) === 0) { onProg && onProg(f / nF); await tick(); }
    }
    const res = new Float32Array(L);
    for (let i = 0; i < L; i++) res[i] = out[off + i] / 1.5;
    return res;
  }

  /* ---------- قص السكوت من الأول والآخر ---------- */
  function autoTrim(x, sr) {
    const fl = Math.round(sr * 0.02), n = Math.floor(x.length / fl);
    if (n < 10) return x;
    const r = new Float32Array(n); let mx = 0;
    for (let f = 0; f < n; f++) { let s = 0; for (let i = 0; i < fl; i++) { const v = x[f * fl + i]; s += v * v; } r[f] = Math.sqrt(s / fl); if (r[f] > mx) mx = r[f]; }
    const sorted = Array.from(r).sort((p, q) => p - q), nfl = sorted[Math.floor(n * 0.1)];
    const thr = Math.max(mx * Math.pow(10, -45 / 20), nfl * 4);
    let a = 0; while (a < n && r[a] < thr) a++;
    let b = n - 1; while (b > a && r[b] < thr) b--;
    if (a >= b) return x;
    const s = Math.max(0, a * fl - Math.round(sr * 0.15)), e = Math.min(x.length, (b + 1) * fl + Math.round(sr * 0.4));
    const y = x.slice(s, e);
    const fi = Math.min(y.length, Math.round(sr * 0.01)), fo = Math.min(y.length, Math.round(sr * 0.04));
    for (let i = 0; i < fi; i++) y[i] *= i / fi;
    for (let i = 0; i < fo; i++) y[y.length - 1 - i] *= i / fo;
    return y;
  }

  /* ---------- تقليل معدل العينات لتتبع النغمة ---------- */
  function decimate(x, sr) {
    const fac = Math.max(1, Math.floor(sr / 16000));
    if (fac === 1) return { y: x, sr };
    const taps = 63, M = taps - 1, h = new Float32Array(taps), fc = 0.45 / fac; let sum = 0;
    for (let i = 0; i < taps; i++) {
      const n = i - M / 2, sinc = n === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * n) / (Math.PI * n);
      const bl = 0.42 - 0.5 * Math.cos(2 * Math.PI * i / M) + 0.08 * Math.cos(4 * Math.PI * i / M);
      h[i] = sinc * bl; sum += h[i];
    }
    for (let i = 0; i < taps; i++) h[i] /= sum;
    const len = Math.floor(x.length / fac), y = new Float32Array(len);
    for (let j = 0; j < len; j++) {
      const c = j * fac - M / 2; let s = 0;
      if (c >= 0 && c + M < x.length) { for (let i = 0; i < taps; i++) s += x[c + i] * h[i]; }
      else { for (let i = 0; i < taps; i++) { const idx = c + i; if (idx >= 0 && idx < x.length) s += x[idx] * h[i]; } }
      y[j] = s;
    }
    return { y, sr: sr / fac };
  }

  /* ---------- تتبع النغمة (McLeod Pitch Method) ---------- */
  async function pitchTrack(x, sr, onProg) {
    const d = decimate(x, sr), y = d.y, fs = d.sr;
    const W = Math.round(fs * 0.045); let N = 1; while (N < 2 * W) N <<= 1;
    const hop = Math.round(fs * 0.01), fft = makeFFT(N);
    const nF = Math.max(0, Math.floor((y.length - W) / hop) + 1);
    const f0 = new Float32Array(nF), rmsA = new Float32Array(nF);
    let mxr = 0;
    for (let f = 0; f < nF; f++) { let s = 0; const b = f * hop; for (let i = 0; i < W; i++) s += y[b + i] * y[b + i]; rmsA[f] = Math.sqrt(s / W); if (rmsA[f] > mxr) mxr = rmsA[f]; }
    const thr = Math.max(mxr * 0.05, 1e-4);
    const minLag = Math.floor(fs / 900), maxLag = Math.min(W - 2, Math.ceil(fs / 65));
    const re = new Float64Array(N), im = new Float64Array(N), nsdf = new Float64Array(maxLag + 2);
    for (let f = 0; f < nF; f++) {
      if ((f & 511) === 0) { onProg && onProg(f / nF); await tick(); }
      if (rmsA[f] < thr) continue;
      const b = f * hop;
      re.fill(0); im.fill(0);
      let m = 0;
      for (let i = 0; i < W; i++) { const v = y[b + i]; re[i] = v; m += 2 * v * v; }
      fft(re, im, false);
      for (let k = 0; k < N; k++) { re[k] = re[k] * re[k] + im[k] * im[k]; im[k] = 0; }
      fft(re, im, true);
      for (let t = 0; t <= maxLag; t++) {
        if (t > 0) { const a = y[b + t - 1], c = y[b + W - t]; m -= a * a + c * c; }
        nsdf[t] = m > 1e-12 ? 2 * re[t] / m : 0;
      }
      nsdf[maxLag + 1] = 0;
      let t = 1; while (t < maxLag && nsdf[t] > 0) t++;
      if (t < minLag) t = minLag;
      const peaks = []; let best = -1, bestT = 0, inPos = false;
      for (; t <= maxLag; t++) {
        if (nsdf[t] > 0) { inPos = true; if (nsdf[t] > best) { best = nsdf[t]; bestT = t; } }
        else if (inPos) { peaks.push([bestT, best]); inPos = false; best = -1; }
      }
      if (inPos && best > 0) peaks.push([bestT, best]);
      if (!peaks.length) continue;
      let mxp = 0; for (const p of peaks) if (p[1] > mxp) mxp = p[1];
      const sel = peaks.find(p => p[1] >= 0.86 * mxp);
      const T = sel[0], a = nsdf[T - 1], bb = nsdf[T], c = nsdf[T + 1], den = a - 2 * bb + c;
      const tauI = T + (den !== 0 ? 0.5 * (a - c) / den : 0), fr = fs / tauI;
      if (sel[1] > 0.6 && fr >= 65 && fr <= 900) f0[f] = fr;
    }
    // فلتر وسيط + إزالة الجزر القصيرة
    const g = new Float32Array(nF), tmp = [];
    for (let i = 0; i < nF; i++) {
      if (!(f0[i] > 0)) continue;
      tmp.length = 0;
      for (let j = i - 2; j <= i + 2; j++) if (j >= 0 && j < nF && f0[j] > 0) tmp.push(f0[j]);
      tmp.sort((p, q) => p - q); g[i] = tmp[tmp.length >> 1];
    }
    let i = 0;
    while (i < nF) { if (!(g[i] > 0)) { i++; continue; } const s = i; while (i < nF && g[i] > 0) i++; if (i - s < 4) for (let j = s; j < i; j++) g[j] = 0; }
    return { f0: g, hopSec: hop / fs };
  }

  /* ---------- المقامات (بالسنت من القرار) ---------- */
  const MAQAMAT = {
    rast: [0, 200, 350, 500, 700, 900, 1050],
    bayati: [0, 150, 300, 500, 700, 800, 1000],
    saba: [0, 150, 300, 400, 700, 800, 1000],
    hijaz: [0, 100, 400, 500, 700, 800, 1000],
    nahawand: [0, 200, 300, 500, 700, 800, 1000, 1100],
    kurd: [0, 100, 300, 500, 700, 800, 1000],
    sikah: [0, 150, 350, 550, 700, 850, 1050],
    ajam: [0, 200, 400, 500, 700, 900, 1100],
    quarter: Array.from({ length: 24 }, (_, i) => i * 50)
  };
  // القرار بالسنت فوق A1=55Hz
  const NOTE_NAMES = ['لا', 'لا#', 'سي', 'دو', 'دو#', 'ري', 'ري#', 'مي', 'فا', 'فا#', 'صول', 'صول#'];

  function fitTonic(cents, deg) {
    let best = 0, bc = Infinity;
    for (let t = 0; t < 1200; t += 5) {
      let cost = 0;
      for (let i = 0; i < cents.length; i += 2) {
        const c = cents[i]; if (c !== c) continue;
        const rel = ((c - t) % 1200 + 1200) % 1200; let md = 1e9;
        for (let k = 0; k < deg.length; k++) { let dd = Math.abs(rel - deg[k]); if (dd > 600) dd = 1200 - dd; if (dd < md) md = dd; }
        const v = Math.min(md, 60); cost += v * v;
      }
      if (cost < bc) { bc = cost; best = t; }
    }
    return best;
  }

  function tonicName(c) {
    const st = Math.round(c / 100), off = Math.round(c - st * 100);
    return NOTE_NAMES[((st % 12) + 12) % 12] + (off ? ` (${off > 0 ? '+' : ''}${off} سنت)` : '');
  }

  function movAvg(arr, s, e, w) {
    const out = new Float32Array(e - s), h = w >> 1;
    for (let i = s; i < e; i++) { const a = Math.max(s, i - h), b = Math.min(e - 1, i + h); let sum = 0; for (let j = a; j <= b; j++) sum += arr[j]; out[i - s] = sum / (b - a + 1); }
    return out;
  }

  function computeCorrection(track, p) {
    const f0 = track.f0, n = f0.length, cents = new Float32Array(n).fill(NaN);
    for (let i = 0; i < n; i++) if (f0[i] > 0) cents[i] = 1200 * Math.log2(f0[i] / 55);
    const corr = new Float32Array(n), amt = Math.max(0, Math.min(1, p.tuneAmt / 100));
    let tonic = null; const deg = p.tuneMode === 'maqam' ? (MAQAMAT[p.maqam] || MAQAMAT.rast) : null;
    if (deg) tonic = p.tonic === 'auto' ? fitTonic(cents, deg) : (+p.tonic) * 100;
    const degs = deg ? deg.concat([1200]) : null;
    let i = 0;
    while (i < n) {
      if (!(f0[i] > 0)) { i++; continue; }
      const s = i; while (i < n && f0[i] > 0) i++; const e = i;
      if (!deg) {
        const sm = movAvg(cents, s, e, 9 + Math.round(amt * 16));
        for (let j = s; j < e; j++) corr[j] = (sm[j - s] - cents[j]) * amt;
      } else {
        const sm = movAvg(cents, s, e, 5);
        for (let j = s; j < e; j++) {
          const rel = sm[j - s] - tonic, oct = Math.floor(rel / 1200), w = rel - oct * 1200;
          let bd = 0, md = 1e9; for (const d of degs) { const dd = Math.abs(w - d); if (dd < md) { md = dd; bd = d; } }
          corr[j] = (tonic + oct * 1200 + bd - cents[j]) * amt;
        }
      }
      const cs = movAvg(corr, s, e, deg ? 5 : 3);
      for (let j = s; j < e; j++) {
        let v = cs[j - s]; const edge = Math.min(j - s, e - 1 - j);
        if (edge < 3) v *= (edge + 1) / 4;
        corr[j] = Math.max(-150, Math.min(150, v));
      }
    }
    return { corr, tonic };
  }

  /* ---------- تعديل النغمة مع الحفاظ على طبيعة الصوت (TD-PSOLA) ---------- */
  async function psola(x, sr, track, corr, onProg) {
    const L = x.length, hs = track.hopSec, f0 = track.f0, nF = f0.length;
    const fi = n => { const k = Math.round(n / sr / hs); return k < 0 ? 0 : k >= nF ? nF - 1 : k; };
    const marks = [], per = [], rat = [], Pu = Math.round(sr * 0.005);
    let n = 0;
    while (n < L) { const k = fi(n), f = f0[k], P = f > 0 ? Math.round(sr / f) : Pu; marks.push(n); per.push(P); rat.push(f > 0 ? Math.pow(2, corr[k] / 1200) : 1); n += P; }
    const out = new Float32Array(L), ws = new Float32Array(L), M = marks.length;
    let s = 0, mi = 0, iter = 0;
    while (s < L) {
      while (mi + 1 < M && Math.abs(marks[mi + 1] - s) <= Math.abs(marks[mi] - s)) mi++;
      const m = marks[mi], P = per[mi], r = rat[mi], si = Math.round(s);
      for (let j = -P; j < P; j++) {
        const o = si + j; if (o < 0 || o >= L) continue;
        const a = m + j, w = 0.5 - 0.5 * Math.cos(Math.PI * (j + P) / P);
        out[o] += (a >= 0 && a < L ? x[a] : 0) * w; ws[o] += w;
      }
      s += P / r;
      if ((++iter & 2047) === 0) { onProg && onProg(s / L); await tick(); }
    }
    for (let i = 0; i < L; i++) { const w = ws[i]; out[i] = w > 0.15 ? out[i] / w : x[i]; }
    return out;
  }

  /* ---------- ريفيرب: توليد استجابة القاعة ---------- */
  const REVERBS = {
    studio: { decay: 0.7, pre: 0.008, d0: 0.15, d1: 0.55, er: [[0.011, 0.5], [0.019, 0.35], [0.027, 0.25]] },
    room: { decay: 1.2, pre: 0.012, d0: 0.2, d1: 0.65, er: [[0.015, 0.5], [0.024, 0.4], [0.037, 0.3]] },
    hall: { decay: 2.4, pre: 0.024, d0: 0.25, d1: 0.78, er: [[0.023, 0.5], [0.041, 0.4], [0.059, 0.3], [0.077, 0.2]] },
    plate: { decay: 1.6, pre: 0.012, d0: 0.05, d1: 0.35, er: [] },
    haram: { decay: 6.5, pre: 0.055, d0: 0.35, d1: 0.9, er: [[0.055, 0.55], [0.093, 0.45], [0.141, 0.35], [0.197, 0.28], [0.263, 0.2], [0.331, 0.15]] },
    mosque: { decay: 4.2, pre: 0.035, d0: 0.3, d1: 0.86, er: [[0.037, 0.6], [0.061, 0.45], [0.089, 0.35], [0.121, 0.28], [0.163, 0.2]] }
  };
  function makeIRData(sr, rv, seed) {
    let st = seed || 12345; const rnd = () => { st = (st * 1103515245 + 12345) & 0x7fffffff; return st / 0x7fffffff; };
    const preS = Math.floor(rv.pre * sr), len = preS + Math.floor(rv.decay * sr), chans = [];
    for (let ch = 0; ch < 2; ch++) {
      const d = new Float32Array(len); let lp = 0;
      for (let i = preS; i < len; i++) {
        const t = (i - preS) / sr, env = Math.exp(-6.91 * t / rv.decay);
        const a = rv.d0 + (rv.d1 - rv.d0) * Math.min(1, t / rv.decay);
        lp = lp * a + (rnd() * 2 - 1) * (1 - a);
        d[i] = lp * env;
      }
      const fi = Math.floor(sr * 0.005); for (let i = 0; i < fi && preS + i < len; i++) d[preS + i] *= i / fi;
      for (const [tm, gn] of rv.er) { const idx = Math.floor((tm + (ch ? 0.0037 : 0)) * sr); if (idx < len) d[idx] += gn * (rnd() > 0.5 ? 1 : -1) * 0.6; }
      chans.push(d);
    }
    return chans;
  }

  /* ---------- تصدير WAV 16-bit مع dither ---------- */
  function encodeWAV(chans, sr) {
    const nch = chans.length, len = chans[0].length, dv = new DataView(new ArrayBuffer(44 + len * nch * 2));
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); dv.setUint32(4, 36 + len * nch * 2, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nch, true); dv.setUint32(24, sr, true);
    dv.setUint32(28, sr * nch * 2, true); dv.setUint16(32, nch * 2, true); dv.setUint16(34, 16, true); ws(36, 'data'); dv.setUint32(40, len * nch * 2, true);
    let o = 44;
    for (let i = 0; i < len; i++) for (let c = 0; c < nch; c++) {
      let v = chans[c][i] * 32767 + (Math.random() - Math.random());
      v = v > 32767 ? 32767 : v < -32768 ? -32768 : Math.round(v);
      dv.setInt16(o, v, true); o += 2;
    }
    return dv.buffer;
  }

  return { makeFFT, denoise, autoTrim, decimate, pitchTrack, computeCorrection, psola, MAQAMAT, NOTE_NAMES, tonicName, REVERBS, makeIRData, encodeWAV, tick };
})();
if (typeof module !== 'undefined') module.exports = DSP;
