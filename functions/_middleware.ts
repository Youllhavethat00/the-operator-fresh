// Cloudflare Pages: the short social links (/x, /f, ...) and the planner app's
// own routes (anything without a static page falls back to app.html).
const NAMED: Record<string, string> = { x: 'x', f: 'facebook', i: 'instagram', r: 'reddit', l: 'linkedin', t: 'tiktok', y: 'youtube', h: 'threads', p: 'pinterest' };

export const onRequest = async (ctx: any): Promise<Response> => {
  const { request, next, env } = ctx;
  const url = new URL(request.url);
  const m = /^\/([a-z0-9])\/?$/.exec(url.pathname);
  if (m) {
    const letter = m[1];
    const dest = NAMED[letter]
      ? `/?utm_source=${NAMED[letter]}&utm_campaign=heycatch&utm_content=${letter}`
      : `/?utm_campaign=heycatch&utm_content=${letter}`;
    return Response.redirect(new URL(dest, url).toString(), 307);
  }
  const res = await next();
  const isPage = (request.method === 'GET' || request.method === 'HEAD')
    && !url.pathname.startsWith('/api/') && !/\.[a-z0-9]+$/i.test(url.pathname);
  if (res.status === 404 && isPage) {
    const app = await env.ASSETS.fetch(new Request(new URL('/app', url)));
    return new Response(app.body, { status: 200, headers: app.headers });
  }
  return res;
};
