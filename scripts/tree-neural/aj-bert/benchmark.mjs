// Parser-only offline benchmark. The site test covers installation in the actual UI.
// This isolated origin serves only the built parser dependencies. The test cases
// go to the offline renderer via Playwright and are never served over HTTP.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { buildSync } from 'esbuild';
import { chromium } from 'playwright';
import { scoreConstituency, constituencyEvaluationTree } from '../../tree-constituency-evaluation.mjs';

const modes = {
  aj: ['tree-parser', 'tree-aj-bert', 'tree-constituency'],
  solo: ['tree-parser', 'tree-aj-bert'],
  standard: ['tree-parser', 'tree-stanza', 'tree-constituency'],
  light: ['tree-constituency'],
};
const [mode, file] = process.argv.slice(2);
if (!Object.hasOwn(modes, mode) || !file)
  throw Error('Usage: node scripts/tree-neural/aj-bert/benchmark.mjs aj|solo|standard|light inputs.json');
const input = readFileSync(file),
  cases = JSON.parse(input);
assert(Array.isArray(cases) && cases.length >= 2 && cases.every(x => typeof (x.text ?? x.source) === 'string'));
const gold = cases.every(x => Array.isArray(x.gold));
const sha = x => createHash('sha256').update(x).digest('hex');
const catalogue = JSON.parse(readFileSync('dist/resources/catalogue.json'));
const selected = catalogue.offline.groups.filter(g => modes[mode].includes(g.id));
assert.equal(selected.length, modes[mode].length, 'Build the site first');
const editor = readdirSync('dist/assets').find(f => /^treeAnalysis\.worker-.*\.js$/.test(f));
assert(editor);
const files = new Map([['/treeAnalysis.worker.ts', 'dist/assets/' + editor]]);
for (const f of files.values()) {
  for (const [, child] of readFileSync(f, 'utf8').matchAll(/["']\.\/([a-z0-9_.-]+\.js)["']/gi)) {
    files.set('/' + child, 'dist/assets/' + child);
  }
}
for (const f of readdirSync('dist/tree-parser').filter(f => f.endsWith('.js')))
  files.set('/tree-parser/' + f, 'dist/tree-parser/' + f);
const scripts = ['/', '/adapter.js', ...files.keys()];
files.set('/resources/catalogue.json', 'dist/resources/catalogue.json');
for (const g of selected) for (const f of g.files) files.set(f.path, 'dist' + f.path);
const js = buildSync({
  stdin: {
    contents:
      "export {createTreeParser} from './src/data/treeParser.ts'; export {createTreeAnalysis} from './src/data/treeAnalysis.ts'; export {installOfflineResources} from './src/data/offline.ts';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
  format: 'esm',
  target: 'es2022',
  define: { 'import.meta.env.MODE': '"production"' },
}).outputFiles[0].contents;
const sw =
  'self.onactivate=e=>e.waitUntil(self.clients.claim());self.onfetch=e=>{if(!new URL(e.request.url).search)e.respondWith(caches.match(e.request).then(x=>x||fetch(e.request)))}';
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost'),
    p = url.pathname;
  if (req.method !== 'GET' || (!files.has(p) && !['/', '/adapter.js', '/sw.js'].includes(p))) {
    res.writeHead(404);
    res.end();
    return;
  }
  const bytes =
    p === '/'
      ? '<title>Offline parsing</title>'
      : p === '/sw.js'
        ? sw
        : p === '/adapter.js'
          ? js
          : readFileSync(files.get(p));
  res.setHeader(
    'Content-Type',
    p === '/'
      ? 'text/html'
      : /\.(?:js|ts)$/.test(p)
        ? 'text/javascript'
        : p.endsWith('.json')
          ? 'application/json'
          : p.endsWith('.wasm')
            ? 'application/wasm'
            : 'application/octet-stream'
  );
  res.setHeader('Content-Length', Buffer.byteLength(bytes));
  res.end(bytes);
});
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Sample only renderer processes belonging to this new browser. Without
// an explicit Python+psutil environment the memory field stays null.
async function monitor(browser) {
  if (!process.env.AJ_BENCH_PYTHON) return;
  const cdp = await browser.newBrowserCDPSession();
  const pids = (await cdp.send('SystemInfo.getProcessInfo')).processInfo
    .filter(p => p.type === 'renderer')
    .map(p => String(p.id));
  const child = spawn(
    process.env.AJ_BENCH_PYTHON,
    [
      '-u',
      '-c',
      `
import psutil,sys,time
processes=[psutil.Process(int(pid)) for pid in sys.argv[1:]]
peak=0
while True:
 for process in processes:
  try: peak=max(peak,process.memory_info().rss)
  except psutil.NoSuchProcess: pass
 print(peak)
 time.sleep(.025)
`,
      ...pids,
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] }
  );
  let rss = 0;
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', x => {
    for (const value of x.trim().split(/\s+/)) rss = Math.max(rss, Number(value));
  });
  return { stop: () => child.kill(), peak: () => (rss ? rss / 1048576 : null) };
}

async function benchmark() {
  const browser = await chromium.launch({
    headless: true,
    channel: 'chrome',
    args: ['--disable-features=SpareRendererForSitePerProcess'],
  });
  let sampler;
  try {
    const ctx = await browser.newContext({ locale: 'en-US' });
    const origin = 'http://127.0.0.1:' + server.address().port;
    const setup = await ctx.newPage();
    await setup.goto(origin);
    await setup.evaluate(
      async ({ scripts, groups }) => {
        const cache = await caches.open('adapter');
        for (const path of scripts) await cache.add(path);
        await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        const { installOfflineResources } = await import('/adapter.js');
        for (const id of groups) await installOfflineResources(id, () => {}, new AbortController().signal);
      },
      { scripts, groups: modes[mode] }
    );
    await setup.close();
    await ctx.setOffline(true);
    const page = await ctx.newPage();
    await page.goto(origin);
    await page.evaluate(
      async mode => {
        if (navigator.onLine) throw Error('Not offline');
        const { createTreeParser, createTreeAnalysis } = await import('/adapter.js');
        const analysis = createTreeAnalysis();
        await analysis.run('classify', 'A small tree.', new AbortController().signal);
        let route;
        const Native = window.Worker;
        window.Worker = class extends Native {
          constructor(url, opts) {
            super(url, opts);
            this.addEventListener('message', () => {
              route = String(url).split('/').at(-1);
            });
          }
        };
        const parser = createTreeParser((input, signal) => analysis.run('model', input, signal), { mode });
        window.parse = async source => {
          route = 'cached';
          const signal = new AbortController().signal,
            start = performance.now();
          let result = await parser.parseWithReadings(source, signal, 'constituency');
          if (!result) {
            route = 'rules';
            result = await analysis.run('draw', { source, form: 'constituency', dictionary: false }, signal);
          }
          return { elapsed: performance.now() - start, route, diagram: result.diagram };
        };
      },
      mode === 'solo' ? 'aj' : mode
    );
    await (await ctx.newCDPSession(page)).send('HeapProfiler.collectGarbage');
    await wait(400);
    sampler = await monitor(browser);
    await wait(450);
    const times = [],
      routes = {},
      trees = createHash('sha256');
    let matched = 0,
      aligned = 0,
      exact = 0,
      total = 0;
    for (const row of cases) {
      const { elapsed, diagram, route } = await page.evaluate(text => window.parse(text), row.text ?? row.source);
      assert(diagram);
      times.push(elapsed);
      routes[route] = (routes[route] ?? 0) + 1;
      trees.update(JSON.stringify(diagram));
      if (gold) {
        const score = scoreConstituency(row.gold, constituencyEvaluationTree(diagram));
        matched += score.correct;
        total += score.gold + score.predicted;
        aligned += Number(score.aligned);
        exact += Number(score.exact);
      }
    }
    await wait(350);
    const warm = times.slice(1).sort((a, b) => a - b);
    const median = (warm[Math.floor((warm.length - 1) / 2)] + warm[Math.floor(warm.length / 2)]) / 2;
    assert(
      routes[
        { aj: 'aj-bert-v1.js', solo: 'aj-bert-v1.js', standard: 'stanza-v1.js', light: 'constituency-v1.js' }[mode]
      ],
      'Requested engine never ran'
    );
    return {
      mode,
      n: times.length,
      version: browser.version(),
      inputSha256: sha(input),
      editorSha256: sha(readFileSync(files.get('/treeAnalysis.worker.ts'))),
      treeSha256: trees.digest('hex'),
      routes,
      firstMs: times[0],
      medianMs: median,
      p95Ms: warm[Math.ceil(0.95 * warm.length) - 1],
      peakRendererMiB: sampler?.peak() ?? null,
      ...(gold && { f1: (200 * matched) / total, aligned, exact }),
    };
  } finally {
    sampler?.stop();
    await browser.close();
  }
}
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
  console.log(JSON.stringify(await benchmark(), null, 2));
} finally {
  server.close();
}
