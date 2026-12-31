import { toolPlan } from './writingMcp';

type Data=Record<string,unknown>;
type PartialCall={id?:string;name:string;args:string;source:'chat'|'block'|'call'};

// Only the separate planning pass accepts multiple calls. The editor still
// requires one atomic, locally validated action.
export function plannerCalls(aliases:readonly string[]) {
  const slots=new Map<number,PartialCall>();
  function invalid():never { throw Error('INVALID_TOOL'); }
  function slot(index:unknown,source:PartialCall['source']) {
    if (typeof index!=='number' || !Number.isSafeInteger(index) || index<0 || index>1000) return invalid();
    const existing=slots.get(index);
    if (existing) {
      if (source!==existing.source || source!=='chat') return invalid();
      return existing;
    }
    if (slots.size>=6) return invalid();
    const current:PartialCall={source,name:'',args:''};
    slots.set(index,current);
    return current;
  }
  function append(current:PartialCall,part:unknown) {
    if (typeof part!=='string' || current.args.length+part.length>8000) invalid();
    current.args+=part;
  }
  return {
    invalid,
    openai(call:Data,fn:Data) {
      if (call.type!=null && call.type!=='function') invalid();
      const current=slot(call.index??0,'chat');
      if (call.id!=null && call.id!=='') {
        if (typeof call.id!=='string' || current.id && current.id!==call.id) invalid();
        current.id=call.id;
      } else if (call.id!==undefined) current.id??='';
      if (fn.name!=null) {
        if (typeof fn.name!=='string') invalid();
        if (fn.name!==current.name || !aliases.includes(current.name)) current.name+=fn.name;
      }
      if (fn.arguments!=null) append(current,typeof fn.arguments==='object'?JSON.stringify(fn.arguments):fn.arguments);
    },
    start(index:unknown,name:unknown,input:unknown,whole=false,id?:unknown) {
      if (typeof name!=='string' || input!=null && (typeof input!=='object' || Array.isArray(input))) invalid();
      const current=slot(index,whole?'call':'block');
      if (id!==undefined && typeof id!=='string') invalid();
      current.id=id;
      current.name=name;
      if (input && (whole || Object.keys(input).length)) append(current,JSON.stringify(input));
    },
    delta(index:unknown,value:unknown) {
      const current=typeof index==='number'?slots.get(index):undefined;
      if (!current || current.source!=='block') return invalid();
      append(current,value);
    },
    result(expected:boolean) {
      if (!slots.size) return expected?invalid():undefined;
      // A later delta may supply the ID. Local IDs can only carry reviewed evidence.
      let evidenceOnly:true|undefined;
      const calls=[...slots].sort(([a],[b])=>a-b).map(([,row])=>{
        if (!aliases.includes(row.name)) return invalid();
        try {
          if (row.id===undefined) evidenceOnly=true;
          return {id:row.id??crypto.randomUUID(),name:row.name,arguments:JSON.parse(row.args || (row.source==='block'?'{}':''))};
        } catch { return invalid(); }
      });
      const parsed=toolPlan.safeParse({calls,evidenceOnly});
      if (!parsed.success || new Set(calls.map(c=>c.id)).size!==calls.length) return invalid();
      return JSON.stringify(parsed.data);
    },
  };
}
