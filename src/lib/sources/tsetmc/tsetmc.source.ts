import type { MarketDataSource } from '@/lib/data-source.types';
import type { TsetmcRawInstrument } from '@/lib/raw/raw-instrument.types';
import type { TsetmcRawDailyPrice } from '@/lib/raw/raw-daily-price.types';

import { parseTsetmcInstruments } from './tsetmc.instrument.parser';
import { parseTsetmcDailyPrices } from './tsetmc.daily-price.parser';

const TSETMC_SERVICE_URL = 'http://service.tsetmc.com/tsev2/data/TseClient2.aspx';

const TSETMC_CDN_URL = 'https://cdn.tsetmc.com/api';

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

  async getDailyPrices(sourceId: string): Promise<TsetmcRawDailyPrice[]> {
    const url = `${TSETMC_CDN_URL}/ClosingPrice/` + `GetClosingPriceDailyList/${sourceId}/0`;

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
}
