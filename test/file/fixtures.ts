import {
  createEmptyDocument,
  type Document,
  type Element,
  loadDocument,
  type Sheet,
  type TextStyle,
} from '@devella/core';

type Of<T extends Element['type']> = Extract<Element, { type: T }>;

export const style: TextStyle = {
  font: 'Patrick Hand',
  fontSize: 20,
  color: 'auto',
  align: 'left',
  lineHeight: 1.3,
};

const common = { rotation: 0, z: 0, locked: false };

export function sheet(id: string, name: string, order: number): Sheet {
  return {
    id,
    name,
    x: order * 900,
    y: 0,
    width: 794,
    height: 1123,
    paper: { color: '#ffffff', template: 'lined', spacing: 32, lineColor: '#d9e3f0' },
    order,
  };
}

export function text(id: string, parentId: string | null, y: number, markdown: string): Of<'text'> {
  return {
    ...common,
    id,
    parentId,
    type: 'text',
    x: 40,
    y,
    text: markdown,
    style,
    width: 300,
    autoWidth: false,
  };
}

export function note(id: string, parentId: string | null, y: number, markdown: string): Of<'note'> {
  return {
    ...common,
    id,
    parentId,
    type: 'note',
    x: 40,
    y,
    text: markdown,
    style,
    width: 200,
    minHeight: 100,
    color: '#fff3c4',
    padding: 14,
  };
}

export function todo(
  id: string,
  parentId: string | null,
  y: number,
  title: string,
  items: [string, boolean][],
): Of<'todo'> {
  return {
    ...common,
    id,
    parentId,
    type: 'todo',
    x: 40,
    y,
    title,
    items: items.map(([words, done]) => ({ text: words, done })),
    width: 280,
    color: '#ffffff',
    style,
  };
}

export function table(
  id: string,
  parentId: string | null,
  y: number,
  cells: string[][],
  header = true,
): Of<'table'> {
  return {
    ...common,
    id,
    parentId,
    type: 'table',
    x: 40,
    y,
    cells,
    colWidths: cells[0]?.map(() => 100) ?? [100],
    header,
    headerFill: '#e8f3ff',
    stroke: 'auto',
    strokeStyle: 'neat',
    seed: 3,
    style,
  };
}

export function stroke(id: string, parentId: string | null, y: number): Of<'stroke'> {
  return {
    ...common,
    id,
    parentId,
    type: 'stroke',
    tool: 'pen',
    x: 40,
    y,
    color: 'auto',
    size: 4,
    points: [
      [0, 0, 0.5],
      [40, 10, 0.6],
    ],
  };
}

/** A valid schema-2 document with `sheets` and `elements`, checked by core. */
export function documentWith(sheets: Sheet[], elements: Element[], title = 'Notes'): Document {
  return loadDocument({ ...createEmptyDocument(title), sheets, elements });
}

/** Two pages (given out of order) with words on them, a stroke, and a note on the canvas. */
export function sampleDocument(): Document {
  return documentWith(
    [sheet('s2', 'Second page', 1), sheet('s1', 'First page', 0)],
    [
      text('t2', 's1', 400, 'Lower block'),
      text('t1', 's1', 100, '# Plan\nSee **this** and [the next page](#Second%20page)'),
      todo('d1', 's2', 100, 'Errands', [
        ['Buy paper', true],
        ['Call [[Mum]]', false],
      ]),
      table('b1', 's2', 300, [
        ['Name', 'Type'],
        ['id', 'int'],
      ]),
      stroke('k1', 's2', 600),
      note('n1', null, 2000, 'On the canvas #idea'),
    ],
  );
}
