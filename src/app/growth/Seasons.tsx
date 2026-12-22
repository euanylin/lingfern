import { defaultLook, type Appearance } from '../../growth/appearance';

// The body stops at 2. Seasons continue from the unbounded activity clock.
export function seasonLayers(elapsed:number) {
  const stage=Math.floor(elapsed),i=Math.max(0,stage-1)%4;
  const t=stage?Math.max(0,(elapsed-stage-.68)/.32):0;
  const fraction=t*t*(3-2*t);
  const appear=stage?1:elapsed*elapsed*(3-2*elapsed);
  return [0,1,2,3].map(index=>appear*(index===i?1-fraction:index===(i+1)%4?fraction:0));
}

function Blossom({night}:{night:boolean}){
  return <g fill={night?'#ffccbe':'#e99097'}>
    <path d="M0-1C-13-9-5-15 0-10C5-15 12-8 0-1M0-1C6-11 16-5 11 0C14 6 5 8 0-1M0-1C12 4 7 14 2 10C-3 14-6 6 0-1M0-1C-2 11-13 9-10 4C-16-1-8-6 0-1"/>
    <path d="M-3-7Q0-5 0-1M-7 2L0 0L7-2M1 6L0 0" stroke="#ffdac5" strokeWidth="1.8" fill="none"/>
    <circle r="2.8" fill="#ffe49b"/>
  </g>;
}

function Frost() {
  return <g stroke="#99c8dd" strokeWidth="1.7" fill="none">
    <path d="M0-10V10M-8.66-5L8.66 5M-8.66 5L8.66-5"/>
    {[0,60,120,180,240,300].map(n=><path key={n} d="M-2.6-8L0-5.5L2.6-8" transform={`rotate(${n})`}/>)}
    <circle r="2" stroke="#deeffb"/>
  </g>;
}

// Keep the open centre of the illustration and its palette untouched. These
// silhouettes read at rest. Motion only adds depth, with one weather system.
export function Seasons({phase,look,plant,prefix,aerial,subject=''}:{subject?:string;phase:number;look:Appearance;plant:boolean;prefix:string;aerial:boolean}){
  const {scene='clear',effects=defaultLook.effects}=look;
  if(!effects)return null;
  const night=['night','aurora','city','cosmos','lanterns'].includes(scene);
  const rain=scene==='drizzle',snow=scene==='snowfall',weather=rain||snow;
  const breeze=scene==='coast'||scene==='dunes'||scene==='lake'||scene==='waterfall';
  const woods=scene==='forest'||scene==='bambooGrove'||scene==='cherry'||scene==='glade'||scene==='meadow';
  const opacity=seasonLayers(phase);
  const open=scene==='clear';
  // Leave room for mature crowns, raised wings and antlers. The named
  // scenes use a smaller, clipped landscape with its own margins.
  const wide=plant && ['boston-fern','nest','maple','oak','ginkgo','wisteria','lotus'].includes(subject);
  const high=['deer','wolf','jackalope','unicorn'].includes(subject);
  const wings=aerial || subject==='griffin'||subject==='pegasus';
  const x=open?(high||wide?22:28):52,y=open?(plant?wide?52:58:37):56;
  const petals=open?[[high?187:206,high?42:31,30],[high?208:218,wide?106:94,-29],[plant?44:23,plant?32:129,-11]]:
    [[184,54,30],[207,90,-29],[53,116,-11]];
  const lights=open?[[high?22:34,52],[24,142],[high?173:wings?155:188,high?37:22],[222,109]]:
    [[36,62],[52,109],[182,39],[208,108]];
  const leaves=open?[[high?36:wide?25:24,high?125:wide?142:134,28],[high?184:207,high?43:31,-25],[high?201:217,wide?67:88,-4]]:
    [[37,99,28],[195,56,-25],[209,91,-4]];
  const frost=open?[[plant?29:21,plant?43:29,1],[plant?21:29,plant?81:136,.59],
    [219,wide?50:wings?42:65,.86],[wide||wings?201:193,wide||wings?21:28,.54]]:
    [[50,48,1],[plant?50:39,plant?92:aerial?109:139,.59],[201,plant?73:65,.86],[174,42,.54]];
  const beam=prefix+'beam',highlight=woods?'#fff6b6':'#ecc467';
  return <g opacity={effects*(open?.9:night?.97:.83)} clipPath={open?undefined:`url(#${prefix}window)`} pointerEvents="none">
    {!night && <defs>
      <linearGradient id={beam} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={highlight} stopOpacity="0"/>
        <stop offset=".38" stopColor={highlight} stopOpacity=".84"/>
        <stop offset="1" stopColor={highlight} stopOpacity="0"/>
      </linearGradient>
    </defs>}
    <g data-seasonal="sky" display={phase?'inline':'none'}>
      <g opacity={opacity[0]}>
        <g transform={`translate(${x} ${y}) rotate(-22) scale(${aerial?.78:.93})`} opacity={woods || night?.97:.88}>
          <g data-air="glide" data-phase=".08"><Blossom night={night}/></g>
        </g>
        {!weather && scene!=='cherry' && <g fill="#e68d91">
          {petals.map(([a,b,turn],i)=>
            <g key={a} transform={`translate(${a} ${b})`}>
              <g data-air="petal" data-phase={.14+i*.31}>
                <g transform={`rotate(${turn})`}>
                  <path d="M-5 3Q-5-6 4-4L3-1L6-2Q6 4-5 3"/>
                  <path d="M-5 3Q0 3 4-1Q3 4-5 3" fill="#ffd8bc"/>
                </g>
              </g>
            </g>)}
        </g>}
      </g>
      <g opacity={opacity[1]}>
        {!night && !weather && <g data-air="haze" data-phase=".16" fill={`url(#${beam})`} opacity={woods?.64:.43}>
          <path d="M62 5L85 5L27 138L18 138ZM90 6L99 6L40 128L34 128Z"/>
        </g>}
        <g transform={!open?'translate(193 63)':high?'translate(205 52)':wings||wide?'translate(216 33)':'translate(214 41)'}>
          <g data-air="firefly" data-phase=".61" fill={night?'#ffee7d':'#edb839'}>
            <circle r="13" opacity=".16"/><circle r="7" opacity=".42"/><circle r="4"/>
            <path d="M-2-1C-15-1-14-10-9-9Q-3-8-2-1M1-2C1-13 12-16 10-9Q9-4 1-2" fill={night?'#f6ffca':'#95c376'}/>
            <circle cx="-1" cy="-1" r="1.8" fill="#fffbd8"/>
          </g>
        </g>
        {!weather && lights.map(([a,b],i)=>
          <g key={a} transform={`translate(${a} ${b})`}>
            <g data-air="firefly" data-phase={i*.19} fill={night?'#ffec8c':'#b1c558'}>
              <circle r={night?6:4} opacity=".26"/><circle r={night?2.3:1.6}/>
            </g>
          </g>)}
      </g>
      <g opacity={opacity[2]}>
        <g data-air="cloud" opacity=".75" fill="none" stroke={night?'#efc096':'#c9894c'} strokeWidth="1.6">
          <path transform={open?high?'translate(1 48) scale(.75 .9)':'translate(2 -9) scale(.79 .95)':undefined} d={open?
            'M17 54C43 69 63 37 50 36Q42 36 46 44M22 62Q30 66 40 63':breeze?
            'M21 121Q42 112 74 118M38 124Q51 121 68 123M170 134Q191 126 217 132':
            'M17 54C43 69 63 37 50 36Q42 36 46 44M22 62Q30 66 40 63M188 80Q206 84 221 69'}/>
          {open && <path d={wide?'M205 107Q216 106 224 95':'M194 69Q212 73 222 56'}/>}
        </g>
        {leaves.slice(0,weather?1:3).map(([a,b,turn],i)=>
          <g key={(weather?'glide':'drift')+i} transform={`translate(${a} ${b}) rotate(${turn}) scale(${i===2?.59:.88})`}>
            <g data-air={weather?'glide':'drift'} data-phase={.36+i*.32}>
              <path d="M-10 4Q-7-10 11-5Q8-3 7 1L4 2L5 4Q-2 9-10 4" fill={i===1?'#d46743':'#df9d3d'}/>
              <path d="M-13 5L4-2" stroke="#995733" strokeWidth="1.5"/>
            </g>
          </g>)}
      </g>
      <g opacity={opacity[3]}>
        {(scene==='mist'||scene==='forest') && <path d="M11 136L22 117L29 119L42 98L54 109L58 108L64 121L44 108L39 114L35 112L27 127L22 124Z" fill="#eef9ff" opacity=".74"/>}
        {frost.map(([a,b,k],i)=>
          <g key={i} transform={`translate(${a} ${b}) scale(${k})`}>
            <g data-air={weather?'glint':'crystal'} data-phase={i*.235}><Frost/></g>
          </g>)}
        {(woods||weather) && <path transform={plant?undefined:'translate(-181 20)'} d="M198 130Q200 108 221 95M206 111L205 101M202 118L214 115M198 128L204 125M216 98L215 91" fill="none" stroke="#b9e2f6" strokeWidth="2"/>}
        {!weather && <g fill="#97c5dd" opacity=".8">
          <circle cx="45" cy="24" r="1.8"/><circle cx="21" cy="85" r="1.55"/>
          <circle cx="205" cy="113" r="2"/><circle cx="222" cy="105" r="1.25"/>
        </g>}
      </g>
    </g>
  </g>;
}

export function Waterline({phase}:{phase:number}){
  const alpha=seasonLayers(phase);
  return <g data-seasonal="water" display={phase?'inline':'none'}>
    <g opacity={alpha[0]} fill="#f5b1ac">
      <path d="M43 168Q46 163 54 166Q51 170 43 168M180 165Q187 161 191 166Q187 168 180 165"/>
    </g>
    <g opacity={alpha[1]} fill="none" stroke="#dcf7c8" strokeWidth="1.8">
      <path d="M32 166L63 164M181 167L197 166M189 170L204 169"/>
    </g>
    <g opacity={alpha[2]} fill="#d8994d">
      <path d="M41 166Q48 158 61 165Q51 171 41 166M188 168Q193 161 205 165Q201 171 188 168"/>
    </g>
    <g opacity={alpha[3]} fill="#ddf3fb">
      <path d="M31 165L46 163L54 166L44 169ZM173 166L197 162L208 164L193 168Z"/>
    </g>
  </g>;
}
