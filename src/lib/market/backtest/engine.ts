import { db } from '@/lib/db';

type BacktestScope = 'SINGLE' | 'ALL';

export interface BacktestInput {
  strategyId: number;
  initialCapital: number;
  commissionRate?: number;
  positionSizePercent?: number;
  startDate?: string | null;
  endDate?: string | null;
  instrumentScope: BacktestScope;
  instrumentId?: number | null;
}

export interface BacktestResult {
  backtestRunId: number;
  strategyId: number;
  status: 'COMPLETED';
  initialCapital: number;
  finalCapital: number;
  totalReturnPercent: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  openTrades: number;
}

interface PriceRow {
  instrument_id: string | number;
  trading_date: string | Date;
  close_price: string | number;
}

interface SignalRow {
  instrument_id: string | number;
  trading_date: string | Date;
  entry: boolean;
  exit: boolean;
}

interface OpenPosition {
  instrumentId: number;
  signalDate: string;
  entryDate: string;
  entryPrice: number;
  quantity: number;
  entryValue: number;
  entryCommission: number;
}

interface ClosedTrade {
  instrumentId: number;
  entrySignalDate: string;
  entryDate: string;
  entryPrice: number;
  quantity: number;
  entryValue: number;
  entryCommission: number;
  exitSignalDate: string;
  exitDate: string;
  exitPrice: number;
  exitValue: number;
  exitCommission: number;
  grossPnl: number;
  netPnl: number;
  returnPercent: number;
}

function dateKey(value: string | Date): string {
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }

  return value.toISOString().slice(0, 10);
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function validateInput(input: BacktestInput): void {
  if (!Number.isInteger(input.strategyId) || input.strategyId <= 0) {
    throw new Error('Invalid strategyId');
  }

  if (!Number.isFinite(input.initialCapital) || input.initialCapital <= 0) {
    throw new Error('initialCapital must be greater than zero');
  }

  const commissionRate = input.commissionRate ?? 0;
  if (!Number.isFinite(commissionRate) || commissionRate < 0 || commissionRate >= 1) {
    throw new Error('commissionRate must be between 0 and less than 1');
  }

  const positionSizePercent = input.positionSizePercent ?? 10;
  if (!Number.isFinite(positionSizePercent) || positionSizePercent <= 0 || positionSizePercent > 100) {
    throw new Error('positionSizePercent must be greater than 0 and at most 100');
  }

  if (input.instrumentScope === 'SINGLE') {
    if (!Number.isInteger(input.instrumentId) || Number(input.instrumentId) <= 0) {
      throw new Error('instrumentId is required for SINGLE scope');
    }
  } else if (input.instrumentScope !== 'ALL') {
    throw new Error('instrumentScope must be SINGLE or ALL');
  }

  if (input.startDate && input.endDate && input.startDate > input.endDate) {
    throw new Error('startDate must not be after endDate');
  }
}

export async function runBacktest(input: BacktestInput): Promise<BacktestResult> {
  validateInput(input);

  const initialCapital = input.initialCapital;
  const commissionRate = input.commissionRate ?? 0;
  const positionSizePercent = input.positionSizePercent ?? 10;

  const strategyResult = await db.query<{ id: number; status: string }>(
    `
      SELECT id, status
      FROM market.strategies
      WHERE id = $1
    `,
    [input.strategyId]
  );

  if (strategyResult.rows.length === 0) {
    throw new Error(`Strategy ${input.strategyId} not found`);
  }

  const ruleCountResult = await db.query<{ count: string }>(
    `
      SELECT COUNT(*)::text AS count
      FROM market.strategy_rules
      WHERE strategy_id = $1
    `,
    [input.strategyId]
  );

  if (Number(ruleCountResult.rows[0]?.count ?? 0) === 0) {
    throw new Error(`Strategy ${input.strategyId} has no rules`);
  }

  const runInsert = await db.query<{ id: string | number }>(
    `
      INSERT INTO market.backtest_runs (
        strategy_id,
        initial_capital,
        commission_rate,
        position_size_percent,
        start_date,
        end_date,
        status,
        initial_instrument_id,
        initial_instrument_scope,
        started_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'RUNNING', $7, $8, NOW())
      RETURNING id
    `,
    [
      input.strategyId,
      initialCapital,
      commissionRate,
      positionSizePercent,
      input.startDate ?? null,
      input.endDate ?? null,
      input.instrumentScope === 'SINGLE' ? input.instrumentId : null,
      input.instrumentScope
    ]
  );

  const backtestRunId = Number(runInsert.rows[0].id);

  try {
    /*
     * Signals are generated for date t. Execution is only allowed on
     * the next available trading date for that instrument.
     *
     * We load the full price history needed to find the next date,
     * even if the requested backtest period starts later.
     */

    const pricesResult = await db.query<PriceRow>(
      `
        SELECT
          p.instrument_id,
          p.trading_date,
          p.close_price
        FROM market.daily_prices p
        WHERE p.close_price > 0
          AND ($1::bigint IS NULL OR p.instrument_id = $1)
        ORDER BY p.trading_date, p.instrument_id
      `,
      [input.instrumentScope === 'SINGLE' ? input.instrumentId : null]
    );

    const signalsResult = await db.query<SignalRow>(
      `
        SELECT
          instrument_id,
          trading_date,
          entry,
          exit
        FROM market.daily_strategy_results
        WHERE strategy_id = $1
          AND ($2::bigint IS NULL OR instrument_id = $2)
          AND ($3::date IS NULL OR trading_date >= $3::date)
          AND ($4::date IS NULL OR trading_date <= $4::date)
        ORDER BY trading_date, instrument_id
      `,
      [
        input.strategyId,
        input.instrumentScope === 'SINGLE' ? input.instrumentId : null,
        input.startDate ?? null,
        input.endDate ?? null
      ]
    );

    /*
     * For execution on the day after a signal, the price query must
     * also include that next date. If endDate is specified, signals
     * on endDate are not executed outside the requested period.
     */
    const priceByInstrumentDate = new Map<string, number>();
    const datesByInstrument = new Map<number, string[]>();

    for (const row of pricesResult.rows) {
      const instrumentId = Number(row.instrument_id);
      const date = dateKey(row.trading_date);
      const price = Number(row.close_price);

      priceByInstrumentDate.set(`${instrumentId}:${date}`, price);

      const dates = datesByInstrument.get(instrumentId) ?? [];
      dates.push(date);
      datesByInstrument.set(instrumentId, dates);
    }

    /*
     * Fetch one extra trading date after endDate so that a signal
     * on the last included date can be deliberately excluded rather
     * than accidentally executed at a future price.
     */
    const allSignals = signalsResult.rows.map((row) => ({
      instrumentId: Number(row.instrument_id),
      date: dateKey(row.trading_date),
      entry: row.entry,
      exit: row.exit
    }));

    const nextDate = new Map<string, string>();

    for (const [instrumentId, dates] of datesByInstrument) {
      for (let index = 0; index < dates.length - 1; index++) {
        nextDate.set(`${instrumentId}:${dates[index]}`, dates[index + 1]);
      }
    }

    const signalsByExecutionDate = new Map<
      string,
      {
        instrumentId: number;
        signalDate: string;
        entry: boolean;
        exit: boolean;
      }[]
    >();

    for (const signal of allSignals) {
      const executionDate = nextDate.get(`${signal.instrumentId}:${signal.date}`);

      if (!executionDate) {
        continue;
      }

      if (input.endDate && executionDate > input.endDate) {
        continue;
      }

      const key = executionDate;
      const items = signalsByExecutionDate.get(key) ?? [];

      items.push({
        instrumentId: signal.instrumentId,
        signalDate: signal.date,
        entry: signal.entry,
        exit: signal.exit
      });

      signalsByExecutionDate.set(key, items);
    }

    let cash = initialCapital;
    const openPositions = new Map<number, OpenPosition>();
    const closedTrades: ClosedTrade[] = [];

    const executionDates = [...signalsByExecutionDate.keys()].sort();

    for (const executionDate of executionDates) {
      const daySignals = signalsByExecutionDate.get(executionDate) ?? [];

      daySignals.sort((a, b) => a.instrumentId - b.instrumentId);

      // Process exits first so their proceeds can be reused for entries.
      for (const signal of daySignals) {
        if (!signal.exit) {
          continue;
        }

        const position = openPositions.get(signal.instrumentId);
        if (!position) {
          continue;
        }

        const exitPrice = priceByInstrumentDate.get(`${signal.instrumentId}:${executionDate}`);

        if (!exitPrice || exitPrice <= 0) {
          continue;
        }

        const exitValue = roundMoney(position.quantity * exitPrice);
        const exitCommission = roundMoney(exitValue * commissionRate);
        const grossPnl = roundMoney(exitValue - position.entryValue);
        const netPnl = roundMoney(grossPnl - position.entryCommission - exitCommission);

        cash = roundMoney(cash + exitValue - exitCommission);

        closedTrades.push({
          instrumentId: position.instrumentId,
          entrySignalDate: position.signalDate,
          entryDate: position.entryDate,
          entryPrice: position.entryPrice,
          quantity: position.quantity,
          entryValue: position.entryValue,
          entryCommission: position.entryCommission,
          exitSignalDate: signal.signalDate,
          exitDate: executionDate,
          exitPrice,
          exitValue,
          exitCommission,
          grossPnl,
          netPnl,
          returnPercent: position.entryValue > 0 ? roundMoney((netPnl / position.entryValue) * 100) : 0
        });

        openPositions.delete(signal.instrumentId);
      }

      for (const signal of daySignals) {
        if (!signal.entry || openPositions.has(signal.instrumentId)) {
          continue;
        }

        const entryPrice = priceByInstrumentDate.get(`${signal.instrumentId}:${executionDate}`);

        if (!entryPrice || entryPrice <= 0 || cash <= 0) {
          continue;
        }

        const targetBudget = Math.min(cash, cash * (positionSizePercent / 100));

        const affordableBudget = targetBudget / (1 + commissionRate);
        const quantity = Math.floor(affordableBudget / entryPrice);

        if (quantity <= 0) {
          continue;
        }

        const entryValue = roundMoney(quantity * entryPrice);
        const entryCommission = roundMoney(entryValue * commissionRate);
        const totalCost = roundMoney(entryValue + entryCommission);

        if (totalCost > cash) {
          continue;
        }

        cash = roundMoney(cash - totalCost);

        openPositions.set(signal.instrumentId, {
          instrumentId: signal.instrumentId,
          signalDate: signal.signalDate,
          entryDate: executionDate,
          entryPrice,
          quantity,
          entryValue,
          entryCommission
        });
      }
    }

    /*
     * Open positions are not liquidated at the end of the test.
     * finalCapital here is cash plus the marked-to-market value of
     * open positions, less the estimated exit commission.
     */
    let openMarketValue = 0;

    for (const position of openPositions.values()) {
      const dates = datesByInstrument.get(position.instrumentId) ?? [];
      const valuationDate = [...dates]
        .filter((date) => date <= (input.endDate ?? dates[dates.length - 1] ?? date))
        .pop();

      if (!valuationDate) {
        continue;
      }

      const price = priceByInstrumentDate.get(`${position.instrumentId}:${valuationDate}`);

      if (!price || price <= 0) {
        continue;
      }

      const marketValue = position.quantity * price;
      openMarketValue += marketValue - marketValue * commissionRate;
    }

    const finalCapital = roundMoney(cash + openMarketValue);
    const totalReturnPercent = roundMoney(((finalCapital - initialCapital) / initialCapital) * 100);

    const winningTrades = closedTrades.filter((trade) => trade.netPnl > 0).length;
    const losingTrades = closedTrades.filter((trade) => trade.netPnl < 0).length;

    const client = await db.connect();

    try {
      await client.query('BEGIN');

      for (const trade of closedTrades) {
        await client.query(
          `
            INSERT INTO market.backtest_trades (
              backtest_run_id,
              instrument_id,
              entry_signal_date,
              entry_date,
              entry_price,
              quantity,
              entry_value,
              entry_commission,
              exit_signal_date,
              exit_date,
              exit_price,
              exit_value,
              exit_commission,
              gross_pnl,
              net_pnl,
              return_percent,
              status
            )
            VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8,
              $9, $10, $11, $12, $13, $14, $15, $16, 'CLOSED'
            )
          `,
          [
            backtestRunId,
            trade.instrumentId,
            trade.entrySignalDate,
            trade.entryDate,
            trade.entryPrice,
            trade.quantity,
            trade.entryValue,
            trade.entryCommission,
            trade.exitSignalDate,
            trade.exitDate,
            trade.exitPrice,
            trade.exitValue,
            trade.exitCommission,
            trade.grossPnl,
            trade.netPnl,
            trade.returnPercent
          ]
        );
      }

      for (const position of openPositions.values()) {
        await client.query(
          `
            INSERT INTO market.backtest_trades (
              backtest_run_id,
              instrument_id,
              entry_signal_date,
              entry_date,
              entry_price,
              quantity,
              entry_value,
              entry_commission,
              status
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'OPEN')
          `,
          [
            backtestRunId,
            position.instrumentId,
            position.signalDate,
            position.entryDate,
            position.entryPrice,
            position.quantity,
            position.entryValue,
            position.entryCommission
          ]
        );
      }

      await client.query(
        `
          UPDATE market.backtest_runs
          SET
            status = 'COMPLETED',
            final_capital = $2,
            total_return_percent = $3,
            total_trades = $4,
            winning_trades = $5,
            losing_trades = $6,
            completed_at = NOW()
          WHERE id = $1
        `,
        [backtestRunId, finalCapital, totalReturnPercent, closedTrades.length, winningTrades, losingTrades]
      );

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    return {
      backtestRunId,
      strategyId: input.strategyId,
      status: 'COMPLETED',
      initialCapital,
      finalCapital,
      totalReturnPercent,
      totalTrades: closedTrades.length,
      winningTrades,
      losingTrades,
      openTrades: openPositions.size
    };
  } catch (error) {
    await db.query(
      `
        UPDATE market.backtest_runs
        SET status = 'FAILED',
            error_message = $2,
            completed_at = NOW()
        WHERE id = $1
      `,
      [backtestRunId, error instanceof Error ? error.message : String(error)]
    );

    throw error;
  }
}
