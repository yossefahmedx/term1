const V = 'term1-2026-12-06-v36';
const CORE = ['./', 'index.html', 'logo.png', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
    e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
    e.waitUntil(
        caches.keys()
            .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', e => {
    const u = new URL(e.request.url);
    if (e.request.method !== 'GET' || u.origin !== location.origin) return;
    if (/\.mp4$/.test(u.pathname)) return;
    if (e.request.mode === 'navigate') {
        e.respondWith(
            fetch(e.request, { cache: 'no-cache' })
                .then(r => {
                    const cp = r.clone();
                    caches.open(V).then(c => c.put('index.html', cp));
                    return r;
                })
                .catch(() => caches.match('index.html'))
        );
        return;
    }
    e.respondWith(
        caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
            const cp = r.clone();
            caches.open(V).then(c => c.put(e.request, cp));
            return r;
        }))
    );
});

self.addEventListener('push', e => {
    let d = {};
    try { d = e.data ? e.data.json() : {}; } catch (_) {}
    e.waitUntil(self.registration.showNotification(d.title || 'مراجعة الترم', {
        body: d.body || '',
        icon: 'icon-192.png',
        badge: 'icon-192.png',
        dir: 'rtl',
        lang: 'ar',
        tag: d.tag || 'term1-reminder',
        data: { url: d.url || './' }
    }));
});

self.addEventListener('notificationclick', e => {
    e.notification.close();
    const u = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
    e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
        for (const c of cs) {
            if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
                if ('navigate' in c) c.navigate(u).catch(() => {});
                return c.focus();
            }
        }
        return clients.openWindow(u);
    }));
});
