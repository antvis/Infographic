import { get } from 'lodash-es';
import type { ItemDatum, ParsedData } from '../types';

/** 收集同一深度的节点，保留跨分支的原始索引；顶层深度为 0。 */
export function getItemsAtDepth(items: ItemDatum[], depth: number) {
  let nodes = items.map((datum, index) => ({ datum, indexes: [index] }));
  for (let level = 0; level < depth; level++) {
    nodes = nodes.flatMap(({ datum, indexes }) => {
      const children: ItemDatum[] = datum.children || [];
      return children.map((child, index) => ({
        datum: child,
        indexes: [...indexes, index],
      }));
    });
  }
  return nodes;
}

/**
 * 根据 indexesKey 获取数据项
 */
export function getDatumByIndexes(
  data: ParsedData | ParsedData['items'],
  indexes: number[],
): ItemDatum {
  if (indexes.length === 0) return {} as ItemDatum;
  const base = Array.isArray(data) ? data[indexes[0]] : data.items[indexes[0]];
  if (indexes.length === 1) return base;

  const path = indexes
    .slice(1)
    .map((i) => `children[${i}]`)
    .join('.');

  return get(base, path);
}
