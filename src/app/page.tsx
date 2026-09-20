import { DayDetails } from '@/components/lib';

export default async function Home() {
  const parameters = {
    insId: '35331248532537562',
    dEven: 20230201 // Date in format of YYYYMMDD
  };

  const data = await DayDetails.getOrderBook(parameters);
  return <>{JSON.stringify(data)}</>;
}
