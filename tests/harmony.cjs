const vm=require('node:vm'),fs=require('node:fs')
const app=fs.readFileSync('app.js','utf8')
vm.runInNewContext(fs.readFileSync('music.js','utf8')+'\n'+app.slice(app.indexOf('const isDark='),app.indexOf('function board('))+'\n'+app.slice(app.indexOf('function hit('),app.indexOf('function tick('))+'\n'+`
let tests=0
for (const [meter,div,expect] of [['4/4',4,1],['4/4',2,2],['3/4',1,3],['2/4',2,1],['6/8',1,3],['6/8',2,1.5],['6/8',6,.5]]) assert.equal(timing(meter,div).quarters,expect)
assert.equal(signature(rootSet(parseToken('C'))),'047')
assert.equal(signature(rootSet(parseToken('Gm'))),'037')
assert.equal(signature(rootSet(parseToken('Cadd2'))),'0247')
const notes=[]
function tone(bus,m){notes.push(m)}
for(leftOnly of [false,true]){
 const base=preset(0).map(c=>viewChord(c))
 console.log(leftOnly?'LH':'Both',base.map(m=>[m.cur.map(n=>n.full),m.cf,m.low?.full]))
 assert.equal(base[1].cur.map(t=>t.full).join(' '),leftOnly?'B2 D3 G3':'B3 D4 G4')
 assert.equal(base[1].cf,leftOnly?'531':'125')
 for(let i=0;i<PICKS.length;i++){
   const s=preset(i)
   assert.equal(closest(s).length,s.length)
 }
 for (const root of ROOTS) for(const q of ORDER) for(const bass of ['',...ROOTS]){
  let ch=parseToken(root+q+(bass?'/'+bass:''))
  for(let i=0;i<rootSet(ch).length;i++){
    ch.inv=i
    const m=viewChord(ch)
    assert.equal(m.cur.length,m.cf.length)
    assert.equal(m.ref.length,m.rf.length)
    assert.equal(m.cur.length,new Set(m.cur.map(n=>n.midi)).size)
    assert(m.cur.every((v,j)=>!j||v.midi>m.cur[j-1].midi));assert(m.cur.at(-1).midi-m.cur[0].midi<=24)
    if(bass)assert.equal((m.low||m.cur[0]).midi%12,value(bass))
    if(leftOnly)assert.equal(m.low,null)
    assert(/^[1-5]+$/.test(m.cf)); if(m.split)assert(m.cut>0&&m.cut<m.cur.length)
    const [lo,hi]=sharedRange([m])
    assert(!isDark(lo)&&!isDark(hi))
    assert(m.cur.concat(m.ref).every(n=>n.midi>=lo&&n.midi<=hi))
    notes.length=0
    hit({},m,0,2)
    assert.deepEqual([...notes],(m.low?[m.low.midi]:[]).concat(m.cur.map(n=>n.midi)))
    tests++
  }
 }
}
console.log(tests+' chord cases passed (finger order, bass, scheduled pitches and keyboard range)')
`,{assert:require('node:assert/strict'),console,d3:{min:arr=>Math.min(...arr),max:arr=>Math.max(...arr)}})
