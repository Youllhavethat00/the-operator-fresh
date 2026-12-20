// Runs the existing Vercel-style handlers in api/*.ts as Cloudflare Pages Functions,
// so both hosts share one copy of the server code.
/* eslint-disable @typescript-eslint/no-explicit-any */

type Handler = (req: any, res: any) => unknown;
type Ctx = { request: Request; env: Record<string, unknown>; params: Record<string, string | string[]> };

export function adapt(handler: Handler, extraQuery?: (params: Ctx['params']) => Record<string, string>) {
  return async (ctx: Ctx): Promise<Response> => {
    const { request, env, params } = ctx;
    const g = globalThis as any;
    g.process = g.process || { env: {} };
    g.process.env = g.process.env || {};
    for (const [k, v] of Object.entries(env)) if (typeof v === 'string') g.process.env[k] = v;

    const url = new URL(request.url);
    const raw = request.method === 'GET' || request.method === 'HEAD' ? '' : await request.text();
    const headers: Record<string, string> = {};
    request.headers.forEach((v, k) => { headers[k] = v; });
    let body: unknown = undefined;
    if (raw && (headers['content-type'] || '').includes('application/json')) {
      try { body = JSON.parse(raw); } catch { body = undefined; }
    }
    const query: Record<string, string> = Object.fromEntries(url.searchParams);
    Object.assign(query, extraQuery ? extraQuery(params) : {});
    const bytes = new TextEncoder().encode(raw);
    const req = {
      method: request.method, headers, body, query, url: url.pathname + url.search,
      async *[Symbol.asyncIterator]() { if (bytes.length) yield bytes; },
    };

    let status = 200;
    const out = new Headers();
    let settle!: (r: Response) => void;
    const done = new Promise<Response>((r) => { settle = r; });
    const finish = (b: BodyInit | null) => settle(new Response(status === 204 || status === 304 ? null : b, { status, headers: out }));
    const res: any = {
      setHeader(k: string, v: unknown) { out.set(k, String(v)); return res; },
      status(s: number) { status = s; return res; },
      json(o: unknown) { if (!out.has('content-type')) out.set('content-type', 'application/json; charset=utf-8'); finish(JSON.stringify(o)); return res; },
      send(b: unknown) { finish(b == null ? null : typeof b === 'string' ? b : JSON.stringify(b)); return res; },
      end(b?: string) { finish(b ?? null); return res; },
    };
    try {
      await handler(req, res);
    } catch (err) {
      console.error('[functions] handler error:', err);
      status = 500;
      finish(JSON.stringify({ error: 'Something went wrong. Try again.' }));
    }
    finish(null); // no-op if the handler already answered
    return done;
  };
}
