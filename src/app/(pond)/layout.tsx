import { AuthSplitScene } from '@/components/auth/AuthSplitScene';

export default function PondLayout({ children }: { children: React.ReactNode }) {
  return <AuthSplitScene>{children}</AuthSplitScene>;
}
