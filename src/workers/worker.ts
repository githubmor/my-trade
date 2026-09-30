import { startHistoricalWorker } from './tsetmc-historical.worker';
import { startDailyWorker } from './tsetmc-daily.worker';
import { startMarketWorker } from './market.worker';

async function main() {
  console.log('[WORKER] Starting all workers');

  await Promise.all([startHistoricalWorker(), startDailyWorker(), startMarketWorker()]);
}

main().catch((error) => {
  console.error('[WORKER] Worker launcher crashed:', error);

  process.exitCode = 1;
});
