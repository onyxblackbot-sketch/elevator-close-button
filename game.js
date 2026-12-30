(() => {
  'use strict';
  const R = window.ElevatorRules, audio = window.ElevatorAudio;
  const $ = id => document.getElementById(id);
  const preset = new URLSearchParams(location.search).get('seed');
  const svgNS = 'http://www.w3.org/2000/svg';
  const actors = $('actors'), scene = $('scene'), avatar = $('avatar');
  let session, previous = null, effectUntil = 0, lineUntil = 0, lineNote;
  let messages = [], nextMessage = 0, lastSpeaker = null;
  const nodes = new Map();
  function fit() {
    const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty('--app-h', height + 'px');
  }
  fit();
  window.addEventListener('resize', fit);
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', fit);
    visualViewport.addEventListener('scroll', fit);
  }
  const path = (type, angry = false) => 'assets/char-' + type + (angry ? '-angry' : '') + '.webp';
  const assets = ['assets/bg-corridor.webp', ...Object.keys(R.people).flatMap(type => [path(type), path(type,true)])];
  const images = assets.map(src => {
    const img = new Image(); img.src = src; return img;
  });
  const ready = Promise.all(images.map(img => img.decode()));
  for (const id of ['start','help-start']) $(id).disabled = true;
  ready.then(() => {
    for (const id of ['start','help-start']) $(id).disabled = false;
  }).catch(() => { $('system-status').textContent = '圖片讀取失敗'; });
  function screen(name) {
    document.body.dataset.screen = name;
    for (const section of document.querySelectorAll('.station')) section.hidden = section.id !== name + '-section';
    $('system-status').textContent = {title:'待機中',help:'操作指南',play:'運行中',result:'已到站'}[name];
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }
  function soundIcon() {
    $('mute').querySelector('use').setAttribute('href', audio.muted ? '#silent' : '#sound');
    $('mute').setAttribute('aria-pressed', String(audio.muted));
    $('mute').setAttribute('aria-label', audio.muted ? '開啟聲音' : '靜音');
    $('mute').title = $('mute').getAttribute('aria-label');
  }
  soundIcon();
  document.addEventListener('pointerdown',audio.unlock,{capture:true,once:true});
  document.addEventListener('keydown',audio.unlock,{capture:true,once:true});
  function action(id, fn) {
    $(id).addEventListener('click', () => { audio.unlock(); audio.play('tap'); fn(); });
  }
  $('mute').addEventListener('click', () => { audio.unlock(); audio.toggle(); soundIcon(); audio.play('tap'); });
  action('help', () => screen('help'));
  action('back', () => screen('title'));
  action('home', () => {session = null; screen('title');});
  for (const id of ['start','help-start','again']) action(id, start);
  function start() {
    previous = null;
    session = R.create(preset ?? Date.now());
    effectUntil = 0; lineUntil = 0; clearLine(); messages = []; nextMessage = 0;
    $('effect').textContent = '';
    screen('play'); render();
  }
  function input(name) {
    if (document.body.dataset.screen !== 'play') return;
    R[name](session); render();
  }
  action('close', () => input('close'));
  action('open', () => input('open'));
  function say(speaker, quote, type, angry = false) {
    $('speaker').textContent = speaker;
    $('quote').textContent = quote;
    const key = type ? path(type, angry) : 'lift';
    if (lastSpeaker === key) return;
    lastSpeaker = key;
    avatar.replaceChildren();
    if (type) {
      const img = new Image(); img.src = key; img.alt = ''; avatar.append(img);
    } else {
      const icon = document.createElementNS(svgNS,'svg'), use = document.createElementNS(svgNS,'use');
      use.setAttribute('href','#lift'); icon.append(use); avatar.append(icon);
    }
  }
  function clearLine() { if (lineNote) { lineNote.remove(); lineNote = null; } }
  function showLine() {
    clearLine();
    lineNote = document.createElement('div'); lineNote.className = 'line-note';
    const from = document.createElement('b'); from.textContent = '小美傳來訊息';
    lineNote.append(from,'你按關門的手速比回我快。');
    scene.append(lineNote); lineUntil = session.elapsed + 3.4;
  }
  function effect(text, duration, shake = false) {
    $('effect').textContent = text; effectUntil = session.elapsed + duration;
    if (shake) {
      scene.classList.remove('shake'); void scene.offsetWidth; scene.classList.add('shake');
    }
  }
  function runners() {
    actors.replaceChildren(); nodes.clear();
    for (const a of session.actors) {
      const node = document.createElement('div');
      node.className = 'runner'; node.dataset.type = a.type;
      const img = new Image(); img.src = path(a.type); img.alt = '';
      const tag = document.createElement('b'); tag.textContent = R.people[a.type].name;
      node.append(img,tag); actors.append(node); nodes.set(a.id,node);
    }
  }
  function pushMessage(type, field) {
    messages.push([R.people[type].name,R.people[type][field],type,field === 'angry']);
  }
  function events() {
    for (const {kind,type} of session.events.splice(0)) {
      switch (kind) {
        case 'arrival':
          messages = []; nextMessage = session.elapsed + .45;
          runners(); audio.play('open'); audio.play('arrival'); effect('叮咚！',.65);
          say('電梯廣播',session.actors.length ? '有人跑過來了！' : '這層沒人，關門吧。');
          if (session.stats.geese) {audio.play('honk'); effect('呱！',.8,true);}
          break;
        case 'appear': pushMessage(type,'call'); break;
        case 'open': audio.play('open'); messages = []; say('電梯廣播','門開了，快進來！'); break;
        case 'close': audio.play('close'); break;
        case 'board':
          pushMessage(type,'thanks');
          if (type === 'goose') {audio.play('honk'); effect('呱！',.85,true);}
          break;
        case 'block': case 'pinch':
          messages = []; say(R.people[type].name,R.people[type].angry,type,true);
          if (kind === 'pinch') {audio.play('pinch');effect('夾到了！',.95,true);}
          break;
        case 'miss':
          if (type === 'friend') showLine();
          pushMessage(type,'angry'); break;
        case 'ride':
          if (!messages.length) messages.push(['電梯廣播','門關好，上樓囉。']);
          break;
        case 'jam':
          messages = []; say('電梯警報','請勿連續按壓');
          audio.play('jam');effect('請勿連續按壓',R.JAM,true);break;
        case 'resume': say('電梯廣播','修好了，手指放鬆。');break;
        case 'honk': audio.play('honk'); effect('呱！',.65,true);break;
        case 'end':
          audio.play('end'); result(); break;
      }
    }
  }
  const lanes = [[50],[28,72],[18,50,82]];
  function render() {
    events();
    if (session.screen === 'result') return;
    if (messages.length && !session.jam && session.elapsed >= nextMessage) {
      say(...messages.shift()); nextMessage = session.elapsed + 1.1;
    }
    if (lineNote && session.elapsed > lineUntil) clearLine();
    if (session.elapsed > effectUntil) $('effect').textContent = '';
    const closed = session.door === 'closed';
    $('system-status').textContent = session.jam ? '暫停中' : closed ? '上樓中' : '停靠中';
    $('time').textContent = R.clock(session.time);
    $('pop').textContent = session.popularity;
    $('floor').textContent = session.floor;
    $('floor-led').textContent = String(session.floor).padStart(2,'0');
    $('close').disabled = $('open').disabled = closed || session.jam > 0;
    scene.style.setProperty('--slide', session.openness * 100 + '%');
    for (const a of session.actors) {
      const node = nodes.get(a.id);
      node.hidden = a.status === 'waiting' || a.status === 'boarded' || closed;
      if (node.hidden) continue;
      const angry = a.status === 'pinched' || a.status === 'blocked';
      if (angry !== node.classList.contains('angry')) {
        node.classList.toggle('angry',angry);
        node.firstChild.src = path(a.type,angry);
      }
      const p = a.progress;
      const lane = lanes[session.actors.length - 1][a.id];
      node.style.setProperty('--lane',(50 + (lane - 50) * (.57 + .43 * p)) + '%');
      node.style.setProperty('--size',(20 + p * p * 66) * (a.type === 'goose' ? .65 : 1) + '%');
      node.style.setProperty('--feet',(35 - 33 * p) + '%');
      node.style.setProperty('--depth',Math.round(p * 15) + 2);
    }
  }
  function result() {
    $('rank').textContent = session.ending.title; $('verdict').textContent = session.ending.line;
    $('stamp').textContent = session.ending.grade;
    $('result-time').textContent = R.clock(session.time); $('result-pop').textContent = session.popularity + '／100';
    $('result-pinch').textContent = session.stats.pinched + ' 人'; $('result-geese').textContent = session.stats.geese + ' 隻';
    screen('result');
  }
  function frame(now) {
    if (document.body.dataset.screen === 'play' && !document.hidden) {
      if (previous !== null) R.advance(session,Math.min((now - previous) / 1000,.25));
      render(); previous = now;
    } else previous = null;
    requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => {previous = null;});
  requestAnimationFrame(frame);
  window.__elev = {
    state() {
      const s = session;
      return {screen:document.body.dataset.screen, seed:s?.seed ?? preset, floor:s?.floor ?? 0,
        time:s?.time ?? R.START, clock:R.clock(s?.time ?? R.START), popularity:s?.popularity ?? 50,
        door:s?.door ?? 'closed', openness:s?.openness ?? 0, jam:s?.jam ?? 0,
        actors:(s?.actors || []).map(({type,progress,status}) => ({type,progress,status})),
        stats:{...(s?.stats || {})}, ending:s?.ending ? {...s.ending} : null};
    },
    advance(seconds) {
      if (session?.screen === 'play') {R.advance(session,seconds); render(); previous = null;}
      return this.state();
    },
    close:() => input('close'), open:() => input('open'), ready
  };
})();
