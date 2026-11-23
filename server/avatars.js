// Profile pictures for the scene.
//  - /api/avatar?u=<url>  fetches a viewer's picture from TikTok's image servers and caches it.
//    Only TikTok image hosts are allowed, so the server cannot be used to fetch anything else.
//  - /sim-avatar/<n>.svg  a drawn sample face for simulated viewers (to test without a live).

const ALLOWED = ['tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokcdn-eu.com', 'ibyteimg.com', 'byteimg.com', 'muscdn.com', 'tiktokv.com'];
const MAX_BYTES = 1024 * 1024;
const cache = new Map(); // url -> { type, body }

function allowed(u) {
  return u.protocol === 'https:' && ALLOWED.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
}

export async function serveAvatar(req, res, url) {
  let target;
  try { target = new URL(url.searchParams.get('u') || ''); } catch { res.writeHead(400).end(); return; }
  if (!allowed(target)) { res.writeHead(403).end(); return; }
  let hit = cache.get(target.href);
  if (!hit) {
    try {
      const r = await fetch(target.href, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
      const type = r.headers.get('content-type') || '';
      if (!r.ok || !type.startsWith('image/')) throw new Error(`status ${r.status} ${type}`);
      const body = Buffer.from(await r.arrayBuffer());
      if (body.length > MAX_BYTES) throw new Error('too big');
      hit = { type, body };
      cache.set(target.href, hit);
      if (cache.size > 400) cache.delete(cache.keys().next().value); // drop the oldest
    } catch {
      res.writeHead(502).end();
      return;
    }
  }
  res.writeHead(200, { 'Content-Type': hit.type, 'Cache-Control': 'max-age=86400' });
  res.end(hit.body);
}

const SKIN = ['#f9d7b9', '#f1c39b', '#e3ab80', '#c98a5a'];
const HAIR = ['#1f1a1c', '#3b2a20', '#8a5a32', '#c98a4b', '#2d2a4a'];
export function sampleAvatarSvg(n) {
  const hue = (n * 47) % 360;
  const skin = SKIN[n % SKIN.length], hair = HAIR[(n >> 1) % HAIR.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" fill="hsl(${hue},70%,62%)"/>
<circle cx="50" cy="112" r="40" fill="hsl(${(hue + 180) % 360},55%,45%)"/>
<circle cx="50" cy="50" r="24" fill="${skin}"/>
<path d="M25 48 Q26 22 50 22 Q74 22 75 48 Q66 34 50 34 Q34 34 25 48Z" fill="${hair}"/>
<circle cx="41" cy="52" r="3" fill="#2b1d2c"/><circle cx="59" cy="52" r="3" fill="#2b1d2c"/>
<path d="M42 61 Q50 68 58 61" stroke="#2b1d2c" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;
}
