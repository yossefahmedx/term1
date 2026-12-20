/* ملازم الفرقة الأولى — شعبة المحاسبة · فرع القطامية
   صفحة واحدة، مسارات hash: #/ الرئيسية، #/s/{id} مادة */
(function () {
  'use strict';

  var FS = 'https://firestore.googleapis.com/v1/projects/term1-reviews/databases/(default)/documents';
  var CACHE_KEY = 'qat.reviews.cache.v1';
  var SENT_KEY = 'qat.reviews.sent.v1';
  var CACHE_MS = 10 * 60 * 1000;

  var EXAM = new Date('2026-12-26T00:00:00+02:00');

  var SUBJECTS = [
    {
      id: 'acc', n: '01', name: 'المحاسبة المالية', en: 'FINANCIAL ACCOUNTING',
      pdf: 'pdf/accounting.pdf', count: '19 صفحة', pages: 19,
      missing: null,
      topics: ['القيود اليومية', 'دفتر الأستاذ', 'ميزان المراجعة', 'قائمة المركز المالي', 'الخصم التجاري والنقدي'],
      notes: [
        { h: 'عملية 1/20', b: 'تحصيل 30,000 من العملاء ومفيش أي بيع بالأجل في الحالة، فح/العملاء بقى دائن — الميزان طلع متوازن بالغلط.' },
        { h: 'قيد 2/21', b: 'خصم مكتسب 2,700 على أساس 10%، والشروط في الحالة «7/10 صافي 30» يعني 7% = 1,890.' },
        { h: 'قيد 2/18', b: 'مصاريف النقل اتحطت على ح/الدائنون بدل ما تتحمل على المشتريات.' },
        { h: 'قيد 2/19', b: 'خصم الكمية محسوب على 2,000 وحدة بس — خلافية، اسأل الدكتور.' }
      ],
      gaps: ['قائمة المركز المالي مش محلولة في الملزمة.', 'الأستاذ معمول للخزينة بس.', 'مفيش مفتاح إجابة للاختيار ولا للصح/خطأ.']
    },
    {
      id: 'law', n: '02', name: 'مبادئ القانون', en: 'PRINCIPLES OF LAW',
      pdf: 'pdf/law.pdf', count: '20 صفحة', pages: 20,
      missing: 'الصفحات <bdi class="lat">1–3</bdi>',
      topics: ['أنواع القانون ومصادره', 'أركان العرف', 'نطاق تطبيق القانون من حيث المكان', 'القواعد الآمرة والمكملة'],
      notes: [],
      gaps: []
    },
    {
      id: 'eco', n: '03', name: 'مبادئ الاقتصاد', en: 'PRINCIPLES OF ECONOMICS',
      pdf: 'pdf/economics.pdf', count: '4 صفحات', pages: 4,
      missing: 'الصفحات <bdi class="lat">20–21</bdi>',
      topics: ['فائض المستهلك ومنحنى السواء', 'معدل الإحلال الحدّي', 'مرونة الطلب والعرض', 'توازن السوق'],
      notes: [],
      gaps: ['الملزمة اللي وصلت 4 صفحات (18، 19، 22، 23). الصفحات اللي بينهم هتتنزل هنا أول ما توصل.']
    },
    {
      id: 'mg', n: '04', name: 'إدارة الأعمال', en: 'BUSINESS MANAGEMENT',
      pdf: 'pdf/management.pdf', count: '10 صفحات', pages: 10,
      missing: 'الصفحات <bdi class="lat">13–14</bdi>',
      topics: ['مفهوم المنظمة وأهدافها', 'التخطيط وخطواته', 'التنظيم الرسمي وغير الرسمي', 'أنواع التنظيم وأساساته'],
      notes: [],
      gaps: ['الملزمة اللي وصلت من صفحة 4 لـ 12 وصفحة 15. صفحة 13 و14 هيتنزلوا هنا أول ما يوصلوا.']
    },
    {
      id: 'en', n: '05', name: 'اللغة الإنجليزية التجارية', en: 'BUSINESS ENGLISH',
      pdf: 'pdf/english.pdf', count: '26 صفحة', pages: 26,
      missing: null,
      topics: ['59 سؤال اختيار من متعدد', '82 سؤال صح وخطأ', 'أسئلة مقالية في آخر الورقة'],
      notes: [
        { h: 'سؤال 4 مقالي', b: 'B2B و B2C مكتوبين بالعكس في الورقة.' },
        { h: 'سؤال 2 مقالي', b: 'الترقيم في الورقة 1، 2، 4، 3.' },
        { h: 'سؤال 21 و26 اختيار', b: 'الصياغة نفسها ملخبطة، مش إجابتك.' }
      ],
      gaps: []
    }
  ];

  /* ===== أدوات ===== */
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function daysLeft() {
    var d = Math.ceil((EXAM - Date.now()) / 86400000);
    return d > 0 ? d : 0;
  }
  function ls(key, val) {
    try {
      if (val === undefined) { var v = localStorage.getItem(key); return v ? JSON.parse(v) : null; }
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { }
    return null;
  }
  function subject(id) {
    for (var i = 0; i < SUBJECTS.length; i++) if (SUBJECTS[i].id === id) return SUBJECTS[i];
    return null;
  }
  function isLinky(t) {
    return /(https?:|www\.|\.com|\.net|\.org|t\.me|wa\.me|@\w)/i.test(t) || /\d{9,}/.test(t.replace(/\s/g, ''));
  }

  /* ===== الآراء (Firestore REST — نفس مجموعة الموقع) ===== */
  var reviewsPromise = null;
  function loadReviews(force) {
    if (!force) {
      var c = ls(CACHE_KEY);
      if (c && Array.isArray(c.items) && Date.now() - c.at < CACHE_MS) return Promise.resolve(c.items);
    }
    if (reviewsPromise) return reviewsPromise;
    var body = {
      structuredQuery: {
        from: [{ collectionId: 'reviews' }],
        where: { fieldFilter: { field: { fieldPath: 'approved' }, op: 'EQUAL', value: { booleanValue: true } } },
        limit: 50
      }
    };
    reviewsPromise = fetch(FS + ':runQuery', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) throw new Error('load');
      return r.json();
    }).then(function (rows) {
      var out = rows.filter(function (x) { return x.document; }).map(function (x) {
        var f = x.document.fields || {};
        return {
          name: (f.name && f.name.stringValue) || '',
          rating: Number((f.rating && f.rating.integerValue) || 0),
          comment: (f.comment && f.comment.stringValue) || '',
          ts: Number((f.ts && f.ts.integerValue) || 0)
        };
      }).filter(function (x) { return x.rating >= 1 && x.rating <= 5 && x.comment; })
        .sort(function (a, b) { return b.ts - a.ts; });
      ls(CACHE_KEY, { at: Date.now(), items: out });
      reviewsPromise = null;
      return out;
    }).catch(function (e) { reviewsPromise = null; throw e; });
    return reviewsPromise;
  }

  function sendReview(p) {
    var body = {
      fields: {
        name: { stringValue: p.name },
        rating: { integerValue: String(p.rating) },
        comment: { stringValue: p.comment },
        approved: { booleanValue: false },
        ts: { integerValue: String(Date.now()) }
      }
    };
    return fetch(FS + '/reviews', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }).then(function (r) { if (!r.ok) throw new Error('send'); return true; });
  }

  /* ===== عرض الآراء ===== */
  function reviewsBlock(id) {
    return '' +
      '<div class="sec-head"><h2>آراء الطلبة</h2><span id="rvCount-' + id + '">آراء الموقع</span></div>' +
      '<div class="reviews" id="rv-' + id + '">' +
      '<p class="rv-note" style="border:0;padding:0">بتحمّل…</p>' +
      '</div>' +
      '<div class="rv-actions" id="rvAct-' + id + '">' +
      '<button type="button" class="solid" data-open="' + id + '">اكتب رأيك</button>' +
      '<button type="button" data-more="' + id + '">اعرض كل الآراء</button>' +
      '</div>' +
      '<form class="form hidden" id="rvForm-' + id + '" novalidate>' +
      '<div class="row2"><div><label>اسمك</label><input name="name" maxlength="30" autocomplete="name"></div>' +
      '<div><label>التقييم</label><select name="rating"><option value="5">5 / 5</option><option value="4">4 / 5</option>' +
      '<option value="3">3 / 5</option><option value="2">2 / 5</option><option value="1">1 / 5</option></select></div></div>' +
      '<label>رأيك في الموقع</label><textarea name="comment" maxlength="400" placeholder="إيه اللي نفعك، وإيه اللي ناقص"></textarea>' +
      '<button type="submit">ابعت الرأي</button>' +
      '<p class="msg" id="rvMsg-' + id + '"></p>' +
      '</form>' +
      '<p class="rv-note">الآراء ظاهرة للكل من غير حساب، وبتظهر بعد المراجعة. مفيش روابط ولا أرقام ولا بيانات شخصية. ' +
      'الآراء دي على الموقع كله — الفرعين.</p>';
  }

  function renderReviews(id) {
    var box = $('#rv-' + id);
    if (!box) return;
    loadReviews().then(function (items) {
      var all = items.slice();
      var shown = all.slice(0, 3);
      var expanded = false;
      paint();
      var cnt = $('#rvCount-' + id);
      if (cnt) cnt.textContent = all.length ? all.length + ' رأي' : 'آراء الموقع';
      var more = $('[data-more="' + id + '"]');
      if (more) {
        if (all.length <= 3) { more.classList.add('hidden'); }
        more.addEventListener('click', function () {
          expanded = !expanded;
          shown = expanded ? all : all.slice(0, 3);
          more.textContent = expanded ? 'اقفل الآراء' : 'اعرض كل الآراء';
          paint();
        });
      }
      function paint() {
        if (!shown.length) {
          box.innerHTML = '<p class="rv-note" style="border:0;padding:0">لسه مفيش آراء على الموقع. كن أول واحد يكتب.</p>';
          return;
        }
        box.innerHTML = shown.map(function (r) {
          return '<div class="rv"><p>«' + esc(r.comment) + '»</p>' +
            '<div class="who"><b>' + esc(r.name || 'طالب') + '</b>' +
            '<span class="sc">' + r.rating + '/5</span>' +
            '<span>' + esc(dateAr(r.ts)) + '</span></div></div>';
        }).join('');
      }
    }).catch(function () {
      box.innerHTML = '<p class="rv-note" style="border:0;padding:0">الآراء مش راضية تحمّل دلوقتي. جرّب تحدّث الصفحة.</p>';
    });
  }

  function dateAr(ts) {
    try {
      return new Date(ts).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) { return ''; }
  }

  function wireReviewForm(id) {
    var open = $('[data-open="' + id + '"]');
    var form = $('#rvForm-' + id);
    if (!open || !form) return;
    open.addEventListener('click', function () {
      form.classList.toggle('hidden');
      if (!form.classList.contains('hidden')) { var i = $('input[name="name"]', form); if (i) i.focus(); }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = $('#rvMsg-' + id);
      var name = (form.name.value || '').trim();
      var comment = (form.comment.value || '').trim();
      var rating = Number(form.rating.value || 0);
      var sent = ls(SENT_KEY);
      if (sent && Date.now() - sent < 24 * 3600 * 1000) {
        msg.className = 'msg err'; msg.textContent = 'كتبت رأي النهاردة خلاص. جرّب بكرة.'; return;
      }
      if (name.length < 2 || name.length > 30) { msg.className = 'msg err'; msg.textContent = 'اكتب اسمك (2 لـ30 حرف).'; return; }
      if (comment.length < 10) { msg.className = 'msg err'; msg.textContent = 'الرأي قصير — اكتب 10 حروف على الأقل.'; return; }
      if (comment.length > 400) { msg.className = 'msg err'; msg.textContent = 'الرأي طويل — 400 حرف كتير.'; return; }
      if (isLinky(comment) || isLinky(name)) { msg.className = 'msg err'; msg.textContent = 'مفيش روابط ولا أرقام ولا إيميلات.'; return; }
      msg.className = 'msg'; msg.textContent = 'بيبعت…';
      sendReview({ name: name, rating: rating, comment: comment }).then(function () {
        ls(SENT_KEY, Date.now());
        form.reset(); form.classList.add('hidden');
        msg.className = 'msg ok'; msg.textContent = 'وصل رأيك. هيظهر بعد المراجعة.';
      }).catch(function () {
        msg.className = 'msg err'; msg.textContent = 'مش راضي يبعت. جرّب تاني بعد شوية.';
      });
    });
  }

  /* ===== الصفحات ===== */
  function homeView() {
    var d = daysLeft();
    var rows = SUBJECTS.map(function (s) {
      return '<a class="row" href="#/s/' + s.id + '">' +
        '<span class="n num">' + s.n + '</span>' +
        '<span class="t"><b>' + esc(s.name) + '</b><i class="lat">' + esc(s.en) + '</i></span>' +
        '<span class="m' + (s.pdf ? '' : ' pending') + '">' + (s.pdf ? esc(s.count) : 'قيد الإضافة') + '</span>' +
        '<span class="arrow">←</span></a>';
    }).join('');

    return '' +
      '<section class="shell hero"><div class="hero-main">' +
      '<p class="eyebrow">فرع القطامية · شعبة المحاسبة والتجارة</p>' +
      '<h1>ملازم الترم الأول،<br><span class="thin">مرتّبة على قدّ الامتحان.</span></h1>' +
      '<p class="lede">خمس مواد. كل مادة ليها صفحتها: الملزمة كاملة، والملاحظات اللي على صفحاتها، وآراء الطلبة.</p>' +
      '</div><div class="hero-right"><div class="count">' +
      '<div class="count-n"><span>' + d + '</span><small>أيام</small></div>' +
      '<div class="count-t"><b>على أول امتحان</b><span>السبت 26 ديسمبر 2026</span></div>' +
      '</div></div></section>' +

      '<section class="shell index">' +
      '<div class="sec-head"><h2>المواد</h2><span class="num">5 مواد</span></div>' +
      '<div class="rows">' + rows + '</div>' +
      '<div class="steps">' +
      '<div class="step"><b>الملزمة</b><span>صفحات الملزمة زي ما هي، تفتحها وتقراها.</span></div>' +
      '<div class="step"><b>الملاحظات</b><span>أي غلط أو صفحة ناقصة مكتوب عليها.</span></div>' +
      '<div class="step"><b>الأسئلة</b><span>بنك أسئلة على كل مادة — قيد الإضافة.</span></div>' +
      '</div>' +
      '<div class="note"><b>الملازم بتتحدّث أول بأول.</b>' +
      '<span>الملازم الخمسة كلها موجودة. أي صفحة ناقصة أو غلط مكتوب على صفحة مادتها.</span></div>' +
      reviewsBlock('home') +
      '</section>';
  }

  function subjectView(s) {
    var d = daysLeft();
    var cta = s.pdf
      ? '<a class="btn solid" href="' + esc(s.pdf) + '" target="_blank" rel="noopener">افتح الملزمة</a>' +
        '<a class="btn line" href="' + esc(s.pdf) + '" download>حمّل PDF</a>'
      : '<span class="btn off">الملزمة لسه مجتش</span>' +
        '<a class="btn line" href="https://wa.me/201067121687" target="_blank" rel="noopener">ابعتلي على واتساب</a>';

    var topics = s.topics.length
      ? '<div class="rows">' + s.topics.map(function (t, i) {
          return '<div class="unit"><span class="n num">' + (i + 1) + '</span>' +
            '<span class="t"><b>' + esc(t) + '</b></span></div>';
        }).join('') + '</div>'
      : '<div class="note"><b>الملزمة لسه مجتش.</b><span>أول ما توصل بتنزل هنا كاملة، وصفحة المادة بتتظبط على ترتيبها.</span></div>';

    var notes = s.notes.length
      ? '<div class="sec-head"><h2>ملاحظات على الملزمة</h2><span>' + s.notes.length + '</span></div>' +
        '<div class="note"><ul>' + s.notes.map(function (n) {
          return '<li><b>' + esc(n.h) + ':</b> ' + esc(n.b) + '</li>';
        }).join('') + '</ul><span style="margin-top:8px">راجعها مع الدكتور قبل ما تعتمد عليها.</span></div>'
      : '';

    var gaps = (s.gaps && s.gaps.length)
      ? '<div class="note"><b>اللي ناقص</b><ul>' + s.gaps.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul></div>'
      : '';

    var missingNote = s.missing
      ? '<div class="note"><b>ناقص من الملزمة: ' + s.missing + '.</b>' +
        '<span>الصفحات دي بتنزل هنا أول ما توصل، واللي موجود بيتقرا من غيرها.</span></div>'
      : '';

    return '' +
      '<div class="shell crumb"><a href="#/">كل المواد</a><span class="sep">/</span><span>' + esc(s.name) + '</span></div>' +
      '<section class="shell subj"><div class="subj-left">' +
      '<p class="eyebrow">مادة ' + s.n + ' · شعبة المحاسبة</p>' +
      '<h1>' + esc(s.name) + '</h1>' +
      '<p class="lede">' + (s.pdf ? (s.pages >= 5 ? 'الملزمة كاملة على الموقع بنفس ترتيب صفحاتها، وأي ملاحظة عليها مكتوبة تحت.' : 'اللي وصل من الملزمة على الموقع بنفس ترتيب صفحاته، وأي ملاحظة عليه مكتوبة تحت.') : 'الملزمة لسه مجتش — بتنزل هنا أول ما توصل.') + '</p>' +
      '</div><div class="subj-right">' +
      '<div class="meta"><div><b class="num">' + (s.pages || '—') + '</b>صفحة على الموقع</div>' +
      '<div><b class="num">' + (s.topics.length || '—') + '</b>أقسام</div>' +
      '<div><b class="num">' + d + '</b>أيام للامتحان</div></div>' +
      '<div class="cta">' + cta + '</div>' +
      '</div></section>' +
      '<div class="shell body-grid"><section>' +
      '<div class="sec-head"><h2>اللي في الملزمة</h2><span>' + (s.pdf ? 'من الصفحات' : '') + '</span></div>' +
      topics + missingNote + gaps +
      '</section><section>' +
      notes +
      '<div class="sec-head"><h2>بنك الأسئلة</h2><span>قيد الإضافة</span></div>' +
      '<div class="note"><b>الأسئلة لسه بتتجهز.</b><span>كل سؤال بينزل بالإجابة الصح والشرح، ومش بينزل من غيرهم.</span></div>' +
      reviewsBlock(s.id) +
      '</section></div>';
  }

  /* ===== الراوتر ===== */
  function render() {
    var h = location.hash || '#/';
    var m = h.match(/^#\/s\/([a-z]+)/);
    var s = m ? subject(m[1]) : null;
    var app = $('#app');
    if (s) {
      app.innerHTML = subjectView(s);
      document.title = s.name + ' — محاسبة · القطامية';
      renderReviews(s.id); wireReviewForm(s.id);
    } else {
      app.innerHTML = homeView();
      document.title = 'ملازم الفرقة الأولى — شعبة المحاسبة · القطامية';
      renderReviews('home'); wireReviewForm('home');
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', render);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
  else render();
})();
