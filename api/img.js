// 图片转发：i.pixiv.re 直连国内很慢，经 Vercel 转发并允许浏览器缓存。
// 只允许转发 i.pixiv.re 的图片，避免变成开放代理。
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  const u = new URL(req.url, 'https://beauty-api.openserve.cloud').searchParams.get('u');
  let target;
  try {
    target = new URL(u || '');
  } catch {
    return res.status(400).end();
  }
  if (target.protocol !== 'https:' || target.hostname !== 'i.pixiv.re') {
    return res.status(400).end();
  }
  const upstream = await fetch(target.toString(), {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Beauty/2.0)' },
  });
  if (!upstream.ok || !upstream.body) return res.status(502).end();
  res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, immutable');
  const buf = Buffer.from(await upstream.arrayBuffer());
  return res.status(200).send(buf);
}
