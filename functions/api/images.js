// Lolicon API 会拒绝带 Origin/Referer 的浏览器直连请求（403），
// 所以经 Pages Function 在服务端转发，浏览器只请求同源 /api/images。
const UPSTREAM = 'https://api.lolicon.app/setu/v2';
const ALLOWED_SIZES = new Set(['original', 'regular', 'small', 'thumb', 'mini']);

export async function onRequestGet({ request }) {
  const incoming = new URL(request.url).searchParams;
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
    return Response.json(
      { error: `upstream HTTP ${upstream?.status ?? 'unknown'}`, data: [] },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const body = await upstream.text();
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
