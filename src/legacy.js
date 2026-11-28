/* ترتيل — المحرك الكلاسيكي (الإصدار 2) محفوظ كما هو للمشاريع القديمة والطوابع الكلاسيكية */
const LEGACY = (() => {
  async function stage1(x, sr, P, setProg) {
    let tonic = null;
    // إزالة أي DC
    let m = 0; for (let i = 0; i < x.length; i++) m += x[i]; m /= x.length || 1; if (Math.abs(m) > 1e-5) for (let i = 0; i < x.length; i++) x[i] -= m;
    if (P.nr > 0) { setProg('بنشيل الوش…', 0.02); x = await DSP.denoise(x, sr, P.nr / 100, f => setProg('بنشيل الوش…', 0.02 + f * 0.4)); }
    if (P.autoTrim) x = DSP.autoTrim(x, sr);
    if (P.tuneMode !== 'off' && P.tuneAmt > 0) {
      setProg('بنحلل النغمة…', 0.45);
      const tr = await DSP.pitchTrack(x, sr, f => setProg('بنحلل النغمة…', 0.45 + f * 0.25));
      const c = DSP.computeCorrection(tr, P); tonic = c.tonic;
      setProg('بنثبّت النغمة…', 0.72);
      x = await DSP.psola(x, sr, tr, c.corr, f => setProg('بنثبّت النغمة…', 0.72 + f * 0.18));
    }
    return { data: x, sr, tonic };
  }

  function renderOffline(oc) { return new Promise((res, rej) => { oc.oncomplete = e => res(e.renderedBuffer); const p = oc.startRendering(); if (p && p.then) p.then(res, rej); }); }
  const IRCache = {};
  async function stage2(st, P) {
    const sr = st.sr, x = st.data, rv = DSP.REVERBS[P.revType] || DSP.REVERBS.studio;
    const echoTail = P.echo > 0 ? (P.echoTime / 1000) * (1 + 12 * (P.echoFb / 100)) : 0;
    const tail = (P.rev > 0 ? rv.decay + rv.pre : 0) + echoTail + 0.25;
    const len = x.length + Math.ceil(tail * sr);
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const oc = new OC(2, len, sr);
    const buf = oc.createBuffer(1, x.length, sr); buf.getChannelData(0).set(x);
    const src = oc.createBufferSource(); src.buffer = buf;
    const bq = (type, f, q, gain) => { const n = oc.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (gain != null) n.gain.value = gain; return n; };
    const gn = v => { const n = oc.createGain(); n.gain.value = v; return n; };
    const hp = bq('highpass', 75, 0.707), mud = bq('peaking', 320, 1.0, -P.clarity * 0.4), warm = bq('lowshelf', 180, 0.707, P.warmth);
    const pres = bq('peaking', 3200, 0.9, P.clarity * 0.6), air = bq('highshelf', 7000, 0.707, P.air);
    const body = bq('lowshelf', 110, 0.707, P.body || 0);
    let last = air;
    src.connect(hp); hp.connect(body); body.connect(mud); mud.connect(warm); warm.connect(pres); pres.connect(air);
    if (P.sat > 0) {
      const ws = oc.createWaveShaper(), curve = new Float32Array(2048), k = 1 + 4 * P.sat / 100;
      for (let i = 0; i < 2048; i++) { const v = i / 1023.5 - 1; curve[i] = Math.tanh(k * v) / Math.tanh(k); }
      ws.curve = curve; ws.oversample = '4x';
      const sHp = bq('highpass', 150, 0.707), sGain = gn(0.35 * P.sat / 100), mix = gn(1);
      air.connect(mix); air.connect(sHp); sHp.connect(ws); ws.connect(sGain); sGain.connect(mix);
      last = mix;
    }
    if (P.comp > 0) {
      const a = P.comp / 100, comp = oc.createDynamicsCompressor();
      comp.threshold.value = -12 - 24 * a; comp.ratio.value = 1.5 + 4.5 * a; comp.knee.value = 12; comp.attack.value = 0.004; comp.release.value = 0.18;
      last.connect(comp); last = comp;
    }
    const master = gn(1);
    last.connect(master);
    let conv = null;
    if (P.rev > 0) {
      conv = oc.createConvolver();
      const key = P.revType + sr;
      if (!IRCache[key]) IRCache[key] = DSP.makeIRData(sr, rv, 777);
      const ir = oc.createBuffer(2, IRCache[key][0].length, sr); ir.getChannelData(0).set(IRCache[key][0]); ir.getChannelData(1).set(IRCache[key][1]);
      conv.buffer = ir;
      const wet = gn(Math.pow(P.rev / 100, 1.2) * 0.9);
      last.connect(conv); conv.connect(wet); wet.connect(master);
    }
    if (P.echo > 0) {
      const dl = oc.createDelay(2); dl.delayTime.value = P.echoTime / 1000;
      const fb = gn(P.echoFb / 100 * 0.85), lp = bq('lowpass', 3500, 0.707), out = gn(P.echo / 100 * 0.75);
      last.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(out); out.connect(master);
      if (conv) out.connect(conv);
    }
    const lim = oc.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12;
    master.connect(lim); lim.connect(oc.destination);
    src.start(0);
    const out = await renderOffline(oc);
    const chans = [out.getChannelData(0).slice(), out.getChannelData(1).slice()];
    // قص ذيل السكوت + تطبيع
    let pk = 0, end = 0;
    for (let i = 0; i < chans[0].length; i++) { const v = Math.max(Math.abs(chans[0][i]), Math.abs(chans[1][i])); if (v > pk) pk = v; }
    const silent = pk * 0.0005;
    for (let i = chans[0].length - 1; i >= 0; i--) { if (Math.abs(chans[0][i]) > silent || Math.abs(chans[1][i]) > silent) { end = i; break; } }
    end = Math.min(chans[0].length, end + Math.round(sr * 0.05));
    const target = P.volume === '1' ? 0.966 : 0.891, g = pk > 0 ? target / pk : 1;
    const fo = Math.round(sr * 0.05);
    for (const c of chans) for (let i = 0; i < end; i++) { let v = c[i] * g; if (i > end - fo) v *= (end - i) / fo; c[i] = v; }
    return { chans: chans.map(c => c.subarray(0, end)), sr };
  }
  return { stage1, stage2 };
})();
