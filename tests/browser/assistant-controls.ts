import { expect, type Locator } from '@playwright/test';

export async function checkAssistantMenus(panel:Locator) {
  const page=panel.page();
  await page.emulateMedia({reducedMotion:'no-preference'});
  for(const [selector,menu] of [['.writing-chat-menu > button','.writing-chat-menu-list'],['.writing-skill-picker','.writing-skill-menu']]) {
    const trigger=panel.locator(selector),list=panel.locator(menu);
    await trigger.focus();
    await page.keyboard.down('Enter');
    try {
      await expect(list).toHaveCSS('opacity','1');
      if (menu==='.writing-chat-menu-list') await expect(list.locator('button:enabled').first()).toBeFocused();
      await page.keyboard.down('Enter');
      await expect(trigger).toHaveAttribute('aria-expanded','true');
    } finally {await page.keyboard.up('Enter');}
    await page.keyboard.press('Escape');
    await expect(list).toHaveCount(0);
    await trigger.click();
    await expect(list).toHaveCSS('opacity','1');
    // Reverse the exit in the same interaction. The outgoing menu must
    // stop accepting input immediately and reuse its DOM when reopened.
    const exit=await trigger.evaluate(async (button,selector)=>{
      if(!(button instanceof HTMLButtonElement))throw Error('Expected a menu button');
      const list=button.closest('.writing-panel')!.querySelector(selector)!;
      button.click();
      await new Promise(requestAnimationFrame);
      const state={inert:list.hasAttribute('inert'),pointer:getComputedStyle(list).pointerEvents,
        transitions:list.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.transitionProperty)};
      button.click();
      await new Promise(requestAnimationFrame);
      return {...state,reused:list.isConnected};
    },menu);
    expect(exit).toMatchObject({inert:true,pointer:'none',reused:true});
    expect(exit.transitions).toContain('opacity');
    await expect(trigger).toHaveAttribute('aria-expanded','true');
    await expect(list).toHaveCSS('opacity','1');
    await page.keyboard.press('Escape');
    await expect(list).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await page.emulateMedia({reducedMotion:'reduce'});
    await trigger.click();
    await expect(list).toBeVisible();
    expect(await list.evaluate(node=>node.getAnimations().length)).toBe(0);
    await trigger.click();
    await expect(list).toHaveCount(0);
    await page.emulateMedia({reducedMotion:'no-preference'});
  }
}

export async function checkJumpToLatest(panel:Locator) {
  const log=panel.getByRole('log');
  const jump=panel.getByRole('button',{name:'回到最新消息'});
  const layout=()=>panel.evaluate(node=>[node.querySelector('[role=log]')!.clientHeight,
    (node.querySelector('.writing-chat-compose') as HTMLElement).offsetTop]);
  const before=await layout();
  await log.evaluate(node=>{node.scrollTop=0;});
  await expect(jump).toBeVisible();
  expect(await layout()).toEqual(before);
  await jump.click();
  await expect(jump).toHaveCount(0);
  expect(await log.evaluate(node=>node.scrollHeight-node.scrollTop-node.clientHeight)).toBeLessThan(2);
  // A short manual scroll should still make the last line reachable.
  await log.evaluate(node=>{node.scrollTop-=8;});
  await expect(jump).toBeVisible();
  await jump.press('Enter');
  await expect(jump).toHaveCount(0);
}

export async function expandChanges(receipt:Locator) {
  const summary=receipt.locator('summary');
  const details=receipt.locator('details');
  const distanceToEnd=()=>receipt.evaluate(card=>{
    const log=card.closest('[role=log]')!;
    return log.scrollHeight-log.scrollTop-log.clientHeight;
  });
  await receipt.page().emulateMedia({reducedMotion:'no-preference'});
  // Sample an actual frame, then reverse before the disclosure has settled.
  const reveal=await receipt.evaluate(async card=>{
    const details=card.querySelector('details')!, summary=details.querySelector('summary')!;
    const toggle=()=>summary.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
    const height=()=>details.offsetHeight;
    const closed=height();
    toggle();
    await new Promise(requestAnimationFrame);
    const panels=[card,...card.querySelectorAll('.structure-changes,.growth-diff > div')];
    const animations=panels.map(panel=>panel.getAnimations().find(item=>item.id==='chat-change')!);
    const clip=()=>panels.map(panel=>getComputedStyle(panel).clipPath);
    for(const animation of animations){animation.pause();animation.currentTime=0;}
    const start=clip();
    const full=height();
    for(const animation of animations)animation.currentTime=Number(animation.effect!.getTiming().duration)/3;
    const halfway=clip(), middle=height();
    // The inset must track the outer card, with a separate radius per preview.
    const rounded=panels.every((panel,i)=>halfway[i]===halfway[0].split(' round ')[0]+' round '+getComputedStyle(panel).borderRadius+')');
    toggle();
    return {closed,full,middle,start,halfway,rounded,reversed:clip(),inert:details.lastElementChild!.hasAttribute('inert')};
  });
  expect(reveal.full).toBeGreaterThan(reveal.closed);
  expect(reveal.middle).toBe(reveal.full);
  expect(reveal.rounded).toBe(true);
  expect(reveal.halfway).not.toEqual(reveal.start);
  expect(reveal.reversed).toEqual(reveal.halfway);
  expect(reveal.inert).toBe(true);
  await expect(details).not.toHaveAttribute('open');
  await summary.click();
  await expect(details).toHaveAttribute('open');
  await expect(details).not.toHaveAttribute('data-expanded');
  await expect.poll(distanceToEnd).toBeLessThan(2);
  expect(await receipt.evaluate(card=>{
    const undo=card.querySelector('button')!.getBoundingClientRect();
    const label=card.querySelector('summary')!.getBoundingClientRect();
    return Math.abs(undo.top-label.top)<1 && label.right<=undo.left;
  })).toBe(true);
  await receipt.page().emulateMedia({reducedMotion:'reduce'});
  await summary.click();
  expect(await receipt.evaluate(node=>node.querySelector('details')!.open || node.getAnimations().some(a=>a.id==='chat-change'))).toBe(false);
  await receipt.page().emulateMedia({reducedMotion:'no-preference'});
  await summary.focus();
  await summary.press('Enter');
  await expect(receipt.locator('details[open]')).toBeVisible();
  expect(await receipt.evaluate(node=>node.getAnimations().filter(a=>a.id==='chat-change').length)).toBe(0);
  await expect.poll(distanceToEnd).toBeLessThan(2);
  await expect(summary).toHaveCSS('outline-style','none');
  await expect(summary.locator('svg')).toHaveCount(2);
  expect(await summary.evaluate(node=>getComputedStyle(node,'::after').content)).toBe('none');
  expect(await receipt.evaluate(node=>node.scrollWidth<=node.clientWidth+1)).toBe(true);
}
