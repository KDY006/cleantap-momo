import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Chạm Sạch (CleanTap) — Cổng kiểm soát mở link an toàn',
    short_name: 'Chạm Sạch',
    description:
      'Lá chắn kiểm tra đường link lạ từ Zalo, SMS và bảo vệ người lớn tuổi theo thời gian thực.',
    start_url: '/elder',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#faf9f6',
    theme_color: '#005a54',
    lang: 'vi',
    icons: [
      {
        src: '/icon.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/logo.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
    share_target: {
      action: '/elder',
      method: 'GET',
      enctype: 'application/x-www-form-urlencoded',
      params: {
        title: 'title',
        text: 'text',
        url: 'url',
      },
    },
  };
}
