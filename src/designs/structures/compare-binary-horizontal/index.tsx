import type { ComponentType, JSXElement } from '../../../jsx';
import { getElementBounds, Group } from '../../../jsx';
import type { HierarchyDatum } from '../../../types';
import { BtnAdd, BtnRemove, BtnsGroup, ItemsGroup } from '../../components';
import { FlexLayout } from '../../layouts';
import { getPaletteColor, getThemeColors } from '../../utils';
import { registerStructure } from '../registry';
import type { BaseStructureProps } from '../types';
import './dividers';
import { getDividerComponent } from './dividers';

export interface CompareBinaryHorizontalProps extends BaseStructureProps {
  gap?: number;
  groupGap?: number;
  opposite?: boolean;
  flipped?: boolean;
  dividerType?: string;
}

export const CompareBinaryHorizontal: ComponentType<
  CompareBinaryHorizontalProps
> = (props) => {
  const {
    Title,
    Item,
    data,
    gap = 20,
    groupGap = 20,
    opposite = true,
    flipped = true,
    dividerType = 'vs',
    options,
  } = props;
  const { title, desc, items = [] } = data;

  const titleContent = Title ? <Title title={title} desc={desc} /> : null;

  if (items.length === 0) {
    return (
      <FlexLayout
        id="infographic-container"
        flexDirection="column"
        justifyContent="center"
        alignItems="center"
      >
        {titleContent}
        <Group>
          <BtnsGroup>
            <BtnAdd indexes={[0]} x={0} y={0} />
          </BtnsGroup>
        </Group>
      </FlexLayout>
    );
  }

  const leftRoot: HierarchyDatum = items[0] || { children: [] };
  const rightRoot: HierarchyDatum = items[1] || { children: [] };
  const leftChildren = leftRoot.children || [];
  const rightChildren = rightRoot.children || [];

  const colors = getThemeColors(options.themeConfig);

  const btnBounds = getElementBounds(<BtnAdd indexes={[0]} />);
  const leftPositionH = flipped ? 'flipped' : 'normal';
  const rightPositionH = flipped ? 'normal' : opposite ? 'flipped' : 'normal';

  // 两列分别累加各自卡片的实际高度，不以首项或另一列的高度作为行高。
  const groups = [leftChildren, rightChildren].map((children, groupIndex) => {
    const positionH = groupIndex === 0 ? leftPositionH : rightPositionH;
    let offsetY = 0;
    const entries = children.map((datum, index) => {
      const indexes = [groupIndex, index];
      const bounds = getElementBounds(
        <Item
          indexes={indexes}
          data={data}
          datum={datum}
          positionH={positionH}
          positionV="middle"
          uniformHeight={false}
        />,
      );
      const y = offsetY;
      offsetY += bounds.height + gap;
      return { datum, indexes, bounds, y };
    });
    return { entries, positionH, height: Math.max(0, offsetY - gap) };
  });
  const allEntries = groups.flatMap(({ entries }) => entries);
  const itemWidth = allEntries.length
    ? Math.max(...allEntries.map(({ bounds }) => bounds.width))
    : getElementBounds(
        <Item indexes={[0, 0]} data={data} datum={{}} uniformHeight={false} />,
      ).width;

  const Divider = getDividerComponent(dividerType);
  const dividerBounds = Divider
    ? getElementBounds(
        <Divider
          x={0}
          y={0}
          colorPrimary={colors.colorPrimary}
          colorBg={colors.colorBg}
          colorPositive={colors.colorPrimary}
          colorNegative={colors.colorPrimary}
        />,
      )
    : { width: 0, height: 0 };

  const itemElements: JSXElement[] = [];
  const btnElements: JSXElement[] = [];
  const decorElements: JSXElement[] = [];
  const itemsHeight = Math.max(...groups.map(({ height }) => height));
  const btnSpacing = 5;
  const topOffset = allEntries.length
    ? gap / 2 + btnBounds.height / 2
    : btnBounds.height / 2;
  const leftX = btnBounds.width + btnSpacing;
  const dividerX = leftX + itemWidth + groupGap;
  const rightX = dividerX + dividerBounds.width + groupGap;

  groups.forEach(({ entries, positionH }, groupIndex) => {
    const groupX = groupIndex === 0 ? leftX : rightX;
    entries.forEach(({ datum, indexes, bounds, y }, index) => {
      const childY = topOffset + y;
      itemElements.push(
        <Item
          indexes={indexes}
          datum={datum}
          data={data}
          x={groupX}
          y={childY}
          positionH={positionH}
          positionV="middle"
          uniformHeight={false}
        />,
      );
      btnElements.push(
        <BtnRemove
          indexes={indexes}
          x={
            groupIndex === 0
              ? groupX - btnBounds.width - btnSpacing
              : groupX + bounds.width + btnSpacing
          }
          y={childY + (bounds.height - btnBounds.height) / 2}
        />,
        <BtnAdd
          indexes={[groupIndex, index + 1]}
          x={groupX + (bounds.width - btnBounds.width) / 2}
          y={childY + bounds.height + gap / 2 - btnBounds.height / 2}
        />,
      );
    });

    if (entries.length) {
      btnElements.push(
        <BtnAdd
          indexes={[groupIndex, 0]}
          x={groupX + (entries[0].bounds.width - btnBounds.width) / 2}
          y={topOffset - gap / 2 - btnBounds.height / 2}
        />,
      );
    } else if (items.length > groupIndex) {
      btnElements.push(
        <BtnAdd
          indexes={[groupIndex, 0]}
          x={groupX + (itemWidth - btnBounds.width) / 2}
          y={topOffset - btnBounds.height / 2}
        />,
      );
    }
  });

  if (items.length < 2) {
    btnElements.push(
      <BtnAdd
        indexes={[1]}
        x={rightX + (itemWidth - btnBounds.width) / 2}
        y={topOffset + (itemsHeight - btnBounds.height) / 2}
      />,
    );
  }

  if (Divider) {
    decorElements.push(
      <Divider
        x={dividerX}
        y={topOffset + (itemsHeight - dividerBounds.height) / 2}
        colorPrimary={colors.colorPrimary}
        colorBg={colors.colorBg}
        colorPositive={getPaletteColor(options, [0]) || colors.colorPrimary}
        colorNegative={getPaletteColor(options, [1]) || colors.colorPrimary}
      />,
    );
  }

  return (
    <FlexLayout
      id="infographic-container"
      flexDirection="column"
      justifyContent="center"
      alignItems="center"
    >
      {titleContent}
      <Group>
        <Group>{decorElements}</Group>
        <ItemsGroup>{itemElements}</ItemsGroup>
        <BtnsGroup>{btnElements}</BtnsGroup>
      </Group>
    </FlexLayout>
  );
};

registerStructure('compare-binary-horizontal', {
  component: CompareBinaryHorizontal,
  composites: ['title', 'item'],
});
