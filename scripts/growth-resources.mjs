import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Generate the downloadable examples and the visual reference from the actual
// application modules. No profile, credentials or external images are needed.
const check=process.argv.includes('--check'), overview=process.argv.includes('--overview');
const out='output/playwright/growth';
const server=await createServer({configFile:false,logLevel:'error',optimizeDeps:{noDiscovery:true,include:[]},
  server:{middlewareMode:true,watch:null,hmr:false,ws:false}});
try {
  const [{definition,template,productionPrompt},{builtins,plants,wildlife,fantasy},{loadBuiltin},{localWork,progressText},{languagePacks},
    {checkWork},{Artwork},{previewAt},{exportPackage}]=await Promise.all([
    'growth/instructions.ts','growth/catalogue.ts','growth/library.ts','app/growth/copy.ts','locales/index.ts',
    'growth/work.ts','app/growth/Artwork.tsx','growth/progress.ts','growth/exchange.ts',
  ].map(file=>server.ssrLoadModule('/src/'+file)));
  const art=new Map(await Promise.all(builtins.map(async id=>[id,await loadBuiltin(id)])));
  const example=(id)=>checkWork({...localWork(art.get(id).work,languagePacks.en.growth),id:'example-'+id});
  const files=new Map([['lingfern-growth-v1.schema',definition()],['lingfern-template',template],
    ['example-boston-fern',example('boston-fern')],['example-cat',example('cat')]]);
  if (!check) await mkdir('docs/growth',{recursive:true});
  for(const [name,value] of files) {
    const file='docs/growth/'+name+'.json', content=JSON.stringify(value,null,2)+'\n';
    if(check)assert.equal(await readFile(file,'utf8'),content,file+' needs an update');
    else await writeFile(file,content);
  }
  console.log('Growth format v1 and example files '+(check?'verified':'generated'));
  if(overview){
    await mkdir(out,{recursive:true});
    const t=languagePacks['zh-Hans'].growth;
    for(const id of ['boston-fern','cat']) {
      const packageData=await exportPackage(example(id));
      await writeFile(join(out,'example-'+id+'.zip'),new Uint8Array(await packageData.arrayBuffer()));
    }
    await writeFile(join(out,'creation-prompt.txt'),productionPrompt({locale:'zh-Hans',description:'制作一株从幼芽到盛开的向日葵，金色花瓣，叶片轻摆，点击后花盘舒展。',category:'plant',reference:false}));
    const sheet=(name,title,ids)=>`<section id="${name}"><header><h2>${title} <small>${ids.length}</small></h2>
      <span>初期</span><span>中期</span><span>成熟</span><span>成熟后</span></header>${ids.map(id=>{
        const prepared=art.get(id);
        checkWork(prepared.work);
        const w=prepared.work;
        return `<article><div><b>${t.names[id]}</b><small>${languagePacks.en.growth.names[id]}</small></div>${[0,.5,1,2].map(time=>{
          const state=previewAt(time);
          const label=progressText(w,state,t).title;
          const svg=renderToStaticMarkup(createElement(Artwork,{prepared,label:label+' · '+t.names[id],look:{},state,thumbnail:true}),{identifierPrefix:id+'-'+time.toString().replace('.','')});
          return '<figure>'+svg+'<figcaption>'+label+'</figcaption></figure>';
        }).join('')}</article>`;
      }).join('')}</section>`;
    const html=`<!doctype html><html lang="zh-Hans"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Lingfern · 成长图鉴</title><style>
      *{box-sizing:border-box}body{font:16px/1.5 system-ui,sans-serif;background:#f6f6f1;color:#203939;margin:0}
      main{margin:auto;max-width:1240px;padding:36px 24px}nav{display:flex;align-items:center;flex-wrap:wrap;gap:22px}
      h1{font-size:26px;font-weight:650;margin:0 auto 0 0}a{color:#2a5849;text-underline-offset:5px}
      section{margin:20px 0 40px;background:#fffefa;border-radius:20px;overflow:clip}
      article,header{display:grid;grid-template-columns:1.05fr repeat(4,1.4fr);padding:12px 14px;gap:3px;align-items:center;break-inside:avoid}
      header{background:#e4ede7;position:sticky;inset-block-start:0;z-index:1}
      h2{font-size:19px;margin:0}h2,article>div{padding-inline-start:16px;font-weight:650}
      small{display:block;font-size:13px;color:#60776b;font-weight:400}h2 small{display:inline;margin-inline-start:6px}
      article+article{border-top:1px solid #e5eae3}article:nth-child(odd){background:#f8faf7}
      figure{margin:0;color:#335870}figure,header span{text-align:center}figcaption{font-size:13px;color:#5b7166}
      .growth-art{width:100%;max-width:205px;display:block;margin:0 auto 6px}
      p{color:#60776b;font-size:14px}b{font-weight:650}
      @media(max-width:740px){main{padding:18px 10px}article,header{grid-template-columns:repeat(2,minmax(0,1fr));padding:8px}
      h2,article>div{grid-column:1/-1;padding:5px 4px}article small{display:inline;margin-inline-start:8px}header span{display:none}
      figcaption:before{content:'初期 · '}figure:nth-of-type(2) figcaption:before{content:'中期 · '}figure:nth-of-type(3) figcaption:before{content:'成熟 · '}figure:last-of-type figcaption:before{content:'成熟后 · '}}
      @media print{main{padding:0}header{position:static}article{break-inside:avoid}nav a{display:none}}
      </style><main><nav><h1>Lingfern · 成长图鉴</h1><a href="#plants">植物</a><a href="#wildlife">真实动物</a><a href="#fantasy">幻想动物</a></nav>
      <p>四列依次展示统一成长进度 0%、50%、100% 和成熟后的「冬晴」。使用默认外观，暂停待机动画。</p>
      ${sheet('plants','植物',plants)}${sheet('wildlife','真实动物',wildlife)}${sheet('fantasy','幻想动物',fantasy)}</main></html>`;
    const name=join(out,'overview.html');
    await writeFile(name,html);
    const { chromium }=await import('playwright');
    const browser=await chromium.launch({channel:'chrome'});
    try{
      const page=await browser.newPage({viewport:{width:1200,height:800},deviceScaleFactor:1.25});
      await page.goto(pathToFileURL(name).href);
      assert.equal(await page.locator('article').count(),40);
      assert.equal(await page.locator('figure svg').count(),160);
      await page.addStyleTag({content:'header{position:static}'});
      for(const key of ['plants','wildlife','fantasy']) await page.locator('#'+key).screenshot({path:join(out,key+'-overview.png')});
    }finally{await browser.close();}
    console.log('Visual overview: '+name);
  }
} finally {await server.close();}
