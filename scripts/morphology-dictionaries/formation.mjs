// Only structured local word-formation templates. Exclude borrowing,
// translation, reconstruction and free-text etymologies.
export function* formations(item,code) {
  for(const {name,args:a} of item.etymology_templates??[]){
    if(a['1']!==code)continue;
    const ety=name==='ety'||name==='etymon';
    if(ety?![':af',':compound',':com'].includes(a['2']):!['af','affix','com','compound','prefix','suffix','pre','suf'].includes(name))continue;
    const start=ety?3:2;
    const fields=[];
    for(let i=start;a[i];i++){
      // A second operation starts another etymon branch. Its operands
      // must not be appended to the first, language-local formation.
      if(ety && a[i].startsWith(':'))break;
      fields.push(a[i].split('<')[0]);
    }
    if(fields.length<2 || fields.length>4 || fields.some(v=>!v || /[:{}#=*[\]|/]/u.test(v)))continue;
    if((name==='pre'||name==='prefix')&&!fields[0].endsWith('-'))fields[0]+='-';
    if((name==='suf'||name==='suffix')&&!fields.at(-1).startsWith('-'))fields[fields.length-1]='-'+fields.at(-1);
    yield fields;
  }
}
