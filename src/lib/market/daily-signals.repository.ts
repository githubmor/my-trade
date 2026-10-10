import type { PoolClient } from 'pg';
import type { DailySignal } from './signals/types';

type ShouldStop = () => Promise<boolean>;

export async function deleteDailySignalsForInstrument(
  client: PoolClient,
  instrumentId: number
): Promise<void> {
  await client.query(
    `
      DELETE FROM market.daily_signals
      WHERE instrument_id = $1
    `,
    [instrumentId]
  );
}

export async function insertDailySignals(
  client: PoolClient,
  signals: DailySignal[],
  shouldStop?: ShouldStop
): Promise<boolean> {
  for (let index = 0; index < signals.length; index++) {
    if (index % 100 === 0 && shouldStop && (await shouldStop())) {
      return false;
    }

    const signal = signals[index];

    await client.query(
      `
        INSERT INTO market.daily_signals (
          instrument_id,
          trading_date,
          signal_code,
          signal_type,
          signal_direction,
          signal_value,
          metadata
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (
          instrument_id,
          trading_date,
          signal_code
        )
        DO UPDATE SET
          signal_type = EXCLUDED.signal_type,
          signal_direction = EXCLUDED.signal_direction,
          signal_value = EXCLUDED.signal_value,
          metadata = EXCLUDED.metadata,
          updated_at = NOW()
      `,
      [
        signal.instrumentId,
        signal.tradingDate,
        signal.signalCode,
        signal.signalType,
        signal.signalDirection,
        signal.signalValue,
        signal.metadata ? JSON.stringify(signal.metadata) : null
      ]
    );
  }

  return true;
}
