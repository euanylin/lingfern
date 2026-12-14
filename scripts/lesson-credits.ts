import { readFileSync, readdirSync } from 'node:fs';

function lessonPaths(path: string) {
  type Clip = { audio: { src: string } };
  const data: Clip[] | Record<string, Clip[] | number> = JSON.parse(readFileSync('public' + path, 'utf8'));
  return Object.values(data).flat().flatMap(row => typeof row === 'number' ? [] : [row.audio.src]);
}

// Keep the lesson transcripts and per-file provenance in their original manifests.
const lessons: { path: string }[] = JSON.parse(readFileSync('content/audio-sources.json', 'utf8'));
export const lessonFiles = new Set(lessons.map(row => row.path));
export const lessonCatalogues = readdirSync('public/audio', { recursive: true, encoding: 'utf8' })
  .filter(file => file.endsWith('.json')).sort().map(file => {
    const path = '/audio/' + file.replaceAll('\\', '/');
    const [folder, name] = path.slice('/audio/'.length, -5).split('/');
    const exercise = name === 'MAINIDEA' ? 'Main idea' : name[0] + name.slice(1).toLowerCase();
    const files = new Set(lessonPaths(path));
    for (const file of files) lessonFiles.add(file);
    return { path, label: folder.split('-')[0].toUpperCase() + ' · ' + exercise, count: files.size };
  });
