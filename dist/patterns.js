'use strict'
const FIGURES={
 block:['柱式和弦','',1,'整组同时弹'],
 waltz:['圆舞曲','3/4',3,'低音 · 合奏 · 合奏'],
 rise:['逐音上行','3/4',3,'低 · 中 · 高'],
 bounce:['低音与和弦交替','4/4',4,'低音 · 合奏 · 低音 · 合奏'],
 broken:['上下分解','4/4',4,'低 · 中 · 高 · 中'],
 alberti:['阿尔贝蒂低音','4/4',8,'低 · 高 · 中 · 高，重复一次'],
 ripple:['八分音符分解','4/4',8,'低 · 中 · 高 · 中，重复一次'],
 swing:['六八拍分解','6/8',6,'低 · 中 · 高，重复一次']
}
let pattern='block',steps=[],usualMeter='4/4',usualDiv=1
// Custom input uses physical key slots, independent of the chord spelling.
// Brackets are a single attack. A pattern occupies one complete measure.
function readOrder(text){
 const src=String(text).normalize('NFKC').replace(/[\s,、|·\-]/g,'')
 if(!src)throw Error('请输入键位顺序，例如 123432。')
 const tokens=src.match(/\[[1-8]{2,8}\]|[1-8]/g)||[]
 if(tokens.join('')!==src)throw Error('键位用 1 到 8 表示。一起弹用方括号，例如 1[23][23]。')
 if(tokens.length>16)throw Error('每小节最多 16 次触键，方括号中的和音算一次。')
 const events=tokens.map(s=>{
  const v=[...s.replace(/[\[\]]/g,'')].map(Number)
  if(new Set(v).size!==v.length)throw Error('同一次触键中不能重复同一个键位。')
  return v.sort((a,b)=>a-b)
 })
 return {src,events,size:events.length,max:Math.max(...events.flat())}
}
function rhythmsFor(n){
 const options=[]
 const add=(id,meter,sub,title,repeat=1)=>options.push({id,meter,sub,title:meter+' · '+title,repeat,events:n*repeat})
 if(n===6)add('triplet','2/4',3,'三连音')
 if(n===12)add('triplet','4/4',3,'三连音')
 if(n<=4)add('quarter',n+'/4',1,'四分音符')
 if(n%2===0)add('pairs',n/2+'/4',2,'八分音符')
 if(n%3===0&&n!==6&&n!==12)add('triplet',n/3+'/4',3,'三连音')
 if(n===6)add('twice','4/4',3,'三连音 × 2 轮',2)
 if(n%2||n%3===0)add('eighth',n+'/8',1,'八分音符')
 return options
}
let customOrder=readOrder('123432'),rhythm=rhythmsFor(6)[0]
function customTiming(){
 const n=customOrder.size
 return {...rhythm,groups:rhythm.sub===3?3:rhythm.sub===2?2:n%3===0?3:2,
  short:rhythm.id!=='quarter',triplet:rhythm.sub===3}
}
function customPhrase(m){
 const seq=Array.from({length:rhythm.repeat},()=>customOrder.events).flat()
 return seq.map((slots,i)=>{
  const notes=slots.map(k=>m.cur[k-1])
  if(notes.some(t=>!t))throw Error('当前排列缺少第 '+Math.max(...slots)+' 个键位')
  const tones=m.low&&i===0?[m.low,...notes]:notes
  const beat=Math.floor(i/rhythm.sub)+1,sub=i%rhythm.sub
  const caption=rhythm.sub===3?'第 '+beat+' 拍 · '+(sub+1)+'/3':rhythm.sub===2&&sub?'第 '+beat+' 拍后半':'第 '+beat+' 拍'
  const digit=t=>t===m.low?String(m.lf):m.cf[m.cur.indexOf(t)]
  return {tones,slots,beat,caption,digit,label:slots.join('+')}
 })
}
function customConfig(text,id){
 const parsed=readOrder(text)
 const list=rhythmsFor(parsed.size)
 customOrder=parsed
 rhythm=list.find(x=>x.id===id)||list[0]
}
function setRhythmControls(){
 const sel=$('#rhythm');sel.replaceChildren()
 for(const r of rhythmsFor(customOrder.size))sel.add(opt(r.title,r.id))
 sel.value=rhythm.id
}
function applyOrder(text,id){
 let next
 try{
  next=readOrder(text)
 }catch(e){
  $('#orderError').hidden=false;$('#orderError').textContent=e.message
  $('#orderText').setAttribute('aria-invalid','true');$('#orderText').focus();return
 }
  stopPlayer()
  const sameLength=next.size===customOrder.size
  customConfig(text,id||(sameLength?rhythm.id:null))
  $('#orderText').value=customOrder.src
  $('#orderError').hidden=true
  $('#orderText').removeAttribute('aria-invalid')
  setPattern('custom')
}

function initArrange(){
 const layout=$('#voicing')
 $('#clearVoices').onclick=()=>{stopPlayer();for(const c of seq)delete c.shape;known.clear();drawSave()}
 for(const [k,v] of Object.entries(VOICINGS))layout.add(opt(v,k))
 layout.onchange=()=>{
  stopPlayer();voicing=layout.value
  for(const ch of seq)delete ch.shape
  known.clear();drawSave()
 }
 $('#orderForm').onsubmit=e=>{e.preventDefault();applyOrder($('#orderText').value)}
 $('#orderText').oninput=()=>{
  $('#orderError').hidden=true;$('#orderText').removeAttribute('aria-invalid')
  $('#applyOrder').classList.toggle('dirty',$('#orderText').value!==customOrder.src||pattern!=='custom')
 }
 $('#rhythm').onchange=e=>applyOrder(customOrder.src,e.target.value)
 $('#example').onclick=()=>{
  stopPlayer();leftOnly=true;voicing='open';quiz=false
  seq=seq.map(({root,q,bass})=>({root,q,bass,inv:0,shift:0}))
  applyOrder('123432','triplet')
 }
 $('#pattern').add(opt('自定顺序','custom'))
 $('#pattern').onchange=e=>{
  if(e.target.value==='custom'){
   applyOrder($('#orderText').value.trim()||customOrder.src)
   e.target.value=pattern
  }else{setPattern(e.target.value);$('#orderError').hidden=true}
 }
}
function setupArrange(){
 $('#voicing').value=voicing
 $('#rhythmBox').hidden=pattern!=='custom'
 $('#normalHint').hidden=pattern!=='block'
 $('#applyOrder').classList.toggle('dirty',pattern!=='custom'||$('#orderText').value!==customOrder.src)
 const locals=seq.some(c=>c.shape)
 $('#clearVoices').hidden=!locals
}
function slotEditor(i){
 dialog('第 '+(i+1)+' 组 · '+symbol(seq[i])+' 的排列')
 const ch=seq[i],base=compactChord(ch),n=base.cur.length
 const row=el('div','shapePresets'),help=el('p'),pool=el('div','shapePool'),caption=el('div','proof'),error=el('div','error',{'role':'alert'})
 help.textContent='保留最低音，点选其余键。每种和弦音至少保留一次，最多选八键。键位按从低到高编号。'
 inside.append(row,help,pool,caption,error)
 let shape=ch.shape||null
 const current=()=>arrangement({...base,ch:{...ch,shape}},voicing,0)
 let order=current().order.slice()
 for(const [key,label] of [[null,'跟随全局'],...Object.entries(VOICINGS)]){
  const b=el('button','soft');b.textContent=label;b.choice=key
  b.onclick=()=>{shape=key;order=current().order.slice();update()}
  row.append(b)
 }
 const span=2*n;pool.style.gridTemplateColumns='repeat('+n+',minmax(0,1fr))'
 const switches=[]
 for(let k=0;k<span;k++){
  const t=poolTone(base.cur,k)
  const b=el('button','voiceChoice');b.textContent=t.full;b.style.setProperty('--role',ROLES[t.role].color)
  b.disabled=k===0||t.midi-base.cur[0].midi>23
  b.onclick=()=>{
   order=order.includes(k)?order.filter(j=>j!==k):[...order,k].sort((x,y)=>x-y)
   shape=order.slice();update()
  }
  pool.append(b);switches.push(b)
 }
 function update(){
  for(const b of row.children)b.setAttribute('aria-pressed',String(b.choice===shape))
  switches.forEach((b,j)=>b.setAttribute('aria-pressed',String(order.includes(j))))
  caption.replaceChildren();error.textContent=''
  if(!validRecipe(order,n)){
   error.textContent=order.length>8?'最多选八键。':'请保留每种和弦音，或先补上它的高八度。'
   caption.textContent=order.map(j=>poolTone(base.cur,j).full).join('　')
   return
  }
  const m=arrangement({...base,ch:{...ch,shape}})
  const top=el('strong')
  top.textContent=m.cur.map((t,k)=>SLOT_LABELS[k]+' '+t.full).join('　')
  caption.append(top,el('br'),readingLine(scoreReading(m)),el('br'),'键位半音　'+signature(m.cur),el('br'),fingerText(m))
  if(m.extended)caption.append(el('br'),'当前顺序需要更多键位，已用和弦音补足。')
  if(m.span>12)caption.append(el('br'),'跨度超过八度，分解时请随手位移动。')
 }
 update()
 actions('应用排列',()=>{
  if(!validRecipe(order,n))return
  if(shape)ch.shape=shape;else delete ch.shape
  panel.close();known.delete(i);steps[i]=0;render();save()
  if(Ear.isOpen())Ear.choose(i,0)
 })
}

function fingerText(m){
 if(m.split)return '左手 '+m.cf.slice(0,m.cut).split('').join(' ')+'   /   右手 '+m.cf.slice(m.cut).split('').join(' ')
 return (m.left?'左手':'右手')+'指法　'+m.cf.split('').join(' ')
}
function phrase(m,kind=pattern){
 if(kind==='custom')return customPhrase(m)
 const a=m.cur,n=a.length,inner=a.slice(1,-1)
 const first=[a[0]],top=[a[n-1]],base=m.split?a.slice(0,m.cut):m.low?[m.low]:first,rest=m.split?a.slice(m.cut):m.low?a:a.slice(1)
 const full=m.low?[m.low,...a]:a
 let groups
 switch(kind){
  case 'waltz':groups=[base,rest,rest];break
  case 'bounce':groups=[base,rest,base,rest];break
  case 'rise':groups=[first,inner,top];break
  case 'broken':groups=[first,[inner[0]],top,inner.slice(1).length?inner.slice(1):inner];break
  case 'alberti':
  case 'ripple':
  case 'swing':{
   const mids=inner.length<2?[inner,inner]:[inner.slice(0,Math.ceil(inner.length/2)),inner.slice(Math.ceil(inner.length/2))]
   groups=mids.flatMap(mid=>kind==='alberti'?[first,top,mid,top]:kind==='ripple'?[first,mid,top,mid]:[first,mid,top]);break
  }
  default:groups=[full]
 }
 if(m.low&&!['block','waltz','bounce'].includes(kind))groups[0]=[m.low,...groups[0]]
 return groups.map((tones,k)=>{
  const digit=t=>t===m.low?String(m.lf):m.cf[a.indexOf(t)]
  const half=groups.length===8
  const label=half?String(Math.floor(k/2)+1)+(k%2?' &':''):String(k+1)
  return {tones,label,caption:half&&k%2?'第 '+(Math.floor(k/2)+1)+' 拍后半':'第 '+label+' 拍',digit}
 })
}
function scoreReading(m){
 const events=phrase(m)
 const reading=bassReading(m,events.flatMap(e=>e.tones))
 const group=(e,f)=>e.tones.map(f).join('+')
 reading.sequence=events.map(e=>group(e,t=>t.full)).join('  ')
 reading.digits=events.map(e=>group(e,e.digit)).join('  ')
 if(m.low)reading.right=signature(m.cur)
 return reading
}

function setPattern(next,restore=false){
 if(!Object.hasOwn(FIGURES,next)&&next!=='custom')next='block'
 if(!restore)stopPlayer()
 const meter=$('#meter'),div=$('#division')
 if(!restore&&pattern==='block'){usualMeter=meter.value;usualDiv=time.div}
 pattern=next;steps=[]
 slotFloor=next==='custom'?customOrder.max:0
 meter.querySelectorAll('.addedMeter').forEach(o=>o.remove())
 if(next==='custom'){
  if(![...meter.options].some(o=>o.value===rhythm.meter)){
   const item=opt(rhythm.meter,rhythm.meter);item.className='addedMeter';meter.add(item)
  }
  meter.value=rhythm.meter;syncDiv(1);setRhythmControls()
 }else if(next!=='block'){
  meter.value=FIGURES[next][1];syncDiv(1)
 }else if(!restore){
  meter.value=usualMeter;syncDiv(usualDiv)
 }
 meter.disabled=div.disabled=pattern!=='block'
 $('#pattern').value=next
 $('#styleNote').hidden=pattern==='block'
 if(!restore){known.clear();render();save()}
}
function patternInfo(models){
 const extend=models.some(m=>m.extended)
 const wide=models.some(m=>!m.split&&(m.span>12||m.cur.length>5))
 const info=leftOnly?'左手按键位弹奏。':(models.some(m=>m.split)?'扩展和弦按上下谱表分手。':'')+(models.some(m=>m.low)?'三、四音和弦由右手弹，左手另加低音。':'')
 const note=wide?'大跨度请移动手位，和音可滚奏。':''
 $('.printPart').textContent=VOICINGS[voicing]+'   ·   '+(pattern==='custom'?customOrder.src+'   ·   '+rhythm.title:FIGURES[pattern][0])
 if(pattern==='block'){
  $('#normalHint').textContent=info+note+'点每组的排列名可选键。输入 123432 逐音弹，方括号表示同弹。'
  return
 }
 if(pattern==='custom'){
  $('#patternText').textContent=(extend?'已按音高补足高八度键位。':'')+info+note+'键位从低到高编号。'
  return
 }
 const split=['waltz','bounce'].includes(pattern),f=FIGURES[pattern]
 const more=models.some(m=>m.cur.length>3)
 const detail=models.some(m=>m.split)?'扩展和弦按上下谱表分手。':split?(leftOnly?'先弹最低音，其余音一起弹。':'左手弹低音，右手弹和弦。'):(leftOnly?'按左手排列由低到高取音。':'右手分解，左手在开头加低音。')
 $('#patternText').textContent=f[3]+'　'+detail+(more&&!split?'多出的内声部按谱分配。':'')+' 点谱上的拍位可单练。'
}
function patternStaff(card,m,slot,i){
 const all=phrase(m),custom=pattern==='custom',dual=!m.left
 const plan=custom?customTiming():{groups:all.length===6?3:2,short:all.length>4}
 const group=plan.groups,short=plan.short,triplet=!!plan.triplet
 const title=custom?'分解 '+customOrder.src:FIGURES[pattern][0]
 const chunk=all.length>8?(group===3?6:8):all.length
 const doneRows=[new Map(),new Map()]
 for(let startIdx=0;startIdx<all.length;startIdx+=chunk){
 const list=all.slice(startIdx,startIdx+chunk),count=list.length
 const w=Math.max(220,slot.clientWidth||280),sp=dual?7.7:8.4
 const lift=Math.max(0,(m.cur.at(-1).step-(dual?12:2))*sp/2)
 const drop=dual?Math.max(0,(-4-(m.cur[m.cut]?.step||0))*sp/2):0
 // Leave room between the staves for both the lower tuplet and upper ledger lines.
 const bassHigh=m.split?m.cur[m.cut-1].step:m.low?.step
 const clearance=dual&&triplet?Math.max(0,(bassHigh+2)*sp/2)+6:0
 const yTop=(dual?78:106)+lift,yBottom=dual?158+lift+drop+clearance:yTop
 const h=yBottom+(custom?34:dual?17:37)
 const b=diagram(slot,w,h,title+'。'+list.map(e=>e.caption+' '+e.tones.map(n=>n.full).join('、')).join('。'))
 const rows=dual?[[false,yTop],[true,yBottom]]:[[true,yBottom]]
 const left=51,right=w-5,dx=(right-left)/Math.max(count,all.length>chunk?Math.min(chunk,4):1)
 const x=j=>left+dx*(j+.52)
 const firstY=rows[0][1]-4*sp,lastY=rows.at(-1)[1]
 list.forEach((ev,j)=>{
  const g=b.append('g').attr('class','beatTint').attr('data-step',startIdx+j)
  append(g,'rect',{x:x(j)-dx*.48,y:1,width:dx*.96,height:h-3,rx:5,fill:'#dff4ec'})
  if(custom){
   const show=ev.slots.map(k=>ev.digit(m.cur[k-1])).join('·')
   textAt(b,x(j),14,ev.label,12.8,ink,700).attr('textLength',ev.label.length*8>dx-3?dx-3:null).attr('lengthAdjust','spacingAndGlyphs')
   textAt(b,x(j),h-6,show,12.5,bassColor,650).attr('textLength',show.length*8>dx-3?dx-3:null).attr('lengthAdjust','spacingAndGlyphs')
  }else textAt(b,x(j),15,ev.label,12.7,ink,650)
 })
 if(custom){
  textAt(b,23,14,'键位',12.4,softInk,600)
  textAt(b,23,h-6,'指法',12.4,bassColor,600)
 }
 for(const [lh,y] of rows){
  const min=lh?-10:2
  for(let j=0;j<5;j++)line(b,3,y-sp*j,w-3,y-sp*j,'#80959e',.9)
  symbolAt(b,lh?'𝄢':'𝄞',5,y,sp*.004)
  ;[time.beats,time.unit].forEach((v,k)=>textAt(b,38,y-sp*(3-2*k)+5.7,v,v>9?13:16,ink,700).attr('font-family','Georgia,serif'))
  const yy=t=>y+(min-t.step)*sp/2
  const notes=list.map(ev=>ev.tones.filter(t=>!dual||lh===leftNote(m,t)))
  const done=doneRows[lh?1:0]
  const stems=[]
  const sets=notes.map((_,j)=>notes.slice(j-j%group,j-j%group+group).flat())
  notes.forEach((arr,j)=>{
   const cx=x(j)
   if(!arr.length){
    symbolAt(b,short?'𝄾':'𝄽',cx-5,y,sp*.004,softInk)
    return
   }
   const dir=d3.mean(short?sets[j]:arr,t=>t.step)>=min+4?1:-1
   const g=b.append('g'),d=sp*1.1,side=new Map()
   let prior=-1e3,flip=false
   for(const t of (dir>0?[...arr].reverse():arr)){
    flip=Math.abs(t.step-prior)===1?!flip:false;prior=t.step
    side.set(t,flip?-dir*d:0)
   }
   const mx=Array.from(side.values()),c=cx-(Math.min(...mx)+Math.max(...mx))/2
   const xx=t=>c+side.get(t)
   const ledge=(step,ns)=>{if(ns.length)line(g,d3.min(ns,xx)-sp,yy({step}),d3.max(ns,xx)+sp,yy({step}),ink)}
   for(let step=min-2;step>=arr[0].step;step-=2)ledge(step,arr.filter(t=>t.step<=step))
   for(let step=min+10;step<=arr.at(-1).step;step+=2)ledge(step,arr.filter(t=>t.step>=step))
   const top=d3.min(arr,yy),bottom=d3.max(arr,yy)
   const sx=c-dir*d*.48,sy=dir>0?top:bottom,ey=(dir>0?bottom:top)+dir*sp*3.12
   stems[j]={sx,sy,ey,dir}
   const cols=[]
   for(const t of [...arr].reverse()){
    const fill=t===m.low?bassColor:ROLES[t.role].color,ny=yy(t)
    if((done.get(t.step)||0)!==t.alt){
      let col=cols.findIndex(n=>ny-n>sp*2.5)
      if(col<0)col=cols.length
      const sign=accidental(t.alt)||'♮'
      symbolAt(g,sign,d3.min(arr,xx)-14-col*8-(Math.abs(t.alt)>1?5:0),ny+sp*.49,sp*(sign==='♯'?.0023:.00292),fill)
      cols[col]=ny;done.set(t.step,t.alt)
    }
    append(g,'ellipse',{rx:d*.52,ry:sp*.49,fill,transform:'translate('+xx(t)+','+ny+') rotate(-17)'})
   }
  })
  for(let start=0;start<count;start+=group){
   if(triplet){
    const x1=x(start)-dx*.34,x2=x(start+2)+dx*.34
    const gY=lh&&dual?y-4*sp-13-clearance:29
    line(b,x1,gY,x2,gY,softInk,.8)
    for(const u of [x1,x2])line(b,u,gY,u,gY+3.3,softInk,.8)
    textAt(b,(x1+x2)/2,gY+4,'3',12,softInk,660).attr('stroke','white').attr('stroke-width',3).attr('paint-order','stroke')
   }
   const cluster=stems.slice(start,start+group).filter(Boolean)
   if(!cluster.length)continue
   const beam=short&&cluster.length>1,dir=cluster[0].dir
   const end=dir>0?d3.max(cluster,s=>s.ey):d3.min(cluster,s=>s.ey)
   cluster.forEach(s=>{
    line(b,s.sx,s.sy,s.sx,beam?end:s.ey,'#405864',1.15)
    if(short&&!beam)append(b,'path',{d:'M'+s.sx+' '+s.ey+'q11 '+(-dir*8)+' 5 '+(-dir*17)+'q3 '+(dir*7)+' -5 '+(dir*10)+'Z',fill:ink})
   })
   if(beam)line(b,cluster[0].sx,end,cluster.at(-1).sx,end,'#405864',3.5)
  }
 }
 line(b,3,firstY,3,lastY,ink);if(startIdx+count===all.length)line(b,w-3,firstY,w-3,lastY,ink,1.4)
 list.forEach((ev,j)=>{
  const eventIndex=startIdx+j
  const hit=append(b,'rect',{x:x(j)-dx*.5,y:0,width:dx,height:h,fill:'transparent',class:'beatTap','data-tap':eventIndex,tabindex:0,role:'button','aria-label':ev.caption+' '+ev.tones.map(n=>n.full).join('、')})
  hit.on('click',()=>pickStep(i,eventIndex)).on('keydown',function(){if(['Enter',' '].includes(d3.event.key)){d3.event.preventDefault();d3.event.stopPropagation();pickStep(i,eventIndex)}})
 })
 }
 const cap=el('div','nowStep');slot.append(cap)
 if($('#overlay').checked){
  const section=el('div','comparison');slot.append(section);staff(card,m,section)
 }
}
function pickStep(i,j){
 stopPlayer();steps[i]=j
 if(Ear.isOpen())Ear.choose(i,j)
 else{markStep(i,j);sound(phrase(viewChord(seq[i]))[j].tones.map(t=>t.midi),.85)}
}
function markStep(i,j){
 const card=$('#cards').children[i];if(!card||pattern==='block')return
 const m=viewChord(seq[i]),list=phrase(m),ev=list[j]||list[0]
 card.querySelectorAll('[data-step]').forEach(g=>g.classList.toggle('currentStep',+g.dataset.step===j))
 const cap=card.querySelector('.nowStep')
 if(cap){
  cap.replaceChildren()
  const tag=el('b');tag.textContent=ev.caption;cap.append(tag)
  for(const t of ev.tones){
   const n=el('span');n.style.color=t===m.low?bassColor:ROLES[t.role].color
   n.textContent=(m.split?(leftNote(m,t)?'左 ':'右 '):m.low&&t===m.low?'左 ':'')+t.full+' ('+ev.digit(t)+')';cap.append(n)
  }
 }
 const active=new Set(ev.tones.map(t=>t.midi))
 card.querySelectorAll('.current [data-midi]').forEach(n=>n.classList.toggle('unplayed',!active.has(+n.dataset.midi)))
 card.querySelectorAll('.current [data-piano]').forEach(n=>n.classList.toggle('strike',active.has(+n.dataset.piano)))
}
