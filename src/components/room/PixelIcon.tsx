// Small pixel icons rendered as crisp SVG rects. Decorative unless a label is passed.

const ICONS: Record<string, { rows: string[]; palette: Record<string, string> }> = {
  // Little two-tone pen drawings on the journal's paper. Each reads by silhouette.
  Joy: {
    rows: ['......s......','..s...s...s..','...s.....s...','.....kkk.....','....khhhk....','...khhhhyk...',
      'ss.khhhyyk.ss','...khhyyyk...','....kyyyk....','.....kkk.....','...s.....s...','..s...s...s..','......s......'],
    palette: { k: '#a36a32', s: '#bc8245', h: '#f1c66f', y: '#dda451' },
  },
  Sadness: {
    rows: ['.......k.....','......kk.....','.....khk.....','....khhhk....','....khhhk....','...kWhhyyk...',
      '...kWhhyyk...','...khhyyyk...','....kyyyk....','.....kkk.....','.............','..ss.....ss..','....sssss....'],
    palette: { k: '#577988', h: '#9bb9bd', y: '#779daa', W: '#e0deda', s: '#9daeb0' },
  },
  Anger: {
    rows: ['......k......','......kk.....','.....kyrk....','...k.khyrk...','...kkhhykk...',
      '...khhhyryk..','..krhhhyrhk..','..kryhhyhyk..','..kryhyhyyk..','...kryhhyk...',
      '....kryyk....','.....kkk.....','.............'],
    palette: { k: '#994f40', r: '#b96145', y: '#da875b', h: '#f0bc83' },
  },
  Fear: {
    rows: ['..........s..','..s.....kk...','.s.....kyk...','.s..kkkyyk...','...kyhyyyk.s.',
      '...kyhhyyk..s','..kyhhyyyk..s','..khhyyyk....','..khykyk.....','...kkk...s...',
      '...k......s..','..k..........','.............'],
    palette: { k: '#78617f', h: '#b6a5b5', y: '#a28aa5', s: '#ad98aa' },
  },
  Surprise: {
    rows: ['.......k.....','.......k...s.','......khk.ss.','..kk..khk....','...kykhyk....','....khhhkkk..',
      '.kkkyhhhhhyk.','...kkyhkkk...','.....kyk...s.','....kyk......','....kk.......','.ss.k........','....k........'],
    palette: { k: '#ae6a44', h: '#f1c281', y: '#e49b63', s: '#cb885a' },
  },
  Disgust: {
    rows: ['.............','....sss......','..skhhkks....','.skhkkkhhk...','..khk..khhk..',
      '...khykkhhk..','..skhhkhhks..','.skhkkhhk....','.khhk.kk..ss.','..khkk..skhks',
      '...khkkkkhks.','....khhhhks..','.....kkk.....'],
    palette: { k: '#537557', h: '#88a480', y: '#adba91', s: '#9da787' },
  },
  nib: {
    rows: ['......gg','....ggyg','...gypg.','..gyyg..','..gpg...','.yg.....','g.......'],
    palette: { g: '#795d47', y: '#d7ac71', p: '#f0d6a5' },
  },
  book: {
    rows: ['.kkkkkkkk.', 'kbrrrrrrrk', 'kbrhhhrrrk', 'kbrhjhrrrk', 'kbrhhhrrrk', 'kbrrrrrrrk', 'kbrrrrrrrk', 'kppppppppk', '.kppppjppk', '..kkkkjkk.'],
    palette: { k: '#52332e', b: '#803f40', r: '#a85b55', h: '#dfa873', j: '#e9bc52', p: '#f3dfaf' },
  },
  fridge: {
    rows: ['.kkkkkkkk.', 'kyyyyyyyyk', 'kYyyyyyyyk', 'kYyyyyhhyk', 'kkkkkkkkkk', 'kYyyyyhhyk', 'kYyyyyyyyk', 'kYyyyyyyyk', 'kyyyyyyyyk', '.kkkkkkkk.'],
    palette: { k: '#775335', Y: '#ffe39b', y: '#edbb61', h: '#8e704e' },
  },
  berry: {
    rows: ['...gg...', '.ggGgg..', '..rRRr..', '.rRyyRr.', '.rRyRRr.', '..RRyr..', '...rr...'],
    palette: { g: '#506a45', G: '#7f995e', r: '#943e46', R: '#c75658', y: '#f8cb85' },
  },
  meal: {
    rows: ['.........h..h.', '........h..h..', '...s...h..h...', '....s.h..h....', '.....h..h.....', '.kkkkkkkkkkkk.', 'kYooYOgoYooYYk', '.kppppppppppk.', '..kPppppppPk..', '...kPPPPPPk...', '....kkkkkk....', '....khhhhk....'],
    palette: { k: '#64432f', h: '#ac7149', Y: '#edbd69', o: '#bd713d', O: '#a65435', g: '#708e48', p: '#e6e6d2', P: '#9eafa3', s: '#beaa8d' },
  },
  riceRolls: {
    rows: [
      '....................', '...G.g..............', '..gGggshskkkkk......',
      '...Gghwyhppshskkshs.', '..kkhwwhsphwwhphyoh.', '.kphwwhsphwohshwwhs.',
      'kpshhhsphwwhshwwhspk', 'kpwmhspshhhsshhhsppk', '.kPssppwmhspwmhspPk.',
      '..kkPpppsspppssPkk..', '....kkPPPPPPPPkk....', '......kkkkkkkk......',
    ],
    palette: { k: '#64432f', p: '#c9d7c2', P: '#93aa9a', w: '#fff6df', h: '#ebddc3', s: '#baa78b', m: '#856249', o: '#c78045', y: '#dfa15b', g: '#668350', G: '#97ab72' },
  },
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
  clock: {
    rows: ['...kkkk...', '..kggggk..', '.kgppppgk.', 'kgpphpppgk', 'kgpphpppgk', 'kgppbbhpgk', 'kgppppppgk', '.kgppppgk.', '..kggggk..', '...kkkk...'],
    palette: { k: '#674634', g: '#bc8050', p: '#f9e6bb', h: '#654338', b: '#a15747' },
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
