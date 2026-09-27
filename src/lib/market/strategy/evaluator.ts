import { db } from '@/lib/db';
import type { StrategyOperator, StrategyRule, StrategyEvaluationResult } from './types';
import { getStrategyById, getStrategyRules } from './repository';

interface SignalRow {
  signal_code: string;
  signal_value: number | null;
}

function evaluateOperator(
  operator: StrategyOperator,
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

    if (rule.operator === 'NOT_EXISTS') {
      return evaluateOperator(
        rule.operator,
        matchingSignals.length > 0,
        matchingSignals[0]?.signal_value ?? null,
        rule.value
      );
    }

    return matchingSignals.some((signal) =>
      evaluateOperator(rule.operator, true, signal.signal_value, rule.value)
    );
  });
}

function evaluatePhase(rules: StrategyRule[], signals: Map<string, SignalRow[]>): boolean {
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

export async function evaluateStrategy(
  strategyId: number,
  instrumentId: number,
  tradingDate: Date
): Promise<StrategyEvaluationResult> {
  const strategy = await getStrategyById(strategyId);

  if (!strategy) {
    throw new Error(`Strategy ${strategyId} not found`);
  }

  const rules = await getStrategyRules(strategyId);

  const result = await db.query<SignalRow>(
    `
      SELECT
        signal_code,
        signal_value
      FROM market.daily_signals
      WHERE instrument_id = $1
        AND trading_date = $2
    `,
    [instrumentId, tradingDate]
  );

  const signals = new Map<string, SignalRow[]>();

  for (const signal of result.rows) {
    const existing = signals.get(signal.signal_code) ?? [];
    existing.push(signal);
    signals.set(signal.signal_code, existing);
  }

  const entryRules = rules.filter((rule) => rule.phase === 'ENTRY');
  const exitRules = rules.filter((rule) => rule.phase === 'EXIT');

  return {
    strategyId,
    instrumentId,
    tradingDate,
    entry: evaluatePhase(entryRules, signals),
    exit: evaluatePhase(exitRules, signals)
  };
}
