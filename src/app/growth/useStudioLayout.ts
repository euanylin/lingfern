import { useLayoutEffect, type RefObject } from 'react';

// Leave room to scroll on short screens with wrapped labels, large text, a soft keyboard or
// fixed navigation.
export function useStudioLayout(root:RefObject<HTMLElement|null>) {
  useLayoutEffect(()=>{
    const studio=root.current!;
    const preview=studio.querySelector<HTMLElement>('.growth-preview')!;
    const tabs=studio.querySelector<HTMLElement>('.growth-tabs')!;
    const bar=studio.querySelector<HTMLElement>('.growth-bottom')!;
    const heading=studio.querySelector<HTMLElement>('.settings-subheading');
    const header=document.querySelector<HTMLElement>('#root > header');
    const nav=document.querySelector<HTMLElement>('#root > .mobile-nav');
    const notice=document.querySelector<HTMLElement>('#root > .network-status');
    const viewport=window.visualViewport;
    let frame=0;
    // These siblings share an offset parent. Measure the space between them
    // before transforms so the dock doesn't chase the disclosure animation.
    const assistantLayout=()=>{
      const compose=studio.querySelector<HTMLElement>('.growth-create .writing-chat-compose');
      if(!compose)return;
      const log=studio.querySelector('.writing-receipt')?.closest<HTMLElement>('.growth-chat');
      const feedback=studio.querySelector('.growth-response > .writing-feedback')?.parentElement;
      if(!log && !feedback)return;
      const start=log??compose, end=feedback??compose;
      return {start,height:end.offsetTop+end.offsetHeight-start.offsetTop};
    };
    // Native Tab navigation sometimes scrolls just the first line of a text
    // box into view, behind the dock. Move only by the remaining obstruction.
    const reveal=(receipt?:HTMLElement)=>{
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>{
        const field=receipt??document.activeElement;
        if(!(field instanceof HTMLElement) || !studio.contains(field) || !field.closest('.growth-section') ||
          field.closest('.setting-menu,[aria-expanded=true]'))return;
        const stacked=preview.offsetWidth>=studio.clientWidth-1;
        // Controls can still move up before they dock.
        const dock=studio.hasAttribute('data-sticky-tabs')?tabs:
          stacked && studio.hasAttribute('data-sticky-preview')?preview:null;
        const inset=dock?(parseFloat(getComputedStyle(dock).top)||0)+dock.offsetHeight:0;
        const top=Math.max(viewport?.offsetTop??0,header?.getBoundingClientRect().bottom??0,inset)+8;
        const bottom=Math.min((viewport?.offsetTop??0)+(viewport?.height??innerHeight),
          nav?.offsetHeight?nav.getBoundingClientRect().top:Infinity,
          bar.offsetHeight && studio.hasAttribute('data-sticky-footer')?bar.getBoundingClientRect().top:Infinity)-8;
        const message=field.closest('.writing-receipt')?.closest('.writing-chat-message');
        const rect=(message??field).getBoundingClientRect();
        let offset=Math.max(0,rect.bottom-bottom);
        const chat=message && assistantLayout();
        if(chat){
          const log=chat.start.getBoundingClientRect();
          const all=log.top+chat.height;
          // If both cannot fit, leave the composer below the fold instead
          // of showing part of it underneath the fixed navigation.
          offset=all-rect.top<=bottom-top ? Math.max(0,all-bottom) : log.bottom-bottom;
        }
        offset=Math.min(rect.top-top,offset);
        const smooth=receipt?.querySelector('details[data-expanded]') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
        if(Math.abs(offset)>1)window.scrollBy({top:offset,behavior:smooth?'smooth':'instant'});
      });
    };
    const toggle=(event:Event)=>{
      const card=event.target instanceof HTMLDetailsElement && event.target.closest<HTMLElement>('.growth-chat .writing-receipt');
      if(card)reveal(card);
    };
    const focus=(event:FocusEvent)=>{
      if(document.documentElement.hasAttribute('data-keyboard-input') ||
        (event.target instanceof HTMLElement && event.target.matches('textarea,input:not([type=range],[type=checkbox],[type=file])')))reveal();
    };
    // Most buttons are docked, but on a short tool they sit directly after
    // the content. Only track their position during a transient announcement.
    const placeNotice=()=>{
      if(!notice)return;
      const controls=bar.getBoundingClientRect();
      const space=innerHeight-(nav?.offsetHeight??0)-controls.top;
      const overlap=controls.height && space>0 && space<controls.height+notice.offsetHeight+32;
      notice.style.translate=overlap?'0 -'+Math.round(space)+'px':'';
    };
    const update=()=>{
      const height=Math.min(innerHeight,viewport?.height??innerHeight);
      const available=height-(header?.offsetHeight??0)-(nav?.offsetHeight??0)-16;
      // On a short page the document itself may have no scroll range left
      // when the keyboard shrinks just the visual viewport.
      const keyboard=viewport?.scale===1?Math.max(0,innerHeight-height-(nav?.offsetHeight??0)):0;
      const wide=preview.offsetWidth<studio.clientWidth-1;
      const actions=bar.offsetHeight;
      // A sticky footer cannot rise above the start of its containing pane.
      const fits=wide || tabs.parentElement!.getBoundingClientRect().top+window.scrollY
        +tabs.offsetHeight+actions+8<=height-(nav?.offsetHeight??0);
      const footer=fits && height>=600 && actions<=Math.min(160,available*.32);
      const room=available-(footer?actions:0);
      const needed=wide ? 0 : Math.max(220,(assistantLayout()?.height??0)+8);
      const sticky=height>=600 && preview.offsetHeight<=(wide?available:room-needed);
      const toolbar=height>=600 && wide && tabs.offsetHeight+220<=room;
      studio.style.setProperty('--keyboard-inset',keyboard+'px');
      studio.toggleAttribute('data-sticky-preview',sticky);
      studio.toggleAttribute('data-sticky-tabs',toolbar);
      studio.toggleAttribute('data-sticky-footer',footer);
      studio.style.setProperty('--tool-inset',((toolbar?tabs.offsetHeight:!wide && sticky?preview.offsetHeight:0)+8)+'px');
      studio.style.setProperty('--action-inset',((footer?actions:0)+8)+'px');
      if(notice?.offsetHeight){
        placeNotice();
        window.addEventListener('scroll',placeNotice,{passive:true});
      }else{
        window.removeEventListener('scroll',placeNotice);
        if(notice)notice.style.translate='';
      }
    };
    const resize=()=>{
      update();
      // Reflow can move an expanded comparison below the chat's own clip
      // even while the entire chat is visible above the bottom navigation.
      const card=document.activeElement?.closest<HTMLElement>('.writing-receipt:has(details[open])');
      const log=card?.closest<HTMLElement>('.growth-chat');
      if(card && log && studio.contains(log)){
        const box=card.getBoundingClientRect(), bounds=log.getBoundingClientRect();
        if(box.height<=bounds.height)log.scrollTop+=Math.min(box.top-bounds.top,Math.max(0,box.bottom-bounds.bottom));
      }
      reveal();
    };
    const observer=new ResizeObserver(entries=>{
      update();
      // Navigation can wrap or switch layouts after the viewport resize.
      if(entries.some(({target})=>target===nav || target===bar || target===header) &&
        document.activeElement?.closest('.growth-chat .writing-receipt'))reveal();
    });
    for(const el of [studio,preview,tabs,bar,header,nav,heading,notice])if(el)observer.observe(el);
    studio.addEventListener('focusin',focus);
    studio.addEventListener('toggle',toggle,true);
    viewport?.addEventListener('resize',resize);
    update();
    return ()=>{
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll',placeNotice);
      if(notice)notice.style.translate='';
      studio.removeEventListener('focusin',focus);
      studio.removeEventListener('toggle',toggle,true);
      viewport?.removeEventListener('resize',resize);
    };
  },[root]);
}
