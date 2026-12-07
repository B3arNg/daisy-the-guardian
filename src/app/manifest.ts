import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return { id: '/', name: 'Nhà của Daisy', short_name: 'Nhà Daisy', lang: 'vi',
    start_url: '/', scope: '/', display: 'standalone', theme_color: '#1d1420', background_color: '#1d1420',
    icons: [192, 512].map(size => ({ src: '/game/reminder-icon-' + size + '.png', type: 'image/png', sizes: size + 'x' + size })) };
}
