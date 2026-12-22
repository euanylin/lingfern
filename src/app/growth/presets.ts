// Assign by pigment role, never by JSON key position. The four looks use
// the same light direction as the original drawings, even for dark coats.
const palettes=[
  {body:'#428471',edge:'#214e4b',soft:'#87ba76',light:'#ffedc2',accent:'#ec9b45',warm:'#db7254',iris:'#94ddbf',ink:'#132e35',wood:'#79533f'},
  {body:'#577da5',edge:'#293f63',soft:'#8dc9ce',light:'#edf4ed',accent:'#e7b569',warm:'#be6870',iris:'#90d4ee',ink:'#18243c',wood:'#534452'},
  {body:'#a6648c',edge:'#593857',soft:'#f0a7b8',light:'#ffedda',accent:'#ffa65d',warm:'#d74d6b',iris:'#abdb8c',ink:'#291f37',wood:'#673d46'},
  {body:'#c47436',edge:'#713832',soft:'#f3af54',light:'#fff1c9',accent:'#f8d87b',warm:'#a7333b',iris:'#7bcac6',ink:'#302028',wood:'#60372c'},
];

export function colourPresets(id:string,channels:string[]){
  return palettes.map(p=>{
    const roles:Record<string,string>={
      fur:p.body,bib:p.light,eye:p.iris,mark:p.edge,ink:p.ink,scale:p.body,inner:p.warm,
      horn:p.accent,light:p.accent,wing:p.edge,feather:p.body,tail:p.warm,fire:p.warm,mane:p.warm,
      leaf:p.body,stem:p.edge,tip:p.soft,wood:p.wood,flower:p.warm,
    };
    if(id==='panda')Object.assign(roles,{fur:p.light,bib:'#fffcf6',mark:p.edge,ink:p.edge,leaf:p.body});
    if(id==='penguin')Object.assign(roles,{feather:p.edge,wing:p.ink,mark:p.body,tip:p.accent});
    if(id==='owl')roles.tip=p.accent;
    if(id==='sunflower')Object.assign(roles,{flower:p.accent,tip:p.wood});
    if(id==='dragon'||id==='wyvern')roles.wing=p.warm;
    if(id==='griffin'||id==='pegasus')roles.feather=p.light;
    if(id==='phoenix')Object.assign(roles,{wing:p.edge,fire:p.body,feather:p.soft,tip:p.accent});
    if(id==='kyubi')Object.assign(roles,{fur:p.light,bib:'#fffaf1',tail:p.body,tip:p.accent});
    const fallback=[p.body,p.soft,p.accent,p.warm,p.edge];
    return Object.fromEntries(channels.map((key,i)=>[key,Object.hasOwn(roles,key)?roles[key]:fallback[i%fallback.length]]));
  });
}
