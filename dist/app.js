'use strict'
const $=s=>document.querySelector(s)
const el=(kind,cls,attr={})=>{let n=document.createElement(kind);if(cls)n.className=cls;Object.entries(attr).forEach(([k,v])=>n.setAttribute(k,v));return n}
const ico=id=>'<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>'
const opt=(text,value)=>new Option(text,value)
const settingKey='pianoLab.v1'
let seq=preset(0),selected=0,quiz=false,known=new Set(),time,toastTimer
const say=s=>{clearTimeout(toastTimer);$('#message').textContent=s;toastTimer=setTimeout(()=>$('#message').textContent='',3150)}
function loadUI(){
 Object.entries(FIGURES).forEach(([k,f])=>$('#pattern').add(opt(f[0]+(f[1]?' · '+f[1]:''),k)))
 initArrange()
 $('#overlay').onchange=()=>{stopPlayer();render()}
 PICKS.forEach(([title],i)=>$('#preset').add(opt(title,i)))
 $('#preset').add(opt('我的编排','custom'))
 try{
   const saved=JSON.parse(localStorage.getItem(settingKey)||'null')
   if(saved&&saved.sequence.length>=4&&saved.sequence.length<=16){
    const restored=saved.sequence.map(q=>{
      const ch=parseToken(q.n)
      if(Number.isInteger(q.i)&&q.i>=0&&q.i<rootSet(ch).length)ch.inv=q.i
      if([0,1,-1].includes(q.s)&&rootSet({...ch,shift:q.s})[0].midi>=52&&rootSet({...ch,shift:q.s})[0].midi<=70)ch.shift=q.s
      if(Object.hasOwn(VOICINGS,q.shape)||Array.isArray(q.shape)&&q.shape.length<=8)ch.shape=q.shape
      return ch
    })
    seq=restored;leftOnly=saved.leftOnly===true;selected=PICKS[saved.pick]?saved.pick:'custom'
    if(['4/4','3/4','2/4','6/8'].includes(saved.meter))$('#meter').value=saved.meter
    if(saved.tempo>=35&&saved.tempo<=180)$('#bpm').value=saved.tempo
    syncDiv(saved.div)
    if(['4/4','3/4','2/4','6/8'].includes(saved.usualMeter))usualMeter=saved.usualMeter
    usualDiv=saved.usualDiv||1
    if(Object.hasOwn(VOICINGS,saved.voicing))voicing=saved.voicing
    if(saved.order){customConfig(saved.order,saved.rhythmId);$('#orderText').value=customOrder.src}
    if(Object.hasOwn(FIGURES,saved.pattern)||saved.pattern==='custom')setPattern(saved.pattern,true)
   }
 }catch{}
 $('#preset').value=selected
 syncDiv(Number($('#division').value)||1)
}
function save(){
 try{localStorage.setItem(settingKey,JSON.stringify({leftOnly,pattern,voicing,order:customOrder.src,rhythmId:rhythm.id,usualMeter,usualDiv,sequence:seq.map(z=>({n:symbol(z),i:z.inv,s:z.shift,shape:z.shape})),pick:selected,meter:$('#meter').value,tempo:getTempo(),div:time.div}))}catch{}
}
function syncDiv(wanted){
 const val=$('#meter').value,options={'4/4':[1,2,4],'3/4':[1,3],'2/4':[1,2],'6/8':[1,2,6]}[val]||[1]
 const box=$('#division');box.replaceChildren()
 options.forEach(q=>box.add(opt('每小节 '+q+' 组',q)))
 box.value=options.includes(wanted)?wanted:1
 time=timing(val,+box.value)
}
const getTempo=()=>Math.min(180,Math.max(35,Math.round(Number($('#bpm').value)||60)))
const ink='#203542',softInk='#556b77',bassColor='#127366'
const append=(sel,type,attrs)=>{const e=sel.append(type);for(const [n,v] of Object.entries(attrs))e.attr(n,v);return e}
const line=(s,x,y,a,b,color,w=1)=>append(s,'line',{x1:x,y1:y,x2:a,y2:b,stroke:color,'stroke-width':w})
const textAt=(s,x,y,t,sz=13,color=softInk,weight=500,anchor='middle')=>append(s,'text',{x,y,'text-anchor':anchor,'font-size':sz,'font-weight':weight,fill:color}).text(t)
function symbolAt(s,sign,x,y,scale,col=ink){
 if(sign==='♭♭♭'){symbolAt(s,'𝄫',x-6,y,scale,col);symbolAt(s,'♭',x+6.8,y,scale,col);return}
 if(!GLYPHS[sign])return
 append(s,'path',{d:GLYPHS[sign],fill:col,transform:'translate('+x+','+y+')scale('+scale+','+(-scale)+')'})
}
function diagram(node,w,h,caption){
 const svg=d3.select(node).append('svg').attr('viewBox','0 0 '+w+' '+h).attr('role','img').attr('aria-label',caption).attr('preserveAspectRatio','xMidYMid meet')
 svg.append('title').text(caption)
 return svg
}
function bindTone(g,t,card,blurb=''){
 g.attr('data-role',t.role).attr('data-midi',t.midi).on('mouseenter',()=>focusTone(card,t.role)).on('mouseleave',()=>focusTone(card,null)).on('click',()=>{stopPlayer();sound([t.midi],1.2);pulse(card,t.role)})
 if(blurb)g.append('title').text(blurb)
 return g
}
function focusTone(card,role){
 d3.select(card).selectAll('[data-role]').classed('faint',function(){return role!=null&&+this.dataset.role!==role}).classed('mark',function(){return role!=null&&+this.dataset.role===role})
}
function pulse(card,role){
 clearTimeout(card.clearPulse);focusTone(card,role);card.clearPulse=setTimeout(()=>focusTone(card,null),560)
}
const handName=()=>leftOnly?'左手':'右手'
const isDark=n=>[1,3,6,8,10].includes(n%12)
let boardRange
function sharedRange(models){
 const ns=models.flatMap(m=>m.ref.concat(m.cur)).map(t=>t.midi)
 const delta=leftOnly?12:0
 const a=d3.min(ns)+delta,b=d3.max(ns)+delta
 let low=a<53?a:a>=60&&b>76?60:53,hi=a<53?Math.max(a+23,b):Math.max(76,b)
 while(isDark(low))low--
 while(isDark(hi))hi++
 while(hi-low<23){hi++;while(isDark(hi))hi++}
 return [low-delta,hi-delta]
}
function board(card,holder,model,reference,hidden=false){
 const includeBass=!reference&&model.low&&(pattern!=='block'||Ear.isOpen())
 const tones=hidden?[]:reference?model.ref:includeBass?[model.low,...model.cur]:model.cur
 const ff=reference?model.rf:includeBass?String(model.lf)+model.cf:model.cf
 const W=Math.max(198,Math.round(holder.clientWidth||275)),H=Math.max(80,Math.min(107,W*.299))
 const b=diagram(holder,W,H+2,(reference?'原位':'演奏')+'。'+tones.map((t,j)=>t.full+' '+ff[j]+'指').join('，'))
 const [low,hi]=boardRange
 const all=d3.range(low,hi+1),plain=all.filter(m=>!isDark(m))
 const keyscale=d3.scaleBand().domain(plain).range([1,W-1]),kw=keyscale.bandwidth()
 const center=m=>isDark(m)?keyscale(m-1)+kw:keyscale(m)+kw/2
 const on=new Map(tones.map((n,j)=>[n.midi,{n,j}]))
 const group=b.append('g')
 group.selectAll('rect').data(plain).enter().append('rect').attr('data-piano',m=>m)
 .attr('x',m=>keyscale(m)).attr('y',1).attr('width',kw).attr('height',H).attr('rx',2.1)
 .attr('fill',m=>on.has(m)?ROLES[on.get(m).n.role].tint:'#fff').attr('stroke','#8799a5').attr('stroke-width',.84)
 const black=all.filter(isDark)
 group.selectAll('path').data(black).enter().append('path').attr('data-piano',m=>m).attr('d',m=>{
   const x=center(m),r=kw*.317,y=H*.575
   return 'M'+(x-r)+',1h'+2*r+'V'+(y-2)+'q0,2 -2,2h'+(4-2*r)+'q-2,0 -2,-2Z'
 }).attr('fill',m=>on.has(m)?ROLES[on.get(m).n.role].color:'#243845')
 for(const m of plain){
  if(m%12===0&&!on.has(m))textAt(b,center(m),H-8,kw>17?'C'+(Math.floor(m/12)-1):'C',kw>21?12:11,'#637484')
 }
 tones.forEach((n,j)=>{
  const x=center(n.midi),dark=isDark(n.midi),y=dark?H*.575-11:H-16
  const col=n===model.low?bassColor:ROLES[n.role].color,rx=dark?Math.max(5.7,Math.min(9,kw*.35)):Math.max(5.5,Math.min(10,kw*.456))
  const g=bindTone(b.append('g'),n,card,n.full+' · '+(leftNote(model,n,reference)?'左手':'右手')+' '+ff[j]+' 指')
  append(g,'circle',{cx:x,cy:y,r:rx,fill:reference?'#fff':col,stroke:dark?'#fff':col,'stroke-width':reference&&!dark?1.55:1})
  textAt(g,x,y+(rx<6?3.5:4.4),ff[j],rx<6?10.8:rx<8?12.4:13.9,reference?col:'#fff',700)
  append(g,'rect',{x:x-kw*(dark?.294:.46),y:dark?1:H*.59,width:kw*(dark?.588:.92),height:H*(dark?.56:.39),fill:'transparent'})
 })
 if(!reference&&Ear.isOpen())Ear.attach(card,b,{W,H,all,kw,center,black})
}
function toneLine(row,model,before,card){
 const notes=before?model.ref:model.cur
 const cap=el('div','figcap'),tag=el('span','capname'),list=el('span','knotes'),form=el('span','formula')
 tag.textContent=before?'原位':'演奏'
 if(!before)cap.classList.add('mapped')
 if(notes.length>4||notes.length===4&&notes.some(t=>t.alt))cap.classList.add('extended')
 if(notes.length>5)cap.classList.add('dense')
 form.textContent=signature(notes)
 form.title='从本排最低音算起的半音距离'
 const caption=d3.select(list)
 notes.forEach((t,k)=>{
   const n=bindTone(caption.append('span'),t,card,(leftNote(model,t,before)?'左手 ':'右手 ')+(before?'原位':'键位 '+(k+1))+' · '+t.full)
   n.style('color',ROLES[t.role].color)
   if(!before)n.append('i').text(k+1)
   n.node().append(t.name)
   n.append('sub').text(t.oct)
 })
 cap.append(tag,list,form);row.append(cap)
 const slot=el('div','board');row.append(slot)
 board(card,slot,model,before)
}
function staff(card,model,holder){
 const maxStep=Math.max(model.cur.at(-1).step,model.ref.at(-1).step)
 const lift=Math.max(0,(maxStep-(leftOnly?5:13))*4.6)
 const extra=model.split?32:0
 const w=Math.max(215,Math.round(holder.clientWidth||285)),h=166+lift+extra
 const b=diagram(holder,w,h,model.split?'双手分配，左侧原位与右侧演奏排列':leftOnly?'低音谱表显示左手和弦，原位与演奏排列':'高音谱表显示右手原位与演奏排列，低音谱表显示左手 '+model.low.full)
 const sp=leftOnly?9.15:8.3,base=74+lift,lo=(leftOnly?106:145)+lift+extra,refX=Math.max(86,Math.round(w*.342)),curX=Math.round(w*.765)
 const yNote=(t,lh=false)=>(lh?lo:base)+((lh?-10:2)-t.step)*sp/2
 const xi=w*.547
 const grid=b.append('g')
 const staves=leftOnly?[lo]:[base,lo],top=staves[0]-4*sp
 const lines=staves.flatMap(q=>d3.range(5).map(i=>q-i*sp))
 grid.selectAll('line').data(lines).enter().append('line').attr('x1',3).attr('x2',w-3).attr('y1',p=>p).attr('y2',p=>p).attr('stroke','#81939e').attr('stroke-width',.89)
 line(b,3,top,3,lo,ink,1.15)
 const finalBeat=(+card.dataset.i+1)%time.div===0
 const edge=line(b,w-3,top,w-3,lo,finalBeat?ink:'#9eacb5',finalBeat?1.3:.8)
 if(!finalBeat)edge.attr('stroke-dasharray','3 3')
 if(!leftOnly)symbolAt(b,'𝄞',5,base,4*sp/1000)
 symbolAt(b,'𝄢',5,lo,4*sp/1000)
 textAt(b,refX,15,'原位',12.5,softInk,550)
 textAt(b,curX,15,'演奏',12.5,bassColor,650)
 line(b,xi,27,xi,lo+(leftOnly?21:0),'#afbfc6',.95).attr('stroke-dasharray','3 4')
 for(const y of staves){
   for(let k=0;k<2;k++)textAt(b,leftOnly?39:36,y-sp*(3-2*k)+6,[time.beats,time.unit][k],leftOnly?19:17,ink,710).attr('font-family','Georgia,serif')
 }
 const currentQ=pattern==='block'?time.quarters:4
 const dir=(arr,lh)=>d3.mean(arr,t=>t.step)>=(lh?-6:6)?1:-1
 function lay(arr,reference,lh=false){
   const cx=reference?refX:curX,orient=lh&&!leftOnly&&!model.split?-1:dir(arr,lh),whole=reference||currentQ===4
   const dx=(whole?1.39:1.14)*sp
   let move=false,prior=-100
   const pos=arr.map(t=>{
    move=t.step-prior===1?!move:false;prior=t.step
    return {t,y:yNote(t,lh),offset:move?1:0}
   })
   if(orient===1&&pos.some(v=>v.offset)){
    let high=100;move=false
    for(const v of [...pos].reverse()){
     move=high-v.t.step===1?!move:false;high=v.t.step;v.offset=move?-1:0
    }
   }
   const shift=(d3.min(pos,q=>q.offset)+d3.max(pos,q=>q.offset))*dx/2
   const left=d3.min(pos,q=>q.offset)*dx+cx-shift
   let columns=[]
   for(const p of [...pos].reverse()){
    p.x=cx-shift+p.offset*dx
    if(p.t.alt!==0){
      let c=columns.findIndex(v=>p.y-v>sp*2.7)
      if(c<0)c=columns.length
      p.ax=left-(leftOnly?19:17)-c*10-(Math.abs(p.t.alt)>1?5:0)
      columns[c]=p.y
    }
   }
   return {pos,orient,whole,lh,reference,shift,cx,dx}
 }
 const pairs=model.split?
  [[lay(model.ref.slice(model.refCut),true),lay(model.cur.slice(model.cut),false)],
   [lay(model.ref.slice(0,model.refCut),true,true),lay(model.cur.slice(0,model.cut),false,true)]]:
  [[lay(model.ref,true,leftOnly),lay(model.cur,false,leftOnly)]]
 if(model.low)pairs.push([lay([bassNote({...model.ch,bass:''})],true,true),lay([model.low],false,true)])
 const connector=b.append('g')
 const refs=pairs.flatMap(z=>z[0].pos)
 for(const [,to] of pairs){
   to.pos.forEach(z=>{
    const a=refs.find(t=>t.t.role===z.t.role)
    if(!a)return
    const origin=pairs.find(pair=>pair[0].pos.includes(a))[0]
    const color=origin.lh&&model.low?bassColor:ROLES[a.t.role].color
    const sx=d3.max(origin.pos,p=>p.x)+10
    const x2=d3.min(to.pos,p=>p.ax!=null?p.ax:p.x-8)-3
    const ex=Math.max(sx+3,x2)
    const p=d3.path()
    p.moveTo(sx,a.y)
    p.bezierCurveTo(sx+(ex-sx)*.45,a.y,ex-(ex-sx)*.48,z.y,ex,z.y)

    const l=append(connector,'path',{d:p.toString(),fill:'none',stroke:color,'stroke-width':a.y===z.y?1.15:1.9,opacity:a.y===z.y?.37:.78})
    if(a.y===z.y)l.attr('stroke-dasharray','3.2 3.2')
    l.attr('data-role',a.t.role)
   })
 }
 function draw(v){
  const {pos,lh,orient,whole,reference,cx,shift,dx}=v
  const min=lh?-10:2,max=min+8
  const posY=step=>(lh?lo:base)+(min-step)*sp/2
  function ledger(step,ns){if(ns.length)line(b,d3.min(ns,q=>q.x)-sp,posY(step),d3.max(ns,q=>q.x)+sp,posY(step),ink,1.05)}
  for(let z=min-2;z>=d3.min(pos,q=>q.t.step);z-=2)ledger(z,pos.filter(p=>p.t.step<=z))
  for(let z=max+2;z<=d3.max(pos,q=>q.t.step);z+=2)ledger(z,pos.filter(p=>p.t.step>=z))
  if(!whole){
    const x=cx-shift-orient*dx*.48
    const upper=d3.min(pos,p=>p.y),lower=d3.max(pos,p=>p.y)
    const start=(orient>0?upper:lower),end=(orient>0?lower:upper)+orient*sp*3.2
    line(b,x,start,x,end,'#526975',1.17)
    if(currentQ<1){
      append(b,'path',{d:'M'+x+' '+end+'q10 '+(-orient*8)+' 5 '+(-orient*17)+'q2 '+(orient*7)+' -5 '+(orient*10)+'Z',fill:'#526975'})
    }
  }
  let dotYs=[]
  pos.forEach(({t,x,y,ax})=>{
    const col=lh&&model.low?bassColor:ROLES[t.role].color
    const g=bindTone(b.append('g'),t,card,t.full+(lh&&model.low?' · 左手':' · '+ROLES[t.role].label))
    if(ax!=null){
     const sym=accidental(t.alt)
     symbolAt(g,sym,ax+(sym==='♭'?1.6:0),y+sp*(sym==='♯'?.56:sym==='𝄪'?.46:.54),sp*(sym==='♯'?.00256:.00334),col)
    }
    const head=g.append('g').attr('transform','translate('+x+','+y+') rotate('+(whole?0:-18)+')')
    append(head,'ellipse',{rx:dx*.516,ry:sp*.5,fill:col})
    if(whole||currentQ>=2)append(head,'ellipse',{rx:dx*(reference?.346:.21),ry:sp*(reference?.333:.395),fill:'#fff',transform:whole?'rotate(-20)':'rotate(64)'})
    if(!reference&&(currentQ===3||currentQ===1.5)){
     let cy=y-(t.step%2===0?sp/2:0)
     while(dotYs.some(z=>Math.abs(cy-z)<4))cy+=sp
     dotYs.push(cy);append(g,'circle',{cx:d3.max(pos,q=>q.x)+dx*.5+4.5,cy,r:1.54,fill:col})
    }
  })
 }
 for(const pair of pairs)pair.forEach(draw)
 // Spread the finger labels vertically so seconds and thirds remain readable.
 for(const [,act] of model.split?pairs:[pairs[0]]){
 const ordered=act.pos.slice().reverse(),pad=(ordered.length-1)*7.1
 const centerY=Math.max((act.lh&&model.split?lo-54:28)+pad,Math.min((act.lh?lo+17:base+27)-pad,(ordered[0].y+ordered.at(-1).y)/2))
 const fx=w-14,x0=d3.max(act.pos,q=>q.x)+14
 ordered.forEach((p,i)=>{
   const col=ROLES[p.t.role].color,cy=centerY-pad+14.2*i,digit=model.cf[model.cur.indexOf(p.t)]
   const mark=bindTone(b.append('g'),p.t,card,p.t.full+' · '+(act.lh?'左手':'右手')+' '+digit+' 指')
   if(x0<fx-7)line(mark,x0,p.y,fx-7,cy,col,.9).attr('opacity',.64)
   append(mark,'circle',{cx:fx,cy,r:6.7,fill:'white'})
   textAt(mark,fx,cy+4.45,digit,13.4,col,700)
 })
 }
 if(model.split)textAt(b,w/2,h-3,fingerText(model),12.8,bassColor,620)
 else if(model.low)textAt(b,w/2,h-3,'左手  '+model.low.full+'  ·  '+model.lf+' 指',12.6,bassColor,620)
 else{
   const moved=model.cur.filter(n=>model.ref.some(q=>q.role===n.role&&q.midi!==n.midi))
   const note=model.span>12?'随分解移动手位':model.inv<0?'指定低音  '+model.cur[0].full:moved.length?moved.map(n=>n.name).join('、')+' 升高八度':'保持原位'
   textAt(b,w/2,h-6,'左手  ·  '+note,13.3,bassColor,620)
 }
}

function readingLine(a){
 return a.label+'　最低音 '+a.low.full+' · '+a.inversion+'　'+a.before+' → '+a.after
}
function harmonyBox(a,m){
 const box=el('details','harmonyBox')
 const summary=el('summary','',{'title':'展开查看实际音程、分解顺序和指法'})
 const row=el('span','bassRow')
 const bass=el('span'),pitch=el('b'),inv=el('span','bassInv')
 pitch.textContent=a.low.full
 pitch.style.color=ROLES[a.index<0?4:m.ref[a.index].role].color
 bass.append('最低音 ',pitch)
 inv.textContent=a.index<0?a.inversion:'整体'+a.inversion
 row.append(bass,inv)
 row.insertAdjacentHTML('beforeend',ico('down'))
 const formulas=el('span','bassFormulas')
 const add=(label,value,kind)=>{
   const item=el('span',kind),number=el('b')
   number.textContent=value
   item.append(label+' ',number);formulas.append(item)
 }
 if(a.before.length+a.after.length>17)formulas.classList.add('stacked')
 add('原位',a.before,'rootFormula')
 const arrow=el('span','bassArrow',{'aria-hidden':'true'});arrow.textContent='→';formulas.append(arrow)
 add(a.index<0?'含低音':'整体',a.after,'invFormula')
 if(a.right)add('右手',a.right,'handFormula')
 summary.append(row,formulas)
 const more=el('div','harmonyFacts')
 const line=(label,value)=>{
   const dt=el('span'),dd=el('b')
   dt.textContent=label;dd.textContent=value;more.append(dt,dd)
 }
 line('基础和弦',a.base+'　'+m.ref.map(n=>n.name).join(' '))
 if(a.index>=0)line('转位音序',a.form.map(t=>t.name).join(' '))
 line('实际音高',a.notes.map(n=>n.full).join(' '))
 line('实际半音',a.actual)
 if(pattern!=='block'){
   line('演奏顺序',a.sequence)
   line('建议指法',a.digits)
 }else line('建议指法',m.low?'左手 '+m.lf+' / 右手 '+m.cf.split('').join(' '):fingerText(m))
 const desc=el('p')
 desc.textContent=(a.missing.length?'本组未弹 '+a.missing.map(t=>t.name).join('、')+'，名称按所选和弦标注。':'')+
   (a.index<0?'低音不属于基础和弦，含低音一栏按实际音高计算。':'整体公式按标准叠置转位计算，每种和弦音只取一次。实际半音保留八度和重复音。')+
   (m.low?'右手公式只看右手排列。':'')
 more.append(desc)
 box.append(summary,more)
 return box
}

function render(){
 const grid=$('#cards')
 const models=seq.map(ch=>viewChord(ch))
 boardRange=sharedRange(models)
 if(models.some(m=>m.low)&&(pattern!=='block'||Ear.isOpen())){
  boardRange[0]=Math.min(boardRange[0],...models.filter(m=>m.low).map(m=>m.low.midi))
  if(isDark(boardRange[0]))boardRange[0]--
  const upper=Math.max(...models.flatMap(m=>m.cur.concat(m.ref).map(t=>t.midi)))
  boardRange[1]=Math.max(72,upper)
  if(isDark(boardRange[1]))boardRange[1]++
 }
 setupArrange()
 patternInfo(models)
 $('#solo').setAttribute('aria-pressed',String(leftOnly));$('#duo').setAttribute('aria-pressed',String(!leftOnly))
 grid.replaceChildren()
 const clearAll=seq.every((v,i)=>known.has(i))
 $('#learn').setAttribute('aria-pressed',String(!quiz));$('#test').setAttribute('aria-pressed',String(quiz))
 for(const id of ['home','smooth'])$('#'+id).hidden=quiz
 for(const id of ['shuffle','reveal'])$('#'+id).hidden=!quiz
 $('#reveal').textContent=clearAll?'重新遮住':'全部揭晓'
 const list=$('#sequence');list.replaceChildren()
 seq.forEach((ch,i)=>{
    if(i&&i%time.div===0)list.append(el('span','barTick'))
    const m=models[i],analysis=scoreReading(m)
    const concealed=quiz&&!known.has(i)
    const display=concealed?m.label:analysis.label
    m.displayLabel=display
    const token=el('button','seqsymbol',{title:'试听第 '+(i+1)+' 组 '+display,'aria-label':'试听第 '+(i+1)+' 组 '+display})
    token.textContent=display;token.onclick=()=>single(i);list.append(token)
    const card=el('article','card',{'data-i':i,'aria-label':'第 '+(i+1)+' 组 '+display})
    grid.append(card)
    const title=el('div','titleline'),nm=el('button',display.length>5?'name long':'name',{'aria-label':'更换第 '+(i+1)+' 组和弦 '+display,title:'编辑和弦 '+m.label+' 或指定低音'})
    nm.append(display);nm.insertAdjacentHTML('beforeend',ico('down'));nm.onclick=()=>editOne(i)
    const knobs=el('div','knobs'),pick=el('label','drop'),switcher=el('select','',{'aria-label':'第 '+(i+1)+' 组'+(m.split?'双手':handName())+'排列'})
    for(let j=0;j<m.ref.length;j++)switcher.add(opt(KEYNAMES[j],j))
    if(m.inv<0)switcher.add(opt('指定低音',-1))
    switcher.value=m.inv
    switcher.disabled=m.fixed
    if(m.fixed)pick.title='左手按斜线后的低音排列，点和弦名更换低音'
    switcher.onchange=()=>{
     stopPlayer();ch.inv=Number(switcher.value);known.delete(i);steps[i]=0;render();save();if(Ear.isOpen())Ear.choose(i,0)
     $('#cards').children[i].querySelector('select').focus({preventScroll:true})
     if(!quiz&&!Ear.isOpen())single(i)
    }
    const speaker=el('button','speaker',{title:'试听此和弦','aria-label':'试听 '+display})
    speaker.innerHTML=ico('sound');speaker.onclick=()=>single(i)
    pick.append(switcher);knobs.append(pick,speaker);title.append(nm,knobs);card.append(title)
    const layoutBtn=el('button','layoutBtn',{'aria-label':'第 '+(i+1)+' 组自选排列',title:'点选本组的具体键位'})
    const kind=el('span'),size=el('span')
    kind.textContent=shapeName(m)
    size.textContent=(m.split?'双手 ':'')+m.cur.length+' 键'+(m.extended?' · 补音':'')
    layoutBtn.append(kind,size);layoutBtn.insertAdjacentHTML('beforeend',ico('edit'));layoutBtn.onclick=()=>slotEditor(i)
    if(!concealed)card.append(harmonyBox(analysis,m))
    card.append(layoutBtn)
    const timeline=el('div','meterline'),bar=el('span'),rail=el('div','rail')
    const offset=i%time.div*time.span
    if(time.beats>8)rail.classList.add('manyBeats')
    bar.textContent='第 '+(1+Math.floor(i/time.div))+' 小节'
    d3.select(rail).selectAll('span').data(d3.range(time.beats)).enter().append('span')
      .attr('class',p=>'tick'+(p>=offset&&p<offset+time.span?'':' out')).text(j=>j+1)
    timeline.append(bar,rail);card.append(timeline)
    const body=el('div','answer');card.append(body)
    if(quiz&&!known.has(i)){
      const cover=el('div','quizz'),b=el('b'),p=el('p'),reveal=el('button','primary')
      b.textContent=m.label;p.textContent=(m.split?'双手':handName())+' · '+(KEYNAMES[m.inv]||'指定低音');reveal.textContent='核对手位'
      cover.append(b,p)
      const hiddenBoard=el('div','current board blind')
      cover.append(hiddenBoard);body.append(cover)
      board(card,hiddenBoard,m,false,true)
      cover.append(reveal)
      reveal.onclick=()=>{stopPlayer();known.add(i);render();if(!Ear.isOpen())single(i)}
      body.append(cover)
    }else{
      const slot=el('div','staff'),r=el('div','pair ref'),k=el('div','pair current')
      body.append(slot,r,k);if(pattern==='block')staff(card,m,slot);else patternStaff(card,m,slot,i);toneLine(r,m,true,card);toneLine(k,m,false,card)
      if(quiz){
        const back=el('button','back');back.textContent='隐藏答案';back.onclick=()=>{stopPlayer();known.delete(i);render()};body.append(back)
      }
    }
    if(pattern!=='block')markStep(i,steps[i]||0)
 })
 // Keep the first score line aligned when one of the interval formulas wraps.
 const lines=new Map()
 for(const summary of grid.querySelectorAll('.harmonyBox summary')){
   const y=summary.closest('.card').offsetTop
   if(!lines.has(y))lines.set(y,[])
   lines.get(y).push([summary,summary.getBoundingClientRect().height])
 }
 for(const row of lines.values()){
   const tallest=Math.ceil(Math.max(...row.map(item=>item[1])))
   for(const [element] of row)element.style.minHeight=tallest+'px'
 }
 Ear.refresh(models)
 const count=Math.ceil(seq.length/time.div),note=el('span','infoNum')
 note.textContent=seq.length+' 组 · '+count+' 小节'+(seq.length%time.div?'（末小节补休止）':'')
 list.append(note)
 const tags=$('#colorkey');tags.replaceChildren()
 const visible=new Set(models.flatMap(m=>m.cur.map(t=>t.role)))
 ROLES.forEach(({label,color},i)=>{
   if(!visible.has(i))return
   const t=el('span','tagkey'),dot=el('i')
   dot.style.background=color
   t.append(dot,label);tags.append(t)
 })
 $('#hint').innerHTML=quiz?'<strong>先弹再看</strong>照和弦名与'+handName()+'排列弹一遍，再核对手位。':(leftOnly?'<strong>仅左手</strong>低音谱表左侧为原位参考，右侧是要弹的完整和弦。5 指是小指，1 指是拇指。':'<strong>读谱提示</strong>虚线左侧仅作原位参考，右侧按拍演奏。点击彩色音符或指号可单独听音。')
 if(pattern==='custom'&&!quiz)$('#hint').textContent='上方数字代表键位，下方数字代表指法。点谱上的任意一列，查看对应琴键。双手分奏时以高低音谱表区分左右手。'
 else if(pattern!=='block'&&!quiz)$('#hint').textContent='谱上从左到右按拍弹奏。音名后的括号是指法，带 & 的拍位在后半拍。绿色边框标出这一拍要弹的键。'
 $('#preset').value=selected
}
function touch(id){
 const field=$('#'+id)
 field.setAttribute('aria-pressed',String(field.getAttribute('aria-pressed')!=='true'))
}
const enabled=id=>$('#'+id).getAttribute('aria-pressed')==='true'
let audioCtx=null,master=null,bank=null,player=null,lastSingle=null,repeatTimer=null
function channel(){
 if(!audioCtx){
   const Context=window.AudioContext||window.webkitAudioContext
   if(!Context)throw Error('请用支持音频的浏览器打开')
   audioCtx=new Context()
   master=audioCtx.createGain();master.gain.value=.58
   const comp=audioCtx.createDynamicsCompressor()
   comp.threshold.value=-13;comp.ratio.value=3.8
   master.connect(comp);comp.connect(audioCtx.destination)
   bank=audioCtx.createPeriodicWave(new Float32Array(10),new Float32Array([0,1,.48,.21,.11,.067,.032,.013,.005,.002]))
 }
 if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>say('声音尚未开启，请允许播放声音。'))
 const bus=audioCtx.createGain();bus.connect(master);return bus
}
function quiet(bus){
 if(!bus||!audioCtx)return
 bus.gain.setTargetAtTime(.00001,audioCtx.currentTime,.012)
 setTimeout(()=>{try{bus.disconnect()}catch{}},135)
}
function tone(bus,m,at,dur,amp){
 const ctx=audioCtx,base=440*Math.pow(2,(m-69)/12)
 const cutoff=Math.min(4.7,dur)
 for(const [j,detune] of [[0,0],[1,1.7]]){
   const o=ctx.createOscillator(),v=ctx.createGain()
   o.frequency.value=base;o.detune.value=detune
   if(!j)o.setPeriodicWave(bank)
   const peak=amp*(j?.315:.86)
   v.gain.setValueAtTime(.00001,at)
   v.gain.linearRampToValueAtTime(peak,at+.008)
   v.gain.exponentialRampToValueAtTime(peak*.48,at+Math.min(.16,cutoff*.4))
   v.gain.exponentialRampToValueAtTime(peak*.41*Math.exp(-cutoff*1.1),at+cutoff)
   v.gain.exponentialRampToValueAtTime(.00001,at+cutoff+.16)
   o.connect(v);v.connect(bus);o.start(at);o.stop(at+cutoff+.19)
 }
}
function hit(bus,model,t,d){
 if(model.low)tone(bus,model.low.midi,t,d,.205)
 model.cur.forEach((p,k)=>tone(bus,p.midi,t+.002*k,d,(k===model.cur.length-1?.245:.211)))
}
function tick(bus,t,accent){
 const o=audioCtx.createOscillator(),v=audioCtx.createGain()
 o.frequency.value=accent?1520:1020
 v.gain.setValueAtTime(.058,t);v.gain.exponentialRampToValueAtTime(.00001,t+.066)
 o.connect(v);v.connect(bus);o.start(t);o.stop(t+.075)
}
function sound(keys,duration){
 Ear.hush(duration+.32)
 try{quiet(lastSingle);lastSingle=channel();const t=audioCtx.currentTime+.01;keys.forEach(m=>tone(lastSingle,m,t,duration,.34))}catch(e){say(e.message)}
}
function single(i){
 stopPlayer()
 if(pattern!=='block'){play(i);return}
 Ear.hush(2.15)
 try{
  lastSingle=channel()
  hit(lastSingle,viewChord(seq[i]),audioCtx.currentTime+.012,1.8)
  const speaker=$('#cards').children[i].querySelector('.speaker')
  speaker.classList.add('hot');setTimeout(()=>speaker.classList.remove('hot'),700)
 }catch(e){say(e.message)}
}
function light(i,beat){
 const cards=$('#cards').children,seqBtns=document.querySelectorAll('.seqsymbol')
 for(let n=0;n<cards.length;n++){
   const card=cards[n]
   card.classList.toggle('playing',n===i)
   seqBtns[n].classList.toggle('active',n===i)
   card.querySelectorAll('.tick').forEach((k,j)=>k.classList.toggle('live',j===beat&&n===i))
 }
}
function stopPlayer(){
 if(lastSingle){quiet(lastSingle);lastSingle=null}
 if(player){
   clearInterval(player.clock);quiet(player.bus);player=null;light(-1,-1)
   $('#play').innerHTML=ico('play')+'连奏'
   if(pattern!=='block')seq.forEach((ch,i)=>markStep(i,steps[i]||0))
   Ear.hush(.4)
 }
}
function play(one=null){
 if(player){stopPlayer();return}
 stopPlayer()
 let bus
 try{bus=channel()}catch(e){say(e.message);return}
 Ear.hush(.22)
 $('#play').innerHTML=ico('stop')+'停止'
 const state={bus,when:audioCtx.currentTime+.06,at:0,events:[],done:false}
 player=state
 const split=pattern!=='block',sub=pattern==='custom'?rhythm.sub:FIGURES[pattern][2]===8?2:1,len=time.span*sub
 const total=one!==null?len:Math.ceil(seq.length/time.div)*time.beats*sub
 const models=seq.map(ch=>viewChord(ch)),lists=models.map(m=>phrase(m))
 function schedule(){
   if(player!==state)return
   const now=audioCtx.currentTime
   while(!state.done&&state.when<now+.13){
    if(state.at===total){
     if(one!==null||!enabled('loop')){state.done=true;break}
     state.at=0
    }
    const i=one!==null?one:Math.floor(state.at/len),j=state.at%len
    const k=Math.floor(state.at/sub)%time.beats
    const span=60/getTempo()*4/time.unit/sub
    if(state.when>=now-.1){
     if(i<models.length){
      if(!split&&j===0)hit(bus,models[i],state.when,span*len*.97)
      if(split)lists[i][j].tones.forEach((t,v)=>tone(bus,t.midi,state.when+.002*v,span*.82,t===models[i].low?.2:.24))
     }
     if(enabled('met')&&state.at%sub===0)tick(bus,state.when,k===0||(time.unit===8&&time.beats%3===0&&k%3===0))
     state.events.push({i,k,j,at:state.when})
    }
    state.when+=span;state.at++
   }
   while(state.events.length&&state.events[0].at<=now+.005){
    const e=state.events.shift();light(e.i,e.k)
    if(split&&e.i<seq.length){
     if(state.prev!==undefined&&state.prev!==e.i)markStep(state.prev,steps[state.prev]||0)
     markStep(e.i,e.j);state.prev=e.i
    }
    if(e.i<seq.length&&e.j===0){
     const current=$('#cards').children[e.i],bounds=current.getBoundingClientRect()
     if((bounds.bottom>innerHeight+20||bounds.top<0)&&bounds.height<innerHeight)current.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
    }
   }
   if(state.done&&now>=state.when)stopPlayer()
 }
 state.clock=setInterval(schedule,20);schedule()
}
const panel=$('#panel'),inside=$('#inside')
function dialog(title){
 stopPlayer();$('#dTitle').textContent=title;inside.replaceChildren()
 if(!panel.open)panel.showModal()
}
function actions(label,cb){
 const row=el('div','endtools'),button=el('button','primary'),cancel=el('button','soft')
 button.textContent=label;button.onclick=cb;cancel.textContent='取消';cancel.onclick=()=>panel.close();row.append(cancel,button);inside.append(row)
}
function picker(container,title,items,val){
 const label=el('label','field'),outer=el('span','drop'),s=el('select')
 items.forEach(([a,b])=>s.add(opt(b,a)))
 s.value=String(val);outer.append(s);label.append(title,outer);container.append(label)
 return s
}
function editOne(i){
 dialog('编辑第 '+(i+1)+' 组')
 const ch=seq[i],rows=el('div','groupfields'),second=el('div','groupfields'),proof=el('div','proof')
 inside.append(rows,second,proof)
 const ns=ROOTS.map(k=>[k,k])
 const root=picker(rows,'根音',ns,ch.root)
 const q=picker(rows,'和弦类型',ORDER.map(s=>[s,(s?s+' · ':'')+QUAL[s][0]]),ch.q)
 const low=picker(second,leftOnly?'指定低音':'左手低音',[['',leftOnly?'按转位排列':'跟随根音'],...ns],ch.bass)
 const inv=picker(second,'转位',KEYNAMES.map((s,i)=>[i,s]),ch.inv)
 const entry=()=>({shape:root.value===ch.root&&q.value===ch.q&&low.value===ch.bass?ch.shape:undefined,root:root.value,q:q.value,bass:low.value,inv:Math.max(0,Number(inv.value)),shift:root.value===ch.root?ch.shift:0})
 function describe(){
   const old=Number(inv.value)
   const n=rootSet(entry()).length
   inv.replaceChildren(...KEYNAMES.slice(0,n).map((name,k)=>opt(name,k)))
   inv.value=old>=0&&old<n?old:0
   const m=viewChord(entry())
   inv.disabled=m.fixed
   if(m.fixed){
    if(m.inv<0)inv.add(opt('指定低音',-1))
    inv.value=m.inv
   }
   proof.replaceChildren()
   const caption=el('strong')
   caption.textContent=m.label+'　'+m.ref.map(t=>t.name).join(' · ')
   proof.append(caption,el('br'),readingLine(scoreReading(m)),el('br'),(m.low?'左手 '+m.low.full+'　右手 ':m.split?'双手 ':'左手 ')+m.cur.map(t=>t.full).join('  '),el('br'),fingerText(m))
   if(m.fixed)proof.append(el('br'),'斜线后的音固定在最低声部。')
 }
 ;[root,q,low,inv].forEach(s=>s.onchange=describe)
 describe()
 actions('应用',()=>{seq[i]=entry();selected='custom';panel.close();known.delete(i);drawSave();if(!quiz&&!Ear.isOpen())single(i)})
 root.focus()
}
function editSeq(){
 dialog('编排和弦进行')
 const p=el('p');p.textContent='输入 4 到 16 个和弦，用空格或小节线隔开。按输入顺序，每行显示四组。'
 const input=el('textarea','',{'aria-label':'和弦进行',spellcheck:'false',rows:3})
 input.value=seq.map(symbol).join('  ')
 const quick=el('div','inlineitems'),error=el('div','error',{'role':'alert'}),tip=el('p')
 for(const [name,fn] of [['重复一遍',s=>s+'  '+s],['清空输入',()=>'']]){
  const bt=el('button','soft');bt.textContent=name;bt.onclick=()=>{input.value=fn(input.value.trim());input.focus()};quick.append(bt)
 }
 const expand=el('div','inlineitems')
 for(const [suffix,name] of [['','属系列'],['maj','大系列'],['m','小系列']]){
   const bt=el('button','soft')
   bt.textContent='扩展 · '+name
   bt.title='以输入框的第一个根音生成三和弦到十三和弦'
   bt.onclick=()=>{
    try{
      const r=parseToken(input.value.trim().split(/[\s,，、|｜→—;；]+/u)[0]).root
      input.value=[r+(suffix==='m'?'m':''),...[7,9,11,13].map(k=>r+suffix+k)].join('  ')
      error.textContent='';input.focus()
    }catch{error.textContent='请先输入一个根音，例如 C、F# 或 Bb。';input.focus()}
   }
   expand.append(bt)
 }
 const explain=el('p')
 explain.textContent='用第一个根音生成 3 至 7 音的和弦。'
 tip.textContent='这里保留输入的和弦名，卡片按实际最低音自动标注。例 C7  C9  C11  C13 或 Cmaj7  Cm9  Fmaj11  G13。支持 #、b、斜线低音、C^9 与 C¹³。'
 inside.append(p,input,quick,error,explain,expand,tip)
 actions('应用编排',()=>{
   try{
    const edited=parseProgression(input.value)
    const next=edited.map((ch,i)=>seq[i]&&symbol(seq[i])===symbol(ch)?seq[i]:ch)
    seq=next;known.clear();selected='custom';panel.close()
    drawSave()
   }catch(e){error.textContent=e.message;input.focus()}
 })
 input.focus();input.select()
}
function instructions(){
 dialog('使用说明')
 inside.innerHTML='<h3>从最低音读懂斜杠和弦</h3><p>卡片标题和上方进行按每组实际用到的最低音命名。仅左手弹 E3、G3、C4 时显示 C/E，半音公式从 047 变为 038。左手另弹更低的 C，整体仍是 C。C/D 的 D 属于和弦外低音。试试「C · 转位与外加低音」预设。</p><p>点卡片的最低音一行，查看实际音高、音程和指法。原位与整体的公式按标准叠置对照，右手公式按键位排列计算。自定分解按全组取最低音，不会随每个单音改名。只弹部分音时保留原和弦类型。编排和转位仍可独立修改。听辨练习中，弹齐和弦各音后可核对实弹名称，答题仍要求八度正确。</p><h3>先选和弦，再选排列</h3><p>点和弦名切换根音与类型。试试「三至七音 · C 到 C13」预设，或在编排中输入任意根音后点扩展按钮。C^7 和 C⁷ 都按属七 C7 读取，大七请写 Cmaj7。标准叠置保留原来的三度关系，C13 是 C、E、G、B♭、D、F、A。Cmaj13 用 B，Cm13 用 E♭ 和 B♭。选择密集排列可将和弦音收进一个八度。双手演奏五音及以上的扩展和弦时会自动分手。</p><p>选仅左手、开放排列，原位 C 会展开成 C3、G3、C4、E4。转位会更换起始音。点每组排列名可以单独选音，切换全局排列可统一各组。</p><h3>自己编分解顺序</h3><p>输入 123432，点应用或按回车。键位由低到高编号，指法用 1 到 5 表示，1 为拇指。最多可用 8 个键位，支持 1 至 16 次触键，方括号中的音同弹。键位不足时会用和弦内的音补足高八度。只输入 1234 时不会触发第 5、6、7 键。双手普通三和弦和七和弦另加左手低音。</p><p>六个单音可选每拍三音的 2/4 拍、3/4 拍、6/8 拍或 4/4 拍两轮三连音。半音距离从本排最低音算起。大跨度或多音和弦的指法供分解时参考，整组可滚奏，听辨可改为逐音检查。</p><h3>分解伴奏</h3><p>选「仅左手」和「圆舞曲」。第 1 拍用小指弹 C3，第 2、3 拍各把 E3、G3 同时按下。第一拍稍重，后两拍轻弹，第三拍要重新触键。双手时，左手负责第一拍低音，右手弹两次和弦。转位时先弹当前手位的最低音。</p><p>固定伴奏型会设置拍号和每小节一组和弦。选柱式和弦即可自由调整。阿尔贝蒂低音按低、高、中、高循环。点谱面可以单练一拍，点喇叭试听整组。</p><h3>听辨练习</h3><p>开启麦克风后，弹演奏键盘所示的音，双手模式也要弹谱上的低音。按实际八度核对。绿色勾代表匹配，红叉代表多弹。识别范围为 C2 到 C7。环境声、延音和八度泛音会影响判断。需要时改用逐音检查，每弹一个音就松键。</p><p>答对后继续需要松键，圆舞曲第 2、3 拍即使相同也要弹两次。停用自动继续可反复练同一拍。点屏幕试弹可直接在下排琴键选音、取消选音。关闭听辨或离开页面会停止收音。</p><h3>选择演奏方式</h3><p>双手模式按上下谱表分工。仅左手模式把和弦移低一个八度，按低音谱号读谱，试听只播放这一只手。两种模式都用 1 指代表拇指、5 指代表小指。</p><p>仅左手弹 G/B 时，B 必须在最下方。斜线低音会固定排列，和弦外的低音会另加一个音。手够不到时可从低到高滚奏。点和弦名可去掉指定低音。</p><h3>双手弹奏</h3><p>点和弦名换根音、类型和左手低音。三、四音和弦的转位只调整右手。五音及以上的扩展和弦会重新分配两手。比如 G 用 B、D、G，左手弹 G，整体仍是 G。改成 G/B，最低音才是 B。</p><h3>读懂两种排列</h3><p>谱上虚线左边的空心音只作参照，不占拍。右边才是演奏的时值。双手时上谱表看右手，下谱表看左手。彩色曲线标出同一声部的音高变化，水平虚线表示键位不动。升降号按每组分别标注。</p><p>两排琴键共用同一音域。彩色数字是建议指法，C4 是中央 C。键盘上方的 047、038 等表示从该排最低音起算的半音距离。按自己的手型调整指法。</p><h3>把和弦连起来</h3><p>“编排”可一次输入多组。先定好第一个和弦，再点“就近转位”减少后续换和弦时的跳动。选择每小节的组数，拍格会标出每组从哪一拍开始。每组共用同一拍号。6/8 按六个八分音符显示，BPM 始终按四分音符计。</p><h3>练记忆</h3><p>先用 60 BPM、每小节一组，弹熟后改成每小节两组。在自测里先弹再揭晓。点击换顺序会改变当前编排。此浏览器会在允许时记住最近一次编排。</p>'
}
function drawSave(){steps=[];syncDiv(Number($('#division').value));render();save()}
function changeMode(v){stopPlayer();quiz=v;known.clear();render()}
function changeHand(left){
 if(left===leftOnly)return
 stopPlayer();leftOnly=left;known.clear();render();save()
}
$('#duo').onclick=()=>changeHand(false);$('#solo').onclick=()=>changeHand(true)
$('#learn').onclick=()=>changeMode(false);$('#test').onclick=()=>changeMode(true)
$('#edit').onclick=editSeq;$('#help').onclick=instructions;$('#closeD').onclick=()=>panel.close()
$('#print').onclick=()=>{stopPlayer();window.print()}
$('#play').onclick=()=>play();$('#loop').onclick=()=>touch('loop');$('#met').onclick=()=>touch('met')
$('#home').onclick=()=>{stopPlayer();seq=seq.map(z=>({...z,inv:0,shift:0}));drawSave();if(leftOnly&&seq.some(ch=>ch.bass))say('带斜线的和弦保留指定低音')}
$('#smooth').onclick=()=>{stopPlayer();seq=closest(seq);drawSave();say('保留第一组，后续和弦改用就近排列')}
$('#reveal').onclick=()=>{stopPlayer();known=known.size===seq.length?new Set():new Set(seq.map((_,i)=>i));render()}
$('#shuffle').onclick=()=>{stopPlayer();const first=seq[0];d3.shuffle(seq);if(seq[0]===first)seq.push(seq.shift());known.clear();selected='custom';drawSave()}
$('#preset').onchange=e=>{
 stopPlayer()
 if(e.target.value==='custom'){$('#preset').value=selected;editSeq();return}
 selected=Number(e.target.value);seq=preset(selected);known.clear();drawSave()
}
$('#meter').onchange=$('#division').onchange=()=>{stopPlayer();drawSave()}
$('#bpm').onchange=()=>{$('#bpm').value=getTempo();save()}
for(const b of document.querySelectorAll('[data-delta]'))b.onclick=()=>{$('#bpm').value=Math.min(180,Math.max(35,getTempo()+Number(b.dataset.delta)));save()}
document.addEventListener('keydown',e=>{
 if(e.code==='Space'&&!e.repeat&&!panel.open&&!/BUTTON|TEXTAREA|INPUT|SELECT|SUMMARY/.test(e.target.tagName)){e.preventDefault();play()}
 if(e.key==='Escape')stopPlayer()
})
window.addEventListener('pagehide',stopPlayer)
let lastW=innerWidth,resizeTimer
window.addEventListener('resize',()=>{if(Math.abs(innerWidth-lastW)<2)return;lastW=innerWidth;clearTimeout(resizeTimer);resizeTimer=setTimeout(render,135)})
window.addEventListener('beforeprint',()=>{stopPlayer();render()})
window.addEventListener('afterprint',render)
Ear.init();loadUI();render()
