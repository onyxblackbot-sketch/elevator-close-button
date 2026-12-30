window.ElevatorAudio = (() => {
  'use strict';
  let ctx, gain, muted = false;
  try { muted = localStorage.getItem('elevator-muted') === '1'; } catch {}
  function unlock() {
    try {
      if (!ctx) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        ctx = new Context();
        gain = ctx.createGain(); gain.gain.value = muted ? 0 : .28; gain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {}
  }
  function toggle() {
    muted = !muted;
    if (gain) gain.gain.setTargetAtTime(muted ? 0 : .28, ctx.currentTime, .01);
    try { localStorage.setItem('elevator-muted', muted ? '1' : '0'); } catch {}
    return muted;
  }
  // Frequency, duration, waveform, offset, final frequency.
  const sounds = {
    arrival:[[960,.3,'sine'],[740,.45,'sine',.18]], close:[[170,.38,'triangle',0,65]],
    open:[[85,.36,'triangle',0,240]], pinch:[[540,.12,'sawtooth',0,130],[210,.11,'square',.13,110]],
    honk:[[260,.18,'sawtooth',0,395],[330,.13,'sawtooth',.19,190]],
    jam:[[210,.22,'square'],[160,.22,'square',.32],[210,.3,'square',.64]],
    tap:[[780,.07,'sine',0,920]], end:[[523,.17,'triangle'],[659,.17,'triangle',.15],[784,.18,'triangle',.3],[1046,.48,'triangle',.49]]
  };
  function play(key) {
    if (!ctx || muted || ctx.state !== 'running') return;
    for (const [f,d,w,offset=0,end=f] of sounds[key] || []) {
      const t = ctx.currentTime + offset, osc = ctx.createOscillator(), env = ctx.createGain();
      osc.type = w; osc.frequency.setValueAtTime(f,t); osc.frequency.exponentialRampToValueAtTime(end,t+d);
      env.gain.setValueAtTime(.001,t); env.gain.exponentialRampToValueAtTime(w==='square'?.14:.3,t+.008);
      env.gain.exponentialRampToValueAtTime(.001,t+d);
      osc.connect(env); env.connect(gain); osc.start(t); osc.stop(t+d+.02);
      osc.onended = () => { osc.disconnect(); env.disconnect(); };
    }
  }
  return {unlock,toggle,play,get muted(){ return muted; }};
})();
