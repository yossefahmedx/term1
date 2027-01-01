/* القطامية — تحديث تلقائي: الشبكة الأول للأكواد، والكاش للسرعة وعدم الاتصال */
var C = 'qat-v8';
var CORE = ['./', './index.html', './explain.js', './app-v5.js', './bank.js', './style-v5.css', './manifest.webmanifest', './icon.svg'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(C).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function fresh(req) {
  return fetch(req, { cache: 'no-store' }).then(function (res) {
    if (res && res.ok) { var cp = res.clone(); caches.open(C).then(function (c) { c.put(req, cp); }); }
    return res;
  });
}
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  if (r.url.indexOf('firestore.googleapis.com') >= 0 || r.url.indexOf('identitytoolkit.googleapis.com') >= 0) return;
  var url = r.url.split('?')[0];
  var isCode = r.mode === 'navigate' || /\.(html|js|css|webmanifest)$/.test(url) || url.charAt(url.length - 1) === '/';
  if (isCode) {
    e.respondWith(fresh(r).catch(function () {
      return caches.match(r).then(function (h) { return h || caches.match('./index.html'); });
    }));
    return;
  }
  e.respondWith(caches.match(r).then(function (hit) {
    var net = fresh(r).catch(function () { return hit; });
    return hit || net;
  }));
});

/* تنبيه الغياب: رسالة واحدة بعد يومين من غير زيارة */
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {}; }
  var title = d.title || 'وحشتنا في مراجعة الترم';
  var body = d.body || 'بقالك يومين مدخلتش. 10 أسئلة بس النهارده هيرجعوك للإيقاع.';
  e.waitUntil(self.registration.showNotification(title, {
    body: body,
    tag: d.tag || 'qat-reminder',
    icon: './icon.svg',
    badge: './icon.svg',
    dir: 'rtl',
    lang: 'ar',
    data: { url: './#/daily' }
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './#/daily';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf(self.registration.scope) === 0) { try { list[i].focus(); } catch (err) { } return; }
    }
    return clients.openWindow(url);
  }));
});
