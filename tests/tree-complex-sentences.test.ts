import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { drawModelConstituency, drawTree, treeText, type TreeDiagram } from '../src/shared/tree';
import { movementPairs } from '../src/shared/tree-movement';
import { syntaxTerminals } from '../src/shared/tree-validation';
import { posLookup } from '../src/shared/wordnet-pos';

const dictionary = (file: string) => JSON.parse(readFileSync('public/dictionary/oewn-2025/' + file + '.json', 'utf8'));
const lookup = posLookup(new Map([...'abcdefghijklmnopqrstuvwxyz0'].map(key => [key, dictionary('pos-' + key)])), dictionary('forms'));

function checkArc(tree: TreeDiagram, word: string, parent: string, role: string) {
  const token = tree.nodes.find(node => node.label === word)!;
  expect(token?.role, word).toBe(role);
  expect(tree.nodes.find(node => node.children.includes(token.id))?.label, word).toBe(parent);
}

for (const [mode, pos] of [['offline', undefined], ['dictionary', lookup]] as const) {
  const graph = (source: string) => drawTree(source, 'dependency', pos);
  const phrase = (source: string) => drawTree(source, 'constituency', pos);
  const derive = (source: string) => {
    const diagram = drawTree(source, 'ccg', pos);
    expect(diagram.nodes[0].label, source).toBe('S');
    expect(diagram.nodes.some(node => node.label === '?'), source).toBe(false);
    expect(syntaxTerminals(diagram).map(word => word.split('|')[0]).join('').replace(/\s/gu, ''), source)
      .toBe(source.replace(/\s/gu, ''));
    return treeText(diagram);
  };

  it.each([
    ['The professor who wrote the paper left early.', 'professor', 'wrote', 'left'],
    ['The student who read the letter returned yesterday.', 'student', 'read', 'returned'],
    ['The girls that played soccer left early.', 'girls', 'played', 'left'],
    ['Both the singers who performed returned yesterday.', 'singers', 'performed', 'returned'],
    ['The car that turned left reached the school.', 'car', 'turned', 'reached'],
    ['The scientist who had already left went home.', 'scientist', 'left', 'went'],
    ['The musicians who played a guitar left early.', 'musicians', 'played', 'left'],
    ['The student who played the violin went home.', 'student', 'played', 'went'],
    ['The visitors who needed help arrived early.', 'visitors', 'needed', 'arrived'],
    ['The workers who needed support left.', 'workers', 'needed', 'left'],
    ['In the morning, students who studied history met at the library.', 'students', 'studied', 'met'],
  ])(mode + ' separates the relative predicate from the matrix in %s', (source, nominal, relative, main) => {
    const tree = graph(source);
    expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe(main);
    checkArc(tree, nominal, main, 'nsubj');
    checkArc(tree, relative, nominal, 'acl:relcl');
    derive(source);
  });

  it(mode + ' keeps a direction and an auxiliary inside the relative when no main verb follows', () => {
    expect(treeText(phrase('The car that turned left.'))).toContain('[VP [VBD turned] [ADVP [RB left]]]');
    expect(treeText(phrase('The teacher who had already left.'))).toContain('[VBD had] [VP [ADVP [RB already]] [VBN left]]');
    checkArc(graph('The man who said she left early.'), 'left', 'said', 'ccomp');
    checkArc(graph('The man who said she had left.'), 'left', 'said', 'ccomp');
    checkArc(graph('The editor who said work stopped arrived late.'), 'stopped', 'said', 'ccomp');
    for (const source of ['The man who said she left arrived early.', 'The man who said that she left arrived early.']) {
      const tree = graph(source);
      checkArc(tree, 'man', 'arrived', 'nsubj');
      checkArc(tree, 'said', 'man', 'acl:relcl');
      checkArc(tree, 'left', 'said', 'ccomp');
      derive(source);
    }
  });

  it(mode + ' distinguishes an object noun from a bare infinitive before a finite predicate', () => {
    const tree = graph('The students who studied syntax because they needed help left.');
    checkArc(tree, 'students', 'left', 'nsubj');
    checkArc(tree, 'help', 'needed', 'obj');
    checkArc(tree, 'needed', 'studied', 'advcl');
    checkArc(graph('The tourists who needed help will travel.'), 'will', 'travel', 'aux');
    checkArc(graph('We help them leave.'), 'leave', 'help', 'xcomp');
    checkArc(graph('They helped cook dinner.'), 'cook', 'helped', 'xcomp');
  });

  it.each([
    ['Who, I wonder, will win?', 'wonder', 'win', 'Who', 'nsubj'],
    ['Which report, I wonder, did she submit?', 'wonder', 'submit', 'report', 'obj'],
    ['The author, I believe, wrote the book.', 'believe', 'wrote', 'author', 'nsubj'],
    ['They will, I think, arrive early.', 'think', 'arrive', 'They', 'nsubj'],
  ])(mode + ' separates the reporting aside and both its delimiters in %s', (source, aside, main, nominal, role) => {
    const tree = graph(source);
    checkArc(tree, nominal, main, role);
    checkArc(tree, aside, main, 'parataxis');
    const commas = tree.nodes.filter(node => node.label === ',');
    expect(commas).toHaveLength(2);
    expect(tree.nodes.find(node => node.label === aside)?.children).toEqual(expect.arrayContaining(commas.map(node => node.id)));
    derive(source);
  });

  it.each([
    ['What is the professor who teaches linguistics reading?', 'What', 'is', 'professor', 'teaches', 'reading'],
    ['Which novel was the doctor whom the patients trust reading after the lecture ended?', 'novel', 'was', 'doctor', 'trust', 'reading'],
    ['What will the doctor whom the patients trust recommend before the class ended?', 'What', 'will', 'doctor', 'trust', 'recommend'],
    ['What has the professor who wrote the article done?', 'What', 'has', 'professor', 'wrote', 'done'],
    ['Which report had the teacher who taught science chosen before the bell rang?', 'report', 'had', 'teacher', 'taught', 'chosen'],
    ['Which task has the woman who arrived late finished?', 'task', 'has', 'woman', 'arrived', 'finished'],
    ['What is the teacher who loves reading doing?', 'What', 'is', 'teacher', 'loves', 'doing'],
    ['What has the teacher you met written?', 'What', 'has', 'teacher', 'met', 'written'],
  ])(mode + ' matches the operator across a relative in %s', (source, object, aux, subject, relative, main) => {
    for (const text of [source, source.slice(0, -1)]) {
      const tree = graph(text);
      expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe(main);
      checkArc(tree, object, main, 'obj');
      checkArc(tree, aux, main, 'aux');
      checkArc(tree, subject, main, 'nsubj');
      checkArc(tree, relative, subject, 'acl:relcl');
      for (const end of ['ended', 'rang']) if (text.endsWith(end)) checkArc(tree, end, main, 'advcl');
      derive(text);
    }
  });

  it.each([
    ['Who is the author who wrote the book?', 'Who', 'author', 'wrote'],
    ['Who is the artist Mary admires?', 'Who', 'artist', 'admires'],
    ['Who is the teacher who loves reading?', 'Who', 'teacher', 'loves'],
    ['Who is the person who saw him leaving?', 'Who', 'person', 'saw'],
    ['Who is the man they both know?', 'Who', 'man', 'know'],
    ['What is the book he is reading?', 'What', 'book', 'reading'],
    ['What is the paper he read before the class started?', 'What', 'paper', 'read'],
  ])(mode + ' keeps the predicate inside the relative in %s', (source, wh, nominal, relative) => {
    const tree = graph(source);
    expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe(wh);
    checkArc(tree, 'is', wh, 'cop');
    checkArc(tree, nominal, wh, 'nsubj');
    checkArc(tree, relative, nominal, 'acl:relcl');
    derive(source);
  });

  it(mode + ' distinguishes an embedded wh predicate from a clausal predicate', () => {
    const embedded = 'I know what it is.';
    const question = graph(embedded);
    checkArc(question, 'what', 'know', 'ccomp');
    checkArc(question, 'it', 'what', 'nsubj');
    checkArc(question, 'is', 'what', 'cop');
    derive(embedded);
    const source = 'The question is where they live.';
    const clause = graph(source);
    checkArc(clause, 'question', 'live', 'nsubj:outer');
    checkArc(clause, 'they', 'live', 'nsubj');
    checkArc(clause, 'is', 'live', 'cop');
    derive(source);
  });

  it(mode + ' separates coordination of verbs, clauses and interrogative complements', () => {
    const verbs = 'I knew what it was and told him that it was wrong.';
    const tree = graph(verbs);
    checkArc(tree, 'told', 'knew', 'conj');
    checkArc(tree, 'him', 'told', 'iobj');
    checkArc(tree, 'wrong', 'told', 'ccomp');
    const clauses = 'I know who she is and I admire her.';
    checkArc(graph(clauses), 'admire', 'know', 'conj');
    const questions = 'She knows who he is and where he lives.';
    const parallel = graph(questions);
    checkArc(parallel, 'who', 'knows', 'ccomp');
    checkArc(parallel, 'lives', 'who', 'conj');
    checkArc(parallel, 'and', 'lives', 'cc');
    for (const source of [verbs, clauses, questions]) derive(source);
  });

  it(mode + ' types coordinated relatives as modifiers of the same noun', () => {
    const source = 'The artist who played the guitar and who wrote the song returned.';
    const tree = graph(source);
    checkArc(tree, 'artist', 'returned', 'nsubj');
    checkArc(tree, 'played', 'artist', 'acl:relcl');
    checkArc(tree, 'wrote', 'played', 'conj');
    expect(derive(source).split('who|(NP\\NP)/(S\\NP)')).toHaveLength(3);
  });

  it(mode + ' distinguishes copular subjects, predicates and floating quantifiers', () => {
    checkArc(graph('What is that?'), 'that', 'What', 'nsubj');
    checkArc(graph('What is wrong?'), 'What', 'wrong', 'nsubj');
    checkArc(graph('Who is a doctor?'), 'Who', 'doctor', 'nsubj');
    checkArc(graph('Is the man they saw a doctor?'), 'man', 'doctor', 'nsubj');
    checkArc(graph('The author, who wrote the book, smiled.'), 'wrote', 'author', 'acl:relcl');
    checkArc(graph('What was the man who arrived after class asked?'), 'was', 'asked', 'aux:pass');
    const relative = graph('Who is the author that they all admire?');
    checkArc(relative, 'that', 'admire', 'obj');
    checkArc(relative, 'admire', 'author', 'acl:relcl');
    checkArc(relative, 'all', 'they', 'det');
    checkArc(graph('We both believe that she works.'), 'both', 'We', 'det');
    checkArc(graph('They have all left.'), 'all', 'left', 'advmod');
    checkArc(graph('They have all the books.'), 'all', 'books', 'det:predet');
  });

  it.each([
    ['The students who studied syntax left before the bell rang.', 'left', 'left'],
    ['The students who studied syntax before the bell rang left.', 'left', 'studied'],
    ['The students who studied syntax before the bell rang will travel.', 'travel', 'studied'],
    ['Students who studied left before the bell rang.', 'left', 'left'],
    ['At dawn, the students who studied left before the bell rang.', 'left', 'left'],
    ['When she arrived, the students who studied syntax left before the bell rang.', 'left', 'left'],
    ['Yesterday, the students who studied left before the bell rang.', 'left', 'left'],
    ['To save time, the students who studied left before the bell rang.', 'left', 'left'],
  ])(mode + ' distinguishes both scopes of the same temporal clause in %s', (source, root, host) => {
    const tree = graph(source);
    expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe(root);
    checkArc(tree, 'rang', host, 'advcl');
    checkArc(tree, 'before', 'rang', 'mark');
    checkArc(tree, 'bell', 'rang', 'nsubj');
    checkArc(tree, 'studied', source.startsWith('Students') ? 'Students' : 'students', 'acl:relcl');
    derive(source);
  });

  it(mode + ' preserves predicate valency at competing participle boundaries', () => {
    const object = graph('The terms that the team is demanding are unreasonable.');
    checkArc(object, 'that', 'demanding', 'obj');
    checkArc(object, 'is', 'demanding', 'aux');
    checkArc(graph('The teacher is engaging the students.'), 'students', 'engaging', 'obj');
    checkArc(graph('The lecture was interesting.'), 'was', 'interesting', 'cop');
    checkArc(graph('She was tired this morning.'), 'was', 'tired', 'cop');
    checkArc(graph('The article that was published last year won.'), 'was', 'published', 'aux:pass');
    checkArc(graph('The students returned them before the library closed.'), 'closed', 'returned', 'advcl');
    checkArc(graph('What she bought was a book.'), 'bought', 'book', 'csubj');
  });

  it.each([
    ['The movie that they watched was popular.', 'movie', 'watched'],
    ['The song that the students sang was nice.', 'song', 'sang'],
    ['We bought the goods that she carried in her bag.', 'goods', 'carried'],
    ['She read the book he wrote in school.', 'book', 'wrote'],
    ['Mary saw the movie her sister recommended.', 'movie', 'recommended'],
    ['They found the funds they needed.', 'funds', 'needed'],
  ])(mode + ' recovers a licensed object relative in %s', (source, noun, verb) => {
    const tree = phrase(source);
    expect(movementPairs(tree.nodes, tree.root)).toHaveLength(1);
    expect(treeText(tree)).toContain(verb + '] t₁');
    const dep = graph(source);
    checkArc(dep, verb, noun, 'acl:relcl');
    if (source.includes(' that ')) checkArc(dep, 'that', verb, 'obj');
    derive(source);
  });

  it(mode + ' preserves selected propositions and distinguishes a location from an embedded question', () => {
    for (const source of [
      'They announced on Tuesday that the policy had changed.',
      'They believed the rumor that he ran.',
      'The teacher told us that she would leave.',
      'The evidence that they slept was surprising.',
    ]) {
      const tree = phrase(source);
      expect(treeText(tree)).toContain('[IN that]');
      expect(movementPairs(tree.nodes, tree.root), source).toHaveLength(0);
    }
    checkArc(graph('The team worked in an area where the disease was common.'), 'common', 'area', 'acl:relcl');
    const question = graph('I asked the guide where the students stayed.');
    checkArc(question, 'stayed', 'asked', 'ccomp');
    checkArc(question, 'guide', 'asked', 'iobj');
  });

  it.each([
    ['When reviewing reports, teachers checked the dates.', 'When', 'reviewing', 'checked'],
    ['When invited to speak, the teachers accepted.', 'When', 'invited', 'accepted'],
    ['If asked about the proposal, the mayor will explain.', 'If', 'asked', 'explain'],
    ['Although injured, the runner continued.', 'Although', 'injured', 'continued'],
    ['The team remained hopeful, even if the road became difficult.', 'even', 'became', 'remained'],
  ])(mode + ' keeps the marker and separator with their adjunct in %s', (source, marker, adjunct, predicate) => {
    const tree = graph(source);
    checkArc(tree, marker, adjunct, 'mark');
    checkArc(tree, adjunct, predicate, 'advcl');
    checkArc(tree, ',', adjunct, 'punct');
    checkArc(tree, '.', predicate, 'punct');
    derive(source);
  });

  it(mode + ' gives a noun its selected PP without absorbing a temporal adjunct', () => {
    const team = graph('The team discussed the increase in costs during the meeting.');
    checkArc(team, 'costs', 'increase', 'nmod');
    checkArc(team, 'meeting', 'discussed', 'obl');
    checkArc(graph('The manager reviewed the effect of a delay on sales.'), 'sales', 'effect', 'nmod');
    checkArc(graph('The committee examined the causes of delays in production.'), 'production', 'delays', 'nmod');
    checkArc(graph('We read much of the report.'), 'report', 'much', 'nmod');
    const alternate = graph('They chose to walk rather than wait for the train.');
    checkArc(alternate, 'wait', 'walk', 'advcl');
    checkArc(alternate, 'than', 'rather', 'fixed');
  });

  it(mode + ' keeps purpose adjuncts, controllers, selected infinitives and calendar modifiers apart', () => {
    for (const [source, filler, host] of [
      ['Which book did Sam buy to help his brother?', 'book', 'buy'],
      ['Which book did Sam hope to read?', 'book', 'read'],
      ['The student that the teacher asked to leave stayed.', 'that', 'asked'],
      ['I met the teacher who they used to visit every Sunday.', 'who', 'visit'],
      ['What did you read last year?', 'What', 'read'],
    ]) {
      checkArc(graph(source), filler, host, 'obj');
      derive(source);
    }
    expect(treeText(phrase('What did you read last year?'))).toContain('read] t₁ [NP-TMP');
    checkArc(graph('Which book did Sam buy to help his brother?'), 'help', 'buy', 'advcl');
    checkArc(graph('They hired a lawyer to defend them.'), 'defend', 'hired', 'xcomp');
    const purpose = graph('To save time, they left early.');
    checkArc(purpose, 'save', 'left', 'advcl');
    checkArc(purpose, 'time', 'save', 'obj');
    checkArc(graph('To the teacher, they gave the award.'), 'To', 'teacher', 'case');
  });

  it(mode + ' keeps time, means and place distinct from an agent after passive by', () => {
    for (const [source, object, head] of [
      ['The work was completed by Friday.', 'Friday', 'completed'],
      ['The manuscript was written by hand.', 'hand', 'written'],
      ['The boy was found by the river.', 'river', 'found'],
    ]) checkArc(graph(source), object, head, 'obl');
    checkArc(graph('The papers were reviewed by three teachers.'), 'teachers', 'reviewed', 'obl:agent');
    checkArc(graph('She was certain that he had left.'), 'left', 'certain', 'ccomp');
    const tree = graph('It is important that we leave early.');
    checkArc(tree, 'It', 'important', 'expl');
    checkArc(tree, 'leave', 'important', 'csubj');
  });

  it.each([
    ['They decided not to be late.', 'decided', 'late', 'not'],
    ['She hopes not to leave early.', 'hopes', 'leave', 'not'],
    ['They agreed never to meet again.', 'agreed', 'meet', 'never'],
    ['I asked him not to be honest.', 'asked', 'honest', 'not'],
    ['He asked them not to bring the box.', 'asked', 'bring', 'not'],
  ])(mode + ' keeps a negator within the selected infinitive in %s', (source, main, embedded, modifier) => {
    const tree = graph(source);
    expect(tree.nodes.find(node => node.id === tree.root)?.label).toBe(main);
    checkArc(tree, embedded, main, 'xcomp');
    checkArc(tree, modifier, embedded, 'advmod');
    checkArc(tree, 'to', embedded, 'mark');
    derive(source);
  });

  it(mode + ' distinguishes the extracted controller from an object of the lower verb', () => {
    const controller = 'Who did she tell not to leave?';
    const theme = 'Which book did she tell him not to read?';
    expect(treeText(phrase(controller))).toContain('[VB tell] t₁ [VP [ADVP [RB not]] [TO to]');
    expect(treeText(phrase(theme))).toContain('[VB read] t₁');
    checkArc(graph(controller), 'Who', 'tell', 'obj');
    checkArc(graph(theme), 'book', 'read', 'obj');
    checkArc(graph(theme), 'him', 'tell', 'obj');
    checkArc(graph('She asked him to be honest.'), 'be', 'honest', 'cop');
    checkArc(graph('They wanted it to be true.'), 'true', 'wanted', 'xcomp');
    derive(controller);
    derive(theme);
    derive('The student that the teacher asked not to leave stayed.');
  });

  it.each([
    'The students, however, will leave early.',
    'My friends (and their teachers) may arrive.',
    'John, according to Mary, is at school.',
    'The team — a new group — has won.',
    'She said that her students, in fact, had finished.',
    'They asked him not to be late.',
    '(S (NP (PRP He)) (VP (ADVP (RB once)) (VP (MD could) (VP (VB swim)))))',
    '(S (NP (PRP him)) (ADVP (RB never)) (VP (TO to) (VP (VB be) (ADJP (JJ late)))))',
    '(SQ (VBZ Has) (NP (PRP she)) (NP (DT a) (NN plan)) (VP (VBN prepared)) (. ?))',
  ])(mode + ' preserves word order and pairs every projected head in %s', source => {
    const words = syntaxTerminals(phrase(source));
    for (const form of ['xbar', 'bare'] as const) {
      const tree = drawTree(source, form, pos);
      expect(syntaxTerminals(tree), form).toEqual(words);
      expect(tree.nodes.some(node => node.label.includes('\0'))).toBe(false);
      const pairs = movementPairs(tree.nodes, tree.root, { bare: form === 'bare' });
      const linked = new Set(pairs.map(pair => pair.trace));
      for (const node of tree.nodes) if (!node.children.length && /^t[₀-₉]+$/u.test(node.label)) expect(linked.has(node.id)).toBe(true);
    }
  });

  it(mode + ' derives lexical categories through real constituents and preserves punctuation', () => {
    expect(derive('The company investigated a mine disaster.')).toContain('mine|N/N');
    expect(derive('At dawn, all the students returned.')).toContain('all|NP/NP');
    expect(derive('The event started in March 2023.')).toContain('2023|NP\\NP');
    for (const source of [
      'Walking home, they found a dog.', 'Reading books requires patience.', 'Are they in the house?',
      'The student won a “special award.”', 'The team accepted a (much smaller) proposal yesterday.',
      'The theory (Jackson 2009) is popular.', 'We agreed on the “rules of the game”.',
    ]) derive(source);
    expect(drawTree('(S (NP (NN trees)) (NP (NN birds)))', 'ccg', pos).nodes[0].label).toBe('?');
  });
}

it('recognizes an overt finite subject and predicate mislabeled NP under a model wh operator', () => {
  const tree = drawModelConstituency('The film which they watched was long.',
    '(S1 (S (NP (NP (DT The) (NN film)) (SBAR (WHNP (WDT which)) (NP (NP (PRP they)) (VP (VBD watched))))) (VP (AUX was) (ADJP (JJ long))) (. .)))');
  expect(treeText(tree)).toContain('[WHNP [WDT which₁]] [S [NP [PRP they]] [VP [VBD watched] t₁]]');
});
