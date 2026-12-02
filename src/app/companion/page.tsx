import type { Metadata } from 'next';
import { StandaloneCompanionApp } from '@/components/companion/StandaloneCompanionApp';

export const metadata: Metadata = {
  title: 'Người đồng hành · Chạm An Tâm',
};

export default function CompanionPage() {
  return <StandaloneCompanionApp />;
}
