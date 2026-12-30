const waves=[
  ['普通女上班族','再一秒就打卡！',['ol'],[3.4]],
  ['伸腳卡門姊','我的鞋先上！',['foot'],[3.9],'foot'],
  ['飛天丟包千金','包包，幫我佔位！',['handbag'],[4.0],'handbag'],
  ['滑壘女業務','安全上壘！',['ol','slide'],[4.1,4.2]],
  ['狂奔新娘','捧花要遲到了！',['bride'],[4.6]],
  ['掃地機器人騎士','讓一下，吸力全開！',['vacuum','ol'],[5.0,4.4]],
  ['紙箱偽裝快遞妹','你的包裹自己來了！',['box','foot'],[4.45,4.25],'box'],
  ['暴走白鵝軍團','嘎！嘎！嘎！',['goose','goose','goose','goose','goose'],[4.8,4.6,5.2,4.5,4.9]],
  ['女子馬拉松大軍','終點線在電梯裡！',['marathon','marathon','marathon','marathon','marathon','handbag'],[4.8,5.0,4.75,5.1,4.9,4.8],'handbag'],
  ['講電話的女上司','等我。考績還沒送。',['boss'],[4.8],'boss']
];
export const floors=waves.map(([name,call,types,speeds,jammer])=>({name,call,types,speeds,jammer}));
const hits={foot:3,box:3,handbag:4,boss:5};
const jamAt={foot:3.7,box:4.8,handbag:10,boss:7.2};
const lanes=[0,-1.03,1.08,-1.66,1.7,-.53];
export function fresh(){
  return {screen:'title',waveIndex:-1,floor:0,doorClose:0,jammed:false,jamTapsLeft:0,deniedCount:0,combo:0,maxCombo:0,closeCalls:0,lives:3,bossOutcome:null,endingId:null,runners:[],score:0,phase:'idle',clock:0,events:[]};
}
function event(s,kind,data={}){s.events.push({kind,...data})}
export function enter(s,idx,arriving=false){
  const w=floors[idx];
  Object.assign(s,{screen:'play',waveIndex:idx,floor:idx+1,phase:arriving?'opening':'run',beat:0,doorClose:arriving?1:0,velocity:0,lastTap:-10,jamUsed:false,jammed:false,jamTapsLeft:0,slow:0,travel:false,age:0});
  s.runners=w.types.map((type,i)=>({type,x:lanes[i],z:23.0+(i%3)*.65+Math.floor(i/3)*.6,speed:w.speeds[i],status:'running',stun:0}));
  event(s,'wave');
}
function checkJam(s){
  const type=floors[s.waveIndex].jammer;
  if(!type||s.jamUsed)return;
  const index=s.runners.findIndex(r=>r.type===type),r=s.runners[index];
  if(r.z>jamAt[type]&&s.doorClose<.64)return;
  Object.assign(s,{jamUsed:true,jammed:true,jamTapsLeft:hits[type],jamIndex:index,jamAge:0,doorClose:Math.min(.72,s.doorClose)});
  event(s,'jam',{index,type,z:r.z});
  if(type==='foot'||type==='box')r.status='lunging';
}
function latch(s){
  s.doorClose=1;s.velocity=0;s.phase='slam';s.beat=0;s.combo++;s.maxCombo=Math.max(s.combo,s.maxCombo);
  s.deniedCount+=s.runners.length;
  const closest=Math.min(...s.runners.map(r=>r.z));const close=closest<=2.6;
  if(close){s.closeCalls++;s.slow=.2;}
  s.score+=100*s.runners.length+25*s.combo+(close?250:0);
  if(s.floor===10)s.bossOutcome='slammed';
  event(s,'slam',{close});
  s.runners.forEach((r,index)=>{if(r.z<=2.5&&r.status!=='bounced'){r.status='clamped';event(s,'bounce',{index})}});
}
function checkDoor(s){
  checkJam(s);
  if(s.jammed){s.doorClose=Math.min(.72,s.doorClose);return}
  if(s.doorClose>=.995)latch(s);
}
export function push(s){
  if(s.screen!=='play'||s.phase!=='run')return;
  const gap=s.clock-s.lastTap,rapid=Math.max(0,Math.min(1,1-gap/.38));s.lastTap=s.clock;
  if(s.jammed){
    s.jamTapsLeft--;s.doorClose=Math.min(.72,s.doorClose+.085);event(s,'clank');
    if(!s.jamTapsLeft){
      const r=s.runners[s.jamIndex];s.jammed=false;r.status='bounced';r.stun=0;
      event(s,'eject',{index:s.jamIndex,type:r.type});s.velocity=.16;
    }
    return;
  }
  s.doorClose+=.095+.029*rapid;s.velocity=Math.min(.33,s.velocity+.09+.08*rapid);
  event(s,'tap',{rapid});checkDoor(s);
}
function barge(s,index){
  s.phase='barge';s.beat=0;s.velocity=0;s.lives--;s.combo=0;s.runners[index].status='entered';s.jammed=false;s.jamTapsLeft=0;
  if(s.floor===10)s.bossOutcome='entered';
  event(s,'barge',{index});
}
function finish(s){
  s.screen='result';s.phase='done';
  s.endingId=s.bossOutcome==='slammed'?(s.lives===3?'dictator':'fired'):s.bossOutcome==='entered'?(s.deniedCount>=14?'diplomat':'saint'):'sardine';
  event(s,'result');
}
export const titles={dictator:'終極電梯獨裁者（已被開除）',fired:'冷血關門魔人（明天收紙箱）',diplomat:'看臉色關門大師',sardine:'社恐崩潰沙丁魚',saint:'人間活菩薩電梯員'};
export function tick(s,dt,held=false){
  if(s.screen!=='play')return;
  s.clock+=dt;s.age+=dt;
  if(s.phase==='slam'||s.phase==='barge'){
    s.beat+=dt;s.slow=Math.max(0,s.slow-dt);
    if(s.phase==='barge'){s.doorClose=Math.max(0,s.doorClose-dt*1.8);const r=s.runners.find(r=>r.status==='entered');r.z-=dt*3.3;}
    const travelAt=s.phase==='slam'?.86:.75;
    if(s.beat>=travelAt){
      if(s.floor===10||s.lives===0){finish(s);return}
      if(!s.travel){s.travel=true;event(s,'travel')}
      s.doorClose=Math.min(1,s.doorClose+dt*3);
      if(s.beat>=travelAt+.48)enter(s,s.waveIndex+1,true);
    }
    return;
  }
  if(s.phase==='opening'){
    const duration=3.1;
    s.doorClose=Math.pow(Math.max(0,1-s.age/duration),2);
    if(s.doorClose<=0)s.phase='run';
  }
  if(s.jammed)s.jamAge+=dt;
  for(let i=0;i<s.runners.length;i++){
    const r=s.runners[i];
    if(r.status==='bounced'){
      r.stun+=dt;r.z+=dt*13;
      if(r.stun>1.05){r.status='running';event(s,'recover',{index:i});}
      continue;
    }
    let speed=r.type==='slide'&&r.z<11?5.6:r.speed;
    if(s.phase==='opening')speed*=s.floor===9?.53:.78;
    if(s.jammed&&i===s.jamIndex){
      if(r.status==='lunging')speed=Math.max(speed,(r.z-1.35)*8);
      if(r.z<=1.65&&s.jamAge<1.28)speed=0;
    }
    r.z=Math.max(.20,r.z-speed*dt);
    if(r.z<=.25&&s.doorClose<.85){barge(s,i);return}
  }
  if(s.phase!=='run')return;
  const recent=s.clock-s.lastTap<.15;
  s.velocity*=Math.exp(-8*dt);
  const drift=held?.12:recent?-.12:-.30;
  s.doorClose=Math.max(0,s.doorClose+(s.velocity+drift)*dt);
  checkDoor(s);
}
