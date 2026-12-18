import type { VercelRequest, VercelResponse } from '@vercel/node';
import sanitizeHtml from 'sanitize-html';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// ---------------------------------------------------------------------------
// The Operator blog: /blog, /blog/:slug and /blog-sitemap.xml (see vercel.json).
// Articles come from HeyCatch and are rendered here on the server, so search
// engines get the full text. The HeyCatch key is read from the HEYCATCH_API_KEY
// setting in Vercel and never reaches the browser.
// Page chrome (header, footer, styles, analytics) comes from dist/blog-shell.html,
// which scripts/build-marketing.mjs builds from the same template as the rest of
// the public site.
// ---------------------------------------------------------------------------

const SITE = 'https://iamtheoperator.com';
const API_BASE = 'https://api.heycatch.ai/v1';
const SHELL_PLACEHOLDER_URL = `${SITE}/blog-shell`;
const BODY_MARKER = '<!-- BLOG BODY -->';
const RTL_LANGS = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'yi', 'dv', 'ku', 'sd', 'ug']);

type ArticleSummary = {
  id: string;
  slug: string;
  title: string;
  meta_description?: string;
  published?: string;
  updated?: string;
  published_at?: string;
  updated_at?: string;
  read_time?: number;
  keywords?: string[];
  language?: string;
  featured_image?: string;
  hero_image_url?: string;
};
type Article = ArticleSummary & { content_html?: string; jsonLd?: Record<string, unknown> | null };

class HeyCatchError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

const esc = (s: unknown) => String(s ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

// ---------- HeyCatch API ----------

async function heycatch<T>(pathname: string, params: Record<string, string> = {}): Promise<T> {
  const key = process.env.HEYCATCH_API_KEY;
  if (!key) throw new HeyCatchError(0, 'HEYCATCH_API_KEY is not set');
  const url = new URL(API_BASE + pathname);
  url.searchParams.set('key', key);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    if (r.status === 429 && attempt === 0) {
      const wait = Math.min(Number(r.headers.get('retry-after')) || 1, 3);
      await new Promise((ok) => setTimeout(ok, wait * 1000));
      continue;
    }
    if (!r.ok) throw new HeyCatchError(r.status, `HeyCatch ${r.status}`);
    return (await r.json()) as T;
  }
  throw new HeyCatchError(429, 'HeyCatch rate limited');
}

async function listArticles(): Promise<ArticleSummary[]> {
  const all: ArticleSummary[] = [];
  for (let offset = 0; offset < 1000; offset += 50) {
    const page = await heycatch<{ articles?: ArticleSummary[]; total?: number }>('/articles', { limit: '50', offset: String(offset) });
    const items = Array.isArray(page.articles) ? page.articles : [];
    all.push(...items);
    if (items.length < 50 || all.length >= (page.total ?? 0)) break;
  }
  return all
    .filter((a) => a && a.slug && a.title)
    .sort((a, b) => dateOf(b).localeCompare(dateOf(a)));
}

const getArticle = (slug: string) => heycatch<Article>(`/articles/${encodeURIComponent(slug)}`);

const dateOf = (a: ArticleSummary) => a.published_at || a.published || a.updated_at || a.updated || '';

function prettyDate(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

// ---------- Article HTML ----------

function cleanArticleHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'mark', 'small', 'sub', 'sup',
      'ul', 'ol', 'li', 'blockquote', 'q', 'cite', 'code', 'pre', 'a', 'img', 'figure', 'figcaption',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'details', 'summary', 'div', 'span', 'section', 'aside',
    ],
    allowedAttributes: {
      '*': ['id', 'lang', 'dir'],
      a: ['href', 'title', 'rel', 'target'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      th: ['colspan', 'rowspan', 'scope'],
      td: ['colspan', 'rowspan'],
      ol: ['start'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href || '';
        const external = /^https?:\/\//i.test(href) && !href.startsWith(SITE);
        return { tagName, attribs: external ? { ...attribs, rel: 'noopener', target: '_blank' } : attribs };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } }),
    },
  });
}

function tableOfContents(html: string) {
  const items: { id: string; text: string }[] = [];
  const re = /<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[1].toLowerCase() === 'faq') continue;
    const text = m[2].replace(/<[^>]+>/g, '').trim();
    if (text) items.push({ id: m[1], text });
  }
  if (items.length < 2) return '';
  return `<nav class="toc" aria-label="On this page"><p class="toc-title">On this page</p><ol>${
    items.map((i) => `<li><a href="#${encodeURIComponent(i.id)}">${i.text}</a></li>`).join('')
  }</ol></nav>`;
}

// ---------- Page shell ----------

let shellCache: { html: string; at: number } | null = null;

function fallbackShell() {
  let css = '';
  try { css = readFileSync(path.join(process.cwd(), 'src', 'marketing.css'), 'utf8'); } catch { /* styles are a nicety */ }
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>%%TITLE%%</title><meta name="description" content="%%DESCRIPTION%%" /><link rel="canonical" href="${SHELL_PLACEHOLDER_URL}" />
<meta property="og:title" content="%%TITLE%%" /><meta property="og:description" content="%%DESCRIPTION%%" />
<meta property="og:type" content="website" /><meta property="og:url" content="${SHELL_PLACEHOLDER_URL}" />
<meta property="og:image" content="${SITE}/planner-social.jpg" />
<meta name="twitter:card" content="summary_large_image" /><meta name="twitter:image" content="${SITE}/planner-social.jpg" />
<meta name="twitter:title" content="%%TITLE%%" /><meta name="twitter:description" content="%%DESCRIPTION%%" />
<meta name="theme-color" content="#101113" /><link rel="icon" href="/favicon-32.png" /><style>${css}</style></head>
<body><a class="skip" href="#content">Skip to content</a>
<header class="top"><a class="brand" href="/"><img src="/icon-192.png" alt="" width="34" height="34" />THE OPERATOR</a><nav class="nav" aria-label="Main navigation"><a href="/#how">How it works</a><a href="/faq">FAQ</a><a href="/blog">Blog</a><a href="/about">About</a><a href="/app?auth=signin">Sign in</a></nav></header>
<main id="content">${BODY_MARKER}</main>
<footer class="footer"><div><strong>The Operator</strong><br />Built for independent operators · <a href="/about">About Tyler</a></div><nav class="footer-links" aria-label="Footer navigation"><a href="/features">Features</a><a href="/faq">FAQ</a><a href="/blog">Blog</a><a href="/about">About</a><a href="/changelog">Changelog</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav></footer>
</body></html>`;
}

async function getShell(req: VercelRequest): Promise<string> {
  if (shellCache && Date.now() - shellCache.at < 5 * 60 * 1000) return shellCache.html;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  try {
    if (!host) throw new Error('no host');
    const headers: Record<string, string> = {};
    if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) headers['x-vercel-protection-bypass'] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    const r = await fetch(`https://${host}/blog-shell.html`, { headers, signal: AbortSignal.timeout(3000) });
    const html = r.ok ? await r.text() : '';
    if (!html.includes(BODY_MARKER)) throw new Error(`shell ${r.status}`);
    shellCache = { html, at: Date.now() };
    return html;
  } catch {
    return fallbackShell();
  }
}

const BLOG_CSS = `<style>
.blog-intro{max-width:680px}
.post-list{display:grid;gap:14px;margin:30px 0 10px;padding:0;list-style:none}
.post-card{display:block;background:#1b1d20;border:1px solid #34363a;border-radius:9px;padding:22px;text-decoration:none;transition:border-color .15s}
.post-card:hover,.post-card:focus-visible{border-color:#f5a623}
.post-card h2{font-size:22px;line-height:1.3;letter-spacing:-.01em;margin:0 0 8px;color:#f5f4ef}
.post-meta{font-size:13px;color:#a9aba9;margin:0}
.post-meta span+span:before{content:" · "}
.empty{background:#1b1d20;border:1px solid #34363a;border-radius:9px;padding:28px;margin:28px 0}
.back{font-size:14px;text-decoration:none;color:#ffb63d!important}
.post h1{margin-top:18px}
.toc{background:#1b1d20;border:1px solid #34363a;border-radius:9px;padding:18px 22px;margin:26px 0}
.toc-title{font-size:12px;font-weight:750;text-transform:uppercase;letter-spacing:.12em;color:#ffb63d;margin-bottom:8px}
.toc ol{margin:0;padding-left:20px}.toc li{margin:6px 0}
.article-body{font-size:17px}
.article-body h2{scroll-margin-top:20px}
.article-body h3{margin-top:26px}
.article-body ul,.article-body ol{padding-left:22px}
.article-body blockquote{margin:22px 0;border-left:3px solid #f5a623;padding:4px 0 4px 16px;color:#d3d4ce}
.article-body code{background:#24262a;border-radius:4px;padding:1px 5px;font-size:.92em}
.article-body pre{background:#1b1d20;border:1px solid #34363a;border-radius:8px;padding:14px;overflow-x:auto}
.article-body pre code{background:none;padding:0}
.article-body table{width:100%;border-collapse:collapse;margin:20px 0;display:block;overflow-x:auto}
.article-body th,.article-body td{padding:10px;border-bottom:1px solid #3a3b3f;text-align:left;vertical-align:top}
.article-body th{color:#ffb63d}
.article-body img{border-radius:8px;border:1px solid #34363a}
.article-body details{border-bottom:1px solid #333437;padding:12px 0}
.post-end{border-top:1px solid #333437;margin-top:40px;padding-top:30px}
@media(max-width:760px){.article-body{font-size:16px}.post-card{padding:18px}.post-card h2{font-size:19px}}
</style>`;

function render(shell: string, o: {
  title: string; description: string; url: string; body: string; ogType?: string; extraHead?: string; robots?: string;
}) {
  let html = shell
    .replaceAll('%%TITLE%%', esc(o.title))
    .replaceAll('%%DESCRIPTION%%', esc(o.description))
    .replaceAll(SHELL_PLACEHOLDER_URL, o.url)
    .replace(BODY_MARKER, o.body);
  if (o.ogType) html = html.replace('<meta property="og:type" content="website" />', `<meta property="og:type" content="${o.ogType}" />`);
  const head = BLOG_CSS + (o.robots ? `<meta name="robots" content="${o.robots}" />` : '') + (o.extraHead || '');
  return html.replace('</head>', `${head}</head>`);
}

const cta = '<a class="cta" href="/app?auth=signup">Join free – no credit card <span aria-hidden="true">→</span></a>';

function indexBody(articles: ArticleSummary[]) {
  const intro = `<p class="kicker">The Operator blog</p><h1>Plan the work that pays.</h1><p class="lead blog-intro">Practical reads on running your day as a solo operator: priorities, time blocking, sales focus and follow-through.</p>`;
  if (!articles.length) {
    return `<article class="page">${intro}<div class="empty"><h2>New articles are on the way.</h2><p>Check back soon. In the meantime, you can start planning your day.</p>${cta}</div></article>`;
  }
  const items = articles.map((a) => {
    const meta = [prettyDate(dateOf(a)), a.read_time ? `${a.read_time} min read` : ''].filter(Boolean).map((t) => `<span>${esc(t)}</span>`).join('');
    const lang = a.language && a.language !== 'en' ? ` lang="${esc(a.language)}"${RTL_LANGS.has(a.language) ? ' dir="rtl"' : ''}` : '';
    return `<li><a class="post-card" href="/blog/${encodeURIComponent(a.slug)}"${lang}><h2>${esc(a.title)}</h2>${meta ? `<p class="post-meta">${meta}</p>` : ''}</a></li>`;
  }).join('');
  return `<article class="page">${intro}<ul class="post-list">${items}</ul><div class="post-end"><h2>Ready to plan your day?</h2>${cta}</div></article>`;
}

function postBody(a: Article) {
  const content = cleanArticleHtml(a.content_html || '');
  const meta = [
    prettyDate(dateOf(a)) && `<span><time datetime="${esc(dateOf(a))}">${esc(prettyDate(dateOf(a)))}</time></span>`,
    a.read_time ? `<span>${esc(a.read_time)} min read</span>` : '',
  ].filter(Boolean).join('');
  const lang = a.language && a.language !== 'en' ? ` lang="${esc(a.language)}"${RTL_LANGS.has(a.language) ? ' dir="rtl"' : ''}` : '';
  return `<article class="page post"${lang}><a class="back" href="/blog">← All articles</a><h1>${esc(a.title)}</h1>${meta ? `<p class="post-meta">${meta}</p>` : ''}${tableOfContents(content)}<div class="article-body">${content}</div><div class="post-end"><h2>Put this into practice.</h2><p>The Operator is a free daily planner that puts the work that pays you first.</p>${cta}<p class="subcta"><a href="/blog">More articles</a></p></div></article>`;
}

function notFoundBody() {
  return `<article class="page"><p class="kicker">The Operator blog</p><h1>That article isn't here.</h1><p>It may have moved or been taken down.</p><p><a href="/blog">See all articles</a></p></article>`;
}

// ---------- Handler ----------

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const slug = typeof req.query.slug === 'string' ? req.query.slug.trim() : '';
  const format = typeof req.query.format === 'string' ? req.query.format : '';

  if (format === 'sitemap') {
    let articles: ArticleSummary[] = [];
    try { articles = await listArticles(); } catch (e) { console.warn('[blog] sitemap:', (e as Error).message); }
    const urls = [`<url><loc>${SITE}/blog</loc></url>`, ...articles.map((a) => {
      const lastmod = a.updated || a.updated_at || a.published || a.published_at;
      return `<url><loc>${SITE}/blog/${esc(encodeURIComponent(a.slug))}</loc>${lastmod ? `<lastmod>${esc(String(lastmod).slice(0, 10))}</lastmod>` : ''}</url>`;
    })];
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
  }

  const shell = await getShell(req);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (!slug) {
    let articles: ArticleSummary[] = [];
    let failed = false;
    try { articles = await listArticles(); } catch (e) { failed = true; console.warn('[blog] list:', (e as Error).message); }
    res.setHeader('Cache-Control', failed ? 'public, s-maxage=30' : 'public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).send(render(shell, {
      title: 'The Operator Blog – Plan the Work That Pays',
      description: 'Practical reads for solo operators on priorities, time blocking, sales focus and follow-through.',
      url: `${SITE}/blog`,
      body: indexBody(articles),
    }));
  }

  try {
    const a = await getArticle(slug);
    if (!a || !a.title) throw new HeyCatchError(404, 'empty');
    const url = `${SITE}/blog/${encodeURIComponent(a.slug || slug)}`;
    const published = a.published_at || a.published;
    const modified = a.updated_at || a.updated;
    let extraHead = '';
    if (published) extraHead += `<meta property="article:published_time" content="${esc(published)}" />`;
    if (modified) extraHead += `<meta property="article:modified_time" content="${esc(modified)}" />`;
    if (a.jsonLd && typeof a.jsonLd === 'object' && Object.keys(a.jsonLd).length) {
      extraHead += `<script type="application/ld+json">${JSON.stringify(a.jsonLd).replace(/</g, '\\u003c')}</script>`;
    }
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).send(render(shell, {
      title: `${a.title} | The Operator`,
      description: a.meta_description || a.title,
      url,
      ogType: 'article',
      extraHead,
      body: postBody(a),
    }));
  } catch (e) {
    const status = e instanceof HeyCatchError && e.status === 404 ? 404 : 503;
    if (status !== 404) console.warn('[blog] article:', (e as Error).message);
    res.setHeader('Cache-Control', status === 404 ? 'public, s-maxage=60' : 'no-store');
    return res.status(status).send(render(shell, {
      title: status === 404 ? 'Article not found | The Operator' : 'The Operator Blog',
      description: 'The Operator blog.',
      url: `${SITE}/blog`,
      robots: 'noindex',
      body: status === 404 ? notFoundBody()
        : `<article class="page"><p class="kicker">The Operator blog</p><h1>This article didn't load.</h1><p>Please try again in a minute.</p><p><a href="/blog">See all articles</a></p></article>`,
    }));
  }
}
