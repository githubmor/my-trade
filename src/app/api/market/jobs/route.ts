import { NextRequest, NextResponse } from 'next/server';

import {
  createProcessingJob,
  getActiveProcessingJob,
  getLatestProcessingJob,
  type ProcessingJobType
} from '@/lib/market/worker/job.repository';

const JOB_TYPES: ProcessingJobType[] = [
  'FEATURES',
  'INDICATORS',
  'SIGNALS',
  'STRATEGY',
  'TSETMC_ADJUSTMENTS',
  'PRICE_ADJUSTMENTS_APPLY'
];

function isJobType(value: unknown): value is ProcessingJobType {
  return typeof value === 'string' && JOB_TYPES.includes(value as ProcessingJobType);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const jobType = body?.jobType;
    const targetId = body?.targetId === null || body?.targetId === undefined ? null : Number(body.targetId);

    if (!isJobType(jobType)) {
      return NextResponse.json(
        {
          error: 'Invalid jobType'
        },
        { status: 400 }
      );
    }

    if (targetId !== null && (!Number.isInteger(targetId) || targetId <= 0)) {
      return NextResponse.json(
        {
          error: 'targetId must be a positive integer'
        },
        { status: 400 }
      );
    }

    if (jobType === 'STRATEGY' && targetId === null) {
      return NextResponse.json(
        {
          error: 'targetId is required for STRATEGY jobs'
        },
        { status: 400 }
      );
    }

    const activeJob = await getActiveProcessingJob(jobType, targetId);

    if (activeJob) {
      return NextResponse.json(
        {
          job: activeJob,
          message: 'An active job already exists'
        },
        { status: 409 }
      );
    }

    const job = await createProcessingJob(jobType, targetId);

    return NextResponse.json(
      {
        job
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[MARKET API] Failed to create processing job:', error);

    return NextResponse.json(
      {
        error: 'Failed to create processing job'
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const jobType = searchParams.get('jobType');

    const targetIdParam = searchParams.get('targetId');

    const targetId = targetIdParam === null ? null : Number(targetIdParam);

    if (!isJobType(jobType)) {
      return NextResponse.json(
        {
          error: 'Invalid jobType'
        },
        { status: 400 }
      );
    }

    if (targetId !== null && (!Number.isInteger(targetId) || targetId <= 0)) {
      return NextResponse.json(
        {
          error: 'targetId must be a positive integer'
        },
        { status: 400 }
      );
    }

    const job = (await getActiveProcessingJob(jobType, targetId)) ??
      (await getLatestProcessingJob(jobType, targetId));

    return NextResponse.json(job);
  } catch (error) {
    console.error('[MARKET API] Failed to get processing job:', error);

    return NextResponse.json(
      {
        error: 'Failed to get processing job'
      },
      { status: 500 }
    );
  }
}
