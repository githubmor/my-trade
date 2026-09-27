import { db } from '@/lib/db';

export async function isStrategyInstrumentCompleted(
  strategyId: number,
  instrumentId: number
): Promise<boolean> {
  const result = await db.query(
    `
      SELECT 1
      FROM market.strategy_processing_status
      WHERE strategy_id = $1
        AND instrument_id = $2
      LIMIT 1
    `,
    [strategyId, instrumentId]
  );

  return result.rowCount === 1;
}

export async function markStrategyInstrumentCompleted(
  strategyId: number,
  instrumentId: number
): Promise<void> {
  await db.query(
    `
      INSERT INTO market.strategy_processing_status (
        strategy_id,
        instrument_id,
        status
      )
      VALUES ($1, $2, 'COMPLETED')
      ON CONFLICT (strategy_id, instrument_id)
      DO UPDATE SET
        status = EXCLUDED.status,
        completed_at = NOW()
    `,
    [strategyId, instrumentId]
  );
}
