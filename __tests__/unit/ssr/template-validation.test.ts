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

const template = 'hierarchy-mindmap-branch-gradient-lined-palette';
const root =
  'data\n  root\n    label Root\n    children\n      - label Alpha\n      - label Beta';
const data = { items: [{ label: 'Alpha' }] };

describe('SSR template validation', () => {
  it.each([
    ['mindmap', root],
    ['nosuchtemplate', 'data\n  a: 1'],
  ])('rejects the unknown template %s', async (name, input) => {
    vi.useFakeTimers();
    try {
      const assertion = expect(
        renderToString(`infographic ${name}\n\n${input}`),
      ).rejects.toThrow(`Unknown template: "${name}"`);
      await Promise.all([assertion, vi.runAllTimersAsync()]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('uses the effective template and preserves the mind map root', async () => {
    const init = { template: 'mindmap' };
    await expect(renderToString({ data }, init)).rejects.toThrow(
      'Unknown template: "mindmap"',
    );
    await expect(
      renderToString(`infographic ${template}\n\n${root}`, init),
    ).resolves.toContain('Root');
  });

  it('renders registered extensions through a normalized template name', async () => {
    registerStructure('ssr-custom-row', getStructure('list-row')!);
    registerItem('ssr-custom-item', getItem('simple-horizontal-arrow')!);
    registerTemplate('ssr-custom-template', {
      design: { structure: 'ssr-custom-row', item: 'ssr-custom-item' },
    });

    await expect(
      renderToString({ data }, { template: 'SSR_Custom Template' }),
    ).resolves.toContain('Alpha');
  });

  it('rejects incomplete designs through the runtime error event', async () => {
    vi.useFakeTimers();
    try {
      const assertion = expect(
        renderToString({
          template: 'list-row-simple-horizontal-arrow',
          data,
          design: { items: ['missing-item'] },
        }),
      ).rejects.toThrow('Incomplete options');
      await Promise.all([assertion, vi.runAllTimersAsync()]);
    } finally {
      vi.useRealTimers();
    }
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
