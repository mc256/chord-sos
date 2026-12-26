const fs=require('fs'),vm=require('vm'),assert=require('assert')
const core=['music','patterns','pitch'].map(k=>fs.readFileSync(k+'.js','utf8')).join('\n')
vm.runInNewContext(core+'\n;('+test.toString()+')()',{console,assert,performance,Math,Float32Array,Uint16Array})
function test(){
 let seed=8;const rnd=()=> (seed=seed*16807%2147483647)/2147483647
 const ref=preset(0)
 let N=0
 for(const kind in FIGURES){
  for(let p=0;p<PICKS.length;p++)for(const ch of preset(p))for(const l of [true,false]){
   const m=viewChord(ch,l),list=phrase(m,kind)
   assert.equal(list.length,FIGURES[kind][2])
   for(const e of list){assert(e.tones.length&&e.tones.every(t=>!!e.digit(t)));N++}
   for(const t of m.cur)assert(list.find(e=>e.tones.includes(t)))
  }
 }
 console.log('events checked',N)
 const notes=(ch,l,kind)=>phrase(viewChord(ch,l),kind).map(ev=>ev.tones.map(t=>t.full).join('+')).join(' ')
 assert.equal(notes(ref[0],true,'waltz'),'C3 E3+G3 E3+G3')
 assert.equal(notes(ref[0],false,'waltz'),'C3 C4+E4+G4 C4+E4+G4')
 assert.equal(notes(ref[0],true,'alberti'),'C3 G3 E3 G3 C3 G3 E3 G3')
 for(const rate of [44100,48000]){
 const reader=new Pitch.Reader(rate)
 const signal=(keys,a=442,noise=.00075)=>{
  let x=Float32Array.from({length:reader.bufferSize},()=>noise*(rnd()-.5))
  for(const m of keys){
   const f=Pitch.hz(m,a)
   const V=.04+rnd()*.03
   for(const [h,v] of [0,1,.46,.235,.155,.10,.07,.04,.025].entries()){
    if(!h)continue
    const angle=2*Math.PI*f*h*Math.sqrt(1+.00013*(h*h-1))/rate,phi=2*Math.PI*rnd()
    for(let i=0;i<x.length;i++)x[i]+=V*v*Math.sin(i*angle+phi)
   }
  }
  return x
 }
 let good=0,count=0
 for(const keys of [[],...[...Array(50)].map((_,i)=>[39+i]),[48,52,55],[47,50,55],[48,53,57],[52,55],[50,55],[60,64,67],[48,60,64,67],[43,59,62,67],[60,63,67,70],[60,62,64,67],[61,66],[42,46,49],[43,45,47,50],[61,64,70],[60,67,72],[48,52,58],[48,51,55,58],[59,62,66,69],[41,45,48],[48,50,52,55]]){
  count++
  const g=reader.read(signal(keys),442).notes
  if(String(keys)===String(g.map(p=>p.midi)))good++
  else {
   assert.deepEqual(keys,[60,67,72], 'Unexpected mismatch on '+keys.join(','))
   console.log('Known octave-ambiguity case, expected',keys,'detected',g.map(p=>p.midi))
  }
 }
 const sample=signal([60],434)
 let t0=performance.now()
 for(let k=0;k<50;k++)reader.read(sample)
 const c=reader.read(sample).notes[0];assert(Math.abs(Pitch.refA(c.freq,60)-434)<.4)
 console.log(rate,good,count,'ms per frame',((performance.now()-t0)/50).toFixed(2))
 assert(good>=count*.95)
 }
}
