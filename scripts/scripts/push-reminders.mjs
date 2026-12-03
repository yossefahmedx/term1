// One friendly reminder to an opted-in device that has been away from the site for 2+ days.
// Runs from GitHub Actions (free). No Google service-account key and no firebase-admin:
// it signs in as a dedicated Firebase Auth "bot" user that Firestore rules allow to touch ONLY
// the push and pushstate collections (see firestore.rules).
import * as webpush from 'web-push';

const H = 3600e3;
const SITE = 'https://yossefahmedx.github.io/term1/';
export const PROJECT = 'term1-reviews';
export const WEB_KEY = 'AIzaSyD-btNh9-bVO4NhtIuDP8pFbqathIsPGhU'; // public web API key, same as the site
export const BOT_EMAIL = 'push-bot@term1-reviews.example';
export const VAPID_PUBLIC = 'BGQYqLwxF6Yilbe4cmVGzZ2xFXscs4xPNQwA8iHzQsWqcHOeq1QumC8w3T5UByJkpCW8Trant5SGLYAElK54Lpg';
// The site refreshes "last" at most once an hour, so 48h of real absence is at least 49h on record.
// 50h leaves a safety margin. Never lower this outside a single-device pilot.
export const MIN_HOURS = 50;
export const STALE_DAYS = 60;

const MSG = [
  { title: 'وحشتنا في مراجعة الترم', body: 'بقالك يومين مدخلتش. 10 أسئلة بس النهارده هيرجعوك للإيقاع.' },
  { title: 'الامتحانات قربت', body: 'خد 10 دقايق النهارده وكمّل من مكانك. خطوة صغيرة أحسن من مفيش.' },
  { title: 'يلا نكمّل؟', body: 'يومين من غير مذاكرة. ابدأ بـ10 أسئلة خفيفة وهترجع للإيقاع بسرعة.' },
];

export function pick(id, now) {
  let h = Math.floor(now / (24 * H));
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return MSG[h % MSG.length];
}

// Minimal Firestore REST client. base ends with /documents, token is a Firebase ID token.
export function fsClient(base, token) {
  const H_ = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
  const call = async (method, path, body) => {
    const r = await fetch(base + path, { method, headers: H_, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(method + ' ' + path.split('?')[0] + ' -> ' + r.status);
    return r.json();
  };
  const idOf = d => d.name.split('/').pop();
  return {
    async list(col) {
      const out = []; let tok = '';
      do {
        const j = await call('GET', '/' + col + '?pageSize=300' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''));
        (j && j.documents || []).forEach(d => out.push({ id: idOf(d), f: d.fields || {} }));
        tok = j && j.nextPageToken || '';
      } while (tok);
      return out;
    },
    async getAt(id) { const d = await call('GET', '/pushstate/' + id); return d && d.fields && d.fields.at ? Number(d.fields.at.integerValue) : null; },
    async setAt(id, at) { await call('PATCH', '/pushstate/' + id, { fields: { at: { integerValue: String(at) } } }); },
    async del(col, id) { await call('DELETE', '/' + col + '/' + id); },
  };
}

// opts: { fs, send, now, minHours, pilotUid, force, log }
export async function run({ fs, send, now = Date.now(), minHours = MIN_HOURS, pilotUid = '', force = false, log = console.log }) {
  if ((force || minHours < MIN_HOURS) && !pilotUid) throw new Error('force/min_hours below ' + MIN_HOURS + ' need a pilot uid');
  const docs = await fs.list('push');
  const res = { total: docs.length, sent: 0, skipped: 0, removed: 0, failed: 0, stale: 0, orphanState: 0 };
  const ids = new Set(docs.map(d => d.id));
  for (const d of docs) {
    const id = d.id;
    const endpoint = d.f.endpoint && d.f.endpoint.stringValue, p256dh = d.f.p256dh && d.f.p256dh.stringValue,
      auth = d.f.auth && d.f.auth.stringValue, last = Number(d.f.last && d.f.last.integerValue);
    if (!endpoint || !p256dh || !auth || !Number.isFinite(last)) { res.skipped++; continue; }
    if (now - last > STALE_DAYS * 24 * H) { await fs.del('push', id); await fs.del('pushstate', id); ids.delete(id); res.stale++; continue; }
    if (pilotUid && id !== pilotUid) { res.skipped++; continue; }
    const away = now - last;
    if (!force && away < minHours * H) { res.skipped++; continue; }
    const at = await fs.getAt(id);
    if (!force && at !== null && at >= last) { res.skipped++; continue; } // already reminded for this absence
    const m = pick(id, now);
    const payload = JSON.stringify({ title: m.title, body: m.body, url: './#/daily', tag: 'term1-reminder' });
    try {
      await send({ endpoint, keys: { p256dh, auth } }, payload);
      if (!force) await fs.setAt(id, now);
      res.sent++;
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) {
        await fs.del('push', id); await fs.del('pushstate', id); ids.delete(id); res.removed++;
      } else { res.failed++; log('send failed', id.slice(0, 6), e && e.statusCode); }
    }
  }
  // state for devices that opted out is removed here (the site can only delete its own push doc)
  for (const s of await fs.list('pushstate')) if (!ids.has(s.id)) { await fs.del('pushstate', s.id); res.orphanState++; }
  log(JSON.stringify(res));
  return res;
}

const isMain = process.argv[1] && process.argv[1].endsWith('push-reminders.mjs');
if (isMain) {
  const pw = process.env.PUSH_BOT_PASSWORD;
  if (!pw || !process.env.VAPID_PRIVATE_KEY) throw new Error('missing secrets');
  const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + WEB_KEY, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Referer: 'https://yossefahmedx.github.io/term1/' },
    body: JSON.stringify({ email: BOT_EMAIL, password: pw, returnSecureToken: true }),
  });
  if (!r.ok) throw new Error('bot sign-in failed ' + r.status);
  const { idToken } = await r.json();
  webpush.setVapidDetails(SITE, VAPID_PUBLIC, process.env.VAPID_PRIVATE_KEY);
  const mh = parseFloat(process.env.MIN_HOURS || '');
  const res = await run({
    fs: fsClient('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents', idToken),
    send: (sub, payload) => webpush.sendNotification(sub, payload, { TTL: 86400, urgency: 'normal' }),
    minHours: Number.isFinite(mh) ? mh : MIN_HOURS,
    pilotUid: (process.env.PILOT_UID || '').trim(),
    force: process.env.FORCE === 'true',
  });
  if (res.failed > 0 && res.sent === 0) process.exit(1);
}
