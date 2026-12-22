const cds = require('@sap/cds');
const path = require('path');
const { enhanceModel } = require('../../lib/csn-enhancements');
const { addSideEffects } = require('../../lib/csn-enhancements/annotations.js');

void cds.test;

describe('addSideEffects', () => {
  it('annotates change-tracked entity actions with TargetEntities: [changes]', async () => {
    const csn = await cds.load([path.join(__dirname, '../bookshop/db'), path.join(__dirname, '../bookshop/srv')], { silent: true });

    enhanceModel(csn);

    const action = csn.definitions['ProcessorService.Incidents'].actions.setToDone;
    expect(action['@Common.SideEffects.TargetEntities']).toEqual(expect.arrayContaining([{ '=': 'changes' }]));
  });

  it('does not duplicate the changes target when applied twice', async () => {
    const csn = await cds.load([path.join(__dirname, '../bookshop/db'), path.join(__dirname, '../bookshop/srv')], { silent: true });

    enhanceModel(csn);
    // enhanceModel is guarded against re-running, so re-apply addSideEffects
    // directly to exercise its de-duplication on an already-annotated action.
    const actions = csn.definitions['ProcessorService.Incidents'].actions;
    addSideEffects(actions);

    const changesTargets = actions.setToDone['@Common.SideEffects.TargetEntities'].filter((e) => e['='] === 'changes');
    expect(changesTargets).toHaveLength(1);
  });

  it('adds the plain changes target to child composition actions and preserves existing side effects', async () => {
    const csn = await cds.load([path.join(__dirname, '../bookshop/db'), path.join(__dirname, '../bookshop/srv')], { silent: true });

    enhanceModel(csn);

    // Both entities are change-tracked child-composition targets (Volumes under Books,
    // OrderItemNote under OrderItem) whose actions are pre-annotated with TargetEntities: [in].
    for (const name of ['AdminService.Volumes', 'AdminService.OrderItemNote']) {
      const targets = csn.definitions[name].actions.activate['@Common.SideEffects.TargetEntities'];

      // The plain `changes` target is added, and the pre-existing `in` target is preserved.
      expect(targets).toEqual(expect.arrayContaining([{ '=': 'in' }, { '=': 'changes' }]));

      // Guard against the old child-entity bug: the target must be the plain `changes`
      // reference, not a path through the parent association (e.g. `<parentAssoc>.changes`).
      const parentPathTargets = targets.filter((e) => e['=']?.endsWith('.changes'));
      expect(parentPathTargets).toHaveLength(0);
    }
  });
});
