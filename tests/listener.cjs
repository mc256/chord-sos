// Drive the real audio detector and microphone controller with deterministic audio.
// No browser, recording, permission prompt, physical device, or network is used.
'use strict'
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
let now=0,callback,source=[],active=false,ended=false,stored
const elements=new Map()
function element(){
  return {value:'',textContent:'',style:{},hidden:false,checked:false,children:[],dataset:{},
   classList:{add(){},remove(){},toggle(){}},add(){},setAttribute(){},replaceChildren(){},
   querySelector(){return element()},querySelectorAll(){return []},append(){},
   getBoundingClientRect(){return {top:0,bottom:500}}}
}
function $(key){if(!elements.has(key))elements.set(key,element());return elements.get(key)}
$('#cards').children=Array.from({length:4},element)
$('#match').value='all';$('#autoStep').checked=true
const micTrack={stop(){ended=true}}
const mic={getTracks:()=>[micTrack],getAudioTracks:()=>[micTrack]}
let roomNoise=true
class Audio{
  constructor(){this.sampleRate=44100;this.state='running'}
  async resume(){}
  createMediaStreamSource(){return {connect(){},disconnect(){}}}
  createAnalyser(){return {disconnect(){},getFloatTimeDomainData(v){
    v.fill(0)
    if(roomNoise){for(let k=0;k<v.length;k++)v[k]=.00006*(k%2?1:-1);return}
    for(const key of source){
      const omega=2*Math.PI*442*2**((key-69)/12)/44100
      for(let k=0;k<v.length;k++)v[k]+=.07*Math.sin(k*omega)+.02*Math.sin(2*k*omega)
    }
  }}}
  async close(){this.state='closed';active=false}
}
const scope={bassColor:'#00816d',console,Math,Float32Array,Uint16Array,performance:{now:()=>now},
  window:{addEventListener(){},isSecureContext:true,AudioContext:Audio},
  document:{body:element(),addEventListener(){}},navigator:{mediaDevices:{getUserMedia:async cfg=>{
    assert.equal(cfg.video,false);active=true;return mic
  }}},localStorage:{getItem(){return null},setItem(k,v){stored=JSON.parse(v)}},
  setInterval(f){callback=f;return 7},clearInterval(){callback=null},clearTimeout(){},
  $: $,el:element,opt:element,innerHeight:800,quiz:false,known:new Set(),
  panel:element(),player:null,stopPlayer(){}}
const code=['music','patterns','pitch','ear'].map(f=>fs.readFileSync(f+'.js','utf8')).join('\n')
vm.runInNewContext(code+'\n;leftOnly=true;pattern="waltz";const seq=preset(0);function render(){Ear.refresh(seq.map(c=>viewChord(c)))}Ear.init()',scope)
const frames=(pitches,n)=>{source=pitches;for(let j=0;j<n;j++){now+=40;callback()}}
;(async()=>{
  $('#listen').onclick()
  for(const card of $('#cards').children){
    const stub={selectAll(){return this},classed(){return this},remove(){return this}}
    card.piano={b:stub,layer:stub,all:[]}
  }
  $('#tune').onclick()
  await $('#runCal').onclick()
  assert(active)
  frames([],61)
  roomNoise=false
  frames([62],15)
  assert.equal(stored,undefined,'D4 must not pass C4 calibration')
  frames([60],15)
  assert(Math.abs(stored.pitchA-442)<.2)
  assert(stored.gate<-65&&stored.gate>-80)
  frames([],18);frames([48],6)
  assert.match($('#grade').textContent,/正确/)
  frames([],12);frames([52,53],6)
  assert.match($('#grade').textContent,/× F3/)
  assert.match($('#grade').textContent,/还差 G3/)
  frames([],12);frames([52,55],8)
  assert.match($('#grade').textContent,/正确/)
  frames([52,55],8)
  assert.equal($('#target').value,0)
  frames([],12)
  assert.equal($('#target').value,0,'Beat 3 needs a fresh attack')
  frames([52,55],8);frames([],12)
  assert.equal($('#target').value,1)
  $('#match').value='each';$('#match').onchange()
  frames([47],6);frames([],13);frames([50],6);frames([],8);frames([55],6)
  assert.match($('#grade').textContent,/正确/)
  frames([],12)
  $('#match').value='all';$('#match').onchange()
  vm.runInNewContext("pattern='custom';customConfig('123432','triplet');slotFloor=4;voicing='open';steps=[];render();Ear.choose(0,0)",scope)
  frames([],15)
  for(const key of [48,55,60,64,60,55]){
    frames([key],7)
    assert.match($('#grade').textContent,/正确/)
    frames([],12)
  }
  assert.equal($('#target').value,1)
  vm.runInNewContext("seq[0]=parseToken('C13');leftOnly=false;customConfig('1234567');slotFloor=7;voicing='stack';steps=[];render();Ear.choose(0,0)",scope)
  frames([],15)
  for(const key of [48,52,55,58,62,65,69]){
    frames([key],7)
    assert.match($('#grade').textContent,/正确/)
    frames([],12)
  }
  assert.equal($('#target').value,1)
  $('#autoStep').checked=false
  vm.runInNewContext("seq[0]=parseToken('C');leftOnly=true;pattern='block';slotFloor=0;voicing='stack';steps=[];render();Ear.choose(0,0)",scope)
  frames([],15)
  frames([52,55],8)
  assert.doesNotMatch($('#grade').textContent,/实弹/)
  frames([],12)
  frames([52,55,60],9)
  assert.match($('#grade').textContent,/实弹 C\/E · 最低音 E3 · 第一转位 · 047 → 038/)
  assert.match($('#grade').textContent,/还差 C3/)
  frames([],12)
  frames([48,52,55],10)
  assert.match($('#grade').textContent,/实弹 C · 最低音 C3 · 原位/)
  assert.match($('#grade').textContent,/正确/)
  $('#shut').onclick()
  assert(ended&&!active&&!callback)
  console.log('Listener passed: mock permission, room gate, wrong reference, 442 Hz, wrong key, repeated waltz attacks, sequential matching, 123432, C13, live C/E, stream shutdown.')
})().catch(e=>{console.error(e);process.exitCode=1})
