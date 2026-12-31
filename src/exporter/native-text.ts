import { createElement } from '../utils';

interface TextLine {
  text: string;
  x: number;
  y: number;
}

/** Read line breaks from the rendered span, including automatic wrapping. */
function measureLines(
  span: HTMLElement,
  toLocal: (x: number, y: number) => SVGPoint,
): TextLine[] {
  const range = span.ownerDocument.createRange();
  if (typeof range.getBoundingClientRect !== 'function') return [];

  // A screen-aligned bounding box gets wider under rotation, but its
  // center still maps to the center of the original line.
  function center() {
    const rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) return null;
    return toLocal(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  // Fallback fonts on the same line can have different glyph metrics.
  const fontSize = Number.parseFloat(window.getComputedStyle(span).fontSize);
  const lineThreshold = Number.isFinite(fontSize) ? fontSize / 2 : 1;
  const lines: TextLine[] = [];
  for (const node of Array.from(span.childNodes)) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    const value = node.textContent ?? '';
    let start = 0;
    let top: number | undefined;

    function finish(end: number) {
      if (end === start) return;
      range.setStart(node, start);
      range.setEnd(node, end);
      const point = center();
      if (point)
        lines.push({ text: value.slice(start, end), x: point.x, y: point.y });
    }

    // Range offsets count UTF-16 units. Iterate code points so we never
    // split a surrogate pair at a wrap boundary.
    let offset = 0;
    for (const char of value) {
      if (char === '\n') {
        finish(offset);
        top = undefined;
        start = ++offset;
        continue;
      }
      range.setStart(node, offset);
      range.setEnd(node, offset + char.length);
      const point = center();
      if (!point) return [];
      if (top !== undefined && Math.abs(point.y - top) > lineThreshold) {
        finish(offset);
        start = offset;
      }
      top = point.y;
      offset += char.length;
    }
    finish(offset);
  }
  return lines;
}

export function createNativeText(
  source: SVGForeignObjectElement,
  toLocal: (x: number, y: number) => SVGPoint,
): SVGTextElement | null {
  // Only the plain span and line breaks produced by createTextElement.
  // Leave custom HTML (images, links, rich text) alone.
  const span = source.firstElementChild as HTMLElement | null;
  if (
    !source.isConnected ||
    source.childElementCount !== 1 ||
    span?.localName !== 'span' ||
    Array.from(span.children).some((child) => child.localName !== 'br')
  )
    return null;

  const lines = measureLines(span, toLocal);
  if (
    !lines.length ||
    lines.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))
  )
    return null;
  const style = window.getComputedStyle(span);
  const text = createElement<SVGTextElement>('text', {
    'font-family': style.fontFamily,
    'font-size': style.fontSize,
    'font-weight': style.fontWeight,
    'font-style': style.fontStyle,
    'letter-spacing': style.letterSpacing,
    fill: style.color,
    opacity: style.opacity || '1',
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
  });
  text.setAttributeNS(
    'http://www.w3.org/XML/1998/namespace',
    'xml:space',
    'preserve',
  );
  for (const attr of Array.from(source.attributes)) {
    if (!['x', 'y', 'width', 'height', 'overflow'].includes(attr.name)) {
      text.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
    }
  }
  for (const { x, y, text: value } of lines) {
    const line = createElement<SVGTSpanElement>('tspan', { x, y });
    line.textContent = value;
    text.appendChild(line);
  }
  return text;
}
