import { db } from '@/lib/db';

interface DailyPriceRow {
  trading_date: Date;
  close_price: number | null;
}

interface IndicatorValue {
  tradingDate: Date;
  rsi14: number | null;
  macd1226: number | null;
  macdSignal9: number | null;
  macdHistogram: number | null;
  bollingerMiddle20: number | null;
  bollingerUpper20: number | null;
  bollingerLower20: number | null;
}

function calculateSma(values: number[]): number {
  return values.reduce((sum, value) => sum + Number(value), 0) / values.length;
}

function calculateSampleStdDev(values: number[]): number | null {
  if (values.length < 2) {
    return null;
  }

  const mean = calculateSma(values);

  const variance = values.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / (values.length - 1);

  return Math.sqrt(variance);
}

function calculateEma(currentValue: number, previousEma: number, period: number): number {
  const alpha = 2 / (period + 1);

  return currentValue * alpha + previousEma * (1 - alpha);
}

export async function calculateDailyIndicators(instrumentId: number) {
  const pricesResult = await db.query<DailyPriceRow>(
    `
      SELECT
        trading_date,
        close_price
      FROM market.daily_prices
      WHERE instrument_id = $1
      ORDER BY trading_date;
    `,
    [instrumentId]
  );

  const prices = pricesResult.rows.map((row) => ({
    trading_date: row.trading_date,
    close_price: row.close_price === null ? null : Number(row.close_price)
  }));

  const indicators: IndicatorValue[] = prices.map((price) => ({
    tradingDate: price.trading_date,
    rsi14: null,
    macd1226: null,
    macdSignal9: null,
    macdHistogram: null,
    bollingerMiddle20: null,
    bollingerUpper20: null,
    bollingerLower20: null
  }));

  /*
   * RSI 14 - Wilder Smoothing
   */

  let averageGain: number | null = null;
  let averageLoss: number | null = null;

  for (let i = 1; i < prices.length; i++) {
    const currentClose = prices[i].close_price;
    const previousClose = prices[i - 1].close_price;

    if (currentClose === null || previousClose === null) {
      continue;
    }

    const change = currentClose - previousClose;
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);

    if (i === 14) {
      const gains: number[] = [];
      const losses: number[] = [];

      for (let j = 1; j <= 14; j++) {
        const current = prices[j].close_price;
        const previous = prices[j - 1].close_price;

        if (current === null || previous === null) {
          continue;
        }

        const difference = current - previous;

        gains.push(Math.max(difference, 0));
        losses.push(Math.max(-difference, 0));
      }

      if (gains.length === 14 && losses.length === 14) {
        averageGain = calculateSma(gains);
        averageLoss = calculateSma(losses);
      }
    } else if (averageGain !== null && averageLoss !== null) {
      averageGain = (averageGain * 13 + gain) / 14;

      averageLoss = (averageLoss * 13 + loss) / 14;
    }

    if (averageGain !== null && averageLoss !== null && i >= 14) {
      if (averageLoss === 0) {
        indicators[i].rsi14 = averageGain > 0 ? 100 : 50;
      } else {
        const rs = averageGain / averageLoss;

        indicators[i].rsi14 = 100 - 100 / (1 + rs);
      }
    }
  }

  /*
   * EMA 12 / EMA 26 / MACD
   */

  let ema12: number | null = null;
  let ema26: number | null = null;

  for (let i = 0; i < prices.length; i++) {
    const close = prices[i].close_price;

    if (close === null) {
      continue;
    }

    if (i === 11) {
      const seedValues = prices
        .slice(0, 12)
        .map((price) => price.close_price)
        .filter((value): value is number => value !== null);

      if (seedValues.length === 12) {
        ema12 = calculateSma(seedValues);
      }
    } else if (i > 11 && ema12 !== null) {
      ema12 = calculateEma(close, ema12, 12);
    }

    if (i === 25) {
      const seedValues = prices
        .slice(0, 26)
        .map((price) => price.close_price)
        .filter((value): value is number => value !== null);

      if (seedValues.length === 26) {
        ema26 = calculateSma(seedValues);
      }
    } else if (i > 25 && ema26 !== null) {
      ema26 = calculateEma(close, ema26, 26);
    }

    if (ema12 !== null && ema26 !== null) {
      indicators[i].macd1226 = ema12 - ema26;
    }
  }

  /*
   * MACD Signal 9
   *
   * Seed = SMA of first 9 MACD values
   */

  let signal9: number | null = null;

  const firstMacdValues: number[] = [];

  for (let i = 0; i < indicators.length; i++) {
    const macd = indicators[i].macd1226;

    if (macd === null) {
      continue;
    }

    if (signal9 === null) {
      firstMacdValues.push(macd);

      if (firstMacdValues.length === 9) {
        signal9 = calculateSma(firstMacdValues);

        indicators[i].macdSignal9 = signal9;
        indicators[i].macdHistogram = macd - signal9;
      }

      continue;
    }

    signal9 = calculateEma(macd, signal9, 9);

    indicators[i].macdSignal9 = signal9;
    indicators[i].macdHistogram = macd - signal9;
  }

  /*
   * Bollinger Bands 20
   */

  for (let i = 0; i < prices.length; i++) {
    const start = Math.max(0, i - 19);

    const values = prices
      .slice(start, i + 1)
      .map((price) => price.close_price)
      .filter((value): value is number => value !== null);

    if (values.length === 0) {
      continue;
    }

    const middle = calculateSma(values);
    const stdDev = calculateSampleStdDev(values);

    indicators[i].bollingerMiddle20 = middle;

    if (stdDev !== null) {
      indicators[i].bollingerUpper20 = middle + 2 * stdDev;

      indicators[i].bollingerLower20 = middle - 2 * stdDev;
    }
  }

  /*
   * Persist results
   */

  const client = await db.connect();

  try {
    await client.query('BEGIN');

    for (let start = 0; start < indicators.length; start += 500) {
      const batch = indicators.slice(start, start + 500);

      const values: unknown[] = [];
      const placeholders: string[] = [];

      batch.forEach((indicator, index) => {
        const offset = index * 9;

        placeholders.push(
          `(
            $${offset + 1},
            $${offset + 2},
            $${offset + 3},
            $${offset + 4},
            $${offset + 5},
            $${offset + 6},
            $${offset + 7},
            $${offset + 8},
            $${offset + 9}
          )`
        );

        values.push(
          instrumentId,
          indicator.tradingDate,
          indicator.rsi14,
          indicator.macd1226,
          indicator.macdSignal9,
          indicator.macdHistogram,
          indicator.bollingerMiddle20,
          indicator.bollingerUpper20,
          indicator.bollingerLower20
        );
      });

      await client.query(
        `
          INSERT INTO market.daily_indicators (
            instrument_id,
            trading_date,
            rsi_14,
            macd_12_26,
            macd_signal_9,
            macd_histogram,
            bollinger_middle_20,
            bollinger_upper_20,
            bollinger_lower_20
          )
          VALUES ${placeholders.join(',')}
          ON CONFLICT (instrument_id, trading_date)
          DO UPDATE SET
            rsi_14 = EXCLUDED.rsi_14,
            macd_12_26 = EXCLUDED.macd_12_26,
            macd_signal_9 = EXCLUDED.macd_signal_9,
            macd_histogram = EXCLUDED.macd_histogram,
            bollinger_middle_20 =
              EXCLUDED.bollinger_middle_20,
            bollinger_upper_20 =
              EXCLUDED.bollinger_upper_20,
            bollinger_lower_20 =
              EXCLUDED.bollinger_lower_20,
            updated_at = now();
        `,
        values
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return {
    instrumentId,
    processed: indicators.length
  };
}
