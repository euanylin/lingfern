import { execFile } from 'node:child_process';
import { createServer, request } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

if (process.platform !== 'darwin') throw new Error('The local DOC converter requires macOS.');
const port = Number(process.env.LINGFERN_DOC_PORT || 8787);
const upstream = Number(process.env.LINGFERN_DOC_UPSTREAM || 8789);
if (!Number.isInteger(port) || !Number.isInteger(upstream) || port === upstream) throw new Error('Choose distinct preview ports.');
const host = '127.0.0.1:' + port;
const limit = 4_000_000;
let converting = false;
const exec = promisify(execFile);
await exec('/usr/bin/which', ['soffice']);
const route = '/api/writing/local-doc';
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

createServer(async (req, res) => {
  if (req.headers.host !== host) { res.writeHead(403).end(); return; }
  if (req.url !== route) {
    const proxy = request({ hostname: '127.0.0.1', port: upstream, method: req.method, path: req.url, headers: req.headers }, response => {
      res.writeHead(response.statusCode ?? 502, response.headers);
      response.pipe(res);
    });
    proxy.on('error', () => res.writeHead(502).end('Start the local Worker on port ' + upstream + '.'));
    req.pipe(proxy);
    return;
  }
  if (req.method === 'GET') { res.writeHead(204, { ...headers, 'X-Lingfern-DOC': '1' }).end(); return; }
  if (req.method !== 'POST' || req.headers.origin !== 'http://' + host || req.headers['content-type'] !== 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    res.writeHead(403, headers).end(); return;
  }
  const size = Number(req.headers['content-length']);
  if (!Number.isSafeInteger(size) || size < 4 || size > limit) { res.writeHead(413, headers).end(); return; }
  if (converting) { res.writeHead(429, headers).end(); return; }
  converting = true;
  let directory;
  try {
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > limit) throw new Error('Size limit');
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    if (bytes.readUInt32LE(0) !== 0x04034b50) throw new Error('Invalid DOCX');
    directory = await mkdtemp(join(tmpdir(), 'lingfern-local-doc-'));
    const input = join(directory, 'input.docx'), output = join(directory, 'output.doc');
    await writeFile(input, bytes);
    await exec(process.execPath, [fileURLToPath(new URL('./writing-convert.mjs', import.meta.url)), input, output], { timeout: 85_000 });
    const doc = await readFile(output);
    if (!doc.subarray(0, 8).equals(Buffer.from('d0cf11e0a1b11ae1', 'hex'))) throw new Error('Invalid DOC');
    res.writeHead(200, { ...headers, 'Content-Type': 'application/msword' }).end(doc);
  } catch {
    if (!res.headersSent) res.writeHead(422, headers).end();
  } finally {
    try { if (directory) await rm(directory, { recursive: true, force: true }); }
    finally { converting = false; }
  }
}).listen(port, '127.0.0.1', () => process.stdout.write('Local DOC preview: http://' + host + '\n'));
