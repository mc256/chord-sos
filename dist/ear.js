'use strict'
const Ear=(()=>{
 const MIN_A=415,MAX_A=466,storage='piano.ear.1'
 let opened=false,mode='idle',ctx=null,stream=null,node=null,input=null,timer,reader,buffer,pass=0
 let target=0,part=0,models=[],practice=[],keys=[],decided=false,successAt=0,advanceTimer,mutedUntil=0
 let pitchA=440,gate=-58,cal=null,signal=new Pitch.Stable(),recent=[],lastStrike=0,silenceAt=0,quietStart=0,stepReady=true
 let previous='',trackTime=0,prevKey=null,painted='',lastSeen=0
 const isOpen=()=>opened
 const cardFor=i=>$('#cards').children[i]
 const ev=()=>practice[target][part]
 const current=()=>ev().tones.map(t=>t.midi)
 const noteText=m=>ev().tones.find(t=>t.midi===m)?.full||Pitch.note(m)
 function info(v){if($('#sourceInfo').textContent!==v)$('#sourceInfo').textContent=v}
 function guide(v){if($('#guide').textContent!==v)$('#guide').textContent=v}
 function storeTune(){
  try{localStorage.setItem(storage,JSON.stringify({pitchA,gate}))}catch{}
  tuneUI()
 }
 function tuneUI(){
  $('#gate').value=gate;$('#referenceHz').value=pitchA.toFixed(1)
  $('#gateValue').textContent=gate+' dB';$('#threshold').style.left=((gate+90)/90*100)+'%'
 }
 function settings(){
  try{
   const obj=JSON.parse(localStorage.getItem(storage))
   if(obj&&Number.isFinite(obj.pitchA)&&obj.pitchA>=MIN_A&&obj.pitchA<=MAX_A)pitchA=obj.pitchA
   if(obj&&Number.isInteger(obj.gate)&&obj.gate>=-80&&obj.gate<=-22)gate=obj.gate
  }catch{}
  tuneUI()
 }
 function buttons(){
  const running=mode==='mic',pending=mode==='pending',pads=mode==='pads'
  $('#listen').setAttribute('aria-expanded',String(opened))
  $('#listenText').textContent=running?'正在收音':opened?'关闭听辨':'听辨练习'
  $('#power span').textContent=running?'停止收音':pending?'取消请求':'开启麦克风'
  $('#power').classList.toggle('red',running)
  $('#meterBox').hidden=!running
  $('#runCal').textContent=cal?'取消校准':running?'开始校准':'开启并校准'
  $('#runCal').disabled=pending
  $('#pads').setAttribute('aria-pressed',String(pads))
  $('#tune').setAttribute('aria-expanded',String(!$('#calPanel').hidden))
  $('#match').disabled=pads||!!cal
  $('#referenceHz').disabled=$('#gate').disabled=!!cal
  document.body.classList.toggle('pads',pads)
 }
 function attach(card,b,g){
  const i=+card.dataset.i
  card.piano={...g,b,layer:b.append('g').attr('class','keyMarks').attr('pointer-events','none')}
  const root=b.node()
  b.attr('role','group')
  b.selectAll('[data-piano]').attr('aria-label',m=>'第 '+(i+1)+' 组琴键 '+Pitch.note(m)).attr('role','button').attr('tabindex',mode==='pads'?0:-1)
  .on('keydown',function(m){if(d3.event.key==='Enter'||d3.event.key===' '){d3.event.preventDefault();d3.event.stopPropagation();if(mode==='pads')manual(i,m)}})
  root.addEventListener('click',e=>{
   if(mode!=='pads'&&mode!=='mic')return
   const key=e.target.closest('[data-piano],[data-midi]')
   e.stopPropagation()
   if(i!==target)choose(i,steps[i]||0)
   if(mode==='pads'&&key)manual(i,+(key.dataset.piano||key.dataset.midi))
  },true)
 }
 function clearMarks(card){
  if(!card?.piano)return
  card.piano.layer.selectAll('*').remove()
  card.piano.b.selectAll('[data-piano]').classed('okkey',false).classed('badkey',false)
 }
 // Identify an inversion only in the context of a complete set of chord
 // tones. Keep pitch detection and exact-octave grading independent.
 function detectedChord(m,played){
  if(!played.length)return null
  const pc=new Set(played.map(k=>k%12)),lowest=Math.min(...played)
  if(!m.ref.every(t=>pc.has(t.midi%12)))return null
  const spelling=[...m.ref,...m.cur,...(m.low?[m.low]:[])]
  const tones=[]
  for(const k of played){
   const t=spelling.find(x=>x.midi%12===k%12)
   if(!m.ref.some(x=>x.midi%12===k%12)&&k%12!==lowest%12)return null
   if(t)tones.push(shiftTone(t,(k-t.midi)/12))
   else{
    const full=Pitch.note(k)
    tones.push({midi:k,full,name:full.replace(/[0-9]+$/,'')})
   }
  }
  return bassReading(m,tones)
 }
 function paint(){
  const card=cardFor(target)
  if(!card?.piano)return
  const want=current(),extra=keys.filter(k=>!want.includes(k)),got=keys.filter(k=>want.includes(k))
  const id=[target,part,keys.join(','),decided,mode].join('|')
  if(id===painted)return
  painted=id
  clearMarks(card)
  const {H,b,center,all,layer,kw}=card.piano
  b.selectAll('[data-piano]').classed('okkey',m=>got.includes(m)).classed('badkey',m=>extra.includes(m))
  for(const k of keys){
    if(!all.includes(k))continue
    const ok=want.includes(k),dark=isDark(k)
    const g=append(layer,'g',{transform:'translate('+center(k)+','+(dark?H*.21:H*.668)+') scale('+Math.min(1.1,kw/15)+')'})
    append(g,'circle',{r:7,fill:ok?'#007355':'#c11f39',stroke:'white','stroke-width':1})
    append(g,'path',{d:ok?'M-3.7 0L-1.2 2.8L3.9 -2.7':'M-2.8 -2.8L2.8 2.8M2.8 -2.8L-2.8 2.8',stroke:'white','stroke-width':2,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'})
  }
  const title=card.querySelector('.practicePick')
  const prefix=(pattern==='block'?'':ev().caption+' · ')
  title.textContent=prefix+(decided?'✓ 正确':extra.length?'× 多弹 '+extra.map(Pitch.note).join(' '):'已对 '+got.length+' / '+want.length)
  title.classList.toggle('exact',decided);title.classList.toggle('mistake',extra.length>0)
  const missing=want.filter(k=>!got.includes(k))
  const desc=[]
  if(keys.length&&(!quiz||known.has(target))){
   const heard=detectedChord(models[target],keys)
   if(heard)desc.push('实弹 '+heard.label+' · 最低音 '+heard.low.full+' · '+heard.inversion+' · '+heard.before+' → '+heard.after)
  }
  if(got.length)desc.push('✓ '+got.map(noteText).join(' '))
  if(extra.length)desc.push('× '+extra.map(Pitch.note).join(' '))
  if(keys.length&&missing.length&&(!quiz||known.has(target)))desc.push('还差 '+missing.map(noteText).join(' '))
  if(decided)desc.push($('#autoStep').checked&&mode==='mic'?'正确，松键后继续':'正确')
  $('#grade').textContent=desc.join('　')
  $('#grade').className='outcome'+(extra.length?' bad':decided?' success':'')
 }
 function reset(){
  clearTimeout(advanceTimer);decided=false;keys=[];painted='';lastStrike=0;quietStart=0
  recent=[];signal.clear();prevKey=null;silenceAt=0;stepReady=true;successAt=0
  if(opened&&practice.length)paint()
 }
 function choose(i,j=0,scroll=false){
  if(!opened||!practice.length)return
  const old=cardFor(target)
  if(old){
   old.classList.remove('listening');clearMarks(old)
   const btn=old.querySelector('.practicePick')
   if(btn){btn.textContent='练这一组';btn.className='practicePick'}
  }
  target=Math.min(Math.max(i,0),practice.length-1)
  part=Math.max(0,Math.min(j,practice[target].length-1));steps[target]=part
  const card=cardFor(target)
  card.classList.add('listening')
  $('#target').value=target
  markStep(target,part);reset()
  if(scroll){
   const r=card.getBoundingClientRect()
   if(r.bottom>innerHeight+10||r.top<0)card.scrollIntoView({behavior:'smooth',block:'nearest'})
  }
 }
 function refresh(list){
  if(!opened)return
  models=list;practice=list.map(m=>phrase(m))
  const menu=$('#target');menu.replaceChildren()
  models.forEach((m,i)=>{
   menu.add(opt('第 '+(i+1)+' 组 · '+(m.displayLabel||m.label),i))
   const card=cardFor(i),pick=el('button','practicePick',{'aria-label':'练习第 '+(i+1)+' 组 '+(m.displayLabel||m.label)})
   pick.textContent='练这一组'
   pick.onclick=()=>{stopPlayer();choose(i,steps[i]||0)}
   card.append(pick)
  })
  choose(Math.min(target,seq.length-1),steps[target]||0)
 }
 function advance(){
  if(!opened||!decided||!$('#autoStep').checked)return
  const next=part+1<practice[target].length
  choose(next?target:(target+1)%seq.length,next?part+1:0,true)
  if(mode==='mic'){stepReady=false;quietStart=0}
 }
 function evaluate(received,now){
  keys=Array.from(new Set(received)).sort((a,b)=>a-b)
  const want=current(),match=want.length===keys.length&&keys.every(x=>want.includes(x))
  if(match&&!successAt)successAt=now
  if(!match){successAt=0;decided=false;clearTimeout(advanceTimer)}
  if(match&&!decided&&(mode==='pads'||now-successAt>=72||$('#match').value==='each')){
   decided=true
   if(mode==='pads'&&$('#autoStep').checked)advanceTimer=setTimeout(advance,750)
  }
  paint()
 }
 function manual(i,m){
  if(mode!=='pads'||cal)return
  stopPlayer()
  if(target!==i)choose(i,steps[i]||0)
  const down=!keys.includes(m)
  evaluate(down?[...keys,m]:keys.filter(k=>k!==m),performance.now())
  if(down)sound([m],.58)
 }
 function hush(seconds){
  if(mode!=='mic')return
  mutedUntil=performance.now()+seconds*1000;reset()
  if(cal){cancelCal();guide('网页示范会影响校准，请等播放结束后重试。')}
 }
 function release(){
  pass++;clearInterval(timer);timer=0
  if(stream)stream.getTracks().forEach(t=>{t.onended=null;t.stop()})
  if(input)try{input.disconnect()}catch{}
  if(node)try{node.disconnect()}catch{}
  if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{})
  ctx=stream=input=node=reader=buffer=null;mode='idle';cal=null;mutedUntil=0
  $('#level').style.width='0';$('#pitchInfo').textContent='等待收音';$('#pitchName').textContent='C4'
  $('#needle').style.left='50%'
  buttons();reset()
 }
 function off(message){
  release();info(message||'已停止收音。');guide('保持安静 2 秒，再单独弹中央 C（C4）并保持约 1 秒。')
  if(opened)render()
 }
 async function start(withCal){
  if(mode==='pending'){off('已取消。');return}
  if(mode==='mic'){if(withCal)beginCal();else off();return}
  stopPlayer();release()
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){
   off('无法访问麦克风。请在浏览器中直接打开 HTTPS 网页，或用屏幕试弹。');return
  }
  mode='pending';buttons();render();info('请在浏览器中允许麦克风权限。')
  const ticket=pass
  try{
   const Context=window.AudioContext||window.webkitAudioContext
   if(!Context)throw Error('音频不可用')
   ctx=new Context()
   const waking=ctx.resume().catch(()=>{})
   const mic=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false})
   if(ticket!==pass){mic.getTracks().forEach(t=>t.stop());return}
   stream=mic
   stream.getAudioTracks().forEach(t=>t.onended=()=>{if(ticket===pass)off('麦克风已断开，重新开启即可。')})
   await waking
   if(ticket!==pass)return
   if(ctx.state!=='running'){off('音频已暂停。请重新开启麦克风。');return}
   reader=new Pitch.Reader(ctx.sampleRate)
   buffer=new Float32Array(reader.bufferSize)
   input=ctx.createMediaStreamSource(stream);node=ctx.createAnalyser()
   node.fftSize=reader.bufferSize;node.smoothingTimeConstant=0
   input.connect(node)
   mode='mic';buttons();render();info('正在听，请弹本组演奏键。')
   if(withCal)beginCal()
   timer=setInterval(frame,40)
  }catch(e){
   if(ticket!==pass)return
   const errors={NotAllowedError:'没有获得权限。请用浏览器单独打开网页，在地址栏的站点设置中允许麦克风后重试。',NotFoundError:'没有找到麦克风，请检查输入设备。',NotReadableError:'麦克风正被占用或未就绪，请检查输入设备。',SecurityError:'此窗口限制收音，请单独打开 HTTPS 网页。'}
   off(errors[e.name]||'麦克风无法启动，请检查设备和权限，或用屏幕试弹。')
  }
 }
 function beginCal(){
  stopPlayer();reset();mutedUntil=0
  cal={phase:'room',start:performance.now(),levels:[],pitches:[]}
  buttons();guide('第 1 步　请保持安静，正在测量环境底噪。')
 }
 function cancelCal(){
  cal=null;buttons();reset()
  guide('已取消校准，保留原来的设置。')
 }
 function calibrate(data,t){
  const elapsed=t-cal.start
  if(cal.phase==='room'){
   if(elapsed>300)cal.levels.push(data.db)
   info('环境采样 · '+Math.max(0,(2300-elapsed)/1000).toFixed(1)+' 秒')
   if(elapsed<2300||!cal.levels.length)return
   const db=Pitch.median(cal.levels)
   if(db>-32||db<=-117){
    cancelCal();guide(db>-32?'环境声音偏大，请安静后重试。':'没有收到输入信号，请检查麦克风是否静音。');return
   }
   cal.phase='reference';cal.start=t;cal.gate=Pitch.gateFor(db)
   guide('第 2 步　现在请单独弹中央 C（C4），保持约 1 秒。')
   return
  }
  if(elapsed>22000){cancelCal();guide('未测到稳定的中央 C，保留之前的数值。请重新校准。');return}
  const n=data.notes[0],f=n?.freq||0
  if(data.max>=.995||data.notes.length!==1||data.db<cal.gate||Math.abs(Pitch.cents(f,Pitch.hz(60)))>70){
   cal.pitches=[]
   info(data.max>=.995?'音量过大，请轻弹':data.notes.length?'请只弹中央 C4':'等候中央 C4')
   return
  }
  cal.pitches.push(Pitch.refA(f,60))
  if(cal.pitches.length>13)cal.pitches.shift()
  info('中央 C · '+f.toFixed(1)+' Hz')
  if(cal.pitches.length<12||Math.max(...cal.pitches)-Math.min(...cal.pitches)>2.1)return
  gate=cal.gate;pitchA=Math.round(Pitch.median(cal.pitches)*10)/10
  cal=null;storeTune();buttons();reset()
  guide('校准完成。标准音 A4 为 '+pitchA.toFixed(1)+' Hz，收音门限为 '+gate+' dB。可以开始练琴了。')
  mutedUntil=t+420;stepReady=false
 }
 function tuneDisplay(data){
  const loudest=data.notes.slice().sort((a,b)=>b.amp-a.amp)[0]
  $('#pitchName').textContent=loudest?Pitch.note(loudest.midi):'—'
  $('#pitchInfo').textContent=loudest?loudest.freq.toFixed(1)+' Hz · '+(loudest.cents>=0?'+':'')+Math.round(loudest.cents)+' 音分':'未测到稳定音高'
  $('#needle').style.left=loudest?Math.min(98,Math.max(2,50+loudest.cents))+'%':'50%'
 }
 function frame(){
  if(!node||mode!=='mic')return
  const now=performance.now()
  if(player||now<mutedUntil){info('示范期间暂停判定');return}
  if(ctx.state!=='running'){off('收音被系统暂停，请重新开启。');return}
  node.getFloatTimeDomainData(buffer)
  const data=reader.read(buffer,cal?440:pitchA,cal?.gate??gate)
  if(now-trackTime>90){
   trackTime=now
   $('#level').style.width=Math.max(0,Math.min(100,(data.db+90)/90*100))+'%'
   $('#db').textContent=Math.max(-99,Math.round(data.db))+' dB'
   if(!$('#calPanel').hidden)tuneDisplay(data)
  }
  if(cal){calibrate(data,now);return}
  if(panel.open)return
  if(!stepReady){
   if(data.notes.length)quietStart=0
   else if(!quietStart)quietStart=now
   if(quietStart&&now-quietStart>=35)stepReady=true
   else{info('松开琴键和踏板后继续');return}
  }
  const stable=signal.update(data.notes,now)
  const roll=$('#match').value==='each'
  if(!stable.length){
   if(!silenceAt)silenceAt=now
   if(now-silenceAt>50)prevKey=null
   if(decided&&$('#autoStep').checked&&now-silenceAt>=100){advance();return}
   if(!roll&&keys.length&&now-lastStrike>900){evaluate([],now)}
   if(roll&&keys.length&&!decided&&now-lastStrike>1250&&keys.some(m=>!current().includes(m)))reset()
   info(data.max>.995?'输入过大，请轻弹':roll?'逐个弹出目标音，每次请松键。':'正在听 · 请弹高亮组的演奏键')
   return
  }
  const single=stable.length===1?stable[0]:null
  info(data.max>.995?'输入过大，请轻弹':single?Pitch.note(single.midi)+' · '+single.freq.toFixed(1)+' Hz':'听到 '+stable.map(n=>Pitch.note(n.midi)).join(' '))
  if(roll){
   if(single&&prevKey!==single.midi){
    if(decided)reset()
    lastStrike=now;prevKey=single.midi
    evaluate([...keys,single.midi],now)
   }else if(!single)info('逐音模式 · 请一次只弹一个音')
  }else{
   if(silenceAt&&now-silenceAt>60)successAt=0
   if(!decided||!$('#autoStep').checked) evaluate(stable.map(n=>n.midi),now)
   lastStrike=now
  }
  silenceAt=0
 }
 function toggle(flag){
  stopPlayer()
  if(!flag){release();$('#calPanel').hidden=true}
  opened=flag;$('#audition').hidden=!opened
  buttons();info('开启麦克风或选择屏幕试弹。✓ 匹配，× 多弹。');render()
 }
 function init(){
  settings()
  $('#listen').onclick=()=>toggle(!opened)
  $('#shut').onclick=()=>toggle(false)
  $('#power').onclick=()=>start(false)
  $('#tune').onclick=()=>{if(cal)cancelCal();$('#calPanel').hidden=!$('#calPanel').hidden;buttons()}
  $('#pads').onclick=()=>{
   const was=mode==='pads'
   release();stopPlayer();mode=was?'idle':'pads'
   if(!was)$('#calPanel').hidden=true
   buttons();render();info(was?'已退出试弹。':'点击下排演奏键选音，再点一次取消。✓ 匹配，× 多弹。')
  }
  $('#runCal').onclick=()=>cal?cancelCal():start(true)
  $('#referenceHz').onchange=e=>{pitchA=Math.round(Math.max(MIN_A,Math.min(MAX_A,Number(e.target.value)||440))*10)/10;storeTune();reset()}
  $('#gate').oninput=e=>{gate=Number(e.target.value);storeTune();reset()}
  $('#resetTune').onclick=()=>{if(cal)cancelCal();gate=-58;pitchA=440;storeTune();reset();guide('已恢复 A4 = 440 Hz。保持安静后可重新校准。')}
  $('#target').onchange=e=>{stopPlayer();choose(Number(e.target.value),0,true)}
  $('#resetKeys').onclick=()=>{stopPlayer();reset()}
  $('#autoStep').onchange=reset;$('#match').onchange=reset
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&['mic','pending'].includes(mode))off('离开页面时已停止收音，请重新开启。')})
  window.addEventListener('pagehide',()=>{if(opened)off('收音已关闭。')})
 }
 return {init,isOpen,attach,refresh,choose,hush}
})()
