// Compile the three independent dictionaries from pinned public files. Only
// the training splits are read here. See public/licenses/romance-morphology.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import sources from './morphology-romance-sources.json' with {type:'json'};

const [directory,...args]=process.argv.slice(2);
const check=args.includes('--check');
const codes={it:'ita',es:'spa',pt:'por'};
const languages=args.filter(x=>x!=='--check');
assert(directory && languages.every(lang=>Object.hasOwn(codes,lang)),
  'Usage: node scripts/morphology-romance.mjs <directory> [--check] [it es pt]');
const latin=/^[a-zàáâãäçèéêëìíîïñòóôõöùúûü]+$/u;
const clean=s=>s.length<=48 && latin.test(s);
const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'');
const sort=set=>[...set].sort().join(' ');
const tags={N:'N',ADJ:'J'};
const moods={IND:'Ind',SBJV:'Sub',SUBJ:'Sub',COND:'Cnd',IMP:'Imp'};

// Identical spellings can realize different cells. Keep a bundle on the
// same exponent (e.g. Spanish -ábamos), including Portuguese personal infinitives.
function verbal(lang,tag) {
  const keys=tag.split(/[;|]/);
  if (keys.some(k=>['PRO','NEG','REFL'].includes(k))) return;
  const person=keys.find(key=>/^[123]$/.test(key));
  const number=keys.includes('PL')?'Plur':'Sing';
  const personNumber=' Person='+person+' Number='+number;
  if (keys.includes('NFIN')) return lang==='pt' && person ? 'VerbForm=Inf'+personNumber : undefined;
  if (keys.includes('V.CVB') || keys.includes('V.MSDR') || lang==='pt' && keys.includes('V.PTCP') && keys.includes('PRS')) return 'VerbForm=Ger';
  if (keys.includes('V.PTCP')) {
    if (keys.includes('PRS')) return 'VerbForm=Part Tense=Pres';
    return 'VerbForm=Part Tense=Past Gender='+(keys.includes('FEM')?'Fem':'Masc')+' Number='+number;
  }
  const mood=moods[keys.find(k=>moods[k])];
  if (!mood || !person || keys.includes('FORM') && mood!=='Imp') return;
  const tense=keys.includes('FUT')?'Fut':keys.includes('PRF')?'Pqp':
    keys.includes('IPFV') || mood==='Sub' && keys.includes('PST')?'Imp':keys.includes('PST')?'Past':'Pres';
  return 'Mood='+mood+' Tense='+tense+personNumber;
}

function compile(lang) {
  const it=lang==='it', es=lang==='es', pt=lang==='pt', code=codes[lang];
  const files={};
  function* rows(name,n) {
    const data=readFileSync(join(directory,name));
    assert(!name.includes('.dev.') && !name.includes('.test.'));
    files[name]=createHash('sha256').update(data).digest('hex');
    assert.equal(files[name],sources[name].sha256,name);
    const input=data.toString('utf8').normalize('NFC');
    let start=0;
    while(start<input.length) {
      const end=input.indexOf('\n',start);
      const line=input.slice(start,end<0?input.length:end).trimEnd();
      start=end<0?input.length:end+1;
      if(!line) continue;
      const cells=line.split('\t');
      assert.equal(cells.length,n,name+' column count');
      yield cells;
    }
  }
  const lexemes={N:new Set(),V:new Set(),J:new Set(),R:new Set()};
  const known=(form,pos)=>lexemes[pos]?.has(form);
  const simple=new Set(),compounds=new Map(),feminines=new Map(),training=new Set();
  const nominalForms=new Set(),plurals=new Set(),reversePlurals=new Map();
  const groups=new Map(),derivations=new Map(),cells=new Map();
  const rejected={spelling:0,category:0,unclear:0};
  const verbEnding=it?/([aei]re|rre)$/:pt?/([aei]r|[oô]r)$/:/([aeií]r)$/;
  const verbalBase=word=>verbEnding.test(word) && word.length>=2;
  const adverbStem=word=>it?word.replace(/([lr])e$/,'$1').replace(/o$/,'a'):
    (pt?plain(word):word).replace(/o$/,'a');
  if (!pt) for (const [word,label,type] of rows(code+'.word.train.tsv',it?3:2)) {
    if (!clean(word)) continue;
    const parts=label.split(' @@');
    if ((it?type==='000':parts.length===1) && label===word) simple.add(word);
    if (parts.length===2 && parts.every(clean)) {
      training.add(parts.join(' '));
      if (it && type==='001') compounds.set(word,parts);
    }
  }
  // The pair, two spelling edits, citation affix and features define a
  // reversible rule. Each rule is licensed only by members of its group.
  function record(pair,base,word,affix,features='') {
    const prefix=affix.endsWith('-');
    let drop='',add='';
    if (prefix) {
      const surface=word.slice(affix.length-1);
      assert(surface && word.startsWith(affix.slice(0,-1)) && plain(base).endsWith(plain(surface)),word);
      // Preserve an accent change inside the stem, e.g. pôr → repor.
      let shared=0;
      while(shared<surface.length && base.at(-1-shared)===surface.at(-1-shared))shared++;
      add=word.slice(0,word.length-shared);
      drop=base.slice(0,base.length-shared);
    } else {
      let at=0;
      while(at<base.length && base[at]===word[at])at++;
      drop=base.slice(at);
      add=word.slice(at);
      if (affix) assert(affix.startsWith('-') && word.endsWith(affix.slice(1)) && word.length>=affix.length,word);
    }
    const key=[pair,drop,add,affix,features].join('\t');
    if (!groups.has(key)) groups.set(key,new Set());
    groups.get(key).add(base);
  }
  function nominal(base,word,pos,gender,plural,guess=false) {
    if (!clean(word) || (!plural && base===word)) return;
    // Defer gata → gatos until we know whether gato has its own paradigm.
    if (!it && pos==='N' && gender==='Masc' && base.endsWith('a') && word===base.slice(0,-1)+'os') {
      reversePlurals.set(base,word);
      return;
    }
    const key=pos+' '+base+' '+(gender==='Fem'?'f':'')+(plural?'p':'');
    if (guess && nominalForms.has(key)) return;
    nominalForms.add(key);
    if (plural && (pos==='N'||gender!=='Fem')) plurals.add(pos+base);
    const features=[gender && 'Gender='+gender,plural?'Number=Plur':'Number=Sing'].filter(Boolean).join(' ');
    let ending='';
    if (base!==word) {
      if (it) {
        if (word.length>1 && /[aei]$/.test(word) && plain(word.slice(0,2))===plain(base.slice(0,2))) ending=word.at(-1);
      } else if (plural && word.endsWith('s')) {
        const stem=word.slice(0,-1);
        if (gender==='Fem' && stem!==base && stem.endsWith('a')) ending='as';
        else if (pt && base.endsWith('ão')) ending=word.match(/(?:ões|ães|s)$/)?.[0] ?? '';
        else if (pt && /[l]$/.test(base)) ending=word.match(/(?:ais|éis|eis|óis|uis|is)$/)?.[0] ?? '';
        else if (pt && base.endsWith('m') && word.endsWith('ns')) ending='ns';
        else ending=word.endsWith('es') && !plain(base).endsWith('e') && stem!==base?'es':'s';
      } else if (gender==='Fem' && word.endsWith('a')) ending='a';
    }
    if (!plural && gender==='Fem' && pos==='J') feminines.set(word,base);
    record(pos+pos+(guess?'?':''),base,word,ending && ending.length<word.length?'-'+ending:'',features);
  }
  let supplemented=0,variants=0;
  function verb(base,word,tag,segmentation='',supplement=false) {
    const features=verbal(lang,tag);
    if (features)verbForm(base,word,features,segmentation,supplement);
  }
  function verbForm(base,word,features,segmentation='',supplement=false) {
    if (!features || !verbalBase(base)) return;
    const key=base+' '+features;
    const seen=cells.get(key);
    if (seen===word || seen && supplement) return;
    if (seen) variants++;
    else cells.set(key,word);
    if (supplement) supplemented++;
    lexemes.V.add(base);
    let ending='';
    const stem=base.slice(0,it?-3:-2);
    const exponent=segmentation.split('|').at(-1);
    if (features.includes('VerbForm=Inf')) {
      if (word!==base && word.startsWith(base)) ending=word.slice(base.length);
    } else if (features.startsWith('VerbForm=Part Tense=Past')) {
      const regular=it?/(ato|ito|uto|ata|ita|uta|ate|ite|ute|ati|iti|uti)$/:/(?:[aií]d[oa]s?)$/;
      if (!it || word.startsWith(stem) && stem.length>=2) ending=word.match(regular)?.[0] ?? '';
    } else if (features==='VerbForm=Ger') {
      ending=word.match(it?/(?:ando|endo)$/:es?/(?:ando|iendo|yendo)$/:/(?:ando|endo|indo)$/)?.[0] ?? '';
    } else if (stem.length>=2 && word.startsWith(stem) && word!==base) {
      ending=word.slice(stem.length);
      // Orthographic h belongs to the Italian stem, while the one i
      // in studi / studiamo realizes the ending of an -iare verb.
      if (it && /[cg]$/.test(stem) && /^h[ei]/.test(ending))ending=ending.slice(1);
      if (it && stem.endsWith('i') && /^(?:amo|ate|no)?$/.test(ending) && base.endsWith('iare') &&
          (!ending || features.includes('Person=1') || features.includes('Mood=Sub'))) ending='i'+ending;
    } else if (exponent && word.endsWith(exponent) && word.length-exponent.length>=2 && word[0]===base[0]) ending=exponent;
    if (word===base || ending.length>=word.length || /^(essere|avere|fare|stare|andare|ser|estar|ir|haber|ter)$/.test(base)) ending='';
    record('VV',base,word,ending?'-'+ending:'',features);
  }
  const parts=es?['spa.inflectional.v1.part1.tsv','spa.inflectional.v1.part2.tsv']:[(pt?'pt':'ita')+'.inflectional.v1.tsv'];
  for (const name of parts) for (const [base,word,tag,segments] of rows(name,4)) {
    if (!clean(base)||!clean(word)) continue;
    // The same source also records the complete infectólogo/infectóloga
    // paradigm. Do not propagate a second row missing the medial o.
    if (es && base==='infectólga') {rejected.spelling++;continue;}
    if (tag.startsWith('V')) {
      if (!verbalBase(base) || tag.includes('PRO') || tag.includes('REFL')) continue;
      lexemes.V.add(base);
      verb(base,word,tag,segments);
      continue;
    }
    const pos=tags[tag.split(/[;|]/,1)[0]];
    if (!pos || tag.includes('SPRL')) continue;
    lexemes[pos].add(base);
    const gender=tag.includes('+')?'':tag.includes('FEM')?'Fem':tag.includes('MASC')?'Masc':'';
    nominal(base,word,pos,gender,tag.endsWith('PL'));
  }
  for (const [base,word,tag] of rows(code,3)) {
    if (!clean(base) || !clean(word) || !tag.startsWith('V') || !verbalBase(base)) continue;
    verb(base,word,tag,'',true);
  }
  if (it) {
    // Whole-word replacements and contracted futures are frequently
    // missing from segmented tables. Supply only gaps, preserving variants.
    const paradigm=(base,tags,forms)=>{
      forms.split(' ').forEach((word,i)=>verb(base,word,'V;'+tags+';'+(i%3+1)+(i<3?';SG':';PL'),'',true));
    };
    paradigm('essere','IND;PRS','sono sei è siamo siete sono');
    paradigm('essere','IND;PST;IPFV','ero eri era eravamo eravate erano');
    paradigm('essere','SBJV;PST;IPFV','fossi fossi fosse fossimo foste fossero');
    paradigm('potere','IND;PRS','posso puoi può possiamo potete possono');
    // The short imperative is needed before a doubled pronoun in dimmi.
    verb('dire','dì','V;IMP;2;SG');
    for (const [base,forms] of Object.entries({
      essere:'fui fosti fu fummo foste furono', avere:'ebbi avesti ebbe avemmo aveste ebbero',
      potere:'potei potesti poté potemmo poteste poterono', vivere:'vissi vivesti visse vivemmo viveste vissero',
      leggere:'lessi leggesti lesse leggemmo leggeste lessero', prendere:'presi prendesti prese prendemmo prendeste presero',
      conoscere:'conobbi conoscesti conobbe conoscemmo conosceste conobbero',
    }))paradigm(base,'IND;PST;PFV',forms);
    for (const [base,stem] of Object.entries({essere:'sar',avere:'avr',potere:'potr',vivere:'vivr',volere:'vorr',venire:'verr',sapere:'sapr',dovere:'dovr',vedere:'vedr',andare:'andr'})) {
      for(const [tag,endings] of [['IND;FUT','ò ai à emo ete anno'],['COND','ei esti ebbe emmo este ebbero']]) {
        paradigm(base,tag,endings.split(' ').map(ending=>stem+ending).join(' '));
      }
    }
    // Some UniMorph paradigms omit just the gerund. Complete regular
    // classes only when the verb already has an indicative paradigm.
    const gerunds=new Map([['fare','facendo'],['bere','bevendo'],['dire','dicendo']]);
    for (const base of lexemes.V) {
      if (!cells.has(base+' Mood=Ind Tense=Pres Person=1 Number=Sing') || !/[aei]re$/.test(base)) continue;
      const form=gerunds.get(base) ?? base.slice(0,-3)+(base.endsWith('are')?'ando':'endo');
      verb(base,form,'V.CVB;PRS','',true);
    }
    for (const [base,plural,gender] of [['uomo','uomini','Masc'],['uovo','uova','Fem'],['braccio','braccia','Fem'],
      ['dito','dita','Fem'],['labbro','labbra','Fem'],['ginocchio','ginocchia','Fem'],['paio','paia','Fem'],
      ['bue','buoi','Masc'],['dio','dei','Masc'],['ala','ali','Fem'],['mano','mani','Fem'],
      ['collega','colleghi','Masc'],['collega','colleghe','Fem'],['film','film','Masc'],['radio','radio','Fem']]) {
      lexemes.N.add(base);
      nominal(base,plural,'N',gender,true);
    }
  }
  if (pt) {
    // Parallel simple tenses with correr, but morrer has an irregular
    // participle. The prefixed forms of pôr lose the circumflex.
    const relatives={correr:['morrer'],pôr:['repor','propor','expor','impor','compor','dispor','supor']};
    for(const [key,word] of cells) {
      const at=key.indexOf(' '),base=key.slice(0,at),features=key.slice(at+1);
      if (!Object.hasOwn(relatives,base))continue;
      for(const lemma of relatives[base]) {
        if (base==='correr' && (!word.startsWith('corr') || features.includes('VerbForm=Part')))continue;
        const form=base==='correr'?'m'+word.slice(1):lemma.slice(0,-3)+(word==='pôr'?'por':word);
        verbForm(lemma,form,features,'',true);
      }
    }
    for(const [lemma,participle] of [['morrer','morto'],['eleger','eleito'],['reeleger','reeleito']]) {
      verb(lemma,participle,'V.PTCP;PST;MASC;SG');
    }
    lexemes.J.add('jovem');
    // European Portuguese permits -ámos to distinguish the first-person
    // perfect from the identically written present in -amos.
    for(const base of lexemes.V) {
      const word=cells.get(base+' Mood=Ind Tense=Past Person=1 Number=Plur');
      if (base.endsWith('ar') && word?.endsWith('amos')) verb(base,word.slice(0,-4)+'ámos','V;IND;PST;PFV;1;PL');
    }
    for (const [base,female,plural] of [['bom','boa','bons'],['mau','má','maus'],['são','sã','sãos']]) {
      lexemes.J.add(base);
      nominal(base,female,'J','Fem',false);
      nominal(base,female+'s','J','Fem',true);
      nominal(base,plural,'J','Masc',true);
    }
  }

  // Some paradigms give only the masculine singular participle. Use
  // its attested stem for agreement, including irregular nato → nati.
  for (const lemma of lexemes.V) {
    const stem=cells.get(lemma+' VerbForm=Part Tense=Past Gender=Masc Number=Sing');
    if(!stem?.endsWith('o'))continue;
    for (const [ending,gender,number] of [['a','FEM','SG'],[it?'i':'os','MASC','PL'],[it?'e':'as','FEM','PL']]) {
      verb(lemma,stem.slice(0,-1)+ending,'V.PTCP;PST;'+gender+';'+number,'',true);
    }
  }

  // Stop at a synchronically useful base. Homographs, fossilized Latin
  // prefixes and a bare infinitive ending are not sufficient evidence.
  const opaque=new Set(({
    it:'amico amore lavoro giorno libro casa possibile scrivere andare parlare vedere leggere fare cantare bello buono ragazzo ragazza bambino bambina lingua casa sole cuore pane fiore parola madre terra mare anno padre scuola forte mondo musica colore uomo porto gente prendere persona neve grande sicuro semplice utile stabile importante',
    es:'agua amigo amor trabajo día libro casa posible escribir hablar tener ser hacer ver leer decir tomar comer cantar niño niña calle luna sol corazón pan flor padre madre tierra mar año escuela estudiar querer gente mano nombre tiempo ciudad perro naranja palabra música salud fuerte mundo claro grande bueno simple útil seguro estable importante',
    pt:'água amigo amor trabalho dia livro casa possível escrever falar ter ser fazer ver ler dizer comer cantar menino menina rua sol lua coração pão flor palavra pai mãe terra mar ano escola homem mulher mundo mão povo gente tempo música cidade país cão flor nome grande bom forte simples útil seguro estável importante',
  })[lang].split(' '));
  // Lexicalized diminutives and homographs can survive all spelling
  // checks (e.g. legal/lega and racional/ración). Stop before a misleading
  // family while keeping genuine outer morphology and verbal readings.
  const lexicalized={
    it:'fratello sorella coltello cervello cappello castello agnello vetro gelato crema neve sale legale logico razionale reale morale speciale possibile probabile compatibile sensibile disponibile consapevole tradizione preparare organizzare generale personale sociale normale formale urbano',
    es:'ratón pelota muchacho castillo cuchillo bolsillo mantequilla palabra vaso racional real moral especial posible probable personal social normal formal local',
    pt:'caneta janela castelo rato palavra cuidado pessoal real moral mortal especial provável legítimo social normal formal',
  };
  for(const word of lexicalized[lang].split(' ')) opaque.add(word);
  // A shared spelling does not imply a shared sense (prato/pratico,
  // tinto/distinto or ração/racional). Block just the misleading link.
  const homographs=new Set(({
    it:['tinto distinto','prato pratico','mate materia','abile superabile','lavare lavore','logia logico','viola violino'],
    es:['tinto distinto','fino finito','logia lógico','lógia lógico','ración racional','trompa trompeta','internación internacional'],
    pt:['logia lógico','lógia lógico','ração racional','visível previsível','colher escolher','colher recolher','abilidade inabilidade'],
  })[lang]);
  const heads=Object.fromEntries(Object.entries(lexemes).map(([tag,set])=>[tag,new Set(set)]));
  const register=(base,word,pair,affix,inferred=false)=>{
    if (base===word || !base || opaque.has(word) || homographs.has(base+' '+word)) return;
    if (pt && affix==='i-' && base.startsWith('n') && known(base.slice(1),'J'))return;
    if (affix==='-mente' && adverbStem(base)+'mente'!==word) return;
    const key=[base,word,pair].join(' ');
    if (inferred && derivations.has(key)) return;
    lexemes[pair[0]].add(base);
    lexemes[pair[1]].add(word);
    derivations.set(key,{affix,inferred});
  };
  const polarity=base=>it?/^[bmp]/.test(base)?'im':/^l/.test(base)?'il':/^r/.test(base)?'ir':'in':
    es?/^[bp]/.test(base)?'im':/^l/.test(base)?'i':/^r/.test(base)?'ir':'in':
    /^[bp]/.test(base)?'im':/^r/.test(base)?'ir':/^[mln]/.test(base)?'i':'in';
  const demonyms=/^(?:ismo|ista|ería|eria|aria|eiro|ale|al|oso|ico|ífico|ifico)$/;
  const verbalizers=/^(?:ar|are|er|ere|ir|ire|ear|izar|izzare|ificar|ificare)$/;
  const adjNouns=/^(?:ità|tà|ezza|anza|dad|idad|dade|idade|eza|ez|ura|itude|itudine)$/;
  const agent=it?'tore':'dor';
  const action=it?'zione':es?'ción':'ção';
  for(let [base,word,from,to,affix,side] of rows(code+'.derivational.v1.tsv',6)) {
    if (!clean(word)||!clean(base)||!clean(affix)||base.length<2||base===word) {rejected.spelling++;continue;}
    if (!heads[from] || !heads[to] || opaque.has(word) || compounds.has(word)) {rejected.category++;continue;}
    if (side==='prefix') {
      if (affix==='in') affix=polarity(base);
      if (affix+base!==word || !/^(?:in|i|im|ir|il)$/.test(affix) && affix.length<2) {
        rejected.spelling++;continue;
      }
      if (to==='V' && (heads.V.has(base)||verbalBase(base))) from='V';
      if (to==='J' && heads.J.has(base)) from='J';
      if (from!==to || to==='V' && (!verbalBase(word)||!verbalBase(base)) ||
        to==='V' && base.length<=4 && !heads.V.has(base)) {rejected.category++;continue;}
      register(base,word,from+to,affix+'-');
      continue;
    }
    if (side!=='suffix'||affix.length<2||/^(?:as|os|es|si|se)$/.test(affix)|| !word.endsWith(affix)) {
      rejected.spelling++;continue;
    }
    if (affix==='mente') {
      base=feminines.get(base) ?? base;
      if (heads.J.has(base)) from='J';
      if (from!=='J') {rejected.category++;continue;}
      to='R';
    } else if (affix===action || affix.endsWith(action) && heads.V.has(base)) {
      affix=action;
    } else if (affix.endsWith(agent) && heads.V.has(base)) {
      affix=agent;
    } else if (es && affix==='ble' && from==='V' && /[ai]ble$/.test(word)) {
      affix=word.slice(-4);
    } else if (affix==='bilidad' && base.endsWith('ble')) {
      affix='idad';
    } else if (adjNouns.test(affix) && heads.J.has(base)) from='J';
    else if (demonyms.test(affix) && heads.N.has(base)) from='N';
    if ((affix===agent || affix===action || /^(?:m[ie]ento|mento|abile|able|ável|ible|ível|trice|ante|tura)$/.test(affix)) && heads.V.has(base)) from='V';
    if (from==='V' && !verbalBase(base) || to==='V' && (!verbalizers.test(affix) || !verbalBase(word)) ||
        to==='J' && /^(?:al|ale|ico)$/.test(affix) && base.length<=4 && !heads.N.has(base)) {rejected.category++;continue;}
    if (from==='V' && /^(?:abile|able|ável|ible|ível)$/.test(affix)) to='J';
    if (affix===agent && from==='V' && heads.N.has(word)) to='N';
    if (to==='V' && affix===(it?'izzare':'izar') && heads.J.has(base)) from='J';
    // Suppress reverse analyses from a noun equally close to the verb
    // and from regular participles (e.g. trabajado + or).
    if (to==='V' && /^(?:ar|are|er|ere|ir|ire)$/.test(affix) || affix==='or' && base.endsWith('do') ||
        simple.has(word) && !/^(?:mente|[ai]bil[e]|[ai]ble|[aí]vel|izar|izzare|zione|ción|ção|idade|idad|ità|tore|dor)$/.test(affix)) {
      rejected.unclear++;continue;
    }
    const stem=plain(word.slice(0,-affix.length)), key=plain(base);
    let overlap=0;
    while (overlap<stem.length && stem[overlap]===key[overlap]) overlap++;
    if(stem.length<2 || overlap<2 || overlap*2<stem.length || key.length-overlap>6 || word.length+1<base.length) {
      rejected.spelling++;continue;
    }
    register(base,word,from+to,'-'+affix);
    if (from==='V' && affix===agent && to==='J') register(base,word,'VN','-'+agent,true);
  }

  // Missing or misclassified links with a lexicalized stem change.
  const supplements={
    it:[
      ['leggere','lettura','VN','-tura'],['scrivere','scrittura','VN','-tura'],
      ['leggere','leggibile','VJ','-ibile'],['credere','credibile','VJ','-ibile'],
      ['fare','rifare','VV','ri-'],['scrivere','riscrivere','VV','ri-'],
      ['lavorare','lavoratore','VN','-tore'],['costruire','costruzione','VN','-zione'],
      ['possibile','possibilità','JN','-ità'],['possibile','impossibile','JJ','im-'],
      ['felice','infelice','JJ','in-'],['utile','inutile','JJ','in-'],
      ['nazione','nazionale','NJ','-ale'],['nazionale','internazionale','JJ','inter-'],
      ['dirigere','direttore','VN','-tore'],['tradurre','traduttore','VN','-tore'],
      ['fortuna','fortunato','NJ','-ato'],['aspettato','inaspettato','JJ','in-'],
      ['popolarizzare','popolarizzazione','VN','-zione'],
    ],
    es:[
      ['leer','lector','VN','-tor'],['leer','lectura','VN','-tura'],['escribir','escritor','VN','-tor'],
      ['escribir','escritura','VN','-tura'],['creer','creíble','VJ','-íble'],
      ['creíble','increíble','JJ','in-'],['leer','legible','VJ','-ible'],
      ['escribir','reescribir','VV','re-'],['trabajar','trabajador','VN','-dor'],
      ['posible','posibilidad','JN','-idad'],['posible','imposible','JJ','im-'],
      ['feliz','infeliz','JJ','in-'],['útil','inútil','JJ','in-'],
      ['construir','construcción','VN','-ción'],['hacer','rehacer','VV','re-'],
      ['dirigir','director','VN','-tor'],['traducir','traductor','VN','-tor'],
      ['traducir','traducción','VN','-ción'],['comercio','comercial','NJ','-al'],
      ['sospechado','insospechado','JJ','in-'],
    ],
    pt:[
      ['ler','leitura','VN','-tura'],['ler','leitor','VN','-tor'],['escrever','escritor','VN','-tor'],
      ['escrever','escrita','VN','-ta'],['escrever','reescrever','VV','re-'],
      ['trabalhar','trabalhador','VN','-dor'],['feliz','infeliz','JJ','in-'],
      ['útil','inútil','JJ','in-'],['possível','impossível','JJ','im-'],
      ['fazer','refazer','VV','re-'],['fazer','desfazer','VV','des-'],
      ['construir','construção','VN','-ção'],['acreditar','acreditável','VJ','-ável'],
      ['dirigir','diretor','VN','-tor'],['traduzir','tradutor','VN','-tor'],
      ['traduzir','tradução','VN','-ção'],['comércio','comercial','NJ','-al'],
      ['graça','gracioso','NJ','-oso'],['luxo','luxuoso','NJ','-oso'],['zelo','zeloso','NJ','-oso'],
      ['fadiga','fadigoso','NJ','-oso'],['coro','corista','NN','-ista'],['esporte','esportista','NN','-ista'],
      ['coleção','colecionista','NN','-ista'],['hábil','inábil','JJ','in-'],['eficaz','ineficaz','JJ','in-'],
      ['prever','previsível','VJ','-ível'],['negar','negável','VJ','-ável'],['negável','inegável','JJ','i-'],
      ['imitar','imitável','VJ','-ável'],['imitável','inimitável','JJ','in-'],
      ['avaliar','reavaliar','VV','re-'],['publicar','republicar','VV','re-'],['eleger','reeleger','VV','re-'],
      ['esperado','inesperado','JJ','in-'],['móvel','mobilidade','JN','-idade'],['imóvel','imobilidade','JN','-idade'],
      ['válido','validade','JN','-idade'],['inválido','invalidade','JN','-idade'],
    ],
  };
  for(const row of supplements[lang]) register(...row);
  if (pt) {
    for(const prefix of ['re','pro','ex','im','com','dis','su'])register('pôr',prefix+'por','VV',prefix+'-');
    for(const base of ['material','popular','mínimo']) {
      const verb=plain(base.replace(/o$/,''))+'izar';
      register(base,verb,'JV','-izar');
      register(verb,verb.slice(0,-1)+'ção','VN','-ção');
    }
  }
  if (!it) {
    const pairs=es?
      [['eficaz','eficacia','acia'],['fiel','fidelidad','idad'],['constante','constancia','ancia'],['dependiente','dependencia','encia']]:
      [['eficaz','eficácia','ácia'],['fiel','fidelidade','idade'],['constante','constância','ância'],['dependente','dependência','ência']];
    for (const [adjective,noun,suffix] of pairs) {
      register(adjective,noun,'JN','-'+suffix);
      register(adjective,'in'+adjective,'JJ','in-');
      register('in'+adjective,'in'+noun,'JN','-'+suffix);
    }
  }
  // Join attested members of a family when an intermediate edge is absent.
  const nounSuffix=it?'ità':es?'idad':'idade';
  const verbalize=it?'izzare':'izar';
  const adjective=it?'ale':'al';
  for (const base of [...lexemes.J]) {
    if (base.length<4)continue;
    const stem=plain(base.replace(it?/[oe]$/:/[oa]$/,''));
    const adverb=adverbStem(base);
    const noun=stem.replace(/bl$/,'bil').replace(/vel$/,'bil').replace(/z$/,'c')+nounSuffix;
    const verb=stem+verbalize;
    if (known(adverb+'mente','R') || training.has(base+' mente')) register(base,adverb+'mente','JR','-mente',true);
    if (known(noun,'N')) register(base,noun,'JN','-'+nounSuffix,true);
    if (known(verb,'V')) register(base,verb,'JV','-'+verbalize,true);
    for (const prefix of [polarity(base),it?'dis':'des','inter','anti']) {
      if (known(prefix+base,'J')) register(base,prefix+base,'JJ',prefix+'-',true);
    }
  }
  for (const base of [...lexemes.N]) {
    if (base.length<3) continue;
    const stem=plain(base.replace(it?/[aeo]$/:/[ao]$/,''));
    const outside=it?stem:pt?plain(base.replace(/ão$/,'on')):plain(base);
    for(const [s,word] of [
      [adjective,outside.replace(/a$/,'')+adjective],['oso',stem+'oso'],['ista',stem+'ista'],
      ['ico',stem+'ico'],[it?'eria':es?'ería':'aria',stem+(it?'eria':es?'ería':'aria')],
    ]) {
      const to=s==='ista'||s.endsWith('ia')||s==='ería'?'N':'J';
      if (known(word,to)) register(base,word,'N'+to,'-'+s,true);
    }
  }
  for (const base of [...lexemes.V]) {
    const stem=base.slice(0,it?-3:-2);
    if (stem.length<2) continue;
    const vowel=base.at(it?-3:-2);
    const adj=it?(vowel==='a'?'abile':'ibile'):es?(vowel==='a'?'able':'ible'):(vowel==='a'?'ável':'ível');
    const suffix=it?'mento':es?'miento':'mento';
    for (const [s,target,to] of [[agent,base.slice(0,it?-2:-1)+agent,'N'],[action,base.slice(0,it?-2:-1)+action,'N'],
      [adj,stem+adj,'J'],[suffix,base.slice(0,it?-2:-1)+suffix,'N']]) {
      if(known(target,to)) register(base,target,'V'+to,'-'+s,true);
    }
    for (const pre of it?['ri','dis']:['re','des']) if (base.startsWith(pre) && known(base.slice(pre.length),'V')) {
      register(base.slice(pre.length),base,'VV',pre+'-',true);
    }
  }
  // Match productive pairs by an accent-insensitive key during compilation
  // only. The published index still requires the exact surface spelling.
  const byAccent=new Map();
  for(const word of lexemes.J) {
    const key=plain(word);
    if(!byAccent.has(key))byAccent.set(key,[]);
    byAccent.get(key).push(word);
  }
  function adjectival(base,stem,suffix) {
    const spelling=plain(stem+suffix);
    for (const word of byAccent.get(spelling)??[]) {
      if (word.endsWith(suffix) && word.length>suffix.length) register(base,word,'NJ','-'+suffix,true);
    }
  }
  for(const base of lexemes.N) {
    if(base.length<4)continue;
    if (/i[aeí]$|ía$/.test(base)) adjectival(base,base.slice(0,-2),'ico');
    if (/i[oa]$/.test(base)) adjectival(base,base.slice(0,-1),'oso');
    if (/(?:ione|ión|ião)$/.test(base)) adjectival(base,base.replace(/(?:one|ón|ão)$/,''),'oso');
    if (/(?:cia|za)$/.test(base)) adjectival(base,base.replace(/(?:cia|za)$/,'t'),it?'ifico':'ífico');
    if (it && base.endsWith('ero')) adjectival(base,base.slice(0,-1)+'i','oso');
    if (!it && /(?:te|ro)$/.test(base)) adjectival(base,base.slice(0,-1),'al');
    if (pt && base.endsWith('ão')) adjectival(base,base.slice(0,-2)+'ion','al');
    if (pt && base.endsWith('em')) adjectival(base,base.slice(0,-2)+'in','al');
    if (es && base.endsWith('en')) adjectival(base,base.slice(0,-2)+'in','al');
    if (base.endsWith('odo'))adjectival(base,base.slice(0,-1),'ico');
    if (it && base.endsWith('ione'))adjectival(base,base.slice(0,-1),'ale');
  }
  // A missing intermediate may have two independently attested endpoints,
  // e.g. flexible → inflexible → inflexibilidad. Require the positive
  // adjective and a recorded member of the corresponding negative family.
  const negatives=base=>{
    const options=[[polarity(base),base],[pt?'des':'dis',base]];
    if(it && /^(?:[cfpstv].+)(?:to|so)$/.test(base)) options.push(['s',base]);
    if(pt && /^es/.test(base)) options.push(['in',base.slice(1)]);
    if(pt && /^h/.test(base)) options.push(['in',base.slice(1)],['des',base.slice(1)]);
    return options;
  };
  function nounsOf(base) {
    const stem=plain(base.replace(it?/[eo]$/:/[aeo]$/,''));
    const forms=[[stem.replace(/bl$/,'bil').replace(/vel$/,'bil').replace(/z$/,'c')+nounSuffix,nounSuffix]];
    if(it) forms.push([stem+'ezza','ezza'],[stem+'à','tà'],[stem+'itudine','itudine'],[stem.replace(/al$/,'agli')+'anza','anza']);
    else if(es) forms.push([stem+'ez','ez'],[stem+'eza','eza'],[stem+'dad','dad']);
    else forms.push([stem+'eza','eza'],[stem+'dade','dade']);
    return forms;
  }
  for(const base of [...lexemes.J]) {
    if(base.length<4)continue;
    for(const [prefix,surface] of negatives(base)) {
      const word=prefix+surface;
      const options=nounsOf(word).filter(([form,suffix])=>form.endsWith(suffix) && known(form,'N'));
      if(!known(word,'J') && !options.length) continue;
      register(base,word,'JJ',prefix+'-',true);
      for(const [form,suffix] of options)register(word,form,'JN','-'+suffix,true);
    }
    const stem=plain(base.replace(it?/[oe]$/:/[oa]$/,''));
    for(const variant of [stem,stem.replace(/ad$/,'at')]) {
      const v=variant+verbalize;
      const n=v.slice(0,it?-2:-1)+action;
      if (known(n,'N')||known(v,'V')) register(base,v,'JV','-'+verbalize,true);
      if (known(n,'N')) register(v,n,'VN','-'+action,true);
    }
  }
  for(const base of [...lexemes.V]) {
    const stem=base.slice(0,it?-3:-2);
    if (stem.length<2)continue;
    if (stem.length>=4 && stem.endsWith('nt')) {
      const n=stem.slice(0,-1)+action;
      if(known(n,'N')) register(base,n,'VN','-'+action,true);
    }
    if (!it && base.endsWith('ar') && known(stem+'ante','N')) register(base,stem+'ante','VN','-ante',true);
    const adj=it?'abile':es?'able':'ável';
    if(base.endsWith(it?'are':'ar') && known('in'+stem+adj,'J')) {
      register(base,stem+adj,'VJ','-'+adj,true);
      register(stem+adj,'in'+stem+adj,'JJ','in-',true);
    }
  }
  // Inherited stems can be very different from the citation form. Keep
  // these documented families separate from productive spelling rules.
  const alternations={
    it:[['pioggia','piovoso','NJ','-oso'],
      ['simile','similitudine','JN','-itudine'],['dissimile','dissimilitudine','JN','-itudine'],
      ['costruire','ricostruire','VV','ri-'],['ricostruire','ricostruzione','VN','-zione']],
    es:[['sabor','sabroso','NJ','-oso'],['viento','ventoso','NJ','-oso'],['diente','dentista','NN','-ista'],
      ['construir','reconstruir','VV','re-'],['reconstruir','reconstrucción','VN','-ción']],
    pt:[['dor','doloroso','NJ','-oso'],['nuvem','nebuloso','NJ','-oso'],['pão','padeiro','NN','-eiro'],
      ['geral','generalizar','JV','-izar'],['construir','reconstruir','VV','re-'],['reconstruir','reconstrução','VN','-ção'],
      ['usar','reusar','VV','re-'],['contínuo','descontínuo','JJ','des-'],['descontínuo','descontinuidade','JN','-idade']],
  };
  for (const row of alternations[lang])register(...row);
  // Only a prefix on an existing infinitive licenses inheritance. Do not
  // synthesize arbitrary new paradigms or prefix suppletive forms.
  for (const [key,{affix}] of derivations) {
    const [base,word,pair]=key.split(' ');
    if (pair!=='VV'||!affix.endsWith('-')||!base.endsWith(it?'are':'ar')||
        cells.has(word+' Mood=Ind Tense=Pres Person=1 Number=Sing'))continue;
    for(const [rule,members] of groups) {
      if (!members.has(base)) continue;
      const [pos,drop,add,ending,features]=rule.split('\t');
      if (pos!=='VV'||!features||!ending||drop.length>(it?3:2))continue;
      const cell=word+' '+features;
      if (!cells.has(cell)) {
        members.add(word);
        cells.set(cell,word.slice(0,word.length-drop.length)+add);
        supplemented++;
      }
    }
  }
  for(const [key,{affix,inferred}] of derivations) {
    const [base,word,pair]=key.split(' ');
    record(pair+(inferred?'?':''),base,word,affix);
  }

  // A few nouns only have feminine singular/plural and masculine plural
  // rows. Infer the missing masculine lemma from the latter, flag the
  // inference, and prefer any existing independent paradigm.
  let inferredNouns=0;
  for (const [feminine,plural] of reversePlurals) {
    const masculine=plural.slice(0,-1);
    if (!plurals.has('N'+feminine) || plurals.has('N'+masculine))continue;
    if (!known(masculine,'N'))inferredNouns++;
    lexemes.N.add(masculine);
    nominal(masculine,plural,'N','Masc',true,true);
  }

  // Add regular agreement only for existing lemmas. Avoid guessing the
  // plural of Portuguese -ão, Italian -co/-go, or the gender of a noun.
  function regularPlural(base,pos) {
    if (it) {
      if (/ista$/.test(base)) return base.slice(0,-1)+'i';
      if (/[cg]ia$/.test(base)) return base.slice(0,/[aeiou][cg]ia$/.test(base)?-1:-2)+'e';
      if (/^[a-z]+(?:co|go|io|ca|ga|cia|gia)$/.test(base)) return;
      if (/[oe]$/.test(base)) return base.slice(0,-1)+'i';
      if (/[àèìòù]$/.test(base)) return base;
    } else {
      if (pt && base.endsWith('ão')) return;
      if (/[aeiou]$/.test(base)) return base+'s';
      if (es && base.endsWith('z'))return base.slice(0,-1)+'ces';
      if (es && base.endsWith('ión'))return base.slice(0,-2)+'ones';
      if (es && /[lnr]$/.test(base) && plain(base)===base) return base+'es';
      if (pt) {
        if (/il$/.test(base)) return /[áéíóú].+il$/.test(base)?base.slice(0,-2)+'eis':base.slice(0,-1)+'s';
        if (base.endsWith('m'))return base.slice(0,-1)+'ns';
        if (base.endsWith('al'))return base.slice(0,-1)+'is';
        if (base.endsWith('vel'))return base.slice(0,-1)+'is';
        if (/[rz]$/.test(base))return base+'es';
      }
      if (pos==='J' && /[áéíóú]s$/.test(base))return plain(base)+'es';
    }
  }
  for (const pos of ['N','J']) for (const base of lexemes[pos]) {
    if (base.length<2 || base.includes('-'))continue;
    const plural=regularPlural(base,pos);
    if(plural && !plurals.has(pos+base)) nominal(base,plural,pos,pos==='J' && base.endsWith('o')?'Masc':'',true,true);
    if (pos==='J' && base.endsWith('o') && !base.endsWith('ão')) {
      const stem=base.slice(0,-1);
      const female=it && /[cg]$/.test(stem)?stem+'ha':stem+'a';
      nominal(base,female,pos,'Fem',false,true);
      nominal(base,it?female.slice(0,-1)+'e':female+'s',pos,'Fem',true,true);
    }
  }
  // These compounds require both a known boundary and reading. For Spanish
  // and Portuguese do not treat a hyphen as proof of compounding.
  const written={
    it:['portafoglio portare foglio','portachiavi portare chiavi','pescespada pesce spada','ferrovia ferro via','capostazione capo stazione','lavastoviglie lavare stoviglie','cassaforte cassa forte'],
    es:['paraguas parar aguas','sacacorchos sacar corchos','abrelatas abrir latas','lavaplatos lavar platos','girasol girar sol','rascacielos rascar cielos','baloncesto balón cesto'],
    pt:['guarda-chuva guardar chuva','guarda-roupa guardar roupa','beija-flor beijar flor','couve-flor couve flor','passatempo passar tempo','girassol girar sol','paraquedas parar quedas'],
  };
  for(const line of written[lang]) {
    const [word,left,right]=line.split(' ');
    compounds.set(word,[left,right]);
    lexemes[verbalBase(left)?'V':'N'].add(left);
    lexemes[right==='forte'?'J':'N'].add(right);
  }
  const pairs=[];
  for (const [word,[left,right]] of compounds) {
    if (!word.endsWith(right)||!word.startsWith(left.slice(0,2))||word.length<=right.length)continue;
    const a=known(left,'V') && verbalBase(left)?'V':known(left,'N')?'N':known(left,'J')?'J':'';
    const b=known(right,'N')?'N':known(right,'J')?'J':'';
    if(!a||!b)continue;
    pairs.push([word,left,right,a+b].join(' '));
    lexemes.N.add(word);
  }
  const index=new Map();
  for(const [tag,entries] of Object.entries(lexemes)) for(const word of entries) index.set(word,(index.get(word)??'')+tag);
  for(const word of simple)index.set(word,(index.get(word)??'')+'*');
  const rules=[],patterns=new Map();
  let edges=0;
  for(const [key,members] of groups) {
    const id=rules.length.toString(36);
    rules.push(key);
    for(const base of members) {
      assert(index.has(base),base);
      index.set(base,index.get(base)+' '+id);
    }
    edges+=members.size;
  }
  for(const [base,key] of index) {
    if(!patterns.has(key))patterns.set(key,[]);
    patterns.get(key).push(base);
  }
  const data={
    attribution:'Adapted by Lingfern from MorphyNet v1, UniMorph '+code+(pt?'':' and SIGMORPHON 2022')+'. CC BY-SA 3.0. See public/licenses/romance-morphology/README.md.',
    language:lang,sources:files,compounds:pairs.sort(),rules,
    patterns:[...patterns].map(([key,words])=>key+'\t'+sort(words)),
  };
  const output=new URL('../content/morphology-'+lang+'.json',import.meta.url);
  const json=JSON.stringify(data)+'\n';
  if(check)assert(readFileSync(output,'utf8')===json,'Stale '+lang+' morphology data');
  else writeFileSync(output,json);
  console.log(JSON.stringify({lang,bytes:Buffer.byteLength(json),lemmas:index.size,derivations:derivations.size,compounds:pairs.length,verbCells:cells.size,variants,supplemented,inferredNouns,edges,rules:rules.length,rejected}));
}
for (const lang of languages.length?languages:Object.keys(codes))compile(lang);

// A small character profile orders *lookups* for overlapping Latin spellings.
// It cannot license a tree. Each proposed language must still recognize the
// word in its own dictionary. No text from users is used for these counts.
function buildProfiles() {
  const frequencies=new Map(),totals=[];
  for (const [i,lang] of ['it','es','pt'].entries()) {
    const data=JSON.parse(readFileSync(new URL('../content/morphology-'+lang+'.json',import.meta.url),'utf8'));
    const rules=data.rules.map(row=>row.split('\t'));
    const words=new Set();
    for (const row of data.patterns) {
      const [key,list]=row.split('\t');
      const family=key.split(' ').slice(1).map(s=>rules[parseInt(s,36)]);
      for(const base of list.split(' ')) {
        words.add(base);
        for (const [,drop,add,affix] of family) words.add(affix.endsWith('-')?add+base.slice(drop.length):base.slice(0,base.length-drop.length)+add);
      }
    }
    totals.push(words.size);
    for(const word of words) {
      const sample='^'+word+'$';
      for (let j=0;j<sample.length-2;j++) {
        const gram=sample.slice(j,j+3);
        if(!frequencies.has(gram))frequencies.set(gram,[0,0,0]);
        frequencies.get(gram)[i]++;
      }
    }
  }
  // Store three quantized log frequencies in each row. A zero preserves
  // absence, so an unseen trigram can skip unrelated dictionary loads.
  const rows=[];
  for (const [gram,counts] of frequencies) {
    const scores=counts.map((n,i)=>n?Math.max(1,Math.round(Math.log2(1+n*1e6/totals[i])*1.8)):0);
    rows.push(gram+scores.map(n=>Math.min(35,n).toString(36)).join(''));
  }
  const data={attribution:'CC BY-SA 3.0. Derived from the three Lingfern morphology dictionaries. See public/licenses/romance-morphology/README.md.',grams:rows.sort().join(' ')};
  const output=new URL('../content/morphology-profiles.json',import.meta.url);
  const json=JSON.stringify(data)+'\n';
  if(check)assert(readFileSync(output,'utf8')===json,'Stale word language profiles');
  else writeFileSync(output,json);
  console.log('Lookup profiles',rows.length,Buffer.byteLength(json));
}
// A single-language rebuild also changes the shared lookup order.
buildProfiles();
