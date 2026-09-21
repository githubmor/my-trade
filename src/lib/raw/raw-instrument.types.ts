export interface RawInstrument {
  sourceId: string;

  isin?: string | null;
  symbol?: string | null;
  name?: string | null;

  instrumentType?: string | null;
  market?: string | null;

  firstSeenAt?: Date | null;
  lastSeenAt?: Date | null;

  raw: unknown;
}
