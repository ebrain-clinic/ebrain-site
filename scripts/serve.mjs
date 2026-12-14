import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';

const port = Number(process.env.PORT || 4173);
const root = resolve('dist');
await stat(root);
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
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
}).listen(port, '127.0.0.1', () => console.log(`Prévia: http://127.0.0.1:${port}/`));
