import { getItem, getStructure } from '../designs';
import { exportToSVG } from '../exporter';
import type { InfographicOptions } from '../options';
import { getFontURLs } from '../renderer';
import { Infographic } from '../runtime';
import { mergeOptions } from '../runtime/utils';
import { parseSyntax } from '../syntax';
import { getTemplate, resolveTemplateKey } from '../templates/registry';
import { decodeFontFamily } from '../utils';
import { setupDOM } from './dom-shim';

export async function renderToString(
  options: string | Partial<InfographicOptions>,
  init?: Partial<InfographicOptions>,
): Promise<string> {
  const renderOptions =
    typeof options === 'string' ? parseSyntax(options).options : options;
  const { template, design } = mergeOptions(init ?? {}, renderOptions);
  const templateKey = template
    ? resolveTemplateKey(template, false)
    : undefined;
  if (template && !templateKey) {
    throw new Error(`Unknown template: "${template}"`);
  }
  const templateDesign = templateKey
    ? getTemplate(templateKey)?.design
    : undefined;
  const { structure, item, items } = { ...templateDesign, ...design };
  validateDesignType('structure', structure, getStructure);
  validateDesignType('item', item, getItem);
  items?.forEach((levelItem, index) =>
    validateDesignType(`items[${index}]`, levelItem, getItem),
  );

  const { document } = setupDOM();
  const container = document.getElementById('container') as HTMLElement;
  let infographic: Infographic | undefined;
  let timeoutId: NodeJS.Timeout;

  try {
    infographic = new Infographic({
      ...init,
      container,
      editable: false,
    });

    const renderPromise = new Promise<string>((resolve, reject) => {
      infographic!.on('loaded', async ({ node }) => {
        try {
          const svg = await exportToSVG(node, { embedResources: true });
          resolve(svg.outerHTML);
        } catch (e) {
          reject(e);
        }
      });
    });

    const timeoutPromise = new Promise<string>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error('SSR render timeout'));
      }, 10000);
    });

    infographic.render(renderOptions);

    const svg = await Promise.race([renderPromise, timeoutPromise]);
    return injectXMLStylesheet(svg);
  } finally {
    clearTimeout(timeoutId!);
    if (infographic) {
      infographic.destroy();
    }
  }
}

function validateDesignType(
  field: string,
  option: string | { type: string } | undefined,
  lookup: (type: string) => unknown,
) {
  if (!option) return;
  const type = typeof option === 'string' ? option : option.type;
  if (typeof type === 'string' && !lookup(type)) {
    throw new Error(`Unknown design.${field}: "${type}"`);
  }
}

function injectXMLStylesheet(svg: string): string {
  const matched = svg.matchAll(/font-family="([\S ]+?)"/g);
  const fonts = Array.from(matched, (match) => match[1]);
  const set = new Set<string>();

  fonts.forEach((font) => {
    const decoded = decodeFontFamily(font);
    decoded.split(',').forEach((f) => set.add(f.trim()));
  });

  const urls = Array.from(set)
    .map((font) => getFontURLs(font))
    .flat();

  if (urls.length === 0) return svg;

  return `<?xml version="1.0" encoding="UTF-8"?>
${urls.map((url) => `<?xml-stylesheet href="${url}" type="text/css"?>`).join('\n')}
${svg}`;
}
