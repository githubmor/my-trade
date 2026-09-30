import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const result = await db.query<{
      id: number;
      code: string;
      name: string;
      description: string | null;
      version: number;
      status: 'DRAFT' | 'ACTIVE' | 'DISABLED';
    }>(
      `
        SELECT
          id,
          code,
          name,
          description,
          version,
          status
        FROM market.strategies
        ORDER BY id;
      `
    );

    return NextResponse.json(result.rows);
  } catch (error) {
    console.error('Failed to load strategies:', error);

    return NextResponse.json(
      {
        error: 'Failed to load strategies'
      },
      { status: 500 }
    );
  }
}
