import type { Locale } from '../../shared/locale';
import { liveQuery } from 'dexie';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { containsCredential } from '../../shared/assistant';
import { writingMcpEndpoint } from '../../shared/writingMcp';
import { closeModal, isBackdropClick, showModal } from '../modal';
import { McpAction, McpControls, type McpCallbacks, type ToolChoice } from '../writing/McpControls';
import { readExtensions, removeExtension, savedMcpServer, saveExtensions, type WritingExtension } from '../writing/extensionRecords';
import { readMcpEndpoint } from '../writing/mcpClient';
import type { WritingCopy } from '../writing/copy';
import { closeTools, type McpInput, type OfferedTool, type Reviewed } from './toolLoop';
import type { useApiSettings } from './useApiSettings';
import { AgentSettings } from './AgentSettings';
import { McpSection, type McpLayout } from './McpSection';
import { apiCopy } from './copy';
import { WritingIcon } from '../writing/WritingIcon';
import { FieldGroup } from './FieldGroup';
import { useMessageKey } from '../useMessageKey';
import './api-fields.css';
import './mcp.css';

type Api = ReturnType<typeof useApiSettings>;
type Review = ToolChoice & { args: string; signal: AbortSignal; check: () => void; finish: (result?: string,args?:string) => void; unique?:(args:string)=>void };

function Servers({ profileId, t, keys, callbacks, locale, layout }: {
  profileId: string; t: WritingCopy; keys: string[]; callbacks?: McpCallbacks; locale: Locale; layout?:McpLayout;
}) {
  const [loaded,setLoaded] = useState<WritingExtension[]>();
  const servers = loaded ?? [];
  const [url,setUrl] = useState('');
  const [error,setError] = useMessageKey(t);
  const [saving,setSaving] = useState(false);
  useLayoutEffect(() => {
    const sub = liveQuery(() => readExtensions(profileId)).subscribe({
      next: items => setLoaded(items.filter(item => item.kind === 'mcp')),
      error: () => { setLoaded([]); setError('error'); },
    });
    return () => sub.unsubscribe();
  },[profileId,setError]);
  const [editing,setEditing]=useState<WritingExtension>();
  const [deleting,setDeleting]=useState<string>();
  const endpoint = url.trim();
  const valid = writingMcpEndpoint.safeParse(endpoint).success;
  const current = savedMcpServer(servers, endpoint);
  async function save(item?: WritingExtension) {
    if (saving) return;
    setSaving(true); setError('');
    try {
      if (!item && containsCredential(endpoint,keys)) { setError('mcpSecret'); return; }
      await saveExtensions(profileId,item ? {...item,enabled:!item.enabled} : editing ? {...editing,content:JSON.stringify({url:endpoint}),name:new URL(endpoint).hostname.slice(0,150)} : {
        id:crypto.randomUUID(),kind:'mcp',name:new URL(endpoint).hostname.slice(0,150),
        content:JSON.stringify({url:endpoint}),enabled:true,files:[],description:'',
      });
      setEditing(undefined);
    } catch (error) { setError(error instanceof Error && error.message==='MCP_DUPLICATE'?'mcpDuplicate':'error'); }
    finally { setSaving(false); }
  }
  const fields = <FieldGroup><div className="mcp-servers">
    <p className="muted">{t.mcpGuide}</p>
    {servers.map(item => <div key={item.id} className="mcp-server">
      <button type="button" className="button" disabled={!item.enabled || !!editing}
        aria-pressed={current === item} onClick={() => setUrl(readMcpEndpoint(item.content))}>
        <bdi>{item.name}</bdi><small dir="ltr">{readMcpEndpoint(item.content)}</small>
      </button>
      <button type="button" className="button" disabled={saving} onClick={() => void save(item)}>{item.enabled ? t.disable : t.enable}</button>
      <button type="button" className="button writing-icon-button" aria-label={t.editExtension} title={t.editExtension}
        disabled={saving} onClick={()=>{setEditing(item);setUrl(readMcpEndpoint(item.content));setDeleting(undefined);}}><WritingIcon name="rename"/></button>
      <button type="button" className={deleting===item.id?'button service-danger':'button writing-icon-button'}
        aria-label={deleting===item.id?t.confirm:t.remove} title={deleting===item.id?t.confirm:t.remove} disabled={saving} onClick={()=>{
        if (deleting!==item.id) {setDeleting(item.id);return;}
        setSaving(true);
        void removeExtension(profileId,item.id).then(()=>{setUrl('');setEditing(undefined);setDeleting(undefined);})
          .catch(()=>setError('error')).finally(()=>setSaving(false));
      }}>{deleting===item.id?t.confirm:<WritingIcon name="trash"/>}</button>
      {deleting===item.id && <button type="button" className="button" onClick={()=>setDeleting(undefined)}>{t.cancel}</button>}
    </div>)}
    <label>HTTPS URL<input type="url" inputMode="url" dir="ltr" autoComplete="off" spellCheck={false} placeholder="https://example.com/mcp"
      value={url} maxLength={500} onChange={event => { setUrl(event.target.value); setError(''); }}/></label>
    {!current && <button type="button" className="button" disabled={saving || !valid}
      onClick={() => void save()}>{t.save}</button>}
    {error && <p role="alert" className="error">{error}</p>}
    {editing && <button type="button" className="button" onClick={()=>{setEditing(undefined);setUrl('');}}>{t.cancel}</button>}
    {!editing && valid && (current?.enabled || !current && callbacks) && <McpControls key={endpoint+'/'+current?.id} profileId={profileId} serverId={current?.id} content={JSON.stringify({url:endpoint})}
      t={t} keys={keys} {...callbacks}/>}
  </div></FieldGroup>;
  const words = apiCopy[locale].summary;
  const count = new Intl.NumberFormat(locale);
  const status = <span>{!loaded ? words.checking : servers.length ? <>{words.enabled} <bdi dir="ltr">{count.format(servers.filter(item=>item.enabled).length)} / {count.format(servers.length)}</bdi></> : words.absent}</span>;
  return <McpSection layout={layout} className="api-tools" title={words.tools} status={status} pendingContent={!loaded} onExpandedChange={expanded => {
    if (!expanded) {
      setEditing(undefined); setDeleting(undefined); setUrl(''); setError('');
    }
  }}>
    {fields}
  </McpSection>;
}

export function McpSettingsCard({ locale, profileId, api, t }: { locale:Locale; profileId:string; api:Api; t:WritingCopy }) {
  return <section className="settings-card api-card api-connections" aria-labelledby="api-connections-title">
    <h2 id="api-connections-title">{t.mcp}</h2>
    <AgentSettings locale={locale} key={profileId} api={api} t={t}/>
    <Servers key={'servers/'+profileId} profileId={profileId} t={t} keys={api.secrets} locale={locale}/>
  </section>;
}

export function useAssistantMcp(locale:Locale, profileId: string, api: Api, t: WritingCopy, scope: string, cancel: () => void) {
  const [open,setOpen] = useState<AbortController>();
  const [input,setInput] = useState<McpInput>();
  const [review,setReview] = useState<Review>();
  const [receipts,setReceipts]=useState<string[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const visible = !!open || !!review;
  const staged=useRef<McpInput>(undefined);
  const replace=(value?:McpInput,keep=false)=>{
    if (!keep) closeTools(staged.current);
    staged.current=value;
    setInput(value);
  };
  useLayoutEffect(()=>()=>closeTools(staged.current),[]);
  useLayoutEffect(()=>()=>open?.abort(),[open]);
  useLayoutEffect(() => { if (open || review) showModal(dialog.current); },[open,review]);
  const dismiss = () => {
    // End tool work immediately, even while the dialog is fading out.
    open?.abort();
    closeModal(dialog.current, () => setOpen(undefined));
  };
  const credential = api.active?.credential;
  const group = credential?.provider === 'mcp' ? credential.group : undefined;
  useLayoutEffect(() => {
    setOpen(undefined);
  },[profileId,scope]);
  useLayoutEffect(() => {
    replace();
    setReceipts([]);
    if (open) dismiss();
  },[profileId,scope,api.active?.id,credential?.id,credential?.provider,credential?.key,credential?.baseUrl,credential?.apiMode,credential?.authHeader,group]);
  const keys = api.secrets;
  const offered=typeof input==='object' && 'offers' in input?input.offers:[];
  const callbacks = (done:()=>void): McpCallbacks => ({
    offered,
    onContext: result => { replace(result); done(); },
    onTool: api.active ? (choice,tools) => {
      done();
      const offer=(tool:ToolChoice['tool']):OfferedTool=>({
        tool, endpoint:choice.endpoint,keys:choice.keys, close:choice.connection.close,checkServer:async()=>{
          if (choice.connection.changed.has('tools')) throw Error('MCP_CHANGED');
          await choice.connection.checkServer?.();
        },
        review:(args,signal,check,unique)=>new Promise<Reviewed>((resolve,reject)=>{
          check();
          function finish(result?:string,actual?:string) {
            signal.removeEventListener('abort',abort);
            closeModal(dialog.current,()=>setReview(current=>current?.finish===finish?undefined:current));
            if (result && actual) {
              setReceipts(previous=>[...previous,tool.name+' ('+new URL(choice.endpoint).host+')']);
              resolve({args:actual,result});
            }
            else reject(signal.reason??Error('MCP_CANCELLED'));
          }
          const abort=()=>finish();
          signal.addEventListener('abort',abort,{once:true});
          setReview({...choice,tool,args,signal,check,finish,unique});
        }),
      });
      if (!tools) { replace(offer(choice.tool));return; }
      const prior=typeof input==='object' && 'offers' in input?input.offers:[];
      const offers=[...prior.filter(item=>item.endpoint!==choice.endpoint),...tools.map(tool=>({...offer(tool),endpoint:choice.endpoint}))];
      if (prior.length) for (const item of prior) if (item.endpoint===choice.endpoint) item.close?.();
      replace({offers},!!prior.length);
    } : undefined,
  });
  const close = () => { if (review) cancel(); else dismiss(); };
  const fields = (layout:McpLayout, done:()=>void, signal?:AbortSignal) => <>
    <AgentSettings layout={layout} locale={locale} key={profileId} api={api} t={t} onDone={done}/>
    <Servers layout={layout} key={JSON.stringify([profileId,scope,api.active?.id])} profileId={profileId} t={t} keys={keys} locale={locale}
      callbacks={{...callbacks(done),panelSignal:signal}}/>
  </>;
  const settings = (done:()=>void) => <div className="writing-chat-settings assistant-mcp-settings api-fields" role="region" aria-label={t.mcp}>
    {fields('rail',done)}
  </div>;
  // Only practice without a sidebar and explicit tool approvals need a modal.
  const panel = visible && createPortal(<dialog ref={dialog} className="offline-remove-dialog assistant-mcp api-fields" aria-label={t.mcp}
    onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (isBackdropClick(event)) close(); }}>
    <div className="mcp-title"><h2>{t.mcp}</h2>
      <button type="button" className={review ? 'button' : 'button writing-icon-button'} aria-label={review ? t.cancel : t.close}
        title={review ? t.cancel : t.close} onClick={close}>{review ? t.cancel : <WritingIcon name="close"/>}</button>
    </div>
    {review ? <><bdi>{review.endpoint}</bdi>
      <FieldGroup><McpAction key={review.endpoint+review.tool.name+review.args} t={t} {...review} chosen={{...review.tool,kind:'tools'}} review={review} onContext={review.finish}/></FieldGroup>
    </> : fields('dialog',close,open?.signal)}
  </dialog>,document.body);
  const clear = () => {replace();setReceipts([]);};
  const chip = (disabled:boolean) => input ? <button type="button" className="button mcp-chip" disabled={disabled} onClick={clear}>
    {t.remove} · {t.mcp}{typeof input !== 'string' && <> · <bdi>{'offers' in input?input.offers.map(o=>o.endpoint?o.tool.name+' ('+new URL(o.endpoint).host+')':o.tool.name).join(', '):input.tool.name}</bdi></>}
  </button> : receipts.length>0 ? <small className="muted mcp-receipt" role="status">
    {t.mcpRan} · <bdi>{receipts.join(', ')}</bdi>
  </small>:null;
  return { panel, settings, input, clear, release:()=>replace(), chip, callbacks, keys, openDialog: () => setOpen(new AbortController()),
    take: (keepResult = false) => {
      setReceipts([]);
      if (!keepResult || typeof input !== 'string') replace(undefined,true);
      return input;
    } };
}
