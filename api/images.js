// Lolicon API 拒绝带 Origin/Referer 的浏览器直连、也拒绝 Cloudflare 出口，
// 所以经 Vercel Function 转发；只允许 Beauty 站跨域调用。
const UPSTREAM = 'https://api.lolicon.app/setu/v2';
const ALLOWED_SIZES = new Set(['original', 'regular', 'small', 'thumb', 'mini']);
const ALLOWED_ORIGINS = new Set([
  'https://beauty.openserve.cloud',
  'https://beauty-80u.pages.dev',
]);

export default async function handler(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'method not allowed', data: [] });

  const incoming = new URL(req.url, 'https://beauty-api-proxy.vercel.app').searchParams;
  const params = new URLSearchParams();
  params.set('r18', '0');
  const num = Math.min(Math.max(parseInt(incoming.get('num') || '20', 10) || 20, 1), 20);
  params.set('num', String(num));
  const sizes = incoming.getAll('size').filter((s) => ALLOWED_SIZES.has(s));
  (sizes.length ? sizes : ['regular', 'original']).forEach((s) => params.append('size', s));
  const tag = incoming.get('tag');
  if (tag) params.append('tag', tag.slice(0, 64));
  const dateBefore = incoming.get('dateBefore');
  if (dateBefore && /^\d+$/.test(dateBefore)) params.set('dateBefore', dateBefore);

  let upstream = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    upstream = await fetch(`${UPSTREAM}?${params.toString()}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Beauty/2.0)' },
    });
    if (upstream.ok) break;
    if (upstream.status !== 403 && upstream.status !== 429) break;
    await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
  }
  if (!upstream || !upstream.ok) {
    return res.status(502).json({ error: `upstream HTTP ${upstream?.status ?? 'unknown'}`, data: [] });
  }
  const body = await upstream.text();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(body);
}
