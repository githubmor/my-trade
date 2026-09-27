export type StrategyPhase = 'ENTRY' | 'EXIT';

export type StrategyStatus = 'DRAFT' | 'ACTIVE' | 'DISABLED';

export type StrategyOperator =
  | 'EXISTS'
  | 'NOT_EXISTS'
  | 'VALUE_GT'
  | 'VALUE_GTE'
  | 'VALUE_LT'
  | 'VALUE_LTE'
  | 'VALUE_EQ';

export interface Strategy {
  id: number;
  code: string;
  name: string;
  description: string | null;
  version: number;
  status: StrategyStatus;
}

export interface StrategyRule {
  id: number;
  strategyId: number;
  phase: StrategyPhase;
  groupNo: number;
  signalCode: string;
  operator: StrategyOperator;
  value: number | null;
}

export interface StrategyEvaluationResult {
  strategyId: number;
  instrumentId: number;
  tradingDate: Date;
  entry: boolean;
  exit: boolean;
}

export interface HistoricalStrategyEvaluationResult {
  strategyId: number;
  instrumentId: number;
  processed: number;
  entryCount: number;
  exitCount: number;
}
