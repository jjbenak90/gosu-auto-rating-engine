# GOSU Auto Rating Engine

A Gosu-based auto insurance rating engine backed by PostgreSQL (`auto_rating_db`), featuring effective-dated rate lookups, modular JDBC data-access handlers and Hibernate 5.6.15.Final quote audit persistence behind a `DatabaseManager` facade, metadata-driven underwriting tiers and surcharge blocks, step-by-step `RatingWorksheet` audit tracing, and quote audit persistence/cleanup.

## Project Overview

The rating engine calculates policy premiums from a `PolicyRiskProfile` against effective-dated PostgreSQL tables (`territory_base_rates`, `age_factors`, `vehicle_symbol_factors`, `violation_factors`, and `system_parameters`) and logs quotes to `quote_audit_log`.

- **Rating Pipeline (`ProductionAutoRatingEngine.gs`):** Validates profile data, resolves `COLLISION` and `LIABILITY` base loss costs, applies age and vehicle symbol factors, adds `MAJOR` and `MINOR` violation surcharges, evaluates the underwriting tier surcharge multiplier, rounds to two decimal places using `RoundingMode.HALF_UP`, records each step in a `RatingWorksheet`, and persists the quote via `DatabaseManager.persistQuote`.
- **Models & Audit Trace (`PolicyRiskProfile.gs`, `PolicyRiskProfileEnhancement.gsx`, `RatingStep.gs`, `RatingWorksheet.gs`):** Captures risk attributes (`TerritoryCode`, `DriverAge`, `VehicleSymbol`, violation/accident counts, etc.), exposes domain properties/methods via Gosu enhancements, and tracks every operand, running total, and note across the rating steps.
- **Underwriting & Surcharge Rules (`rateengine.rules.UnderwritingRuleEvaluator`, `rateengine.rules.SurchargeEvaluator`):** Encapsulates profile validation, total violation counts, high-risk driver checks, underwriting tier classification (`TIER_1_PREFERRED`, `TIER_2_STANDARD`, `TIER_3_HIGH_RISK`), actuarial risk scoring, and Gosu block closure surcharge evaluation.
- **Data Access Facade, Hibernate Audit & JDBC Handlers (`rateengine.db.DatabaseManager`, `rateengine.db.hibernate.*`, `rateengine.db.handlers.*`):** `DatabaseManager` manages JDBC connections (`RATING_DB_*` / `rating.db.*`), shared resource cleanup (`closeQuietly`), and facade delegation:
  - **Hibernate 5.6.15.Final (`rateengine.db.hibernate.HibernateSessionManager`, `QuoteAuditLogEntity`, `src/main/resources/hibernate.cfg.xml`):** `QuoteAuditHandler` uses Hibernate `Session` and `Transaction` management to persist `QuoteAuditLogEntity` rows and clean up test rows in `quote_audit_log` via HQL (`territoryCode`, `createdAt`, `finalPremium`).
  - **Direct JDBC Rate Lookups (`rateengine.db.handlers.*`):** `SystemParameterHandler`, `TerritoryBaseRateHandler`, `AgeFactorHandler`, `VehicleSymbolFactorHandler`, and `ViolationFactorHandler` remain on direct JDBC for single-row effective-date lookups where `BigDecimal` values are read straight from `NUMERIC` columns without entity tracking overhead.
- **Scratchpad & Test Runners (`src/main/gosu/scratch/`):** Includes `RateCli.gsp`, `RunMe.gsp`, `RunTests.gsp`, and `TestDB.gsp` for quick ad-hoc execution, CLI argument forwarding, and database/connection checks.

## Getting Started

### Prerequisites
- **Java (JDK 8 or 11)** installed with `javac.exe` (and `lib\tools.jar` on JDK 8) available on `PATH` (`java -version`) or via `JAVA_HOME` so Gosu/Manifold can initialize `JavacTool`.
- **Gosu 1.14.16** installed locally (`%USERPROFILE%\Gosu\gosu-1.14.16` by default, or set `GOSU_HOME` to your installation path).
- **PostgreSQL** running locally or remotely, plus a PostgreSQL JDBC driver JAR (`postgresql-*.jar`) placed in `%GOSU_HOME%\lib` or `lib\`, or pointed to via `PG_JDBC_JAR`.
- **Hibernate 5.6.15.Final & Transitive JARs:** `hibernate-core-5.6.15.Final.jar`, `javax.persistence-api-2.2.jar`, `byte-buddy-1.12.18.jar`, and `jboss-logging-3.4.3.Final.jar` are provided by `GosuSDK`, while `javax.transaction-api-1.3.jar`, `dom4j-2.1.3.jar`, `classmate-1.5.1.jar`, `antlr-2.7.7.jar`, and `hibernate-commons-annotations-5.1.2.Final.jar` are placed in `lib\` and added to `run.cmd`'s classpath along with `src\main\resources` (`hibernate.cfg.xml`).

### 1. Create and Seed the Database
Create `auto_rating_db` and run the schema and seed scripts in order:

```cmd
createdb -U postgres auto_rating_db
psql -U postgres -d auto_rating_db -f sql\01_schema.sql
psql -U postgres -d auto_rating_db -f sql\02_seed_dev_and_test.sql
```

### 2. Configure Database Environment Variables
`DatabaseManager` and `HibernateSessionManager` resolve database settings from JVM system properties (`rating.db.url`, `rating.db.user`, `rating.db.password`) first, then environment variables (`RATING_DB_URL`, `RATING_DB_USER`, `RATING_DB_PASSWORD`), falling back to `jdbc:postgresql://localhost:5432/auto_rating_db` and `postgres` for URL/user while requiring `RATING_DB_PASSWORD` (or `-Drating.db.password`) with no hardcoded password in source.

Set your Windows user environment variables once (and open a new terminal/IDE session):

```cmd
setx RATING_DB_URL "jdbc:postgresql://localhost:5432/auto_rating_db"
setx RATING_DB_USER "postgres"
setx RATING_DB_PASSWORD "your_postgres_password"
```

### 3. `run.cmd`
Portable Windows batch runner that auto-discovers a full JDK (`JAVA_HOME` / `javac.exe` / `tools.jar`), `GOSU_HOME`, and `postgresql-*.jar`, builds the classpath (including `src\main\gosu`, `src\main\resources`, and `lib\*`), and runs tests, rating, or `.gsp` scripts without hardcoded user paths:

```cmd
run.cmd
run.cmd test
run.cmd rate
run.cmd script src\main\gosu\scratch\TestDB.gsp
```

### 4. `samples.cmd`
Runs the full verification sequence (`run.cmd test`, a named-flag rating run via `RateCli.gsp`, and a positional-arg rating run via `RateCli.gsp`), stops on any non-zero exit code, clears `RATING_CLI_ARGS`, and pauses before exiting so the console stays open:

```cmd
samples.cmd
cmd /k samples.cmd
```

### 5. `RateCli.gsp`
Bridge script at `src\main\gosu\scratch\RateCli.gsp` that forwards CLI arguments into `ProductionAutoRatingEngine.main(cliArgs)` because `gw.lang.Gosu -fqn` does not forward trailing CLI args to `main` and `.gsp` scripts do not have an implicit `args` variable. It reads pipe-delimited arguments from `RATING_CLI_ARGS` (falling back to built-in default sample args when unset, such as when run inside Gosu Lab):

```cmd
set "RATING_CLI_ARGS=--territory=68123|--age=72|--symbol=8|--major=0|--minor=0|--accidents=0|--date=2026-11-20"
run.cmd script src\main\gosu\scratch\RateCli.gsp
set "RATING_CLI_ARGS="

set "RATING_CLI_ARGS=68123|24|12|0|1|0|2026-03-15"
run.cmd script src\main\gosu\scratch\RateCli.gsp
set "RATING_CLI_ARGS="
```

Supported flags in `ProductionAutoRatingEngine.main`: `--territory`, `--age`, `--symbol`, `--major`, `--minor`, `--accidents`, `--gender`, `--training`, `--value`, `--limit`, and `--date` (`yyyy-MM-dd`).

## Gosu Highlights

A few Gosu-specific capabilities used in this codebase that stand out for insurance rating and underwriting rules:

- **Gosu Enhancements (`.gsx`):** `PolicyRiskProfileEnhancement.gsx` attaches domain properties and methods directly onto `PolicyRiskProfile` (`TotalViolations`, `IsHighRiskDriver`, `UnderwritingTier`, `ActuarialRiskScore`, `validateProfileData()`, and `evaluateCustomModifier(...)`) without subclassing or cluttering the data model.
- **Block Closures as Rules (`block(...)`):** `SurchargeEvaluator.gs` builds and evaluates block closures (`\ profile : PolicyRiskProfile -> ...`) for default tier multipliers and custom modifier overrides, letting rating rules compose cleanly with `BigDecimal` scaling (`RoundingMode.HALF_UP`).
- **Transparent Step-by-Step Worksheet Tracing:** `RatingWorksheet` and `RatingStep` preserve an auditable sequence of factors, surcharges, and running totals all the way to the final rounded `BigDecimal` premium.
- **Exact Decimal Precision (`BigDecimal` vs. `double`):** All rate factors, surcharges, and premiums use `BigDecimal` rather than `double` to avoid binary floating-point approximation errors:
  - **Exact base-10 math:** Prevents binary rounding drift (e.g., `0.1 + 0.2 != 0.30000000000000004`) across chained rating multipliers.
  - **Regulatory compliance:** Allows explicit rounding control (`RoundingMode.HALF_UP` to 2 decimal places) at required steps to match filed actuarial rules to the cent.
  - **Clean reconciliation:** Ensures installment splits, pro-rata adjustments, and `quote_audit_log` records balance without penny discrepancies.

## Test Suite (`AutoRatingEngineTest.gs`)

`AutoRatingEngineTest.main` / `runAllTests()` executes all 14 tests and runs `DatabaseManager.cleanupQuoteAuditLog` in a `finally` block:

1. **`testEnhancementPropertiesAndTiers`:** Verifies underwriting tier resolution (`TIER_2_STANDARD`) for a baseline profile.
2. **`testUnderwritingTierClassification`:** Verifies `TIER_1_PREFERRED` and `TIER_3_HIGH_RISK` classification on `PolicyRiskProfile`.
3. **`testBlockCustomModifiers`:** Verifies `SurchargeEvaluator.evaluateDynamicSurcharge` with a custom modifier block (`1.1500`).
4. **`testYouthfulHighRiskDriver`:** Validates rating calculation for a youthful high-risk profile (`DriverAge = 19`, `MajorViolations = 1`, `AtFaultAccidents = 1`) against current DB rates (`3108.75`).
5. **`testTerritoryFallbackLookup`:** Verifies fallback behavior when rating an unknown territory (`99999` -> `990.0`).
6. **`testStandardPolicyRating`:** Verifies baseline policy rating (`1340.0`).
7. **`testSeniorDriverDiscount`:** Verifies senior driver and vehicle symbol rating with zero minor violations (`DriverAge = 72`, `VehicleSymbol = 8` -> `879.75`).
8. **`testMultipleMvrViolations`:** Validates surcharge accumulation across multiple major and minor MVR violations (`2985.0`).
9. **`testEffectiveDatedRateRevision`:** Confirms distinct premiums across pre-revision and post-revision effective dates (`1270.00` vs. `1340.00`).
10. **`testEnhancementsAndBlocks`:** Checks `SurchargeEvaluator.getDefaultSurchargeBlock()` and `evaluateDynamicSurcharge` against `HIGH_RISK_SURCHARGE_MULTIPLIER` from `system_parameters`.
11. **`testRatingWorksheetAuditTrace`:** Prints the full `RatingWorksheet` and asserts the expected step count (`6`) and collision base step total (`400.00`).
12. **`testInvalidProfileRejected`:** Confirms `ProductionAutoRatingEngine.ratePolicy` rejects underage (`< 16`) and blank-territory profiles.
13. **`testComprehensiveAndDefaultParameterFallback`:** Verifies `COMPREHENSIVE` base rate lookup and missing-territory fallback to `DEFAULT_BASE_RATE`.
14. **`testCleanupAuditLogNullAndEmptyPremiums`:** Verifies `cleanupQuoteAuditLog` handles `null` and empty `BigDecimal[]` arrays safely.

## Next Steps

- **Map remaining rate tables to Hibernate entities (`javax.persistence`):** Add annotated entity classes in `rateengine.db.hibernate` for the remaining PostgreSQL tables (`territory_base_rates`, `age_factors`, `vehicle_symbol_factors`, `violation_factors`, and `system_parameters`) and register them in `src/main/resources/hibernate.cfg.xml` and `HibernateSessionManager`.
- **Migrate lookup handlers behind `DatabaseManager` incrementally:** Move `SystemParameterHandler`, `TerritoryBaseRateHandler`, `AgeFactorHandler`, `VehicleSymbolFactorHandler`, and `ViolationFactorHandler` to Hibernate queries one handler at a time, keeping `DatabaseManager` as the facade so callers (`ProductionAutoRatingEngine`, tests, and CLI scripts) stay decoupled from persistence details.
- **Verify effective-date filtering and `BigDecimal` precision:** Ensure HQL/Criteria queries preserve exact `effective_date` / `expiration_date` boundary logic, fallback/default lookups, and `BigDecimal` decimal precision (`RoundingMode.HALF_UP`) without unintended rounding or type-conversion drift.
- **Review connection pooling and `SessionFactory` lifecycle:** Replace or tune Hibernate's built-in connection pool if needed for heavier workloads, and ensure `HibernateSessionManager.shutdown()` is wired into clean exit/test teardown paths where appropriate.
- **Validate with `run.cmd test` and `samples.cmd` after each step:** Run both scripts after migrating each handler to confirm all 14 tests, audit log persistence/cleanup, and `RateCli.gsp` workflows pass with exit code `0`.