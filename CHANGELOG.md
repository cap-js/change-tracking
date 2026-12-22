# Change Log

All notable changes to this project will be documented in this file.
This project adheres to [Semantic Versioning](http://semver.org/).
The format is based on [Keep a Changelog](http://keepachangelog.com/).

## Version 2.2.4 - Upcoming

### Changed
- Simplified `addSideEffects` to only take the `actions` parameter — the other parameters were unused after the side effects fix.

### Fixed
- Corrected the side effects annotations on change-tracked entity actions so the Change History is refreshed after an action is executed. All actions now use `@Common.SideEffects.TargetEntities: [changes]`.
- `cds build` no longer crashes with `Cannot read properties of undefined (reading 'projection')` for service projections on entities with parameters

## Version 2.2.3 - 2026-10-09

### Added
- Support tracking on localized text tables. Changes to annotated localized fields (e.g. `title`, `descr`, `locale`) are linked to the parent entity's change history.

### Fixed
- `cds deploy --to h2 --dry` outputs valid SQL without prepending the H2 trigger generation log
- The trigger Java code for H2 is now using the `applicationuser` session context variable for the createdBy column.
- The trigger Java code for H2 is now using the `now` session context variable to have consistent createdAt values throughout the given transaction.

## Version 2.2.2 - 2026-09-02

### Fixed
- Cast the code list key to string in dynamic localization to fix `SqlError: invalid number` in service-level `ChangeView` when using HANA

## Version 2.2.1 - 2026-08-27

### Changed
- Generate a dedicated Java class per H2 trigger implementation and a shared `AbstractChangeTrackingTrigger` base class instead of inline trigger logic

### Fixed
- Preserve v1 transaction grouping during migration by deriving `transactionID` from `changeLog_ID` instead of the seconds of `createdAt`

## Version 2.2.0 - 2026-08-19

### Fixed
- Prevent `/changes` navigation from leaking change history for change-tracked fields that are excluded from a service projection
- Consider `@changelog: false` on nested composition-of-many targets during deep writes
- Fix `Duplicate definition of element "parent_entityKey" (in entity:"sap.changelog.ChangeView"/query:1)` compile error during tenant upgrade in multi-tenant apps with `extensibility: true`
- Fix HANA `SqlError: invalid number` / `invalid DATE, TIME or TIMESTAMP value` when reading the Fiori change hierarchy caused by casting `valueChanged*Label` instead `valueChanged*` in `ChangeView`
- Fix trigger generation for H2 for local CAP Java development

## Version 2.1.0 - 2026-07-28

### Fixed
- Prevent SQLite sidecar crash on startup in multi-tenant applications due to trigger/index deployment running before tenant tables exist
- Invoke `enhanceModel` in after-deploy handler of `cds.xt.DeploymentService` because the `loaded` handler is not invoked on the tenant CSN from `ModelProviderService.getCsn()`
- Fix HDI deployment failure (sap.changelog.Changes_CT_INDEX.hdbindex requires db://SAP_CHANGELOG_CHANGES which is not provided by any file) caused by adding `.hdbindex` artifacts even when Changes table does not exist in the compiled model
- HDI deployment failure (`invalid column name: CHANGEVIEW_0.PARENT_ENTITYKEY`) during extensibility upgrades since `enhanceModel` was not called on the tenant CSN before HANA compilation
- Support model enhancement with `xtended` CSN flavor to support extensibility and feature toggle setups 

## Version 2.0.3 - 2026-07-21

### Fixed
- Skip trigger generation for localized text tables (`*.texts`)

## Version 2.0.2 - 2026-07-13

### Fixed
- Fix `<expr>.cds` compilation error during `cds deploy --to hana` when expression-based `@changelog` annotations (CXL) are used as objectIDs on entities with compositions
- Prevent `@PersonalData` field values from leaking into `objectID` or `valueChangedToLabel` columns when `@changelog` annotations reference such fields via path expressions or CXL
- Fix missing `cds.Composition` parent entry and broken `parent_ID` links in generated triggers when a DB-level `select *` view of a parent entity inherits the same composition


## Version 2.0.1 - 2026-06-19

### Fixed
- Resolve false "Conflicting @changelog annotations" error when a service projection flattens association and inherits plain `true` instead of a specific `@changelog` annotation value (e.g., `[author.name]`) due to CDS annotation propagation

## Version 2.0.0 - 2026-06-12

### Added
- Trigger generation for SQLite, HANA, Postgres and H2 to perform change tracking on the database level
- Allow grouping of changes via new `transactionID` column
- `valueChangedFromLabel` and `valueChangedToLabel` columns on `sap.changelog.Changes` for localized labels
- Allow change tracking skip via session variables for entire transactions, entities, elements (`ct.skip`)
- Dynamic localized label lookup: if a `@changelog` label points to a localized property from a code list entity, the label is resolved in the reader's locale at read time
- Support CDS expression language (CXL) in `@changelog` annotations for custom objectIDs and changelog labels
- Customizable objectID for composition changelog entries on parent entities
- Support for tracked Date, DateTime, Time and Timestamp properties with correct formatting
- Support for `@Common.Timezone` on change-tracked entities
- Database indexes on `sap.changelog.Changes` for faster parent composition lookups and deduplication queries
- Generation of `.hdbmigrationtable` and updating `undeploy.json` via `cds add change-tracking-migration`
- HANA procedure `SAP_CHANGELOG_RESTORE_BACKLINKS` to restore parent-child hierarchy for composition changes

### Changed
- Display changes with a Tree Table
- Changes from child entities are shown on the parent ChangeView by default (configurable via `maxDisplayHierarchyDepth`)
- Composition changelog entries on parents always have `update` as modification type
- Only skip change tracking for `@PersonalData.IsPotentiallySensitive` and `@PersonalData.IsPotentiallyPersonal` (not `@PersonalData.FieldSemantics`)
- Localization is performed on database level via `sap.changelog.i18nKeys` table
- Modifications on `sap.changelog.Changes`:
    - Removed `serviceEntityPath`, `keys` and foreign key `changeLog`
    - Renamed `entityID` to `objectID`
    - Added `entityKey`, `createdAt` and `createdBy` from deleted entity `sap.changelog.ChangeLog`
    - Added `parent` association and `children` composition
- Change History section is hidden in draft mode

### Fixed
- Performance issues when working with entities that include a large number of fields and children
- Creation of changelogs at bulk operations
- Search and sort functionality on the `ChangeView`
- `LargeString` values are truncated and don't lead to failing inserts
- Explicit type casts for Date, DateTime, Time, Timestamp and Decimal fields in `ChangeView`
- Format tracked decimal values with correct precision (e.g., Decimal(11,4) stores 0 as `0.0000`)
- ObjectID correctly falls back to entity key when all `@changelog` fields are NULL

### Removed
- Event handler registration for change capture mechanism
- Entity `sap.changelog.ChangeLog` and flattened into `sap.changelog.Changes`
- Removed configuration option `considerLocalizedValues`
- Information about which service a change originated from

## Version 1.1.4 - 2025-12-03

### Fixed
- Server no longer crashes when after a DB migration the service name or attribute name change
- Fix crash when applications uses feature toogles or extensibility


## Version 1.1.3 - 2025-10-27

### Changed
- Correctly handle changes on foreign keys when sending them via the document notation on an API level.


## Version 1.1.2 - 2025-10-23

### Fixed

- Support single keys which are not named `ID`


## Version 1.1.1 - 2025-10-17

### Added

- Allow tracking of localized values with `considerLocalizedValues`
- Added more translations for the UI labels for more languages

### Changed

- Correct localisation for `cds.Date`, `cds.Time`, `cds.DateTime` and `cds.Timestamp` properties


## Version 1.1.0 - 2025-10-13

### Added

- License entry
- Added translations for the UI labels for more languages

### Fixed

- Handling of multiple records in one request
- Handle cases where the key contains '/'
- Instantiate the changes association correctly so it does not impact other `@cap-js` plugins

### Changed

- Prepare for CDS9 in tests

## Version 1.0.8 - 2025-03-28

### Added

- Added @UI.MultiLineText to value fields
- Added support for Multi-Tenancy
- Added configuration options to disable tracking of CREATE/UPDATE/DELETE operations on a project level

### Fixed

- Handling of numeric and boolean fields was faulty, when an initial value of `0` for numeric or `false` for boolean was supplied
- Decimal values were handled differently for HANA and SQlite
- Missing UI Label for one attribute (`ChangeLog.ID`) of the Changes UI facet
- Support for @UI.HeaderInfo.TypeName as fallback for the UI Label of the key
- Compilation error when an association is used as a key
- Fixed handling of unmanaged composition of many
- Proper casing of the operation enum type


### Changed

- Added warning and mitigation for multi-tenant deployments with MTX
- Added a disclaimer of upcoming new version having a minimum requirement of CDS 8.6 for multitenancy fix
- Changed the default limit on non-HANA databases from 255 to 5000 characters for all String values
- Updated peer dependency from CDS7 to CDS8


## Version 1.0.7 - 2024-08-20

### Added

 - A global switch to preserve change logs for deleted data
 - For hierarchical entities, a method to determine their structure and a flag to indicate whether it is a root entity was introduced. For child entities, information about the parent is recorded.


### Fixed

- CDS 8 does not support queries for draft-enabled entities on the application service anymore. This was causing: SqliteError: NOT NULL constraint failed: (...).DraftAdministrativeData_DraftUUID
- CDS 8 deprecated cds.transaction, causing change logs of nested documents to be wrong, replaced with req.event
- CDS 8 rejects all direct CRUD requests for auto-exposed Compositions in non-draft cases. This was affecting test cases, since the ChangeView falls into this category
- req._params and req.context are not official APIs and stopped working with CDS 8, replaced with official APIs
- When running test cases in CDS 8, some requests failed with a status code of 404
- ServiceEntity is not captured in the ChangeLog table in some cases
- When modeling an inline entity, a non-existent association and parent ID was recorded
- Fixed handling, when reqData was undefined

### Changed

- Peer dependency to @sap/cds changed to ">=7"
- Data marked as personal data using data privacy annotations won't get change-tracked anymore to satisfy product standards
- Restructured Documentation


## Version 1.0.6 - 2024-04-29

### Fixed

 -  Storage of wrong ObjectID in some special scenarios
 -  Missing localization of managed fields
 -  Views without keys won't get the association and UI facet pushed anymore

### Added

 - A method to disable automatic generation of the UI Facet

### Changed

 - Improved documentation of the @changelog Annotation

## Version 1.0.5 - 2024-01-15

### Fixed

- Error on HANA when logging Boolean or Numeric Data

## Version 1.0.4 - 2024-01-08

### Added

- Side effect annotation now allows automatic refresh after a custom action caused changes

### Changed

- Added a check to disable change tracking for views with a UNION

### Fixed

- Handling of associations within change tracked entities
- Handling of change log when custom actions on child entities are called

## Version 1.0.3 - 2023-11-10

### Added

- Added note about using `SAPUI5 v1.120.0` or later for proper lazy loading of the *Change History* table.
- In README, add warning about tracking personal data.

### Changed

- Support cases where parent/child entries are created simultaneously.
- Allow for lazy loading of change history table (with SAP UI5 release 1.120.0).

## Version 1.0.2 - 2023-10-31

### Changed

- In README, use view of the full change-tracking table instead of the customized one for the main image.

## Version 1.0.1 - 2023-10-26

### Changed

- Flattened README structure.

### Fixed

- Labels are looked up from the service entity (not the db entity only).

## Version 1.0.0 - 2023-10-18

### Added

- Initial release
