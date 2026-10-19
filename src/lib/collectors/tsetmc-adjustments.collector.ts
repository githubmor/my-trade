import { TsetmcSource } from '@/lib/sources/tsetmc/tsetmc.source';

import {
  storeTsetmcPriceAdjustments,
  storeTsetmcShareChanges,
  recordTsetmcAdjustmentSync
} from '@/lib/market/tsetmc-adjustments.repository';

export interface TsetmcAdjustmentCollectionResult {
  instrumentId: number;
  sourceId: string;
  errors: string[];
  priceAdjustments: {
    received: number;
    stored: number;
    rawSourceRecordId: number | null;
  };
  shareChanges: {
    received: number;
    stored: number;
    rawSourceRecordId: number | null;
  };
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function collectTsetmcAdjustments(params: {
  instrumentId: number;
  sourceId: string;
  log?: boolean;
}): Promise<TsetmcAdjustmentCollectionResult> {
  const { instrumentId, sourceId, log = true } = params;
  const source = new TsetmcSource();

  const emptyStoreResult = {
    received: 0,
    stored: 0,
    rawSourceRecordId: null
  };

  const result: TsetmcAdjustmentCollectionResult = {
    instrumentId,
    sourceId,
    errors: [],
    priceAdjustments: emptyStoreResult,
    shareChanges: emptyStoreResult
  };

  if (log) console.log(`[TSETMC-ADJUSTMENTS] Starting instrument=${instrumentId}, sourceId=${sourceId}`);

  // Persist each successful endpoint independently so one source failure does not discard the other.
  const [priceAdjustmentsResult, shareChangesResult] = await Promise.allSettled([
    source.getPriceAdjustments(sourceId),
    source.getInstrumentShareChanges(sourceId)
  ]);

  if (priceAdjustmentsResult.status === 'fulfilled') {
    try {
      result.priceAdjustments = await storeTsetmcPriceAdjustments({
        instrumentId,
        sourceId,
        records: priceAdjustmentsResult.value
      });
    } catch (error) {
      result.errors.push(`price adjustments: ${getErrorMessage(error)}`);
    }
  } else {
    result.errors.push(`price adjustments: ${getErrorMessage(priceAdjustmentsResult.reason)}`);
  }

  if (shareChangesResult.status === 'fulfilled') {
    try {
      result.shareChanges = await storeTsetmcShareChanges({
        instrumentId,
        sourceId,
        records: shareChangesResult.value
      });
    } catch (error) {
      result.errors.push(`share changes: ${getErrorMessage(error)}`);
    }
  } else {
    result.errors.push(`share changes: ${getErrorMessage(shareChangesResult.reason)}`);
  }

  if (log) {
    console.log(
      `[TSETMC-ADJUSTMENTS] Price adjustments received=${result.priceAdjustments.received}, stored=${result.priceAdjustments.stored}; share changes received=${result.shareChanges.received}, stored=${result.shareChanges.stored}`
    );
    console.log('[TSETMC-ADJUSTMENTS] Completed:', JSON.stringify(result, null, 2));
  }

  await recordTsetmcAdjustmentSync({
    instrumentId,
    status: result.errors.length > 0 ? 'ERROR' : 'SUCCESS',
    error: result.errors.join('; ')
  });

  return result;
}
