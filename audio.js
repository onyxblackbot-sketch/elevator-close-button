let ctx,master,muted=false;
try{muted=localStorage.getItem('elevator-muted')==='1'}catch{}
export function unlock(){
  try{
    if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=muted?0:.23;master.connect(ctx.destination)}
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
}
export function toggle(){muted=!muted;if(master)master.gain.setTargetAtTime(muted?0:.23,ctx.currentTime,.012);try{localStorage.setItem('elevator-muted',muted?'1':'0')}catch{}}
export function silent(){return muted}
const sounds={
  tap:[[550,120,.041,'square'],[180,75,.055,'triangle']],
  motor:[[76,123,.27,'sawtooth',0,.15],[85,144,.31,'triangle',.02,.3]],
  slam:[[137,37,.29,'sawtooth',0,.85],[760,65,.105,'square',0,.33],[110,42,.37,'sine',.045,1]],
  bonk:[[154,490,.12,'triangle'],[480,99,.29,'sine',.09]],
  jam:[[351,240,.12,'square'],[821,436,.17,'triangle',.025]],
  whoosh:[[170,1000,.13,'sawtooth',0,.32],[990,95,.28,'triangle',.1]],
  honk:[[240,369,.13,'sawtooth'],[320,186,.155,'sawtooth',.145]],
  siren:[[670,880,.17,'square',0,.32],[670,920,.2,'square',.23,.34]],
  ding:[[858,852,.31,'sine'],[632,604,.46,'sine',.17]],
  victory:[[523,523,.15,'triangle'],[659,659,.15,'triangle',.13],[784,784,.16,'triangle',.26],[1047,1047,.36,'triangle',.39]],
  fired:[[740,785,.15,'square',0,.32],[554,554,.15,'triangle',.17],[392,392,.17,'triangle',.33],[330,140,.39,'sawtooth',.49,.4]]
};
export function play(key,pitch=1){
  if(!ctx||muted||ctx.state!=='running')return;
  for(const [from,to,len,wave,delay=0,volume=.55] of sounds[key]){
    const o=ctx.createOscillator(),e=ctx.createGain(),t=ctx.currentTime+delay;o.type=wave;
    o.frequency.setValueAtTime(from*pitch,t);o.frequency.exponentialRampToValueAtTime(to*pitch,t+len);
    e.gain.setValueAtTime(.001,t);e.gain.exponentialRampToValueAtTime(volume,t+.005);e.gain.exponentialRampToValueAtTime(.001,t+len);
    o.connect(e);e.connect(master);o.start(t);o.stop(t+len+.01);o.onended=()=>{o.disconnect();e.disconnect()};
  }
}
