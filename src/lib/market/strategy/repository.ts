import { db } from '@/lib/db';
import type { Strategy, StrategyRule, StrategyStatus, StrategyPhase, StrategyOperator } from './types';

interface StrategyRow {
  id: number;
  code: string;
  name: string;
  description: string | null;
  version: number;
  status: StrategyStatus;
}

interface StrategyRuleRow {
  id: number;
  strategy_id: number;
  phase: StrategyPhase;
  group_no: number;
  signal_code: string;
  operator: StrategyOperator;
  value: number | null;
}

export async function getStrategyById(strategyId: number): Promise<Strategy | null> {
  const result = await db.query<StrategyRow>(
    `
      SELECT
        id,
        code,
        name,
        description,
        version,
        status
      FROM market.strategies
      WHERE id = $1
    `,
    [strategyId]
  );

  const row = result.rows[0];

  if (!row) {
    return null;
  }

  return {
    id: Number(row.id),
    code: row.code,
    name: row.name,
    description: row.description,
    version: Number(row.version),
    status: row.status
  };
}

export async function getStrategyRules(strategyId: number): Promise<StrategyRule[]> {
  const result = await db.query<StrategyRuleRow>(
    `
      SELECT
        id,
        strategy_id,
        phase,
        group_no,
        signal_code,
        operator,
        value
      FROM market.strategy_rules
      WHERE strategy_id = $1
      ORDER BY phase, group_no, id
    `,
    [strategyId]
  );

  return result.rows.map((row) => ({
    id: Number(row.id),
    strategyId: Number(row.strategy_id),
    phase: row.phase,
    groupNo: Number(row.group_no),
    signalCode: row.signal_code,
    operator: row.operator,
    value: row.value === null ? null : Number(row.value)
  }));
}
