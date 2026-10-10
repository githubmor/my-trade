# Signal Engine

## 1. Purpose

The Signal Engine converts historical market data, calculated features, and technical indicators into structured signals that can be consumed by strategy rules and the backtesting engine.

Its responsibility is to identify conditions or events in market data and persist their results. It does not independently decide whether an instrument should be bought or sold as an investment recommendation.

The Signal Engine is a separate processing layer between market analytics and strategy evaluation.

## 2. Position in the System

The logical data flow is:

```mermaid
flowchart TD
    A[Daily Market Prices] --> B[Market Features]
    A --> C[Technical Indicators]
    B --> D[Signal Engine]
    C --> D
    D --> E[Daily Signals]
    E --> F[Strategy Engine]
    F --> G[Backtesting Engine]
```

The Signal Engine consumes data produced by upstream processing stages. It should not duplicate market-data ingestion or feature and indicator calculations unless a specific dependency explicitly requires it.

## 3. Responsibilities

The Signal Engine is responsible for:

- Loading the market data required for signal calculations.
- Evaluating supported signal models.
- Processing historical observations in chronological order.
- Detecting both state-based conditions and transition events.
- Persisting signal results in `market.daily_signals`.
- Recalculating signals when historical data or calculation logic changes.
- Coordinating signal-processing jobs and recording their status where applicable.
- Providing a stable data contract for the Strategy Engine.
- Supporting validation and repeatable recalculation.

The Signal Engine is not responsible for:

- Importing market data from TSETMC.
- Defining the canonical meaning of source price fields.
- Calculating every feature or technical indicator itself.
- Evaluating complete strategy rules.
- Simulating trades, transaction costs, or portfolio performance.
- Producing guaranteed buy/sell recommendations.
- Training or executing AI models as part of the current baseline.

## 4. Inputs and Dependencies

### 4.1 Daily Prices

The primary historical price source is `market.daily_prices`.

Price data may be required for signal conditions that depend on closing prices, price changes, or relationships between prices and other values.

Before using a price field, its source semantics and adjustment status must be understood. The Signal Engine must not assume that a field represents a dividend-adjusted or capital-increase-adjusted price unless that behavior is established by the upstream data contract.

### 4.2 Market Features

The Signal Engine may consume calculated features stored in `market.daily_features`.

Examples include:

- Simple moving averages.
- Returns and price changes.
- Price-range measurements.
- Volatility features.
- Volume-related features.

Moving-average values already calculated and stored in `market.daily_features` should be reused where they satisfy the requirements of a signal model.

### 4.3 Technical Indicators

The Signal Engine may consume indicator values stored in `market.daily_indicators`.

Relevant indicator families include:

- RSI.
- MACD.
- Bollinger Bands.
- ADX and directional indicators.
- Aroon.

Other available indicators may be incorporated when a defined signal model requires them.

The exact columns and nullability rules must follow the database schema and the corresponding calculation implementations.

### 4.4 Data Readiness

A signal calculation must not silently interpret missing or invalid input values as valid market observations.

Before evaluating a signal, the processing logic must account for:

- Missing indicator values during warm-up periods.
- Null values in required features.
- Missing trading sessions or incomplete historical records.
- Insufficient history for a model's lookback period.
- Inconsistent dates or instrument identifiers.
- Changes to upstream calculations that require historical recalculation.

The required lookback length and missing-data policy are model-specific and must be documented alongside the relevant implementation.

## 5. Signal Model Design

Signal calculations should be organized into individual model modules rather than being embedded entirely in a single orchestration service.

The intended separation is:

1. **Signal model:** evaluates a particular condition or event.
2. **Signal processing service:** loads inputs, invokes models, and coordinates persistence.
3. **Processing infrastructure:** coordinates jobs, progress, recovery, and status.
4. **Database repository or persistence layer:** reads and writes the relevant records where such separation is implemented.

This structure allows an individual signal model to be modified or tested without requiring unrelated models to be rewritten.

### 5.1 Supported Model Families

The existing implementation includes signal calculations associated with the following families:

| Model family    | Purpose                                                                          |
| --------------- | -------------------------------------------------------------------------------- |
| RSI             | Detect conditions associated with configured RSI thresholds.                     |
| MACD            | Evaluate MACD-related conditions, including line-cross events where implemented. |
| Moving Average  | Evaluate moving-average conditions and crossovers where implemented.             |
| Bollinger Bands | Evaluate price or indicator relationships with the bands.                        |
| Trend           | Evaluate supported trend-related conditions.                                     |
| ADX             | Evaluate trend-strength and directional conditions where implemented.            |
| Aroon           | Evaluate Aroon-related directional conditions.                                   |

This list identifies model families present in the project context. It does not define every supported rule, threshold, or output code.

The authoritative definitions of individual conditions must come from their implementation and tests.

### 5.2 Model Independence

Each model should have a clearly defined contract:

- Required inputs.
- Required historical lookback.
- Conditions evaluated.
- Output signal codes and types.
- Direction or value semantics.
- Behavior when inputs are unavailable.
- Whether the output represents a persistent state or a discrete event.

A model must not rely on undocumented assumptions about how another model encodes its results.

## 6. Signal Semantics

Signals can represent different kinds of information. These categories must remain distinct because they have different meanings when used by a strategy.

### 6.1 State-Based Conditions

A state-based condition indicates that a rule is true for a particular observation.

For example, an RSI value may be below a configured threshold on a given trading date.

Such a condition may remain true over multiple consecutive trading sessions.

### 6.2 Event-Based Conditions

An event-based signal identifies a transition or event that occurs at a particular observation.

For example, a moving average may cross another moving average between two consecutive observations.

Detecting a crossover requires comparing the current observation with the preceding observation. Checking only the current relationship is not sufficient to establish that a crossover occurred on that date.

### 6.3 Signal Direction and Value

The `market.daily_signals` table provides fields for signal type, direction, value, and metadata.

Their exact allowed values and interpretation must be defined by the implementation and database constraints.

Consumers must not assume that every signal represents a buy or sell action. A direction may describe the nature of a detected market condition rather than an executable trading instruction.

### 6.4 Signal Identity

The logical identity of a persisted signal is based on:

- Instrument.
- Trading date.
- Signal code.

The database enforces uniqueness for `(instrument_id, trading_date, signal_code)`.

Consequently, a model must use stable signal codes and must not generate multiple records with the same identity for a single instrument and date.

If the product later requires multiple occurrences of the same signal code on the same date, the data model and identity rules must be deliberately revised.

## 7. Historical Processing

### 7.1 Chronological Evaluation

Historical observations must be evaluated in ascending trading-date order whenever a model depends on previous observations.

This is necessary for crossover detection and other temporal conditions.

The processing implementation must preserve instrument boundaries: a previous observation from one instrument must never be used to evaluate another instrument.

### 7.2 Historical Recalculation

The project requires the ability to calculate signals across existing historical market data.

Historical recalculation is also necessary when:

- New historical market records are imported.
- Previously missing data becomes available.
- Feature or indicator calculations change.
- Signal rules or thresholds change.
- A bug in a signal model is corrected.
- Existing persisted results need to be regenerated.

The recalculation scope must be explicit. A change to a model may require recalculating the entire available history for affected instruments rather than processing only the newest trading date.

### 7.3 Incremental Processing

When new daily market data becomes available, signal processing should update the affected results without requiring unnecessary recalculation of unrelated instruments.

However, incremental processing must account for temporal dependencies. A new observation can affect an event-based signal evaluated at that observation, while a historical correction can affect results beyond the corrected date.

The required lookback and recalculation range must be determined by each model's dependencies.

The exact current trigger mechanism for incremental processing must be verified in the worker and service implementations.

## 8. Persistence Model

### 8.1 `market.daily_signals`

Signal results are stored in `market.daily_signals`.

The table includes the following fields:

| Field              | Purpose                                                                         |
| ------------------ | ------------------------------------------------------------------------------- |
| `id`               | Record identifier.                                                              |
| `instrument_id`    | Reference to the instrument in `market.instruments`.                            |
| `trading_date`     | Trading date associated with the signal.                                        |
| `signal_code`      | Stable identifier for the signal condition or event.                            |
| `signal_type`      | Signal classification.                                                          |
| `signal_direction` | Directional information associated with the signal.                             |
| `signal_value`     | Optional numeric or other supported value, according to the actual column type. |
| `metadata`         | Additional structured information, subject to the actual schema.                |
| `created_at`       | Record creation timestamp.                                                      |
| `updated_at`       | Record update timestamp.                                                        |

The exact PostgreSQL types, defaults, nullability, and foreign-key behavior are defined by the database schema and documented in `03-database-design.md`.

### 8.2 Uniqueness and Indexing

The database enforces uniqueness on:

`(instrument_id, trading_date, signal_code)`

Indexes support common access patterns, including filtering by signal code and trading date and retrieving signals for an instrument over time.

Strategy and chart queries should use these constraints and indexes rather than assuming that duplicate records are impossible without database enforcement.

### 8.3 Recalculation and Atomicity

A recalculation must not leave a partially refreshed signal history that consumers can mistake for a complete result.

Where the implementation replaces existing signal rows, deletion and insertion must be performed transactionally for the applicable processing scope.

A failed transaction should roll back the changes in that transaction.

The transaction boundary must be chosen carefully: recalculating one instrument should not unnecessarily lock or replace unrelated instruments' results.

Any future implementation that uses incremental upserts instead of full replacement must preserve the same identity, consistency, and recovery guarantees.

## 9. Processing Status and Jobs

### 9.1 Signal Processing Status

The database includes `market.signal_processing_status`, which associates an instrument with signal-processing completion information.

Its current status constraint allows `COMPLETED`.

This table must not be interpreted as a complete historical log of every attempt, failure, or intermediate processing state.

### 9.2 Processing Jobs

Signal processing can be coordinated through `market.processing_jobs`, which supports the `SIGNALS` job type.

The job infrastructure includes states such as:

- `CREATED`
- `RUNNING`
- `STOP_REQUESTED`
- `COMPLETED`
- `FAILED`
- `STOPPED`

These job states describe the execution lifecycle and are distinct from per-instrument completion status.

The database also enforces restrictions on simultaneously active jobs for the same applicable job type and target. The precise uniqueness scope must follow the actual index definition.

### 9.3 Recovery and Failure Handling

A robust processing flow must account for:

- Job failure during calculation.
- Job failure during persistence.
- Worker interruption.
- Abandoned jobs left in a running state.
- Repeated job requests.
- Reprocessing after recovery.

Recovery must not mark an incomplete signal calculation as successful.

The worker's actual recovery behavior, retry policy, and progress-update frequency must be verified from the current code before being treated as implemented guarantees.

## 10. Relationship with the Strategy Engine

The Signal Engine produces market-condition results. The Strategy Engine consumes those results to evaluate strategy rules.

The boundary is important:

- A signal describes a condition or event.
- A strategy combines one or more conditions according to configured rules.
- A backtest evaluates a strategy against historical observations and simulates the resulting trades according to its execution assumptions.

The Signal Engine should not embed strategy-specific entry or exit decisions into generic signal models unless that behavior is explicitly part of a defined signal contract.

A strategy must be able to distinguish between a signal that remains true over several sessions and an event that occurs only on a particular session.

The Strategy Engine must also avoid using signals that would not have been available at the simulated decision time.

## 11. Temporal Correctness and Look-Ahead Bias

Temporal correctness is a core requirement.

When a strategy evaluates a decision for trading date `D`, the available signal must be derived only from data that would have been available under the backtest's data-availability assumptions at that decision time.

The following practices are required:

- Process historical observations in chronological order when dependencies require it.
- Do not use future observations to calculate past signals.
- Do not shift a signal backward in time to make its historical performance appear better.
- Distinguish a signal's observation date from the date on which it could actually have been acted upon.
- Define the execution timing assumption in the Backtesting Engine.
- Recalculate affected historical results when upstream data or calculation logic changes.

For example, a signal calculated using the final closing price of a trading session must not automatically be assumed to have been executable at that same closing price. The backtest must explicitly define when the signal becomes available and when an order is simulated.

## 12. Validation and Testing

Signal models and processing services require independent validation.

### 12.1 Model Tests

Tests should cover:

- Expected output for known input sequences.
- Threshold boundaries.
- Crossover detection.
- Consecutive observations satisfying a state condition.
- Insufficient lookback history.
- Null or unavailable inputs.
- Correct handling of the first observation.
- Correct behavior when historical values change.

### 12.2 Persistence Tests

Tests should verify:

- Stable signal identity.
- Unique constraints.
- Correct instrument and trading-date association.
- Correct transaction behavior during recalculation.
- Rollback on persistence failure.
- Absence of unintended duplicate records.
- Isolation of recalculations across instruments.

### 12.3 Historical Consistency Tests

For a fixed dataset and fixed signal-model configuration, recalculating signals should produce the same logical output.

Validation should compare signal identities and meaningful output fields, not merely total row counts.

A matching count does not prove that the correct signals were generated.

### 12.4 Integration Tests

Integration tests should verify that:

- Required price, feature, and indicator data can be loaded.
- The processing service invokes the expected models.
- Results are persisted in `market.daily_signals`.
- Processing status and job status are consistent with the outcome.
- The Strategy Engine can consume the persisted signals.

## 13. Operational Observability

Signal processing should provide enough information to diagnose failures and verify completeness.

Useful operational information includes:

- Job identifier and job type.
- Target instrument or processing scope.
- Processing start and completion times.
- Number of observations evaluated.
- Number of signal records written or replaced.
- Number of skipped observations and reasons.
- Failure details.
- Whether the processing scope completed successfully.

Metrics should distinguish between observations evaluated and signal records produced. A low signal count does not necessarily indicate a processing failure.

The exact metrics exposed by the current implementation must be documented after inspecting the relevant worker, service, and logging code.

## 14. Future Extensions

Potential extensions include:

- Configurable signal thresholds.
- Additional technical signal models.
- Explicit signal-model versioning.
- Selective historical recalculation by model and instrument.
- Better processing diagnostics and observability.
- Integration with additional market features.
- Signal quality evaluation.
- AI-generated signals with separate provenance and validation requirements.

These are possible future capabilities, not claims about the current implementation.

Any change to signal semantics should preserve compatibility with existing strategy definitions or include a migration plan.

## 15. Implementation Verification Checklist

Before changing the Signal Engine, inspect the current code and database to verify:

- [ ] Signal model files and their exported functions.
- [ ] The service that loads historical prices, features, and indicators.
- [ ] The mapping from model output to `signal_code`, `signal_type`, `signal_direction`, and `signal_value`.
- [ ] The exact semantics of state-based versus event-based signals.
- [ ] The historical processing order and previous-observation handling.
- [ ] The persistence transaction boundary.
- [ ] The worker's job creation, progress, recovery, and completion behavior.
- [ ] The relationship between `signal_processing_status` and `processing_jobs`.
- [ ] The recalculation behavior after new data or historical corrections.
- [ ] The tests that verify calculation and persistence correctness.

Do not infer an implementation detail solely from a table name, route name, or log message.

## 16. Related Documentation

- `00-project-overview.md` — project goals and principles.
- `02-system-architecture.md` — logical component boundaries.
- `03-database-design.md` — database tables, constraints, and indexes.
- `04-market-data-foundation.md` — market-data ingestion and storage.
- `05-data-quality-and-adjustments.md` — price semantics and historical data quality.
- `06-market-features-and-indicators.md` — features and indicator calculations.
- `08-strategy-engine.md` — strategy rule evaluation.
- `09-backtesting-engine.md` — historical strategy simulation.
- `11-api-reference.md` — API contracts.
- `12-background-workers-and-jobs.md` — background processing and job lifecycle.
