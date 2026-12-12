import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ParsedInfographicOptions } from '../../../src/options';
import { renderItemIcon } from '../../../src/renderer/composites/icon';
import {
  getResourceHref,
  getResourceId,
  loadResource,
  registerResourceLoader,
  waitForSvgLoads,
} from '../../../src/resource';
import { loadSVGResource } from '../../../src/resource/loaders';
import type { ResourceConfig } from '../../../src/resource/types';

const svgText =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>';

const createSVG = () =>
  document.createElementNS('http://www.w3.org/2000/svg', 'svg');

describe('resource configuration identity', () => {
  beforeEach(() => {
    registerResourceLoader(async () => loadSVGResource(svgText));
  });

  it('renders object-configured icons with a reference to their loaded symbol', async () => {
    const svg = createSVG();
    const config: ResourceConfig = {
      source: 'inline',
      format: 'svg',
      encoding: 'raw',
      data: svgText,
    };
    const options = { themeConfig: {} } as ParsedInfographicOptions;
    const icon = renderItemIcon(svg, createSVG(), { icon: config }, options)!;
    svg.appendChild(icon);

    await waitForSvgLoads(svg);

    const symbol = svg.querySelector('defs symbol')!;
    expect(icon.getAttribute('href')).toBe(`#${symbol.id}`);
    expect(config).not.toHaveProperty('scene');
  });

  it('keeps resource IDs and de-duplication stable when a config is reused', async () => {
    const svg = createSVG();
    const config: ResourceConfig = { source: 'custom', data: 'reusable-icon' };
    const originalId = getResourceId(config);

    const first = await loadResource(svg, 'icon', config);
    const second = await loadResource(svg, 'icon', config);

    expect(first).toBe(originalId);
    expect(second).toBe(originalId);
    expect(getResourceHref(config)).toBe(`#${originalId}`);
    expect(svg.querySelectorAll('defs symbol')).toHaveLength(1);
    expect(config).toEqual({ source: 'custom', data: 'reusable-icon' });
  });

  it('supplies the current scene independently when the same config is reused', async () => {
    const loader = vi.fn(async (_config: ResourceConfig) =>
      loadSVGResource(svgText),
    );
    registerResourceLoader(loader);
    const config: ResourceConfig = { source: 'custom', data: 'shared-asset' };

    await loadResource(createSVG(), 'icon', config);
    await loadResource(createSVG(), 'illus', config);

    expect(loader.mock.calls.map(([received]) => received.scene)).toEqual([
      'icon',
      'illus',
    ]);
    expect(config).not.toHaveProperty('scene');
  });

  it('preserves an explicit scene override and extension fields', async () => {
    const loader = vi.fn(async (_config: ResourceConfig) =>
      loadSVGResource(svgText),
    );
    registerResourceLoader(loader);
    const config: ResourceConfig = {
      source: 'custom',
      data: 'explicit-scene',
      scene: 'illus',
      variant: 'outline',
    };

    await loadResource(createSVG(), 'icon', config);

    expect(loader).toHaveBeenCalledWith(config);
    expect(config.scene).toBe('illus');
  });
});
