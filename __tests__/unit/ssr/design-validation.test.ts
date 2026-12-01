import { describe, expect, it, vi } from 'vitest';
import {
  getItem,
  getStructure,
  Infographic,
  registerItem,
  registerStructure,
  registerTemplate,
} from '../../../src';
import { renderToString } from '../../../src/ssr';
import { setupDOM } from '../../../src/ssr/dom-shim';

const template = 'list-row-simple-horizontal-arrow';
const data = { title: 'Report heading', items: [{ label: 'Alpha' }] };

describe('SSR design validation', () => {
  it.each([
    [
      'structure shorthand in syntax',
      () =>
        renderToString(
          `infographic ${template}\ndesign\n  structure missing-structure\ndata\n  items\n    - label Alpha`,
        ),
      'Unknown design.structure: "missing-structure"',
    ],
    [
      'item object in render options',
      () =>
        renderToString({
          template,
          data,
          design: { item: { type: 'missing-item' } },
        }),
      'Unknown design.item: "missing-item"',
    ],
    [
      'level item inherited from initial options',
      () =>
        renderToString(
          { template, data, design: { title: 'default' } },
          { design: { items: ['simple', { type: 'missing-level-item' }] } },
        ),
      'Unknown design.items[1]: "missing-level-item"',
    ],
    [
      'unknown item inherited from a registered template',
      () => {
        registerTemplate('ssr-invalid-design', {
          design: { structure: 'list-row', item: 'missing-template-item' },
        });
        return renderToString({ template: 'ssr-invalid-design', data });
      },
      'Unknown design.item: "missing-template-item"',
    ],
  ])('rejects %s', async (_, render, message) => {
    vi.useFakeTimers();
    try {
      const assertion = expect(render()).rejects.toThrow(message);
      await Promise.all([assertion, vi.runAllTimersAsync()]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders registered extensions through a normalized template name', async () => {
    registerStructure('ssr-custom-row', getStructure('list-row')!);
    registerItem('ssr-custom-item', getItem('simple-horizontal-arrow')!);
    registerTemplate('ssr-custom-template', {
      design: {
        structure: 'ssr-custom-row',
        item: 'ssr-custom-item',
      },
    });

    const svg = await renderToString(
      {
        template: 'SSR_Custom Template',
        data,
        design: { title: { type: 'legacy-title-name' } },
      },
      { design: { items: ['ssr-custom-item'] } },
    );

    expect(svg).toContain('Report heading');
    expect(svg).toContain('Alpha');
  });

  it('renders a standalone design and uses the effective overrides', async () => {
    const svg = await renderToString(
      { data, design: { structure: 'list-row' } },
      {
        design: { structure: 'overridden', items: ['simple-horizontal-arrow'] },
      },
    );

    expect(svg).toContain('Alpha');
  });

  it('retains browser template typo recovery', () => {
    const { document } = setupDOM();
    const container = document.createElement('div');
    const infographic = new Infographic({ container, editable: false });
    try {
      infographic.render({ template: 'list-row-simple-horizontal-arow', data });
      expect(container.querySelector('svg')?.textContent).toContain('Alpha');
    } finally {
      infographic.destroy();
    }
  });
});
