// Measure both layouts once. Keep the final scroll position and translate visible rows without
// scaling text.
export function changeMotion(details:HTMLDetailsElement, opening:boolean, pointer:boolean, done:()=>void) {
  const log=details.closest<HTMLElement>('[role=log]')!;
  const card=details.closest<HTMLElement>('.writing-receipt') ?? details;
  const summary=details.querySelector('summary')!;
  const body=details.lastElementChild as HTMLElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if (!opening && body.contains(document.activeElement)) summary.focus({preventScroll:true});
  if (!log || !log.clientHeight || (!opening && (!pointer || reduced.matches))) {
    details.open=opening;
    done();
    return;
  }

  const scroll=log.scrollTop, companion=log.classList.contains('growth-chat');
  // Only the companion changes the size of the scrollport on collapse.
  // Docked panels can derive the closed position without hiding the preview.
  if (companion && !opening) details.open=false;
  const closed=card.getBoundingClientRect(), closedBottom=log.getBoundingClientRect().bottom;
  const measured=!details.open;
  const removed=measured ? 0 : details.offsetHeight-summary.offsetHeight;
  const collapsedScroll=measured ? log.scrollTop : Math.min(scroll,Math.max(0,log.scrollHeight-log.clientHeight-removed));
  details.open=true;
  const bounds=log.getBoundingClientRect(), box=card.getBoundingClientRect();
  const latest=log.lastElementChild?.contains(card);
  // Keep the toggle under the pointer when possible. Scroll just enough to show a long preview.
  const overflow=latest ? log.scrollHeight-log.clientHeight-log.scrollTop : box.bottom-bounds.bottom;
  const bottom=card===details && box.height>bounds.height ? box.top-bounds.top-bounds.height/3 : overflow;
  log.scrollTop=opening ? log.scrollTop+Math.min(box.top-bounds.top,Math.max(0,bottom)) : scroll;
  if (!pointer || reduced.matches) { done(); return; }

  const atEnd=latest && log.scrollHeight-log.clientHeight-log.scrollTop<12;
  const shift=measured ? closed.top-card.getBoundingClientRect().top : scroll-collapsedScroll;
  const delta=measured ? box.height-closed.height : removed;
  // A 50-page preview should travel no farther than a single viewport.
  const hidden=Math.max(0,delta-bounds.height);
  const timing:KeyframeAnimationOptions={
    id:'chat-change', duration:Math.min(250,170+(delta-hidden)*.16),
    easing:opening?'cubic-bezier(.32,.1,.26,1)':'cubic-bezier(.74,0,.68,.9)',
    fill:'both', direction:opening?'normal':'reverse',
  };
  const translate=(y:number)=>'translateY('+y+'px)';
  const clip=(panel:Element)=>{
    const radius=getComputedStyle(panel).borderRadius;
    return [delta,hidden].map(cut=>'inset(0 0 '+cut+'px 0 round '+radius+')');
  };
  const rows=new Map<Element,[number,number]>();
  function siblings(node:Element, earlier:boolean, start:number, end=0) {
    if (Math.abs(start-end)<.5) return;
    const direction=earlier?'previousElementSibling':'nextElementSibling';
    for (let row=node[direction];row;row=row[direction]) {
      const rect=row.getBoundingClientRect();
      if (!rect.height) continue;
      if (earlier ? rect.bottom+start<bounds.top : rect.top+start>(node===log ? innerHeight : bounds.bottom)) break;
      rows.set(row,[start,end]);
    }
  }
  for (let row:Element=card;row!==log && row.parentElement;row=row.parentElement) {
    siblings(row,true,shift);
    siblings(row,false,shift-delta,-hidden);
  }
  // The companion composer follows a content-sized rather than a docked log.
  if (companion) siblings(log,false,closedBottom-bounds.bottom);
  // Read all radii before starting animations that invalidate computed styles.
  const panels=Array.from(body.querySelectorAll('.structure-changes, .growth-diff > div'),
    panel=>({panel,clipPath:clip(panel)}));
  const reveal=card.animate({transform:[translate(shift),translate(0)],clipPath:clip(card)},timing);
  const animations=[reveal];
  // These previews share the bottom edge of the receipt. Reveal each with
  // its own radius so the inset stays visible throughout both directions.
  for (const {panel,clipPath} of panels) animations.push(panel.animate({clipPath},timing));
  for (const [row,[from,to]] of rows) animations.push(row.animate({transform:[translate(from),translate(to)]},timing));
  let expanded=opening;
  function update() {
    details.dataset.expanded=String(expanded);
    summary.setAttribute('aria-expanded',String(expanded));
    body.inert=!expanded;
  }
  function cancel() {
    reduced.removeEventListener('change',finish);
    window.removeEventListener('resize',finish);
    log.removeEventListener('wheel',finish);
    log.removeEventListener('touchmove',finish);
    reveal.onfinish=null;
    for (const animation of animations) animation.cancel();
    delete details.dataset.expanded;
    summary.removeAttribute('aria-expanded');
    body.inert=false;
  }
  function finish() {
    cancel();
    details.open=expanded;
    if (!expanded) log.scrollTop=collapsedScroll;
    // Transformed reply controls can affect overflow by a few pixels. Settle
    // against the real bottom only if the reader hasn't moved in the meantime.
    else if (atEnd && log.scrollHeight-log.clientHeight-log.scrollTop<12) log.scrollTop=log.scrollHeight;
    done();
  }
  update();
  reduced.addEventListener('change',finish);
  window.addEventListener('resize',finish);
  log.addEventListener('wheel',finish,{passive:true});
  log.addEventListener('touchmove',finish,{passive:true});
  reveal.onfinish=finish;
  return {cancel, reverse(instant:boolean) {
    expanded=!expanded;
    if (instant) { finish(); return; }
    update();
    for (const animation of animations) animation.reverse();
  }};
}
