const cds = require('@sap/cds');
void cds.test;
const { safeDelimiter } = require('../../lib/postgres/triggers.js');

describe('safeDelimiter', () => {
  it('returns $$ when no value contains $$', () => {
    expect(safeDelimiter('some body', 'other value')).toBe('$$');
  });

  it('escalates to $d1$ when a value contains $$', () => {
    expect(safeDelimiter('body with $$ inside')).toBe('$d1$');
  });

  it('escalates to $d2$ when values contain both $$ and $d1$', () => {
    expect(safeDelimiter('has $$', 'also has $d1$')).toBe('$d2$');
  });

  it('returns $$ with no arguments', () => {
    expect(safeDelimiter()).toBe('$$');
  });
});
