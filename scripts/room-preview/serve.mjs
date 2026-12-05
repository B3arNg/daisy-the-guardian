import http from 'node:http';
import { readFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const scratch = path.join(root, 'temp-artifact/room-preview');
const build = path.join(scratch, 'build');
const port = Number(process.argv[2] ?? 3104);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Cổng không hợp lệ.');
const host = '127.0.0.1:' + port;
const origin = 'http://' + host;
const { webpack } = createRequire(import.meta.url)('next/dist/compiled/webpack/webpack');

async function roomScript() {
  const compiler = webpack({
    mode: 'production',
    devtool: false,
    optimization: { minimize: false },
    entry: path.join(here, 'client.mjs'),
    output: { path: build, filename: 'room.js' },
    resolve: { extensions: ['.tsx', '.ts', '.mjs', '.js'] },
    module: { rules: [{ test: /\.tsx?$/, use: path.join(here, 'loader.mjs') }] },
    plugins: [new webpack.NormalModuleReplacementPlugin(
      /[\\/]utils[\\/]supabase(?:\.ts)?$/, path.join(here, 'store.mjs'),
    )],
  });
  try {
    const stats = await new Promise((resolve, reject) => {
      compiler.run((err, result) => err ? reject(err) : resolve(result));
    });
    if (stats.hasErrors()) throw new Error(stats.toString({ all: false, errors: true, errorDetails: true }));
    if (stats.compilation.fileDependencies.has(path.join(root, 'src/utils/supabase.ts'))) {
      throw new Error('Phòng thử đã nạp kết nối tài khoản thật.');
    }
    return await readFile(path.join(build, 'room.js'));
  } finally {
    await new Promise((resolve, reject) => compiler.close(err => err ? reject(err) : resolve()));
  }
}

await mkdir(build, { recursive: true });
const sourceCss = path.join(root, 'src/app/globals.css');
const [script, styles] = await Promise.all([
  roomScript(),
  readFile(sourceCss, 'utf8').then(css => postcss([tailwind({ base: root })]).process(css, { from: sourceCss })),
]);
const files = new Map();
const add = (url, type, body) => files.set(url, { type, body });
add('/room.js', 'application/javascript; charset=utf-8', script);
add('/room.css', 'text/css; charset=utf-8', styles.css);
for (const dir of ['game', 'pixel-assets']) {
  const assetDir = path.join(root, 'public', dir);
  for (const name of await readdir(assetDir)) {
    if (name.endsWith('.png')) add('/' + dir + '/' + name, 'image/png', await readFile(path.join(assetDir, name)));
  }
}
add('/icon.png', 'image/png', await readFile(path.join(root, 'public/brand-icon.png')));
add('/game/diary-ink.otf', 'font/otf', await readFile(path.join(root, 'public/game/diary-ink.otf')));
// Use the local copies of the room fonts when present. The room also works offline without them.
const fonts = path.join(scratch, 'fonts');
let fontCss = '';
for (const file of await readdir(fonts).catch(e => { if (e.code === 'ENOENT') return []; throw e; })) {
  if (file.endsWith('.woff2')) add('/fonts/' + file, 'font/woff2', await readFile(path.join(fonts, file)));
  if (file === 'room.css') fontCss = await readFile(path.join(fonts, file), 'utf8');
}
add('/demo.css', 'text/css; charset=utf-8', fontCss + `
  #demo { height: 100dvh; display: flex; flex-direction: column; }
  #room { flex: 1; min-height: 0; }
  #room > .home-room { height: 100%; }
  .sample-note { margin: 0; padding: 4px 12px; text-align: center; background: var(--wood-900);
    color: var(--paper); font: 14px/1.35 system-ui, sans-serif; }
  .return-room { padding: 2em; text-align: center; }
  .return-room a { color: var(--honey); text-decoration: underline; }
`);

const head = '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Phòng thử của Daisy</title><link rel="icon" href="/icon.png"><link rel="stylesheet" href="/room.css"><link rel="stylesheet" href="/demo.css">';
const roomHtml = head + '<body id="demo"><p class="sample-note"><strong>Phòng thử.</strong> Diary, ngày dâu, lời nhắc và Hũ lúc rảnh chỉ lưu trong trình duyệt này.</p><div id="room"></div><script defer src="/room.js"></script></body></html>';
const rooms = new Set(['/thu', '/thu-a', '/thu-b']);
function serve(req, res) {
  const reply = (status, type, body) => {
    res.writeHead(status, { 'Content-Type': type });
    return res.end(req.method === 'HEAD' ? undefined : body);
  };
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, 'text/plain', '');
  if (![host, 'localhost:' + port, '[::1]:' + port].includes(req.headers.host)) return reply(421, 'text/plain', '');
  let url;
  try { url = new URL(req.url, origin); } catch { return reply(400, 'text/plain', ''); }
  const go = (destination) => { res.writeHead(302, { Location: destination }); res.end(); };
  const { pathname, searchParams } = url;
  if (req.headers.host !== host || pathname === '/' || (rooms.has(pathname) && !searchParams.has('hour'))) {
    const target = new URL(origin);
    target.pathname = pathname === '/' ? '/thu' : pathname;
    target.search = url.search;
    if (rooms.has(target.pathname) && !target.searchParams.has('hour')) target.searchParams.set('hour', '14');
    return go(target.href);
  }
  if (rooms.has(pathname)) return reply(200, 'text/html; charset=utf-8', roomHtml);
  if (pathname === '/ngoai') {
    const room = '/' + searchParams.get('phong');
    const back = rooms.has(room) ? room : '/thu';
    return reply(200, 'text/html; charset=utf-8', head + '<body class="return-room"><h1>Bạn đã ra khỏi phòng thử.</h1><p><a href="' + back + '">Trở lại phòng Daisy</a></p></body></html>');
  }
  const asset = files.get(pathname);
  return asset ? reply(200, asset.type, asset.body) : reply(404, 'text/plain', '');
}

for (const address of ['127.0.0.1', '::1']) {
  const server = http.createServer(serve);
  try {
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, address, resolve); });
  } catch (error) {
    if (address === '::1' && ['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(error.code)) continue;
    throw error;
  }
}
console.log('Phòng thử của Daisy mở tại ' + origin + '/thu');
