// Small pixel icons rendered as crisp SVG rects. Decorative unless a label is passed.

const ICONS: Record<string, { rows: string[]; palette: Record<string, string> }> = {
  cheese: {
    rows: [
      '......kk..',
      '....kkYYk.',
      '..kkYYYYYk',
      'kkYYYYYYYk',
      'kYYoYYYoYk',
      'kYYYYYYYYk',
      'kYoYYYoYYk',
      'kkkkkkkkkk',
    ],
    palette: { k: '#2b1a16', Y: '#f6c94a', o: '#d99a1e' },
  },
  flame: {
    rows: [
      '....k.....',
      '...kRk....',
      '..kRRk.k..',
      '..kRRRkRk.',
      '.kRROORRk.',
      '.kROOOORk.',
      'kRROYYORRk',
      'kROYYYYORk',
      '.kROYYORk.',
      '..kkkkkk..',
    ],
    palette: { k: '#2b1a16', R: '#e0503a', O: '#f28c2a', Y: '#ffd95a' },
  },
  door: {
    rows: [
      'kkkkkkkk..',
      'kWWWWWWk..',
      'kWddddWk..',
      'kWddddWk.k',
      'kWdddyWkkk',
      'kWddddWk.k',
      'kWddddWk..',
      'kWWWWWWk..',
      'kkkkkkkk..',
    ],
    palette: { k: '#2b1a16', W: '#c98f5a', d: '#9a6038', y: '#f6d27a' },
  },
  close: {
    rows: ['kk....kk', 'kkk..kkk', '.kkkkkk.', '..kkkk..', '..kkkk..', '.kkkkkk.', 'kkk..kkk', 'kk....kk'],
    palette: { k: 'currentColor' },
  },
  back: {
    rows: ['...k....', '..kk....', '.kkkkkkk', 'kkkkkkkk', '.kkkkkkk', '..kk....', '...k....'],
    palette: { k: 'currentColor' },
  },
  pot: {
    rows: [
      '...kkkk...',
      '..k.qq.k..',
      '...q..q...',
      'kkkkkkkkkk',
      'kRRRRRRRRk',
      'kRrRRRRRRk',
      'kRRRRRRRRk',
      '.kRRRRRRk.',
      '..kkkkkk..',
    ],
    palette: { k: '#2b1a16', R: '#e0614f', r: '#f6a090', q: '#fff3dc' },
  },
  jar: {
    rows: [
      '..kkkkk..',
      '..kLLLk..',
      '.kkkkkkk.',
      'kwcccccck',
      'kwffffffk',
      'kwffffffk',
      'kffffffFk',
      'kFffffFFk',
      '.kkkkkkk.',
    ],
    palette: { k: '#2b1a16', L: '#d9a066', c: '#e3f2f5', w: '#ffffff', f: '#f2b53a', F: '#b07a12' },
  },
  calendar: {
    rows: [
      '.k....k.',
      'kkkkkkkk',
      'kRRRRRRk',
      'kRRRRRRk',
      'kWWWWWWk',
      'kWkWkWWk',
      'kWWWWWWk',
      'kWkWWkWk',
      'kkkkkkkk',
    ],
    palette: { k: '#2b1a16', R: '#e05a5a', W: '#fffaf0' },
  },
  heart: {
    rows: ['.kk.kk.', 'kRRkRRk', 'kRRRRRk', 'kRRRRRk', '.kRRRk.', '..kRk..', '...k...'],
    palette: { k: '#2b1a16', R: '#e0614f' },
  },
};

export type IconName = keyof typeof ICONS;

export default function PixelIcon({
  name,
  size = 2,
  label,
  className = '',
  color,
}: {
  name: IconName;
  /** pixels per icon pixel */
  size?: number;
  label?: string;
  className?: string;
  /** overrides the fill for single-colour icons */
  color?: string;
}) {
  const icon = ICONS[name];
  const h = icon.rows.length;
  const w = icon.rows[0].length;
  const rects: React.ReactElement[] = [];
  icon.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const fill = icon.palette[row[x]];
      if (!fill) continue;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={fill === 'currentColor' && color ? color : fill} />);
    }
  });
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={w * size}
      height={h * size}
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 ${className}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rects}
    </svg>
  );
}
