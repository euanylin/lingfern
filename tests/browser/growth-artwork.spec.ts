import { expect, test, type Locator, type Page } from '@playwright/test';

async function choose(page:Page,index:number,value:string){
  const row=page.locator('.growth-choices .setting-trigger').nth(index);
  await row.click();
  await page.locator('.setting-menu[data-open=true] [data-value="'+value+'"]').click();
  await expect(row).toHaveAttribute('data-value',value);
}
async function pose(art:Locator){
  return art.evaluate(svg=>[...svg.querySelectorAll('[data-air],[data-swing],[data-piece],[data-pressure]')].map(el=>
    [el.getAttribute('transform'),el.getAttribute('opacity')].join(':')).join('|'));
}
async function still(art:Locator){
  const initial=await pose(art);
  await art.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  expect(await pose(art)).toBe(initial);
}

test('weather, surface and pendants stay on the visible companion clock',async({page})=>{
  await page.goto('/settings/growth');
  await page.locator('[data-work=long]').click();
  const drawing=page.locator('.growth-preview .growth-art');
  await page.locator('.growth-slider input').fill('1');
  await page.locator('[data-tab=appearance]').click();
  await choose(page,1,'bell');
  await choose(page,2,'drizzle');
  await choose(page,3,'pond');
  await expect(drawing).toHaveAttribute('data-motion','active');
  const moving=async(selector:string)=>{
    const layer=drawing.locator(selector).first();
    const transform=await layer.getAttribute('transform');
    await expect.poll(()=>layer.getAttribute('transform')).not.toBe(transform);
  };
  await Promise.all(['[data-air=rain]','[data-air=pond]','[data-wear] [data-swing]'].map(moving));
  await expect.poll(()=>drawing.locator('[data-air=ring]').evaluateAll(nodes=>nodes.some(n=>Number(n.getAttribute('opacity'))>.02))).toBe(true);
  await drawing.evaluate(svg=>svg.style.transform='translateY(200vh)');
  await expect(drawing).toHaveAttribute('data-motion','paused');
  await still(drawing);
  await drawing.evaluate(svg=>svg.style.removeProperty('transform'));
  await expect(drawing).toHaveAttribute('data-motion','active');
  await moving('[data-air=pond]');
  const idle=page.getByRole('checkbox',{name:'待机动态'});
  await idle.uncheck();
  await expect(drawing).toHaveAttribute('data-motion','paused');
  await still(drawing);
  const growth=await drawing.getAttribute('data-growth');
  await drawing.click();
  await expect(drawing).toHaveAttribute('data-action','tap');
  await expect(drawing).toHaveAttribute('data-action','idle');
  expect(await drawing.getAttribute('data-growth')).toBe(growth);
  await still(drawing);
  await idle.check();
  await moving('[data-air=rain]');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(drawing).toHaveAttribute('data-motion','reduced');
  await expect(drawing.locator('[data-air=drop]').first()).toHaveAttribute('opacity','0');
  await page.locator('.growth-slider input').fill('1.8');
  await expect(drawing.locator('[data-seasonal=water] > g').last()).toHaveAttribute('opacity','1');
  await page.locator('.growth-slider input').fill('0');
  await expect(drawing.locator('[data-seasonal=water]')).toHaveAttribute('display','none');
  await still(drawing);
  await page.emulateMedia({reducedMotion:'no-preference'});
  const intensity=page.getByRole('slider',{name:'动画强度'});
  await expect(intensity).toBeEnabled();
  await intensity.press('Home');
  await expect(intensity).toHaveValue('0');
  await expect(drawing).toHaveAttribute('data-motion','reduced');
  await still(drawing);
  // Even hidden drops must stay on their static frame when a slider
  // resamples the artwork with a different, previously saved idle time.
  const same=await drawing.evaluate(async svg=>{
    const {bindAtmosphere}=await import('/src/app/growth/atmosphere.ts' as string);
    const copy=svg.cloneNode(true) as SVGSVGElement;
    const draw=bindAtmosphere(copy);
    const clock={time:0,idle:40,tap:0,grow:Infinity,season:0,intensity:0};
    draw(clock);
    const before=copy.innerHTML;
    draw({...clock,idle:1187,tap:520});
    return before===copy.innerHTML;
  });
  expect(same).toBe(true);
});

test('pin previews follow the selected animal and seasons keep their anchors when seeking backwards',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:390,height:844});
  await page.goto('/settings/growth');
  const slider=page.locator('.growth-slider input');
  const drawing=page.locator('.growth-preview .growth-art');
  for(const [id,joint] of [['cat','head'],['pegasus','near'],['wyvern','wing-1']]){
    await page.locator('[data-tab=gallery]').click();
    await page.locator('[data-work="'+id+'"]').click();
    await page.locator('[data-tab=appearance]').click();
    await page.locator('.growth-choices .setting-trigger').nth(1).click();
    const menu=page.locator('.setting-menu[data-open=true]');
    await expect(menu.locator('[data-art="'+id+'"]')).toHaveCount(19);
    const bow=menu.locator('[data-value=bow]');
    await expect(bow.locator('[data-wear=bow]')).toHaveCount(1);
    await expect(bow.locator('[data-art]')).toHaveAttribute('data-motion','reduced');
    await bow.click();
    await expect(drawing.locator('[data-piece="'+joint+'"] > [data-wear=bow]')).toHaveCount(1);
    const seasonal=drawing.locator('[data-seasonal=sky]');
    await expect(drawing.locator('[data-subject] [data-seasonal]')).toHaveCount(0);
    const palette=()=>drawing.locator('[data-subject] path').evaluateAll(nodes=>nodes.map(n=>
      [n.getAttribute('fill'),n.getAttribute('stroke')]));
    const colors=await palette();
    for(const [value,index] of [['1.8',3],['1.4',1],['1.2',0]] as const){
      await slider.fill(value);
      await expect(seasonal.locator(':scope > g').nth(index)).toHaveAttribute('opacity','1');
      expect(await palette()).toEqual(colors);
    }
    await slider.fill('0');
    await expect(seasonal).toHaveAttribute('display','none');
  }
});


test('returning spring keeps the completed winter structure and the saved learning units',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/today');
  await page.evaluate(async()=>{
    const {db,sessions,attempts}=await import('/src/data/db.ts' as string);
    const {catalogue}=await import('/tests/fixtures/catalogue.ts' as string);
    const {questions}=await import('/src/shared/content.ts' as string);
    const lesson=catalogue.find((item:{skill:string;targetLevel:string})=>item.skill==='reading' && item.targetLevel==='A1');
    const now=new Date().toISOString(),profileId='local-guest';
    await db.transaction('rw',sessions,attempts,async()=>{
      for(let index=0;index<92;index++){
        const id='season-'+index;
        await sessions.put({id,profileId,lesson,contentHash:'synthetic',position:1,status:'completed',startedAt:now,
          assistance:{hintLevel:0},leaseUntil:0});
        for(const [n,item] of questions(lesson).entries())await attempts.put({id:id+'-'+n,sessionId:id,profileId,
          questionId:item.question.id,rootId:item.material.rootId,answer:0,correct:false,rule:'synthetic',
          assistance:{hintLevel:0},submittedAt:now});
      }
    });
  });
  await page.goto('/settings/growth');
  await page.locator('[data-work=wyvern]').click();
  const slider=page.locator('.growth-slider input'),art=page.locator('.growth-preview [data-art=wyvern]');
  const sky=art.locator('[data-seasonal=sky] > g');
  const body=()=>art.locator('[data-subject]').innerHTML();
  await expect(slider).toHaveValue('1.2');
  await expect(art).toHaveAttribute('data-growth',String(92/116));
  await expect(sky.nth(0)).toHaveAttribute('opacity','1');
  await expect(art.locator('[data-piece=trailing-1]')).toHaveAttribute('opacity','1');
  const grown=await body();
  for(const [time,layer] of [['1.8',3],['1.4',1],['1.2',0]] as const){
    await slider.fill(time);
    await expect(sky.nth(layer)).toHaveAttribute('opacity','1');
    expect(await body()).toBe(grown);
  }
  await slider.press('Home');
  await expect(art.locator('[data-piece=trailing-1]')).toHaveAttribute('opacity','0');
  await page.getByRole('button',{name:'恢复当前进度'}).click();
  await expect(slider).toHaveValue('1.2');
  expect(await body()).toBe(grown);
  await page.goto('/today');
  await expect(page.locator('.today-growth [data-art]')).toHaveAttribute('data-growth',String(92/116));
});

test('a burst of reactions can be interrupted and background effects can be disabled independently',async({page})=>{
  await page.goto('/settings/growth');
  await page.locator('[data-work=dragon]').click();
  const preview=page.locator('.growth-preview'),art=preview.locator('[data-art=dragon]');
  await preview.locator('input').fill('1.8');
  await page.locator('[data-tab=appearance]').click();
  const effects=page.getByRole('slider',{name:'光效'}),strength=page.getByRole('slider',{name:'动画强度'});
  await page.getByRole('checkbox',{name:'待机动态'}).uncheck();
  await strength.press('End');
  const stillWing=await art.locator('[data-piece=wing-1]').getAttribute('transform');
  await preview.locator('.growth-touch').evaluate(button=>{
    if(!(button instanceof HTMLButtonElement))throw Error('Missing motion control');
    for(let i=0;i<12;i++)button.click();
  });
  await expect(art).toHaveAttribute('data-action','tap');
  const planted=()=>art.locator('[data-pressure]').evaluateAll(nodes=>nodes.slice(1).filter(n=>Number(n.getAttribute('opacity'))>.06).length);
  await expect.poll(planted,{intervals:[24,36,48]}).toBe(0);
  await strength.press('Home');
  await expect(art).toHaveAttribute('data-motion','reduced');
  await expect(art.locator('[data-piece=wing-1]')).toHaveAttribute('transform',stillWing!);
  expect(await planted()).toBe(4);
  await effects.press('Home');
  await expect(art.locator('[data-seasonal]')).toHaveCount(0);
  await expect(art.locator('[data-piece=tail-sail]')).toHaveAttribute('opacity','1');
  await effects.press('End');
  await expect(art.locator('[data-seasonal=sky] > g').nth(3)).toHaveAttribute('opacity','1');
  await strength.press('End');
  await expect(art).toHaveAttribute('data-motion','paused');
  await expect(art).toHaveAttribute('data-action','idle');
  await still(art);
  await expect(preview.locator('input')).toHaveValue('1.8');
});


test('dragon soles overlap their own contact shadows and wings clear the horns and tail',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/settings/growth');
  const preview=page.locator('.growth-preview');
  for(const id of ['dragon','wyvern']){
    await page.locator('[data-work="'+id+'"]').click();
    const art=preview.locator('[data-art="'+id+'"]');
    for(const value of [0,.2,.4,.6,.8,1,1.2,1.4,1.5,1.6,1.8]){
      await preview.locator('input[type=range]').fill(String(value));
      const sample=await art.evaluate((svg:SVGSVGElement)=>{
        const wyvern=svg.dataset.art==='wyvern';
        const piece=(id:string)=>svg.querySelector<SVGGElement>('[data-piece="'+id+'"]')!;
        // Sample the actual filled outlines, independent of the metadata that drives the shadows.
        const outline=(path:SVGPathElement,space:SVGGraphicsElement)=>{
          const m=space.getCTM()!.inverse().multiply(path.getCTM()!),points=[];
          const length=path.getTotalLength();
          for(let i=0;i<length;i+=.55){
            const p=path.getPointAtLength(i);
            points.push(new DOMPoint(p.x,p.y).matrixTransform(m));
          }
          return points;
        };
        const clear=(end:string,wing:string)=>{
          const tip=piece(end),membrane=piece(wing).querySelector('path')!;
          return Number(tip.getAttribute('opacity'))<.4 ||
            outline(tip.querySelector('path')!,membrane).every(p=>!membrane.isPointInFill(p));
        };
        const shadows=[...svg.querySelectorAll<SVGGElement>('[data-pressure]')].slice(1);
        const soles=shadows.flatMap((node,i)=>{
          if(Number(node.getAttribute('opacity'))<.1)return [];
          const at=new DOMPoint().matrixTransform(svg.getCTM()!.inverse().multiply(node.getCTM()!));
          const points=[...piece('leg-'+i).querySelectorAll<SVGPathElement>('path[fill]:not([fill=none])')].flatMap(p=>outline(p,svg));
          const bottom=Math.max(...points.map(p=>p.y)),xs=points.filter(p=>p.y>=bottom-1.5).map(p=>p.x);
          return [Math.max(0,Math.min(...xs)-at.x,at.x-Math.max(...xs))/1.5,Math.abs(at.y-bottom)];
        });
        return {feet:shadows.length,planted:soles.length/2,error:Math.max(...soles),
          horn:clear(wyvern?'horn':'horns','wing-0'),fin:clear(wyvern?'tail-fin':'tail-tip','wing-1')};
      });
      const count=id==='dragon'?4:2;
      expect(sample,id+' '+value).toMatchObject({feet:count,planted:id==='dragon'&&value===.8?3:count,horn:true,fin:true});
      expect(sample.error,id+' '+value).toBeLessThanOrEqual(1);
    }
  }
});

test('winter keeps four independent snowflakes through changes of landscape',async({page})=>{
  const duplicates:string[]=[];
  page.on('console',event=>{if(event.text().includes('same key'))duplicates.push(event.text());});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/settings/growth');
  const preview=page.locator('.growth-preview');
  await preview.locator('.growth-slider input').fill('1.8');
  await page.locator('[data-tab=appearance]').click();
  const winter=preview.locator('[data-seasonal=sky] > g').last();
  for(const key of ['bambooGrove','drizzle','aurora','snowfall','clear']){
    await choose(page,2,key);
    await expect(winter).toHaveAttribute('opacity','1');
    const weather=key==='drizzle'||key==='snowfall';
    const flakes=winter.locator(weather?'[data-air=glint]':'[data-air=crystal]');
    await expect(flakes).toHaveCount(4);
    const anchors=await flakes.evaluateAll(nodes=>nodes.map(node=>node.parentElement!.getAttribute('transform')));
    expect(new Set(anchors).size).toBe(4);
  }
  expect(duplicates).toEqual([]);
});

test('live eyelids cover the intact iris and restore the same drawing',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/settings/growth');
  const preview=page.locator('.growth-preview');
  await preview.locator('input[type=range]').fill('1');
  for(const id of ['panda','owl','wolf','wyvern','cerberus']){
    await page.locator('[data-work="'+id+'"]').click();
    const art=preview.locator('[data-art="'+id+'"]');
    const results=await art.evaluate(async(svg:SVGSVGElement)=>{
      const {bindPart,still}=await import('/src/growth/motion.ts' as string);
      const {loadBuiltin}=await import('/src/growth/library.ts' as string);
      const {work}=await loadBuiltin(svg.dataset.art);
      const copy=svg.cloneNode(true) as SVGSVGElement;
      return [...copy.querySelectorAll<SVGGElement>('[data-eyelid]')].map(eye=>{
        const joint=eye.parentElement as unknown as SVGGElement;
        const p=work.parts.find((item:{id:string})=>item.id===joint.dataset.piece);
        const blink=p.motion.find((m:{easing?:string})=>m.easing==='blink');
        const draw=bindPart(joint,p);
        const [clip,iris,lid]=eye.children;
        const sample=(idle:number)=>{
          draw({...still(1),intensity:1,idle},true,true,true);
          return {transform:joint.getAttribute('transform'),iris:iris.getAttribute('opacity'),lid:lid.getAttribute('opacity'),
            aperture:iris.getAttribute('clip-path'),paths:iris.innerHTML};
        };
        const rest=sample(Infinity);
        const at=blink.ms*.9675-(blink.delay??0);
        const mid=sample(at-blink.ms*.016);
        const shut=sample(at),open=sample(at+blink.ms*.05);
        return {moves:rest.transform!==shut.transform,shrinks:rest.paths!==shut.paths,
          masked:mid.aperture==='url(#'+clip.id+')',iris:shut.iris,lid:shut.lid,open:open.aperture===null && open.iris==='1' && open.lid==='0'};
      });
    });
    expect(results.length,id).toBeGreaterThan(0);
    for(const result of results)expect(result,id).toEqual({moves:false,shrinks:false,masked:true,iris:'0',lid:'1',open:true});
  }
});

test('stage picker moves through intermediate poses and yields immediately to a scrub',async({page})=>{
  await page.goto('/settings/growth');
  await page.locator('[data-work=wyvern]').click();
  const preview=page.locator('.growth-preview'),range=preview.locator('input[type=range]');
  const art=preview.locator('[data-art=wyvern]'),fin=art.locator('[data-piece=trailing-1]');
  await range.fill('0');
  await expect(fin).toHaveAttribute('opacity','0');
  const winter=async()=>{
    await preview.locator('.setting-trigger').click();
    await page.getByRole('option',{name:'冬晴'}).click();
  };
  await winter();
  await expect.poll(()=>art.getAttribute('data-growth').then(Number),{intervals:[20,32,48]}).toBeGreaterThan(0);
  await expect(fin).toHaveAttribute('opacity','0');
  await range.fill('0.2');
  const current=await art.getAttribute('data-growth');
  await expect(range).toHaveValue('0.2');
  await expect(art).toHaveAttribute('data-action','idle');
  await expect(art).toHaveAttribute('data-growth',current!);
  await expect(fin).toHaveAttribute('opacity','0');
  await art.evaluate(svg=>{
    const sky=svg.querySelector('[data-seasonal="sky"]')!;
    const observer=new MutationObserver(()=>{
      if([...sky.children].slice(0,3).some(g=>Number(g.getAttribute('opacity'))>.001))svg.setAttribute('data-flash','yes');
      const snow=Number(sky.children[3].getAttribute('opacity'));
      if(snow>0 && snow<1)svg.setAttribute('data-fade','yes');
      if(snow===1)observer.disconnect();
    });
    observer.observe(sky,{subtree:true,attributes:true,attributeFilter:['opacity']});
  });
  await winter();
  await expect(fin).toHaveAttribute('opacity','1');
  await expect(art).toHaveAttribute('data-fade','yes');
  expect(await art.getAttribute('data-flash')).toBeNull();
  await expect(range).toHaveValue('1.8');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(art).toHaveAttribute('data-motion','reduced');
  await range.fill('0');
  await winter();
  expect(await fin.getAttribute('opacity')).toBe('1');
  await still(art);
});
