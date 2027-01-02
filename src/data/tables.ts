import Dexie, { type Table } from 'dexie';
import type { Corpus } from '../core/corpus';
import type { SpokenCorpus } from '../core/spokenCorpus';
import type { SavedGrade } from '../shared/aiGrading';
import { cleanApiSettings } from '../shared/apiSettings';
import type { Answer, Lesson, SelfAssessment } from '../shared/content';
import type { Exposure } from '../shared/exposure';
import type { Workspace } from '../shared/practiceWorkspace';
import type { Preferences } from '../shared/preferences';
import type { ReadingAnnotation } from '../shared/readingAnnotations';
import { writingModelList } from '../shared/writingAi';
import type { CommunityDictionaryEntry, CommunitySource } from './communityPack';

type Assistance = { hintLevel: number; playbackRequests?: number; audioCompleted?: boolean; dictionaryUsed?: boolean; teachingProvided?: boolean };
export type Session = {
  id: string; syncSessionId?: string; profileId: string; lesson: Lesson; contentHash: string;
  ruleHashes?: { scoring: string; generator?: string };
  itemHashes?: Record<string, string>;
  submissionBlocked?: true; // Derived for display only. Never stored or synchronized.
  recordsDeleted?: true; position: number; status: 'active' | 'completed' | 'ended'; startedAt: string;
  checkStartedAt?: string; checkEndedAt?: string; checkDeviceId?: string; checkGroupId?: string;
  practiceGroupId?: string;
  workspace?: Workspace;
  localHints?: Record<string, { shared: number; levels: Record<string, number> }>;
  readingAnnotations?: ReadingAnnotation[]; draft?: Answer; draftSavedAt?: string; assistance: Assistance; owner?: string; leaseUntil: number; lockMode?: 'web-lock';
};
export type Attempt = {
  id: string; syncRecordId?: string; sessionId: string; profileId: string; questionId: string; rootId: string;
  answer: Answer; correct: boolean | null; rule: string; scoringHash?: string; assistance: Assistance; submittedAt: string;
  selfAssessment?: SelfAssessment;
  aiGrade?: SavedGrade;
};
export type Profile = { id: string; name: string; nameIsCustom?: true; createdAt: string; preferences?: Preferences };
export const maxBookmarkIdLength = 4096;
export type Memory = { profileId: string; memoryId: string; term: string; definition: string; savedAt: string };
export type FeedbackNote = { id: string; profileId: string; attemptId: string; kind: 'text' | 'structured'; content: string; unknownReferences: boolean; createdAt: string };
export type CommunityPackageRecord = { profileId: string; hash: string; id: string; lessons: Lesson[]; sources: CommunitySource[]; dictionary?: CommunityDictionaryEntry[]; corpus?: Corpus; spoken?: SpokenCorpus; state: 'staged' | 'ready'; installedAt: string;
  preview?: { token: string; recordings: Record<string, Blob> };
};

export const db = new Dexie('lingfern');
db.version(9).stores({
  sessions: 'id, profileId, status', attempts: 'id, sessionId, profileId', exposures: '[profileId+rootId]', settings: 'key', profiles: 'id',
  memories: '[profileId+memoryId], profileId', feedbackNotes: 'id, profileId, attemptId',
  communityPacks: '[profileId+hash], profileId, id, state', syncEvents: '[profileId+id], profileId',
  syncBatches: '[profileId+deviceId+batchId], profileId, [profileId+state]', syncClocks: 'profileId', syncConflicts: '[profileId+hash], profileId',
  syncDownloads: '[profileId+accountId+bindingVersion], profileId', syncReceipts: '[profileId+accountId+bindingVersion+deviceId+batchId], profileId',
  syncUploads: '[profileId+accountId+bindingVersion+deviceId+batchId], profileId',
});
db.version(10).stores({ syncEvents: '[profileId+id], profileId, [profileId+type]' });
db.version(11).stores({ writingDocuments: '[profileId+id], profileId', writingVersions: '[profileId+id+revision], [profileId+id], profileId', writingState: 'profileId', writingExtensions: '[profileId+id], profileId', writingSyncBase: '[profileId+id], profileId' });
// Workspace backups exclude the encrypted key tables.
db.version(12).stores({ aiVaultRecords: '[profileId+id], profileId', aiVaultSecrets: '[profileId+id], profileId', aiVaultDevice: 'id' });
db.version(13).stores({ apiSettings: 'profileId' }).upgrade(async tx => {
  const writing = tx.table('writingState'), api = tx.table('apiSettings');
  const rows = await writing.toArray();
  for (const { profileId, models, activeModel, ...view } of rows) {
    const parsed = writingModelList.safeParse(models);
    if (parsed.success) await api.put(cleanApiSettings({
      profileId, models: parsed.data, choices: {}, defaultModel: typeof activeModel === 'string' ? activeModel : undefined,
    }));
    await writing.put({ profileId, ...view });
  }
});
// Generated variants are unique per profile and mode. A non-unique index also
// covers legacy and imported sessions that legitimately share a lesson ID.
db.version(14).stores({ sessions: 'id, profileId, status, [profileId+lesson.id]' });
export const syncEvents = db.table('syncEvents');
export const syncClocks = db.table('syncClocks');
export const sessions = db.table('sessions') as Table<Session, string>;
export const attempts = db.table('attempts') as Table<Attempt, string>;
export const exposures = db.table('exposures') as Table<Exposure, [string, string]>;
export type ArchivedChoice = [question: string, slot: number, answer: Answer];
export type ChoiceArchive = { session: string; contentHash: string; choices: ArchivedChoice[] };
export const settings = db.table('settings') as Table<{ key: string; value: string; archived?: ChoiceArchive }, string>;
export const profiles = db.table('profiles') as Table<Profile, string>;
export const memories = db.table('memories') as Table<Memory, [string, string]>;
export const feedbackNotes = db.table('feedbackNotes') as Table<FeedbackNote, string>;
export const communityPacks = db.table('communityPacks') as Table<CommunityPackageRecord, [string, string]>;

// Check inside the write transaction so another tab cannot switch profiles mid-delete.
export async function requireActiveProfile(profileId: string, database: Dexie = db) {
  const active = await database.table('settings').get('activeProfile');
  if (active && active.value !== profileId) throw new Error('SYNC_SCOPE_CHANGED');
}
