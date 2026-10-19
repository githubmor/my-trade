import type { MarketDataSource } from '@/lib/data-source.types';
import type { TsetmcRawInstrument } from '@/lib/raw/raw-instrument.types';
import type { TsetmcRawDailyPrice } from '@/lib/raw/raw-daily-price.types';

import { parseTsetmcInstruments } from './tsetmc.instrument.parser';
import { parseTsetmcDailyPrices } from './tsetmc.daily-price.parser';

const TSETMC_SERVICE_URL = 'http://service.tsetmc.com/tsev2/data/TseClient2.aspx';

const TSETMC_CDN_URL = 'https://cdn.tsetmc.com/api';

/**
 * رکورد تاریخچه تعدیل قیمت از TSETMC
 */
export interface TsetmcRawPriceAdjustment {
  insCode: string | number;
  dEven: number;
  pClosing: number | null;
  pClosingNotAdjusted: number | null;
  corporateTypeCode: number | string | null;
}

/**
 * رکورد تغییر تعداد سهام از TSETMC
 */
export interface TsetmcRawShareChange {
  insCode: string;
  dEven: number;
  numberOfShareOld: number;
  numberOfShareNew: number;
}

/**
 * استخراج آرایه مورد انتظار از پاسخ JSON مربوط به TSETMC
 */
function parseApiArray<T>(
  text: string,
  propertyName: string,
  isRecord: (value: unknown) => value is T
): T[] {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`TSETMC returned invalid JSON for property: ${propertyName}`);
  }

  if (typeof parsed !== 'object' || parsed === null || !(propertyName in parsed)) {
    throw new Error(`TSETMC response does not contain property: ${propertyName}`);
  }

  const records = (parsed as Record<string, unknown>)[propertyName];

  if (!Array.isArray(records)) {
    throw new Error(`TSETMC property is not an array: ${propertyName}`);
  }

  return records.map((record, index) => {
    if (!isRecord(record)) {
      throw new Error(`TSETMC returned an invalid ${propertyName} record at index ${index}`);
    }

    return record;
  });
}

function isDateCode(value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return false;
  }

  const text = String(value);

  if (!/^\d{8}$/.test(text)) {
    return false;
  }

  const year = Number(text.slice(0, 4));
  const month = Number(text.slice(4, 6));
  const day = Number(text.slice(6, 8));
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isNullableFiniteNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function isPriceAdjustment(value: unknown): value is TsetmcRawPriceAdjustment {
  if (typeof value !== 'object' || value === null) return false;

  const record = value as Record<string, unknown>;

  return (
    (typeof record.insCode === 'string' || typeof record.insCode === 'number') &&
    isDateCode(record.dEven) &&
    isNullableFiniteNumber(record.pClosing) &&
    isNullableFiniteNumber(record.pClosingNotAdjusted) &&
    (record.corporateTypeCode === null ||
      typeof record.corporateTypeCode === 'string' ||
      typeof record.corporateTypeCode === 'number')
  );
}

function isShareChange(value: unknown): value is TsetmcRawShareChange {
  if (typeof value !== 'object' || value === null) return false;

  const record = value as Record<string, unknown>;

  return (
    (typeof record.insCode === 'string' || typeof record.insCode === 'number') &&
    isDateCode(record.dEven) &&
    typeof record.numberOfShareOld === 'number' &&
    Number.isFinite(record.numberOfShareOld) &&
    typeof record.numberOfShareNew === 'number' &&
    Number.isFinite(record.numberOfShareNew)
  );
}

async function fetchTsetmcJson(url: string, resource: string): Promise<string> {
  const maxRetries = 3;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'application/json'
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(20_000)
    });

    if (response.ok) {
      const text = await response.text();

      if (!text.trim()) {
        throw new Error(`TSETMC returned empty ${resource} response`);
      }

      return text;
    }

    const retryable = response.status === 429 || response.status >= 500;

    if (!retryable || attempt === maxRetries) {
      throw new Error(`TSETMC ${resource} request failed (${response.status}): ${url}`);
    }

    const retryAfter = Number(response.headers.get('Retry-After'));
    const delayMs =
      Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 30_000)
        : Math.min(1000 * 2 ** attempt, 10_000);

    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  throw new Error(`TSETMC ${resource} retries exhausted: ${url}`);
}

export class TsetmcSource implements MarketDataSource {
  readonly name = 'tsetmc';

  async getInstruments(): Promise<TsetmcRawInstrument[]> {
    const url = new URL(TSETMC_SERVICE_URL);

    url.searchParams.set('t', 'Instrument');
    url.searchParams.set('a', '0');

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0'
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`TSETMC Instrument request failed: ${response.status}`);
    }

    const text = await response.text();

    if (!text.trim()) {
      throw new Error('TSETMC returned an empty Instrument response');
    }

    return parseTsetmcInstruments(text);
  }

  /**
   * دریافت کندل‌های روزانه.
   * رفتار فعلی این متد حفظ شده است.
   */
  async getDailyPrices(sourceId: string): Promise<TsetmcRawDailyPrice[]> {
    const url =
      `${TSETMC_CDN_URL}/ClosingPrice/` + `GetClosingPriceDailyList/${encodeURIComponent(sourceId)}/0`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0',
        Accept: 'application/json'
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`TSETMC daily price request failed ` + `(${sourceId}): ${response.status}`);
    }

    const text = await response.text();

    if (!text.trim()) {
      throw new Error(`TSETMC returned empty daily price response: ${sourceId}`);
    }

    return parseTsetmcDailyPrices(text);
  }

  /**
   * دریافت تاریخچه تعدیل قیمت.
   *
   * API:
   * ClosingPrice/GetPriceAdjustList/{insCode}
   */
  async getPriceAdjustments(sourceId: string): Promise<TsetmcRawPriceAdjustment[]> {
    const url = `${TSETMC_CDN_URL}/ClosingPrice/` + `GetPriceAdjustList/${encodeURIComponent(sourceId)}`;
    const text = await fetchTsetmcJson(url, `price adjustment (${sourceId})`);

    const records = parseApiArray<TsetmcRawPriceAdjustment>(text, 'priceAdjust', isPriceAdjustment);

    if (records.some((record) => String(record.insCode) !== sourceId)) {
      throw new Error(`TSETMC price adjustment response contains a different instrument: ${sourceId}`);
    }

    return records;
  }

  /**
   * دریافت تاریخچه تغییر تعداد سهام.
   *
   * API:
   * Instrument/GetInstrumentShareChange/{insCode}
   */
  async getInstrumentShareChanges(sourceId: string): Promise<TsetmcRawShareChange[]> {
    const url = `${TSETMC_CDN_URL}/Instrument/` + `GetInstrumentShareChange/${encodeURIComponent(sourceId)}`;
    const text = await fetchTsetmcJson(url, `share change (${sourceId})`);

    const records = parseApiArray<TsetmcRawShareChange>(
      text,
      'instrumentShareChange',
      isShareChange
    );

    if (records.some((record) => String(record.insCode) !== sourceId)) {
      throw new Error(`TSETMC share change response contains a different instrument: ${sourceId}`);
    }

    return records;
  }
}
