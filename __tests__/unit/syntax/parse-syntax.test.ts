import { describe, expect, it } from 'vitest';
import { parseSyntax } from '../../../src/syntax';

describe('parseSyntax', () => {
  it('parses arrays and preserves string values with spaces', () => {
    const input = `
infographic
theme
  palette #f00 #0f0 #00f
data
  desc Q1 Growth Highlights
  items
    - label MAU
      value 12.3
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.palette).toEqual([
      '#f00',
      '#0f0',
      '#00f',
    ]);
    expect(result.options.data?.desc).toBe('Q1 Growth Highlights');
    expect(result.options.data?.items?.[0]).toMatchObject({
      label: 'MAU',
      value: 12.3,
    });
  });

  it('reports schema mismatch without breaking parsing', () => {
    const input = `
data
  desc
    - hello
    - world
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.options.data?.items?.[0]?.label).toBe('A');
    expect(
      result.errors.some(
        (error) =>
          error.code === 'schema_mismatch' && error.path === 'data.desc',
      ),
    ).toBe(true);
  });

  it('allows custom properties on data items', () => {
    const input = `
data
  items
    - label A
      time 1996
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items?.[0]).toMatchObject({
      label: 'A',
      time: 1996,
    });
  });

  it('uses infographic shorthand for template and merges blocks', () => {
    const input = `
infographic sales-dashboard
  data
    items
      - label Revenue
`;
    const result = parseSyntax(input);
    expect(result.options.template).toBe('sales-dashboard');
    expect(result.options.data?.items?.[0]?.label).toBe('Revenue');
  });

  it('parses nested data and design/theme shorthand', () => {
    const input = `
infographic sales-dashboard
theme
  palette
    - #f00
    - #0f0
  colorBg #000
  stylize rough
    roughness 0.3
design
  structure sequence-timeline
    gap 12
    showIcon true
  item compact-card
data
  title Q1
  desc Stream syntax demo
  items
    - label MAU
      value 12.3
      children
        - label Revenue
          value 4.5
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.template).toBe('sales-dashboard');
    expect(result.options.themeConfig?.palette).toEqual(['#f00', '#0f0']);
    expect(result.options.themeConfig?.colorBg).toBe('#000');
    expect(result.options.themeConfig?.stylize).toMatchObject({
      type: 'rough',
      roughness: 0.3,
    });
    expect(result.options.design?.structure).toMatchObject({
      type: 'sequence-timeline',
      gap: 12,
      showIcon: true,
    });
    expect(result.options.data?.items?.[0]?.children?.[0]).toMatchObject({
      label: 'Revenue',
      value: 4.5,
    });
  });

  it('parses explicit relation items', () => {
    const input = `
data
  items
    - label Node A
  relations
    - from Node A
      to Node B
    - from Node B
      to Node C
      label Supports
    - id edge-1
      from Node C
      to Node D
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.relations).toEqual([
      { from: 'Node A', to: 'Node B' },
      { from: 'Node B', to: 'Node C', label: 'Supports' },
      { id: 'edge-1', from: 'Node C', to: 'Node D' },
    ]);
  });

  it('parses mermaid-style relations and creates items', () => {
    const input = `
data
  relations
    A - The Edge Between A and B -> B
    B -> C[Label of C]
    C -->|The Edge Between C and D| D
    D <- E
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items).toEqual([
      { id: 'A', label: 'A' },
      { id: 'B', label: 'B' },
      { id: 'C', label: 'Label of C' },
      { id: 'D', label: 'D' },
      { id: 'E', label: 'E' },
    ]);
    expect(result.options.data?.relations).toEqual([
      { from: 'A', to: 'B', label: 'The Edge Between A and B' },
      { from: 'B', to: 'C' },
      { from: 'C', to: 'D', label: 'The Edge Between C and D' },
      { from: 'E', to: 'D' },
    ]);
  });

  it('merges mermaid nodes with explicit items', () => {
    const input = `
data
  items
    - id C
      label Explicit C
    - label Node A
  relations
    A -> C[Implicit C]
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items).toEqual([
      { id: 'C', label: 'Explicit C' },
      { id: 'Node A', label: 'Node A' },
      { id: 'A', label: 'A' },
    ]);
    expect(result.options.data?.relations).toEqual([{ from: 'A', to: 'C' }]);
  });

  it('fills missing ids from item labels when explicit relations exist', () => {
    const input = `
data
  items
    - label Start
    - label End
  relations
    - from Start
      to End
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items).toEqual([
      { id: 'Start', label: 'Start' },
      { id: 'End', label: 'End' },
    ]);
    expect(result.options.data?.relations).toEqual([
      { from: 'Start', to: 'End' },
    ]);
  });

  it('fills missing ids from node labels when explicit relations exist', () => {
    const input = `
data
  nodes
    - label Start
    - label End
  relations
    - from Start
      to End
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.nodes).toEqual([
      { id: 'Start', label: 'Start' },
      { id: 'End', label: 'End' },
    ]);
    expect(result.options.data?.relations).toEqual([
      { from: 'Start', to: 'End' },
    ]);
  });

  it('tolerates extra dashes and mermaid edge variants', () => {
    const input = `
data
  relations
    A ----> B
    B -.- C
    C ==>|Edge Label| D
    D --x E
    E <--x F
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.relations).toEqual([
      { from: 'A', to: 'B' },
      { from: 'B', to: 'C', direction: 'none' },
      { from: 'C', to: 'D', label: 'Edge Label' },
      { from: 'D', to: 'E' },
      { from: 'E', to: 'F', direction: 'both' },
    ]);
  });

  it('parses node styles and attributes as labels', () => {
    const input = `
data
  relations
    id1([Label Text]) -> id2(label text)
    id3@{icon:"star"} --> id4["Quoted Label"]
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items).toEqual([
      { id: 'id1', label: 'Label Text' },
      { id: 'id2', label: 'label text' },
      { id: 'id3', label: 'id3' },
      { id: 'id4', label: 'Quoted Label' },
    ]);
    expect(result.options.data?.relations).toEqual([
      { from: 'id1', to: 'id2' },
      { from: 'id3', to: 'id4' },
    ]);
  });

  it('supports quoted edge labels and escaped quotes', () => {
    const input = `
data
  relations
    A -->|"Edge: A -> B"| B
    B -->|'"Quoted" edge'| C
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.relations).toEqual([
      { from: 'A', to: 'B', label: 'Edge: A -> B' },
      { from: 'B', to: 'C', label: '"Quoted" edge' },
    ]);
  });

  it.each([
    ['A - looks up -> B', { from: 'A', to: 'B', label: 'looks up' }],
    ['A - box -> B', { from: 'A', to: 'B', label: 'box' }],
    ['A -order-> B', { from: 'A', to: 'B', label: 'order' }],
    ['A -undo-> B', { from: 'A', to: 'B', label: 'undo' }],
    ['A - loading... -> B', { from: 'A', to: 'B', label: 'loading...' }],
    [
      'A <- loop -> B',
      { from: 'A', to: 'B', label: 'loop', direction: 'both' },
    ],
    ['A -x-> B', { from: 'A', to: 'B', label: 'x' }],
    ['A-->order', { from: 'A', to: 'order' }],
  ])('does not read letters or dots as arrows in %s', (line, relation) => {
    const result = parseSyntax(`data\n  relations\n    ${line}`);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.relations).toEqual([relation]);
    expect(result.options.data?.items).toEqual([
      { id: relation.from, label: relation.from },
      { id: relation.to, label: relation.to },
    ]);
  });

  it.each([
    ['A ..> B', { from: 'A', to: 'B' }],
    ['A <.. B', { from: 'B', to: 'A' }],
  ])('parses dotted arrows in %s', (line, relation) => {
    const result = parseSyntax(`data\n  relations\n    ${line}`);
    expect(result.options.data?.relations).toEqual([relation]);
  });

  it('parses split bidirectional arrow <- label ->', () => {
    const input = `
data
  relations
    client-established <- 数据传输 -> server-established
    A <-- Transfer --> B
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items).toEqual([
      { id: 'client-established', label: 'client-established' },
      { id: 'server-established', label: 'server-established' },
      { id: 'A', label: 'A' },
      { id: 'B', label: 'B' },
    ]);
    expect(result.options.data?.relations).toEqual([
      {
        from: 'client-established',
        to: 'server-established',
        label: '数据传输',
        direction: 'both',
      },
      { from: 'A', to: 'B', label: 'Transfer', direction: 'both' },
    ]);
  });

  it('treats marker arrows as bidirectional when on both sides', () => {
    const input = `
data
  relations
    A <--x B
    C x--x D
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.relations).toEqual([
      { from: 'A', to: 'B', direction: 'both' },
      { from: 'C', to: 'D', direction: 'both' },
    ]);
  });

  it('ignores incomplete relation lines', () => {
    const input = `
data
  relations
    A -->
    B --> C
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items).toEqual([
      { id: 'A', label: 'A' },
      { id: 'B', label: 'B' },
      { id: 'C', label: 'C' },
    ]);
    expect(result.options.data?.relations).toEqual([{ from: 'B', to: 'C' }]);
  });

  it('keeps parallel edges between the same nodes', () => {
    const input = `
data
  relations
    A -> B
    A -> B
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.relations).toEqual([
      { from: 'A', to: 'B' },
      { from: 'A', to: 'B' },
    ]);
  });

  it('items override relation-defined nodes and repeated ids', () => {
    const input = `
data
  relations
    X -> Y[From Relations]
  items
    - id Y
      label From Items
    - id X
      label First
    - id X
      label Second
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items).toEqual([
      { id: 'Y', label: 'From Items' },
      { id: 'X', label: 'Second' },
    ]);
    expect(result.options.data?.relations).toEqual([{ from: 'X', to: 'Y' }]);
  });

  it('treats # and // as content, overrides repeated blocks, and reports unknown keys', () => {
    const input = `
width 100 # comment
foo bar
theme
  palette #f00
theme
  colorPrimary #0f0
data
  desc http://example.com // trailing comment
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.options.width).toBe(100);
    expect(result.options.themeConfig?.colorPrimary).toBe('#0f0');
    expect(result.options.themeConfig?.palette).toBeUndefined();
    expect(result.options.data?.desc).toBe(
      'http://example.com // trailing comment',
    );
    expect(
      result.errors.some(
        (error) => error.code === 'unknown_key' && error.path === 'foo',
      ),
    ).toBe(true);
  });

  it('parses palette name strings when a single inline value is provided', () => {
    const input = `
theme
  palette antv
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.palette).toBe('antv');
  });

  it('treats single inline hex colors as palette arrays', () => {
    const input = `
theme
  palette #ff00aa
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.palette).toEqual(['#ff00aa']);
  });

  it('treats single inline rgb colors as palette arrays', () => {
    const input = `
theme
  palette rgba(255, 0, 0, 0.5)
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.palette).toEqual([
      'rgba(255, 0, 0, 0.5)',
    ]);
  });

  it('treats yaml-style palette lists as arrays even with one item', () => {
    const input = `
theme
  palette
    - #abcdef
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.palette).toEqual(['#abcdef']);
  });

  it('drops invalid theme color values and reports errors', () => {
    const input = `
theme
  colorBg #1
  colorPrimary #00ff99
`;
    const result = parseSyntax(input);
    expect(result.options.themeConfig?.colorBg).toBeUndefined();
    expect(result.options.themeConfig?.colorPrimary).toBe('#00ff99');
    expect(
      result.errors.some(
        (error) =>
          error.code === 'invalid_value' && error.path === 'theme.colorBg',
      ),
    ).toBe(true);
  });

  it('filters invalid palette entries but keeps valid ones', () => {
    const input = `
theme
  palette #0ff #0f0 #1
`;
    const result = parseSyntax(input);
    expect(result.options.themeConfig?.palette).toEqual(['#0ff', '#0f0']);
    expect(
      result.errors.some(
        (error) =>
          error.code === 'invalid_value' && error.path === 'theme.palette[2]',
      ),
    ).toBe(true);
  });

  it('parses theme base text colors', () => {
    const input = `
theme
  base
    text
      fill #123456
      stroke #1
    shape
      fill red
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.base?.text?.fill).toBe('#123456');
    expect(result.options.themeConfig?.base?.text?.stroke).toBeUndefined();
    expect(result.options.themeConfig?.base?.shape?.fill).toBe('red');
  });

  it('parses dotted key paths as nested objects', () => {
    const input = `
theme.base.text.fill #fff
theme.base.shape.fill red
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.base?.text?.fill).toBe('#fff');
    expect(result.options.themeConfig?.base?.shape?.fill).toBe('red');
  });

  it('supports mixing dotted keys with indented blocks', () => {
    const input = `
theme
  base
    shape
      stroke #654321
  base.text.fill #123456
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.base?.text?.fill).toBe('#123456');
    expect(result.options.themeConfig?.base?.shape?.stroke).toBe('#654321');
  });

  it('parses template block shorthand and width string values', () => {
    const input = `
template sales-dashboard
width 100%
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.template).toBe('sales-dashboard');
    expect(result.options.width).toBe('100%');
  });

  it('infers template from a bare first line and emits a warning', () => {
    const input = `
sales-dashboard
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.template).toBe('sales-dashboard');
    expect(result.options.data?.items?.[0]?.label).toBe('A');
    expect(result.warnings).toMatchObject([
      {
        path: 'template',
        code: 'implicit_template',
        raw: 'sales-dashboard',
      },
    ]);
  });

  it('does not infer template from unknown root keys with values', () => {
    const input = `
widht 100
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.warnings).toHaveLength(0);
    expect(
      result.errors.some(
        (error) => error.code === 'unknown_key' && error.path === 'widht',
      ),
    ).toBe(true);
    expect(result.options.template).toBeUndefined();
  });

  it('treats block order as irrelevant', () => {
    const inputA = `
infographic sales-dashboard
theme
  colorPrimary #0f0
design
  structure sequence-timeline
    gap 12
data
  title Q1
  items
    - label A
width 100
height 200
`;
    const inputB = `
height 200
data
  title Q1
  items
    - label A
design
  structure sequence-timeline
    gap 12
theme
  colorPrimary #0f0
infographic sales-dashboard
width 100
`;
    const resultA = parseSyntax(inputA);
    const resultB = parseSyntax(inputB);
    expect(resultA.errors).toHaveLength(0);
    expect(resultB.errors).toHaveLength(0);
    expect(resultA.options).toEqual(resultB.options);
  });

  it('overrides repeated blocks with the last definition', () => {
    const input = `
template alpha
template beta
data
  items
    - label First
data
  desc Second
design
  structure timeline
design
  item compact-card
    showIcon true
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.template).toBe('beta');
    expect(result.options.data?.desc).toBe('Second');
    expect(result.options.data?.items).toBeUndefined();
    expect(result.options.design?.structure).toBeUndefined();
    expect(result.options.design?.item).toMatchObject({
      type: 'compact-card',
      showIcon: true,
    });
  });

  it('parses colon/equals separators and root keys without indent', () => {
    const input = `
infographic
width:100
height=200
data
  items
    - label A
      value 1
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.width).toBe(100);
    expect(result.options.height).toBe(200);
    expect(result.options.data?.items?.[0]).toMatchObject({
      label: 'A',
      value: 1,
    });
  });

  it('accepts width separators with and without spaces', () => {
    const cases = [
      { input: 'width 100', expected: 100 },
      { input: 'width:100', expected: 100 },
      { input: 'width: 110', expected: 110 },
      { input: 'width = 120', expected: 120 },
      { input: 'width=130', expected: 130 },
    ];
    cases.forEach(({ input, expected }) => {
      const result = parseSyntax(`${input}\n`);
      expect(result.errors).toHaveLength(0);
      expect(result.options.width).toBe(expected);
    });
  });

  it('accepts separators in nested objects and list items', () => {
    const input = `
data
  title: Q1
  desc=Hello
  items
    - label: A
      value=1
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.title).toBe('Q1');
    expect(result.options.data?.desc).toBe('Hello');
    expect(result.options.data?.items?.[0]).toMatchObject({
      label: 'A',
      value: 1,
    });
  });

  it('parses tab indentation', () => {
    const input = `infographic
\tdata
\t\titems
\t\t\t- label A
\t\t\t  value 1
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.data?.items?.[0]).toMatchObject({
      label: 'A',
      value: 1,
    });
  });

  it('parses comma-separated and JSON-style arrays', () => {
    const input = `
theme
  palette #f00, #0f0, #00f
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.palette).toEqual([
      '#f00',
      '#0f0',
      '#00f',
    ]);
  });

  it('parses bracket array values', () => {
    const input = `
theme
  palette [#f00, #0f0]
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.palette).toEqual(['#f00', '#0f0']);
  });

  it('ignores incomplete bracket arrays in streaming output', () => {
    const input = `
theme
  colorBg #000
  palette [#f00
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.options.themeConfig?.colorBg).toBe('#000');
    expect(result.options.themeConfig?.palette).toBeUndefined();
    expect(result.options.data?.items?.[0]?.label).toBe('A');
  });

  it('keeps values with # or // when not treated as comments', () => {
    const input = `
theme
  colorPrimary #ff0
data
  desc Q1#Growth http://example.com//foo
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.colorPrimary).toBe('#ff0');
    expect(result.options.data?.desc).toBe('Q1#Growth http://example.com//foo');
  });

  it('ignores markdown code fences and comment-only lines', () => {
    const input = `
\`\`\`infographic
# generated by AI
// another comment
infographic sales-dashboard
theme
  palette #fff #000
  // indented comment
data
  # block comment
  items
    - label A
      // item comment
      value 1
\`\`\`
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.template).toBe('sales-dashboard');
    expect(result.options.themeConfig?.palette).toEqual(['#fff', '#000']);
    expect(result.options.data?.items?.[0]).toMatchObject({
      label: 'A',
      value: 1,
    });
  });

  it('parses numeric values with trailing # or // content', () => {
    const input = `
width 100#comment
data
  items
    - label A
      value 12.3//comment
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.width).toBe(100);
    expect(result.options.data?.items?.[0]?.value).toBe(12.3);
  });

  it('accepts boolean values case-insensitively', () => {
    const input = `
design
  structure sequence-timeline
    showIcon True
data
  relations
    - from A
      to B
      showArrow FALSE
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.design?.structure).toMatchObject({
      type: 'sequence-timeline',
      showIcon: true,
    });
    expect(result.options.data?.relations?.[0]).toMatchObject({
      from: 'A',
      to: 'B',
      showArrow: 'false',
    });
  });

  it('supports template/theme full shorthand forms', () => {
    const input = `
template
  type sales-dashboard
theme theme-name
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.template).toBe('sales-dashboard');
    expect(result.options.theme).toBe('theme-name');
  });

  it('parses theme base/title/desc blocks with custom fields', () => {
    const input = `
theme
  title
    font-family Alibaba PuHuiTi
    fill pink
  desc
    lineHeight 1.2
  base
    global
      opacity 0.5
    shape
      radius 4
    text
      fontSize 12
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.themeConfig?.title).toMatchObject({
      'font-family': 'Alibaba PuHuiTi',
      fill: 'pink',
    });
    expect(result.options.themeConfig?.desc).toMatchObject({
      lineHeight: 1.2,
    });
    expect(result.options.themeConfig?.base).toMatchObject({
      global: { opacity: 0.5 },
      shape: { radius: 4 },
      text: { fontSize: 12 },
    });
  });

  it('parses design item/title blocks with shorthand types', () => {
    const input = `
design
  item compact-card
    showIcon true
  title default
    align center
  structure sequence-timeline
    gap 12
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(result.errors).toHaveLength(0);
    expect(result.options.design?.item).toMatchObject({
      type: 'compact-card',
      showIcon: true,
    });
    expect(result.options.design?.title).toMatchObject({
      type: 'default',
      align: 'center',
    });
    expect(result.options.design?.structure).toMatchObject({
      type: 'sequence-timeline',
      gap: 12,
    });
  });

  it('reports invalid enum/number values but keeps parsing later blocks', () => {
    const input = `
theme
  stylize
    type triangle
    roughness abc
data
  items
    - label A
`;
    const result = parseSyntax(input);
    expect(
      result.errors.some(
        (error) =>
          error.code === 'invalid_value' && error.path === 'theme.stylize.type',
      ),
    ).toBe(true);
    expect(
      result.errors.some(
        (error) =>
          error.code === 'invalid_value' &&
          error.path === 'theme.stylize.roughness',
      ),
    ).toBe(true);
    expect(result.options.data?.items?.[0]?.label).toBe('A');
  });

  it('reports unknown nested keys but allows unknown in design/theme objects', () => {
    const input = `
data
  foo bar
design
  structure
    custom alpha
theme
  title
    customFont 12
`;
    const result = parseSyntax(input);
    expect(
      result.errors.some(
        (error) => error.code === 'unknown_key' && error.path === 'data.foo',
      ),
    ).toBe(true);
    expect(
      result.errors.some(
        (error) =>
          error.code === 'unknown_key' &&
          error.path === 'design.structure.custom',
      ),
    ).toBe(false);
    expect(
      result.errors.some(
        (error) =>
          error.code === 'unknown_key' &&
          error.path === 'theme.title.customFont',
      ),
    ).toBe(false);
  });

  it('reports array/object mismatches while still parsing later blocks', () => {
    const input = `
data
  items
    label A
theme
  colorBg #000
`;
    const result = parseSyntax(input);
    expect(
      result.errors.some(
        (error) =>
          error.code === 'schema_mismatch' && error.path === 'data.items',
      ),
    ).toBe(true);
    expect(result.options.themeConfig?.colorBg).toBe('#000');
  });

  it('reports bad list or syntax but keeps parsing later blocks', () => {
    const input = `
- label Oops
data
  items
    - label OK
    foo bar
theme
  colorBg #000
`;
    const result = parseSyntax(input);
    expect(result.errors.some((error) => error.code === 'bad_list')).toBe(true);
    expect(result.errors.some((error) => error.code === 'bad_syntax')).toBe(
      true,
    );
    expect(result.options.data?.items?.[0]?.label).toBe('OK');
    expect(result.options.themeConfig?.colorBg).toBe('#000');
  });

  it('reports bad_syntax when dotted keys traverse list nodes', () => {
    const input = `
data
  items
    - label A
data.items.label B
theme
  colorBg #000
`;
    const result = parseSyntax(input);
    expect(
      result.errors.some(
        (error) => error.code === 'bad_syntax' && error.path === 'data.items',
      ),
    ).toBe(true);
    expect(result.options.themeConfig?.colorBg).toBe('#000');
  });

  it('reports bad_syntax for unsafe key parts in dotted paths', () => {
    const input = `
data.__proto__.polluted true
data.safe.constructor value
theme
  colorBg #000
`;
    const result = parseSyntax(input);
    expect(
      result.errors.some(
        (error) =>
          error.code === 'bad_syntax' &&
          error.path === 'data.__proto__.polluted',
      ),
    ).toBe(true);
    expect(
      result.errors.some(
        (error) =>
          error.code === 'bad_syntax' && error.path === 'data.safe.constructor',
      ),
    ).toBe(true);
    expect(result.options.themeConfig?.colorBg).toBe('#000');
  });

  it('reports bad_syntax for unsafe non-dotted keys', () => {
    const input = `
__proto__ hacked
constructor hacked
prototype hacked
theme
  colorBg #000
`;
    const result = parseSyntax(input);
    expect(
      result.errors.some(
        (error) => error.code === 'bad_syntax' && error.path === '__proto__',
      ),
    ).toBe(true);
    expect(
      result.errors.some(
        (error) => error.code === 'bad_syntax' && error.path === 'constructor',
      ),
    ).toBe(true);
    expect(
      result.errors.some(
        (error) => error.code === 'bad_syntax' && error.path === 'prototype',
      ),
    ).toBe(true);
    expect(result.options.themeConfig?.colorBg).toBe('#000');
  });
});
