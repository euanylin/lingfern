declare const __LINGFERN_DEV_WORKER__: string;
declare const __LINGFERN_TEXT_REVIEW_KEYS__: string[];
declare const __LINGFERN_CATALOGUE_DIGESTS__: string[];
declare const __LINGFERN_AGENT_DIGEST__: string;
declare const __LINGFERN_AGENT_CONNECTOR__: string;
declare const __LINGFERN_RULE_HASHES__: { scoring: string; generator: string };
declare const __LINGFERN_IPA_AUDIO_INDEX__: Partial<Record<string, { sounds: Record<string, string>; words: Record<string, string> }>>;
declare const __LINGFERN_IPA_SOUND_SOURCES__: Pick<typeof import('../public/ipa/PHONEME_SOURCES.json')[number], 'ipa' | 'source' | 'author' | 'license' | 'licenseUrl' | 'changes'>[];

declare const __LINGFERN_SOURCE_TOPICS__: { rootId: string; sourceHash: string; topic: import('./shared/preferences').Preferences['interests'][number] }[];
declare const __LINGFERN_AUDIO_CREDITS__: { lessons: typeof import('../scripts/lesson-credits').lessonCatalogues; lessonCount: number; examples: number; sounds: number; languages: number };

declare module 'virtual:writing-marked' {
  export { Marked, type Links, type Token, type Tokens } from 'marked';
}

declare module 'virtual:fixture-catalogue' {
  export const catalogue: import('./shared/content').Lesson[];
}

declare module 'virtual:daily-quote-pages' {
  const pages: { ranges: [string, number, number][]; size: number; digests: string[] };
  export default pages;
}

declare module 'virtual:daily-quote-ids' {
  export const overlaps: number[][];
  const ids: string[];
  export default ids;
}

declare module 'virtual:reading-quote-overlaps' {
  const overlaps: string[][];
  export default overlaps;
}

declare module 'virtual:history-sources' {
  const sources: { packages: string[]; rows: [key: string, title: string, pack: number, excerpts: string[]][] };
  export default sources;
}

declare module 'virtual:source-only-packs' {
  const packs: Record<string, 'reading' | 'listening' | undefined>;
  export default packs;
}

declare module 'virtual:reading-materials' {
  const index: {
    files: { path: string; bytes: number; sha256: string }[];
    supplements?: import('./shared/readingDraw').ReadingFile;
    rows: [rootId: string, title: string, group: string, file: number, ordinary: number | null, a1?: number | null, a2?: number | null][];
  };
  export default index;
}

declare module 'virtual:listening-materials' {
  const index: {
    rows: [level: 'A1' | 'A2' | 'B1', group: string, rootId: string, title: string, seconds: number][];
  };
  export default index;
}

declare module 'virtual:reading-draw' {
  const manifest: import('./shared/readingDraw').ReadingManifest | undefined;
  export default manifest;
}

declare module 'virtual:spoken-draw' {
  type Index = import('./core/spokenIndex').SpokenIndex;
  const index: {
    traits: Index['traits'];
    pages: { hashes: string[]; load: () => Promise<{ default: Index['banks'] }> }[];
  } | undefined;
  export default index;
}

declare module 'virtual:spoken-start' {
  const manifest: import('./shared/listeningRanges').ListeningManifest | undefined;
  export default manifest;
}

declare module 'virtual:spoken-picker' {
  const picker: import('./data/listeningPicker').ListeningPicker | undefined;
  export default picker;
}
