// app/DataTable.tsx
'use client';

import { AgGridReact } from 'ag-grid-react';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';

ModuleRegistry.registerModules([AllCommunityModule]);

type Props = {
  data: Record<string, unknown>[];
};

export default function DataTable({ data }: Props) {
  const columnDefs = Object.keys(data[0] ?? {}).map((key) => ({
    field: key,
    headerName: key
  }));

  return (
    <div className="h-screen w-screen">
      <AgGridReact rowData={data} columnDefs={columnDefs} />
    </div>
  );
}
