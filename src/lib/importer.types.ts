export interface ImportResult {
  importRunId: number;
  totalRecords: number;
  processedRecords: number;
  failedRecords: number;
}

export interface MarketDataImporter {
  importInstruments(): Promise<ImportResult>;

  importDailyPrices(options?: { from?: Date; to?: Date }): Promise<ImportResult>;
}
