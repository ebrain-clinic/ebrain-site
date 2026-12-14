import { readFile, rm } from 'node:fs/promises';

const action = process.argv[2];
if (action !== 'stop') {
  console.error('Uso: node scripts/serve-control.mjs stop');
  process.exit(2);
}

let control;
try {
  control = JSON.parse(await readFile('.serve.json', 'utf8'));
} catch (error) {
  if (error.code === 'ENOENT') {
    console.log('Nenhum servidor local está em execução.');
    process.exit(0);
  }
  throw error;
}

try {
  const response = await fetch(`http://127.0.0.1:${control.port}/__serve_stop`, {
    method: 'POST',
    headers: { 'x-serve-token': control.token },
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`O servidor recusou o comando (HTTP ${response.status}).`);
  console.log(await response.text());
} catch (error) {
  if (error.cause?.code === 'ECONNREFUSED' || error.name === 'TimeoutError') {
    await rm('.serve.json', { force: true });
    console.log('O servidor já estava parado.');
    process.exit(0);
  }
  throw error;
}
