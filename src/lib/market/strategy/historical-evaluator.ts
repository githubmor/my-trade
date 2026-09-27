import { db } from '@/lib/db';
import type { StrategyRule, HistoricalStrategyEvaluationResult } from './types';
import { getStrategyById, getStrategyRules } from './repository';

interface TradingDateRow {
  trading_date: Date;
}

interface SignalRow {
  trading_date: Date;
  signal_code: string;
  signal_value: number | null;
}

function evaluateOperator(
  operator: StrategyRule['operator'],
  signalExists: boolean,
  signalValue: number | null,
  ruleValue: number | null
): boolean {
  switch (operator) {
    case 'EXISTS':
      return signalExists;

    case 'NOT_EXISTS':
      return !signalExists;

    case 'VALUE_GT':
      return signalExists && signalValue !== null && ruleValue !== null && signalValue > ruleValue;

    case 'VALUE_GTE':
      return signalExists && signalValue !== null && ruleValue !== null && signalValue >= ruleValue;

    case 'VALUE_LT':
      return signalExists && signalValue !== null && ruleValue !== null && signalValue < ruleValue;

    case 'VALUE_LTE':
      return signalExists && signalValue !== null && ruleValue !== null && signalValue <= ruleValue;

    case 'VALUE_EQ':
      return signalExists && signalValue !== null && ruleValue !== null && signalValue === ruleValue;
  }
}

function evaluateGroup(rules: StrategyRule[], signals: Map<string, SignalRow[]>): boolean {
  return rules.every((rule) => {
    const matchingSignals = signals.get(rule.signalCode) ?? [];

    return evaluateOperator(
      rule.operator,
      matchingSignals.length > 0,
      matchingSignals[0]?.signal_value ?? null,
      rule.value
    );
  });
}

function evaluatePhase(rules: StrategyRule[], signals: Map<string, SignalRow[]>): boolean {
  if (rules.length === 0) {
    return false;
  }

  const groups = new Map<number, StrategyRule[]>();

  for (const rule of rules) {
    const group = groups.get(rule.groupNo) ?? [];
    group.push(rule);
    groups.set(rule.groupNo, group);
  }

  for (const groupRules of groups.values()) {
    if (evaluateGroup(groupRules, signals)) {
      return true;
    }
  }

  return false;
}

export async function evaluateStrategyHistory(
  strategyId: number,
  instrumentId: number
): Promise<HistoricalStrategyEvaluationResult> {
  const strategy = await getStrategyById(strategyId);

  if (!strategy) {
    throw new Error(`Strategy ${strategyId} not found`);
  }

  const rules = await getStrategyRules(strategyId);

  if (rules.length === 0) {
    throw new Error(`Strategy ${strategyId} has no rules`);
  }

  const datesResult = await db.query<TradingDateRow>(
    `
      SELECT trading_date
      FROM market.daily_prices
      WHERE instrument_id = $1
      ORDER BY trading_date
    `,
    [instrumentId]
  );

  const signalsResult = await db.query<SignalRow>(
    `
      SELECT
        trading_date,
        signal_code,
        signal_value
      FROM market.daily_signals
      WHERE instrument_id = $1
      ORDER BY trading_date, signal_code
    `,
    [instrumentId]
  );

  const signalsByDate = new Map<string, Map<string, SignalRow[]>>();

  for (const signal of signalsResult.rows) {
    const dateKey = signal.trading_date.toISOString().slice(0, 10);

    const dateSignals = signalsByDate.get(dateKey) ?? new Map<string, SignalRow[]>();

    const codeSignals = dateSignals.get(signal.signal_code) ?? [];

    codeSignals.push(signal);
    dateSignals.set(signal.signal_code, codeSignals);

    signalsByDate.set(dateKey, dateSignals);
  }

  const entryRules = rules.filter((rule) => rule.phase === 'ENTRY');
  const exitRules = rules.filter((rule) => rule.phase === 'EXIT');

  const client = await db.connect();

  let processed = 0;
  let entryCount = 0;
  let exitCount = 0;

  try {
    await client.query('BEGIN');

    await client.query(
      `
        DELETE FROM market.daily_strategy_results
        WHERE strategy_id = $1
          AND instrument_id = $2
      `,
      [strategyId, instrumentId]
    );

    for (const dateRow of datesResult.rows) {
      const tradingDate = dateRow.trading_date;
      const dateKey = tradingDate.toISOString().slice(0, 10);

      const dateSignals = signalsByDate.get(dateKey) ?? new Map<string, SignalRow[]>();

      const entry = evaluatePhase(entryRules, dateSignals);

      const exit = evaluatePhase(exitRules, dateSignals);

      await client.query(
        `
          INSERT INTO market.daily_strategy_results (
            strategy_id,
            instrument_id,
            trading_date,
            entry,
            exit
          )
          VALUES ($1, $2, $3, $4, $5)
        `,
        [strategyId, instrumentId, tradingDate, entry, exit]
      );

      processed++;

      if (entry) {
        entryCount++;
      }

      if (exit) {
        exitCount++;
      }
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return {
    strategyId,
    instrumentId,
    processed,
    entryCount,
    exitCount
  };
}
