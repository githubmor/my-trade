import { db } from '@/lib/db';
import { DailyPriceRow } from './daily-indicators.types';
import { calculateRsi } from './indicators/rsi';
import { calculateMacd } from './indicators/macd';
import { calculateBollingerBands } from './indicators/bollinger';
import { calculateAtr } from './indicators/atr';
import { calculateStochastic } from './indicators/stochastic';
import { calculateAdx } from './indicators/adx';
import { calculateCci } from './indicators/cci';
import { calculateWilliamsR } from './indicators/williams-r';
import { calculateMfi } from './indicators/mfi';
import { calculateAroon } from './indicators/aroon';
import { calculateObv } from './indicators/obv';
import { calculateRoc } from './indicators/roc';
import { calculateIchimoku } from './indicators/ichimoku';
import { calculateParabolicSar } from './indicators/parabolic-sar';

export interface CalculateDailyIndicatorsOptions {
  shouldStop?: () => Promise<boolean>;
}

export async function calculateDailyIndicators(
  instrumentId: number,
  options: CalculateDailyIndicatorsOptions = {}
) {
  const pricesResult = await db.query<DailyPriceRow>(
    `
      SELECT
        trading_date,
        open_price,
        high_price,
        low_price,
        close_price,
        previous_close,
        volume,
        trade_count
      FROM market.daily_prices
      WHERE instrument_id = $1
      ORDER BY trading_date;
    `,
    [instrumentId]
  );

  const prices = pricesResult.rows;

  if (prices.length === 0) {
    return {
      instrumentId,
      processed: 0
    };
  }

  if (options.shouldStop && (await options.shouldStop())) {
    return {
      instrumentId,
      processed: 0,
      stopped: true
    };
  }

  const closePrices = prices.map((price) => (price.close_price === null ? null : Number(price.close_price)));

  

  const rsi14 = calculateRsi(closePrices, 14);
  

  const macdResult = calculateMacd(closePrices, 12, 26, 9);
  

  const bollinger = calculateBollingerBands(closePrices, 20);
  

  const atr14 = calculateAtr(prices, 14);
  

  const stochastic = calculateStochastic(prices, 14, 3);
  

  const adxResult = calculateAdx(prices, 14);
  

  const cci20 = calculateCci(prices, 20);
  

  const williamsR14 = calculateWilliamsR(prices, 14);
  

  const mfi14 = calculateMfi(prices, 14);
  

  const aroonResult = calculateAroon(prices, 14);
  

  const obv = calculateObv(prices);
  

  const roc14 = calculateRoc(prices, 14);
  

  const ichimoku = calculateIchimoku(prices, 9, 26, 52);
  

  const parabolicSar = calculateParabolicSar(prices);
  

  const client = await db.connect();

  let inserted = 0;

  try {
    await client.query('BEGIN');

    await client.query(
      `
      DELETE FROM market.daily_indicators
      WHERE instrument_id = $1;
    `,
      [instrumentId]
    );

    for (let i = 0; i < prices.length; i++) {
      // Check stop request periodically instead of querying the DB
      // for every single row.
      if (i % 100 === 0 && options.shouldStop) {
        const shouldStop = await options.shouldStop();

        if (shouldStop) {
          console.warn(`[INDICATORS] ${instrumentId} - stop requested; rolling back transaction`);
          await client.query('ROLLBACK');
          return { instrumentId, processed: inserted, stopped: true };
        }
      }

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
          bollinger_lower_20,

          atr_14,

          stochastic_k_14,
          stochastic_d_3,

          adx_14,
          plus_di_14,
          minus_di_14,

          cci_20,

          williams_r_14,

          mfi_14,

          aroon_up_14,
          aroon_down_14,

          obv,
          roc_14,

          ichimoku_tenkan_9,
          ichimoku_kijun_26,
          ichimoku_senkou_a,
          ichimoku_senkou_b,
          ichimoku_chikou_26,

          parabolic_sar,
          parabolic_sar_trend
        )
        VALUES (
          $1, $2,

          $3,

          $4, $5, $6,

          $7, $8, $9,

          $10,

          $11, $12,

          $13, $14, $15,

          $16,

          $17,

          $18,

          $19, $20,

          $21, $22,

          $23, $24, $25, $26, $27,

          $28, $29
        );
      `,
        [
          instrumentId,
          prices[i].trading_date,

          rsi14[i],

          macdResult.macd[i],
          macdResult.signal[i],
          macdResult.histogram[i],

          bollinger.middle[i],
          bollinger.upper[i],
          bollinger.lower[i],

          atr14[i],

          stochastic.k[i],
          stochastic.d[i],

          adxResult.adx[i],
          adxResult.plusDi[i],
          adxResult.minusDi[i],

          cci20[i],

          williamsR14[i],

          mfi14[i],

          aroonResult.up[i],
          aroonResult.down[i],

          obv[i],
          roc14[i],

          ichimoku.tenkan[i],
          ichimoku.kijun[i],
          ichimoku.senkouA[i],
          ichimoku.senkouB[i],
          ichimoku.chikou[i],

          parabolicSar.sar[i],
          parabolicSar.trend[i]
        ]
      );

      inserted++;
    }
    console.log(`[INDICATORS] ${instrumentId} - calculations completed`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  return {
    instrumentId,
    processed: inserted,
    stopped: false
  };
}
