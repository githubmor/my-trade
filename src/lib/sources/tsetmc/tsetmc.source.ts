import type { MarketDataSource } from '@/lib/data-source.types';

export class TsetmcSource implements MarketDataSource {
  readonly name = 'tsetmc';

  async getInstruments(): Promise<unknown[]> {
    throw new Error('Not implemented');
  }

  async getDailyPrices(sourceId: string, from?: Date, to?: Date): Promise<unknown[]> {
    throw new Error('Not implemented');
  }
}
