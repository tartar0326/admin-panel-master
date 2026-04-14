const ALLOWED_TAGS = new Set([
  'p', 'br', 'b', 'i', 'u', 's', 'strong', 'em',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
  'a', 'img',
  'div', 'span', 'blockquote', 'pre', 'code',
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href', 'target', 'rel']),
  img: new Set(['src', 'alt', 'width', 'height', 'style']),
  td: new Set(['colspan', 'rowspan', 'style']),
  th: new Set(['colspan', 'rowspan', 'style']),
  div: new Set(['style', 'class']),
  span: new Set(['style', 'class']),
  p: new Set(['style']),
};

export function sanitizeHTML(html: string): string {
  if (!html) return '';
  if (typeof window === 'undefined') {
    return html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  function sanitizeNode(node: Node): void {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        const tagName = el.tagName.toLowerCase();

        if (!ALLOWED_TAGS.has(tagName)) {
          const fragment = document.createDocumentFragment();
          Array.from(el.childNodes).forEach((c) => fragment.appendChild(c.cloneNode(true)));
          node.replaceChild(fragment, el);
          continue;
        }

        const allowedAttrs = ALLOWED_ATTRS[tagName] ?? new Set<string>();
        Array.from(el.attributes).forEach((attr) => {
          if (!allowedAttrs.has(attr.name)) {
            el.removeAttribute(attr.name);
          }
        });

        sanitizeNode(el);
      }
    }
  }

  sanitizeNode(doc.body);
  return doc.body.innerHTML;
}
