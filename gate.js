/* اختيار الفرع — بيشتغل قبل ما تطبيق الموقع يبدأ */
(function () {
  'use strict';
  var KEY = 'term1.branch.v1';
  var QAT = 'qatamiya/';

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

  /* زر صغير ثابت بيخلي أي حد يغيّر فرعه من غير ما يفتح سؤال الفرع من الأول */
  function pill() {
    if (document.getElementById('bswitch')) return;
    var b = document.createElement('button');
    b.id = 'bswitch';
    b.type = 'button';
    b.textContent = 'تغيير الفرع';
    b.setAttribute('style', 'position:fixed;bottom:10px;left:10px;z-index:2147482000;'
      + 'font:600 10px/1 "Noto Kufi Arabic",system-ui,sans-serif;color:#7A7263;background:#F6F2E8;'
      + 'border:1px solid #DAD1BF;padding:6px 9px;border-radius:2px;cursor:pointer;opacity:.7;'
      + 'box-shadow:0 1px 2px rgba(20,24,29,.08);transition:opacity .2s');
    setTimeout(function () { if (b.parentNode) b.style.opacity = '.4'; }, 8000);
    b.addEventListener('mouseenter', function () { b.style.opacity = '1'; }, false);
    b.addEventListener('click', function () { b.remove(); openChooser(); }, false);
    document.documentElement.appendChild(b);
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
    + '#bgate{position:fixed;inset:0;z-index:2147483000;background:#F6F2E8;color:#14181D;'
    + 'font-family:"Noto Sans Arabic",system-ui,-apple-system,sans-serif;overflow:auto;-webkit-overflow-scrolling:touch;'
    + 'padding:22px 22px 30px;box-sizing:border-box}'
    + '#bgate *{box-sizing:border-box;margin:0;padding:0}'
    + '#bgate .g-in{max-width:430px;margin:0 auto}'
    + '#bgate .g-top{display:flex;align-items:center;gap:10px;padding-bottom:16px;border-bottom:1px solid #DAD1BF}'
    + '#bgate .g-mark{width:34px;height:34px;flex:0 0 34px;border:1.5px solid #A3302A;color:#A3302A;'
    + 'display:flex;align-items:center;justify-content:center;font-family:"Noto Kufi Arabic",sans-serif;font-size:11px;font-weight:700}'
    + '#bgate .g-txt{display:flex;flex-direction:column;line-height:1.35}'
    + '#bgate .g-inst{font-family:"Noto Kufi Arabic",sans-serif;font-size:11.5px;font-weight:600}'
    + '#bgate .g-sub{font-size:10.5px;color:#7A7263}'
    + '#bgate .g-eye{font-size:11px;color:#7A7263;margin-top:30px;display:flex;align-items:center;gap:8px}'
    + '#bgate .g-eye:before{content:"";width:18px;height:1.5px;background:#A3302A;display:block}'
    + '#bgate h1{font-family:"Noto Kufi Arabic",sans-serif;font-size:32px;line-height:1.4;font-weight:700;margin-top:12px}'
    + '#bgate .g-lede{margin-top:12px;font-size:13.5px;color:#3B3A34;line-height:1.9;max-width:33ch}'
    + '#bgate .g-cards{margin-top:24px;display:flex;flex-direction:column;gap:12px}'
    + '#bgate .g-card{position:relative;display:block;padding:20px;color:#F6F2E8;min-height:170px;overflow:hidden;text-decoration:none}'
    + '#bgate .g-card.is{background:#14243C}'
    + '#bgate .g-card.acc{background:#A3302A}'
    + '#bgate .g-pat{position:absolute;inset:0;opacity:.16;pointer-events:none}'
    + '#bgate .g-card.is .g-pat{background-image:repeating-linear-gradient(90deg,transparent 0 22px,rgba(246,242,232,.55) 22px 23px)}'
    + '#bgate .g-card.acc .g-pat{background-image:repeating-linear-gradient(0deg,transparent 0 21px,rgba(246,242,232,.5) 21px 22px)}'
    + '#bgate .g-inner{position:relative;display:flex;flex-direction:column;height:100%;min-height:130px}'
    + '#bgate .g-lab{font-size:9.5px;letter-spacing:.16em;color:#E3DCCB;display:flex;justify-content:space-between}'
    + '#bgate .g-lab .ar{font-family:"Noto Sans Arabic",sans-serif;letter-spacing:0;font-size:10.5px}'
    + '#bgate h2{font-family:"Noto Kufi Arabic",sans-serif;font-size:26px;font-weight:700;line-height:1.35;margin-top:10px}'
    + '#bgate .g-branch{font-size:12px;color:#E3DCCB;margin-top:2px}'
    + '#bgate .g-foot{margin-top:auto;padding-top:14px;display:flex;align-items:center;justify-content:space-between;'
    + 'border-top:1px solid rgba(246,242,232,.25)}'
    + '#bgate .g-foot span{font-size:10.5px;color:#E3DCCB}'
    + '#bgate .g-foot b{font-family:"Noto Kufi Arabic",sans-serif;font-size:11.5px;font-weight:600}'
    + '#bgate .g-legal{margin-top:20px;font-size:10px;color:#7A7263;line-height:1.8;border-top:1px solid #DAD1BF;padding-top:12px}'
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
