export interface TsetmcRawInstrument {
  insCode: string;
  instrumentId: string;
  latinSymbol: string;
  latinName: string;
  companyCode: string;
  symbol: string;
  name: string;
  isin: string;
  deven: string;
  flow: number;
  companyName: string;
  groupDescription: string;
  groupCode: string;
  marketCode: string;
  boardCode: string;
  sectorCode: string;
  subSectorCode: string;
  yval: number;
  symbolOriginal: string | null;
}
