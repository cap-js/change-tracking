const utils = require('../utils/change-tracking.js');
const { getCompositionHierarchy, parseCompositionFieldChangelog } = require('../utils/composition-helpers.js');
const { getSkipCheckCondition, entityKeyExpr, buildObjectIDAssignment, buildInsertBlock, extractTrackedDbColumns, quote } = require('./sql-expressions.js');
const { buildCompositionParentBlock, buildCompOfManyRootObjectIDSelect } = require('./composition.js');

/**
 * Convert a string to a safe SQL string literal.
 * Additionally, fail when the delimiter sequence $ct$ is contained in the string.
 * This sequence is used to delimit the trigger bodies.
 *
 * @param {string} s
 * @returns {string}
 */
function sqlStrPg(s) {
  const str = String(s);
  if (str.includes('$ct$')) throw new Error(`Entity/element name contains forbidden dollar-quote sequence '$ct$': ${str}`);
  return utils.sqlStr(str);
}

/**
 * Builds an objectID SQL expression from a parsed composition-field @changelog annotation.
 * Returns `null` when the annotation cannot be parsed.
 *
 * @param {Array} compositionFieldChangelog - Normalized @changelog entries on the composition field
 * @param {object} parentEntity - The parent entity definition
 * @param {Array} parentKeyBinding - FK fields on the child pointing to the parent
 * @param {object} model - The CDS model (CSN)
 * @returns {string|null}
 */
function buildCompositionFieldObjectID(compositionFieldChangelog, parentEntity, parentKeyBinding, model) {
  const parsed = parseCompositionFieldChangelog(compositionFieldChangelog, parentEntity, parentKeyBinding, 'rec', quote);
  if (!parsed) return null;

  if (parsed.type === 'expression') {
    const { toSQL } = require('./sql-expressions.js');
    const query = SELECT.one.from(parentEntity.name).columns(parsed.exprColumn).where(parsed.where);
    return `(${toSQL(query, model)})::TEXT`;
  }

  return buildCompOfManyRootObjectIDSelect(parentEntity, parsed.objectIDs, parentKeyBinding, 'rec', model);
}

/**
 * Generates the PL/pgSQL function body for an entity's change tracking trigger.
 * Picks the trigger row (NEW or OLD), assigns objectID, and emits the composition parent
 * block plus per-modification INSERT blocks gated by `TG_OP`.
 *
 * @param {object} entity - The CDS entity definition
 * @param {Array} columns - Tracked columns descriptors
 * @param {Array} objectIDs - @changelog objectIDs of the entity
 * @param {Array} parentObjectIDs - @changelog objectIDs of the immediate parent (if any)
 * @param {object} model - The CDS model (CSN)
 * @param {object|null} [compositionHierarchy] - Composition hierarchy as returned by `getCompositionHierarchy`
 * @returns {string} The DECLARE...BEGIN...END function body
 */
function buildFunctionBody(entity, columns, objectIDs, parentObjectIDs, model, compositionHierarchy = null) {
  const keys = utils.extractKeys(entity.keys);
  const entityKey = entityKeyExpr(keys.map((k) => `rec.${quote(k)}`));

  const objectIDAssignment = buildObjectIDAssignment(objectIDs, entity, keys, 'rec', 'object_id', model);

  const hasCompositionParent = compositionHierarchy !== null;
  const createBlock = columns.length > 0 ? buildInsertBlock(columns, 'create', entity, model, hasCompositionParent) : '';
  const updateBlock = columns.length > 0 ? buildInsertBlock(columns, 'update', entity, model, hasCompositionParent) : '';
  const deleteBlock = columns.length > 0 ? buildInsertBlock(columns, 'delete', entity, model, hasCompositionParent) : '';

  // Build composition parent block (modification-independent, always 'update')
  const parentBlock = compositionHierarchy
    ? buildCompositionParentBlock(compositionHierarchy, parentObjectIDs, model, 'object_id', (changelog, parentEntity, keyBinding) => buildCompositionFieldObjectID(changelog, parentEntity, keyBinding, model))
    : '';

  return `
        DECLARE
            rec RECORD;
        BEGIN
            IF NOT ${getSkipCheckCondition(entity.name)} THEN
                RETURN NULL;
            END IF;

            IF (TG_OP = 'DELETE') THEN
                rec := OLD;
            ELSE
                rec := NEW;
            END IF;

            entity_key := ${entityKey};
            ${objectIDAssignment}

            IF (TG_OP = 'INSERT') THEN
                ${parentBlock}
                ${createBlock}
            ELSIF (TG_OP = 'UPDATE') THEN
                ${parentBlock}
                ${updateBlock}
            ELSIF (TG_OP = 'DELETE') THEN
                ${parentBlock}
                ${deleteBlock}
            END IF;
        END;`;
}

/**
 * Generates Postgres CREATE FUNCTION + CREATE TRIGGER statements for an entity.
 * Returns an empty array when the entity is neither tracked nor a tracked composition target.
 *
 * @param {object} csn - The CDS model (CSN)
 * @param {object} entity - The entity to generate triggers for
 * @param {object|null} parentEntity - The immediate parent entity (composition owner), if any
 * @param {object} [mergedAnnotations] - Merged annotations for `entity`
 * @param {object} [parentMergedAnnotations] - Merged annotations for `parentEntity`
 * @param {object} [grandParentContext] - Ancestor context (`{ ancestorChain, ... }`)
 * @returns {string[]} Array of SQL statements (function + trigger), or empty array
 */
function generatePostgresTriggers(csn, entity, parentEntity, mergedAnnotations = null, parentMergedAnnotations = null, grandParentContext = {}) {
  const triggers = [];
  const { columns: trackedColumns } = utils.extractTrackedColumns(entity, csn, mergedAnnotations);
  const objectIDs = utils.getObjectIDs(entity, csn, mergedAnnotations?.entityAnnotation);
  const parentObjectIDs = utils.getObjectIDs(parentEntity, csn, parentMergedAnnotations?.entityAnnotation);

  // Resolve composition hierarchy (immediate parent + ancestors)
  const { ancestorChain } = grandParentContext;
  const compositionHierarchy = getCompositionHierarchy(entity, parentEntity, parentMergedAnnotations, ancestorChain ?? [], csn);

  // Generate triggers if we have tracked columns OR if this is a composition target
  const shouldGenerateTriggers = trackedColumns.length > 0 || compositionHierarchy;
  if (!shouldGenerateTriggers) return triggers;

  const tableName = entity.name.replace(/\./g, '_').toLowerCase();
  const triggerName = `${tableName}_tr_change`;
  const functionName = `${tableName}_func_change`;

  const funcBody = buildFunctionBody(entity, trackedColumns, objectIDs, parentObjectIDs, csn, compositionHierarchy);

  // Include variable declarations for composition parent and ancestor IDs
  const parentIdDecl = compositionHierarchy ? 'comp_parent_id UUID := NULL;' : '';
  const ancestorIdDecls = compositionHierarchy
    ? compositionHierarchy.levels
        .slice(1)
        .map((_, i) => `comp_ancestor_${i}_id UUID := NULL;`)
        .join('\n        ')
    : '';

  const createFunction = `CREATE OR REPLACE FUNCTION ${functionName}() RETURNS TRIGGER AS $ct$
    DECLARE
        entity_name TEXT := ${sqlStrPg(entity.name)};
        entity_key TEXT;
        object_id TEXT;
        user_id TEXT := coalesce(current_setting('cap.applicationuser', true), 'anonymous');
        transaction_id BIGINT := txid_current();
        ${parentIdDecl}
        ${ancestorIdDecls}
    BEGIN
        ${funcBody}
        RETURN NULL;
    END;
    $ct$ LANGUAGE plpgsql;`;

  triggers.push(createFunction);

  const trackedDbColumns = extractTrackedDbColumns(trackedColumns);
  const updateOfClause = trackedDbColumns.length > 0 ? `UPDATE OF ${trackedDbColumns.join(', ')}` : 'UPDATE';
  const createTrigger = `CREATE OR REPLACE TRIGGER ${triggerName}
    AFTER INSERT OR ${updateOfClause} OR DELETE ON "${tableName}"
    FOR EACH ROW EXECUTE FUNCTION ${functionName}();
    `;

  triggers.push(createTrigger);

  return triggers;
}

module.exports = { generatePostgresTriggers };
