import { strict as assert } from 'node:assert';
import test from 'node:test';
import { dependencyInput, dependencyResult, singleRootHeads } from '../public/tree-parser/dependency-decoder-v1.js';

function valid(heads) {
  if (heads.slice(1).filter(h => h === 0).length !== 1) return false;
  for (let i = 1; i < heads.length; i++) {
    let x = i;
    for (let depth = 0; x; depth++) {
      if (depth >= heads.length || !Number.isInteger(heads[x])) return false;
      x = heads[x];
    }
  }
  return true;
}

// Exhaustive reference search independent of the graph decoder.
function bestScore(matrix) {
  const heads = Array(matrix.length).fill(0);
  let best = -Infinity;
  function search(i, score) {
    if (i === matrix.length) {
      if (valid(heads) && score > best) best = score;
      return;
    }
    for (let h = 0; h < matrix.length; h++) if (h !== i) {
      heads[i] = h;
      search(i + 1, score + matrix[i][h]);
    }
  }
  search(1, 0);
  return best;
}

test('maximizes single-root scores including cycles, ties and competing roots', () => {
  let seed = 514;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
  for (let size = 2; size <= 6; size++) {
    for (let k = 0; k < 25; k++) {
      const matrix = Array.from({length:size}, () => Array.from({length:size}, () => k ? random() % 17 - 8 : 0));
      const heads = singleRootHeads(Float32Array.from(matrix.flat()), size);
      assert.ok(valid(heads));
      assert.equal(heads.reduce((sum, h, i) => sum + (i ? matrix[i][h] : 0), 0), bestScore(matrix));
    }
  }
});

test('rejects missing, excessive and non-finite graph inputs', () => {
  assert.throws(() => singleRootHeads([0], 1));
  assert.throws(() => singleRootHeads([1], 3));
  assert.throws(() => singleRootHeads([1,2,NaN,4], 2));
  assert.throws(() => singleRootHeads(new Float32Array(258 * 258), 258));
});

const token = (i, text) => [i, text, text, 'X', 'XX', '_', '0', 'root', '_', 'SpaceAfter=No'].join('\t');

test('keeps multiword ranges, original lemmas and token metadata while replacing predicted columns', () => {
  const raw = ['# sent_id = test', "1-2\tcan't\t_\t_\t_\t_\t_\t_\t_\t_", token(1, 'ca'), token(2, "n't"), token(3, 'go')].join('\n');
  const parsed = dependencyInput(raw);
  const meta = { upos:['AUX','PART','VERB'], xpos:['MD','RB','VB'], feats:{Polarity:['_','_','_','_','Neg']}, labels:['aux','advmod','root'] };
  const scores = new Float32Array(16);
  scores[7] = scores[11] = scores[12] = 1;
  const relations = new BigInt64Array(16);
  relations[11] = 1n;
  relations[12] = 2n;
  const tags = BigInt64Array.from([0n,0n,2n, 1n,1n,4n, 2n,2n,2n]);
  const result = dependencyResult(parsed, meta, {tags,scores,relations}).split('\n');
  assert.deepEqual(result.slice(0,2),raw.split('\n').slice(0,2));
  assert.equal(result[2], '1\tca\tca\tAUX\tMD\t_\t3\taux\t_\tSpaceAfter=No');
  assert.equal(result[3], "2\tn't\tn't\tPART\tRB\tPolarity=Neg\t3\tadvmod\t_\tSpaceAfter=No");
  assert.equal(result[4], '3\tgo\tgo\tVERB\tVB\t_\t0\troot\t_\tSpaceAfter=No');
  relations[12] = 1n;
  assert.throws(() => dependencyResult(dependencyInput(raw), meta, {tags,scores,relations}), /TREE_MODEL_HEAD/);
});

test('preserves a main predicate when the new analysis promotes a leading account to root', () => {
  const meta = { upos:['PROPN'], xpos:['NNP'], feats:{}, labels:['dep','root'] };
  function project(words, previous, next) {
    const n = words.length + 1;
    const input = words.map((word, i) => i === previous ? token(i+1,word)
      : token(i+1,word).replace('\t0\troot\t','\t'+(previous+1)+'\tdep\t')).join('\n');
    const scores = new Float32Array(n*n);
    const relations = new BigInt64Array(n*n);
    words.forEach((_,i) => { scores[(i+1)*n+(i === next ? 0 : next+1)] = 1; });
    relations[(next+1)*n] = 1n;
    return dependencyResult(dependencyInput(input), meta, { tags:new BigInt64Array(words.length*2), scores, relations });
  }
  assert.equal(project(['@Ada', 'Birds', 'sing'],2,0),'');
  assert.equal(project(['@Kit', '@Sam', 'Thanks'],2,1),'');
  assert.ok(project(['@Ada', 'left'],0,1));
  assert.ok(project(['@Ada'],0,0));
  assert.ok(project(['Birds', 'sing'],1,0));
  assert.ok(project(['Ask', '@Ada'],0,1));
});

test('declines split sentences, empty inputs and excessive character padding', () => {
  assert.throws(() => dependencyInput(token(1,'a')+'\n\n'+token(1,'b')));
  assert.throws(() => dependencyInput(''));
  assert.throws(() => dependencyInput(Array.from({length:100},(_,i)=>token(i+1,'a'.repeat(86))).join('\n')));
});

test('retags one sentence interrupted at a title, clause delimiter or closing reference', () => {
  const sep = '\n\n# sent_id = 2\n';
  const title = token(1,'Prof') + '\n' + token(2,'.') + sep
    + token(1,'Chen').replace('\tX\t','\tPROPN\t') + '\n' + token(2,'spoke');
  const fields = dependencyInput(title,'Prof. Chen spoke').tokens.map(t=>t.fields.slice(0,3));
  assert.deepEqual(fields,[['1','Prof.','Prof.'],['2','Chen','Chen'],['3','spoke','spoke']]);
  const clause = token(1,'Wait')+'\n'+token(2,',')+sep+token(1,'please');
  assert.deepEqual(dependencyInput(clause,'Wait, please').tokens.map(t=>t.fields[0]),['1','2','3']);
  const citation = token(1,'Done')+'\n'+token(2,'.')+sep+[token(1,'['),token(2,'2'),token(3,']')].join('\n');
  assert.equal(dependencyInput(citation,'Done. [2]').tokens.length,5);
  assert.throws(()=>dependencyInput(citation+'\n'+token(4,'More'),'Done. [2] More'));
});

test('does not retag two independent sentences, paragraphs, or an ambiguous multiword range as one', () => {
  const first = token(1,'Stop')+'\n'+token(2,'?')+'\n\n';
  assert.throws(()=>dependencyInput(first+token(1,'Leave'),'Stop? Leave'));
  const speaker = ['2','Kim','Kim','PROPN','NNP','_','1','obj','_','_'].join('\t');
  const report = ['1','asked','ask','VERB','VBD','_','0','root','_','_'].join('\t')+'\n'+speaker;
  assert.equal(dependencyInput(first+report,'Stop? asked Kim').tokens.length,4);
  assert.throws(()=>dependencyInput(first+report.replace('asked','Asked'),'Stop? Asked Kim'));
  assert.throws(()=>dependencyInput(first+report.replace('asked\task','visited\tvisit'),'Stop? visited Kim'));
  const soft = token(1,'Wait')+'\n'+token(2,',')+'\n\n';
  assert.throws(()=>dependencyInput(soft+token(1,'Thanks'),'Wait,\nThanks'));
  assert.throws(()=>dependencyInput(soft+'# newpar\n'+token(1,'Thanks'),'Wait, Thanks'));
  assert.throws(()=>dependencyInput(soft+"1-2\tcan't\t_\t_\t_\t_\t_\t_\t_\t_\n"+token(1,'ca')+'\n'+token(2,"n't"),"Wait, can't"));
});

function segment(rows) {
  return rows.map(([word, pos, tag = '_', joined = false, lemma = word], i) =>
    [i+1, word, lemma, pos, tag, '_', 0, 'root', '_', joined ? 'SpaceAfter=No' : '_'].join('\t')).join('\n');
}

test('restarts inside a name, an embedded title, parentheses or a citation require local boundary evidence', () => {
  const name = word => [word, 'PROPN', 'NNP'];
  const verb = word => [word, 'VERB', 'VBD'];
  const join = (left, right, source) => dependencyInput(segment(left) + '\n\n' + segment(right), source);
  const title = [['The', 'DET'], name('Green'), name('Bay'), ['!', 'PUNCT']];
  const continuation = [['show', 'NOUN'], verb('started')];
  const input = join(title, continuation, 'The Green Bay! show started');
  assert.equal(input.resegmented, true);
  assert.deepEqual(input.tokens.map(({fields}) => fields[0]), ['1','2','3','4','5','6']);
  assert.ok(join([name('Ada')], [name('King'), verb('arrived')], 'Ada King arrived').resegmented);
  assert.ok(join([name('Dr.')], [name('Jones'), verb('arrived')], 'Dr. Jones arrived').resegmented);
  assert.ok(join([name('Ari'),name('C.')], [name('Bell')], 'Ari C. Bell').resegmented);
  assert.ok(join([name('Fig.')], [['6','NUM']], 'Fig. 6').resegmented);
  assert.ok(join([name('U.S.')], [name('Steel'), verb('grew')], 'U.S. Steel grew').resegmented);
  assert.ok(join([['Note','NOUN'], [':','PUNCT']], [name('Ana'), verb('left')], 'Note: Ana left').resegmented);
  assert.ok(join([['(','PUNCT'], ['when','ADV'], ['?','PUNCT']],
    [['in','ADP'], ['June','PROPN'], [')','PUNCT']], '(when? in June)').resegmented);
  const cite = [name('Lee'), ['et','X'], ['al','X','FW',true], ['.','PUNCT']];
  const end = [['[','PUNCT'], ['13','X'], [']','PUNCT'], [')','PUNCT']];
  assert.equal(join(cite, end, 'Lee et al. [13])').tokens[2].fields[1], 'al.');
  assert.throws(() => join(cite, [['[','PUNCT'], name('Ana'), [']','PUNCT'], verb('left')], 'Lee et al. [Ana] left'));
  assert.throws(() => join([name('Kim'),verb('visited'),name('U.S.')], [name('Lee'),verb('left')], 'Kim visited U.S. Lee left'));
  assert.throws(() => join([verb('Call'),name('Jan'),name('B.')], [name('Sam'),verb('left')], 'Call Jan B. Sam left'));
  assert.throws(() => join([name('Fig.')], [name('Ari'),verb('left')], 'Fig. Ari left'));
  assert.throws(() => join([name('They'),verb('saw'), ...title], continuation, 'They saw The Green Bay! show started'));
  assert.throws(() => join(title, [['show','NOUN']], 'The Green Bay! show'));
});

test('requires matched quotes, a local reporting predicate, or a complete run of numeric references', () => {
  const quote = segment([['“','PUNCT']]);
  const body = segment([['She','PRON'], ['won','VERB','VBD'], ['!','PUNCT']]);
  const text = body+'\n'+token(4,'”').replace('\tX\t','\tPUNCT\t');
  const name = '1\tSam\tSam\tPROPN\tNNP\t_\t2\tnsubj\t_\t_';
  const verb = '2\twhispered\twhisper\tVERB\tVBD\t_\t0\troot\t_\t_';
  const speaker = name+'\n'+verb;
  const speech = segment([['“','PUNCT'],['She','PRON'],['won','VERB','VBD'],['!','PUNCT'],['”','PUNCT']]);
  assert.ok(dependencyInput(quote+'\n\n'+text,'“ She won!”').resegmented);
  assert.throws(() => dependencyInput(quote+'\n\n'+body,'“ She won!'));
  assert.ok(dependencyInput(speech+'\n\n'+speaker,'“She won!” Sam whispered').resegmented);
  assert.throws(() => dependencyInput(speech+'\n\n'+speaker.replaceAll('whisper','walk'),'“She won!” Sam walked'));
  assert.throws(() => dependencyInput(speech+'\n\n'+speaker+'\n'+token(3,'no').replace('0\troot','2\tccomp'),'“She won!” Sam whispered no'));
  const citations = segment([['[','PUNCT'], ['1','NUM'], [']','PUNCT'], ['[','PUNCT'], ['6','NUM'], [']','PUNCT']]);
  assert.ok(dependencyInput(body+'\n\n'+citations,'She won! [1][6]').resegmented);
  assert.throws(() => dependencyInput(body+'\n\n'+citations+'\n'+token(7,'Then'),'She won! [1][6] Then'));
});

test('matches shortened years without consuming quotes or feet and inches', () => {
  const year = [["'",'PUNCT','\x60\x60',true], ['84','NUM','CD']];
  const words = (rows, source) => dependencyInput(segment(rows), source).tokens.map(t=>t.fields[1]);
  assert.deepEqual(words([['in','ADP'],...year],"in '84"),['in',"'84"]);
  assert.deepEqual(words([['June','PROPN'],['of','ADP'],...year],"June of '84"),['June','of',"'84"]);
  assert.deepEqual(words([['in','ADP'],...year,["'",'PUNCT']],"in '84'"),['in',"'","84","'"]);
  assert.deepEqual(words([['5','NUM'],["'",'PUNCT','_',true],['10','NUM'],['"','PUNCT']], "5'10\""),['5',"'",'10','"']);
  assert.deepEqual(words([['in','ADP'],...year],"in ' 84"),['in',"'","84"]);
});

test('restores bound spellings and interruptions only when both input and token metadata agree', () => {
  const parts = (rows, source) => dependencyInput(segment(rows), source).tokens.map(t => t.fields[1]);
  const stem = (word, pos = 'NOUN') => [word,pos,'_',true];
  const prefix = [stem('non-'), ['verbal','ADJ']];
  assert.deepEqual(parts(prefix, 'non-verbal'), ['non-verbal']);
  assert.deepEqual(parts(prefix, 'non- verbal'), ['non-','verbal']);
  assert.deepEqual(parts(prefix, 'non-verbal cues'), ['non-','verbal']);
  assert.deepEqual(parts([stem('pre-'), ['and','CCONJ']], 'pre-and'), ['pre-','and']);
  assert.deepEqual(parts([['non-','NOUN'], ['verbal','ADJ']], 'non-verbal'), ['non-','verbal']);
  const cut = [stem('rec'), ['-','PUNCT'], ['record','VERB']];
  assert.deepEqual(parts(cut,'rec- record'), ['rec-','record']);
  assert.deepEqual(parts(cut,'rec - record'), ['rec','-','record']);
  assert.deepEqual(parts([stem('well'),stem('-', 'PUNCT'),['known','ADJ']], 'well-known'), ['well','-','known']);
  assert.deepEqual(parts([stem('slow'), ['-','PUNCT'], ['moving','ADJ']], 'slow- moving'), ['slow','-','moving']);
  const range = '1-2\tnon-verbal\t_\t_\t_\t_\t_\t_\t_\t_\n';
  const empty = '\n2.1\tcopy\tcopy\tVERB\tVB\t_\t_\t_\t2:dep\t_';
  for (const raw of [range + segment(prefix), segment(prefix) + empty]) {
    assert.equal(dependencyInput(raw, 'non-verbal').resegmented, false);
  }
});

test('repairs spurious negative and possessive splits without losing source characters', () => {
  const words = (rows, source) => dependencyInput(segment(rows), source).tokens.map(t => t.fields.slice(1,3));
  const nt = ['nt','PART','RB',false,'not'];
  assert.deepEqual(words([['exte','NOUN','NN',true], nt], 'extent'), [['extent','extent']]);
  assert.deepEqual(words([['did','AUX','VBD',true], nt], 'didnt'), [['did','did'],['nt','not']]);
  const neg = [['do','AUX','VBP',true], ['n','PART','RB',true,'not'], ['\x60t','X']];
  assert.deepEqual(words(neg, 'don\x60t'), [['do','do'],['n\x60t','not']]);
  assert.deepEqual(words([...neg.slice(0,2),["'t",'X']], "don't"), [['do','do'],["n't",'not']]);
  assert.equal(words(neg, 'do n\x60t').length, 3);
  assert.equal(words(neg, 'don \x60t').length, 3);
  const its = [['It','PRON','PRP',true], ['s','AUX','VBZ',false,'be']];
  assert.deepEqual(words([...its, ['roof','NOUN']], 'Its roof')[0], ['Its','its']);
  assert.equal(words([...its, ['raining','VERB']], 'Its raining').length, 3);
  const unit = [['six','NUM'], ['meter','NOUN','NN',true], ['s','PART','POS']];
  assert.deepEqual(words([...unit, ['wide','ADJ']], 'six meters wide')[1], ['meters','meter']);
  const possessive = [['two','NUM'], ['girl','NOUN','NN',true], ['s','PART','POS'], ['books','NOUN']];
  assert.equal(words(possessive, 'two girls books').length, 4);
  assert.equal(words([['Ann','PROPN','NNP',true], ["'s",'PART','POS'], ['work','NOUN']], "Ann's work").length, 3);
});

function decodeRows(tokens, predictions, base) {
  const n = tokens.length + 1;
  const meta = {upos:[], xpos:[], feats:{}, labels:[]};
  const scores = new Float32Array(n*n);
  const relations = new BigInt64Array(n*n);
  const tags = new BigInt64Array(2*tokens.length);
  for (const [i, fields] of tokens.entries()) {
    const [pos,tag,head,role] = predictions[i+1] ?? fields.slice(1);
    const k = (i+1)*n + head;
    scores[k] = 1;
    relations[k] = tags[2*i] = tags[2*i+1] = BigInt(i);
    meta.upos.push(pos);
    meta.xpos.push(tag);
    meta.labels.push(role);
  }
  return dependencyResult(dependencyInput(base), meta, {scores,relations,tags});
}

const priorRows = tokens => tokens.map(([word,pos,tag,head,role],i) =>
  [i+1,word,word,pos,tag,'_',head,role,'_','_'].join('\t')).join('\n');

test('recovers detached subjects only when both analyses agree on the finite root', () => {
  const rows = [
    ['Ana','PROPN','NNP',7,'nsubj'], [',','PUNCT',',',5,'punct'], ['if','SCONJ','IN',5,'mark'],
    ['I','PRON','PRP',5,'nsubj'], ['recall','VERB','VBP',7,'advcl'], [',','PUNCT',',',5,'punct'],
    ['stays','VERB','VBZ',0,'root'],
  ];
  const original = priorRows(rows);
  const decode = (changes = {}, base = original) => decodeRows(rows, {1:['PROPN','NNP',7,'vocative'],...changes}, base);
  const alternative = [...rows];
  alternative[4] = ['recall','VERB','VBP',0,'root'];
  alternative[6] = ['stays','VERB','VBZ',5,'ccomp'];
  assert.equal(decode(),original);
  for (const other of [
    decode({7:['VERB','VB',0,'root']}),
    decode({4:['PRON','PRP',7,'nsubj']}),
    decode({5:['VERB','VBP',7,'parataxis']}),
    decode({}, priorRows(alternative)),
  ]) assert.match(other, /Ana\tAna\tPROPN\tNNP\t_\t7\tvocative/u);
});

test('a detached topic following a fronted modifier needs an empty subject slot and a boundary', () => {
  const rows = [
    ['After','ADP','IN',2,'case'], ['lunch','NOUN','NN',5,'obl'], [',','PUNCT',',',2,'punct'],
    ['Mia','PROPN','NNP',5,'nsubj'], ['left','VERB','VBD',0,'root'],
  ];
  const base = priorRows(rows);
  const project = (changes = {}, source = base) => decodeRows(rows, {4:['PROPN','NNP',2,'appos'], ...changes}, source);
  assert.equal(project(),base);
  const unmarked = rows.map((row,i) => i === 2 ? ['and','CCONJ','CC',4,'cc'] : row);
  assert.match(project({},priorRows(unmarked)), /Mia\tMia\tPROPN\tNNP\t_\t2\tappos/u);
  assert.match(project({2:['NOUN','NN',5,'nsubj']}), /Mia\tMia\tPROPN\tNNP\t_\t2\tappos/u);
});

test('uses two complete predicates when a subordinate verb has absorbed the matrix subject', () => {
  const tokens = [
    ['The','DET','DT',2,'det'], ['report','NOUN','NN',3,'nsubj'], ['shows','VERB','VBZ',0,'root'],
    ['that','SCONJ','IN',6,'mark'], ['they','PRON','PRP',6,'nsubj'], ['left','VERB','VBD',3,'ccomp'],
    ['.','PUNCT','.',3,'punct'],
  ];
  const original = priorRows(tokens);
  function decode(pattern = {}, base = original) {
    return decodeRows(tokens, {
      1:['DET','DT',3,'det'], 2:['NOUN','NN',3,'compound'], 3:['NOUN','NNS',6,'nsubj'],
      6:['VERB','VBD',0,'root'], 7:['PUNCT','.',6,'punct'], ...pattern,
    }, base);
  }
  assert.equal(decode(),original);
  for (const unchanged of [
    decode({4:['ADV','RB',6,'advmod']}),
    decode({3:['NOUN','NNS',6,'obj']}),
    decode({1:['AUX','VBZ',6,'cop']}),
    decode({}, original.replace('2\tdet', '5\tdet')),
    decode({}, original.replace('2\tdet', '1\tdet')),
    decode({}, original.replace('3\tccomp', '3\tparataxis')),
  ]) assert.match(unchanged, /6\tleft\tleft\tVERB\tVBD\t_\t0\troot/u);
});
