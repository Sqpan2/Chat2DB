import { DatabaseTypeCode } from '@/constants';
import sqlServer from '@/service/sql';
import * as monaco from 'monaco-editor';
import { SqlStatement } from '@/typings/sqlParser';
import { osNow } from '@/utils';
import { findSqlStatement } from './statementAtCursor';
/**
 * Format SQL.
 */

/**
 * Format SQL.
 * @param sql SQL statement.
 * @param dbType Database type.
 * @returns Formatted SQL.
 */
export function formatSql(sql: string, dbType?: DatabaseTypeCode): Promise<string> {
  // const supportedLanguages = new Set(Object.values(DatabaseTypeCode).map((value) => value.toLowerCase()));
  // const language = dbType?.toLowerCase();
  // const sqlLang = language && supportedLanguages.has(language) ? language : 'sql';
  // try {
  //   const formattedSql = format(sql ?? '', { language: sqlLang });
  //   if (formattedSql) {
  //     resolve(formattedSql);
  //     return;
  //   }
  // } catch (error) {
  //   console.error('Frontend SQL formatting error:', error);
  // }
  return new Promise((resolve) => {
    sqlServer
      .sqlFormat({ sql, dbType })
      .then(resolve)
      .catch((error) => {
        console.error('Server-side SQL formatting error:', error);
        resolve(sql);
      });
  });
}

export function findNearestSQL(curPosition: monaco.Position, sqlStatementList: SqlStatement[]) {
  const curLine = curPosition.lineNumber;
  const curCol = curPosition.column;

  let nearestStatement: SqlStatement | null = null;
  let minDistance = Infinity;

  if (!sqlStatementList) {
    return null;
  }
  const current = findSqlStatement(curPosition, sqlStatementList);
  if (current) return current;
  for (const statement of sqlStatementList) {
    // Skip SQL statements outside the cursor's current line.
    if (curLine < statement.sqlStartRowNum || curLine > statement.sqlEndRowNum) {
      continue;
    }

    const distanceToStart = Math.abs(curCol - statement.sqlStartColNum);
    const distanceToEnd = Math.abs(curCol - statement.sqlEndColNum);
    const distance = Math.min(distanceToStart, distanceToEnd);

    if (distance < minDistance) {
      minDistance = distance;
      nearestStatement = statement;
    }
  }

  return nearestStatement;
}

export const keyboardKey = (function () {
  if (osNow().isMac) {
    return {
      command: '⌘',
      Shift: '⇧',
    };
  }
  return {
    command: 'Ctrl',
    Shift: 'Shift',
  };
})();
