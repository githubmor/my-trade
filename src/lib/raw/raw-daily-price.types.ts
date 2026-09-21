export interface RawDailyPrice {
  sourceId: string;
  tradingDate: Date;

  openPrice?: number | null;
  highPrice?: number | null;
  lowPrice?: number | null;
  closePrice?: number | null;
  lastPrice?: number | null;
  previousClose?: number | null;

  volume?: number | null;
  tradeCount?: number | null;
  tradeValue?: number | null;

  raw: unknown;
}
