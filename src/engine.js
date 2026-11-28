/* ترتيل — محرك العرض (الإصدار 3): نفس الرسم البياني للمعاينة والتصدير، والأصل مايتلمسش */
const ENGINE = (() => {
  const OC = () => window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const renderOffline = oc => new Promise((res, rej) => { oc.oncomplete = e => res(e.renderedBuffer); const p = oc.startRendering(); if (p && p.then) p.then(res, rej); });
  const IR = {};
  const WET_K = 2.2; // معايرة: نسبة الـ wet في الكتالوج لكسب الكونفولفر المطبَّع

  function irFor(sr, spaceId, decayScale, mono) {
    const sp = MODES.SPACES[spaceId]; if (!sp || !sp.decay) return null;
    const key = spaceId + sr + '_' + decayScale.toFixed(2) + (mono ? 'm' : 's');
    if (!IR[key]) {
      const rv = { decay: sp.decay * decayScale, pre: sp.pre, d0: sp.d0, d1: sp.d1, er: sp.er || [] };
      const ch = DSP.makeIRData(sr, rv, 4242);
      if (mono) { for (let i = 0; i < ch[0].length; i++) { const v = (ch[0][i] + ch[1][i]) * 0.5; ch[0][i] = v; ch[1][i] = v; } }
      IR[key] = ch;
    }
    return IR[key];
  }

  /* المرحلة 1 (تقيلة، بتتخزن): DC + إزالة الدوشة + دي-بلوسيف */
  async function stage1(x0, sr, p, onProg) {
    let x = x0.slice();
    let m = 0; for (let i = 0; i < x.length; i++) m += x[i]; m /= x.length || 1; if (Math.abs(m) > 1e-5) for (let i = 0; i < x.length; i++) x[i] -= m;
    if (p.nr > 0.02) x = await DSP.denoise(x, sr, p.nr, onProg);
    if (p.plos > 0) x = DSP2.deplosive(x, sr, p.plos * 0.8);
    return x;
  }

  function satCurve(type, amt) {
    const n = 2048, c = new Float32Array(n), k = 1 + 5 * amt, asym = type === 'tube' ? 0.12 * amt : 0;
    for (let i = 0; i < n; i++) { const v = i / (n - 1) * 2 - 1; const y = type === 'tape' ? Math.tanh(k * v) / Math.tanh(k) : (Math.tanh(k * (v + asym)) - Math.tanh(k * asym)) / (Math.tanh(k * (1 + asym)) - Math.tanh(k * asym)); c[i] = y; }
    return c;
  }

  /* سلسلة المؤثرات (EQ + تشبّع + ضغط + إرسال مساحة): مشتركة بين العرض والسماع الحي */
  function buildFx(c, input, p, sr, an, ir) {
    const bq = (type, f, q, g) => { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (g != null) n.gain.value = g; return n; };
    const gn = v => { const n = c.createGain(); n.gain.value = v; return n; };
    let node = input; const chain = n => { node.connect(n); node = n; return n; };
    if (typeof p.dehum === 'number' && p.dehum > 0) for (let h = 1; h <= 6; h++) { if (p.dehum * h < sr / 2) chain(bq('notch', p.dehum * h, 30)); }
    chain(bq('highpass', p.hpf, 0.707));
    if (p.lp < 19000) { chain(bq('lowpass', p.lp, 0.707)); chain(bq('lowpass', p.lp, 0.707)); }
    if (Math.abs(p.body) > 0.05) chain(bq('lowshelf', 120, 0.707, p.body));
    if (Math.abs(p.warmth) > 0.05) chain(bq('peaking', 220, 0.7, p.warmth));
    if (Math.abs(p.mud) > 0.05) chain(bq('peaking', 420, 1.2, p.mud));
    if (Math.abs(p.pres) > 0.05) chain(bq('peaking', p.presF || 3000, 0.9, p.pres));
    if (Math.abs(p.air) > 0.05) chain(bq('highshelf', 9000, 0.707, p.air));
    if (p.sat > 0.01) {
      const ws = c.createWaveShaper(); ws.curve = satCurve(p.satType, p.sat); ws.oversample = '4x';
      const hp = bq('highpass', 120, 0.707), wet = gn(0.5 * p.sat), mix = gn(1);
      node.connect(mix); node.connect(hp); hp.connect(ws); ws.connect(wet); wet.connect(mix); node = mix;
    }
    if (p.gr > 0.2 && p.ratio > 1.05) {
      const comp = c.createDynamicsCompressor(), L = (an && an.speechDb != null ? an.speechDb : -20) + 4;
      comp.threshold.value = Math.max(-60, Math.min(-3, L - p.gr / (1 - 1 / p.ratio)));
      comp.ratio.value = Math.min(20, p.ratio); comp.knee.value = 8; comp.attack.value = 0.008; comp.release.value = 0.25;
      chain(comp);
    }
    const master = gn(1); node.connect(master);
    if (ir) {
      const conv = c.createConvolver(); const b = c.createBuffer(2, ir[0].length, sr); b.getChannelData(0).set(ir[0]); b.getChannelData(1).set(ir[1]); conv.buffer = b;
      const sh = bq('highpass', 220, 0.707), sl = bq('lowpass', p.integrity === 'quran' ? 7000 : 9000, 0.707), wet = gn(p.wet * WET_K);
      node.connect(sh); sh.connect(sl); sl.connect(conv); conv.connect(wet); wet.connect(master);
    }
    return master;
  }

  /* تكرار مقطع لحد طول معيّن بتداخل ٣٠ مللي عند كل وصلة (من غير طقطقة) */
  function fillLoop(d, sr, need) {
    const xf = Math.min(Math.round(0.03 * sr), d.length >> 2), out = new Float32Array(need);
    let pos = Math.min(d.length, need); out.set(d.subarray(0, pos), 0);
    while (pos < need) {
      const st = pos - xf;
      for (let i = 0; i < xf && st + i < need; i++) { const t = (i + 0.5) / xf; out[st + i] = out[st + i] * Math.cos(t * Math.PI / 2) + d[i] * Math.sin(t * Math.PI / 2); }
      const rest = Math.min(d.length - xf, need - pos); if (rest > 0) out.set(d.subarray(xf, xf + rest), pos);
      pos += d.length - xf;
    }
    return out;
  }

  /* المرحلة 2: دي-إيسر + رايدر + تعديلات، ثم الرسم الصوتي، ثم الماسترينج */
  async function stage2(x1, sr, p, an, edits, opts) {
    opts = opts || {};
    let x = x1;
    if (p.deess > 0) x = DSP2.deess(x, sr, p.deess).y;
    if (p.rider > 0) x = DSP2.ride(x, sr, p.rider, an ? an.noiseDb : -70);
    else if (x === x1) x = x1.slice();
    // تعديلات غير مُدمّرة: كسب وفيد
    const e = edits || {};
    if (e.gainDb) { const g = Math.pow(10, e.gainDb / 20); for (let i = 0; i < x.length; i++) x[i] *= g; }
    const fi = Math.min(x.length, Math.round((e.fadeIn || 0) * sr)), fo = Math.min(x.length, Math.round((e.fadeOut || 0) * sr));
    for (let i = 0; i < fi; i++) x[i] *= i / fi;
    for (let i = 0; i < fo; i++) x[x.length - 1 - i] *= i / fo;
    if (p.texture > 0) x = DSP2.addTexture(x, p.texture);

    const sp = MODES.SPACES[p.space] || MODES.SPACES.dry, ir = p.wet > 0 ? irFor(sr, p.space, p.decay || 1, p.mono) : null;
    const tail = ir ? ir[0].length / sr + 0.3 : 0.15;
    const len = x.length + Math.ceil(tail * sr);
    const Ctx = OC(), oc = new Ctx(2, len, sr);
    const buf = oc.createBuffer(1, x.length, sr); buf.getChannelData(0).set(x);
    const src = oc.createBufferSource(); src.buffer = buf;
    const bq = (type, f, q, g) => { const n = oc.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (g != null) n.gain.value = g; return n; };
    const gn = v => { const n = oc.createGain(); n.gain.value = v; return n; };
    const master = buildFx(oc, src, p, sr, an, ir);
    // باص المكس: صوتك (بكسب مستقل) + المسارات الإضافية
    const mixBus = oc.createGain(), vg = oc.createGain(); vg.gain.value = opts.voiceMute ? 0 : Math.pow(10, (opts.voiceGainDb || 0) / 20);
    master.connect(vg); vg.connect(mixBus);
    let env = null;
    for (const t of (opts.tracks || [])) {
      const st = Math.round((t.start || 0) * sr), need = len - st; if (need <= 0 || !t.data || !t.data.length) continue;
      let d = t.loop && t.data.length < need ? fillLoop(t.data, sr, need) : t.data.subarray(0, Math.min(t.data.length, need));
      d = d.slice(); const fi = Math.min(d.length, Math.round((t.fadeIn || 0) * sr)), fo = Math.min(d.length, Math.round((t.fadeOut || 0) * sr));
      for (let i = 0; i < fi; i++) d[i] *= i / fi;
      for (let i = 0; i < fo; i++) d[d.length - 1 - i] *= i / fo;
      const tb = oc.createBuffer(1, d.length, sr); tb.getChannelData(0).set(d);
      const bs = oc.createBufferSource(); bs.buffer = tb; const tg = oc.createGain(); const base = Math.pow(10, (t.gainDb == null ? -18 : t.gainDb) / 20);
      if (t.duck) {
        // داكينج: منحنى كسب محسوب من غلاف صوتك
        if (!env) env = DSP2.envFollow(x, sr, 30, 400);
        const depth = Math.pow(10, -(t.duck.depth == null ? 12 : t.duck.depth) / 20), thr = Math.pow(10, ((an ? an.speechDb : -20) - 18) / 20), step = Math.round(sr * 0.02), n = Math.ceil(len / step), curve = new Float32Array(n);
        for (let k = 0; k < n; k++) { const i = k * step; const v = i < env.length ? env[i] : 0; curve[k] = base * (v > thr ? depth : 1); }
        for (let k = 1; k < n; k++) curve[k] = curve[k] < curve[k - 1] ? curve[k - 1] + (curve[k] - curve[k - 1]) * 0.35 : curve[k - 1] + (curve[k] - curve[k - 1]) * 0.08;
        tg.gain.setValueCurveAtTime(curve, 0, len / sr);
      } else tg.gain.value = base;
      bs.connect(tg); let out_ = tg;
      if (t.pan && oc.createStereoPanner) { const pn = oc.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, t.pan)); tg.connect(pn); out_ = pn; }
      out_.connect(mixBus); bs.start(st / sr);
    }
    mixBus.connect(oc.destination);
    src.start(0);
    const out = await renderOffline(oc);
    let chans = [out.getChannelData(0).slice(), out.getChannelData(1).slice()];
    return master_(chans, sr, p, Object.assign({ minLen: x.length }, opts));
  }

  /* الماسترينج: علو صوت حسب البروفايل، وقمة حقيقية محكومة */
  function master_(chans, sr, p, opts) {
    const prof = MODES.MASTERS[opts.master || p.master] || MODES.MASTERS.quran_natural, rep = { profile: opts.master || p.master };
    if (prof.mono || p.mono) { const a = chans[0], b = chans[1]; for (let i = 0; i < a.length; i++) { const v = (a[i] + b[i]) * 0.5; a[i] = v; b[i] = v; } rep.mono = true; }
    // قص الذيل الصامت
    let pk = DSP2.samplePeak(chans), end = chans[0].length; const sil = pk * 0.001;
    for (let i = chans[0].length - 1; i >= 0; i--) { if (Math.abs(chans[0][i]) > sil || Math.abs(chans[1][i]) > sil) { end = Math.min(chans[0].length, i + Math.round(sr * 0.05)); break; } }
    // ممنوع نقص أي جزء من التسجيل الأصلي — بنقص بس ذيل الصدى الزيادة
    end = Math.max(end, Math.min(chans[0].length, opts.minLen || 0));
    chans = chans.map(c => c.subarray(0, end));
    const L0 = DSP2.loudness(chans, sr); rep.lufsIn = L0.lufs; rep.reliable = L0.reliable;
    const ceil = Math.pow(10, prof.tp / 20);
    let gainDb = 0, grDb = 0;
    if (prof.lufs != null && L0.reliable) {
      gainDb = prof.lufs - L0.lufs;
      const tp0 = DSP2.truePeak(chans), tpAfter = DSP2.db(tp0) + gainDb, over = tpAfter - prof.tp;
      if (over > prof.maxGr) { gainDb -= (over - prof.maxGr); rep.note = 'خفّضنا الهدف شوية عشان نحافظ على الديناميكية الطبيعية'; }
    } else if (prof.lufs == null || !L0.reliable) {
      const tp0 = DSP2.truePeak(chans); gainDb = Math.min(0, prof.tp - 0.3 - DSP2.db(tp0)); if (!L0.reliable && prof.lufs != null) rep.note = 'التسجيل قصير، فاكتفينا بضبط القمة بدل علو الصوت';
    }
    const g = Math.pow(10, gainDb / 20); for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= g;
    if (DSP2.truePeak(chans) > ceil) grDb = -DSP2.limit(chans, sr, ceil * Math.pow(10, -0.6 / 20), 90);
    let tp = DSP2.truePeak(chans);
    if (tp > ceil) { const s = ceil / tp * 0.995; for (const c of chans) for (let i = 0; i < c.length; i++) c[i] *= s; tp = DSP2.truePeak(chans); }
    const fo = Math.min(chans[0].length - (opts.minLen || 0), Math.round(sr * 0.03)); if (fo > 1) for (const c of chans) for (let i = 0; i < fo; i++) c[c.length - 1 - i] *= i / fo;
    const L1 = DSP2.loudness(chans, sr);
    Object.assign(rep, { lufs: L1.lufs, lra: L1.lra, tp: DSP2.db(tp), limiterGr: grDb, gainDb, target: prof.lufs });
    return { chans, sr, report: rep };
  }

  return { stage1, stage2, master_, irFor, buildFx, WET_K };
})();
