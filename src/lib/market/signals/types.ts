export type SignalType = 'CONDITION' | 'EVENT';

export type SignalDirection = -1 | 0 | 1;

export interface DailySignal {
  instrumentId: number;
  tradingDate: Date;
  signalCode: string;
  signalType: SignalType;
  signalDirection: SignalDirection;
  signalValue: number | null;
  metadata: Record<string, unknown> | null;
}
