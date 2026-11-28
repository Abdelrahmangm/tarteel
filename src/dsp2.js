/* ترتيل — وحدات المعالجة الإضافية (الإصدار 3): تحليل، علو الصوت، قمة حقيقية، ليميتر، دي-إيسر، رايدر، دي-بلوسيف */
const DSP2 = (() => {
  const tick = () => new Promise(r => setTimeout(r, 0));

  /* ---------- مرشّح biquad بسيط بالـ JS (RBJ) ---------- */
  function coefs(type, f, q, gainDb, fs) {
    const w = 2 * Math.PI * f / fs, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = Math.pow(10, (gainDb || 0) / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'hs') { const sa = 2 * Math.sqrt(A) * al; b0 = A * ((A + 1) + (A - 1) * c + sa); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - sa); a0 = (A + 1) - (A - 1) * c + sa; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - sa; }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }
  function filt(x, k, out) {
    const y = out || new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    const [b0, b1, b2, a1, a2] = k;
    for (let i = 0; i < x.length; i++) { const v = x[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
    return y;
  }

  /* ---------- علو الصوت حسب ITU-R BS.1770 (LUFS) ---------- */
  function kweight(x, fs) {
    const a = filt(x, coefs('hs', 1681.974450955533, 0.7071752369554196, 3.999843853973347, fs));
    return filt(a, coefs('hp', 38.13547087602444, 0.5003270373238773, 0, fs));
  }
  function loudness(chans, fs) {
    const kw = chans.map(c => kweight(c, fs)), N = chans[0].length;
    const blk = Math.round(0.4 * fs), hop = Math.round(0.1 * fs);
    if (N < blk) { // قصير جداً: قياس غير موثوق
      let z = 0; kw.forEach(k => { let s = 0; for (let i = 0; i < N; i++) s += k[i] * k[i]; z += s / Math.max(1, N); });
      return { lufs: -0.691 + 10 * Math.log10(z + 1e-12), reliable: false };
    }
    const zs = [];
    for (let st = 0; st + blk <= N; st += hop) { let z = 0; for (const k of kw) { let s = 0; for (let i = st; i < st + blk; i++) s += k[i] * k[i]; z += s / blk; } zs.push(z); }
    const L = z => -0.691 + 10 * Math.log10(z + 1e-20);
    const g1 = zs.filter(z => L(z) > -70); if (!g1.length) return { lufs: -70, reliable: false };
    const m1 = g1.reduce((a, b) => a + b, 0) / g1.length, rel = L(m1) - 10;
    const g2 = g1.filter(z => L(z) > rel), m2 = g2.reduce((a, b) => a + b, 0) / g2.length;
    // مدى علو الصوت LRA (تقريبي على كتل 3 ثواني غير مطلوب هنا) — نرجع الانحراف بين الكتل كمؤشر ديناميكية
    const lv = g2.map(L).sort((a, b) => a - b), lra = lv.length > 10 ? lv[Math.floor(lv.length * 0.95)] - lv[Math.floor(lv.length * 0.1)] : 0;
    return { lufs: L(m2), reliable: N > 3 * fs, lra };
  }

  /* ---------- القمة الحقيقية: تقدير برفع العينات 4 مرات ---------- */
  const TP = (() => { const P = 4, T = 12, h = []; for (let p = 0; p < P; p++) { const row = new Float32Array(T); let s = 0; for (let t = 0; t < T; t++) { const n = (t - T / 2 + 1) - p / P; const sinc = Math.abs(n) < 1e-9 ? 1 : Math.sin(Math.PI * n) / (Math.PI * n); const w = 0.5 + 0.5 * Math.cos(Math.PI * n / (T / 2)); row[t] = sinc * w; s += row[t]; } for (let t = 0; t < T; t++) row[t] /= s; h.push(row); } return h; })();
  function truePeak(chans) {
    let mx = 0;
    for (const x of chans) {
      const N = x.length;
      for (let i = 0; i < N; i++) {
        const v = Math.abs(x[i]); if (v > mx) mx = v;
        if (v < mx * 0.7) continue; // لا داعي للحساب بعيداً عن القمم
        for (let p = 1; p < 4; p++) { const row = TP[p]; let s = 0; for (let t = 0; t < 12; t++) { const idx = i + t - 5; if (idx >= 0 && idx < N) s += x[idx] * row[t]; } const a = Math.abs(s); if (a > mx) mx = a; }
      }
    }
    return mx;
  }
  function samplePeak(chans) { let m = 0; for (const x of chans) for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); if (v > m) m = v; } return m; }
  const db = v => 20 * Math.log10(Math.max(v, 1e-9));

  /* ---------- ليميتر بنظرة للأمام ---------- */
  function limit(chans, fs, ceiling, relMs) {
    const N = chans[0].length, L = Math.max(1, Math.round(fs * 0.002)), g = new Float32Array(N);
    for (let i = 0; i < N; i++) { let m = 0; for (const c of chans) { const v = Math.abs(c[i]); if (v > m) m = v; } g[i] = m > ceiling ? ceiling / m : 1; }
    // أقل قيمة في نافذة للأمام
    const g2 = new Float32Array(N), dq = []; let head = 0;
    for (let i = N - 1; i >= 0; i--) { while (dq.length > head && g[dq[dq.length - 1]] >= g[i]) dq.pop(); dq.push(i); while (dq[head] > i + L) head++; g2[i] = g[dq[head]]; }
    // متوسط متحرك ثم انطلاق بطيء
    const out = new Float32Array(N); let acc = 0; const rel = Math.exp(-1 / (fs * (relMs || 80) / 1000)); let prev = 1, minG = 1;
    for (let i = 0; i < N; i++) { acc += g2[i]; if (i >= L) acc -= g2[i - L]; const avg = acc / Math.min(i + 1, L); const v = avg < prev ? avg : prev * rel + avg * (1 - rel); out[i] = Math.min(v, g2[i]); prev = out[i]; if (out[i] < minG) minG = out[i]; }
    for (const c of chans) for (let i = 0; i < N; i++) c[i] *= out[i];
    return db(minG); // أقصى خفض بالـ dB
  }

  /* ---------- مكونات الإصلاح ---------- */
  function envFollow(x, fs, atkMs, relMs) {
    const a = Math.exp(-1 / (fs * atkMs / 1000)), r = Math.exp(-1 / (fs * relMs / 1000)), e = new Float32Array(x.length); let v = 0;
    for (let i = 0; i < x.length; i++) { const s = Math.abs(x[i]); v = s > v ? a * v + (1 - a) * s : r * v + (1 - r) * s; e[i] = v; }
    return e;
  }
  // دي-إيسر: يخفض حزمة الصفير الحادة بس لما تزيد عن الكلام
  function deess(x, fs, amt, freq) {
    if (amt <= 0) return { y: x, gr: 0 };
    const hf = filt(filt(x, coefs('hp', freq || 5200, 0.707, 0, fs)), coefs('hp', freq || 5200, 0.707, 0, fs));
    const eh = envFollow(hf, fs, 1, 60), ef = envFollow(x, fs, 5, 120), y = new Float32Array(x.length);
    const thr = 0.55 - 0.25 * amt, maxRed = Math.pow(10, -(4 + 8 * amt) / 20); let maxGr = 1;
    for (let i = 0; i < x.length; i++) {
      const ratio = eh[i] / (ef[i] + 1e-6); let g = 1;
      if (ratio > thr) { g = Math.pow(thr / ratio, 1.2); if (g < maxRed) g = maxRed; }
      y[i] = x[i] + hf[i] * (g - 1); if (g < maxGr) maxGr = g;
    }
    return { y, gr: db(maxGr) };
  }
  // دي-بلوسيف: يهدّي دفعات الهوا التقيلة تحت 150 هرتز
  function deplosive(x, fs, amt) {
    if (amt <= 0) return x;
    const lo = filt(filt(x, coefs('lp', 150, 0.707, 0, fs)), coefs('lp', 150, 0.707, 0, fs));
    const el = envFollow(lo, fs, 2, 80), ef = envFollow(x, fs, 2, 80), y = new Float32Array(x.length), maxRed = Math.pow(10, -(6 + 8 * amt) / 20);
    for (let i = 0; i < x.length; i++) { const r = el[i] / (ef[i] + 1e-6); let g = 1; if (r > 0.75) { g = 0.75 / r; g = g * g; if (g < maxRed) g = maxRed; } y[i] = x[i] + lo[i] * (g - 1); }
    return y;
  }
  // رايدر: يوازن المستوى ببطء على الكلام بس، ومايرفعش السكوت
  function ride(x, fs, amt, noiseFloorDb) {
    if (amt <= 0) return x;
    const fl = Math.round(fs * 0.05), n = Math.floor(x.length / fl); if (n < 20) return x;
    const r = new Float32Array(n); for (let f = 0; f < n; f++) { let s = 0; for (let i = 0; i < fl; i++) { const v = x[f * fl + i]; s += v * v; } r[f] = db(Math.sqrt(s / fl)); }
    const voiced = []; const gate = Math.max(noiseFloorDb + 12, -50); for (let f = 0; f < n; f++) if (r[f] > gate) voiced.push(r[f]);
    if (voiced.length < 10) return x;
    voiced.sort((a, b) => a - b); const target = voiced[Math.floor(voiced.length * 0.6)], maxDb = 6 * amt;
    const gdb = new Float32Array(n); let cur = 0;
    for (let f = 0; f < n; f++) {
      let want = cur;
      if (r[f] > gate) { want = Math.max(-maxDb, Math.min(maxDb, (target - r[f]) * 0.7)); if (r[f] < target - 18) want = Math.min(want, 0); }
      else want = cur * 0.97; // يرجع ببطء للصفر في السكوت
      const k = want < cur ? 0.25 : 0.08; cur += (want - cur) * k; gdb[f] = cur;
    }
    const y = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) { const fp = i / fl - 0.5, f0 = Math.max(0, Math.min(n - 1, Math.floor(fp))), f1 = Math.min(n - 1, f0 + 1), t = Math.max(0, Math.min(1, fp - f0)); y[i] = x[i] * Math.pow(10, (gdb[f0] * (1 - t) + gdb[f1] * t) / 20); }
    return y;
  }
  // ملمس شريط قديم (اختياري ومقفول افتراضياً)
  function addTexture(x, amt, seed) {
    if (amt <= 0) return x; let st = seed || 99; const rnd = () => { st = (st * 1103515245 + 12345) & 0x7fffffff; return st / 0x7fffffff * 2 - 1; };
    let b0 = 0, b1 = 0, b2 = 0; const lvl = 0.004 * amt, y = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) { const w = rnd(); b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; y[i] = x[i] + (b0 + b1 + b2 + w * 0.1848) * lvl * 0.25; }
    return y;
  }

  /* ---------- التحليل ---------- */
  async function analyze(x, fs, fft) {
    const N = x.length, res = { dur: N / fs };
    const pk = samplePeak([x]); res.peakDb = db(pk);
    let clip = 0, run = 0; for (let i = 0; i < N; i++) { if (Math.abs(x[i]) > 0.995) { run++; if (run === 3) clip++; } else run = 0; }
    res.clipEvents = clip;
    const fl = Math.round(fs * 0.05), nf = Math.floor(N / fl), fr = new Float32Array(nf);
    for (let f = 0; f < nf; f++) { let s = 0; for (let i = 0; i < fl; i++) { const v = x[f * fl + i]; s += v * v; } fr[f] = db(Math.sqrt(s / fl)); }
    const sorted = Array.from(fr).sort((a, b) => a - b);
    res.noiseDb = sorted[Math.floor(nf * 0.1)] ?? -90; res.speechDb = sorted[Math.floor(nf * 0.85)] ?? -90; res.snr = res.speechDb - res.noiseDb;
    const L = loudness([x], fs); res.lufs = L.lufs; res.lufsReliable = L.reliable; res.lra = L.lra;
    res.silenceRatio = fr.filter(v => v < res.noiseDb + 6).length / Math.max(1, nf);
    // طيف متوسط
    const M = 4096, half = M / 2, f = fft || DSP.makeFFT(M), re = new Float64Array(M), im = new Float64Array(M), spec = new Float64Array(half), qspec = new Float64Array(half);
    const hop = Math.max(M, Math.floor(N / 200)); let cnt = 0, qcnt = 0; const thrQ = res.noiseDb + 6, thrV = res.speechDb - 10;
    for (let st = 0; st + M <= N; st += hop) {
      let s = 0; for (let i = 0; i < M; i++) { const v = x[st + i]; s += v * v; re[i] = v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / M)); im[i] = 0; }
      const lv = db(Math.sqrt(s / M)); f(re, im, false);
      if (lv > thrV) { for (let k = 0; k < half; k++) spec[k] += re[k] * re[k] + im[k] * im[k]; cnt++; }
      if (lv < thrQ + 6) { for (let k = 0; k < half; k++) qspec[k] += re[k] * re[k] + im[k] * im[k]; qcnt++; }
      if (cnt % 40 === 39) await tick();
    }
    const band = (sp, a, b) => { let s = 0, c = 0; for (let k = Math.ceil(a * M / fs); k < Math.min(half, b * M / fs); k++) { s += sp[k]; c++; } return 10 * Math.log10(s / Math.max(1, c) + 1e-30); };
    if (cnt) {
      const mid = band(spec, 500, 2000);
      res.lowDb = band(spec, 80, 250) - mid; res.mudDb = band(spec, 250, 500) - mid; res.presDb = band(spec, 2000, 5000) - mid; res.sibDb = band(spec, 5000, 9000) - mid; res.airDb = band(spec, 9000, 14000) - mid;
      res.bandwidth = (() => { const ref = 10 * Math.log10(spec[Math.round(1000 * M / fs)] + 1e-30); for (let k = half - 1; k > 0; k--) if (10 * Math.log10(spec[k] + 1e-30) > ref - 50) return k * fs / M; return fs / 2; })();
    }
    // كشف الطنين 50/60 هرتز بدقة ترددية عالية
    res.hum = 0;
    { const H = 16384, hh = H / 2, fh = DSP.makeFFT(H), r2 = new Float64Array(H), i2 = new Float64Array(H), hs = new Float64Array(hh); let c2 = 0;
      const cand = []; for (let st = 0; st + H <= N; st += H / 2) { let e = 0; for (let i = 0; i < H; i += 8) e += x[st + i] * x[st + i]; cand.push([e, st]); }
      cand.sort((p, q) => p[0] - q[0]);
      for (const [, st] of cand.slice(0, Math.max(3, Math.min(12, Math.ceil(cand.length * 0.3))))) { for (let i = 0; i < H; i++) { r2[i] = x[st + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / H)); i2[i] = 0; } fh(r2, i2, false); for (let k = 0; k < hh; k++) hs[k] += r2[k] * r2[k] + i2[k] * i2[k]; c2++; await tick(); }
      if (c2) for (const h of [50, 60]) {
        let score = 0;
        for (let m = 1; m <= 4; m++) { const k = Math.round(h * m * H / fs); let nb = 0, nc = 0; for (let j = 4; j <= 10; j++) { if (k - j > 0) { nb += hs[k - j]; nc++; } nb += hs[k + j]; nc++; } nb /= nc; const pkv = Math.max(hs[k - 1], hs[k], hs[k + 1]); if (10 * Math.log10(pkv / (nb + 1e-30)) > 15) score++; }
        if (score >= 2) { res.hum = h; break; }
      }
    }
    return res;
  }

  return { coefs, filt, kweight, loudness, truePeak, samplePeak, limit, deess, deplosive, ride, addTexture, analyze, db, envFollow, tick };
})();
if (typeof module !== 'undefined') module.exports = DSP2;
