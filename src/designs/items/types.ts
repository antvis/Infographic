import type { ComponentType } from '../../jsx';
import type { ThemeColors, ThemeConfig } from '../../themes';
import type { ParsedData } from '../../types';

export interface BaseItemProps {
  x?: number;
  y?: number;
  id?: string;

  indexes: number[];
  data: ParsedData;
  datum: ParsedData['items'][number];
  themeColors: ThemeColors;
  themeConfig?: ThemeConfig;
  /** 是否统一同组卡片高度；支持逐项布局的结构可设为 false。 */
  uniformHeight?: boolean;
  positionH?: 'normal' | 'center' | 'flipped';
  positionV?: 'normal' | 'middle' | 'flipped';
  valueFormatter?: (value: number) => string | number;
  [key: string]: any;
}

export interface ItemOptions extends Partial<BaseItemProps> {}

export interface Item<T extends BaseItemProps = BaseItemProps> {
  component: ComponentType<T>;
  composites: string[];
  options?: ItemOptions;
}
