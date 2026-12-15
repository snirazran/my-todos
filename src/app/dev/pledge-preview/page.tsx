import { notFound } from 'next/navigation';
import { StreakDesignPreview } from '@/components/ui/streak/StreakDesignPreview';

export default function PledgePreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <StreakDesignPreview />;
}
