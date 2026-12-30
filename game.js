import {fresh,enter,push,tick,floors,titles} from './rules.js';
import {makeScene} from './scene3d.js';
import * as audio from './audio.js';

const byId=id=>document.getElementById(id);
const cab=document.querySelector('.cab'), stage=byId('stage'), press=byId('press'), manual=byId('instructions');
let s=fresh(),view,heldBy=null,previous=0,burstUntil=0,bubbleUntil=0,flash=0,pressUntil=0,nextHonk=0,summary='',shareReset;
function screen(name){
  cab.dataset.screen=name;for(const id of ['title','play','result'])byId(id).hidden=id!==name;
}
function muteIcon(){
  const btn=byId('mute');btn.querySelector('use').setAttribute('href',audio.silent()?'#muted':'#volume');
  btn.setAttribute('aria-label',audio.silent()?'開啟音效':'靜音');btn.setAttribute('aria-pressed',String(audio.silent()));
}
muteIcon();byId('mute').onclick=()=>{audio.unlock();audio.toggle();muteIcon();audio.play('tap')};
const credits=byId('credits');
byId('show-credits').onclick=()=>credits.showModal();
byId('close-credits').onclick=()=>credits.close();
byId('help').onclick=()=>manual.showModal();byId('got-it').onclick=()=>manual.close();
function bubble(text,duration=1.3){
  byId('bubble').textContent=text;byId('bubble').hidden=false;bubbleUntil=s.clock+duration;
}
function burst(text,duration=.72,danger=false){
  const node=byId('burst');node.textContent=text;node.classList.toggle('danger',danger);node.hidden=false;burstUntil=s.clock+duration;
}
function text(id,value){const node=byId(id),v=String(value);if(node.textContent!==v)node.textContent=v}
function hud(){
  const opening=s.phase==='opening';
  press.classList.toggle('opening',opening);
  text('button-caption',opening?'開門中 ⋯ '+Math.max(1,Math.ceil(3.1-s.age)):s.phase==='slam'?'已鎖門':s.phase==='barge'?'被擠進來了':'狂點關門');
  text('outer-floor',byId('led-num').textContent);
  const n=Math.round(s.doorClose*100);
  text('percent',n+'%');byId('fill').style.transform='scaleX('+s.doorClose.toFixed(3)+')';
  byId('jam').hidden=!s.jammed;if(s.jammed)text('jam','卡門！再點 '+s.jamTapsLeft+' 下');
  text('denied',String(s.deniedCount).padStart(2,'0'));text('combo','連擊 × '+s.combo);
  const hearts=byId('hearts');
  if(hearts.dataset.lives!==String(s.lives)){
    hearts.dataset.lives=s.lives;hearts.setAttribute('aria-label','剩 '+s.lives+' 格');
    hearts.innerHTML=[0,1,2].map(i=>'<svg class="'+(i>=s.lives?'lost':'')+'"><use href="#slot"/></svg>').join('');
  }
}
const quotes={dictator:'你守住了空位，也空出了工位。',fired:'你關門的速度，比離職手續還快。',diplomat:'你只留了一格，剛好放得下考績。',sardine:'你搭的是電梯，還是沙丁魚罐頭？',saint:'你的一小步，是全辦公室的一大步。'};
function result(){
  heldBy=null;screen('result');const fired=s.bossOutcome==='slammed';
  byId('badge').src='./assets/result-'+(s.endingId==='fired'?'fired':'dictator')+'.webp';
  const headline='今天你拒絕了 '+s.deniedCount+' 個人！',outcome=fired?'已被開除':s.bossOutcome==='entered'?'求生欲滿點社畜':'尚未遇見';
  text('headline',headline);text('result-floor',String(s.floor).padStart(2,'0')+' F');
  text('tier',titles[s.endingId]);text('quote',quotes[s.endingId]);
  byId('stats').innerHTML=[['最高連擊',s.maxCombo+' 連'],['極限壓線',s.closeCalls+' 次'],['到達樓層',s.floor+' 樓'],['上司結局',outcome]].map(([key,val])=>'<div><dt>'+key+'</dt><dd>'+val+'</dd></div>').join('');
  summary='《電梯關門鍵 3D：誰也別想上來》\n'+headline+'\n'+titles[s.endingId]+'｜'+s.floor+' 樓｜最高 '+s.maxCombo+' 連｜極限壓線 '+s.closeCalls+' 次｜上司結局：'+outcome+'｜得分 '+s.score;
  text('share','複製戰績');audio.play(fired?'fired':'victory');
}
const ejected={foot:'鞋子比我先下班！',handbag:'我的包有回程票？！',shark:'這道門比我牙硬！',boss:'這筆算你的。'};
function events(){
  for(const e of s.events.splice(0)){
    switch(e.kind){
      case 'wave':{
        const w=floors[s.waveIndex];heldBy=null;flash=0;
        screen('play');view.resize();view.wave(s);
        text('wave-no',s.floor===10?'最終首領':s.floor+'F');text('wave-title',w.name);text('led-num',String(s.floor).padStart(2,'0'));
        document.querySelector('.stage-label').classList.toggle('boss',s.floor===10);
        byId('burst').hidden=true;bubble(w.call,s.phase==='opening'?2.8:1.7);
        text('hint',s.floor===1?'連點按鈕或畫面':'壓線關門有加分');
        if(s.floor===10){audio.play('siren');burst('警報！上司來電！',1.4,true)}
        else if(s.floor===8){audio.play('honk');nextHonk=s.clock+1.4}
        else audio.play('motor');
        break;
      }
      case 'tap':audio.play('tap',.92+e.rapid*.9);view.tap(false,s.doorClose);break;
      case 'jam':view.wedgeStart(e.type,e.index,e.z);audio.play('jam');bubble(e.type==='boss'?'公事包先開會。':'先借我卡一下！',1);break;
      case 'clank':view.tap(true,s.doorClose);audio.play('jam',1.04+(5-s.jamTapsLeft)*.09);break;
      case 'eject':view.eject();view.bounce(e.index,s.runners[e.index]);audio.play('whoosh');audio.play('bonk');bubble(ejected[e.type]);burst('彈飛！',.38);break;
      case 'bounce':view.bounce(e.index,s.runners[e.index]);audio.play('bonk');break;
      case 'recover':view.recover(e.index);break;
      case 'slam':heldBy=null;view.impact();audio.play('slam');flash=e.close?.86:.60;
        burst(e.close?'極限壓線！':'關門成功！',e.close?.93:.67);
        bubble(s.floor===10?'明天不用來了。':s.floor===8?'嘎——？！':e.close?'我的瀏海先進去了！':'我按的是開門耶！',.96);
        text('hint',e.close?'極限關門！加 250 分':'拒絕成功');break;
      case 'barge':heldBy=null;view.impact();audio.play('ding');burst('被擠進來了！',.7);
        bubble(s.floor===10?'考績的事，裡面談。':s.floor===8?'嘎！借過！':s.floor%2?'謝謝你等我～':'借過一下喔～',1.1);break;
      case 'travel':view.setFloor(s.floor+1);text('led-num',String(s.floor+1).padStart(2,'0'));audio.play('motor',1.15);break;
      case 'result':result();break;
    }
  }
}
function loadProgress(value){
  byId('load-bar').value=value;text('load-value',value+'%');
}
const ready=makeScene(byId('scene'),loadProgress).then(v=>{
  view=v;view.frame(0,s);byId('start').disabled=false;byId('loading').hidden=true;
  text('status-text','系統就緒');cab.classList.add('ready');
}).catch(error=>{
  text('status-text','載入失敗');byId('loading').hidden=true;byId('start').textContent='無法載入 3D';byId('start').disabled=true;throw error;
});
function begin(idx=0){
  audio.unlock();const run=()=>{
    if(manual.open)manual.close();if(credits.open)credits.close();clearTimeout(shareReset);s=fresh();previous=0;pressUntil=0;heldBy=null;enter(s,idx);events();hud();view.frame(0,s);
  };
  if(view)run();else return ready.then(run);
}
function tap(){
  if(!view||s.screen!=='play'||s.phase!=='run')return;
  audio.unlock();push(s);pressUntil=s.clock+.076;events();hud();
}
function down(e){
  if(e.button!==0||!e.isPrimary||heldBy!==null||s.phase!=='run')return;
  e.preventDefault();heldBy=e.pointerId;e.currentTarget.setPointerCapture?.(e.pointerId);tap();
}
for(const node of [stage,press]){
  node.addEventListener('pointerdown',down);
  node.oncontextmenu=e=>e.preventDefault();
  node.addEventListener('lostpointercapture',e=>{if(heldBy===e.pointerId)heldBy=null});
}
function release(e){if(e.pointerId===heldBy)heldBy=null}
window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
press.addEventListener('click',e=>{if(e.detail===0)tap()});
byId('start').onclick=()=>begin();byId('restart').onclick=()=>begin();
document.addEventListener('keydown',e=>{
  if(!['Space','Enter'].includes(e.code)||manual.open||credits.open)return;
  if(document.activeElement?.tagName==='BUTTON'&&document.activeElement!==press&&s.screen!=='play')return;
  if(e.target===byId('mute'))return;
  e.preventDefault();if(e.repeat)return;
  if(s.screen==='play'){if(heldBy===null){heldBy=e.code;tap()}}
  else if(view&&(s.screen==='title'||s.screen==='result'))begin();
});
window.addEventListener('keyup',e=>{if(e.code===heldBy)heldBy=null});
window.addEventListener('blur',()=>{heldBy=null});document.addEventListener('visibilitychange',()=>{previous=0;heldBy=null});
byId('share').onclick=async()=>{
  let copied=false;
  try{await navigator.clipboard.writeText(summary);copied=true}catch{
    const area=document.createElement('textarea');area.value=summary;area.style.cssText='position:fixed;inset:0;opacity:0;pointer-events:none';document.body.append(area);area.select();
    try{copied=document.execCommand('copy')}catch{}area.remove();
  }
  text('share',copied?'已複製！':'複製失敗');clearTimeout(shareReset);shareReset=setTimeout(()=>text('share','複製戰績'),1600);
};
function render(now){
  const dt=previous?Math.min(.16,Math.max(0,(now-previous)/1000)):0;previous=now;
  if(view&&s.screen==='play'&&!document.hidden){
    const slow=s.slow>0?.22:1;let left=dt;
    while(left>0){const step=Math.min(left,1/60);tick(s,step,heldBy!==null);events();left-=step}
    if(s.screen==='play'){
      if(s.floor===8&&s.phase==='run'&&s.clock>=nextHonk){audio.play('honk',.92+Math.random()*.23);nextHonk=s.clock+1.3}
      if(s.clock>=burstUntil)byId('burst').hidden=true;
      if(s.clock>=bubbleUntil)byId('bubble').hidden=true;
      flash=Math.max(0,flash-dt*3.8);byId('flash').style.opacity=flash;
      press.classList.toggle('pressed',s.clock<pressUntil);
      view.frame(dt*slow,s);hud();
    }
  }
  requestAnimationFrame(render);
}
window.__elev3d={ready,state:()=>({
  screen:s.screen,waveIndex:s.waveIndex,floor:s.floor,doorClose:s.doorClose,jammed:s.jammed,jamTapsLeft:s.jamTapsLeft,deniedCount:s.deniedCount,combo:s.combo,maxCombo:s.maxCombo,closeCalls:s.closeCalls,lives:s.lives,bossOutcome:s.bossOutcome,endingId:s.endingId,runners:s.runners.map(r=>({...r})),canvasOk:!!view?.ok,phase:s.phase,score:s.score
}),start:()=>begin(),tap,restart:()=>begin(),jumpToWave:idx=>begin(Math.min(9,Math.max(0,Number.isFinite(idx)?Math.trunc(idx):0)))};
requestAnimationFrame(render);
