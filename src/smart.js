/* ترتيل — أدوات ذكية محلية (من غير نت ومن غير نموذج لغة): تقطيع ذكي، بصمة الصوت، مطابقة صوت مرجعي، وضغط ZIP.
   كلها دوال نقية بتشتغل على الصوت اللي في الجهاز. مفيش ولا حاجة بتتعدّل من غير مراجعة المستخدم. */
const SMART = (() => {
  const db = v => 20 * Math.log10(v + 1e-9), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- أجزاء الكلام والسكتات ---------- */
  function frames(x, sr, hop) {
    const h = Math.max(1, Math.round(sr * (hop || 0.02))), n = Math.floor(x.length / h), r = new Float32Array(n);
    for (let f = 0; f < n; f++) { let s = 0; for (let i = 0; i < h; i++) { const v = x[f * h + i]; s += v * v; } r[f] = db(Math.sqrt(s / h)); }
    return { r, hop: h / sr };
  }
  const pct = (arr, p) => { const a = Array.from(arr).sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : -90; };
  /* بيرجّع جمل الكلام [{s,e,db}] بالثواني. الفجوات الأقصر من ٠٫٢٥ ث بتتوصّل (وقفات بين الكلمات) */
  function phrases(x, sr, an) {
    const { r, hop } = frames(x, sr), noise = an && an.noiseDb != null ? an.noiseDb : pct(r, 0.1), speech = an && an.speechDb != null ? an.speechDb : pct(r, 0.85);
    const thr = noise + Math.min(14, Math.max(6, (speech - noise) * 0.3)), act = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) act[i] = r[i] > thr ? 1 : 0;
    const bridge = Math.round(0.25 / hop), minLen = Math.round(0.15 / hop), out = []; let i = 0;
    while (i < act.length) {
      if (!act[i]) { i++; continue; }
      let j = i, last = i; while (j < act.length && j - last <= bridge) { if (act[j]) last = j; j++; }
      if (last - i + 1 >= minLen) { let s = 0, c = 0; for (let k = i; k <= last; k++) if (act[k]) { s += r[k]; c++; } out.push({ s: i * hop, e: (last + 1) * hop, db: s / Math.max(1, c) }); }
      i = last + 1;
    }
    return out;
  }
  /* سكتات طويلة بين الجمل: بنقترح تقصيرها وإبقاء "keep" ثانية سكوت */
  function longSilences(ph, minGap, keep) {
    minGap = minGap || 0.9; keep = keep == null ? 0.45 : keep; const out = [];
    for (let i = 1; i < ph.length; i++) { const g0 = ph[i - 1].e, g1 = ph[i].s, gap = g1 - g0; if (gap >= minGap) out.push({ s: g0 + keep / 2, e: g1 - keep / 2, len: gap - keep, gap }); }
    return out;
  }
  /* بيشيل المدى المحدد، وبيعمل فيد قصير جداً عند الوصلة (جوه السكوت) عشان مايبقاش فيه طقطقة */
  function applyCuts(x, sr, cuts) {
    cuts = cuts.slice().sort((a, b) => a.s - b.s); const fx = Math.round(0.01 * sr), segs = []; let pos = 0;
    for (const c of cuts) { const a = Math.round(c.s * sr), b = Math.round(c.e * sr); if (a > pos) segs.push([pos, a]); pos = Math.max(pos, b); }
    if (pos < x.length) segs.push([pos, x.length]);
    let n = 0; segs.forEach(s => n += s[1] - s[0]); const out = new Float32Array(n); let o = 0;
    segs.forEach(([a, b], k) => { out.set(x.subarray(a, b), o); const len = b - a;
      if (k > 0) for (let i = 0; i < Math.min(fx, len); i++) out[o + i] *= i / fx;
      if (k < segs.length - 1) for (let i = 0; i < Math.min(fx, len); i++) out[o + len - 1 - i] *= i / fx;
      o += len; });
    return out;
  }
  /* اقتراح لحظات تصلح مقاطع قصيرة للمشاركة (٢٠–٦٠ ث): بتبدأ بعد وقفة وتنتهي عند وقفة، كلام متصل وعالي */
  function suggestClips(ph, dur, opts) {
    opts = opts || {}; const minL = opts.min || 15, maxL = opts.max || 60, want = opts.count || 3, cand = [];
    if (!ph.length) return [];
    const refDb = pct(ph.map(p => p.db), 0.5);
    for (let i = 0; i < ph.length; i++) {
      for (let j = i; j < ph.length; j++) {
        const s = Math.max(0, ph[i].s - 0.15), e = Math.min(dur, ph[j].e + 0.3), len = e - s; if (len > maxL) break; if (len < minL) continue;
        let act = 0, lv = 0; for (let k = i; k <= j; k++) { act += ph[k].e - ph[k].s; lv += ph[k].db * (ph[k].e - ph[k].s); }
        const density = act / len, level = (lv / act - refDb) / 12, lenScore = 1 - Math.abs(len - 40) / 40;
        let longGap = 0; for (let k = i + 1; k <= j; k++) longGap = Math.max(longGap, ph[k].s - ph[k - 1].e);
        const clean = (i === 0 || ph[i].s - ph[i - 1].e >= 0.4 ? 0.15 : 0) + (j === ph.length - 1 || ph[j + 1].s - ph[j].e >= 0.4 ? 0.15 : 0);
        const score = density * 1.2 + clamp(level, -0.5, 0.5) + Math.max(0, lenScore) * 0.6 + clean - Math.max(0, longGap - 1.2) * 0.3;
        cand.push({ s, e, len, score, density });
      }
    }
    cand.sort((a, b) => b.score - a.score); const picked = [];
    for (const c of cand) { if (picked.length >= want) break; if (picked.every(p => c.e <= p.s || c.s >= p.e)) picked.push(c); }
    return picked.sort((a, b) => a.s - b.s);
  }

  /* ---------- بصمة الصوت (Voice DNA): ملف صوتي محلي بموافقة المستخدم، مش بصمة بيومترية ولا استنساخ صوت ---------- */
  const DNA_KEYS = ['lowDb', 'mudDb', 'presDb', 'sibDb', 'airDb', 'snr', 'lra', 'speechDb'];
  function dnaFrom(an, f0) {
    const d = { n: 1, v: 1 }; DNA_KEYS.forEach(k => { d[k] = an && isFinite(an[k]) ? an[k] : null; });
    d.f0 = f0 && f0.p50 ? { p10: f0.p10, p50: f0.p50, p90: f0.p90 } : null; return d;
  }
  function dnaMerge(old, cur) {
    if (!old) return cur; const n = Math.min(old.n, 19), out = { n: old.n + 1, v: 1 };
    DNA_KEYS.forEach(k => { out[k] = old[k] == null ? cur[k] : cur[k] == null ? old[k] : (old[k] * n + cur[k]) / (n + 1); });
    out.f0 = old.f0 && cur.f0 ? { p10: (old.f0.p10 * n + cur.f0.p10) / (n + 1), p50: (old.f0.p50 * n + cur.f0.p50) / (n + 1), p90: (old.f0.p90 * n + cur.f0.p90) / (n + 1) } : (cur.f0 || old.f0); return out;
  }
  /* تعديلات بتخلّي التسجيل الحالي أقرب لطابعك المعتاد. من غير ما تغيّر نغمة أو سرعة. بتحتاج ٣ تسجيلات على الأقل */
  function dnaOffsets(d, an, cap) {
    const o = { body: 0, mud: 0, pres: 0, air: 0, deess: 0 }; if (!d || d.n < 3 || !an) return o; cap = cap || 3;
    const dz = (a, b, k) => (a == null || b == null || !isFinite(a) || !isFinite(b) || Math.abs(a - b) < 1.5) ? 0 : clamp((a - b) * k, -cap, cap);
    o.body = dz(d.lowDb, an.lowDb, 0.5); o.mud = dz(d.mudDb, an.mudDb, 0.5); o.pres = dz(d.presDb, an.presDb, 0.5); o.air = dz(d.airDb, an.airDb, 0.4);
    if (d.sibDb != null && an.sibDb != null && an.sibDb - d.sibDb > 2) o.deess = clamp((an.sibDb - d.sibDb) * 0.03, 0, 0.2);
    return o;
  }

  /* ---------- مطابقة صوت مرجعي: توازن النغمة والديناميكية بس. مش بتقلّد هوية متكلم ومش بتطابق المساحة ---------- */
  function matchReference(ref, usr, base) {
    const g = (k, f) => (ref[k] == null || usr[k] == null || !isFinite(ref[k]) || !isFinite(usr[k])) ? null : clamp((ref[k] - usr[k]) * f, -8, 8);
    const pro = {}, put = (k, v) => { if (v != null) pro[k] = +v.toFixed(1); };
    put('body', g('lowDb', 0.8)); put('mud', g('mudDb', 0.7)); put('pres', g('presDb', 0.7)); put('air', g('airDb', 0.6));
    if (ref.lra != null && usr.lra != null && isFinite(ref.lra) && isFinite(usr.lra)) {
      const d = usr.lra - ref.lra; // لو المرجع أهدى ديناميكياً بنزوّد الضغط، ولو أوسع بنخففه
      pro.ratio = +clamp((base && base.ratio ? base.ratio : 2) + d * 0.12, 1.2, 3.5).toFixed(2); pro.gr = +clamp((base && base.gr ? base.gr : 3) + d * 0.4, 0.5, 6).toFixed(1);
    }
    return { pro, target: ref.lufs != null && isFinite(ref.lufs) ? ref.lufs : null };
  }

  /* ---------- ZIP بدون ضغط (store) لتصدير الستيمز في ملف واحد ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) { // files: [{name, data: Uint8Array}]
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of files) {
      const nm = enc.encode(f.name), crc = crc32(f.data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true);
      h.setUint32(14, crc, true); h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), nm, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true);
      c.setUint32(16, crc, true); c.setUint32(20, f.data.length, true); c.setUint32(24, f.data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + f.data.length;
    }
    let cl = 0; cen.forEach(p => cl += p.length); const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cl, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }

  return { frames, phrases, longSilences, applyCuts, suggestClips, dnaFrom, dnaMerge, dnaOffsets, matchReference, zip, crc32 };
})();
if (typeof module !== 'undefined') module.exports = SMART;
