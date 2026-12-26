'use strict'
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=['music','patterns'].map(k=>fs.readFileSync(k+'.js','utf8')).join('\n')
vm.runInNewContext(src+'\n;('+checks.toString()+')()',{assert,console})
function checks(){
 const spelling=s=>rootSet(parseToken(s)).map(t=>t.name).join(' ')
 assert.equal(spelling('C'),'C E G')
 assert.equal(spelling('C^7'),'C E G B♭')
 assert.equal(spelling('C⁹'),'C E G B♭ D')
 assert.equal(spelling('Cm11'),'C E♭ G B♭ D F')
 assert.equal(spelling('C¹³'),'C E G B♭ D F A')
 assert.equal(spelling('Cmaj13'),'C E G B D F A')
 assert.equal(spelling('Bbm13'),'B♭ D♭ F A♭ C E♭ G')
 assert.equal(spelling('F#maj9'),'F♯ A♯ C♯ E♯ G♯')
 assert.equal(spelling('GΔ11'),spelling('GM11'))
 assert.equal(parseProgression('Bb Bb7 Bb9 Bb11 Bb13').map(c=>rootSet(c).length).join(''),'34567')
 for(const bad of ['','[11]','0','[1]','9','12a','[23','12'.repeat(9)])assert.throws(()=>readOrder(bad))
 for(let n=1;n<=16;n++){
  assert(rhythmsFor(n).length>0)
  for(const x of rhythmsFor(n)){
   customConfig('1'.repeat(n),x.id)
   assert.equal(phrase(viewChord(parseToken('C')),'custom').length,timing(x.meter,1).beats*x.sub)
  }
 }
 pattern='custom';voicing='open';leftOnly=true
 function set(text,id){customConfig(text,id);slotFloor=customOrder.max}
 const seq=s=>phrase(viewChord(parseToken(s)))
 const pitches=s=>seq(s).map(e=>e.tones.map(t=>t.full).join('+')).join(' ')
 set('123432','triplet')
 assert.equal(pitches('C'),'C3 G3 C4 E4 C4 G3')
 assert.equal(pitches('C#m'),'C♯3 G♯3 C♯4 E4 C♯4 G♯3')
 assert.equal(seq('C').map(e=>e.digit(e.tones[0])).join(''),'532123')
 set('123432','twice');assert.equal(seq('C').length,12)
 voicing='stack'
 set('1[23][23]');assert.equal(pitches('C'),'C3 E3+G3 E3+G3')
 set('123432');assert.equal(pitches('C13'),'C3 E3 G3 B♭3 G3 E3')
 assert.equal(pitches('C'),'C3 E3 G3 C4 G3 E3')
 leftOnly=false
 set('123456765432')
 assert.equal(pitches('C13'),'C3 E3 G3 B♭3 D4 F4 A4 F4 D4 B♭3 G3 E3')
 assert.equal(viewChord(parseToken('C13')).cut,4)
 const manual=viewChord({...parseToken('G'),shape:[0,2,3,4]},true)
 assert.equal(manual.type,'manual')
 assert.equal(manual.cur.slice(0,4).map(t=>t.full).join(' '),'G2 B2 D3 G3')
 set('123432')
 const hand=viewChord({...parseToken('C'),shape:[0,2,3,4]},true)
 assert.equal(hand.cur.map(t=>t.full).join(' '),'C3 G3 C4 E4')
 let N=0
 for(const r of ROOTS)for(const q of ORDER){
   const c=parseToken(r+q),ref=rootSet(c)
   for(let inv=0;inv<ref.length;inv++)for(voicing of Object.keys(VOICINGS))for(leftOnly of [true,false]){
     set(N%4===0?'12345678':N%4===1?'1234567':N%4===2?'123432':'1[23][23]')
     const m=viewChord({...c,inv})
     assert.equal(m.cur[0].midi%12,ref[inv].midi%12)
     assert(m.cur.every((t,j)=>t.midi>=36&&t.midi<=96&&(!j||t.midi>m.cur[j-1].midi)),symbol(c)+' '+inv+' '+voicing+' '+m.cur.map(t=>t.midi))
     assert(m.cur.length>=slotFloor&&m.cur.length<=8)
     assert(ref.every(t=>m.cur.some(n=>n.name===t.name&&n.role===t.role)))
     assert.equal(m.cf.length,m.cur.length)
     assert(m.split===(!leftOnly&&ref.length>=5))
     const list=phrase(m)
     list.forEach((e,j)=>{
       assert(e.tones.every(t=>/^[1-5]$/.test(e.digit(t))))
       assert.equal(e.tones.map(t=>t.midi).join(),(m.low&&j===0?[m.low]:[]).concat(e.slots.map(s=>m.cur[s-1])).map(t=>t.midi).join())
     })
     N++
   }
 }
 console.log(N+' custom chord, inversion, fingering and pattern combinations passed.')
}
