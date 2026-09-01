import { describe, expect, it } from 'vitest';
import {
  Infographic,
  type InfographicOptions,
  type ParsedInfographicOptions,
} from '../../../../src';
import { parseOptions } from '../../../../src/options';
import type { ItemDatum } from '../../../../src/types';

function compose(structure: Record<string, any>, items: ItemDatum[]) {
  const options: Partial<InfographicOptions> = {
    data: { items },
    design: { structure: structure as any, item: { type: 'badge-card' } },
    themeConfig: { base: { text: { 'font-family': 'Arial' } } },
  };
  const svg = new Infographic(options).compose(
    parseOptions(options) as ParsedInfographicOptions,
  );
  const cards = Array.from(
    svg.querySelectorAll<SVGGElement>('[data-element-type="items-group"] > g'),
  ).map((group) => {
    const label = group.querySelector('[data-element-type="item-label"]')!;
    const rect = group.querySelector('rect[data-element-type="shape"]')!;
    const x = Number(group.getAttribute('x'));
    const y = Number(group.getAttribute('y'));
    const width = Number(rect.getAttribute('width'));
    const height = Number(rect.getAttribute('height'));
    return {
      indexes: label.getAttribute('data-indexes')!,
      x,
      y,
      width,
      height,
      right: x + width,
      bottom: y + height,
      centerX: x + width / 2,
      centerY: y + height / 2,
    };
  });
  return { svg, cards };
}

function expectNoOverlap(cards: ReturnType<typeof compose>['cards']) {
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i],
        b = cards[j];
      const overlapX = Math.min(a.right, b.right) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
      expect(
        overlapX <= 0 || overlapY <= 0,
        `${a.indexes} overlaps ${b.indexes}`,
      ).toBe(true);
    }
  }
}

const tree: ItemDatum[] = [
  {
    label: 'Root',
    children: [
      {
        label: 'Short branch',
        desc: 'Short',
        children: [{ label: 'Small leaf', desc: 'Short' }],
      },
      {
        label: 'Long branch',
        desc: 'One\nTwo\nThree\nFour',
        children: [
          {
            label: 'Large leaf',
            desc: 'One\nTwo\nThree\nFour\nFive',
            attributes: { desc: { 'font-size': 18 } },
          },
          { label: 'Empty leaf' },
        ],
      },
    ],
  },
];

const comparison: ItemDatum[] = [
  {
    label: 'Left',
    children: [{ label: 'Short', desc: 'Short' }, { label: 'Empty' }],
  },
  {
    label: 'Right',
    children: [
      {
        label: 'Long',
        desc: 'One\nTwo\nThree\nFour',
        attributes: { desc: { 'font-size': 18 } },
      },
      { label: 'Short', desc: 'Short' },
    ],
  },
];

describe('BadgeCard structures with independent heights', () => {
  it.each(['top-bottom', 'bottom-top', 'left-right', 'right-left'])(
    'keeps tree backgrounds independent and connects their actual edges (%s)',
    (orientation) => {
      const { cards, svg } = compose(
        { type: 'hierarchy-tree', orientation, nodeGap: 60, levelGap: 80 },
        tree,
      );
      expect(cards.map((c) => c.height)).toEqual([80, 83, 109, 83, 164, 80]);
      expectNoOverlap(cards);
      const horizontal =
        orientation === 'left-right' || orientation === 'right-left';
      const forward =
        orientation === 'top-bottom' || orientation === 'left-right';
      const paths = Array.from(
        svg.querySelectorAll('[data-element-type="shapes-group"] path'),
      );
      expect(paths).toHaveLength(cards.length - 1);
      cards.slice(1).forEach((child, index) => {
        const parentKey = child.indexes.split(',').slice(0, -1).join(',');
        const parent = cards.find((c) => c.indexes === parentKey)!;
        const coordinates = paths[index]
          .getAttribute('d')!
          .match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi)!
          .map(Number);
        const start = coordinates.slice(0, 2);
        const end = coordinates.slice(-2);
        expect(start[0]).toBeCloseTo(
          horizontal ? (forward ? parent.right : parent.x) : parent.centerX,
        );
        expect(start[1]).toBeCloseTo(
          horizontal ? parent.centerY : forward ? parent.bottom : parent.y,
        );
        expect(end[0]).toBeCloseTo(
          horizontal ? (forward ? child.x : child.right) : child.centerX,
        );
        expect(end[1]).toBeCloseTo(
          horizontal ? child.centerY : forward ? child.y : child.bottom,
        );
      });
    },
  );

  it.each(['vs', 'pros-cons-fold', 'pros-cons-arrow'])(
    'stacks each comparison column using its own card heights (%s)',
    (dividerType) => {
      const { cards } = compose(
        { type: 'compare-binary-horizontal', dividerType, gap: 20 },
        comparison,
      );
      expect(cards.map((c) => c.height)).toEqual([83, 80, 143, 83]);
      expect(cards[0].y).toBe(cards[2].y);
      expect(cards[1].y - cards[0].bottom).toBe(20);
      expect(cards[3].y - cards[2].bottom).toBe(20);
      expect(cards[1].y).not.toBe(cards[3].y);
      expectNoOverlap(cards);
    },
  );

  it('lays out the populated side when the other comparison column is empty', () => {
    const { cards } = compose({ type: 'compare-binary-horizontal', gap: 20 }, [
      { label: 'Empty', children: [] },
      comparison[1],
    ]);
    expect(cards.map((c) => c.height)).toEqual([143, 83]);
    expect(cards[1].y - cards[0].bottom).toBe(20);
  });

  it('retains uniform heights and row spacing in a flat grid', () => {
    const { cards } = compose({ type: 'list-grid', columns: 1, gap: 24 }, [
      { label: 'Short', desc: 'Short' },
      { label: 'Long', desc: 'One\nTwo\nThree\nFour' },
    ]);
    expect(cards.map((c) => c.height)).toEqual([109, 109]);
    expect(cards[1].y - cards[0].bottom).toBe(24);
  });
});
