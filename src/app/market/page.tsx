import PaperTypeTable from './components/PaperTypeTable';

export default function MarketPage() {
  return (
    <main className="container mx-auto p-6" dir="rtl">
      <h1 className="mb-6 text-2xl font-bold">بازار سرمایه</h1>

      <PaperTypeTable />
    </main>
  );
}
