// Allowlist sanitizer for HeyCatch article HTML, using Cloudflare's built-in HTMLRewriter.
// Mirrors the sanitize-html settings in api/blog.ts.
/* eslint-disable @typescript-eslint/no-explicit-any */
declare const HTMLRewriter: any;

const SITE = 'https://iamtheoperator.com';
const ALLOWED = new Set([
  'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'mark', 'small', 'sub', 'sup',
  'ul', 'ol', 'li', 'blockquote', 'q', 'cite', 'code', 'pre', 'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'details', 'summary', 'div', 'span', 'section', 'aside',
]);
// Removed with everything inside them.
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select',
  'option', 'noscript', 'template', 'svg', 'math', 'link', 'meta', 'base', 'head', 'title', 'frame', 'frameset', 'applet', 'video', 'audio', 'source', 'canvas']);
const ATTRS: Record<string, Set<string>> = {
  '*': new Set(['id', 'lang', 'dir']),
  a: new Set(['href', 'title', 'rel', 'target']),
  img: new Set(['src', 'alt', 'title', 'width', 'height', 'loading']),
  th: new Set(['colspan', 'rowspan', 'scope']),
  td: new Set(['colspan', 'rowspan']),
  ol: new Set(['start']),
};

function safeUrl(v: string) {
  const s = v.trim().replace(/[\u0000-\u001f\s]+/g, '');
  if (s.startsWith('//')) return false;
  const m = /^([a-z][a-z0-9+.-]*):/i.exec(s);
  return !m || ['http', 'https', 'mailto'].includes(m[1].toLowerCase());
}

export async function sanitizeArticle(html: string): Promise<string> {
  const rewriter = new HTMLRewriter()
    .on('*', {
      element(el: any) {
        const tag = String(el.tagName).toLowerCase();
        if (DROP.has(tag)) { el.remove(); return; }
        if (!ALLOWED.has(tag)) { el.removeAndKeepContent(); return; }
        const allowed = ATTRS[tag];
        const names: string[] = [];
        for (const [name] of el.attributes) names.push(String(name).toLowerCase());
        for (const name of names) {
          if (!ATTRS['*'].has(name) && !(allowed && allowed.has(name))) { el.removeAttribute(name); continue; }
          if ((name === 'href' || name === 'src') && !safeUrl(el.getAttribute(name) || '')) el.removeAttribute(name);
        }
        if (tag === 'a') {
          const href = el.getAttribute('href') || '';
          if (/^https?:\/\//i.test(href) && !href.startsWith(SITE)) { el.setAttribute('rel', 'noopener'); el.setAttribute('target', '_blank'); }
        }
        if (tag === 'img') el.setAttribute('loading', 'lazy');
      },
      comments(c: any) { c.remove(); },
    });
  const res = rewriter.transform(new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  return await res.text();
}
