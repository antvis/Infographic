/** @jsxImportSource ../../../../src */
import { describe, expect, it } from 'vitest';
import { getElementBounds } from '../../../../src';
import {
  BadgeCard,
  type BadgeCardProps,
} from '../../../../src/designs/items/BadgeCard';
import type { ThemeColors } from '../../../../src/themes';
import type { ItemDatum, ParsedData } from '../../../../src/types';
import { getDatumByIndexes } from '../../../../src/utils/data';

const themeColors: ThemeColors = {
  colorPrimary: '#ce422b',
  colorBg: '#ffffff',
  colorWhite: '#ffffff',
  isDarkMode: false,
  colorPrimaryBg: '#ce422b1a',
  colorText: '#262626',
  colorTextSecondary: '#5a5a5a',
  colorPrimaryText: '#ffffff',
  colorBgElevated: '#ffffff',
};

const LONG_DESC =
  'Collections implement IntoIterator to produce iterators via into_iter, iter, or iter_mut.';
const SHORT_DESC = 'Store closures as struct fields.';

const makeData = (items: ItemDatum[]): ParsedData => ({ items });

// 卡片背景 Rect 是 Group 的第一个 shape，覆盖范围即卡片高度
const getCardHeight = (
  data: ParsedData,
  index = 0,
  props: Partial<BadgeCardProps> = {},
) =>
  getElementBounds(
    <BadgeCard
      indexes={[index]}
      datum={data.items[index]}
      data={data}
      themeColors={themeColors}
      {...props}
    />,
  ).height;

describe('BadgeCard', () => {
  it('grows tall enough to contain a description that wraps past two lines', () => {
    const data = makeData([{ label: 'Iterator Basics', desc: LONG_DESC }]);

    // descY(48) + 3 行 × 1.2 × 11 向上取整 + gap(8) = 96
    expect(getCardHeight(data)).toBe(96);
  });

  it('keeps the compact height for descriptions that fit in two lines', () => {
    const data = makeData([{ label: 'Closure in Struct', desc: SHORT_DESC }]);

    // descY(48) + 2 行 × 1.2 × 11 向上取整 + gap(8) = 83
    expect(getCardHeight(data)).toBe(83);
  });

  it('gives every item the same height so grid cells stay aligned', () => {
    const data = makeData([
      { label: 'Closure in Struct', desc: SHORT_DESC },
      { label: 'Iterator Basics', desc: LONG_DESC },
    ]);

    // 首项 desc 较短，但高度必须按整批最长的 desc 统一
    expect(getCardHeight(data, 0)).toBe(getCardHeight(data, 1));
    expect(getCardHeight(data, 0)).toBe(96);
  });

  it('sizes flat items independently when the structure supports variable heights', () => {
    const data = makeData([{ desc: SHORT_DESC }, { desc: LONG_DESC }]);
    expect(getCardHeight(data, 0, { uniformHeight: false })).toBe(83);
    expect(getCardHeight(data, 1, { uniformHeight: false })).toBe(96);
  });

  it('falls back to the compact height when no item has a description', () => {
    const data = makeData([{ label: 'Closure Basics' }]);

    expect(getCardHeight(data)).toBe(80);
  });

  it('respects an explicitly provided height', () => {
    const data = makeData([{ label: 'Iterator Basics', desc: LONG_DESC }]);

    expect(
      getElementBounds(
        <BadgeCard
          indexes={[0]}
          datum={data.items[0]}
          data={data}
          themeColors={themeColors}
          themeConfig={{ item: { desc: { 'font-size': 18 } } }}
          height={120}
        />,
      ).height,
    ).toBe(120);
  });

  it('reserves two lines when the datum is not one of data.items', () => {
    // sequence-interaction 的泳道标题即如此：datum 由结构临时拼装，不在 data.items 中
    const data = makeData([{ label: 'Node' }]);

    expect(
      getElementBounds(
        <BadgeCard
          indexes={[0]}
          datum={{ label: 'Lane', desc: LONG_DESC }}
          data={data}
          themeColors={themeColors}
        />,
      ).height,
    ).toBe(83);
  });

  it('reserves two lines using a custom description font size', () => {
    const data = makeData([{ label: 'Custom font', desc: 'Short' }]);
    expect(
      getCardHeight(data, 0, {
        themeConfig: { item: { desc: { 'font-size': 18 } } },
      }),
    ).toBe(100);
  });

  it('applies the same font size precedence as the renderer', () => {
    const data = makeData([{ label: 'Custom font', desc: 'Short' }]);
    expect(
      getCardHeight(data, 0, {
        themeConfig: { base: { text: { 'font-size': 18 } } },
      }),
    ).toBe(100);
    const themeConfig = {
      base: { text: { 'font-size': 18 } },
      item: { desc: { 'font-size': 24 } },
    };
    expect(getCardHeight(data, 0, { themeConfig })).toBe(114);
    data.items[0].attributes = { desc: { 'font-size': 32 } };
    expect(getCardHeight(data, 0, { themeConfig })).toBe(133);
  });

  it('aligns mixed font sizes by the tallest description in pixels', () => {
    const data = makeData([
      { label: 'Three small lines', desc: 'One\nTwo\nThree' },
      {
        label: 'Two large lines',
        desc: 'Short',
        attributes: { desc: { 'font-size': 18 } },
      },
    ]);
    expect(getCardHeight(data, 0)).toBe(100);
    expect(getCardHeight(data, 1)).toBe(100);
  });

  it.each([
    [2, 128],
    ['30px', 116],
  ])(
    'uses custom line height %s when reserving description space',
    (lineHeight, expected) => {
      const data = makeData([{ desc: 'Short' }]);
      expect(
        getCardHeight(data, 0, {
          themeConfig: {
            item: { desc: { 'font-size': 18, 'line-height': lineHeight } },
          },
        }),
      ).toBe(expected);
    },
  );

  it('resolves a font size callback against the original component size', () => {
    const data = makeData([{ desc: 'Short' }]);
    expect(
      getCardHeight(data, 0, {
        themeConfig: {
          item: { desc: { 'font-size': (value) => Number(value) * 2 } },
        },
      }),
    ).toBe(109);
  });

  it('defers callbacks that need a real parent until rendering', () => {
    const data = makeData([{ desc: 'Short' }]);
    expect(
      getCardHeight(data, 0, {
        themeConfig: {
          item: {
            desc: {
              'font-size': (_value, node) =>
                Number(node.parentElement!.getAttribute('height')),
            },
          },
        },
      }),
    ).toBe(83);
  });

  const getNestedHeight = (
    data: ParsedData,
    indexes: number[],
    props: Partial<BadgeCardProps> = {},
  ) =>
    getCardHeight(data, 0, {
      indexes,
      datum: getDatumByIndexes(data, indexes),
      uniformHeight: false,
      ...props,
    });

  it('measures children descriptions without expanding a description-less root', () => {
    const data = makeData([
      {
        label: 'Root',
        children: [{ desc: 'Short' }, { desc: 'One\nTwo\nThree\nFour' }],
      },
    ]);
    expect(getNestedHeight(data, [0])).toBe(80);
    expect(getNestedHeight(data, [0, 0])).toBe(83);
    expect(getNestedHeight(data, [0, 1])).toBe(109);
  });

  it('lets a larger grandchild grow without expanding another branch', () => {
    const data = makeData([
      {
        label: 'Root',
        children: [
          { label: 'Left', children: [{ desc: 'Short' }] },
          {
            label: 'Right',
            children: [
              {
                desc: 'One\nTwo\nThree',
                attributes: { desc: { 'font-size': 18 } },
              },
            ],
          },
        ],
      },
    ]);
    expect(getNestedHeight(data, [0, 0])).toBe(80);
    expect(getNestedHeight(data, [0, 1])).toBe(80);
    expect(getNestedHeight(data, [0, 0, 0])).toBe(83);
    expect(getNestedHeight(data, [0, 1, 0])).toBe(121);
  });

  it('sizes each comparison child independently from the other group', () => {
    const data = makeData([
      {
        label: 'Left',
        children: [{ desc: 'Short' }, { label: 'No description' }],
      },
      {
        label: 'Right',
        children: [
          {
            desc: 'One\nTwo\nThree',
            attributes: { desc: { 'font-size': 18 } },
          },
        ],
      },
    ]);
    expect(getNestedHeight(data, [0, 0])).toBe(83);
    expect(getNestedHeight(data, [0, 1])).toBe(80);
    expect(getNestedHeight(data, [1, 0])).toBe(121);
  });

  it('keeps an empty sample independent from the populated right group', () => {
    const data = makeData([
      { label: 'Left', children: [] },
      {
        label: 'Right',
        children: [
          {
            desc: 'One\nTwo\nThree',
            attributes: { desc: { 'font-size': 18 } },
          },
        ],
      },
    ]);
    expect(
      getCardHeight(data, 0, {
        datum: {},
        indexes: [0, 0],
        uniformHeight: false,
      }),
    ).toBe(80);
    expect(getNestedHeight(data, [1, 0])).toBe(121);
  });

  it('preserves nested indexes when evaluating a description font callback', () => {
    const data = makeData([
      {
        label: 'Root',
        children: [{ desc: 'Short' }, { desc: 'One\nTwo\nThree' }],
      },
    ]);
    const themeConfig = {
      item: {
        desc: {
          'font-size': (_value: unknown, node: SVGElement) =>
            node.dataset.indexes === '0,1' ? 18 : 11,
        },
      },
    };
    expect(getNestedHeight(data, [0, 0], { themeConfig })).toBe(83);
    expect(getNestedHeight(data, [0, 1], { themeConfig })).toBe(121);
    expect(getNestedHeight(data, [0, 1], { themeConfig, height: 120 })).toBe(
      120,
    );
  });
});
