import { createReadStream, watch } from 'node:fs';
import { rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { extname, resolve, sep } from 'node:path';

const port = Number(process.env.PORT || 4173);
const staticMode = process.argv.includes('--static');
const root = resolve(staticMode ? 'dist' : 'dist-preview');
const watchedPaths = ['src', 'blog', 'faq', 'scripts/build.mjs', 'CNAME'];
let buildTimer;
let building = false;
let buildAgain = false;
let stopping = false;
let buildChild;
const watchers = [];
const controlToken = randomUUID();

function build() {
  if (building) {
    buildAgain = true;
    return;
  }
  building = true;
  buildChild = spawn(process.execPath, ['scripts/build.mjs', '--preview'], { stdio: 'inherit' });
  buildChild.on('error', error => {
    console.error('Não foi possível iniciar o build:', error);
  });
  buildChild.on('exit', code => {
    buildChild = undefined;
    building = false;
    if (stopping) return;
    if (code === 0) console.log('Site atualizado. Recarregue a página para ver as mudanças.');
    else console.error(`Build falhou (código ${code}). O servidor continua ativo.`);
    if (buildAgain) {
      buildAgain = false;
      build();
    }
  });
}

if (staticMode) {
  await stat(root);
} else {
  build();
  for (const path of watchedPaths) {
    const isDirectory = (await stat(path)).isDirectory();
    watchers.push(watch(path, { recursive: isDirectory }, () => {
      clearTimeout(buildTimer);
      buildTimer = setTimeout(build, 200);
    }).on('error', error => {
      console.error(`Não foi possível observar mudanças em ${path}:`, error.message);
    }));
  }
}
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
};

const server = createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    if (pathname === '/__serve_stop' && req.method === 'POST') {
      if (req.headers['x-serve-token'] !== controlToken) {
        res.writeHead(403).end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Servidor encerrado.');
      stopServer();
      return;
    }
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
});

function stopServer() {
  if (stopping) return;
  stopping = true;
  clearTimeout(buildTimer);
  for (const watcher of watchers) watcher.close();
  buildChild?.kill();
  server.close(async () => {
    await rm('.serve.json', { force: true });
    console.log('Servidor parado.');
    process.exit(0);
  });
}

process.on('SIGINT', stopServer);
process.on('SIGTERM', stopServer);

server.listen(port, '127.0.0.1', async () => {
  await writeFile('.serve.json', JSON.stringify({ port, token: controlToken }));
  console.log(`Prévia: http://127.0.0.1:${port}/`);
  if (!staticMode) console.log(`Proposta de layout: http://127.0.0.1:${port}/proposta-layout/`);
});
