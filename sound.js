// ほりほり工場 / 音（v2.91）
// 効果音・環境音は、素材を使わずブラウザの中で合成する（実況動画で使われても権利で困らない）。
// 曲は志村ユリカさんの8bit曲（snd/）。いまは管理モードだけで使う（main.js が SND.gate を決める）。
// 音の設定は、セーブではなくブラウザに覚える（dfSound）。
(function () {
  'use strict';
  const KEY = 'dfSound';
  const pref = { on: false, bgm: 0.5, se: 0.5, song: 'm4', asked: 0, bv: 2 };   // v3.17：標準を 曲50・効果音50 に（曲は前の60の大きさが、いまの50）
  let had = false, oldBv = 0;
  try { const raw = localStorage.getItem(KEY); had = !!raw; const o = JSON.parse(raw || '{}'); oldBv = o.bv || 0; Object.assign(pref, o); } catch (e) { /* 読めない時は標準のまま */ }
  if (had && !pref.asked) pref.asked = 1;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) { /* 保存できなくても続ける */ } };
  if (had && !(oldBv >= 2)) { pref.bv = 2; pref.bgm = Math.round(Math.min(1, pref.bgm / 1.2) * 100) / 100; save(); }   // v3.17：曲の目盛りを変えたので、前に決めた大きさのまま聞こえるように直す   // 前から音を設定していた人には、もう聞かない

  // 曲：buf＝全部読んでつなぎ目なしでくり返す（メインテーマのループ版）。ほかは audio 要素でくり返す
  // vol：曲ごとの大きさをそろえる（v2.91：全曲の平均の大きさを測り、−17dB にそろえる。メインテーマ −13.9・ほか −16.7〜−17.2）
  // c：曲のカセットの色（音の窓の絵）
  const SONGS = [
    { id: 'm4', c: '#e0a33a', src: 'snd/m4loop.mp3', n: 4137382, buf: true, vol: 0.7, ja: '4%（メインテーマ）', hira: '4%（メインテーマ）', en: '4% (main theme)' },
    { id: 'piko', c: '#4fa8d8', src: 'snd/piko.mp3?v=2', vol: 1.25,   /* 2026-12-08 キノメノ「ピコピコも＋１．５」：0.99 → 1.18 */ ja: 'ぴこぴこ研究室', hira: 'ぴこぴこ けんきゅうしつ', en: 'Piko-piko Lab' },
    { id: 'honobo', c: '#8cc06a', src: 'snd/honobo.mp3', vol: 1.01, ja: 'ほのぼの', hira: 'ほのぼの', en: 'Honobono' },
    { id: 'hege', c: '#c86a9a', src: 'snd/hege.mp3?v=2', vol: 1.03, ja: 'へげへげのおうさま', hira: 'へげへげの おうさま', en: 'The Hege-hege King' },
    { id: 'inaba', c: '#d8784a', src: 'snd/inaba.mp3?v=2', vol: 1.08, ja: '因幡のごっこ遊び', hira: 'いなばの ごっこあそび', en: 'Make-believe in Inaba' },
    { id: 'iseki', c: '#9a8a6a', src: 'snd/iseki.mp3?v=2', vol: 1.08, ja: '僕らはいつか遺跡になる', hira: 'ぼくらは いつか いせきに なる', en: 'Someday We Will Be Ruins' },
    { id: 'kurage', c: '#7a8ad8', src: 'snd/kurage.mp3?v=2', vol: 1.2,   /* 2026-12-08 キノメノ「人類は好んでクラゲになった を +1.5dB」：0.97 → 1.15 */ ja: '人類は好んでクラゲになった', hira: 'じんるいは このんで クラゲに なった', en: 'Humanity Chose to Be Jellyfish' },
    // v3.21：犬が掘り出すカセットの曲（cas：はじめは見つかっていない。土のついたカセット）。vol は今の曲と同じ大きさに（測った大きさ：ぶるるん -14.5・猛反省 -15.3 LUFS、ほかの曲は -14.8〜-15.0）
    { id: 'bururun', cas: 1, c: '#5fb8a8', src: 'snd/bururun.mp3', vol: 1.01, ja: 'ぶるるんぶるん8bit', hira: 'ぶるるんぶるん8bit', en: 'Bururun Burun 8bit' },
    { id: 'hansei', cas: 1, c: '#c0705a', src: 'snd/hansei.mp3', vol: 1.1, ja: '超絶☆猛反省8bit', hira: 'ちょうぜつ☆もうはんせい8bit', en: 'Ultra☆Mega Remorse 8bit' },
    // v3.21：ぴこぴこ・へげへげ・因幡・遺跡・クラゲ・新曲2曲は 128kbps に縮めた（キノメノ「メイン、4%歌入り、ほのぼの：元のまま。そのほか、128」）。縮めると 0.4〜0.5dB 小さくなった（測った値）ので、その分 vol を上げて、今までと同じ大きさ（新曲もほかの曲と同じ）。古い曲を覚えているブラウザ用に ?v=2
  ];

  let ctx = null, seG = null, bgmG = null, ambG = null, noiseBuf = null;
  let cur = null;          // 鳴っている曲 { id, node, el }
  const bufCache = {};     // 読んで音にした曲
  const abCache = {};      // 読んだだけの曲（まだ音にしていない。画面をさわる前でも読める）
  const loading = {};      // 読んでいる途中 { p: Promise, got, total }
  let depthMul = 1, roomMul = 1, menuMul = 1, bgmF = null, deepT = 0, revG = null, mst = null, held = false, seRevG = null, bgmIn = null, busy = false, echoT = 0, ambRevG = null, wetIn = null;   // v2.98：echoT＝温泉の響き（0〜1）   // v2.98：bgmIn＝曲のフェードイン。busy＝再開の計算中（曲を止める）   // v2.97：mst＝全部の音の出口（CM中は0）。seRevG＝効果音の響き   // v2.95：deepT＝深さ（0＝地上〜1＝岩盤10あたり）。revG＝残響の大きさ   // v2.95：roomMul＝断面図（室内）を開いている時の曲の大きさ。bgmF＝曲をこもらせる（高い音を削る）        // 地下に行くほど曲を小さく（main.js が決める）
  let endOn = false;   // v3.19：エンディング中（ふだんの音を全部止める）
  let sirK = 1, sir = null;   // v3.19：緊急連絡のサイレン（鳴っている間は、ほかの音を sirK 倍に小さく）
  let solo = false, soloPass = false, duckMul = 1, tVol = 1;   /* v3.20.8：tVol＝サウンドテストの音量（サウンドテストの間だけ効果音・環境音に掛ける） */
    // duckMul：v3.08 案内の文が出ている間、曲を少し小さく   // v3.08：サウンドテストの間は、テストで押した音だけ鳴らす
  const last = {};         // 効果音ごとの最後に鳴らした時刻（間引き）
  const GAP = { click: 0.04, type: 0.05, sell: 0.25, drill: 0.16, shovel: 0.1, rock: 0.5, good: 0.6, bad: 0.6, levelup: 1.5, deny: 0.15,
    open: 0.15, close: 0.15, detail: 0.1, mumble: 0.8, place: 0.09, build: 0.6, lvup: 0.12, crow: 0.6, whoosh: 0.8,
    pop: 0.12, horn: 1, truck: 1, knock: 0.7, out: 0.25, puha: 1.2, zabu: 4, wan: 0.6,
    tab: 0.05, remove: 0.09, hire: 0.3, research: 0.5, pay: 1, gift: 1, bonus: 0.8, truckBack: 1, win: 1, rare: 1, ouch: 0.5, bossPop: 0.2,
    quit: 1, tick: 0.05, beep: 1.5, elev: 1.5, shopOpen: 1, boh: 0.12, gari: 0.12, mSmelt: 0.12, mGlass: 0.12, mCast: 0.12, mChem: 0.12, mCrush: 0.12, mRoll: 0.12, mSieve: 0.12, mCut: 0.12, mPolish: 0.12, mPress: 0.12, mBag: 0.12, mWash: 0.12, mDraw: 0.12, mAtelier: 0.12, mAsm: 0.12, mMetal: 0.12, mBox: 0.12, done: 1, gashan: 0.5, talk: 0.35, empty: 0.6 };

  const MLOW = { mCrush: [-10, 220], mSmelt: [-10, 220], mPress: [-14, 260], mBox: [-16, 320], boh: [-10, 220], out: [-12, 300] };   // v3.09：低い機械の音の、低音を削る量（dB）と境目（Hz）
  const MVOL = { gari: 4.8, mSmelt: 1.77, mGlass: 1.29, mCast: 0.79, mChem: 0.63, mCrush: 3.09, mRoll: 3.635, mSieve: 1.497, mCut: 2.25, mPolish: 1.12, mPress: 1.52, mBag: 1.92, mWash: 2.849, mDraw: 0.98, mAtelier: 0.92, mAsm: 2.654, mMetal: 0.63, mBox: 3.8, boh: 3.62, out: 1.66 };   /* v3.09：機械の作業の音を、聞こえ方の大きさ（A特性・0.4秒の大きさ）で測って同じにそろえた（ふるいより1dB小さい所。キノメノ「同じくらいに…ふるいをわずかに下げた音量。特に低いものは聞こえづらい」）。横穴の だっ（out）・窯（boh）も。がりっ は v3.06 のまま */
  const MACH_DB = -7.2; for (const k of Object.keys(MVOL)) if (k !== 'gari') MVOL[k] *= Math.pow(10, MACH_DB / 20);   // v3.10：機械の作業の音を、そろえた比率のまま全部 7.2dB 下げる＝測った大きさ23（キノメノ「ちょっとうるさすぎるかも」→15・20・23を比べて「機械23として、他のSEとBGMとのバランスを調整」）
  const SE_DB = { wan: -2.5, levelup: -8.7, horn: -6.7, shopOpen: -5.8, rare: -5.1, good: -4.6, gift: -3.4, crow: -2.8, gari: -7.7, detail: -2.3, mumble: -1.6, puha: -1.7, hire: -1.5, done: -1.3, research: -1.1, win: -1.1 };   // v3.10：曲（音楽50で 中ごろ23.5・大きい所26）とくらべて大きすぎた音を下げる（演出の音は30まで・ほかは29まで。横穴の がりっ は機械に合わせて24）
  for (const [k, db] of Object.entries(SE_DB)) MVOL[k] = (MVOL[k] || 1) * Math.pow(10, db / 20);
  const SND = {
    SONGS, pref,
    gate: () => false,     // main.js が差しかえる（いまは管理モードの時だけ true）
    songOk: () => true,    // main.js が差しかえる：その曲を持っているか（研究で増える）
    title: () => false,    // main.js が差しかえる：タイトル画面か（タイトルではいつもメインテーマ）
    now: () => (cur ? cur.id : null),
    prefetch,              // 持っている曲を、1曲ずつ間をあけて先に読んでおく
    pos: () => pos(), seek: t => seek(t),
    on: () => !!(pref.on && SND.gate()),
    set(k, v) { pref[k] = v; save(); apply(); if (k === 'on' && v) SND.preload(); },
    unlock,                // 画面をさわった時に呼ぶ（ブラウザの決まりで、さわるまで音が出せない）
    se, refresh: apply,
    preload,               // タイトルを出したあとに呼ぶ：選んでいる曲を先に読んでおく
    ready: () => !!(bufCache.m4 || abCache.m4),   // タイトルとふだんの曲（メインテーマ）が読めたか
    loadingNow: () => !!loading.m4,   // メインテーマを読んでいる途中か
    progress: () => { const L = loading.m4; return L && L.total ? L.got / L.total : 0; },
    echo(t) {   // v2.98：温泉の断面図を開いている間、お風呂場のように響かせる
      t = Math.max(0, Math.min(1, t || 0)); if (t === echoT) return; echoT = t; if (ctx && seRevG) wetUpd(0.2);
    },
    restart() {   // v2.98：曲を頭から（フェードイン）。タイトルに戻った時・タイトルからゲームに入った時
      if (ctx && cur) stopSong(); apply();
    },
    busy(on) {   // v2.98：再開の計算中は曲なし。終わったら頭からフェードイン
      on = !!on; if (on === busy) return; busy = on; if (ctx && on) stopSong(); apply();
    },
    hold(on) {   // v2.97：CM・取引の確認の間は、曲も効果音も環境音も全部止める（ゲームも止まっている）
      on = !!on; if (on === held) return; held = on;
      if (ctx && mst) mst.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.06);
    },
    deep(t) {   // v2.95：深いほど（t：0〜1）少しだけ小さく（いちばん深くて7割）・こもらせ・ほんのり残響（キノメノ「深いほど下げるのはやめてエコーに」→ 推奨）
      t = Math.max(0, Math.min(1, t || 0)); if (Math.abs(t - deepT) < 0.005) return; deepT = t; depthMul = 1 - 0.3 * t;
      if (ctx && bgmG) { bgmG.gain.setTargetAtTime(bgmVol(), ctx.currentTime, 0.4); setF(0.4); revG.gain.setTargetAtTime(0.75 * t, ctx.currentTime, 0.4); wetUpd(0.4); }   // v2.97：響きを強く（曲 0.32→0.75、効果音にも響き＋やまびこ）
    },
    room(on) {   // v2.95：断面図（室内）を開いている間、曲を4割の大きさにして、壁ごしのようにこもらせる（0.15秒の時定数でなめらかに）
      const m = on ? 0.4 : 1; if (m === roomMul) return; roomMul = m;
      if (ctx && bgmG) { bgmG.gain.setTargetAtTime(bgmVol(), ctx.currentTime, 0.15); setF(0.15); }
    },
    menu(on) {   // v3.00：下のメニュー（設置・事務所などの窓）を開いている間、曲を5割に（0.2秒でなめらかに）
      const m = on ? 0.5 : 1; if (m === menuMul) return; menuMul = m;
      if (ctx && bgmG) bgmG.gain.setTargetAtTime(bgmVol(), ctx.currentTime, 0.2);
    },
    trk(h, vol, pan) { if (!ctx || !h || !h.g) return; const t0 = ctx.currentTime; h.g.gain.setTargetAtTime(Math.max(0, Math.min(1.8, vol)) * h.mv, t0, 0.06); if (h.p) h.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan || 0)), t0, 0.06); },   // v3.08：鳴っている音の大きさと左右を、今の位置に合わせる
    seList: () => Object.keys(SE),   // v3.07：サウンドテスト用
    duck(on) { const m = on ? 0.6 : 1; if (m === duckMul) return; duckMul = m; if (ctx && bgmG) bgmG.gain.setTargetAtTime(bgmVol(), ctx.currentTime, on ? 0.08 : 0.35); },   // v3.08：下げる時は早く、戻す時はゆっくり
    solo(on) { on = !!on; if (on === solo) return; solo = on; ambForce = null; tVol = 1; if (ctx && bgmG) duckSet(0.15); },   // v3.20.8：閉じた時はテストの環境音も止める・音量を戻す
    testVol(v) { tVol = Math.max(0, Math.min(1.5, +v || 0)); if (ctx && seG) duckSet(0.05); },   // v3.20.8：サウンドテストの音量
    ambTestStop() { ambForce = null; },   // v3.20.8：テストの環境音を止める（くり返しを切った時・ほかの音を押した時）   // v3.08：サウンドテストの間は、ゲームの音（タップ音・機械・環境音・曲）を止める
    seTest(name, vol) {   // v3.08：テストで1つ鳴らし、その音の長さ（秒）を返す（鳴らした音の止まる時刻のいちばん遅いもの）
      if (!ctx || ctx.state !== 'running' || !SND.on() || !SE[name]) return 0;
      const P = window.AudioScheduledSourceNode && AudioScheduledSourceNode.prototype, st0 = P && P.stop, t0 = ctx.currentTime; let end = t0;
      if (P) P.stop = function (w) { if (typeof w === 'number' && isFinite(w)) end = Math.max(end, w); return st0.apply(this, arguments); };
      soloPass = true; delete last[name];
      try { se(name, vol); } finally { soloPass = false; if (P) P.stop = st0; }
      return Math.max(0.1, end - t0);
    },
    ambTest(k, sec) { if (!ctx || ctx.state !== 'running' || !SND.on()) return false; ambForce = { k, until: performance.now() + (sec || 4) * 1000 }; return true; },   // v3.07：環境音を数秒（ゲーム中の画面で鳴らす）
    amb,                   // 環境音の大きさ（0〜1）を、画面の様子から決めて渡す
    dbg: () => ({ menu: menuMul, fade: bgmIn ? +bgmIn.gain.value.toFixed(2) : 0, busy, pos: pos() ? +pos().t.toFixed(1) : null, held, mst: mst ? +mst.gain.value.toFixed(2) : 1, serev: seRevG ? +seRevG.gain.value.toFixed(3) : 0, depth: +depthMul.toFixed(2), deep: +deepT.toFixed(2), rev: revG ? +revG.gain.value.toFixed(3) : 0, room: roomMul, lp: bgmF ? Math.round(bgmF.frequency.value) : 0, ctx: ctx && ctx.state, song: cur && cur.id, playing: !!(cur && (cur.el ? !cur.el.paused : cur.node)), loaded: Object.keys(bufCache), read: Object.keys(abCache), amb: Object.fromEntries(Object.entries(AMB).map(([k, a]) => [k, +(a.lv || 0).toFixed(2)])) }),   // 試験用
  };
  window.SND = SND;
  const song = id => SONGS.find(x => x.id === id) || SONGS[0];
  const wetUpd = tc => { seRevG.gain.setTargetAtTime(Math.max(0.6 * deepT, 0.9 * echoT), ctx.currentTime, tc); ambRevG.gain.setTargetAtTime(0.9 * echoT, ctx.currentTime, tc); };   // 効果音・環境音の響き：深さと温泉の、強い方
  const setF = tc => { if (!bgmF) return; const f = Math.min(20000 * Math.pow(1800 / 20000, deepT), roomMul < 1 ? 700 : 20000); bgmF.frequency.setTargetAtTime(f, ctx.currentTime, tc); };   // こもり：深さ（いちばん深くて1800Hzより上を削る）と室内（700Hz）の、こもる方
  const bgmVol = () => { const s = cur ? song(cur.id) : song(pref.song); return pref.bgm * pref.bgm * 1.008 * (s.vol || 1) * Math.max(0.15, depthMul * roomMul * menuMul * duckMul) * (solo ? 0 : 1) * sirK; };   // v3.08：サウンドテストの間は曲なし   // v2.95：地下と室内を掛けても 0.15 より小さくしない   // つまみは2乗（小さい所を細かく）

  let unlocked = false;
  const aSess = t => { try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) { /* 古いブラウザ */ } };   // v2.96：iPhone（iOS 17〜）で、マナースイッチがオンでも鳴らす（音オフの時は元に戻す）
  function unlock() {
    if (!SND.on()) return;
    if (unlocked && ctx && ctx.state === 'running') return;   // もう鳴らせる（さわるたびに音量をやり直さない）
    aSess('playback');
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ctx = new AC();
        mst = ctx.createGain(); mst.gain.value = held ? 0 : 1; mst.connect(ctx.destination);   // v2.97：全部の音はここを通る
        seG = ctx.createGain(); { const cp = ctx.createDynamicsCompressor(); cp.threshold.value = -12; cp.knee.value = 8; cp.ratio.value = 8; cp.attack.value = 0.002; cp.release.value = 0.15; seG.connect(cp); cp.connect(mst); }   // v2.95：効果音を大きくした分、重なって割れないように押さえる
        bgmIn = ctx.createGain(); bgmG = ctx.createGain(); bgmIn.connect(bgmG); bgmF = ctx.createBiquadFilter(); bgmF.type = 'lowpass'; bgmF.frequency.value = 20000; bgmF.Q.value = 0.5; bgmG.connect(bgmF); bgmF.connect(mst);
        { const cv = ctx.createConvolver(), L = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, L, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2); } cv.buffer = ir; revG = ctx.createGain(); revG.gain.value = 0; bgmF.connect(revG); revG.connect(cv); cv.connect(mst);
          seRevG = ctx.createGain(); seRevG.gain.value = 0; seG.connect(seRevG); seRevG.connect(cv); wetIn = ctx.createGain(); wetIn.connect(cv);   // v2.97：効果音も深い所で響く
          const dl = ctx.createDelay(1), fb = ctx.createGain(), dlp = ctx.createBiquadFilter(), dout = ctx.createGain(); dl.delayTime.value = 0.34; fb.gain.value = 0.42; dlp.type = 'lowpass'; dlp.frequency.value = 1600; dout.gain.value = 0.55;
          revG.connect(dl); seRevG.connect(dl); wetIn.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(dout); dout.connect(mst); }   // v2.97：やまびこ（0.34秒ごとに、こもりながら小さくなって返ってくる）   // v2.95：深い所の残響（洞窟の響き。作りものの響きを曲に少しだけ足す）
        ambG = ctx.createGain(); ambG.connect(mst); ambRevG = ctx.createGain(); ambRevG.gain.value = 0; ambG.connect(ambRevG); ambRevG.connect(wetIn);   // v2.98：環境音も響きへ（効果音の響きの入口に合流）
        const n = Math.floor(ctx.sampleRate * 2); noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        { const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); b.connect(ctx.destination); b.start(0); }   // v2.96：古いiPhoneは、さわった時に無音を1つ鳴らすと音が出せるようになる
      }
      if (ctx.state !== 'running' && !document.hidden) { const p = ctx.resume(); if (p && p.then) p.then(() => { if (ctx.state === 'running') { unlocked = true; apply(); } }, () => { }); }   // v2.96：iPhone は suspended のほか interrupted（電話など）もある
      else if (ctx.state === 'running') unlocked = true;
    } catch (e) { ctx = null; return; }
    apply();
  }

  // 設定と画面の状態に合わせる：音量・曲を鳴らす／止める
  function apply() {
    if (!ctx) return;
    seG.gain.value = pref.se * 2.7 * sirK * (solo ? tVol : 1);   // v2.95：3倍（キノメノ「SEとBGM 50で、SEがほぼ聞こえない」）
    ambG.gain.value = pref.se * 0.8 * sirK * (solo ? tVol : 1);
    bgmG.gain.value = bgmVol();
    const want = SND.on() && !document.hidden && !busy && !endOn ? (SND.title() || !SND.songOk(pref.song) ? 'm4' : pref.song) : null;   // タイトルではいつもメインテーマ
    if (cur && cur.id !== want) stopSong();
    if (want && !cur) playSong(want);
    if (!SND.on()) { ambStop(); aSess('auto'); }
  }
  function fadeIn() {   // v2.98：曲の出だしを3秒かけて大きく
    const t = ctx.currentTime, g = bgmIn.gain; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + 3);
  }
  function stopSong() {
    if (!cur) return;
    try { if (cur.node && cur.node.stop) cur.node.stop(); } catch (e) { /* もう止まっている */ }
    if (cur.el) { cur.el.pause(); cur.el.removeAttribute('src'); cur.el.load(); }
    try { if (cur.node) cur.node.disconnect(); } catch (e) { /* 何もしない */ }
    cur = null;
  }
  // 曲のファイルを読む（進み具合も数える）
  function fetchAB(s) {
    if (abCache[s.id]) return Promise.resolve(abCache[s.id]);
    if (loading[s.id]) return loading[s.id].p;
    const L = loading[s.id] = { got: 0, total: 0 };
    const get = url => fetch(url).then(r => {
      if (!r.ok) throw new Error('http ' + r.status);
      L.total = +r.headers.get('content-length') || 0;
      if (!r.body || !r.body.getReader) return r.arrayBuffer();
      const rd = r.body.getReader(), parts = [];
      const pump = () => rd.read().then(({ done, value }) => {
        if (done) { const out = new Uint8Array(L.got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer; }
        parts.push(value); L.got += value.length; return pump();
      });
      return pump();
    });
    L.p = get(s.src).then(ab => { abCache[s.id] = ab; delete loading[s.id]; return ab; })
      .catch(e => { delete loading[s.id]; throw e; });
    return L.p;
  }
  function preload() {
    if (!SND.on()) return;
    const s = song('m4'); if (!bufCache[s.id]) fetchAB(s).catch(() => { /* 鳴らす時にもう一度 */ });
  }
  // v2.91：メインテーマ以外は一度に読まない。持っている曲を1曲ずつ、間をあけて読んでおく（ブラウザが覚えるので、選んだ時すぐ鳴る）
  const fetched = new Set(); let pfT = 0;
  function prefetch(ids) {
    clearTimeout(pfT);
    const next = () => {
      if (!SND.on() || document.hidden) { pfT = setTimeout(next, 20000); return; }
      const id = ids.find(x => !fetched.has(x) && x !== 'm4'); if (!id) return;
      fetched.add(id); fetch(song(id).src).then(r => r.arrayBuffer()).catch(() => fetched.delete(id)).then(() => { pfT = setTimeout(next, 15000); });
    };
    pfT = setTimeout(next, 8000);
  }
  // v3.12：メインテーマは MP3（軽い）。MP3 は頭と終わりに短い無音が付くので、元の長さ（n＝44.1kHzでの数）ぴったりに切ってから繰り返す
  // （頭の無音を自分で取るブラウザ（Chrome など）はもう同じ長さなので、そのまま。取らないブラウザは、エンコーダの決まった遅れ 1105 を切る）
  function fitLoop(buf, s) {
    if (!s.n) return buf;
    const sr = buf.sampleRate, want = Math.round(s.n * sr / 44100);
    if (Math.abs(buf.length - want) <= 2) return buf;
    const skip = buf.length > want ? Math.min(buf.length - want, Math.round(1105 * sr / 44100)) : 0, len = Math.min(want, buf.length - skip);
    const out = ctx.createBuffer(buf.numberOfChannels, len, sr);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) out.getChannelData(ch).set(buf.getChannelData(ch).subarray(skip, skip + len));
    return out;
  }
  function decode(ab) { return new Promise((ok, ng) => { const p = ctx.decodeAudioData(ab.slice(0), ok, ng); if (p && p.catch) p.catch(ng); }); }
  function startBuf(me, off) {   // ループ曲を off 秒の所から鳴らす（シーク用に、鳴らし始めた時刻を覚える）
    if (me.node) { try { me.node.stop(); me.node.disconnect(); } catch (e) { /* 何もしない */ } }
    const n = ctx.createBufferSource(); n.buffer = me.buf; n.loop = true; n.connect(bgmIn); n.start(0, off); if (!off) fadeIn(); me.node = n; me.t0 = ctx.currentTime - off;
  }
  // v2.91：再生位置（音の窓のシークバー）
  function pos() {
    if (!cur || !ctx) return null;
    if (cur.buf) { const d = cur.buf.duration; return { t: ((ctx.currentTime - cur.t0) % d + d) % d, d }; }
    if (cur.el && isFinite(cur.el.duration) && cur.el.duration > 0) return { t: cur.el.currentTime, d: cur.el.duration };
    return null;
  }
  function seek(t) {
    if (!cur || !ctx) return;
    if (cur.buf) startBuf(cur, Math.max(0, Math.min(cur.buf.duration - 0.05, t)));
    else if (cur.el && isFinite(cur.el.duration)) cur.el.currentTime = Math.max(0, Math.min(cur.el.duration - 0.1, t));
  }
  function playSong(id) {
    const s = song(id);
    const me = { id: s.id }; cur = me; bgmG.gain.value = bgmVol();
    if (s.buf) {
      const go = buf => { if (cur !== me) return; me.buf = buf; startBuf(me, 0); };
      if (bufCache[s.id]) { go(bufCache[s.id]); return; }
      fetchAB(s).then(decode).then(buf => fitLoop(buf, s))
        .then(buf => { bufCache[s.id] = buf; delete abCache[s.id]; go(buf); }).catch(() => { if (cur === me) cur = null; });
    } else {
      const el = new Audio(); el.src = s.src; el.loop = true; el.preload = 'auto';
      try { const n = ctx.createMediaElementSource(el); n.connect(bgmIn); me.node = n; fadeIn(); } catch (e) { /* 古いブラウザは要素の音量のまま */ }
      me.el = el; const p = el.play(); if (p && p.catch) p.catch(() => { /* さわる前は鳴らない。次にさわった時に鳴る */ if (cur === me) cur = null; });
    }
  }

  // ---- v3.19 エンディング：歌入りの「4%」（snd/m4song.mp3・約184秒）と、発射の音 ----
  // 出発の「はい」で、ふだんの曲・効果音・環境音を全部止める（endOn）。鳴るのは END_SE の音と、ロケットのごおお（roar）と、歌入りの曲だけ
  const END = { id: 'end', src: 'snd/m4song.mp3', vol: 1.6 };   // v3.19：音楽の音量の設定どおり。実測（曲50）：ふだんの4% -29.0dB → これで -24.0dB（約5dB大きく。このファイルは4%のループより2.2dB小さいので 0.7×1.78×1.29）
  const END_SE = new Set(['rBeep', 'rGo', 'rIgnite', 'rBoost', 'rLand', 'wan', 'whoosh', 'good']);
  let endNo = false, endG = null, endNode = null, endT0 = 0, endBuf = null, rr = null, endPrepP = null;
  function duckSet(tc) { if (!ctx) return; const t = ctx.currentTime; seG.gain.setTargetAtTime(pref.se * 2.7 * sirK * (solo ? tVol : 1), t, tc); ambG.gain.setTargetAtTime(pref.se * 0.8 * sirK * (solo ? tVol : 1), t, tc); bgmG.gain.setTargetAtTime(bgmVol(), t, tc); }
  function sirenStop(fade) { if (!sir) return; const S0 = sir; sir = null; clearTimeout(S0.tm); try { const t = ctx.currentTime; S0.g.gain.cancelScheduledValues(t); S0.g.gain.setValueAtTime(S0.g.gain.value, t); S0.g.gain.linearRampToValueAtTime(0, t + (fade || 0.05)); S0.src.forEach(o => o.stop(t + (fade || 0.05) + 0.05)); } catch (e) { /* もう止まっている */ } }
  const endVol = () => pref.bgm * pref.bgm * 1.008 * END.vol;
  function endStopSong() { if (endNode) { try { endNode.stop(); endNode.disconnect(); } catch (e) { /* もう止まっている */ } } endNode = null; if (endG) { try { endG.disconnect(); } catch (e) { /* 外れている */ } endG = null; } }
  function roarStop() { if (!rr) return; try { rr.src.forEach(s => s.stop()); rr.g.disconnect(); } catch (e) { /* 何もしない */ } rr = null; }
  function roarMake() {   // ごおお（低い雑音＋うなり）と、風（しゅー）。大きさは roar() で変える
    const g = ctx.createGain(); g.gain.value = 0; g.connect(mst);
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; const ng = ctx.createGain(); ng.gain.value = 0;
    n.connect(lp); lp.connect(ng); ng.connect(g);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 38; const olp = ctx.createBiquadFilter(); olp.type = 'lowpass'; olp.frequency.value = 120; const og = ctx.createGain(); og.gain.value = 0;
    o.connect(olp); olp.connect(og); og.connect(g);
    const n2 = ctx.createBufferSource(); n2.buffer = noiseBuf; n2.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7; const wg = ctx.createGain(); wg.gain.value = 0;
    n2.connect(bp); bp.connect(wg); wg.connect(g);
    n.start(0, Math.random()); n2.start(0, Math.random()); o.start();
    g.gain.value = pref.se * 1.6;
    rr = { g, ng, og, wg, lp, src: [n, n2, o], lv: -1, wd: -1 };
  }
  Object.assign(SND, {
    siren(on, o) {   // 緊急連絡のサイレン「ビー・ビー・ビー、（間）」をくり返す。はじめの loudN 回だけ少し大きく。鳴っている間は、ほかの音を duck 倍に
      o = o || {}; on = !!on;
      if (!on) { if (!sir && sirK === 1) return; sirenStop(0.15); sirK = 1; duckSet(0.3); return; }
      if (!ctx || sir || !SND.on() || endOn) return;
      const g = ctx.createGain(); g.gain.value = 0; g.connect(mst);
      const os = ctx.createOscillator(); os.type = 'square'; os.frequency.value = o.freq || 620; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; os.connect(lp); lp.connect(g);
      os.start(); sir = { g, src: [os], n: 0, tm: 0 };
      const on1 = o.beep || 0.42, off1 = o.gap || 0.18, N = o.n || 3, per = N * (on1 + off1) + (o.rest || 1);
      const cyc = () => {
        if (!sir || sir.g !== g) return;
        const t = ctx.currentTime + 0.05, v = pref.se * (sir.n++ < (o.loudN ?? 1) ? o.loud ?? 0.22 : o.quiet ?? 0.11);
        for (let i = 0; i < N; i++) { const a2 = t + i * (on1 + off1); g.gain.setValueAtTime(0, a2); g.gain.linearRampToValueAtTime(v, a2 + 0.015); g.gain.setValueAtTime(v, a2 + on1 - 0.03); g.gain.linearRampToValueAtTime(0, a2 + on1); }
        sir.tm = setTimeout(cyc, per * 1000);
      };
      cyc();
      sirK = o.duck ?? 0.3; duckSet(0.25);
    },
    endLoad() { fetchAB(END).catch(() => { /* 鳴らす時にもう一度 */ }); },   // 出発ボタンを押した時に読み始める（画面をさわる前でも読める）
    endReady: () => !!(endBuf || abCache.end),
    endMode(on, fade) {   // 「はい」で true：全部の音（サイレンも）を fade 秒で消す。旅から戻ったら false：ふだんに戻す
      on = !!on; if (on === endOn) return; endOn = on; if (on) endNo = false;
      if (!ctx) { sir = null; sirK = 1; return; }
      const done = () => { stopSong(); ambStop(); sirenStop(0.05); sirK = 1; apply(); };
      if (on && fade > 0 && !held) {
        const t = ctx.currentTime; mst.gain.cancelScheduledValues(t); mst.gain.setValueAtTime(mst.gain.value, t); mst.gain.linearRampToValueAtTime(0, t + fade);   // 全部の音がいっしょに小さくなる
        setTimeout(() => { done(); if (!held && ctx) { const t2 = ctx.currentTime; mst.gain.cancelScheduledValues(t2); mst.gain.setValueAtTime(1, t2); } }, fade * 1000 + 80);
      } else if (on) done();
      else { endStopSong(); roarStop(); sirenStop(0.05); sirK = 1; endBuf = null; endPrepP = null; apply(); }   // 曲の中身は捨てる（スマホのメモリ）
    },
    endPrep() {   // 「はい」の時：曲を今のうちに音の形に直しておく（鳴らす時にかくつかないように）
      if (!ctx || endBuf || endPrepP) return;
      endPrepP = fetchAB(END).then(decode).then(buf => { endBuf = buf; delete abCache.end; }).catch(() => { endPrepP = null; });
    },
    endPlay() {   // 歌入りの曲を頭から（v3.19：フェードインなし）。鳴らせたら true（読み終わっていなければ、読み終わった所で鳴る）
      if (!ctx || !SND.on() || ctx.state !== 'running' || endNode) return !!endNode;
      const go = buf => {
        if (!endOn || endNode || endNo) return;
        endBuf = buf; endG = ctx.createGain(); endG.connect(mst);
        const t = ctx.currentTime; endG.gain.setValueAtTime(endVol(), t);
        const n = ctx.createBufferSource(); n.buffer = buf; n.connect(endG); n.start(t); endNode = n; endT0 = t;
      };
      if (endBuf) { go(endBuf); return true; }
      if (!endPrepP) SND.endPrep();   // v3.19：形に直すのは1回だけ（前は毎フレーム読み直していて、曲の始まりでかくついた）
      if (endPrepP && !endPrepP.hooked) { endPrepP.hooked = true; endPrepP.then(() => { if (endBuf) go(endBuf); }); }
      return false;
    },
    endGiveUp() { endNo = true; },   // 読むのが間に合わなかった：もう鳴らさない（絵とずれないように）
    endPos: () => (endNode && ctx ? ctx.currentTime - endT0 : null),   // 曲の何秒目か（鳴っていなければ null）
    endDur: () => (endBuf ? endBuf.duration : 183.9),
    endFade(sec) { if (!endG || !ctx) return; const t = ctx.currentTime; endG.gain.cancelScheduledValues(t); endG.gain.setValueAtTime(endG.gain.value, t); endG.gain.linearRampToValueAtTime(0, t + (sec || 1)); },
    roar(lv, wind) {   // ロケットの音：lv＝ごおおの大きさ（0〜1）・wind＝風（0〜1）
      if (!ctx || !SND.on() || ctx.state !== 'running') return;
      lv = Math.max(0, Math.min(1, lv || 0)); wind = Math.max(0, Math.min(1, wind || 0));
      if (!rr) { if (lv < 0.01 && wind < 0.01) return; roarMake(); }
      if (Math.abs(lv - rr.lv) < 0.02 && Math.abs(wind - rr.wd) < 0.02) return;
      rr.lv = lv; rr.wd = wind; const t = ctx.currentTime;
      rr.ng.gain.setTargetAtTime(0.55 * lv, t, 0.15); rr.og.gain.setTargetAtTime(0.32 * lv, t, 0.15); rr.lp.frequency.setTargetAtTime(220 + 900 * lv, t, 0.3); rr.wg.gain.setTargetAtTime(0.12 * wind, t, 0.4);
    },
  });
  SND.endOn = () => endOn;

  document.addEventListener('visibilitychange', () => {   // 画面が隠れたら止める
    if (!ctx) return;
    if (document.hidden) { ctx.suspend(); unlocked = false; if (cur && cur.el) cur.el.pause(); }
    else { ctx.resume(); if (cur && cur.el) { const p = cur.el.play(); if (p && p.catch) p.catch(() => { }); } apply(); }
  });
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(ev, unlock, true);   // v2.96：指で押した時は、さわり始め（pointerdown）は音を出してよい合図にならない（離した時の pointerup・touchend・click が合図）。前は pointerdown だけで、iPhone では鳴らなかった

  // ---- 合成の部品 ----
  const R = (a, b) => a + Math.random() * (b - a);
  function env(g, t, vol, atk, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function tone(f, t0, dur, type, vol, f2, dest, atk) {
    const t = ctx.currentTime + t0, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    env(g, t, vol, atk || 0.006, dur);
    o.connect(g); g.connect(dest || seG); o.start(t); o.stop(t + dur + 0.02);
  }
  // 雑音：o = { type:'lowpass'|'bandpass'|'highpass', f, f2（終わりの周波数）, q, atk, dest }
  function bubble(t0, vol, dest) { const f = R(450, 1100); tone(f, t0, R(0.03, 0.07), 'sine', vol, f * R(1.5, 2.3), dest, 0.002); }   // v3.06：水のあわ（ぷく）。雑音を使わない水の音（ちょろちょろ）
  function noise(t0, dur, vol, lp, o) {
    o = o || {};
    const t = ctx.currentTime + t0, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noiseBuf; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f || lp || 1200, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + dur); if (o.q) f.Q.value = o.q;
    env(g, t, vol, o.atk || 0.005, dur);
    n.connect(f); f.connect(g); g.connect(o.dest || seG); n.start(t, Math.random() * 1.5); n.stop(t + dur + 0.02);
  }
  // 人の声のような「もごもご」：のこぎり波を、母音の形の山（2つ）に通す
  const VOW = [[800, 1200], [300, 2300], [350, 1300], [500, 1900], [500, 900]];
  function syll(t0, dur, f0, vol, dest) {
    const t = ctx.currentTime + t0, o = ctx.createOscillator(), g = ctx.createGain(), v = VOW[Math.floor(Math.random() * VOW.length)];
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * R(0.85, 1.12), t + dur);
    env(g, t, vol, 0.03, dur);
    o.connect(g);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(dest || seG);   // v2.98：こもらせる所は2つの山で1つを共有（軽く）
    for (const fq of v) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = fq * R(0.9, 1.1); b.Q.value = 6; g.connect(b); b.connect(lp); }
    o.start(t); o.stop(t + dur + 0.02);
  }
  // v2.98：人ごとに 声の高さ（低い男の人〜子ども）・話す速さ（ゆっくり〜早口）・抑揚（上がる／下がる）を変える
  const VOICE = [[95, 140], [130, 190], [180, 260], [240, 330], [300, 400]];
  function mumble(t0, n, vol, dest) {
    const vr = VOICE[Math.floor(Math.random() * VOICE.length)], f0 = R(vr[0], vr[1]), rate = R(0.55, 1.6), bend = R(-0.25, 0.2);
    let t = t0;
    for (let i = 0; i < n; i++) { const d = R(0.06, 0.14) * rate, k = n > 1 ? i / (n - 1) : 0; syll(t, d, f0 * (1 + bend * k) * R(0.9, 1.12), vol, dest); t += d + R(0.01, 0.06) * rate + (Math.random() < 0.12 ? R(0.08, 0.2) : 0); }
  }
  // v3.13：犬の「わん」：のこぎり波を、上がって下がる音の高さで、口の形の山（帯域）に通す
  function bark(t0, k) {
    const t = ctx.currentTime + t0, o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), f = R(500, 580) * k;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.8, t); o.frequency.linearRampToValueAtTime(f * 1.15, t + 0.03); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.13);
    bp.type = 'bandpass'; bp.Q.value = 1.6; bp.frequency.setValueAtTime(900, t); bp.frequency.linearRampToValueAtTime(1700, t + 0.04); bp.frequency.linearRampToValueAtTime(800, t + 0.13);
    env(g, t, 0.55, 0.01, 0.13); o.connect(bp); bp.connect(g); g.connect(seG); o.start(t); o.stop(t + 0.16);
    noise(t0, 0.04, 0.05, 0, { type: 'bandpass', f: 2200, q: 1.5 });
  }
  function chirp(t0, dest, vol) { const f = R(3200, 4300); for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++) tone(f, t0 + i * 0.11, 0.06, 'sine', vol, f * 1.35, dest, 0.004); }

  const SE = {
    click() { tone(720, 0, 0.07, 'triangle', 0.2, 380); },                                   // とん
    deny() { tone(190, 0, 0.09, 'square', 0.1); },
    sell() { tone(1568, 0, 0.06, 'square', 0.06); tone(2093, 0.055, 0.2, 'square', 0.06); },
    drill() { noise(0, 0.06, 0.18, 700); tone(95, 0, 0.05, 'square', 0.06); },
    shovel() { noise(0, 0.07, 0.13, 0, { type: 'bandpass', f: 1100, f2: 520, q: 1.1 }); tone(150, 0.01, 0.05, 'sine', 0.08, 95); },   // 2026-12-11：社長のスコップ（ざっ）
    rock() { for (let i = 0; i < 3; i++) { tone(110, i * 0.11, 0.14, 'sine', 0.55, 45); noise(i * 0.11, 0.1, 0.2, 400); } },
    good() { [784, 988, 1319].forEach((f, i) => tone(f, i * 0.07, 0.16, 'triangle', 0.16)); },
    bad() { tone(440, 0, 0.13, 'square', 0.07); tone(330, 0.12, 0.2, 'square', 0.08); },
    // 会社レベルアップ：駆け上がり → 和音 → きらきら
    levelup() {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.085, 0.13, 'square', 0.07));
      [1047, 1319, 1568, 2093].forEach(f => tone(f, 0.53, 0.9, 'triangle', 0.08));
      tone(523, 0.53, 0.9, 'square', 0.04);
      for (let i = 0; i < 9; i++) tone(R(2000, 4200), 0.6 + i * 0.07, 0.12, 'sine', 0.05);
    },
    open() { noise(0, 0.36, 0.17, 0, { type: 'bandpass', f: 700, f2: 5200, q: 1.4, atk: 0.14 }); },         // v2.97：しゃー（伸びる。前は短い しゃっ）
    close() { noise(0, 0.32, 0.16, 0, { type: 'bandpass', f: 5000, f2: 650, q: 1.4, atk: 0.04 }); },        // v2.97：しゅー（縮む。前は短い しゅん）
    detail() { noise(0, 0.24, 0.3, 0, { type: 'bandpass', f: 700, f2: 3200, q: 1, atk: 0.06 }); tone(660, 0.03, 0.18, 'sine', 0.14, 990); },   // v2.95：大きく   // すわっ
    mumble() { mumble(0, 4 + Math.floor(Math.random() * 3), 0.5); },   // v2.95：大きく                       // もごもご
    place() { tone(150, 0, 0.18, 'sine', 0.6, 55); noise(0, 0.22, 0.32, 900); for (let i = 0; i < 3; i++) noise(0.04 + i * 0.04, 0.05, 0.08, 0, { type: 'bandpass', f: R(1500, 3000), q: 2 }); },   // どしゃ
    build() { [0, 0.2, 0.4, 0.62].forEach((t, i) => { tone(i % 2 ? 1150 : 1550, t, 0.06, 'square', 0.06); noise(t, 0.05, 0.12, 0, { type: 'highpass', f: 2500 }); tone(160, t, 0.08, 'sine', 0.32, 80); }); noise(0.75, 0.35, 0.1, 0, { type: 'bandpass', f: 900, q: 4 }); },   // 工事（とんかん・ぎゅいん）
    lvup() { [660, 880, 1100, 1320].forEach((f, i) => tone(f, i * 0.05, 0.08, 'square', 0.055)); tone(2640, 0.2, 0.2, 'triangle', 0.06); },   // 機械のレベルアップ
    crow() { [0, 0.34].forEach(t => { noise(t, 0.24, 0.12, 0, { type: 'bandpass', f: 1300, q: 3, atk: 0.02 }); const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t1 = ctx.currentTime + t; o.type = 'sawtooth'; o.frequency.setValueAtTime(640, t1); o.frequency.exponentialRampToValueAtTime(470, t1 + 0.24); b.type = 'bandpass'; b.frequency.value = 1200; b.Q.value = 2.5; env(g, t1, 0.3, 0.02, 0.24); o.connect(b); b.connect(g); g.connect(seG); o.start(t1); o.stop(t1 + 0.26); }); },   // かーかー
    whoosh() { noise(0, 1.4, 0.16, 0, { type: 'bandpass', f: 350, f2: 2600, q: 1.5, atk: 0.5 }); },         // しゅわー
    pop() { tone(170, 0, 0.06, 'sine', 0.26, 85); noise(0, 0.025, 0.05, 1600); },               // ぷっ
    horn() { [[0, 0.11], [0.17, 0.42]].forEach(([t, d]) => { [415, 520].forEach(f => { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t1 = ctx.currentTime + t; o.type = 'sawtooth'; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = 1800; g.gain.setValueAtTime(0.0001, t1); g.gain.exponentialRampToValueAtTime(0.06, t1 + 0.01); g.gain.setValueAtTime(0.06, t1 + d - 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t1 + d); o.connect(b); b.connect(g); g.connect(seG); o.start(t1); o.stop(t1 + d + 0.02); }); }); },   // ぷっぷー
    truck() { noise(0, 1.6, 0.4, 0, { type: 'lowpass', f: 180, f2: 520, atk: 0.4 }); tone(48, 0, 1.6, 'sawtooth', 0.09, 80, null, 0.4); },   // ごー
    knock() { [0, 0.14].forEach(t => { tone(950, t, 0.05, 'triangle', 0.09, 700); tone(380, t, 0.07, 'sine', 0.13); }); },   // こんこん
    out() { noise(0, 0.08, 0.28, 1300); tone(210, 0, 0.09, 'sine', 0.48, 80); },                // だっ
    puha() {   // v2.97：赤ちゃんが「ぷはー」と言ったような声（高い声の「ぷ」→ 息まじりの「はぁー」が下がっていく）
      noise(0, 0.025, 0.05, 0, { type: 'bandpass', f: 1500, q: 2 });   /* v2.99：「ぷ」は軽い くちびるの音だけ（低い ぼっ はおならに聞こえた） */   // ぷ（くちびるが はじける）  v2.98：小さく
      const t = ctx.currentTime + 0.09, d = 0.45, o = ctx.createOscillator(), g = ctx.createGain(), vb = ctx.createOscillator(), vg = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(400, t); o.frequency.linearRampToValueAtTime(430, t + 0.06); o.frequency.exponentialRampToValueAtTime(280, t + d);   // v2.98：低めに（前は520〜600で悲鳴のようだった）
      vb.frequency.value = 7; vg.gain.value = 6; vb.connect(vg); vg.connect(o.frequency);   // 声のゆれ
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.06); g.gain.setValueAtTime(0.06, t + 0.14); g.gain.exponentialRampToValueAtTime(0.0001, t + d);   /* v2.99：さらに半分 */   // v2.98：0.5→0.12。2026-12-12：小さくしていく命令が v2.98 からこのコメントの中に入っていて、声が最後にぶつっと切れていたのを戻した
      o.connect(g);
      for (const [fq, q, v] of [[900, 3, 1], [1400, 4, 0.5], [3000, 4, 0.12]]) { const b = ctx.createBiquadFilter(), bg = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = fq; b.Q.value = q; bg.gain.value = v; g.connect(b); b.connect(bg); bg.connect(seG); }   // あ（赤ちゃんの口の形）
      o.start(t); o.stop(t + d + 0.02); vb.start(t); vb.stop(t + d + 0.02);
      noise(0.08, 0.45, 0.08, 0, { type: 'bandpass', f: 1600, f2: 900, q: 1.2, atk: 0.05 });   /* v2.99：息も半分・低い所を減らす */   // はー（息。声より息を多めに）
    },
    tab() { tone(1250, 0, 0.035, 'sine', 0.12); },                                            // タブ：ぴっ
    remove() { tone(320, 0, 0.12, 'sine', 0.4, 120); noise(0, 0.12, 0.15, 0, { type: 'lowpass', f: 1500, f2: 300 }); },   // 撤去：ぽこっ
    hire() { tone(880, 0, 0.1, 'triangle', 0.12); tone(1175, 0.09, 0.16, 'triangle', 0.12); tone(2350, 0.18, 0.2, 'sine', 0.04); },   // 雇う
    research() { [520, 690, 880].forEach((f, i) => tone(f, i * 0.07, 0.07, 'sine', 0.13, f * 1.5)); },   // 研究を始める：ぽこぽこ（フラスコ）
    pay() { tone(2093, 0, 0.05, 'triangle', 0.035); tone(2637, 0.06, 0.08, 'triangle', 0.03); },   // 給料（静かに）
    gift() { [1568, 1976, 2349, 3136].forEach((f, i) => tone(f, i * 0.06, 0.25, 'triangle', 0.08)); },   // 会長からのお金
    bonus() { [1319, 1568, 2093, 2637, 3136].forEach((f, i) => tone(f, i * 0.05, 0.12, 'square', 0.04)); },   // ボーナス
    truckBack() { noise(0, 1.2, 0.3, 0, { type: 'lowpass', f: 480, f2: 160, atk: 0.3 }); tone(78, 0, 1.1, 'sawtooth', 0.07, 50, null, 0.3); },   // トラックが戻る
    win() { [784, 988, 1175, 1568, 1175, 1568, 2093].forEach((f, i) => tone(f, i * 0.06, 0.09, 'square', 0.05)); },   // 自販機の当たり
    rare() { [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.07, 0.4, 'triangle', 0.07)); for (let i = 0; i < 6; i++) tone(R(3000, 5000), 0.35 + i * 0.06, 0.1, 'sine', 0.04); },   // 珍しい物
    ouch() { [0, 0.16].forEach(t => tone(950, t, 0.12, 'square', 0.05, 480)); },             // いたいいたい
    bossPop() { tone(620, 0, 0.07, 'sine', 0.16, 940); },                                       // 吹き出しの「ぽん」
    quit() { [523, 440, 349].forEach((f, i) => tone(f, i * 0.2, 0.28, 'triangle', 0.1)); },  // やめた（悲しい）
    tick() { tone(1500, 0, 0.025, 'sine', 0.08); },                                            // 案内の ▼
    beep() { [0, 0.22].forEach(t => tone(1050, t, 0.09, 'square', 0.025)); },                  // フォークリフトのバック：ぴっぴっ
    elev() { tone(180, 0, 0.6, 'sine', 0.15, 300, null, 0.1); tone(1760, 0.62, 0.45, 'triangle', 0.07); },   // エレベーター：うぃーん・ちん
    shopOpen() { [[1319, 0], [988, 0.14], [1319, 0.28]].forEach(([f, t]) => { tone(f, t, 0.5, 'triangle', 0.09); tone(f * 2.01, t, 0.3, 'sine', 0.03); }); },   // 開店：からんころん
    boh() { noise(0, 0.25, 0.28, 0, { type: 'lowpass', f: 500, f2: 200, atk: 0.03 }); tone(90, 0, 0.2, 'sine', 0.26, 60); },   // 焼く機械：ぼっ
    gari() { for (let i = 0; i < 4; i++) noise(i * 0.035, 0.04, 0.12, 0, { type: 'bandpass', f: R(1200, 2600), q: 3 }); },   // 砕く機械：がりっ
    /* v3.00：機械ごとの作業の音（横穴掘削口は がりっ のまま。窯は ぼっ のまま） */
    mSmelt() { noise(0, 0.42, 0.3, 0, { type: 'lowpass', f: 380, f2: 150, atk: 0.06 }); tone(70, 0, 0.36, 'sine', 0.22, 50); for (let i = 0; i < 3; i++) noise(0.08 + i * 0.09, 0.02, 0.06, 0, { type: 'highpass', f: 3000 }); },   // 溶鉱炉：ごおっ（ぱちぱち）
    mGlass() { noise(0, 0.5, 0.2, 0, { type: 'bandpass', f: 600, f2: 1400, q: 1.5, atk: 0.12 }); tone(110, 0, 0.4, 'sine', 0.14, 95); },   // ガラス炉：ふおー
    mCast() { noise(0, 0.12, 0.12, 0, { type: 'lowpass', f: 700 }); noise(0.1, 0.45, 0.1, 0, { type: 'highpass', f: 4200, f2: 6000, atk: 0.02 }); },   // 鋳造機：とろっ・じゅー
    mChem() { [0, 0.12, 0.2, 0.34].forEach((t, i) => tone(R(380, 620), t, 0.07, 'sine', 0.13, R(800, 1100))); },   // 化学プラント：ぽこぽこ
    mCrush() { for (let i = 0; i < 6; i++) noise(i * 0.05, 0.05, 0.13, 0, { type: 'bandpass', f: R(500, 1200), q: 2.5 }); tone(85, 0, 0.12, 'sine', 0.2, 60); },   // クラッシャー：ごりごり
    mRoll() { noise(0, 0.5, 0.26, 0, { type: 'lowpass', f: 260, atk: 0.08 }); [0, 0.12, 0.24, 0.36].forEach(t => tone(120, t, 0.08, 'sine', 0.09, 100)); },   // 圧延機：ごろろ
    mSieve() { [0, 0.11, 0.22, 0.33].forEach(t => noise(t, 0.07, 0.07, 0, { type: 'highpass', f: R(3500, 5000), atk: 0.02 })); },   // ふるい：しゃかしゃか
    mCut() { tone(900, 0, 0.32, 'sawtooth', 0.025, 1500, null, 0.05); noise(0, 0.32, 0.07, 0, { type: 'bandpass', f: 2800, f2: 4200, q: 3, atk: 0.04 }); },   // 切断機：しゅいーん
    mPolish() { [0, 0.18].forEach(t => tone(1700, t, 0.1, 'triangle', 0.06, 2500, null, 0.02)); },   // 研磨機：きゅっきゅっ
    mPress() { tone(95, 0, 0.14, 'sine', 0.34, 55); noise(0, 0.05, 0.2, 0, { type: 'lowpass', f: 1200 }); tone(1830, 0.01, 0.18, 'triangle', 0.035); tone(2710, 0.01, 0.14, 'triangle', 0.025); },   // 工場：がしゃん
    mBag() { noise(0, 0.14, 0.12, 0, { type: 'bandpass', f: 3200, q: 1.2, atk: 0.01 }); noise(0.16, 0.1, 0.09, 0, { type: 'bandpass', f: 2600, q: 1.2 }); },   // 袋詰め機：がさっ
    mWash() { [0, 0.22].forEach(t => noise(t, 0.2, 0.17, 0, { type: 'bandpass', f: 500, f2: 1300, q: 1.8, atk: 0.06 })); },   // 洗浄機：ざぶざぶ
    mDraw() { tone(1300, 0, 0.36, 'sine', 0.045, 2100, null, 0.08); noise(0, 0.3, 0.04, 0, { type: 'bandpass', f: 5000, q: 4, atk: 0.06 }); },   // 伸線機：きゅいーん
    mAtelier() { [0, 0.15, 0.24].forEach(t => { tone(2350, t, 0.12, 'triangle', 0.05); tone(3520, t, 0.07, 'sine', 0.02); }); },   // 装飾工房：ちんちん
    mAsm() { [0, 0.07, 0.19, 0.26].forEach(t => { noise(t, 0.02, 0.1, 0, { type: 'bandpass', f: R(2000, 3200), q: 4 }); tone(R(700, 900), t, 0.03, 'square', 0.025); }); },   // 組立機：かちゃかちゃ
    mMetal() { [[0, 1], [0.3, 0.6]].forEach(([t, k]) => { tone(1180, t, 0.3, 'triangle', 0.07 * k); tone(1710, t, 0.22, 'sine', 0.04 * k); noise(t, 0.02, 0.1 * k, 0, { type: 'highpass', f: 2000 }); }); },   // 金属加工機：かーん
    mBox() { noise(0, 0.06, 0.16, 0, { type: 'lowpass', f: 900 }); tone(160, 0, 0.08, 'sine', 0.26, 90); noise(0.18, 0.03, 0.08, 0, { type: 'bandpass', f: 2400, q: 3 }); },   // 箱詰め機：ぱたん
    done() { tone(988, 0, 0.12, 'triangle', 0.1); tone(1319, 0.1, 0.25, 'triangle', 0.1); },   // 留守の計算が終わった
    gashan() { noise(0, 0.05, 0.3, 0, { type: 'lowpass', f: 900 }); tone(95, 0, 0.12, 'sine', 0.4, 60); [[0.02, 2900], [0.05, 2250], [0.09, 3400], [0.14, 2600]].forEach(([t, f]) => { tone(f, t, 0.1, 'square', 0.035, f * 0.96); noise(t, 0.06, 0.12, 0, { type: 'bandpass', f: f * 1.2, q: 4 }); }); },   // v2.95：自販機で缶が落ちる：がしゃん
    talk() { mumble(0, 3 + Math.floor(Math.random() * 3), 0.34); },   // v2.96：断面図の吹き出し（人がしゃべる）
    empty() { noise(0, 0.9, 0.12, 0, { type: 'bandpass', f: 420, f2: 900, q: 2.5, atk: 0.3 }); tone(196, 0.05, 0.7, 'sine', 0.05, 185, null, 0.2); },   // v2.96：断面図の吹き出し（だれもいない）：ひゅう…
    type() { tone(R(780, 860), 0, 0.035, 'triangle', 0.06, null, null, 0.002); },   // v3.08：案内の文字が出る音：ぷ（小さく短く）
    wan() { const k = R(0.95, 1.08); bark(0, k); bark(0.21, k * R(0.96, 1.03)); },   // v3.13：犬：わんわん（詳細を開いた時・ときどき地上で）
    rBeep() { tone(1320, 0, 0.12, 'square', 0.07); tone(2640, 0, 0.1, 'sine', 0.025); },   // v3.19：発射の秒読み：ぴっ
    rGo() { tone(1760, 0, 0.55, 'square', 0.07); tone(3520, 0, 0.4, 'sine', 0.025); },   // 秒読みの最後：ぴーっ
    rIgnite() { noise(0, 1.3, 0.55, 0, { type: 'lowpass', f: 180, f2: 1500, atk: 0.04 }); tone(55, 0, 1, 'sine', 0.6, 32); for (let i = 0; i < 6; i++) noise(R(0, 0.5), 0.04, 0.12, 0, { type: 'bandpass', f: R(1800, 3500), q: 2 }); },   // 火が入る：ごぉっ（ぱちぱち）
    rBoost() { tone(72, 0, 1.6, 'sine', 0.7, 30); noise(0, 2.4, 0.6, 0, { type: 'lowpass', f: 260, f2: 2400, atk: 0.06 }); noise(0.1, 1.8, 0.18, 0, { type: 'highpass', f: 2500, f2: 6000, atk: 0.35 }); tone(36, 0.05, 2, 'sawtooth', 0.12, 60, null, 0.2); },   // 上がる：どおおん
    rLand() { tone(330, 0, 0.07, 'triangle', 0.22, 190); noise(0, 0.05, 0.12, 0, { type: 'bandpass', f: 1800, q: 2 }); },   // 犬が乗る：とすっ
    zabu() { noise(0, 0.5, 0.12, 0, { type: 'lowpass', f: 1500, f2: 260, atk: 0.04 }); noise(0.04, 0.32, 0.05, 0, { type: 'bandpass', f: 800, f2: 420, q: 1.5, atk: 0.02 }); for (let i = 0; i < 6; i++) bubble(R(0.06, 0.55), R(0.02, 0.045)); },   // v3.06：ざぶん（お湯に入る。こもった水の音＋あわ）。前の かぽーん（こんこんこん）はやめた（テストプレイヤー「温泉のこんこんこんの音が気になりすぎ」・キノメノ「水が流れるちょろちょろ音みたいなのは？ざぶざぶとか」）
  };
  let sellN = 0, sellT = -9;
  function se(name, vol, pan, track) {   // v3.08：track＝鳴っている間も大きさと左右を変えられるように、つまみを返す   // v2.97：vol＝大きさ（0〜1。画面のまん中から遠い機械は小さく）。v2.98：pan＝左右（-1＝左〜1＝右）
    if (!ctx || !SND.on() || held || document.hidden || ctx.state !== 'running' || !SE[name]) return;
    if (solo && !soloPass) return;
    if (endOn && !END_SE.has(name)) return;   // v3.19：エンディング中は、発射の音と犬だけ
    const now = ctx.currentTime; if (now - (last[name] || -9) < (GAP[name] || 0.05)) return; last[name] = now;
    let v = vol === undefined ? 1 : Math.max(0, Math.min(1.8, vol));   /* v3.00：近い物は1より大きく（1.8まで） */
    v *= MVOL[name] || 1;   /* v3.00：機械の音は、横穴の がりっ に近い大きさにそろえる（測って決めた） */
    if (name === 'sell') { sellN = now - sellT < 1.5 ? sellN + 1 : 0; sellT = now; v *= Math.max(0.22, Math.pow(0.82, sellN)); }   // v2.98：収入が続く時は、だんだん小さく（1.5秒あくと元に戻る）
    if (v < 0.02) return;
    const g0 = seG; let g = null, p = null;
    if (pan && Math.abs(pan) > 0.03 && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(g0); }   // 古いブラウザは左右なし
    if (track && !p && ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); p.connect(g0); }
    if (track || Math.abs(v - 1) > 0.02) { g = ctx.createGain(); g.gain.value = v; g.connect(p || g0); seG = g; } else if (p) seG = p;
    let lf = null; if (MLOW[name]) { lf = ctx.createBiquadFilter(); lf.type = 'lowshelf'; lf.frequency.value = MLOW[name][1]; lf.gain.value = MLOW[name][0]; lf.connect(seG); seG = lf; }   /* v3.09：低い機械の音は、耳に届きにくい低音を削って、そのぶん大きく（低音のせいで圧縮が先にかかり、上げても聞こえなかった） */
    try { SE[name](); } catch (e) { SND.err = name + ': ' + e.message; /* 鳴らせなくても続ける（試験用に覚える） */ } finally { seG = g0; }
    if (track && g) return { g, p, mv: v / Math.max(0.0001, vol === undefined ? 1 : Math.max(0, Math.min(1.8, vol))) };
    if (g || p || lf) setTimeout(() => { try { if (lf) lf.disconnect(); if (g) g.disconnect(); if (p) p.disconnect(); } catch (e) { /* もう外れている */ } }, 4000);
    SND.lastSe = { name, v: +v.toFixed(2), pan: p ? +p.pan.value.toFixed(2) : 0 };   // 試験用
  }

  // ---- 環境音：くり返す音（雑音・うなり）と、ときどきの音（鳥・車・人の声）。大きさは main.js が決める ----
  const AMB = { crowd: {}, hum: {}, chirp: {}, fountain: {}, town: {}, bath: {}, belt: {}, shop: {} };
  function loopNoise(a, vol, type, f, q) {
    const n = ctx.createBufferSource(), fl = ctx.createBiquadFilter();
    n.buffer = noiseBuf; n.loop = true; fl.type = type; fl.frequency.value = f; if (q) fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol; n.connect(fl); fl.connect(g); g.connect(a.g); n.start(0, Math.random() * 1.5); a.src.push(n);
  }
  function ambMake(k) {
    const a = AMB[k]; a.g = ctx.createGain(); a.g.gain.value = 0; a.g.connect(ambG); a.src = [];
    if (k === 'crowd') {   // v2.97：雑踏（前は一定の雑音だけで、映らないテレビの音に聞こえた）
      const n = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), fl2 = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), lfo2 = ctx.createOscillator(), lg2 = ctx.createGain();
      n.buffer = noiseBuf; n.loop = true; fl.type = 'lowpass'; fl.frequency.value = 520; fl2.type = 'highpass'; fl2.frequency.value = 140; g.gain.value = 0.1;   /* 2026-12-08 キノメノ「ざわざわ音もう少し大きく」「控えめにしているBGMと同じかそれ以上のdbでないと聞こえないのでは？」：測ると、事務所を開いた時の曲（4割・こもり・メニューで5割）は約-43dB、ざわざわは前の0.035で約-51dB（8dB下）。0.1（前の+9dB）で、人が少ない時は曲より3dBほど下・人が多い時は曲より2dBほど上。人の多い施設の雑踏も同じ音 */
      lfo.frequency.value = 0.13; lg.gain.value = 0.057; lfo.connect(lg); lg.connect(g.gain);   // 大きさがゆっくり波打つ
      lfo2.frequency.value = 0.07; lg2.gain.value = 160; lfo2.connect(lg2); lg2.connect(fl.frequency);   // こもり具合もゆっくり変わる
      n.connect(fl); fl.connect(fl2); fl2.connect(g); g.connect(a.g); n.start(0, Math.random() * 1.5); lfo.start(); lfo2.start(); a.src.push(n, lfo, lfo2);
      a.swell = 1; a.mus = 0;
    }
    else if (k === 'hum') { for (const [f, v] of [[60, 0.04], [120, 0.03], [181, 0.015]]) { const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.value = v;   /* 2026-12-09：機械の部屋は 60Hz 中心でスマホではほぼ出ない。320Hz→900Hz まで通して倍音を出す（スマホ -45→-43dB・部屋の曲 -41dB） */ o.connect(lp); lp.connect(g); g.connect(a.g); o.start(); a.src.push(o); } }
    else if (k === 'fountain') { loopNoise(a, 0.045, 'highpass', 1800); loopNoise(a, 0.02, 'bandpass', 4500, 0.7);   /* v3.10：曲と同じくらいの大きさだったので半分（-6dB） */ }
    else if (k === 'town') loopNoise(a, 0.5, 'lowpass', 700);   /* 2026-12-09 キノメノ「ほぼ聞こえていない…dB調べて周りの音に負けないように」：地上の曲 -28dB に対し町は -54dB（スマホのスピーカーは低い音が出ない）。380Hz→700Hz まで通し、0.12→0.5 で約 -38dB */
    else if (k === 'belt') { loopNoise(a, 0.55, 'bandpass', 340, 1.4); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 7; g.gain.value = 0.04;   /* 2026-12-09 キノメノ「ほぼ聞こえていない…dB調べて周りの音に負けないように」：コンベアは -66dB（曲より38dB下）。220Hz→340Hz・0.05→0.55・ことこと 0.01→0.04 で、いっぱいの時 約 -40dB */ o.connect(g); g.connect(a.g); o.start(); a.src.push(o); }   // コンベア：ごく小さな ごろごろ
    else if (k === 'shop') { const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(); a.in = ctx.createGain(); a.in.gain.value = 0.5; hp.type = 'highpass'; hp.frequency.value = 220; lp.type = 'lowpass'; lp.frequency.value = 3800; a.in.connect(hp); hp.connect(lp); lp.connect(a.g); a.next = 0; a.step = 0; }   // v2.98：店内の曲（天井のスピーカー）
    // chirp・bath は、ときどき鳴る音だけ
  }
  function ambStop() { for (const a of Object.values(AMB)) { if (a.g) { try { a.src.forEach(s => s.stop()); a.g.disconnect(); } catch (e) { /* 何もしない */ } } a.g = null; a.lv = 0; } }
  let ambForce = null;   // v3.07：サウンドテストで、環境音を数秒だけ鳴らす
  function amb(lv) {
    if (solo || endOn) lv = {};   // v3.19：エンディング中も止める   // v3.08：サウンドテストの間は、ゲームの環境音を止める（テストの環境音だけ）
    if (ambForce && performance.now() < ambForce.until) { lv = Object.assign({}, lv || {}); lv[ambForce.k] = Math.max(lv[ambForce.k] || 0, ambForce.k === 'shop' ? 0.9 : 1.2); } else ambForce = null;
    if (!ctx || ctx.state !== 'running' || !SND.on()) return;
    for (const k of Object.keys(AMB)) {
      const v = Math.max(0, Math.min(2, (lv && lv[k]) || 0)), a = AMB[k]; a.lv = v;   // v2.95：室内の音は 1 より大きくしてよい（2まで）
      if (v > 0.01 && !a.g) ambMake(k);
      if (a.g) a.g.gain.setTargetAtTime(v, ctx.currentTime, 0.5);
    }
  }
  setInterval(() => { try { ambTick(); } catch (e) { SND.err = 'amb: ' + e.message; } }, 250);
  // v2.97：雑踏のときどきの音。人の声が重なり（波がある）、ときどき近くの人がはっきりしゃべり、遠くで車がぷっぷー、どこかの音楽がうっすら聞こえて消える
  function crowdTick(c) {
    const lv = Math.min(1, c.lv);
    c.swell = Math.max(0.35, Math.min(1.4, (c.swell || 1) + R(-0.12, 0.12)));   // 混み具合の波
    const busy = lv * c.swell;
    for (let i = 0; i < 3; i++) if (Math.random() < 0.55 * busy) mumble(R(0, 0.25), 1 + Math.floor(Math.random() * 3), R(0.018, 0.04), c.g);   // 遠くの声（小さく、たくさん）
    if (Math.random() < 0.05 * lv) mumble(0, 3 + Math.floor(Math.random() * 4), R(0.09, 0.14), c.g);   // 近くの人がしゃべる
    if (Math.random() < 0.015 * lv) { const g0 = seG, g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; g.gain.value = 0.3; g.connect(lp); lp.connect(c.g); seG = g; try { SE.horn(); } finally { seG = g0; } setTimeout(() => { try { g.disconnect(); lp.disconnect(); } catch (e) { /* 外れている */ } }, 2000); }   // 遠くの車：ぷっぷー
    if (!c.musT && Math.random() < 0.006 * lv) crowdMusic(c);   // どこかの店の音楽
    if (Math.random() < 0.02 * lv) for (let i = 0; i < 2; i++) tone(R(1800, 2600), i * 0.07, 0.03, 'sine', 0.015, null, c.g);   // 食器・小物の ちりん
  }
  function crowdMusic(c) {   // 6〜9秒、うっすら聞こえてきて消える（こもった、ゆったりした4和音）
    const len = R(6, 9), t0 = ctx.currentTime + 0.05, g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1100; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.05, t0 + len * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t0 + len); g.connect(lp); lp.connect(c.g);
    const keys = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]], root = R(0.85, 1.15), beat = R(0.38, 0.5);
    for (let b = 0, t = 0; t < len; b++, t += beat) {
      const ch = keys[Math.floor(b / 4) % 4];
      tone(ch[0] / 2 * root, t + 0.05, beat * 0.9, 'triangle', 0.5, null, g);   // ベース
      if (b % 2 === 1) ch.forEach(fq => tone(fq * root, t + 0.05, beat * 0.6, 'triangle', 0.18, null, g));   // あと打ちの和音
      if (Math.random() < 0.5) tone(ch[Math.floor(Math.random() * 3)] * 2 * root, t + 0.05, beat * 0.8, 'sine', 0.2, null, g);   // メロディっぽい音
    }
    c.musT = setTimeout(() => { c.musT = 0; try { g.disconnect(); } catch (e) { /* 外れている */ } }, (len + 1) * 1000);
  }
  // v2.98：ホームセンターの店内の曲。明るい8小節（F・Dm・B♭・C／F・Am・B♭・C）を くり返す。112拍／分、8分音符ごとに先へ0.6秒ぶん予約する
  const MF = m => 440 * Math.pow(2, (m - 69) / 12);
  const SHOP_MEL = [69, 0, 72, 0, 69, 67, 65, 0, 74, 0, 72, 69, 0, 0, 65, 67, 69, 0, 70, 0, 74, 0, 72, 0, 72, 0, 0, 0, 64, 65, 67, 0,
    69, 0, 72, 0, 77, 0, 76, 74, 72, 0, 69, 0, 76, 0, 72, 0, 74, 0, 72, 70, 69, 0, 67, 0, 64, 0, 67, 0, 65, 0, 0, 0];
  const SHOP_CH = [[41, [65, 69, 72]], [38, [62, 65, 69]], [46, [62, 65, 70]], [48, [64, 67, 72]], [41, [65, 69, 72]], [45, [64, 69, 72]], [46, [62, 65, 70]], [48, [64, 67, 72]]];
  function shopTick(a) {
    const e8 = 60 / 112 / 2, now = ctx.currentTime;
    if (!a.next || a.next < now) { a.next = now + 0.1; }
    while (a.next < now + 0.6) {
      const st = a.step % 64, bar = Math.floor(st / 8), b8 = st % 8, [bass, ch] = SHOP_CH[bar], off = a.next - now;
      if (b8 === 0 || b8 === 3 || b8 === 4) tone(MF(bass), off, e8 * 1.6, 'triangle', 0.5, null, a.in);   // ベース
      if (b8 === 6) tone(MF(bass + 7), off, e8 * 1.4, 'triangle', 0.4, null, a.in);
      if (b8 === 2 || b8 === 6) ch.forEach(m => { tone(MF(m), off, e8 * 1.2, 'sine', 0.09, null, a.in); tone(MF(m) * 2, off, e8 * 0.6, 'sine', 0.03, null, a.in); });   // ピアノのような あと打ち
      const mel = SHOP_MEL[st]; if (mel) { tone(MF(mel + 12), off, e8 * 1.8, 'sine', 0.16, null, a.in); tone(MF(mel + 12) * 3, off, e8 * 0.5, 'sine', 0.025, null, a.in); }   // メロディ（鉄琴のような音）
      noise(off, 0.03, b8 % 2 ? 0.05 : 0.025, 0, { type: 'highpass', f: 7000, dest: a.in });   // チッチッ
      a.step++; a.next += e8;
    }
  }
  function ambTick() {   // ときどきの音（0.25秒ごとに、くじを引く）
    if (!ctx || ctx.state !== 'running' || !SND.on() || held || document.hidden) return;
    const A = AMB;
    if (A.crowd.g && A.crowd.lv > 0.05) crowdTick(A.crowd);
    if (A.chirp.lv > 0.05) { if (!A.chirp.g) ambMake('chirp'); if (Math.random() < 0.14) chirp(0, A.chirp.g, 0.11); }   /* 2026-12-09 キノメノ「ほぼ聞こえていない…dB調べて周りの音に負けないように」：小鳥 0.07→0.11・鳴る確率 0.12→0.14（鳴った瞬間は曲より10dBほど上、平均は曲と同じくらい） */
    if (A.town.g && A.town.lv > 0.05) {
      if (Math.random() < 0.06) noise(0, R(2, 3.5), 0.12, 0, { type: 'bandpass', f: R(250, 400), f2: R(600, 900), q: 1, atk: R(0.8, 1.4), dest: A.town.g });   // 車が通る
      if (Math.random() < 0.05) mumble(0, 2 + Math.floor(Math.random() * 3), 0.035, A.town.g);   // 遠くの人の声
    }
    if (A.shop.lv > 0.05) { if (!A.shop.g) ambMake('shop'); shopTick(A.shop); } else if (A.shop.g) { A.shop.next = 0; A.shop.step = 0; }   // 止まったら次は頭から
    if (A.bath.lv > 0.05) { if (!A.bath.g) ambMake('bath'); const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) bubble(R(0, 0.25), R(0.03, 0.08), A.bath.g);   /* 2026-12-09：ちょろちょろ -57dB（部屋の曲 -41dB より16dB下）→ 約5倍で -44dB */ if (Math.random() < 0.02) { const g0 = seG; seG = A.bath.g; try { SE.zabu(); } finally { seG = g0; } } }   // v3.06：温泉の中は、お湯の ちょろちょろ（あわの音を続けて）＋ときどき ざぶん
  }
})();
