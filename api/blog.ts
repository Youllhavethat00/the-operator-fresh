import type { VercelRequest, VercelResponse } from '@vercel/node';
import sanitizeHtml from 'sanitize-html';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { handleBlog, fallbackShell, SITE, BODY_MARKER } from './_blog-core.js';

// Vercel entry for /blog, /blog/:slug and /blog-sitemap.xml (see vercel.json).
// The HeyCatch key is read from the HEYCATCH_API_KEY setting and never reaches the browser.

let shellCache: { html: string; at: number } | null = null;

function localShell() {
  let css = '';
  try { css = readFileSync(path.join(process.cwd(), 'src', 'marketing.css'), 'utf8'); } catch { /* styles are a nicety */ }
  return fallbackShell(css);
}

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
    return localShell();
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const r = await handleBlog({
    slug: typeof req.query.slug === 'string' ? req.query.slug : '',
    format: typeof req.query.format === 'string' ? req.query.format : '',
    key: process.env.HEYCATCH_API_KEY,
    loadShell: () => getShell(req),
    sanitize: cleanArticleHtml,
  });
  for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v);
  return res.status(r.status).send(r.body);
}
