// Hand-drawn pixel maps for room props. '.' is transparent.
import type { CoreEmotion } from './emotionMeta';

export const INK = '#4a2c1e';

// Closed clothbound Diary on a low oak reading stool. Foil lettering is drawn into the cover.
export const DIARY_STAND = [
  '.......kkkkkkkkkkkkkkkkkkk......',
  '......mbccccccccccccccccchm.....',
  '.....mbbrhhhhhhhhhhhhhhhhrm.....',
  '.....mbbrhrrrrrrrrrrrrrrhrm.....',
  '.....mbbrhrrrrrrrrrrrrrrhrm.....',
  '....mbbrhrrrrrrrrrrrrrrrrhm.....',
  '....mbbrhDDrrDrrrrrrrrrrrhm.....',
  '....mbbrhDrDrrrrrrrrrrrrrhm.....',
  '....mbbrhDrDrDrDDrDDrDrDrhm.....',
  '...mbbrrhDrDrDrrDrDrrDrDrhm.....',
  '...mbbrrhDDrrDrDDrDrrrDDrhm.....',
  '...mbbrrhrrrrrrrrrrrrrrDrhm.....',
  '...mbbrrhrrrrrrrrrrrrrDrrhm.....',
  '...mbbrrhhhhhhhhhhhhhhhhhcm.....',
  '...mbbccccccccccccccccccccm.....',
  '..mbmpppppppppppppppppppppm.....',
  '..mbpaapppppppppaaaaapppppm.....',
  '..mbmppppppppppppppjjpppppm.....',
  '...kmmmmmmmmmmmmmmmjjmmmmmk.....',
  '..tttttttttttttttttjjtTTTTTTt...',
  '.twwwwwwTTTTwwwwwttjjtwwwwwttt..',
  'tTTTTTTTwwwwTTTTTTTTwwTTTTTTttt.',
  'twwwwwwttttwwwwwwwwwwwwwwwttttk.',
  '.skkkkkkkkkkkssssssssssssssssk..',
  '..swWs..................swts....',
  '..swts..................swts....',
  '..swts...................wts....',
  '.swts....................wtts...',
  '.skks....................skks...',
] as const;

export const DIARY_PALETTE = {
  k: '#674235', m: '#733e40', b: '#854850', r: '#aa595a', c: '#c5796a', h: '#d29470',
  D: '#ffdd98', p: '#f4daab', a: '#d6b185', j: '#e3ad46', t: '#a2714c', T: '#dab080',
  w: '#bd9067', W: '#d4a87c', s: '#855e45',
};

export const JAR = [
  '..kkkkk..',
  '..kLLlk..',
  '.kkkkkkk.',
  'kwcccccck',
  'kwcccccck',
  'kwffffffk',
  'kwffffffk',
  'kfffffFFk',
  'kfffffFFk',
  'kFffffFFk',
  '.kkkkkkk.',
];

export const jarPalette = (fill: string, dark: string) => ({
  k: '#55717a', L: '#d9a066', l: '#9a6038', c: '#e3f2f5', w: '#ffffff', f: fill, F: dark,
});

export const TREATS: Record<CoreEmotion, { rows: string[]; palette: Record<string, string> }> = {
  Joy: {
    rows: [
      '.kkkkkkkk.',
      'kBBBBBBBBk',
      'kBYYYYYYBk',
      'kBYYyYYYBk',
      'kBYYYYyYBk',
      'kBYyYYYYBk',
      'kBYYYYYYBk',
      'kBBBBBBBBk',
      '.kkkkkkkk.',
    ],
    palette: { k: INK, B: '#c98a4e', Y: '#f6d36b', y: '#e0a93a' },
  },
  Sadness: {
    rows: [
      '......ss..',
      '.....ss...',
      '.kkkkskkk.',
      '.kwiiCCCk.',
      '.kwCiiCCk.',
      '.kwCCCiCk.',
      '..kCCCCk..',
      '..kCCCCk..',
      '..kkkkkk..',
    ],
    palette: { k: '#4d3b30', s: '#e0614f', w: '#ffffff', i: '#d6eef7', C: '#a8744a' },
  },
  Anger: {
    rows: [
      '..q..q....',
      '...q..q...',
      '..q..q....',
      '.kkkkkk...',
      '.kDDDDkkk.',
      '.kWWWWk.k.',
      '.kWWWWkkk.',
      '..kWWk....',
      'kkkkkkkkk.',
    ],
    palette: { k: INK, q: '#f4ecdf', D: '#4a2a1a', W: '#f8f4ee' },
  },
  Fear: {
    rows: [
      '.....s....',
      '..kkkskk..',
      '..kLLLLk..',
      '..kTTTTk..',
      '..kTTTTk..',
      '..kTpTpk..',
      '..kpTpTk..',
      '..kpppTk..',
      '..kkkkkk..',
    ],
    palette: { k: INK, s: '#a07ad6', L: '#e8d9f5', T: '#d9b48a', p: '#3b2418' },
  },
  Surprise: {
    rows: [
      '....RR....',
      '...gRRg...',
      '..kkkkkk..',
      '.kWWWWWWk.',
      '.kSSSSSSk.',
      '.kPPPPPPk.',
      '.kSSSSSSk.',
      '.kkkkkkkk.',
    ],
    palette: { k: INK, R: '#e0414f', g: '#5fa35a', W: '#fff8ec', S: '#f6c97a', P: '#e0614f' },
  },
  Disgust: {
    rows: [
      '...kkkk...',
      '..kMMMMk..',
      '..khMMMk..',
      '..khMMmk..',
      '..kMMMmk..',
      '..kMMMmk..',
      '...kkkk...',
      '....tt....',
      '....tt....',
    ],
    palette: { k: INK, M: '#7fd1a0', m: '#4f9e72', h: '#c8f0d8', t: '#d9a066' },
  },
};

export const PLANT = [
  '.......gG.........',
  '....g.gGGg..g.....',
  '...gGg.GGg.gGg....',
  '..gGGGgGGgGGGg....',
  '..gGGlGGGGGlGGg...',
  '.gGGlGGgGGgGlGGg..',
  '.gGlGGgGGGGgGlGg..',
  'gGGlGgGGlGGGgGlGg.',
  'gGlGGgGlGGlGgGGlGg',
  '.gGGgGlGGGGlGgGGg.',
  '..ggGGlGGGGlGGgg..',
  '...gGGgGGGGgGGg...',
  '....ggGGlGGGgg....',
  '.....gggGggg......',
  '..kkkkkkkkkkkkk...',
  '..kRRRRRRRRRRRk...',
  '..kOOOOOOOOOOOk...',
  '...kOOOOOOOOOk....',
  '...kOoOOOOOOOk....',
  '...kOoOOOOOOOk....',
  '....kOOOOOOOk.....',
  '....kOOOOOOOk.....',
  '....kkkkkkkkk.....',
];

export const PLANT_PALETTE = {
  g: '#3f7d45', G: '#5fa35a', l: '#86c26f', k: INK, R: '#e07a4c', O: '#c8643b', o: '#e88c5c',
};

export const HEART = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'];
export const SPARKLE = ['.y.', 'yYy', '.y.'];
export const ZED = ['zzz', '.z.', 'zzz'];

export const PAN = [
  '....kk....',
  '....kk....',
  '....kk....',
  '..kkkkkk..',
  '.kddddddk.',
  'kddmmmmddk',
  'kdmmmmmmdk',
  'kddmmmmddk',
  '.kddddddk.',
  '..kkkkkk..',
];
export const PAN_PALETTE = { k: INK, d: '#3b3b46', m: '#5b5b6a' };

export const LADLE = ['.k.', '.k.', '.k.', '.k.', '.k.', '.k.', 'kkk', 'kwk', 'kkk'];
export const SPATULA = ['.k.', '.k.', '.k.', '.k.', '.k.', 'kkk', 'kwk', 'kwk', 'kkk'];

export const MUG = ['.kkkk..', '.kRRkkk', '.kRRk.k', '.kRRkkk', '..kk...'];
