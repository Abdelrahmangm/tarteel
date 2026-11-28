/* ترتيل — كتالوج الهويات الصوتية (الإصدار 3)
   كل هوية = شخصية صوت + مساحة صوتية + لون + بروفايل ماسترينج، مفصولين عشان يتركبوا بأمان. */
const MODES = (() => {
  /* المساحات الصوتية (محاكاة؛ مش تسجيل حقيقي من المكان) */
  const SPACES = {
    dry: { ar: 'جاف', en: 'Dry', decay: 0 },
    studio: { ar: 'استوديو', en: 'Studio', decay: 0.45, pre: 0.012, d0: 0.2, d1: 0.6, er: [[0.007, 0.35], [0.011, 0.25]] },
    plate_short: { ar: 'بلَيت قصير', en: 'Short plate', decay: 1.0, pre: 0.015, d0: 0.05, d1: 0.3, er: [] },
    room_soft: { ar: 'أوضة هادية', en: 'Soft room', decay: 0.7, pre: 0.010, d0: 0.32, d1: 0.78, er: [[0.008, 0.4], [0.013, 0.3]] },
    room: { ar: 'أوضة', en: 'Room', decay: 0.9, pre: 0.012, d0: 0.25, d1: 0.7, er: [[0.009, 0.45], [0.015, 0.35], [0.022, 0.25]] },
    room_live: { ar: 'مكان مفتوح صغير', en: 'Live room', decay: 0.9, pre: 0.008, d0: 0.2, d1: 0.62, er: [[0.006, 0.5], [0.012, 0.4], [0.019, 0.3], [0.027, 0.2]] },
    radio_hall: { ar: 'قاعة إذاعة', en: 'Radio hall', decay: 1.0, pre: 0.025, d0: 0.32, d1: 0.82, er: [[0.021, 0.4], [0.033, 0.3]] },
    airy: { ar: 'مساحة خفيفة', en: 'Airy space', decay: 1.1, pre: 0.02, d0: 0.04, d1: 0.32, er: [[0.017, 0.3]] },
    mihrab: { ar: 'محراب', en: 'Mihrab', decay: 1.2, pre: 0.015, d0: 0.2, d1: 0.7, er: [[0.009, 0.7], [0.016, 0.6], [0.023, 0.5], [0.031, 0.4]] },
    hall: { ar: 'قاعة', en: 'Hall', decay: 1.8, pre: 0.03, d0: 0.25, d1: 0.78, er: [[0.023, 0.5], [0.041, 0.4], [0.059, 0.3]] },
    old_mosque: { ar: 'مسجد قديم', en: 'Old mosque', decay: 1.6, pre: 0.03, d0: 0.36, d1: 0.86, er: [[0.027, 0.5], [0.045, 0.35]] },
    madinah: { ar: 'رحاب هادية', en: 'Calm mosque', decay: 2.4, pre: 0.045, d0: 0.36, d1: 0.9, er: [[0.041, 0.4], [0.067, 0.3], [0.093, 0.2]] },
    taraweeh: { ar: 'صلاة جماعة', en: 'Congregation', decay: 2.6, pre: 0.05, d0: 0.28, d1: 0.82, er: [[0.043, 0.5], [0.061, 0.45], [0.083, 0.4], [0.109, 0.3], [0.137, 0.2]] },
    grand_dome: { ar: 'قبة كبيرة', en: 'Large dome', decay: 3.0, pre: 0.06, d0: 0.25, d1: 0.8, er: [[0.055, 0.5], [0.089, 0.4], [0.131, 0.3]] },
    haram: { ar: 'رحاب واسعة', en: 'Grand open mosque', decay: 3.2, pre: 0.07, d0: 0.2, d1: 0.74, er: [[0.065, 0.55], [0.101, 0.45], [0.149, 0.35], [0.203, 0.25]] },
    grand_mosque: { ar: 'مسجد كبير', en: 'Grand mosque', decay: 3.5, pre: 0.085, d0: 0.25, d1: 0.82, er: [[0.079, 0.6], [0.121, 0.5], [0.173, 0.4], [0.239, 0.3], [0.311, 0.2]] }
  };
  /* بروفايلات الماسترينج */
  const MASTERS = {
    quran_natural: { ar: 'تلاوة طبيعية', lufs: -18, tp: -1, maxGr: 3, mono: false },
    podcast_stereo: { ar: 'بودكاست ستيريو', lufs: -16, tp: -1, maxGr: 6, mono: false },
    podcast_mono: { ar: 'بودكاست مونو', lufs: -19, tp: -1, maxGr: 6, mono: true },
    social: { ar: 'سوشيال وفيديو', lufs: -14, tp: -1, maxGr: 6, mono: false },
    audiobook: { ar: 'كتاب صوتي', lufs: -19, tp: -1.5, maxGr: 4, mono: true },
    messaging: { ar: 'رسائل', lufs: -16, tp: -1, maxGr: 6, mono: true },
    broadcast_ebu: { ar: 'بث EBU R128', lufs: -23, tp: -1, maxGr: 3, mono: false },
    studio: { ar: 'ماستر استوديو (من غير تطبيع)', lufs: null, tp: -1, maxGr: 0, mono: false }
  };
  // ترتيب حقول الصوت: hpf, lp, body, warmth, mud, pres, air, deess, plos, ratio, gr, rider, sat, satType, mono, nr, space, wet, decay, master
  const Q = 'quran', S = 'speech';
  const M = (id, cat, ar, en, desc, v) => ({ id, cat, ar, en, desc, v, version: 1 });
  const LIST = [
    M('quran_pure', Q, 'تلاوة نقية', 'Pure Tilawah', 'طبيعي وشفاف وواضح جداً، تنظيف خفيف ومساحة قليلة جداً', { hpf: 60, body: 0, warmth: 0, mud: 0, pres: 0, air: 0, deess: 0.3, plos: 0.4, ratio: 1.2, gr: 0.5, rider: 0, space: 'studio', wet: 0.01, nr: 0.3 }),
    M('quran_golden', Q, 'الزمن الجميل', 'Golden Era', 'صوت إذاعة القرآن القديمة: مايك قريب، دفء وجسم تيوب، نطاق ضيق من غير لمعة، وأوضة استوديو ناشفة تقريباً. مستوحى من روح تسجيلات الإذاعة زمان، مش تقليد لصوت قارئ', { hpf: 130, lp: 5200, body: 3, warmth: 4.5, mud: 0.5, pres: 2.5, presF: 1800, air: -7, deess: 0.3, plos: 0.4, ratio: 2.3, gr: 3.5, rider: 0.4, sat: 0.45, satType: 'tube', mono: true, space: 'studio', wet: 0.04, nr: 0.35 }),
    M('quran_modern', Q, 'تلاوة حديثة', 'Modern Tilawah', 'نضيف وواسع بستايل الاستوديو الحديث، وضوح ولمعة محسوبة', { hpf: 80, body: -0.5, warmth: -0.5, mud: -3, pres: 4, air: 5, deess: 0.45, plos: 0.4, ratio: 1.8, gr: 3, rider: 0.4, space: 'plate_short', wet: 0.07, nr: 0.35, presF: 3500 }),
    M('quran_haram', Q, 'رحاب الحرم', 'Haram-inspired', 'مساحة واسعة مستوحاة من المساجد الكبيرة (محاكاة)، صوت مباشر واضح وذيل مفلتر', { hpf: 70, body: 0.5, warmth: 1, mud: -2, pres: 1, air: 2.5, deess: 0.4, plos: 0.4, ratio: 1.6, gr: 2, rider: 0.3, space: 'haram', wet: 0.22, nr: 0.35, decay: 1.05 }),
    M('quran_madinah', Q, 'رحاب المدينة', 'Madinah-inspired', 'مساحة مسجد دافية وهادية (محاكاة)، انعكاسات ناعمة وحدة أقل', { hpf: 65, body: 1, warmth: 3, mud: -1.5, pres: 0.5, air: -3, deess: 0.35, plos: 0.4, ratio: 1.6, gr: 2, rider: 0.3, space: 'madinah', wet: 0.17, nr: 0.35, lp: 9000, decay: 0.95 }),
    M('quran_heritage', Q, 'التراث المصري', 'Egyptian Heritage', 'وسط دافي ولون أنالوج خفيف ومساحة مسجد قديم', { hpf: 100, lp: 6800, body: 2, warmth: 3.5, mud: -1, pres: 1, presF: 1800, air: -3, deess: 0.35, plos: 0.4, ratio: 1.8, gr: 3, rider: 0.4, sat: 0.3, satType: 'tape', space: 'old_mosque', wet: 0.12, nr: 0.35 }),
    M('quran_qiyam', Q, 'قيام الليل', 'Qiyam', 'قريب وهادي، ديناميكية ناعمة ونَفَس طبيعي وأوضة هادية', { hpf: 60, body: 1, warmth: 1.5, mud: -1, pres: -1, air: -3, deess: 0.4, plos: 0.4, ratio: 1.3, gr: 1, rider: 0.2, space: 'room_soft', wet: 0.10, decay: 1.6, nr: 0.3, lp: 9500 }),
    M('quran_majestic', Q, 'جلال', 'Majestic', 'قوي ومرتفع ومليان، جسم طبيعي في الوسط التحتاني ومساحة كبيرة واضحة، من غير تغيير الطبقة', { hpf: 55, body: 5, warmth: 2.5, mud: -3, pres: 1.5, air: 0, deess: 0.35, plos: 0.5, ratio: 1.8, gr: 3, rider: 0.3, sat: 0.15, satType: 'tube', space: 'grand_dome', wet: 0.16, nr: 0.35 }),
    M('quran_mihrab', Q, 'محراب', 'Mihrab', 'صوت مركّز جوه مساحة صغيرة بانعكاسات مبكرة واضحة', { hpf: 65, body: 0.5, warmth: 1, mud: -1.5, pres: 3, air: 1, deess: 0.4, plos: 0.4, ratio: 1.6, gr: 2, rider: 0.3, space: 'mihrab', wet: 0.16, nr: 0.35 }),
    M('quran_live', Q, 'تلاوة مباشرة', 'Live Recitation', 'إحساس مايك حي طبيعي، تلوين قليل ومساحة محكومة', { hpf: 60, body: -0.5, warmth: 0, mud: 0, pres: 0, air: 0, deess: 0.25, plos: 0.4, ratio: 1.2, gr: 0.6, rider: 0, space: 'room_live', wet: 0.07, nr: 0.2 }),
    M('quran_fajr', Q, 'الفجر', 'Fajr', 'واضح ورقيق ومنوّر، لمعة خفيفة ومساحة هوائية قصيرة', { hpf: 80, body: -3, warmth: -1, mud: -1.5, pres: 1.5, air: 6, deess: 0.55, plos: 0.4, ratio: 1.5, gr: 2, rider: 0.3, space: 'airy', wet: 0.10, nr: 0.35 }),
    M('quran_taraweeh', Q, 'التراويح', 'Taraweeh', 'أجواء مسجد جماعة واسعة بانعكاسات مفلترة وصوت مباشر ثابت، من غير أصوات ناس', { hpf: 70, body: 1.5, warmth: 2, mud: -2, pres: 1.5, air: -1.5, deess: 0.4, plos: 0.4, ratio: 1.7, gr: 2.5, rider: 0.4, space: 'taraweeh', wet: 0.16, decay: 0.8, nr: 0.35 }),
    M('quran_khushoo', Q, 'خشوع', 'Khushoo', 'قريب وهادي ودافي، أوضة خفيفة جداً', { hpf: 60, body: 3, warmth: 4, mud: -1, pres: -2, air: -5, deess: 0.5, plos: 0.4, ratio: 1.4, gr: 1.5, rider: 0.3, space: 'room_soft', wet: 0.015, nr: 0.3, lp: 8500 }),
    M('quran_grand_mosque', Q, 'المسجد الكبير', 'Grand Mosque', 'مساحة قبة كبيرة بانعكاسات مبكرة مميزة وذيل منتشر محكوم', { hpf: 70, body: 2, warmth: 1, mud: -2.5, pres: 2, air: 0.5, deess: 0.4, plos: 0.4, ratio: 1.7, gr: 2.5, rider: 0.3, space: 'grand_mosque', wet: 0.24, decay: 1.12, nr: 0.35 }),
    M('quran_murattal', Q, 'مرتل', 'Murattal', 'متوازن لتلاوة متصلة، تسوية شفافة ومساحة قليلة', { hpf: 65, body: 1, warmth: 1.5, mud: -1.5, pres: 1.5, air: 0, deess: 0.4, plos: 0.4, ratio: 2.4, gr: 4, rider: 0.9, space: 'room', wet: 0.05, nr: 0.3 }),
    M('quran_mujawwad', Q, 'مجود', 'Mujawwad', 'تعبيري، يحافظ على العُرَب والجمل الطويلة والديناميكية، ضغط خفيف جداً', { hpf: 60, body: 1.5, warmth: 1.5, mud: -1, pres: 1, air: 1, deess: 0.35, plos: 0.4, ratio: 1.15, gr: 0.8, rider: 0, space: 'hall', wet: 0.15, nr: 0.3 }),
    M('quran_golden_live', Q, 'حفلات الزمن الجميل', 'Golden Live', 'تسجيل حفلة حية قديمة على شريط: قاعة كبيرة بصدى واضح، مايك بعيد شوية ونطاق محدود، وحيوية الأداء الحي. مستوحى من روح تسجيلات الحفلات القديمة، مش تقليد لصوت قارئ', { hpf: 100, lp: 6500, body: 1.5, warmth: 2.5, mud: -0.5, pres: 2, presF: 2500, air: -4, deess: 0.3, plos: 0.4, ratio: 2.2, gr: 3.5, rider: 0.25, sat: 0.4, satType: 'tape', mono: true, space: 'hall', wet: 0.22, decay: 1.15, nr: 0.35 }),
    M('quran_vintage', Q, 'بث قديم', 'Vintage Broadcast', 'راديو AM تاريخي مونو: نطاق ضيق جداً ورفيع، لون شريط، وحدة وسط واضحة', { hpf: 230, lp: 4200, body: -1.5, warmth: 1, mud: -1, pres: 3, presF: 2400, air: -9, deess: 0.3, plos: 0.5, ratio: 2.2, gr: 4, rider: 0.5, sat: 0.5, satType: 'tape', mono: true, space: 'plate_short', wet: 0.05, nr: 0.4 }),
    M('quran_royal', Q, 'استوديو فاخر', 'Royal Studio', 'استوديو حديث غني، جسم طبيعي ووضوح ناعم وتشبّع خفيف ومساحة قصيرة أنيقة', { hpf: 60, body: 3.5, warmth: 2.5, mud: -2, pres: 1, air: 3, deess: 0.45, plos: 0.4, ratio: 2, gr: 3, rider: 0.4, sat: 0.3, satType: 'tube', space: 'plate_short', wet: 0.06, nr: 0.35 }),

    M('voice_clean', S, 'استوديو نقي', 'Clean Studio', 'كلام احترافي محايد، تنظيف وضغط خفيف وتطبيع', { hpf: 75, body: 0, warmth: 0, mud: -1.5, pres: 0.5, air: 0.5, deess: 0.45, plos: 0.5, ratio: 2, gr: 2.5, rider: 0.4, space: 'dry', nr: 0.45, master: 'podcast_stereo' }),
    M('radio_classic', S, 'إذاعة كلاسيكية', 'Classic Radio', 'طابع بث قديم: نطاق محكوم ووسط دافي وتشبّع أنالوج، مونو', { hpf: 120, lp: 7000, body: 0.5, warmth: 2, mud: -1, pres: 2, presF: 2200, air: -3, deess: 0.4, plos: 0.5, ratio: 3, gr: 5, rider: 0.5, sat: 0.35, satType: 'tube', mono: true, space: 'radio_hall', wet: 0.05, nr: 0.5, master: 'podcast_mono' }),
    M('radio_modern', S, 'إذاعة حديثة', 'Modern FM', 'حاضر وواضح وعالي بثبات بستايل الـ FM', { hpf: 80, body: 2.5, warmth: 0.5, mud: -3, pres: 2.5, air: 3.5, deess: 0.6, plos: 0.6, ratio: 3.5, gr: 6, rider: 0.6, sat: 0.15, satType: 'tube', space: 'dry', nr: 0.5, master: 'social' }),
    M('voice_deep', S, 'صوت عميق', 'Deep Voice', 'صوت أتقل وأمليان مع الحفاظ على طبقته الأصلية', { hpf: 60, body: 4, warmth: 2, mud: -3, pres: 1, air: 0, deess: 0.45, plos: 0.6, ratio: 2.5, gr: 4, rider: 0.5, sat: 0.25, satType: 'tube', space: 'dry', nr: 0.5, master: 'podcast_stereo' }),
    M('voice_intimate', S, 'صوت قريب', 'Intimate', 'قريب وشخصي، دفء وحدة أقل ونَفَس طبيعي', { hpf: 70, body: 2, warmth: 2.5, mud: -1.5, pres: -0.5, air: -1, deess: 0.6, plos: 0.6, ratio: 2, gr: 3, rider: 0.4, space: 'dry', nr: 0.45, master: 'podcast_stereo' }),
    M('voice_documentary', S, 'وثائقي', 'Documentary', 'سرد سينمائي واثق، جسم واضح وديناميكية محكومة وأوضة خفيفة', { hpf: 75, body: 3, warmth: 1.5, mud: -2.5, pres: 2, air: -1, deess: 0.5, plos: 0.5, ratio: 2.5, gr: 4, rider: 0.5, space: 'room', wet: 0.1, nr: 0.5, master: 'podcast_stereo' }),
    M('radio_nostalgia', S, 'نوستالجيا', 'Nostalgia', 'طابع زمن الشرايط، ملمس قديم اختياري (مقفول افتراضياً)', { hpf: 130, lp: 8000, body: 0.5, warmth: 3, mud: -1, pres: 1, air: -3, deess: 0.4, plos: 0.5, ratio: 2.5, gr: 4, rider: 0.4, sat: 0.5, satType: 'tape', space: 'room', wet: 0.04, nr: 0.45, master: 'podcast_stereo' }),
    M('voice_authority', S, 'حضور وثقة', 'Authority', 'كلام واضح جداً للمحتوى التعليمي والطبي والمهني', { hpf: 75, body: 2, warmth: 1, mud: -2.5, pres: 2, presF: 2800, air: 0, deess: 0.5, plos: 0.5, ratio: 3, gr: 4, rider: 0.5, space: 'dry', nr: 0.5, master: 'podcast_stereo' }),
    M('radio_midnight', S, 'إذاعة الليل', 'Midnight Radio', 'هادي وناعم ودافي آخر الليل، حدة محكومة', { hpf: 70, lp: 11000, body: 2, warmth: 3.5, mud: -1.5, pres: -1, air: -5, deess: 0.6, plos: 0.5, ratio: 2, gr: 3, rider: 0.4, space: 'room_soft', wet: 0.06, decay: 1.3, nr: 0.45, master: 'podcast_stereo' }),
    M('voice_story', S, 'حكاية', 'Storyteller', 'سرد طبيعي معبّر، تسوية ناعمة ودفء ومساحة خفيفة', { hpf: 75, body: 1, warmth: 2.5, mud: -1.5, pres: 1.5, air: 1, deess: 0.45, plos: 0.5, ratio: 1.5, gr: 1.5, rider: 0.3, space: 'room_soft', wet: 0.08, nr: 0.45, master: 'podcast_stereo' }),
    M('voice_audiobook', S, 'كتاب صوتي', 'Audiobook', 'استماع طويل مريح، معالجة متحفظة وتسوية بين الأجزاء', { hpf: 80, body: 0.5, warmth: 1, mud: -2, pres: 0.5, air: -2, deess: 0.5, plos: 0.5, ratio: 1.6, gr: 1.5, rider: 0.9, space: 'dry', nr: 0.5, master: 'audiobook' }),
    M('voice_social', S, 'صوت السوشيال', 'Social Voice', 'واضح وحاضر على سماعة الموبايل، علو مناسب للمنصات', { hpf: 130, body: -2, warmth: 0, mud: -3, pres: 4, air: 2, deess: 0.6, plos: 0.6, ratio: 3.5, gr: 7, rider: 0.7, space: 'dry', nr: 0.55, master: 'social' }),
    M('voice_cinematic', S, 'سينمائي', 'Cinematic', 'كلام درامي واسع بحضور قوي ومساحة محكومة', { hpf: 60, body: 3, warmth: 1, mud: -2.5, pres: 2.5, air: 2, deess: 0.5, plos: 0.6, ratio: 2.5, gr: 4, rider: 0.4, sat: 0.15, satType: 'tube', space: 'hall', wet: 0.10, nr: 0.5, master: 'social' }),
    M('voice_dialogue', S, 'حوار', 'Dialogue', 'توازن أصوات الحوار وتسوية المستويات', { hpf: 85, body: 0.5, warmth: 0, mud: -2, pres: 1.5, air: 1, deess: 0.5, plos: 0.5, ratio: 3, gr: 5, rider: 1, space: 'room_soft', wet: 0.02, nr: 0.5, master: 'podcast_stereo' }),
    M('voice_asmr', S, 'تفاصيل قريبة', 'ASMR', 'جاف ونضيف جداً، يحافظ على التفاصيل الدقيقة من غير تعلية حادة', { hpf: 40, body: 1, warmth: 1, mud: -0.5, pres: 0, air: 1.5, deess: 0.3, plos: 0.6, ratio: 1.5, gr: 2, rider: 0.3, space: 'dry', nr: 0.6, master: 'audiobook' }),
    M('voice_meditative', S, 'تأمل', 'Meditative', 'ناعم ومريح، دفء وديناميكية مسترخية ومساحة خفيفة', { hpf: 60, body: 1.5, warmth: 2.5, mud: -1, pres: -1, air: -1.5, deess: 0.5, plos: 0.5, ratio: 1.6, gr: 2, rider: 0.3, space: 'hall', wet: 0.08, decay: 1.2, nr: 0.45, master: 'podcast_stereo' }),
    M('voice_human', S, 'لمسة إنسانية', 'Human Touch', 'قريب ودافي وطبيعي، يحافظ على النَفَس والتعبير', { hpf: 70, body: 1, warmth: 3, mud: -1.5, pres: -0.5, air: -2, deess: 0.45, plos: 0.5, ratio: 1.7, gr: 2.5, rider: 0.4, space: 'room_soft', wet: 0.03, nr: 0.4, master: 'podcast_stereo' }),
    M('voice_motivational', S, 'إلهام', 'Motivational', 'حيوي وواضح بحضور قوي وقمم محكومة', { hpf: 85, body: 1, warmth: 0.5, mud: -2.5, pres: 3.5, air: 3, deess: 0.55, plos: 0.6, ratio: 3.5, gr: 6, rider: 0.5, sat: 0.1, satType: 'tube', space: 'plate_short', wet: 0.05, nr: 0.5, master: 'social' }),
    M('voice_luxury', S, 'صوت فاخر', 'Luxury Voice', 'سرد بريميوم مصقول، جسم دافي وأعالي نضيفة', { hpf: 65, body: 2.5, warmth: 2, mud: -2, pres: 1.5, air: 2.5, deess: 0.5, plos: 0.5, ratio: 2.4, gr: 3.5, rider: 0.4, sat: 0.25, satType: 'tube', space: 'plate_short', wet: 0.05, nr: 0.5, master: 'podcast_stereo' }),
    M('voice_news', S, 'نشرة إخبارية', 'News Anchor', 'بث إخباري حاد ومحايد، تسوية مشدودة وجاف', { hpf: 110, body: -0.5, warmth: 0, mud: -3.5, pres: 3.5, presF: 3500, air: 2.5, deess: 0.6, plos: 0.6, ratio: 4, gr: 7, rider: 0.8, space: 'dry', nr: 0.55, master: 'podcast_stereo' }),
    M('voice_trailer', S, 'إعلان سينمائي', 'Trailer', 'سرد درامي بثقل وديناميكية قوية محكومة، من غير تخفيض الطبقة', { hpf: 50, body: 4.5, warmth: 1.5, mud: -3, pres: 2.5, air: 1.5, deess: 0.5, plos: 0.7, ratio: 4, gr: 7, rider: 0.5, sat: 0.3, satType: 'tube', space: 'hall', wet: 0.08, nr: 0.5, master: 'social' }),
    M('voice_lecture', S, 'محاضرة', 'Lecture', 'شرح طويل واضح، إصلاح خفيف وتقليل الإرهاق', { hpf: 90, body: -1, warmth: -0.5, mud: -2, pres: 2.5, air: 2, deess: 0.5, plos: 0.5, ratio: 2.6, gr: 4, rider: 0.7, space: 'dry', nr: 0.55, master: 'podcast_mono' }),
    M('voice_note', S, 'رسالة صوتية', 'Voice Note Pro', 'رسالة سريعة واضحة، تنظيف خفيف وتسوية', { hpf: 130, lp: 8000, body: -1, warmth: 1, mud: -3, pres: 2, air: 0, deess: 0.5, plos: 0.7, ratio: 3, gr: 6, rider: 0.7, space: 'dry', nr: 0.6, mono: true, master: 'messaging' }),
    M('voice_telephone', S, 'هاتف قديم', 'Vintage Telephone', 'تأثير مقصود: نطاق ضيق زي سماعة التليفون (تقليل جودة متعمد)', { hpf: 320, lp: 3400, body: 0, warmth: 0, mud: 0, pres: 3, presF: 1800, air: 0, deess: 0, plos: 0, ratio: 3, gr: 5, rider: 0.4, sat: 0.3, satType: 'tube', mono: true, space: 'dry', nr: 0.5, master: 'messaging', creativeDegrade: true }),
    M('radio_am', S, 'إذاعة AM', 'AM Radio', 'طابع راديو AM تاريخي، مونو ونطاق محدود (تقليل جودة متعمد)', { hpf: 220, lp: 4500, body: 0, warmth: 1, mud: 0, pres: 2, presF: 1500, air: 0, deess: 0, plos: 0.3, ratio: 3.5, gr: 6, rider: 0.5, sat: 0.4, satType: 'tube', mono: true, space: 'dry', nr: 0.5, master: 'podcast_mono', creativeDegrade: true })
  ];
  const BY = {}; LIST.forEach(m => BY[m.id] = m);
  const CORE = ['quran_pure', 'quran_golden', 'quran_modern', 'quran_haram', 'quran_madinah', 'quran_qiyam', 'voice_clean', 'radio_classic', 'radio_modern', 'voice_deep', 'voice_intimate', 'voice_documentary'];

  /* طوابع ميكروفون عامة ومسافة */
  const MICS = {
    condenser: { ar: 'كوندنسر', desc: 'لمعة وتفاصيل أكتر', air: 2, pres: 1, body: -0.5 },
    ribbon: { ar: 'ريبون', desc: 'دافي وناعم', air: -3, warmth: 1.5, pres: -1, body: 1 },
    broadcast: { ar: 'دايناميك إذاعي', desc: 'قريب وممتلئ', body: 2.5, pres: 1.5, air: -1.5, mud: -0.5 },
    tube: { ar: 'تيوب', desc: 'غني بتشبّع خفيف', warmth: 1.5, sat: 0.15, air: -1, body: 1 }
  };
  const DISTS = { near: { ar: 'قريب', body: 1.5, air: -0.5 }, far: { ar: 'بعيد', body: -1.5, pres: -1, wet: 0.03 } };
  let DNA_ = null; const setDNA = d => { DNA_ = d; };

  /* القيم المحايدة (شدة صفر) */
  const NEUTRAL = { hpf: 40, lp: 20000, body: 0, warmth: 0, mud: 0, pres: 0, air: 0, deess: 0, plos: 0, ratio: 1, gr: 0, rider: 0, sat: 0, wet: 0 };

  /* حل البارامترات النهائية: الهوية + الشدة + تعديلات «إبداعي» + تعديلات «احترافي» + التحليل */
  function resolve(st, an) {
    const m = BY[st.mode] || BY.quran_pure, v = m.v, t = st.intensity == null ? 0.6 : st.intensity, s = t / 0.6;
    const lin = (k, cap) => NEUTRAL[k] + ((v[k] || 0) - NEUTRAL[k]) * Math.min(s, cap || 1.6);
    const c = st.creative || {}, quran = m.cat === Q;
    const p = {
      mode: m.id, cat: m.cat, integrity: quran ? 'quran' : 'speech',
      hpf: Math.round(40 + ((v.hpf || 40) - 40) * Math.min(1, t / 0.3)),
      lp: v.lp ? Math.round(Math.exp(Math.log(20000) + (Math.log(v.lp) - Math.log(20000)) * Math.min(1, s))) : 20000,
      body: lin('body') + (c.depth || 0),
      warmth: lin('warmth') + (c.warmth || 0),
      mud: lin('mud') - Math.max(0, c.clarity || 0) * 0.6,
      pres: lin('pres') + (c.presence || 0), presF: v.presF || 3000,
      air: lin('air') + (c.clarity || 0) * 0.5,
      deess: Math.min(1, lin('deess', 1.3) * (1 + Math.max(0, c.clarity || 0) * 0.1)),
      plos: Math.min(1, lin('plos', 1.3)),
      ratio: lin('ratio', 1.5), gr: lin('gr', 1.5) * (c.dynamics == null ? 1 : c.dynamics), rider: Math.min(1, lin('rider', 1.4) * (c.dynamics == null ? 1 : c.dynamics)),
      sat: Math.min(0.8, lin('sat', 1.5) + Math.max(0, c.warmth || 0) * 0.03), satType: v.satType || 'tube',
      mono: !!v.mono,
      space: c.space || v.space || 'dry',
      wet: Math.min(0.32, (v.wet || 0) * Math.min(s, 1.6) * (c.reverb == null ? 1 : c.reverb)),
      decay: (v.decay || 1) * (c.size || 1),
      nr: v.nr == null ? 0.4 : v.nr, dehum: 'auto', texture: 0,
      master: v.master || (quran ? 'quran_natural' : 'podcast_stereo')
    };
    if (c.space && (!v.wet || v.space === 'dry') && c.reverb !== 0) p.wet = Math.min(0.32, 0.08 * Math.min(s, 1.6) * (c.reverb == null ? 1 : c.reverb));
    // تكيّف مع التحليل
    if (an) {
      if (an.snr != null) { const need = an.snr > 45 ? 0.15 : an.snr > 35 ? 0.3 : an.snr > 25 ? 0.5 : 0.7; p.nr = Math.min(p.nr * 1.2, need); }
      if (an.lowDb != null && an.lowDb > 14) p.body -= Math.min(2, (an.lowDb - 14) * 0.3); // صوت متقّل أصلاً
      if (an.sibDb != null && an.sibDb > -8) p.deess = Math.min(1, p.deess + 0.2);
      if (an.hum) p.dehum = an.hum; else p.dehum = 0;
    }
    // طابع ميكروفون عام ومسافة (تلوين نغمي تقريبي، مش محاكاة لميكروفون معين)
    const mc = MICS[st.mic], ds = DISTS[st.dist];
    if (mc) for (const k in mc) { if (k === 'sat') p.sat = Math.min(0.8, p.sat + mc[k]); else p[k] = (p[k] || 0) + mc[k]; }
    if (ds) for (const k in ds) { if (k === 'wet') { if (p.space !== 'dry') p.wet = Math.min(0.32, p.wet + ds[k]); } else p[k] = (p[k] || 0) + ds[k]; }
    // بصمة صوتك: بتقرّب التسجيل لطابعك المعتاد (بعد ٣ تسجيلات). من غير تغيير نغمة أو سرعة
    if (st.dnaOn && DNA_ && an && typeof SMART !== 'undefined') { const o = SMART.dnaOffsets(DNA_, an, quran ? 2 : 3); p.body += o.body; p.mud += o.mud; p.pres += o.pres; p.air += o.air; p.deess = Math.min(1, p.deess + o.deess); }
    // تعديلات «احترافي» لها الأولوية
    Object.assign(p, st.pro || {});
    // حماية التلاوة: سقف للتنقية والتشبّع والضغط والريفيرب
    if (p.integrity === 'quran') { p.nr = Math.min(p.nr, 0.45); p.sat = Math.min(p.sat, 0.5); p.ratio = Math.min(p.ratio, 2.6); p.gr = Math.min(p.gr, 5); p.wet = Math.min(p.wet, 0.26); p.texture = 0; }
    return p;
  }

  /* المنتج التلقائي: اقتراح هوية بقواعد ثابتة مع السبب */
  function autoProduce(an, kind) {
    const why = [];
    if (kind === 'quran') {
      let id = 'quran_pure';
      if (an.snr != null && an.snr < 25) { id = 'quran_pure'; why.push('في دوشة واضحة في الخلفية، فالأفضل طابع نقي بمساحة قليلة عشان الريفيرب مايكبّرش الدوشة'); }
      else if (an.lowDb != null && an.lowDb < 6) { id = 'quran_majestic'; why.push('الصوت خفيف في الطبقات التحتانية، و«جلال» بيدّيه جسم طبيعي من غير ما يغيّر الطبقة'); }
      else if (an.presDb != null && an.presDb < -22) { id = 'quran_modern'; why.push('الحروف محتاجة وضوح أكتر، و«تلاوة حديثة» بتزوّد الوضوح بحساب'); }
      else if (an.lra != null && an.lra > 10) { id = 'quran_mujawwad'; why.push('التلاوة فيها ديناميكية عالية (عالي وواطي)، و«مجود» بيحافظ عليها بضغط خفيف جداً'); }
      else { id = 'quran_haram'; why.push('التسجيل نضيف، فتقدر تستخدم مساحة واسعة من غير ما الوضوح يتأثر'); }
      return { id, why };
    }
    let id = 'voice_clean';
    if (an.snr != null && an.snr < 25) { id = 'voice_clean'; why.push('في دوشة، فبنبدأ بتنظيف قوي من غير مساحة'); }
    else if (an.lowDb != null && an.lowDb < 6) { id = 'voice_deep'; why.push('الصوت رفيع شوية، و«صوت عميق» بيقوّي الجسم من غير تغيير الطبقة'); }
    else if (an.sibDb != null && an.sibDb > -6) { id = 'voice_intimate'; why.push('في صفير واضح في السين والشين، و«صوت قريب» بيهدّي الحدة'); }
    else { id = 'radio_modern'; why.push('التسجيل نضيف ومناسب لصوت إذاعي حاضر وعالي'); }
    return { id, why };
  }

  /* المنتج بالكلام: قواعد محلية (من غير إنترنت) بتترجم الطلب لهوية وتعديلات */
  const RULES = [
    [/حفل|حفلات|حفلة|لايف قديم|مباشر قديم/, { quran: 'quran_golden_live', speech: 'radio_nostalgia' }],
    [/زمان|قديم|الزمن الجميل|ابتهال|إذاعة القرآن|اذاعة القران/, { quran: 'quran_golden', speech: 'radio_classic' }],
    [/حرم|مكة|واسع|كبير جدا/, { quran: 'quran_haram', speech: 'voice_cinematic' }],
    [/مدينة|نبوي|هادي|هادئ/, { quran: 'quran_madinah', speech: 'radio_midnight' }],
    [/قيام|ليل|بالليل/, { quran: 'quran_qiyam', speech: 'radio_midnight' }],
    [/محراب/, { quran: 'quran_mihrab' }], [/فجر/, { quran: 'quran_fajr' }], [/تراويح|جماعة/, { quran: 'quran_taraweeh' }],
    [/خشوع|قريب/, { quran: 'quran_khushoo', speech: 'voice_intimate' }], [/جلال|قوي|فخم|فخامة/, { quran: 'quran_majestic', speech: 'voice_luxury' }],
    [/مسجد/, { quran: 'quran_grand_mosque' }], [/مجود|تجويد/, { quran: 'quran_mujawwad' }], [/مرتل|ترتيل/, { quran: 'quran_murattal' }],
    [/حديث|نضيف|نظيف/, { quran: 'quran_modern', speech: 'voice_clean' }], [/طبيعي|نقي/, { quran: 'quran_pure', speech: 'voice_clean' }],
    [/بودكاست|podcast/i, { speech: 'voice_clean' }], [/fm|اف ام|راديو حديث/i, { speech: 'radio_modern' }], [/عميق|تقيل|تخين/, { quran: 'quran_majestic', speech: 'voice_deep' }],
    [/وثائقي/, { speech: 'voice_documentary' }], [/أخبار|نشرة/, { speech: 'voice_news' }], [/إعلان|اعلان|تريلر/, { speech: 'voice_trailer' }], [/حكاية|قصة/, { speech: 'voice_story' }],
    [/تليفون|تلفون|هاتف/, { speech: 'voice_telephone' }], [/محاضرة|درس|شرح/, { speech: 'voice_lecture' }], [/سوشيال|تيك|ريلز|انستا/, { speech: 'voice_social' }], [/تأمل/, { speech: 'voice_meditative' }], [/كتاب/, { speech: 'voice_audiobook' }]
  ];
  function parseCommand(text, kind) {
    const out = { mode: null, creative: {}, notes: [] }; const k = kind === 'quran' ? 'quran' : 'speech';
    for (const [re, map] of RULES) if (re.test(text) && map[k]) { out.mode = map[k]; break; }
    if (/جودة حديثة|حديثة|نضيف|اوضح|أوضح|وضوح/.test(text)) { out.creative.clarity = 2; out.notes.push('وضوح أكتر'); }
    if (/دافي|دفا|دفء/.test(text)) { out.creative.warmth = 2; out.notes.push('دفء أكتر'); }
    if (/صدى اقل|ريفيرب اقل|جاف|ناشف/.test(text)) { out.creative.reverb = 0.5; out.notes.push('مساحة أقل'); }
    else if (/صدى|ريفيرب|مساحة/.test(text)) { out.creative.reverb = 1.4; out.notes.push('مساحة أكتر'); }
    if (/عميق|تقيل/.test(text)) { out.creative.depth = 2; out.notes.push('عمق أكتر'); }
    if (/خلفية|بحر|مطر|غروب/.test(text)) out.notes.push('للخلفية: افتح «إنشاء فيديو» واختار خلفية من «خلفياتي»');
    return out;
  }

  return { SPACES, MASTERS, LIST, BY, CORE, MICS, DISTS, setDNA, resolve, autoProduce, parseCommand };
})();
if (typeof module !== 'undefined') module.exports = MODES;
