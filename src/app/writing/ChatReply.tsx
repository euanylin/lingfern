import { lazy, Suspense } from 'react';

const AssistantReply = lazy(() => import('./AssistantReply').catch(() => ({ default: ({ text }: { text: string }) => text })));

export function ChatReply({ text }: { text: string }) {
  return <Suspense fallback={text}><AssistantReply text={text}/></Suspense>;
}
