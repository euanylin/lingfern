import data from '../../content/morphology-zh.json';
import {root,type Candidate,type Part} from './morphology-engine';
import {attach,compound,dictionaryLanguage,duplicate,type Lexicon} from './morphology-dictionary';
import {alphabets} from './morphology-routes';

// Open-class heads may form new words with an independently attested modifier.
// A frequent character alone is not permission to segment an arbitrary string.
const heads=new Set('人手口心力水火电電石木金皮布纸紙油肉蛋汁饭飯茶果糖奶鱼魚花草树樹林种種门門窗板杯碗刀笔筆桌椅床车車船球拍赛賽队隊员員友家者生师師工长長站台场場点點厂廠店院厅廳馆館所室园園校城村市区區路边邊街岸山河湖岛島国國机機器箱包盒瓶袋卡票号號表图圖书書报報网網法学學史课課费費节節季会會组組日夜年');
const action=new Set('吃喝穿念读讀写寫画畫看听聽买買卖賣打拍踢跑走骑騎乘开開关關驾駕唱跳学學做上下来來出进進回洗切刷扫掃教说說问問找拿取用玩帮幫');
const human=/[人男女童生友者手家妈媽爸员員师師士兄弟姐妹亲親工长長农農民客子们們队隊孩伴伙娘辈輩父母兵]|^(?:你|我|他|她|它|您|咱|牠|祂)$/u;
// Lexicalized binomes can contain characters that are also productive elsewhere.
const binomes=new Set(('徘徊 彷徨 仿佛 彷彿 倘若 囫囵 囫圇 骆驼 駱駝 蝴蝶 蜘蛛 蚯蚓 蝙蝠 螳螂 蚂蚁 螞蟻 蜻蜓 蛤蟆 蚱蜢 '+
  '蟋蟀 螃蟹 蝌蚪 鸳鸯 鴛鴦 凤凰 鳳凰 麒麟 骷髅 骷髏 玻璃 芙蓉 芍药 芍藥 葡萄 踌躇 躊躇 恍惚 犹豫 猶豫 尴尬 尷尬 朦胧 朦朧').split(' '));
const loans=new Set(('阿拉伯 阿拉斯加 阿根廷 澳大利亚 澳大利亞 加拿大 加利福尼亚 加利福尼亞 '+
  '巴黎 伦敦 倫敦 意大利 西班牙 葡萄牙 俄罗斯 俄羅斯 埃及 印度 印度尼西亚 印度尼西亞 '+
  '巴西 伊朗 伊拉克 马来西亚 馬來西亞 印第安 巴拿马 巴拿馬 阿富汗 巴基斯坦 以色列').split(' '));
const opaque=(word:string,lex:Lexicon)=>binomes.has(word)||loans.has(word)||lex.facts(word,'opaque').length>0;
// Productive heads of longer nominal compounds, always paired with
// attested words on both sides. A sentence or an arbitrary noun pair
// does not satisfy these constraints.
const nounHeads=new Set(('公司 集团 集團 大学 大學 学院 學院 学校 中学 中學 小学 小學 医院 醫院 银行 銀行 委员会 委員會 '+
  '中心 地区 地區 大会 大會 市场 市場 政府 部门 部門 组织 組織 协会 協會 成员 成員 图书馆 圖書館 '+
  '技术 技術 系统 系統 工程 计划 計劃 经济 經濟 文化 政策 产业 產業 教育 工作 人员 人員 企业 企業 机构 機構 '+
  '产品 產品 资源 資源 设备 設備 代表 比赛 比賽 活动 活動 会议 會議 关系 關係 管理 研究 发展 發展').split(' '));
const nominalSuffixes=new Set(['性','家','式','学','學','化']);
const personal=/^[你我他她它您咱牠祂]$/u;
const verbalNouns=/^(?:运动|運動|游泳|休息|工作|通勤|研究|学习|學習|服务|服務|生产|生產|实验|實驗|表演|训练|訓練|比赛|比賽|考试|考試|驾驶|駕駛|停车|停車)$/u;

function analyzeChinese(word:string,lex:Lexicon):Candidate[]{
  const letters=[...word];
  if(letters.length<2 || letters.length>8 || opaque(word,lex))return [];
  const result:Candidate[]=[];
  const position=(ch:string,side:number)=>Number(lex.facts(ch,'positions')[0]?.[side]??0);
  const unit=(ch:string)=>root(ch,'Root');
  type Parse={tree:Part;score:number};
  const cache=new Map<string,Parse[]>();
  function compounds(text:string):Parse[]{
    const cached=cache.get(text);
    if(cached)return cached;
    const chars=[...text],count=chars.length,types=lex.tags(text);
    const found:Parse[]=[];
    if(count===1)return [{tree:unit(text),score:0}];
    cache.set(text,found);
    if(opaque(text,lex))return [];
    if(lex.facts(text,'matching').length){
      // Sound-and-meaning matches keep their lexical reading. A productive
      // right head and two attested nouns license a secondary reading only.
      const [left,right]=chars;
      if(count===2 && heads.has(right) && lex.has(left,'N') && lex.has(right,'N') &&
        position(left,0)>=6 && position(right,1)>=5){
        found.push({tree:root(text,'N'),score:10},
          {tree:compound(text,unit(left),unit(right),'N','right',true),score:8});
      }
      return found;
    }
    const coordinate=!!lex.facts(text,'coordinate').length;
    const ending=chars.at(-1)!;
    const host=chars.slice(0,-1).join('');
    if(ending==='者'&&types.includes('N') || count>=3 && nominalSuffixes.has(ending)){
      const target=ending==='化'?'V':'N';
      const allowed=ending==='者'?['V','Adj']:ending==='性'?['Adj','N','V']:['N','V','Adj'];
      if(!types.length||types.includes(target)){
        for(const pos of allowed){
          if(!lex.has(host,pos)&&!(ending==='者'&&pos==='V'&&action.has(host)))continue;
          if(!types.length && ending!=='性' && ending!=='化')continue;
          const stem=compounds(host).find(c=>c.tree.info.pos===pos)?.tree??root(host,pos);
          found.push({tree:attach(stem,'suffix',ending,text,undefined,{pos:target}),score:types.length?61:38});
        }
      }
    }
    if(count>=3 && /^[非無无反超再]$/.test(chars[0])){
      const host=chars.slice(1).join('');
      const allowed=chars[0]==='再'?['V']:chars[0]==='非'?['Adj','N']:['N','Adj','V'];
      for(const pos of allowed){
        if(!lex.has(host,pos)||!types.length&&chars[0]!=='非')continue;
        const base=compounds(host).find(c=>c.tree.info.pos===pos)?.tree??root(host,pos);
        const target=types.includes(pos)?pos:types[0]??pos;
        found.push({tree:attach(base,'prefix',chars[0],text,undefined,{pos:target}),score:types.length?56:37});
      }
    }
    if(count===2){
      const [a,b]=chars;
      if(a===b)return [];
      const left=position(a,0),right=position(b,1);
      const predicate=action.has(a) && lex.has(a,'V') && right>=5;
      const nominal=heads.has(b) && left>=6 && right>=5;
      if(!coordinate && !(left>=3 && right>=3 || predicate || nominal))return found;
      if(!types.length){
        if(predicate)types.push('V');
        if(nominal)types.push('N');
      }
      for(const pos of types){
        const direction=coordinate?'both':pos==='N'?'right':pos==='V'&&predicate?'left':'unknown';
        const score=coordinate?35:pos==='N'?29:pos==='V'?verbalNouns.test(text)?32:27:25;
        const tree=compound(text,unit(a),unit(b),pos,direction,!coordinate);
        if(direction==='left'&&tree.references?.[0])tree.references[0].relation='object';
        found.push({tree,score});
      }
    }else{
      const members=(s:string)=>{
        const parses=compounds(s);
        if(parses.length)return parses.slice(0,2);
        return lex.tags(s).slice(0,2).map(pos=>({tree:root(s,pos),score:16}));
      };
      for(let i=1;i<count;i++){
        const a=chars.slice(0,i).join(''),b=chars.slice(i).join('');
        const head=i===count-1 && heads.has(b) || i>1 && nounHeads.has(b) && lex.has(b,'N') && lex.has(a,'N');
        if(!types.length && !(head && lex.has(a)))continue;
        if(i===1 && position(a,0)<4 || i===count-1 && position(b,1)<3)continue;
        // Only an attested constituent can open another level of the chart.
        if(i>1 && !lex.has(a) || count-i>1 && !lex.has(b))continue;
        for(const left of members(a))for(const right of members(b)){
          for(const pos of (types.length?types:['N'])){
            const equal=i===count-i;
            const score=40+(head?7:0)+(equal?10:0)+(i>1?3:0)+(left.score+right.score)/10+
              (pos==='N'?3:0)+(pos===right.tree.info.pos?2:0);
            found.push({tree:compound(text,left.tree,right.tree,pos,coordinate?'both':'right',true),score});
          }
        }
      }
    }
    return found.sort((a,b)=>b.score-a.score);
  }
  if(/[们們]$/.test(word)){
    const stem=letters.slice(0,-1).join('');
    if(human.test(stem) || lex.has(stem,'N') && stem.length>1){
      const bases=compounds(stem).filter(c=>c.tree.info.pos==='N');
      if(lex.has(stem,'N') || personal.test(stem) || stem.length===1&&human.test(stem)){
        bases.push({tree:root(stem,personal.test(stem)?'Pron':'N'),score:12});
      }
      for(const {tree,score} of bases)result.push({
        tree:attach(tree,'suffix',letters.at(-1)!,word,'Number=Plur'),score:score+55,uncertain:!human.test(stem),
      });
    }
    return result;
  }
  const half=letters.slice(0,letters.length/2).join('');
  if(half+half===word && letters.length<=4){
    if(half==='人')return [{tree:duplicate(root(half,'N'),word,half,false,half,'Pron','Redup=Full'),score:62}];
    for(const pos of lex.tags(half))if(pos==='V'||pos==='Adj'||pos==='Num'){
      result.push({tree:duplicate(root(half,pos),word,half,false,half,pos,pos==='V'?'Aspect=Delim':'Redup=Full'),score:60});
    }
    return result;
  }
  if(letters.length===4 && letters[0]===letters[1] && letters[2]===letters[3]){
    const [a,,b]=letters,base=a+b;
    for(const pos of lex.tags(base))if(pos==='Adj'||pos==='V'){
      const repeat=(c:string)=>duplicate(unit(c),c+c,c,false,c,'Root');
      const tree=compound(word,repeat(a),repeat(b),pos,'both',true);
      tree.info.features='Redup=AABB';
      result.push({tree,score:60,uncertain:true});
    }
  }
  for(const entry of compounds(word))result.push({...entry,uncertain:!!entry.tree.info.note||!lex.has(word)});
  return result;
}

export const {analyze,recognizes}=dictionaryLanguage(data,{
  language:'zh',accepts:w=>alphabets.zh.test(w),candidates:analyzeChinese,
});
