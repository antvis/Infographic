import tinycolor from 'tinycolor2';
import { ComponentType, Defs, Ellipse, Group, Rect } from '../../jsx';
import { parseDynamicAttributes } from '../../renderer/utils/attrs';
import type { ThemeConfig } from '../../themes';
import type { ItemDatum, TextAttributes } from '../../types';
import {
  createElement,
  getItemsAtDepth,
  getItemTextAttributes,
  measureTextLines,
} from '../../utils';
import { ItemDesc, ItemIcon, ItemLabel, ItemValue } from '../components';
import { FlexLayout } from '../layouts';
import { getItemProps } from '../utils';
import { registerItem } from './registry';
import type { BaseItemProps } from './types';

export interface BadgeCardProps extends BaseItemProps {
  width?: number;
  height?: number;
  iconSize?: number;
  badgeSize?: number;
  gap?: number;
}

const DEFAULT_DESC_STYLE = { fontSize: 11, lineHeight: 1.2 };
const MIN_DESC_LINE_NUMBER = 2;
const DEFAULT_HEIGHT = 80;

function getDescMetrics(
  datum: ItemDatum,
  themeConfig: ThemeConfig | undefined,
  indexes: number[],
  width: number,
) {
  const attrs = getItemTextAttributes('desc', datum, themeConfig);
  const metrics = {
    'font-size': attrs['font-size'],
    'font-family': attrs['font-family'],
    'font-weight': attrs['font-weight'],
    'line-height': attrs['line-height'],
  };
  // 回调仍基于组件的默认属性求值，避免把已经覆盖的字号再次传给回调。
  let resolved = Object.fromEntries(
    Object.entries(metrics).filter(([, value]) => typeof value !== 'function'),
  ) as TextAttributes;
  if (Object.values(metrics).some((value) => typeof value === 'function')) {
    try {
      const node = createElement('text', {
        'font-size': DEFAULT_DESC_STYLE.fontSize,
        'line-height': DEFAULT_DESC_STYLE.lineHeight,
        'data-element-type': 'item-desc',
        'data-indexes': indexes.join(','),
        width,
      });
      node.textContent = datum.desc || '';
      resolved = parseDynamicAttributes(node, metrics);
    } catch {
      // 依赖父节点或真实布局的回调留到渲染阶段执行，测量使用静态值/默认值。
    }
  }

  const fontSize =
    Number.parseFloat(String(resolved['font-size'])) ||
    DEFAULT_DESC_STYLE.fontSize;
  const lineHeight = resolved['line-height'] ?? DEFAULT_DESC_STYLE.lineHeight;
  const lineHeightPx =
    typeof lineHeight === 'string' && lineHeight.endsWith('px')
      ? Number.parseFloat(lineHeight)
      : Number(lineHeight) * fontSize;
  return {
    fontSize,
    fontFamily: resolved['font-family'],
    fontWeight: resolved['font-weight'],
    lineHeight: lineHeightPx || fontSize * DEFAULT_DESC_STYLE.lineHeight,
  };
}

export const BadgeCard: ComponentType<BadgeCardProps> = (props) => {
  const [
    {
      datum,
      data,
      indexes,
      width = 200,
      height,
      iconSize = 24,
      badgeSize = 32,
      gap = 8,
      positionH = 'normal',
      themeColors,
      themeConfig,
      uniformHeight = true,
      valueFormatter,
    },
    restProps,
  ] = getItemProps(props, ['width', 'height', 'iconSize', 'badgeSize', 'gap']);
  const value = datum.value;
  const hasValue = value !== undefined;
  const hasDesc = !!datum.desc;
  const hasIcon = !!datum.icon;
  const gradientId = `${themeColors.colorPrimary}-badge`;

  const badgeX = positionH === 'flipped' ? width - gap - badgeSize : gap;
  const contentStartX = hasIcon
    ? positionH === 'flipped'
      ? gap
      : badgeSize + 2 * gap
    : gap; // 没有图标时从左边距开始
  const fullWidth = width - gap * 2;
  const contentWidth = hasIcon ? width - badgeSize - 3 * gap : fullWidth;

  // 描述区域的固定位置（label + value 区域的下方）
  const descY = gap + 14 + 18 + 8; // label(14) + value(18) + gap(8)
  const contentAreaHeight = descY - gap; // label 和 value 占据的总高度

  // 描述按实际折行行数占位，避免长文本溢出卡片背景。
  // 网格按同组最大高度排布；树和左右对比自行处理逐项尺寸。
  const peers = uniformHeight
    ? getItemsAtDepth(data.items, indexes.length - 1)
    : [{ datum, indexes }];
  const descMetrics = getDescMetrics(datum, themeConfig, indexes, fullWidth);
  const descHeight = Math.ceil(
    Math.max(
      hasDesc ? MIN_DESC_LINE_NUMBER * descMetrics.lineHeight : 0,
      ...peers.map(({ datum: item, indexes: itemIndexes }) => {
        if (!item.desc) return 0;
        const metrics = getDescMetrics(
          item,
          themeConfig,
          itemIndexes,
          fullWidth,
        );
        const lines = Math.max(
          MIN_DESC_LINE_NUMBER,
          measureTextLines(item.desc, {
            ...metrics,
            maxWidth: fullWidth,
          }),
        );
        // 字号和行高可逐项覆盖，因此统一的是像素高度，而不是行数。
        return lines * metrics.lineHeight;
      }),
    ),
  );
  const hasAnyDesc = peers.some(({ datum: item }) => !!item.desc) || hasDesc;
  const finalHeight =
    height ?? (hasAnyDesc ? descY + descHeight + gap : DEFAULT_HEIGHT);

  // 当没有 desc 时，徽章和内容区域垂直居中
  const badgeY = !hasDesc ? (finalHeight - badgeSize) / 2 : gap;
  // 没有 value 时，label 在整个内容区域垂直居中；有 value 时从顶部开始
  const contentY = !hasValue && !hasDesc ? (finalHeight - 14) / 2 : gap;

  const textAlign =
    !hasIcon && positionH === 'center'
      ? 'center'
      : positionH === 'flipped'
        ? 'right'
        : 'left';

  return (
    <Group {...restProps} width={width} height={finalHeight}>
      <Defs>
        <radialGradient id={gradientId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={themeColors.colorPrimary} />
          <stop
            offset="100%"
            stopColor={tinycolor(themeColors.colorPrimary)
              .darken(20)
              .toHexString()}
          />
        </radialGradient>
      </Defs>

      {/* 背景卡片 */}
      <Rect
        data-element-type="shape"
        x={0}
        y={0}
        width={width}
        height={finalHeight}
        fill={themeColors.colorPrimaryBg}
        rx={8}
        ry={8}
      />

      {hasIcon && (
        <>
          {/* 徽章背景 */}
          <Ellipse
            x={badgeX}
            y={badgeY}
            width={badgeSize}
            height={badgeSize}
            fill={`url(#${gradientId})`}
          />

          {/* 徽章图标 */}
          <ItemIcon
            indexes={indexes}
            x={badgeX + (badgeSize - iconSize) / 2}
            y={badgeY + (badgeSize - iconSize) / 2}
            size={iconSize}
            fill={themeColors.colorWhite}
          />
        </>
      )}

      {/* 上方内容区域：label 和 value */}
      <FlexLayout
        flexDirection="column"
        x={contentStartX}
        y={contentY}
        width={contentWidth}
        height={!hasValue && !hasDesc ? undefined : contentAreaHeight}
        alignItems="center"
        justifyContent="center"
      >
        {/* 标签 */}
        <ItemLabel
          indexes={indexes}
          width={contentWidth}
          alignHorizontal={textAlign}
          alignVertical="middle"
          fontSize={14}
          fill={themeColors.colorText}
        >
          {datum.label}
        </ItemLabel>

        {/* 数值 */}
        {hasValue && (
          <ItemValue
            indexes={indexes}
            width={contentWidth}
            alignHorizontal={positionH === 'flipped' ? 'right' : 'left'}
            alignVertical="middle"
            fontSize={18}
            lineHeight={1}
            fontWeight="bold"
            fill={themeColors.colorPrimary}
            value={value}
            formatter={valueFormatter}
          />
        )}
      </FlexLayout>

      {/* 描述区域（固定位置，独立于 value） */}
      {hasDesc && (
        <ItemDesc
          indexes={indexes}
          x={gap}
          y={descY}
          width={fullWidth}
          alignHorizontal={textAlign}
          {...DEFAULT_DESC_STYLE}
          fill={themeColors.colorTextSecondary}
          height={descHeight}
          wordWrap={true}
        >
          {datum.desc}
        </ItemDesc>
      )}
    </Group>
  );
};

registerItem('badge-card', {
  component: BadgeCard,
  composites: ['icon', 'label', 'value', 'desc'],
});
