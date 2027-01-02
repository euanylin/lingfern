import type { CommunitySource } from '../data/communityPack';
import { materialPackageId, type Lesson } from '../shared/content';

type Credit = { title?: string; author: string; license: string; attribution?: string };

export function additionalCredits(lesson: Lesson, main: CommunitySource, sources: readonly CommunitySource[]) {
  const byId = new Map(sources.map(source => [source.id, source]));
  const groups = new Map<string, Credit & { materials: Set<string> }>();
  const creditKey = ({ title, author, license, attribution }: Credit) => JSON.stringify([title, author, license, attribution]);
  const primary = creditKey(main);
  function include(credit: Credit, material: string) {
    const key = creditKey(credit);
    if (key === primary) return;
    const { title, author, license, attribution } = credit;
    const group = groups.get(key) ?? { title, author, license, attribution, materials: new Set<string>() };
    if (material !== title) group.materials.add(material);
    groups.set(key, group);
  }
  for (const material of lesson.materials) {
    const text = material.sourceId && byId.get(material.sourceId);
    const image = material.illustration && byId.get(material.illustration.sourceId);
    for (const source of [text, image]) if (source) include(source, material.title);
    const audio = material.audio;
    if (audio && ![main, text, image].some(source => source && source.author === audio.author && source.license === audio.license))
      include(audio, material.title);
  }
  return [...groups.values()];
}

type Material = Lesson['materials'][number];
type PreviewFile = NonNullable<Material['audio'] | Material['illustration']>;

export function previewFiles(lessons: readonly Lesson[]) {
  const files = new Map<string, { hash?: string; file: PreviewFile; material: Material }>();
  for (const lesson of lessons) for (const material of lesson.materials) {
    const hash = materialPackageId(lesson, material);
    for (const file of [material.audio, material.illustration]) if (file) {
      files.set(JSON.stringify([hash, file.src, file.sha256]), { hash, file, material });
    }
  }
  return [...files.values()];
}
