'use strict'
// The detector has no access to the score. Fit local maxima of a Hann-windowed
// spectrum, then reject weaker partials already explained by lower fundamentals.
const Pitch=(()=>{
 const hz=(m,a=440)=>a*2**((m-69)/12)
 const cents=(x,base)=>1200*Math.log2(x/base)
 const median=arr=>{const v=arr.slice().sort((a,b)=>a-b);return v[Math.floor(v.length/2)]}
 const refA=(freq,m)=>freq*2**((69-m)/12)
 const gateFor=db=>Math.max(-78,Math.min(-25,Math.round(db+10)))
 const note=m=>['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][m%12]+(Math.floor(m/12)-1)
 class Reader{
  constructor(rate){
   this.rate=rate
   this.stride=Math.max(1,Math.round(rate/11025))
   this.windowSize=Math.min(Math.round(.194*rate/this.stride),Math.floor(32768/this.stride))
   this.bufferSize=Math.min(32768,2**Math.ceil(Math.log2(this.windowSize*this.stride)))
   const n=this.n=8192
   this.bin=rate/this.stride/n
   this.win=Float32Array.from({length:this.windowSize},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(this.windowSize-1)))
   this.re=new Float32Array(n);this.im=new Float32Array(n);this.mag=new Float32Array(n/2)
   this.sin=Float32Array.from({length:n/2},(_,i)=>-Math.sin(2*Math.PI*i/n))
   this.cos=Float32Array.from({length:n/2},(_,i)=>Math.cos(2*Math.PI*i/n))
   const rev=this.rev=new Uint16Array(n)
   for(let i=1;i<n;i++)rev[i]=(rev[i>>1]>>1)|((i&1)?n>>1:0)
  }
  read(samples,a=440,gate=-58){
   const {n,re,im,win,windowSize:length,stride,bin,mag,rev,sin,cos}=this
   let energy=0,mean=0,max=0
   const start=samples.length-length*stride
   for(let i=start;i<samples.length;i++){const x=samples[i];energy+=x*x;mean+=x;max=Math.max(max,Math.abs(x))}
   mean/=length*stride
   const db=10*Math.log10(Math.max(1e-12,energy/(length*stride)-mean*mean))
   if(db<gate)return {db,max,notes:[]}
   re.fill(0);im.fill(0)
   let cursor=start
   for(let i=0;i<length;i++){
    let v=0
    for(let j=0;j<stride;j++)v+=samples[cursor++]
    re[rev[i]]=(v/stride-mean)*win[i]
   }
   for(let size=2;size<=n;size*=2){
    const half=size/2,inc=n/size
    for(let p=0;p<n;p+=size){
     for(let j=0,k=0;j<half;j++,k+=inc){
      const x=p+j,y=x+half,r=cos[k]*re[y]-sin[k]*im[y],v=sin[k]*re[y]+cos[k]*im[y]
      re[y]=re[x]-r;im[y]=im[x]-v;re[x]+=r;im[x]+=v
     }
    }
   }
   let strongest=0,sum=0
   const end=Math.min(mag.length-2,Math.floor(4500/bin))
   for(let i=0;i<=end+1;i++){
    const v=mag[i]=Math.sqrt(re[i]*re[i]+im[i]*im[i])*4/length
    if(i*bin>62&&i<end){sum+=v;strongest=Math.max(strongest,v)}
   }
   const noise=sum/end
   if(strongest<noise*7)return {db,max,notes:[]}
   const peaks=[]
   for(let i=Math.ceil(61/bin);i<end;i++){
    const b=mag[i];if(b<Math.max(noise*2.5,.025*strongest)||b<mag[i-1]||b<=mag[i+1])continue
    const l=Math.log(Math.max(1e-12,mag[i-1]/b)),r=Math.log(Math.max(1e-12,mag[i+1]/b))
    const off=.5*(l-r)/(l+r||1)
    const freq=bin*(i+off),midi=Math.round(69+12*Math.log2(freq/a))
    peaks.push({freq,midi,amp:b,cents:cents(freq,hz(midi,a))})
   }
   const found=[]
   for(const p of peaks){
    if(p.midi<36||p.midi>96||Math.abs(p.cents)>44||p.amp<Math.max(.082*strongest,noise*4.2))continue
    const partial=h=>peaks.find(t=>Math.abs(t.freq-p.freq*h)<Math.max(3.55,p.freq*h*(.005+.00065*h)))
    const second=partial(2),third=partial(3)
    if(p.amp<strongest*.15&&!second&&!third)continue
    if(p.freq<150&&Math.abs(p.cents)>30&&!second&&!third)continue
    let explained=false
    for(const low of found){
     const h=Math.round(p.freq/low.freq)
     if(h<1||Math.abs(p.freq-h*low.freq)>Math.max(4,p.freq*(.006+.0007*h)))continue
     if(h===1||h>5){explained=true;break}
     const ratio=h===2?.90:h===3?.66:h===4?.47:.38
     if(p.amp<low.amp*ratio||(!second&&!third&&h>2)){
      explained=true;break
     }
    }
    if(!explained)found.push(p)
   }
   const notes=found.sort((x,y)=>y.amp-x.amp).slice(0,9).sort((x,y)=>x.midi-y.midi)
   return {db,max,notes}
  }
 }
 // Demand two distinct frames before adding a note and tolerate a short dropout.
 class Stable{
  constructor(){this.frames=new Map()}
  clear(){this.frames.clear()}
  update(notes,t){
   const found=new Set(notes.map(z=>z.midi))
   for(const [k,v] of this.frames)if((!v.on&&!found.has(k))||t-v.last>115)this.frames.delete(k)
   for(const z of notes){
    const v=this.frames.get(z.midi)||{first:t,on:false}
    v.last=t;v.tone=z;v.on=v.on||t-v.first>=29;this.frames.set(z.midi,v)
   }
   return [...this.frames.values()].filter(v=>v.on).map(v=>v.tone).sort((x,y)=>x.midi-y.midi)
  }
 }
 return {Reader,Stable,hz,cents,median,gateFor,note,refA}
})()
