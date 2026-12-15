import { fromExtensionFile } from './extensionStore';

const files = import.meta.glob<string>('./skills/*/SKILL.md', { eager: true, query: '?raw', import: 'default' });

// Match the instruction alone. English and Chinese cues work regardless of the interface language.
const skills = {
  proofread: /\b(?:proofread\w*|copyedit\w*|grammar|misspell\w*|spelling|punctuation|collocations?|grammatical errors?)\b|批改|校对|校對|语法|語法|标点|標點|拼写|拼寫|词汇搭配|詞彙搭配/iu,
  suggestions: /\b(?:suggestions?|(?:give|offer) (?:me )?(?:some )?feedback|how (?:can|could|should) i improve|coherence|cohesion|critique|(?:review|check) (?:my|the|this) (?:essay|writing|draft|argument)|(?:strengthen|evaluate) (?:my|the|this) argument)\b|写作建议|寫作建議|改进建议|改進建議|如何改[进進]|连贯性|連貫性|论证充分|論證充分|表达自然|表達自然/iu,
  revision: /\b(?:rewrit\w*|revis(?:e|ing|ion)|rephras\w*|polish\w*|paraphras\w*|shorten\w*|condens\w*|(?:edit|expand) (?:this|that|it|my|the)|(?:fix|correct) (?:the |these |my )?(?:grammar|spelling|punctuation|grammatical errors|errors|typos)|make .{1,45} (?:more (?:formal|natural|concise)|less formal))\b|润色|潤色|改写|改寫|扩写|擴寫|缩写|縮寫|缩短|縮短|文本修改|文字修改|修改这|修改這|改得更|改一下|改下|改为|改為|改成|换成|換成|(?:修正|修改|[纠糾]正|改正).{0,8}(?:错误|錯誤|[语語]法|拼[写寫]|[标標][点點])/iu,
  guidance: /\b(?:brainstorm\w*|outlin(?:e|es|ing)|plan (?:my|an?|the) essay|help me (?:start|organize|organise|develop)|topic sentences?|develop (?:my|an?|the) argument)\b|构思|構思|头脑风暴|腦力激盪|提纲|提綱|大纲|大綱|组织段落|組織段落|发展论点|發展論點|写作指导|寫作指導/iu,
  assessment: /\b(?:cefr|(?:assess|rate|grade) (?:my|this|the) (?:writing|english|essay|draft)|what (?:cefr )?level)\b|写作评价|寫作評價|写作水平|寫作水平|寫作程度|语言水平|語言水平|给.{0,10}打分|給.{0,10}評分/iu,
  feedback: /\b(?:learning feedback|practice exercises?|targeted practice|recurring (?:errors?|mistakes?|issues?)|common (?:errors?|mistakes?)|error patterns?|exercises? (?:for|based on))\b|学习反馈|學習回饋|学習回顧|针对性练习|針對性練習|反复.{0,6}(?:错误|錯誤)|典型.{0,6}(?:问题|問題|错误|錯誤)|易错点|易錯點/iu,
};

type BuiltInSkillKind = keyof typeof skills;
type SkillLabels = Record<BuiltInSkillKind, string>;

export const builtInSkills = (Object.keys(skills) as BuiltInSkillKind[]).map((kind, index) => {
  const path = './skills/' + kind + '/SKILL.md';
  const id = '5fb355f2-cd98-4a66-898b-' + String(index + 1).padStart(12, '0');
  return { ...fromExtensionFile(path, files[path], [], id), enabled: true, kind: 'skill' as const, purpose: kind };
});

export function selectBuiltInSkills(instruction: string, active: readonly string[], labels: SkillLabels) {
  const manual = builtInSkills.filter(item => active.includes(item.id));
  if (manual.length) return manual;
  const text = instruction.toLowerCase();
  return builtInSkills.filter(({ purpose }) => skills[purpose].test(text) || text.includes(labels[purpose].toLowerCase()));
}
