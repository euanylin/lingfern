import { Suspense } from 'react';
import { lazyPreview } from './lazyPreview';

const AssistantReply = lazyPreview<{ text: string }>(() => import('./AssistantReply'), ({ text }) => text);

export function ChatReply({ text }: { text: string }) {
  return <Suspense fallback={text}><AssistantReply text={text}/></Suspense>;
}
