import { beforeEach, expect, it } from 'vitest';
import { attempts, claimSession, createCombinedPractice, createSession, db, feedbackNotes, releaseSession, saveFeedbackNote,
  saveSelfAssessment, saveWorkspaceDraft, sessions, submit, submitWorkspace } from '../src/data/db';
import { prepareSessionResponses, restartPractice } from '../src/data/deletion';
import { samePracticeSessions } from '../src/data/practice';
import { readSyncEvents } from '../src/data/sync';
import { questions } from '../src/shared/content';
import listening from './fixtures/content/a1-listening.json';
import summary from './fixtures/content/b1-summary-reading.json';

beforeEach(async () => { await Promise.all(db.tables.map(table => table.clear())); });

for (const combined of [false, true]) for (const edit of ['assessment', 'note']) {
  it('requires new confirmation after a late ' + edit + (combined ? ' on the completed peer' : ' on the active exercise'), async () => {
    const [reading, listeningPart] = combined ? await createCombinedPractice(summary, listening, 'p') : [await createSession(summary, 'p')];
    await claimSession(reading.id, 'reader');
    if (combined) {
      for (const { question } of questions(reading.lesson)) await saveWorkspaceDraft(reading.id, 'reader', question.id, 'An answer.');
      await submitWorkspace(reading.id, 'reader');
    } else await submit(reading.id, 'reader', 'An answer.');
    await releaseSession(reading.id, 'reader');
    const selected = await sessions.toArray();
    const active = listeningPart ?? reading;
    const answer = (await attempts.toArray())[0];
    const before = prepareSessionResponses('p', selected);
    await claimSession(reading.id, 'editor');
    if (edit === 'assessment') await saveSelfAssessment(reading.id, 'editor', answer.questionId, ['met', 'revise', 'unsure']);
    else await saveFeedbackNote({ id: crypto.randomUUID(), profileId: 'p', attemptId: answer.id, kind: 'text',
      content: 'New feedback', unknownReferences: false, createdAt: new Date().toISOString() });
    await releaseSession(reading.id, 'editor');
    expect(samePracticeSessions(selected, await sessions.toArray())).toBe(true);
    await expect(restartPractice('p', active.id, selected, await before())).rejects.toThrow('CONFLICT');
    expect(await sessions.count()).toBe(selected.length);
    expect(await attempts.count()).toBe(combined ? 2 : 1);
    if (edit === 'assessment') expect((await attempts.get(answer.id))?.selfAssessment).toEqual(['met', 'revise', 'unsure']);
    else expect(await feedbackNotes.count()).toBe(1);
    expect(await readSyncEvents('p', db, ['deletion'])).toEqual([]);
    // Renewing a lease and reordering peers do not change the records at risk.
    const fresh = prepareSessionResponses('p', [...selected].reverse());
    await claimSession(active.id, 'reader');
    await releaseSession(active.id, 'reader');
    await restartPractice('p', active.id, selected, await fresh());
    expect(await sessions.count()).toBe(0);
    expect(await attempts.count()).toBe(0);
    expect(await feedbackNotes.count()).toBe(0);
  });
}
