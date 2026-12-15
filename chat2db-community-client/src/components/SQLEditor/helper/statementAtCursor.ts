import type { IPosition } from 'monaco-editor';
import { type SqlStatement, StatementValidTypeEnum } from '@/typings/sqlParser';

export function findSqlStatement(position: IPosition, statements: SqlStatement[]) {
  return (statements || []).find(
    (statement) =>
      (position.lineNumber > statement.sqlStartRowNum ||
        (position.lineNumber === statement.sqlStartRowNum && position.column >= statement.sqlStartColNum)) &&
      (position.lineNumber < statement.sqlEndRowNum ||
        (position.lineNumber === statement.sqlEndRowNum && position.column <= statement.sqlEndColNum)),
  );
}

/** Parser ranges may omit indentation and the trailing semicolon. Never jump over other SQL or comments. */
export function findExecutionStatement(
  position: IPosition,
  line: string,
  statements: SqlStatement[] = [],
  fromGutter = false,
) {
  if (!line.trim()) return undefined;
  const { lineNumber, column } = position;
  const current =
    findSqlStatement(position, statements) ||
    statements.find((item) => {
      // A gutter glyph is aligned with the start row, even when a comment precedes the SQL.
      if (fromGutter) return item.sqlStartRowNum === lineNumber;
      if (item.sqlEndRowNum === lineNumber && item.sqlEndColNum < column) {
        return /^\s*;?\s*$/.test(line.slice(item.sqlEndColNum - 1, column - 1));
      }
      if (item.sqlStartRowNum === lineNumber && item.sqlStartColNum > column) {
        return !line.slice(column - 1, item.sqlStartColNum - 1).trim();
      }
      return false;
    });
  return current?.statementType === StatementValidTypeEnum.VALID && current.sql?.trim() ? current : undefined;
}
