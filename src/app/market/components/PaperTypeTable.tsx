// components/PaperTypeTable.tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry, type ColDef } from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);

type PaperType = {
  id: number;
  label: string;
};

const PAPER_TYPES: PaperType[] = [
  { id: 1, label: 'سهام' },
  { id: 2, label: 'حق تقدم' },
  { id: 3, label: 'اوراق بدهی' },
  { id: 4, label: 'صندوق‌ها' },
  { id: 5, label: 'اختیار معامله' },
  { id: 6, label: 'آتی' },
  { id: 7, label: 'گواهی سپرده کالایی' },
  { id: 8, label: 'اوراق تسهیلات مسکن' },
  { id: 9, label: 'کالا' },
  { id: 10, label: 'انرژی' },
  { id: 11, label: 'سایر' }
];

type MarketWatchItem = Record<string, unknown>;

export default function PaperTypeTable() {
  const [selectedTypes, setSelectedTypes] = useState<number[]>([1]);
  const [rows, setRows] = useState<MarketWatchItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  const toggleType = (id: number) => {
    setSelectedTypes((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  useEffect(() => {
    if (!selectedTypes.length) return;

    const load = async () => {
      setLoading(true);

      try {
        const params = new URLSearchParams({
          market: '0',
          withBestLimits: 'false',
          hEven: '0',
          RefID: '0'
        });

        selectedTypes.forEach((type, index) => {
          params.append(`paperTypes[${index}]`, String(type));
        });

        const response = await fetch(`https://cdn.tsetmc.com/api/ClosingPrice/GetMarketWatch?${params}`);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();

        setRows(result.marketwatch ?? []);
      } catch (error) {
        console.error(error);
        setRows([]);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [selectedTypes]);

  const columnDefs = useMemo<ColDef[]>(
    () =>
      Object.keys(rows[0] ?? {}).map((key) => ({
        field: key,
        headerName: key,
        sortable: true,
        filter: true,
        resizable: true
      })),
    [rows]
  );

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PAPER_TYPES.map((type) => {
          const selected = selectedTypes.includes(type.id);

          return (
            <button
              key={type.id}
              type="button"
              onClick={() => toggleType(type.id)}
              className={[
                'rounded-lg border px-4 py-2 text-sm transition',
                selected
                  ? 'bg-primary text-primary-content border-primary'
                  : 'bg-base-100 hover:bg-base-200 border-base-300'
              ].join(' ')}
            >
              {type.label}
            </button>
          );
        })}
      </div>
      <input placeholder="جستجو ... " value={search} onChange={(e) => setSearch(e.target.value)} />

      <div className="ag-theme-quartz" style={{ height: 600, width: '100%' }}>
        <AgGridReact
          rowData={
            selectedTypes.length ? rows.filter((p) => p.lva.includes(search) || p.lvc.includes(search)) : []
          }
          columnDefs={columnDefs}
          loading={loading}
          pagination
          paginationPageSize={50}
          enableRtl
        />
      </div>
    </div>
  );
}
