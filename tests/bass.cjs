'use strict'
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=['music','patterns'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n')
vm.runInNewContext(src+'\n;('+checks.toString()+')()',{console,assert})
function checks(){
 const read=(text,inv=0,left=true)=>scoreReading(viewChord({...parseToken(text),inv},left))
 const verify=(a,label,inv,before,after)=>{
   assert.equal(a.label,label)
   assert.equal(a.index,inv)
   assert.equal(a.before,before)
   assert.equal(a.after,after)
 }
 verify(read('C'),'C',0,'047','047')
 verify(read('C',1),'C/E',1,'047','038')
 verify(read('C',2),'C/G',2,'047','059')
 verify(read('C/E',0,false),'C/E',1,'047','038')
 verify(read('C/G',1,false),'C/G',2,'047','059')
 verify(read('C/C',2,false),'C',0,'047','047')
 verify(read('Cmaj7',3),'Cmaj7/B',3,'0·4·7·11','0158')
 verify(read('Cmaj7',1),'Cmaj7/E',1,'0·4·7·11','0378')
 verify(read('G',1),'G/B',1,'047','038')
 verify(read('G',1,false),'G',0,'047','047')
 verify(read('C',1,false),'C',0,'047','047')
 assert.equal(read('C',1,false).right,'038')
 assert.equal(read('C',1,false).low.full,'C3')
 assert.equal(read('C/D').index,-1)
 assert.equal(read('C/D').inversion,'和弦外低音')
 assert.equal(read('C/D').after,'0·2·5·10')
 assert.equal(read('Gsus2/F').label,'Gsus2/F')
 assert.equal(read('Cm',1).label,'Cm/E♭')
 assert.equal(read('C#',1).label,'C♯/E♯')
 assert.equal(read('C13',6,false).label,'C13/A')
 assert.equal(read('C13',6,false).before,'0·4·7·10·14·17·21')
 assert.equal(read('F#m7b5',2).label,'F♯m7♭5/C')
 let n=0
 for(const r of ROOTS)for(const q of ORDER){
    const ch=parseToken(r+q),ref=rootSet(ch)
    for(let inv=0;inv<ref.length;inv++)for(const left of [true,false]){
     const m=viewChord({...ch,inv},left)
     const a=scoreReading(m)
     const idx=!left&&ref.length<5?0:inv
     assert.equal(a.index,idx)
     assert.equal(a.low.midi,Math.min(...phrase(m).flatMap(ev=>ev.tones.map(t=>t.midi))))
     assert.equal(a.label,r+q+(idx?'/'+ref[idx].name:''))
     assert.equal(a.form.length,ref.length)
     assert(a.form.every((t,j)=>j===0||t.midi>a.form[j-1].midi))
     assert.equal(a.form[0].midi%12,a.low.midi%12)
     assert.equal(a.after,signature(viewChord({...ch,inv:idx},true).cur))
     n++
    }
 }
 pattern='custom'
 const set=s=>{customConfig(s);slotFloor=customOrder.max}
 set('123432')
 const example=read('C',1)
 verify(example,'C/E',1,'047','038')
 assert.equal(example.actual,'0·3·8·12')
 assert.equal(example.sequence,'E3  G3  C4  E4  C4  G3')
 set('3232')
 assert.equal(read('C').label,'C/E')
 assert.equal(read('C').missing[0].name,'C')
 assert.equal(read('C',0,false).label,'C')
 set('32[13]')
 assert.equal(read('C').label,'C')
 assert.equal(read('C/E').label,'C/E')
 set('234')
 assert.equal(read('C').label,'C/E')
 assert.equal(read('C/D').label,'C/E')
 voicing='open'
 set('123432')
 assert.equal(read('C').actual,'0·7·12·16')
 assert.equal(read('C').after,'047')
 console.log(n+' bass names and inversion formulas passed along with cross-hand, non-chord and arpeggio cases.')
}
