import type { DynamicAttributes, ThemeConfig } from '../themes';
import type { ItemDatum, TextAttributes } from '../types';

/** 与渲染层共用文本样式优先级：全局文本 < 数据项文本主题 < 单项属性。 */
export function getItemTextAttributes(
  type: 'label' | 'desc' | 'value',
  datum: ItemDatum | undefined,
  themeConfig: ThemeConfig = {},
): DynamicAttributes<TextAttributes> {
  return Object.assign(
    {},
    themeConfig.base?.text,
    themeConfig.item?.[type],
    datum?.attributes?.[type],
  );
}

// 常量定义
const DEFAULT_SEPARATOR = ',';

/**
 * 将项目键值转换为索引数组（从0开始）
 * @param key - 项目键值，如 '0,1,2'
 * @param separator - 分隔符，默认为 ','
 * @example getIndexesFromItemKey('0,1,2') => [0, 1, 2]
 */
export const getIndexesFromItemKey = (
  key: string,
  separator: string = DEFAULT_SEPARATOR,
): number[] => {
  return key.split(separator).map((value) => parseInt(value, 10));
};

/**
 * 从项目 dataset.indexes 中获取索引数组
 * @example getItemIndexes('1,2,3') => [0, 1, 2]
 */
export const getItemIndexes = (indexesStr: string): number[] => {
  return getIndexesFromItemKey(indexesStr);
};
