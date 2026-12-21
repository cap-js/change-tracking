const cds = require('@sap/cds');
void cds.test;
const sqlStr = require('../../lib/utils/change-tracking.js').sqlStr;

describe('SQL string literal sanitizing', () => {
  it('single quotes get escaped', () => {
    expect(sqlStr(`Foo');DROP TABLE sap_changelog_changes;--`)).toBe(`'Foo'');DROP TABLE sap_changelog_changes;--'`)
  })
})

