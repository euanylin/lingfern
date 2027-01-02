import { AnimatedDetails } from '../AnimatedDetails';
import { useLayoutEffect, useRef, useState } from 'react';
import { envelope } from '../../shared/assistant';
import { parseGradeReply, type GradeContext } from '../../shared/aiGrading';
import { toolPlan } from '../../shared/writingMcp';
import { writingPlan } from '../../shared/writingAi';
import { SettingsPicker } from '../SettingsPicker';
import { messages } from '../../locales';
import type { Locale } from '../../shared/locale';
import { modelConnection } from './agent';
import type { useApiSettings } from './useApiSettings';
import { describeReplyFailure, formatReplyFailure, streamProvider, streamWriting, type ReplyFailure } from './provider';

export function ModelProbe({available,activeModel,locale}:{
  available:ReturnType<typeof useApiSettings>['available']; activeModel?:string; locale:Locale;
}) {
  const t=messages('writing')[locale];
  const [mode,setMode]=useState('text');
  const [selected,setSelected]=useState<string>();
  const [result,setResult]=useState<''|'modelTestOk'|'modelTestMismatch'|ReplyFailure>('');
  const status=typeof result==='string'?result&&t[result]:formatReplyFailure(result,locale,t.modelTestMismatch);
  const [busy,setBusy]=useState(false);
  const pending=useRef<AbortController|undefined>(undefined);
  const choices=available.map(choice=>choice.option);
  const preferred=selected??activeModel;
  const current=preferred?available.find(item=>item.id===preferred):available[0];
  const key=current?.credential;
  const group=key?.provider==='mcp'?key.group:undefined;
  const stop=()=>{pending.current?.abort();pending.current=undefined;setBusy(false);setResult('');};
  useLayoutEffect(()=>{
    stop();
    return ()=>{pending.current?.abort();pending.current=undefined;};
  },[mode,current?.id,key?.provider,key?.id,key?.key,key?.baseUrl,key?.authHeader,key?.apiMode,group]);
  if (!choices.length) return null;

  async function test() {
    if (pending.current || !current) return;
    const controller=new AbortController();
    pending.current=controller;
    setBusy(true);setResult('');
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(current.item.provider==='mcp'?305_000:60_000)]);
    try {
      const challenge='Lingfern-'+crypto.randomUUID().slice(0,8);
      const connection=modelConnection(current.item,current.credential);
      const messages=(instruction:string)=>[{role:'user' as const,content:JSON.stringify({
        module:'writing',documents:[],documentScope:'none',instruction,
      })}];
      let valid=false;
      if (mode==='grade') {
        const context:GradeContext={skill:'reading',locale:'en',sources:[{id:'s',text:'The class meets in Room C on Monday.'}],
          items:[{id:challenge,source:'s',question:'When and where does the class meet?',
            criteria:['Names Monday.','Names Room C.'],answers:['On Monday in Room C.'],
            reference:'Monday in Room C.',rationale:'Both facts are explicit in the source.'}]};
        const raw=await streamProvider('/api/ai/grade',{...connection,context},signal);
        const [result]=parseGradeReply(raw,context);
        valid='criteria' in result && result.criteria.every(row=>row.points===1);
      } else if (mode==='args') {
        const tool={name:'lookup',inputSchema:{type:'object',properties:{code:{type:'string'}},required:['code'],additionalProperties:false}};
        const raw=await streamProvider('/api/writing/generate',{...connection,
          messages:messages('Use lookup to check this code: '+challenge),
          mcpPlan:{tools:[{alias:'lf_mcp_1',tool}],rounds:[]}},signal);
        const {calls}=toolPlan.parse(envelope(raw));
        valid=calls.length===1 && calls[0].name==='lf_mcp_1' && calls[0].arguments.code===challenge
          && Object.keys(calls[0].arguments).length===1;
      } else {
        const prompt=messages('Return only this exact string as your answer: '+challenge);
        const raw=connection.provider==='mcp'
          ? await streamProvider('/api/writing/generate',{...connection,messages:prompt},signal)
          : await streamWriting({...connection,messages:prompt},signal,()=>{});
        const plan=writingPlan(raw,undefined,true);
        valid=plan.kind==='answer' && plan.text.trim()===challenge;
      }
      signal.throwIfAborted();
      setResult(valid?'modelTestOk':'modelTestMismatch');
    } catch (error) {
      if (!controller.signal.aborted) setResult(describeReplyFailure(error));
    } finally {
      if (pending.current===controller) {pending.current=undefined;setBusy(false);}
    }
  }
  return <AnimatedDetails className="model-probe api-disclosure" onExpandedChange={expanded=>{if (!expanded) stop();}}>
    <summary>{t.modelTest}</summary>
    <div className="agent-fields">
      <SettingsPicker variant="field" floating menuAlign="end" label={t.chooseModel} value={current?.id??''}
        options={choices} display={choices.find(option=>option.value===current?.id)?.label??t.chooseModel} disabled={busy} onChange={setSelected}/>
      <SettingsPicker variant="field" floating menuAlign="end" label={t.modelTestType} value={mode} disabled={busy}
        options={[{value:'text',label:t.modelTestText},{value:'args',label:t.modelTestArgs},{value:'grade',label:t.modelTestGrade}]}
        onChange={setMode}/>
      <small className="muted">{t.fastCost}</small>
      <button type="button" className="button" disabled={!current} onClick={busy?stop:()=>void test()}>{busy?t.stop:t.modelTest}</button>
      {(busy || status) && <span role="status">{busy?t.running:status}</span>}
    </div>
  </AnimatedDetails>;
}
