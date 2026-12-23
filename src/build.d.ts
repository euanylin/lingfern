declare const __LINGFERN_DEV_WORKER__: string;
declare const __LINGFERN_AGENT_DIGEST__: string;
declare const __LINGFERN_AGENT_CONNECTOR__: string;
declare const __LINGFERN_RULE_HASHES__: { scoring: string; generator: string };
declare const __LINGFERN_IPA_AUDIO_INDEX__: Partial<Record<string, { sounds: Record<string, string>; words: Record<string, string> }>>;
declare const __LINGFERN_IPA_SOUND_SOURCES__: Pick<typeof import('../public/ipa/PHONEME_SOURCES.json')[number], 'ipa' | 'source' | 'author' | 'license' | 'licenseUrl' | 'changes'>[];

declare const __LINGFERN_SOURCE_TOPICS__: { rootId: string; sourceHash: string; topic: import('./shared/preferences').Preferences['interests'][number] }[];
declare const __LINGFERN_AUDIO_CREDITS__: { lessons: typeof import('../scripts/lesson-credits').lessonCatalogues; lessonCount: number; examples: number; sounds: number; languages: number };

declare module 'virtual:history-sources' {
  const sources: { packages: string[]; rows: [key: string, title: string, pack: number, excerpts: string[]][] };
  export default sources;
}
