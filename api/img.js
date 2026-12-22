// 图片转发：i.pixiv.re 直连慢且不稳，改从 Pixiv 官方 CDN i.pximg.net 取图
// （带 pixiv Referer 才放行），经 Vercel 转发并允许浏览器/CDN 缓存。
// 只允许转发 i.pixiv.re 的图片路径，避免变成开放代理。
import { Readable } from 'node:stream';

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
  target.hostname = 'i.pximg.net';
  const upstream = await fetch(target.toString(), {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; Beauty/2.0)',
      Referer: 'https://www.pixiv.net/',
    },
  });
  if (!upstream.ok || !upstream.body) return res.status(502).end();
  res.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800, immutable');
  Readable.fromWeb(upstream.body).pipe(res);
}
