import { z } from 'zod';
import { containsCredential, envelope, skillRequest } from '../../shared/assistant';
import { assistantMessages, writingAiRequest, writingMessageLimit, type WritingMessage } from '../../shared/writingAi';
import { streamProvider } from './provider';

type Connection = Omit<z.input<typeof writingAiRequest>,'messages'>;
const read = z.strictObject({
  intent:z.literal('read'),offset:z.number().int().nonnegative().optional(),node:z.string().regex(/^[a-z0-9]{1,10}$/).optional(),
});
export type TurnContext = { skills: string[]; read?:z.infer<typeof read>; repair?: { code: string; rejected?: string } };
type Turn<T> = {
  path: '/api/writing/generate' | '/api/ai/tree';
  connection: Connection;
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
  'TREE_DUPLICATE','TREE_LEAF','TREE_EMPTY','TREE_CYCLE','TREE_CONFLICT','TREE_ORDER','TREE_YIELD','TREE_LINK','TREE_RULE','WRITING_PATCH']);

// Only validation failures get a repair turn. Recheck the live revision on
// both sides of every await. The parser must return a plan without side effects.
export async function assistantTurn<T>({path,connection,keys,history,signal,current,context,parse,stale,partial}: Turn<T>): Promise<T> {
  const guard = () => {
    signal.throwIfAborted();
    if (!current()) throw Error(stale);
  };
  const check = (value: string) => { if (containsCredential(value,keys)) throw Error('SECRET'); };
  for (const attachment of connection.attachments ?? []) {
    check(attachment.name);
    if (attachment.kind === 'text') check(attachment.text);
  }
  const turn: TurnContext = { skills:[] };
  for (;;) {
    guard();
    const input = context(turn);
    let content = JSON.stringify({...input,repair:turn.repair});
    if (content.length > writingMessageLimit && turn.repair?.rejected) content = JSON.stringify({...input,repair:{code:turn.repair.code}});
    if (content.length > writingMessageLimit) throw Error('CONTEXT');
    const messages = assistantMessages(history,content,10,path === '/api/ai/tree' ? 6000 : 16_000);
    messages.forEach(item => check(item.content));
    const body = writingAiRequest.parse({...connection,messages});
    let raw: string | undefined;
    try {
      raw = await streamProvider(path,body,signal);
      guard();
      check(raw);
      const object = envelope(raw);
      const data = read.safeParse(object);
      if (data.success) {
        if (!partial || turn.read || turn.repair || (path === '/api/ai/tree' ? !data.data.node || data.data.offset !== undefined
          : data.data.offset === undefined || data.data.node !== undefined)) throw Error('SCOPE');
        turn.read = data.data;
        continue;
      }
      const more = skillRequest.safeParse(object);
      if (more.success) {
        const available=Reflect.get(input,'availableSkills');
        if (turn.skills.length || turn.repair || Array.isArray(available) && more.data.skills.some(id=>!available.includes(id))) {
          throw Error('SKILL_UNAVAILABLE');
        }
        turn.skills = more.data.skills;
        continue;
      }
      const plan = parse(raw,turn);
      check(JSON.stringify(plan));
      return plan;
    } catch (error) {
      guard();
      const code = error instanceof z.ZodError ? 'INVALID_RESPONSE' : error instanceof Error ? error.message : '';
      if (turn.repair || !recoverable.has(code)) throw error instanceof z.ZodError ? Error('INVALID_RESPONSE') : error;
      const readOnly = path==='/api/ai/tree' && ['review','ask'].includes(Reflect.get(input,'task'));
      turn.repair = {code, rejected: !readOnly && raw && raw.length <= 8000 && code !== 'UNCONFIRMED_RESULT' ? raw : undefined};
    }
  }
}
