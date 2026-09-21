'use client';

import { useEffect, useState } from 'react';

interface Instrument {
  id: number;

  sourceId: string;
  instrumentId: string | null;

  symbol: string | null;
  name: string | null;

  instrumentType: string;
  marketCode: string | null;

  isin: string | null;

  historicalRows: number;
  firstDate: string | null;
  lastDate: string | null;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('fa-IR').format(value);
}

function formatDate(value: string | null) {
  if (!value) return '-';

  return new Intl.DateTimeFormat('fa-IR').format(new Date(value));
}

function getTypeLabel(type: string) {
  switch (type) {
    case 'stock':
      return 'سهام';

    case 'fund':
      return 'صندوق';

    case 'bond':
      return 'اوراق';

    case 'right':
      return 'حق تقدم';

    case 'option':
      return 'اختیار';

    case 'index':
      return 'شاخص';

    default:
      return 'سایر';
  }
}

export default function InstrumentsTable() {
  const [instruments, setInstruments] = useState<Instrument[]>([]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/data-foundation/instruments')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Failed to load instruments');
        }

        return response.json();
      })
      .then(setInstruments)
      .catch(console.error)
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center p-8">
        <span className="loading loading-spinner" />
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-box bg-base-100 shadow-sm">
      <table className="table table-sm">
        <thead>
          <tr>
            <th>نماد</th>
            <th>نام</th>
            <th>نوع</th>
            <th>بازار</th>
            <th>ISIN</th>
            <th>InsCode</th>
            <th>رکورد تاریخی</th>
            <th>اولین تاریخ</th>
            <th>آخرین تاریخ</th>
          </tr>
        </thead>

        <tbody>
          {instruments.map((instrument) => {
            const hasHistory = instrument.historicalRows > 0;

            return (
              <tr key={instrument.id}>
                <td>
                  <div className="font-semibold">{instrument.symbol ?? '-'}</div>

                  {instrument.instrumentId && (
                    <div className="text-xs text-base-content/50">{instrument.instrumentId}</div>
                  )}
                </td>

                <td className="max-w-64">
                  <div className="truncate">{instrument.name ?? '-'}</div>
                </td>

                <td>
                  <span className="badge badge-ghost">{getTypeLabel(instrument.instrumentType)}</span>
                </td>

                <td>{instrument.marketCode ?? '-'}</td>

                <td className="font-mono text-xs">{instrument.isin ?? '-'}</td>

                <td className="font-mono text-xs">{instrument.sourceId}</td>

                <td>
                  {hasHistory ? (
                    <span className="font-semibold">{formatNumber(instrument.historicalRows)}</span>
                  ) : (
                    <span className="badge badge-warning">بدون سابقه</span>
                  )}
                </td>

                <td>{formatDate(instrument.firstDate)}</td>

                <td>{formatDate(instrument.lastDate)}</td>
              </tr>
            );
          })}

          {!instruments.length && (
            <tr>
              <td colSpan={9} className="py-10 text-center text-base-content/50">
                Instrumentی پیدا نشد.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
