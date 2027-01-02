import {useState} from 'react';
import {attempts,db,settings,type Attempt} from '../../data/db';
import type {Lesson,Locale} from '../../shared/content';
import {writingPlan} from '../../shared/writingAi';
import {messages} from '../../locales';
import {modelConnection} from './agent';
import {describeReplyFailure,formatReplyFailure,type ReplyFailure} from './provider';
import {useAssistantRequests} from './request';
import {assistantTurn} from './turn';
import {useApiSettings} from './useApiSettings';

// Mounted only for the open preview. Changing the selection, attempt or
// recipient cancels the old request. Feedback cannot write a grade or a note.
export function PracticeFeedback({attempt,locale,skill,instruction,sections,onReply}:{
  attempt:Attempt; locale:Locale; skill:Lesson['skill']; instruction:string;
  sections:{label:string;text:string}[]; onReply:(text:string)=>void;
}) {
  const api=useApiSettings(attempt.profileId,skill);
  const requests=useAssistantRequests(attempt.profileId,api.active);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<ReplyFailure>();
  const w=messages('writing')[locale],t=messages('aiHandoff')[locale];
  const model=api.active;
  if (!model || !api.ready || !navigator.onLine) return null;

  async function ask() {
    if (!model || api.switching || !navigator.onLine) return;
    const action=requests.begin(()=>setBusy(false));
    if (!action) return;
    setBusy(true);
    setError(undefined);
    try {
      const same=()=>db.transaction('r',attempts,settings,async()=>{
        const [current,profile]=await Promise.all([attempts.get(attempt.id),settings.get('activeProfile')]);
        return current?.profileId===attempt.profileId && (profile?.value??'local-guest')===attempt.profileId &&
          current.sessionId===attempt.sessionId && current.questionId===attempt.questionId &&
          current.submittedAt===attempt.submittedAt && JSON.stringify(current.answer)===JSON.stringify(attempt.answer);
      });
      if (!await same() || !action.current()) throw Error('SCOPE');
      const text=await assistantTurn({
        path:'/api/writing/generate',connection:modelConnection(model.item,model.credential),
        signal:action.signal,current:action.current,stale:'SCOPE',keys:api.secrets,history:[],
        context:()=>({module:'writing',responseMode:'chat only',documentScope:'none',documents:[],
          availableSkills:[],instruction,locale,practice:{skill,sections}}),
        parse:raw=>{
          const plan=writingPlan(raw,undefined,true);
          if (plan.kind!=='answer' || new TextEncoder().encode(plan.text).length>65536) throw Error('SCOPE');
          return plan.text;
        },
      });
      if (!await same()) throw Error('SCOPE');
      if (action.current()) onReply(text);
    } catch(failure) {
      if (action.current()) setError(describeReplyFailure(failure));
    } finally {
      if (action.finish()) setBusy(false);
    }
  }
  return <div className="ai-direct-feedback">
    <button type="button" className="button" disabled={!busy && (api.switching || !sections.length)}
      onClick={()=>busy?requests.cancel():void ask()}>
      {busy?w.stop:<>{w.askPreview} · <bdi>{model.compact}</bdi></>}
    </button>
    {busy && <p role="status">{requests.label(w)??w.running}</p>}
    {error && <p role="alert" className="error">{formatReplyFailure(error,locale,t.invalid)}</p>}
  </div>;
}
