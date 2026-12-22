import { expect, it } from 'vitest';
import { drawTree, treeText } from '../src/shared/tree';

it.each([
  ['I had the documents printed yesterday.', ['2 had 0 root', '4 documents 2 obj', '5 printed 2 xcomp', '6 yesterday 5 advmod']],
  ['They got their car repaired before leaving.', ['2 got 0 root', '4 car 2 obj', '5 repaired 2 xcomp']],
  ['I had seen the lawn.', ['2 had 3 aux', '3 seen 0 root', '5 lawn 3 obj']],
  ['She has new plans and he has time to finish them.', ['7 has 2 conj', '8 time 7 obj', '10 finish 8 acl']],
  ['To avoid a delay, Maya had the portrait painted by a local artist.', ['2 avoid 7 advcl', '6 Maya 7 nsubj', '7 had 0 root', '10 painted 7 xcomp', '14 artist 10 obl:agent']],
  ['To reduce noise, the gardener kept the machine under the canopy.', ['2 reduce 7 advcl', '6 gardener 7 nsubj', '7 kept 0 root']],
  ['I have a friend who drives from central Phoenix to visit us.', ['2 have 0 root', '4 friend 2 obj', '6 drives 4 acl:relcl', '11 visit 6 advcl']],
  ['They put the box under the bench to hide it.', ['4 box 2 obj', '7 bench 2 obl', '9 hide 2 advcl']],
  ['She persuaded Frank to volunteer at the shelter.', ['3 Frank 2 obj', '5 volunteer 2 xcomp', '6 at 8 case']],
  ['They wanted a guide for visiting students to read.', ['4 guide 2 obj', '5 for 9 mark', '7 students 9 nsubj', '9 read 4 acl']],
  ['A route of 15 km was marked.', ['4 15 5 nummod', '5 km 2 nmod', '7 marked 0 root']],
  ['The route has fewer km of tunnels than the old line.', ['3 has 0 root', '5 km 3 obj', '7 tunnels 5 nmod']],
  ['We met at Bain Café after work.', ['2 met 0 root', '3 at 4 case', '4 Bain 2 obl']],
  ['The editor said that cameras were permitted.', ['4 that 7 mark', '5 cameras 7 nsubj:pass', '7 permitted 3 ccomp']],
  ['The data provide support that trees can recover.', ['4 support 3 obj', '5 that 8 mark', '6 trees 8 nsubj', '8 recover 4 acl']],
  ['The news that surprised us spread quickly.', ['3 that 4 nsubj', '4 surprised 2 acl:relcl', '6 spread 0 root']],
  ['She bought that camera.', ['3 that 4 det', '4 camera 2 obj']],
  ['The claim that rocket seeds had survived seemed plausible.', ['3 that 7 mark', '4 rocket 5 compound', '5 seeds 7 nsubj', '7 survived 2 acl']],
  ['I saw that she had left.', ['2 saw 0 root', '6 left 2 ccomp']],
  ['Maya noticed that the gate opened.', ['2 noticed 0 root', '6 opened 2 ccomp']],
  ['Which records did the editor review?', ['2 records 6 obj', '3 did 6 aux', '5 editor 6 nsubj', '6 review 0 root']],
  ['Who did the final review?', ['1 Who 2 nsubj', '2 did 0 root', '5 review 2 obj']],
  ['Wheat is grown locally.', ['1 Wheat 3 nsubj:pass', '2 is 3 aux:pass', '3 grown 0 root']],
  ['There might have been a delay.', ['1 There 4 expl', '4 been 0 root', '6 delay 4 nsubj']],
  ['There have been tensions with the group with new work arriving this week.', ['1 There 3 expl', '3 been 0 root', '4 tensions 3 nsubj']],
  ['The editor told us there was a call but that no errors had been reported.', ['4 us 3 iobj', '5 there 6 expl', '6 was 3 ccomp', '12 errors 15 nsubj:pass', '14 been 15 aux:pass', '15 reported 6 conj']],
  ['That no errors had been reported surprised the editor.', ['3 errors 6 nsubj:pass', '6 reported 7 csubj', '7 surprised 0 root']],
  ['Police arrested the suspect and questioned the witness.', ['4 suspect 2 obj', '6 questioned 2 conj', '8 witness 6 obj']],
  ['This card gives an allowance that can be withdrawn from ATMs in order to buy uniforms.', ['6 that 9 nsubj:pass', '9 withdrawn 5 acl:relcl', '10 from 11 case', '11 ATMs 9 obl', '12 in 15 mark', '13 order 12 fixed', '14 to 12 fixed', '15 buy 9 advcl']],
  ['She said that the money was withdrawn.', ['3 that 7 mark', '5 money 7 nsubj:pass', '7 withdrawn 2 ccomp']],
  ['I want a pet that she will let me have.', ['4 pet 2 obj', '5 that 10 obj', '8 let 4 acl:relcl', '9 me 8 obj', '10 have 8 xcomp']],
  ['What did she let the children read?', ['1 What 7 obj', '2 did 4 aux', '6 children 4 obj', '7 read 4 xcomp']],
  ['They let the children play outside.', ['4 children 2 obj', '5 play 2 xcomp', '6 outside 5 advmod']],
])('preserves the independent predicate and selected constituents in %s', (source, expected) => {
  expect(treeText(drawTree(source, 'dependency')).split('\n')).toEqual(expect.arrayContaining(expected));
});

it('keeps the shared passive auxiliary and an argument gap under each lexical participle', () => {
  const source = 'The seeds can be flown and stored.';
  const phrase = treeText(drawTree(source, 'constituency')).replace(/\n\s*/gu, ' ');
  expect(phrase).toContain('[VP [VB be] [VP [VP [VBN flown] t₁] [CC and] [VP [VBN stored] t₁]]]');
  const dependencies = treeText(drawTree(source, 'dependency')).split('\n');
  expect(dependencies).toEqual(expect.arrayContaining(['2 seeds 5 nsubj:pass', '3 can 5 aux', '4 be 5 aux:pass', '7 stored 5 conj']));
});

it('retains the object trace under the bare causative complement', () => {
  const phrase = treeText(drawTree('I want a pet that she will let me have.', 'constituency')).replace(/\n\s*/gu, ' ');
  expect(phrase).toContain('[WHNP [WDT that₁]]');
  expect(phrase).toContain('[NP [PRP me]] [VP [VB have] t₁]');
});

it('raises perfect have to T and keeps causative have in V', () => {
  const project = (source: string) => treeText(drawTree(source, 'xbar')).replace(/\n\s*/gu, ' ');
  expect(project('I had finished the report.')).toContain("[T' [T had₁] [VP [V' [V t₁]");
  expect(project('I had the reports printed.')).toContain("[T' [T past] [VP [V' [V had]");
});
