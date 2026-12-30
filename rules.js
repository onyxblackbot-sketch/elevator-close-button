(function (root, factory) {
  const rules = factory();
  if (typeof module === 'object' && module.exports) module.exports = rules;
  if (typeof window !== 'undefined') root.ElevatorRules = rules;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const START = 8 * 3600 + 50 * 60;
  const DEADLINE = 9 * 3600;
  const RATE = 6.25;
  const FLOORS = 9;
  const CLOSE = 1.2;
  const OPEN = 0.85;
  const TRAVEL = 3.6;
  const JAM = 2.7;
  const BEST = 68;
  // Speed is the fraction of a corridor traversed per real second.
  const people = {
    boss: {name:'女上司', speed:.19, yes:10, no:-23, call:'等等，順便報一下進度。', angry:'很好，我記下來了。', thanks:'今天考績，先加一分。'},
    delivery: {name:'外送員小姐', speed:.17, yes:6, no:-3, delay:12, call:'你的早餐！還熱的！', angry:'早餐我放一樓喔。', thanks:'等我拍個送達照！'},
    friend: {name:'同事小美', speed:.24, yes:8, no:-11, call:'欸欸欸！自己人！', angry:'你給我看一下手機。', thanks:'你救了我的全勤！'},
    auntie: {name:'清潔阿姨', speed:.18, yes:5, no:-5, call:'腳抬一下，阿姨來了！', angry:'明天自己拖地。', thanks:'這條走廊我主場啦！'},
    girl: {name:'小女孩', speed:.18, yes:10, no:-18, call:'哥哥，等我一下！', angry:'哥哥，你沒有愛心。', thanks:'謝謝哥哥！給你貼紙！'},
    sleepy: {name:'慢吞吞上班族', speed:.078, yes:3, no:-1, call:'快了，我回個訊息。', angry:'咦？這是幾樓？', thanks:'啊，我忘記按送出了。'},
    goose: {name:'鵝', speed:.16, yes:-9, no:6, call:'呱！呱呱！', angry:'呱？！', thanks:'呱！這台我的！'}
  };
  function random(seed) {
    let v = 2166136261;
    for (const ch of String(seed)) v = Math.imul(v ^ ch.charCodeAt(0), 16777619);
    return function () {
      v = (v + 0x6d2b79f5) | 0;
      let n = Math.imul(v ^ (v >>> 15), 1 | v);
      n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
      return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
    };
  }
  function itinerary(seed) {
    const rng = random(seed);
    const types = Object.keys(people);
    const bag = [];
    let bosses = 0;
    return Array.from({length:FLOORS}, () => {
      const roll = rng(), count = roll < .10 ? 0 : roll < .49 ? 1 : roll < .84 ? 2 : 3;
      return Array.from({length:count}, (_, id) => {
        if (!bag.length) {
          bag.push(...types.filter(type => type !== 'boss' || bosses < 2));
          for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
          }
        }
        const type = bag.pop();
        if (type === 'boss') bosses++;
        return {id, type, progress:.035 + rng() * .21, status:'waiting',
          delay: id === 0 ? .15 : .15 + rng() * 1.65 + id * .2,
          speed:people[type].speed * (.82 + rng() * .36)};
      });
    });
  }
  function emit(s, kind, type) { s.events.push({kind, type}); }
  function arrive(s) {
    s.floor++;
    s.actors = s.route[s.floor - 1].map(a => ({...a}));
    s.door = 'opening'; s.openness = 0; s.stopAge = 0; s.settled = 0;
    s.presses = []; s.gooseAt = 2.5;
    emit(s, 'arrival');
  }
  function create(seed = Date.now()) {
    const s = {seed, route:itinerary(seed), screen:'play', time:START, elapsed:0,
      popularity:50, floor:0, jam:0, events:[], stats:{pinched:0, geese:0, bossMisses:0, boarded:0, blocked:0, jams:0}};
    arrive(s);
    return s;
  }
  function score(s, n) { s.popularity = Math.max(0, Math.min(100, s.popularity + n)); }
  function board(s, a) {
    a.status = 'boarded'; s.stats.boarded++;
    score(s, people[a.type].yes);
    s.time += people[a.type].delay || 2;
    if (a.type === 'goose') s.stats.geese++;
    emit(s, 'board', a.type);
  }
  function open(s) {
    if (s.screen !== 'play' || s.jam || s.door !== 'closing') return false;
    s.door = 'opening'; s.settled = 0;
    emit(s, 'open');
    for (const a of s.actors) {
      if (a.status === 'blocked' || a.status === 'pinched') {
        a.status = 'running';
        if (a.progress >= 1) board(s, a);
      }
    }
    return true;
  }
  function close(s, manual = true) {
    if (s.screen !== 'play' || s.jam || s.door === 'closed') return false;
    if (manual) {
      s.presses = s.presses.filter(t => s.elapsed - t <= 1.5);
      s.presses.push(s.elapsed);
      if (s.presses.length >= 4) {
        s.presses = []; s.jam = JAM; s.stats.jams++; s.time += 9;
        emit(s, 'jam'); return true;
      }
    }
    if (s.door !== 'closing') {
      s.door = 'closing';
      // A complete close cycle takes 1.2 s even when reversed mid-opening.
      s.closeStart = s.openness; s.closeAge = 0;
      emit(s, 'close');
    }
    return true;
  }
  function seal(s) {
    s.door = 'closed'; s.openness = 0;
    for (const a of s.actors) {
      if (a.status === 'boarded') continue;
      if (a.status !== 'pinched') a.status = 'blocked';
      if (!a.injured) {
        if (a.type === 'boss') s.stats.bossMisses++;
        score(s, people[a.type].no);
      }
      s.stats.blocked++;
      emit(s, 'miss', a.type);
    }
    s.ride = TRAVEL + .85 * s.stats.geese;
    emit(s, 'ride');
  }
  function step(s, dt) {
    s.elapsed += dt; s.time += dt * RATE;
    if (s.jam > 0) {
      s.jam = Math.max(0, s.jam - dt);
      if (!s.jam) emit(s, 'resume');
      return;
    }
    if (s.door === 'closed') {
      s.ride -= dt;
      if (s.ride <= 0) {
        if (s.floor < FLOORS) arrive(s);
        else { s.screen = 'result'; s.ending = ending(s); emit(s, 'end'); }
      }
      return;
    }
    s.stopAge += dt;
    if (s.door === 'opening') {
      s.openness = Math.min(1, s.openness + dt / OPEN);
      if (s.openness === 1) s.door = 'open';
    } else if (s.door === 'closing') {
      s.closeAge += dt;
      s.openness = s.closeStart * Math.max(0, 1 - s.closeAge / CLOSE);
    }
    for (const a of s.actors) {
      if (a.status === 'waiting' && s.stopAge >= a.delay) {
        a.status = 'running'; emit(s, 'appear', a.type);
      }
      if (a.status !== 'running') continue;
      const boost = a.type === 'auntie' && a.progress >= .45 ? 2.8 : 1;
      a.progress = Math.min(1, a.progress + dt * a.speed * boost);
      if (s.door === 'closing' && s.openness <= .36 && a.progress >= .86) {
        a.status = 'pinched';
        if (!a.injured && a.type !== 'goose') {
          a.injured = true; s.stats.pinched++;
          if (a.type === 'boss') s.stats.bossMisses++;
          score(s, people[a.type].no - 2);
        }
        emit(s, 'pinch', a.type);
      } else if (a.progress >= 1) {
        if (s.door === 'closing') { a.status = 'blocked'; emit(s, 'block', a.type); }
        else board(s, a);
      }
    }
    if (s.door === 'closing' && s.closeAge >= CLOSE) seal(s);
    if (s.door === 'open' && s.actors.every(a => a.status === 'boarded')) {
      s.settled += dt;
      if (s.settled >= 2.2) close(s, false);
    }
    if (s.stats.geese && s.stopAge >= s.gooseAt) {
      s.gooseAt = s.stopAge + 3; emit(s, 'honk');
    }
  }
  function advance(s, seconds) {
    if (!Number.isFinite(seconds)) return;
    while (seconds > 0 && s.screen === 'play') {
      const dt = Math.min(1 / 60, seconds);
      step(s, dt); seconds -= dt;
    }
  }
  function ending(s) {
    if (s.stats.geese >= 2) return {title:'鵝佔領電梯', line:'公司換董事長了。呱。', grade:'鵝'};
    if (s.time < DEADLINE) {
      if (s.popularity >= BEST && !s.stats.bossMisses && !s.stats.geese && !s.stats.jams)
        return {title:'電梯之神', line:'全勤跟人情，你兩張都刷。', grade:'神'};
      if (s.popularity >= 45 && s.stats.bossMisses < 2) return {title:'全勤上班族', line:'打卡成功，靈魂還在一樓。', grade:'穩'};
      return {title:'冷血關門王', line:'全勤獎金，剛好買人緣。', grade:'冷'};
    }
    if (s.popularity >= 55 && s.stats.bossMisses < 2) return {title:'大好人', line:'全公司都到齊了，除了全勤。', grade:'暖'};
    return {title:'明天不用來了', line:'打卡機說，它已經盡力了。', grade:'慘'};
  }
  function clock(t) {
    const n = Math.floor(t);
    return [Math.floor(n / 3600),Math.floor(n / 60) % 60,n % 60].map(x => String(x).padStart(2,'0')).join(':');
  }
  return {create, advance, open, close, ending, clock, itinerary, people, START, DEADLINE, FLOORS, RATE, BEST, CLOSE, OPEN, TRAVEL, JAM};
});
