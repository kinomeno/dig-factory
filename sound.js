// ほりほり工場 / 音（v2.89）
// 効果音は、素材を使わずブラウザの中で合成する（実況動画で使われても権利で困らない）。
// 曲は志村ユリカさんの8bit曲（snd/）。いまは管理モードだけで使う（main.js が SND.gate を決める）。
// 音の設定は、セーブではなくブラウザに覚える（dfSound）。
(function () {
  'use strict';
  const KEY = 'dfSound';
  const pref = { on: false, bgm: 0.5, se: 0.6, song: 'm4' };
  try { Object.assign(pref, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 読めない時は標準のまま */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) { /* 保存できなくても続ける */ } };

  // 曲：buf＝全部読んでつなぎ目なしでくり返す（メインテーマのループ版）。ほかは audio 要素でくり返す
  const SONGS = [
    { id: 'm4', src: 'snd/m4loop.wav', buf: true, ja: '4%（メインテーマ）', hira: '4%（メインテーマ）', en: '4% (main theme)' },
    { id: 'piko', src: 'snd/piko.mp3', ja: 'ぴこぴこ研究室', hira: 'ぴこぴこ けんきゅうしつ', en: 'Piko-piko Lab' },
    { id: 'honobo', src: 'snd/honobo.mp3', ja: 'ほのぼの', hira: 'ほのぼの', en: 'Honobono' },
    { id: 'hege', src: 'snd/hege.mp3', ja: 'へげへげのおうさま', hira: 'へげへげの おうさま', en: 'The Hege-hege King' },
    { id: 'inaba', src: 'snd/inaba.mp3', ja: '因幡のごっこ遊び', hira: 'いなばの ごっこあそび', en: 'Make-believe in Inaba' },
    { id: 'iseki', src: 'snd/iseki.mp3', ja: '僕らはいつか遺跡になる', hira: 'ぼくらは いつか いせきに なる', en: 'Someday We Will Be Ruins' },
    { id: 'kurage', src: 'snd/kurage.mp3', ja: '人類は好んでクラゲになった', hira: 'じんるいは このんで クラゲに なった', en: 'Humanity Chose to Be Jellyfish' },
  ];

  let ctx = null, seG = null, bgmG = null, noiseBuf = null;
  let cur = null;          // 鳴っている曲 { id, node, el }
  const bufCache = {};     // 読んだループ曲
  const last = {};         // 効果音ごとの最後に鳴らした時刻（間引き）
  const GAP = { click: 0.04, sell: 0.25, drill: 0.16, rock: 0.5, good: 0.6, bad: 0.6, levelup: 1.5, deny: 0.15 };

  const SND = {
    SONGS, pref,
    gate: () => false,     // main.js が差しかえる（いまは管理モードの時だけ true）
    on: () => !!(pref.on && SND.gate()),
    set(k, v) { pref[k] = v; save(); apply(); },
    unlock,                // 画面をさわった時に呼ぶ（ブラウザの決まりで、さわるまで音が出せない）
    se, refresh: apply,
    dbg: () => ({ ctx: ctx && ctx.state, song: cur && cur.id, playing: !!(cur && (cur.el ? !cur.el.paused : cur.node)), loaded: Object.keys(bufCache) }),   // 試験用
  };
  window.SND = SND;

  function unlock() {
    if (!SND.on()) return;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ctx = new AC();
        seG = ctx.createGain(); seG.connect(ctx.destination);
        bgmG = ctx.createGain(); bgmG.connect(ctx.destination);
        const n = Math.floor(ctx.sampleRate * 0.5); noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    } catch (e) { ctx = null; return; }
    apply();
  }

  // 設定と画面の状態に合わせる：音量・曲を鳴らす／止める
  function apply() {
    if (!ctx) return;
    seG.gain.value = pref.se * 0.9;
    bgmG.gain.value = pref.bgm * 0.55;
    const want = SND.on() && !document.hidden ? pref.song : null;
    if (cur && cur.id !== want) stopSong();
    if (want && !cur) playSong(want);
  }
  function stopSong() {
    if (!cur) return;
    try { if (cur.node && cur.node.stop) cur.node.stop(); } catch (e) { /* もう止まっている */ }
    if (cur.el) { cur.el.pause(); cur.el.removeAttribute('src'); cur.el.load(); }
    try { if (cur.node) cur.node.disconnect(); } catch (e) { /* 何もしない */ }
    cur = null;
  }
  function playSong(id) {
    const s = SONGS.find(x => x.id === id) || SONGS[0];
    const me = { id: s.id }; cur = me;
    if (s.buf) {
      const go = buf => { if (cur !== me) return; const n = ctx.createBufferSource(); n.buffer = buf; n.loop = true; n.connect(bgmG); n.start(); me.node = n; };
      if (bufCache[s.id]) { go(bufCache[s.id]); return; }
      fetch(s.src).then(r => r.arrayBuffer()).then(ab => new Promise((ok, ng) => ctx.decodeAudioData(ab, ok, ng)))
        .then(buf => { bufCache[s.id] = buf; go(buf); }).catch(() => { if (cur === me) cur = null; });
    } else {
      const el = new Audio(); el.src = s.src; el.loop = true; el.preload = 'auto';
      try { const n = ctx.createMediaElementSource(el); n.connect(bgmG); me.node = n; } catch (e) { /* 古いブラウザは要素の音量のまま */ }
      me.el = el; const p = el.play(); if (p && p.catch) p.catch(() => { /* さわる前は鳴らない。次にさわった時に鳴る */ if (cur === me) cur = null; });
    }
  }

  document.addEventListener('visibilitychange', () => {   // 画面が隠れたら止める
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); if (cur && cur.el) cur.el.pause(); }
    else { ctx.resume(); if (cur && cur.el) { const p = cur.el.play(); if (p && p.catch) p.catch(() => { }); } apply(); }
  });
  for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, unlock, true);

  // ---- 効果音（合成） ----
  function tone(f, t0, dur, type, vol, f2) {
    const t = ctx.currentTime + t0, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(seG); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t0, dur, vol, lp) {
    const t = ctx.currentTime + t0, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = lp || 1200;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f); f.connect(g); g.connect(seG); n.start(t, Math.random() * 0.3); n.stop(t + dur + 0.02);
  }
  const SE = {
    click() { tone(1500, 0, 0.035, 'sine', 0.18); },
    deny() { tone(190, 0, 0.09, 'square', 0.07); },
    sell() { tone(1568, 0, 0.06, 'square', 0.06); tone(2093, 0.055, 0.2, 'square', 0.06); },
    drill() { noise(0, 0.06, 0.12, 700); tone(95, 0, 0.05, 'square', 0.035); },
    rock() { for (let i = 0; i < 3; i++) { tone(110, i * 0.11, 0.14, 'sine', 0.35, 45); noise(i * 0.11, 0.1, 0.12, 400); } },
    good() { [784, 988, 1319].forEach((f, i) => tone(f, i * 0.07, 0.16, 'triangle', 0.16)); },
    bad() { tone(440, 0, 0.13, 'square', 0.06); tone(330, 0.12, 0.2, 'square', 0.06); },
    levelup() { [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'square', 0.07)); [1047, 1319, 1568].forEach(f => tone(f, 0.27, 0.5, 'triangle', 0.09)); },
  };
  function se(name) {
    if (!ctx || !SND.on() || document.hidden || ctx.state !== 'running' || !SE[name]) return;
    const now = ctx.currentTime; if (now - (last[name] || -9) < (GAP[name] || 0.05)) return; last[name] = now;
    try { SE[name](); } catch (e) { /* 鳴らせなくても続ける */ }
  }
})();
