import { createHash } from 'node:crypto';
import { db } from '@/lib/db';

export interface CreateSourceRecordInput {
  source: string;
  endpoint: string;
  sourceId?: string | null;
  instrumentId?: number | null;
  observedAt: Date;
  payload: unknown;
}

export interface SourceRecord {
  id: number;
  source: string;
  endpoint: string;
  sourceId: string | null;
  instrumentId: number | null;
  observedAt: Date;
  fetchedAt: Date;
  payload: unknown;
  payloadHash: string;
  createdAt: Date;
}

interface SourceRecordRow {
  id: number;
  source: string;
  endpoint: string;
  source_id: string | null;
  instrument_id: number | null;
  observed_at: Date;
  fetched_at: Date;
  payload: unknown;
  payload_hash: string;
  created_at: Date;
}

function mapSourceRecord(row: SourceRecordRow): SourceRecord {
  return {
    id: row.id,
    source: row.source,
    endpoint: row.endpoint,
    sourceId: row.source_id,
    instrumentId: row.instrument_id,
    observedAt: row.observed_at,
    fetchedAt: row.fetched_at,
    payload: row.payload,
    payloadHash: row.payload_hash,
    createdAt: row.created_at
  };
}

function createPayloadHash(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

export async function createSourceRecord(input: CreateSourceRecordInput): Promise<SourceRecord> {
  const payloadHash = createPayloadHash(input.payload);

  const result = await db.query<SourceRecordRow>(
    `
      INSERT INTO raw.source_records (
        source,
        endpoint,
        source_id,
        instrument_id,
        observed_at,
        payload,
        payload_hash
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (
        source,
        endpoint,
        source_id,
        observed_at,
        payload_hash
      )
      DO UPDATE SET
        payload = EXCLUDED.payload
      RETURNING
        id,
        source,
        endpoint,
        source_id,
        instrument_id,
        observed_at,
        fetched_at,
        payload,
        payload_hash,
        created_at
    `,
    [
      input.source,
      input.endpoint,
      input.sourceId ?? null,
      input.instrumentId ?? null,
      input.observedAt,
      JSON.stringify(input.payload),
      payloadHash
    ]
  );

  return mapSourceRecord(result.rows[0]);
}
