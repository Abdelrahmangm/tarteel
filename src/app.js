(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const arNum = s => String(s).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  const fmtDur = s => { s = Math.max(0, Math.round(s)); return arNum(String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')); };
  const fmtDate = t => new Date(t).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }) + ' · ' + new Date(t).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
  const fmtDb = v => v == null || !isFinite(v) ? '—' : arNum((v > 0 ? '+' : '') + v.toFixed(1));
  const fmtMB = b => arNum((b / 1048576).toFixed(b > 104857600 ? 0 : 1)) + ' ميجا';
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

  /* ================= الطوابع الكلاسيكية (الإصدار 2) — محفوظة للمشاريع القديمة ================= */
  // افتراضيات آمنة للتلاوة: من غير قص سكوت ومن غير تعديل نغمة
  const BASE = { nr: 45, autoTrim: false, body: 0, sat: 0, warmth: 2, clarity: 4, air: 2, comp: 40, tuneMode: 'off', tuneAmt: 0, maqam: 'bayati', tonic: 'auto', revType: 'studio', rev: 18, echo: 0, echoTime: 300, echoFb: 25, volume: 0 };
  const PRESETS = {
    natural: { name: 'طبيعي', p: { nr: 50, clarity: 4.5, air: 2.5, comp: 50, rev: 14 } },
    mosque: { name: 'مسجد', p: { nr: 55, warmth: 2, clarity: 4.5, air: 3, comp: 50, revType: 'mosque', rev: 40, echo: 12, echoTime: 320, echoFb: 25 } },
    luxury: { name: 'فخامة وعمق', p: { nr: 55, body: 6, warmth: 5, clarity: 3, air: 0.5, comp: 70, sat: 40, revType: 'mosque', rev: 34, echo: 8, echoTime: 380, echoFb: 20 } },
    haram: { name: 'الحرم', p: { nr: 55, body: 3, warmth: 4, clarity: 3, air: 1, comp: 60, sat: 20, revType: 'haram', rev: 40, echo: 10, echoTime: 460, echoFb: 30 } },
    radio: { name: 'إذاعة', p: { nr: 60, body: 5, warmth: 3, clarity: 5, air: 2, comp: 80, sat: 25, revType: 'plate', rev: 14 } },
    night: { name: 'هادي ليلي', p: { nr: 55, body: 2, warmth: 5, clarity: 1, air: -6, comp: 55, sat: 10, revType: 'hall', rev: 50, echo: 14, echoTime: 620, echoFb: 35 } },
    library: { name: 'دافي (زي الفيديو)', p: { nr: 50, warmth: 6, clarity: 1.5, air: -4, comp: 65, revType: 'hall', rev: 30, echo: 0 } },
    raw: { name: 'من غير تأثيرات', p: { nr: 0, autoTrim: false, warmth: 0, clarity: 0, air: 0, comp: 0, tuneMode: 'off', tuneAmt: 0, rev: 0, echo: 0 } }
  };
  const legacyParams = (k, kind) => { const p = Object.assign({}, BASE, PRESETS[k].p); if (kind === 'quran') { p.autoTrim = false; p.tuneMode = 'off'; p.tuneAmt = 0; } return p; };
  const TONICS = [['auto', 'تلقائي (يكتشف قرارك)']].concat(DSP.NOTE_NAMES.map((n, i) => [String(i), n]));
  const LCONTROLS = [
    { title: 'تنقية الصوت', items: [{ id: 'nr', label: 'إزالة الوش', min: 0, max: 100, unit: '٪' }, { id: 'autoTrim', label: 'قص السكوت من الأول والآخر', type: 'check', speechOnly: true }] },
    { title: 'الوضوح والفخامة', items: [{ id: 'body', label: 'عمق', min: 0, max: 8, step: 0.5, unit: ' dB' }, { id: 'warmth', label: 'تفخيم', min: -4, max: 8, step: 0.5, unit: ' dB' }, { id: 'clarity', label: 'وضوح', min: 0, max: 10, step: 0.5 }, { id: 'air', label: 'لمعة', min: -6, max: 8, step: 0.5 }, { id: 'comp', label: 'توحيد العالي والواطي', min: 0, max: 100, unit: '٪' }, { id: 'sat', label: 'تشبّع', min: 0, max: 100, unit: '٪' }] },
    { title: 'تثبيت النغمة (للكلام بس)', speechOnly: true, items: [{ id: 'tuneMode', label: 'الوضع', type: 'select', options: [['off', 'مقفول'], ['stabilize', 'تثبيت ناعم'], ['maqam', 'على المقام']] }, { id: 'tuneAmt', label: 'القوة', min: 0, max: 100, unit: '٪', showIf: p => p.tuneMode !== 'off' }, { id: 'maqam', label: 'المقام', type: 'select', showIf: p => p.tuneMode === 'maqam', options: [['bayati', 'بياتي'], ['rast', 'راست'], ['saba', 'صبا'], ['hijaz', 'حجاز'], ['nahawand', 'نهاوند'], ['kurd', 'كرد'], ['sikah', 'سيكاه'], ['ajam', 'عجم'], ['quarter', 'أي نغمة (ربع تون)']] }, { id: 'tonic', label: 'القرار', type: 'select', showIf: p => p.tuneMode === 'maqam', options: TONICS }] },
    { title: 'الريفيرب والصدى', items: [{ id: 'revType', label: 'المكان', type: 'select', options: [['studio', 'استوديو'], ['plate', 'بلَيت'], ['room', 'أوضة'], ['hall', 'قاعة'], ['mosque', 'مسجد بقبة'], ['haram', 'واسع جداً']] }, { id: 'rev', label: 'الريفيرب', min: 0, max: 100, unit: '٪' }, { id: 'echo', label: 'الصدى', min: 0, max: 100, unit: '٪' }, { id: 'echoTime', label: 'المسافة', min: 60, max: 900, step: 10, unit: ' ms', showIf: p => p.echo > 0 }, { id: 'echoFb', label: 'التكرار', min: 0, max: 80, unit: '٪', showIf: p => p.echo > 0 }] },
    { title: 'الصوت النهائي', items: [{ id: 'volume', label: 'الارتفاع', type: 'select', options: [['0', 'عادي'], ['1', 'عالي']] }] }
  ];
  const LITEM = {}; LCONTROLS.forEach(g => g.items.forEach(it => LITEM[it.id] = it));

  /* ================= أدوات «إبداعي» و«احترافي» ================= */
  const CREATIVE = [
    { id: 'warmth', label: 'الدفء', min: -3, max: 4, step: 0.5, def: 0 },
    { id: 'clarity', label: 'الوضوح', min: -2, max: 4, step: 0.5, def: 0 },
    { id: 'depth', label: 'العمق', min: -2, max: 4, step: 0.5, def: 0 },
    { id: 'presence', label: 'الحضور', min: -3, max: 3, step: 0.5, def: 0 },
    { id: 'dynamics', label: 'الديناميكية (تسوية وضغط)', min: 0, max: 2, step: 0.1, def: 1, pct: true },
    { id: 'reverb', label: 'الصدى (كمية المساحة)', min: 0, max: 2, step: 0.1, def: 1, pct: true },
    { id: 'size', label: 'حجم المساحة', min: 0.6, max: 1.6, step: 0.05, def: 1, pct: true }
  ];
  const PRO = [
    { g: 'الإصلاح', items: [['nr', 'إزالة الدوشة', 0, 0.8, 0.05, '٪'], ['plos', 'دي-بلوسيف (دفعات الهوا)', 0, 1, 0.05, '٪'], ['deess', 'دي-إيسر (الصفير)', 0, 1, 0.05, '٪'], ['dehum', 'إزالة الطنين', 'sel', [[0, 'مقفول'], [50, '٥٠ هرتز'], [60, '٦٠ هرتز']]]] },
    { g: 'الإيكولايزر', items: [['hpf', 'قطع التحتاني (هرتز)', 30, 400, 5, ''], ['lp', 'قطع الحاد (هرتز)', 2500, 20000, 100, ''], ['body', 'جسم ١٢٠ هرتز', -6, 8, 0.5, ' dB'], ['warmth', 'دفء ٢٢٠ هرتز', -6, 6, 0.5, ' dB'], ['mud', 'طين ٤٢٠ هرتز', -8, 3, 0.5, ' dB'], ['pres', 'حضور', -6, 6, 0.5, ' dB'], ['presF', 'تردد الحضور', 1200, 6000, 100, ''], ['air', 'هوا ٩ كيلو', -8, 6, 0.5, ' dB']] },
    { g: 'الديناميكية واللون', items: [['ratio', 'نسبة الضغط', 1, 6, 0.1, ':1'], ['gr', 'خفض مستهدف', 0, 10, 0.5, ' dB'], ['rider', 'رايدر (تسوية بطيئة)', 0, 1, 0.05, '٪'], ['sat', 'تشبّع', 0, 0.8, 0.05, '٪'], ['satType', 'نوع التشبّع', 'sel', [['tube', 'تيوب'], ['tape', 'شريط']]], ['texture', 'ملمس شريط قديم (اختياري)', 0, 1, 0.05, '٪'], ['mono', 'مونو', 'chk']] },
    { g: 'المساحة', items: [['space', 'المكان', 'sel', Object.entries(MODES.SPACES).map(([k, v]) => [k, v.ar])], ['wet', 'كمية المساحة', 0, 0.32, 0.01, '٪'], ['decay', 'طول الذيل', 0.5, 1.8, 0.05, '×']] },
    { g: 'الماسترينج', items: [['master', 'بروفايل الإخراج', 'sel', Object.entries(MODES.MASTERS).map(([k, v]) => [k, v.ar + (v.lufs != null ? ` (${v.lufs} LUFS)` : '')])]] }
  ];

  /* ================= قاعدة البيانات (ترقية غير مُدمّرة v1 → v2) ================= */
  const DB = {
    db: null,
    open() {
      return new Promise((res, rej) => {
        const r = indexedDB.open('tarteel', 2);
        r.onupgradeneeded = e => {
          const d = r.result, names = d.objectStoreNames;
          // v1: meta + audio (مابنلمسهمش لو موجودين)
          if (!names.contains('meta')) d.createObjectStore('meta', { keyPath: 'id' });
          if (!names.contains('audio')) d.createObjectStore('audio', { keyPath: 'id' });
          // v2: خلفيات وبصمات وحفظ طارئ
          if (!names.contains('assets')) d.createObjectStore('assets', { keyPath: 'id' });
          if (!names.contains('assetData')) d.createObjectStore('assetData', { keyPath: 'id' });
          if (!names.contains('profiles')) d.createObjectStore('profiles', { keyPath: 'id' });
          if (!names.contains('recovery')) d.createObjectStore('recovery', { keyPath: 'id' });
        };
        r.onsuccess = () => { DB.db = r.result; DB.db.onversionchange = () => DB.db.close(); res(); }; r.onerror = () => rej(r.error);
        r.onblocked = () => toast('اقفل أي نسخة تانية مفتوحة من التطبيق عشان التحديث يكمل');
      });
    },
    req(st, mode, fn) { return new Promise((res, rej) => { const q = fn(DB.db.transaction(st, mode).objectStore(st)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
    all(st) { return DB.req(st, 'readonly', s => s.getAll()); },
    get(st, id) { return DB.req(st, 'readonly', s => s.get(id)); },
    put(st, v) { return DB.req(st, 'readwrite', s => s.put(v)); },
    del(st, id) { return DB.req(st, 'readwrite', s => s.delete(id)); },
    clear(st) { return DB.req(st, 'readwrite', s => s.clear()); }
  };
  window.TDB = DB;

  /* ================= الحالة ================= */
  const S = { ctx: null, cur: null, proj: null, an: null, processed: null, premaster: null, s1: null, s1Key: '', playing: null, busy: false, pending: false, rec: null, workletOk: false, hist: [], hi: -1, level: store.get('t_level', 'auto'), reco: null };
  const prefs = { kind: store.get('t_kind', 'quran'), fav: store.get('t_fav', []), recent: store.get('t_recent', []), match: store.get('t_match', true), device: store.get('t_device', '') };
  const savePrefs = () => { store.set('t_kind', prefs.kind); store.set('t_fav', prefs.fav); store.set('t_recent', prefs.recent); store.set('t_match', prefs.match); store.set('t_device', prefs.device); };

  function ctx() { if (!S.ctx) S.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (S.ctx.state === 'suspended') S.ctx.resume(); return S.ctx; }
  function setSession(t) { try { if (navigator.audioSession) navigator.audioSession.type = t; } catch (e) { } }
  let toastT;
  function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
  window.TTOAST = toast;
  const haptic = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) { } };
  function confirmBox(msg, ok = 'تمام', cancel = 'لأ') {
    return new Promise(res => { const d = $('#dlg'); $('#dlgTxt').textContent = msg; $('#dlgOk').textContent = ok; $('#dlgNo').textContent = cancel; d.hidden = false; const done = v => { d.hidden = true; $('#dlgOk').onclick = $('#dlgNo').onclick = null; res(v); }; $('#dlgOk').onclick = () => done(true); $('#dlgNo').onclick = () => done(false); });
  }
  function promptBox(msg, val) {
    return new Promise(res => { const d = $('#dlg'); $('#dlgTxt').textContent = msg; const inp = $('#dlgIn'); inp.hidden = false; inp.value = val || ''; $('#dlgOk').textContent = 'حفظ'; $('#dlgNo').textContent = 'إلغاء'; d.hidden = false; setTimeout(() => inp.focus(), 50); const done = v => { d.hidden = true; inp.hidden = true; $('#dlgOk').onclick = $('#dlgNo').onclick = null; res(v); }; $('#dlgOk').onclick = () => done(inp.value.trim() || null); $('#dlgNo').onclick = () => done(null); });
  }

  /* ================= التنقل ================= */
  let curTab = 'rec';
  function placePill(animate) { const t = $(`.tab[data-tab="${curTab}"]`), pill = $('#pill'); if (!t) return; if (!animate) pill.style.transition = 'none'; pill.style.left = t.offsetLeft + 'px'; pill.style.width = t.offsetWidth + 'px'; if (!animate) { pill.offsetWidth; pill.style.transition = ''; } }
  function setTab(tab) {
    if (tab === 'edit' && !S.cur) return;
    const changed = tab !== curTab; curTab = tab;
    $$('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    ['rec', 'takes', 'edit'].forEach(v => { const el = $('#v-' + v); const was = el.hidden; el.hidden = v !== tab; if (was && !el.hidden) { el.style.animation = 'none'; el.offsetWidth; el.style.animation = ''; } });
    if (changed) { $('#pill').classList.add('squish'); setTimeout(() => $('#pill').classList.remove('squish'), 260); }
    placePill(true);
    $('#fab').hidden = tab !== 'edit'; closeFab();
    if (tab === 'edit') { requestAnimationFrame(() => { drawOrig(); drawProc(); }); $('#editDot').classList.remove('show'); }
    if (tab === 'takes') refreshTakes();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================= التسجيل ================= */
  const WORKLET = `class R extends AudioWorkletProcessor{process(i){const c=i[0];if(c&&c[0])this.port.postMessage(c[0].slice(0));return true}}registerProcessor('tarteel-rec',R);`;
  async function openInput(c) {
    const base = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
    if (prefs.device) { try { return await navigator.mediaDevices.getUserMedia({ audio: Object.assign({ deviceId: { exact: prefs.device } }, base) }); } catch (e) { prefs.device = ''; savePrefs(); } }
    return navigator.mediaDevices.getUserMedia({ audio: base });
  }
  async function makeTap(c, src, onData) {
    let node = null;
    if (c.audioWorklet && window.AudioWorkletNode) {
      try { if (!S.workletOk) { await c.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))); S.workletOk = true; } node = new AudioWorkletNode(c, 'tarteel-rec'); node.port.onmessage = e => onData(e.data); } catch (e) { node = null; }
    }
    if (!node) { node = c.createScriptProcessor(4096, 1, 1); node.onaudioprocess = e => onData(new Float32Array(e.inputBuffer.getChannelData(0))); }
    const mute = c.createGain(); mute.gain.value = 0; src.connect(node); node.connect(mute); mute.connect(c.destination);
    return { node, mute };
  }
  async function startRec() {
    stopPlay(); const c = ctx(); setSession('play-and-record');
    let stream;
    try { stream = await openInput(c); } catch (e) { toast(location.protocol === 'file:' ? 'المايك مش بيشتغل من ملف محلي — افتح التطبيق من اللينك' : 'محتاج إذن الميكروفون — اسمح بيه من الإعدادات', 4500); return; }
    refreshDevices();
    const src = c.createMediaStreamSource(stream), chunks = [], peaks = [];
    let acc = 0, accN = 0, lvl = 0, pending = [], pendN = 0, partNo = 0;
    const R = { marks: [], stream, src, chunks, peaks, sr: c.sampleRate, t0: performance.now(), pausedMs: 0, paused: false, pauseAt: 0, getLvl: () => { const v = lvl; lvl *= 0.6; return v; } };
    const onData = buf => {
      for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > lvl) lvl = v; }
      if (R.paused) return;
      chunks.push(buf); pending.push(buf); pendN += buf.length;
      for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > acc) acc = v; }
      accN += buf.length; if (accN >= 1024) { peaks.push(acc); acc = 0; accN = 0; }
      if (pendN >= R.sr * 5) { const a = new Float32Array(pendN); let o = 0; pending.forEach(p => { a.set(p, o); o += p.length; }); pending = []; pendN = 0; DB.put('recovery', { id: 'p' + String(partNo++).padStart(5, '0'), data: a }).catch(() => { }); }
    };
    try { await DB.clear('recovery'); await DB.put('recovery', { id: 'meta', sr: R.sr, t: Date.now(), kind: prefs.kind }); } catch (e) { }
    Object.assign(R, await makeTap(c, src, onData));
    try { R.wake = await navigator.wakeLock?.request('screen'); } catch (e) { }
    S.rec = R; haptic(); monStart();
    $('#recDot').classList.add('show'); $('#recBtn').classList.add('on'); $('#pauseBtn').hidden = false; $('#flagBtn').hidden = false; $('#pauseBtn').classList.remove('on');
    $('#recHint').textContent = `بيسجّل (${arNum(Math.round(R.sr / 100) / 10)} كيلوهرتز)… اضغط تاني للإيقاف`;
    $('#importLbl').hidden = true; $('#micCheck').hidden = true; $('#kindSeg').classList.add('lock');
    stream.getTracks()[0].addEventListener('ended', () => { if (S.rec) { toast('المايك اتفصل — حفظنا اللي اتسجّل'); stopRec(); } });
    recLoop();
  }
  function togglePause() {
    const r = S.rec; if (!r) return; haptic();
    if (!r.paused) { r.paused = true; r.pauseAt = performance.now(); $('#pauseBtn').classList.add('on'); $('#recHint').textContent = 'متوقف مؤقتاً — اضغط ⏯ عشان تكمل'; }
    else { r.paused = false; r.pausedMs += performance.now() - r.pauseAt; $('#pauseBtn').classList.remove('on'); $('#recHint').textContent = 'بيسجّل… اضغط تاني للإيقاف'; }
  }
  function recLoop() {
    const r = S.rec; if (!r) return;
    const now = r.paused ? r.pauseAt : performance.now();
    $('#timer').textContent = fmtDur((now - r.t0 - r.pausedMs) / 1000);
    const l = r.getLvl(), db = 20 * Math.log10(l + 1e-6);
    $('#meterFill').style.width = Math.max(0, Math.min(100, (db + 60) / 60 * 100)) + '%';
    $('#meterFill').classList.toggle('hot', db > -1);
    $('#meterDb').textContent = l > 0.0005 ? arNum(Math.round(db)) + ' dBFS' : '';
    drawLive(r.peaks);
    requestAnimationFrame(recLoop);
  }
  function drawLive(peaks) {
    const cv = $('#liveWave'), dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const bw = 3, gap = 2, n = Math.floor(w / (bw + gap)), start = Math.max(0, peaks.length - n);
    g.fillStyle = '#fbe6bd';
    for (let i = start; i < peaks.length; i++) { const v = Math.min(1, peaks[i] * 1.6), bh = Math.max(2, v * h * 0.9), x = (i - start) * (bw + gap); g.globalAlpha = 0.35 + 0.65 * ((i - start) / n); g.fillRect(x, (h - bh) / 2, bw, bh); }
    g.globalAlpha = 1;
  }
  async function stopRec() {
    const r = S.rec; if (!r) return; monStop(); S.rec = null; haptic();
    try { r.src.disconnect(); r.node.disconnect(); r.mute.disconnect(); } catch (e) { }
    r.stream.getTracks().forEach(t => t.stop());
    try { r.wake && r.wake.release(); } catch (e) { }
    setSession('playback');
    $('#recDot').classList.remove('show'); $('#recBtn').classList.remove('on'); $('#pauseBtn').hidden = true; $('#flagBtn').hidden = true; $('#kindSeg').classList.remove('lock');
    $('#recHint').textContent = 'اضغط للتسجيل — سيب ثانيتين سكوت في الأول';
    $('#importLbl').hidden = false; $('#micCheck').hidden = false; $('#timer').textContent = fmtDur(0); $('#meterFill').style.width = '0'; $('#meterDb').textContent = '';
    let len = 0; r.chunks.forEach(c => len += c.length);
    if (len < r.sr * 0.5) { toast('التسجيل قصير جداً'); drawLive([]); DB.clear('recovery').catch(() => { }); return; }
    const data = new Float32Array(len); let o = 0; r.chunks.forEach(c => { data.set(c, o); o += c.length; });
    drawLive([]);
    await saveNewTake(data, r.sr, null, prefs.kind, false, r.marks);
    DB.clear('recovery').catch(() => { });
  }
  async function checkRecovery() {
    try {
      const all = await DB.all('recovery'); const meta = all.find(r => r.id === 'meta'), parts = all.filter(r => r.id !== 'meta').sort((a, b) => a.id < b.id ? -1 : 1);
      if (!meta || !parts.length) return;
      let len = 0; parts.forEach(p => len += p.data.length);
      if (await confirmBox(`فيه تسجيل اتقطع قبل ما يتحفظ (حوالي ${fmtDur(len / meta.sr)}). ترجّعه؟`, 'رجّعه', 'امسحه')) {
        const d = new Float32Array(len); let o = 0; parts.forEach(p => { d.set(p.data, o); o += p.data.length; });
        await saveNewTake(d, meta.sr, 'تسجيل مسترجع', meta.kind || 'quran', true);
      }
      await DB.clear('recovery');
    } catch (e) { }
  }
  async function micCheck() {
    const c = ctx(); let stream; try { stream = await openInput(c); } catch (e) { toast('محتاج إذن الميكروفون'); return; }
    refreshDevices();
    const src = c.createMediaStreamSource(stream), bufs = []; let n = 0;
    $('#micCheck').disabled = true; $('#micRes').hidden = false; $('#micRes').textContent = 'اتكلم أو اقرأ بصوتك العادي ٤ ثواني…';
    const tap = await makeTap(c, src, b => { bufs.push(b); n += b.length; });
    await new Promise(r => setTimeout(r, 4000));
    try { src.disconnect(); tap.node.disconnect(); tap.mute.disconnect(); } catch (e) { } stream.getTracks().forEach(t => t.stop());
    $('#micCheck').disabled = false;
    const x = new Float32Array(n); let o = 0; bufs.forEach(b => { x.set(b, o); o += b.length; });
    const pk = DSP2.db(DSP2.samplePeak([x])), fl = Math.round(c.sampleRate * 0.05), fr = [];
    for (let i = 0; i + fl <= n; i += fl) { let s = 0; for (let j = 0; j < fl; j++) s += x[i + j] * x[i + j]; fr.push(DSP2.db(Math.sqrt(s / fl))); }
    fr.sort((a, b) => a - b); const noise = fr[Math.floor(fr.length * 0.1)] ?? -90, speech = fr[Math.floor(fr.length * 0.9)] ?? -90;
    const msgs = [];
    if (pk > -1) msgs.push('🔴 الصوت بيقطّع (كليبينج): بعّد المايك شوية أو وطّي كسبه');
    else if (speech < -32) msgs.push('🟠 الصوت واطي: قرّب المايك أو علّي كسبه');
    else msgs.push('🟢 مستوى الصوت مناسب');
    if (noise > -48) msgs.push('🟠 فيه دوشة واضحة في المكان (تكييف/مروحة/شارع)؛ جرّب مكان أهدى');
    else if (noise > -58) msgs.push('🟡 فيه دوشة خفيفة، التطبيق هيقدر ينضّفها');
    else msgs.push('🟢 المكان هادي');
    msgs.push(`القمة ${fmtDb(pk)} dBFS · الكلام تقريباً ${fmtDb(speech)} · الخلفية ${fmtDb(noise)} dBFS`);
    $('#micRes').innerHTML = msgs.map(esc).join('<br>');
  }
  async function refreshDevices() {
    try {
      const ds = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId);
      const sel = $('#devSel'); if (ds.length < 2) { sel.hidden = true; return; }
      sel.hidden = false; sel.innerHTML = '<option value="">المايك الافتراضي</option>' + ds.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'مايك ' + arNum(i + 1))}</option>`).join('');
      sel.value = prefs.device;
    } catch (e) { }
  }
  async function decodeFile(file) {
    const ab = await file.arrayBuffer(), c = ctx();
    const buf = await new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
    const n = buf.numberOfChannels, data = new Float32Array(buf.length);
    for (let ch = 0; ch < n; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) data[i] += d[i] / n; }
    return { data, sr: buf.sampleRate };
  }
  async function importFile(file) {
    if (!file) return;
    try { const d = await decodeFile(file); await saveNewTake(d.data, d.sr, file.name.replace(/\.[^.]+$/, ''), prefs.kind); }
    catch (e) { toast('مش قادر أفتح الملف ده — الصيغة مش مدعومة على الجهاز'); }
  }
  async function saveNewTake(data, sr, name, kind, silent, marks) {
    const id = 't' + Date.now(), all = await DB.all('meta');
    const meta = { id, v: 3, name: name || ((kind === 'quran' ? 'تلاوة ' : 'تسجيل ') + arNum(all.length + 1)), date: Date.now(), dur: data.length / sr, sr, kind, engine: 'v2', st: defaultState(kind), edits: marks && marks.length ? { markers: marks } : {} };
    await DB.put('audio', { id, data });
    await DB.put('meta', meta);
    if (!silent) await openTake(id, true);
    return id;
  }
  function defaultState(kind) {
    const sig = store.get('t_sig_default_' + kind, null);
    if (sig) return JSON.parse(JSON.stringify(sig));
    return { mode: kind === 'quran' ? 'quran_pure' : 'voice_clean', intensity: 0.6, creative: {}, pro: {} };
  }

  /* ================= المكتبة ================= */
  async function refreshTakes() {
    const q = ($('#search').value || '').trim(), f = $('#kindFilter').value;
    let list = (await DB.all('meta')).sort((a, b) => b.date - a.date);
    if (q) list = list.filter(t => (t.name || '').includes(q));
    if (f) list = list.filter(t => (t.kind || 'quran') === f);
    $('#takes').innerHTML = list.length ? list.map(t => {
      const mode = t.engine === 'v2' && t.st && MODES.BY[t.st.mode] ? MODES.BY[t.st.mode].ar : (t.engine === 'v2' ? '' : 'كلاسيك');
      return `<div class="take" data-id="${esc(t.id)}"><div class="tic">${(t.kind || 'quran') === 'quran' ? '۞' : '▶'}</div>
        <div class="ti"><b>${esc(t.name)}</b><small>${fmtDur(t.dur)} · ${fmtDate(t.date)}${mode ? ' · ' + esc(mode) : ''}</small></div>
        <button class="del" data-dup="${esc(t.id)}" aria-label="نسخة">⧉</button><button class="del" data-del="${esc(t.id)}" aria-label="حذف">✕</button></div>`;
    }).join('') : '<p class="empty">مفيش تسجيلات هنا لسه.</p>';
    refreshStorage();
    refreshProfiles();
  }
  async function refreshStorage() {
    try {
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
      const pers = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
      $('#storeInfo').textContent = est ? `مستخدم ${fmtMB(est.usage || 0)} من حوالي ${fmtMB(est.quota || 0)} · ${pers ? 'التخزين محمي من المسح التلقائي' : 'المتصفح ممكن يمسح البيانات لو المساحة قلّت — اعمل نسخة احتياطية'}` : 'مش قادرين نقرأ مساحة التخزين على الجهاز ده';
    } catch (e) { }
  }
  async function refreshProfiles() {
    const ps = await DB.all('profiles');
    $('#profList').innerHTML = ps.length ? ps.map(p => `<div class="prof"><b>${esc(p.name)}</b><small>${esc(MODES.BY[p.st.mode] ? MODES.BY[p.st.mode].ar : '')}</small><button class="del" data-pdel="${esc(p.id)}">✕</button></div>`).join('') : '<p class="empty">لسه ماحفظتش بصمة صوت. من «تعديل» اضغط «احفظ كبصمتي».</p>';
  }
  async function duplicateTake(id) {
    const m = await DB.get('meta', id), a = await DB.get('audio', id); if (!m || !a) return;
    const nid = 't' + Date.now(); await DB.put('audio', { id: nid, data: a.data }); await DB.put('meta', Object.assign({}, m, { id: nid, name: m.name + ' (نسخة)', date: Date.now() }));
    toast('اتعملت نسخة'); refreshTakes();
  }

  /* ---------- نسخ احتياطي واسترجاع (ملف واحد .tarteel) ---------- */
  async function backup() {
    const metas = await DB.all('meta'), profiles = await DB.all('profiles'), assets = await DB.all('assets');
    const parts = [], items = []; let off = 0;
    for (const m of metas) { const a = await DB.get('audio', m.id); if (!a) continue; const b = new Uint8Array(a.data.buffer, a.data.byteOffset, a.data.byteLength); items.push({ t: 'audio', id: m.id, off, len: b.length }); parts.push(b); off += b.length; }
    for (const s of assets) { const d = await DB.get('assetData', s.id); if (!d) continue; const b = new Uint8Array(await d.blob.arrayBuffer()); items.push({ t: 'asset', id: s.id, off, len: b.length, type: d.blob.type }); parts.push(b); off += b.length; }
    const head = new TextEncoder().encode(JSON.stringify({ app: 'tarteel', v: 3, date: Date.now(), metas, profiles, assets, items }));
    const hl = new Uint8Array(4); new DataView(hl.buffer).setUint32(0, head.length, true);
    const file = new File([new TextEncoder().encode('TRTL1\n'), hl, head, ...parts], `tarteel-backup-${new Date().toISOString().slice(0, 10)}.tarteel`, { type: 'application/octet-stream' });
    await shareOrDownload(file);
  }
  async function restore(file) {
    try {
      const ab = await file.arrayBuffer(), u = new Uint8Array(ab);
      if (new TextDecoder().decode(u.subarray(0, 6)) !== 'TRTL1\n') throw new Error('bad');
      const hl = new DataView(ab, 6, 4).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(u.subarray(10, 10 + hl))), base = 10 + hl;
      const have = new Set((await DB.all('meta')).map(m => m.id)); let added = 0;
      for (const it of head.items) {
        const bytes = ab.slice(base + it.off, base + it.off + it.len);
        if (it.t === 'audio') { if (have.has(it.id)) continue; const m = head.metas.find(x => x.id === it.id); await DB.put('audio', { id: it.id, data: new Float32Array(bytes) }); await DB.put('meta', m); added++; }
        else { const s = head.assets.find(x => x.id === it.id); if (!(await DB.get('assets', it.id))) { await DB.put('assetData', { id: it.id, blob: new Blob([bytes], { type: it.type }) }); await DB.put('assets', s); } }
      }
      for (const p of head.profiles || []) if (!(await DB.get('profiles', p.id))) await DB.put('profiles', p);
      toast(`اترجّع ${arNum(added)} تسجيل`); refreshTakes();
    } catch (e) { toast('الملف ده مش نسخة احتياطية من ترتيل'); }
  }

  /* ================= المشروع: فتح وحفظ وتراجع ================= */
  async function openTake(id, autoProcess) {
    stopPlay();
    const meta = await DB.get('meta', id), au = await DB.get('audio', id);
    if (!meta || !au) return;
    S.cur = Object.assign({}, meta, { data: au.data });
    const legacy = meta.engine !== 'v2';
    S.proj = {
      kind: meta.kind || 'quran', engine: legacy ? 'legacy' : 'v2',
      st: meta.st || defaultState(meta.kind || 'quran'),
      edits: Object.assign({ trimS: 0, trimE: meta.dur, gainDb: 0, fadeIn: 0, fadeOut: 0 }, meta.edits || {}),
      legacyP: legacy ? Object.assign({}, BASE, meta.p || {}) : (meta.legacyP || null), mix: migrateMix(meta)
    };
    if (legacy && !meta.p) S.proj.legacyP = legacyParams('natural', S.proj.kind);
    S.proj.edits.trimE = Math.min(S.proj.edits.trimE || meta.dur, meta.dur);
    S.processed = null; S.premaster = null; S.s1 = null; S.s1Key = ''; S.an = meta.an || null; S.hist = []; S.hi = -1;
    $('#takeName').value = meta.name;
    $('#trimS').max = $('#trimE').max = meta.dur; $('#trimS').step = $('#trimE').step = 0.05;
    $('#trimS').value = S.proj.edits.trimS; $('#trimE').value = S.proj.edits.trimE; updTrimLbl();
    $('#procCard').hidden = true; $('#multiRes').innerHTML = '';
    $('.tab[data-tab="edit"]').disabled = false; $('#fab').classList.remove('picked');
    setTab('edit');
    if (!S.an) { S.an = await DSP2.analyze(S.cur.data, S.cur.sr); const m = await DB.get('meta', id); if (m) { m.an = S.an; await DB.put('meta', m); } }
    pushHist(true);
    S.cursor = null; renderEditor(); renderMarks();
    requestAnimationFrame(drawOrig);
    if (autoProcess !== false) runProcess();
  }
  function snapshot() { return JSON.stringify({ kind: S.proj.kind, engine: S.proj.engine, st: S.proj.st, edits: S.proj.edits, legacyP: S.proj.legacyP, mix: S.proj.mix }); }
  function pushHist(reset) {
    const s = snapshot(); if (reset) { S.hist = [s]; S.hi = 0; updUndo(); return; }
    if (S.hist[S.hi] === s) return; S.hist = S.hist.slice(0, S.hi + 1); S.hist.push(s); if (S.hist.length > 60) S.hist.shift(); S.hi = S.hist.length - 1; updUndo();
  }
  function restoreHist(i) {
    if (i < 0 || i >= S.hist.length) return; S.hi = i; const o = JSON.parse(S.hist[i]);
    Object.assign(S.proj, { kind: o.kind, engine: o.engine, st: o.st, edits: o.edits, legacyP: o.legacyP });
    if (o.mix) S.proj.mix = o.mix;
    $('#trimS').value = S.proj.edits.trimS; $('#trimE').value = S.proj.edits.trimE; updTrimLbl(); drawOrig();
    renderEditor(); renderMarks(); saveProj(); updUndo(); runProcess();
  }
  function updUndo() { $('#undoBtn').disabled = S.hi <= 0; $('#redoBtn').disabled = S.hi >= S.hist.length - 1; }
  let saveT;
  function saveProj() {
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      if (!S.cur) return; const m = await DB.get('meta', S.cur.id); if (!m) return;
      Object.assign(m, { kind: S.proj.kind, edits: S.proj.edits });
      if (S.proj.engine === 'v2') { m.engine = 'v2'; m.st = S.proj.st; m.v = 3; if (S.proj.legacyP && !m.legacyP && m.p) m.legacyP = m.p; }
      else { m.engine = 'legacy'; m.p = S.proj.legacyP; }
      m.mix = S.proj.mix;
      await DB.put('meta', m);
    }, 300);
  }
  let commitT;
  function commit(reprocess = true) { saveProj(); clearTimeout(commitT); commitT = setTimeout(() => pushHist(), 500); if (reprocess) scheduleProcess(); }

  /* ================= رسم الموجات ================= */
  function updTrimLbl() { $('#trimLbl').textContent = `من ${fmtDur(S.proj.edits.trimS)} لحد ${fmtDur(S.proj.edits.trimE)}`; }
  function drawWave(cv, data, opts = {}) {
    const dpr = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    let mx = 1e-6; const st = Math.max(1, Math.floor(data.length / 20000));
    for (let i = 0; i < data.length; i += st) { const v = Math.abs(data[i]); if (v > mx) mx = v; }
    const sc = (h / 2) * 0.92 / mx, mid = h / 2, step = data.length / w;
    const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, opts.c1 || '#fff4dc'); grad.addColorStop(0.5, opts.c2 || '#f6c99a'); grad.addColorStop(1, opts.c1 || '#fff4dc'); g.fillStyle = grad;
    for (let x = 0; x < w; x++) { const a = Math.floor(x * step), b = Math.min(data.length, Math.floor((x + 1) * step)); let mn = 0, mxv = 0; const inc = Math.max(1, ((b - a) / 120) | 0); for (let i = a; i < b; i += inc) { const v = data[i]; if (v < mn) mn = v; if (v > mxv) mxv = v; } g.fillRect(x, mid - mxv * sc, 1, Math.max(1, (mxv - mn) * sc)); }
    if (opts.trim) { const dur = data.length / opts.sr, x1 = opts.trim[0] / dur * w, x2 = opts.trim[1] / dur * w; g.fillStyle = 'rgba(15,10,12,.65)'; g.fillRect(0, 0, x1, h); g.fillRect(x2, 0, w - x2, h); g.fillStyle = '#fbe6bd'; g.fillRect(x1 - 1, 0, 2, h); g.fillRect(x2 - 1, 0, 2, h); }
  }
  function drawOrig() { if (S.cur && !$('#v-edit').hidden) drawWave($('#wave'), S.cur.data, { trim: [S.proj.edits.trimS, S.proj.edits.trimE], sr: S.cur.sr, c1: 'rgba(255,255,255,.55)', c2: 'rgba(255,255,255,.35)' }); }
  function drawProc() { if (S.processed && !$('#v-edit').hidden) drawWave($('#pwave'), S.processed.chans[0]); }

  /* ================= المحرر ================= */
  function curMode() { return MODES.BY[S.proj.st.mode] || MODES.BY.quran_pure; }
  function renderEditor() {
    if (!S.proj) return;
    const P = S.proj, leg = P.engine === 'legacy';
    $$('#kindEd button').forEach(b => b.classList.toggle('on', b.dataset.kind === P.kind));
    $('#legacyBanner').hidden = !leg;
    $$('#levelSeg button').forEach(b => b.classList.toggle('on', b.dataset.level === S.level));
    $('#lvAuto').hidden = S.level !== 'auto'; $('#lvCreative').hidden = S.level !== 'creative' || leg; $('#lvPro').hidden = S.level !== 'pro';
    $('#lvLegacyNote').hidden = !(leg && S.level === 'creative');
    // البطاقة الحالية
    if (leg) { const k = Object.keys(PRESETS).find(k => JSON.stringify(legacyParams(k, P.kind)) === JSON.stringify(P.legacyP)); $('#modeName').textContent = k ? PRESETS[k].name + ' (كلاسيك)' : 'إعدادات كلاسيكية'; $('#modeDesc').textContent = 'المحرك القديم بإعداداتك المحفوظة'; $('#intRow').hidden = true; }
    else { const m = curMode(); $('#modeName').textContent = m.ar; $('#modeDesc').textContent = m.desc + (m.v.creativeDegrade ? ' — تأثير مقصود' : ''); $('#intRow').hidden = false; $('#intensity').value = P.st.intensity; $('#intOut').textContent = arNum(Math.round(P.st.intensity * 100)) + '٪'; }
    $('#favBtn').classList.toggle('on', !leg && prefs.fav.includes(P.st.mode)); $('#favBtn').hidden = leg;
    renderFindings(); renderCreative(); renderPro(); renderMix(); smRender(); markBubs();
    $('#mixCard').hidden = P.kind === 'quran';
  }
  function renderFindings() {
    const a = S.an; if (!a) { $('#findings').innerHTML = ''; return; }
    const f = [];
    f.push(a.clipEvents > 0 ? `🔴 فيه تقطيع (كليبينج) في ${arNum(a.clipEvents)} مكان — ده مش بيتصلح بالكامل، الأحسن تسجّل بصوت أوطى` : '🟢 مفيش تقطيع في الصوت');
    f.push(a.snr > 40 ? '🟢 التسجيل نضيف والخلفية هادية' : a.snr > 28 ? '🟡 فيه دوشة خفيفة في الخلفية وهتتنضّف' : '🟠 فيه دوشة واضحة؛ التنظيف هيقللها بس ممكن يأثر على التفاصيل');
    if (a.hum) f.push(`🟠 فيه طنين كهربا ${arNum(a.hum)} هرتز وهيتشال تلقائياً`);
    if (a.sibDb > -8) f.push('🟡 السين والشين حادين شوية — الدي-إيسر هيهديهم');
    if (a.lowDb < 6) f.push('🟡 الصوت رفيع في الطبقات التحتانية');
    f.push(`علو الصوت ${fmtDb(a.lufs)} LUFS${a.lufsReliable ? '' : ' (تقريبي)'} · القمة ${fmtDb(a.peakDb)} dBFS · الخلفية ${fmtDb(a.noiseDb)} dBFS`);
    $('#findings').innerHTML = f.map(x => `<li>${esc(x)}</li>`).join('');
    const rec = MODES.autoProduce(a, S.proj.kind); S.reco = rec.id;
    $('#recoName').textContent = MODES.BY[rec.id].ar; $('#recoWhy').textContent = rec.why.join(' · ');
    $('#recoApply').hidden = S.proj.engine === 'v2' && S.proj.st.mode === rec.id;
  }
  function renderCreative() {
    const c = S.proj.st.creative || {};
    $('#creative').innerHTML = CREATIVE.map(it => { const v = c[it.id] == null ? it.def : c[it.id]; return `<div class="row"><div class="lab"><label>${it.label}</label><output>${it.pct ? arNum(Math.round(v * 100)) + '٪' : fmtDb(v)}</output></div><input type="range" data-c="${it.id}" min="${it.min}" max="${it.max}" step="${it.step}" value="${v}"></div>`; }).join('')
      + `<div class="row"><label class="sl">نوع المساحة</label><select data-c="space"><option value="">حسب الطابع</option>${Object.entries(MODES.SPACES).map(([k, v]) => `<option value="${k}" ${c.space === k ? 'selected' : ''}>${v.ar}</option>`).join('')}</select></div>`;
  }
  function renderPro() {
    if (S.proj.engine === 'legacy') { renderLegacyPro(); return; }
    const p = MODES.resolve(S.proj.st, S.an), pro = S.proj.st.pro || {};
    $('#pro').innerHTML = PRO.map(g => `<details ${g.g === 'الإيكولايزر' ? '' : ''}><summary>${g.g}</summary><div class="grp">${g.items.map(([k, l, a, b, st, u]) => {
      const set = pro[k] != null, v = p[k];
      if (a === 'sel') return `<div class="row ${set ? 'ovr' : ''}"><label class="sl">${l}</label><select data-p="${k}">${b.map(o => `<option value="${o[0]}" ${String(o[0]) === String(v) ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>`;
      if (a === 'chk') return `<div class="row ${set ? 'ovr' : ''}"><label class="chk"><input type="checkbox" data-p="${k}" ${v ? 'checked' : ''}><span>${l}</span></label></div>`;
      const disp = u === '٪' ? arNum(Math.round(v * 100)) + '٪' : u === '×' ? arNum(v.toFixed(2)) + '×' : arNum(Math.round(v * 10) / 10) + u;
      return `<div class="row ${set ? 'ovr' : ''}"><div class="lab"><label>${l}</label><output>${disp}</output></div><input type="range" data-p="${k}" min="${a}" max="${b}" step="${st}" value="${v}"></div>`;
    }).join('')}</div></details>`).join('')
      + `<div class="edits"><h3>تعديلات المقطع</h3>
        <div class="row"><div class="lab"><label>الكسب</label><output>${fmtDb(S.proj.edits.gainDb || 0)} dB</output></div><input type="range" data-e="gainDb" min="-12" max="12" step="0.5" value="${S.proj.edits.gainDb || 0}"></div>
        <div class="row"><div class="lab"><label>ظهور تدريجي</label><output>${arNum((S.proj.edits.fadeIn || 0).toFixed(1))} ث</output></div><input type="range" data-e="fadeIn" min="0" max="5" step="0.1" value="${S.proj.edits.fadeIn || 0}"></div>
        <div class="row"><div class="lab"><label>اختفاء تدريجي</label><output>${arNum((S.proj.edits.fadeOut || 0).toFixed(1))} ث</output></div><input type="range" data-e="fadeOut" min="0" max="8" step="0.1" value="${S.proj.edits.fadeOut || 0}"></div>
        <button class="gbtn" id="extractBtn">احفظ الجزء المقصوص كتسجيل جديد</button></div>
        <button class="gbtn" id="proReset">رجّع الإعدادات الدقيقة لقيم الطابع</button>`;
    $('#proOvr').textContent = Object.keys(pro).length ? `${arNum(Object.keys(pro).length)} إعداد متعدّل يدوياً (معلَّم بخط)` : '';
  }
  function renderLegacyPro() {
    const P = S.proj.legacyP, q = S.proj.kind === 'quran';
    const hide = it => q && it.speechOnly && !(it.id === 'autoTrim' ? P.autoTrim : it.id === 'tuneMode' ? P.tuneMode !== 'off' : P.tuneMode !== 'off');
    $('#pro').innerHTML = LCONTROLS.filter(g => !(q && g.speechOnly && P.tuneMode === 'off')).map(g => `<details><summary>${g.title}</summary><div class="grp">${g.items.filter(it => !hide(it)).filter(it => !it.showIf || it.showIf(P)).map(it => {
      const v = P[it.id];
      if (it.type === 'check') return `<div class="row"><label class="chk"><input type="checkbox" data-l="${it.id}" ${v ? 'checked' : ''}><span>${it.label}</span></label></div>`;
      if (it.type === 'select') return `<div class="row"><label class="sl">${it.label}</label><select data-l="${it.id}">${it.options.map(o => `<option value="${o[0]}" ${String(o[0]) === String(v) ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></div>`;
      return `<div class="row"><div class="lab"><label>${it.label}</label><output>${arNum(v)}${it.unit || ''}</output></div><input type="range" data-l="${it.id}" min="${it.min}" max="${it.max}" step="${it.step || 1}" value="${v}"></div>`;
    }).join('')}</div></details>`).join('');
    $('#proOvr').textContent = q ? 'مشروع تلاوة: قص السكوت وتعديل النغمة مقفولين' : '';
  }
  /* ================= المكسر (مشاريع الكلام) ================= */
  const MAX_TRACKS = 7;
  const newMix = () => ({ voice: { gainDb: 0, mute: false, solo: false }, tracks: [] });
  function migrateMix(meta) {
    if (meta.mix) return JSON.parse(JSON.stringify(meta.mix));
    const m = newMix(), b = meta.bed; // الخلفية القديمة بتبقى أول مسار بنفس سلوكها بالظبط
    if (b) m.tracks.push({ id: b.id, assetId: b.id, name: b.name || 'خلفية', gainDb: b.gainDb == null ? -18 : b.gainDb, pan: 0, mute: false, solo: false, duck: true, duckDepth: b.depth == null ? 12 : b.depth, start: 0, loop: false, fadeIn: 0, fadeOut: 0 });
    return m;
  }
  const fdb = v => (v > 0 ? '+' : '') + arNum(v) + ' dB';
  function renderMix() {
    if (!S.proj || !S.cur) return; const m = S.proj.mix, L = $('#mixList'), open = S.mixOpen;
    $('#mixCnt').textContent = arNum(m.tracks.length + 1) + ' من ٨ مسارات';
    $('#mixAddLbl').hidden = m.tracks.length >= MAX_TRACKS;
    $('#mixNote').textContent = m.tracks.length ? 'المسارات بتتخلط مع صوتك قبل الماسترينج. أي مسار أطول من تسجيلك بيتقص عند نهايته.' : 'ضيف موسيقى خلفية أو مؤثر أو صوت تاني. الأصل بتاعك مابيتغيرش.';
    const strip = (id, name, t, isVoice) => {
      const mb = (act, txt, on, cls) => `<button class="mb ${cls || ''} ${on ? 'on' : ''}" data-act="${act}" aria-label="${txt}">${txt}</button>`;
      let h = `<div class="strip" data-t="${id}"><div class="sHead"><b>${esc(name)}${t.missing ? ' <span class="miss">(الملف مش موجود)</span>' : ''}</b><span class="sBtns">${mb('mute', 'M', t.mute, 'mute')}${mb('solo', 'S', t.solo)}${isVoice ? '' : mb('more', '⋯', open === id)}</span></div>`;
      h += `<div class="sRow"><label>المستوى</label><input type="range" data-f="gainDb" min="${isVoice ? -24 : -36}" max="${isVoice ? 6 : 6}" step="1" value="${t.gainDb}"><output>${fdb(t.gainDb)}</output></div>`;
      if (!isVoice) {
        h += `<div class="sMore" ${open === id ? '' : 'hidden'}>`
          + `<div class="sRow"><label>ميل (يمين/شمال)</label><input type="range" data-f="pan" min="-1" max="1" step="0.1" value="${t.pan || 0}"><output>${t.pan ? (t.pan > 0 ? 'يمين ' : 'شمال ') + arNum(Math.abs(Math.round(t.pan * 100))) : 'نص'}</output></div>`
          + (t.clips && t.clips.length > 1 ? t.clips.map((c, k) => `<div class="sRow" data-c="${c.id}"><label>مقطع ${arNum(k + 1)} يبدأ عند</label><input type="range" data-cf="start" min="0" max="${Math.max(1, Math.floor(S.cur.dur))}" step="0.1" value="${c.start}"><output>${arNum(c.start.toFixed(1))} ث</output><button class="mb" data-act="rmclip" data-c="${c.id}" aria-label="شيل المقطع">✕</button></div>`).join('') : `<div class="sRow"><label>يبدأ عند</label><input type="range" data-f="start" min="0" max="${Math.max(1, Math.floor(S.cur.dur))}" step="0.1" value="${t.clips && t.clips[0] ? t.clips[0].start : (t.start || 0)}"><output>${arNum((t.start || 0).toFixed(1))} ث</output></div>`)
          + `<div class="sRow"><label>فيد دخول</label><input type="range" data-f="fadeIn" min="0" max="8" step="0.5" value="${t.fadeIn || 0}"><output>${arNum((t.fadeIn || 0).toFixed(1))} ث</output></div>`
          + `<div class="sRow"><label>فيد خروج</label><input type="range" data-f="fadeOut" min="0" max="8" step="0.5" value="${t.fadeOut || 0}"><output>${arNum((t.fadeOut || 0).toFixed(1))} ث</output></div>`
          + (t.clips ? '' : `<label class="chk small"><input type="checkbox" data-f="loop" ${t.loop ? 'checked' : ''}><span>كرّر المسار لحد آخر التسجيل</span></label>`)
          + `<label class="chk small"><input type="checkbox" data-f="duck" ${t.duck ? 'checked' : ''}><span>خفّضه تحت كلامي (داكينج)</span></label>`
          + (t.duck ? `<div class="sRow"><label>قوة التخفيض</label><input type="range" data-f="duckDepth" min="0" max="24" step="1" value="${t.duckDepth == null ? 12 : t.duckDepth}"><output>${arNum(t.duckDepth == null ? 12 : t.duckDepth)} dB</output></div>` : '')
          + `<div class="btnRow"><button class="gbtn sm" data-act="split">✂ قصّ عند المؤشر</button><button class="gbtn sm" data-act="rm">شيل المسار</button></div></div>`;
      }
      return h + '</div>';
    };
    L.innerHTML = strip('voice', 'صوتك', Object.assign({ gainDb: 0 }, m.voice), true) + m.tracks.map(t => strip(t.id, t.name, t, false)).join('');
  }
  async function trackData(t) {
    S.trkData = S.trkData || {}; const k = t.assetId + '@' + S.cur.sr;
    if (!S.trkData[k]) { const d = await DB.get('assetData', t.assetId); if (!d) return null; const dec = await decodeFile(new File([d.blob], 't')); S.trkData[k] = dec.sr === S.cur.sr ? dec.data : resample(dec.data, dec.sr, S.cur.sr); }
    if (!t.dur) t.dur = S.trkData[k].length / S.cur.sr; return S.trkData[k];
  }
  /* only: undefined = المكس العادي (كتم/انفراد)، 'voice' = صوتك بس، أو id مسار = المسار ده لوحده (للستيمز) */
  async function mixOpts(only) {
    const P = S.proj, m = P.mix, none = { tracks: [], voiceGainDb: 0, voiceMute: false }; if (!m || P.kind === 'quran') return none;
    const anySolo = m.voice.solo || m.tracks.some(t => t.solo), tracks = [], sr = S.cur.sr;
    for (const t of m.tracks) {
      t.missing = false;
      if (only === undefined) { if (t.mute || (anySolo && !t.solo)) continue; } else if (only !== t.id) continue;
      const d = await trackData(t); if (!d) { t.missing = true; continue; }
      const clips = t.clips && t.clips.length ? t.clips : [{ start: t.start || 0, in: 0, dur: null }];
      for (const c of clips) {
        const a0 = Math.round((c.in || 0) * sr), a1 = c.dur ? Math.min(d.length, a0 + Math.round(c.dur * sr)) : d.length; if (a1 <= a0) continue;
        tracks.push({ data: d.subarray(a0, a1), gainDb: t.gainDb, pan: t.pan || 0, start: c.start || 0, loop: !t.clips && !!t.loop, fadeIn: t.fadeIn || 0, fadeOut: t.fadeOut || 0, duck: t.duck ? { depth: t.duckDepth } : null });
      }
    }
    if (only !== undefined) return { tracks, voiceGainDb: m.voice.gainDb || 0, voiceMute: only !== 'voice' };
    return { tracks, voiceGainDb: m.voice.gainDb || 0, voiceMute: !!(m.voice.mute || (anySolo && !m.voice.solo)) };
  }

  /* ================= مكتبة الهويات والفقاعات ================= */
  let libGroup = 'quran';
  function openLib() {
    libGroup = S.proj && S.proj.kind === 'speech' ? 'speech' : 'quran'; $('#lib').hidden = false; $('#libSearch').value = ''; renderLib();
    requestAnimationFrame(() => $('#lib').classList.add('show'));
  }
  function closeLib() { $('#lib').classList.remove('show'); setTimeout(() => $('#lib').hidden = true, 300); }
  async function renderLib() {
    $$('#libTabs button').forEach(b => b.classList.toggle('on', b.dataset.g === libGroup));
    const q = $('#libSearch').value.trim().toLowerCase(), cur = S.proj && S.proj.engine === 'v2' ? S.proj.st.mode : null;
    let html = '';
    if (libGroup === 'mine') {
      const ps = await DB.all('profiles');
      html = ps.length ? ps.map(p => `<button class="mitem" data-prof="${esc(p.id)}"><b>${esc(p.name)}</b><small>${esc(MODES.BY[p.st.mode] ? MODES.BY[p.st.mode].ar : '')} · شدة ${arNum(Math.round((p.st.intensity || 0.6) * 100))}٪</small></button>`).join('') : '<p class="empty">احفظ أي ضبط عاجبك من «تعديل» ← «احفظ كبصمتي» وهيظهر هنا.</p>';
    } else if (libGroup === 'classic') {
      html = '<p class="tip2">الطوابع دي من الإصدار اللي فات وشغالة بالمحرك القديم. في مشاريع التلاوة بتشتغل من غير قص سكوت ومن غير تعديل نغمة.</p>' + Object.entries(PRESETS).map(([k, v]) => `<button class="mitem" data-classic="${k}"><b>${v.name}</b><small>كلاسيك</small></button>`).join('');
    } else {
      let list = MODES.LIST.filter(m => m.cat === libGroup);
      if (q) list = MODES.LIST.filter(m => (m.ar + m.en + m.desc).toLowerCase().includes(q));
      const rec = prefs.recent.filter(id => MODES.BY[id] && MODES.BY[id].cat === libGroup).slice(0, 4);
      if (!q && rec.length) html += `<h4>الأخيرة</h4><div class="mrow">${rec.map(id => `<button class="mchip" data-mode="${id}">${MODES.BY[id].ar}</button>`).join('')}</div>`;
      const favs = list.filter(m => prefs.fav.includes(m.id)), rest = list.filter(m => !prefs.fav.includes(m.id));
      const item = m => `<button class="mitem ${m.id === cur ? 'cur' : ''}" data-mode="${m.id}"><span class="star ${prefs.fav.includes(m.id) ? 'on' : ''}" data-star="${m.id}">★</span><b>${m.ar} <i>${m.en}</i></b><small>${esc(m.desc)}</small></button>`;
      if (favs.length) html += `<h4>المفضلة</h4>` + favs.map(item).join('');
      html += (favs.length ? '<h4>الكل</h4>' : '') + rest.map(item).join('');
      if (libGroup === 'quran') html += '<p class="tip2">أسماء الأماكن هنا محاكاة صوتية مستوحاة من المكان، مش تسجيل حقيقي منه. ومشاريع التلاوة مابيتعدلش فيها النغمة ولا السرعة ولا السكوت.</p>';
    }
    $('#libList').innerHTML = html;
  }
  function useMode(id, silent) {
    if (!S.proj) return; const m = MODES.BY[id]; if (!m) return;
    const keepCreative = S.proj.engine === 'v2' ? S.proj.st.creative : {};
    if (m.cat !== S.proj.kind) S.proj.kind = m.cat;
    S.proj.engine = 'v2'; S.proj.st = { mode: id, intensity: S.proj.st && S.proj.st.intensity != null ? S.proj.st.intensity : 0.6, creative: keepCreative || {}, pro: {} };
    prefs.recent = [id].concat(prefs.recent.filter(x => x !== id)).slice(0, 10); savePrefs();
    renderEditor(); commit(); haptic();
    if (!silent) toast('الطابع: ' + m.ar, 1500);
    const b = BUBS_ICON(m); $('#fabSel').innerHTML = b; $('#fab').classList.add('picked');
  }
  function useClassic(k) {
    if (!S.proj) return; if (S.proj.engine === 'v2' && !S.proj.legacyBackup) S.proj.legacyBackup = S.proj.st;
    S.proj.engine = 'legacy'; S.proj.legacyP = legacyParams(k, S.proj.kind); renderEditor(); commit(); toast('طابع كلاسيك: ' + PRESETS[k].name, 1500);
  }
  const ICONS = { quran: 'M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z', mosque: 'M4 20h16M6 20v-7a6 6 0 0 1 12 0v7M12 4v3M10 20v-4a2 2 0 0 1 4 0v4', radio: 'M4 9h16v11H4zM8 9l8-5M14 13h3M14 16h3', mic: 'M9 3h6v11a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3', moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z', leaf: 'M5 19c0-9 6-14 14-14 0 8-5 14-14 14zM5 19l7-7', book: 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 5v16' };
  const iconFor = m => /haram|madinah|mosque|taraweeh|mihrab|majestic/.test(m.id) ? ICONS.mosque : /qiyam|midnight|khushoo|meditative/.test(m.id) ? ICONS.moon : /radio|golden|vintage|heritage|am|telephone|nostalgia/.test(m.id) ? ICONS.radio : /pure|fajr|live|clean|human/.test(m.id) ? ICONS.leaf : /audiobook|story|lecture|documentary/.test(m.id) ? ICONS.book : m.cat === 'quran' ? ICONS.quran : ICONS.mic;
  const BUBS_ICON = m => `<path d="${iconFor(m)}"/>`;
  const GRADS = ['radial-gradient(circle at 32% 28%,#fffaf0,#fbe6bd 45%,#f2c48c 80%,#e7b3a0)', 'radial-gradient(circle at 32% 28%,#ffffff,#fce8df 45%,#e9c7d6 78%,#c9b6dc)', 'radial-gradient(circle at 32% 28%,#fffdf6,#fde9c8 40%,#f6c99a 72%,#d9a3c4)', 'radial-gradient(circle at 32% 28%,#fffaf4,#f8dcc6 45%,#e6b49a 78%,#bfa1b5)', 'radial-gradient(circle at 32% 28%,#ffffff,#e4e1ea 45%,#c6c3cd 75%,#a9a2bf)', 'radial-gradient(circle at 32% 28%,#ffffff,#eceaf0 45%,#cfcbd6 75%,#b6b0c4)', 'radial-gradient(circle at 32% 28%,#ffffff,#f3eee0 45%,#dcd3bd 75%,#c4b6b8)'];
  function bubIds() {
    const kind = S.proj ? S.proj.kind : prefs.kind, ok = id => MODES.BY[id] && MODES.BY[id].cat === kind, out = [];
    [...prefs.fav, ...prefs.recent, ...MODES.CORE, ...MODES.LIST.map(m => m.id)].forEach(id => { if (ok(id) && !out.includes(id) && out.length < 7) out.push(id); });
    return out;
  }
  function buildBubs() {
    const ids = bubIds(), n = ids.length, R = Math.min(140, (window.innerWidth - 70) / 2);
    $('#bubs').innerHTML = ids.map((id, i) => { const m = MODES.BY[id], a = Math.PI + (i / Math.max(1, n - 1)) * Math.PI, x = Math.round(R * Math.cos(a)), y = Math.round(R * Math.sin(a) * 1.18 - 14); return `<button class="bub" data-bub="${id}" style="--i:${i};--x:${x}px;--y:${y}px;--b:${GRADS[i % GRADS.length]}" aria-label="${m.ar}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${BUBS_ICON(m)}</svg><span>${m.ar}</span></button>`; }).join('');
    markBubs();
  }
  function openFab() { buildBubs(); $('#fab').classList.add('open'); $('#fabShade').classList.add('show'); }
  function closeFab() { $('#fab').classList.remove('open'); $('#fabShade').classList.remove('show'); }
  function markBubs() { const k = S.proj && S.proj.engine === 'v2' ? S.proj.st.mode : null; $$('.bub').forEach(b => b.classList.toggle('sel', b.dataset.bub === k)); }

  /* ================= المعالجة ================= */
  let schedT;
  function scheduleProcess() { clearTimeout(schedT); schedT = setTimeout(runProcess, 450); }
  function setProg(txt, f) { $('#ovTxt').textContent = txt; $('#ovBar').style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%'; }
  function region() { const sr = S.cur.sr, e = S.proj.edits; return S.cur.data.subarray(Math.floor((e.trimS || 0) * sr), Math.min(S.cur.data.length, Math.ceil((e.trimE || S.cur.dur) * sr))); }
  function resample(x, a, b) { const n = Math.floor(x.length * b / a), y = new Float32Array(n), r = a / b; for (let i = 0; i < n; i++) { const p = i * r, k = Math.floor(p), t = p - k; y[i] = (x[k] || 0) * (1 - t) + (x[k + 1] || 0) * t; } return y; }
  async function runProcess() {
    if (!S.cur) return;
    if (S.busy) { S.pending = true; return; }
    S.busy = true; S.pending = false; stopPlay();
    const P = S.proj, sr = S.cur.sr, e = P.edits;
    try {
      if (P.engine === 'legacy') {
        const LP = Object.assign({}, P.legacyP); if (P.kind === 'quran' && !S.cur.legacyOld) { }
        const key = JSON.stringify(['L', e.trimS, e.trimE, LP.nr, LP.autoTrim, LP.tuneMode, LP.tuneAmt, LP.maqam, LP.tonic]);
        const heavy = key !== S.s1Key; if (heavy) $('#overlay').hidden = false; else $('#procBtn').classList.add('spin');
        if (heavy) { S.s1 = await LEGACY.stage1(region().slice(), sr, LP, setProg); S.s1Key = key; }
        setProg('بنضيف الأجواء…', 0.92);
        const out = await LEGACY.stage2(S.s1, LP);
        const L = DSP2.loudness(out.chans, out.sr);
        S.processed = { chans: out.chans, sr: out.sr, report: { lufs: L.lufs, tp: DSP2.db(DSP2.truePeak(out.chans)), profile: 'legacy', legacy: true } };
        S.premaster = null;
      } else {
        const p = MODES.resolve(P.st, S.an);
        const key = JSON.stringify(['V', e.trimS, e.trimE, +p.nr.toFixed(2), +p.plos.toFixed(2)]);
        const heavy = key !== S.s1Key; if (heavy) $('#overlay').hidden = false; else $('#procBtn').classList.add('spin');
        if (heavy) { setProg('بننضّف الصوت…', 0.02); S.s1 = await ENGINE.stage1(region(), sr, p, f => setProg('بننضّف الصوت…', 0.02 + f * 0.6)); S.s1Key = key; }
        setProg('بنطبّق الطابع والماسترينج…', 0.8);
        S.processed = await ENGINE.stage2(S.s1, sr, p, S.an, e, await mixOpts());
        S.lastP = p;
      }
      $('#procCard').hidden = false;
      $('#procDur').textContent = fmtDur(S.processed.chans[0].length / S.processed.sr);
      renderReport();
      requestAnimationFrame(drawProc);
      if (curTab !== 'edit') $('#editDot').classList.add('show');
    } catch (err) { console.error(err); toast('حصلت مشكلة في المعالجة: ' + (err.message || err)); }
    $('#overlay').hidden = true; $('#procBtn').classList.remove('spin');
    S.busy = false;
    if (S.pending) runProcess();
  }
  function renderReport() {
    const r = S.processed.report, a = S.an, M = MODES.MASTERS[r.profile];
    const rows = [
      ['علو الصوت (LUFS)', `قبل ${fmtDb(a && a.lufs)} · بعد ${fmtDb(r.lufs)}`],
      ['القمة', `قبل ${fmtDb(a && a.peakDb)} dBFS · بعد ${fmtDb(r.tp)} dBTP`],
      ['الإخراج', r.legacy ? 'المحرك الكلاسيكي (تطبيع قمة)' : `${M ? M.ar : ''}${r.target != null ? ' · هدف ' + arNum(r.target) + ' LUFS' : ''}${r.mono ? ' · مونو' : ''}`],
    ];
    if (r.limiterGr > 0.1) rows.push(['الليميتر', `خفض لحد ${fmtDb(-r.limiterGr)} dB في القمم`]);
    if (r.note) rows.push(['ملاحظة', r.note]);
    if (S.proj.engine === 'v2' && S.lastP && S.lastP.integrity === 'quran') rows.push(['حماية التلاوة', 'المدة والكلمات والنغمة زي ما هي — من غير قص سكوت أو تعديل طبقة']);
    $('#report').innerHTML = rows.map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('');
  }

  /* ================= التشغيل والمقارنة A/B ================= */
  function makeBuf(chans, sr) { const c = ctx(), b = c.createBuffer(chans.length, chans[0].length, sr); chans.forEach((d, i) => b.getChannelData(i).set(d)); return b; }
  let abBufs = null;
  function play(which, from = 0) {
    stopPlay(); setSession('playback'); if (!S.processed && which !== 'orig') return; S.cursor = S.proj.edits.trimS + from; updCursor();
    const c = ctx(), sr = S.cur.sr, orig = region();
    abBufs = { o: makeBuf([orig], sr), p: S.processed ? makeBuf(S.processed.chans, S.processed.sr) : null };
    const gO = c.createGain(), gP = c.createGain();
    let match = 1;
    if (prefs.match && S.processed && S.an && S.processed.report.lufs > -70) { const Lo = DSP2.loudness([orig], sr).lufs; if (isFinite(Lo) && Lo > -70) match = Math.pow(10, (S.processed.report.lufs - Lo) / 20); }
    gO.gain.value = which === 'orig' ? match : 0; gP.gain.value = which === 'proc' ? 1 : 0;
    gO.connect(c.destination); gP.connect(c.destination);
    const sO = c.createBufferSource(); sO.buffer = abBufs.o; sO.connect(gO);
    const sP = abBufs.p ? c.createBufferSource() : null; if (sP) { sP.buffer = abBufs.p; sP.connect(gP); }
    const dur = Math.max(abBufs.o.duration, abBufs.p ? abBufs.p.duration : 0); from = Math.max(0, Math.min(dur - 0.05, from));
    const t = c.currentTime + 0.03;
    if (from < abBufs.o.duration) sO.start(t, from); if (sP) sP.start(t, from);
    S.playing = { sO, sP, gO, gP, which, t0: t - from, dur, match };
    const end = sP || sO; end.onended = () => { if (S.playing && (S.playing.sP || S.playing.sO) === end) { S.playing = null; updPlay(); } };
    updPlay(); phLoop();
  }
  function abSwitch(which) {
    const p = S.playing; if (!p) return play(which); const c = ctx(), t = c.currentTime;
    p.gO.gain.setTargetAtTime(which === 'orig' ? p.match : 0, t, 0.015); p.gP.gain.setTargetAtTime(which === 'proc' ? 1 : 0, t, 0.015); p.which = which; updPlay();
  }
  function stopPlay() { if (S.playing) { const p = S.playing; if (S.cur && S.proj) S.cursor = curPos(); S.playing = null; [p.sO, p.sP].forEach(s => { if (s) { try { s.onended = null; s.stop(); } catch (e) { } } }); } updPlay(); }
  function updPlay() {
    const w = S.playing && S.playing.which;
    $('#playBtn').innerHTML = S.playing ? '■ إيقاف' : '▶ تشغيل';
    $('#abO').classList.toggle('on', w === 'orig' || (!w && false)); $('#abP').classList.toggle('on', w === 'proc');
    if (!S.playing) { $('#ph1').style.opacity = 0; $('#ph2').style.opacity = 0; }
  }
  let abSel = 'proc';
  function phLoop() {
    const p = S.playing; if (!p) return;
    const t = ctx().currentTime - p.t0;
    const ph1 = $('#ph1'), ph2 = $('#ph2'); ph1.style.opacity = p.which === 'orig' ? 1 : 0.35; ph2.style.opacity = p.which === 'proc' ? 1 : 0.35;
    ph1.style.left = ((S.proj.edits.trimS + t) / S.cur.dur * 100) + '%';
    if (S.processed) { const pd = S.processed.chans[0].length / S.processed.sr; ph2.style.left = (Math.min(t, pd) / pd * 100) + '%'; $('#procPos').textContent = fmtDur(t); }
    requestAnimationFrame(phLoop);
  }

  /* ================= مقارنة عدة هويات (نفس المقطع ومطابقة العلو) ================= */
  async function multiRender() {
    if (!S.cur || S.busy) return;
    const ids = [S.proj.engine === 'v2' ? S.proj.st.mode : null, S.reco, ...prefs.fav, ...MODES.CORE].filter((x, i, a) => x && MODES.BY[x] && MODES.BY[x].cat === S.proj.kind && a.indexOf(x) === i).slice(0, 4);
    const sr = S.cur.sr, full = region(); let start = 0;
    const len = Math.min(full.length, Math.round(sr * 20));
    if (full.length > len) { let best = -1, bs = 0; for (let s = 0; s + len <= full.length; s += sr * 2) { let e = 0; for (let i = s; i < s + len; i += 64) e += full[i] * full[i]; if (e > best) { best = e; bs = s; } } start = bs; }
    const ex = full.slice(start, start + len);
    $('#overlay').hidden = false; S.busy = true; const res = [];
    try {
      const s1cache = {};
      for (let i = 0; i < ids.length; i++) {
        setProg(`بنجرّب «${MODES.BY[ids[i]].ar}»…`, i / ids.length);
        const p = MODES.resolve(Object.assign({}, S.proj.st, { mode: ids[i], pro: {} }), S.an), k = p.nr.toFixed(2) + p.plos.toFixed(2);
        if (!s1cache[k]) s1cache[k] = await ENGINE.stage1(ex, sr, p);
        const out = await ENGINE.stage2(s1cache[k], sr, p, S.an, {}, { master: 'studio' });
        const L = DSP2.loudness(out.chans, sr).lufs, g = Math.pow(10, (-20 - L) / 20); out.chans.forEach(c => { for (let j = 0; j < c.length; j++) c[j] *= g; });
        res.push({ id: ids[i], out });
      }
    } catch (e) { toast('حصلت مشكلة في المقارنة'); }
    $('#overlay').hidden = true; S.busy = false;
    S.multi = res;
    $('#multiRes').innerHTML = res.map((r, i) => `<div class="mr"><button class="gbtn" data-mplay="${i}">▶ ${MODES.BY[r.id].ar}</button><button class="gbtn warm" data-muse="${r.id}">اختار</button></div>`).join('') + '<p class="tip2">نفس الـ٢٠ ثانية من تسجيلك، وكلهم بنفس علو الصوت عشان المقارنة تبقى عادلة.</p>';
  }
  function playMulti(i) {
    stopPlay(); const r = S.multi && S.multi[i]; if (!r) return; const c = ctx(), s = c.createBufferSource(); s.buffer = makeBuf(r.out.chans, r.out.sr); s.connect(c.destination); s.start();
    S.playing = { sO: s, sP: null, gO: { gain: { setTargetAtTime() { } } }, gP: { gain: { setTargetAtTime() { } } }, which: 'multi', t0: c.currentTime, dur: s.buffer.duration, match: 1 }; s.onended = () => { if (S.playing && S.playing.sO === s) { S.playing = null; updPlay(); } }; updPlay();
  }

  /* ================= التصدير ================= */
  function canM4A() { try { return window.MediaRecorder && MediaRecorder.isTypeSupported && (MediaRecorder.isTypeSupported('audio/mp4') || MediaRecorder.isTypeSupported('audio/mp4;codecs=mp4a.40.2')); } catch (e) { return false; } }
  function openExport() {
    if (!S.processed) return; $('#exp').hidden = false; requestAnimationFrame(() => $('#exp').classList.add('show'));
    { const st = S.proj.kind === 'speech' && S.proj.mix && S.proj.mix.tracks.length && !S.processed.report.legacy; $('#exStems').hidden = $('#exStemsNote').hidden = !st; }
    $('#exM4A').disabled = !canM4A(); $('#exM4ANote').textContent = canM4A() ? 'التحويل بياخد وقت قد مدة التسجيل لأنه بيتعمل على الجهاز' : 'الجهاز ده مش بيدعم ترميز M4A من المتصفح — استخدم WAV';
    $('#exProf').innerHTML = (S.processed.report.legacy ? '<option value="">زي ما هو (كلاسيك)</option>' : '') + Object.entries(MODES.MASTERS).map(([k, v]) => `<option value="${k}" ${k === S.processed.report.profile ? 'selected' : ''}>${v.ar}${v.lufs != null ? ' · ' + v.lufs + ' LUFS' : ''}</option>`).join('');
    updExport();
  }
  function closeExport() { $('#exp').classList.remove('show'); setTimeout(() => $('#exp').hidden = true, 300); }
  function updExport() {
    const r = S.processed.report, fmt = $('#exFmt').value, mono = $('#exCh').value === '1', n = S.processed.chans[0].length, sr = S.processed.sr;
    const bytes = fmt === 'm4a' ? n / sr * 160000 / 8 : n * (mono ? 1 : 2) * (fmt === 'wav24' ? 3 : 2);
    $('#exSum').innerHTML = `<div><span>علو الصوت</span><b>${fmtDb(r.lufs)} LUFS</b></div><div><span>القمة</span><b>${fmtDb(r.tp)} dBTP (تقدير)</b></div><div><span>المدة</span><b>${fmtDur(n / sr)}</b></div><div><span>معدل العينات</span><b>${arNum(sr)} هرتز (زي المصدر)</b></div><div><span>الحجم التقريبي</span><b>${fmtMB(bytes)}</b></div>`;
  }
  async function exportChans() {
    const prof = $('#exProf').value; let out = S.processed;
    if (prof && prof !== out.report.profile && !out.report.legacy) {
      setProg('بنعيد الماسترينج…', 0.5); $('#overlay').hidden = false;
      const p = Object.assign({}, S.lastP); const again = await ENGINE.stage2(S.s1, S.cur.sr, p, S.an, S.proj.edits, Object.assign({ master: prof }, await mixOpts())); out = again; $('#overlay').hidden = true;
    }
    let chans = out.chans; if ($('#exCh').value === '1' || chans.length === 1) { const m = new Float32Array(chans[0].length); for (let i = 0; i < m.length; i++) m[i] = chans.length > 1 ? (chans[0][i] + chans[1][i]) * 0.5 : chans[0][i]; chans = [m]; }
    return { chans, sr: out.sr };
  }
  function encodeWav24(chans, sr) {
    const nch = chans.length, len = chans[0].length, dv = new DataView(new ArrayBuffer(44 + len * nch * 3)); const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); dv.setUint32(4, 36 + len * nch * 3, true); ws(8, 'WAVE'); ws(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nch, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * nch * 3, true); dv.setUint16(32, nch * 3, true); dv.setUint16(34, 24, true); ws(36, 'data'); dv.setUint32(40, len * nch * 3, true);
    let o = 44; for (let i = 0; i < len; i++) for (let c = 0; c < nch; c++) { let v = Math.round(Math.max(-1, Math.min(1, chans[c][i])) * 8388607); if (v < 0) v += 16777216; dv.setUint8(o, v & 255); dv.setUint8(o + 1, (v >> 8) & 255); dv.setUint8(o + 2, (v >> 16) & 255); o += 3; }
    return dv.buffer;
  }
  async function encodeM4A(chans, sr) {
    const c = ctx(), dest = c.createMediaStreamDestination(), s = c.createBufferSource(); s.buffer = makeBuf(chans, sr); s.connect(dest);
    const type = MediaRecorder.isTypeSupported('audio/mp4;codecs=mp4a.40.2') ? 'audio/mp4;codecs=mp4a.40.2' : 'audio/mp4';
    const mr = new MediaRecorder(dest.stream, { mimeType: type, audioBitsPerSecond: 160000 }), parts = [];
    mr.ondataavailable = e => e.data.size && parts.push(e.data);
    const done = new Promise(r => mr.onstop = r); mr.start(1000); s.start();
    $('#overlay').hidden = false; const t0 = performance.now(), dur = s.buffer.duration;
    const iv = setInterval(() => setProg('بنحوّل لـ M4A…', (performance.now() - t0) / 1000 / dur), 250);
    await new Promise(r => s.onended = r); mr.stop(); await done; clearInterval(iv); $('#overlay').hidden = true;
    return new Blob(parts, { type: 'audio/mp4' });
  }
  async function doExport(shareIt) {
    try {
      const fmt = $('#exFmt').value, { chans, sr } = await exportChans(), base = ($('#takeName').value || 'تلاوة').replace(/[\\/:*?"<>|]/g, '');
      let file;
      if (fmt === 'm4a') file = new File([await encodeM4A(chans, sr)], base + '.m4a', { type: 'audio/mp4' });
      else file = new File([fmt === 'wav24' ? encodeWav24(chans, sr) : DSP.encodeWAV(chans, sr)], base + '.wav', { type: 'audio/wav' });
      if (shareIt) await shareOrDownload(file); else download(file);
    } catch (e) { $('#overlay').hidden = true; toast('التصدير ماكملش: ' + (e.message || e)); }
  }
  function download(file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  async function shareOrDownload(f) {
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: f.name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    download(f);
  }
  window.TSHARE = shareOrDownload;

  /* ================= بصمتي ================= */
  async function saveSignature() {
    if (!S.proj || S.proj.engine !== 'v2') { toast('البصمة بتتحفظ من الطوابع الجديدة بس'); return; }
    const name = await promptBox('اسم البصمة (مثلاً: تلاوتي الفجرية)', MODES.BY[S.proj.st.mode].ar + ' — بتاعي'); if (!name) return;
    const id = 'p' + Date.now(); await DB.put('profiles', { id, name, st: JSON.parse(JSON.stringify(S.proj.st)), kind: S.proj.kind, date: Date.now() });
    if (await confirmBox('تخلّيها الإعداد الافتراضي لأي تسجيل جديد من النوع ده؟', 'أيوه', 'لأ')) store.set('t_sig_default_' + S.proj.kind, S.proj.st);
    toast('اتحفظت في «بصمتي»');
  }
  async function useProfile(id) { const p = await DB.get('profiles', id); if (!p || !S.proj) return; S.proj.engine = 'v2'; S.proj.kind = p.kind || S.proj.kind; S.proj.st = JSON.parse(JSON.stringify(p.st)); renderEditor(); commit(); toast('البصمة: ' + p.name, 1500); }

  /* ================= المنتج بالكلام ================= */
  function askProducer() {
    const t = $('#askIn').value.trim(); if (!t || !S.proj) return;
    const r = MODES.parseCommand(t, S.proj.kind);
    if (!r.mode && !Object.keys(r.creative).length) { $('#askRes').innerHTML = esc('مافهمتش الطلب. جرّب كلمات زي: زمان، حرم، هادي، قيام، فخامة، وضوح، دافي، صدى أقل.'); S.askProp = null; return; }
    S.askProp = r;
    const parts = []; if (r.mode) parts.push('الطابع: «' + MODES.BY[r.mode].ar + '»'); if (r.notes.length) parts.push(r.notes.join('، '));
    $('#askRes').innerHTML = esc('المقترح: ' + parts.join(' + ')) + ' <button class="gbtn warm" id="askApply">طبّق</button>';
  }
  function applyAsk() {
    const r = S.askProp; if (!r) return;
    if (r.mode) useMode(r.mode, true);
    if (S.proj.engine === 'v2') { S.proj.st.creative = Object.assign({}, S.proj.st.creative, r.creative); renderEditor(); commit(); }
    $('#askRes').textContent = 'اتطبق ✓ (تقدر ترجع بزرار التراجع)';
  }

  /* ================= الخلفية الصوتية (مشاريع الكلام) ================= */
  async function splitTrack(t) {
    const d = await trackData(t); if (!d) { toast('ملف المسار مش موجود'); return; }
    const T = curPos() - S.proj.edits.trimS, clips = t.clips || [{ id: 'c' + Date.now(), start: t.start || 0, in: 0, dur: t.dur }];
    const c = clips.find(x => T > x.start + 0.15 && T < x.start + x.dur - 0.15);
    if (!c) { toast('حط المؤشر جوه المسار (اضغط على الموجة)'); return; }
    const k = T - c.start, c2 = { id: 'c' + Date.now() + 'b', start: T, in: c.in + k, dur: c.dur - k }; c.dur = k; clips.push(c2); clips.sort((x, y) => x.start - y.start); t.clips = clips; t.loop = false;
    haptic(); renderMix(); commit();
  }
  async function addTrack(file) {
    if (S.proj.mix.tracks.length >= MAX_TRACKS) { toast('وصلت للحد الأقصى (٨ مسارات)'); return; }
    try {
      const dec = await decodeFile(file); if (!dec.data.length) throw 0;
      const id = 'a' + Date.now(); await DB.put('assetData', { id, blob: file }); await DB.put('assets', { id, name: file.name.replace(/\.[^.]+$/, ''), type: 'audio', mime: file.type, size: file.size, date: Date.now() });
      S.proj.mix.tracks.push({ id: 'k' + Date.now(), assetId: id, dur: dec.data.length / dec.sr, name: file.name.replace(/\.[^.]+$/, '').slice(0, 40), gainDb: -18, pan: 0, mute: false, solo: false, duck: true, duckDepth: 12, start: 0, loop: true, fadeIn: 0.5, fadeOut: 1.5 });
      S.mixOpen = S.proj.mix.tracks[S.proj.mix.tracks.length - 1].id; renderMix(); commit();
    } catch (e) { toast('الملف ده مش بيتفك، جرّب ملف تاني'); }
  }

  /* ================= الربط ================= */


  /* ================= سماعة المراقبة (الصوت بيرجّع في السماعة أثناء التسجيل) =================
     التسجيل نفسه بيتحفظ نضيف من غير مؤثرات. المعاينة الحية بتستخدم نفس سلسلة المؤثرات بتاعة العرض (EQ وتشبّع وضغط وصدى) من غير التنقية والماسترينج. */
  function monStop() {
    const M = S.mon; S.mon = null; if (!M) return;
    try { S.rec && S.rec.src.disconnect(M.inG); } catch (e) { } try { M.inG.disconnect(); } catch (e) { } try { M.out.disconnect(); } catch (e) { }
  }
  function monNote() {
    const n = $('#monNote'), m = S.monMode || 'off'; n.hidden = m === 'off'; if (m === 'off') return;
    if (!S.rec) { n.textContent = 'هتشتغل أول ما تبدأ التسجيل. استخدم سماعة بس عشان مايحصلش صفير.'; return; }
    const c = ctx(), lat = Math.round(((c.baseLatency || 0) + (c.outputLatency || 0)) * 1000);
    let t = 'سماعة بس عشان مايحصلش صفير. ' + (lat ? `التأخير حوالي ${arNum(lat)} مللي ثانية.` : 'التأخير مش معروف على الجهاز ده.');
    if (lat > 80) t += ' التأخير عالي (غالباً بلوتوث) — الأفضل تقفّل المراقبة.';
    if (m === 'fx') t += ` بطابع «${MODES.BY[defaultState(prefs.kind).mode].ar}»، من غير التنقية والماسترينج. التسجيل بيتحفظ نضيف.`;
    n.textContent = t;
  }
  function monStart() {
    monStop(); const R = S.rec, m = S.monMode || 'off'; if (m === 'off' || !R) { monNote(); return; }
    const c = ctx(), sr = c.sampleRate, inG = c.createGain(); R.src.connect(inG); let tail = inG;
    if (m === 'fx') {
      const p = MODES.resolve(defaultState(prefs.kind), null); p.dehum = 0;
      tail = ENGINE.buildFx(c, inG, p, sr, null, p.wet > 0 ? ENGINE.irFor(sr, p.space, p.decay || 1, p.mono) : null);
    }
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1; // حماية للأذن
    tail.connect(lim); lim.connect(c.destination); S.mon = { inG, out: lim }; monNote();
  }


  /* ================= نص القراءة (تلاوة وكلام) ================= */
  function prompterSet() {
    const q = prefs.kind === 'quran', t = $('#prompter');
    t.placeholder = q ? 'نص للقراءة أثناء التسجيل. الصق من مصدر موثّق انت واثق فيه، أو حمّله من ملف.' : 'نص للقراءة أثناء التسجيل (اختياري)';
    t.value = store.get('t_prom_' + prefs.kind, '') || '';
    $('#prNote').textContent = q ? 'التطبيق مابيولّدش ولا بيصحّح آيات. اللي بتضيفه انت هو اللي بيظهر.' : '';
  }

  /* ================= أدوات ذكية ================= */
  S.sm = {};
  const fmt1 = s => arNum(s.toFixed(1)) + ' ث';
  function smRender() {
    const q = S.proj.kind === 'quran', key = S.cur.id + q;
    $('#smCutBtns').hidden = q;
    $('#smCutNote').textContent = q ? 'التقطيع الذكي مش متاح للتلاوة. القص يدوي بس، عشان ماتتقصّش كلمة ولا نَفَس ولا وقفة.' : 'بيقترح بس، وانت اللي بتراجع وتوافق. أي تغيير بيتحفظ في نسخة جديدة والأصل زي ما هو.';
    if (S.smKey !== key) { S.smKey = key; $('#smRes').innerHTML = ''; S.sm = {}; $('#refRes').innerHTML = ''; }
    dnaRender(); micRender(); refRender();
  }
  function pvPlay(s, e) {
    if (S.pv) { try { S.pv.onended = null; S.pv.stop(); } catch (x) { } S.pv = null; return; }
    stopPlay(); const c = ctx(), sr = S.cur.sr, a = Math.max(0, Math.round(s * sr)), b = Math.min(S.cur.data.length, Math.round(e * sr));
    const so = c.createBufferSource(); so.buffer = makeBuf([S.cur.data.subarray(a, b)], sr); so.connect(c.destination); so.onended = () => { S.pv = null; }; so.start(); S.pv = so;
  }
  async function smRun(kind) {
    const x = S.cur.data, sr = S.cur.sr; $('#overlay').hidden = false; setProg('بنحلل الكلام…', 0.4); await new Promise(r => setTimeout(r, 30));
    const ph = SMART.phrases(x, sr, S.an); $('#overlay').hidden = true; const R = $('#smRes');
    if (kind === 'clips') {
      S.sm.clips = SMART.suggestClips(ph, S.cur.dur);
      R.innerHTML = S.sm.clips.length ? S.sm.clips.map((c, i) => `<div class="smItem"><b>مقطع ${arNum(i + 1)} · ${fmtDur(c.s)} ← ${fmtDur(c.e)} (${fmt1(c.len)})</b><button class="gbtn sm" data-pv="${c.s},${c.e}">▶</button><button class="gbtn sm" data-cx="${i}">تسجيل جديد</button></div>`).join('') + '<p class="tip2">بتبدأ بعد وقفة وتنتهي عند وقفة، وكلام متصل. راجعها بالسمع قبل ما تشاركها.</p>' : '<p class="tip2">مفيش لحظات مناسبة. محتاج كلام متصل لمدة ١٥ ثانية على الأقل.</p>';
    } else {
      S.sm.cuts = SMART.longSilences(ph); const tot = S.sm.cuts.reduce((q, c) => q + c.len, 0);
      R.innerHTML = S.sm.cuts.length ? `<p class="tip2">لقينا ${arNum(S.sm.cuts.length)} سكتة طويلة، توفير حوالي ${fmt1(tot)}. بنسيب نص ثانية سكوت طبيعي. اشطب اللي مش عايزه.</p>` + S.sm.cuts.map((c, i) => `<div class="smItem"><input type="checkbox" data-ck="${i}" checked><b>${fmtDur(c.s)} ← ${fmtDur(c.e)} · هيتشال ${fmt1(c.len)}</b><button class="gbtn sm" data-pv="${Math.max(0, c.s - 1.2)},${c.e + 1.2}">▶</button></div>`).join('') + '<button class="gbtn warm wide" id="smApply">طبّق في نسخة جديدة</button>' : '<p class="tip2">مفيش سكتات طويلة تستاهل القص.</p>';
    }
  }
  async function deriveTake(out, suffix, mapT, keepMark) {
    const sr = S.cur.sr, newDur = out.length / sr, m = Object.assign({}, await DB.get('meta', S.cur.id)), id = 't' + Date.now(), ed = Object.assign({}, S.proj.edits);
    ed.trimS = mapT(ed.trimS || 0); ed.trimE = Math.min(newDur, mapT(ed.trimE == null ? S.cur.dur : ed.trimE)); ed.markers = marks().filter(k => keepMark(k.t)).map(k => ({ id: k.id, t: mapT(k.t) }));
    Object.assign(m, { id, name: S.cur.name + suffix, date: Date.now(), dur: newDur, an: null, kind: S.proj.kind, edits: ed, mix: S.proj.mix });
    if (S.proj.engine === 'v2') { m.engine = 'v2'; m.st = S.proj.st; }
    await DB.put('audio', { id, data: out }); await DB.put('meta', m); await openTake(id, true);
  }
  async function smApply() {
    const chosen = [...document.querySelectorAll('#smRes [data-ck]')].filter(c => c.checked).map(c => S.sm.cuts[+c.dataset.ck]); if (!chosen.length) { toast('اختار سكتة واحدة على الأقل'); return; }
    try {
      const out = SMART.applyCuts(S.cur.data, S.cur.sr, chosen), gone = t => chosen.reduce((q, c) => q + (t >= c.e ? c.e - c.s : t > c.s ? t - c.s : 0), 0);
      await deriveTake(out, ' — من غير سكتات طويلة', t => Math.max(0, t - gone(t)), () => true); toast('اتعملت نسخة جديدة. الأصل زي ما هو');
    } catch (e) { toast('مقدرناش نحفظ النسخة — ممكن المساحة خلصت', 4000); }
  }
  async function smExtract(i) {
    const c = S.sm.clips[i]; if (!c) return; const sr = S.cur.sr, d = S.cur.data.slice(Math.round(c.s * sr), Math.round(c.e * sr));
    await saveNewTake(d, sr, S.cur.name + ' (مقطع ' + arNum(i + 1) + ')', S.proj.kind, true); toast('اتحفظ المقطع كتسجيل جديد في «تسجيلاتي»'); refreshTakes && refreshTakes();
  }
  /* بصمة الصوت */
  const dnaGet = () => store.get('t_dna', null);
  function dnaRender() {
    const d = dnaGet(), f = d && d.f0;
    $('#dnaSum').textContent = d ? `اتبنت من ${arNum(d.n)} تسجيل` + (f ? ` · طبقة صوتك تقريباً ${arNum(Math.round(f.p10))}–${arNum(Math.round(f.p90))} هرتز (الوسيط ${arNum(Math.round(f.p50))})` : '') + (d.n < 3 ? ' · محتاجة ٣ تسجيلات على الأقل عشان تخصّص المعالجة' : '') : 'لسه ماعملتش بصمة. أضف تسجيلاتك الواضحة (٣ على الأقل).';
    $('#dnaOn').checked = !!S.proj.st.dnaOn; $('#dnaOn').disabled = !d || d.n < 3 || S.proj.engine !== 'v2';
  }
  async function dnaAdd() {
    const d0 = dnaGet(), ids = (d0 && d0.ids) || []; if (!S.an) return;
    if (ids.includes(S.cur.id)) { toast('التسجيل ده متضاف قبل كده'); return; }
    $('#overlay').hidden = false; setProg('بنحلل طبقة صوتك…', 0.3); await new Promise(r => setTimeout(r, 30));
    const r = region(), x = r.subarray(0, Math.min(r.length, S.cur.sr * 40)); let f0 = null;
    try { const tr = await DSP.pitchTrack(x, S.cur.sr), v = Array.from(tr.f0).filter(q => q > 0).sort((p, q) => p - q); if (v.length > 20) f0 = { p10: v[Math.floor(v.length * 0.1)], p50: v[Math.floor(v.length * 0.5)], p90: v[Math.floor(v.length * 0.9)] }; } catch (e) { }
    $('#overlay').hidden = true;
    const d = SMART.dnaMerge(d0, SMART.dnaFrom(S.an, f0)); d.ids = ids.concat(S.cur.id).slice(-50); store.set('t_dna', d); MODES.setDNA(d); dnaRender(); toast(d.n >= 3 ? 'البصمة جاهزة، فعّل «خصّص المعالجة»' : `اتضاف (${arNum(d.n)} من ٣)`);
  }
  /* مطابقة صوت مرجعي */
  async function refLoad(file) {
    if (S.proj.engine !== 'v2') { toast('اعمل المعالجة الآمنة بالمحرك الجديد الأول'); return; }
    try {
      $('#overlay').hidden = false; setProg('بنحلل الصوت المرجعي…', 0.3); await new Promise(r => setTimeout(r, 30));
      const dec = await decodeFile(file), anRef = await DSP2.analyze(dec.data.subarray(0, Math.min(dec.data.length, dec.sr * 120)), dec.sr); $('#overlay').hidden = true;
      S.sm.ref = SMART.matchReference(anRef, S.an, MODES.resolve(S.proj.st, S.an)); S.sm.ref.name = file.name; refRender();
    } catch (e) { $('#overlay').hidden = true; toast('الملف ده مش بيتفك، جرّب ملف تاني'); }
  }
  const REFN = { body: 'الجسم (القاع)', mud: 'الغُنّة (الوسط التحتاني)', pres: 'الوضوح', air: 'اللمعة', ratio: 'نسبة الضغط', gr: 'قوة الضغط' };
  function refRender() {
    const r = S.sm.ref, R = $('#refRes'); if (!r) { R.innerHTML = ''; return; }
    const rows = Object.entries(r.pro).map(([k, v]) => `<div>${REFN[k]}: <b>${arNum(v)}${k === 'ratio' ? ' : ١' : ' dB'}</b></div>`).join('');
    R.innerHTML = `<div class="refList"><b>${esc(r.name)}</b>${rows}${r.target != null ? `<div>علو صوت المرجع تقريباً ${arNum(r.target.toFixed(1))} LUFS (علو صوتك النهائي بيحدده بروفايل الإخراج)</div>` : ''}</div><div class="btnRow"><button class="gbtn warm sm" id="refApply">جرّبه</button><button class="gbtn sm" id="refClear">رجّع الأصل</button></div>`;
  }
  /* ميكروفون ومسافة */
  function micRender() {
    const st = S.proj.st, ch = (arr, cur, attr) => arr.map(([id, ar]) => `<button class="chip ${cur === id || (!cur && !id) ? 'on' : ''}" data-${attr}="${id}">${ar}</button>`).join('');
    $('#micChips').innerHTML = ch([['', 'بدون'], ...Object.entries(MODES.MICS).map(([k, v]) => [k, v.ar])], st.mic || '', 'mic');
    $('#distChips').innerHTML = ch([['', 'عادي'], ...Object.entries(MODES.DISTS).map(([k, v]) => [k, v.ar])], st.dist || '', 'dist');
  }
  /* ستيمز */
  async function exportStems() {
    const m = S.proj.mix; if (!m.tracks.length || !S.s1) return;
    try {
      $('#overlay').hidden = false; const sr = S.cur.sr, items = [{ name: 'صوتك', only: 'voice' }].concat(m.tracks.map(t => ({ name: t.name, only: t.id }))), outs = [];
      for (let i = 0; i < items.length; i++) {
        setProg(`بنجهّز «${items[i].name}» (${arNum(i + 1)} من ${arNum(items.length)})…`, i / items.length);
        outs.push(await ENGINE.stage2(S.s1, sr, Object.assign({}, S.lastP), S.an, S.proj.edits, Object.assign({ master: 'studio' }, await mixOpts(items[i].only))));
      }
      const n = Math.max(...outs.map(o => o.chans[0].length)), safe = s => s.replace(/[\\/:*?"<>|]/g, '').trim() || 'مسار';
      const files = outs.map((o, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${safe(items[i].name)}.wav`, data: new Uint8Array(encodeWav24(o.chans.map(c => { if (c.length === n) return c; const z = new Float32Array(n); z.set(c); return z; }), o.sr)) }));
      const base = ($('#takeName').value || 'تسجيل').replace(/[\\/:*?"<>|]/g, '');
      $('#overlay').hidden = true; await shareOrDownload(new File([SMART.zip(files)], base + '-stems.zip', { type: 'application/zip' }));
    } catch (e) { $('#overlay').hidden = true; toast('التصدير ماكملش: ' + (e.message || e)); }
  }

  /* ================= علامات + إعادة تسجيل جزء (Punch & Roll) ================= */
  function curPos() {
    if (S.playing) return Math.min(S.cur.dur, S.proj.edits.trimS + Math.max(0, ctx().currentTime - S.playing.t0));
    return S.cursor != null ? S.cursor : S.proj.edits.trimS;
  }
  const marks = () => (S.proj.edits.markers = S.proj.edits.markers || []);
  function updCursor() { const c = $('#curl'); if (!S.cur || S.cursor == null) { c.style.display = 'none'; return; } c.style.display = 'block'; c.style.left = (S.cursor / S.cur.dur * 100) + '%'; }
  function renderMarks() {
    if (!S.cur) return; const m = marks().slice().sort((x, y) => x.t - y.t);
    $('#mks').innerHTML = m.map(k => `<div class="mk" style="left:${(k.t / S.cur.dur * 100).toFixed(2)}%"></div>`).join('');
    const row = $('#mkRow'); row.hidden = !m.length;
    row.innerHTML = m.map(k => `<button class="chip mkc" data-mk="${k.id}">⚑ ${fmtDur(k.t)}<i data-mkdel="${k.id}" aria-label="احذف العلامة">✕</i></button>`).join('');
    updCursor();
  }
  function addMark() {
    if (!S.cur) return; const t = Math.max(0, Math.min(S.cur.dur, curPos())), m = marks();
    if (m.some(k => Math.abs(k.t - t) < 0.25)) { toast('فيه علامة قريبة من هنا'); return; }
    m.push({ id: 'm' + Date.now(), t }); S.cursor = t; haptic(); commit(false); renderMarks();
  }
  function flagWhileRecording() {
    const r = S.rec; if (!r) return; const t = ((r.paused ? r.pauseAt : performance.now()) - r.t0 - r.pausedMs) / 1000; haptic();
    r.marks.push({ id: 'm' + Date.now(), t: Math.max(0, t) }); toast('علامة عند ' + fmtDur(t), 1200);
  }
  const PN = { s: 0, e: 0, pre: 3, stage: 'idle', R: null, ins: null, out: null, src: null };
  function pnNextMark(t) { const n = marks().filter(k => k.t > t + 0.3).sort((x, y) => x.t - y.t)[0]; return n ? n.t : S.cur.dur; }
  function pnLabel() { $('#pnS').textContent = fmtDur(PN.s); $('#pnE').textContent = fmtDur(PN.e); $('#pnS').title = PN.s.toFixed(2); }
  function pnReset() {
    PN.stage = 'idle'; PN.ins = null; PN.out = null; $('#pnGo').textContent = 'ابدأ التسجيل'; $('#pnGo').hidden = false;
    $('#pnPrev').hidden = true; $('#pnApply').hidden = true; $('#pnStat').className = 'pnStat'; $('#pnStat').textContent = 'اختار الجزء اللي عايز تعيده'; pnLabel();
  }
  function openPunch() {
    if (!S.cur) return; stopPlay();
    PN.s = Math.max(0, Math.min(S.cur.dur - 0.5, curPos())); PN.e = pnNextMark(PN.s); if (PN.e - PN.s < 0.3) PN.e = Math.min(S.cur.dur, PN.s + 3);
    $$('#pnPre button').forEach(b => b.classList.toggle('on', +b.dataset.s === PN.pre));
    pnReset(); $('#pn').hidden = false; requestAnimationFrame(() => $('#pn').classList.add('show'));
  }
  function closePunch() { pnAbort(); $('#pn').classList.remove('show'); setTimeout(() => $('#pn').hidden = true, 300); }
  function pnTeardown() {
    const R = PN.R; PN.R = null; if (!R) return;
    try { R.src.disconnect(); R.node.disconnect(); R.mute.disconnect(); } catch (e) { }
    R.stream.getTracks().forEach(t => t.stop()); setSession('playback'); clearInterval(R.tick);
    if (R.pre) { try { R.pre.onended = null; R.pre.stop(); } catch (e) { } }
  }
  function pnAbort() { if (PN.stage === 'rec' || PN.stage === 'pre') { pnTeardown(); pnReset(); } if (PN.src) { try { PN.src.onended = null; PN.src.stop(); } catch (e) { } PN.src = null; } }
  async function pnStart() {
    if (PN.e - PN.s < 0.3) { toast('الجزء قصير جداً — حدّد بداية ونهاية أبعد'); return; }
    const c = ctx(); setSession('play-and-record'); let stream;
    try { stream = await openInput(c); } catch (e) { toast('محتاج إذن الميكروفون — اسمح بيه من الإعدادات', 4000); return; }
    const src = c.createMediaStreamSource(stream), R = { stream, src, chunks: [], on: false, pre: null, sr: c.sampleRate, t0: 0 };
    Object.assign(R, await makeTap(c, src, buf => { if (R.on) R.chunks.push(buf); })); PN.R = R;
    const begin = () => { R.on = true; R.t0 = performance.now(); PN.stage = 'rec'; $('#pnGo').textContent = '■ وقّف'; $('#pnStat').className = 'pnStat rec'; R.tick = setInterval(() => { $('#pnStat').textContent = '● بيسجّل… ' + fmtDur((performance.now() - R.t0) / 1000); }, 250); haptic(); };
    const pre = Math.min(PN.pre, PN.s);
    if (pre > 0.2) {
      PN.stage = 'pre'; $('#pnGo').textContent = 'إلغاء'; $('#pnStat').textContent = 'تمهيد… استعد لحد ما التسجيل يبدأ';
      const b = c.createBuffer(1, Math.round(pre * S.cur.sr), S.cur.sr); b.getChannelData(0).set(S.cur.data.subarray(Math.round((PN.s - pre) * S.cur.sr), Math.round(PN.s * S.cur.sr)));
      const so = c.createBufferSource(); so.buffer = b; so.connect(c.destination); R.pre = so; so.onended = () => { if (PN.R === R) begin(); }; so.start();
    } else begin();
  }
  async function pnStop() {
    const R = PN.R; if (!R) return; const chunks = R.chunks, sr = R.sr; pnTeardown();
    let n = 0; chunks.forEach(c => n += c.length);
    if (n < sr * 0.3) { toast('التسجيل قصير جداً'); pnReset(); return; }
    let ins = new Float32Array(n), o = 0; chunks.forEach(c => { ins.set(c, o); o += c.length; });
    if (sr !== S.cur.sr) ins = resample(ins, sr, S.cur.sr);
    PN.ins = ins; PN.out = pnSplice(S.cur.data, S.cur.sr, PN.s, PN.e, ins); PN.stage = 'done';
    $('#pnGo').textContent = 'سجّل تاني'; $('#pnPrev').hidden = false; $('#pnApply').hidden = false;
    $('#pnStat').className = 'pnStat'; $('#pnStat').textContent = `الجزء الجديد ${fmtDur(ins.length / S.cur.sr)} (القديم ${fmtDur(PN.e - PN.s)}). اسمعه قبل ما تثبّته`;
  }
  function pnSplice(orig, sr, s, e, ins) {
    const a = Math.round(s * sr), b = Math.round(e * sr), n = ins.length, fx = Math.min(Math.round(0.012 * sr), n >> 2);
    const out = new Float32Array(a + n + (orig.length - b)); out.set(orig.subarray(0, a), 0); out.set(ins, a); out.set(orig.subarray(b), a + n);
    if (a > 0 && a + fx <= orig.length) for (let i = 0; i < fx; i++) { const t = (i + 0.5) / fx, g1 = Math.sin(t * Math.PI / 2), g0 = Math.cos(t * Math.PI / 2); out[a + i] = orig[a + i] * g0 + ins[i] * g1; }
    if (b < orig.length && b - fx >= 0) for (let i = 0; i < fx; i++) { const t = (i + 0.5) / fx, g1 = Math.sin(t * Math.PI / 2), g0 = Math.cos(t * Math.PI / 2); out[a + n - fx + i] = ins[n - fx + i] * g0 + orig[b - fx + i] * g1; }
    return out;
  }
  function pnPreview() {
    if (!PN.out) return; if (PN.src) { try { PN.src.onended = null; PN.src.stop(); } catch (e) { } PN.src = null; $('#pnPrev').textContent = 'اسمع الجزء'; return; }
    stopPlay(); const c = ctx(), sr = S.cur.sr, from = Math.max(0, PN.s - 2), to = Math.min(PN.out.length / sr, PN.s + PN.ins.length / sr + 2);
    const b = makeBuf([PN.out.subarray(Math.round(from * sr), Math.round(to * sr))], sr), so = c.createBufferSource(); so.buffer = b; so.connect(c.destination);
    so.onended = () => { PN.src = null; $('#pnPrev').textContent = 'اسمع الجزء'; }; so.start(); PN.src = so; $('#pnPrev').textContent = '■ إيقاف';
  }
  async function pnApply() {
    if (!PN.out) return; const out = PN.out, sr = S.cur.sr, delta = (out.length - S.cur.data.length) / sr, s = PN.s, e = PN.e, newDur = out.length / sr;
    const map = t => t <= s ? t : t >= e ? t + delta : s;
    try {
      const m = Object.assign({}, await DB.get('meta', S.cur.id)), id = 't' + Date.now(), ed = Object.assign({}, S.proj.edits);
      ed.trimS = map(ed.trimS || 0); ed.trimE = Math.min(newDur, map(ed.trimE == null ? S.cur.dur : ed.trimE));
      ed.markers = marks().filter(k => k.t <= s || k.t >= e).map(k => ({ id: k.id, t: map(k.t) }));
      Object.assign(m, { id, name: S.cur.name + ' — بعد الإعادة', date: Date.now(), dur: newDur, an: null, kind: S.proj.kind, edits: ed, mix: S.proj.mix });
      if (S.proj.engine === 'v2') { m.engine = 'v2'; m.st = S.proj.st; }
      await DB.put('audio', { id, data: out }); await DB.put('meta', m);
      closePunch(); toast('اتعملت نسخة جديدة. الأصل زي ما هو'); await openTake(id, true);
    } catch (err) { toast('مقدرناش نحفظ النسخة — ممكن المساحة خلصت', 4000); }
  }

  async function init() {
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b && !b.disabled) setTab(b.dataset.tab); });
    $$('#kindSeg button').forEach(b => b.classList.toggle('on', b.dataset.kind === prefs.kind));
    $('#kindSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || S.rec) return; prefs.kind = b.dataset.kind; savePrefs(); $$('#kindSeg button').forEach(x => x.classList.toggle('on', x === b)); prompterSet(); });
    prompterSet(); $('#prIn').addEventListener('change', async e => { const f = e.target.files[0]; if (f) { $('#prompter').value = (await f.text()).slice(0, 200000); store.set('t_prom_' + prefs.kind, $('#prompter').value); } e.target.value = ''; });
    $('#prompter').addEventListener('input', () => store.set('t_prom_' + prefs.kind, $('#prompter').value));
    $('#recBtn').addEventListener('click', () => S.rec ? stopRec() : startRec());
    $('#pauseBtn').addEventListener('click', togglePause); $('#flagBtn').addEventListener('click', flagWhileRecording);
    $('#monSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.monMode = b.dataset.m; $$('#monSeg button').forEach(x => x.classList.toggle('on', x === b)); S.rec ? monStart() : monNote(); });
    $('#mkAdd').addEventListener('click', addMark); $('#pnOpen').addEventListener('click', openPunch); $('#pnClose').addEventListener('click', closePunch);
    $('#mkRow').addEventListener('click', e => { const d = e.target.closest('[data-mkdel]'); if (d) { e.stopPropagation(); S.proj.edits.markers = marks().filter(k => k.id !== d.dataset.mkdel); commit(false); renderMarks(); return; } const b = e.target.closest('[data-mk]'); if (!b) return; const k = marks().find(x => x.id === b.dataset.mk); if (!k) return; S.cursor = k.t; updCursor(); if (k.t > S.proj.edits.trimS && k.t < S.proj.edits.trimE) play(abSel, k.t - S.proj.edits.trimS); });
    $('#pnSetS').addEventListener('click', () => { if (PN.stage === 'rec' || PN.stage === 'pre') return; PN.s = Math.min(curPos(), S.cur.dur - 0.3); if (PN.e - PN.s < 0.3) PN.e = pnNextMark(PN.s); pnReset(); });
    $('#pnSetE').addEventListener('click', () => { if (PN.stage === 'rec' || PN.stage === 'pre') return; const t = curPos(); if (t - PN.s < 0.3) { toast('النهاية لازم تكون بعد البداية'); return; } PN.e = t; pnReset(); });
    $('#pnPre').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; PN.pre = +b.dataset.s; $$('#pnPre button').forEach(x => x.classList.toggle('on', x === b)); });
    $('#pnGo').addEventListener('click', () => { if (PN.stage === 'rec') pnStop(); else if (PN.stage === 'pre') pnAbort(); else pnStart(); });
    $('#pnPrev').addEventListener('click', pnPreview); $('#pnApply').addEventListener('click', pnApply);
    $('#micCheck').addEventListener('click', micCheck);
    $('#devSel').addEventListener('change', e => { prefs.device = e.target.value; savePrefs(); toast('هنسجّل من المايك ده'); });
    $('#fileIn').addEventListener('change', e => { importFile(e.target.files[0]); e.target.value = ''; });
    $('#search').addEventListener('input', refreshTakes); $('#kindFilter').addEventListener('change', refreshTakes);
    $('#takes').addEventListener('click', async e => {
      const d = e.target.closest('[data-del]'), u = e.target.closest('[data-dup]');
      if (d) { e.stopPropagation(); if (await confirmBox('تمسح التسجيل ده نهائياً؟ (الأصل والإعدادات)', 'امسح', 'لأ')) { await DB.del('meta', d.dataset.del); await DB.del('audio', d.dataset.del); if (S.cur && S.cur.id === d.dataset.del) { S.cur = null; $('.tab[data-tab="edit"]').disabled = true; } refreshTakes(); } return; }
      if (u) { e.stopPropagation(); duplicateTake(u.dataset.dup); return; }
      const t = e.target.closest('.take'); if (t) openTake(t.dataset.id);
    });
    $('#profList').addEventListener('click', async e => { const d = e.target.closest('[data-pdel]'); if (d && await confirmBox('تمسح البصمة دي؟', 'امسح', 'لأ')) { await DB.del('profiles', d.dataset.pdel); refreshProfiles(); } });
    $('#backupBtn').addEventListener('click', backup);
    $('#restoreIn').addEventListener('change', e => { if (e.target.files[0]) restore(e.target.files[0]); e.target.value = ''; });
    $('#persistBtn').addEventListener('click', async () => { try { const ok = await navigator.storage.persist(); toast(ok ? 'التخزين بقى محمي' : 'المتصفح رفض الحماية — اعمل نسخ احتياطية'); refreshStorage(); } catch (e) { toast('الجهاز مش بيدعم الخاصية دي'); } });
    // المحرر
    $('#undoBtn').addEventListener('click', () => restoreHist(S.hi - 1)); $('#redoBtn').addEventListener('click', () => restoreHist(S.hi + 1));
    $('#takeName').addEventListener('change', async e => { const m = await DB.get('meta', S.cur.id); if (m) { m.name = e.target.value || m.name; await DB.put('meta', m); } });
    $('#kindEd').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !S.proj || b.dataset.kind === S.proj.kind) return; S.proj.kind = b.dataset.kind; if (S.proj.engine === 'v2') { S.proj.st = defaultState(S.proj.kind); } else S.proj.legacyP = Object.assign({}, S.proj.legacyP, S.proj.kind === 'quran' ? { autoTrim: false, tuneMode: 'off', tuneAmt: 0 } : {}); renderEditor(); commit(); });
    $('#levelSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.level = b.dataset.level; store.set('t_level', S.level); renderEditor(); });
    $('#legacyRe').addEventListener('click', () => { S.proj.engine = 'v2'; S.proj.st = { mode: S.proj.kind === 'quran' ? 'quran_pure' : 'voice_clean', intensity: 0.6, creative: {}, pro: {} }; renderEditor(); commit(); toast('اتعالج بالمحرك الجديد — الإعدادات القديمة محفوظة وتقدر ترجع لها بالتراجع'); });
    const onTrim = () => { let s = +$('#trimS').value, en = +$('#trimE').value; if (en - s < 0.5) { if (document.activeElement === $('#trimS')) s = Math.max(0, en - 0.5); else en = Math.min(S.cur.dur, s + 0.5); $('#trimS').value = s; $('#trimE').value = en; } S.proj.edits.trimS = s; S.proj.edits.trimE = en; updTrimLbl(); drawOrig(); };
    $('#trimS').addEventListener('input', onTrim); $('#trimE').addEventListener('input', onTrim);
    $('#trimS').addEventListener('change', () => commit()); $('#trimE').addEventListener('change', () => commit());
    $('#playBtn').addEventListener('click', () => S.playing ? stopPlay() : play(abSel));
    $('#abO').addEventListener('click', () => { abSel = 'orig'; S.playing ? abSwitch('orig') : play('orig'); });
    $('#abP').addEventListener('click', () => { abSel = 'proc'; S.playing ? abSwitch('proc') : play('proc'); });
    $('#matchChk').checked = prefs.match; $('#matchChk').addEventListener('change', e => { prefs.match = e.target.checked; savePrefs(); if (S.playing) play(S.playing.which, ctx().currentTime - S.playing.t0); });
    $('#pwave').addEventListener('click', e => { if (!S.processed) return; const r = e.currentTarget.getBoundingClientRect(); play(abSel, (e.clientX - r.left) / r.width * (S.processed.chans[0].length / S.processed.sr)); });
    $('#wave').addEventListener('click', e => { if (!S.cur) return; const r = e.currentTarget.getBoundingClientRect(); const t = (e.clientX - r.left) / r.width * S.cur.dur; S.cursor = t; updCursor(); if (t > S.proj.edits.trimS && t < S.proj.edits.trimE) play(abSel, t - S.proj.edits.trimS); });
    $('#procBtn').addEventListener('click', runProcess);
    $('#openLib').addEventListener('click', openLib); $('#libClose').addEventListener('click', closeLib);
    $('#libTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; libGroup = b.dataset.g; renderLib(); });
    $('#libSearch').addEventListener('input', renderLib);
    $('#libList').addEventListener('click', e => {
      const st = e.target.closest('[data-star]'); if (st) { e.stopPropagation(); const id = st.dataset.star; prefs.fav = prefs.fav.includes(id) ? prefs.fav.filter(x => x !== id) : [id, ...prefs.fav]; savePrefs(); renderLib(); renderEditor(); return; }
      const m = e.target.closest('[data-mode]'), c = e.target.closest('[data-classic]'), p = e.target.closest('[data-prof]');
      if (m) { useMode(m.dataset.mode); closeLib(); } else if (c) { useClassic(c.dataset.classic); closeLib(); } else if (p) { useProfile(p.dataset.prof); closeLib(); }
    });
    $('#favBtn').addEventListener('click', () => { const id = S.proj.st.mode; prefs.fav = prefs.fav.includes(id) ? prefs.fav.filter(x => x !== id) : [id, ...prefs.fav]; savePrefs(); renderEditor(); });
    $('#recoApply').addEventListener('click', () => S.reco && useMode(S.reco));
    $('#intensity').addEventListener('input', e => { S.proj.st.intensity = +e.target.value; $('#intOut').textContent = arNum(Math.round(S.proj.st.intensity * 100)) + '٪'; });
    $('#intensity').addEventListener('change', () => { renderPro(); commit(); });
    $('#creative').addEventListener('input', e => { const k = e.target.dataset.c; if (!k) return; const it = CREATIVE.find(x => x.id === k); S.proj.st.creative = Object.assign({}, S.proj.st.creative, { [k]: k === 'space' ? (e.target.value || undefined) : +e.target.value }); if (it) e.target.parentElement.querySelector('output').textContent = it.pct ? arNum(Math.round(e.target.value * 100)) + '٪' : fmtDb(+e.target.value); });
    $('#creative').addEventListener('change', () => { renderPro(); commit(); });
    $('#creativeReset').addEventListener('click', () => { S.proj.st.creative = {}; renderEditor(); commit(); });
    $('#pro').addEventListener('input', e => {
      const t = e.target, k = t.dataset.p, l = t.dataset.l, ed = t.dataset.e;
      if (k) { const v = t.type === 'checkbox' ? t.checked : t.tagName === 'SELECT' ? (isNaN(+t.value) || t.value === '' ? t.value : +t.value) : +t.value; S.proj.st.pro = Object.assign({}, S.proj.st.pro, { [k]: v }); const o = t.parentElement.querySelector('output'); if (o) o.textContent = arNum(Math.round(v * 100) / 100); }
      if (l) { const it = LITEM[l]; S.proj.legacyP[l] = t.type === 'checkbox' ? t.checked : it.type === 'select' ? t.value : +t.value; const o = t.parentElement.querySelector('output'); if (o) o.textContent = arNum(t.value) + (it.unit || ''); }
      if (ed) { S.proj.edits[ed] = +t.value; const o = t.parentElement.querySelector('output'); if (o) o.textContent = arNum((+t.value).toFixed(1)); }
    });
    $('#pro').addEventListener('change', e => { if (e.target.dataset.l && LITEM[e.target.dataset.l].type === 'select') renderPro(); commit(); });
    $('#pro').addEventListener('click', async e => {
      if (e.target.id === 'proReset') { S.proj.st.pro = {}; renderPro(); commit(); }
      if (e.target.id === 'extractBtn') { const d = region().slice(); const id = await saveNewTake(d, S.cur.sr, S.cur.name + ' (جزء)', S.proj.kind, true); toast('اتحفظ الجزء كتسجيل جديد في «تسجيلاتي»'); }
    });
    $('#multiBtn').addEventListener('click', multiRender);
    $('#multiRes').addEventListener('click', e => { const p = e.target.closest('[data-mplay]'), u = e.target.closest('[data-muse]'); if (p) playMulti(+p.dataset.mplay); if (u) useMode(u.dataset.muse); });
    $('#sigBtn').addEventListener('click', saveSignature);
    $('#askBtn').addEventListener('click', askProducer); $('#askIn').addEventListener('keydown', e => { if (e.key === 'Enter') askProducer(); });
    $('#askRes').addEventListener('click', e => { if (e.target.id === 'askApply') applyAsk(); });
    $('#smTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('#smTabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.smPane').forEach(p => p.hidden = p.id !== 'sm-' + b.dataset.p); });
    $('#smClips').addEventListener('click', () => smRun('clips')); $('#smSil').addEventListener('click', () => smRun('sil'));
    $('#smRes').addEventListener('click', e => {
      const pv = e.target.closest('[data-pv]'); if (pv) { const [s, en] = pv.dataset.pv.split(',').map(Number); pvPlay(s, en); return; }
      const cx = e.target.closest('[data-cx]'); if (cx) { smExtract(+cx.dataset.cx); return; }
      if (e.target.id === 'smApply') smApply();
    });
    $('#dnaAdd').addEventListener('click', dnaAdd);
    $('#dnaClear').addEventListener('click', async () => { if (!dnaGet()) return; if (!(await confirmBox('تمسح بصمة صوتك من الجهاز؟', 'امسح', 'لأ'))) return; store.set('t_dna', null); MODES.setDNA(null); S.proj.st.dnaOn = false; dnaRender(); commit(); });
    $('#dnaOn').addEventListener('change', e => { S.proj.st.dnaOn = e.target.checked; commit(); });
    $('#refIn').addEventListener('change', e => { if (e.target.files[0]) refLoad(e.target.files[0]); e.target.value = ''; });
    $('#refRes').addEventListener('click', e => {
      if (e.target.id === 'refApply' && S.sm.ref) { S.proj.st.pro = Object.assign({}, S.proj.st.pro, S.sm.ref.pro); commit(); renderEditor(); toast('اتطبّق. تقدر تتراجع بزرار ↶'); }
      if (e.target.id === 'refClear') { const p = Object.assign({}, S.proj.st.pro); Object.keys(REFN).forEach(k => delete p[k]); S.proj.st.pro = p; commit(); renderEditor(); }
    });
    $('#micChips').addEventListener('click', e => { const b = e.target.closest('[data-mic]'); if (!b) return; S.proj.st.mic = b.dataset.mic || null; micRender(); commit(); });
    $('#distChips').addEventListener('click', e => { const b = e.target.closest('[data-dist]'); if (!b) return; S.proj.st.dist = b.dataset.dist || null; micRender(); commit(); });
    $('#exStems').addEventListener('click', exportStems);
    try { MODES.setDNA(dnaGet()); } catch (e) { }
    $('#mixIn').addEventListener('change', e => { if (e.target.files[0]) addTrack(e.target.files[0]); e.target.value = ''; });
    const mixFind = id => id === 'voice' ? S.proj.mix.voice : S.proj.mix.tracks.find(t => t.id === id);
    $('#mixList').addEventListener('input', e => {
      const cf = e.target.dataset.cf, row0 = e.target.closest('.strip');
      if (cf && row0) { const t0 = mixFind(row0.dataset.t), cid = e.target.closest('[data-c]').dataset.c, c = t0 && t0.clips.find(x => x.id === cid); if (c) { c.start = +e.target.value; e.target.parentElement.querySelector('output').textContent = arNum(c.start.toFixed(1)) + ' ث'; commit(); } return; }
      const f = e.target.dataset.f, row = e.target.closest('.strip'); if (!f || !row) return; const t = mixFind(row.dataset.t); if (!t) return;
      if (f === 'start' && t.clips && t.clips[0]) t.clips[0].start = +e.target.value;
      const v = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; t[f] = v;
      const o = e.target.parentElement.querySelector('output');
      if (o) o.textContent = f === 'gainDb' ? fdb(v) : f === 'pan' ? (v ? (v > 0 ? 'يمين ' : 'شمال ') + arNum(Math.abs(Math.round(v * 100))) : 'نص') : f === 'duckDepth' ? arNum(v) + ' dB' : arNum(v.toFixed(1)) + ' ث';
      if (f === 'duck') renderMix(); commit();
    });
    $('#mixList').addEventListener('click', e => {
      const b = e.target.closest('[data-act]'), row = e.target.closest('.strip'); if (!b || !row) return; const id = row.dataset.t, t = mixFind(id); if (!t) return;
      switch (b.dataset.act) {
        case 'mute': t.mute = !t.mute; renderMix(); commit(); break;
        case 'solo': t.solo = !t.solo; renderMix(); commit(); break;
        case 'more': S.mixOpen = S.mixOpen === id ? null : id; renderMix(); break;
        case 'split': splitTrack(t); break;
        case 'rmclip': t.clips = t.clips.filter(c => c.id !== b.dataset.c); if (!t.clips.length) t.clips = null; renderMix(); commit(); break;
        case 'rm': S.proj.mix.tracks = S.proj.mix.tracks.filter(x => x.id !== id); S.mixOpen = null; renderMix(); commit(); break;
      }
    });
    // التصدير
    $('#expBtn').addEventListener('click', openExport); $('#exClose').addEventListener('click', closeExport);
    ['#exFmt', '#exCh', '#exProf'].forEach(s => $(s).addEventListener('change', updExport));
    $('#exSave').addEventListener('click', () => doExport(false)); $('#exShare').addEventListener('click', () => doExport(true));
    $('#videoBtn').addEventListener('click', () => { if (!S.processed) return; VIDEO.open({ chans: S.processed.chans, sr: S.processed.sr, name: $('#takeName').value, kind: S.proj.kind, dur: S.processed.chans[0].length / S.processed.sr }); });
    // الفقاعات
    $('#fabBtn').addEventListener('click', () => $('#fab').classList.contains('open') ? closeFab() : openFab());
    $('#fabShade').addEventListener('click', closeFab);
    $('#bubs').addEventListener('click', e => { const b = e.target.closest('.bub'); if (!b) return; closeFab(); useMode(b.dataset.bub); });
    window.addEventListener('resize', () => { placePill(false); drawOrig(); drawProc(); });
    requestAnimationFrame(() => placePill(false));
    try { await DB.open(); } catch (e) { toast('مش قادر أفتح مساحة الحفظ على الجهاز'); }
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }
    refreshTakes(); checkRecovery();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (!standalone && location.protocol.startsWith('http') && !localStorage.getItem('tarteel_hint')) { $('#installHint').hidden = false; $('#installHint button').onclick = () => { $('#installHint').hidden = true; localStorage.setItem('tarteel_hint', '1'); }; }
    VIDEO.init({ DB, toast, confirmBox, promptBox, share: shareOrDownload, ctx });
  }
  document.addEventListener('DOMContentLoaded', init);
})();
