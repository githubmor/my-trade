export interface CodalPreparedNotice {
  id: string | number;
  symbol: string | null;
  name: string | null;
  title: string | null;
  publishDateTime_DEven: string | null;
  mainTableRowID: string | number | null;
  tracingNo: string | number | null;
  attachmentID: string | number | null;
  hasHtmlReport: boolean | null;
  hasPDFReport: boolean | null;
  [key: string]: unknown;
}

export interface CodalLetter {
  TracingNo?: string | number;
  Symbol?: string;
  CompanyName?: string;
  Title?: string;
  Url?: string;
  HasHtml?: boolean;
  HasPdf?: boolean;
  PdfUrl?: string;
  AttachmentUrl?: string;
  [key: string]: unknown;
}

export class CodalSource {
  private readonly baseUrl = 'https://cdn.tsetmc.com/api/Codal';
  private readonly searchUrl = 'https://search.codal.ir/api/search/v2/q';

  private async getJson<T>(url: string): Promise<T> {
    const maxRetries = 4;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const response = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Mozilla/5.0'
        }
      });

      if (response.ok) {
        return (await response.json()) as T;
      }

      const retryable = response.status === 429 || response.status >= 500;

      if (!retryable || attempt === maxRetries) {
        throw new Error(`Codal request failed: HTTP ${response.status} - ${url}`);
      }

      const retryAfter = Number(response.headers.get('Retry-After'));
      const delayMs =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 60_000)
          : Math.min(2000 * 2 ** attempt, 30_000);

      console.warn('[CODAL] Request throttled; retrying', {
        status: response.status,
        attempt: attempt + 1,
        delayMs
      });

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    throw new Error(`Codal request retries exhausted: ${url}`);
  }

  async getPreparedNoticesByInsCode(insCode: string): Promise<CodalPreparedNotice[]> {
    const url = `${this.baseUrl}/GetPreparedDataByInsCode/100/` + encodeURIComponent(insCode);

    const result = await this.getJson<{
      preparedData?: CodalPreparedNotice[];
    }>(url);

    return Array.isArray(result.preparedData) ? result.preparedData : [];
  }

  async getLetterByTracingNo(tracingNo: string | number): Promise<CodalLetter | null> {
    const url = `${this.searchUrl}?TracingNo=` + encodeURIComponent(String(tracingNo));

    const result = await this.getJson<{ Letters?: CodalLetter[] }>(url);
    const letters = result.Letters ?? [];

    return letters.find((letter) => String(letter.TracingNo) === String(tracingNo)) ?? null;
  }
}
