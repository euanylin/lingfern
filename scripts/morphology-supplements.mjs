// Corrections for missing citation forms and suppletion. Keep identifiable
// exceptions here, separate from evaluation data and productive rules.
// Sources and change notes are in public/licenses/paradigm-morphology.
export const reviewedRelations={
  de:['Arbeit arbeitslos N J los','arbeitslos Arbeitslosigkeit J N keit','Verständnis Missverständnis N N miss prefix',
    'Verständnis Unverständnis N N un prefix','beschreiben beschreiblich V J lich',
    'beschreiblich unbeschreiblich J J un prefix',
    'national international J J inter prefix','international internationalisieren J V isieren',
    'internationalisieren Internationalisierung V N ung'],
  ru:['водный подводный J J под prefix','читать чтение V N ение'],
  pl:['las leśny N J ny','dobry dobroć J N oć'],
  hu:['ír írás V N ás','hall hallás V N ás'],
  fi:['kaunis kauneus J N us','myydä myyjä V N jä','järki järkevä N J vä','suomi suomalainen N J lainen',
    'suomi suomalainen N N lainen'],
};

// These relations can describe etymology, a different sense or even an
// inverse relation. Keep them available as uncertain alternatives, below
// the independently attested contemporary base.
export const secondary=new Set([
  'mögen möglich','ein eins','возмочь возможный','висеть зависеть','подвода подводный',
  'точить точный','любый любить','троить строить','врать врач','лис лиса',
  'leżeć zależeć','bezpieka bezpieczny','księga książka','szkolić szkolny',
  'mieć umieć','umieć rozumieć','przyjąć przyjemny','nauka nauczyć','kraj krajać',
  'szerelem szeret','föl föld','ered erdő','tanít tanul','mahtaa mahto','oppi opettaa',
]);

export const russianCompounds=[['пароход','пар','ход'],['снегоход','снег','ход']];

// These common nouns are missing as headwords in fin.1. Copy the
// matching grade and inflection class, including the possessive stem.
export const finnishModels=new Map([
  ['vesi',[['käsi','kä',2],['vuosi','vuo',2]]],
  ['mieli',[['kieli','kiel',4]]],
  ['kylä',[['päivä','päiv',3]]],
  ['taide',[['sade','sa',3]]],
]);

function finite(store,base,features,row){
  row.split(' ').forEach((form,i)=>store(base,form,'V',
    features+' Person='+(i%3+1)+' Number='+(i<3?'Sing':'Plur')));
}

function german(store){
  store('sein','sein','V','VerbForm=Inf');
  store('sein','gewesen','V','VerbForm=Part Tense=Past');
  store('sein','seiend','V','VerbForm=Part Tense=Pres');
  finite(store,'sein','Mood=Ind Tense=Pres','bin bist ist sind seid sind');
  finite(store,'sein','Mood=Ind Tense=Past','war warst war waren wart waren');
  finite(store,'sein','Mood=Sub Tense=Pres','sei seiest sei seien seiet seien');
  finite(store,'sein','Mood=Sub Tense=Past','wäre wärst wäre wären wärt wären');
  for(const [tense,forms] of [['Pres','arbeite arbeitest arbeitet arbeiten arbeitet arbeiten'],
    ['Past','arbeitete arbeitetest arbeitete arbeiteten arbeitetet arbeiteten']]){
    finite(store,'arbeiten','Mood=Ind Tense='+tense,forms);
  }
  store('arbeiten','arbeiten','V','VerbForm=Inf');
  store('arbeiten','gearbeitet','V','VerbForm=Part Tense=Past');
  store('arbeiten','arbeitend','V','VerbForm=Part Tense=Pres');
}

function russian(store){
  const cases=['Nom','Gen','Dat','Acc','Ins','Loc'];
  function noun(base,gender,animate,sing,plural) {
    for(const [number,list] of [['Sing',sing],['Plur',plural]]){
      if(!list)continue;
      list.split(' ').forEach((form,n)=>store(base,form,'N',
        'Case='+cases[n]+' Gender='+gender+' Animacy='+(animate?'Anim':'Inan')+' Number='+number));
    }
  }
  noun('человек','Masc',true,null,'люди людей людям людей людьми людях');
  noun('ребёнок','Masc',true,null,'дети детей детям детей детьми детях');
  noun('день','Masc',false,'день дня дню день днём дне','дни дней дням дни днями днях');
  noun('лев','Masc',true,'лев льва льву льва львом льве','львы львов львам львов львами львах');
  noun('лиса','Fem',true,'лиса лисы лисе лису лисой лисе','лисы лис лисам лис лисами лисах');
  noun('рот','Masc',false,'рот рта рту рот ртом рте','рты ртов ртам рты ртами ртах');
  finite(store,'быть','Mood=Ind Tense=Fut Aspect=Imp','буду будешь будет будем будете будут');
  noun('папа','Masc',true,'папа папы папе папу папой папе','папы пап папам пап папами папах');
  for(const stem of ['мор','пол']){
    noun(stem+'е','Neut',false,...['е я ю е ем е','я ей ям я ями ях'].map(s=>s.split(' ').map(end=>stem+end).join(' ')));
  }
  for(const stem of ['стен','дорог']){
    const gen=/г$/.test(stem)?'и':'ы';
    noun(stem+'а','Fem',false,...['а '+gen+' е у ой е',gen+' - ам '+gen+' ами ах'].map(s=>
      s.split(' ').map(end=>stem+(end==='-'?'':end)).join(' ')));
  }
  finite(store,'есть','Mood=Ind Tense=Pres Aspect=Imp','ем ешь ест едим едите едят');
  for(const [form,flags] of Object.entries({ел:'Gender=Masc Number=Sing',ела:'Gender=Fem Number=Sing',
    ело:'Gender=Neut Number=Sing',ели:'Number=Plur'}))store('есть',form,'V','Mood=Ind Tense=Past Aspect=Imp '+flags);
}

function hungarian(store){
  finite(store,'van','Mood=Ind Tense=Pres','vagyok vagy van vagyunk vagytok vannak');
  finite(store,'van','Mood=Ind Tense=Past','voltam voltál volt voltunk voltatok voltak');
  finite(store,'van','Mood=Cnd Tense=Pres','volnék volnál volna volnánk volnátok volnának');
  store('van','lenni','V','VerbForm=Inf');
  // A few MorphyNet entries are in the derivational file even though
  // they are inflections. Do not treat e.g. ember → emberek as N → N.
  for(const noun of ['ember','gyerek','gyermek']){
    const plur=noun+'ek';
    const suffixes={Nom:'',Dat:'nek',Ine:'ben',Ill:'be',Ela:'ből',Ade:'nél',Abl:'től',All:'hez',
      Del:'ről',Sub:'re',Sup:'en',Cau:'ért',Ter:'ig',Ess:'ként'};
    for(const [stem,number] of [[noun,'Sing'],[plur,'Plur']]){
      const last=stem.at(-1);
      for(const [name,end] of Object.entries({...suffixes,Acc:stem==='ember'?'t':'et',Ins:last+'el',Tra:last+'é'})){
        store(noun,stem+end,'N','Case='+name+' Number='+number);
      }
    }
    const poses=['em ed e ünk etek ük','eim eid ei eink eitek eik'];
    for(const [n,row] of poses.entries())for(const [i,end] of row.split(' ').entries()){
      store(noun,noun+end,'N','Case=Nom Number='+(n?'Plur':'Sing')+' Person[psor]='+(i%3+1)+' Number[psor]='+(i<3?'Sing':'Plur'));
    }
  }
  function verb(base,tense,indefinite,definite){
    for(const [def,forms] of [['Ind',indefinite],['Def',definite]]){
      for(const [i,form] of forms.split(' ').entries())store(base,form,'V',
        'Mood=Ind Tense='+tense+' Person='+(i%3+1)+' Definite='+def+' Number='+(i<3?'Sing':'Plur'));
    }
  }
  verb('eszik','Pres','eszem eszel eszik eszünk esztek esznek','eszem eszed eszi esszük eszitek eszik');
  verb('eszik','Past','ettem ettél evett ettünk ettetek ettek','ettem etted ette ettük ettétek ették');
  verb('iszik','Pres','iszom iszol iszik iszunk isztok isznak','iszom iszod issza isszuk isszátok isszák');
  verb('iszik','Past','ittam ittál ivott ittunk ittatok ittak','ittam ittad itta ittuk ittátok itták');
  for(const [base,stem] of [['eszik','en'],['iszik','in']])store(base,stem+'ni','V','VerbForm=Inf');
  store('kicsi','kisebb','J','Degree=Cmp Case=Nom Number=Sing');
  store('kicsi','legkisebb','J','Degree=Sup Case=Nom Number=Sing');
}

export function supplement(id,store){
  if(id==='de')german(store);
  if(id==='ru')russian(store);
  if(id==='hu')hungarian(store);
  if(id==='fi'){
    store('olla','on','V','Mood=Ind Tense=Pres Voice=Act Person=3 Number=Sing');
    store('vuosi','vuonna','N','Case=Ess Number=Sing');
    for(const [base,cmp,sup] of [['hyvä','parempi','paras'],['pitkä','pidempi','pisin'],['lyhyt','lyhyempi','lyhyin']]){
      store(base,cmp,'J','Degree=Cmp Case=Nom Number=Sing');
      store(base,sup,'J','Degree=Sup Case=Nom Number=Sing');
    }
  }
}
