import assert from 'node:assert/strict';
import test from 'node:test';
import type { ITableInstance } from '@/blocks/CanvasTable/typings';
import { createResultHeaderCustomRender } from './headerRender';
import {
  COMPACT_COLUMN_WIDTH,
  RESULT_TABLE_CONTENT_LAYOUT_OPTIONS,
  restoreResizedColumnWidths,
  saveResizedColumnWidths,
} from './layoutOptions';

test('result tables keep fixed rows while allowing wrapped content on demand', () => {
  assert.deepEqual(RESULT_TABLE_CONTENT_LAYOUT_OPTIONS, {
    autoWrapText: true,
    heightMode: 'standard',
    maxCharactersNumber: Number.MAX_SAFE_INTEGER,
  });
});

test('compact headers have the same width regardless of comment length and keep the original metadata', () => {
  const comment = '归属人类型，0：三网经纪人，1：三网公司，\r\n2：其他账号';
  const params = {
    data: { name: 'owner_type', dataType: 'INT' as any, comment },
    fontSize: 13,
    theme: {} as any,
    visibility: { showFieldType: false },
  };
  const normal = createResultHeaderCustomRender(params);
  const compact = createResultHeaderCustomRender({ ...params, compactColumns: true });
  const short = createResultHeaderCustomRender({
    ...params,
    data: { name: 'id', dataType: 'INT' as any, comment: '主键' },
    compactColumns: true,
  });

  assert.ok(normal.expectedWidth > COMPACT_COLUMN_WIDTH);
  assert.equal(short.expectedWidth, compact.expectedWidth);
  assert.equal(compact.expectedWidth, COMPACT_COLUMN_WIDTH);
  assert.equal(compact.expectedHeight, normal.expectedHeight);
  assert.equal(compact.elements.length, 2);
  const [name, detail] = compact.elements;
  assert.equal(detail.ellipsis, true);
  assert.equal(detail.maxLineWidth, COMPACT_COLUMN_WIDTH - 16);
  assert.ok(name.maxLineWidth < detail.maxLineWidth);
  assert.equal(detail.text, comment.replace('\r\n', ' '));
  assert.equal(params.data.comment, comment);
});

test('compact mode restores manual widths by field, including when a hidden column reappears', () => {
  const restored: number[][] = [];
  let visibleFields = ['row-number', 'id', 'name', 'owner_type'];
  const table = {
    colCount: 4,
    internalProps: { _widthResizedColMap: new Set([0, 1, 3]) },
    getHeaderField: (col: number) => visibleFields[col],
    getColWidth: (col: number) => [22, 180, 120, 320][col],
    getTableIndexByField: (field: string) => visibleFields.indexOf(field),
    setColWidth: (col: number, width: number) => restored.push([col, width]),
  } as unknown as ITableInstance;

  const widths = new Map<string, number>();
  saveResizedColumnWidths(table, widths);
  assert.deepEqual([...widths], [['id', 180], ['owner_type', 320]]);
  assert.equal(table.internalProps._widthResizedColMap.size, 0);

  visibleFields = ['row-number', 'owner_type', 'name'];
  restoreResizedColumnWidths(table, widths);
  assert.deepEqual(restored, [[1, 320]]);
  assert.deepEqual([...widths], [['id', 180]]);

  saveResizedColumnWidths(table, widths);
  visibleFields.push('id');
  restoreResizedColumnWidths(table, widths);
  assert.deepEqual(restored, [[1, 320], [3, 180]]);
  assert.equal(widths.size, 0);
});
