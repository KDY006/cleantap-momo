import type { Metadata } from 'next';
import { StandaloneElderApp } from '@/components/elder/StandaloneElderApp';

export const metadata: Metadata = {
  title: 'Chạm An Tâm — Lá chắn an toàn cho bác',
  description:
    'Ứng dụng Chạm An Tâm tràn màn hình dành cho người lớn tuổi — mở link và tìm kiếm an toàn.',
};

export default function ElderAppPage() {
  return <StandaloneElderApp />;
}
