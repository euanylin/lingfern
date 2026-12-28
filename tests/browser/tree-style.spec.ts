import {expect,test,type Page} from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { languagePacks } from '../../src/locales';
import {scriptInk,treeInk} from '../../src/shared/tree-render';
import {paletteIds} from '../../src/shared/palettes';

const sample = '[S [NP 哪本 书] [VP [V^0 saw] [NP the book <>1] [PP [P to] [NP_i Kim <-2]]]]';
async function source(page:Page,text:string) {
  const input = page.locator('#tree-source');
  await input.fill(text);
  await input.press('Enter');
}
async function idle(page:Page) {
  await expect.poll(()=>page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})))).toBe(true);
}
const toggle = (page:Page)=>page.getByRole('checkbox',{name:'移位箭头'});
const board = (page:Page)=>page.locator('.tree-board');

async function downloadFormat(page:Page,format:string) {
  await page.getByRole('button',{name:'导出',exact:true}).click();
  const dialog=page.locator('.backup-export-dialog');
  await dialog.locator('.tree-format-suffix').click();
  await dialog.getByRole('option',{name:format,exact:true}).click();
  const [file]=await Promise.all([page.waitForEvent('download'),dialog.getByRole('button',{name:format==='LaTeX'?'下载':'保存',exact:true}).click()]);
  return file;
}

test('scripts adapt to the displayed ink and stay monochrome in uncolored exports',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:8787/library/trees');
  await source(page,'[S [NP_i who₁] [VP [V^0 saw] [NP t₁]]]');
  await page.locator('.tree-style-trigger').click();
  const panel=page.locator('.tree-style');
  const color=panel.getByRole('checkbox',{name:'节点着色'});
  const graph=board(page);
  const marks=graph.locator('.tree-script');
  await expect(marks).toHaveCount(4);
  const original=await marks.first().evaluate(el=>getComputedStyle(el).color);
  await page.evaluate(()=>{document.documentElement.dataset.palette='ruby';});
  await expect(marks.first()).not.toHaveCSS('color',original);
  for(const enabled of [false,true]) {
    await color.setChecked(enabled);
    for(const colorScheme of ['dark','light'] as const) {
      await page.emulateMedia({colorScheme});
      const {inks,lowest}=await marks.evaluateAll((items,palettes)=>{
        const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!;
        const rgb=(css:string)=>{
          ctx.fillStyle=css;
          ctx.fillRect(0,0,1,1);
          return [...ctx.getImageData(0,0,1,1).data.slice(0,3)];
        };
        const luminance=(values:number[])=>values.reduce((sum,c,i)=>{
          const v=c/255;
          return sum+[.2126,.7152,.0722][i]*(v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
        },.05);
        const probe=document.createElement('span');
        document.body.appendChild(probe);
        const samples=palettes.flatMap(palette=>{
          document.documentElement.dataset.palette=palette;
          const marks=items.map(item=>luminance(rgb(getComputedStyle(item).color)));
          return ['button-surface','button-hover','selection'].map(surface=>{
            probe.style.color='var(--'+surface+')';
            const bg=luminance(rgb(getComputedStyle(probe).color));
            return {palette,surface,contrast:Math.min(...marks.map(fg=>Math.max(fg/bg,bg/fg)))};
          });
        });
        probe.remove();
        document.documentElement.dataset.palette='ruby';
        const inks=items.map(item=>{
          const node=getComputedStyle(item.closest('.tree-node')!);
          const mark=rgb(getComputedStyle(item).color),base=rgb(node.color);
          return {ink:'#'+mark.map(c=>c.toString(16).padStart(2,'0')).join(''),
            difference:Math.max(...mark.map((c,i)=>Math.abs(base[i]-c)))};
        });
        return {inks,lowest:samples.sort((a,b)=>a.contrast-b.contrast)[0]};
      },paletteIds);
      expect(lowest.contrast,JSON.stringify(lowest)).toBeGreaterThan(4.5);
      for(const ink of inks) expect(ink.difference,JSON.stringify(ink)).toBeGreaterThan(55);
      expect(new Set(inks.map(item=>item.ink)).size).toBe(enabled ? 2 : 1);
      if(enabled && colorScheme==='light') expect(inks.map(i=>i.ink)).toEqual([scriptInk.category,scriptInk.word,scriptInk.category,scriptInk.word]);
      await graph.screenshot({path:info.outputPath('scripts-'+colorScheme+'-'+enabled+'.png')});
    }
    const file=await downloadFormat(page,'PNG');
    const bytes=await readFile(await file.path());
    const pixels=await page.evaluate(async base64=>{
      const img=new Image();
      img.src='data:image/png;base64,'+base64;
      await img.decode();
      const canvas=document.createElement('canvas');
      canvas.width=img.width;canvas.height=img.height;
      const ctx=canvas.getContext('2d')!;
      ctx.drawImage(img,0,0);
      const data=ctx.getImageData(0,0,img.width,img.height).data;
      const colors=new Set<string>();
      for(let i=0;i<data.length;i+=4) if(data[i+3]===255)
        colors.add('#'+[data[i],data[i+1],data[i+2]].map(c=>c.toString(16).padStart(2,'0')).join(''));
      return [...colors];
    },bytes.toString('base64'));
    for(const ink of [treeInk.category,treeInk.word,scriptInk.category,scriptInk.word]) expect(pixels.includes(ink),ink).toBe(enabled);
    if (!enabled) expect(pixels.every(ink=>/^#(..)\1\1$/u.test(ink))).toBe(true);
    await page.locator('.theory-trigger').click();
    await page.locator('.theory-comparison > button').click();
    const preview=page.locator('.theory-graph').first();
    await expect(preview.locator('.tree-script')).toHaveCount(4);
    expect(await preview.locator('.tree-script').evaluateAll(items=>items.every(el=>
      getComputedStyle(el).fill!==getComputedStyle(el.parentElement!).fill))).toBe(true);
    await page.keyboard.press('Escape');
  }
});

test('automatic phrases follow triangle and grouping choices before and after generation',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
  await page.setViewportSize({width:1350,height:940});
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{sessionStorage.setItem('tree',text);},
  }}));
  await page.goto('/library/trees');
  await page.locator('.tree-style-trigger').click();
  const panel=page.locator('.tree-style');
  const triangles=panel.getByRole('checkbox',{name:'多词短语三角形'});
  const phrases=panel.getByRole('checkbox',{name:'连续词合为短语'});
  const notes=panel.locator('p, .muted');
  const graph=board(page);
  const original=await graph.getByRole('treeitem').allTextContents();
  await expect(notes).toHaveCount(0);
  await toggle(page).check();
  await panel.getByRole('checkbox',{name:'节点着色'}).check();
  await triangles.check();
  await panel.getByRole('slider').press('ArrowLeft');
  await expect(graph.locator('.tree-triangle')).toHaveCount(3);
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(1);
  await expect(notes).toHaveCount(0);
  await page.screenshot({path:info.outputPath('automatic.png')});
  await triangles.uncheck();
  expect(await graph.getByRole('treeitem').allTextContents()).toEqual(original);
  await triangles.check();
  await source(page,'Which book did Mary read?');
  await expect(graph.getByRole('treeitem',{name:'Which book'})).toBeVisible();
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(1);
  await expect(graph.locator('.tree-triangle')).toHaveCount(1);
  await page.getByRole('button',{name:'复制文本',exact:true}).click();
  expect(await page.evaluate(()=>sessionStorage.getItem('tree'))).toContain('[WHNP_1 "Which book"]');
  await idle(page);
  await page.reload();
  await page.locator('.tree-style-trigger').click();
  await expect(triangles).toBeChecked();
  await triangles.uncheck();
  await expect(graph.getByRole('treeitem',{name:'WHNP₁'})).toHaveCount(1);
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(1);
  await toggle(page).uncheck();
  await phrases.check();
  await expect(notes).toHaveCount(0);
  await source(page,'I read the old book');
  await expect(graph.getByRole('treeitem',{name:'the old book',exact:true})).toHaveCount(1);
  await expect(graph.locator('.tree-triangle')).toHaveCount(0);
  await phrases.uncheck();
  await expect(graph.getByRole('treeitem',{name:'old',exact:true})).toHaveCount(1);
  await source(page,'[S [NP [D the] [N book]] [VP fell]]');
  await expect(triangles).toHaveCount(0);
  await expect(phrases).toHaveCount(0);
  await expect(graph.getByRole('treeitem',{name:'book',exact:true})).toHaveCount(1);
  await expect(graph.locator('.tree-triangle')).toHaveCount(0);
  await panel.getByRole('checkbox',{name:'实时绘制括号树'}).check();
  await expect(notes).toHaveCount(0);
});

test('built automatic trees copy and redraw the same scripts and movement endpoints',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{sessionStorage.setItem('tree',text);},
  }}));
  await page.goto('http://127.0.0.1:8787/library/trees');
  const graph=board(page);
  const copy=async()=>{
    await page.getByRole('button',{name:'复制文本',exact:true}).click();
    return page.evaluate(()=>sessionStorage.getItem('tree')!);
  };
  await page.locator('.tree-style-trigger').click();
  await toggle(page).check();
  const triangles=page.getByRole('checkbox',{name:'多词短语三角形'});
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(1);
  expect(await copy()).toContain('[WHNP_1 [WP who]] [S t_1 ');
  await triangles.check();
  const folded=await copy();
  expect(folded).toContain('[WHNP_1 [WP who]] [S t_1 ');
  expect(folded).not.toContain('->');
  await source(page,folded);
  await expect(page.locator('#tree-generated-reference')).toHaveCount(0);
  await expect(graph.locator('.tree-movement-index')).toHaveText(['₁','₁']);
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(1);
  expect(await copy()).toBe(folded);
  await triangles.uncheck();
  await source(page,'Which book did Mary read?');
  await expect(graph.getByRole('treeitem',{name:'Which',exact:true})).toHaveCount(1);
  await expect(graph.getByRole('treeitem',{name:'WHNP₁',exact:true})).toHaveCount(1);
  await page.locator('.tree-form .setting-trigger').click();
  await page.locator('[role=option][data-value=xbar]').click();
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(2);
  await page.locator('.theory-trigger').click();
  const panel=page.locator('.theory-panel');
  await panel.getByText('显示',{exact:true}).click();
  await panel.getByRole('checkbox',{name:'X⁰'}).check();
  await panel.getByRole('button',{name:'应用到当前树'}).click();
  await expect(panel).not.toBeVisible();
  const text=await copy();
  expect(text).toContain('[V^0 read]');
  expect(text).toContain('[NP_1 [Det Which]');
  expect(text).not.toContain('<-7');
  expect(text).toContain('t_1');
  expect(text).toContain('t_2 ->3');
  expect(text).not.toMatch(/# Lingfern|[₀-₉⁰]/u);
  await source(page,text);
  await expect(graph.locator('sup').first()).toHaveText('0');
  await expect(graph.locator('.tree-movement-index')).toHaveCount(4);
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(2);
  expect(await copy()).toBe(text);
  await toggle(page).uncheck();
  const hidden=await copy();
  expect(hidden).not.toContain('->');
  expect(hidden).toContain('NP_1');
  await source(page,hidden);
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(0);
  await toggle(page).check();
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(2);
  expect(await copy()).toBe(text);
});

test('built X-bar arrows stop at the intermediate T trace before and after paste',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{sessionStorage.setItem('tree',text);},
  }}));
  await page.goto('http://127.0.0.1:8787/library/trees');
  const graph=board(page);
  await page.locator('.tree-form .setting-trigger').click();
  await page.locator('[role=option][data-value=xbar]').click();
  await source(page,'What are you doing?');
  await expect(graph.getByRole('treeitem',{name:'are₂',exact:true})).toBeVisible();
  await page.locator('.tree-style-trigger').click();
  await toggle(page).check();
  const checkChain=async()=>{
    await expect(graph.locator('.tree-movement-line')).toHaveCount(3);
    const hops=await graph.evaluate(root=>{
      const nodes=[...root.querySelectorAll<HTMLElement>('[role=treeitem]')];
      const at=({x,y}:DOMPoint)=>nodes.find(n=>Math.abs(Math.max(n.offsetLeft-x,x-n.offsetLeft-n.offsetWidth,
        n.offsetTop-y,y-n.offsetTop-n.offsetHeight))<1);
      const [higher,lower]=nodes.filter(n=>n.ariaLabel==='t₂').sort((a,b)=>a.offsetTop-b.offsetTop);
      const name=(node?:HTMLElement)=>node===higher ? 'T' : node===lower ? 'V' : node?.ariaLabel;
      return [...root.querySelectorAll<SVGPathElement>('.tree-movement-line')].map(line=>
        [name(at(line.getPointAtLength(0))),name(at(line.getPointAtLength(line.getTotalLength())))]);
    });
    expect(hops).toEqual(expect.arrayContaining([['V','T'],['T','are₂'],['t₁','NP₁']]));
  };
  await checkChain();
  await page.getByRole('button',{name:'复制文本',exact:true}).click();
  await source(page,await page.evaluate(()=>sessionStorage.getItem('tree')!));
  await expect(page.locator('#tree-generated-reference')).toHaveCount(0);
  await checkChain();
});

test('rejects malformed notation without replacing the last valid tree or its links',async({page},info)=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{sessionStorage.setItem('tree',text);},
  }}));
  await page.goto('http://127.0.0.1:8787/library/trees');
  await page.locator('.tree-style-trigger').click();
  await toggle(page).check();
  await page.getByRole('checkbox',{name:'同名节点自动编号'}).check();
  const canonical='[CP [WhP_1 [Wh Which] [Wh′ [N book]]] [C′ [C did_2] [TP [NP "the student"] [T′ [T t_2 ->3] [VP [V′ [V read] [NP t_1]]]]]]]';
  const graph=board(page);
  const copy=async()=>{
    await page.getByRole('button',{name:'复制文本',exact:true}).click();
    return page.evaluate(()=>sessionStorage.getItem('tree')!);
  };
  await source(page,canonical);
  const paths=graph.locator('.tree-movement-line');
  await expect(paths).toHaveCount(2);
  const routes=await paths.evaluateAll(items=>items.map(item=>item.getAttribute('d')));
  expect(await copy()).toBe(canonical);
  for (const [invalid,reason] of [[canonical.replace('WhP_1','WhP_1<-7'),'叶节点'],['# Lingfern tree xbar\n[TP Kim]','括号树'],['[S Kim [V left ->8]]','叶节点']]) {
    await source(page,invalid);
    await expect(page.getByRole('alert')).toContainText(reason);
    expect(await paths.evaluateAll(items=>items.map(item=>item.getAttribute('d')))).toEqual(routes);
    expect(await copy()).toBe(canonical);
  }
  await source(page,canonical);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(paths).toHaveCount(2);
  expect(await paths.evaluateAll(items=>items.map(item=>item.getAttribute('d')))).toEqual(routes);
  expect(await copy()).toBe(canonical);
  await graph.screenshot({path:info.outputPath('coindices.png')});
  await source(page,'[CP [DP_i [D Which] [N book]] [TP [DP Jo] [VP [V⁰ read] [DP t_i]]]]');
  await expect(paths).toHaveCount(1);
  await expect(graph.locator('sup')).toHaveText('0');
  expect(await copy()).toBe('[CP [DP_i [D Which] [N book]] [TP [DP Jo] [VP [V^0 read] [DP t_i]]]]');
  await source(page,'( (S (NP-SBJ (NNP Kim)) (VP (VBD left)) (. .)))');
  await expect(graph).toContainText('Kim');
  expect(await copy()).toBe('[S [NP-SBJ [NNP Kim]] [VP [VBD left]] [. .]]');
});

test('the projected copula points at was across the editor, clipboard and downloads',async({page},info)=>{
  test.setTimeout(60000);
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{sessionStorage.setItem('tree',text);},
  }}));
  await page.goto('http://127.0.0.1:8787/library/trees');
  await source(page,'The man who caught the ball was a famous football star');
  const graph=board(page);
  await expect(graph.getByRole('treeitem',{name:'star',exact:true})).toBeVisible();
  await page.locator('.tree-style-trigger').click();
  for(const name of ['移位箭头','同名节点自动编号','多词短语三角形','节点着色'])
    await page.locator('.tree-style').getByRole('checkbox',{name}).check();
  await page.locator('.tree-style .setting-trigger').first().click();
  await page.locator('[role=option][data-value=leaves]').click();
  await page.locator('.tree-form .setting-trigger').click();
  await page.locator('[role=option][data-value=xbar]').click();
  await page.locator('.theory-trigger').click();
  const panel=page.locator('.theory-panel');
  await panel.getByRole('button',{name:/^预设/}).click();
  await panel.getByRole('option',{name:'DP TP (CP)',exact:true}).click();
  await panel.getByRole('button',{name:'对比',exact:true}).click();
  await expect(panel.locator('.theory-graph').last()).toContainText('was₂');
  await panel.getByRole('button',{name:'应用到当前树'}).click();
  await expect(panel).not.toBeVisible();
  const endpoint=async()=>{
    await expect(graph.locator('.tree-movement-line')).toHaveCount(2);
    await expect(graph.getByRole('treeitem',{name:'T_2',exact:true})).toHaveCount(0);
    await expect(graph.getByRole('treeitem',{name:'T_4',exact:true}).locator('sub')).toHaveText('4');
    await expect(graph.getByRole('treeitem',{name:'T_4',exact:true}).locator('.tree-movement-index')).toHaveCount(0);
    await expect(graph.getByRole('treeitem',{name:'was₂',exact:true}).locator('.tree-movement-index')).toHaveText('₂');
    return graph.evaluate(root=>{
      const distance=(name:string, point:DOMPoint)=>{
        const el=root.querySelector<HTMLElement>('[aria-label="'+name+'"]')!;
        return Math.abs(Math.max(el.offsetLeft-point.x,point.x-el.offsetLeft-el.offsetWidth,
          el.offsetTop-point.y,point.y-el.offsetTop-el.offsetHeight));
      };
      const arrow=[...root.querySelectorAll<SVGPathElement>('.tree-movement-line')].find(line=>
        distance('t₂',line.getPointAtLength(0))<1)!;
      const end=arrow.getPointAtLength(arrow.getTotalLength());
      return {path:arrow.getAttribute('d')!,error:distance('was₂',end)};
    });
  };
  const route=await endpoint();
  expect(route.error).toBeLessThan(2);
  const branches = await graph.evaluate(root=>{
    const boxes=[...root.querySelectorAll<HTMLElement>('[role=treeitem]')];
    const lines=[...root.querySelectorAll('line')];
    const trace=boxes.find(el=>el.getAttribute('aria-label')==='t₁')!;
    const past=boxes.find(el=>el.getAttribute('aria-label')==='T_3')!;
    const np=boxes.find(el=>el.getAttribute('aria-label')==='NP_4')!;
    const apex=[...root.querySelectorAll<SVGPathElement>('.tree-triangle')].map(path=>path.getPointAtLength(0))
      .find(point=>Math.abs(point.x-np.offsetLeft-np.offsetWidth/2)<1)!;
    const line=lines.find(el=>Math.abs(el.x2.baseVal.value-trace.offsetLeft-trace.offsetWidth/2)<1
      && Math.abs(el.y2.baseVal.value-trace.offsetTop)<1)!;
    const {x1,y1,x2,y2}=line;
    const xAtT=x1.baseVal.value+(x2.baseVal.value-x1.baseVal.value)*(past.offsetTop-y1.baseVal.value)/(y2.baseVal.value-y1.baseVal.value);
    return {
      triangleGap:apex.y-np.offsetTop-np.offsetHeight,
      hasStem:lines.some(l=>l.x2.baseVal.value===apex.x && l.y2.baseVal.value===apex.y),
      clearance:past.offsetLeft-xAtT,
      straight:lines.every(l=>boxes.some(box=>Math.abs(box.offsetLeft+box.offsetWidth/2-l.x1.baseVal.value)<1
        && Math.abs(box.offsetTop+box.offsetHeight-l.y1.baseVal.value)<1)),
    };
  });
  expect(branches.straight).toBe(true);
  expect(branches.triangleGap).toBe(7);
  expect(branches.hasStem).toBe(false);
  expect(branches.clearance).toBeGreaterThan(2);
  await graph.screenshot({path:info.outputPath('was.png')});
  const copy=async()=>{
    await page.getByRole('button',{name:'复制文本',exact:true}).click();
    return page.evaluate(()=>sessionStorage.getItem('tree')!);
  };
  const text=await copy();
  expect(text).toContain('[T was_2]');
  expect(text).toContain('[V t_2 ->9]');
  expect(text).not.toContain('T_2<-');
  for(const format of ['SVG','JSON','PDF','PNG','JPEG','WebP','LaTeX']) {
    const file=await downloadFormat(page,format);
    const bytes=await readFile(await file.path());
    expect(bytes.length).toBeGreaterThan(500);
    await file.saveAs(info.outputPath(file.suggestedFilename()));
    if(format==='SVG') {
      expect(bytes.toString()).toContain(route.path);
      expect(bytes.toString()).not.toContain('T·2');
    }
    if(format==='JSON') {
      const saved=JSON.parse(bytes.toString());
      expect(saved.nodes).toContainEqual(expect.objectContaining({label:'was₂',children:[]}));
      expect(saved.nodes).not.toContainEqual(expect.objectContaining({label:'T₂'}));
      expect(saved.analysis.display.style.numbering).toBe(true);
    }
    if(format==='LaTeX') {
      expect(bytes.toString()).toMatch(/was\{\\color\[HTML\]\{\w+\}\\LFtext\{2082\}\{\\textsubscript\{2\}\}\}/u);
      expect(bytes.toString()).toMatch(/T\{\\color\[HTML\]\{\w+\}\\textsubscript\{4\}/u);
      expect(bytes.toString()).not.toMatch(/T\{\\color\[HTML\]\{\w+\}(?:\\LFtext\{2082\}\{)?\\textsubscript\{2\}/u);
    }
  }
  await source(page,text);
  await expect(page.locator('#tree-source')).toHaveValue(text);
  expect((await endpoint()).error).toBeLessThan(2);
  expect(await copy()).toBe(text);
});

test('a complex question keeps its branches, triangles and movement tracks in each alignment and download',async({page},info)=>{
  test.setTimeout(90000);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:8787/library/trees');
  await source(page,'To whom did the young scientist send the report that the committee requested?');
  const graph=board(page);
  await expect(graph).toContainText('requested');
  await page.locator('.tree-style-trigger').click();
  const style=page.locator('.tree-style');
  for(const name of ['移位箭头','多词短语三角形','节点着色','同名节点自动编号'])
    await style.getByRole('checkbox',{name}).check();
  await page.locator('.tree-form .setting-trigger').click();
  await page.locator('[role=option][data-value=xbar]').click();
  await page.locator('.theory-trigger').click();
  const panel=page.locator('.theory-panel');
  await panel.getByRole('button',{name:/^预设/}).click();
  await page.locator('[role=option][data-value=gb]').click();
  await panel.getByRole('button',{name:'应用到当前树'}).click();
  await expect(panel).not.toBeVisible();
  const shapes=new Set<string>();
  for(const align of ['top','leaves','bottom']) {
    await style.locator('.setting-trigger').first().click();
    await page.locator('[role=option][data-value="'+align+'"]').click();
    await expect(graph.locator('.tree-triangle').first()).toBeAttached();
    await expect(graph.locator('.tree-movement-line').nth(2)).toBeAttached();
    const {width,height,paths,lines,samples}=await graph.locator('svg').evaluate((svg:SVGSVGElement)=>{
      const paths=[...svg.querySelectorAll('path')].map(p=>p.getAttribute('d')!);
      const lines=[...svg.querySelectorAll('line')].map(l=>['x1','y1','x2','y2'].map(key=>Number(l.getAttribute(key))));
      const samples=[...svg.querySelectorAll<SVGGeometryElement>('path,line')].flatMap(el=>
        [.25,.5,.75].map(t=>{
          const p=el.getPointAtLength(t*el.getTotalLength());
          return [p.x,p.y];
        }));
      return {width:svg.viewBox.baseVal.width,height:svg.viewBox.baseVal.height,paths,lines,samples};
    });
    const bottom=await graph.evaluate(root=>{
      const nodes=[...root.querySelectorAll<HTMLElement>('.tree-node')];
      const paths=[...root.querySelectorAll<SVGPathElement>('.tree-movement-line')];
      return {
        nodes:Math.max(...nodes.map(n=>n.offsetTop+n.offsetHeight)),
        arrows:Math.max(...paths.map(path=>{const box=path.getBBox();return box.y+box.height;})),
      };
    });
    expect(height).toBeCloseTo(Math.max(bottom.nodes,bottom.arrows)+20,0);
    if(align!=='top') expect(bottom.arrows).toBeGreaterThan(bottom.nodes);
    shapes.add(JSON.stringify(lines));
    await graph.screenshot({path:info.outputPath(align+'-preview.png')});
    for(const format of ['SVG','PDF','LaTeX','JSON','PNG','JPEG','WebP']) {
      const file=await downloadFormat(page,format);
      await file.saveAs(info.outputPath(align+'.'+file.suggestedFilename().split('.').at(-1)));
      const bytes=await readFile(await file.path());
      if(format==='SVG') {
        const xml=bytes.toString();
        for(const d of paths) expect(xml).toContain('d="'+d+'"');
        for(const [x,y,u,v] of lines) expect(xml).toContain('x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'"');
      } else if(format==='PDF') {
        const pdf=bytes.toString('latin1');
        for(const [x,y,u,v] of lines) expect(pdf).toContain(x+' '+(height-y)+' m\n'+u+' '+(height-v)+' l');
        for(const d of paths) for(const [,x,y] of d.matchAll(/M ([\d.]+) ([\d.]+)/g))
          expect(pdf).toContain(x+' '+Math.round((height-Number(y))*100)/100+' m');
      } else if(format==='LaTeX') {
        const tex=bytes.toString();
        const point=(x:number,y:number)=>'('+Number((x*.7).toFixed(3))+','+Number((y*.7).toFixed(3))+')';
        for(const [x,y,u,v] of lines) expect(tex).toContain(point(x,y)+' -- '+point(u,v));
        for(const d of paths) if(!d.includes('Z')) for(const [,x,y] of d.matchAll(/M ([\d.]+) ([\d.]+)/g))
          expect(tex).toContain(point(Number(x),Number(y)));
      } else if(format==='JSON') {
        expect(JSON.parse(bytes.toString()).analysis.display.style.align).toBe(align);
      } else {
        const missing=await page.evaluate(async({url,width,height,samples})=>{
          const image=new Image();
          image.src=url;
          await image.decode();
          const canvas=document.createElement('canvas');
          canvas.width=image.width;
          canvas.height=image.height;
          const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
          ctx.drawImage(image,0,0);
          return samples.filter(([x,y])=>{
            const pixels=ctx.getImageData(Math.floor(x*image.width/width)-1,Math.floor(y*image.height/height)-1,3,3).data;
            for(let i=0;i<pixels.length;i+=4) if(pixels[i+3]>50 && Math.min(pixels[i],pixels[i+1],pixels[i+2])<240) return false;
            return true;
          });
        },{url:'data:image/'+format.toLowerCase()+';base64,'+bytes.toString('base64'),width,height,samples});
        expect(missing,align+' '+format).toEqual([]);
      }
    }
  }
  expect(shapes.size).toBe(3);
});

test('bracket notation renders scripts and routes by one-based leaf order',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
  await page.setViewportSize({width:1360,height:980});
  await page.goto('/library/trees');
  await page.locator('.tree-style-trigger').click();
  await toggle(page).check();
  const panel=page.locator('.tree-style');
  await panel.getByRole('checkbox',{name:'多词短语三角形'}).check();
  const example='[S [NP_i Kim] [VP [V^0 saw] [NP the book ->1]]]';
  const graph=board(page);
  for (const [marker,from,to,tips] of [['->1','the book','Kim',1],['<-1','Kim','the book',1],['<>2','the book','saw',2]] as const) {
    await source(page,example.replace('->1',marker));
    await expect(graph.getByRole('treeitem',{name:'the book',exact:true})).toHaveCount(1);
    await expect(graph.locator('sub')).toHaveText('i');
    await expect(graph.locator('sup')).toHaveText('0');
    await expect(graph).not.toContainText(marker);
    const geometry = await graph.evaluate((root,[from,to])=>{
      const box = (name:string)=>root.querySelector<HTMLElement>('[aria-label="'+name+'"]')!;
      const edgeDistance = (name:string, {x,y}:DOMPoint)=>{
        const el=box(name);
        return Math.abs(Math.max(el.offsetLeft-x,x-el.offsetLeft-el.offsetWidth,el.offsetTop-y,y-el.offsetTop-el.offsetHeight));
      };
      const path = root.querySelector<SVGPathElement>('.tree-movement-line')!;
      const base = root.querySelector<SVGPathElement>('.tree-triangle')!.getBBox();
      const offset = (tag:string)=>{
        const el = root.querySelector(tag)!;
        const rect = el.getBoundingClientRect(), parent = el.parentElement!.getBoundingClientRect();
        return rect.top+rect.height/2-parent.top-parent.height/2;
      };
      return {
        start:edgeDistance(from,path.getPointAtLength(0)),
        end:edgeDistance(to,path.getPointAtLength(path.getTotalLength())),
        tips:root.querySelector('.tree-movement-tip')!.getAttribute('d')!.match(/M /g)!.length,
        topGap:base.y-box('NP').offsetTop-box('NP').offsetHeight,
        bottomGap:box('the book').offsetTop-base.y-base.height, sub:offset('sub'),sup:offset('sup'),
      };
    },[from,to]);
    expect(geometry.start).toBeLessThan(1);
    expect(geometry.end).toBeLessThan(1);
    expect(geometry.tips).toBe(tips);
    expect(geometry.topGap).toBe(7);
    expect(geometry.bottomGap).toBe(7);
    expect(geometry.sub).toBeGreaterThan(1);
    expect(geometry.sup).toBeLessThan(-1);
    if (marker==='->1') {
      await graph.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      await graph.screenshot({path:info.outputPath('notation.png')});
    }
  }
  await toggle(page).uncheck();
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(0);
  await expect(graph.locator('sub')).toHaveText('i');
});

test('remembers the last arrow switch independently of saved trees, clears, reloads and regeneration',async({page})=>{
  await page.goto('/library/trees');
  await expect(page.locator('.structure-mode input[type=checkbox]')).toHaveCount(0);
  await page.locator('.tree-style-trigger').click();
  await expect(page.locator('#tree-style').getByRole('checkbox',{name:'移位箭头'})).toBeEnabled();
  await toggle(page).check();
  await page.locator('.tree-clear').click();
  await expect(toggle(page)).toHaveCount(0);
  await idle(page);
  await page.reload();
  await page.locator('.tree-style-trigger').click();
  // A cleared draft reopens on the example, which has a visible trace.
  await expect(board(page)).toContainText('who');
  await expect(toggle(page)).toBeChecked();
  await source(page,'I asked what she bought');
  await expect(toggle(page)).toBeChecked();
  await expect(board(page).locator('.tree-movement-tip')).toHaveCount(1);
  await source(page,'[S who₁ [VP saw t₁]]');
  await expect(board(page)).toContainText('saw');
  await expect(board(page).locator('.tree-movement-tip')).toHaveCount(1);
  await page.locator('.tree-save-actions').getByRole('button',{name:'保存'}).click();
  await page.getByRole('dialog').getByRole('textbox').fill('arrow-on');
  await page.getByRole('dialog').getByRole('button',{name:'保存'}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await toggle(page).uncheck();
  await idle(page);
  await page.goto('/library/trees?q=arrow-on');
  await page.locator('.tree-style-trigger').click();
  await expect(toggle(page)).toBeChecked();
  await source(page,'[S what₁ [VP heard t₁]]');
  await expect(board(page)).toContainText('heard');
  await expect(toggle(page)).not.toBeChecked();
  await expect(board(page).locator('.tree-movement-tip')).toHaveCount(0);
});

test('style memory survives clears, reload, older saved trees and an explicit reset',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/library/trees');
  const openStyle=()=>page.locator('.tree-style-trigger').click();
  const panel=page.locator('.tree-style'),graph=board(page);
  const choice=(index:number)=>panel.locator('.setting-trigger').nth(index);
  const pick=async(index:number,value:string)=>{
    await choice(index).click();
    await panel.locator('[role=option][data-value="'+value+'"]').click();
  };
  const option=(key:string)=>panel.locator('[data-option='+key+'] input');
  const slider=panel.getByRole('slider');
  const reset=panel.locator('.tree-style-reset');
  const checkStyle=async(size:string)=>{
    await expect(choice(0)).toHaveAttribute('data-value','bottom');
    await expect(choice(1)).toHaveAttribute('data-value','monospace');
    await expect(choice(2)).toHaveAttribute('data-value',size);
    await expect(slider).toHaveValue('150');
    await expect(option('color')).toBeChecked();
    await expect(option('numbering')).toBeChecked();
    await expect(option('terminals')).not.toBeChecked();
    await expect(option('triangles')).toBeChecked();
  };
  await openStyle();
  await pick(2,'18');
  await page.locator('.tree-save-actions').getByRole('button',{name:'保存'}).click();
  await page.getByRole('dialog').getByRole('textbox').fill('saved-style');
  await page.getByRole('dialog').getByRole('button',{name:'保存'}).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await pick(0,'bottom');await pick(1,'monospace');await pick(2,'20');
  await slider.press('End');
  await option('arrows').check();
  await option('color').check();await option('numbering').check();await option('terminals').uncheck();
  await source(page,'[S [NP Kim] [VP [V found] [NP the book]]]');
  await option('phrases').check();await option('triangles').check();
  await option('highlight').uncheck();await option('live').check();
  await page.locator('.tree-clear').click();
  await idle(page);await page.reload();await openStyle();
  await expect(graph).toContainText('who');
  await checkStyle('20');
  await expect(graph.locator('.tree-triangle').first()).toBeVisible();
  await page.goto('/library/trees?q=saved-style');await openStyle();
  await expect(choice(2)).toHaveAttribute('data-value','18');
  await expect(slider).toHaveValue('100');
  await expect(option('color')).not.toBeChecked();
  await pick(2,'24');
  await page.locator('#tree-source').fill('[S [NP Sam] [VP [V found] [NP the key]]]');
  await expect(graph.getByRole('treeitem',{name:'the key',exact:true})).toBeVisible();
  await checkStyle('24');
  await expect(option('highlight')).not.toBeChecked();
  await expect(option('live')).toBeChecked();
  await expect(option('phrases')).toBeChecked();
  await source(page,'The man who caught the ball is my uncle');
  await expect(graph).toContainText('who');
  await checkStyle('24');
  await expect(option('arrows')).toBeChecked();
  await idle(page);
  await page.goto('/library/trees?q=saved-style');await openStyle();
  await expect(choice(2)).toHaveAttribute('data-value','18');
  await reset.click();
  await expect(reset).toHaveCount(0);
  await idle(page);await page.reload();await openStyle();
  // Reloading this URL explicitly reopens the original named snapshot.
  await expect(choice(2)).toHaveAttribute('data-value','18');
  await page.locator('.tree-clear').click();
  await expect(choice(2)).toHaveAttribute('data-value','16');
  await idle(page);await page.goto('/library/trees');await openStyle();
  await expect(reset).toHaveCount(0);
  await expect(choice(2)).toHaveAttribute('data-value','16');
  await expect(slider).toHaveValue('100');
  await expect(option('arrows')).toBeChecked();
  await source(page,'[S [NP Sam] [VP [V saw] [NP the book]]]');
  await expect(graph.getByRole('treeitem',{name:'book',exact:true})).toBeVisible();
  await expect(option('highlight')).toBeChecked();
  await expect(option('live')).not.toBeChecked();
  await expect(reset).toHaveCount(0);
});

test('style controls, bracket highlighting, live redraw and directional arrows share one layout',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
    writeText:async(text:string)=>{sessionStorage.setItem('tree',text);},
  }}));
  await page.goto('/library/trees');
  await page.locator('.tree-style-trigger').click();
  await toggle(page).check();
  const panel = page.locator('.tree-style');
  for(const name of ['节点着色','同名节点自动编号','连续词合为短语','多词短语三角形'])
    await panel.getByRole('checkbox',{name}).check();
  for(const [index,value] of ['bottom','monospace','20'].entries()) {
    await panel.locator('.setting-trigger').nth(index).click();
    await page.locator('[role=option][data-value="'+value+'"]').click();
  }
  await panel.getByRole('slider').press('End');
  const input = page.locator('#tree-source');
  await input.fill('[S');
  await panel.getByRole('checkbox',{name:'实时绘制括号树'}).check();
  const previous = await board(page).textContent();
  await input.fill('[S [NP "bracket ]"] [VP testing');
  await expect(page.getByText('未配对的括号 · 2')).toBeVisible();
  expect(await board(page).textContent()).toBe(previous);
  await input.fill(sample);
  await expect(board(page)).toContainText('the book');
  await expect(page.getByText('未配对的括号 · 2')).toHaveCount(0);
  await input.evaluate((el:HTMLTextAreaElement)=>el.setSelectionRange(8,8));
  await expect(page.locator('.tree-highlight-layer mark')).toHaveText('[NP 哪本 书]');
  await input.evaluate((el:HTMLTextAreaElement)=>el.setSelectionRange(7,9));
  await expect(page.locator('.tree-highlight-layer')).toHaveCount(0);
  await input.evaluate((el:HTMLTextAreaElement)=>el.setSelectionRange(8,8));
  await expect(page.locator('.tree-highlight-layer mark')).toHaveText('[NP 哪本 书]');
  await expect(board(page).locator('.tree-triangle')).toHaveCount(2);
  await expect(board(page).locator('sub')).toHaveText(['1','2','i']);
  await expect(board(page).locator('sup')).toHaveText('0');
  await expect(board(page).locator('.tree-movement-line')).toHaveCount(2);
  expect(await board(page).locator('.tree-movement-tip').evaluateAll(paths=>paths.reduce((n,path)=>n+(path.getAttribute('d')!.match(/M /g)?.length??0),0))).toBe(3);
  await expect(board(page).locator('[data-tone=word]').first()).toHaveCSS('font-size','20px');
  await expect(board(page).locator('[data-tone=word]').first()).toHaveCSS('font-family','monospace');
  await page.evaluate(()=>scrollTo(0,0));
  await page.screenshot({path:info.outputPath('style.png'),fullPage:true});
  await expect(panel.getByRole('button',{name:/^(复制图片|PNG|SVG)$/})).toHaveCount(0);
  for (const format of ['PNG','SVG'] as const) {
    const file=await downloadFormat(page,format);
    await file.saveAs(info.outputPath('styled.'+format.toLowerCase()));
    if (format === 'SVG') {
      const svg = await readFile(await file.path(),'utf8');
      expect(svg).toContain('font-family="monospace"');
      expect(svg).toContain('#823899');
      expect(svg).not.toContain('&lt;&gt;1');
    }
  }
  await panel.getByRole('checkbox',{name:'末端连线'}).uncheck();
  await expect(board(page).locator('line')).toHaveCount(7);
  await idle(page);
  await page.reload();
  await expect(board(page).locator('.tree-triangle')).toHaveCount(2);
  await expect(board(page).locator('.tree-movement-line')).toHaveCount(2);
  for(const format of ['PDF','LaTeX','JSON']) {
    await page.locator('.tree-save-actions button').last().click();
    const dialog = page.locator('.backup-export-dialog');
    await dialog.locator('.tree-format-suffix').click();
    await dialog.getByRole('option',{name:format,exact:true}).click();
    const [file] = await Promise.all([page.waitForEvent('download'),dialog.locator('button.primary').click()]);
    await file.saveAs(info.outputPath('styled.'+ (format==='LaTeX' ? 'tex' : format.toLowerCase())));
    const content = await readFile(await file.path(),'latin1');
    if (format==='PDF') expect(content.match(/\nh\nf\n0 0 0 RG/g)).toHaveLength(3);
    if (format==='LaTeX') {
      // Count the two ends independently, whether the line is split or continuous.
      expect(content.match(/\\draw\[<-/g)).toHaveLength(1);
      expect(content.match(/\\draw\[<?->,/g)).toHaveLength(2);
    }
    if (format==='JSON') expect(JSON.parse(content).analysis.display.style).toMatchObject({align:'bottom',font:'monospace',size:20,spacing:150});
  }
  await source(page,'[TP [NP Kim] [VP left]]');
  await expect(board(page)).toContainText('left');
  await page.getByRole('button',{name:'复制文本',exact:true}).click();
  expect(await page.evaluate(()=>sessionStorage.getItem('tree'))).toBe('[TP [NP Kim] [VP left]]');
  await page.locator('.tree-style-trigger').click();
  await panel.getByRole('button',{name:'恢复默认',exact:true}).press('Enter');
  await expect(panel.getByRole('slider')).toHaveValue('100');
  await expect(panel.getByRole('checkbox',{name:'节点着色'})).not.toBeChecked();
  await expect(panel.getByRole('checkbox',{name:'末端连线'})).toBeChecked();
  await expect(toggle(page)).toHaveCount(0);
});

test('style options follow the visible tree and the current input without discarding preferences',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
  await page.goto('http://127.0.0.1:8787/library/trees');
  await page.locator('.tree-style-trigger').click();
  const panel=page.locator('.tree-style'), graph=board(page), input=page.locator('#tree-source');
  const option=(name:string)=>panel.getByRole('checkbox',{name,exact:true});
  const options=async (...labels:string[])=>expect(panel.locator('.theory-check')).toHaveText(labels);
  await options('移位箭头','节点着色','同名节点自动编号','多词短语三角形','末端连线','连续词合为短语');
  await toggle(page).check();
  await option('同名节点自动编号').check();
  await panel.screenshot({path:info.outputPath('automatic-options.png')});
  await source(page,'[S [NP Kim] [VP slept]]');
  await options('节点着色','末端连线','高亮当前括号','实时绘制括号树');
  await input.fill('Kim slept.');
  await options('节点着色','末端连线');
  await input.fill('(S (NP');
  await options('节点着色','末端连线','高亮当前括号','实时绘制括号树');
  await expect(graph).toContainText('slept');
  await source(page,'[S [NP Kim] [VP [V saw] [NP Jo ->1]]]');
  await expect(toggle(page)).toBeChecked();
  await expect(option('同名节点自动编号')).toBeChecked();
  await expect(graph.locator('.tree-movement-tip')).toHaveCount(1);
  await expect(graph.locator('sub')).toHaveText(['1','2']);
  await source(page,'[NP the book]');
  await options('节点着色','末端连线','高亮当前括号','实时绘制括号树','连续词合为短语');
  await option('连续词合为短语').check();
  await expect(graph.getByRole('treeitem',{name:'the book',exact:true})).toHaveCount(1);
  await option('多词短语三角形').check();
  await options('节点着色','多词短语三角形','高亮当前括号','实时绘制括号树','连续词合为短语');
  await expect(graph.locator('.tree-triangle')).toHaveCount(1);
  await option('连续词合为短语').uncheck();
  await expect(graph.getByRole('treeitem',{name:'book',exact:true})).toHaveCount(1);
  await expect(option('末端连线')).toBeChecked();
  await expect(option('多词短语三角形')).toHaveCount(0);
  await page.getByRole('button',{name:'撤销',exact:true}).click();
  await expect(option('多词短语三角形')).toBeChecked();
  await expect(graph.locator('.tree-triangle')).toHaveCount(1);
  await graph.getByRole('treeitem',{name:'the book',exact:true}).click();
  await page.locator('#tree-label').fill('my edits');
  await expect(option('连续词合为短语')).toHaveCount(0);
  await panel.locator('.tree-style-reset').click();
  await expect(graph).toContainText('my edits');
  await page.locator('.tree-clear').click();
  await options('节点着色');
});

for(const width of [390,1280]) test('style checks fade, reflow and reverse from the visible position at '+width,async({page})=>{
  await page.setViewportSize({width,height:900});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/library/trees');
  await page.locator('.tree-style-trigger').click();
  await expect(page.locator('#tree-style')).toHaveCSS('opacity','1');
  const input=page.locator('#tree-source');
  await input.focus();
  const sample=(value:string,ms:number)=>input.evaluate(async (field:HTMLTextAreaElement,{value,ms})=>{
    const panel=document.querySelector<HTMLElement>('.tree-style')!;
    const read=()=>{
      const rect=panel.getBoundingClientRect();
      const pos=panel.querySelector('[data-option=phrases]')!.getBoundingClientRect();
      const live=panel.querySelector('[data-option=live]');
      return {height:rect.height,x:pos.left-rect.left,y:pos.top-rect.top,
        opacity:live ? Number(getComputedStyle(live).opacity) : 0,exiting:!!live?.closest('[inert]')};
    };
    const before=read();
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(field,value);
    field.dispatchEvent(new InputEvent('input',{bubbles:true}));
    await Promise.resolve();
    const motions=()=>panel.getAnimations({subtree:true}).filter(a=>!(a instanceof CSSTransition));
    const seek=(time:number)=>{
      for(const motion of motions()){ motion.pause(); motion.currentTime=time; }
      return read();
    };
    return {before,start:seek(0),during:seek(ms),count:motions().length};
  },{value,ms});
  const axis=width===390?'y':'x';
  const enter=await sample('[S',165);
  expect(enter.start[axis]).toBeCloseTo(enter.before[axis],1);
  expect(enter.start.height).toBeCloseTo(enter.before.height,1);
  expect(enter.during[axis]).toBeGreaterThan(enter.start[axis]);
  if(width===390) expect(enter.during.height).toBeGreaterThan(enter.start.height);
  expect(enter.during.opacity).toBeGreaterThan(0);
  expect(enter.during.opacity).toBeLessThan(1);
  const leave=await sample('Kim',68);
  expect(leave.during.exiting).toBe(true);
  expect(leave.during.opacity).toBeLessThan(enter.during.opacity);
  expect(leave.during[axis]).toBeLessThan(enter.during[axis]);
  await expect(page.getByRole('checkbox',{name:'实时绘制括号树'})).toHaveCount(0);
  const reverse=await sample('[S',100);
  for(const key of [axis,'height','opacity'] as const) {
    expect(leave.start[key]).toBeCloseTo(enter.during[key],1);
    expect(reverse.start[key]).toBeCloseTo(leave.during[key],1);
  }
  await expect(input).toBeFocused();
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('.tree-style-exits label')).toHaveCount(0);
  const instant=await sample('Kim',60);
  expect(instant.count).toBe(0);
  expect(instant.start).toEqual(enter.before);
});

for (const width of [390,1280]) test('style reset tracks changed values and reverses without moving the slider at '+width,async({page})=>{
  await page.setViewportSize({width,height:850});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/library/trees');
  await page.locator('.tree-style-trigger').click();
  const panel=page.locator('#tree-style'), reset=panel.getByRole('button',{name:'恢复默认',exact:true});
  await expect(panel).toHaveCSS('opacity','1');
  await expect(reset).toHaveCount(0);
  await toggle(page).check();
  await expect(reset).toHaveCount(0);
  const color=panel.getByRole('checkbox',{name:'节点着色'});
  const result=await color.evaluate(async (input:HTMLInputElement)=>{
    const root=input.closest('.tree-style')!;
    const slot=root.querySelector<HTMLElement>('.tree-reset-slot')!;
    const align=root.querySelector<HTMLElement>('.setting')!;
    const read=()=>{
      const slider=root.querySelector('.tree-spacing input')!.getBoundingClientRect();
      return {opacity:Number(getComputedStyle(slot).opacity),inert:slot.inert,
        indent:parseFloat(getComputedStyle(align).paddingInlineEnd),height:root.clientHeight,
        track:[slider.x,slider.y,slider.width]};
    };
    const start=read();
    input.click();
    await new Promise(requestAnimationFrame);
    for(const el of [slot,align]) for(const animation of el.getAnimations()){
      animation.pause();
      animation.currentTime=Number(animation.effect!.getTiming().duration)*.35;
    }
    const middle=read();
    input.click();
    await new Promise(requestAnimationFrame);
    return {start,middle,reverse:read()};
  });
  expect(result.start.opacity).toBe(0);
  expect(result.middle.opacity).toBeGreaterThan(0);
  expect(result.middle.opacity).toBeLessThan(1);
  expect(result.reverse.inert).toBe(true);
  expect(result.reverse.opacity).toBeGreaterThan(0);
  if(width===390) {
    expect(result.middle.indent).toBeGreaterThan(0);
    expect(result.middle.indent).toBeLessThan(56);
  }
  for(const sample of [result.middle,result.reverse]) {
    expect(sample.track).toEqual(result.start.track);
    expect(sample.height).toEqual(result.start.height);
  }
  await expect(panel.locator('.tree-style-reset')).toHaveCount(0);
  await color.check();
  const slider=panel.getByRole('slider');
  await slider.press('ArrowRight');
  await color.uncheck();
  await expect(reset).toBeVisible();
  await slider.press('ArrowLeft');
  await expect(reset).toHaveCount(0);
  await color.check();
  await reset.press('Enter');
  await expect(reset).toHaveCount(0);
  await expect(panel.locator('.setting-trigger').first()).toBeFocused();
  await expect(toggle(page)).toBeChecked();
});

test('style panel reverses smoothly and keeps its pickers, checks and reset accessible',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/library/trees');
  const trigger=page.locator('.tree-style-trigger'), panel=page.locator('#tree-style');
  await trigger.click();
  await expect(panel).toHaveCSS('opacity','1');
  const reversal=await trigger.evaluate(async (button:HTMLButtonElement)=>{
    const panel=document.getElementById('tree-style')!;
    const height=()=>panel.getBoundingClientRect().height;
    const open=height();
    button.click();
    await Promise.resolve();
    for(const transition of panel.getAnimations()){
      transition.pause();
      transition.currentTime=Number(transition.effect!.getComputedTiming().duration)*.35;
    }
    const middle=height(), inert=panel.inert;
    button.click();
    await Promise.resolve();
    return {open,middle,inert,reopened:height()};
  });
  expect(reversal.inert).toBe(true);
  expect(reversal.middle).toBeGreaterThan(0);
  expect(reversal.middle).toBeLessThan(reversal.open);
  expect(reversal.reopened).toBeCloseTo(reversal.middle,0);
  await expect(panel).toHaveCSS('opacity','1');
  const size=panel.locator('.setting-trigger').last();
  await size.click();
  await panel.getByRole('option',{name:'20',exact:true}).click();
  await expect(size).toHaveAttribute('data-value','20');
  const check=panel.getByRole('checkbox',{name:'节点着色'});
  await check.check();
  await expect.poll(()=>check.evaluate(el=>getComputedStyle(el,'::before').opacity)).toBe('1');
  const reset=panel.locator('.tree-style-reset');
  await reset.hover();
  await page.mouse.down();
  await expect(reset.locator('svg')).not.toHaveCSS('transform','none');
  await page.mouse.up();
  await expect(check).not.toBeChecked();
  await expect(size).toHaveAttribute('data-value','16');
  await page.mouse.move(0,0);
  await panel.locator('.tree-style').screenshot({path:info.outputPath('panel.png'),animations:'disabled'});
  await trigger.press('Enter');
  await expect(panel).toHaveCSS('transition-duration','0s');
  await expect(panel).toHaveCSS('height','0px');
  await page.emulateMedia({reducedMotion:'reduce'});
  await trigger.click();
  await expect(panel).toHaveCSS('transition-duration','0s');
  await expect(reset).toHaveCount(0);
  await check.check();
  await expect(panel.locator('.tree-reset-slot')).toHaveCSS('transition-duration','0s');
  await expect(reset.locator('svg')).toHaveCSS('transition-duration','0s');
  await expect(check).toHaveCSS('transition-duration','0s');
  await reset.click();
  await expect(reset).toHaveCount(0);
});

test('layer spacing uses the companion slider with a nonzero lower bound',async({page})=>{
  await page.goto('/library/trees');
  await page.locator('.tree-style-trigger').click();
  const slider=page.locator('.tree-spacing input');
  const checkValue=async (value:number)=>{
    await expect(slider).toHaveValue(String(value));
    await expect(slider).toHaveAttribute('aria-valuetext',value+'%');
    await expect(page.locator('.tree-spacing bdi')).toHaveText(value+'%');
    expect(await slider.evaluate(el=>Number(getComputedStyle(el).getPropertyValue('--range-fraction')))).toBeCloseTo((value-75)/75);
  };
  await checkValue(100);
  const appearance=(el:Element)=>{
    const css=getComputedStyle(el);
    return [css.appearance,css.height,css.touchAction,css.getPropertyValue('--rail'),css.getPropertyValue('--grip-shadow')];
  };
  const treeRange=await slider.evaluate(appearance);
  expect(treeRange.slice(0,3)).toEqual(['none','44px','pan-y']);
  await slider.hover();
  await expect(slider).toHaveCSS('--halo','4px');
  const box=(await slider.boundingBox())!;
  await page.mouse.down();
  await expect(slider).toHaveCSS('--halo','6px');
  await page.mouse.move(box.x+box.width-1,box.y+box.height/2,{steps:5});
  await checkValue(150);
  await page.mouse.up();
  await slider.press('Home');
  await checkValue(75);
  await slider.press('ArrowRight');
  await checkValue(76);
  await page.locator('.tree-style-reset').click();
  await checkValue(100);
  await idle(page);
  await page.goto('/settings/growth');
  await page.locator('.growth-studio [data-tab="appearance"]').click();
  expect(await page.locator('.growth-field input').last().evaluate(appearance)).toEqual(treeRange);
});

test('all localized tree styles fit a phone with both text directions',async({browser},info)=>{
  test.setTimeout(90000);
  for(const [locale,pack] of Object.entries(languagePacks)) {
    const page=await browser.newPage({locale,hasTouch:true,viewport:{width:320,height:780},colorScheme:'dark',reducedMotion:'reduce'});
    try {
      await page.goto('/library/trees');
      await page.getByRole('button',{name:pack.treeDiagram.appearance.title,exact:true}).tap();
      const panel=page.locator('.tree-style');
      const reset=panel.getByRole('button',{name:pack.structure.reset,exact:true});
      await expect(reset).toHaveCount(0);
      const height=await panel.evaluate(el=>el.clientHeight);
      await panel.getByRole('checkbox',{name:pack.treeDiagram.appearance.color,exact:true}).tap();
      await expect(reset).toHaveAttribute('title',pack.structure.reset);
      await expect(reset).toHaveText('');
      await expect(reset.locator('svg[aria-hidden=true]')).toBeVisible();
      const box=await reset.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
      const align=(await panel.locator('.setting-trigger').first().boundingBox())!;
      expect(align.x+align.width<=box!.x || box!.x+box!.width<=align.x,locale).toBe(true);
      expect(await panel.evaluate(el=>el.clientHeight),locale).toBe(height);
      await reset.tap();
      await expect(reset).toHaveCount(0);
      const checks = panel.getByRole('checkbox');
      await expect(checks).toHaveCount(6);
      await expect(panel.getByRole('checkbox',{name:pack.treeDiagram.appearance.highlight})).toHaveCount(0);
      await expect(panel.getByRole('checkbox',{name:pack.treeDiagram.appearance.live})).toHaveCount(0);
      await expect(panel.locator('p, .muted')).toHaveCount(0);
      await expect(checks.nth(0)).toHaveAccessibleName(pack.treeDiagram.movementArrows);
      await expect(checks.nth(1)).toHaveAccessibleName(pack.treeDiagram.appearance.color);
      const slider=panel.getByRole('slider',{name:pack.treeDiagram.appearance.spacing});
      await expect(slider).toHaveCSS('--direction',locale==='ar'?'to left':'to right');
      if (locale==='ar' || locale==='zh-Hans') {
        const bounds=(await slider.boundingBox())!;
        await slider.tap({position:{x:2,y:bounds.height/2}});
        await expect(slider).toHaveValue(locale==='ar'?'150':'75');
        await reset.tap();
        await expect(slider).toHaveValue('100');
      }
      const styles = await checks.evaluateAll(items=>items.slice(0,2).map(input=>{
        const css = getComputedStyle(input), label = getComputedStyle(input.parentElement!);
        return [css.width,css.height,css.appearance,css.accentColor,label.font,label.gap,label.minHeight];
      }));
      expect(styles[0],locale).toEqual(styles[1]);
      await source(page,'[S [NP Kim] [VP [V read] [NP "the book" ->1] [PP near here]]]');
      await expect(checks).toHaveCount(8);
      expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth+1),locale).toBe(true);
      if (['ar','zh-Hans','de'].includes(locale)) await panel.screenshot({path:info.outputPath(locale+'.png')});
    } finally {await page.close();}
  }
});

test('supports bracket links and keeps ordinary non-bracket URLs out of the parser',async({page})=>{
  await page.goto('/library/trees?'+encodeURIComponent('[S [NP A small word] [VP spoke ->1]]'));
  await expect(board(page).getByRole('treeitem',{name:'A small word',exact:true})).toHaveCount(1);
  await page.locator('.tree-style-trigger').click();
  await toggle(page).check();
  await expect(board(page).locator('.tree-movement-tip')).toHaveCount(1);
  const phrases=page.getByRole('checkbox',{name:'连续词合为短语'});
  await expect(phrases).toBeChecked();
  await phrases.uncheck();
  await expect(board(page).getByRole('treeitem',{name:'small',exact:true})).toHaveCount(1);
  await expect(board(page).locator('.tree-movement-tip')).toHaveCount(1);
});

test('branch labels and dependency arcs stay distinct at fit and zoom, in comparisons and in SVG',async({page},info)=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('http://127.0.0.1:8787/library/trees');
  const graph=board(page);
  const checks=[
    ['fork','[S [NP@nsubj Jo] [VP@predicate reads] [NP@obj novels] [PP@obl:location here] [AdvP@advmod often]]',5],
    ['shared','1 She 6 nsubj\n2 might 6 aux\n3 not 6 advmod\n4 have 6 aux\n5 actually 6 advmod\n6 seen 0 root\n7 it 6 obj\n8 there 6 advmod\n9 yesterday 6 obl:unmarked\n10 . 6 punct',9],
    ['crossing','1 A 3 longer:relation\n2 B 4 other\n3 C 0 root\n4 D 1 test',3],
  ] as const;
  for(const [id,input,count] of checks) {
    await source(page,input);
    const labels=graph.locator('.tree-edge-label');
    await expect(labels).toHaveCount(count);
    const roles=await labels.allTextContents();
    const paths=graph.locator('path:not(.tree-arrow)');
    const strokes=await paths.evaluateAll(items=>items.map(item=>item.getAttribute('d')!));
    if(id==='crossing') expect(strokes.filter(d=>d.includes(' M '))).toHaveLength(1);
    for(const width of [1280,390]) {
      await page.setViewportSize({width,height:900});
      await page.emulateMedia({colorScheme:width===390?'dark':'light'});
      await page.locator('.tree-zoom-level').click();
      await graph.screenshot({path:info.outputPath(id+'-'+width+'.png')});
      await page.locator('.tree-zoom-actions button').nth(2).click();
      expect(await paths.evaluateAll(items=>items.map(item=>item.getAttribute('d')!))).toEqual(strokes);
      const geometry=await graph.evaluate(root=>{
        const boxes=[...root.querySelectorAll<SVGTextElement>('.tree-edge-label')].map(el=>el.getBBox());
        const arcs=[...root.querySelectorAll<SVGPathElement>('path:not(.tree-arrow)')];
        return {
          overlap:boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.x<b.x+b.width && b.x<a.x+a.width && a.y<b.y+b.height && b.y<a.y+a.height)),
          ports:new Set(arcs.flatMap(p=>[p.getPointAtLength(0).x,p.getPointAtLength(p.getTotalLength()).x])).size,
          vertical:arcs.every(p=>{
            const tip=p.getPointAtLength(p.getTotalLength()), shaft=p.getPointAtLength(p.getTotalLength()-6);
            return Math.abs(tip.x-shaft.x)<.1 && tip.y-shaft.y>5.9;
          }),
        };
      });
      expect(geometry).toEqual({overlap:false,ports:strokes.length*2,vertical:true});
    }
    await page.locator('.tree-zoom-level').click();
    const svg=await readFile(await (await downloadFormat(page,'SVG')).path(),'utf8');
    for(const d of strokes) expect(svg).toContain('d="'+d+'"');
    for(const label of roles) expect(svg).toContain('>'+label+'</text>');
    if(id==='fork') {
      await page.locator('.theory-trigger').click();
      await page.locator('.theory-comparison > button').click();
      const preview=page.locator('.theory-graph').first();
      for(const label of roles) await expect(preview).toContainText(label);
      await page.keyboard.press('Escape');
    }
  }
});
