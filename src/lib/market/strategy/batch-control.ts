import { db } from '@/lib/db';

export async function resetStrategyBatchStop(strategyId: number): Promise<void> {
  await db.query(
    `
      INSERT INTO market.strategy_batch_control (
        strategy_id,
        stop_requested
      )
      VALUES ($1, FALSE)
      ON CONFLICT (strategy_id)
      DO UPDATE SET
        stop_requested = FALSE,
        updated_at = NOW()
    `,
    [strategyId]
  );
}

export async function requestStrategyBatchStop(strategyId: number): Promise<void> {
  await db.query(
    `
      INSERT INTO market.strategy_batch_control (
        strategy_id,
        stop_requested
      )
      VALUES ($1, TRUE)
      ON CONFLICT (strategy_id)
      DO UPDATE SET
        stop_requested = TRUE,
        updated_at = NOW()
    `,
    [strategyId]
  );
}

export async function isStrategyBatchStopRequested(strategyId: number): Promise<boolean> {
  const result = await db.query<{ stop_requested: boolean }>(
    `
      SELECT stop_requested
      FROM market.strategy_batch_control
      WHERE strategy_id = $1
    `,
    [strategyId]
  );

  return result.rows[0]?.stop_requested ?? false;
}
