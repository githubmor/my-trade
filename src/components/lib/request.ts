import { fakeBrowserHeaders } from './utils';
import { SafeReturn, trySafe } from 'p-safe';

export interface FetchResponse<T> {
  data: T;
  status: number;
  statusText: string;
  headers: Headers;
}

export async function request<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<SafeReturn<FetchResponse<T>>> {
  return trySafe(async () => {
    const response = await fetch(url, {
      ...options,
      method: options.method ?? 'GET',
      headers: {
        // ...fakeBrowserHeaders(),
        Accept:
          'ext/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
        'X-Requested-With': 'XMLHttpRequest',
        ...options.headers
      },
      signal: options.signal ?? AbortSignal.timeout(10_000)
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data = (await response.text()) as T;

    return {
      data: {
        data,
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
      }
    };
  });
}

export type RequestOptions = RequestInit;
