import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ElementTypeEnum } from '../../../src/constants';
import { embedFonts } from '../../../src/exporter/font';
import { exportToSVG, exportToSVGString } from '../../../src/exporter/svg';

vi.mock('../../../src/exporter/font', () => ({
  embedFonts: vi.fn().mockResolvedValue(undefined),
}));

const svgNS = 'http://www.w3.org/2000/svg';

function mockRect(
  element: Element,
  {
    left = 0,
    top = 0,
    width,
    height,
  }: {
    left?: number;
    top?: number;
    width: number;
    height: number;
  },
) {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () =>
      ({
        x: left,
        y: top,
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        toJSON: () => ({}),
      }) as DOMRect,
  });
}

function mockSvgCoordinateSpace(
  svg: SVGSVGElement,
  { scaleX = 1, scaleY = 1 }: { scaleX?: number; scaleY?: number } = {},
) {
  const screenCTM = {
    a: scaleX,
    d: scaleY,
    e: 0,
    f: 0,
    inverse() {
      return {
        a: 1 / scaleX,
        d: 1 / scaleY,
        e: 0,
        f: 0,
      };
    },
  };

  Object.defineProperty(svg, 'getScreenCTM', {
    configurable: true,
    value: () => screenCTM,
  });

  Object.defineProperty(svg, 'createSVGPoint', {
    configurable: true,
    value: () => {
      const point = {
        x: 0,
        y: 0,
        matrixTransform(transform: {
          a?: number;
          d?: number;
          e?: number;
          f?: number;
        }) {
          return {
            x: point.x * (transform.a ?? 1) + (transform.e ?? 0),
            y: point.y * (transform.d ?? 1) + (transform.f ?? 0),
          };
        },
      };
      return point;
    },
  });
}

function mockElementCoordinateSpace(
  svg: SVGSVGElement,
  element: SVGGraphicsElement,
  {
    scaleX = 1,
    scaleY = 1,
    translateX = 0,
    translateY = 0,
  }: {
    scaleX?: number;
    scaleY?: number;
    translateX?: number;
    translateY?: number;
  } = {},
) {
  const screenCTM = {
    a: scaleX,
    d: scaleY,
    e: translateX,
    f: translateY,
    inverse() {
      return {
        a: 1 / scaleX,
        d: 1 / scaleY,
        e: -translateX / scaleX,
        f: -translateY / scaleY,
      };
    },
  };

  Object.defineProperty(element, 'getScreenCTM', {
    configurable: true,
    value: () => screenCTM,
  });

  Object.defineProperty(element, 'createSVGPoint', {
    configurable: true,
    value: () => svg.createSVGPoint(),
  });
}

describe('exporter/svg', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    vi.clearAllMocks();
  });

  it('cleans svg artifacts and embeds external icons', async () => {
    const defs = document.createElementNS(svgNS, 'defs');
    const symbol = document.createElementNS(svgNS, 'symbol');
    symbol.id = 'icon-star';
    defs.appendChild(symbol);
    document.body.appendChild(defs);

    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 10 20');

    const use = document.createElementNS(svgNS, 'use');
    use.setAttribute('href', '#icon-star');
    svg.appendChild(use);

    const btnGroup = document.createElementNS(svgNS, 'g');
    btnGroup.setAttribute('data-element-type', ElementTypeEnum.BtnsGroup);
    svg.appendChild(btnGroup);

    const btnIconDefs = document.createElementNS(svgNS, 'defs');
    btnIconDefs.setAttribute('data-element-type', 'btn-icon-defs');
    svg.appendChild(btnIconDefs);

    const transient = document.createElementNS(svgNS, 'g');
    transient.setAttribute('data-element-type', 'transient-container');
    svg.appendChild(transient);

    const group = document.createElementNS(svgNS, 'g');
    group.setAttribute('x', '5');
    group.setAttribute('y', '6');
    group.setAttribute('width', '7');
    group.setAttribute('height', '8');
    const child = document.createElementNS(svgNS, 'rect');
    child.dataset.example = 'remove-me';
    group.appendChild(child);
    svg.appendChild(group);

    const exported = await exportToSVG(svg);

    expect(exported).not.toBe(svg);
    expect(exported.getAttribute('width')).toBe('10');
    expect(exported.getAttribute('height')).toBe('20');
    expect(
      exported.querySelector('[data-element-type="btn-icon-defs"]'),
    ).toBeNull();
    expect(
      exported.querySelector(
        `[data-element-type="${ElementTypeEnum.BtnsGroup}"]`,
      ),
    ).toBeNull();
    expect(
      exported.querySelector('[data-element-type="transient-container"]'),
    ).toBeNull();

    const cleanedGroup = exported.querySelector('g');
    expect(cleanedGroup?.getAttribute('x')).toBeNull();
    expect(cleanedGroup?.getAttribute('y')).toBeNull();
    expect(cleanedGroup?.getAttribute('width')).toBeNull();
    expect(cleanedGroup?.getAttribute('height')).toBeNull();

    const exportedChild = exported.querySelector('rect');
    expect(exportedChild && Object.keys(exportedChild.dataset)).toHaveLength(0);

    expect(exported.querySelector('#icon-star')).toBeTruthy();

    expect(embedFonts).toHaveBeenCalledWith(expect.any(SVGSVGElement), true);
  });

  it('exports wrapped text in local coordinates only when requested', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 100');
    document.body.appendChild(svg);
    const fo = document.createElementNS(svgNS, 'foreignObject');
    fo.setAttribute('transform', 'translate(10 5)');
    const span = document.createElement('span');
    span.style.cssText = 'font-size:16px;font-weight:600;color:blue';
    span.textContent = 'A&B你好';
    fo.appendChild(span);
    svg.appendChild(fo);
    mockSvgCoordinateSpace(svg, { scaleX: 2, scaleY: 2 });
    mockElementCoordinateSpace(svg, fo, {
      scaleX: 2,
      scaleY: 2,
      translateX: 20,
      translateY: 10,
    });
    const input = svg.outerHTML;
    const range = document.createRange();
    Object.defineProperty(range, 'getBoundingClientRect', {
      value: () => {
        const second = range.startOffset >= 3;
        return {
          left: second ? 40 : 24,
          top: second ? 50 : 10,
          width: second ? 40 : 72,
          height: 32,
        };
      },
    });
    const spy = vi.spyOn(document, 'createRange').mockReturnValue(range);
    try {
      const original = await exportToSVG(svg);
      expect(original.querySelector('foreignObject span')?.textContent).toBe(
        'A&B你好',
      );
      expect(spy).not.toHaveBeenCalled();

      const out = await exportToSVG(svg, { useNativeText: true });
      expect(out.querySelector('foreignObject')).toBeNull();
      const text = out.querySelector('text')!;
      expect(text.getAttribute('transform')).toBe('translate(10 5)');
      expect(text.getAttribute('font-weight')).toBe('600');
      expect(text.getAttribute('fill')).toBe(
        window.getComputedStyle(span).color,
      );
      expect(
        Array.from(text.children, (line) => [
          line.textContent,
          line.getAttribute('x'),
          line.getAttribute('y'),
        ]),
      ).toEqual([
        ['A&B', '20', '8'],
        ['你好', '20', '28'],
      ]);
      expect(svg.outerHTML).toBe(input);
    } finally {
      spy.mockRestore();
    }
  });

  it('keeps custom HTML and labels without browser layout intact', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.innerHTML =
      '<foreignObject><span><b>rich</b></span></foreignObject>' +
      '<foreignObject><span>detached</span></foreignObject>';
    const out = await exportToSVG(svg, { useNativeText: true });
    expect(out.querySelectorAll('foreignObject')).toHaveLength(2);
    expect(out.querySelector('b')?.textContent).toBe('rich');
  });

  it('returns an encoded svg data url', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 1 1');

    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('r', '1');
    svg.appendChild(circle);

    const uri = await exportToSVGString(svg);
    expect(uri.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);

    const decoded = decodeURIComponent(
      uri.replace('data:image/svg+xml;charset=utf-8,', ''),
    );
    expect(decoded).toContain('<svg');
    expect(decoded).toContain('width="1"');
    expect(decoded).toContain('height="1"');
  });

  it('inlines use elements when removeIds is enabled', async () => {
    const defs = document.createElementNS(svgNS, 'defs');
    const symbol = document.createElementNS(svgNS, 'symbol');
    symbol.id = 'icon-star';
    symbol.setAttribute('viewBox', '0 0 10 10');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M0 0 L10 0 L5 10 Z');
    symbol.appendChild(path);
    defs.appendChild(symbol);
    document.body.appendChild(defs);

    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 10 10');

    const use = document.createElementNS(svgNS, 'use');
    use.setAttribute('href', '#icon-star');
    use.setAttribute('x', '1');
    use.setAttribute('y', '2');
    use.setAttribute('width', '8');
    use.setAttribute('height', '8');
    svg.appendChild(use);

    const exported = await exportToSVG(svg, { removeIds: true });

    expect(exported.querySelector('use')).toBeNull();
    const inlined = exported.querySelector('svg > svg');
    expect(inlined).toBeTruthy();
    expect(inlined?.getAttribute('x')).toBe('1');
    expect(inlined?.getAttribute('y')).toBe('2');
    expect(inlined?.getAttribute('width')).toBe('8');
    expect(inlined?.getAttribute('height')).toBe('8');
    expect(inlined?.querySelector('path')).toBeTruthy();
  });

  it('inlines defs references when removeIds is enabled', async () => {
    const defs = document.createElementNS(svgNS, 'defs');
    const gradient = document.createElementNS(svgNS, 'linearGradient');
    gradient.setAttribute('id', 'grad-1');
    const stop1 = document.createElementNS(svgNS, 'stop');
    stop1.setAttribute('offset', '0');
    stop1.setAttribute('stop-color', '#fff');
    const stop2 = document.createElementNS(svgNS, 'stop');
    stop2.setAttribute('offset', '1');
    stop2.setAttribute('stop-color', '#000');
    gradient.appendChild(stop1);
    gradient.appendChild(stop2);
    defs.appendChild(gradient);

    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 10 10');
    svg.appendChild(defs);

    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('width', '10');
    rect.setAttribute('height', '10');
    rect.setAttribute('fill', 'url(#grad-1)');
    svg.appendChild(rect);

    const exported = await exportToSVG(svg, { removeIds: true });

    const exportedRect = exported.querySelector('rect');
    expect(exported.querySelector('defs')).toBeNull();
    expect(exportedRect?.getAttribute('fill')).toContain('data:image/svg+xml');
    expect(exportedRect?.getAttribute('fill')).not.toContain('url(#');
  });

  it.each(['1grad', '-1grad', '💡grad'])(
    'inlines defs references for ids requiring CSS.escape fallback (%s)',
    async (gradientId) => {
      const originalCSS = globalThis.CSS;
      Object.defineProperty(globalThis, 'CSS', {
        configurable: true,
        value: undefined,
      });

      try {
        const defs = document.createElementNS(svgNS, 'defs');
        const gradient = document.createElementNS(svgNS, 'linearGradient');
        gradient.setAttribute('id', gradientId);
        const stop1 = document.createElementNS(svgNS, 'stop');
        stop1.setAttribute('offset', '0');
        stop1.setAttribute('stop-color', '#fff');
        const stop2 = document.createElementNS(svgNS, 'stop');
        stop2.setAttribute('offset', '1');
        stop2.setAttribute('stop-color', '#000');
        gradient.appendChild(stop1);
        gradient.appendChild(stop2);
        defs.appendChild(gradient);

        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('viewBox', '0 0 10 10');
        svg.appendChild(defs);

        const rect = document.createElementNS(svgNS, 'rect');
        rect.setAttribute('width', '10');
        rect.setAttribute('height', '10');
        rect.setAttribute('fill', `url(#${gradientId})`);
        svg.appendChild(rect);

        const exported = await exportToSVG(svg, { removeIds: true });

        const exportedRect = exported.querySelector('rect');
        expect(exported.querySelector('defs')).toBeNull();
        expect(exportedRect?.getAttribute('fill')).toContain(
          'data:image/svg+xml',
        );
        expect(exportedRect?.getAttribute('fill')).toContain(
          `#${encodeURIComponent(gradientId)}`,
        );
      } finally {
        Object.defineProperty(globalThis, 'CSS', {
          configurable: true,
          value: originalCSS,
        });
      }
    },
  );

  it('converts foreignObject overflow measurements from client pixels to svg units', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    mockSvgCoordinateSpace(svg, { scaleX: 2, scaleY: 2 });

    const foreignObject = document.createElementNS(svgNS, 'foreignObject');
    const span = document.createElement('span');
    span.style.alignItems = 'flex-end';
    Object.defineProperty(span, 'scrollHeight', {
      configurable: true,
      get: () => 300,
    });
    foreignObject.appendChild(span);
    svg.appendChild(foreignObject);

    mockRect(foreignObject, { left: 0, top: 0, width: 200, height: 200 });

    const exported = await exportToSVG(svg);

    expect(exported.getAttribute('viewBox')).toBe('0 -50 100 150');
    expect(exported.getAttribute('width')).toBe('100');
    expect(exported.getAttribute('height')).toBe('150');
  });

  it('expands exports for root svg elements without an explicit viewBox', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', '200');
    svg.setAttribute('height', '100');
    mockSvgCoordinateSpace(svg);

    const foreignObject = document.createElementNS(svgNS, 'foreignObject');
    const span = document.createElement('span');
    span.style.alignItems = 'flex-end';
    Object.defineProperty(span, 'scrollHeight', {
      configurable: true,
      get: () => 150,
    });
    foreignObject.appendChild(span);
    svg.appendChild(foreignObject);

    mockRect(foreignObject, { left: 0, top: 0, width: 200, height: 100 });

    const exported = await exportToSVG(svg);

    expect(exported.getAttribute('viewBox')).toBe('0 -50 200 150');
    expect(exported.getAttribute('width')).toBe('200');
    expect(exported.getAttribute('height')).toBe('150');
  });

  it('uses rendered bounds when root svg width and height are relative values', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    mockSvgCoordinateSpace(svg);
    mockRect(svg, { left: 0, top: 0, width: 320, height: 180 });

    const foreignObject = document.createElementNS(svgNS, 'foreignObject');
    const span = document.createElement('span');
    span.style.alignItems = 'flex-end';
    Object.defineProperty(span, 'scrollHeight', {
      configurable: true,
      get: () => 270,
    });
    foreignObject.appendChild(span);
    svg.appendChild(foreignObject);

    mockRect(foreignObject, { left: 0, top: 0, width: 320, height: 180 });

    const exported = await exportToSVG(svg);

    expect(exported.getAttribute('viewBox')).toBe('0 -90 320 270');
    expect(exported.getAttribute('width')).toBe('320');
    expect(exported.getAttribute('height')).toBe('270');
  });

  it('keeps wrapped foreignObject text within the original export width', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 100');
    mockSvgCoordinateSpace(svg);

    const foreignObject = document.createElementNS(svgNS, 'foreignObject');
    const span = document.createElement('span');
    span.style.width = '100%';
    span.style.height = '100%';
    span.style.display = 'flex';
    span.style.flexWrap = 'wrap';
    span.style.wordBreak = 'break-word';
    span.style.whiteSpace = 'pre-wrap';

    Object.defineProperty(span, 'scrollWidth', {
      configurable: true,
      get: () => 320,
    });
    Object.defineProperty(span, 'scrollHeight', {
      configurable: true,
      get: () => 160,
    });

    foreignObject.appendChild(span);
    svg.appendChild(foreignObject);

    mockRect(foreignObject, { left: 0, top: 0, width: 200, height: 100 });

    const exported = await exportToSVG(svg);

    expect(exported.getAttribute('viewBox')).toBe('0 0 200 160');
    expect(exported.getAttribute('width')).toBe('200');
    expect(exported.getAttribute('height')).toBe('160');
  });

  it('resizes exported foreignObject height to the measured wrapped content height', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 100');
    mockSvgCoordinateSpace(svg);

    const foreignObject = document.createElementNS(svgNS, 'foreignObject');
    foreignObject.setAttribute('x', '20');
    foreignObject.setAttribute('y', '30');
    foreignObject.setAttribute('width', '140');
    foreignObject.setAttribute('height', '40');

    const span = document.createElement('span');
    span.style.width = '100%';
    span.style.height = '100%';
    span.style.display = 'flex';
    span.style.flexWrap = 'wrap';
    span.style.wordBreak = 'break-word';
    span.style.whiteSpace = 'pre-wrap';

    Object.defineProperty(span, 'scrollHeight', {
      configurable: true,
      get: () => 80,
    });

    foreignObject.appendChild(span);
    svg.appendChild(foreignObject);

    mockRect(foreignObject, { left: 20, top: 30, width: 140, height: 40 });

    const exported = await exportToSVG(svg);
    const exportedForeignObject = exported.querySelector('foreignObject');

    expect(exportedForeignObject?.getAttribute('x')).toBe('20');
    expect(exportedForeignObject?.getAttribute('y')).toBe('30');
    expect(exportedForeignObject?.getAttribute('width')).toBe('140');
    expect(exportedForeignObject?.getAttribute('height')).toBe('80');
  });

  it('uses rendered content height when it is larger than scrollHeight', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 100');
    mockSvgCoordinateSpace(svg);

    const foreignObject = document.createElementNS(svgNS, 'foreignObject');
    foreignObject.setAttribute('x', '20');
    foreignObject.setAttribute('y', '30');
    foreignObject.setAttribute('width', '140');
    foreignObject.setAttribute('height', '40');

    const span = document.createElement('span');
    span.style.width = '100%';
    span.style.height = '100%';
    span.style.display = 'flex';
    span.style.flexWrap = 'wrap';
    span.style.wordBreak = 'break-word';
    span.style.whiteSpace = 'pre-wrap';

    Object.defineProperty(span, 'scrollHeight', {
      configurable: true,
      get: () => 80,
    });
    Object.defineProperty(span, 'getBoundingClientRect', {
      configurable: true,
      value: () =>
        ({
          x: 0,
          y: 0,
          left: 0,
          top: 0,
          width: 140,
          height: 84.4,
          right: 140,
          bottom: 84.4,
          toJSON: () => ({}),
        }) as DOMRect,
    });

    foreignObject.appendChild(span);
    svg.appendChild(foreignObject);

    mockRect(foreignObject, { left: 20, top: 30, width: 140, height: 40 });

    const exported = await exportToSVG(svg);
    const exportedForeignObject = exported.querySelector('foreignObject');

    expect(exportedForeignObject?.getAttribute('height')).toBe('84.4');
  });

  it('keeps foreignObject adjustments aligned when earlier foreignObjects are skipped', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 100');
    mockSvgCoordinateSpace(svg);

    const skippedForeignObject = document.createElementNS(
      svgNS,
      'foreignObject',
    );
    skippedForeignObject.setAttribute('x', '0');
    skippedForeignObject.setAttribute('y', '0');
    skippedForeignObject.setAttribute('width', '10');
    skippedForeignObject.setAttribute('height', '10');
    svg.appendChild(skippedForeignObject);

    const adjustedForeignObject = document.createElementNS(
      svgNS,
      'foreignObject',
    );
    adjustedForeignObject.setAttribute('x', '20');
    adjustedForeignObject.setAttribute('y', '30');
    adjustedForeignObject.setAttribute('width', '140');
    adjustedForeignObject.setAttribute('height', '40');

    const span = document.createElement('span');
    span.style.width = '100%';
    span.style.height = '100%';
    span.style.display = 'flex';
    span.style.flexWrap = 'wrap';
    span.style.wordBreak = 'break-word';
    span.style.whiteSpace = 'pre-wrap';

    Object.defineProperty(span, 'scrollHeight', {
      configurable: true,
      get: () => 80,
    });

    adjustedForeignObject.appendChild(span);
    svg.appendChild(adjustedForeignObject);

    mockRect(skippedForeignObject, { left: 0, top: 0, width: 10, height: 10 });
    mockRect(adjustedForeignObject, {
      left: 20,
      top: 30,
      width: 140,
      height: 40,
    });

    const exported = await exportToSVG(svg);
    const [firstForeignObject, secondForeignObject] =
      exported.querySelectorAll('foreignObject');

    expect(firstForeignObject?.getAttribute('width')).toBe('10');
    expect(firstForeignObject?.getAttribute('height')).toBe('10');
    expect(secondForeignObject?.getAttribute('x')).toBe('20');
    expect(secondForeignObject?.getAttribute('y')).toBe('30');
    expect(secondForeignObject?.getAttribute('width')).toBe('140');
    expect(secondForeignObject?.getAttribute('height')).toBe('80');
  });

  it('does not double-apply foreignObject transforms when resizing exported bounds', async () => {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 100');
    mockSvgCoordinateSpace(svg);

    const foreignObject = document.createElementNS(svgNS, 'foreignObject');
    foreignObject.setAttribute('x', '20');
    foreignObject.setAttribute('y', '30');
    foreignObject.setAttribute('width', '140');
    foreignObject.setAttribute('height', '40');
    foreignObject.setAttribute('transform', 'translate(5 7)');

    const span = document.createElement('span');
    span.style.width = '100%';
    span.style.height = '100%';
    span.style.display = 'flex';
    span.style.flexWrap = 'wrap';
    span.style.wordBreak = 'break-word';
    span.style.whiteSpace = 'pre-wrap';

    Object.defineProperty(span, 'scrollHeight', {
      configurable: true,
      get: () => 80,
    });

    foreignObject.appendChild(span);
    svg.appendChild(foreignObject);

    mockRect(foreignObject, { left: 25, top: 37, width: 140, height: 40 });
    mockElementCoordinateSpace(svg, foreignObject as SVGGraphicsElement, {
      translateX: 25,
      translateY: 37,
    });

    const exported = await exportToSVG(svg);
    const exportedForeignObject = exported.querySelector('foreignObject');

    expect(exportedForeignObject?.getAttribute('x')).toBe('20');
    expect(exportedForeignObject?.getAttribute('y')).toBe('30');
    expect(exportedForeignObject?.getAttribute('width')).toBe('140');
    expect(exportedForeignObject?.getAttribute('height')).toBe('80');
    expect(exportedForeignObject?.getAttribute('transform')).toBe(
      'translate(5 7)',
    );
  });
});
