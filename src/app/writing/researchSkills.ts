import { writingReadOnly } from '../../shared/writingAi';
import { fromExtensionFile } from './extensionStore';

const sources = import.meta.glob<string>('./research-pack/skills/*/SKILL.md', { eager: true, query: '?raw', import: 'default' });
const references = import.meta.glob<string>('./research-pack/references/**/*.md', { eager: true, query: '?raw', import: 'default' });

const pairedAbstracts = /中英文摘要|[双雙][语語]摘要|\b(?:(?:paired|bilingual|Chinese and English|English and Chinese) abstracts?|compare (?:both|the two) abstracts)\b/iu;
const tasks = [
  { name: 'apling', title: 'Research Planning', aliases: ['研究任务入口', '研究任務入口'], match: /应用语言学|應用語言學|学术稿件|學術稿件|研究任[务務]入口|\b(?:applied linguistics|academic manuscript|research manuscript)\b/iu, refs: ['genre-design.md'], edits: true },
  { name: 'research-framing', title: 'Research Framing', aliases: ['研究问题与定位', '研究問題與定位'], match: /研究问题|研究問題|研究定位|研究空白|研究选题|研究選題|\bresearch (?:questions?|framing|scope|gap)\b/iu, refs: ['authoring.md', 'genre-design.md'] },
  { name: 'literature-synthesis', title: 'Literature Synthesis', aliases: ['文献综合', '文獻綜合'], match: /文献综述|文獻綜述|文献综合|文獻綜合|文献矩阵|文獻矩陣|\bliterature (?:reviews?|synthesis|matrix)\b/iu, refs: ['authoring.md', 'genre-design.md'] },
  { name: 'manuscript-architect', title: 'Manuscript Outline', aliases: ['论文框架', '論文架構'], match: /(?:论文|論文|稿件)(?:的)?(?:框架|提纲|提綱|架構|大纲|大綱)|\b(?:manuscript|paper) (?:outline|architecture)\b/iu, refs: ['authoring.md', 'genre-design.md'] },
  { name: 'section-writer', title: 'Section Drafting', aliases: ['指定章节起草', '指定章節起草'], match: /(?:起草|撰写|撰寫).{0,16}(?:摘要|引言|方法|结果|結果|讨论|討論|章节|章節)|\bdraft\b.{0,36}\b(?:abstract|introduction|methods|results|discussion|conclusion|section)\b/iu, refs: ['authoring.md', 'sections/empirical.md'], edits: true },
  { name: 'structural-editor', title: 'Structural Editing', aliases: ['稿件结构编辑', '稿件結構編輯'], match: /稿件结构|稿件結構|论文结构|論文結構|重组.{0,10}(?:讨论|討論)|(?:解读|詮釋)过度|\b(?:argument structure|overclaim\w*|restructure (?:the )?discussion)\b/iu, refs: ['research-reporting.md'], edits: true },
  { name: 'language-editor', title: 'Academic Language Editing', aliases: ['学术语言编辑', '學術語言編輯'], match: /学术(?:语言|润色|表达)|學術(?:語言|潤色|表達)|(?:论文|論文|稿件).{0,12}(?:润色|潤色)|(?:润色|潤色).{0,12}(?:论文|論文|稿件)|\b(?:academic (?:copyedit\w*|language editing|polish\w*)|polish.{0,20}manuscript)\b/iu, refs: [], edits: true },
  { name: 'citation-auditor', title: 'Citation Audit', aliases: ['引文与证据核对', '引文與證據核對'], match: /核[对對查].{0,12}(?:引文|引注|参考文献|參考文獻)|引文核[对對查]|\b(?:(?:audit|check) (?:the )?(?:citations?|evidence)|citation audit|claim support|citations? support)\b/iu, refs: [] },
  { name: 'methodology-reviewer', title: 'Methodology Review', aliases: ['研究方法审查', '研究方法審查'], match: /研究方法|研究设计|研究設計|统计报告|統計報告|方法[审審]查|[复複][现現]研究|混合方法|注册报告|註冊報告|\b(?:methodology|mixed.methods|registered reports?|statistical reporting|research design|review (?:the )?methods|replication stud(?:y|ies))\b/iu, refs: ['research-reporting.md', 'genre-design.md'] },
  { name: 'manuscript-reviewer', title: 'Manuscript Review', aliases: ['稿件审查', '稿件審查'], match: /(?:审查|審查)(?:稿件|论文|論文)(?!结构|結構)|稿件审查|稿件審查|稿件评阅|稿件評閱|\b(?:manuscript review|review (?:this|the|my) manuscript|peer.review.style)\b/iu, refs: ['research-reporting.md', 'genre-design.md'] },
  { name: 'submission-checker', title: 'Submission Check', aliases: ['投稿检查', '投稿檢查'], match: /[检檢]查投稿|投稿[检檢]查|投稿[审審]查|投稿指南|匿名[检檢]查|投稿要求|投稿规范|投稿規範|稿件匿名|\b(?:submission (?:check\w*|requirements|rules?|guidelines?)|author guidelines|submission anonymity)\b/iu, refs: ['submission-checks.md'] },
  { name: 'rebuttal-assistant', title: 'Reviewer Response', aliases: ['审稿回复', '審稿回覆'], match: /审稿回复|審稿回覆|回复.{0,8}审稿|回覆.{0,8}審稿|逐条回复|逐條回覆|\b(?:rebuttal|response to reviewers?|reply to reviewers?|reviewer comments?)\b/iu, refs: ['reviewer-response.md'] },
  { name: 'journal-adapter', title: 'Journal Adaptation', aliases: ['期刊规则与风格适配', '期刊規則與風格調整'], match: /[适適]配《|期刊[适適]配|期刊調整|期刊[写寫]法|期刊风格|期刊風格|按.{0,12}期刊.{0,12}(?:调整|調整|改写|改寫)|\b(?:journal (?:adaptation|style|profile|fit)|adapt.{0,30}journal)\b/iu, refs: ['journal-apply.md', 'submission-checks.md'], edits: true },
] satisfies { name: string; title: string; aliases: string[]; match: RegExp; refs: string[]; edits?: boolean }[];

export const researchSkills = tasks.map((task, index) => {
  const id = '5fb355f2-cd98-4a66-898b-' + String(index + 101).padStart(12, '0');
  const source = sources['./research-pack/skills/' + task.name + '/SKILL.md'];
  return { ...fromExtensionFile(task.name + '/SKILL.md', source, [], id), ...task, enabled: true };
});
type ResearchSkill = (typeof researchSkills)[number];

// Exclusions apply to routing and journal choice. Keep the original instruction for edit authorization.
function requestedWork(instruction: string) {
  return instruction.replace(/(?:不要|請勿|请勿|无需|無需|不必|不按|不[适適]配|\b(?:not(?! (?:only|just)\b)|don['’]t|never|without|except|avoid|instead of|rather than)\b).*?(?=[，,。；;！？!?\n]|\.(?:\s|$)|但|只(?:需|要|按)|\bbut\b|$)/giu, ' ');
}

export function selectResearchSkills(instruction: string, active: readonly string[]) {
  const manual = researchSkills.filter(skill => active.includes(skill.id));
  if (manual.length && manual.every(skill => skill.name !== 'apling')) return manual;
  instruction = requestedWork(instruction);
  const requested = researchSkills.filter(skill => new RegExp('\\b' + skill.name + '\\b', 'iu').test(instruction));
  const adapting = /\badapt .+ for\b|[适適]配|按.{1,30}(?:改[写寫]|[调調]整)/iu.test(instruction) && !!journalReference(instruction);
  let matches = researchSkills.filter(skill => skill.name !== 'apling' && (
    (skill.name === 'journal-adapter' && adapting) ||
    (skill.name === 'language-editor' && pairedAbstracts.test(instruction)) ||
    skill.match.test(instruction) || instruction.toLowerCase().includes(skill.title.toLowerCase()) || skill.aliases.some(name=>instruction.includes(name))
  ));
  if (matches.some(skill => ['literature-synthesis', 'rebuttal-assistant', 'manuscript-architect'].includes(skill.name))) {
    matches = matches.filter(skill => skill.name !== 'section-writer');
  }
  if (manual.length) return [...new Set([...manual, ...requested, ...matches])];
  if (requested.length) {
    return requested.some(skill => skill.name === 'apling') ? [...new Set([...requested, ...matches])] : requested;
  }
  if (matches.length) return matches;
  return researchSkills[0].match.test(instruction) || instruction.toLowerCase().includes(researchSkills[0].title.toLowerCase()) || researchSkills[0].aliases.some(name=>instruction.includes(name)) ? [researchSkills[0]] : [];
}

const topicalReferences: [RegExp, string][] = [
  [pairedAbstracts, 'sections/paired-abstract.md'],
  [/\b(?:sla|second language acquisition)\b|二语习得|二語習得/iu, 'fields/sla.md'],
  [/\b(?:language assessment|language testing)\b|语言(?:测评|测试)|語言(?:評量|測試)/iu, 'fields/assessment.md'],
  [/\btesol\b|英语教学|英語教學/iu, 'fields/tesol.md'],
  [/\b(?:l2 writing|second language writing)\b|二语写作|二語寫作/iu, 'fields/l2-writing.md'],
  [/\bcomputer.assisted language\b|\bCALL\b|计算机辅助语言|電腦輔助語言/u, 'fields/call.md'],
  [/\b(?:corpus|corpora)\b|语料库|語料庫/iu, 'fields/corpus.md'],
  [/\b(?:corpus.based|corpus design)\b|语料库研究|語料庫研究/iu, 'methods/corpus-based.md'],
  [/\b(?:discourse|pragmatics?)\b|话语分析|話語分析|语用学|語用學/iu, 'fields/discourse.md'],
  [/\b(?:sociolinguistic\w*|language policy)\b|社会语言学|社會語言學|语言政策|語言政策/iu, 'fields/sociolinguistics.md'],
  [/\bpsycholinguistic\w*\b|心理语言学|心理語言學/iu, 'fields/psycholinguistics.md'],
  [/\b(?:EAP|ESP|English for academic purposes)\b|学术英语|學術英語|专门用途英语|專門用途英語/iu, 'fields/eap-esp.md'],
  [/\b(?:quantitative|effect size|confidence interval)\b|定量|效应量|效應量|置信区间|信賴區間/iu, 'methods/quantitative.md'],
  [/\bqualitative\b|定性|质性|質性/iu, 'methods/qualitative.md'],
  [/\bmixed.methods\b|混合方法/iu, 'methods/mixed-methods.md'],
  [/\bregistered reports?\b|注册报告|註冊報告/iu, 'methods/registered-reports.md'],
  [/\breplication\b|复现研究|複現研究/iu, 'methods/replication.md'],
];

// Require a target cue. Generic mentions of a system, field or testing method are ambiguous.
const journalTargets: [RegExp, string][] = [
  [/\blanguage[ -]testing\b/giu, 'language-testing'],
  [/\bapplied[ -]linguistics\b/giu, 'applied-linguistics'],
  [/\bSystem\b/gu, 'system'],
  [/\bmodern[ -]foreign[ -]languages\b|[现現]代外[语語]/giu, 'modern-foreign-languages'],
  [/\bforeign[ -]language[ -]education[ -]in[ -]china\b|外[语語]教育研究前沿/giu, 'foreign-language-education-in-china'],
];

function journalReference(text: string) {
  const before = /(?:\b(?:for|targeting|to|journal|of|or|and)(?:\s+the)?|《|投[给給到]?|[参參]照|[适適]配|按(?:照)?|期刊[为為是：:]?|[或和])$/iu;
  const after = /^(?:的?投稿|期刊|submission\b|author guidelines\b)/iu;
  const targets = journalTargets.filter(([pattern]) => {
    for (const hit of text.matchAll(pattern)) {
      if (before.test(text.slice(0, hit.index).trimEnd()) || after.test(text.slice(hit.index + hit[0].length).trimStart())) return true;
    }
    return false;
  });
  return targets.length === 1 ? 'journals/' + targets[0][1] + '.md' : undefined;
}

export function researchReferences(selected: readonly ResearchSkill[], instruction: string) {
  const paths = new Set(['protocol.md', ...selected.flatMap(skill => skill.refs)]);
  const requested = requestedWork(instruction);
  for (const [match, path] of topicalReferences) if (match.test(requested)) paths.add(path);
  if (selected.some(skill => skill.name === 'submission-checker' || skill.name === 'journal-adapter')) {
    const journal = journalReference(requested);
    if (journal) paths.add(journal);
  }
  return [...paths].map(path => ({ path: 'references/' + path, text: references['./research-pack/references/' + path] }));
}

export const researchWorkspace = 'Work only from the supplied scope, conversation and attached evidence. Pack scripts, external searches, Word tracked changes and Zotero are unavailable. Cite evidence, flag unverified checks and distinguish substantive changes from language edits. Never invent results, requirements or completed actions. Return reports, standalone sections and rebuttals in chat.';

export function researchAllowsEdits(selected: readonly ResearchSkill[], instruction = '') {
  return selected.some(skill => skill.edits) && !writingReadOnly(instruction);
}
