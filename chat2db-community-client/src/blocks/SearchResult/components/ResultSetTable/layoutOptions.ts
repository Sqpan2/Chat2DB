import type { ITableInstance } from '@/blocks/CanvasTable/typings';
import { getResultFieldAtTableColumn } from './columnState';

export const COMPACT_COLUMN_WIDTH = 136;

export const RESULT_TABLE_CONTENT_LAYOUT_OPTIONS = {
  autoWrapText: true,
  heightMode: 'standard',
  // Collapsed long cells use a bounded custom preview. Keep the full value available
  // for a row after the user explicitly resizes it.
  maxCharactersNumber: Number.MAX_SAFE_INTEGER,
} as const;

// VTable ignores column.width in autoWidth mode and skips measurement after a manual resize.
// Remember widths by field since the user can move or hide columns while compact mode is on.
export function saveResizedColumnWidths(table: ITableInstance, widths: Map<string, number>) {
  for (const col of table.internalProps._widthResizedColMap) {
    if (typeof col !== 'number' || col < 1 || col >= table.colCount) continue;
    const field = getResultFieldAtTableColumn(table, col);
    if (field) widths.set(field, table.getColWidth(col));
  }
  table.internalProps._widthResizedColMap.clear();
}

export function restoreResizedColumnWidths(table: ITableInstance, widths: Map<string, number>) {
  widths.forEach((width, field) => {
    const col = table.getTableIndexByField(field);
    if (col > 0) {
      table.setColWidth(col, width);
      widths.delete(field);
    }
  });
}
