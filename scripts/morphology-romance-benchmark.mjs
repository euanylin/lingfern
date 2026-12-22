// Distributional diagnostics only. The three fixture sets and SIGMORPHON
// evaluation files are not read by the dictionary builder.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {basename} from 'node:path';
import {createServer} from 'vite';
import {evaluate,sweep} from './morphology-checks.mjs';
import sources from './morphology-romance-sources.json' with {type:'json'};

const text=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const args=process.argv.slice(2);
const languages=['it','es','pt'];
const selected=args.filter(id=>languages.includes(id));
const file=args.find(item=>!item.startsWith('--')&&!languages.includes(item));
assert(args.filter(s=>s.startsWith('--')).every(flag=>['--index','--verbose','--check','--evaluation'].includes(flag)));
function segmentations(id,analyze) {
  const name=basename(file);
  assert(name.startsWith(id==='it'?'ita.':'spa.') && id!=='pt' && /word\.(?:dev|test\.gold)\.tsv$/.test(name));
  const bytes=readFileSync(file);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),sources[name].sha256);
  const stats={total:0,first:0,any:0};
  for(const line of bytes.toString('utf8').trimEnd().split('\n')){
    const [word,gold]=line.split('\t');
    if (!/^[a-zàáâãäçèéêëìíîïñòóôõöùúûü]+$/u.test(word))continue;
    const results=analyze(word).map(tree=>tree.nodes.filter(n=>!n.children.length).map(n=>n.label.replace(/^-|-$/g,'')).join(' @@'));
    stats.total++;
    stats.first+=Number(results[0]===gold);
    stats.any+=Number(results.includes(gold));
  }
  console.log(id,'Exact leaf sequences only. Shared sources. No POS or attachment labels.',stats);
}
if (import.meta.main) {
  const server=await createServer({configFile:false,optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
  try{
    const {wordLanguage}=await server.ssrLoadModule('/src/data/treeAnalyzers.ts');
    if(file) assert(selected.length===1,'Specify it or es for the segmentation file');
    for(const id of selected.length?selected:languages) {
      const {analyze}=await server.ssrLoadModule('/src/shared/morphology-'+id+'.ts');
      if(file)segmentations(id,analyze);
      else if(args.includes('--index')){
        console.log(id);
        sweep(analyze,JSON.parse(text('content/morphology-'+id+'.json')));
      }else await evaluate(id,analyze,wordLanguage,args);
    }
  } finally {await server.close();}
}
