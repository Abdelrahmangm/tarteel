/* ترتيل — استوديو الفيديو: خلفياتك + معاينة حقيقية + تصدير فيديو على الجهاز */
const VIDEO = (() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const arNum = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const fmt = s => { s = Math.max(0, Math.round(s)); return arNum(String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')); };
  let D, A = null, V = null, bgEl = null, bgKind = null, playing = null, raf = 0, rec = null, env = null;
  const FORMATS = { '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350], '16:9': [1920, 1080] };
  const BUILTIN = [
    { id: 'b_scene', name: 'منظر ترتيل', kind: 'scene' },
    { id: 'b_black', name: 'أسود خالص', kind: 'color', c: ['#0b0a0c', '#0b0a0c'] },
    { id: 'b_sand', name: 'رملي دافي', kind: 'color', c: ['#e9c9a3', '#b07446'] },
    { id: 'b_night', name: 'ليل', kind: 'color', c: ['#1d2333', '#07080d'] },
    { id: 'b_dusk', name: 'غروب', kind: 'color', c: ['#f4d6b5', '#6f6066'] }
  ];
  const TEMPLATES = {
    pure: { ar: 'خالص', bg: 'b_black', dim: 0, blur: 0, warm: 0, title: true, wave: false, motion: 0, font: 'light' },
    serenity: { ar: 'سكينة', bg: 'b_scene', dim: 0.15, blur: 0, warm: 0, title: true, wave: false, motion: 1, font: 'light' },
    golden: { ar: 'الزمن الجميل', bg: 'b_sand', dim: 0.25, blur: 0, warm: 0.6, grain: 0.5, title: true, wave: false, motion: 0.5, font: 'serif' },
    midnight: { ar: 'سكون الليل', bg: 'b_night', dim: 0.35, blur: 2, warm: 0, title: true, wave: false, motion: 0.4, font: 'light' },
    modern: { ar: 'عصري', bg: 'b_dusk', dim: 0.2, blur: 0, warm: 0.1, title: true, wave: true, motion: 0.3, font: 'bold' },
    podcast: { ar: 'بودكاست', bg: 'b_night', dim: 0.3, blur: 6, warm: 0, title: true, wave: true, motion: 0, font: 'bold' },
    luxury: { ar: 'فخامة هادية', bg: 'b_black', dim: 0, blur: 0, warm: 0.2, title: true, wave: false, motion: 0, font: 'serif', gold: true },
    heritage: { ar: 'التراث', bg: 'b_sand', dim: 0.3, blur: 0, warm: 0.45, grain: 0.3, title: true, wave: false, motion: 0.2, font: 'serif', gold: true },
    story: { ar: 'حكاية', bg: 'b_dusk', dim: 0.25, blur: 1, warm: 0.3, grain: 0.15, title: true, wave: false, motion: 0.5, font: 'serif' },
    vradio: { ar: 'إذاعة قديمة', bg: 'b_sand', dim: 0.35, blur: 0, warm: 0.7, grain: 0.7, title: true, wave: true, motion: 0.1, font: 'serif' },
    custom: { ar: 'مخصص' }
  };

  function defaults(kind) { return { fmt: '9:16', q: 1080, bg: 'b_scene', fit: 'fill', zoom: 1, px: 0.5, py: 0.5, dim: 0.15, blur: 0, bright: 1, warm: 0, grain: 0, motion: 0.6, shortBg: 'loop', srcAudio: false, srcVol: 0.3, title: '', sub: '', surah: '', showTitle: true, wave: false, pos: 'bottom', font: 'light', gold: false, safe: true, tpl: 'serenity', start: 0, end: null, approved: false }; }

  /* ---------------- المكتبة: خلفياتي ---------------- */
  async function listAssets() { return (await D.DB.all('assets')).filter(a => a.type === 'video' || a.type === 'image').sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || b.date - a.date); }
  function probe(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), isV = /^video\//.test(file.type) || /\.(mp4|mov|m4v|webm)$/i.test(file.name);
      const done = (ok, info) => { if (!ok) { URL.revokeObjectURL(url); return rej(info); } res(Object.assign(info, { url })); };
      const to = setTimeout(() => done(false, 'timeout'), 12000);
      if (isV) {
        const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
        v.onloadeddata = () => { clearTimeout(to); v.currentTime = Math.min(0.5, (v.duration || 1) / 3); v.onseeked = () => { done(true, { type: 'video', w: v.videoWidth, h: v.videoHeight, dur: v.duration, thumb: snap(v, v.videoWidth, v.videoHeight) }); }; };
        v.onerror = () => { clearTimeout(to); done(false, 'decode'); };
      } else {
        const im = new Image(); im.onload = () => { clearTimeout(to); done(true, { type: 'image', w: im.naturalWidth, h: im.naturalHeight, thumb: snap(im, im.naturalWidth, im.naturalHeight) }); }; im.onerror = () => { clearTimeout(to); done(false, 'decode'); }; im.src = url;
      }
    });
  }
  function snap(src, w, h) { const c = document.createElement('canvas'), s = 160 / Math.max(w, h); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); try { return c.toDataURL('image/jpeg', 0.7); } catch (e) { return ''; } }
  async function addAssets(files) {
    let ok = 0, bad = 0;
    for (const f of files) {
      try {
        const info = await probe(f); URL.revokeObjectURL(info.url);
        const id = 'a' + Date.now() + Math.floor(Math.random() * 1000);
        await D.DB.put('assetData', { id, blob: f });
        await D.DB.put('assets', { id, name: f.name.replace(/\.[^.]+$/, ''), type: info.type, mime: f.type, size: f.size, w: info.w, h: info.h, dur: info.dur || 0, thumb: info.thumb, date: Date.now(), fav: false });
        ok++; if (!V.bg || V.bg.startsWith('b_')) V.bg = id;
      } catch (e) { bad++; }
    }
    if (ok) D.toast(`اتضاف ${arNum(ok)} خلفية لـ«خلفياتي» (اتنسخت على الجهاز)`);
    if (bad) D.toast(`${arNum(bad)} ملف مش بيتفتح على الجهاز ده (الصيغة مش مدعومة أو لسه مانزلش من iCloud)`, 4000);
    await renderAssets(); await loadBg();
  }
  async function renderAssets() {
    const list = await listAssets();
    $('#vBgList').innerHTML = BUILTIN.map(b => `<button class="vbg ${V.bg === b.id ? 'on' : ''}" data-bg="${b.id}" style="background:${b.kind === 'scene' ? 'linear-gradient(180deg,#d9a77b,#f4dcc0 55%,#7a5f4f)' : `linear-gradient(180deg,${b.c[0]},${b.c[1]})`}"><span>${b.name}</span></button>`).join('')
      + list.map(a => `<button class="vbg ${V.bg === a.id ? 'on' : ''}" data-bg="${a.id}" style="background-image:url('${a.thumb}')"><span>${a.fav ? '★ ' : ''}${esc(a.name)}${a.type === 'video' ? ' · ' + fmt(a.dur) : ''}</span><i data-amenu="${a.id}">⋯</i></button>`).join('');
    $('#vMine').textContent = list.length ? `خلفياتي (${arNum(list.length)})` : 'خلفياتي — لسه فاضية';
  }
  async function assetMenu(id) {
    const a = await D.DB.get('assets', id); if (!a) return;
    const act = await choice(a.name, [['fav', a.fav ? 'شيلها من المفضلة' : 'ضيفها للمفضلة'], ['ren', 'إعادة تسمية'], ['del', 'حذف من الجهاز']]);
    if (act === 'fav') { a.fav = !a.fav; await D.DB.put('assets', a); }
    if (act === 'ren') { const n = await D.promptBox('الاسم الجديد', a.name); if (n) { a.name = n; await D.DB.put('assets', a); } }
    if (act === 'del') {
      const used = (await D.DB.all('meta')).filter(m => m.visual && m.visual.bg === id).length;
      if (await D.confirmBox(used ? `الخلفية دي مستخدمة في ${arNum(used)} مشروع. لو اتمسحت المشاريع دي هترجع لخلفية افتراضية. تمسحها؟` : 'تمسح الخلفية دي من الجهاز؟', 'امسح', 'لأ')) { await D.DB.del('assets', id); await D.DB.del('assetData', id); if (V.bg === id) { V.bg = 'b_scene'; await loadBg(); } }
    }
    renderAssets();
  }
  function choice(title, opts) { return new Promise(res => { const d = $('#vChoice'); $('#vChoiceT').textContent = title; $('#vChoiceB').innerHTML = opts.map(o => `<button class="gbtn" data-ch="${o[0]}">${o[1]}</button>`).join('') + '<button class="gbtn" data-ch="">إلغاء</button>'; d.hidden = false; $('#vChoiceB').onclick = e => { const b = e.target.closest('[data-ch]'); if (!b) return; d.hidden = true; res(b.dataset.ch); }; }); }

  /* ---------------- الخلفية الحالية ---------------- */
  let sceneImg = null;
  function sceneImage() {
    if (sceneImg) return Promise.resolve(sceneImg);
    return new Promise(res => { const svg = document.querySelector('#scene svg').outerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1720" '); const im = new Image(); im.onload = () => { sceneImg = im; res(im); }; im.onerror = () => res(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  }
  async function loadBg() {
    if (bgEl && bgEl.tagName === 'VIDEO') { bgEl.pause(); URL.revokeObjectURL(bgEl.src); }
    bgEl = null; bgKind = null;
    const b = BUILTIN.find(x => x.id === V.bg);
    if (b) { bgKind = b.kind; if (b.kind === 'scene') bgEl = await sceneImage(); }
    else {
      const a = await D.DB.get('assets', V.bg), d = await D.DB.get('assetData', V.bg);
      if (!a || !d) { V.bg = 'b_scene'; return loadBg(); }
      const url = URL.createObjectURL(d.blob);
      if (a.type === 'video') { const v = document.createElement('video'); v.src = url; v.muted = true; v.playsInline = true; v.preload = 'auto'; v.loop = false; await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 8000); }); bgEl = v; bgKind = 'video'; }
      else { const im = new Image(); im.src = url; await new Promise(r => { im.onload = r; im.onerror = r; }); bgEl = im; bgKind = 'image'; }
    }
    $('#vShortRow').hidden = bgKind !== 'video'; $('#vSrcRow').hidden = bgKind !== 'video' || A.kind === 'quran';
    $$('#vBgList .vbg').forEach(x => x.classList.toggle('on', x.dataset.bg === V.bg));
    draw(curT());
  }
  function bgTime(t) {
    if (bgKind !== 'video' || !bgEl.duration) return 0; const d = bgEl.duration;
    return V.shortBg === 'freeze' ? Math.min(t, d - 0.04) : t % d;
  }

  /* ---------------- الرسم ---------------- */
  function canvasSize() { const [w, h] = FORMATS[V.fmt]; const s = V.q === 720 ? 720 / Math.min(w, h) : 1; return [Math.round(w * s / 2) * 2, Math.round(h * s / 2) * 2]; }
  function draw(t, cv) {
    cv = cv || $('#vCanvas'); const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    const filters = []; if (V.blur > 0) filters.push(`blur(${V.blur * W / 1080}px)`); if (V.bright !== 1) filters.push(`brightness(${V.bright})`); if (V.warm > 0) filters.push(`sepia(${V.warm * 0.5}) saturate(${1 + V.warm * 0.2})`);
    g.filter = filters.length ? filters.join(' ') : 'none';
    if (bgKind === 'color') { const b = BUILTIN.find(x => x.id === V.bg), gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, b.c[0]); gr.addColorStop(1, b.c[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    else if (bgEl) {
      const sw = bgEl.videoWidth || bgEl.naturalWidth || bgEl.width, sh = bgEl.videoHeight || bgEl.naturalHeight || bgEl.height;
      if (sw && sh) {
        const motion = (bgKind !== 'video' ? V.motion : 0) * 0.06, mz = 1 + motion * (0.5 + 0.5 * Math.sin(t / 9));
        let sc = V.fit === 'fit' ? Math.min(W / sw, H / sh) : Math.max(W / sw, H / sh); sc *= V.zoom * mz;
        const dw = sw * sc, dh = sh * sc, dx = (W - dw) * V.px, dy = (H - dh) * V.py;
        if (V.fit === 'fit' && V.blur === 0) { g.filter = 'blur(30px) brightness(.6)'; const s2 = Math.max(W / sw, H / sh); g.drawImage(bgEl, (W - sw * s2) / 2, (H - sh * s2) / 2, sw * s2, sh * s2); g.filter = filters.length ? filters.join(' ') : 'none'; }
        g.drawImage(bgEl, dx, dy, dw, dh);
      }
    }
    g.filter = 'none';
    if (V.dim > 0) { g.fillStyle = `rgba(0,0,0,${V.dim})`; g.fillRect(0, 0, W, H); }
    if (V.grain > 0) { const n = Math.round(W * H / 900 * V.grain); g.fillStyle = 'rgba(255,240,220,.06)'; let s = Math.floor(t * 30) * 9301 + 49297; for (let i = 0; i < n; i++) { s = (s * 9301 + 49297) % 233280; const x = s / 233280 * W; s = (s * 9301 + 49297) % 233280; g.fillRect(x, s / 233280 * H, 2, 2); } }
    // النصوص (اللي المستخدم كتبها بنفسه)
    const u = W / 1080, base = V.pos === 'top' ? H * 0.16 : V.pos === 'center' ? H * 0.46 : H * 0.72;
    g.direction = 'rtl'; g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 18 * u;
    const ff = V.font === 'serif' ? '"Noto Naskh Arabic","Geeza Pro",serif' : '-apple-system,"SF Arabic","Geeza Pro",sans-serif', fw = V.font === 'bold' ? 700 : V.font === 'light' ? 300 : 500;
    const col = V.gold ? '#f0d38f' : '#fff';
    if (V.showTitle) {
      let y = base;
      if (V.surah) { g.font = `${fw} ${Math.round(64 * u)}px ${ff}`; g.fillStyle = col; g.fillText(V.surah, W / 2, y); y += 78 * u; }
      if (V.title) { g.font = `${Math.max(300, fw - 200)} ${Math.round(44 * u)}px ${ff}`; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillText(V.title, W / 2, y); y += 58 * u; }
      if (V.sub) { g.font = `400 ${Math.round(32 * u)}px ${ff}`; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(V.sub, W / 2, y); }
    }
    g.shadowBlur = 0;
    // موجة حقيقية من الصوت
    if (V.wave && env) {
      const n = 48, bw = W * 0.6 / n, cx = W * 0.2, cy = V.pos === 'top' ? H * 0.82 : H * 0.88, fps = 30, i0 = Math.floor((t + V.start) * fps);
      g.fillStyle = V.gold ? 'rgba(240,211,143,.9)' : 'rgba(255,255,255,.85)';
      for (let i = 0; i < n; i++) { const k = i0 + i - n / 2, v = k >= 0 && k < env.length ? env[k] : 0, hh = Math.max(3 * u, v * 120 * u); g.globalAlpha = 1 - Math.abs(i - n / 2) / (n / 2) * 0.7; g.fillRect(cx + i * bw, cy - hh / 2, bw * 0.55, hh); }
      g.globalAlpha = 1;
    }
    if (V.safe && cv.id === 'vCanvas') { g.strokeStyle = 'rgba(255,255,255,.35)'; g.setLineDash([10 * u, 10 * u]); g.lineWidth = 2 * u; g.strokeRect(W * 0.06, H * (V.fmt === '9:16' ? 0.12 : 0.06), W * 0.88, H * (V.fmt === '9:16' ? 0.68 : 0.88)); g.setLineDash([]); }
    g.restore();
  }
  function buildEnv() { const ch = A.chans[0], sr = A.sr, step = Math.round(sr / 30), n = Math.ceil(ch.length / step); env = new Float32Array(n); let mx = 1e-6; for (let k = 0; k < n; k++) { let m = 0; for (let i = k * step; i < Math.min(ch.length, (k + 1) * step); i += 4) { const v = Math.abs(ch[i]); if (v > m) m = v; } env[k] = m; if (m > mx) mx = m; } for (let k = 0; k < n; k++) env[k] = Math.pow(env[k] / mx, 0.7); }

  /* ---------------- المعاينة ---------------- */
  let pos = 0;
  function curT() { if (playing) return D.ctx().currentTime - playing.t0; return pos; }
  function segDur() { return (V.end == null ? A.dur : V.end) - V.start; }
  function previewPlay() {
    if (playing) return previewStop();
    const c = D.ctx(), b = c.createBuffer(A.chans.length, A.chans[0].length, A.sr); A.chans.forEach((d, i) => b.getChannelData(i).set(d));
    const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination);
    const from = Math.min(pos, segDur() - 0.05), t = c.currentTime + 0.05; s.start(t, V.start + from, segDur() - from);
    playing = { s, t0: t - from }; s.onended = () => { if (playing && playing.s === s) { pos = 0; previewStop(); } };
    if (bgKind === 'video') { bgEl.currentTime = bgTime(from); bgEl.play().catch(() => { }); }
    $('#vPlay').textContent = '■'; loop();
  }
  function previewStop() { if (playing) { pos = Math.max(0, D.ctx().currentTime - playing.t0); try { playing.s.onended = null; playing.s.stop(); } catch (e) { } playing = null; } if (bgKind === 'video') bgEl.pause(); $('#vPlay').textContent = '▶'; cancelAnimationFrame(raf); }
  function loop() {
    const t = curT();
    if (bgKind === 'video' && bgEl.duration) { const want = bgTime(t); if (V.shortBg === 'freeze' && t >= bgEl.duration - 0.05) { bgEl.pause(); } else if (Math.abs(bgEl.currentTime - want) > 0.25) { bgEl.currentTime = want; if (bgEl.paused && playing) bgEl.play().catch(() => { }); } else if (bgEl.ended && V.shortBg === 'loop') { bgEl.currentTime = 0; bgEl.play().catch(() => { }); } }
    draw(t); $('#vSeek').value = Math.min(1, t / segDur()); $('#vTime').textContent = fmt(t) + ' / ' + fmt(segDur());
    if (playing) raf = requestAnimationFrame(loop);
  }

  /* ---------------- التصدير ---------------- */
  function pickMime() {
    const c = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return null;
    for (const m of c) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) { } }
    return null;
  }
  async function exportVideo() {
    if (rec) return;
    if (A.kind === 'quran' && (V.start > 0.05 || (V.end != null && V.end < A.dur - 0.05)) && !V.approved) { D.toast('في التلاوة لازم تراجع بداية ونهاية المقطع بنفسك وتعلّم على «راجعت البداية والنهاية»', 4500); return; }
    const mime = pickMime(); if (!mime) { D.toast('الجهاز ده مش بيدعم تسجيل الفيديو من المتصفح. الصوت لسه تقدر تصدّره WAV.', 5000); return; }
    previewStop();
    const [W, H] = canvasSize(), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = D.ctx(), dest = c.createMediaStreamDestination(), b = c.createBuffer(A.chans.length, A.chans[0].length, A.sr); A.chans.forEach((d, i) => b.getChannelData(i).set(d));
    const s = c.createBufferSource(); s.buffer = b; s.connect(dest);
    let srcGain = null;
    if (bgKind === 'video' && V.srcAudio && A.kind !== 'quran') { try { const ms = c.createMediaElementSource(bgEl); srcGain = c.createGain(); srcGain.gain.value = V.srcVol; ms.connect(srcGain); srcGain.connect(dest); bgEl.muted = false; } catch (e) { } }
    const stream = cv.captureStream(30); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: V.q === 1080 ? 8000000 : 4500000, audioBitsPerSecond: 192000 }), parts = [];
    mr.ondataavailable = e => e.data && e.data.size && parts.push(e.data);
    const stopped = new Promise(r => mr.onstop = r);
    const dur = segDur(); let cancelled = false;
    rec = { mr, s, cancel: () => { cancelled = true; try { s.stop(); } catch (e) { } } };
    $('#vExpOv').hidden = false; $('#vExpTxt').textContent = 'بنسجّل الفيديو على الجهاز… سيب الشاشة مفتوحة';
    draw(0, cv); if (bgKind === 'video') { bgEl.currentTime = bgTime(0); await new Promise(r => { bgEl.onseeked = r; setTimeout(r, 400); }); }
    mr.start(1000);
    const t0 = c.currentTime + 0.1; s.start(t0, V.start, dur);
    if (bgKind === 'video') setTimeout(() => bgEl.play().catch(() => { }), 100);
    const tick = () => {
      if (!rec) return; const t = Math.max(0, c.currentTime - t0);
      if (bgKind === 'video' && bgEl.duration) { if (V.shortBg === 'freeze' && t >= bgEl.duration - 0.05) bgEl.pause(); else if (bgEl.ended || Math.abs(bgEl.currentTime - bgTime(t)) > 0.3) { bgEl.currentTime = bgTime(t); bgEl.play().catch(() => { }); } }
      draw(t, cv); $('#vExpBar').style.width = Math.min(100, t / dur * 100) + '%'; $('#vExpTime').textContent = fmt(t) + ' / ' + fmt(dur);
    };
    const iv = setInterval(tick, 1000 / 30);
    await new Promise(r => s.onended = r);
    await new Promise(r => setTimeout(r, 250)); clearInterval(iv); mr.stop(); await stopped;
    if (bgKind === 'video') { bgEl.pause(); bgEl.muted = true; } if (srcGain) try { srcGain.disconnect(); } catch (e) { }
    rec = null; $('#vExpOv').hidden = true;
    if (cancelled) { D.toast('اتلغى التصدير'); return; }
    const isMp4 = mime.startsWith('video/mp4'), blob = new Blob(parts, { type: isMp4 ? 'video/mp4' : 'video/webm' });
    // نقرأ الترميز الفعلي من جوه الملف بدل ما نفترضه
    const head = new Uint8Array(await blob.slice(0, Math.min(blob.size, 2097152)).arrayBuffer()), str = new TextDecoder('iso-8859-1').decode(head);
    const vc = /avc1|avc3/.test(str) ? 'H.264' : /vp09|V_VP9/.test(str) ? 'VP9' : /vp08|V_VP8/.test(str) ? 'VP8' : /av01|V_AV1/.test(str) ? 'AV1' : '؟', ac = /mp4a/.test(str) ? 'AAC' : /Opus|A_OPUS/.test(str) ? 'Opus' : '؟';
    const social = isMp4 && vc === 'H.264' && ac === 'AAC';
    // تحقق إن الملف بيتشغل فعلاً
    const check = await new Promise(r => { const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.src = URL.createObjectURL(blob); v.onloadedmetadata = () => r({ ok: true, d: v.duration }); v.onerror = () => r({ ok: false }); setTimeout(() => r({ ok: false, timeout: true }), 6000); });
    const name = (A.name || 'ترتيل').replace(/[\\/:*?"<>|]/g, '') + (isMp4 ? '.mp4' : '.webm');
    $('#vDone').hidden = false;
    $('#vDoneTxt').innerHTML = `${isMp4 ? 'MP4' : 'WebM'} · فيديو ${vc} · صوت ${ac}${social ? ' — الصيغة القياسية للسوشيال' : ' — المتصفح ده مابيطلّعش H.264/AAC، فالملف ممكن مايتقبلش على كل المنصات'}<br>المقاس ${arNum(W)}×${arNum(H)} · ${check.ok && isFinite(check.d) ? 'المدة ' + fmt(check.d) : 'المدة اتأكدت أثناء التسجيل ' + fmt(dur)} · ${(blob.size / 1048576).toFixed(1)} ميجا`;
    V._file = new File([blob], name, { type: blob.type });
  }

  /* ---------------- الواجهة ---------------- */
  function syncUI() {
    $$('#vFmt button').forEach(b => b.classList.toggle('on', b.dataset.f === V.fmt));
    $$('#vTpl button').forEach(b => b.classList.toggle('on', b.dataset.t === V.tpl));
    $$('[data-v]').forEach(el => { const k = el.dataset.v; if (el.type === 'checkbox') el.checked = !!V[k]; else el.value = V[k]; });
    $('#vQuranNote').hidden = A.kind !== 'quran';
    $('#vApproveRow').hidden = A.kind !== 'quran';
    $('#vStart').max = $('#vEnd').max = A.dur; $('#vStart').value = V.start; $('#vEnd').value = V.end == null ? A.dur : V.end;
    $('#vRange').textContent = `من ${fmt(V.start)} لحد ${fmt(V.end == null ? A.dur : V.end)} (${fmt(segDur())})`;
    const [W, H] = canvasSize(), cv = $('#vCanvas'); if (cv.width !== Math.round(W / 3) || cv.height !== Math.round(H / 3)) { cv.width = Math.round(W / 3); cv.height = Math.round(H / 3); }
    cv.style.aspectRatio = W + '/' + H;
    draw(curT());
  }
  function applyTpl(k) { const t = TEMPLATES[k]; V.tpl = k; if (k !== 'custom') { ['dim', 'blur', 'warm', 'motion', 'font'].forEach(x => V[x] = t[x]); V.grain = t.grain || 0; V.wave = t.wave; V.gold = !!t.gold; V.showTitle = t.title; if (V.bg.startsWith('b_')) V.bg = t.bg; } loadBg().then(syncUI); }

  function open(audio) {
    A = audio; const saved = (() => { try { return JSON.parse(localStorage.getItem('t_visual_' + (audio.name || '')) || 'null'); } catch (e) { return null; } })();
    V = Object.assign(defaults(audio.kind), saved || {}, { start: 0, end: null, approved: false });
    if (V.end != null && V.end > A.dur) V.end = null;
    if (A.kind === 'quran') V.srcAudio = false;
    if (!V.title && audio.name) V.title = audio.name;
    pos = 0; buildEnv(); $('#vDone').hidden = true;
    $('#vs').hidden = false; requestAnimationFrame(() => $('#vs').classList.add('show'));
    renderAssets().then(loadBg).then(syncUI);
    const m = pickMime(); $('#vSupport').textContent = !m ? 'الجهاز ده مش بيدعم تصدير الفيديو من المتصفح' : /avc1/.test(m) ? 'التصدير: MP4 بترميز H.264/AAC على الجهاز، وبياخد وقت قد مدة المقطع' : m.startsWith('video/mp4') ? 'التصدير: MP4 على الجهاز (الترميز بيتحدد من المتصفح وبنقولك عليه بعد التصدير)' : 'التصدير: WebM (الجهاز مش بيدعم MP4 من المتصفح)';
  }
  function close() { previewStop(); if (rec) rec.cancel(); try { localStorage.setItem('t_visual_' + (A.name || ''), JSON.stringify(Object.assign({}, V, { _file: undefined }))); } catch (e) { } $('#vs').classList.remove('show'); setTimeout(() => $('#vs').hidden = true, 300); }

  function init(deps) {
    D = deps;
    $('#vClose').addEventListener('click', close);
    $('#vPlay').addEventListener('click', previewPlay);
    $('#vSeek').addEventListener('input', e => { const was = !!playing; previewStop(); pos = +e.target.value * segDur(); if (bgKind === 'video') bgEl.currentTime = bgTime(pos); setTimeout(() => draw(pos), 60); if (was) previewPlay(); });
    $('#vFmt').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; V.fmt = b.dataset.f; syncUI(); });
    $('#vTpl').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; applyTpl(b.dataset.t); });
    $('#vBgList').addEventListener('click', e => { const m = e.target.closest('[data-amenu]'); if (m) { e.stopPropagation(); assetMenu(m.dataset.amenu); return; } const b = e.target.closest('[data-bg]'); if (!b) return; V.bg = b.dataset.bg; V.tpl = 'custom'; loadBg().then(syncUI); });
    $('#vAdd').addEventListener('change', e => { addAssets([...e.target.files]); e.target.value = ''; });
    $('#vs').addEventListener('input', e => { const k = e.target.dataset.v; if (!k) return; const t = e.target; V[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; if (['dim', 'blur', 'warm', 'grain', 'motion', 'zoom', 'px', 'py', 'bright'].includes(k)) V.tpl = 'custom'; syncUI(); });
    $('#vStart').addEventListener('input', e => { V.start = Math.min(+e.target.value, (V.end == null ? A.dur : V.end) - 1); V.approved = false; pos = 0; syncUI(); });
    $('#vEnd').addEventListener('input', e => { const v = +e.target.value; V.end = v >= A.dur - 0.05 ? null : Math.max(v, V.start + 1); V.approved = false; pos = 0; syncUI(); });
    $('#vExport').addEventListener('click', exportVideo);
    $('#vCancel').addEventListener('click', () => rec && rec.cancel());
    $('#vSave').addEventListener('click', () => { if (!V._file) return; const a = document.createElement('a'); a.href = URL.createObjectURL(V._file); a.download = V._file.name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 3000); });
    $('#vShare').addEventListener('click', () => V._file && D.share(V._file));
  }
  return { init, open, close, _state: () => V };
})();
