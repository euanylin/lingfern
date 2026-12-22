import { z } from 'zod';
import { containsCredential, envelope, PlanError, skillRequest } from '../../shared/assistant';
import { assistantMessages, writingMessageLimit, type WritingMessage } from '../../shared/writingAi';
import { continueTurn, exchange, resolveMcp, type McpInput } from './provider';
import { prepareAssistant, type AssistantConnection } from './agent';

const read = z.strictObject({
  intent:z.literal('read'),offset:z.number().int().nonnegative().optional(),node:z.string().regex(/^[a-z0-9]{1,10}$/).optional(),
});
export type TurnContext = { externalToolResult?: string; skills: string[]; read?:z.infer<typeof read>; repair?: { code: string; issue?:string; rejected?: string } };
type Turn<T> = {
  path: '/api/writing/generate' | '/api/ai/tree';
  connection: AssistantConnection;
  mcp?: McpInput;
  keys: string[];
  history: WritingMessage[];
  signal: AbortSignal;
  current: () => boolean;
  context: (turn: TurnContext) => object;
  parse: (raw: string, turn:TurnContext) => T;
  stale: string;
  partial?:boolean;
};

const recoverable = new Set(['INVALID_TOOL','INVALID_RESPONSE','UNCONFIRMED_RESULT','SKILL_UNAVAILABLE','TREE_REFERENCE','TREE_REPLY','TREE_POSITION','TREE_ROOT',
  'TREE_DUPLICATE','TREE_LEAF','TREE_EMPTY','TREE_CYCLE','TREE_CONFLICT','TREE_ORDER','TREE_YIELD','TREE_LINK','TREE_RULE','WRITING_PATCH','WRITING_STYLE']);

// Only validation failures get a repair turn. Recheck the live revision on
// both sides of every await. The parser must return a plan without side effects.
export async function assistantTurn<T>({path,connection,mcp,keys,history,signal,current,context,parse,stale,partial}: Turn<T>): Promise<T> {
  const check = (value:string) => { if (containsCredential(value,keys)) throw Error('SECRET'); };
  const tree = path === '/api/ai/tree';
  const turn: TurnContext = { skills:[] };
  let input: object;
  const guard = () => { if (!current()) throw Error(stale); };
  const prepare = () => {
    for (const attachment of connection.attachments ?? []) {
      check(attachment.name);
      check(attachment.mime);
      if (attachment.kind === 'text') check(attachment.text);
    }
    input = context(turn);
    let content = JSON.stringify({...input,repair:turn.repair});
    if (content.length > writingMessageLimit && turn.repair?.rejected) content = JSON.stringify({...input,repair:{...turn.repair,rejected:undefined}});
    if (content.length > writingMessageLimit) throw Error('CONTEXT');
    const messages = assistantMessages(history,content,10,tree ? 6000 : 16_000);
    messages.forEach(item => check(item.content));
    return prepareAssistant({...connection,messages});
  };
  if (mcp) turn.externalToolResult = await resolveMcp(mcp,path,prepare,signal,guard);
  return exchange<T>({
    path, signal, guard, prepare,
    parse: raw => {
      check(raw);
      const object = envelope(raw);
      if (object !== undefined) check(JSON.stringify(object));
      const data = read.safeParse(object);
      if (data.success) {
        const documents = Reflect.get(input,'documents');
        const canRead = partial ?? (!tree && Array.isArray(documents) && documents[0]?.partial === true);
        if (!canRead || turn.read || turn.repair || (tree ? !data.data.node || data.data.offset !== undefined
          : data.data.offset === undefined || data.data.node !== undefined)) throw Error('SCOPE');
        turn.read = data.data;
        return continueTurn;
      }
      const more = skillRequest.safeParse(object);
      if (more.success) {
        const available = Reflect.get(input,'availableSkills');
        if (turn.skills.length || turn.repair || Array.isArray(available) && more.data.skills.some(id=>!available.includes(id))) {
          throw Error('SKILL_UNAVAILABLE');
        }
        turn.skills = more.data.skills;
        return continueTurn;
      }
      try {
        const plan = parse(raw,turn);
        check(JSON.stringify(plan));
        return plan;
      } catch (error) {
        throw error instanceof z.ZodError ? Error('INVALID_RESPONSE') : error;
      }
    },
    repair: (error,_native,raw) => {
      const code = error instanceof Error ? error.message : '';
      if (!recoverable.has(code)) return false;
      const readOnly = Reflect.get(input,'responseMode') === 'chat only' || tree && ['review','ask'].includes(Reflect.get(input,'task'));
      const include = !readOnly && raw && raw.length <= 8000 && code !== 'UNCONFIRMED_RESULT'
        && !/<\/?(?:think|thinking|analysis)\b/i.test(raw);
      turn.repair = {code,issue:error instanceof PlanError ? error.issue : undefined,rejected:include ? raw : undefined};
      return true;
    },
  });
}
