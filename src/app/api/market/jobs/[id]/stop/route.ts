import { NextRequest, NextResponse } from 'next/server';

import { getProcessingJobById, requestProcessingJobStop } from '@/lib/market/worker/job.repository';

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function POST(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const jobId = Number(id);

    if (!Number.isInteger(jobId) || jobId <= 0) {
      return NextResponse.json(
        {
          error: 'Invalid job id'
        },
        { status: 400 }
      );
    }

    const job = await getProcessingJobById(jobId);

    if (!job) {
      return NextResponse.json(
        {
          error: 'Job not found'
        },
        { status: 404 }
      );
    }

    if (!['CREATED', 'RUNNING', 'STOP_REQUESTED'].includes(job.status)) {
      return NextResponse.json(
        {
          error: `Job is already ${job.status}`,
          job
        },
        { status: 409 }
      );
    }

    await requestProcessingJobStop(jobId);

    return NextResponse.json({
      stopped: true,
      jobId
    });
  } catch (error) {
    console.error('[MARKET API] Failed to stop processing job:', error);

    return NextResponse.json(
      {
        error: 'Failed to stop processing job'
      },
      { status: 500 }
    );
  }
}
