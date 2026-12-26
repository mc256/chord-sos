'use strict';
let leftOnly=false
const ROLES = [
 {label:'根音',color:'#1462cc',tint:'#d9ebff'},
 {label:'三音 / 挂留音',color:'#c4442e',tint:'#ffe3d9'},
 {label:'五音',color:'#8040be',tint:'#f0e2ff'},
 {label:'附加音 / 六、七音',color:'#00816d',tint:'#ccf3e9'},
 {label:'指定低音',color:'#a14d04',tint:'#fff0cd'},
 {label:'九音',color:'#066e93',tint:'#cdeff9'},
 {label:'十一音',color:'#b12d77',tint:'#ffdaef'},
 {label:'十三音',color:'#935405',tint:'#ffefb8'}
]
const LETTERS='CDEFGAB',NAT=[0,2,4,5,7,9,11],ROOTS='C C♯ D♭ D D♯ E♭ E F F♯ G♭ G G♯ A♭ A A♯ B♭ B'.split(' ')
const QUAL={
 '':['大三','1 3 5'],m:['小三','1 b3 5'],dim:['减三','1 b3 b5'],aug:['增三','1 3 #5'],
 sus2:['挂二','1 2 5'],sus4:['挂四','1 4 5'],
 add2:['加二','1 2 3 5'],add4:['加四','1 3 4 5'],madd2:['小三加二','1 2 b3 5'],madd4:['小三加四','1 b3 4 5'],
 6:['大六','1 3 5 6'],m6:['小六','1 b3 5 6'],7:['属七','1 3 5 b7'],maj7:['大七','1 3 5 7'],m7:['小七','1 b3 5 b7'],
 'm7♭5':['半减七','1 b3 b5 b7'],dim7:['减七','1 b3 b5 bb7']
}
for(const [quality,title,triad] of [['','属','1 3 5 b7'],['maj','大','1 3 5 7'],['m','小','1 b3 5 b7']]){
 for(const [number,word,rest] of [[9,'九','9'],[11,'十一','9 11'],[13,'十三','9 11 13']]){
  QUAL[quality+number]=[title+word,triad+' '+rest]
 }
}
const ORDER=['','m','dim','aug','sus2','sus4','add2','add4','madd2','madd4','6','m6','7','maj7','m7','m7♭5','dim7','9','maj9','m9','11','maj11','m11','13','maj13','m13']
const KEYNAMES=['原位','第一转位','第二转位','第三转位','第四转位','第五转位','第六转位']
const PICKS=[
 ['C 大调 · 经典四和弦','C G Am F',[0,1,1,2]],
 ['F 大调 · 原调练习','F C Dm B♭',[0,1,1,2],[1,0,0,0]],
 ['G 和弦 · 加音与挂留','G Gadd2 Gsus2 Gsus4',[0,0,0,0]],
 ['C 大调 · 常用七和弦','Cmaj7 Am7 Dm7 G7',[0,1,0,2]],
 ['E♭ 大调 · 黑键练习','E♭ Cm A♭ B♭',[0,1,2,2]],
 ['转位 · 同一和弦','G G G G',[0,1,2,0]],
 ['低音 · 斜杠和弦','C C/E F G/B',[0,1,2,1]],
 ['变化 · 大小与增减','G Gm Gdim Gaug',[0,0,0,0]],
 ['属和弦 · 7 / 9 / 11 / 13','C7 C9 C11 C13',[0,0,0,0]],
 ['大和弦 · 7 / 9 / 11 / 13','Cmaj7 Cmaj9 Cmaj11 Cmaj13',[0,0,0,0]],
 ['小和弦 · 7 / 9 / 11 / 13','Cm7 Cm9 Cm11 Cm13',[0,0,0,0]],
 ['升 C 小调 · 开放练习','C♯m A E B',[0,0,0,0]],
 ['三至七音 · C 到 C13','C C7 C9 C11 C13',[0,0,0,0,0]],
 ['C · 转位与外加低音','C C/E C/G C/D',[0,1,2,0]]
]
const accidental=k=>k===0?'':k===1?'♯':k===-1?'♭':k===-2?'𝄫':k===2?'𝄪':k<0?'♭'.repeat(-k):'♯'.repeat(k)
const splitKey=s=>[LETTERS.indexOf(s[0]),s[1]==='♭'?-1:s[1]==='♯'?1:0]
const value=s=>{const [i,a]=splitKey(s);return NAT[i]+a}
const makeTone=(step,midi,role)=>{
 const oct=4+Math.floor(step/7),idx=(step%7+7)%7,alt=midi-(12*(oct+1)+NAT[idx])
 const name=LETTERS[idx]+accidental(alt).replace('𝄫','♭♭').replace('𝄪','♯♯')
 return {step,midi,role,alt,name,oct,full:name+oct}
}
function parseToken(raw){
 const s=raw.trim().normalize('NFKC').replace(/\^(?=7|9|11|13)/g,'').replace(/(M|Δ)(?=7|9|11|13)/,'maj').replace(/#/g,'♯').replaceAll('(','').replaceAll(')','')
 const m=s.match(/^([A-Ga-g])([b♭♯]?)([^/]*)(?:[/]([A-Ga-g])([b♭♯]?))?$/)
 if(!m)throw Error('无法识别和弦 '+raw)
 const root=m[1].toUpperCase()+m[2].replace('b','♭'),bass=m[4]?m[4].toUpperCase()+m[5].replace('b','♭'):''
 const rawQ=m[3].replace('b5','♭5')
 const aliases={maj:'',M:'',M7:'maj7',min:'m',sus:'sus4','°':'dim','°7':'dim7','+':'aug','ø7':'m7♭5'}
 const q=Object.hasOwn(aliases,rawQ)?aliases[rawQ]:rawQ
 if(!Object.hasOwn(QUAL,q)||!ROOTS.includes(root)||(bass&&!ROOTS.includes(bass)))throw Error('暂不支持 '+raw+'，请检查根音或和弦类型。')
 return {root,q,bass,inv:0,shift:0}
}
function parseProgression(s){
 const tokens=s.trim().split(/[\s,，、|｜→—;；]+/u).filter(Boolean)
 if(tokens.length<4||tokens.length>16)throw Error('请输入 4 到 16 个和弦，和弦之间留一个空格。')
 return tokens.map(parseToken)
}
function preset(n){
 const [,text,iv,sh]=PICKS[n]
 return parseProgression(text).map((ch,i)=>({...ch,inv:iv[i],shift:sh?sh[i]:0}))
}
const symbol=ch=>ch.root+ch.q+(ch.bass?'/'+ch.bass:'')
function rootSet(ch){
 const pc=value(ch.root),base=pc+(pc<5?60:48)+ch.shift*12
 const first=splitKey(ch.root)[0]+7*((pc<5?4:3)+ch.shift-4)
 const list=QUAL[ch.q][1].split(' ')
 return list.map((degree,i)=>{
   const d=parseInt(degree.replace(/^[b#]+/,''),10)-1,alter=degree.startsWith('#')?1:-(degree.match(/^b+/)?.[0].length||0)
   const role=d===8?5:d===10?6:d===12?7:d===0?0:d===4?2:d===2?1:ch.q.startsWith('sus')?1:3
   return makeTone(first+d,base+NAT[d%7]+12*Math.floor(d/7)+alter,role)
 })
}
function inversion(tones,inv){
 return tones.map((p,i)=>i<inv?makeTone(p.step+7,p.midi+12,p.role):p).sort((a,b)=>a.midi-b.midi)
}
function bassNote(ch){
 const k=ch.bass||ch.root,pc=value(k),oct=pc<=4?3:2
 return makeTone(splitKey(k)[0]+(oct-4)*7,pc+12*(oct+1),4)
}
function fingers(tones){
 const p=tones.map(t=>t.midi),gap=p.slice(1).map((v,i)=>v-p[i])
 if(p.length===3){
   if(gap[0]<=2||(gap[1]>=5&&gap[0]<gap[1]))return '125'
   if(gap[1]<=2&&gap[0]>3)return '145'
   return '135'
 }
 if(gap[0]<=2)return '1235'
 if(gap[2]<=2&&gap[0]>=3)return gap[1]<=2?'1345':'1245'
 if(gap[1]<=2&&gap[0]>=4)return '1345'
 return gap[2]>gap[1]?'1235':'1245'
}
function leftFingers(tones){
 const gap=tones.slice(1).map((v,i)=>v.midi-tones[i].midi)
 if(tones.length===5)return '54321'
 if(tones.length===3){
   if(gap[0]<=2&&gap[1]>=4)return '541'
   if(gap[1]<=2||gap[0]>=5&&gap[0]>gap[1])return '521'
   return '531'
 }
 if(gap[0]<=2)return gap[1]<=2?'5431':'5421'
 if(gap[1]<=2&&gap[2]>=4)return '5321'
 if(gap[0]>=4&&gap[1]<=2)return '5321'
 return gap[2]>gap[0]?'5431':'5321'
}
function bassFinger(t){return [1,2,1,2,1,5,4,4,3,3,2,2][t.midi%12]}
const VOICINGS={stack:'标准叠置',close:'密集排列',open:'开放排列',octave:'加高八度',spread:'拉开排列'}
let voicing='stack',slotFloor=0
const SLOT_LABELS=[...'①②③④⑤⑥⑦⑧']
function shiftTone(t,k){
 return k?makeTone(t.step+7*k,t.midi+12*k,t.role):t
}
function poolTone(base,idx){return shiftTone(base[idx%base.length],Math.floor(idx/base.length))}
function validRecipe(recipe,n){
 return Array.isArray(recipe)&&recipe.length>=n&&recipe.length<=8&&recipe[0]===0&&
  recipe.every((v,i)=>Number.isInteger(v)&&v<2*n&&(i===0||v>recipe[i-1]))&&
  new Set(recipe.map(v=>v%n)).size===n
}
function fingering(tones,left){
 const n=tones.length,span=tones.at(-1).midi-tones[0].midi
 if(n===1)return left?'5':'1'
 if(n===2)return left?'51':'15'
 if(n>=6||n===5&&span>12)return (left?{5:'52131',6:'531321',7:'5321321',8:'53214321'}:{5:'13235',6:'123135',7:'1231235',8:'12341235'})[n]
 if(n===5)return left?'54321':'12345'
 if(span>=12&&n===4){
  const a=tones[1].midi-tones[0].midi,b=tones[2].midi-tones[1].midi
  return left?(a>=5?'5321':b>=5?'5421':'5321'):(a>=5?'1235':b>=5?'1245':'1235')
 }
 if(span>=12&&n===3)return left?'521':'125'
 return left?leftFingers(tones):fingers(tones)
}
function divideHands(tones,left,split){
 if(!split)return {cut:left?tones.length:0,digits:fingering(tones,left)}
 let cut=1,score=Infinity
 for(let j=1;j<tones.length;j++){
  const lower=tones[j-1].midi-tones[0].midi,upper=tones.at(-1).midi-tones[j].midi
  const cost=100*Math.max(0,lower-12,upper-12,j-5,tones.length-j-5)+Math.abs(tones.length-2*j)*3+Math.abs(tones[j].midi-61)+Math.abs(lower-upper)*.4
  if(cost<score){score=cost;cut=j}
 }
 return {cut,digits:fingering(tones.slice(0,cut),true)+fingering(tones.slice(cut),false)}
}
function compactChord(ch,left=leftOnly){
 const wide=rootSet(ch).length>4,shared=left||wide
 const shift=shared?(ch.bass?-1:ch.shift-1):ch.shift
 let ref=rootSet({...ch,shift})
 const fixed=shared&&!!ch.bass
 const inv=fixed?ref.findIndex(t=>t.midi%12===value(ch.bass)):Math.min(ch.inv,ref.length-1)
 const pivot=inv<0?bassNote(ch):shiftTone(ref[inv],-Math.floor((ref[inv].midi-ref[0].midi)/12))
 const cur=ref.map(t=>shiftTone(t,Math.ceil((pivot.midi-t.midi)/12))).sort((a,b)=>a.midi-b.midi)
 if(inv<0)cur.unshift(pivot)
 return {ch,ref,cur,inv,left,fixed,low:shared?null:bassNote(ch),label:symbol(ch)}
}
function arrangement(m,layout=voicing,floor=slotFloor){
 const a=m.cur,n=a.length,full=a.map((t,i)=>i),local=m.ch.shape
 const manual=validRecipe(local,n)
 const type=manual?'manual':Object.hasOwn(VOICINGS,local)?local:layout
 let order=full.slice()
 if(manual)order=local.slice()
 else if(type==='stack'&&m.ref.length>=5){
  const i=Math.max(0,m.inv)
  const rotated=m.ref.slice(i).concat(m.ref.slice(0,i))
  const ordered=rotated.map(t=>a.findIndex(z=>z.role===t.role))
  let last=-1
  order=ordered.map(x=>{while(x<=last)x+=n;last=x;return x})
  if(m.inv<0)order=[0,...full.slice(1).filter(k=>k%2),...full.slice(1).filter(k=>!(k%2)).map(k=>k+n)]
 }else if(type==='open'&&n===3)order=[0,2,3,4]
 else if(type==='spread'||type==='open'){
  order=[0,2,n+1]
  if(type==='spread'&&n>=4)order=[0,...full.slice(2),n+1]
  if(type==='open'&&n>=4)order=[0,2,...full.slice(4),n+1,n+3]
 }else if(type==='octave'&&n<8)order.push(n)
 const size=order.length
 while(order.length<floor){
   let k=order.at(-1)+1
   if(k>=2*n&&order.length<2*n)k=Array.from({length:2*n},(_,i)=>i).find(i=>!order.includes(i))
   order.push(k);order.sort((x,y)=>x-y)
 }
 let cur=order.map(j=>poolTone(a,j)),ref=m.ref
 const both=!m.left&&!m.low
 const limit=m.left||both?77:89
 const down=cur.at(-1).midi>limit&&Math.min(cur[0].midi,ref[0].midi)>=(m.left||both?52:64)
 if(down){cur=cur.map(t=>shiftTone(t,-1));ref=ref.map(t=>shiftTone(t,-1))}
 const fingersCur=divideHands(cur,m.left,both),fingersRef=divideHands(ref,m.left,both)
 return {...m,ref,base:a,cur,order,type,span:cur.at(-1).midi-cur[0].midi,extended:order.length>size,
  rf:fingersRef.digits,cf:fingersCur.digits,cut:fingersCur.cut,refCut:fingersRef.cut,split:both,
  lf:m.low?bassFinger(m.low):null}
}
function viewChord(ch,left=leftOnly){return arrangement(compactChord(ch,left))}
function shapeName(m){return m.type==='manual'?'自选键位':VOICINGS[m.type]}
function leftNote(m,t,ref=false){return t===m.low||(ref?m.ref.indexOf(t)<m.refCut:m.cur.indexOf(t)<m.cut)}
function signature(tones){const d=tones.map(t=>t.midi-tones[0].midi);return d.join(d.at(-1)>9?'·':'')}
// Harmonic identity is based on the bass across the entire figure. The selected
// hand inversion and the editable symbol are independent of the sounding bass.
function bassReading(m,tones){
 const notes=[...new Map(tones.map(t=>[t.midi,t])).values()].sort((a,b)=>a.midi-b.midi)
 if(!notes.length)return null
 const ref=m.ref,low=notes[0],base=m.ch.root+m.ch.q
 const index=ref.findIndex(t=>t.midi%12===low.midi%12)
 const label=index===0?base:base+'/'+low.name
 const inversion=index<0?'和弦外低音':KEYNAMES[index]
 // Rotate the full, spelled stack with one copy per chord degree. A separate
 // bass outside the chord has no corresponding inversion, so show its real span.
 let form=notes
 if(index>=0){
   form=[]
   for(const t of ref.slice(index).concat(ref.slice(0,index))){
     const k=form.length?Math.floor((form.at(-1).midi-t.midi)/12)+1:0
     form.push(shiftTone(t,k))
   }
 }
 const missing=ref.filter(t=>!notes.some(n=>n.midi%12===t.midi%12))
 return {base,label,index,inversion,low,notes,missing,form,
   before:signature(ref),after:signature(form),actual:signature(notes)}
}

function candidates(ch){
 const out=[]
 for(let s of [-1,0,1]){
  const reference=rootSet({...ch,shift:s})
  if(reference[0].midi<52||reference[0].midi>70)continue
  for(let i=0;i<reference.length;i++){
    const variant={...ch,shift:s,inv:i}
    const tones=viewChord(variant).cur
    if(tones[0].midi<(leftOnly||reference.length>=5?40:52))continue
    out.push({ch:variant,tones})
  }
 }
 return out
}
function closest(seq){
 const choices=ch=>{
   const options=(leftOnly||rootSet(ch).length>=5)&&ch.bass?[]:candidates(ch)
   const opts=options.length?options:[{ch,tones:viewChord(ch).cur}]
   const filtered=opts.filter(({tones})=>tones.at(-1).midi<=(leftOnly?77:89))
   return filtered.length?filtered:opts
 }
 const start={...seq[0]}
 let last=[{path:[start],tones:viewChord(start).cur,cost:0}]
 for(let i=1;i<seq.length;i++){
  last=choices(seq[i]).map(({ch,tones})=>{
   let best
   for(const item of last){
    const a=item.tones,b=tones
    const distance=(s,t)=>s.reduce((v,n)=>v+Math.min(...t.map(p=>Math.abs(n.midi-p.midi))),0)
    const a1=a.map(q=>q.midi),b1=b.map(q=>q.midi)
    const move=a.length===b.length?a1.reduce((v,n,j)=>v+Math.abs(n-b1[j]),0):(distance(a,b)+distance(b,a))*.58
    const keep=b1.filter(m=>a1.includes(m)).length
    const cost=item.cost+move-keep*.42+.12*Math.abs((b1[0]+b1.at(-1))/2-(leftOnly?53:65))+.06*Math.abs(ch.shift)
    if(!best||best.cost>cost)best={path:[...item.path,ch],cost,tones}
   }
   return best
  })
 }
 return last.sort((x,y)=>x.cost-y.cost)[0].path
}
function timing(meter,division){
 const [beats,unit]=meter.split('/').map(Number)
 const span=beats/division
 return {beats,unit,span,quarters:span*4/unit,div:division}
}
