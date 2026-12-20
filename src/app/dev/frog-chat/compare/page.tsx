import { notFound } from 'next/navigation';
import ChatComparison from './ChatComparison';

export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <ChatComparison />;
}
