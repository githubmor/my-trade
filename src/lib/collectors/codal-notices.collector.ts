import { CodalSource } from '@/lib/sources/codal/codal.source';
import { insertSourceRecord } from '@/lib/raw/source-records.repository';

export interface CodalCollectionResult {
  instrumentId: number;
  received: number;
  detailsFetched: number;
  stored: number;
  skipped: number;
  failed: number;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function collectCodalNotices(params: {
  instrumentId: number;
  sourceId: string;
}): Promise<CodalCollectionResult> {
  const { instrumentId, sourceId } = params;
  const source = new CodalSource();

  const result: CodalCollectionResult = {
    instrumentId,
    received: 0,
    detailsFetched: 0,
    stored: 0,
    skipped: 0,
    failed: 0
  };

  const notices = await source.getPreparedNoticesByInsCode(sourceId);
  result.received = notices.length;

  for (const notice of notices) {
    const tracingNo = notice.tracingNo;

    try {
      // ابتدا اطلاعیه خام را ذخیره می‌کنیم تا حتی در صورت
      // خطای دریافت جزئیات، اطلاعات اولیه از دست نرود.
      await insertSourceRecord({
        source: 'codal',
        endpoint: 'GetPreparedDataByInsCode',
        sourceId: String(notice.id),
        instrumentId,
        observedAt: new Date(),
        payload: notice
      });

      result.stored++;

      if (tracingNo == null || String(tracingNo).trim() === '') {
        result.skipped++;
        continue;
      }

      // کاهش فشار روی API کدال
      await delay(1200);

      const letter = await source.getLetterByTracingNo(tracingNo);

      if (!letter) {
        result.skipped++;
        continue;
      }

      result.detailsFetched++;

      await insertSourceRecord({
        source: 'codal',
        endpoint: 'search/v2/q',
        sourceId: String(tracingNo),
        instrumentId,
        observedAt: new Date(),
        payload: letter
      });

      result.stored++;
    } catch (error) {
      result.failed++;

      console.error('[CODAL] Failed to collect notice', {
        instrumentId,
        noticeId: notice.id,
        tracingNo,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  console.log('[CODAL] Collection completed', result);

  return result;
}
