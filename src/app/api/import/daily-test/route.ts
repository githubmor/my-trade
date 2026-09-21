import { NextResponse } from 'next/server';

import { db } from '@/lib/db';
import { TsetmcSource } from '@/lib/sources/tsetmc/tsetmc.source';
import { normalizeDailyPrice } from '@/lib/normalizers/daily-price.normalizer';
import { insertSourceRecord } from '@/lib/raw/source-records.repository';
import { upsertDailyPrice } from '@/lib/market/daily-prices.repository';

const TEST_SYMBOL = 'فولاد';

export async function POST() {
  const instrumentResult = await db.query<{
    id: number;
    source_id: string;
    symbol: string | null;
  }>(
    `
      SELECT id, source_id, symbol
      FROM market.instruments
      WHERE source = 'tsetmc'
        AND symbol = $1
      LIMIT 1;
    `,
    [TEST_SYMBOL]
  );

  const instrument = instrumentResult.rows[0];

  if (!instrument) {
    return NextResponse.json(
      {
        error: `Instrument not found: ${TEST_SYMBOL}`
      },
      { status: 404 }
    );
  }

  const source = new TsetmcSource();

  const records = await source.getDailyPrices(instrument.source_id);

  let processed = 0;

  for (const raw of records) {
    const normalized = normalizeDailyPrice(raw);

    const sourceRecordId = await insertSourceRecord({
      source: source.name,
      endpoint: 'ClosingPrice/GetClosingPriceDailyList',
      sourceId: raw.insCode,
      instrumentId: instrument.id,
      observedAt: normalized.tradingDate,
      payload: raw
    });

    await upsertDailyPrice({
      instrumentId: instrument.id,
      tradingDate: normalized.tradingDate,

      openPrice: normalized.openPrice,
      highPrice: normalized.highPrice,
      lowPrice: normalized.lowPrice,
      closePrice: normalized.closePrice,
      lastPrice: normalized.lastPrice,
      previousClose: normalized.previousClose,

      volume: normalized.volume,
      tradeCount: normalized.tradeCount,
      tradeValue: normalized.tradeValue,

      sourceRecordId
    });

    processed++;
  }

  return NextResponse.json({
    symbol: instrument.symbol,
    sourceId: instrument.source_id,
    totalRecords: records.length,
    processedRecords: processed
  });
}
