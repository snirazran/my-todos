import { notFound } from 'next/navigation';
import { WidgetPromptPreview } from '@/components/dev/WidgetPromptPreview';

export default function WidgetPreviewPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return <WidgetPromptPreview />;
}
