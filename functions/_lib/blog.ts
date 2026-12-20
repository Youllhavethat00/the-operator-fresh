import { handleBlog, fallbackShell, BODY_MARKER } from '../../api/_blog-core';
import { sanitizeArticle } from './sanitize';

type Env = { HEYCATCH_API_KEY?: string; ASSETS: { fetch: (input: Request | string) => Promise<Response> } };

export async function blogResponse(request: Request, env: Env, opts: { slug?: string; format?: string }) {
  const r = await handleBlog({
    ...opts,
    key: env.HEYCATCH_API_KEY,
    sanitize: sanitizeArticle,
    loadShell: async () => {
      try {
        const res = await env.ASSETS.fetch(new Request(new URL('/blog-shell', request.url)));
        const html = res.ok ? await res.text() : '';
        if (html.includes(BODY_MARKER)) return html;
      } catch { /* fall through */ }
      return fallbackShell();
    },
  });
  return new Response(r.body, { status: r.status, headers: r.headers });
}
