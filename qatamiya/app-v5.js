/* القطامية — موقع ملازم ومذاكرة، نفس لغة تصميم موقع الهرم */
(function () {
  'use strict';
  var EXAM = new Date('2026-12-26T00:00:00+02:00');
  var FS = 'https://firestore.googleapis.com/v1/projects/term1-reviews/databases/(default)/documents';
  var PK = 'qat.progress.v1';
  var TKEY = 'theme.v1';
  var SUN = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  function themeRead() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem(TKEY)); } catch (e) { v = null; }
    if (v === 'dark' || v === 'light') return v;
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  }
  var THEME = themeRead();
  function themePaint() {
    document.documentElement.setAttribute('data-theme', THEME);
    var b = document.getElementById('themebtn');
    if (!b) return;
    var lbl = THEME === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن';
    b.setAttribute('aria-label', lbl);
    b.setAttribute('title', lbl);
    b.innerHTML = THEME === 'dark' ? SUN : MOON;
  }
  function themeBind() {
    var b = document.getElementById('themebtn');
    if (!b || b.getAttribute('data-bound')) return;
    b.setAttribute('data-bound', '1');
    b.addEventListener('click', function () {
      THEME = THEME === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(TKEY, JSON.stringify(THEME)); } catch (e) {}
      themePaint();
    });
  }
  themePaint();
  var TID = null;

  /* ===== الأسئلة الصعبة (النجمة) ===== */
  var SK = 'qat.star.v1';
  function starMap() { var m = ls(SK, {}); return (m && typeof m === 'object') ? m : {}; }
  function isStar(k) { return !!starMap()[k]; }
  function starCount(id) {
    var m = starMap(), n = 0;
    for (var k in m) { if (m[k] && (!id || k.indexOf(id + ':') === 0)) n++; }
    return n;
  }
  function toggleStar(k) { var m = starMap(); if (m[k]) { delete m[k]; } else { m[k] = 1; } lsSet(SK, m); return !!m[k]; }
  function starredItems(id) { var m = starMap(); return allItems(id).filter(function (x) { return m[x.key]; }); }

  /* ===== ترتيب الدفعة — مجموعة خاصة بالقطامية على نفس مشروع Firebase ===== */
  var LB_API = 'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=AIzaSyD-btNh9-bVO4NhtIuDP8pFbqathIsPGhU';
  var LBA = 'qat.lb.auth.v1', LBN = 'qat.lb.nick.v1', LBC = 'qat.lb.cache.v1';
  var lbP = null;
  function lbToken() {
    var t = ls(LBA, null);
    if (t && t.tok && t.exp > Date.now() + 6e4) return Promise.resolve(t);
    return fetch(LB_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }) })
      .then(function (r) { if (!r.ok) throw new Error('auth'); return r.json(); })
      .then(function (j) {
        var n = { uid: j.localId, tok: j.idToken, rt: j.refreshToken, exp: Date.now() + (+j.expiresIn) * 1e3 };
        lsSet(LBA, n); return n;
      });
  }
  function lbAuth() { if (!lbP) { lbP = lbToken(); setTimeout(function () { lbP = null; }, 500); } return lbP; }
  function lbClean(x) { return String(x || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20); }
  function lbBad(x) { return x.length < 2 || /https?|www|\.com|\.net|@|\d{6,}/i.test(x); }
  function lbBoard(id) { return 'qat-' + (id || 'all'); }
  function lbRows(board) {
    var c = ls(LBC, {}) || {}, h = c[board];
    if (h && Date.now() - h.at < 12e4 && h.rows) return Promise.resolve(h.rows);
    return fetch(FS + '/boards/' + board + ':runQuery', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: 'pts' }, direction: 'DESCENDING' }], limit: 50 } })
    }).then(function (r) { if (!r.ok) throw new Error('load'); return r.json(); }).then(function (arr) {
      var rows = (arr || []).filter(function (x) { return x.document; }).map(function (x) {
        var f = x.document.fields || {};
        var g = function (k) { return +(f[k] && f[k].integerValue || -1); };
        return { uid: x.document.name.split('/').pop(), nick: lbClean(f.nick && f.nick.stringValue), c: g('correct'), pct: g('pct'), total: g('total'), pts: g('pts'), secs: g('secs'), at: (f.at && f.at.timestampValue) || '' };
      }).filter(function (x) {
        return !lbBad(x.nick) && x.total >= 10 && x.total <= 300 && x.c >= 0 && x.c <= x.total && x.pct >= 0 && x.pct <= 100 && x.pts === x.pct * 1e3 + x.total;
      });
      c[board] = { at: Date.now(), rows: rows }; lsSet(LBC, c); return rows;
    });
  }
  function lbSubmit(board, nick, correct, total, secs) {
    return lbAuth().then(function (a) {
      var pct = Math.round(correct / total * 100), pts = pct * 1e3 + total;
      var name = 'projects/term1-reviews/databases/(default)/documents/boards/' + board + '/scores/' + a.uid;
      var H = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + a.tok };
      return fetch(FS + '/boards/' + board + '/scores/' + a.uid, { headers: H }).then(function (g) {
        if (!g.ok) return 0;
        return g.json().then(function (d) { return +(d.fields && d.fields.pts && d.fields.pts.integerValue || 0); });
      }).then(function (old) {
        if (old && pts <= old) return { kept: true };
        var body = JSON.stringify({ writes: [{ update: { name: name, fields: {
          uid: { stringValue: a.uid }, nick: { stringValue: nick },
          correct: { integerValue: String(correct) }, total: { integerValue: String(total) },
          pct: { integerValue: String(pct) }, pts: { integerValue: String(pts) }, secs: { integerValue: String(secs) }
        } }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] });
        return fetch(FS + ':commit', { method: 'POST', headers: H, body: body }).then(function (r) {
          if (!r.ok) throw new Error('save');
          var c = ls(LBC, {}); delete c[board]; lsSet(LBC, c); return { kept: false };
        });
      });
    });
  }
  function lbSubmitRun(r) {
    if (!r || r.lbDone) return;
    r.lbDone = 1;
    var total = r.items.length;
    if (total < 10) return;
    var nick = lbClean(ls(LBN, ''));
    if (!nick) return;
    var secs = Math.max(total * 3, Math.round((Date.now() - r.started) / 1000));
    lbSubmit(lbBoard(r.id), nick, r.ok, total, secs).catch(function () { });
  }

  var SUBJECTS = [
    {
      id: 'acc', n: '01', name: 'المحاسبة المالية', en: 'FINANCIAL ACCOUNTING',
      pdf: 'pdf/accounting.pdf', count: '18 صفحة', pages: 18, missing: 'الصفحة <bdi class="lat">1</bdi> وأول 5 أسئلة اختيار',
      topics: ['حساب المتاجرة', 'حساب الأرباح والخسائر', 'قائمة المركز المالي', 'معادلة المركز المالي', 'حالة عملية محلولة بالقائمة والأستاذ'],
      notes: [
        { h: 'عملية 1/20', b: 'تحصيل 30,000 من العملاء ومفيش أي بيع بالأجل في الحالة، فح/العملاء بقى دائن — الميزان طلع متوازن بالغلط.' },
        { h: 'قيد 2/21', b: 'خصم مكتسب 2,700 على أساس 10%، والشروط في الحالة «7/10 صافي 30» يعني 7% = 1,890.' },
        { h: 'قيد 2/18', b: 'مصاريف النقل اتحطت على ح/الدائنون بدل ما تتحمل على المشتريات.' }
      ],
      gaps: ['أول صفحة في الملزمة مش موجودة، فالملزمة بتبدأ من سؤال 6 اختيار — يعني الأسئلة 1–5 ناقصة.', 'قائمة المركز المالي مش محلولة في الملزمة.', 'الأستاذ معمول للخزينة بس.']
    },
    {
      id: 'law', n: '02', name: 'مبادئ القانون', en: 'PRINCIPLES OF LAW',
      pdf: 'pdf/law.pdf', count: '20 صفحة', pages: 20, missing: 'الصفحات <bdi class="lat">1–3</bdi>',
      topics: ['أنواع القانون ومصادره', 'أركان العرف', 'نطاق تطبيق القانون', 'القواعد الآمرة والمكملة'],
      notes: [], gaps: []
    },
    {
      id: 'eco', n: '03', name: 'مبادئ الاقتصاد', en: 'PRINCIPLES OF ECONOMICS',
      pdf: 'pdf/economics.pdf', count: '4 صفحات', pages: 4, missing: 'الصفحات <bdi class="lat">1–17</bdi> و<bdi class="lat">20–21</bdi>',
      topics: ['المنفعة الكلية والحدية', 'فائض المستهلك ومنحنى السواء', 'معدل الإحلال الحدّي', 'توازن المنتج ونظرية التوزيع', 'النظام الرأسمالي'],
      notes: [],
      gaps: ['الملزمة اللي وصلت 4 صفحات (18، 19، 22، 23). الصفحات اللي بينهم هتتنزل هنا أول ما توصل.']
    },
    {
      id: 'mg', n: '04', name: 'إدارة الأعمال', en: 'BUSINESS MANAGEMENT',
      pdf: 'pdf/management.pdf', count: '10 صفحات', pages: 10, missing: 'الصفحات <bdi class="lat">1–3</bdi> و<bdi class="lat">13–14</bdi>',
      topics: ['مدارس الفكر الإداري', 'التخطيط وخطواته', 'التنظيم ومبادئه', 'التوجيه والقيادة والحوافز', 'الاتصال الإداري والرقابة واتخاذ القرار'],
      notes: [],
      gaps: ['أسئلة الاختيار من 1 لـ 25 في الصفحات 13 و14 اللي مش موجودة، فالاختيار هنا من 26 لـ 42.', 'الملزمة اللي وصلت من صفحة 4 لـ 12 وصفحة 15.']
    },
    {
      id: 'en', n: '05', name: 'اللغة الإنجليزية التجارية', en: 'BUSINESS ENGLISH',
      pdf: 'pdf/english.pdf', count: '26 صفحة', pages: 26, missing: 'الصفحات <bdi class="lat">1–6</bdi>',
      topics: ['اختيار من متعدد', 'صح وخطأ', 'أسئلة مقالية في آخر الورقة'],
      notes: [
        { h: 'سؤال 4 مقالي', b: 'B2B و B2C مكتوبين بالعكس في الورقة.' },
        { h: 'سؤال 2 مقالي', b: 'الترقيم في الورقة 1، 2، 4، 3.' }
      ],
      gaps: ['الصفحات اللي وصلت مش مرتبة زي ترقيم الملزمة (أول صفحة عندنا صفحة 7)، وصفحات 1–6 مش موجودة.', 'امتحان تجريبي صفحة 28 — جزء منه بس اللي موجود.']
    }
  ];

  /* ===== أدوات ===== */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function subject(id) { for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].id === id) return SUBJECTS[i]; return null; }
  function daysLeft() { return Math.max(0, Math.ceil((EXAM - new Date()) / 864e5)); }
  function bank(id) { return (window.BANK && window.BANK[id]) || { defs: [], tf: [], mcq: [], essays: [] }; }
  function totalQ(id) { var b = bank(id); return b.mcq.length + b.tf.length + b.defs.length; }

  function progress() {
    try { return JSON.parse(localStorage.getItem(PK) || '{}'); } catch (e) { return {}; }
  }
  function saveProgress(p) { try { localStorage.setItem(PK, JSON.stringify(p)); } catch (e) { } }
  function mark(key, ok) {
    var p = progress(); p[key] = ok ? 1 : 0; p._n = (p._n || 0) + 1;
    var d = dayKey(); p.days = p.days || {}; p.days[d] = (p.days[d] || 0) + 1;
    saveProgress(p);
    schedRec(key, ok);
    if (RUN && RUN.kind === 'daily') dailyAnswered(key, ok);
  }
  /* ===== المراجعة اليومية — تباعد 1 / 3 / 7 زي الهرم ===== */
  var DS = 'qat.seen.v1', DC = 'qat.sched.v1', DD = 'qat.daily.v1', STEP = [1, 3, 7], DAILY_N = 10;
  function ls(k, dflt) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? dflt : v; } catch (e) { return dflt; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function dayNum() { var n = Date.parse(dayKey() + 'T00:00:00Z'); return isNaN(n) ? 0 : Math.floor(n / 864e5); }
  function schedRec(key, ok) {
    var d = dayNum(), se = ls(DS, {}), sc = ls(DC, {}), p = se[key];
    se[key] = [ok ? 1 : 0, p && p[1] ? p[1] : d];
    if (!ok) { sc[key] = { d: d, s: 0, n: d + 1 }; }
    else if (sc[key] && sc[key].n <= d) {
      var e = sc[key]; e.s = (e.s || 0) + 1;
      if (e.s >= 3) delete sc[key]; else e.n = d + (STEP[e.s] - STEP[e.s - 1]);
    }
    lsSet(DS, se); lsSet(DC, sc);
  }
  function schedDue() {
    var d = dayNum(), sc = ls(DC, {}), map = {};
    allItems(null).forEach(function (x) { map[x.key] = x; });
    var out = [];
    for (var k in sc) { var e = sc[k], q = map[k]; if (q && e && typeof e.n === 'number' && e.n <= d) out.push({ it: q, e: e }); }
    out.sort(function (a, b) { return a.e.n - b.e.n || (a.e.d || 0) - (b.e.d || 0); });
    return out;
  }
  function dailySet() {
    var d = dayNum(), all = allItems(null), map = {};
    all.forEach(function (x) { map[x.key] = x; });
    var sv = ls(DD, null), dueNow = {}, due = schedDue().slice(0, 4);
    due.forEach(function (x) { dueNow[x.it.key] = 1; });
    var out = [];
    if (sv && sv.day === d && sv.k && sv.k.length) {
      out = sv.k.map(function (k) { return map[k]; }).filter(Boolean);
    }
    if (!out.length) {
      var se = ls(DS, {});
      var pool = shuffle(all.filter(function (x) { return !dueNow[x.key]; }));
      var fresh = pool.filter(function (x) { return !se[x.key]; });
      var old = pool.filter(function (x) { return se[x.key]; });
      var news = fresh.concat(old).slice(0, DAILY_N - due.length);
      out = news.slice();
      due.forEach(function (x, i) { out.splice(Math.min(out.length, 2 + i * 2), 0, x.it); });
      lsSet(DD, { day: d, k: out.map(function (x) { return x.key; }), a: {} });
    }
    return out.map(function (x) { return { type: x.type, key: x.key, q: x.q, sub: x.sub, due: !!dueNow[x.key] }; });
  }
  function dailyState() {
    var d = dayNum(), sv = ls(DD, null);
    if (sv && sv.day === d && sv.k && sv.k.length) {
      var a = sv.a || {}, n = 0;
      sv.k.forEach(function (k) { if (a[k] != null) n++; });
      return { started: true, total: sv.k.length, done: n };
    }
    return { started: false, total: DAILY_N, done: 0 };
  }
  function dailyAnswered(key, ok) {
    var d = dayNum(), sv = ls(DD, null);
    if (!sv || sv.day !== d || !sv.k) return;
    sv.a = sv.a || {}; sv.a[key] = ok ? 1 : 0;
    lsSet(DD, sv);
  }
  function dayKey(d) {
    try { return (d || new Date()).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); }
    catch (e) { return (d || new Date()).toISOString().slice(0, 10); }
  }
  function streakOf() {
    var p = progress(), days = p.days || {}, n = 0, d = new Date();
    if (!days[dayKey(d)]) d = new Date(d.getTime() - 864e5);
    while (days[dayKey(d)]) { n++; d = new Date(d.getTime() - 864e5); }
    return n;
  }
  function weekDots() {
    var p = progress(), days = p.days || {}, out = [], names = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(Date.now() - i * 864e5);
      out.push({ on: !!days[dayKey(d)], n: names[d.getDay()] });
    }
    return out;
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function norm(t) {
    return String(t == null ? '' : t).replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/[\u0623\u0625\u0622\u0627]/g, '\u0627').replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647').toLowerCase();
  }
  function crumb(t) { return '<div class="crumb"><a href="#/">كل المواد</a> / ' + esc(t) + '</div>'; }
  function statOf() {
    var p = progress(), ok = 0, bad = 0;
    for (var k in p) { if (k.charAt(0) === '_') continue; if (p[k]) ok++; else bad++; }
    return { ok: ok, bad: bad, all: ok + bad };
  }

  /* ===== وقت المذاكرة + التحدي الأسبوعي + الشارات ===== */
  var TK = 'qat.time.v1', LK = 'qat.last.v1', KN = 'qat.known.v1', BK = 'qat.best.v1', RK = 'qat.resume.v1', EK = 'qat.examlog.v1', CK = 'qat.check.v1';
  var VISIT_PREV = ls(LK, null);
  try { lsSet(LK, Date.now()); } catch (e) { }
  function timeMap() { var m = ls(TK, {}); return (m && typeof m === 'object') ? m : {}; }
  function addTime(sec) { var m = timeMap(), d = dayKey(); m[d] = (m[d] || 0) + sec; lsSet(TK, m); }
  function timeToday() { return timeMap()[dayKey()] || 0; }
  function timeDays(n) {
    var m = timeMap(), out = [];
    for (var i = n - 1; i >= 0; i--) { var d = new Date(Date.now() - i * 864e5), k = dayKey(d); out.push({ k: k, sec: m[k] || 0, d: d }); }
    return out;
  }
  function timeTotal() { var m = timeMap(), s = 0; for (var k in m) { s += m[k] || 0; } return s; }
  function weekStartKey() {
    var d = new Date(), wd = d.getDay(), back = (wd + 1) % 7;
    return dayKey(new Date(d.getTime() - back * 864e5));
  }
  function weekCount() {
    var p = progress(), days = p.days || {}, ws = weekStartKey(), n = 0;
    for (var k in days) { if (k >= ws) n += days[k]; }
    return n;
  }
  function longestStreak() {
    var p = progress(), days = p.days || {}, keys = [];
    for (var k in days) { if (days[k]) keys.push(k); }
    keys.sort();
    var best = 0, run = 0, prev = null;
    keys.forEach(function (k) {
      var t = Date.parse(k + 'T00:00:00Z');
      if (prev != null && t - prev === 864e5) run++; else run = 1;
      prev = t; if (run > best) best = run;
    });
    return best;
  }
  function bestMap() { var m = ls(BK, {}); return (m && typeof m === 'object') ? m : {}; }
  function setBest(id, ok, total) {
    if (!id || total < 10) return;
    var m = bestMap(), pct = Math.round(ok / total * 100), b = m[id];
    if (!b || pct > b.pct || (pct === b.pct && total > b.total)) { m[id] = { ok: ok, total: total, pct: pct, at: Date.now() }; lsSet(BK, m); }
  }
  function bestLine(id) {
    var b = bestMap()[id];
    if (!b) return '';
    return '<div class="note" style="margin-top:10px"><b>أفضل نتيجة ليك في المادة دي: ' + b.pct + '%</b><span>' + b.ok + ' من ' + b.total + ' سؤال.</span></div>';
  }
  function examLog() { var a = ls(EK, []); return (a && a.length) ? a : []; }
  function pushExam(o) { var a = examLog(); a.unshift(o); lsSet(EK, a.slice(0, 5)); }
  function knownMap() { var m = ls(KN, {}); return (m && typeof m === 'object') ? m : {}; }
  function knownCount(id) { var m = knownMap(), n = 0; for (var k in m) { if (m[k] && (!id || k.indexOf(id + ':') === 0)) n++; } return n; }
  function setKnown(k, v) { var m = knownMap(); if (v) m[k] = 1; else delete m[k]; lsSet(KN, m); }
  function minLabel(n) { n = Math.round(n); if (n <= 0) return '0'; if (n === 1) return 'دقيقة'; if (n === 2) return 'دقيقتين'; if (n <= 10) return n + ' دقايق'; return n + ' دقيقة'; }
  function fmtMin(sec) { if (!sec) return '0'; var m = Math.round(sec / 60); if (m < 1) return 'أقل من دقيقة'; return minLabel(m); }
  function badgeList() {
    var solved = statOf().all, wk = weekCount(), lg = longestStreak(), best = bestMap(), perfect = false;
    for (var k in best) { if (best[k] && best[k].pct === 100 && best[k].total >= 10) perfect = true; }
    examLog().forEach(function (x) { if (x && x.pct === 100 && x.total >= 10) perfect = true; });
    return [
      { id: 'q10', i: '①', t: 'أول 10 أسئلة', d: 'حل 10 أسئلة من الملازم', on: solved >= 10 },
      { id: 'q100', i: '②', t: 'مية سؤال', d: 'حل 100 سؤال', on: solved >= 100 },
      { id: 'q500', i: '③', t: 'نص البنك', d: 'حل 500 سؤال', on: solved >= 500 },
      { id: 's3', i: '④', t: '3 أيام ورا بعض', d: 'ذاكر 3 أيام متتالية', on: lg >= 3 },
      { id: 's7', i: '⑤', t: 'أسبوع كامل', d: '7 أيام متتالية مذاكرة', on: lg >= 7 },
      { id: 'perf', i: '⑥', t: 'نتيجة كاملة', d: '100% في اختبار من 10 أسئلة أو أكتر', on: perfect },
      { id: 'week', i: '⑦', t: 'تحدي الأسبوع', d: '70 سؤال في الأسبوع', on: wk >= 70 },
      { id: 't60', i: '⑧', t: 'ساعة مذاكرة', d: 'ساعة كاملة على الموقع', on: timeTotal() >= 3600 }
    ];
  }
  function absenceBanner() {
    var last = VISIT_PREV, gap = 0;
    if (last) { var t = typeof last === 'number' ? last : Date.parse(last); if (t) gap = Math.floor((Date.now() - t) / 864e5); }
    if (gap < 2) return '';
    return '<div class="card nudge"><div><b>وحشتنا — غبت ' + gap + ' يوم.</b>' +
      '<span>سلسلتك واقفة عند ' + streakOf() + ' يوم، وأسئلة النهارده مستنياك. 10 أسئلة وترجع تاني.</span></div>' +
      '<a class="btn solid" href="#/daily">ابدأ من هنا</a></div>';
  }
  function planCard() {
    var p = progress(), total = 0;
    SUBJECTS.forEach(function (s) { total += totalQ(s.id); });
    var solved = statOf().all, left = Math.max(0, total - solved);
    var d = daysLeft(), workDays = Math.max(1, d - 1);
    var target = left ? Math.max(1, Math.ceil(left / workDays)) : 0;
    var today = (p.days || {})[dayKey()] || 0;
    var pct = target ? Math.min(100, Math.round(today / target * 100)) : 100;
    var msg = left === 0
      ? 'حليت كل أسئلة البنك. راجع اللي غلطت فيه وبس، وخلّي المراجعة اليومية شغالة.'
      : (today >= target
        ? 'خلّصت هدف النهارده، عاش. بالمعدل ده هتخلّص كل الأسئلة قبل الامتحان.'
        : 'باقي ' + left + ' سؤال و' + d + ' يوم. لو حلّيت ' + target + ' كل يوم هتخلّص قبل الامتحان بيومين.');
    return '<section class="card plan2"><div class="streak-top"><b>خطتك النهارده</b><span class="num">' + today + ' من ' + target + '</span></div>' +
      '<div class="prog"><i style="width:' + pct + '%"></i></div>' +
      '<p class="streak-note">' + msg + '</p></section>';
  }
  function weekCard() {
    var wk = weekCount(), target = 70, pct = Math.min(100, Math.round(wk / target * 100));
    return '<section class="streak card"><div class="streak-top"><b>تحدي الأسبوع</b><span class="num">' + wk + ' من ' + target + '</span></div>' +
      '<div class="prog"><i style="width:' + pct + '%"></i></div>' +
      '<p class="streak-note">' + (wk >= target ? 'خلّصت التحدي، وشارة الأسبوع معاك.' : 'حل ' + (target - wk) + ' سؤال كمان قبل آخر الأسبوع وواخد الشارة.') + ' الأسبوع بيبدأ السبت.</p></section>';
  }
  function badgesCard() {
    var b = badgeList(), on = b.filter(function (x) { return x.on; }).length;
    return '<section class="streak card"><div class="streak-top"><b>الشارات</b><span class="num">' + on + ' من ' + b.length + '</span></div>' +
      '<div class="bgrid">' + b.map(function (x) {
        return '<span class="badge' + (x.on ? ' on' : '') + '" title="' + esc(x.d) + '"><i>' + x.i + '</i>' + esc(x.t) + '</span>';
      }).join('') + '</div>' +
      '<div class="plan-cta"><a class="btn line" href="#/badges">اعرض كل الشارات</a></div></section>';
  }
  function channelCard() {
    return '<a class="card chan" href="https://whatsapp.com/channel/0029VbEhKfSC1FuGln0kLL24" target="_blank" rel="noopener">' +
      '<span class="chan-i">✆</span><span class="chan-t"><b>قناة «مذاكرة سهلة» على واتساب</b>' +
      '<i>كل جديد في المراجعة والملخصات بينزل عليها الأول</i></span><span class="chan-b">اشترك</span></a>';
  }
  /* ===== تنبيه الغياب على الموبايل — نفس إعداد نظم (نفس المشروع ونفس مفاتيح الإرسال) ===== */
  var VAPID = 'BGQYqLwxF6Yilbe4cmVGzZ2xFXscs4xPNQwA8iHzQsWqcHOeq1QumC8w3T5UByJkpCW8Trant5SGLYAElK54Lpg';
  var PUSHKEY = 'qat.push.v1';
  function pushState() { return ls(PUSHKEY, null); }
  function pushSupported() { return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window); }
  function b64u(t) {
    var pad = '='.repeat((4 - t.length % 4) % 4), b = atob((t + pad).replace(/-/g, '+').replace(/_/g, '/')), o = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) o[i] = b.charCodeAt(i);
    return o;
  }
  function pushSave(sub, onlyLast) {
    return lbAuth().then(function (a) {
      var j = sub.toJSON(), k = j.keys || {}, f = { last: { integerValue: String(Date.now()) } };
      if (!onlyLast) { f.endpoint = { stringValue: j.endpoint }; f.p256dh = { stringValue: k.p256dh }; f.auth = { stringValue: k.auth }; }
      return fetch(FS + '/push/' + a.uid + (onlyLast ? '?updateMask.fieldPaths=last' : ''), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + a.tok },
        body: JSON.stringify({ fields: f })
      }).then(function (r) { if (!r.ok) throw new Error('save ' + r.status); return a.uid; });
    });
  }
  function pushOn() {
    if (!pushSupported()) return Promise.reject(new Error('unsupported'));
    return Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw new Error(perm);
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID) });
      });
    }).then(function (sub) { return pushSave(sub, false); }).then(function (uid) {
      lsSet(PUSHKEY, { on: 1, uid: uid, t: Date.now() });
    });
  }
  function pushOff() {
    var st = pushState();
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription();
    }).then(function (sub) { if (sub) return sub.unsubscribe(); }).catch(function () { }).then(function () {
      if (!st || !st.uid) return;
      return lbAuth().then(function (a) {
        return fetch(FS + '/push/' + st.uid, { method: 'DELETE', headers: { Authorization: 'Bearer ' + a.tok } });
      }).catch(function () { });
    }).then(function () { lsSet(PUSHKEY, null); });
  }
  function pushSync() {
    var st = pushState();
    if (!st || !st.on) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') { pushOff(); return; }
    if (Date.now() - (st.t || 0) < 36e5) return;
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
      if (!sub) { pushOff(); return; }
      return pushSave(sub, true).then(function () { lsSet(PUSHKEY, { on: 1, uid: st.uid, t: Date.now() }); });
    }).catch(function () { });
  }
  function remindersCard() {
    var st = pushState(), on = !!(st && st.on), ok = pushSupported();
    return '<section class="streak card"><div class="streak-top"><b>تذكير الغياب</b><span class="num">' + (on ? 'شغال' : 'مقفول') + '</span></div>' +
      '<p class="streak-note">هنبعتلك تنبيه واحد على موبايلك لو غبت يومين عن الموقع (ممكن يوصل بعد اليومين بكام ساعة)، عشان ترجع تكمل مذاكرتك.</p>' +
      (ok
        ? '<div class="plan-cta"><button class="btn ' + (on ? 'line' : 'solid') + '" id="pushBtn" type="button">' + (on ? 'وقّف التذكيرات' : 'فعّل التذكيرات') + '</button></div>'
        : '<p class="streak-note"><b>متصفحك مش بيدعم التنبيهات.</b> لو ضفت الموقع للشاشة الرئيسية على آيفون (iOS 16.4 وأحدث) هتشتغل.</p>') +
      '<p class="streak-note" style="opacity:.85">بنحفظ مفتاح التنبيه وتاريخ آخر زيارة بس، من غير اسم ولا بيانات تانية. بيتشال لما توقف التذكيرات.</p></section>';
  }
  function wirePush() {
    var b = $('#pushBtn');
    if (!b) return;
    b.addEventListener('click', function () {
      var st = pushState();
      b.disabled = true;
      if (st && st.on) { pushOff().then(function () { render(); }).catch(function () { b.disabled = false; }); return; }
      pushOn().then(function () { render(); }).catch(function (e) {
        b.disabled = false;
        if (String(e && e.message) === 'denied') alert('التنبيهات مقفولة من إعدادات المتصفح. افتح إعدادات الموقع وفعّل الإشعارات، وبعدها جرّب تاني.');
        else alert('مش راضي يفعّل التنبيهات دلوقتي. جرّب تاني، أو ثبّت الموقع كتطبيق الأول.');
      });
    });
  }


  /* ===== آراء الطلبة ===== */
  function loadReviews() {
    var q = encodeURIComponent('approved') ;
    var url = FS + ':runQuery';
    var body = { structuredQuery: { from: [{ collectionId: 'reviews' }], where: { fieldFilter: { field: { fieldPath: 'approved' }, op: 'EQUAL', value: { booleanValue: true } } }, limit: 60 } };
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('read'); return r.json(); })
      .then(function (rows) {
        var out = [];
        (rows || []).forEach(function (row) {
          var d = row.document && row.document.fields; if (!d) return;
          out.push({
            name: (d.name && d.name.stringValue) || 'طالب',
            rating: Number((d.rating && (d.rating.integerValue || d.rating.doubleValue)) || 5),
            comment: (d.comment && d.comment.stringValue) || '',
            ts: (d.ts && (d.ts.integerValue || d.ts.timestampValue)) || ''
          });
        });
        return out.reverse();
      });
  }
  function sendReview(o) {
    var body = { fields: {
      name: { stringValue: o.name }, rating: { integerValue: String(o.rating) },
      comment: { stringValue: o.comment }, approved: { booleanValue: true },
      ts: { integerValue: String(Date.now()) }
    } };
    return fetch(FS + '/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('send'); return true; });
  }
  function reviewsBlock(id) {
    return '<div class="sec-head"><h2>آراء الطلبة</h2><span id="rvCount-'+id+'"></span></div>' +
      '<div class="rev" id="rvList-'+id+'"><div class="rev-item"><span class="rev-body">بتحمّل…</span></div></div>' +
      '<div class="cta" style="margin-top:10px">' +
      '<button type="button" class="btn" data-open="'+id+'">اكتب رأيك</button>' +
      '<button type="button" class="btn line hidden" id="rvMore-'+id+'">اعرض كل الآراء</button></div>' +
      '<form class="form card hidden" id="rvForm-'+id+'" novalidate>' +
      '<div class="field"><label>اسمك</label><input name="name" maxlength="40" required></div>' +
      '<div class="field"><label>تقييمك</label><div class="rate" data-rate>' +
      [1,2,3,4,5].map(function(i){return '<button type="button" data-v="'+i+'">'+i+'</button>';}).join('') +
      '</div></div>' +
      '<div class="field"><label>رأيك في الملزمة أو الموقع</label><textarea name="comment" maxlength="500" required></textarea></div>' +
      '<button class="btn solid block" type="submit">ابعت الرأي</button>' +
      '<p class="disc">الآراء بتظهر بعد المراجعة. مفيش روابط ولا أرقام، والاسم بيظهر زي ما كتبته.</p>' +
      '</form>';
  }
  function wireReviews(id) {
    var list = $('#rvList-' + id), more = $('#rvMore-' + id), count = $('#rvCount-' + id);
    var open = $('[data-open="' + id + '"]'), form = $('#rvForm-' + id);
    if (!list) return;
    loadReviews().then(function (items) {
      count.textContent = items.length ? items.length + ' رأي' : '';
      if (!items.length) { list.innerHTML = '<div class="rev-item"><span class="rev-body">لسه مفيش آراء.</span></div>'; return; }
      var show = items.slice(0, 3);
      function paint(arr) {
        list.innerHTML = arr.map(function (r) {
          var d = r.ts ? new Date(Number(r.ts)) : null;
          var when = d ? d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }) : '';
          return '<div class="rev-item"><div class="rev-top"><b>' + esc(r.name) + '</b>' +
            '<span class="rev-stars">' + r.rating + '/5</span></div>' +
            '<div class="rev-body">' + esc(r.comment) + '</div>' +
            '<div class="rev-top" style="margin:6px 0 0"><span>' + esc(when) + '</span></div></div>';
        }).join('');
      }
      paint(show);
      if (items.length > 3) {
        more.classList.remove('hidden');
        more.addEventListener('click', function () { paint(items); more.classList.add('hidden'); });
      }
    }).catch(function () {
      list.innerHTML = '<div class="rev-item"><span class="rev-body">الآراء مش راضية تتحمّل دلوقتي.</span></div>';
    });

    if (open && form) {
      var rating = 5;
      $$('.rate button', form).forEach(function (b) {
        if (Number(b.dataset.v) === 5) b.classList.add('on');
        b.addEventListener('click', function () {
          rating = Number(b.dataset.v);
          $$('.rate button', form).forEach(function (x) { x.classList.toggle('on', Number(x.dataset.v) <= rating); });
        });
      });
      open.addEventListener('click', function () { form.classList.toggle('hidden'); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = form.name.value.trim(), comment = form.comment.value.trim();
        if (!name || !comment) return;
        if (/https?:\/\/|www\.|\d{8,}/i.test(name + ' ' + comment)) {
          alert('مفيش روابط ولا أرقام تليفون في الآراء.'); return;
        }
        var last = Number(localStorage.getItem('qat.rev.last') || 0);
        if (Date.now() - last < 864e5) { alert('بعته رأي قبل كده النهاردة. جرّب بكرة.'); return; }
        sendReview({ name: name, rating: rating, comment: comment }).then(function () {
          localStorage.setItem('qat.rev.last', String(Date.now()));
          form.reset(); form.classList.add('hidden');
          list.insertAdjacentHTML('afterbegin', '<div class="rev-item"><div class="rev-top"><b>' + esc(name) + '</b><span class="rev-stars">' + rating + '/5</span></div><div class="rev-body">' + esc(comment) + '</div><div class="rev-top" style="margin:6px 0 0"><span>شكرًا ليك! رأيك اتنشر وظهر للكل.</span></div></div>');
        }).catch(function () { alert('مش راضي يبعت دلوقتي. جرّب تاني.'); });
      });
    }
  }

  /* ===== الصفحات ===== */
  function homeView() {
    var d = daysLeft(), st = statOf(), sk = streakOf();
    var dstate = dailyState(), ndue = schedDue().length;
    var rows = SUBJECTS.map(function (s) {
      var n = totalQ(s.id);
      return '<a class="row" href="#/s/' + s.id + '">' +
        '<span class="n num">' + s.n + '</span>' +
        '<span class="t"><b>' + esc(s.name) + '</b><i class="lat">' + esc(s.en) + '</i></span>' +
        '<span class="m">' + (n ? n + ' سؤال' : s.pages + ' صفحة') + '</span>' +
        '<span class="arrow">←</span></a>';
    }).join('');

    var feats = [
      { href: '#/exam', ic: '⌛', t: 'وضع يوم الامتحان', s: 'خطة الساعات الأخيرة' },
      { href: '#/timed', ic: '✎', t: 'امتحان بالوقت', s: 'اختار العدد والزمن' },
      { href: '#/weak', ic: '◔', t: 'تحليل نقاط ضعفك', s: 'الأقل فين بالظبط' },
      { href: '#/stats', ic: '↺', t: 'إحصائيات المذاكرة', s: 'اللي حلته واللي غلطت فيه' },
      { href: '#/wrong', ic: '!', t: 'أخطائي', s: 'الأسئلة اللي غلطت فيها' },
      { href: '#/hard', ic: '★', t: 'الأسئلة الصعبة', s: 'اللي علّمته وراجع تاني' },
      { href: '#/board', ic: '⇪', t: 'ترتيب الدفعة', s: 'أعلى النتايج' },
      { href: '#/downloads', ic: '↓', t: 'تحميل الملخصات', s: 'ملازم المواد PDF' },
      { href: '#/search', ic: '⌕', t: 'بحث في الملخصات', s: 'كلمة في أي مادة' },
      { href: '#/dev', ic: '☺', t: 'عن المطوّر', s: 'مين ورا الموقع' },
      { href: '#/search', ic: '≡', t: 'بحث في كل المواد', s: 'من نفس الشاشة' },
      { href: '#/badges', ic: '✦', t: 'الشارات', s: 'اللي فتحته من مذاكرتك' }
    ];
    var grid = feats.map(function (f) {
      return '<a class="feat" href="' + f.href + '"><i>' + f.ic + '</i><span>' + f.t + '<small>' + f.s + '</small></span></a>';
    }).join('') + '<button class="feat" id="installBtn" type="button"><i>▣</i><span>ثبت كتطبيق<small>أيقونة على شاشتك</small></span></button>';

    return '<div class="shell">' +
      absenceBanner() +
      '<section class="hero"><div class="hero-main card glow">' +
      '<p class="eyebrow">فرع القطامية · شعبة المحاسبة والتجارة</p>' +
      '<h1>ملازم الترم الأول،<br><span class="thin">ومذاكرة على قدّ الامتحان.</span></h1>' +
      '<p class="lede">خمس مواد. كل مادة ليها صفحتها: الملزمة كاملة، والأسئلة اللي بتتصحّح لوحدها، والملاحظات، وآراء الطلبة.</p>' +
      (ls(RK, null) ? '<a class="resume" href="#/s/' + ls(RK, null) + '">كمّل من حيث وقفت: ' + esc((subject(ls(RK, null)) || { name: 'المادة' }).name) + ' ←</a>' : '') +
      '<div class="hero-cta"><a class="btn solid" href="#/daily">أسئلة اليوم</a><a class="btn line" href="#/timed">امتحان بالوقت</a></div>' +
      '<div class="searchbar hq"><input id="hq" type="search" inputmode="search" placeholder="ابحث في الملازم والأسئلة — مثلاً: العرف" aria-label="ابحث في كل المواد"></div>' +
      '</div><div class="count card"><div class="count-n num">' + d + '</div><div class="count-t"><b>أيام على أول امتحان</b><span>السبت 26 ديسمبر 2026</span></div></div></section>' +

      '<section class="streak card plan"><div class="streak-top"><b>المراجعة اليومية</b><span class="num">' + dstate.done + ' من ' + dstate.total + '</span></div>' +
      '<div class="prog"><i style="width:' + Math.round((dstate.done / dstate.total) * 100) + '%"></i></div>' +
      '<p class="streak-note">' + DAILY_N + ' أسئلة كل يوم من الملازم. اللي تغلط فيه بيرجع لك بعد يوم، وبعدها 3 أيام، وبعدها أسبوع' + (ndue ? ' · عندك ' + ndue + ' سؤال مستحق' : '') + '.</p>' +
      '<div class="plan-cta"><a class="btn solid" href="#/daily">' + (dstate.done >= dstate.total ? 'راجع تاني' : (dstate.done ? 'كمّل مراجعة النهارده' : 'ابدأ مراجعة النهارده')) + '</a></div></section>' +
      '<section class="streak card"><div class="streak-top"><b>سلسلة أيام</b><span class="num">' + sk + ' يوم متتالي</span></div>' +
      '<div class="dots">' + weekDots().map(function (x) { return '<span class="dot' + (x.on ? ' on' : '') + '">' + x.n + '</span>'; }).join('') + '</div>' +
      '<p class="streak-note">أطول سلسلة: ' + longestStreak() + ' يوم. حل سؤال واحد كل يوم، والسلسلة بتكبر لوحدها.</p></section>' +
      planCard() + weekCard() + badgesCard() +

      '<div class="sec-head"><h2>المواد</h2><span>5 مواد</span></div>' +
      '<div class="rows">' + rows + '</div>' +

      '<div class="sec-head"><h2>ذاكر</h2><span>' + (st.all ? st.ok + ' صح من ' + st.all : 'لسه ما بدأتش') + '</span></div>' +
      '<div class="grid">' + grid + '</div>' +
      channelCard() +
      remindersCard() +
      '<div class="note" style="margin-top:14px"><b>الأسئلة بتتجهز من الملزمة نفسها.</b>' +
      '<span>كل سؤال مكتوب معاه إجابته وسببه. مفيش سؤال من برّه الملزمة، والمواد اللي لسه بتتجمع مكتوب عليها كده.</span></div>' +
      '</div>';
  }

  function wireHome() {
    var hq = $('#hq');
    if (hq) {
      hq.addEventListener('keydown', function (e) { if (e.key === 'Enter') { location.hash = '#/search?q=' + encodeURIComponent(hq.value.trim()); } });
      hq.addEventListener('search', function () { location.hash = '#/search?q=' + encodeURIComponent(hq.value.trim()); });
    }
    wirePush();
    var ib = $('#installBtn');
    if (!ib) return;
    ib.addEventListener('click', function () {
      if (window.__deferredInstall) { window.__deferredInstall.prompt(); window.__deferredInstall = null; return; }
      location.hash = '#/install';
    });
  }

  /* ===== تبويب الشرح ===== */
  function tabsBar(s, active) {
    return '<div class="tabs subj-tabs">' +
      '<a class="tab' + (active === 'subj' ? ' on' : '') + '" href="#/s/' + s.id + '">المادة</a>' +
      '<a class="tab' + (active === 'explain' ? ' on' : '') + '" href="#/s/' + s.id + '/explain">شرح</a>' +
      '</div>';
  }

  function explainData(id) {
    var E = window.EXPLAIN;
    return (E && E[id]) ? E[id] : null;
  }

  function explainView(s) {
    var d = explainData(s.id);
    var head = '<div class="crumb"><a href="#/">كل المواد</a> / <a href="#/s/' + s.id + '">' + esc(s.name) + '</a> / شرح</div>';
    if (!d) {
      return '<div class="shell">' + head + tabsBar(s, 'explain') +
        '<div class="note"><b>شرح المادة لسه بيتجهز.</b><span>هينزل هنا أول ما يخلص.</span></div></div>';
    }
    var groups = d.groups || [], total = 0, n = 0;
    groups.forEach(function (g) { total += (g.secs || []).length; });
    var body = groups.map(function (g) {
      var secs = g.secs || [];
      return '<div class="sec-head"><h2>' + esc(g.g) + '</h2><span>' + secs.length + ' جزء</span></div>' +
        secs.map(function (x) {
          n++;
          var pts = (x.pts && x.pts.length)
            ? '<ul class="ex-pts">' + x.pts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '';
          var terms = (x.terms && x.terms.length)
            ? '<ul class="ex-terms">' + x.terms.map(function (t) {
                return '<li><b class="lat">' + esc(t.en) + '</b><span>' + esc(t.ar) + '</span></li>';
              }).join('') + '</ul>' : '';
          return '<article class="card ex">' +
            '<h3 class="ex-h"><span class="ex-n num">' + n + '</span><span>' + esc(x.h) + '</span></h3>' +
            (x.idea ? '<p class="ex-idea">' + esc(x.idea) + '</p>' : '') +
            pts + terms +
            (x.ex ? '<div class="ex-ex"><b>مثال من الملزمة</b><span>' + esc(x.ex) + '</span></div>' : '') +
            '</article>';
        }).join('');
    }).join('');

    return '<div class="shell">' + head + tabsBar(s, 'explain') +
      '<section class="subj card"><div class="subj-left">' +
      '<p class="eyebrow">شرح ' + esc(s.name) + ' · مادة ' + s.n + '</p>' +
      '<h1>شرح مبسّط من ملزمة الشعبة</h1>' +
      '<p class="lede">' + esc(d.intro || '') + '</p>' +
      '</div><div class="subj-right">' +
      '<div class="meta"><div><b class="num">' + total + '</b>جزء</div>' +
      '<div><b class="num">' + groups.length + '</b>أبواب</div>' +
      '<div><b class="num">' + s.pages + '</b>صفحة</div></div>' +
      '<div class="cta">' + (s.pdf ? '<a class="btn line" href="' + s.pdf + '" target="_blank" rel="noopener">افتح الملزمة</a>' : '') + '</div>' +
      '</div></section>' +
      (d.note ? '<div class="note" style="margin-top:12px"><b>ملاحظة على المصدر</b><span>' + esc(d.note) + '</span></div>' : '') +
      body +
      '</div>';
  }

  function subjectView(s) {
    var d = daysLeft(), b = bank(s.id);
    var topics = s.topics.length
      ? '<div class="rows">' + s.topics.map(function (t, i) {
          return '<div class="row"><span class="n num">' + (i + 1) + '</span><span class="t"><b>' + esc(t) + '</b></span></div>';
        }).join('') + '</div>' : '';
    var missingNote = s.missing
      ? '<div class="note" style="margin-top:10px"><b>ناقص من الملزمة: ' + s.missing + '.</b>' +
        '<span>الصفحات دي بتنزل هنا أول ما توصل.</span></div>' : '';
    var gaps = (s.gaps && s.gaps.length)
      ? '<div class="note" style="margin-top:10px"><b>اللي ناقص</b><ul>' + s.gaps.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></div>' : '';
    var notes = s.notes.length
      ? '<div class="sec-head"><h2>ملاحظات على الملزمة</h2><span>' + s.notes.length + '</span></div>' +
        s.notes.map(function (n) {
          return '<div class="note" style="margin-bottom:8px"><b>' + esc(n.h) + '</b><span>' + esc(n.b) + '</span></div>';
        }).join('') : '';

    var has = totalQ(s.id) > 0;
    var bankBlock = has
      ? '<div class="bank">' +
        '<a class="btn" href="#/s/' + s.id + '/quiz">اختبر نفسك<b>' + b.mcq.length + '</b></a>' +
        '<a class="btn" href="#/s/' + s.id + '/tf">صح وخطأ<b>' + b.tf.length + '</b></a>' +
        '<a class="btn" href="#/s/' + s.id + '/cards">بطاقات<b>' + b.defs.length + '</b></a>' +
        '<a class="btn" href="#/s/' + s.id + '/review">المراجعات<b>' + b.essays.length + '</b></a>' +
        '<a class="btn" href="#/s/' + s.id + '/mixed">اختبار مختلط<b>' + (b.mcq.length + b.tf.length) + '</b></a>' +
        '<a class="btn" href="#/timed">امتحان بالوقت<b>بالاختيار</b></a>' +
        '</div>'
      : '<div class="note"><b>أسئلة المادة لسه بتتجهز.</b><span>بتنزل هنا أول ما تخلص، من صفحات الملزمة نفسها وبإجاباتها.</span></div>';
    bankBlock += bestLine(s.id);

    return '<div class="shell">' +
      '<div class="crumb"><a href="#/">كل المواد</a> / ' + esc(s.name) + '</div>' +
      tabsBar(s, 'subj') +
      '<section class="subj card"><div class="subj-left">' +
      '<p class="eyebrow">مادة ' + s.n + ' · شعبة المحاسبة</p>' +
      '<h1>' + esc(s.name) + '</h1>' +
      '<p class="lede">الملزمة كاملة على الموقع بنفس ترتيب صفحاتها، والأسئلة اللي بتتصحّح لوحدها، وأي ملاحظة عليها مكتوبة تحت.</p>' +
      '</div><div class="subj-right">' +
      '<div class="meta"><div><b class="num">' + s.pages + '</b>صفحة</div>' +
      '<div><b class="num">' + (totalQ(s.id) || '—') + '</b>سؤال</div>' +
      '<div><b class="num">' + d + '</b>يوم</div></div>' +
      '<div class="cta">' +
      (s.pdf ? '<a class="btn solid" href="' + s.pdf + '" target="_blank" rel="noopener">افتح الملزمة</a>' +
        '<a class="btn line" href="' + s.pdf + '" download>حمّل PDF</a>' : '') +
      '</div></div></section>' +
      '<div class="sec-head"><h2>ذاكر المادة</h2><span>' + (has ? 'من الملزمة' : 'لسه مش متاح') + '</span></div>' +
      bankBlock +
      '<div class="sec-head"><h2>اللي في الملزمة</h2><span>من الصفحات</span></div>' +
      topics + missingNote + gaps + notes +
      reviewsBlock(s.id) +
      '</div>';
  }

  /* ===== محرك الأسئلة ===== */
  var RUN = null;

  function allItems(onlyId) {
    var items = [];
    SUBJECTS.forEach(function (sub) {
      if (onlyId && sub.id !== onlyId) return;
      var bb = bank(sub.id);
      bb.mcq.forEach(function (q, i) { items.push({ type: 'mcq', key: sub.id + ':m' + i, q: q, sub: sub }); });
      bb.tf.forEach(function (q, i) { items.push({ type: 'tf', key: sub.id + ':t' + i, q: q, sub: sub }); });
    });
    return items;
  }
  function startQuiz(id, kind) {
    var s = subject(id), b = bank(id);
    var items = [];
    if (kind === 'quiz') {
      items = b.mcq.map(function (q, i) { return { type: 'mcq', key: id + ':m' + i, q: q }; });
    } else if (kind === 'tf') {
      items = b.tf.map(function (q, i) { return { type: 'tf', key: id + ':t' + i, q: q }; });
    } else if (kind === 'quickone') {
      items = shuffle(allItems(id)).slice(0, 10);
    } else if (kind === 'mixed') {
      items = shuffle(b.mcq.map(function (q, i) { return { type: 'mcq', key: id + ':m' + i, q: q }; }).concat(b.tf.map(function (q, i) { return { type: 'tf', key: id + ':t' + i, q: q }; })));
    } else if (kind === 'cards') {
      items = b.defs.map(function (q, i) { return { type: 'def', key: id + ':d' + i, q: q }; });
    } else if (kind === 'review') {
      items = b.essays.map(function (q, i) { return { type: 'essay', key: id + ':e' + i, q: q }; });
    } else if (kind === 'quick') {
      items = shuffle(allItems(null)).slice(0, 10);
    } else if (kind === 'mock') {
      items = shuffle(allItems(id)).slice(0, 20);
    } else if (kind === 'daily') {
      items = dailySet();
    } else if (kind === 'wrong') {
      var p = progress();
      SUBJECTS.forEach(function (sub) {
        var bb = bank(sub.id);
        bb.mcq.forEach(function (q, i) { if (p[sub.id + ':m' + i] === 0) items.push({ type: 'mcq', key: sub.id + ':m' + i, q: q, sub: sub }); });
        bb.tf.forEach(function (q, i) { if (p[sub.id + ':t' + i] === 0) items.push({ type: 'tf', key: sub.id + ':t' + i, q: q, sub: sub }); });
      });
      if (!items.length) items = [];
    } else if (kind === 'starred') {
      items = starredItems(id);
    }
    var title = s ? s.name : (kind === 'wrong' ? 'أخطائي' : (kind === 'mock' ? 'امتحان شامل' : (kind === 'daily' ? 'المراجعة اليومية' : 'مراجعة سريعة')));
    RUN = { id: id, kind: kind, items: items, i: 0, ok: 0, done: false, title: title, started: Date.now() };
    if (kind === 'mock') RUN.deadline = Date.now() + 30 * 60000;
    if (kind === 'starred') RUN.title = 'الأسئلة الصعبة' + (s ? ' — ' + s.name : '');
    if (kind === 'mixed' && s) RUN.title = 'اختبار مختلط — ' + s.name;
    render();
  }

  function quizView() {
    if (!RUN) { location.hash = '#/'; return ''; }
    var r = RUN;
    if (!r.items.length) {
      var empty = r.kind === 'wrong'
        ? '<p>مفيش أخطاء لحد دلوقتي.</p><p class="lede" style="margin-top:-4px">أي سؤال تغلط فيه بيتجمع هنا، وتقدر تراجعه في أي وقت.</p>'
        : (r.kind === 'daily'
          ? '<p>المراجعة اليومية لسه بتتجهز.</p><p class="lede" style="margin-top:-4px">افتح الصفحة تاني بعد لحظة.</p>'
          : (r.kind === 'starred'
            ? '<p>مفيش أسئلة معلّمة في ' + (subject(r.id) ? esc(subject(r.id).name) : 'المادة دي') + ' لسه.</p><p class="lede" style="margin-top:-4px">في أي سؤال بعد ما تجاوبه، دوس على «علّمه صعب» وهتلاقيه هنا.</p>'
            : '<p>مفيش أسئلة هنا لسه. الأسئلة بتنزل مادة مادة.</p>'));
      var back = (r.kind === 'starred' && subject(r.id)) ? '#/s/' + r.id : '#/';
      return '<div class="shell quiz"><div class="card qcard result"><div class="big">✓</div>' + empty +
        '<div class="cta" style="max-width:280px;margin:14px auto 0"><a class="btn solid" href="' + back + '">' + ((r.kind === 'starred' && subject(r.id)) ? 'ارجع للمادة' : 'ارجع للرئيسية') + '</a></div></div></div>';
    }
    if (r.i >= r.items.length) {
      if (r.exam) return examResultView(r);
      var pct = Math.round((r.ok / r.items.length) * 100);
      var used = r.started ? Math.max(1, Math.round((Date.now() - r.started) / 60000)) : 0;
      setTimeout(function () { lbSubmitRun(r); }, 40);
      return '<div class="shell quiz"><div class="card qcard result"><div class="big num">' + r.ok + '/' + r.items.length + '</div>' +
        '<p>' + (pct >= 70 ? 'تمام، كده المادة داخلة دماغك.' : 'لسه محتاج مرور تاني على الملزمة.') + '</p>' +
        (r.kind === 'mock' ? '<p class="lede" style="margin-top:-4px">الوقت: ' + used + ' دقيقة من 30.</p>' : '') +
        (r.kind === 'daily' ? '<p class="lede" style="margin-top:-4px">المراجعة بتتغير كل يوم. اللي غلطت فيه هيرجع لك بكرة، وبعدها 3 أيام، وبعدها أسبوع.</p>' : '') +
        '<div class="cta" style="max-width:280px;margin:14px auto 0">' +
        '<button class="btn solid" data-again="1">' + (r.kind === 'daily' ? 'راجع تاني' : 'جرّب تاني') + '</button>' +
        '<a class="btn line" href="' + (subject(r.id) ? '#/s/' + r.id : '#/') + '">' + (subject(r.id) ? 'ارجع للمادة' : 'ارجع للرئيسية') + '</a>' +
        (r.items.length >= 10 ? '<a class="btn line" href="#/board">ترتيب الدفعة</a>' : '') + '</div></div></div>';
    }
    var it = r.items[r.i], q = it.q, inner = '';
    if (it.type === 'mcq') {
      inner = '<p class="qtext" dir="auto">' + esc(q.q) + '</p>' +
        q.opts.map(function (o, i) {
          var cls = 'opt';
          if (r.answered) { if (i === q.a) cls += ' ok'; else if (i === r.pick) cls += ' bad'; }
          return '<button class="' + cls + '" dir="auto" data-opt="' + i + '">' + esc(o) + '</button>';
        }).join('');
    } else if (it.type === 'tf') {
      var tfc = function (v) {
        var cls = 'opt';
        if (r.answered) { if (v === q.a) cls += ' ok'; else if (r.pick === v) cls += ' bad'; }
        return '<button class="' + cls + '" data-tf="' + (v ? 1 : 0) + '">' + (v ? 'صح' : 'خطأ') + '</button>';
      };
      inner = '<p class="qtext" dir="auto">' + esc(q.s) + '</p>' + tfc(true) + tfc(false);
    } else if (it.type === 'def') {
      inner = '<div class="flash"><span class="side">' + (r.answered ? 'الإجابة' : 'البطاقة') + '</span>' +
        '<span class="txt" dir="auto">' + esc(q.q) + '</span>' +
        (r.answered ? '<span class="ans" dir="auto">' + esc(q.a) + '</span>' : '<button class="btn solid" data-flip="1">اقلب البطاقة</button>') + '</div>';
    } else if (it.type === 'essay') {
      inner = '<div class="flash"><span class="side">سؤال مقالي</span><span class="txt" dir="auto">' + esc(q.q) + '</span>' +
        (r.answered ? '<span class="ans" dir="auto">' + esc(q.a) + '</span>' : '<button class="btn solid" data-flip="1">شوف الإجابة</button>') + '</div>';
    }
    var why = (r.answered && q.why) ? '<div class="why" dir="auto"><b>ليه:</b> ' + esc(q.why) + '</div>' : '';
    var foot = r.answered
      ? (r.kind === 'cards'
        ? '<div class="qfoot kn"><button class="btn line" type="button" data-kn="0">لسه محتاج أراجعها</button><button class="btn solid" type="button" data-kn="1">عرفتها ✓</button></div>'
        : '<div class="qfoot"><button class="btn solid" data-next="1">' + (r.i + 1 >= r.items.length ? 'خلص' : 'اللي بعده') + '</button></div>')
      : '';
    var qhead = (it.sub || it.due)
      ? '<div class="qhead">' + (it.sub ? '<span class="qsub">' + esc(it.sub.name) + '</span>' : '') + (it.due ? '<span class="qchip">مراجعة</span>' : '') + '</div>'
      : '';
    var st = isStar(it.key);
    var starRow = '<div class="starrow"><button class="starbtn' + (st ? ' on' : '') + '" type="button" data-star="' + esc(it.key) + '" aria-pressed="' + (st ? 'true' : 'false') + '">' + (st ? '★ معلّم صعب — شيله' : '☆ علّمه صعب') + '</button></div>';
    return '<div class="shell quiz">' +
      '<div class="qbar"><span>' + esc(r.title) + '</span><span class="qmeta">' +
        (r.kind === 'cards' ? '<span class="qchip">عرفت ' + knownCount(r.id) + ' من ' + r.items.length + '</span>' : '') +
        (r.deadline ? '<span class="timer num" id="qTimer">' + Math.floor(Math.round((r.deadline - Date.now()) / 1000) / 60) + ':' + ('0' + (Math.round((r.deadline - Date.now()) / 1000) % 60)).slice(-2) + '</span>' : '') +
        '<span class="num">' + 'سؤال ' + (r.i + 1) + ' من ' + r.items.length + '</span></span></div>' +
      '<div class="prog"><i style="width:' + Math.round((r.i / r.items.length) * 100) + '%"></i></div>' +
      '<div class="card qcard">' + qhead + inner + why + starRow + foot + '</div>' +
      '<div class="qfoot">' + (r.exam ? '<button class="btn line" type="button" data-finish="1">سلّم الامتحان</button>' : '') +
      '<a class="btn line" href="' + (subject(r.id) ? '#/s/' + r.id : '#/') + '">خروج</a></div>' +
      '</div>';
  }

  function wireQuiz() {
    if (!RUN) return;
    var it = RUN.items[RUN.i]; if (!it) return;
    $$('[data-opt]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (RUN.answered) return;
        var pick = Number(b.dataset.opt), right = pick === it.q.a;
        if (RUN.exam) {
          RUN.picks = RUN.picks || []; RUN.picks.push({ it: it, pick: pick, right: right });
          if (right) RUN.ok++; mark(it.key, right);
          RUN.i++; RUN.answered = false; RUN.pick = null; render(); return;
        }
        RUN.pick = pick;
        RUN.answered = true; if (right) RUN.ok++;
        mark(it.key, right); render();
      });
    });
    $$('[data-tf]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (RUN.answered) return;
        var pick = b.dataset.tf === '1', right = pick === it.q.a;
        if (RUN.exam) {
          RUN.picks = RUN.picks || []; RUN.picks.push({ it: it, pick: pick, right: right });
          if (right) RUN.ok++; mark(it.key, right);
          RUN.i++; RUN.answered = false; RUN.pick = null; render(); return;
        }
        RUN.pick = pick;
        RUN.answered = true; if (right) RUN.ok++;
        mark(it.key, right); render();
      });
    });
    $$('[data-flip]').forEach(function (b) { b.addEventListener('click', function () { RUN.answered = true; render(); }); });
    $$('[data-star]').forEach(function (b) {
      b.addEventListener('click', function () { toggleStar(b.dataset.star); render(); });
    });
    $$('[data-finish]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('تسلّم الامتحان وتشوف نتيجتك؟')) return;
        RUN.i = RUN.items.length; render();
      });
    });
    $$('[data-kn]').forEach(function (b) {
      b.addEventListener('click', function () {
        setKnown(it.key, b.dataset.kn === '1');
        RUN.i++; RUN.answered = false; RUN.pick = null; render();
      });
    });
    $$('[data-next]').forEach(function (b) {
      b.addEventListener('click', function () { RUN.i++; RUN.answered = false; RUN.pick = null; render(); });
    });
    var again = $('[data-again]');
    if (again) again.addEventListener('click', function () { if (RUN && RUN.kind === 'timed') { startTimed(); return; } startQuiz(RUN.id, RUN.kind); });
    if (RUN && RUN.deadline) {
      var tick = function () {
        if (!RUN || !RUN.deadline) { clearInterval(TID); return; }
        var el = $('#qTimer'); if (!el) return;
        var left = Math.max(0, Math.round((RUN.deadline - Date.now()) / 1000));
        el.textContent = Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
        if (left <= 0) { clearInterval(TID); RUN.i = RUN.items.length; render(); }
      };
      clearInterval(TID);
      TID = setInterval(tick, 500);
      tick();
    } else { clearInterval(TID); }
  }

  function statsView() {
    var st = statOf();
    var days = timeDays(7).reverse();
    var max = 60;
    days.forEach(function (x) { if (x.sec > max) max = x.sec; });
    var names = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
    var chart = days.map(function (x) {
      var h = Math.max(2, Math.round(x.sec / max * 100));
      return '<div class="cb' + (x.sec ? ' on' : '') + '"><i style="height:' + h + '%"></i><small>' + names[x.d.getDay()] + '</small></div>';
    }).join('');
    var wq = weekCount();
    var activeDays = 0, sumSec = 0;
    timeDays(7).forEach(function (x) { if (x.sec) { activeDays++; sumSec += x.sec; } });
    var per = SUBJECTS.map(function (s) {
      var n = totalQ(s.id), sub = subjStat(s.id);
      return '<a class="row" href="#/s/' + s.id + '"><span class="n num">' + s.n + '</span>' +
        '<span class="t"><b>' + esc(s.name) + '</b><i>' + (n ? n + ' سؤال · ' + (sub.pct === null ? 'لسه ما بدأتش' : sub.pct + '% صح') : 'لسه مش متاح') + '</i></span>' +
        '<span class="m">' + (n ? sub.all + ' محلول' : '—') + '</span><span class="arrow">←</span></a>';
    }).join('');
    return '<div class="shell">' + crumb('إحصائيات المذاكرة') + '<h1>إحصائيات المذاكرة</h1>' +
      '<p class="lede">بنحسب الوقت اللي بتقضيه فعلاً بتذاكر في الموقع (والصفحة مفتوحة وبتتفاعل معاها).</p>' +
      '<div class="stats" style="margin:14px 0">' +
      '<div class="stat card"><b class="num">' + fmtMin(timeToday()) + '</b><span>النهارده</span></div>' +
      '<div class="stat card"><b class="num">' + fmtMin(timeDays(7).reduce(function (a, x) { return a + x.sec; }, 0)) + '</b><span>آخر 7 أيام</span></div>' +
      '<div class="stat card"><b class="num">' + wq + '</b><span>سؤال الأسبوع ده</span></div>' +
      '<div class="stat card"><b class="num">' + (activeDays ? fmtMin(Math.round(sumSec / activeDays)) : '0') + '</b><span>متوسط اليوم</span></div>' +
      '</div>' +
      '<div class="sec-head"><h2>مذاكرتك في آخر 7 أيام</h2><span>بالدقيقة</span></div>' +
      '<div class="card chart">' + chart + '</div>' +
      '<div class="stats" style="margin:14px 0">' +
      '<div class="stat card"><b class="num">' + st.all + '</b><span>سؤال حلته</span></div>' +
      '<div class="stat card"><b class="num">' + st.ok + '</b><span>إجابة صح</span></div>' +
      '<div class="stat card"><b class="num">' + st.bad + '</b><span>إجابة غلط</span></div>' +
      '<div class="stat card"><b class="num">' + (st.all ? Math.round(st.ok / st.all * 100) : 0) + '%</b><span>نسبة الإجابات الصح</span></div>' +
      '</div>' +
      '<div class="sec-head"><h2>المواد</h2><span></span></div><div class="rows">' + per + '</div>' +
      '<p class="lede" style="margin-top:14px">الحساب بدأ من أول زيارة، فالأيام اللي قبله مش متسجلة. البيانات على جهازك بس.</p></div>';
  }

  /* ===== وضع يوم الامتحان ===== */
  function examView() {
    var d = daysLeft();
    var ck = ls(CK, {}) || {};
    var items = [['id', 'الكارنيه ورقم الجلوس'], ['pen', 'أقلام وأدوات احتياطي'], ['place', 'مكان اللجنة وميعاد الامتحان'], ['water', 'مياه وأكل خفيف'], ['sleep', 'نوم كفاية الليلة']];
    var rows = SUBJECTS.map(function (s) {
      var n = totalQ(s.id), b = bank(s.id);
      return '<div class="card exrow"><b>' + esc(s.name) + '</b><div class="cta">' +
        (b.defs.length ? '<a class="btn line" href="#/s/' + s.id + '/cards">فلاش كارد</a>' : '') +
        '<a class="btn line" href="pdf/summary-' + s.id + '.pdf" download>ملخص للطباعة</a>' +
        (n ? '<a class="btn solid" href="#/s/' + s.id + '/quickone">اختبار سريع</a>' : '') +
        '</div></div>';
    }).join('');
    var checklist = items.map(function (x) {
      return '<label class="chk"><input type="checkbox" data-chk="' + x[0] + '"' + (ck[x[0]] ? ' checked' : '') + '><span>' + x[1] + '</span></label>';
    }).join('');
    return '<div class="shell">' + crumb('وضع يوم الامتحان') +
      '<h1>وضع يوم الامتحان</h1>' +
      '<div class="card exam-head"><div class="count-n num">' + d + '</div><div class="count-t"><b>أيام على أول امتحان</b><span>السبت 26 ديسمبر 2026</span></div></div>' +
      '<p class="lede" style="margin-top:10px">' + (d > 0 ? 'باقي ' + d + ' يوم. راجع بسرعة وبهدوء: التعريفات وأخطائك بس.' : 'النهارده الامتحان. اقرا التعريفات، بص على أخطائك، وادخل بهدوء.') + '</p>' +
      '<div class="cta" style="margin:14px 0"><a class="btn solid" href="#/daily">أسئلة اليوم</a><a class="btn line" href="#/wrong">أخطائي</a><a class="btn line" href="#/hard">الأسئلة الصعبة</a></div>' +
      '<div class="sec-head"><h2>المواد</h2><span>واحدة واحدة</span></div>' + rows +
      '<div class="sec-head"><h2>قبل ما تخرج</h2><span>علّم اللي خلصته</span></div>' +
      '<div class="card checklist">' + checklist + '</div>' +
      '<div class="note" style="margin-top:14px"><b>في يوم الامتحان.</b><span>اقرا صفحة صفحة، وبعد كل جزء حل خمس أسئلة بس. متفتحش المادة كلها مرة واحدة.</span></div></div>';
  }

  /* ===== امتحان تجريبي ===== */
  function mockPicker() {
    var rows = SUBJECTS.map(function (s) {
      var b = bank(s.id), n = b.mcq.length + b.tf.length;
      return n
        ? '<a class="row" href="#/mock/' + s.id + '"><span class="n num">' + s.n + '</span><span class="t"><b>' + esc(s.name) + '</b><i>20 سؤال في 30 دقيقة</i></span><span class="m">' + n + ' سؤال</span><span class="arrow">←</span></a>'
        : '<span class="row off"><span class="n num">' + s.n + '</span><span class="t"><b>' + esc(s.name) + '</b><i>لسه مش متاح</i></span><span class="m">—</span></span>';
    }).join('');
    return '<div class="shell">' + crumb('امتحان تجريبي') +
      '<h1>امتحان تجريبي</h1><p class="lede">20 سؤال من أسئلة الملزمة، 30 دقيقة، والتصحيح في الآخر.</p>' +
      '<div class="rows" style="margin-top:14px"><a class="row" href="#/mock/all"><span class="n">★</span><span class="t"><b>امتحان شامل</b><i>من كل المواد الجاهزة</i></span><span class="m">20 سؤال</span><span class="arrow">←</span></a>' + rows + '</div></div>';
  }

  /* ===== تحليل نقاط الضعف ===== */
  function subjStat(id) {
    var p = progress(), ok = 0, bad = 0, pre = id + ':';
    for (var k in p) { if (k.indexOf(pre) !== 0) continue; if (p[k]) ok++; else bad++; }
    return { ok: ok, bad: bad, all: ok + bad, pct: (ok + bad) ? Math.round(ok / (ok + bad) * 100) : null };
  }
  function weakView() {
    var solved = statOf().all;
    var list = SUBJECTS.map(function (s) { return { s: s, st: subjStat(s.id) }; })
      .filter(function (x) { return x.st.all > 0; })
      .sort(function (a, b) { return a.st.pct - b.st.pct; });
    var blocks = [];
    SUBJECTS.forEach(function (s) { blockStats(s.id).forEach(function (b) { if (b.all >= 3) blocks.push(b); }); });
    blocks.sort(function (a, b) { return a.pct - b.pct; });
    var worst = blocks.slice(0, 3);
    var head = '<div class="shell">' + crumb('تحليل نقاط ضعفك') + '<h1>تحليل نقاط ضعفك</h1>' +
      '<p class="lede">بنحلل إجاباتك على جهازك بس: مستواك في كل مادة، وأضعف 3 مجموعات أسئلة حليتها. الأسئلة متقسمة مجموعات كل 25 سؤال بالترتيب اللي في الملزمة.</p>';
    if (!solved) {
      return head + '<div class="note" style="margin-top:14px"><b>لسه مفيش بيانات.</b><span>حل 10 أسئلة على الأقل عشان نبدأ نحلل، وبعدها الشاشة دي بتوريك الأقل فين بالظبط.</span></div>' +
        '<div class="cta" style="margin-top:14px"><a class="btn solid" href="#/daily">ابدأ 10 أسئلة</a><a class="btn line" href="#/timed">امتحان بالوقت</a></div></div>';
    }
    var rows = list.map(function (x) {
      var cls = x.st.pct >= 70 ? 'ok' : (x.st.pct >= 40 ? 'mid' : 'bad');
      return '<a class="wrow" href="#/s/' + x.s.id + '/quiz"><span class="wt"><b>' + esc(x.s.name) + '</b><i class="num">' + x.st.ok + ' صح · ' + x.st.bad + ' غلط</i></span>' +
        '<span class="bar"><i class="' + cls + '" style="width:' + x.st.pct + '%"></i></span><span class="num wp">' + x.st.pct + '%</span></a>';
    }).join('');
    var wrows = worst.map(function (b) {
      var cls = b.pct >= 70 ? 'ok' : (b.pct >= 40 ? 'mid' : 'bad');
      return '<a class="wrow" href="#/block/' + b.id + '/' + b.n + '"><span class="wt"><b>' + esc(subject(b.id).name) + ' · أسئلة من ' + b.from + ' لـ ' + b.to + '</b><i class="num">' + b.ok + ' صح · ' + b.bad + ' غلط</i></span>' +
        '<span class="bar"><i class="' + cls + '" style="width:' + b.pct + '%"></i></span><span class="num wp">' + b.pct + '%</span></a>';
    }).join('');
    return head +
      '<div class="sec-head"><h2>أضعف 3 مجموعات</h2><span>راجعهم الأول</span></div>' +
      (worst.length ? '<div class="wrows">' + wrows + '</div>' : '<div class="note"><b>محتاج تحل 3 أسئلة على الأقل في مجموعة.</b><span>حل شوية أسئلة أكتر وبعدها المجموعات بتظهر هنا.</span></div>') +
      '<div class="sec-head"><h2>مستواك في كل مادة</h2><span>' + list.length + ' مواد</span></div>' +
      '<div class="wrows">' + rows + '</div>' +
      '<div class="cta" style="margin-top:16px"><a class="btn solid" href="#/wrong">حل اللي غلطت فيه</a><a class="btn line" href="#/daily">أسئلة اليوم</a></div>' +
      '<p class="lede" style="margin-top:14px">الحساب بيعتمد على آخر إجابة لكل سؤال، والبيانات على جهازك.</p></div>';
  }

  /* ===== تحميل الملخصات ===== */
  var SUM_PAGES = { acc: 14, law: 14, eco: 7, mg: 11, en: 12 };
  function sumRow(s) {
    return '<a class="row" href="pdf/summary-' + s.id + '.pdf" download><span class="n num">' + s.n + '</span>' +
      '<span class="t"><b>ملخص ' + esc(s.name) + '</b><i class="lat">PDF · ' + SUM_PAGES[s.id] + ' صفحة</i></span>' +
      '<span class="m">تحميل</span><span class="arrow">↓</span></a>';
  }
  function downloadsView() {
    var rows = SUBJECTS.map(function (s) {
      return '<a class="row" href="' + s.pdf + '" download><span class="n num">' + s.n + '</span>' +
        '<span class="t"><b>' + esc(s.name) + '</b><i class="lat">PDF · ' + s.pages + ' صفحة</i></span>' +
        '<span class="m">تحميل</span><span class="arrow">↓</span></a>';
    }).join('');
    return '<div class="shell">' + crumb('تحميل الملخصات') + '<h1>تحميل الملخصات</h1>' +
      '<p class="lede">نفس الملزمة اللي في صفحة كل مادة، بس PDF بينزل على جهازك.</p>' +
      '<div class="rows" style="margin-top:14px">' + rows + '</div>' +
      '<div class="note" style="margin-top:14px"><b>الملازم زي ما وصلت.</b><span>الصفحات الناقصة مكتوبة في صفحة كل مادة، ومش بنكمّلها من عندنا.</span></div>' +
      '<div class="sec-head" style="margin-top:24px"><h2>ملخصات مكتوبة</h2><span>من الملزمة</span></div>' +
      '<p class="lede">ملخص لكل مادة بالعربي المصري: المهم بس، بأسلوب يفهّم مش يحفّظ، وورا كل جزء أسئلة تظبط بيه فهمك.</p>' +
      '<div class="rows" style="margin-top:12px">' + SUBJECTS.map(sumRow).join('') + '</div>' +
      '<div class="note" style="margin-top:14px"><b>الملخص مش بديل عن الملزمة.</b><span>مكتوب من نفس الملزمة، وكل حاجة ناقصة فيها مذكورة في صفحة المادة.</span></div></div>';
  }

  /* ===== عن المطوّر ===== */
  function devView() {
    var rows = [
      { n: '١', t: 'الملزمة كاملة', i: 'كل مادة بصفحاتها وبالترتيب، مرفوعة PDF ومتاحة تحميلها' },
      { n: '٢', t: 'أسئلة من الملزمة نفسها', i: 'كل سؤال مكتوب معاه إجابته وسببه، ومفيش سؤال من برّه المنهج' },
      { n: '٣', t: 'تصحيح فوري', i: 'اختبر نفسك، صح وخطأ، بطاقات، وأسئلة مقالية بإجاباتها' },
      { n: '٤', t: 'مراجعة على قد الوقت', i: 'مراجعة يومية، امتحان تجريبي بالوقت، وتحليل لنقاط ضعفك' },
      { n: '٥', t: 'ملخصات وأسئلة إضافية', i: 'ملخص مكتوب لكل مادة، وبنك أسئلة أكبر من اللي في الملزمة' }
    ].map(function (r) {
      return '<div class="row"><span class="n num">' + r.n + '</span><span class="t"><b>' + r.t + '</b><i>' + r.i + '</i></span></div>';
    }).join('');
    return '<div class="shell">' + crumb('عن المطوّر') +
      '<section class="subj card" style="margin-top:6px"><div class="subj-left">' +
      '<p class="eyebrow">اللي ورا الموقع</p><h1>عن المطوّر</h1>' +
      '<p class="lede">أنا يوسف أحمد، طالب في المعهد العالي للدراسات المتطورة — شعبة المحاسبة، فرع القطامية، الفرقة الأولى. عملت الموقع ده عشان زمايلي في الشعبة يلاقوا الملزمة والأسئلة في مكان واحد، من غير ما يلفّوا على جروبات الواتساب كل مرة.</p>' +
      '</div></section>' +
      '<div class="sec-head"><h2>الموقع ده بيعمل إيه</h2><span>باختصار</span></div>' +
      '<div class="rows">' + rows + '</div>' +
      '<div class="note" style="margin-top:14px"><b>الموقع طلابي مستقل.</b><span>مش تابع لإدارة المعهد، ومفيش أي صلة رسمية بينه وبين المعهد. المحتوى معمول بمجهود شخصي لخدمة الشعبة.</span></div>' +
      '<div class="note" style="margin-top:10px"><b>لو لقيت غلطة أو صفحة ناقصة</b><span>كلّمني على واتساب <bdi class="lat">01067121687</bdi> وأنا بصلّحها. أي ملاحظة على سؤال أو إجابة بتوصلني وبتراجع.</span></div>' +
      '<p class="lede" style="margin-top:18px">الموقع مجاني وبيفضل مجاني، وعملته لوحدي في وقت فراغي. لو عرفت حد محتاجه، ابعتهوله.</p>' +
      '<div class="cta" style="margin-top:16px"><a class="btn line" href="#/">ارجع للرئيسية</a></div></div>';
  }

  /* ===== بحث ===== */
  var SQ = '', SEARCH_CACHE = null;
  function searchIndex() {
    if (SEARCH_CACHE) return SEARCH_CACHE;
    var idx = [];
    SUBJECTS.forEach(function (s) {
      (s.topics || []).forEach(function (t) { idx.push({ s: s, kind: 'الملزمة', text: t, href: '#/s/' + s.id }); });
      var b = bank(s.id);
      b.defs.forEach(function (q) { idx.push({ s: s, kind: 'بطاقة', text: q.q + ' — ' + q.a, href: '#/s/' + s.id + '/cards' }); });
      b.mcq.forEach(function (q) { idx.push({ s: s, kind: 'سؤال', text: q.q, href: '#/s/' + s.id + '/quiz' }); });
      b.tf.forEach(function (q) { idx.push({ s: s, kind: 'صح/خطأ', text: q.s, href: '#/s/' + s.id + '/tf' }); });
      b.essays.forEach(function (q) { idx.push({ s: s, kind: 'مقالي', text: q.q, href: '#/s/' + s.id + '/review' }); });
    });
    SEARCH_CACHE = idx;
    return idx;
  }
  function searchResults(q) {
    var nq = norm(q).trim();
    if (!nq) return '<p class="lede" style="margin-top:12px">اكتب كلمة أو جملة. البحث بيدور في عناوين الملازم وأسئلتها وتعريفاتها في كل المواد.</p>';
    var hits = searchIndex().filter(function (x) { return norm(x.text).indexOf(nq) >= 0; }).slice(0, 40);
    if (!hits.length) return '<div class="note" style="margin-top:12px"><b>مفيش نتيجة.</b><span>جرّب كلمة أقصر. البحث بيشتغل على نص الملزمة والأسئلة اللي نزلت.</span></div>';
    return '<div class="hits">' + hits.map(function (x) {
      return '<a class="hit" href="' + x.href + '"><span class="hk">' + esc(x.s.name) + ' · ' + esc(x.kind) + '</span><span class="ht">' + esc(x.text) + '</span></a>';
    }).join('') + '</div>';
  }
  function searchView() {
    return '<div class="shell">' + crumb('بحث') + '<h1>بحث في الملازم والأسئلة</h1>' +
      '<div class="searchbar"><input id="sq" type="search" inputmode="search" placeholder="مثلاً: الخصم التجاري" value="' + esc(SQ) + '"></div>' +
      '<div id="res">' + searchResults(SQ) + '</div></div>';
  }
  function wireSearch() {
    var inp = $('#sq');
    if (!inp) return;
    inp.addEventListener('input', function () { SQ = inp.value; var r = $('#res'); if (r) r.innerHTML = searchResults(SQ); });
  }

  /* ===== ثبت كتطبيق ===== */
  function installView() {
    var steps = function (t, arr) {
      return '<div class="card stepcard"><b>' + t + '</b><ol>' + arr.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol></div>';
    };
    return '<div class="shell">' + crumb('ثبت كتطبيق') + '<h1>ثبت الموقع كتطبيق</h1>' +
      '<p class="lede">هتلاقي الموقع على شاشة موبايلك زي أي تطبيق، بيفتح بسرعة وبيشتغل من غير إنترنت بعد أول زيارة.</p>' +
      '<div class="card" style="padding:18px;margin:12px 0"><div class="cta"><button class="btn solid" id="installGo" type="button">ثبّت دلوقتي</button></div></div>' +
      steps('آيفون (سفاري)', ['افتح الموقع في سفاري (مش كروم).', 'اضغط زر المشاركة اللي في نص الشريط اللي تحت.', 'اختار «إضافة إلى الشاشة الرئيسية» ثم «إضافة».']) +
      steps('أندرويد (كروم)', ['افتح الموقع في كروم.', 'اضغط «ثبّت دلوقتي» اللي فوق، أو القايمة (⋮) ثم «تثبيت التطبيق».', 'أكّد، وهتلاقيه في شاشة التطبيقات.']) +
      steps('الكمبيوتر (كروم أو إيدج)', ['دوّر على أيقونة التثبيت في آخر شريط العنوان.', 'اضغط «تثبيت».']) +
      '<div class="note" style="margin-top:14px"><b>لو الزرار مش شغال عندك.</b><span>استخدم خطوات المتصفح اللي فوق، وهيشتغل عادي.</span></div></div>';
  }
  function wireExam() {
    $$('[data-chk]').forEach(function (c) {
      c.addEventListener('change', function () {
        var m = ls(CK, {}) || {};
        m[c.dataset.chk] = c.checked;
        lsSet(CK, m);
      });
    });
  }
  function wireInstall() {
    var b = $('#installGo');
    if (!b) return;
    b.addEventListener('click', function () {
      if (window.__deferredInstall) { window.__deferredInstall.prompt(); window.__deferredInstall = null; return; }
      b.textContent = 'استخدم قائمة المتصفح زي ما مكتوب تحت';
    });
  }


  /* ===== الأسئلة الصعبة — صفحة ===== */
  function hardView() {
    var tot = starCount(null);
    var p = progress(), sc = ls(DC, {}), d = dayNum(), due = 0, done = 0;
    starredItems(null).forEach(function (x) {
      if (sc[x.key] && sc[x.key].n <= d) due++;
      else if (p[x.key] === 1 && !sc[x.key]) done++;
    });
    var rows = SUBJECTS.map(function (s) {
      var n = starCount(s.id);
      return '<a class="row" href="#/s/' + s.id + '/starred"><span class="n num">' + (n || '·') + '</span>' +
        '<span class="t"><b>' + esc(s.name) + '</b><i>' + (n ? n + ' سؤال معلّم' : 'لسه مفيش أسئلة معلّمة') + '</i></span>' +
        '<span class="arrow">←</span></a>';
    }).join('');
    return '<div class="shell">' +
      '<div class="crumb"><a href="#/">كل المواد</a> / الأسئلة الصعبة</div>' +
      '<section class="subj card"><div class="subj-left"><p class="eyebrow">مراجعة مركّزة</p><h1>الأسئلة الصعبة</h1>' +
      '<p class="lede">أي سؤال تدوس عليه «علّمه صعب» بيرجعلك في المراجعة اليومية بعد يوم وبعد 3 أيام وبعد أسبوع، ولما تجاوبه صح بيخرج من القايمة. العلامات محفوظة على جهازك.</p></div></section>' +
      '<div class="stats" style="margin:14px 0">' +
      '<div class="stat card"><b class="num">' + tot + '</b><span>لسه صعبة</span></div>' +
      '<div class="stat card"><b class="num">' + due + '</b><span>ميعادها النهارده</span></div>' +
      '<div class="stat card"><b class="num">' + done + '</b><span>خلصت مراجعتها</span></div>' +
      '</div>' +
      '<div class="sec-head"><h2>بالمادة</h2><span>' + SUBJECTS.length + ' مواد</span></div><div class="rows">' + rows + '</div>' +
      (tot
        ? '<div class="cta" style="margin-top:14px"><a class="btn solid" href="#/daily">راجعهم في أسئلة اليوم</a></div>'
        : '<div class="note" style="margin-top:14px"><b>لسه مفيش أسئلة معلّمة.</b><span>في أي سؤال بعد ما تجاوبه، دوس على «علّمه صعب» وهتلاقيه هنا.</span></div>') +
      '</div>';
  }

  /* ===== ترتيب الدفعة — صفحة ===== */
  function boardView() {
    var nick = lbClean(ls(LBN, ''));
    var opts = [{ id: '', n: 'كل المواد' }].concat(SUBJECTS.map(function (s) { return { id: s.id, n: s.name }; }));
    return '<div class="shell">' +
      '<div class="crumb"><a href="#/">كل المواد</a> / ترتيب الدفعة</div>' +
      '<section class="subj card"><div class="subj-left"><p class="eyebrow">دفعة القطامية</p><h1>ترتيب الدفعة</h1>' +
      '<p class="lede">أعلى النتايج في الاختبارات والامتحانات. الترتيب بالنسبة الصح، ولو النسبة زي بعض اللي حل أسئلة أكتر بيسبق. النتيجة الأفضل بس هي اللي بتتحفظ لكل طالب.</p></div></section>' +
      '<div class="note" style="margin:12px 0"><b>اسمك في الترتيب</b><span>اكتب اسمك الأول أو لقبك — من غير أرقام ولا لينكات. الاسم ده اللي هيظهر للدفعة.</span>' +
      '<div class="nickrow"><input id="lbNick" type="text" maxlength="20" value="' + esc(nick) + '" placeholder="مثلاً: يوسف" aria-label="اسمك في الترتيب">' +
      '<button class="btn solid" id="lbSave" type="button">حفظ</button></div></div>' +
      '<div class="sec-head"><h2>الترتيب</h2><span id="lbCount"></span></div>' +
      '<div class="tabs">' + opts.map(function (o, i) {
        return '<button class="tab' + (i === 0 ? ' on' : '') + '" data-board="' + lbBoard(o.id) + '" type="button">' + esc(o.n) + '</button>';
      }).join('') + '</div>' +
      '<div class="tabs" style="margin-top:8px"><button class="tab on" data-period="week" type="button">الأسبوع ده</button><button class="tab" data-period="all" type="button">كل الوقت</button></div>' +
      '<div id="lbBox"><p class="lede">بيحمّل…</p></div>' +
      '<p class="lede" style="margin-top:12px">الأسبوع بيبدأ السبت. التسجيل بيحصل بعد أي اختبار أو امتحان من 10 أسئلة أو أكتر، وتقدر تكمّل من غير اسم في أي وقت.</p></div>';
  }
  function paintBoard(board, period) {
    var box = $('#lbBox'); if (!box) return;
    period = period || 'week';
    box.innerHTML = '<p class="lede">بيحمّل…</p>';
    lbRows(board).then(function (rows) {
      if (period === 'week') {
        var ws = Date.parse(weekStartKey() + 'T00:00:00+02:00');
        rows = rows.filter(function (x) { return x.at && Date.parse(x.at) >= ws; });
      }
      var cnt = $('#lbCount'); if (cnt) cnt.textContent = rows.length ? rows.length + ' طالب' : '';
      if (!rows.length) {
        box.innerHTML = '<div class="note"><b>لسه مفيش نتايج ' + (period === 'week' ? 'الأسبوع ده' : 'على اللوحة دي') + '.</b><span>أول ما تخلص اختبار من 10 أسئلة أو أكتر — واسمك متحفظ فوق — نتيجتك هتظهر هنا.</span></div>';
        return;
      }
      box.innerHTML = '<ol class="lb-list">' + rows.map(function (x, i) {
        var rank = (i > 0 && rows[i - 1].pts === x.pts) ? '' : (i + 1);
        return '<li class="lb-row"><span class="lb-rank num">' + rank + '</span>' +
          '<span class="lb-nick">' + esc(x.nick) + '</span>' +
          '<span class="lb-score num">' + x.c + '/' + x.total + '</span>' +
          '<span class="lb-pct num">' + x.pct + '%</span></li>';
      }).join('') + '</ol>';
    }).catch(function () {
      box.innerHTML = '<div class="note"><b>مش راضي يحمّل الترتيب دلوقتي.</b><span>جرّب تحديث الصفحة بعد شوية.</span></div>';
    });
  }
  function wireBoard() {
    var btn = $('#lbSave');
    if (btn) btn.addEventListener('click', function () {
      var el = $('#lbNick');
      var v = lbClean(el && el.value);
      if (lbBad(v)) { alert('اكتب اسم من حرفين على الأقل، من غير أرقام ولا لينكات.'); return; }
      lsSet(LBN, v); btn.textContent = 'اتحفظ ✓';
    });
    var curBoard = lbBoard(''), curPeriod = 'week';
    $$('[data-board]').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('[data-board]').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on'); curBoard = b.dataset.board; paintBoard(curBoard, curPeriod);
      });
    });
    $$('[data-period]').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('[data-period]').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on'); curPeriod = b.dataset.period; paintBoard(curBoard, curPeriod);
      });
    });
    paintBoard(curBoard, curPeriod);
  }


  /* ===== امتحان بالوقت ===== */
  var TQ = { n: 20, per: 45, id: null };
  function totalAll() { var t = 0; SUBJECTS.forEach(function (x) { t += totalQ(x.id); }); return t; }
  function timedView() {
    var opts = [{ id: null, name: 'كل المواد' }].concat(SUBJECTS);
    var rows = opts.map(function (s) {
      var n = s.id ? totalQ(s.id) : totalAll();
      return '<button class="pick' + (TQ.id === s.id ? ' on' : '') + '" data-tsub="' + (s.id || '') + '" type="button"><b>' + esc(s.name) + '</b><i class="num">' + n + ' سؤال</i></button>';
    }).join('');
    var counts = [10, 20, 40, 0].map(function (n) {
      return '<button class="pick sm' + (TQ.n === n ? ' on' : '') + '" data-tn="' + n + '" type="button">' + (n ? n + ' سؤال' : 'الكل') + '</button>';
    }).join('');
    var paces = [30, 45, 60].map(function (n) {
      return '<button class="pick sm' + (TQ.per === n ? ' on' : '') + '" data-tp="' + n + '" type="button">' + n + ' ثانية للسؤال</button>';
    }).join('');
    var pool = TQ.id ? totalQ(TQ.id) : totalAll();
    var n = TQ.n ? Math.min(TQ.n, pool) : pool;
    var mins = Math.max(1, Math.round(n * TQ.per / 60));
    var last = examLog()[0];
    return '<div class="shell">' + crumb('امتحان بالوقت') +
      '<h1>امتحان بالوقت</h1>' +
      '<p class="lede">أسئلة مختلطة من الملزمة، من غير ما تعرف إجابتك صح ولا غلط غير في الآخر — زي الامتحان. اختار المادة وعدد الأسئلة والزمن.</p>' +
      '<div class="sec-head"><h2>المادة</h2><span>واحدة أو كلهم</span></div><div class="picks">' + rows + '</div>' +
      '<div class="sec-head"><h2>عدد الأسئلة</h2><span></span></div><div class="picks">' + counts + '</div>' +
      '<div class="sec-head"><h2>الوقت</h2><span></span></div><div class="picks">' + paces + '</div>' +
      '<div class="card examgo"><b class="num">' + n + ' سؤال · ' + minLabel(mins) + '</b>' +
      '<button class="btn solid" id="tGo" type="button">ابدأ الامتحان</button></div>' +
      (last
        ? '<div class="note" style="margin-top:12px"><b>آخر امتحان: ' + last.ok + ' من ' + last.total + ' (' + last.pct + '%)</b><span>' + esc(last.name) + ' · ' + Math.round(last.secs / 60) + ' دقيقة.</span></div>'
        : '<p class="lede" style="margin-top:12px">لسه ما عملتش امتحان. نتيجتك هتتسجل هنا على جهازك.</p>') +
      '</div>';
  }
  function wireTimed() {
    $$('[data-tsub]').forEach(function (b) { b.addEventListener('click', function () { TQ.id = b.dataset.tsub || null; render(); }); });
    $$('[data-tn]').forEach(function (b) { b.addEventListener('click', function () { TQ.n = Number(b.dataset.tn); render(); }); });
    $$('[data-tp]').forEach(function (b) { b.addEventListener('click', function () { TQ.per = Number(b.dataset.tp); render(); }); });
    var g = $('#tGo');
    if (g) g.addEventListener('click', function () { startTimed(); });
  }
  function startTimed() {
    var pool = shuffle(allItems(TQ.id));
    if (!pool.length) { alert('مفيش أسئلة في المادة دي لسه.'); return; }
    var n = TQ.n ? Math.min(TQ.n, pool.length) : pool.length;
    var per = TQ.per || 45;
    var name = TQ.id ? subject(TQ.id).name : 'كل المواد';
    RUN = { id: TQ.id, kind: 'timed', exam: true, items: pool.slice(0, n), i: 0, ok: 0, picks: [], title: 'امتحان بالوقت — ' + name, name: name, started: Date.now(), deadline: Date.now() + n * per * 1000, per: per };
    render();
  }
  function examResultView(r) {
    var total = r.items.length, pct = Math.round(r.ok / total * 100);
    var secs = Math.max(1, Math.round((Date.now() - r.started) / 1000));
    if (!r.saved) {
      r.saved = 1;
      setBest(r.id, r.ok, total);
      pushExam({ name: r.name || r.title, ok: r.ok, total: total, pct: pct, secs: secs, at: Date.now(), id: r.id || '' });
      setTimeout(function () { lbSubmitRun(r); }, 40);
    }
    r.done = true;
    var picks = r.picks || [];
    var wrong = picks.filter(function (x) { return !x.right; });
    var skipped = total - picks.length;
    var list = wrong.slice(0, 12).map(function (x) {
      var q = x.it.q, txt = x.it.type === 'tf' ? q.s : q.q;
      var ans = x.it.type === 'tf' ? (q.a ? 'صح' : 'خطأ') : (q.opts ? q.opts[q.a] : '');
      return '<div class="rvq"><b dir="auto">' + esc(txt) + '</b><span>الإجابة الصح: <b dir="auto">' + esc(ans) + '</b></span>' + (q.why ? '<span class="why2" dir="auto">' + esc(q.why) + '</span>' : '') + '</div>';
    }).join('');
    return '<div class="shell quiz"><div class="card qcard result">' +
      '<div class="big num">' + r.ok + '/' + total + '</div>' +
      '<p>' + (pct >= 70 ? 'تمام — ده مستوى يعدّي.' : (pct >= 50 ? 'نص نص. راجع اللي غلطت فيه.' : 'محتاج مرور تاني على الملزمة قبل الامتحان الجاي.')) + '</p>' +
      '<p class="lede" style="margin-top:-4px">' + pct + '% · الوقت ' + fmtMin(secs) + (r.per ? ' من أصل ' + minLabel(total * r.per / 60) : '') + (skipped ? ' · سبت ' + skipped + ' سؤال' : '') + '.</p>' +
      '<div class="cta" style="max-width:300px;margin:14px auto 0">' +
      '<button class="btn solid" data-again="1" type="button">جرّب تاني</button>' +
      '<a class="btn line" href="#/timed">امتحان تاني باختيارك</a>' +
      (wrong.length ? '<a class="btn line" href="#/wrong">راجع أخطائي</a>' : '') +
      (total >= 10 ? '<a class="btn line" href="#/board">ترتيب الدفعة</a>' : '') +
      '</div></div>' +
      (wrong.length ? '<div class="sec-head"><h2>اللي غلطت فيه</h2><span>' + wrong.length + '</span></div><div class="rvs">' + list + '</div>' : '') +
      '</div>';
  }
  function badgesPage() {
    var b = badgeList(), on = b.filter(function (x) { return x.on; }).length;
    return '<div class="shell">' + crumb('الشارات') + '<h1>الشارات</h1>' +
      '<p class="lede">' + on + ' من ' + b.length + ' مفتوحة. كلها بتتفتح لوحدها من مذاكرتك، ومحفوظة على جهازك.</p>' +
      '<div class="bgrid big">' + b.map(function (x) {
        return '<div class="badge-card' + (x.on ? ' on' : '') + '"><i>' + x.i + '</i><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span></div>';
      }).join('') + '</div>' +
      '<div class="cta" style="margin-top:16px"><a class="btn line" href="#/daily">كمّل مذاكرة</a></div></div>';
  }
  function blockStats(id) {
    var items = allItems(id), p = progress(), out = [];
    for (var i = 0; i < items.length; i += 25) {
      var grp = items.slice(i, i + 25), ok = 0, bad = 0;
      grp.forEach(function (x) { if (p[x.key] === 1) ok++; else if (p[x.key] === 0) bad++; });
      out.push({ id: id, n: Math.floor(i / 25) + 1, from: i + 1, to: Math.min(items.length, i + 25), items: grp, ok: ok, bad: bad, all: ok + bad, pct: (ok + bad) ? Math.round(ok / (ok + bad) * 100) : null });
    }
    return out;
  }
  function startBlock(id, n) {
    var b = null;
    blockStats(id).forEach(function (x) { if (x.n === n) b = x; });
    if (!b || !b.items.length) { location.hash = '#/weak'; return; }
    RUN = { id: id, kind: 'block', items: b.items, i: 0, ok: 0, done: false, title: 'مراجعة أسئلة من ' + b.from + ' لـ ' + b.to + ' — ' + subject(id).name, started: Date.now() };
    render();
  }

  /* ===== الراوتر ===== */
  function render() {
    var h = location.hash || '#/';
    var app = $('#app');
    var m = h.match(/^#\/s\/([a-z]+)(?:\/(quiz|tf|cards|review|starred|mixed|quickone))?/);
    var mm = h.match(/^#\/mock\/([a-z]+|all)$/);
    var exm = h.match(/^#\/s\/([a-z]+)\/explain/);
    if (exm) {
      var se = subject(exm[1]);
      if (se) { lsSet(RK, se.id); app.innerHTML = explainView(se); document.title = 'شرح ' + se.name + ' — القطامية'; return; }
    }
    if (h === '#/exam') { app.innerHTML = examView(); wireExam(); return; }
    if (h === '#/mock') { location.hash = '#/timed'; return; }
    if (h === '#/timed') {
      if (RUN && RUN.kind === 'timed' && !RUN.done) { app.innerHTML = quizView(); wireQuiz(); return; }
      app.innerHTML = timedView(); wireTimed(); return;
    }
    if (h === '#/badges') { app.innerHTML = badgesPage(); return; }
    var blk = h.match(/^#\/block\/([a-z]+)\/(\d+)$/);
    if (blk) { startBlock(blk[1], Number(blk[2])); return; }
    if (mm) {
      var mid = mm[1] === 'all' ? null : mm[1];
      if (!RUN || RUN.kind !== 'mock' || RUN.id !== mid || RUN.done) { startQuiz(mid, 'mock'); return; }
      app.innerHTML = quizView(); wireQuiz(); return;
    }
    if (h === '#/daily') { if (!RUN || RUN.kind !== 'daily') { startQuiz(null, 'daily'); return; } app.innerHTML = quizView(); wireQuiz(); return; }
    if (h === '#/quick') { if (!RUN || RUN.kind !== 'quick') { startQuiz(null, 'quick'); return; } app.innerHTML = quizView(); wireQuiz(); return; }
    if (h === '#/hard') { app.innerHTML = hardView(); return; }
    if (h === '#/board') { app.innerHTML = boardView(); wireBoard(); return; }
    if (h === '#/weak') { app.innerHTML = weakView(); return; }
    if (h === '#/downloads') { app.innerHTML = downloadsView(); return; }
    if (h === '#/dev') { app.innerHTML = devView(); return; }
    if (h.indexOf('#/search') === 0) {
      var qm = h.match(/[?&]q=([^&]*)/);
      if (qm) SQ = decodeURIComponent(qm[1]);
      app.innerHTML = searchView(); wireSearch(); return;
    }
    if (h === '#/install') { app.innerHTML = installView(); wireInstall(); return; }
    if (h === '#/stats') { app.innerHTML = statsView(); return; }
    if (h === '#/wrong') {
      if (!RUN || RUN.kind !== 'wrong') { startQuiz(null, 'wrong'); return; }
      app.innerHTML = quizView(); wireQuiz(); return;
    }
    if (m && m[2]) {
      if (!RUN || RUN.kind !== m[2] || RUN.id !== m[1] || RUN.done) { startQuiz(m[1], m[2]); return; }
      app.innerHTML = quizView(); wireQuiz(); return;
    }
    if (m) {
      var s = subject(m[1]);
      if (s) { lsSet(RK, s.id); app.innerHTML = subjectView(s); wireReviews(s.id); document.title = s.name + ' — القطامية'; return; }
    }
    app.innerHTML = homeView(); wireHome();
    document.title = 'ملازم الفرقة الأولى — شعبة المحاسبة · القطامية';
  }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__deferredInstall = e; });
  if ('serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.register('./sw.js');
      var reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (reloaded) return;
        reloaded = true;
        try { if (!sessionStorage.getItem('qat.reloaded')) { sessionStorage.setItem('qat.reloaded', '1'); location.reload(); } } catch (e) { }
      });
    } catch (e) { }
  }
  var LASTACT = Date.now();
  ['click', 'keydown', 'scroll', 'touchstart', 'mousemove'].forEach(function (ev) {
    window.addEventListener(ev, function () { LASTACT = Date.now(); }, { passive: true });
  });
  setInterval(function () {
    if (document.visibilityState === 'visible' && Date.now() - LASTACT < 12e4) addTime(30);
  }, 3e4);
  setTimeout(function () { try { pushSync(); } catch (e) { } }, 2500);
  window.addEventListener('hashchange', function () { RUN = null; render(); window.scrollTo(0, 0); });
  themeBind();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
})();
