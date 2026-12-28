import { topicSchema } from '../shared/content';

const sourceTopics = new Map(__LINGFERN_SOURCE_TOPICS__.map(record => [record.rootId, record]));

export function materialTopic(root: string, hash?: string) {
  const source = sourceTopics.get(root);
  return source && source.sourceHash === hash && topicSchema.safeParse(source.topic).success ? source.topic : 'general';
}

export function readingTopic({ source }: { source: { rootId: string; sourceHash: string; id: string } }) {
  const label = sourceTopics.get(source.rootId);
  // Unlabelled collections retain their previous source-family draw.
  return label?.sourceHash === source.sourceHash ? label.topic : source.id.split('-')[0];
}
