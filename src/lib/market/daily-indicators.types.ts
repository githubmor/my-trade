export interface DailyPriceRow {
  trading_date: Date;

  open_price: number | null;
  high_price: number | null;
  low_price: number | null;
  close_price: number | null;
  previous_close: number | null;

  volume: number | null;
  trade_count: number | null;
}
