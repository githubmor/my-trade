export interface TsetmcRawDailyPrice {
  insCode: string;
  dEven: number;
  hEven: number;

  priceChange: number;
  priceMin: number;
  priceMax: number;
  priceYesterday: number;
  priceFirst: number;

  pClosing: number;
  pDrCotVal: number;

  zTotTran: number;
  qTotTran5J: number;
  qTotCap: number;

  iClose: boolean;
  yClose: boolean;
  last: boolean;
}
