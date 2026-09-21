import { NextResponse } from 'next/server';
import { testDatabaseConnection } from '@/lib/db-test';

export async function GET() {
  const result = await testDatabaseConnection();

  return NextResponse.json(result);
}
