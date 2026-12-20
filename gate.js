/* اختيار الفرع — بيشتغل قبل ما تطبيق الموقع يبدأ */
(function () {
  'use strict';
  var KEY = 'term1.branch.v1';
  var QAT = 'qatamiya/';

  /* الوضع الداكن — نفس مفتاح الهرم ونفس القراءة */
  var THEME = (function () {
    var v = null;
    try { v = JSON.parse(localStorage.getItem('theme.v1')); } catch (e) { v = null; }
    if (v === 'dark' || v === 'light') return v;
    return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  })();
  try { document.documentElement.setAttribute('data-theme', THEME); } catch (e) { }

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) { } }

  var hash = location.hash || '';
  var params = new URLSearchParams(location.search);
  var deep = /^#\/(s|v|d)\//.test(hash);          // روابط المواد والفيديوهات والتحميل تفتح زي ما هي
  var forced = params.get('choose') === '1';

  /* زائر قديم: أي أثر من زيارات سابقة للموقع (كاش الـ service worker، تسجيل الـ service worker،
     أو أي مفتاح قديم للموقع في المتصفح) يعني إنه استخدم الموقع قبل كده، فبندخله على الهرم على طول. */
  function seenBefore() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k !== KEY && /^term1/i.test(k)) return Promise.resolve(true);
      }
    } catch (e) { }
    var jobs = [];
    if (window.caches && caches.keys) {
      jobs.push(caches.keys().then(function (ks) {
        return ks.some(function (k) { return /^term1/.test(k); });
      }).catch(function () { return false; }));
    }
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      jobs.push(navigator.serviceWorker.getRegistration().then(function (r) {
        return !!r;
      }).catch(function () { return false; }));
    }
    if (!jobs.length) return Promise.resolve(false);
    return Promise.all(jobs).then(function (rs) { return rs.some(Boolean); }).catch(function () { return false; });
  }

  /* زرار الفرع في الهيدر — اسم الشعبة والفرع (على الشاشات الكبيرة) وزرار واضح
     جنبه، وفي الموبايل بيقف في نفس صف زرار الوضع الداكن واللينكات بتنزل سطر تحته.
     (قبل كده كان زرار صغير ثابت تحت خالص في آخر الصفحة) */
  var LABEL = 'نظم المعلومات · فرع الهرم';

  function stripCss() {
    if (document.getElementById('bbstyle')) return;
    var st = document.createElement('style');
    st.id = 'bbstyle';
    st.textContent =
      '#branchbar{max-width:1180px;margin:0 auto;padding:0 10px 8px;display:flex;align-items:center;'
      + 'justify-content:flex-start;gap:12px;font-family:"Noto Kufi Arabic",system-ui,-apple-system,sans-serif}'
      + '@media(min-width:900px){#branchbar{padding:0 32px 10px}}'
      + '#branchbar .bb-lab{flex:0 1 auto;min-width:0;font-size:12.5px;font-weight:600;color:var(--ink2,#4b5260);'
      + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '#branchbar .bb-btn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:6px;'
      + 'height:38px;padding:0 14px;font:700 13px/1 "Noto Kufi Arabic",system-ui,-apple-system,sans-serif;'
      + 'color:var(--ink,#1f2328);background:var(--surface,#fff);border:1px solid var(--line,#e6e3dc);'
      + 'border-radius:10px;cursor:pointer;-webkit-tap-highlight-color:transparent;'
      + 'box-shadow:0 1px 2px rgba(20,20,30,.05);transition:border-color .15s,color .15s}'
      + '#branchbar .bb-btn:hover{border-color:var(--accent,#4f46e5);color:var(--accent,#4f46e5)}'
      + '#branchbar .bb-btn:active{transform:translateY(1px)}'
      + '#branchbar .bb-btn svg{display:block}'
      /* الموبايل: الهيدر بيبقى سطرين — فوق: الاسم + الوضع الداكن + تغيير الفرع، وتحته اللينكات */
      + '@media(max-width:700px){'
      + '.topbar-in{display:grid!important;grid-template-columns:repeat(6,1fr);gap:6px 8px;padding:8px 10px!important}'
      + '.topbar-in>.brand{grid-row:1;grid-column:1/span 3;justify-self:end}'
      + '.topnav{display:contents!important}'
      + '.topnav>.themebtn{grid-row:1;grid-column:4;justify-self:center}'
      + '#branchbar{grid-row:1;grid-column:5/span 2;justify-self:start;max-width:none!important;margin:0!important;padding:0!important;gap:0!important;display:block!important}'
      + '#branchbar .bb-lab{display:none}'
      + '.topnav>a{grid-row:2;text-align:center;padding:9px 2px!important;border-radius:10px}'
      + '.topnav>a:nth-of-type(1){grid-column:1/span 2}'
      + '.topnav>a:nth-of-type(2){grid-column:3/span 2}'
      + '.topnav>a:nth-of-type(3){grid-column:5/span 2}'
      + '}';
    (document.head || document.documentElement).appendChild(st);
  }

  function makeBar() {
    var bar = document.createElement('div');
    bar.id = 'branchbar';
    bar.innerHTML = '<span class="bb-lab">' + LABEL + '</span>'
      + '<button class="bb-btn" type="button">'
      + '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9"'
      + ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<path d="M4 8h13M17 8l-3-3M17 8l-3 3M20 16H7M7 16l3-3M7 16l3 3"></path></svg>'
      + '<span>تغيير الفرع</span></button>';
    bar.querySelector('.bb-btn').addEventListener('click', function () { openChooser(); }, false);
    return bar;
  }

  function mount() {
    var top = document.querySelector('header.topbar');
    if (!top) return false;
    var inn = document.querySelector('.topbar-in');
    stripCss();
    var bar = document.getElementById('branchbar') || makeBar();
    var host = (window.innerWidth <= 700 && inn) ? inn : top;
    if (bar.parentNode !== host) host.appendChild(bar);
    return true;
  }

  var watching = false, observing = false;
  function pill() {
    if (mount() && !watching) {
      watching = true;
      window.addEventListener('resize', function () { mount(); }, false);
    }
    if (observing) return;
    observing = true;
    var obs = new MutationObserver(function () { mount(); });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }

  function openChooser() { if (!document.getElementById('bgate')) build(); }

  function decide() {
    var saved = get();
    if (!forced) {
      if (saved === 'qat') { location.replace(QAT); return; }
      if (saved === 'haram') { pill(); return; }
      if (deep) { pill(); return; }
      seenBefore().then(function (seen) {
        if (seen) { set('haram'); pill(); }
        else build();
      });
      return;
    }
    build();
  }

  var CSS = ''
    + '#bgate{--g-bg:#F7F6F3;--g-ink:#1F2328;--g-ink2:#4B5260;--g-mute:#7A8190;--g-line:#E6E3DC;--g-card:#1F2328;--g-on:#F7F6F3;--g-on2:#E6E3DC;'
    + 'position:fixed;inset:0;z-index:2147483000;background:var(--g-bg);color:var(--g-ink);'
    + 'font-family:"Noto Sans Arabic",system-ui,-apple-system,sans-serif;overflow:auto;-webkit-overflow-scrolling:touch;'
    + 'padding:22px 22px 30px;box-sizing:border-box}'
    + '#bgate *{box-sizing:border-box;margin:0;padding:0}'
    + 'html[data-theme=dark] #bgate{--g-bg:#14161a;--g-ink:#eceef2;--g-ink2:#b6bcc8;--g-mute:#8a92a1;--g-line:#2b2f37;--g-card:#23262d;--g-on:#eceef2;--g-on2:#b6bcc8}'
    + '#bgate .g-in{max-width:430px;margin:0 auto}'
    + '#bgate .g-top{display:flex;align-items:center;gap:10px;padding-bottom:16px;border-bottom:1px solid var(--g-line)}'
    + '#bgate .g-mark{width:34px;height:34px;flex:0 0 34px;border:1.5px solid #4F46E5;color:#4F46E5;'
    + 'display:flex;align-items:center;justify-content:center;font-family:"Noto Kufi Arabic",sans-serif;font-size:11px;font-weight:700}'
    + '#bgate .g-txt{display:flex;flex-direction:column;line-height:1.35}'
    + '#bgate .g-inst{font-family:"Noto Kufi Arabic",sans-serif;font-size:11.5px;font-weight:600}'
    + '#bgate .g-sub{font-size:10.5px;color:var(--g-mute)}'
    + '#bgate .g-eye{font-size:11px;color:var(--g-mute);margin-top:30px;display:flex;align-items:center;gap:8px}'
    + '#bgate .g-eye:before{content:"";width:18px;height:1.5px;background:#4F46E5;display:block}'
    + '#bgate h1{font-family:"Noto Kufi Arabic",sans-serif;font-size:32px;line-height:1.4;font-weight:700;margin-top:12px}'
    + '#bgate .g-lede{margin-top:12px;font-size:13.5px;color:var(--g-ink2);line-height:1.9;max-width:33ch}'
    + '#bgate .g-cards{margin-top:24px;display:flex;flex-direction:column;gap:12px}'
    + '#bgate .g-card{position:relative;display:block;padding:20px;color:var(--g-on);min-height:170px;overflow:hidden;text-decoration:none}'
    + '#bgate .g-card.is{background:var(--g-card)}'
    + '#bgate .g-card.acc{background:#4F46E5;--g-on:#F7F6F3;--g-on2:#E6E3DC}'
    + '#bgate .g-pat{position:absolute;inset:0;opacity:.16;pointer-events:none}'
    + '#bgate .g-card.is .g-pat{background-image:repeating-linear-gradient(90deg,transparent 0 22px,rgba(246,242,232,.55) 22px 23px)}'
    + '#bgate .g-card.acc .g-pat{background-image:repeating-linear-gradient(0deg,transparent 0 21px,rgba(246,242,232,.5) 21px 22px)}'
    + '#bgate .g-inner{position:relative;display:flex;flex-direction:column;height:100%;min-height:130px}'
    + '#bgate .g-lab{font-size:9.5px;letter-spacing:.16em;color:var(--g-on2);display:flex;justify-content:space-between}'
    + '#bgate .g-lab .ar{font-family:"Noto Sans Arabic",sans-serif;letter-spacing:0;font-size:10.5px}'
    + '#bgate h2{font-family:"Noto Kufi Arabic",sans-serif;font-size:26px;font-weight:700;line-height:1.35;margin-top:10px}'
    + '#bgate .g-branch{font-size:12px;color:var(--g-on2);margin-top:2px}'
    + '#bgate .g-foot{margin-top:auto;padding-top:14px;display:flex;align-items:center;justify-content:space-between;'
    + 'border-top:1px solid rgba(246,242,232,.25)}'
    + '#bgate .g-foot span{font-size:10.5px;color:var(--g-on2)}'
    + '#bgate .g-foot b{font-family:"Noto Kufi Arabic",sans-serif;font-size:11.5px;font-weight:600}'
    + '#bgate .g-legal{margin-top:20px;font-size:10px;color:var(--g-mute);line-height:1.8;border-top:1px solid var(--g-line);padding-top:12px}'
    + '@media(min-width:820px){'
    + '#bgate{padding:34px 44px}'
    + '#bgate .g-in{max-width:1080px}'
    + '#bgate h1{font-size:52px;margin-top:14px}'
    + '#bgate .g-lede{font-size:16px;max-width:44ch;margin-top:16px}'
    + '#bgate .g-cards{flex-direction:row;gap:18px;margin-top:40px}'
    + '#bgate .g-card{flex:1;min-height:300px;padding:26px}'
    + '#bgate .g-inner{min-height:248px}'
    + '#bgate h2{font-size:38px;margin-top:14px}'
    + '#bgate .g-branch{font-size:14px}'
    + '#bgate .g-lab{font-size:11px}'
    + '#bgate .g-lab .ar{font-size:12px}'
    + '}';

  function build() {
    var st = document.createElement('style');
    st.textContent = CSS;
    document.documentElement.appendChild(st);

    var wrap = document.createElement('div');
    wrap.id = 'bgate';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'اختيار الفرع');
    wrap.innerHTML =
      '<div class="g-in">' +
      '<div class="g-top"><div class="g-mark">م.ع</div><div class="g-txt">' +
      '<span class="g-inst">المعهد العالي للدراسات المتطورة</span>' +
      '<span class="g-sub">ملازم الفرقة الأولى · 2026 / 2027</span></div></div>' +
      '<p class="g-eye">الموقع بيخدم فرعين</p>' +
      '<h1>انت في أنهي فرع؟</h1>' +
      '<p class="g-lede">كل فرع له مواده وملازمه لوحده. اختار فرعك، والموقع هيفتكر اختيارك، وتقدر تغيّره من فوق في أي وقت.</p>' +
      '<div class="g-cards">' +
      '<a class="g-card is" href="#haram" data-pick="haram"><div class="g-pat"></div><div class="g-inner">' +
      '<div class="g-lab"><span class="ar">الشعبة</span><span>INFORMATION SYSTEMS</span></div>' +
      '<h2>نظم المعلومات</h2><div class="g-branch">فرع الهرم</div>' +
      '<div class="g-foot"><span>المواد والفيديوهات والاختبارات</span><b>افتح المواد ←</b></div>' +
      '</div></a>' +
      '<a class="g-card acc" href="#qat" data-pick="qat"><div class="g-pat"></div><div class="g-inner">' +
      '<div class="g-lab"><span class="ar">الشعبة</span><span>ACCOUNTING</span></div>' +
      '<h2>المحاسبة</h2><div class="g-branch">فرع القطامية</div>' +
      '<div class="g-foot"><span>ملازم وملاحظات وآراء</span><b>افتح المواد ←</b></div>' +
      '</div></a>' +
      '</div>' +
      '<p class="g-legal">موقع طلابي مستقل، مش تابع لإدارة المعهد. إعداد وتنظيم: يوسف أحمد · 01067121687</p>' +
      '</div>';

    document.documentElement.appendChild(wrap);
    document.documentElement.style.overflow = 'hidden';

    wrap.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('[data-pick]') : null;
      if (!a) return;
      e.preventDefault();
      var pick = a.getAttribute('data-pick');
      set(pick);
      if (pick === 'qat') { location.href = QAT; return; }
      wrap.parentNode.removeChild(wrap);
      document.documentElement.style.overflow = '';
      pill();
      if (forced) {
        var u = location.href.replace(/([?&])choose=1(&|$)/, function (m, a1, a2) { return a2 ? a1 : ''; })
          .replace(/[?&]$/, '');
        history.replaceState(null, '', u);
      }
    }, false);
  }

  decide();
})();
