import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

export async function teachingReadingBanks(schema, read = fs.readFileSync) {
  const { cataloguePath, readingFamilies, readingFiles, resourceCatalogueSchema } = await import('../src/shared/resourceCatalogue.ts');
  const catalogue = resourceCatalogueSchema.parse(JSON.parse(read('public' + cataloguePath)));
  const bundledHashes = [];
  const families = new Map();
  for (const family of readingFamilies) {
    const files = readingFiles(catalogue, family);
    assert.equal(files[0]?.path, '/corpus/' + family + '.json', 'Missing reading family: ' + family);
    const records = files.flatMap(file => {
      const path = 'public' + file.path;
      const bytes = read(path);
      assert(bytes.length === file.bytes && createHash('sha256').update(bytes).digest('hex') === file.sha256, 'Reading source changed: ' + path);
      bundledHashes.push({ path, sha256: file.sha256 });
      return schema.parse(JSON.parse(bytes)).records;
    });
    assert.equal(new Set(records.map(record => record.rootId)).size, records.length, 'Duplicate bundled root: ' + family);
    families.set(family, { version: 1, failures: [], records });
  }
  return { families, bundledHashes };
}

export function teachingGoals(cells) {
  const byId = new Map(cells.map(cell => [cell.id, cell]));
  assert.equal(byId.size, cells.length, 'Duplicate teaching cell');
  const rows = ['| 单元 | 目标族 | 阅读 | 听力 |', '| --- | --- | --- | --- |'];
  for (const level of ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']) {
    for (let goal = 1; goal <= 6; goal++) {
      const id = level + '-0' + goal;
      const reading = byId.get(id + '-R'), listening = byId.get(id + '-L');
      assert(reading && listening && reading.goal === listening.goal, id);
      const fields = [id, reading.goal, reading.actionableGoal['zh-Hans'], listening.actionableGoal['zh-Hans']];
      assert(fields.every(value => typeof value === 'string' && value.trim() && !/[|\r\n]/.test(value)), id);
      rows.push('| ' + fields.join(' | ') + ' |');
    }
  }
  assert.equal((rows.length - 2) * 2, cells.length, 'Unexpected teaching cell');
  return rows.join('\n');
}

if (import.meta.main) {
  const source = new URL('../docs/teaching-coverage-matrix.json', import.meta.url);
  console.log(teachingGoals(JSON.parse(fs.readFileSync(source, 'utf8')).cells));
}

// Only restoration accepts NLP metadata. Sequence and table use separate optional context.
export function teachingTask(detectors, name, excerpt, beginner = false, rootId) {
  return name === 'completion'
    ? detectors.completion(excerpt.text, 0, excerpt.language, beginner && !excerpt.audio, rootId)
    : detectors[name](excerpt.text, 0);
}

/** Inventory seed-0 parsing before bounded generator/support checks. */
export function teachingGaps(operations) {
  return operations.filter(op => op.roots.length < 2 || !op.sample?.sameOperationApplication)
    .map(op => ({ name: op.name, roots: op.roots.length, sample: op.sample?.operation, application: op.sample?.sameOperationApplication }));
}

// Admission raises the duration limit. Ask the runtime which tasks a recording supports.
export function teachingSpokenPairs(banks, { admittedLongClip, qualifiedLongSeconds, listeningWork }, { spokenCapabilities, spokenCorpusLesson }) {
  const describe = spokenCapabilities(), candidates = [];
  for (const bank of banks) for (const source of bank.records) for (const clip of source.clips) {
    if (clip.qualityFlags.length) continue;
    const entry = admittedLongClip(clip);
    if (entry && (source.rootId !== entry.rootId || source.sourceHash !== entry.sourceHash)) continue;
    const { shared, specific } = describe({ source, clip, packageId: bank.communityPackageId });
    if (entry || Object.keys(specific).length) candidates.push({ bank, source, clip, entry, shared, specific });
  }
  return (level, seconds) => {
    const maxSeconds = qualifiedLongSeconds(banks, level, seconds);
    const matches = new Map(), samples = [];
    for (const { bank, source, clip, entry, shared, specific } of candidates) {
      if (clip.audio.duration > maxSeconds || entry && !entry.runtimeTargets.includes(level)) continue;
      for (const operation of [...(entry ? shared : []), ...(specific[level] ?? [])]) {
        const works = matches.get(operation) ?? new Map();
        works.set(listeningWork({ source }), { ...bank, records: [{ ...source, clips: [clip] }] });
        matches.set(operation, works);
      }
    }
    for (const [operation, works] of matches) {
      const [first, second] = works.values();
      if (!second) continue;
      const lesson = spokenCorpusLesson(first, new Set(), 0, maxSeconds, level, [], operation.split(':')[0], operation, [second]);
      if (lesson) samples.push({ maxSeconds, operation, lesson });
    }
    return samples;
  };
}

export async function teachingCoverage({server,readingForBounds,applicationListening,banks,bundledHashes,generatorHashes,outputPath}) {
 assert(typeof outputPath==='string'&&!fs.existsSync(outputPath),'Use a fresh explicit coverage evidence path; historical reports must not be overwritten.');
 assert.equal(generatorHashes.filter(input=>input.path==='scripts/teaching-coverage.mjs').length,1,'Expected one coverage script hash.');
 const c=await server.ssrLoadModule('/src/core/corpus.ts');
 const {corpusOperation,startingBounds,pairedRelianceOperation}=await server.ssrLoadModule('/src/core/corpusPractice.ts');
 const spoken=await server.ssrLoadModule('/src/core/spokenCorpus.ts');
 const admission=await server.ssrLoadModule('/src/core/spokenLongAdmission.ts');
 const {spokenCorpusLesson}=spoken,{listeningWork}=admission;
 const spokenPairs=teachingSpokenPairs(applicationListening,admission,spoken);
 const {shortSources}=await server.ssrLoadModule('/src/core/spokenShort.ts');
 const {sentencePolarityLesson}=await server.ssrLoadModule('/src/core/beginnerListening.ts');
 const {spokenAttributionPairs,spokenAttributionMatchingPrompt}=await server.ssrLoadModule('/src/core/spokenAttribution.ts');
 const {spokenCondition}=await server.ssrLoadModule('/src/core/spokenCondition.ts');
 const {wordListeningLesson}=await server.ssrLoadModule('/src/core/wordListening.ts');
 const {questions,score}=await server.ssrLoadModule('/src/shared/content.ts');
 const detectors={completion:c.corpusRestoration,sequence:c.corpusSequence,table:c.corpusDates,
  attributionMatching:c.corpusAttributionPairs,evaluation:c.corpusEvaluation,condition:c.corpusCondition,
  action:c.corpusActionSelection,qualification:c.corpusQualification,request:c.corpusRequests,reliance:c.corpusRoleActions,
  attribution:c.corpusAttribution,assignment:c.corpusAssignment,concession:c.corpusConcession,cause:c.corpusQualifiedCause,
  contrast:c.corpusExplicitContrast,negation:c.corpusNegatedNecessity,concessive:c.corpusConcessiveRelation,
  timing:c.corpusQualifiedTiming,polite:c.corpusPoliteRequest,speakers:c.corpusSpeakers,rooms:c.corpusRooms,
  address:c.corpusAddress,phone:c.corpusPhone,intention:c.corpusStatedIntention,origin:c.corpusStatedOrigin,apartments:c.corpusApartments,
  spokenMatching:spokenAttributionPairs,spokenCondition,outcome:c.corpusOutcome};
 const operations={};
 for(const name of Object.keys(detectors))operations[name]=new Map();
 const detect=(name,{source,excerpt},beginner)=>{
  const key=name==='completion' ? [source.rootId,excerpt.id,!!excerpt.audio,beginner].join(':') : excerpt.id;
  if(!operations[name].has(key))operations[name].set(key,!!teachingTask(detectors,name,excerpt,beginner,source.rootId));
  return operations[name].get(key);
 };
 // These ranges describe text length and audio duration only.
 const editorialLengths={B1:{reading:[150,400],listening:[45,150]},B2:{reading:[300,750],listening:[90,240]},C1:{reading:[500,1200],listening:[120,360]},C2:{reading:[700,1800],listening:[180,480]}};
 const rows=[],verifiedPairs=[];
 function record(level, lesson, requested, bounds) {
  if (lesson?.materials.length !== 2) return;
  const {operation,roots,ids,sameOperationApplication}=checkLesson(lesson,requested);
  if (operation && sameOperationApplication && (!requested || requested===operation))
   verifiedPairs.push({level,targetLevel:lesson.targetLevel,skill:lesson.skill,operation,roots,ids,
    ...(lesson.skill==='listening'?{durations:lesson.materials.map(material=>material.audio.duration)}:{}),...bounds});
 }
 const sentences=JSON.parse(fs.readFileSync('public/audio/a1-sentences/SENTENCES.json'));
 record('A1',sentencePolarityLesson(sentences,new Set(),0,'reading'),'choice:stated-polarity',{source:'sentences'});
 for(const level of ['A1','A2','B1'])for(const group of await shortSources(level)) {
  if(level==='A1') {
   if(group.kind==='choice')record(level,group.generate(group.sources,new Set(),0),group.operation,{source:group.group,gate:'beginnerSentenceReady'});
   continue;
  }
  for(const [condition,maxSeconds] of startingBounds[level].seconds.entries()) {
   const available=group.sources.filter(source=>source.audio.duration<=maxSeconds);
   record(level,group.generate(available,new Set(),0),group.operation,{source:group.group,condition,maxSeconds});
  }
 }
 for(const level of ['A1','A2','B1','B2','C1','C2'])for(const skill of ['reading','listening'])for(const condition of [0,1,2]) {
  console.log(`Inventory ${level} ${skill} condition ${condition}`);
  const beginner=['A1','A2'].includes(level),bounds={maxWords:startingBounds[level].words[condition],maxSeconds:startingBounds[level].seconds[condition]};
  const reading=skill==='reading'?await readingForBounds(bounds.maxWords):undefined;
  const candidates=skill==='reading'?reading.application.records.flatMap(source=>source.passages.map(excerpt=>({source,excerpt})))
   .filter(({excerpt})=>(beginner?excerpt.startingPoints?.includes(level):!excerpt.startingPoints)&&excerpt.wordCount<=bounds.maxWords&&(!['C1','C2'].includes(level)||excerpt.wordCount>=120))
   :applicationListening.flatMap(bank=>bank.records.flatMap(source=>source.clips.map(excerpt=>({source,excerpt,bank}))))
    .filter(({excerpt})=>!excerpt.qualityFlags.length&&excerpt.audio.duration<=bounds.maxSeconds);
  let names=beginner?['apartments','speakers','rooms','sequence','completion','address','phone','intention',...(level==='A2'?['origin']:[])]:['table','attributionMatching','evaluation','condition','action','qualification','request','reliance','sequence','completion','attribution','assignment','concession','cause',...(level==='B2'?['contrast']:[]),...(['C1','C2'].includes(level)?['negation','concessive','timing','polite']:[])];
  if(skill==='listening')names=beginner?['sequence','completion']:['table','sequence','qualification','attribution','spokenCondition','completion','spokenMatching','outcome'];
  if(skill==='listening'&&level==='A1') {
   const source=JSON.parse(fs.readFileSync('public/ipa/SOURCES.json'));
   const lesson=wordListeningLesson(source,new Set(),0);assert(lesson);
   const wordRoots=new Set();for(let seed=0;seed<source.length;seed++)for(const material of wordListeningLesson(source,new Set(),seed).materials)wordRoots.add(material.rootId);
   const coverage=[{name:'word-completion',roots:[...wordRoots].sort(),sample:checkLesson(lesson)}];
   if(condition===2){const {sentenceListeningLesson}=await server.ssrLoadModule('/src/core/beginnerListening.ts');const lesson=sentenceListeningLesson(sentences,new Set(),0);assert(lesson);const roots=new Set();for(let seed=0;seed<sentences.length;seed++)for(const material of sentenceListeningLesson(sentences,new Set(),seed).materials)roots.add(material.rootId);coverage.push({name:'sentence-completion',roots:[...roots].sort(),sample:checkLesson(lesson)});}
   rows.push({level,skill,condition,maxSeconds:bounds.maxSeconds,scope:'Built-in word route; short-sentence progression requires the separately tested independent word-application gate.',operations:coverage});continue;
  }
  const coverage=[];
  const range=editorialLengths[level]?.[skill];
  const inLengthBand=({excerpt})=>range&&((skill==='reading'?excerpt.wordCount:excerpt.audio.duration)>=range[0]&&(skill==='reading'?excerpt.wordCount:excerpt.audio.duration)<=range[1]);
  const rootOf=item=>skill==='reading'?c.corpusMaterialRoot(item.source,item.excerpt):listeningWork(item);
  for(const name of names) {
   const matching=candidates.filter(item=>detect(name,item,beginner));
   const roots=[...new Set(matching.map(rootOf))].sort();
   let sample;
   if(matching.length) {
    const first=matching[0],second=matching.find(item=>rootOf(item)!==rootOf(first))??candidates.find(item=>rootOf(item)!==rootOf(first));
    if(second) {
     const kind=['apartments','table'].includes(name)?'table':['speakers','rooms','attributionMatching','request','reliance','spokenMatching'].includes(name)?'matching':['sequence','completion'].includes(name)?name:['action','cause','contrast','negation','concessive','timing','polite','address','phone','intention','origin','outcome'].includes(name)?'choice':'evidence';
     let operation;
     if(skill==='reading')operation=corpusOperation(c.corpusMaterial({source:first.source,passage:first.excerpt},0,level,kind)?.questions[0]);
     else operation=name==='spokenMatching'?`matching:${spokenAttributionMatchingPrompt}`:name==='outcome'?'choice:stated-outcome':['qualification','attribution','spokenCondition'].includes(name)?`evidence:${detectors[name](first.excerpt.text,0).prompt}`:undefined;
     // Select explicit operations to avoid generic kinds choosing different subtypes.
     if(skill==='reading'&&!['completion','sequence','table','apartments','speakers'].includes(name)) {
      const task=detectors[name](first.excerpt.text,0);
      const named={action:'choice:conditional-action',cause:'choice:qualified-cause',contrast:'choice:explicit-contrast',negation:'choice:negated-necessity',concessive:'choice:concessive-relation',timing:'choice:qualified-timing',polite:'choice:polite-request',address:'choice:requested-address',phone:'choice:work-phone',intention:'choice:stated-intention',origin:'choice:stated-origin',rooms:`matching:${c.roomMatchingPrompt}`,attributionMatching:`matching:${c.attributionMatchingPrompt}`,request:'matching:Match each action to what the request asks for or rules out.',reliance:pairedRelianceOperation};
      operation=named[name]??`${kind}:${task.prompt}`;
     }
     const pair=[first,second];
     let lesson;
     if(skill==='reading') {
      const bank={version:1,failures:[],records:pair.map(item=>({...item.source,passages:[item.excerpt]}))};
      lesson=c.corpusLesson(bank,new Set(),1,bounds.maxWords,level,[],kind,operation);
     } else {
      const primary=first.bank;
      const other={...second.bank,records:[{...second.source,clips:[second.excerpt]}]};
      lesson=spokenCorpusLesson(primary,new Set(),0,bounds.maxSeconds,level,[],kind,operation,[other]);
     }
     if(lesson) {sample=checkLesson(lesson,operation);if(operation)assert.equal(sample.operation,operation,`${level} ${skill} ${name}: requested operation fell back`);}
    }
   }
   const lengthMatches=matching.filter(inLengthBand);
   assert(lengthMatches.length<=matching.length);
   coverage.push({name,excerpts:matching.length,roots,...(range?{editorialLengthBand:{min:range[0],max:range[1],excerpts:lengthMatches.length,roots:[...new Set(lengthMatches.map(rootOf))].sort()}}:{}),materialStatus:roots.length===0?'missing':roots.length===1?'single-root':'multiple-roots',sample});
  }
  if(skill==='reading') {
   const covered=new Set(coverage.map(item=>item.sample?.operation));
   for(const [kind,operation] of c.readingFocusCycle(level)) {
    if(!operation||covered.has(operation))continue;
    const matches=item=>c.corpusCanFocus(item.excerpt,0,level,kind,operation);
    const first=candidates.find(matches);
    const second=first&&candidates.find(item=>rootOf(item)!==rootOf(first)&&matches(item));
    if(!second)continue;
    const bank={version:1,failures:[],records:[first,second].map(item=>({...item.source,passages:[item.excerpt]}))};
    record(level,c.corpusLesson(bank,new Set(),1,bounds.maxWords,level,[],kind,operation),operation,{source:'reading',condition,maxWords:bounds.maxWords});
   }
  } else if(!beginner) {
   for(const {lesson,operation,maxSeconds} of spokenPairs(level,bounds.maxSeconds))
    record(level,lesson,operation,{source:'installed',condition,baseSeconds:bounds.maxSeconds,maxSeconds});
  }
  rows.push({level,skill,condition,maxWords:bounds.maxWords,maxSeconds:bounds.maxSeconds,eligibleExcerpts:candidates.length,...(range?{editorialLengthBand:{min:range[0],max:range[1],excerpts:candidates.filter(inLengthBand).length,roots:[...new Set(candidates.filter(inLengthBand).map(rootOf))].sort()}}:{}),operations:coverage});
 }
 function checkLesson(lesson,operation) {
  for(const {question:q} of questions(lesson)) {
   const answer=q.kind==='response'?'Unscored interpretation':q.kind==='sequence'?q.acceptedOrders[0]:q.kind==='evidence'?q.accepted[0]:q.kind==='table'?q.rows.map(row=>row.answer):q.kind==='matching'?q.pairs.map(pair=>pair.answer):q.answer;
   assert.equal(score(q,answer).correct,q.kind==='response'?null:true);
  }
  const works=lesson.materials.map(source=>lesson.skill==='listening'?listeningWork({source}):source.rootId);
  assert.equal(new Set(works).size,lesson.materials.length);
  const actual=corpusOperation(lesson.materials[0].questions[0]);
  return {operation:actual,requestedOperation:operation,sameOperationApplication:lesson.materials.length===2&&lesson.materials.every(material=>corpusOperation(material.questions[0])===actual),roots:lesson.materials.map(material=>material.rootId),ids:lesson.materials.map(material=>material.id),teaching:lesson.teaching,workedExample:lesson.workedExample,nextStep:lesson.nextStep,lesson};
 }
 const sha=path=>createHash('sha256').update(fs.readFileSync(path)).digest('hex');
 for(const input of [...generatorHashes,...bundledHashes])assert.equal(sha(input.path),input.sha256,input.path);
 const result={verifiedAt:new Date().toISOString(),scope:'Rows cover the listed seed-0 detectors at three base history bounds (0 support needed, 1 normal including empty history, 2 independent application), all twelve level/skill routes; distinct original roots, not distinct ZIPs. One focused two-root generation/scoring/support sample per available operation. Length bands describe editorial starting ranges. They do not determine difficulty or approval. Parser acceptance is not exhaustive seed reachability, editorial suitability, calibrated CEFR or audio/device acceptance. All source/rights/exclusion/audio holds retained.',verifiedPairs,
  pairScope:'Additional directed samples with two original works and scored answers. A1 sentence listening requires beginnerSentenceReady independently of the bounds. Level is the starting point. TargetLevel is the generated task level. Installed ceilings use reviewed pairs. These samples do not establish learner progress, ordinary selection, editorial or device approval. See the default report for beginnerOperations.',
  generatorHashes,sourceHashes:banks.map(({id,hash})=>({id,sha256:hash})),bundledHashes:[...bundledHashes,...['public/ipa/SOURCES.json','public/audio/a1-sentences/SENTENCES.json'].map(path=>({path,sha256:sha(path)}))],rows};
 fs.mkdirSync('private/corpus',{recursive:true});fs.writeFileSync(outputPath,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(rows.map(({level,skill,operations})=>({level,skill,gaps:teachingGaps(operations)}))));
}
