// Весь звук синтезируется на лету. Музыка сочинена для этой игры: барабаны, низкие струнные, домбровый перебор, медь.
let ac, master, music, sfx, buf = {}, timer = 0, step = 0, next = 0, inten = 0, on = true, wind, mode = 'menu', verb;
let SR = 44100; const BPM = 144, S16 = 60 / BPM / 4;
const mk = (d, f) => { const b = ac.createBuffer(1, d * SR | 0, SR), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = f(i / SR, i); return b; };
const nz = () => Math.random() * 2 - 1;
function pluck(freq, dur = 1.1, bright = .5) { // Карплус — Стронг: щипок струны
  const n = Math.round(SR / freq), r = new Float32Array(n).map(nz); let p = 0, last = 0;
  return mk(dur, t => { const v = r[p], w = r[(p + 1) % n]; r[p] = (v * bright + w * (1 - bright)) * .9955; p = (p + 1) % n; last += (v - last) * .75; return last * Math.min(1, t * 400) * .8; });
}
export function initAudio() { try { build(); } catch (e) { console.error('Звук недоступен', e); ac = null; } }
function build() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); SR = ac.sampleRate;
  master = ac.createGain(); const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; master.connect(cp).connect(ac.destination); master.gain.value = on ? .9 : 0;
  music = ac.createGain(); music.gain.value = .55; music.connect(master); sfx = ac.createGain(); sfx.gain.value = .95; sfx.connect(master);
  verb = ac.createConvolver(); const ir = ac.createBuffer(2, SR * 2.2, SR); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] = nz() * Math.exp(-i / SR * 2.8); } verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .22; verb.connect(vg).connect(master);
  let ph = 0, lp = 0, lp2 = 0; const lpf = (x, k) => lp += (x - lp) * k;
  buf.taiko = mk(.9, t => { const f = 52 + 90 * Math.exp(-t * 26); ph += f / SR; return Math.tanh(1.8 * Math.sin(6.283 * ph) * Math.exp(-t * 6)) + lpf(nz(), .12) * Math.exp(-t * 30); }); ph = 0;
  buf.tom = mk(.5, t => { ph += (105 + 90 * Math.exp(-t * 30)) / SR; return Math.sin(6.283 * ph) * Math.exp(-t * 11) * .9 + nz() * .16 * Math.exp(-t * 60); });
  buf.rim = mk(.09, t => (nz() * .5 + Math.sin(t * 6.283 * 1700)) * Math.exp(-t * 75)); buf.shk = mk(.07, (t) => { const n = nz(), h = n - lp2; lp2 = n; return h * .32 * Math.exp(-t * 60); });
  buf.snare = mk(.3, t => nz() * .7 * Math.exp(-t * 16) + Math.sin(t * 6.283 * 190) * .5 * Math.exp(-t * 24));
  buf.step0 = mk(.17, t => { const g = Math.random() < .35 ? nz() : 0; return (lpf(g, .5) * 1.5) * Math.exp(-t * 20) * Math.min(1, t * 200) + Math.sin(t * 6.283 * 75) * .35 * Math.exp(-t * 45); }); buf.step1 = mk(.17, t => { const g = Math.random() < .28 ? nz() : 0; return (lpf(g, .42) * 1.7) * Math.exp(-t * 22) * Math.min(1, t * 200) + Math.sin(t * 6.283 * 66) * .35 * Math.exp(-t * 45); });
  buf.whoosh = mk(.42, t => { const e = Math.sin(Math.PI * Math.min(1, t / .42)); return lpf(nz(), .04 + .3 * e) * e * e * 1.1; }); ph = 0;
  buf.land = mk(.35, t => { ph += (48 + 60 * Math.exp(-t * 40)) / SR; return Math.sin(6.283 * ph) * Math.exp(-t * 14) + lpf(nz(), .3) * Math.exp(-t * 18) * .8; });
  buf.slide = mk(.65, t => lpf(nz(), .25) * Math.min(1, t * 20) * Math.exp(-t * 4) * .9);
  buf.coin = mk(.42, t => (Math.sin(t * 6.283 * 2093) + .5 * Math.sin(t * 6.283 * 5270) + .3 * Math.sin(t * 6.283 * 7930)) * .22 * Math.exp(-t * 12) * (t < .055 ? .6 : 1));
  buf.star = mk(.9, t => [1318, 1661, 1976, 2637].reduce((s, f, i) => s + (t > i * .06 ? Math.sin((t - i * .06) * 6.283 * f) * Math.exp(-(t - i * .06) * 6) : 0), 0) * .2);
  buf.power = mk(.9, t => { ph += (180 + 900 * t) / SR; return (Math.sin(6.283 * ph) + .4 * Math.sin(12.566 * ph)) * .3 * Math.exp(-t * 3.2); }); ph = 0;
  buf.crash = mk(1.1, t => Math.tanh((lpf(nz(), .5) * 2.4 * Math.exp(-t * 7) + Math.sin(6.283 * 46 * t) * Math.exp(-t * 7) * 1.5 + (Math.random() < .012 * Math.exp(-t * 3) ? nz() * 3 : 0)) * 1.2));
  const voice = (d, f0, f1, rough, fmt, env) => { let p = 0, a = 0, b = 0, c = 0; return mk(d, t => { const k = t / d, f = f0 + (f1 - f0) * k + rough * nz() * 6 + Math.sin(t * 180) * rough; p += f / SR; const src = ((p % 1) * 2 - 1) + nz() * .35 * rough / 6; const w = 6.283 * (fmt[0] + (fmt[1] - fmt[0]) * k) / SR; a += w * b; c = src - a - b * .22; b += w * c; return Math.tanh(b * 1.3) * env(k) * .55; }); };
  buf.bark = voice(.21, 330, 170, 9, [950, 520], k => Math.sin(Math.PI * Math.min(1, k * 1.25)) ** .6 * (k < .8 ? 1 : 0)); buf.growl = voice(1.5, 62, 48, 11, [420, 260], k => Math.sin(Math.PI * k) ** .7);
  buf.groan = voice(1.7, 98, 60, 6, [640, 330], k => Math.sin(Math.PI * k) ** .8); buf.roar = voice(1.5, 150, 58, 14, [900, 300], k => Math.min(1, k * 12) * (1 - k) ** .8 * 1.4); buf.howl = voice(2.6, 300, 420, 1, [700, 900], k => Math.sin(Math.PI * k) * .6);
  buf.breath = mk(.4, t => lpf(nz(), .35) * Math.sin(Math.PI * Math.min(1, t / .4)) ** 2 * .3); let hp = 0; buf.heart = mk(.5, t => (Math.sin(6.283 * 52 * t) * Math.exp(-t * 18) + (t > .19 ? Math.sin(6.283 * 46 * (t - .19)) * Math.exp(-(t - .19) * 18) * .8 : 0)) * 1.1);
  for (const f of [73.42, 110, 146.83, 155.56, 174.61, 196, 220, 233.08, 293.66, 311.13, 349.23, 440]) buf['p' + f] = pluck(f);
  // ветер
  const wb = mk(5, () => nz()), ws = ac.createBufferSource(); ws.buffer = wb; ws.loop = true; wind = ac.createGain(); wind.gain.value = .05; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 1.4; const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .13; lg.gain.value = 230; lfo.connect(lg).connect(bp.frequency); lfo.start(); ws.connect(bp).connect(wind).connect(master); ws.start();
  next = ac.currentTime + .1; timer = setInterval(sched, 60);
}
export function play(n, { v = 1, r = 1, pan = 0, at = 0, bus, wet = 0 } = {}) {
  if (!ac || !buf[n] || ac.state !== 'running') return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[n]; s.playbackRate.value = r; g.gain.value = v; s.connect(g); let o = g;
  if (pan && ac.createStereoPanner) { o = ac.createStereoPanner(); o.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(o); } o.connect(bus || sfx); if (wet) { const w = ac.createGain(); w.gain.value = wet; o.connect(w).connect(verb); } s.start(at || ac.currentTime);
}
function saw(f, t, d, v, cut, det = 7) { const g = ac.createGain(), l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(cut * .35, t); l.frequency.linearRampToValueAtTime(cut, t + d * .25); l.frequency.linearRampToValueAtTime(cut * .3, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.05, d * .3)); g.gain.setValueAtTime(v, t + d * .6); g.gain.exponentialRampToValueAtTime(.0008, t + d); for (const c of [-det, det]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; o.connect(l); o.start(t); o.stop(t + d + .02); } l.connect(g); g.connect(music); const w = ac.createGain(); w.gain.value = .5; g.connect(w).connect(verb); }
// Гармония: ре-минор с пониженной второй, четыре такта по 16 шагов
const ROOT = [73.42, 58.27, 65.41, 77.78], RIFF = [146.83, 0, 220, 146.83, 0, 233.08, 220, 0, 146.83, 0, 174.61, 146.83, 155.56, 0, 146.83, 0], RIFF2 = [293.66, 293.66, 0, 311.13, 293.66, 0, 220, 0, 233.08, 220, 0, 174.61, 196, 0, 155.56, 146.83], TAI = 'x..x..x.x..x.xx.', TOM = '..x..x...xx..x.x';
function sched() {
  if (!ac || ac.state !== 'running') return; if (next < ac.currentTime - .3) next = ac.currentTime + .05;
  while (next < ac.currentTime + .22) {
    const i = step % 16, bar = step >> 4, ch = ROOT[bar % 4], sec = (bar >> 2) % 4, t = next, m = (n, v, r = 1, w = .15) => play(n, { v, r, at: t, bus: music, wet: w });
    if (mode === 'menu') { if (i === 0) saw(ch, t, S16 * 17, .07, 420, 10); if (i === 0 && bar % 2 === 0) m('taiko', .7, .8, .8); const p = RIFF[(i + bar * 3) % 16]; if (i % 4 === 0 && p) m('p' + p, .34, 1, .8); if (i === 8 && bar % 2) m('heart', .6); }
    else {
      const I = inten;
      if (TAI[i] === 'x') m('taiko', i % 8 === 0 ? 1 : .62, 1); if (sec > 0 && TOM[i] === 'x') m('tom', .5, i > 11 ? 1.25 : 1); if (i % 8 === 4) m('snare', .42 + .2 * I); m('shk', i % 2 ? .28 : .5); if (i % 4 === 3) m('rim', .15);
      if (i % 2 === 0) saw(ch * (i % 8 === 6 ? 1.0595 : 1), t, S16 * 1.7, .085 + .03 * I, 750 + 900 * I, 9);
      const rf = sec % 2 ? RIFF2 : RIFF; if (rf[i] && sec !== 3) m('p' + rf[i], .42, 1, .3); if (sec === 3 && i % 3 === 0) m('p' + [146.83, 174.61, 220][i / 3 % 3 | 0], .5, 2, .5);
      if (i === 0 && bar % 2 === 0) { saw(ch / 2 * 1.0, t, S16 * 13, .16, 1300, 14); saw(ch, t, S16 * 13, .09, 1700, 12); } if (sec >= 2 && i === 0) { saw(ch * 4, t, S16 * 16, .035, 2400, 16); saw(ch * 4 * (bar % 4 === 3 ? 1.5 : 1.189), t, S16 * 16, .03, 2400, 16); }
      if (I > .75 && i % 8 === 0) m('heart', .9); if (bar % 4 === 3 && i > 11) m('tom', .8, 1.5 - i * .05);
    }
    next += S16 * (mode === 'menu' ? 1.55 : 1 - .10 * inten); step++;
  }
}
export const setMode = m => { if (m !== mode) { mode = m; step = 0; } };
export const setIntensity = v => { inten = v; if (wind) wind.gain.value = .05 + v * .05; };
export const setSound = v => { on = v; if (master && ac) master.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .05); };
export const pauseAudio = p => { if (ac) p ? ac.suspend() : ac.resume(); };
export const vib = p => { try { navigator.vibrate && navigator.vibrate(p); } catch { } };
export const audioState = () => ac ? ac.state : 'none';
