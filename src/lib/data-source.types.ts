export interface MarketDataSource {
  readonly name: string;

  getInstruments(): Promise<unknown[]>;

  getDailyPrices(sourceId: string, from?: Date, to?: Date): Promise<unknown[]>;
}
