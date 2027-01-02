import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { unzipSync, zipSync } from 'fflate';
import rawReading from './fixtures/content/a1-reading.json';
import rawListening from './fixtures/content/a1-listening.json';
import { asTestLesson, correctAnswerText, gapAnswerText, savedLessonSchema, replayLessonSchema, lessonSchema, score, scoreParts } from '../src/shared/content';
import { organizePractice } from '../src/core/practiceOrganization';
import { communityZip, sha256 } from './fixtures/community-zip';
import { signedNumberReading } from './fixtures/workspace-lessons';
import { additionalCredits, previewFiles } from '../src/app/taskPreview';
import { inspectCommunityPack } from '../src/data/communityPack';

const encoder = new TextEncoder();

function packageZip(lesson: Record<string, unknown>, extra: Record<string, Uint8Array> = {}, tamper = false) {
  const files: Record<string, Uint8Array> = {
    'lessons.json': encoder.encode(JSON.stringify([lesson])),
    'sources.json': encoder.encode(JSON.stringify([{ id: lesson.sourceId, title: 'Original draft', author: 'Example author', license: 'Private use', attribution: 'Example author' }])),
    ...extra,
  };
  return communityZip(files, 'sample-lessons', lesson.targetLevel, (lesson.materials as unknown[]).length, tamper);
}

function numberQuestions(source: string, accepted = [source]) {
  const lesson = signedNumberReading(), [first, second] = lesson.materials;
  const completion = first.questions[0], gaps = second.questions[0];
  if (!('kind' in completion) || completion.kind !== 'completion' || !('gaps' in gaps)) throw Error('Expected number questions');
  first.blocks[0].text = source;
  second.blocks[0].text = source + ' and +6';
  for (const field of [completion, gaps.gaps[0]]) {
    field.answer = source;
    field.accepted = [...accepted];
    field.evidence.end = source.length;
  }
  gaps.gaps[0].maxWords = 2;
  gaps.evidence.end = second.blocks[0].text.length;
  gaps.gaps[1].evidence = { start: gaps.evidence.end - 2, end: gaps.evidence.end };
  return { lesson, completion, gaps };
}

function citedQuestions(text: string, number: string) {
  const { lesson, completion, gaps } = numberQuestions(number);
  const [first, second] = lesson.materials;
  const start = text.indexOf(number), end = start + number.length;
  gaps.gaps[0].maxWords = number.split(/\s+/).length;
  first.blocks[0].text = text;
  second.blocks[0].text = text + ' and +6';
  gaps.passage = text.slice(0, start) + '{{g1}}' + text.slice(end) + ' and {{g2}}';
  gaps.evidence.end = second.blocks[0].text.length;
  gaps.gaps[0].evidence = { start, end };
  gaps.gaps[1].evidence = { start: gaps.evidence.end - 2, end: gaps.evidence.end };
  return { lesson, completion, gaps, first, second, start, end };
}

describe('community lesson packages', () => {
  it('includes the answer matcher in the scoring fingerprint stored with attempts', () => {
    const hash = createHash('sha256');
    for (const file of ['content', 'practiceQuantity', 'answerMatching']) {
      hash.update(readFileSync(`src/shared/${file}.ts`));
    }
    expect(__LINGFERN_RULE_HASHES__.scoring).toBe(hash.digest('hex'));
  });

  it('rejects indistinguishable answers on import without invalidating existing snapshots', async () => {
    const lesson = signedNumberReading(), material = lesson.materials[0];
    const { id, blockId, hints, prompt } = material.questions[0], explanation = lesson.goal;
    const first = 'Mira walked to the railway station.', repeated = first.replace(' ', '  '), last = 'A bus stopped at a nearby bridge.';
    const common = { id, blockId, hints, prompt, evidence: { start: 0, end: first.length } };
    material.blocks[0].text = [first, first, last].join(' ');
    const spans = [first, first, last].map((text, i) => {
      const start = i * (first.length + 1);
      return { text, blockId, start, end: start + text.length };
    });
    const steps = [first, repeated, last];
    for (const item of [
      { ...common, kind: 'evidence' as const, spans, accepted: [0], explanation },
      { ...common, options: [first, repeated], answer: 0, explanations: [explanation, explanation] },
      { ...common, options: [first, '   '], answer: 0, explanations: [explanation, explanation] },
      { ...common, options: ['Mira', 'Mi\u200bra'], answer: 0, explanations: [explanation, explanation] },
      { ...common, options: ['Mira', 'Mi\u200era'], answer: 0, explanations: [explanation, explanation] },
      { ...common, options: ['سَلَام', '\u061cسَلَام'], answer: 0, explanations: [explanation, explanation] },
      { ...common, options: ['Mira', '\u2067\u202bMira\u202c\u2069'], answer: 0, explanations: [explanation, explanation] },
      { ...common, options: ['Mira', '\u2060'], answer: 0, explanations: [explanation, explanation] },
      { ...common, kind: 'matching' as const, choices: ['Bus', 'B\u00adus'], explanation,
        pairs: [{ label: 'One', answer: 'Bus' }, { label: 'Two', answer: 'B\u00adus' }] },
      { ...common, kind: 'matching' as const, choices: ['Bus', 'Train'], explanation,
        pairs: [{ label: 'Ride', answer: 'Bus' }, { label: 'Ri\ufeffde', answer: 'Train' }] },
      { ...common, kind: 'sequence' as const, steps, acceptedOrders: [steps], explanation },
      { ...common, kind: 'table' as const, rows: [first, repeated].map((label, i) => ({ label, answer: String(i), accepted: [String(i)] })), explanation },
    ]) {
      material.questions = [item];
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('COMMUNITY_LESSON');
    }
    material.questions = [{ ...common, options: ['Mira', 'mira', 'Mira!', 'سَلَام', '\u200fسلام'], answer: 0, explanations: Array(5).fill(explanation) }];
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
  });

  it('checks visible table answers without changing direction marks or saved scores', async () => {
    const lesson = signedNumberReading(), material = lesson.materials[0];
    const { id, blockId, hints, prompt } = material.questions[0];
    const name = 'مِيرا', marked = '\u2067' + name + '\u2069', price = '\u061c−٥\u200f';
    const text = material.blocks[0].text = marked + ' ' + price;
    const rows = [{ label: 'Name', answer: marked, accepted: [marked] }, { label: 'Price', answer: price, accepted: [price] }];
    material.questions = [{ id, blockId, hints, prompt, kind: 'table', rows, explanation: lesson.goal, evidence: { start: 0, end: text.length } }];
    const saved = { ...lesson, communityPackageId: 'a'.repeat(64) };
    const old = savedLessonSchema.parse(saved).materials[0].questions[0], visible = [name, '−٥'];
    expect(replayLessonSchema.parse(saved)).toEqual(saved);
    expect(scoreParts(old, visible, { rule: 'table-authored-variants-v1', correct: false }).map(part => part.correct)).toEqual([false, false]);
    expect(score(old, visible).correct).toBe(false);
    expect(score(old, [marked, price]).correct).toBe(true);
    for (const [index, row] of rows.entries()) {
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('COMMUNITY_LESSON');
      row.accepted.push(visible[index]);
    }
    const [imported] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    expect(imported.materials[0].blocks).toEqual(material.blocks);
    expect(imported.materials[0].questions).toEqual(material.questions);
    expect(score(imported.materials[0].questions[0], visible).correct).toBe(true);
  });

  it('checks invisible marks in Latin and numeric options and answers without rewriting the source', async () => {
    const lesson = signedNumberReading(), material = lesson.materials[0];
    const { id, blockId, hints, prompt } = material.questions[0], explanation = lesson.goal;
    for (const word of ['Mi\u200cra', 'Mi\u200dra', 'Mi\u034fra', 'Mi\ufe0fra', '\u034fMira', 'Mira\ufe0f',
      'Mi\u0301\u200dra', 'Mira-\u200cx', 'Mira (\u034fA)', '1\u200c2', '\u206250', '3\u200c0°C', '3\u034f0℃', '5\u200d0×4']) {
      const plain = word.replace(/\p{Default_Ignorable_Code_Point}/gu, '');
      const common = { id, blockId, hints, prompt, evidence: { start: 0, end: word.length } };
      material.blocks[0].text = word;
      material.questions = [{ ...common, options: [word, plain], answer: 0, explanations: [explanation, explanation] }];
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('COMMUNITY_LESSON');
      const accepted = [word];
      material.questions = [{ ...common, kind: 'completion', answer: word, accepted, explanation }];
      expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('COMMUNITY_LESSON');
      accepted.push(plain);
      const [imported] = (await inspectCommunityPack(packageZip(lesson))).lessons;
      expect(imported.materials[0].blocks).toEqual(material.blocks);
      expect(score(imported.materials[0].questions[0], plain).correct).toBe(true);
    }
  });

  it('requires the visible spelling to score without rewriting source text or old snapshots', async () => {
    const lesson = signedNumberReading(), material = lesson.materials[0];
    const { id, blockId, hints, prompt } = material.questions[0], word = 'co\u00adoperate';
    const text = material.blocks[0].text = word + ' and work';
    const common = { id, blockId, hints, prompt, explanation: lesson.goal, evidence: { start: 0, end: text.length } };
    const first = { answer: word, accepted: [word] }, second = { answer: 'work', accepted: ['work'] };
    for (const question of [
      { ...common, kind: 'completion' as const, ...first },
      { ...common, kind: 'table' as const, rows: [{ label: 'First', ...first }, { label: 'Last', ...second }] },
      { ...common, kind: 'gap-fill' as const, passage: '{{g1}} and {{g2}}', gaps: [
        { id: 'g1', ...first, maxWords: 1, evidence: { start: 0, end: word.length } },
        { id: 'g2', ...second, maxWords: 1, evidence: { start: text.length - 4, end: text.length } },
      ] },
    ]) {
      material.questions = [question];
      const answer = question.kind === 'completion' ? 'cooperate' : ['cooperate', 'work'];
      const saved = savedLessonSchema.parse(lesson);
      expect(score(saved.materials[0].questions[0], answer).correct).toBe(false);
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('COMMUNITY_LESSON');
      first.accepted.push('COOPERATE');
      const [imported] = (await inspectCommunityPack(packageZip(lesson))).lessons;
      expect(imported.materials[0].blocks[0].text).toBe(text);
      expect(score(imported.materials[0].questions[0], answer).correct).toBe(true);
      first.accepted.pop();
    }
  });

  it('checks visible spellings without exceeding a different gap’s word limit', async () => {
    const lesson = signedNumberReading(), material = lesson.materials[1], question = material.questions[0];
    if (!('gaps' in question)) throw Error('Expected gaps');
    lesson.targetLevel = 'B1';
    const word = 'co\u00adoperate', text = material.blocks[0].text = 'ice cream and ' + word;
    question.evidence.end = text.length;
    question.gaps[0] = { ...question.gaps[0], answer: 'ice cream', accepted: ['ice-cream'], evidence: { start: 0, end: 9 } };
    question.gaps[1] = { ...question.gaps[1], answer: word, accepted: [word], evidence: { start: 14, end: text.length } };
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('COMMUNITY_LESSON');
    question.gaps[1].accepted.push('cooperate');
    expect(score(question, ['ice-cream', 'cooperate']).correct).toBe(true);
    const [imported] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    expect(imported.materials[1].questions[0]).toEqual(question);
    expect(imported.materials[1].blocks[0].text).toBe(text);
  });

  it('rejects empty answers while preserving script-specific marks', async () => {
    const lesson = signedNumberReading(), material = lesson.materials[0], question = material.questions[0];
    const inspect = (word: string, accepted = [word]) => {
      material.blocks[0].text = word;
      Object.assign(question, { answer: word, accepted, evidence: { start: 0, end: word.length } });
      return inspectCommunityPack(packageZip(lesson));
    };
    for (const mark of ['\u2060', '\u034f', '\ufe0f', '\u3164', '\u0000', '\u{e0100}']) {
      await expect(inspect(mark)).rejects.toThrow('COMMUNITY_LESSON');
      await expect(inspect('Mira', ['Mira', mark])).rejects.toThrow('COMMUNITY_LESSON');
    }
    await expect(inspect('Mi\u0000ra', ['Mi\u0000ra', 'Mira'])).rejects.toThrow('COMMUNITY_LESSON');
    await expect(inspect('Mira', ['Mira', 'Mi\u001fra'])).rejects.toThrow('COMMUNITY_LESSON');
    for (const word of ['می\u200cروم', 'क्\u200dष', 'cafe\u0301', 'سَلَام', '✈️', '✈️fly', '👩‍🎓', '5️⃣', '恢\u{e0100}']) {
      expect((await inspect(word)).lessons[0].materials[0].questions[0]).toEqual(question);
    }
  });

  it('preserves signs in authored numbers through ZIP inspection, submission and backup', async () => {
    const { claimSession, createSession, saveWorkspaceDraft, submitWorkspace, sessions, attempts: allAttempts } = await import('../src/data/db');
    const { exportBackup, inspectBackup, importBackup } = await import('../src/data/backup');
    const raw = signedNumberReading(), pack = await inspectCommunityPack(packageZip(raw));
    const profile = crypto.randomUUID(), session = await createSession(pack.lessons[0], profile);
    const [completion, gaps] = session.lesson.materials.map(material => material.questions[0]);
    for (const answer of ['−5', '－５', '(-5).']) expect(score(completion, answer).correct).toBe(true);
    for (const answer of ['5', '+5', '±5', '∓5', '--5']) expect(score(completion, answer).correct).toBe(false);
    expect(score(gaps, ['−5', '+6']).correct).toBe(true);
    const oldHash = 'a'.repeat(64);
    await sessions.update(session.id, { ruleHashes: { scoring: oldHash } });
    await claimSession(session.id, 'owner');
    await saveWorkspaceDraft(session.id, 'owner', completion.id, '5');
    await saveWorkspaceDraft(session.id, 'owner', gaps.id, ['5', '+6']);
    const { attempts } = await submitWorkspace(session.id, 'owner');
    expect(attempts.map(a => [a.correct, a.rule])).toEqual([[false, 'completion-authored-variants-v17'], [false, 'gap-fill-exact-source-v17']]);
    const bytes = await exportBackup(profile), backup = await inspectBackup(bytes);
    const files = unzipSync(bytes), manifest = JSON.parse(new TextDecoder().decode(files['manifest.json']));
    expect(manifest.version).toBe(13);
    const activity = backup.records.syncEvents.find(event => event.type === 'growth_activity');
    expect(activity?.payload.items.map(item => item.slots)).toEqual([1, 2]);
    files['manifest.json'] = encoder.encode(JSON.stringify({ ...manifest, version: 12 }));
    await expect(inspectBackup(zipSync(files))).rejects.toThrow('BACKUP_REFERENCE');
    files['manifest.json'] = encoder.encode(JSON.stringify({ ...manifest, version: 8 }));
    await expect(inspectBackup(zipSync(files))).rejects.toThrow('BACKUP_REFERENCE');
    expect(backup.records.sessions[0].ruleHashes?.scoring).toBe(oldHash);
    expect(backup.records.attempts.map(a => a.scoringHash)).toEqual(Array(2).fill(__LINGFERN_RULE_HASHES__.scoring));
    const restored = await importBackup(backup);
    const restoredAttempts = await allAttempts.where('profileId').equals(restored).toArray();
    expect(restoredAttempts).toHaveLength(2);
    expect(restoredAttempts.every(a => a.correct === false && a.scoringHash === __LINGFERN_RULE_HASHES__.scoring)).toBe(true);
    const { readSyncEvents } = await import('../src/data/sync');
    const completions = (await readSyncEvents(profile)).filter(e => e.type === 'completion');
    expect(completions.map(e => e.payload.scoringHash)).toEqual(Array(2).fill(__LINGFERN_RULE_HASHES__.scoring));
    expect(scoreParts(gaps, attempts[1].answer, attempts[1]).map(p => p.correct)).toEqual([false, true]);
    expect(scoreParts(gaps, ['5', 'wrong'], { correct: false, rule: 'gap-fill-exact-source-v1' }).map(p => p.correct)).toEqual([true, false]);
    const old = raw.materials[0].questions[0];
    if (!('kind' in old) || old.kind !== 'completion') throw new Error('Expected completion');
    old.answer = '5';
    expect(lessonSchema.safeParse(raw).success).toBe(false);
    expect(savedLessonSchema.parse(raw)).toEqual(raw);
    old.accepted = ['5'];
    expect(lessonSchema.safeParse(raw).success).toBe(false);
  });

  it('checks both edges of numeric evidence without invalidating saved lessons', async () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], completion = first.questions[0];
    if (!('kind' in completion) || completion.kind !== 'completion') throw Error('Expected completion');
    function cite(text: string, excerpt: string, answer: string) {
      const start = text.indexOf(excerpt);
      first.blocks[0].text = text;
      Object.assign(completion, { answer, accepted: [answer], evidence: { start, end: start + excerpt.length } });
    }
    for (const [text, excerpt, answer] of [
      ['-5 and 5', '5', '5'], ['−US$5', 'US$5', '5'], ['+ £ 5.75', '5.75', '5.75'],
      ['-USD5', '5', '5'], ['+\t.25', '.25', '.25'], ['USD-,75', ',75', ',75'],
      ['5.03', '5', '5'], ['１，５００', '５００', '５００'], ['.75 kg', '75 kg', '75 kg'],
      ['2½', '2', '2'], ['2½', '½', '½'], ['2 1/2', '1/2', '1/2'], ['1 / 2', '1', '1'],
      ['The value is ١٢٫٥', '٥', '٥'], ['١٬٥٠٠', '١', '١'],
    ]) {
      cite(text, excerpt, answer);
      await expect(inspectCommunityPack(packageZip(lesson)), text).rejects.toThrow('Invalid question');
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
      expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
    }
    for (const [text, excerpt, answer] of [
      ['🙂 2½ or −US$5.', '−US$5', 'US$-5'], ['Total 5, then 6.', '5', '5'],
      ['USD-.75, USD+.50.', '+.50', '+.50'], ['2,000! Then 3.', '3', '3'],
      ['-5 and 5.', '5 and 5', '5'], ['2½ kg', '2½', '2 1/2'], ['١٢٫٥ kg', '١٢٫٥', '١٢٫٥'],
    ]) {
      cite(text, excerpt, answer);
      await expect(inspectCommunityPack(packageZip(lesson)), text).resolves.toBeDefined();
    }
  });

  it('restores older currency variants with embedded direction marks', async () => {
    const lesson = signedNumberReading(), material = lesson.materials[0];
    const answer = '−US $\u200e1.5';
    material.blocks[0].text = answer;
    Object.assign(material.questions[0], {
      answer, accepted: ['−US $1.5', 'US$-1.5'], evidence: { start: 0, end: answer.length },
    });
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
    expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
  });

  it('requires all groups in a number without joining unrelated counts', async () => {
    const lesson = signedNumberReading(), material = lesson.materials[0], q = material.questions[0];
    if (!('kind' in q) || q.kind !== 'completion') throw Error('Expected completion');
    function cite(text: string, excerpt: string, answer = excerpt) {
      const start = text.indexOf(excerpt);
      material.blocks[0].text = text;
      Object.assign(q, { answer, accepted: [answer], evidence: { start, end: start + excerpt.length } });
    }
    for (const separator of ['\u202f', '\u00a0', '\u2009', ' ', '’', "'"]) {
      const amount = ['12', '500', '321'].join(separator);
      const text = 'Total: ' + amount + ' dollars.';
      for (const part of ['12', '500', '321']) {
        cite(text, part);
        await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
        expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
        expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
        cite(text, text, part);
        expect(lessonSchema.safeParse(lesson).success).toBe(false);
      }
      cite(text, amount);
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    }
    for (const text of ['Item 12. 500 entries', '12; 500', '12 5000 by 500', '1234 500']) {
      cite(text, text.includes('5000') ? '5000' : '500');
      expect(lessonSchema.safeParse(lesson).success, text).toBe(true);
    }
  });

  it('scores the visible sign and separator inside copied amounts and keeps saved parts', () => {
    const [first, second] = signedNumberReading().materials;
    const q = first.questions[0], group = second.questions[0];
    if (!('kind' in q) || q.kind !== 'completion' || !('gaps' in group)) throw Error('Expected number questions');
    for (const mark of ['\u200b', '\u00ad', '\u2060', '\ufeff', '\u200c', '\u200d', '\u034f']) {
      for (const [left, wrong, right] of [['−', '+', '5'], ['−US $', '+US $', '5'], ['12.', '12/', '5'], ['١٢٫', '١٢/', '٥']]) {
        const original = left + mark + right, wrongAnswer = wrong + mark + right;
        q.answer = group.gaps[0].answer = original;
        q.accepted = group.gaps[0].accepted = [original, left + right];
        expect(score(q, original).correct).toBe(true);
        expect(score(q, left + right).correct).toBe(true);
        expect(score(q, wrongAnswer).correct, original).toBe(false);
        const answers = [wrongAnswer, '+6'];
        group.gaps[0].maxWords = 3;
        expect(score(group, answers).correct).toBe(false);
        if (mark !== '\ufeff') {
          const saved = { rule: 'gap-fill-exact-source-v7', correct: true };
          expect(scoreParts(group, answers, saved).map(part => part.correct)).toEqual([true, true]);
        }
      }
    }
  });

  it('retains currency signs, units and operators in authored numbers', async () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], q = first.questions[0];
    if (!('kind' in q) || q.kind !== 'completion') throw Error('Expected completion');
    for (const label of ['U.S. $', 'Rs. ', 'kr ', '$US ', '₨', '﷼', 'د.إ ', 'S/ ', 'S/. ', 'руб. ']) {
      const amount = label + '5', signed = '−' + amount;
      first.blocks[0].text = q.answer = q.accepted[0] = signed;
      q.evidence = { start: 0, end: signed.length };
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
      expect(score(q, signed).correct).toBe(true);
      for (const wrong of ['+' + amount, amount]) expect(score(q, wrong).correct, signed).toBe(false);
      q.answer = q.accepted[0] = '5';
      q.evidence.start = signed.length - 1;
      expect(lessonSchema.safeParse(lesson).success, signed).toBe(false);
      expect(replayLessonSchema.safeParse(lesson).success, signed).toBe(true);
    }
    for (const [right, wrong] of [
      ['−£5', '−€5'], ['5%', '5‰'], ['≤5', '≥5'], ['10³', '103'], ['3×4', '3÷4'], ['3∕4', '3×4'],
      ['-5', '+/-5'], ['-5', '+ / − 5'], ['+5', '−/+5'], ['-5', '+ -5'], ['➖5', '➕5'],
    ]) {
      first.blocks[0].text = q.answer = q.accepted[0] = right;
      q.evidence = { start: 0, end: right.length };
      expect(lessonSchema.safeParse(lesson).success, right).toBe(true);
      expect(score(q, wrong).correct, right).toBe(false);
      q.answer = q.accepted[0] = wrong;
      expect(lessonSchema.safeParse(lesson).success, wrong).toBe(false);
    }
  });

  it.each([['£5', '€5'], ['5%', '5‰']])('rejects conflicting units for %s on import and keeps old answers readable', async (source, wrong) => {
    const { lesson, completion, gaps } = numberQuestions(source);
    for (const field of [completion, gaps.gaps[0]]) {
      field.accepted = [wrong];
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
      expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
      expect(score(completion, source).correct).toBe(true);
      expect(score(completion, wrong).correct).toBe(false);
      expect(score(gaps, [source, '+6']).correct).toBe(true);
      expect(score(gaps, [wrong, '+6']).correct).toBe(false);
      field.accepted = [source];
    }
    gaps.gaps[0].accepted.push(wrong);
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
  });

  it.each(['The walk lasts 5 minutes.', '5 seats at £6 each.', '5\n£6', 'USD\n\n5', '5\u2029%'])(
    'rejects unprovided units for %s while keeping earlier gap scores', async text => {
      const { lesson, completion, gaps, first, second, start, end } = citedQuestions(text, '5');
      completion.evidence = { start, end };
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
      for (const [block, passage] of [[first, second], [undefined, undefined]]) {
        for (const value of ['5', '5.', '(5)', '€5', '5%', '5‰', '5°', '5％', '5$%']) {
          const valid = ['5', '5.', '(5)'].includes(value);
          expect(score(completion, value, block).correct, value).toBe(valid);
          const saved = score(gaps, [value, '+6'], passage);
          expect(saved.correct, value).toBe(valid);
          expect(scoreParts(gaps, [value, '+6'], saved, passage).map(p => p.correct)).toEqual([valid, true]);
        }
        const old = { rule: 'gap-fill-exact-source-v16', correct: true };
        expect(scoreParts(gaps, ['€5', '+6'], old, passage).map(p => p.correct)).toEqual([true, true]);
      }
    },
  );

  it('keeps only the units supplied for each authored alternative', async () => {
    const { lesson, completion, gaps, first, second, start, end } = citedQuestions('The answer is 5.', '5');
    completion.evidence = { start, end };
    completion.accepted = gaps.gaps[0].accepted = ['€5', '6', '7%'];
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    for (const value of ['5', '€5', '5€', '6', '7', '7％', '5%', '€6', '6%', '7°']) {
      const valid = ['5', '€5', '5€', '6', '7', '7％'].includes(value);
      expect(score(completion, value, first).correct, value).toBe(valid);
      expect(score(gaps, [value, '+6'], second).correct, value).toBe(valid);
    }
  });

  it('scores the cited occurrence and preserves independent alternatives', async () => {
    const { lesson, completion } = numberQuestions('5', ['5', '€6']);
    const first = lesson.materials[0], text = first.blocks[0].text = 'Fees: £5 or €5. Rate: 5%. Angle: 5°.';
    for (const expected of ['£5', '€5', '5%', '5°']) {
      const start = text.indexOf(expected) + expected.indexOf('5');
      completion.evidence = { start, end: start + 1 };
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
      for (const value of ['5', '£5', '€5', '5%', '5‰', '5°', '€6', '£6']) {
        expect(score(completion, value, first).correct, expected + ' / ' + value).toBe(['5', expected, '€6'].includes(value));
      }
    }
    expect(score(completion, '°5', first).correct).toBe(true);
    completion.answer = completion.accepted[0] = '5%';
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
  });

  it('checks each unit left beside a gap and keeps earlier scores readable', async () => {
    const { lesson, gaps } = numberQuestions('5');
    lesson.materials[1].blocks[0].text = '£5 and 5%';
    gaps.passage = '£{{g1}} and {{g2}}%';
    gaps.evidence.end = 9;
    gaps.gaps[0].evidence = { start: 1, end: 2 };
    Object.assign(gaps.gaps[1], { answer: '5', accepted: ['5'], evidence: { start: 7, end: 8 } });
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    for (const answers of [['5', '5'], ['£5', '5%'], ['5 £', '5%']]) expect(score(gaps, answers).correct).toBe(true);
    const wrong = ['€5', '5°'];
    expect(scoreParts(gaps, wrong).map(p => p.correct)).toEqual([false, false]);
    for (const rule of ['gap-fill-exact-source-v8', 'gap-fill-exact-source-v9']) {
      expect(scoreParts(gaps, wrong, { rule, correct: true }, lesson.materials[1]).map(p => p.correct)).toEqual([true, true]);
    }
    gaps.gaps[0].accepted = ['€5'];
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
    expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
    expect(score(gaps, ['£5', '5%']).correct).toBe(true);
    expect(score(gaps, ['€5', '5%']).correct).toBe(false);
  });

  it.each([['5°', '5%'], ['5%', '5°'], ['5°C', '5¢C']])('distinguishes explicit units for %s', async (source, wrong) => {
    const { lesson, completion, gaps } = numberQuestions(source);
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    expect(score(completion, wrong).correct).toBe(false);
    expect(score(gaps, [wrong, '+6']).correct).toBe(false);
    for (const rule of ['gap-fill-exact-source-v8', 'gap-fill-exact-source-v9']) {
      expect(scoreParts(gaps, [wrong, '+6'], { rule, correct: true }).map(p => p.correct)).toEqual([true, true]);
    }
    gaps.gaps[0].accepted = [wrong];
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
  });

  it.each([
    { workspace: false, unit: '£' }, { workspace: true, unit: '£' }, { workspace: true, unit: 'Ｕ\u200bＳＤ ' },
  ])('uses block units in submission, ZIP and sync (workspace=$workspace, unit=$unit)', async ({ workspace, unit }) => {
    const { resetSyncProfiles, publishPractice, receivePractice, local } = await import('./fixtures/profile-sync');
    const { db, createSession, claimSession, saveWorkspaceDraft, submitWorkspace, submit, advance, releaseSession, attempts } = await import('../src/data/db');
    const { exportBackup, inspectBackup } = await import('../src/data/backup');
    const { lesson, completion, gaps } = numberQuestions('5');
    const offset = unit.length;
    lesson.materials[0].blocks[0].text = 'Cost: ' + unit + '5.';
    completion.evidence = { start: offset + 6, end: offset + 7 };
    lesson.materials[1].blocks[0].text = unit + '5 and +6';
    gaps.evidence = { start: offset, end: offset + 8 };
    gaps.gaps[0].evidence = { start: offset, end: offset + 1 };
    gaps.gaps[1].evidence = { start: offset + 6, end: offset + 8 };
    if (!workspace) delete lesson.organization;
    const [imported] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    await resetSyncProfiles();
    try {
      const { id } = await createSession(imported, 'a');
      await claimSession(id, 'writer');
      if (workspace) {
        await saveWorkspaceDraft(id, 'writer', completion.id, '€5');
        await saveWorkspaceDraft(id, 'writer', gaps.id, ['5%', '+6']);
        await submitWorkspace(id, 'writer');
      } else {
        await submit(id, 'writer', '€5');
        await advance(id, 'writer');
        await submit(id, 'writer', ['5%', '+6']);
      }
      await releaseSession(id, 'writer');
      expect((await inspectBackup(await exportBackup('a'))).records.attempts.map(a => a.correct)).toEqual([false, false]);
      await receivePractice(await publishPractice());
      const [peer] = await local('b');
      expect(peer.status).toBe('completed');
      expect(await attempts.get(peer.id + ':' + completion.id)).toMatchObject({ correct: false });
      const saved = (await attempts.get(peer.id + ':' + gaps.id))!;
      expect(saved.correct).toBe(false);
      expect(scoreParts(gaps, saved.answer, saved, peer.lesson.materials[1]).map(p => p.correct)).toEqual([false, true]);
    } finally { await Promise.all(db.tables.map(table => table.clear())); }
  });

  it.each([
    ['5°', '5%'], ['٥٫٧٥', '٥ ٧٥'], ['5%', '5‰'], ['−US $5', 'US $5'], ['10³', '103'], ['£5', '€5'],
  ])('opens an installed lesson for %s but rejects the old variant %s on import', async (source, variant) => {
    const { createSession, db } = await import('../src/data/db');
    const { lesson, gaps } = numberQuestions(source);
    const [stored] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    const original = stored.materials[1].questions[0];
    if (!('gaps' in original)) throw Error('Expected gaps');
    original.gaps[0].accepted = gaps.gaps[0].accepted = [variant];
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
    await expect(createSession(lesson)).rejects.toThrow();
    const copy = structuredClone(stored);
    try {
      const prepared = organizePractice(stored);
      expect((await createSession(prepared)).lesson).toEqual(prepared);
      const test = asTestLesson(stored);
      expect((await createSession(test)).lesson).toEqual(test);
      expect(stored).toEqual(copy);
      expect(score(original, [variant, '+6']).correct).toBe(false);
      expect(score(original, [source, '+6']).correct).toBe(true);
      stored.materials[1].rootId = 'unscoped';
      expect(() => organizePractice(stored)).toThrow();
    } finally { await Promise.all(db.tables.map(table => table.clear())); }
  });

  it('keeps a source unit when a variant omits it and honors independently authored amounts', async () => {
    for (const equivalent of ['-5', '-5 £']) {
      const { lesson, completion, gaps } = numberQuestions('−£5', [equivalent, '€6']);
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
      for (const value of ['−£5', '-5', '-5 £', '€6', '6', '-€5', '£6']) {
        const expected = !['-€5', '£6'].includes(value);
        expect(score(completion, value).correct, value).toBe(expected);
        expect(score(gaps, [value, '+6']).correct, value).toBe(expected);
      }
    }
  });

  it.each([
    ['£1\u200b2', '£12', '€12'], ['1\u00ad2%', '12%', '12‰'],
  ])('retains the unit of a copied amount in %s', async (source, right, wrong) => {
    const { lesson, completion, gaps } = numberQuestions(source, [source, '12', '€16']);
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    for (const value of [source, '12', right, wrong, '€16', '£16']) {
      const expected = value !== wrong && value !== '£16';
      expect(score(completion, value).correct, value).toBe(expected);
      expect(score(gaps, [value, '+6']).correct, value).toBe(expected);
    }
    const saved = { rule: 'gap-fill-exact-source-v13', correct: true };
    expect(scoreParts(gaps, [wrong, '+6'], saved).map(p => p.correct)).toEqual([true, true]);
  });

  it('checks the adjacent unit of a copied amount on import and replay', async () => {
    const source = '1\u20602';
    const { lesson, completion, gaps } = numberQuestions(source, [source, '12']);
    const [first, second] = lesson.materials;
    for (const material of [first, second]) material.blocks[0].text = 'USD ' + material.blocks[0].text;
    for (const field of [completion, ...gaps.gaps]) {
      field.evidence.start += 4;
      field.evidence.end += 4;
    }
    gaps.evidence.end += 4;
    gaps.passage = 'USD ' + gaps.passage;
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    for (const field of [completion, gaps.gaps[0]]) {
      field.accepted = [source, '€12'];
      expect(lessonSchema.safeParse(lesson).success).toBe(false);
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
      expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
      for (const value of ['12', '$12', '€12']) {
        expect(score(completion, value, first).correct, value).toBe(value !== '€12');
        expect(score(gaps, [value, '+6'], second).correct, value).toBe(value !== '€12');
        expect(score(gaps, [value, '+6']).correct, value).toBe(value !== '€12');
      }
      field.accepted = [source, '12'];
    }
  });

  it('replays older numeric spellings without changing the snapshot or saved parts', async () => {
    const { claimSession, db, practiceFromHistory, saveWorkspaceDraft, settings, submitWorkspace } = await import('../src/data/db');
    const { exportBackup, inspectBackup } = await import('../src/data/backup');
    const { lesson, completion, gaps } = numberQuestions('10³', ['103', '1000']);
    const original = structuredClone(lesson), profile = crypto.randomUUID();
    try {
      await settings.put({ key: 'activeProfile', value: profile });
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
      const session = await practiceFromHistory(lesson, profile);
      await claimSession(session.id, 'owner');
      await saveWorkspaceDraft(session.id, 'owner', completion.id, '10³');
      await saveWorkspaceDraft(session.id, 'owner', gaps.id, ['10³', '+6']);
      const { attempts } = await submitWorkspace(session.id, 'owner');
      expect(attempts.map(a => [a.correct, a.rule])).toEqual([[true, 'completion-authored-variants-v17'], [true, 'gap-fill-exact-source-v17']]);
      expect(score(completion, '103').correct).toBe(false);
      expect(score(gaps, ['103', '+6']).correct).toBe(false);
      expect(score(completion, '1000').correct).toBe(true);
      expect(score(gaps, ['1000', '+6']).correct).toBe(true);
      expect(scoreParts(gaps, ['103', '+6'], { rule: 'gap-fill-exact-source-v7', correct: true }).map(p => p.correct)).toEqual([true, true]);
      expect(scoreParts(gaps, ['103', '+6'], attempts[1]).map(p => p.correct)).toEqual([false, true]);
      expect(lesson).toEqual(original);
      const backup = await inspectBackup(await exportBackup(profile));
      expect(backup.records.sessions[0]).toMatchObject({ lesson: original, contentHash: session.contentHash });
    } finally { await Promise.all(db.tables.map(table => table.clear())); }
  });

  it.each([
    ['٥٫٧٥', '٥ ٧٥', 'v5'], ['−US $5', 'US $5', 'v6'], ['2½', '21⁄2', 'v4'],
    ['−USD5', 'USD5', 'v3'], ['−£5', '£5', 'v2'], ['−5', '5', 'v1'],
  ])('scores the original %s when a restored draft only lists %s', (source, legacy, rule) => {
    const { lesson, completion, gaps } = numberQuestions(source, [legacy]);
    expect(lessonSchema.safeParse(lesson).success).toBe(false);
    expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
    expect(score(completion, source).correct).toBe(true);
    expect(score(completion, legacy).correct).toBe(false);
    expect(score(gaps, [source, '+6']).correct).toBe(true);
    const old = [legacy, '+6'];
    expect(score(gaps, old).correct).toBe(false);
    expect(scoreParts(gaps, old, { rule: 'gap-fill-exact-source-' + rule, correct: true })[0].correct).toBe(true);
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
  });

  it('shows a scorable compact spelling when an old gap variant changed meaning', () => {
    const { lesson, gaps } = numberQuestions('3 × 4', ['3÷4']);
    gaps.gaps[0].maxWords = 1;
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
    const answers = gaps.gaps.map(gapAnswerText);
    expect(answers).toEqual(['3×4', '+6']);
    expect(score(gaps, answers).correct).toBe(true);
    expect(score(gaps, ['3÷4', '+6']).correct).toBe(false);
    gaps.gaps[0].accepted.push('3×4');
    expect(score(gaps, ['3÷4', '+6']).correct).toBe(true);
  });

  it('matches each amount to its own unit in a longer citation', () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], q = first.questions[0];
    if (!('kind' in q) || q.kind !== 'completion') throw Error('Expected completion');
    const text = first.blocks[0].text = 'The bids were €5 and $6. Rates ranged from 5‰ to 6%.';
    q.evidence = { start: 0, end: text.length };
    for (const answer of ['€5', '$6', '5‰', '6%', '$5', '€6', '5%', '6‰']) {
      q.answer = q.accepted[0] = answer;
      expect(lessonSchema.safeParse(lesson).success, answer).toBe(text.includes(answer));
    }
  });

  it('keeps punctuation between adjacent amounts when matching either unit order', async () => {
    const { lesson, completion } = numberQuestions('5');
    const first = lesson.materials[0];
    for (const [text, number, unit, other] of [
      ['Bids: £5, €6.', '5', '£', '€'], ['Bids: 5 £ / 6 €.', '6', '€', '£'],
      ['Offers: £5 €6.', '5', '£', '€'], ['Rates: 5‰, 6%.', '6', '%', '‰'],
      ['Total: £5 + €6.', '5', '£', '€'], ['Total: 5£ + 6€.', '5', '£', '€'],
      ['Bids: £2½, €6.', '2½', '£', '€'],
      ['Amount: £−5 only.', '−5', '£', '€'], ['Price: 5,25 €.', '5,25', '€', '$'],
    ]) {
      first.blocks[0].text = text;
      completion.evidence = { start: 0, end: text.length };
      completion.answer = completion.accepted[0] = number;
      for (const [symbol, valid] of [[unit, true], [other, false]] as const) {
        for (const value of [symbol + number, number + ' ' + symbol]) {
          expect(score(completion, value, first).correct, text + ' / ' + value).toBe(valid);
          completion.answer = completion.accepted[0] = value;
          expect(lessonSchema.safeParse(lesson).success, text + ' / ' + value).toBe(valid);
          if (!valid) await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
          completion.answer = completion.accepted[0] = number;
        }
      }
    }
  });

  it('treats the small percent sign as a unit and replays saved gap decisions', async () => {
    const { lesson, completion, gaps } = numberQuestions('5‰');
    expect(score(completion, '5﹪').correct).toBe(false);
    const answers = ['5﹪', '+6'];
    expect(score(gaps, answers).correct).toBe(false);
    const saved = { rule: 'gap-fill-exact-source-v10', correct: true };
    expect(scoreParts(gaps, answers, saved).map(part => part.correct)).toEqual([true, true]);
    completion.answer = completion.accepted[0] = '5﹪';
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
    lesson.materials[0].blocks[0].text = '5﹪';
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    expect(score(completion, '5%').correct).toBe(true);
    expect(score(completion, '5‰').correct).toBe(false);
  });

  it.each([
    ['5%-15%', '5', '%', '‰'], ['5°+1°', '5', '°', '%'], ['5£−6€', '5', '£', '€'],
    ['£5 € 6', '5', '£', '€'], ['£5 € −6', '−6', '€', '£'], ['£5€ -6', '5', '£', '€'],
    ['5 % -15 ‰', '-15', '‰', '%'], ['5 £ 6 €', '6', '€', '£'],
    ['Cost: £\n5.', '5', '£', '€'], ['€ \r\n\t5', '5', '€', '£'],
    ['Cost: USD 5.', '5', '$', '€'], ['Cost: 5 USD.', '5', '$', '%'],
    ['Cost: U\u200bSD 5.', '5', '$', '€'], ['Cost: 5 US\u200eD.', '5', '$', '%'],
    ['金额：ＣＮＹ －5。', '－5', '￥', '€'], ['合计：+5 Ｒ\u2060ＭB。', '+5', '¥', '％'],
    ['Bids: Ｅ\u200dUR5 ＵS\u00adD6', '5', '€', '$'], ['Ｇ\u200cＢＰ\n5', '5', '£', '$'],
    ['Cost: GBP\n5.', '5', '£', '$'], ['Bids: EUR5 USD6', '5', '€', '$'],
    ['Bids: 5 GBP 6 USD', '6', '$', '£'], ['Total: CNY 5.', '5', '¥', '₩'],
    ['Cost: BRL 5.', '5', '$', '%'], ['Cost: 5 TRY.', '5', '₺', '€'],
    ['Bids: CHF 5 ARS 6', '6', '$', '£'], ['5 ₾ 6 GEL', '6', '₾', '%'],
    ['£ 1.5 × 10³ € 6', '1.5 × 10³', '£', '€'], ['USD 1.5×10^3 € 6', '1.5×10^3', '$', '€'],
    ['Rate: 5\n%.', '5', '%', '‰'], ['5\u2028°', '5', '°', '%'], ['5\r‰', '5', '‰', '%'],
    ['5\n£6', '6', '£', '€'], ['5%\n6', '5', '%', '‰'], ['5\n£ 6', '6', '£', '€'],
    ['£5 €\n6', '6', '€', '£'], ['5\n% 6€', '5', '%', '€'],
  ])('pairs units with the cited amount in %s for both exercises', async (text, number, unit, other) => {
    const { lesson, completion, gaps, first, second, start, end } = citedQuestions(text, number);
    for (const evidence of [{ start, end }, { start: 0, end: text.length }]) {
      completion.evidence = evidence;
      for (const value of [number, number + unit, unit + number, number + other, other + number]) {
        expect(score(completion, value, first).correct, value).toBe(!value.includes(other));
      }
      completion.answer = completion.accepted[0] = number + other;
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
      completion.answer = completion.accepted[0] = number;
    }
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    const wrong = [number + other, '+6'];
    expect(score(gaps, [unit + number, '+6'], second).correct).toBe(true);
    expect(score(gaps, wrong, second).correct).toBe(false);
    expect(scoreParts(gaps, wrong).map(p => p.correct)).toEqual([false, true]);
    if (/[\r\n\u2028]/.test(text)) {
      const sameLine = text.replace(/[ \t]/g, '');
      const wrapped = !sameLine.includes(number + unit) && !sameLine.includes(unit + number);
      const saved = { rule: 'gap-fill-exact-source-v12', correct: wrapped };
      expect(scoreParts(gaps, wrong, saved, second).map(p => p.correct)).toEqual([wrapped, true]);
    }
    if (text === '5%-15%') {
      const saved = { rule: 'gap-fill-exact-source-v11', correct: true };
      expect(scoreParts(gaps, wrong, saved, second).map(p => p.correct)).toEqual([true, true]);
    }
    gaps.gaps[0].accepted = [number + other];
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
    expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
  });

  it.each(['CHF 5', '5 PLN', '5\nZAR', 'AED5', '5 Ｃ\ufeffＨＦ'])('retains the currency of %s without guessing a symbol', async text => {
    const { lesson, completion, gaps, first, second } = citedQuestions(text, '5');
    completion.evidence = gaps.gaps[0].evidence;
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    expect(score(gaps, ['5', '+6'], second).correct).toBe(true);
    for (const value of ['5%', '€5', '5°']) {
      expect(score(gaps, [value, '+6'], second).correct).toBe(false);
      expect(scoreParts(gaps, [value, '+6']).map(p => p.correct)).toEqual([false, true]);
      const saved = { rule: 'gap-fill-exact-source-v14', correct: true };
      expect(scoreParts(gaps, [value, '+6'], saved, second).map(p => p.correct)).toEqual([true, true]);
    }
    for (const evidence of [gaps.gaps[0].evidence, { start: 0, end: text.length }]) {
      completion.evidence = evidence;
      expect(score(completion, '5', first).correct).toBe(true);
      expect(score(completion, '€5', first).correct).toBe(false);
      completion.answer = completion.accepted[0] = '5%';
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
      completion.answer = completion.accepted[0] = '5';
    }
    gaps.gaps[0].accepted = ['5%'];
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
  });

  it.each([
    ['USD 5', false], ['U\u200bSD 5', true], ['5 ＵＳＤ', true], ['5 C\u200eHF', true],
  ] as const)('replays v15 currency decisions for %s', (text, previous) => {
    const { completion, gaps, first, second } = citedQuestions(text, '5');
    completion.evidence = gaps.gaps[0].evidence;
    const oldScore = { rule: 'completion-authored-variants-v15', correct: previous };
    expect(scoreParts(completion, '5%', oldScore, first)[0].correct).toBe(previous);
    expect(score(completion, '5%', first).correct).toBe(false);
    const answer = ['5%', '+6'], saved = { rule: 'gap-fill-exact-source-v15', correct: previous };
    for (const material of [second, undefined]) {
      expect(scoreParts(gaps, answer, saved, material).map(p => p.correct)).toEqual([previous, true]);
      expect(scoreParts(gaps, answer, undefined, material).map(p => p.correct)).toEqual([false, true]);
    }
  });

  it.each([
    'X\u200bUSD 5', '5 USD\u200e元', '甲\u2060ＵＳＤ 5', '5 ＵＳＤ\u200dX',
    'usd 5', '5 ＵｓＤ', 'U SD 5', '5 US-D', 'ABC 5', '5 Ａ\u200bＢＣ',
  ])('keeps visible word boundaries and uppercase currency codes in %s', async text => {
    const { lesson, completion, gaps, first, second, start, end } = citedQuestions(text, '5');
    completion.accepted = ['€5'];
    gaps.gaps[0].accepted = ['€5'];
    for (const evidence of [{ start, end }, { start: 0, end: text.length }]) {
      completion.evidence = evidence;
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
      expect(score(completion, '€5', first).correct).toBe(true);
      expect(score(gaps, ['€5', '+6'], second).correct).toBe(true);
    }
  });

  it.each([
    ['5\n£6', '5'], ['5\r\n£ 6', '5'], ['5%\n6', '6'], ['5 %\r\n6', '6'],
    ['£\n\n5', '5'], ['5\r\n \r\n%', '5'], ['5\u2029°', '5'],
  ])('does not borrow units from a separate line or paragraph in %s', async (text, number) => {
    const { lesson, completion } = numberQuestions(number);
    const first = lesson.materials[0], start = text.indexOf(number);
    first.blocks[0].text = text;
    completion.evidence = { start, end: start + number.length };
    completion.accepted = ['€' + number];
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    expect(score(completion, '€' + number, first).correct).toBe(true);
    completion.accepted = [number];
    completion.evidence = { start: 0, end: text.length };
    const unrelated = text.match(/[£%°]/)![0];
    expect(score(completion, number + unrelated, first).correct).toBe(false);
  });

  it.each([
    ['£5 € 6', '£5 €', '5', '£', '€'], ['5 £ 6 €', '£ 6 €', '6', '€', '£'],
    ['£5€ 6', '6', '6', '€', '£'], ['5£2½€', '5', '5', '£', '€'],
    ['5 £1.5 × 10³ €', '5 £', '5', '£', '€'], ['5%−15‰', '5%−15‰', '−15', '‰', '%'],
  ])('keeps the neighbouring unit outside the answer in %s quoted as %s', (text, raw, number, unit, other) => {
    const { lesson, completion } = numberQuestions(number);
    const block = lesson.materials[0], start = text.indexOf(raw);
    block.blocks[0].text = text;
    completion.evidence = { start, end: start + raw.length };
    expect(lessonSchema.safeParse(lesson).success).toBe(true);
    expect(score(completion, number + unit, block).correct).toBe(true);
    expect(score(completion, number + other, block).correct).toBe(false);
  });

  it('checks units beside a numeric citation without changing saved lessons', async () => {
    for (const [text, raw, valid, wrong] of [
      ['Cost: £5.', '5', '5 £', '€5'],
      ['Bids: €6 and £\u200b\u00a05.', '5', '£5', '€5'],
      ['Amount: £−5 only.', '−5', '-5 £', '-5 €'],
      ['Rate: 5‰.', '5', '5‰', '5%'],
      ['Rate: 5\u2067\u202f٪.', '5', '5%', '5‰'],
      ['Cost: €\u200c5.', '5', '5 €', '$5'],
      ['Price: 5,25 €.', '5,25', '€5,25', '£5,25'],
    ]) {
      const { lesson, completion } = numberQuestions('5');
      lesson.materials[0].blocks[0].text = text;
      const start = text.indexOf(raw);
      completion.evidence = { start, end: start + raw.length };
      for (const answer of [raw, valid, wrong]) {
        completion.answer = completion.accepted[0] = answer;
        expect(lessonSchema.safeParse(lesson).success, text + ' / ' + answer).toBe(answer !== wrong);
      }
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow();
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
      expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
      completion.answer = raw;
      expect(lessonSchema.safeParse(lesson).success, text).toBe(false);
      completion.accepted = [valid];
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    }
  });

  it('accepts a single unit on either side of the same amount', () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], q = first.questions[0];
    if (!('kind' in q) || q.kind !== 'completion') throw Error('Expected completion');
    for (const [source, equivalent, wrong] of [
      ['−£5', '-5 £', '-5 €'], ['5,25 €', '€5,25', '$5,25'], ['12%', '%12', '12%$'],
    ]) {
      first.blocks[0].text = q.answer = q.accepted[0] = source;
      q.evidence = { start: 0, end: source.length };
      expect(score(q, equivalent).correct, equivalent).toBe(true);
      expect(score(q, wrong).correct, wrong).toBe(false);
      q.answer = q.accepted[0] = equivalent;
      expect(lessonSchema.safeParse(lesson).success, equivalent).toBe(true);
      expect(score(q, source).correct, source).toBe(true);
    }
  });

  it('requires the whole exponent in a numeric citation', () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], q = first.questions[0];
    if (!('kind' in q) || q.kind !== 'completion') throw Error('Expected completion');
    for (const amount of ['1.2e−3', '3E+17', '10⁻³', '10^3', '1.5 × 10³']) {
      const text = first.blocks[0].text = 'Value: ' + amount + ' only.';
      for (const answer of [amount, amount.split(/[eE⁻^ ]/)[0]]) {
        const start = text.indexOf(answer);
        q.evidence = { start, end: start + answer.length };
        q.answer = q.accepted[0] = answer;
        expect(lessonSchema.safeParse(lesson).success, amount).toBe(answer === amount);
      }
    }
  });

  it.each([
    ['10\u200f³', '10³', '103'], ['10\u061c⁻³', '10⁻³', '10−3'], ['103', '103', '10\u2069³'],
    ['−S/. 5', '−S/ 5', '+S/. 5'], ['1.5⋅10³', '1.5×10³', '1.5 10³'],
  ])('scores %s as written while preserving saved part scores', async (source, visible, wrong) => {
    const { lesson } = numberQuestions(source);
    const [imported] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    const [completion, gaps] = imported.materials.map(material => material.questions[0]);
    for (const value of [source, visible, wrong]) {
      expect(score(completion, value).correct).toBe(value !== wrong);
      expect(score(gaps, [value, '+6']).correct).toBe(value !== wrong);
    }
    const previous = { rule: 'gap-fill-exact-source-v8', correct: true };
    expect(scoreParts(gaps, [wrong, '+6'], previous).map(part => part.correct)).toEqual([true, true]);
    expect(scoreParts(gaps, [wrong, '+6'], { ...previous, rule: 'gap-fill-exact-source-v9' }).map(part => part.correct)).toEqual([false, true]);
  });

  it('recognizes multiplication only in a complete power of ten when checking numeric excerpts', async () => {
    const { lesson, completion } = numberQuestions('1.5');
    const block = lesson.materials[0].blocks[0];
    for (const amount of ['1.5⋅10³', '1.5 · 10⁻³', '1.5 x 10^3', '1.5*10^+3']) {
      block.text = amount + ' units';
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
      expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
      completion.evidence.end = amount.length;
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
      completion.evidence.end = 3;
    }
    for (const text of ['1.5 · 10 items', '1.5 x 10 cm', '1.5*', '1.5. 10³ units', '1.5 · 10^']) {
      block.text = text;
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    }
  });

  it('reopens earlier excerpts alongside literal dollar signs and superscript table cells', async () => {
    const { lesson, completion } = numberQuestions('$$ notation');
    const material = lesson.materials[0];
    material.blocks[0].text = '1.5⋅10³ units';
    completion.answer = completion.accepted[0] = '1.5';
    completion.evidence.end = 3;
    const { blockId, hints, prompt, explanation } = completion;
    material.questions.push({ id: 'table-power', kind: 'table', blockId, hints, prompt, explanation,
      evidence: { start: 0, end: 7 }, rows: [
        { label: 'Power', answer: '10³', accepted: ['10^3'] }, { label: 'Base', answer: '10', accepted: ['10'] },
      ] });
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
    expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
  });

  it('checks numbers across copied breaks without changing evidence offsets or saved answers', async () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], q = first.questions[0];
    if (!('kind' in q) || q.kind !== 'completion') throw Error('Expected completion');
    for (const [amount, part, visible] of [
      ['−\u200b5', '5', '-5'], ['−US $\u00ad5', '5', 'US$-5'], ['1\u2060500', '500', '1500'],
      ['−\u200c5', '5', '-5'], ['5\u200d00', '5', '500'], ['−\u034f5', '5', '-5'],
      ['12\u200e\u202f500', '500', '12\u202f500'], ['12\u202f\ufeff500', '500', '12\u202f500'],
    ]) {
      const text = first.blocks[0].text = '🙂 ' + amount + ' total.';
      const start = text.indexOf(part);
      Object.assign(q, { answer: part, accepted: [part], evidence: { start, end: start + part.length } });
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
      expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
      q.evidence = { start: 0, end: text.length };
      expect(lessonSchema.safeParse(lesson).success).toBe(false);
      q.answer = q.accepted[0] = amount;
      if (!score(q, visible).correct) q.accepted.push(visible);
      const [imported] = (await inspectCommunityPack(packageZip(lesson))).lessons;
      expect(imported.materials[0].blocks[0].text).toBe(text);
      expect(imported.materials[0].questions[0]).toEqual(q);
      expect(score(q, part).correct).toBe(false);
      expect(score(q, visible).correct).toBe(true);
      expect(savedLessonSchema.parse(imported)).toEqual(imported);
      expect(replayLessonSchema.parse(imported)).toEqual(imported);
    }
  });

  it('keeps numeric evidence readable across clients with different punctuation rules', async () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], q = first.questions[0];
    if (!('kind' in q) || q.kind !== 'completion') throw Error('Expected completion');
    for (const [source, visible] of [['−\u200e5', '-5'], ['12\u200e\u202f500', '12\u202f500']]) {
      first.blocks[0].text = source;
      q.evidence = { start: 0, end: source.length };
      q.answer = q.accepted[0] = visible;
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
      expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
      q.answer = q.accepted[0] = source;
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
      expect(score(q, visible).correct).toBe(true);
    }
    const source = '−٠٫\ufeff٢٥';
    first.blocks[0].text = q.answer = source;
    q.evidence.end = source.length;
    q.accepted = [source, '−٠٫٢٥'];
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
    q.accepted[1] = '−٠.٢٥';
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    expect(score(q, '−٠٫٢٥').correct).toBe(true);
  });

  it('checks each citation independently across overlapping UTF-16 ranges', () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], q = first.questions[0];
    if (!('kind' in q) || q.kind !== 'completion') throw Error('Expected completion');
    const text = '𝟙 sample, -5 and 5.';
    first.blocks[0].text = text;
    const last = text.lastIndexOf('5');
    const cite = (id: string, start: number, end: number, answer: string) =>
      ({ ...q, id, answer, accepted: [answer], evidence: { start, end } });
    first.questions = [
      cite('last', last, last + 1, '5'),
      cite('word', 1, text.indexOf(','), 'sample'),
      cite('both', text.indexOf('5'), text.length, '5'),
      cite('signed', text.indexOf('-'), text.length, '-5'),
    ];
    expect(lessonSchema.parse(lesson)).toEqual(lesson);
    first.questions.push(cite('partial', text.indexOf('5'), text.indexOf(' and'), '5'));
    expect(lessonSchema.safeParse(lesson).success).toBe(false);
  });

  it('keeps signs separated from digits by bidirectional formatting marks', async () => {
    const lesson = signedNumberReading(), first = lesson.materials[0], completion = first.questions[0];
    if (!('kind' in completion) || completion.kind !== 'completion') throw Error('Expected completion');
    for (const [text, unsigned] of [['−\u200e5', '5'], ['−\u061c٥', '٥'], ['−\u200f١٫٥', '١٫٥']]) {
      first.blocks[0].text = text;
      completion.evidence.end = text.length;
      completion.answer = completion.accepted[0] = unsigned;
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
      completion.answer = completion.accepted[0] = text;
      await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
      expect(score(completion, '-' + unsigned).correct).toBe(true);
      expect(score(completion, unsigned).correct).toBe(false);
    }
  });

  it('distinguishes Arabic numeric separators and preserves v5 scores', async () => {
    const lesson = signedNumberReading(), [first, second] = lesson.materials;
    const completion = first.questions[0], gaps = second.questions[0];
    if (!('kind' in completion) || completion.kind !== 'completion' || !('gaps' in gaps)) throw Error('Expected number questions');
    const decimal = '١٫٥٠٠', grouped = '١٬٥٠٠';
    first.blocks[0].text = completion.answer = completion.accepted[0] = decimal;
    completion.evidence.end = decimal.length;
    second.blocks[0].text = decimal + ' and +6';
    gaps.evidence.end = second.blocks[0].text.length;
    gaps.gaps[0].answer = gaps.gaps[0].accepted[0] = decimal;
    gaps.gaps[0].evidence.end = decimal.length;
    gaps.gaps[1].evidence = { start: gaps.evidence.end - 2, end: gaps.evidence.end };
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    expect(score(completion, grouped).correct).toBe(false);
    expect(score(completion, '١.٥٠٠').correct).toBe(true);
    expect(score(gaps, [decimal, '+6']).correct).toBe(true);
    expect(score(gaps, [grouped, '+6']).correct).toBe(false);
    expect(scoreParts(completion, grouped, { rule: 'completion-authored-variants-v5', correct: true })[0].correct).toBe(true);
    expect(scoreParts(gaps, [grouped, '+6'], { rule: 'gap-fill-exact-source-v5', correct: true }).every(part => part.correct)).toBe(true);
    completion.accepted.push('١.٥٠٠');
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
    expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
    completion.accepted.pop();
    for (const answer of [grouped, '٥٠٠']) {
      completion.answer = completion.accepted[0] = answer;
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
    }
  });

  it('keeps mixed numbers distinct in imported questions without changing earlier scores', async () => {
    const lesson = signedNumberReading(), [first, second] = lesson.materials;
    const completion = first.questions[0], gaps = second.questions[0];
    if (!('kind' in completion) || completion.kind !== 'completion' || !('gaps' in gaps)) throw Error('Expected number questions');
    first.blocks[0].text = completion.answer = completion.accepted[0] = '2½';
    second.blocks[0].text = '2½ and +6';
    Object.assign(gaps.gaps[0], { answer: '2½', accepted: ['2½'], maxWords: 2 });
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    for (const answer of ['2 1/2', '２ １／２', '2 ½']) expect(score(completion, answer).correct).toBe(true);
    for (const answer of ['21/2', '2 1:2', '-2½', '2.5']) expect(score(completion, answer).correct).toBe(false);
    expect(score(gaps, ['2 1/2', '+6']).correct).toBe(true);
    expect(score(gaps, ['21/2', '+6']).correct).toBe(false);
    expect(scoreParts(gaps, ['21/2', '+6'], { rule: 'gap-fill-exact-source-v4', correct: true }).map(p => p.correct)).toEqual([true, true]);
    expect(scoreParts(completion, '21/2', { rule: 'completion-authored-variants-v4', correct: true })[0].correct).toBe(true);
    completion.accepted.push('2 1/2');
    expect(lessonSchema.safeParse(lesson).success).toBe(false);
    expect(replayLessonSchema.parse(lesson)).toEqual(lesson);
    completion.accepted.pop();
    for (const [text, answer] of [['2½', '21/2'], ['2½', '2'], ['1/2', '1'], ['-1/2', '2']]) {
      first.blocks[0].text = text;
      completion.evidence.end = text.length;
      completion.answer = completion.accepted[0] = answer;
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
    }
    for (const [value, same, different] of [
      ['1,250.50', '１，２５０．５０', '1250.50'],
      ['-1.25', '−1.25', '-1/25'],
      ['12/05/2026', '12 05 2026', '12 05 2025'],
    ]) {
      const question = { ...completion, answer: value, accepted: [value] };
      expect(score(question, same).correct).toBe(true);
      expect(score(question, different).correct).toBe(false);
    }
  });

  it('checks signed amounts against the source and keeps earlier scores readable', async () => {
    const raw = signedNumberReading(true);
    const [first, second] = raw.materials;
    const [completion, gaps] = [first.questions[0], second.questions[0]];
    if (!('kind' in completion) || completion.kind !== 'completion' || !('gaps' in gaps)) throw Error('Expected signed numbers');
    await expect(inspectCommunityPack(packageZip(raw))).resolves.toBeDefined();
    for (const answer of ['− £ 5.75', '-5.75', '－￡５.７５']) expect(score(completion, answer).correct).toBe(true);
    for (const answer of ['+£5.75', '£5.75', '5.75']) expect(score(completion, answer).correct).toBe(false);
    expect(score(gaps, ['-$5', '+€6']).correct).toBe(true);
    const reversed = ['+$5', '-€6'];
    expect(score(gaps, reversed).correct).toBe(false);
    expect(scoreParts(gaps, reversed, { rule: 'gap-fill-exact-source-v2', correct: true }).map(p => p.correct)).toEqual([true, true]);
    expect(scoreParts(completion, '+£5.75', { rule: 'completion-authored-variants-v2', correct: true })[0].correct).toBe(true);
    completion.answer = completion.accepted[0] = '+£5.75';
    completion.accepted.push('-5.75');
    expect(lessonSchema.safeParse(raw).success).toBe(false);
    expect(savedLessonSchema.parse(raw)).toEqual(raw);
  });

  it('keeps signs across spaced currency prefixes and preserves earlier gap scores', async () => {
    const lesson = signedNumberReading(), [first, second] = lesson.materials;
    const completion = first.questions[0], gaps = second.questions[0];
    if (!('kind' in completion) || completion.kind !== 'completion' || !('gaps' in gaps)) throw Error('Expected number questions');
    for (const label of ['US $', 'US\u00a0$', 'CNY ￥', 'HK $', 'USD $', 'ＵＳ ＄']) {
      const amount = label + '5.75', negative = '−' + amount;
      first.blocks[0].text = completion.answer = completion.accepted[0] = negative;
      completion.evidence.end = negative.length;
      second.blocks[0].text = negative + ' and +6';
      gaps.evidence.end = second.blocks[0].text.length;
      Object.assign(gaps.gaps[0], { answer: negative, accepted: [negative], maxWords: 2, evidence: { start: 0, end: negative.length } });
      gaps.gaps[1].evidence = { start: gaps.evidence.end - 2, end: gaps.evidence.end };
      const pack = await inspectCommunityPack(packageZip(lesson));
      const question = organizePractice(pack.lessons[0]).materials[0].questions[0];
      expect(question.id).toBe(completion.id);
      expect(score(question, label + '-5.75').correct).toBe(true);
      expect(score(question, amount).correct).toBe(false);
      expect(score(question, '+' + amount).correct).toBe(false);
      const reversed = ['+' + amount, '+6'];
      expect(score(gaps, reversed).correct).toBe(false);
      expect(scoreParts(gaps, reversed, { rule: 'gap-fill-exact-source-v6', correct: true })[0].correct).toBe(true);
      completion.answer = completion.accepted[0] = '5.75';
      completion.evidence.start = negative.length - 4;
      expect(lessonSchema.safeParse(lesson).success).toBe(false);
      expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
      completion.evidence.start = 0;
    }
  });

  it('keeps signed currency prefixes distinct and preserves v3 gap scores', async () => {
    const lesson = signedNumberReading(true);
    const [first, second] = lesson.materials;
    const completion = first.questions[0], gaps = second.questions[0];
    if (!('kind' in completion) || completion.kind !== 'completion' || !('gaps' in gaps)) throw Error('Expected number questions');
    const amount = '-US$5.75', negative = '-HK$5', positive = '+A$6';
    first.blocks[0].text = completion.answer = completion.accepted[0] = amount;
    completion.evidence.end = amount.length;
    second.blocks[0].text = negative + ' and ' + positive;
    gaps.evidence.end = second.blocks[0].text.length;
    gaps.gaps[0].answer = gaps.gaps[0].accepted[0] = negative;
    gaps.gaps[0].evidence.end = negative.length;
    gaps.gaps[1].answer = gaps.gaps[1].accepted[0] = positive;
    gaps.gaps[1].evidence.start = gaps.evidence.end - positive.length;
    gaps.gaps[1].evidence.end = gaps.evidence.end;
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
    for (const answer of ['−US$5.75','US$-5.75','－ＵＳ＄５.７５']) expect(score(completion, answer).correct).toBe(true);
    for (const answer of ['US$5.75','+US$5.75','±US$5.75','--US$5.75','+US$-5.75']) expect(score(completion, answer).correct).toBe(false);
    expect(score(gaps, [negative,positive]).correct).toBe(true);
    const reversed = ['+HK$5','-A$6'];
    expect(score(gaps, reversed).correct).toBe(false);
    expect(scoreParts(gaps, reversed, { rule: 'gap-fill-exact-source-v3', correct: true }).map(p => p.correct)).toEqual([true,true]);
    expect(scoreParts(completion, '+US$5.75', { rule: 'completion-authored-variants-v3', correct: true })[0].correct).toBe(true);
    for (const code of ['USD', 'CNY', 'TWD', 'RMB', 'BRL', 'KRW', 'ZAR']) {
      const question = { ...completion, answer: '-' + code + ' 5', accepted: ['-' + code + ' 5'] };
      expect(score(question, '+' + code + ' 5').correct, code).toBe(false);
      expect(score(question, code + '-5').correct, code).toBe(true);
    }
    first.blocks[0].text = amount + '9';
    completion.evidence.end++;
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
    expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
    first.blocks[0].text += ' or ' + amount;
    completion.evidence.end = first.blocks[0].text.length;
    expect(lessonSchema.parse(lesson)).toEqual(lesson);
    completion.accepted.push('US$-5.75');
    expect(lessonSchema.safeParse(lesson).success).toBe(false);
    expect(savedLessonSchema.parse(lesson)).toEqual(lesson);
  });

  it('replays saved currency variants without changing the lesson or relaxing new imports', async () => {
    const { claimSession, createSession, db, practiceFromHistory, saveWorkspaceDraft, settings, submitWorkspace } = await import('../src/data/db');
    const { exportBackup, inspectBackup } = await import('../src/data/backup');
    const lesson = signedNumberReading(true);
    const [completion, gaps] = lesson.materials.map(material => material.questions[0]);
    if (!('kind' in completion) || completion.kind !== 'completion') throw Error('Expected completion');
    completion.accepted.push('-5.75');
    const original = structuredClone(lesson), profile = crypto.randomUUID();
    try {
      await settings.put({ key: 'activeProfile', value: profile });
      await expect(createSession(lesson, profile)).rejects.toThrow('Invalid question');
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid question');
      const session = await practiceFromHistory(lesson, profile);
      expect(session.lesson).toEqual(original);
      expect(lesson).toEqual(original);
      await claimSession(session.id, 'owner');
      await saveWorkspaceDraft(session.id, 'owner', completion.id, '-5.75');
      await saveWorkspaceDraft(session.id, 'owner', gaps.id, ['-$5', '+€6']);
      expect((await practiceFromHistory(lesson, profile)).id).toBe(session.id);
      expect((await submitWorkspace(session.id, 'owner')).attempts.map(item => item.correct)).toEqual([true, true]);
      const backup = await inspectBackup(await exportBackup(profile));
      expect(backup.records.sessions[0].lesson).toEqual(original);
      expect((await practiceFromHistory(lesson, profile)).id).not.toBe(session.id);
      completion.answer = completion.accepted[0] = '+£5.75';
      await expect(practiceFromHistory(lesson, profile)).rejects.toThrow('MISSING_LESSON');
    } finally { await Promise.all(db.tables.map(table => table.clear())); }
  });

  it.each(['completion', 'gap-fill', 'table'])('rejects unanswerable %s variants on import while retaining old snapshots', async kind => {
    const raw = signedNumberReading();
    const [first, second] = raw.materials;
    const [completion, gaps] = [first.questions[0], second.questions[0]];
    if (!('kind' in completion) || completion.kind !== 'completion' || !('gaps' in gaps)) throw Error('Expected signed numbers');
    if (kind === 'completion') first.blocks[0].text = completion.answer = completion.accepted[0] = '!?';
    else if (kind === 'gap-fill') {
      second.blocks[0].text = '-- and +6';
      gaps.gaps[0].answer = gaps.gaps[0].accepted[0] = '--';
    } else {
      const { id, blockId, prompt, evidence, explanation, hints } = completion;
      first.questions[0] = { id, blockId, prompt, evidence, explanation, hints, kind: 'table', rows: [
        { label: 'A', answer: '  ', accepted: ['  '] }, { label: 'B', answer: '5', accepted: ['5'] },
      ] };
    }
    await expect(inspectCommunityPack(packageZip(raw))).rejects.toThrow(kind === 'gap-fill' ? 'Invalid gap' : 'Invalid question');
    expect(savedLessonSchema.parse(raw)).toEqual(raw);
    const { practiceFromHistory } = await import('../src/data/db');
    await expect(practiceFromHistory(raw, 'unavailable')).rejects.toThrow('MISSING_LESSON');
  });

  it('checks the cited occurrence of each gap while keeping authored variants and old snapshots', async () => {
    const raw = signedNumberReading(), material = raw.materials[1], question = material.questions[0];
    if (!('gaps' in question)) throw Error('Expected gaps');
    const prefix = '🌿 ', text = 'A shop sells tea. The shop opens at noon. A shop stays open.';
    const source = prefix + text + ' More details follow.';
    material.blocks[0].text = source;
    question.evidence = { start: prefix.length, end: prefix.length + text.length };
    const range = (start: number) => ({ start, end: start + 4 });
    question.gaps = [
      { id: 'g10', answer: 'shop', accepted: ['shop', 'store'], maxWords: 1, evidence: range(source.indexOf('shop')) },
      { id: 'g2', answer: 'noon', accepted: ['noon', 'midday'], maxWords: 1, evidence: range(source.indexOf('noon')) },
    ];
    const second = 'A shop sells tea. The {{g10}} opens at {{g2}}. A shop stays open.';
    for (const passage of [second, 'A shop sells tea. The shop opens at {{g2}}. A {{g10}} stays open.']) {
      question.passage = passage;
      expect(savedLessonSchema.parse(raw)).toEqual(raw);
      await expect(inspectCommunityPack(packageZip(raw))).rejects.toThrow('COMMUNITY_LESSON');
    }
    question.passage = second;
    question.gaps[0].evidence = range(source.indexOf('shop', source.indexOf('shop') + 1));
    const pack = await inspectCommunityPack(packageZip(raw));
    const stored = pack.lessons[0].materials[1].questions[0];
    expect(stored).toEqual(question);
    expect(score(stored, ['store', 'midday']).correct).toBe(true);
  });

  it('restores dollar signs literally on import and keeps older gap snapshots readable', async () => {
    const raw = signedNumberReading(), material = raw.materials[1], question = material.questions[0];
    if (!('gaps' in question)) throw Error('Expected gaps');
    const setAnswers = (first: string, second: string) => {
      const text = material.blocks[0].text = `The ${first} means ${second}.`;
      question.passage = 'The {{g1}} means {{g2}}.';
      question.evidence.end = text.length;
      for (const [index, answer] of [first, second].entries()) {
        const start = index ? text.lastIndexOf(answer) : 4;
        Object.assign(question.gaps[index], { answer, accepted: [answer], maxWords: 2, evidence: { start, end: start + answer.length } });
      }
    };
    for (const first of ["'$' sign", '$$ notation', '$& pattern', '$` pattern']) {
      setAnswers(first, 'dollars');
      const { lessons } = await inspectCommunityPack(packageZip(raw));
      const saved = savedLessonSchema.parse(lessons[0]);
      expect(score(saved.materials[1].questions[0], [first, 'dollars']).correct).toBe(true);
    }
    setAnswers('code', 'a$$');
    question.passage = 'The {{g1}} means {{g2}}$.';
    expect(savedLessonSchema.parse(raw)).toEqual(raw);
    expect(replayLessonSchema.parse(raw)).toEqual(raw);
    await expect(inspectCommunityPack(packageZip(raw))).rejects.toThrow();
  });

  it('shows an accepted gap spelling that fits the word limit without rewriting source evidence', async () => {
    const { slotAnswered } = await import('../src/shared/practiceWorkspace');
    const raw = signedNumberReading();
    raw.targetLevel = 'B1';
    const material = raw.materials[1], question = material.questions[0];
    if (!('gaps' in question)) throw Error('Expected gaps');
    material.blocks[0].text = 'ice cream and +6';
    question.gaps[0] = { ...question.gaps[0], answer: 'ice cream', accepted: ['gelato', 'ice-cream'], evidence: { start: 0, end: 9 } };
    question.gaps[1].evidence = { start: 14, end: 16 };
    question.evidence.end = 16;
    const imported = (await inspectCommunityPack(packageZip(raw))).lessons[0];
    const original = structuredClone(imported);
    const practice = organizePractice(imported);
    for (const lesson of [practice, asTestLesson(practice), savedLessonSchema.parse(imported)]) {
      const item = lesson.materials[1].questions[0];
      if (!('gaps' in item)) throw Error('Expected gaps');
      const proposed = item.gaps.map(gapAnswerText);
      expect(proposed).toEqual(['ice-cream', '+6']);
      expect(correctAnswerText(item)).toBe('g1: ice-cream · g2: +6');
      expect(slotAnswered(item, proposed, 0)).toBe(true);
      expect(score(item, proposed).correct).toBe(true);
      expect(() => score(item, ['ice cream', '+6'])).toThrow('INVALID_ANSWER');
      expect(item.gaps[0].answer).toBe('ice cream');
    }
    expect(imported).toEqual(original);
    expect(gapAnswerText({ ...question.gaps[0], maxWords: 2 })).toBe('ice cream');
  });

  it('rejects material IDs that cannot keep workspace state separate and restorable', async () => {
    const duplicate = structuredClone(rawReading);
    duplicate.materials[1].id = duplicate.materials[0].id;
    await expect(inspectCommunityPack(packageZip(duplicate))).rejects.toThrow('COMMUNITY_LESSON');
    const overlong = structuredClone(rawReading);
    overlong.materials[0].id = 'x'.repeat(161);
    await expect(inspectCommunityPack(packageZip(overlong))).rejects.toThrow('COMMUNITY_LESSON');
  });

  it('counts the community prefix in the 160-character exposure root limit', async () => {
    const lesson = structuredClone(rawReading);
    lesson.materials[0].rootId = 'r'.repeat(85);
    const pack = await inspectCommunityPack(packageZip(lesson));
    expect(pack.lessons[0].materials[0].rootId).toHaveLength(160);
    lesson.materials[0].rootId += 'r';
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('COMMUNITY_LESSON');
  });

  it.each(['__proto__', 'constructor', 'toString'])('rejects inherited workspace keys in new material and question IDs: %s', async id => {
    for (const field of ['material', 'question']) {
      const lesson = structuredClone(rawReading);
      if (field === 'material') lesson.materials[0].id = id;
      else lesson.materials[0].questions[0].id = id;
      await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('COMMUNITY_LESSON');
    }
  });

  it('keeps a boundary-length imported material usable through answering and backup restoration', async () => {
    const { claimSession, createSession, db, saveWorkspaceDraft, selectWorkspaceQuestion, submitWorkspace } = await import('../src/data/db');
    const { exportBackup, importBackup, inspectBackup } = await import('../src/data/backup');
    const lesson = structuredClone(rawReading);
    lesson.materials[0].id = 'x'.repeat(160);
    await Promise.all(db.tables.map(table => table.clear()));
    try {
      const pack = await inspectCommunityPack(packageZip(lesson)), current = await createSession(pack.lessons[0], 'boundary');
      await claimSession(current.id, 'owner');
      for (const material of current.lesson.materials) for (const question of material.questions) {
        if (!('options' in question)) throw new Error('EXPECTED_CHOICE');
        await selectWorkspaceQuestion(current.id, 'owner', question.id);
        await saveWorkspaceDraft(current.id, 'owner', question.id, question.answer);
      }
      const saved = await submitWorkspace(current.id, 'owner');
      expect(saved.attempts.every(attempt => attempt.correct)).toBe(true);
      const inspection = await inspectBackup(await exportBackup('boundary'));
      expect(inspection.records.sessions[0].lesson).toEqual(current.lesson);
      expect(await importBackup(inspection)).toEqual(expect.any(String));
    } finally { await Promise.all(db.tables.map(table => table.clear())); }
  });

  it('keeps supplemental IDs distinct across long material prefixes without renaming authored questions', async () => {
    const lesson = structuredClone(rawReading), prefix = 'x'.repeat(40);
    for (const [index, material] of lesson.materials.entries()) {
      material.id = prefix + index;
      material.blocks.push({ id: 'story', text: 'The children live here. '.repeat(20) + 'The visitors gathered beside the entrance.' });
    }
    const [source] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    const original = structuredClone(source), prepared = organizePractice(source);
    const ids = prepared.materials.flatMap(material => material.questions.map(question => question.id));
    const extra = prefix + '-extra-1-480';
    expect(ids).toEqual(['library-place', extra, 'club-place', extra + '-1']);
    expect(source).toEqual(original);
    expect(organizePractice(source)).toEqual(prepared);
    expect(organizePractice(prepared)).toEqual(prepared);
    expect(asTestLesson(prepared).materials.flatMap(material => material.questions.map(question => question.id))).toEqual(ids);
    lesson.materials[1].id = 'second';
    lesson.materials[1].questions[0].id = extra;
    lesson.materials[1].questions[1].id = extra + '-1';
    const [conflict] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    expect(organizePractice(conflict).materials.flatMap(material => material.questions.map(question => question.id)))
      .toEqual(['library-place', extra + '-2', extra, 'second-extra-1-480']);
    expect(savedLessonSchema.parse(prepared)).toEqual(prepared);
  });

  it('does not lose a supplement to a same-material ID collision or regenerate it in an older saved draft', async () => {
    const { claimSession, createSession, db, practiceFromHistory, saveWorkspaceDraft, sessions } = await import('../src/data/db');
    const { exportBackup, importBackup, inspectBackup } = await import('../src/data/backup');
    const lesson = structuredClone(rawReading), first = lesson.materials[0];
    const id = first.id + '-extra-0-720';
    first.blocks[0].text = 'The children live here. '.repeat(30) + 'The visitors gathered beside the entrance.';
    first.questions = [{ ...first.questions[0], id, evidence: { start: 0, end: 12 } }];
    const [source] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    const prepared = organizePractice(source);
    expect(prepared.materials[0].questions.map(question => question.id)).toEqual([id, id + '-1']);
    const old = structuredClone(prepared);
    old.materials[0].questions.pop();
    old.materials[0].quantity = { ...old.materials[0].quantity!, actual: 1, reasons: ['insufficient-independent-points'] };
    expect(organizePractice(old)).toEqual(old);
    try {
      const session = await createSession(old, 'legacy-course');
      await claimSession(session.id, 'owner');
      await saveWorkspaceDraft(session.id, 'owner', id, 1);
      const restored = await importBackup(await inspectBackup(await exportBackup('legacy-course')));
      const saved = (await sessions.where('profileId').equals(restored).first())!;
      const resumed = await practiceFromHistory(saved.lesson, restored);
      expect(resumed.id).toBe(saved.id);
      expect(resumed.lesson).toEqual(old);
      expect(resumed.workspace?.drafts).toEqual({ [id]: 1 });
    } finally { await Promise.all(db.tables.map(table => table.clear())); }
  });

  it('preserves authored exercises with no countable prose and still budgets numbers', async () => {
    for (const [title, text] of [['Text', '她在图书馆门口等你。'], ['Vocabulary', 'A book is here.'], ['Text', '0123456789']]) {
      const lesson = lessonSchema.parse(rawReading), second = lesson.materials[1];
      second.blocks = [{ ...second.blocks[0], title, text }];
      second.questions = [{ ...second.questions[0], evidence: { start: 0, end: 4 } }];
      const [source] = (await inspectCommunityPack(packageZip(lesson))).lessons;
      const prepared = organizePractice(source);
      if (text === '0123456789') expect(prepared.materials[1].quantity?.actual).toBe(1);
      else {
        expect(prepared).toEqual({ ...source, organization: 'material-v1' });
        expect(() => organizePractice(source, [], ['matching'])).toThrow();
      }
    }
  });

  it('validates imported question counts and keeps only complete reports', async () => {
    const lesson = organizePractice(lessonSchema.parse(rawReading));
    const [complete] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    expect(complete.materials.map(item => item.quantity)).toEqual(lesson.materials.map(item => item.quantity));
    expect(organizePractice(complete)).toEqual(complete);

    const [first, second] = lesson.materials;
    delete second.quantity;
    second.blocks[0].title = 'Vocabulary';
    const [partial] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    expect(partial.organization).toBe('material-v1');
    expect(organizePractice(partial)).toEqual(partial);
    expect(partial.materials.every(item => !item.quantity)).toBe(true);
    first.quantity!.actual++;
    await expect(inspectCommunityPack(packageZip(lesson))).rejects.toThrow('Invalid answer-point quantity report');
  });

  it('keeps authored listening tables with complete counts but shared audio evidence', async () => {
    const files: Record<string, Uint8Array> = {};
    const materials = rawListening.materials.slice(1, 3).map(material => {
      const { id, blockId, evidence, hints } = material.questions[0];
      const block = material.blocks[0], src = `media/${material.id}.mp3`;
      files[src] = new Uint8Array(readFileSync('public' + material.audio.src));
      const rows = [block.text, block.text[0]].map((answer, i) => ({ label: i ? 'First letter' : 'Word', answer, accepted: [answer] }));
      return { ...material, audio: { ...material.audio, src }, blocks: [{ ...block, title: 'Vocabulary' }],
        quantity: { revision: 1, length: material.audio.duration, baseline: 1, target: 2, actual: 2, timing: 'provided', preferSegments: false, reasons: ['intact-groups'] },
        questions: [{ id, blockId, evidence, hints, kind: 'table', prompt: 'Enter the word and first letter.', rows, explanation: rawListening.goal }] };
    });
    const [imported] = (await inspectCommunityPack(packageZip({ ...rawListening, materials }, files))).lessons;
    const expected = { ...imported, organization: 'material-v1' };
    expect(organizePractice(imported)).toEqual(expected);
    expect(organizePractice(imported, [], ['table'])).toEqual(expected);
    expect(() => organizePractice(imported, [], ['matching'])).toThrow('NO_USABLE_QUESTIONS');
  });

  it('keeps the complete authored course when a later short passage has only an indivisible group above budget', async () => {
    const lesson = lessonSchema.parse(rawReading), second = lesson.materials[1];
    const { id, blockId } = second.questions[0];
    second.blocks[0].text = 'We go to the hall at ten. We go to the hall at ten.';
    second.questions = [{ kind: 'response', id, blockId, prompt: 'Describe the trip.', parts: ['Who goes?', 'Where?', 'When?'],
      criteria: [lesson.teaching!, lesson.workedExample!], explanation: lesson.teaching!, evidence: { start: 0, end: 24 } }];
    const [source] = (await inspectCommunityPack(packageZip(lesson))).lessons;
    expect(organizePractice(source)).toEqual({ ...source, organization: 'material-v1' });
    const test = asTestLesson(source);
    expect(organizePractice(test)).toEqual({ ...test, organization: 'material-v1' });
    expect(() => organizePractice(lesson)).toThrow('NO_USABLE_QUESTIONS');
    expect(() => organizePractice(source, [], ['choice'])).toThrow('NO_USABLE_QUESTIONS');
  });

  it.each(['reading', 'listening'] as const)('keeps the automatic %s budget up to its material limit and opens larger authored courses intact', async skill => {
    const reading = skill === 'reading', limit = reading ? 12 : 20;
    const first = rawListening.materials[0];
    const source = reading ? rawReading : rawListening;
    const template = reading ? rawReading.materials[0] : { ...first, audio: { ...first.audio, src: 'media/word.mp3' } };
    const files: Record<string, Uint8Array> = reading ? {} : { 'media/word.mp3': new Uint8Array(readFileSync(`public${first.audio.src}`)) };
    const materials = Array.from({ length: limit + 1 }, (_, index) => ({ ...template, id: 'material-' + index, rootId: 'root-' + index,
      questions: [{ ...template.questions[0], id: 'question-' + index }] }));
    const [atLimit] = (await inspectCommunityPack(packageZip({ ...source, materials: materials.slice(0, limit) }, files))).lessons;
    expect(organizePractice(atLimit).materials.every(material => material.quantity?.actual === 1 && material.quantity.baseline === 1)).toBe(true);
    const [large] = (await inspectCommunityPack(packageZip({ ...source, materials }, files))).lessons;
    const prepared = organizePractice(large, [], ['choice']);
    expect(prepared).toEqual({ ...large, organization: 'material-v1' });
    expect(organizePractice(prepared)).toEqual(prepared);
    expect(organizePractice(asTestLesson(prepared))).toEqual(asTestLesson(prepared));
    expect(() => organizePractice(large, [], ['matching'])).toThrow('TOO_MANY_PRACTICE_MATERIALS');
    const automatic = reading ? { ...large, communityPackageId: undefined } : { ...large, generation: { generator: 'corpus-v1' as const, seed: 1 } };
    expect(() => organizePractice(automatic)).toThrow('TOO_MANY_PRACTICE_MATERIALS');
    if (!reading) {
      const course = { ...source, materials, generation: { generator: 'corpus-v1', seed: 1 } };
      const [imported] = (await inspectCommunityPack(packageZip(course, files))).lessons;
      expect(organizePractice(imported)).toEqual({ ...imported, organization: 'material-v1' });
      expect(imported.generation).toBeUndefined();
      course.generation.seed = -1;
      await expect(inspectCommunityPack(packageZip(course, files))).rejects.toThrow();
    }
  });

  it.each([10_000, 10_001])('keeps a %i-question source intact while bounding new authored sessions and repeated digest work', async count => {
    const { createSession, db } = await import('../src/data/db');
    const { exportBackup, inspectBackup } = await import('../src/data/backup');
    const first = rawReading.materials[0], label = { en: 'A', 'zh-Hans': '甲', 'zh-Hant': '甲' };
    const materials = Array.from({ length: 13 }, (_, index) => {
      const length = index === 1 ? 4995 : index === 2 ? count - 5006 : 1;
      const questions = Array.from({ length }, (_, ordinal) => ({
        ...first.questions[0], id: index + '-' + ordinal, hints: index ? undefined : first.questions[0].hints, explanations: [label, label, label],
      }));
      return { ...first, id: 'material-' + index, rootId: 'root-' + index, questions };
    });
    const [source] = (await inspectCommunityPack(packageZip({ ...rawReading, materials }))).lessons;
    const before = JSON.stringify(source), prepared = organizePractice(source);
    expect(JSON.stringify(source)).toBe(before);
    expect(prepared.materials.map(material => material.questions.length)).toEqual([1, 4995, 4994, ...Array(10).fill(1)]);
    for (const [index, material] of prepared.materials.entries()) {
      const original = materials[index].questions;
      expect(material.questions[0].id).toBe(original[0].id);
      expect(material.questions.at(-1)!.id).toBe(original.at(-1)!.id);
    }
    try {
      const session = await createSession(prepared, 'large-course');
      expect(session.itemHashes).toBeUndefined();
      const backup = await inspectBackup(await exportBackup(session.profileId));
      expect(backup.records.sessions[0].contentHash).toBe(session.contentHash);
      expect(backup.records.sessions[0].lesson.materials[2].questions).toHaveLength(4994);
    } finally { await Promise.all(db.tables.map(table => table.clear())); }
  });

  it('round-trips answers, notes and exact highlights for all 100 materials in one imported reading lesson', async () => {
    const { attempts, claimSession, createSession, db, practiceFromHistory, saveReadingAnnotation, saveWorkspaceDraft, sessions, submitWorkspace } = await import('../src/data/db');
    const { exportBackup, importBackup, inspectBackup } = await import('../src/data/backup');
    const first = rawReading.materials[0];
    const blockId = 'x'.repeat(161);
    const materials = Array.from({ length: 100 }, (_, index) => ({
      ...first, id: 'material-' + index, rootId: 'root-' + index,
      blocks: [{ ...first.blocks[0], id: blockId }],
      questions: [{ ...first.questions[0], id: 'question-' + index, blockId }],
    }));
    const pack = await inspectCommunityPack(packageZip({ ...rawReading, organization: 'material-v1', materials }));
    const annotations = materials.map(({ id, blocks }) => ({
      materialId: id, note: 'Note for ' + id, highlights: [{ blockId, start: 0, end: 4, text: blocks[0].text.slice(0, 4) }],
    }));
    try {
      const session = await createSession(organizePractice(pack.lessons[0]), 'annotated');
      expect(session.lesson).toEqual(pack.lessons[0]);
      expect(Object.keys(session.itemHashes!)).toHaveLength(100);
      await claimSession(session.id, 'owner');
      for (const note of annotations) await saveReadingAnnotation(session.id, 'owner', note);
      for (const { questions: [question] } of materials) await saveWorkspaceDraft(session.id, 'owner', question.id, question.answer);
      const submitted = await submitWorkspace(session.id, 'owner');
      expect(submitted.attempts).toHaveLength(100);
      expect(submitted.attempts.every(attempt => attempt.correct)).toBe(true);
      const restored = await importBackup(await inspectBackup(await exportBackup('annotated')));
      const completed = (await sessions.where('profileId').equals(restored).first())!;
      expect(completed.readingAnnotations).toEqual(annotations);
      expect(completed.status).toBe('completed');
      expect(await attempts.where('sessionId').equals(completed.id).count()).toBe(100);
      const reopened = await practiceFromHistory(completed.lesson, restored);
      expect(reopened.lesson).toEqual(session.lesson);
      expect(reopened.id).not.toBe(completed.id);
      expect((await practiceFromHistory(completed.lesson, restored)).id).toBe(reopened.id);
    } finally { await Promise.all(db.tables.map(table => table.clear())); }
  });

  it('rejects new question or variant IDs beyond the save contract while accepting the exact boundary', async () => {
    for (const field of ['id', 'variantGroup']) {
      const valid = structuredClone(rawReading);
      Object.assign(valid.materials[0].questions[0], { [field]: 'x'.repeat(80) });
      expect((await inspectCommunityPack(packageZip(valid))).lessons).toHaveLength(1);
      Object.assign(valid.materials[0].questions[0], { [field]: 'x'.repeat(81) });
      await expect(inspectCommunityPack(packageZip(valid))).rejects.toThrow(field === 'id' ? 'COMMUNITY_LESSON' : 'expected string to have <=80 characters');
    }
  });
  it('imports inert licence text and rejects oversized, control-character and invalid UTF-8 notices', async () => {
    const valid = encoder.encode('Project Gutenberg licence\nSource: https://www.gutenberg.org/policy/license.html');
    for (const name of ['gutenberg-license.txt', 'gutenberg-terms.txt']) {
      expect((await inspectCommunityPack(packageZip(rawReading, { [name]: valid }))).lessons).toHaveLength(1);
      for (const invalid of [new Uint8Array(65537).fill(65), encoder.encode('licence\u0000'), new Uint8Array([0xff])])
        await expect(inspectCommunityPack(packageZip(rawReading, { [name]: invalid }))).rejects.toThrow();
    }
  });

  it('imports a source bank without fabricated prewritten lessons, validates attribution and rejects empty banks', async () => {
    const { corpusSchema, corpusLesson } = await import('../src/core/corpus');
    const corpus = corpusSchema.parse(JSON.parse(readFileSync('public/corpus/voa.json', 'utf8')));
    const makeBank = (bank: typeof corpus, attribution = true) => {
      const files = {
        'lessons.json': encoder.encode('[]'), 'corpus.json': encoder.encode(JSON.stringify(bank)),
        'sources.json': encoder.encode(JSON.stringify(bank.records.map(record => ({ id: record.id, title: record.title, author: record.authors.join('; '), license: record.licence, attribution: attribution ? record.attribution : 'Incorrect attribution', sourceUrl: record.originalUrl })))),
        'open-reading-CC-BY-4.0.txt': new Uint8Array(readFileSync('public/corpus/open-reading-CC-BY-4.0.txt')),
        'open-reading-NOTICE.md': new Uint8Array(readFileSync('public/corpus/open-reading-NOTICE.md')),
      };
      return communityZip(files, 'source-bank', 'B2', 0);
    };
    const pack = await inspectCommunityPack(makeBank(corpus));
    expect(pack.lessons).toEqual([]);
    expect(pack.corpus).toEqual(corpus);
    const generated = corpusLesson(pack.corpus!, new Set(), 0)!;
    expect(generated.materials).toHaveLength(2);
    expect(generated.materials.every(material => !!material.credit)).toBe(true);
    await expect(inspectCommunityPack(makeBank(corpus, false))).rejects.toThrow('COMMUNITY_SOURCE');
    await expect(inspectCommunityPack(makeBank({ ...corpus, records: [] }))).rejects.toThrow();
    const duplicate = { ...corpus, records: [corpus.records[0], { ...corpus.records[0], id: 'voa-999999' }] };
    await expect(inspectCommunityPack(makeBank(duplicate))).rejects.toThrow('COMMUNITY_SOURCE');
  });
  it('keeps imported reading material draft and outside official checks', async () => {
    const pack = await inspectCommunityPack(packageZip({ ...rawReading, reviewStatus: 'approved', official: true }));
    expect(pack.lessons).toHaveLength(1);
    expect(pack.lessons[0].reviewStatus).toBe('draft');
    expect(pack.lessons[0].mode).toBeUndefined();
    expect(pack.lessons[0].communityPackageId).toBe(pack.hash);
    expect(pack.lessons[0].materials[0].rootId).toMatch(new RegExp(`^community:${pack.hash}:`));
    expect(pack.media).toEqual({});
    expect(additionalCredits(pack.lessons[0], pack.sources[0], pack.sources)).toEqual([]);
    expect(pack.lessons[0].materials.every(material => material.credit?.attribution === 'Example author' && material.credit.license === 'Private use')).toBe(true);
  });

  it('groups lesson credits and checks shared recordings and illustrations once per package and digest', async () => {
    const first = rawListening.materials[0], image = new Uint8Array(readFileSync('public/icon-192.png'));
    const audio = { ...first.audio, src: 'media/word.mp3' };
    const illustration = { src: 'media/leaf.png', sha256: sha256(image), alt: rawListening.title, sourceId: 'art' };
    const sources = [rawListening.sourceId, 'text', 'art', 'unused'].map(id =>
      ({ id, title: id, author: 'Author ' + id, attribution: 'Credit ' + id, license: 'Example' }));
    const materials = ['First', 'Second'].map(title => ({ ...first, id: title, rootId: title, title, audio, illustration,
      sourceId: 'text', questions: [{ ...first.questions[0], id: title }] }));
    const pack = await inspectCommunityPack(packageZip({ ...rawListening, materials }, {
      'media/word.mp3': new Uint8Array(readFileSync('public' + first.audio.src)), 'media/leaf.png': image,
      'sources.json': encoder.encode(JSON.stringify(sources)),
    }));
    const [lesson] = pack.lessons, [main] = pack.sources;
    const credits = additionalCredits(lesson, main, pack.sources);
    expect(credits.map(row => row.author)).toEqual(['Author text', 'Author art', audio.author]);
    expect(credits[1].attribution).toBe('Credit art');
    expect(credits[2].license).toBe(audio.license);
    for (const row of credits) expect([...row.materials]).toEqual(['First', 'Second']);
    expect(previewFiles([lesson])).toHaveLength(2);
    const shared = { ...main, author: audio.author, license: audio.license };
    expect(additionalCredits(lesson, shared, ['text', 'art'].map(id => ({ ...shared, id })))).toEqual([]);
    const other = structuredClone(lesson);
    other.materials[0].audio!.sha256 = 'a'.repeat(64);
    expect(previewFiles([lesson, other])).toHaveLength(3);
    other.communityPackageId = 'b'.repeat(64);
    expect(previewFiles([lesson, other])).toHaveLength(5);
  });

  it('maps verified local recordings without contacting their source', async () => {
    const files = Object.fromEntries(rawListening.materials.map((material, index) => [`media/word-${index + 1}.mp3`, new Uint8Array(readFileSync(`public${material.audio.src}`))]));
    const lesson = { ...rawListening, materials: rawListening.materials.map((material, index) => ({ ...material, audio: { ...material.audio, src: `media/word-${index + 1}.mp3` } })) };
    const pack = await inspectCommunityPack(packageZip(lesson, files));
    expect(pack.lessons[0].materials[0].audio?.src).toBe(`/audio/community-${pack.hash}/word-1.mp3`);
    expect(Object.keys(pack.media)).toHaveLength(4);
  });

  it('accepts sourced static PNG illustrations and rejects invalid image data or provenance', async () => {
    const image = new Uint8Array(readFileSync('public/icon-192.png'));
    const illustration = { src: 'media/illustration.png', sha256: sha256(image), alt: { 'zh-Hans': '示例插图', 'zh-Hant': '示例插圖', en: 'Example illustration' }, sourceId: rawReading.sourceId };
    const lesson = { ...rawReading, materials: rawReading.materials.map((material, index) => index ? material : { ...material, illustration }) };
    const pack = await inspectCommunityPack(packageZip(lesson, { 'media/illustration.png': image }));
    expect(pack.lessons[0].materials[0].illustration?.src).toBe(`/images/community-${pack.hash}/illustration.png`);
    expect(pack.media['illustration.png']).toEqual(image);
    const invalid = new Uint8Array(image);
    invalid[0] = 0;
    await expect(inspectCommunityPack(packageZip(lesson, { 'media/illustration.png': invalid }))).rejects.toThrow('COMMUNITY_MEDIA');
    const wrongSource = { ...rawReading, materials: rawReading.materials.map((material, index) => index ? material : { ...material, illustration: { ...illustration, sourceId: 'missing' } }) };
    await expect(inspectCommunityPack(packageZip(wrongSource, { 'media/illustration.png': image }))).rejects.toThrow('COMMUNITY_MEDIA');
  });

  it('accepts a bounded sourced glossary and rejects invalid references', async () => {
    const entry = { term: 'ferncourseword', definition: 'A word used only in this private course.', example: 'This ferncourseword stays local.', sourceId: rawReading.sourceId };
    const dictionary = encoder.encode(JSON.stringify([entry]));
    const pack = await inspectCommunityPack(packageZip(rawReading, { 'dictionary.json': dictionary }));
    expect(pack.dictionary).toEqual([entry]);
    const entries = ['24/7', 'LGBT+', '’hood', '.22'].map(term => ({ ...entry, term }));
    const symbols = await inspectCommunityPack(packageZip(rawReading, { 'dictionary.json': encoder.encode(JSON.stringify(entries)) }));
    expect(symbols.dictionary).toEqual(entries);
    for (const term of ['///', '++', 'x/y', '24/', '.2']) {
      const invalid = encoder.encode(JSON.stringify([{ ...entry, term }]));
      await expect(inspectCommunityPack(packageZip(rawReading, { 'dictionary.json': invalid }))).rejects.toThrow('COMMUNITY_DICTIONARY');
    }
    await expect(inspectCommunityPack(packageZip(rawReading, { 'dictionary.json': encoder.encode(JSON.stringify([{ ...entry, sourceId: 'missing' }])) }))).rejects.toThrow('COMMUNITY_DICTIONARY');
    await expect(inspectCommunityPack(packageZip(rawReading, { 'dictionary.json': encoder.encode(JSON.stringify([{ ...entry, term: '<script>' }])) }))).rejects.toThrow('COMMUNITY_DICTIONARY');
  });

  it('rejects changed files and check-mode claims', async () => {
    await expect(inspectCommunityPack(packageZip(rawReading, {}, true))).rejects.toThrow();
    await expect(inspectCommunityPack(packageZip({ ...rawReading, mode: 'check' }))).rejects.toThrow('COMMUNITY_LESSON');
    const unknownSource = { ...rawReading, materials: rawReading.materials.map(material => ({ ...material, sourceId: 'missing' })) };
    await expect(inspectCommunityPack(packageZip(unknownSource))).rejects.toThrow('COMMUNITY_SOURCE');
    const extra = zipSync({ '../escape.txt': encoder.encode('bad'), 'manifest.json': encoder.encode('{}') });
    await expect(inspectCommunityPack(extra)).rejects.toThrow('COMMUNITY_ZIP');
    await expect(inspectCommunityPack(packageZip(rawReading, { 'media/unused.mp3': encoder.encode('not audio') }))).rejects.toThrow('COMMUNITY_MEDIA');
  });
});
