import { useLayoutEffect, useState } from 'react';
import type { Credential } from './useApiSettings';

export type RequestEnd = 'stop' | 'recipient' | 'scope';
export type AssistantRequest = {
  signal: AbortSignal;
  current: () => boolean;
  finish: () => boolean;
};

// One owner per mounted surface. Stopping releases the slot synchronously.
// Neither an old finally block nor a late validator can finish its successor.
export function requestSlot() {
  let active: { request: AssistantRequest; abort: AbortController; stopped:(reason:RequestEnd)=>void } | undefined;
  function begin(stopped:(reason:RequestEnd)=>void) {
    if (active) return;
    const abort = new AbortController();
    const request:AssistantRequest = {
      signal: abort.signal,
      current: () => active?.request === request,
      finish() {
        if (!request.current()) return false;
        active = undefined;
        return true;
      },
    };
    active = {request,abort,stopped};
    return request;
  }
  function cancel(reason:RequestEnd | 'unmount' = 'stop') {
    const prior = active;
    if (!prior) return;
    active = undefined;
    prior.abort.abort();
    if (reason !== 'unmount') prior.stopped(reason);
  }
  return { begin, cancel, pending: () => !!active };
}

type Recipient = { id: string; credential: Credential };

// Ignore new object identities from liveQuery and harmless label changes.
// Invalidate the operation on a model switch or replacement of the same key.
export function useAssistantRequests(profileId:string, recipient?:Recipient) {
  const [requests] = useState(requestSlot);
  const key = recipient?.credential;
  useLayoutEffect(() => () => requests.cancel('unmount'),[requests]);
  useLayoutEffect(() => { requests.cancel('recipient'); },
    [requests,profileId,recipient?.id,key?.id,key?.provider,key?.baseUrl,key?.key]);
  return requests;
}
