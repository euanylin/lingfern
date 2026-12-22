import { expect, it } from 'vitest';
import { drawTree } from '../src/shared/tree';
import { treeLatex, treeLatexDocument } from '../src/shared/tree-latex';
import { layoutTree, relationWidth, treeEdgeLabelPoint, treeArrowHeads, treeArrowPoints, treeEdgePath, treeStroke, treeSvg } from '../src/shared/tree-render';
import { defaultTreeStyle, initialDisplay, theoryPresets } from '../src/shared/tree-theory';
import { convertTheory } from '../src/shared/theory-conversion';
import { generatePhrases } from '../src/shared/tree-phrases';

function diagram(brackets: string) {
  const tree = drawTree(brackets);
  tree.analysis = { mode: 'syntax', language: 'en', convention: 'standard', original: '', display: { ...initialDisplay, arrows: true } };
  return tree;
}

const nested = '[CP [A₁ a] [B₂ b] [C₃ c] [D₄ d] [E₅ e] [F₆ f] [G₇ g] [VP t₇ t₆ t₅ t₄ t₃ t₂ t₁]]';
const opposite = '[S [L t₁ t₁ t₁] [DP₁ [D the] [N book]] [R t₁ t₁]]';
const crossing = '[CP [DP₁ [D which] [N book]] [TP [NP₂ [D the] [N student]] [VP t₁ [V read] t₂]]]';
const sameBoundary = '[S [XP₁ [DP₂ [NP₃ [N₄ noun]]]] [VP t₄ t₃ t₂ t₁]]';

type Point = { x: number; y: number };
const side = (a: Point, b: Point, p: Point) => (b.x-a.x)*(p.y-a.y) - (b.y-a.y)*(p.x-a.x);
function checkBranches(view: ReturnType<typeof layoutTree>) {
  const segments: [Point, Point][] = [];
  for (const [i, n] of view.nodes.entries()) {
    if (view.nodes.slice(0, i).some(m => n.x < m.x+m.width && m.x < n.x+n.width && n.y < m.y+m.height && m.y < n.y+n.height))
      throw new Error('Overlapping node ' + n.label);
  }
  for (const edge of view.edges) {
    if (edge.movement) {
      const { from, to, points } = edge.movement;
      expect(points.every(p => p.y <= view.height - 20)).toBe(true);
      for (const section of edge.movement.sections) for (let i=1; i<section.length; i++) {
        const a=section[i-1], b=section[i];
        expect(a.x===b.x || a.y===b.y).toBe(true);
      }
      for (const [port, tip, next] of [[from,points[0],points[1]],[to,points.at(-1)!,points.at(-2)!]] as const) {
        const node = view.nodes.find(n => n.id === port.id)!;
        const bottom=tip.y===node.y+node.height;
        const left=tip.x===node.x, right=tip.x===node.x+node.width;
        expect(bottom || left || right).toBe(true);
        if (bottom) {
          expect(Math.min(tip.x-node.x,node.x+node.width-tip.x)).toBeGreaterThanOrEqual(15.99);
          expect(next.x).toBe(tip.x);
          expect(next.y).toBeGreaterThan(tip.y);
        } else {
          expect(Math.min(tip.y-node.y,node.y+node.height-tip.y)).toBeGreaterThanOrEqual(Math.min(16,node.height/2));
          expect(next.y).toBe(tip.y);
          expect((next.x-tip.x)*(left ? -1 : 1)).toBeGreaterThan(0);
        }
        expect(Math.hypot(next.x-tip.x,next.y-tip.y)).toBeGreaterThanOrEqual(12);
        // Check the actual visible shaft after cutting crossings and
        // rounding corners, not just the planned path.
        const ink = treeStroke(edge);
        const shaft = port === from ? ink[1] : ink.at(-2)!;
        expect(Math.hypot(shaft.x-tip.x,shaft.y-tip.y)).toBeGreaterThanOrEqual(8);
      }
      for (const [tip,left,right] of treeArrowHeads(edge)) {
        const shaft=tip.x===edge.x1 && tip.y===edge.y1 ? points[1] : points.at(-2)!;
        const scale=8/Math.hypot(shaft.x-tip.x,shaft.y-tip.y);
        expect((left.x+right.x)/2).toBeCloseTo(tip.x+(shaft.x-tip.x)*scale,1);
        expect((left.y+right.y)/2).toBeCloseTo(tip.y+(shaft.y-tip.y)*scale,1);
        expect(Math.hypot(left.x-right.x,left.y-right.y)).toBeCloseTo(8,1);
      }
      expect(edge.movement.sections[0][0]).toEqual({ x: edge.x1, y: edge.y1 });
      expect(edge.movement.sections.at(-1)!.at(-1)).toEqual({ x: edge.x2, y: edge.y2 });
    }
    // Test the visible strokes, including gaps, rounded corners and both tips.
    const points = treeStroke(edge);
    const strokes: [Point, Point][] = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i-1], b = points[i];
      if (b.move) continue;
      if (!b.control) { strokes.push([a,b]); continue; }
      let prev: Point = a;
      for (let t = .25; t <= 1; t += .25) {
        const at = (key: keyof Point) => (1-t)**2*a[key] + 2*t*(1-t)*b.control![key] + t*t*b[key];
        const next = {x:at('x'),y:at('y')};
        strokes.push([prev,next]);
        prev = next;
      }
    }
    if (edge.arrow) for (const [tip,a,b] of treeArrowHeads(edge)) strokes.push([tip,a],[a,b],[b,tip]);
    for (const [a,b] of strokes) {
      if (![a,b].every(p => p.x >= 0 && p.x <= view.width && p.y >= 0 && p.y <= view.height))
        throw new Error('Clipped stroke');
      for (const [c,d] of segments) {
        const u = side(a,b,c), v = side(a,b,d);
        if (u*v < -1e-7 && side(c,d,a)*side(c,d,b) < -1e-7)
          throw new Error('Crossing branches ' + JSON.stringify({a,b,c,d}));
        if (Math.abs(u)+Math.abs(v) < 1e-6) {
          const k = Math.abs(b.x-a.x) > Math.abs(b.y-a.y) ? 'x' : 'y';
          if (Math.min(Math.max(a[k],b[k]),Math.max(c[k],d[k])) > Math.max(Math.min(a[k],b[k]),Math.min(c[k],d[k])) + .01)
            throw new Error('Overlapping strokes ' + JSON.stringify({a,b,c,d}));
        }
      }
      // Include the stroke radius except where an edge meets its own node.
      for (const node of view.nodes) {
        const attached = (p: Point) => p.x >= node.x-.01 && p.x <= node.x+node.width+.01
          && p.y >= node.y-.01 && p.y <= node.y+node.height+.01;
        const gap = attached(a) || attached(b) ? -.01 : .75;
        const top = Math.max(node.y - gap, Math.min(a.y,b.y));
        const bottom = Math.min(node.y + node.height + gap, Math.max(a.y,b.y));
        if (bottom < top) continue;
        const x = (y:number) => a.x + (b.x-a.x)*(y-a.y)/(b.y-a.y);
        const left = a.y === b.y ? Math.min(a.x,b.x) : Math.min(x(top),x(bottom));
        const right = a.y === b.y ? Math.max(a.x,b.x) : Math.max(x(top),x(bottom));
        if (left < node.x+node.width+gap && right > node.x-gap) throw new Error('Stroke through ' + node.label);
      }
    }
    segments.push(...strokes);
  }
}

// Exercise the ink area of edge labels too, including stems of taller
// dependencies and diagonals to unlabelled siblings.
function checkWithRoles(view: ReturnType<typeof layoutTree>) {
  const roles = view.edges.flatMap(edge => {
    if (!edge.label) return [];
    const {x,y} = treeEdgeLabelPoint(edge);
    const width = relationWidth(edge.label) - 12;
    expect(x-width/2).toBeGreaterThan(0);
    expect(x+width/2).toBeLessThan(view.width);
    expect(y).toBeGreaterThan(9);
    return [{ id:'role', label:edge.label, x:x-width/2, y:y-9, width, height:18 }];
  });
  checkBranches({ ...view, nodes:[...view.nodes, ...roles] });
}

it('separates incoming and outgoing arcs and keeps a vertical approach to each dependent', () => {
  const tree = drawTree('1 She 6 nsubj\n2 might 6 aux\n3 not 6 advmod\n4 have 6 aux\n5 actually 6 advmod\n6 seen 0 root\n7 it 6 obj\n8 there 6 advmod\n9 yesterday 6 obl:unmarked\n10 . 6 punct');
  const view = layoutTree(tree);
  expect(new Set(view.edges.map(e => e.x1)).size).toBe(9);
  checkWithRoles(view);
  for (const edge of view.edges) {
    const steps = treeStroke(edge);
    const end = steps.at(-1)!, before = steps.at(-2)!;
    expect(end.x).toBe(before.x);
    expect(end.y-before.y).toBeGreaterThan(8);
    expect(treeArrowPoints(edge)[0]).toEqual({x:end.x,y:end.y});
    expect(treeEdgeLabelPoint(edge).y).toBeLessThan(Math.min(...steps.map(s=>s.y)));
  }
  const nested = layoutTree(drawTree('1 The 2 det\n2 book 5 nsubj\n3 I 4 nsubj\n4 read 2 acl:relcl\n5 fell 0 root'));
  expect(new Set(nested.edges.flatMap(e=>[e.x1,e.x2])).size).toBe(8);
  expect(nested.edges.every(e=>!e.gaps)).toBe(true);
  checkWithRoles(nested);
});

it('preserves non-projective dependencies with a single break and an unobstructed label', () => {
  const tree = drawTree('1 A 3 longer:relation\n2 B 4 other\n3 C 0 root\n4 D 1 test');
  const view = layoutTree(tree);
  checkWithRoles(view);
  const [lower,upper] = view.edges.filter(e=>e.label!=='test').sort((a,b)=>a.level!-b.level!);
  expect(lower.level).toBeLessThan(upper.level!);
  expect(lower.gaps).toEqual([upper.x2]);
  expect(treeStroke(lower).filter(s=>s.move)).toHaveLength(2);
  expect(treeSvg(view,{line:'#777'})).toContain(treeEdgePath(lower));
  const latex = treeLatex(tree);
  expect(latex.match(/\\draw\[->\]/g)).toHaveLength(3);
  expect(latex).toContain('longer:relation');
});

it.each(['top','leaves','bottom'] as const)('clears role labels in mixed and triangular branches with %s alignment', align => {
  for (const source of [
    '[S [NP@nsubj Jo] [VP@predicate reads] [NP@obj novels] [PP@obl:location here] [AdvP@advmod often]]',
    '[S [NP₁@subject [D the] [N book]] [VP@predicate [V saw] t₁] [A a] [A b] c d]',
    '[S [A [B [C w]]] [D@nsubj w] [E@predicate w] [F [G [H w]]]]',
  ]) {
    const tree = diagram(source);
    const leaf = tree.nodes.find(n=>n.label==='Jo' || n.label==='book' || n.label==='w')!;
    leaf.label = 'long phrase';
    leaf.role = 'compound';
    for (const compact of [false,true]) for (const triangles of [false,true]) {
      tree.analysis!.display!.style = {...defaultTreeStyle,align,triangles,spacing:75};
      const view = layoutTree(tree,undefined,{compact});
      expect(view.edges.filter(e=>e.label)).toHaveLength(tree.nodes.filter(n=>n.role).length);
      checkWithRoles(view);
    }
  }
});

it('retains visible shafts between closely spaced crossings on each bidirectional movement', () => {
  const view = layoutTree(diagram('[S a <>5 b <>6 c <>7 d <>8 e f g h]'));
  const paths = view.edges.flatMap(e => e.movement ?? []);
  expect(paths.map(p=>p.sections.length)).toEqual([1,2,3,4]);
  for (const part of paths[3].sections.slice(1,-1))
    expect(Math.abs(part[0].y-part[1].y)).toBeGreaterThanOrEqual(3);
  checkBranches(view);
});

it.each(['top','leaves','bottom'] as const)('keeps nested clauses, phrases and movement chains clear with %s alignment', align => {
  const sentences = [
    'Which book did the student who won the prize say that the professor had recommended?',
    'What did Mary say that John thought the children had seen in the garden?',
    'To whom did the young scientist send the report that the committee requested?',
    'The woman who said that the man who won the race was her brother smiled.',
    'Which of the books that you bought last week did the teacher ask you to read?',
    'What did the scientist who discovered the new planet tell the students who visited the laboratory?',
  ];
  for (const sentence of sentences) for (const preset of ['xbar-dp','gb','minimalist'] as const) {
    const parsed = diagram(sentence);
    parsed.analysis!.original = sentence;
    parsed.analysis!.display!.style = {...defaultTreeStyle,align,triangles:true,numbering:true};
    const tree = generatePhrases(convertTheory(parsed,theoryPresets[preset]));
    for (const compact of [false,true]) {
      const view = layoutTree(tree,undefined,{compact,generated:true});
      expect(view.edges.some(e=>e.triangle)).toBe(true);
      expect(view.edges.filter(e=>e.movement).length).toBeGreaterThan(1);
      checkBranches(view);
    }
  }
  for (const source of [
    '[S [DP₁ [D the] [N book]] [VP t₁ [P on] t₁ [N Tuesday] t₁]]',
    '[S [VP fell <>3] [DP [D the] [N "红色 的书"]]]',
    '[S [XP₁ [DP₂ [NP₃ [N₄ noun]]]] [VP t₂ t₄ t₁ t₃]]',
  ]) {
    const tree = diagram(source);
    tree.analysis!.display!.style = {...defaultTreeStyle,align,triangles:true,spacing:75};
    const view = layoutTree(tree);
    expect(view.edges.filter(e=>e.movement)).toHaveLength(source.match(/<>|t[₁-₄]/gu)!.length);
    checkBranches(view);
  }
});

it.each(['top','leaves','bottom'] as const)('uses the space below the affected branches only when needed (%s)', align => {
  const question = '[CP [NP [Det Which] [N′ [N book]]] [C′ [C did₂] [TP [NP [Det the] [N′ [N′ [N professor]] [CP [NP₁ [N′ [N who]]] [C′ [C Ø] [TP [NP t₁] [VP [V teaches] [NP linguistics]]]]]]] [T′ [T t₂] [VP [V recommend] [CP [C that] [TP [NP [D the] [N students]] [VP [V read] [CP [C before] [TP [NP they] [VP [V submitted] [NP [D their] [N′ [AP final] [N essays]]]]]]]]]]]]]]';
  const aligned = align !== 'top';
  for (const [source, below] of [
    [question, aligned],
    ['[S Kim saw Jo ->1]', true],
    ['[S Kim Jo ->1]', false],
    ['[S [A a ->3] [B b] [C c] [D [E [F [G unrelated]]]]]', aligned],
  ] as const) {
    const tree = diagram(source);
    tree.analysis!.display!.style = { ...defaultTreeStyle, align };
    for (const compact of [true,false]) {
      const view = layoutTree(tree, undefined, { compact });
      const arrows = view.edges.filter(e => e.movement);
      expect(arrows).toHaveLength(source === question ? 2 : 1);
      const bottom = Math.max(...view.nodes.map(n => n.y + n.height));
      const tracks = arrows.map(edge => Math.max(...edge.movement!.points.map(p => p.y)));
      for (const edge of arrows) expect(edge.movement!.sections).toHaveLength(1);
      for (const y of tracks) expect(y > bottom).toBe(below);
      expect(view.height).toBe(Math.ceil(Math.max(bottom, ...tracks) + 20));
      if (below && tracks.length === 2) expect(tracks[1] - tracks[0]).toBeGreaterThanOrEqual(10);
      if (!aligned && source === question) {
        const past = arrows.find(e => e.movement!.to.id === view.nodes.find(n => n.label === 'did₂')!.id)!;
        const word = (name: string) => view.nodes.find(n => n.label === name)!;
        const y = Math.max(...past.movement!.points.map(p=>p.y));
        expect(y).toBeGreaterThan(word('linguistics').y + word('linguistics').height);
        expect(y).toBeLessThan(word('submitted').y);
      }
      checkBranches(view);
    }
  }
});

it('fans out shared origins in TikZ and nests reciprocal links without crossings', () => {
  const tree = diagram('[S a [B b <-1] [C c <-1]]');
  const code = treeLatex(tree);
  const arrows = layoutTree(tree).edges.filter(e=>e.movement);
  expect(Math.abs(arrows[0].x1-arrows[1].x1)).toBe(10);
  for (const e of arrows) expect(code).toContain('(' + Number((e.x1*.7).toFixed(3)) + ',' + Number((e.y1*.7).toFixed(3)) + ')');
  const view = layoutTree(diagram('[S x ->2 y ->1]'));
  expect(view.edges.filter(e=>e.movement).map(e=>e.movement!.crossing)).toEqual([false,false]);
  checkBranches(view);
});

it('keeps level links on the facing sides and both arrowheads clear of the nodes',()=>{
  for (const compact of [false,true]) for (const notation of ['[S a <>2 b]','[S a b <>1]']) {
    const view=layoutTree(diagram(notation),undefined,{compact});
    const edge=view.edges.find(e=>e.movement)!;
    expect(edge.y1).toBe(edge.y2);
    expect(edge.y1).toBe(view.nodes[1].y+view.nodes[1].height/2);
    expect(Math.abs(edge.x1-edge.x2)).toBeGreaterThanOrEqual(22);
    expect(treeArrowHeads(edge)).toHaveLength(2);
    expect(treeSvg(view,{line:'#555'})).toContain(treeEdgePath(edge));
    checkBranches(view);
  }
});

it('uses the side of a phrase without following or covering its daughter branches',()=>{
  const view=layoutTree(diagram('[CP [NP₁ [N What]] [C′ [C did] [TP [NP Jo] [VP [V see] t₁]]]]'));
  const edge=view.edges.find(e=>e.movement)!;
  const phrase=view.nodes.find(n=>n.label==='NP₁')!;
  expect(edge.x2).toBeCloseTo(phrase.x+phrase.width);
  expect(edge.y2).toBe(phrase.y+phrase.height/2);
  expect(edge.movement!.points.every(p=>p.y>=edge.y2)).toBe(true);
  checkBranches(view);
});

it('keeps the fixed coordinate of interrupted strokes on a fractional layout',()=>{
  const tree=diagram('[CP [NP₁ [N 哪个]] [VP₂ [V 读]] [TP₃ [DP [DP [N t₃ t₁] 먹다] 隣] t₂] [VP t₃ t₃ [N@advmod t₃ t₂]] t₁ 隣]');
  tree.analysis!.display!.style={...defaultTreeStyle,align:'leaves',size:12,spacing:75};
  const layout=layoutTree(tree);
  expect(layout.nodes.some(n=>!Number.isInteger(n.x*2))).toBe(true);
  expect(layout.edges.some(e=>e.movement && e.movement.sections.length>1)).toBe(true);
  checkWithRoles(layout);
});

for (const align of ['top','leaves','bottom'] as const) it('uses clear straight branches with ' + align + ' alignment', () => {
  const sentence = 'The man who caught the ball was a famous football star';
  const parsed = diagram(sentence);
  parsed.analysis!.original = sentence;
  const projected = convertTheory(parsed, theoryPresets['xbar-dp']);
  const crowded = diagram('[S a [XP [DP₁ [D the] [N cat]] [VP [V saw] t₁]] b [Y 空|zero] c]');
  const siblings = diagram('[S "the first" [X [Y [Z 深]] "another phrase"] "最后 一项"]');
  for (const tree of [projected,crowded,siblings,diagram(opposite)]) {
    for (const arrows of [false,true]) for (const compact of [false,true]) for (const spacing of [75,100,150]) {
      const style = {...defaultTreeStyle, align, spacing, triangles:true, numbering:true, size:compact ? 36 as const : 16 as const};
      tree.analysis!.display = {...initialDisplay, arrows, style};
      const generated = tree === projected;
      const view = layoutTree(generated ? generatePhrases(tree) : tree, undefined, {compact,generated});
      checkBranches(view);
      const ordinary = view.edges.filter(edge => !edge.arrow && !edge.triangle);
      const parentAt = (x:number, y:number) => view.nodes.some(n => n.y+n.height === y && Math.abs(n.x+n.width/2-x)<.01);
      const trunks = ordinary.filter(e => e.x1 === e.x2 && parentAt(e.x1,e.y1));
      for (const edge of ordinary) {
        // Branches start at the parent or the shared vertical trunk below its ports.
        expect(parentAt(edge.x1,edge.y1) || trunks.some(t => t.x2 === edge.x1 && t.y2 === edge.y1)).toBe(true);
      }
      if (generated) {
        expect(view.edges.filter(edge=>edge.movement)).toHaveLength(arrows ? 2 : 0);
        const triangles = view.edges.filter(edge=>edge.triangle);
        expect(triangles).toHaveLength(2);
        for (const edge of triangles) {
          expect(edge.x1).toBe(edge.x2);
          expect(edge.y2-edge.y1).toBeGreaterThan(0);
          const column = view.nodes.filter(n => Math.abs(n.x+n.width/2-edge.x2) < .01);
          const parentBottom = Math.max(...column.map(n => n.y+n.height).filter(y => y < edge.y1),
            ...trunks.filter(t => t.x2 === edge.x1 && t.y2 < edge.y1).map(t => t.y2));
          const leafTop = Math.min(...column.map(n => n.y).filter(y => y > edge.y2));
          expect(edge.y1-parentBottom).toBeCloseTo(leafTop-edge.y2);
          expect(ordinary.some(line => line.x2 === edge.x1 && line.y2 === edge.y1)).toBe(false);
        }
      }
    }
  }
});

it('clears wide rows of adjacent labels without multiplying the width at alternating depths', () => {
  for (const align of ['top','leaves','bottom'] as const) {
    const tree = diagram('[S ' + (align === 'top' ? 'word ' : 'a [NP [N book]] ').repeat(80) + ']');
    tree.analysis!.display!.style = {...defaultTreeStyle,align,spacing:75};
    const view = layoutTree(tree);
    expect(view.width).toBeLessThan(150 * tree.nodes.length);
    expect(view.height).toBeLessThan(100 * tree.nodes.length);
    checkBranches(view);
  }
});

it('does not repeatedly multiply the width of nested three-way branches', () => {
  const tree = diagram('[S left '.repeat(35) + 'middle' + ' right]'.repeat(35));
  tree.analysis!.display!.style = {...defaultTreeStyle,align:'leaves'};
  const view = layoutTree(tree);
  checkBranches(view);
  expect(view.width).toBeLessThan(150 * tree.nodes.length);
  expect(view.height).toBeLessThan(100 * tree.nodes.length);
});

function destinations(view: ReturnType<typeof layoutTree>) {
  return new Map(view.edges.flatMap(({movement}) => movement ? [[movement.from.id,movement.to.id] as const] : []));
}

it.each(['xbar','gb','minimalist'] as const)('routes V through T/I to C independently of wh movement in %s', preset => {
  const source = diagram('What are you doing?');
  source.analysis!.original = 'What are you doing?';
  const tree = convertTheory(source,theoryPresets[preset]);
  const under = (head:string) => tree.nodes.find(node => node.label === head && node.children.length === 1)!.children[0];
  const lower = under('V'), middle = under(preset === 'gb' ? 'I' : 'T'), upper = under('C');
  const wh = tree.nodes.find(n => n.label === (preset === 'minimalist' ? '⟨What⟩₁' : 't₁'))!;
  const phrase = tree.nodes.find(n => /^(?:NP|DP)₁$/u.test(n.label))!;
  for (const align of ['top','leaves','bottom'] as const) for (const compact of [false,true]) {
    tree.analysis!.display = {...initialDisplay,arrows:true,indices:!compact,unary:!compact,intermediate:!compact,
      style:{...defaultTreeStyle,align}};
    const view = layoutTree(tree,undefined,{generated:true,compact});
    const arrows = destinations(view);
    expect(arrows.get(lower)).toBe(middle);
    expect(arrows.get(middle)).toBe(upper);
    expect(arrows.get(wh.id)).toBe(phrase.id);
    const incoming = view.edges.find(e => e.movement?.to.id === middle)!;
    const outgoing = view.edges.find(e => e.movement?.from.id === middle)!;
    expect(Math.hypot(incoming.x2-outgoing.x1,incoming.y2-outgoing.y1)).toBeGreaterThanOrEqual(8);
    checkBranches(view);
  }
});

it('follows nested sites in either word order and skips hidden copies', () => {
  const tree = diagram('[CP [TP [vP [VP [V t₁] [DP 本]] [v ⟨読む⟩₁]] [T t₁]] [C 読む₁]]');
  const [lower,copy,middle,head] = tree.nodes.filter(n => n.label.endsWith('₁')).map(n => n.id);
  tree.nodes.reverse();
  expect(destinations(layoutTree(tree))).toEqual(new Map([[lower,copy],[copy,middle],[middle,head]]));
  tree.analysis!.display!.copies = false;
  expect(destinations(layoutTree(tree))).toEqual(new Map([[lower,middle],[middle,head]]));
});

it('keeps parallel gaps separate even at different depths and joins them at a shared intermediate site', () => {
  const tree = diagram('[CP [DP_i which] [TP t_i [VP [VP [V saw] t_i] and [VP [V wanted] [TP to [VP [V buy] t_i]]]]]]');
  const [head,middle,left,right] = tree.nodes.filter(n => n.label.endsWith('_i')).map(n => n.id);
  expect(destinations(layoutTree(tree))).toEqual(new Map([[left,middle],[right,middle],[middle,head]]));
  const manual = diagram('[CP [NP₁ Kim] [TP t₁ [VP t₁]]]');
  const [np,first,last] = manual.nodes.filter(n => n.label.endsWith('₁')).map(n => n.id);
  expect(destinations(layoutTree(manual))).toEqual(new Map([[last,first],[first,np]]));
});

it('keeps a unary conjunct parallel and distinct from a reduced head chain',()=>{
  for (const link of ['and','[CC und]']) {
    const tree=diagram('[CP [DP_i what] [TP [VP t_i] '+link+' [VP [V buy] t_i]]]');
    const [head,first,second]=tree.nodes.filter(n=>n.label.endsWith('_i')).map(n=>n.id);
    expect(destinations(layoutTree(tree))).toEqual(new Map([[first,head],[second,head]]));
  }
  const tree=diagram('[CP [C was₁] [TP [T t₁] [VP [V t₁]]]]');
  const [head,middle,lower]=tree.nodes.filter(n=>n.label.endsWith('₁')).map(n=>n.id);
  expect(destinations(layoutTree(tree))).toEqual(new Map([[lower,middle],[middle,head]]));
});

it.each(['xbar','bare'] as const)('anchors a coordinated passive on the full subject in %s',form=>{
  const sentence='The man and the woman were invited.';
  const tree=drawTree(sentence,form);
  tree.analysis={mode:'syntax',language:'en',convention:'standard',original:sentence,display:{...initialDisplay,arrows:true}};
  const view=layoutTree(tree,undefined,{generated:true});
  const target=destinations(view).get(view.nodes.find(n=>n.label==='t₁')!.id);
  expect(view.nodes.find(n=>n.id===target)?.label).toBe(form==='xbar' ? 'ConjP₁' : 'and₁');
  const source=tree.nodes.find(n=>n.id===target)!;
  expect(source.children.length).toBeGreaterThan(1);
});

it.each(['_i','_1','₁'])('requires a terminal gap and a c-commanding landing even without a preset (%s)', suffix=>{
  for (const input of [
    '[S [DP# [N Kim] [CP [V saw] t#]] [VP left]]',
    '[S [TP [DP# Kim] [VP left]] [TP [NP Jo] [VP saw t#]]]',
    "[S [NP [DP# Kim] [Adv n't]] [VP saw t#]]",
    '[S [DP# Kim] [VP [t# [X hidden] [Y copy]]]]',
    '[S [DP# Kim] [VP ⟨Jo⟩#]]',
    '[CP [DP# what] [TP [T t#] [VP happened]]]',
    '[CP [C# did] [TP [DP Kim] [VP [V see] [NP t#]]]]',
    '[S [DP# PRO] [VP t#]]',
    '[S [DP# Kim] [TP PRO# [VP left]]]',
  ]) {
    const tree=diagram(input.replaceAll('#',suffix));
    expect(destinations(layoutTree(tree)),input).toEqual(new Map());
    expect(treeLatex(tree)).not.toContain('\\draw[->');
  }
  const tree=diagram('[S [DP# Kim] [VP ⟨Kim⟩# [TP pro# [VP left]]]]'.replaceAll('#',suffix));
  expect(destinations(layoutTree(tree)).size).toBe(1);
  tree.analysis!.display!.copies=false;
  expect(destinations(layoutTree(tree)).size).toBe(0);
});

it('keeps contracted auxiliary movement in lexical bare projections',()=>{
  const tree=drawTree('Who isn’t he?','bare');
  tree.analysis={mode:'syntax',language:'en',convention:'standard',original:'Who isn’t he?',display:{...initialDisplay,arrows:true}};
  expect(destinations(layoutTree(tree,undefined,{generated:true})).size).toBe(3);
});

it('matches manual links without interpreting generated lexical subscripts as movement', () => {
  const manual = diagram('[S Mary [VP left ->1]]');
  expect(layoutTree(manual).edges.filter(edge => edge.movement)).toHaveLength(1);
  expect(treeLatex(manual)).toContain('\\draw[->');
  const lexical = diagram('[S CO₂ and H₂]');
  lexical.analysis!.display!.indices = false;
  const view = layoutTree(lexical, undefined, { generated: true });
  expect(view.edges.some(edge => edge.movement)).toBe(false);
  expect(view.nodes.map(node => node.label)).toContain('CO₂');
  const code = treeLatex(lexical, { generated: true });
  expect(code).not.toContain('\\draw');
  expect(code).toContain('CO\\textsubscript{2}');
});

it.each([nested, opposite, crossing, sameBoundary, '[S t₁ t₁ t₁ who₁ t₁ t₁]',
  '[S [DP₁ [D the] [N cat]] [TP [V saw] [DP t₁] [XP [X hidden] [Y copy]]]]'])('keeps routed strokes clear of visible nodes and other parallel strokes in %s', source => {
  const tree = diagram(source);
  for (const compact of [false, true]) {
    const layout = layoutTree(tree, undefined, { compact });
    checkBranches(layout);
    const segments: { left: number; right: number; top: number; bottom: number }[] = [];
    const arrows = layout.edges.filter(edge => edge.movement);
    expect(arrows).toHaveLength(source.match(/t[₁-₇]/gu)!.length);
    for (const arrow of arrows) {
      const { points } = arrow.movement!;
      const [tip] = treeArrowPoints(arrow);
      expect(tip).toEqual(points.at(-1));
      for (let i = 1; i < points.length; i++) {
        const from = points[i - 1], end = points[i];
        const left = Math.min(from.x, end.x), right = Math.max(from.x, end.x);
        const top = Math.min(from.y, end.y), bottom = Math.max(from.y, end.y);
        expect(left >= 0 && right <= layout.width && top >= 0 && bottom <= layout.height).toBe(true);
        expect(layout.nodes.filter(n => left < n.x + n.width && right > n.x && top < n.y + n.height && bottom > n.y)).toEqual([]);
        expect(segments.filter(s =>
          left === right && left === s.left && left === s.right && top < s.bottom && bottom > s.top ||
          top === bottom && top === s.top && top === s.bottom && left < s.right && right > s.left)).toEqual([]);
        segments.push({ left, right, top, bottom });
      }
    }
  }
});

it('assigns more than five nested levels and keeps their order independent of node storage', () => {
  const tree = diagram(nested);
  const paths = (source: typeof tree) => layoutTree(source).edges.flatMap(e => e.movement ? [treeEdgePath(e)] : []);
  const routes = layoutTree(tree).edges.flatMap(e => e.movement ?? []);
  expect(routes.map(r => r.track)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(routes.every(r => !r.crossing)).toBe(true);
  expect(paths({ ...tree, nodes: [...tree.nodes].reverse() })).toEqual(paths(tree));
  const latex = treeLatex(tree);
  expect(latex.match(/\\draw\[->/g)).toHaveLength(routes.length);
  expect(latex).not.toContain('lf-base');
});

it('changes the route around a subtree to avoid a crossing and reuses levels for disjoint intervals', () => {
  const tree = diagram('[S [XP₁ [X t₂] [Y thing]] [YP₂ [Z other]] [VP saw t₁]]');
  const routes = layoutTree(tree).edges.flatMap(e => e.movement ?? []);
  expect(routes.map(r => r.to.side)).toEqual(['west', 'west']);
  expect(routes.every(r => !r.crossing)).toBe(true);
  expect(treeLatex(tree)).not.toContain('preaction=');
  const shared = layoutTree(diagram(opposite)).edges.flatMap(e => e.movement ?? []);
  expect(shared.map(r => r.track)).toEqual([0, 0, 1, 1, 2]);
  expect(new Set(shared.map(r => r.to.side))).toEqual(new Set(['east', 'west']));
});

it('keeps the crossing gap clear of the bottom arrowheads on interleaved leaf links', () => {
  const view = layoutTree(diagram('[S a <>3 b <>4 c d]'));
  const routes = view.edges.flatMap(e => e.movement ?? []);
  expect(routes.map(r => r.sections.length)).toEqual([1,2]);
  const [first, last] = routes[1].sections;
  expect(first[1].y - first[0].y).toBeGreaterThan(8);
  expect(last.at(-2)!.y - last.at(-1)!.y).toBeGreaterThan(8);
  checkBranches(view);
});

it('keeps the crossing gap clear of the unmarked origin on a taller leaf',()=>{
  const view=layoutTree(diagram('[S a ->3 b|text ->4 c d]'));
  const moves=view.edges.filter(e=>e.movement);
  expect(moves.map(e=>e.movement!.sections.length)).toEqual([1,2]);
  expect(treeStroke(moves[1])[1].y-moves[1].y1).toBeGreaterThan(8);
  checkBranches(view);
});

it('leaves a gap only on the second interleaved movement in previews and exports', () => {
  const tree = diagram(crossing);
  const layout = layoutTree(tree);
  checkBranches(layout);
  const code = treeLatex(tree);
  const svg = treeSvg(layout, { line: '#555' });
  const arrows = layout.edges.filter(e => e.movement);
  expect(arrows.map(e => e.movement!.sections.length)).toEqual([1, 2]);
  for (const edge of arrows) {
    const moves = treeStroke(edge).filter(step => step.move);
    expect(moves).toHaveLength(edge.movement!.sections.length);
    expect(svg).toContain(treeEdgePath(edge));
    for (const {x,y} of moves) expect(code).toContain('(' + Number((x*.7).toFixed(3)) + ',' + Number((y*.7).toFixed(3)) + ')');
  }
  tree.analysis!.display!.arrows = false;
  expect(layoutTree(tree).edges.every(e => !e.movement && !e.arrow)).toBe(true);
  expect(treeLatex(tree)).not.toContain('lf-base');
});

it('retains the routed turns when a tall diagram switches to coordinate TikZ', () => {
  const tree = diagram('[CP [DP₁ who] [VP [V saw] ' + '[P '.repeat(340) + 't₁' + ']'.repeat(340) + ']]');
  const code = treeLatexDocument(tree);
  expect(code).toContain('\\begin{tikzpicture}');
  const path = code.split('\n').find(line => line.includes('\\draw[->'))!;
  expect(path.match(/ -- /g)).toHaveLength(3);
  expect(path).not.toContain('controls');
});
