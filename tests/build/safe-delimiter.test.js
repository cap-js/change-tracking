const cds = require('@sap/cds');
void cds.test;
const { dollarQuote } = require('../../lib/postgres/triggers.js');

describe('dollarQuote', () => {
  it('uses $$ when no interpolated value contains $$', () => {
    const result = dollarQuote`CREATE FUNCTION f() AS $$ BEGIN ${`safe body`} END; $$ LANGUAGE plpgsql;`;
    expect(result).toContain('AS $$');
    expect(result).toContain('$$ LANGUAGE');
  });

  it('escalates to $d1$ when an interpolated value contains $$', () => {
    const result = dollarQuote`CREATE FUNCTION f() AS $$ BEGIN ${'body with $$ inside'} END; $$ LANGUAGE plpgsql;`;
    expect(result).toContain('AS $d1$');
    expect(result).toContain('$d1$ LANGUAGE');
    expect(result).not.toContain('AS $$');
  });

  it('escalates to $d2$ when interpolated values contain both $$ and $d1$', () => {
    const result = dollarQuote`CREATE FUNCTION f() AS $$ BEGIN ${'has $$'} ${'also $d1$'} END; $$ LANGUAGE plpgsql;`;
    expect(result).toContain('AS $d2$');
    expect(result).toContain('$d2$ LANGUAGE');
  });

  it('uses $$ with no interpolations', () => {
    const result = dollarQuote`AS $$ BEGIN END; $$ LANGUAGE plpgsql;`;
    expect(result).toBe('AS $$ BEGIN END; $$ LANGUAGE plpgsql;');
  });
});
