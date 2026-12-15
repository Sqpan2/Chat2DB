import assert from 'node:assert/strict';
import { type SqlStatement, StatementValidTypeEnum } from '@/typings/sqlParser';
import { findExecutionStatement } from './statementAtCursor';

function statement(sql: string, row: number, column: number): SqlStatement {
  const lines = sql.split('\n');
  return {
    sql,
    statementType: StatementValidTypeEnum.VALID,
    sqlStartRowNum: row,
    sqlStartColNum: column,
    sqlEndRowNum: row + lines.length - 1,
    sqlEndColNum: (lines.length === 1 ? column : 1) + lines[lines.length - 1].length,
  } as SqlStatement;
}

const first = statement('SELECT 1', 1, 1);
const second = statement('SELECT 2', 1, 11);
const multiline = statement("SELECT ';'\nFROM t", 3, 3);
const statements = [first, second, multiline];
const resolve = (lineNumber: number, column: number, line: string) =>
  findExecutionStatement({ lineNumber, column }, line, statements);

const line = 'SELECT 1; SELECT 2;';
assert.equal(resolve(1, 2, line), first);
assert.equal(resolve(1, 11, line), second);
assert.equal(resolve(1, 14, line), second);
assert.equal(resolve(1, line.length + 1, line), second, 'the semicolon belongs to the last statement');
assert.equal(resolve(2, 1, ''), undefined);
assert.equal(resolve(3, 1, "  SELECT ';'"), multiline, 'allow leading indentation');
assert.equal(resolve(4, 3, 'FROM t;'), multiline, 'resolve the entire multiline SQL');
assert.equal(resolve(4, 8, 'FROM t;'), multiline, 'allow a trailing semicolon after the final clause');
assert.equal(resolve(4, 14, 'FROM t; -- note'), undefined, 'do not run SQL from inside a trailing comment');
assert.equal(resolve(5, 5, '-- comment'), undefined);
assert.equal(resolve(3, 1, '  '), undefined, 'blank lines never execute another statement');
assert.equal(findExecutionStatement({ lineNumber: 1, column: 1 }, 'SELECT 1'), undefined);
const prefixed = statement('SELECT 3', 1, 12);
const gutterPosition = { lineNumber: 1, column: 1 };
assert.equal(findExecutionStatement(gutterPosition, '/* hint */ SELECT 3', [prefixed]), undefined);
assert.equal(findExecutionStatement(gutterPosition, '/* hint */ SELECT 3', [prefixed], true), prefixed);
assert.equal(
  findExecutionStatement({ lineNumber: 1, column: 14 }, line, [
    first,
    { ...second, statementType: StatementValidTypeEnum.INVALID },
  ]),
  undefined,
  'an invalid statement must not redirect to the first statement on the line',
);

console.log('SQL cursor execution tests passed');
