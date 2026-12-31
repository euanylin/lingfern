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

describe('community lesson packages', () => {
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
    material.questions = [{ ...common, options: ['Mira', 'mira', 'Mira!'], answer: 0, explanations: [explanation, explanation, explanation] }];
    await expect(inspectCommunityPack(packageZip(lesson))).resolves.toBeDefined();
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
    for (const word of ['می\u200cروم', 'क्\u200dष', 'cafe\u0301', 'سَلَام', '✈️', '👩‍🎓', '恢\u{e0100}']) {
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
    expect(attempts.map(a => [a.correct, a.rule])).toEqual([[false, 'completion-authored-variants-v5'], [false, 'gap-fill-exact-source-v5']]);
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
