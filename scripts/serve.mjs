import { createReadStream, watch } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { extname, resolve, sep } from 'node:path';

const port = Number(process.env.PORT || 4173);
const root = resolve('dist');
const watchedPaths = ['src', 'blog', 'faq', 'scripts/build.mjs', 'CNAME'];
let buildTimer;
let building = false;
let buildAgain = false;

function build() {
  if (building) {
    buildAgain = true;
    return;
  }
  building = true;
  const child = spawn(process.execPath, ['scripts/build.mjs'], { stdio: 'inherit' });
  child.on('error', error => {
    console.error('Não foi possível iniciar o build:', error);
  });
  child.on('exit', code => {
    building = false;
    if (code === 0) console.log('Site atualizado em dist/. Recarregue a página para ver as mudanças.');
    else console.error(`Build falhou (código ${code}). O servidor continua ativo.`);
    if (buildAgain) {
      buildAgain = false;
      build();
    }
  });
}

build();
for (const path of watchedPaths) {
  const isDirectory = (await stat(path)).isDirectory();
  watch(path, { recursive: isDirectory }, (_event, filename) => {
    if (filename && (filename.startsWith('dist/') || filename.startsWith('dist\\'))) return;
    clearTimeout(buildTimer);
    buildTimer = setTimeout(build, 200);
  }).on('error', error => {
    console.error(`Não foi possível observar mudanças em ${path}:`, error.message);
  });
}
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
};

createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    const target = resolve(root, '.' + decodeURIComponent(pathname));
    if (target !== root && !target.startsWith(root + sep)) {
      res.writeHead(400).end();
      return;
    }
    let file = pathname.endsWith('/') ? resolve(target, 'index.html') : target;
    let code = 200;
    const info = await stat(file).catch(() => null);
    if (info?.isDirectory()) {
      res.writeHead(301, { Location: pathname + '/' }).end();
      return;
    }
    if (!info?.isFile()) {
      file = resolve(root, '404.html');
      code = 404;
    }
    res.writeHead(code, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch {
    res.writeHead(400).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`Prévia com atualização automática: http://127.0.0.1:${port}/`));
