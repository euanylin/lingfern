import { Component, createRef, type ReactElement } from 'react';

type Props = { children: ReactElement[] };

function measure(list: HTMLDivElement) {
  const box = list.getBoundingClientRect();
  const items = new Map(Array.from(list.querySelectorAll('label'), label => {
    const rect = label.getBoundingClientRect();
    return [label.dataset.option!, {
      label, left:rect.left-box.left, top:rect.top-box.top-list.clientTop,
      width:rect.width, height:rect.height, opacity:Number(getComputedStyle(label).opacity),
    }];
  }));
  return {items,height:box.height};
}

// Read the live positions just before React removes or inserts controls. This
// also captures an interrupted transition, including a label fading back in.
export class StyleChecks extends Component<Props> {
  private list = createRef<HTMLDivElement>();
  private exits = createRef<HTMLDivElement>();
  private motions:Animation[] = [];
  private reduced?:MediaQueryList;

  getSnapshotBeforeUpdate(previous:Props) {
    const {children} = this.props;
    if (children.length === previous.children.length && children.every((item,i)=>item.key === previous.children[i].key)) return null;
    return measure(this.list.current!);
  }

  private stop = () => {
    for (const motion of this.motions) motion.cancel();
    this.motions = [];
    this.exits.current?.replaceChildren();
    window.removeEventListener('resize',this.stop);
    this.reduced?.removeEventListener('change',this.stop);
  };

  componentWillUnmount() { this.stop(); }

  componentDidUpdate(_previous:Props, _state:unknown, before:ReturnType<typeof measure> | null) {
    if (!before) return;
    this.stop();
    const list = this.list.current!, exits = this.exits.current!;
    const reduced = this.reduced ??= matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches || list.closest('[inert]')) return;
    const after = measure(list);
    // Vacate a slot before moving its neighbour into it. New text appears
    // near the end of the move, once the row has made space for it.
    const leaving = [...before.items.keys()].some(key=>!after.items.has(key));
    const moving = [...after.items].some(([key,item])=>{
      const old = before.items.get(key);
      return old && (old.left !== item.left || old.top !== item.top);
    });
    const delay = leaving ? 52 : 0;
    const timing = {duration:180,delay,fill:'backwards' as const,easing:'cubic-bezier(.32,0,.23,1)'};
    if (before.height !== after.height) {
      this.motions.push(list.animate({height:[before.height+'px',after.height+'px']},timing));
    }
    for (const [key, item] of after.items) {
      const old = before.items.get(key);
      if (!old) {
        this.motions.push(item.label.animate([
          {opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'},
        ],{...timing,duration:100,delay:delay+(moving ? 140 : 0)}));
        continue;
      }
      const x = old.left-item.left, y = old.top-item.top + (old.height-item.height)/2;
      if (!x && !y && old.opacity === 1) continue;
      // A wrap can take a label all the way across another row. Dim the
      // middle of that journey so text never runs over stationary labels.
      const wrap = Math.abs(x) > item.width && Math.abs(y) > 20;
      this.motions.push(item.label.animate([
        {transform:`translate(${x}px,${y}px)`,opacity:old.opacity},
        ...(wrap ? [{opacity:0,offset:.2},{opacity:0,offset:.8}] : []),
        {transform:'none',opacity:1},
      ],timing));
    }
    // Only a visual copy remains during exit. It cannot take focus, submit
    // a change or reserve a grid cell while its neighbours move into place.
    for (const [key, old] of before.items) {
      if (after.items.has(key) || !old.opacity) continue;
      const copy = old.label.cloneNode(true) as HTMLLabelElement;
      Object.assign(copy.style,{position:'absolute',margin:0,left:old.left+'px',top:old.top+'px',
        width:old.width+'px',height:old.height+'px'});
      exits.appendChild(copy);
      const fade = copy.animate({opacity:[old.opacity,0]}, {duration:76,easing:'ease-out',fill:'forwards'});
      fade.onfinish = () => copy.remove();
      this.motions.push(fade);
    }
    window.addEventListener('resize',this.stop);
    reduced.addEventListener('change',this.stop);
    const batch = this.motions;
    void Promise.allSettled(batch.map(motion=>motion.finished)).then(()=>{
      if (this.motions === batch) this.stop();
    });
  }

  render() {
    return <div className="tree-style-checks" ref={this.list}>
      {this.props.children}
      <div className="tree-style-exits" ref={this.exits} inert aria-hidden="true"/>
    </div>;
  }
}
