import { db } from '@/lib/db';
import { createHash } from 'node:crypto';
import crypto from 'node:crypto';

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

export async function insertSourceRecord(params: {
  source: string;
  endpoint: string;
  sourceId: string;
  instrumentId: number;
  observedAt: Date;
  payload: unknown;
}) {
  const payload = JSON.stringify(params.payload);

  const payloadHash = crypto.createHash('sha256').update(payload).digest('hex');

  const result = await db.query<{ id: number }>(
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
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6::jsonb,
        $7
      )
      ON CONFLICT (
        source,
        endpoint,
        source_id,
        payload_hash
      )
      DO UPDATE SET
        fetched_at = now()
      RETURNING id;
    `,
    [
      params.source,
      params.endpoint,
      params.sourceId,
      params.instrumentId,
      params.observedAt,
      payload,
      payloadHash
    ]
  );

  const id = result.rows[0]?.id;

  return id == null ? null : Number(id);
}
