export interface DailyPrice {
  id: number;

  instrumentId: number;
  tradingDate: Date;

  openPrice: number | null;
  highPrice: number | null;
  lowPrice: number | null;
  closePrice: number | null;
  lastPrice: number | null;
  previousClose: number | null;

  volume: number | null;
  tradeCount: number | null;
  tradeValue: number | null;

  sourceRecordId: number | null;

  createdAt: Date;
  updatedAt: Date;
}
