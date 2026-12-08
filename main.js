// ほりほり工場 / Dig Factory Tycoon v2.91（作業フォルダ名：採掘ゲーム）
// 画面をマス目に割り、地形・設備を描く。資源だけは別レイヤーで、マスに縛られず自由に動く。
// 横は固定の列数、縦（深さ）は無制限。拡大縮小・上下移動できる。
// 地上の事務所から作業員がドリル・機械へ歩いて行って操作する。
(() => {
'use strict';

const VERSION = '3.19';
const NOTE_URL = 'https://note.com/kinomeno/n/n8ecbf906a59a';   // 紹介記事（noteでチップ・ご意見）
const SITE_URL = 'https://www.kinomeno.com/';   // v2.95：キノメノのサイト（遊び方などの下の作者の行・タイトルの下の名前）
const X_URL = 'https://x.com/kinome_no';   // キノメノのX（決まったら入れる。空の間はXのボタンを出さない）
// テスト用の管理メニュー：実機テストのため、当面は公開版でも出す（キノメノ指示 2026-11-23）。
// 消すときは false にする（または URL に ?nodev を付けるとその時だけ消える）
// 55 管理モード：タイトル画面の下の版の数字（v1.xx）を、3秒以内に5回続けて押すと入る／もう一度で出る。ブラウザに覚える
// v2.41 itch.io 版：index.html で window.KN_ITCH = 1 を立てる。管理モードは隠す（window.KN_ITCH_ADMIN = 1 で戻せる）。版の表示に (itch.io)。うらがわへは、もともと本サイトの住所の時しか送らない
const ITCH = !!(typeof window !== 'undefined' && window.KN_ITCH), ITCH_LOCK = ITCH && !window.KN_ITCH_ADMIN;
const NOLINK = !!(typeof window !== 'undefined' && window.KN_NOLINK); if (NOLINK) document.documentElement.classList.add('nolink');   // v3.11：外へのリンクを置けないサイト（CrazyGames・Y8）に載せる版は、外へのリンクを隠す（index.html で window.KN_NOLINK = 1）
if (window.SND) { window.SND.gate = () => sndOpen(); window.SND.songOk = id => songOwned(id); window.SND.title = () => inTitle; }   /* v2.89：音はいまは管理モードだけ。v2.91：曲は研究で増える・タイトルではメインテーマ */
const adminMode = () => { if (ITCH_LOCK) return false; try { return localStorage.getItem('dfAdminMode') === '1'; } catch (e) { return false; } };
const DEV = adminMode() || (!ITCH_LOCK && new URLSearchParams(location.search).has('dev'));

// ---- 盤面の設定 ----
const COLS = 14;
const SKY = 4;                 // 上から4行が空（地上）
const YARD_R = SKY - 1;        // 地上の建物の行（地面のすぐ上）
const OFFICE_C = Math.floor(COLS / 2) - 1;   // 事務所（地上の中央の2マス）
const YARD_C0 = OFFICE_C + 3;
let YARD_C = YARD_C0;   // ヤード（資源置き場）1マス。トラックもここに直接止まる（荷台からはみ出た山と重なる）
let BED = YARD_C, CAB = YARD_C;
const setYard = c => { YARD_C = BED = CAB = c; if (S) S.yardC = c; };   // ヤードの列（-1＝無い）   // トラックの止まる列（1マス）
// 釣り合いの数字（その他）：単独の数字や、式の中の数字。管理メニュー「釣り合い調整」で全部変えられる
const BAL = {
  tankCap: 100, facSlow: 0.1, drillHit: 0.6, grav: 14, loadRate: 10, walkH: 2.2, walkV: 1.2, restSec: 10, restLv: 0.05, walkDrain: 0.6,
  valueUp: 1.5, loan: 300, loanMax: 1500, advLv: 2, facSlots: 3, aditMax: 3, aditMaxSpeed: 0.5,
  hireFee0: 40, hireFeeLv: 30, wage0: 22, wageLv: 14, forkSpd0: 1.5, forkSpdG: 1.2, forkSpdMax: 3, forkBuy0: 300, forkBuyStep: 150,
  digCost0: 250, digCostG: 2.8, digMon0: 10, digMonG: 3, landCost0: 225000000,   /* v2.95：5倍（キノメノ「研究土地買収の値段5倍」） */ landCostG: 2,   /* v2.58：1列ずつになったので、伸びは×2（2回で前の×4）・最初は3倍（キノメノ78） */
  awayCost0: 300, awayCostG: 1.25,
  priceUpMul: 1.15, priceCostG: 1.6,
  ironP5: 0.17, ironP10: 0.33, goldP10: 0.035, goldP30: 0.08, diaP30: 0.045, diaP50: 0.11, oilP: 0.012, hotP: 0.03,   // v0.72：鉄・金・ダイヤを出やすく（×1.4）
  offCostG: 3, offCostG2: 2.5, offCostFrom: 14, offCapG: 1.18, capMax: 200, brandMul: 1.1, labAlone: 0.25, beltManned: 1.5, elevSpeed: 6, rareP: 0.006, museumFee: 1000, truckAdd0: 8000, truckAddG: 2.5, truck2nd: 3000,
  resGrow: 1.04, conneP: 0.1, lampMul: 1.15, awayExact: 120, awayStep: 0.05, awayRatio: 0.02, awayMax: 300, itemHp: 2, emitExp: 0.81, multi10: 10, multi100: 100, breakBurst: 10, resMonthMul: 1.5, wageLateG: 1.25, wageLateFrom: 6, itemMax: 110, zoneHard: 0.35, restMin: 8, clayP: 0.14, copperP: 0.1, coalP: 0.09, quartzP: 0.05, silverP: 0.06,
  bossFatPer: 0.13, bossFatRate: 0.0001, beltSlowPow: 3, beltSlowMin: 0.02, truckWait: 180, gift: 1000, co0Cost: 300, awayCushion: 5000,
};
const COST = { lamp: 200, drill: 50, fdrill: 120, adrill: 150, conv: 5, sort: 20, sort2: 40, tee: 15, cross: 15, tri: 25, branch: 20, vend: 600, hc: 30000, lab: 200, pipe: 8, pipex: 15, dc_fan: 300, dc_board: 2500, dc_flag: 100, dc_sign: 150, dc_plant: 120, dc_bench: 200, dc_photo: 250, dc_ore: 400, dc_cart: 300, dc_elight: 150, dc_ladder: 100, dc_fence: 80, shop: 300, spa: 800, park: 1200, power: 1000, refinery: 1500, museum: 20000, elev: 30, yard: 500 };
// 地上の施設（研究で増える。作業員がいないととても遅い）と、液体（石油・お湯）
const FAC_IDS = ['shop', 'spa', 'park', 'power', 'refinery', 'museum', 'hc'];   /* v2.68：噴水のある公園 */   // v2.40：お店   // v1.35：自販機は地下の設備へ   // v1.28：ホームセンター   // v1.27：自販機コーナー
const isFacTool = t => FAC_IDS.includes(t);
const WELL_RATE = { oil: 0.5, hot: 1 };   // 湧き口1つが1秒に出す量
const LAND0 = [OFFICE_C - 2, OFFICE_C + 3];   // 最初の土地（列の左端・右端）＝事務所を中心に6マス。研究「土地買収」で左右に1マスずつ広がる
const LAND_MAX = (OFFICE_C - 2) + (COLS - 1 - (OFFICE_C + 3));   // 土地買収の上限（v2.58：1列ずつ・左→右→左…。8回で全14マス）
// 調整できる数値：def＝初期値。キノメノが管理メニュー「調整」で動かし、結果をコピーしてClaudeに渡せる
const TUNE_DEF = [
  { k: 'month',      ja: '1か月の長さ（秒）',         en: 'Month length (s)',        min: 10,  max: 240,  step: 5,    def: 120 },   /* v2.56：60→120（年数が現実から離れすぎないように。給料は2倍・研究のか月は半分で、実際の時間あたりは同じ） */
  { k: 'startMoney', ja: '最初の資金',                en: 'Starting money',          min: 100, max: 3000, step: 50,   def: 500 },
  { k: 'price',      ja: '売値の倍率',                en: 'Sale price ×',            min: 0.5, max: 4,    step: 0.1,  def: 2.5 },
  { k: 'ore',        ja: '鉄・金・ダイヤの出やすさ',  en: 'Ore richness ×',          min: 0.5, max: 3,    step: 0.1,  def: 1.3 },
  { k: 'hard',       ja: '地面の硬さ',                en: 'Ground hardness ×',       min: 0.3, max: 3,    step: 0.1,  def: 1 },
  { k: 'drill',      ja: 'ドリルの速さ',              en: 'Drill speed ×',           min: 0.3, max: 3,    step: 0.1,  def: 1.5 },
  { k: 'unmanned',   ja: '作業員なしの時の速さ',      en: 'Speed without operator',  min: 0.05, max: 1,   step: 0.05, def: 0.2 },
  { k: 'wage',       ja: '給料の倍率',                en: 'Wages ×',                 min: 0,   max: 3,    step: 0.1,  def: 0.7 },
  { k: 'walk',       ja: '作業員の歩く速さ',          en: 'Worker walk speed ×',     min: 0.5, max: 3,    step: 0.1,  def: 0.6 },
  { k: 'belt',       ja: 'コンベアの速さ',            en: 'Conveyor speed ×',        min: 0.5, max: 3,    step: 0.1,  def: 1 },
  { k: 'fork',       ja: 'フォークリフトの速さ',      en: 'Forklift speed ×',        min: 0.5, max: 3,    step: 0.1,  def: 1 },
  { k: 'away',       ja: 'トラックが出かける秒数',    en: 'Truck trip (s)',          min: 1,   max: 20,   step: 1,    def: 5 },
  { k: 'digCost',    ja: '掘削の費用',                en: 'Dig cost ×',              min: 0.2, max: 3,    step: 0.1,  def: 1 },
  { k: 'resCost',    ja: '研究の費用',                en: 'Research cost ×',         min: 0.2, max: 3,    step: 0.1,  def: 1 },
  { k: 'resTime',    ja: '研究の時間',                en: 'Research time ×',         min: 0.2, max: 3,    step: 0.1,  def: 1 },
  { k: 'yield',      ja: '1マスから出る資源の数',     en: 'Items per cell ×',        min: 0.5, max: 3,    step: 0.1,  def: 1.1 },
  { k: 'deepHard',   ja: '深いほど硬くなる強さ',      en: 'Hardness growth ×',       min: 0,   max: 3,    step: 0.1,  def: 1 },
  { k: 'costGrow',   ja: '同じ物を建てるごとの値上がり', en: 'Price growth per unit',  min: 1,   max: 4,    step: 0.1,  def: 2.6 },
  { k: 'thru',       ja: '機械を通り抜ける速さ（コンベア比）', en: 'Pass-through speed', min: 0.02, max: 1, step: 0.02, def: 0.1 },
  { k: 'thruMax',    ja: '機械の中を同時に通り抜けられる数', en: 'Max items passing a machine', min: 1, max: 10, step: 1, def: 1 },
  { k: 'rockSlow',   ja: 'レベル不足で岩盤を掘る速さ', en: 'Bedrock speed w/o level', min: 0.005, max: 0.3, step: 0.005, def: 0.015 },
];
const TUNE = {};
for (const d of TUNE_DEF) TUNE[d.k] = d.def;
try { Object.assign(TUNE, JSON.parse(localStorage.getItem('digfactory.tune') || '{}')); } catch (e) { /* 保存できない環境 */ }
if (!TUNE.mon2) { if (TUNE.month === 60) TUNE.month = 120; TUNE.mon2 = 1; }   /* v2.56：前に保存した調整値の「1か月60秒」は120秒に */
const saveTune = () => { try { localStorage.setItem('digfactory.tune', JSON.stringify(TUNE)); } catch (e) { /* 無視 */ } };
const SUB_SEC = 0.02;          // 計算の刻み（秒）
const ANIM_SEC = 1.4;          // 出発・帰還アニメの長さ
const START_ZOOM = 1.8;        // 最初は拡大した状態から

// 作業員

// レベル（マスごと。レベル1が最弱）
// val/cost の表を使い切ったら、vg（力）・cg（値段）の倍率で伸び続ける。cap＝上限
const LV = {
  drill:   { v0: 0.5, vg: 1.5, c0: 30, cg0: 1.12, cgAt0: 0, cg: 1.12, cg2: 1.1, cgAt: 150, cap: Infinity },   /* v2.87：値段の伸び×1.12（Lv150からは×1.10） */   // v2.41：1.095→1.1（1回に複数出る・突破のどどどで稼ぎが増えた分、強化を高く）   // v1.08：値段の伸びは×1.095（岩盤10＝ドリル約210レベル＝数Bに合わせる）   // v0.95：強さは×1.5ずつ・値段は×1.3ずつ（次の岩盤まで約21レベル）   // v0.79：1レベルごとに力が2倍（上限なし。岩盤はドリルの強化で破る）                                   // 1回で削る力
  belt:    { val: [0.5, 0.59, 0.68, 0.77, 0.86, 0.94, 1.03, 1.12, 1.21, 1.3],   /* v2.95：最低0.50（キノメノ「コンベアスピード最小0.5」）。v2.87：10段・最高1.30 */   // v0.95：上がり方を半分以下・最大も半分以下に（前は 0.8〜3）
              cost: [30, 300, 3000, 30000, 1e6, 3e7, 1e9, 1e10, 1e11] },   /* v2.87：段を細かく・1B以上も3段 */   // v1.12：最高レベル（Lv5）は約1B。レベルだけで渋滞が解決しないように   // コンベアの速さ（マス/秒）。Lv1〜5。最後（Lv5＝乗る数が無制限）はとても高い
  machine: { v0: 1, vg: 1.3, c0: 100, cg: 2.5, cap: 5 },   // レベルアップは5回まで（強化だけで解決しないように。効率化・施設を生かす余地を残す）   // 強化の値段は1レベルごとに2.5倍（作った物の売値は1.5倍ずつ上がるので、伸びすぎないように）                                    // 加工の速さ（倍）
  truck:   { val: [5, 8, 12, 18, 26, 38, 55, 80],   // v1.05：最初から5個（序盤にヤードが山にならない）
             vg: 1.5, cost: [60, 160, 400, 900, 2000, 4000, 8000], cg: 2.1, cap: 80 },   /* v2.57：強化の値段を2倍（キノメノ72） */   // 積める数（最初は2個だけ）
  fork:    { val: [2, 4, 6, 6, 6], vg: 2, cost: [60, 300, 1500, 7500], cg: 2.1, cap: 4 },   // v2.38：最大6に（足りすぎていた。前は 2〜10）。3段目までは前のまま（減らすと序盤に荷おろし場が詰まり、会社Lv1から進まないことがあった）   // v2.24：1台で多く運ぶ（台数を減らしても回るように）          // v0.98：積める数は4まで・速さはレベルで上がらない（台数を増やす意味を出す）
};
function lvVal(g, lv) {
  const d = LV[g];
  if (d.val) return lv < d.val.length ? d.val[lv] : Math.round(d.val[d.val.length - 1] * Math.pow(d.vg, lv - d.val.length + 1));
  return Math.round(d.v0 * Math.pow(d.vg, lv) * 100) / 100;
}
function lvCost(g, lv) {
  const d = LV[g];
  if (d.cost) return lv < d.cost.length ? d.cost[lv] : Math.round(d.cost[d.cost.length - 1] * Math.pow(d.cg, lv - d.cost.length + 1));
  if (d.cgAt) { const a0 = Math.min(d.cgAt0 || 0, d.cgAt), e = Math.min(lv, a0), m = Math.max(0, Math.min(lv, d.cgAt) - a0), l = Math.max(0, lv - d.cgAt); return Math.round(d.c0 * Math.pow(d.cg0 || d.cg, e) * Math.pow(d.cg, m) * Math.pow(d.cg2, l)); }   // v2.87：中盤 cg・Lv cgAt から cg2。v2.88：序盤（Lv cgAt0 まで）は cg0
  return Math.round(d.c0 * Math.pow(d.cg, lv));
}

// 資源と製品（v＝1個の売値）
const ITEMS = {
  soil:     { v: 1,   c: ['#b08456', '#5e4026'], s: 'circle' },
  stone:    { v: 2,   c: ['#9a958d', '#4f4b46'], s: 'circle' },
  iron:     { v: 8,   c: ['#aeb8c6', '#4c5664'], s: 'circle' },
  gold:     { v: 25,  c: ['#ffd34d', '#7a5a00'], s: 'circle' },
  dia:      { v: 60,  c: ['#bfe9ff', '#3d7896'], s: 'circle' },
  gravel:   { v: 3,   c: ['#cbc5b8', '#6d675d'], s: 'small' },
  brick:    { v: 3,   c: ['#c0583c', '#6e2a18'], s: 'rect' },
  ironbar:  { v: 22,  c: ['#c9d2de', '#4c5664'], s: 'bar' },
  goldbar:  { v: 65,  c: ['#ffd34d', '#7a5a00'], s: 'bar' },
  tool:     { v: 60,  c: ['#8fa0b6', '#2f3a48'], s: 'hammer' },
  jewel:    { v: 170, c: ['#ffcf3a', '#8a5a00'], s: 'ring' },
  diaClean: { v: 80,  c: ['#d8f3ff', '#3d7896'], s: 'gem' },
  diaCut:   { v: 120, c: ['#e9f9ff', '#2d6886'], s: 'gem' },
  gem:      { v: 200, c: ['#f2fcff', '#1f5a7a'], s: 'gem' },
  bag:      { v: 0,   c: ['#d8c9a0', '#6d5f3c'], s: 'bag' },
  crate:    { v: 0,   c: ['#b08a55', '#5b4426'], s: 'crate' },   /* v2.66（27）木箱：同じ中身の袋5つ（中身は of・値段は v） */
  fuel:     { v: 40,  c: ['#e0a040', '#6a4410'], s: 'rect' },   // 燃料（製油所で石油から）
  tile:      { v: 6,   c: ['#d9d4c8', '#7d776b'], s: 'square' },   // タイル（石を切断）
  glossTile: { v: 14,  c: ['#f4f1ea', '#8a8478'], s: 'square' },   // つやタイル（タイルを研磨）
  wire:      { v: 30,  c: ['#9aa3ae', '#3c4450'], s: 'coil' },    // ワイヤー（鉄の延べ棒を引き延ばす）
  goldDust:  { v: 30,  c: ['#ffe27a', '#9a7400'], s: 'small' },    // 金粉（金をクラッシャーで砕く。1つの金から2つ）
  goldleaf:  { v: 95,  c: ['#ffe27a', '#9a7400'], s: 'rect' },     // 金箔（金の延べ棒を引き延ばす）
  decoIron:  { v: 320, c: ['#c9d2de', '#d0661f'], s: 'gem' },      // 高級装飾品（鉄）：鉄の延べ棒＋宝石
  decoGold:  { v: 420, c: ['#ffd34d', '#b0306a'], s: 'gem' },      // 高級装飾品（金）：金の延べ棒＋宝石
  // 珍しい資源（深い所でまれに掘り当てる。博物館に飾れる）
  ammonite:  { v: 2000,  c: ['#d8c9a0', '#6d5f3c'], s: 'shell' },
  fossil:    { v: 3000,  c: ['#ece6d4', '#7d776b'], s: 'bone' },
  haniwa:    { v: 5000,  c: ['#c98a5a', '#6e3a18'], s: 'haniwa' },
  rareMin:   { v: 8000,  c: ['#b79be6', '#3d2a66'], s: 'gem' },
  relic:     { v: 15000, c: ['#ffd34d', '#5e4026'], s: 'cup' },
  // v0.83 新しい資源（粘土・銅・石炭・石英・銀）と、その製品
  clay:      { v: 2,    c: ['#c9a27a', '#6e4a2a'], s: 'circle' },   // 粘土（5〜15m）
  copper:    { v: 25,   c: ['#d98a4a', '#6a3a14'], s: 'circle' },   // 銅（10m〜）
  coal:      { v: 8,    c: ['#4a4a52', '#141418'], s: 'circle' },   // 石炭（20m〜）
  quartz:    { v: 60,   c: ['#eef4f8', '#7a92a6'], s: 'gem' },      // 石英（30m〜）
  silver:    { v: 40,   c: ['#dfe4ea', '#5a6270'], s: 'circle' },   // 銀（40m〜）
  kawara:    { v: 12,   c: ['#6a6f78', '#3a3d44'], s: 'wave' },     // 瓦（粘土を焼く）
  pottery:   { v: 40,   c: ['#e8d8bc', '#8a6a48'], s: 'jar' },   // 陶器（レンガ＋タイル）
  copperBar: { v: 300,  c: ['#e0955a', '#6a3a14'], s: 'bar' },
  silverBar: { v: 600, c: ['#e6eaf0', '#5a6270'], s: 'bar' },
  steel:     { v: 650,  c: ['#7c8896', '#2f3a48'], s: 'bar' },      // 鋼（鉄の延べ棒＋石炭）
  ironPlate: { v: 280,  c: ['#b8c2ce', '#4c5664'], s: 'plate' },
  copperPlate: { v: 420, c: ['#e0955a', '#6a3a14'], s: 'plate' },
  glass:     { v: 30,   c: ['#cfe8ef', '#6a9aa8'], s: 'cup' },
  luxGlass:  { v: 400,  c: ['#f2fbff', '#5a8aa0'], s: 'gem' },      // 高級ガラス（純粋な石英から）
  ironPot:   { v: 350,  c: ['#6a6f78', '#2a2d33'], s: 'pot' },
  copperPot: { v: 480,  c: ['#d98a4a', '#6a3a14'], s: 'pot' },
  wireMesh:  { v: 750,  c: ['#9aa3ae', '#3c4450'], s: 'mesh' },   // 金網（ワイヤー2本）
  silverware: { v: 1800, c: ['#eef1f5', '#6a7280'], s: 'cutlery' },  // 銀食器
  steelPart: { v: 1100, c: ['#8a96a8', '#2f3a48'], s: 'gear' },   // 鋼の部品
  concrete:  { v: 15,   c: ['#b8b4aa', '#6d675d'], s: 'block' },     // コンクリートブロック
  copperWire: { v: 380, c: ['#e0955a', '#6a3a14'], s: 'coil' },     // 銅線
  cable:     { v: 900,  c: ['#3a3a40', '#d98a4a'], s: 'coil' },     // 電線
  goldTile:  { v: 2200, c: ['#ffe27a', '#8a8478'], s: 'square' },   // 金縁タイル
  mummy:     { v: 25000, c: ['#e8dcc0', '#5e5040'], s: 'mummy' },
  // v1.06 多段の加工の最後の段
  lens:       { v: 1000, c: ['#e8f6ff', '#4a7a96'], s: 'lens' },        // レンズ（高級ガラスを研磨）
  engine:     { v: 3500, c: ['#6a7480', '#c0392b'], s: 'engine' },        // 機械（鋼の部品＋鉄板）
  switchboard: { v: 3200, c: ['#8a96a8', '#d98a4a'], s: 'board' },     // 配電盤（電線＋銅板）
  decoPanel:  { v: 5500, c: ['#f4f1ea', '#d0a020'], s: 'board' },      // 装飾パネル（金縁タイル＋つやタイル）
  telescope:  { v: 3600, c: ['#d98a4a', '#3a3d44'], s: 'scope' },      // 望遠鏡（レンズ＋銅板）
  // v1.49 石油の先と化粧砂利
  plastic:    { v: 140, c: ['#e8f0f4', '#5a8aa8'], s: 'pellet' },     // プラスチック（石炭×2）
  hose:       { v: 420, c: ['#4fa86a', '#235a34'], s: 'coil' },       // ホース（伸線機）
  silicon:    { v: 240, c: ['#7d8aa0', '#323a4a'], s: 'gem' },       /* v2.65（42）シリコン（溶鉱炉：水晶＋石炭。石英を炭素で還元する） */
  silicone:   { v: 620, c: ['#f2ead8', '#a8987e'], s: 'pellet' },    // シリコーン（化学プラント：シリコン＋石炭）
  drum:       { v: 320, c: ['#8a97a2', '#3e4a52'], s: 'drum' },      /* v2.74 ドラム缶（空）：金属加工機で鉄板から。空でも売れる */
  drumHot:    { v: 650, c: ['#5a9fd0', '#24506e'], s: 'drum' },      /* v2.74 お湯の缶：バルブでお湯を詰めた缶 */
  drumOil:    { v: 760, c: ['#4a4a50', '#1e1e22'], s: 'drum' },      /* v2.74 石油の缶：バルブで石油を詰めた缶 */
  paint:      { v: 1300, c: ['#e8c34a', '#8a6a10'], s: 'bucket' },
  yunohana:   { v: 900, c: ['#f2e6a0', '#a8964a'], s: 'small' },     /* v2.75 湯の花：焼成機で お湯の缶 を煮つめる */
  bathSalt:   { v: 1400, c: ['#f4f2ea', '#4fa8a0'], s: 'bottle' },   /* v2.75 入浴剤：化学プラントで 湯の花 から */
  goldRc:     { v: 5200, c: ['#e8c34a', '#2b2b2e'], s: 'rc' },       /* v2.75 金のラジコン：組立機で ラジコン＋金の塗料 */
  mansion:    { v: 18000, c: ['#f4ecd8', '#b08a20'], s: 'house' },   /* v2.75 豪邸：組立機で 家＋金の塗料 */   /* v2.74 金の塗料：化学プラントで 石油の缶＋金箔 か 金粉 */
  squeeze:    { v: 1600, c: ['#e8483c', '#7a2a24'], s: 'toys' },     // スクイーズ（鋳造機：シリコーンを型に流す。小さなおもちゃがいっぱい）
  bucket:     { v: 450, c: ['#3f7cc4', '#1f4470'], s: 'bucket' },     // バケツ（商品製造機）
  rcCar:      { v: 2500, c: ['#d8402c', '#2b2b2e'], s: 'rc' },        // ラジコン（組立機：プラスチック＋電線）
  decoGravel: { v: 14, c: ['#f2efe6', '#9a958d'], s: 'small' },        // 化粧砂利（砂利を研磨）
  // v1.92 鉄筋と鉄筋コンクリート
  rebar:      { v: 900,  c: ['#8a6a5a', '#3a2a22'], s: 'bar' },         // 鉄筋（鋼を圧延機で）
  rcBlock:    { v: 1400, c: ['#a8a49a', '#5a4a40'], s: 'block' },       // 鉄筋コンクリート（鉄筋＋コンクリートブロック）
  // v1.93 窓ガラス・家（いちばん最後）・金継ぎの器・めがね
  window:     { v: 480,  c: ['#cfe8ef', '#4c5664'], s: 'window' },      // 窓ガラス（ガラス＋鉄板）
  house:      { v: 12000, c: ['#e8dcc0', '#8a4a2a'], s: 'house' },      // 家（鉄筋コンクリート＋瓦＋窓ガラス）
  kintsugi:   { v: 900,  c: ['#3a3d44', '#14161a'], s: 'bowl' },        // 金継ぎの器（金粉＋陶器）
  glasses:    { v: 2800, c: ['#5a626e', '#2a2d33'], s: 'glasses' },     // めがね（レンズ＋銀の延べ棒）
};
const ITEM_ORDER = Object.keys(ITEMS);
const RARE = [['ammonite', 24], ['fossil', 30], ['haniwa', 36], ['rareMin', 42], ['relic', 54], ['mummy', 60]];   // 珍しい資源と、出始める段（v1.04：岩盤3・4・5・6・8・9の下）
const isRare = k => RARE.some(([r]) => r === k);

// 加工機械（1マス。前以外から入れて、前に出す）
const MACHINES = {
  kiln:     { cost: 120, time: 3, recipes: [{ in: 'soil', n: 2, out: 'brick' }, { in: 'clay', n: 1, out: 'kawara' }, { ins: { brick: 1, tile: 1 }, out: 'pottery' }, { in: 'drumHot', n: 1, out: 'yunohana' }] },   /* v2.75：お湯の缶 → 湯の花 */   // 粘土→瓦・レンガ＋タイル→陶器も
  crusher:  { cost: 100, time: 2, recipes: [{ in: 'stone', n: 1, out: 'gravel' }, { in: 'gold', n: 1, out: 'goldDust', outN: 2 }] },
  smelter:  { cost: 200, time: 4, recipes: [{ in: 'iron', n: 2, out: 'ironbar' }, { in: 'gold', n: 2, out: 'goldbar' }, { in: 'copper', n: 2, out: 'copperBar' }, { in: 'silver', n: 2, out: 'silverBar' }, { ins: { ironbar: 1, coal: 1 }, out: 'steel' }, { ins: { quartz: 1, coal: 1 }, out: 'silicon' }] },
  factory:  { cost: 400, time: 5, recipes: [{ in: 'ironbar', n: 2, out: 'tool' }, { in: 'goldbar', n: 2, out: 'jewel' }, { ins: { gravel: 1, stone: 1 }, out: 'concrete' }, { ins: { rebar: 1, concrete: 1 }, out: 'rcBlock' }, { ins: { glass: 1, ironPlate: 1 }, out: 'window' }, { in: 'copperWire', n: 2, out: 'cable' }, { in: 'plastic', n: 2, out: 'bucket' }] },
  bagger:   { cost: 150, time: 2, bag: 5 },  // 同じ物5個を1袋に（売値1.2倍）
  washer:   { cost: 300, time: 2, recipes: [{ in: 'dia', n: 1, out: 'diaClean' }] },
  cutter:   { cost: 400, time: 3, recipes: [{ in: 'diaClean', n: 1, out: 'diaCut' }, { in: 'stone', n: 1, out: 'tile' }] },     // 切断：石→タイルも
  polisher: { cost: 500, time: 3, recipes: [{ in: 'diaCut', n: 1, out: 'gem' }, { in: 'tile', n: 1, out: 'glossTile' }, { in: 'luxGlass', n: 1, out: 'lens' }, { in: 'gravel', n: 2, out: 'decoGravel' }] },   // 化粧砂利も   // レンズも      // 研磨：タイル→つやタイルも
  drawer:   { cost: 350, time: 3, recipes: [{ in: 'ironbar', n: 1, out: 'wire' }, { in: 'goldbar', n: 1, out: 'goldleaf' }, { in: 'copperBar', n: 1, out: 'copperWire' }, { in: 'plastic', n: 1, out: 'hose' }] },  // 伸線機（引き延ばし）
  atelier:  { cost: 700, time: 6, recipes: [{ ins: { ironbar: 1, gem: 1 }, out: 'decoIron' }, { ins: { goldbar: 1, gem: 1 }, out: 'decoGold' }, { ins: { glossTile: 1, goldleaf: 1 }, out: 'goldTile' }, { ins: { goldDust: 1, pottery: 1 }, out: 'kintsugi' }, { ins: { lens: 1, silverBar: 1 }, out: 'glasses' }] },   // 装飾工房（2つの材料を組み合わせる）
  adit:     { cost: 500, time: 3, recipes: [], src: true },
  sieve:    { cost: 300, time: 3, recipes: [{ in: 'soil', n: 6, out: 'iron' }, { in: 'gravel', n: 5, out: 'copper' }] },   // ふるい：土・砂利から小さな鉱石を拾う
  roller:   { cost: 800, time: 4, recipes: [{ in: 'ironbar', n: 1, out: 'ironPlate' }, { in: 'copperBar', n: 1, out: 'copperPlate' }, { in: 'steel', n: 1, out: 'rebar' }] },   // 圧延機：延べ棒→板
  caster:   { cost: 900, time: 5, recipes: [{ in: 'ironbar', n: 1, out: 'ironPot' }, { in: 'copperBar', n: 1, out: 'copperPot' }, { in: 'silicone', n: 1, out: 'squeeze' }] },     // 鋳造機：延べ棒→鍋
  glassF:   { cost: 700, time: 4, recipes: [{ in: 'gravel', n: 2, out: 'glass' }, { in: 'quartz', n: 1, out: 'luxGlass' }] },         // ガラス炉：純粋な石英は高級ガラス
  assembler: { cost: 3000, time: 6, recipes: [{ ins: { steelPart: 1, ironPlate: 1 }, out: 'engine' }, { ins: { cable: 1, copperPlate: 1 }, out: 'switchboard' }, { ins: { goldTile: 1, glossTile: 1 }, out: 'decoPanel' }, { ins: { lens: 1, copperPlate: 1 }, out: 'telescope' }, { ins: { plastic: 1, cable: 1 }, out: 'rcCar' }, { ins: { rcBlock: 1, kawara: 1, window: 1 }, out: 'house' }, { ins: { rcCar: 1, paint: 1 }, out: 'goldRc' }, { ins: { house: 1, paint: 1 }, out: 'mansion' }] },   /* v2.75：金の塗料で もう1段 */
  chem:     { cost: 2500, time: 5, recipes: [{ in: 'coal', n: 2, out: 'plastic' }, { ins: { silicon: 1, coal: 1 }, out: 'silicone' }, { in: 'drumOil', n: 1, out: 'plastic', outN: 6 }, { ins: { drumOil: 1, goldleaf: 1 }, out: 'paint' }, { ins: { drumOil: 1, goldDust: 1 }, out: 'paint' }, { in: 'yunohana', n: 1, out: 'bathSalt' }], oilIn: 1 },   /* v2.81：周りの角に石油の管が重なれば、石油を直接受け取る（20杯で石油の缶1つ分） */   /* v2.75：湯の花 → 入浴剤 */   /* v2.74：石油の缶 → プラスチック6・金の塗料 */   // v1.49 化学プラント（石炭からプラスチック。石油は地上のタンクにしか来ないので）   // v1.06 組立機（最後の段）
  metalwork: { cost: 1500, time: 5, recipes: [{ in: 'wire', n: 2, out: 'wireMesh' }, { in: 'silverBar', n: 2, out: 'silverware' }, { in: 'steel', n: 1, out: 'steelPart' }, { in: 'ironPlate', n: 1, out: 'drum' }] },   /* v2.74：鉄板 → ドラム缶 */   // 金属加工機   // 横穴掘削口：その深さの資源が、前から出続ける（岩盤と岩盤の間に1つずつ）
  boxer:    { cost: 1200, time: 3, bag: 5, box: true },   /* v2.66（27）箱詰め機：中身が同じ袋5つを1箱に（売値1.15倍・何種類でも同時に） */
  hopper:   { cost: 800, time: 1, recipes: [], hop: 2000, noOp: true },
  valve:    { cost: 1500, time: 2, recipes: [], valve: 20, noOp: true },
  shower:   { cost: 2000, time: 1, recipes: [], shower: 20, noOp: true },
  post:     { cost: 8000, time: 1, recipes: [], post: 2, noOp: true },   /* v2.78（34・36・50）監督詰所：横2マス・岩盤と岩盤の間に1つ・監督だけ2人まで */   /* v2.76（35）シャワー室：パイプのお湯か、お湯の缶（コンベアで10個まで）で、疲れた作業員がその場で休む（3人まで・1人7杯・缶1つで約3人）。空いた缶は前から出す */   /* v2.74 バルブ：パイプに接したマスに置くと、お湯・石油を空のドラム缶に詰める（1缶＝20杯ぶん。作業員は要らない） */   /* v2.67（26）ホッパー：何でも2000個までためて、決めた間隔で決めた数ずつ出す（作業員は要らない） */
};
// 岩盤と岩盤の間（ゾーン）：0＝5mより上、1＝5〜10m、2＝10〜20m…。横穴掘削口はゾーンごとに1つ
const zoneOf = r => { let n = 0; while (SKY + layerDepth(n + 1) < r) n++; return n; };
const aditCap = () => (sk('aditPlus') ? 2 : 1);   // v2.99：横穴増強で1段に2つ
const aditFree = (c, r) => { const z = zoneOf(r); let n = 0; for (const [k, s] of S.st) if (s.type === 'machine' && s.m === 'adit' && k !== key(c, r) && zoneOf(rOf(k)) === z) n++; return n < aditCap(); };
function aditOre(r) { return oreFrom(makeBlock(r)); }   // その深さで掘った時と同じ出方
const MACHINE_ORDER = Object.keys(MACHINES);
const valueMul = m => Math.pow(BAL.valueUp, m.lv || 0);

// フォークリフト：地上に出た資源を、出た場所（荷おろし場）からヤードまで運ぶ
const FORK = { cap: 6, speed: 2.4, rate: 8 };   // 積める数・走る速さ（マス/秒）・積みおろしの速さ（個/秒）
const newFork = () => ({ type: 'fork', lv: 0, op: null, x: 0, state: 'idle', load: [], tc: null, acc: 0, face: 1 });
// 硬い岩盤：Lv1＝10m、その後は20mごと（30m・50m…）。掘り抜くと段階が上がる（新しい研究が出る）
const layerDepth = n => 5 + 6 * (n - 1);                                // v1.04：中の番号n：1＝5段目（岩盤0）、2＝11段目（岩盤1）…（普通の層5つ＋硬い層1つ）
const layerAt = d => (d >= 5 && (d - 5) % 6 === 0 ? 1 + (d - 5) / 6 : 0);
const BR = k => 5 + 6 * k;                                               // 岩盤kの段（0＝5・1＝11・2＝17…10＝65）
const rockLv = layer => layer - 1;                                      // 画面に出す岩盤レベル
const stageOf = deepest => { let n = 1; while (deepest - SKY >= layerDepth(n)) n++; return n; };
// 事務所のレベル：休憩の速さ・定員
const OFFICE_LV = { rest: [1, 1.5, 2, 3, 4], cap: [3, 5, 8, 12, 16], forks: [2, 3, 4, 6, 8], cost: [600, 2000, 7000, 32000, 140000, 640000, 2900000, 13284000] };   /* v3.18：会社Lv4〜8 の段差をならす（前は 14000・80000・492000 と7倍・5.7倍・6.2倍）。Lv9 で前と同じ値段に戻る */   // v1.98：レベル2は2000・3と4はなめらかに。5から先は前と同じ（492000から3倍ずつ）   // レベル2＝岩盤0を破れる・研究所。その先は4倍ずつ（会社レベルが大きな目標。インフレ）
const LV_EXP = [360, 1200, 3000, 6000, 10800, 18000, 28000, 42000, 54600, 71000];   /* v2.88：上がりにくく（約2倍）・最大Lv10 */   // v0.72：上がりやすすぎたので3倍くらいに   // 働いた時間（秒）の合計でレベルアップ
const HIRE_FEE = lv => BAL.hireFee0 + BAL.hireFeeLv * lv;                           // 雇うときの契約金
const olT = () => (S ? (S.co0 ? Math.max(0, S.office.lv - 1) : S.office.lv) : 0);   // v2.46：給料などの「段階」（S.co0 は会社レベルが1つ多いので、1つ引く）
const MON_MUL = 2;   /* v2.56：1か月が2倍の長さになったぶん、月の給料も2倍 */
const isStaff = w => !w.boss && !w.dog;   /* v3.15：雇った作業員（社長と、手伝いに来た犬は数えない） */
const wageOf = w => (w.boss || w.dog ? 0 : MON_MUL * Math.round((BAL.wage0 + BAL.wageLv * w.lv * (1 + w.lv / 2)) * (1 + 0.2 * olT()) * (1 + 1.2 * Math.max(0, olT() + 1 - 2)) * Math.pow(BAL.wageLateG, Math.max(0, olT() + 1 - BAL.wageLateFrom)) * (S && sk('consult') ? 0.995 : 1)));   /* v2.37：会社Lv7から先は、1レベルごとに×1.25（序盤はそのまま。後半は給料がほとんど効いていなかった） */   // v2.23：会社レベル3から上がる（11で約12倍）・コンサルで0.5%減   // v1.06：給料（月）。上級ほど高く・会社が大きいほど高い。社長は0
let staffC = { t: -1, a: null, n: 0, len: -1 };
const staffN = () => { if (staffC.t !== S.time || staffC.a !== S.workers || staffC.len !== S.workers.length) staffC = { t: S.time, a: S.workers, len: S.workers.length, n: S.workers.filter(isStaff).length }; return staffC.n; };     // 雇っている人数（社長は数えない）   /* v2.54：計算の1刻みに1回だけ数える（前は作業員1人ごとに全員を数え直していた） */
const forkSpeed = lv => Math.min(BAL.forkSpdMax, BAL.forkSpd0) * (S && sk('forkLic') ? 1.05 : 1);   // v2.24：免許で+5%   // v0.98：フォークリフトの速さはレベルで変わらない
const FORK_BUY = n => BAL.forkBuy0 + BAL.forkBuyStep * (n - 1);                     // n台目のフォークリフトの値段
// 研究所で研究して使えるようになる機械 [費用, 月数]。レンガ焼成機・クラッシャーは最初から
const RESEARCH_MACH = { chem: [15000, 3], assembler: [20000, 4], sieve: [800, 2], roller: [3000, 3], caster: [3500, 3], glassF: [2500, 3], metalwork: [6000, 4], adit: [800, 2], smelter: [600, 2], bagger: [500, 2], boxer: [6000, 3], hopper: [3000, 3], valve: [4000, 3], shower: [4000, 3], post: [5000, 3], factory: [1500, 3], washer: [1200, 3], cutter: [1800, 3], polisher: [2500, 4], drawer: [1500, 3], atelier: [5000, 4] };
const RESEARCH_BATCH = [800, 2];
// 研究で増える設置物：高速ドリル・自動ドリル（ふさがると向きを変える）・T字路・交差
const RESEARCH_TOOL = { vend: [1200, 1], lamp: [2000, 2], elev: [300, 1], fdrill: [800, 2], adrill: [1500, 3], tee: [300, 1], cross: [400, 2], pipe: [900, 2], branch: [600, 1], tri: [900, 2], sort2: [1500, 2] };
const RESEARCH_FAC = { spa: [1500, 2], park: [3000, 3], power: [2000, 2], refinery: [3000, 3], museum: [20000, 6], hc: [25000, 4] };   // 地上の施設の研究                               // まとめて強化の研究
// スキル（研究：お金を払い、ゲーム内で何か月か待つと手に入る。研究は1つずつ）
const SKILLS = {
  drillAuto: { max: 1, cost: [0], months: [1] },   // v1.90：人がいないドリルも動く（無料・すぐ終わる。最初の研究）
  speed:    { max: 3, cost: [800, 2500, 8000], months: [2, 3, 4] },
  dragPlus: { max: 1, cost: [1200], months: [2] },
  hr:       { max: 2, cost: [1500, 5000], months: [2, 3] },   // 雇う人が Lv1 → Lv2 から
  veteran:  { max: 1, cost: [2000], months: [3] },
  welfare:  { max: 2, cost: [1500, 4000], months: [2, 3] },
  black:    { max: 1, cost: [2500], months: [2] },
  digLv:    { max: 999, cost: k => (k === 0 ? BAL.digCost0 : Math.round(BAL.digCost0 * Math.pow(BAL.digCostG, k) / 50) * 50), months: k => (k === 0 ? 1 : Math.round(BAL.digMon0 * Math.pow(BAL.digMonG, k - 1))) },   // 研究の時間は3倍ずつ（最後の岩盤まで実時間で数日）。1段目は安く（最初の穴の稼ぎで払える）
  truck2:   { max: 99, cost: k => truckAddAt(k), months: k => 3 + k },   // トラック増車（何台でも。1台ごとに高くなる）
  speeding: { max: 1, cost: [2000], months: [2] },
  beltMax:  { max: 2, cost: [2500, 6000], months: [2, 3] },
  autoHire: { max: 1, cost: [2000], months: [2] },       // 人事部：人が足りない時、自動で雇う（事務所でオン・オフ）
  autoUpg:  { max: 1, cost: [5000], months: [3] },       // 技術部：お金に余裕がある時、自動で強化（気まぐれ。頼りすぎない）
  autoPrice: { max: 1, cost: [4000], months: [3] },      // 市場調査：自動で売値アップ（事務所でオン・オフ）
  goldUp:   { max: 10, cost: k => Math.round(2000 * Math.pow(1.6, k) / 100) * 100, months: k => 2 + k },   // 金の匂い：金が出やすい
  diaUp:    { max: 10, cost: k => Math.round(4000 * Math.pow(1.6, k) / 100) * 100, months: k => 2 + k },   // 暗闇の光：ダイヤが出やすい
  newTech:  { max: 10, cost: k => Math.round(3000 * Math.pow(1.7, k) / 100) * 100, months: k => 2 + k },   // 新技術導入：加工機械が速い
  bored:    { max: 3, cost: [1000, 3000, 8000], months: [1, 2, 3] },                                       // 飽き性：暇な作業員がすぐ移る
  treasure: { max: 3, cost: [1e6, 1e7, 1e8], months: [3, 4, 6] },                                     // 人間国宝見学：作業員のレベルの上限+2
  statue:   { max: 1, cost: [1e9], months: [4] },
  homeBtn:  { max: 1, cost: [8000], months: [2] },   /* v2.54：地上に戻るボタン */
  consult:  { max: 1, cost: [1e7], months: [3] },   // v2.26：3億→1千万（屋上庭園と同じ）
  forkLic:  { max: 1, cost: [20000], months: [2] },   // v2.24：フォークリフト免許（速さ+5%）   // v2.23：コンサルタント契約（社長室にたまに来る。人件費0.5%減・説明には書かない）      // 社長像（見た目）
  garden:   { max: 1, cost: [1e7], months: [3] },
  techPlus: { max: 1, cost: [2e7], months: [3] },
  aditPlus: { max: 1, cost: [5e7], months: [4] },   /* v2.99：横穴増強（岩盤の段ごとに横穴掘削口を2つまで） */   // v2.38：技術部増員（技術部の強化が月に3か所→6か所）
  sortPlus: { max: 1, cost: [20000], months: [3] },
  sortPlus2: { max: 1, cost: [60000], months: [3] },   // v1.20：仕分けコンベア改良2（のみ／以外）   // 仕分けコンベア改良：選ぶ資源を複数にできる
  secAdv:   { max: 1, cost: [3000], months: [2] },   // v0.99：秘書の提案（右下の顔）
  oilScan:  { max: 5, cost: k => Math.round(30000 * Math.pow(3, k) / 100) * 100, months: k => 3 + k },   // 油田探索：今の深さから下を調べて、油田の場所を地図に印
  warehouse: { max: 1, cost: [1e9], months: [4] },   // 事務所倉庫（会社Lv20）。v3.19：ロケットの研究の値段は100倍（Lv20 のころの稼ぎに合わせる。キノメノ）
  trip:     { max: 1, cost: [5e9], months: [6] },     // 最高の社員旅行：材料を集め始める
  build:    { max: 1, cost: [2e10], months: [8] },     // 建造：材料がそろったら
  depart:   { max: 1, cost: [5e10], months: [3] },     // 出発：事務所に出発ボタン
  slot2:    { max: 1, cost: [800000], months: [3] },   /* v2.60（68）：セーブスロット増設。解放したブラウザでは、ずっとセーブ1と2を切り替えられる（研究にもう出さない） */
  conne:    { max: 5, cost: k => Math.round(5000 * Math.pow(4, k) / 100) * 100, months: k => 2 + k },   // コネ採用：雇える人数が増える（1段ごとに+10%・最低+2人。200人は超えない）      // 屋上庭園：休憩が少し速い（見た目も）
  slowLife: { max: 1, cost: [300000], months: [2] },   /* v2.88：スローライフ。再生の速さに×0.5が加わる */
  song_piko: { max: 1, cost: [50000], months: [2] },      /* v2.91：曲の研究（研究の名前＝曲名。終わるとその曲が選べる。いまは管理モードだけ） */
  song_honobo: { max: 1, cost: [500000], months: [2] },
  song_inaba: { max: 1, cost: [5e6], months: [3] },
  song_iseki: { max: 1, cost: [5e7], months: [3] },
  vein:     { max: 10, cost: k => Math.round(3000 * Math.pow(1.8, k) / 100) * 100, months: k => 2 + k },   // 鉱脈探知：珍しい物が出やすくなる（1段ごとに+25%）
  labRoom:  { max: 3, cost: [3000, 12000, 40000], months: [3, 5, 8] },   // 研究室の増室（v1.46：最大4室に戻す）
  yardPlus: { max: 1, cost: [1500], months: [2] },
  land:     { max: LAND_MAX, cost: k => Math.round(BAL.landCost0 * Math.pow(BAL.landCostG, k) / 100) * 100, months: k => 2 + Math.floor(k / 2) },   // 土地買収：左右に1マスずつ広がる（研究ごとにどんどん高い）
  auto:     { max: 3, cost: [5000, 40000, 300000], months: [2, 4, 6] },   // v1.05：自動化：人がいない機械・フォークリフトがわずかに動く（×0.02→0.035→0.05）
  away:     { max: 12, cost: k => Math.round(BAL.awayCost0 * (Math.pow(BAL.awayCostG, 2 * k) + Math.pow(BAL.awayCostG, 2 * k + 1)) / 10) * 10, months: k => 1 + Math.floor(k / 4) },   // v2.27：放置できる時間 +2時間ずつ・段は半分（12段で1日）。値段は前の2段ぶん
};
const SKILL_ORDER = Object.keys(SKILLS);
const skCost = (id, lv) => { const c = SKILLS[id].cost; return Math.round((typeof c === 'function' ? c(lv) : c[lv]) * TUNE.resCost / 10) * 10; };
const skMonths = (id, lv) => { const m = SKILLS[id].months; return Math.max(1, Math.round((typeof m === 'function' ? m(lv) : m[lv]) * TUNE.resTime)); };

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const CCW = { right: 'up', up: 'left', left: 'down', down: 'right' }; // 進む向きから見て左
const CW = { right: 'down', down: 'left', left: 'up', up: 'right' };  // 進む向きから見て右
const ARROW = { up: '↑', down: '↓', left: '←', right: '→' };
const ROT = ['right', 'down', 'left', 'up'];
const ANGLE = { down: 0, left: Math.PI / 2, up: Math.PI, right: -Math.PI / 2 };

// ---- 言葉（ひらがな／漢字／英語） ----
const TXT = {
  kanji: {
    title: 'ほりほり工場', money: '資金', date: (y, m) => `${y}年${m}月`, depthM: n => `${n * 3}m`,
    pan: '移動', drill: 'ドリル', dig: '掘削', conv: 'コンベア', sort: '仕分け', machine: '機械', remove: '撤去', power: '強化',
    menu: 'メニュー', info: '情報', admin: '管理', map: '地図',
    play: '▶︎ 再生', pause: '❚❚ 停止', top: '地上', dir: '向き', zoom: 'ズーム', move: '移動', 
    help: '遊び方', settings: '設定', lang: '表示', reset: '最初から',
    confirmReset: '最初からやり直しますか？', yes: 'はい', no: 'いいえ',
    noMoney: '資金が足りません', cantPlace: 'ここには置けません', underOnly: 'ドリル・コンベア・機械は地下に置きます',
    cantDig: 'ここは掘れません（地上からつながる穴の隣だけ）', maxed: '最大',
    drillDir: 'ドリル', convDir: 'コンベア', sortTitle: '仕分けコンベア',
    keepin: '保管庫にしまう', keepB: 'しまう', keepPop: '保管庫へ', keepFree: '無料', keepRule: '置いた物を保管庫にしまう（お金は戻らない・レベルはそのまま）。「設置」の「保管庫」から、無料で置ける',
    removeQ: '撤去しますか？（半額戻ります）', lidName: '湧き口のふた', lidOn: 'ふたをする', lidOff: 'ふたを外す', autoDirB: 'オート',
    lidDesc: 'ふたの上には物を置けます。上の物を撤去しても、ふたは残ります。ふたをしている間は湧きません。',
    filter: '選ぶ資源', side: '出す側', left: '左', right: '右', both: '両側', sortNone: '何も選んでいません（振り分けません）',
    sortInfo: '選んだ資源だけを横に出します。他はまっすぐ進みます。',
    kv: { rec: '作り方', out: '出す向き', inp: '材料', st: '状況', op: '作業員', none: 'なし（止まっています）', front: '前' }, making: '加工中', waiting: '材料待ち', 
    truck: 'トラック', loadedN: '積んだ数', worth: '売値', depart: '今すぐ出発', away: '出発中', yard: 'ヤード',
    lv: n => `レベル${n}`, levelUp: 'レベルアップ',
    pw: { drill: '掘る力', belt: '速さ', machine: '加工の速さ', truck: '積める数', fork: '積める数' },
    pwUnit: { drill: v => `×${v}`, belt: v => `${v}マス/秒`, machine: v => `×${v}`, truck: v => `${v}個`, fork: v => `${v}個` },
    grp: { drill: 'ドリル', belt: 'コンベア・仕分け', machine: '機械', truck: 'トラック', fork: 'フォークリフト' },
    allUp: (g, n) => `${g}をまとめてレベルアップ（${n}台）`, none: '対象がありません',
    items: { soil: '土', stone: '石', iron: '鉄', gold: '金', dia: 'ダイヤ原石', gravel: '砂利', brick: 'レンガ',
      ironbar: '鉄の延べ棒', goldbar: '金の延べ棒', tool: '鉄製品', jewel: '金細工', diaClean: '洗ったダイヤ',
      diaCut: 'カットダイヤ', gem: '宝石', bag: '袋詰め', fuel: '燃料' },
    mach: { kiln: 'レンガ焼成機', crusher: 'クラッシャー', smelter: '溶鉱炉', factory: '商品製造機', bagger: '袋詰め機',
      washer: 'クリーニング機', cutter: 'カット機', polisher: '研磨機' },
    glyph: { kiln: '窯', crusher: '砕', smelter: '炉', factory: '製', bagger: '袋', washer: '洗', cutter: '切', polisher: '磨' },
    postShort: '監督が働く部屋。その階の機械を速く／売値を高く', showerShort: '疲れた作業員がその場で休む（お湯を使う）',
    bagRule: '同じ物5個 → 1袋（売値1.2倍・何種類でも同時に）', boxRule: '中身が同じ袋5つ → 木箱1つ（売値1.15倍・何種類でも同時に）', hopRule: '何でも2000個までためる。決めた間隔で、決めた数ずつ前に出す（作業員は要らない）', hopT: '出す間隔', hopN: '出す数', hopIn: '中身', hopEject: '中身を全部出す', valveRule: '周りの角にパイプの端をつなぐと、空のドラム缶にお湯か石油を詰める（20杯で1缶・作業員は要らない）。お湯や石油は、同じパイプの施設と平等に分ける', valveRun: '稼働', valveOn: '稼働', valveOff: '停止', valveTank: (n, m, k) => `${k === 'oil' ? '石油' : 'お湯'} ${n}/${m}`, valveNoPipe: 'となりにパイプがありません', valveStop: '停止中', supL: '人事', postRule: '監督だけが働く詰所（横2マス・岩盤と岩盤の間に1つ）。監督のレベルに応じて、担当の区画（上の岩盤の下から次の岩盤まで）の機械とコンベアを速く（最大1.2倍）か、機械から出る物の売値を高く（最大1.05倍）する。中の自販機に、近くの作業員も寄る', postSpd: '速さ', postPrice: '売値', postModeL: '重視', postState: (md, x, n) => n ? `${md === 'price' ? '売値' : '速さ'} ×${x}（監督 ${n}人）` : '監督がいません（効果なし）', postStaffL: '部署人員', postStaff: n => `区画にいる人 ${n}人`, postZoneL: '担当', postZone: z => z ? `岩盤${z - 1}の下〜岩盤${z}` : '地表〜岩盤0',  supUp: '監督に抜擢', supDown: '監督をやめる', supFireB: '解雇', supFireQ: 'この作業員を解雇しますか？（戻せません）', supName: '監督', supFull: n => `監督は今 ${n}人までです（掘った岩盤1つにつき2人）`, supNone: '岩盤を掘ると、監督を置けるようになります', supDone: '監督に抜擢しました', supOff: '監督をやめて、作業員に戻しました', supFired: '解雇しました', supOpen: '監督リスト', supListT: (n, m) => `監督 ${n}/${m}人`, supEmpty: 'まだ監督はいません。作業員をタップして「監督に抜擢」で選べます。監督は、給料が払えない月にも先にはやめません', supSee: '見る', supDemote: '降格', supClose: '閉じる', showerRule: '周りの角にお湯のパイプの端をつなぐか、お湯の缶をコンベアで入れる（10個まで）。疲れた作業員が事務所まで戻らず、ここで休む（3人まで・1人お湯7杯・缶1つで約3人分）。空いた缶は前から出す', showerTank: (n, d, w, g) => `お湯 ${n}/20　お湯の缶 ${d}　使っている人 ${w}/3${g ? `（向かっている人 ${g}）` : ''}`, showerNone: 'お湯がありません（周りの角にお湯のパイプか、お湯の缶）', showerLine: ['さっぱり', 'ふう、生き返った', 'いいお湯でした'], hopSec: n => `${n}秒`, hopPcs: n => `${n}個`, hopHold: (n, m) => `${n}/${m}個`,
    office: '事務所', workers: '作業員', hire: '雇う', stamina: '体力', tech: '技術',
    wage: '給料', perMonth: '/月', fee: '契約金', payroll: '人件費（毎月）', 
    nobody: 'まだいません',
    manned: n => `作業員：${n}`, unmanned: '作業員なし（止まっています）', unmannedAuto: '作業員なし（オートモード）',
    sortRare: '珍品（まとめて）', sortGrp: { raw: '原料', prod: '製品' }, eject: '材料を排出', ejecting: n => `排出中…（残り${n}）　止める`, payPop: '人件費', payMsg: v => `今月の給料 ${v} を払いました`,
    infoRows: { money: '資金', mSale: '今月の売上', mCost: '今月の経費', mNet: '今月の収支', lNet: '先月の収支',
      tSale: '売上の合計', tCost: '経費の合計', ships: '出荷した回数', deepest: 'いちばん深い所', drills: 'ドリル',
      machines: '機械', belts: 'コンベア・仕分け', workers: '作業員（作業中）', yard: 'ヤードの資源', loan: '借入（売上から返す）' },
    infoGrp: ['お金', '累計', '現場'], rankTab: '売れ筋', photoTab: '全景', photoLead: '工場の景色を1枚の画像にします（資源と人は写りません）。', photoSns: 'SNS向け（縦長）', photoSq: '正方形', photoAll: '全部', photoSave: '画像を保存', photoShare: '共有', photoRe: '撮り直す', photoMaking: '作っています…', photoNg: 'うまく作れませんでした', photoCut: m => `↓ 地下${m}まで続く`, rankT: 'よく売れている物・施設（今年）', prevM: v => `去年 ${v}`, rankNone: 'まだありません',
    etaD: n => `${n}日`, etaM: n => `${n}分`, etaS: n => `${n}秒`, rockSlow: '岩盤がとても硬い。ドリルをタップして強化すると、速く掘れます', startResNow: '研究する（すぐ終わる）', drillAutoDone: 'ドリル自動：人がいなくても、ドリルが動くようになりました',
    coHud: n => `会社 Lv${n}`, coNext: (n, r) => `次の Lv${n} まで あと ${r}`, coNextOk: n => `Lv${n} に上げられます（事務所）`, secTrip: '社員旅行', tripBtn: '出発', tripBtnD: '作業員を全員事務所に呼び戻して、宇宙へ出発します', tripMat: (g, n) => `${g} / ${n}`, tripMatNote: '材料は事務所倉庫に集まります（社長が運ぶ・事務所の真下へのコンベアでも）',
    tripReady: '社員旅行の材料がそろいました。研究所で「建造」を研究できます', tripCall: '緊急連絡：従業員は全員事務所に戻ってください。', tripCount: (n, m) => `集合中 ${n}／${m}人`, tripQ: '全員そろいました。出発しますか？', tripGo: '緊急連絡：社員旅行に出発します',
    tripHist: n => `社員旅行で宇宙へ（${n}回目）`, spaceSub: n => `ほりほり工場　社員旅行 ${n}回目`, coNeed: n => `会社Lv${n}で解放`,
    roomBoss: '社長室', roomExhibit: '展示室', roomSec: '秘書', roomRest: '休憩室', roomLab: n => `研究室${n}`, roomFree: '（空き）',
    secDept: '部署', secBoss: '社長', secCo: '会社', secVeh: '車両', secBatch: 'まとめて強化', 
    deptHr: n => `人事部：${n}人 採用しました`, deptTech: n => `技術部：${n}か所 強化しました`, deptSales: s2 => `営業部：${s2}の売値を上げました`,
    secCome: '今日から、秘書がつきました。よろしくお願いします。',
    yProfit: '今年の利益', ySale: '今年の売上', yCost: '今年の経費', lastY: v => `（去年 ${v}）`,
    oilScan: n => (n ? `油田を${n}か所 見つけました（地図に印）` : '油田は見つかりませんでした'),
    loanPop: '銀行から融資',
    unitN: '台', unitP: '人', unitK: '個', unitT: '回',
    gMoney: '資金の動き', gMonth: '月ごとの収支（緑＝プラス・赤＝マイナス）',
    adm: { ura: 'うらがわ（遊び方の記録）を開く', m1: '資金 ＋1000', m10: '資金 ＋10000', maxLv: '全部レベル最大', ace: '優秀な作業員を雇う',
      month: '1か月進める', fast: '速さ ×16', clear: '地中を見る（切替）', allSk: 'スキル全部取得', finRes: '研究を即完了', tune: '調整',
      stageUp: '段階ジャンプ（次の岩盤を突破）', auto10: '自動プレイ 10分', auto60: '自動プレイ 60分', tripTest: '社員旅行（テスト・回数に数えない）', pixel: 'ドット編集ツール', colReset: 'コレクションをリセット',
      liveOn: '自動プレイ（見る）開始', liveOff: '自動プレイ（見る）終了', liveOnMsg: '自動プレイ中：AIが3秒ごとに考えて動かします', liveTag: '自動プレイ中' },
    tuneInfo: 'バーを動かすとすぐ反映されます（最初の資金・鉱石の出やすさ・硬さは「最初から」の後に反映）。「結果をコピー」でチャットに貼れます。',
    tuneCopy: '結果をコピー', tuneCopied: 'コピーしました。チャットに貼ってください', tuneReset: '初期値に戻す', tuneT: '調整',
    helpTopics: [
      ['操作', '画面は、指（マウス）でなぞるか、画面の端（▲▼◀▶の帯）を押すと動きます。2本指・Ctrl＋ホイール・虫眼鏡のボタンで拡大縮小、地図のボタンで全体を見られます。\n下のタブ（設置・工事など）を押すと引き出しが開き、道具を選べます。選んだ道具は、もう一度押すか、タブを押すと解除できます。置いた物をタップすると、向きの変更やレベルアップができます。'],
      ['掘る', 'ドリルは地下に置きます（地上とつながった穴の隣なら、土を上書きして置けます）。置くと下へ掘ります。掘った資源はドリルの後ろに出て、空中の資源は下に落ちます。\n10m、その後は20mごとに硬い岩盤があります。研究所で「掘削レベル」を研究しないと、とても遅くしか掘れません。岩盤を掘り抜くと、新しい研究ができるようになります。ドリルを横向きにすれば横へ掘れます。「掘削」で、地上とつながった穴の隣を掘って場所を広げられます。'],
      ['運ぶ', 'コンベアで資源を運びます。仕分けコンベアは、選んだ資源だけを左右に出します。\n地上に出た資源はその場に置かれ、フォークリフトがヤードまで運びます。トラックが積んで出発し、帰ってきたら売上になります。'],
      ['加工', '機械は、前以外の方向から材料を入れると、前に製品を出します。対応していない資源は、機械の中を2倍の時間をかけて通り抜けます。\n最初はレンガ焼成機とクラッシャーだけ。'],
      ['作業員', '事務所で「Lv0を増員」して雇います。作業員はドリル・機械へ自分で歩いて行って操作し、働くほどレベルが上がります。作業員がいない所は、止まっていれば「z」、人がいなくてもゆっくり動いていれば「A」の印が付きます。\nLv2以上になると、地上・上級勤務（フォークリフト・トラック・研究所）にも就きます。疲れると事務所で休みます。給料は毎月。払えない月は1人やめます。'],
      ['事務所と研究所', '事務所はタップでレベルアップできます。定員・フォークリフトの台数・休憩の速さが上がり、レベル2で下のタブの「施設」から研究所（1マス・地上のどこでも）を建てられます。\n研究所では、機械・まとめて強化・スキルを研究できます。Lv2以上の研究員がいないと、研究はとても遅くなります。フォークリフトは「強化」で買い足せます。'],
      ['お金', '売上はトラックが帰ってきた時に入ります。お金が少なく売上も無い月は、銀行が融資してくれます（売上から少しずつ返します）。\n「情報」で経営の様子をグラフで見られます。ゲームは自動でセーブされます。タイトルを押すとタイトル画面に戻ります。'],
      ['石油と温泉', '岩盤3より深い所では、掘り抜くと温泉が湧くことがあります（岩盤4より深いと石油も）。湧き口はパイプライン（マスの辺の上に引く管）でつなぎ、地上の施設の下の角まで届くとタンクにたまります。\n地上には温泉（お客さんが車で来る）・発電所（地熱か石油で売電）・製油所（石油から燃料）を建てられます。地上の施設は作業員がいないととても遅くなります。土地が足りなければ「施設」の「土地を買う」で広げられます。'],
    ],
    stageUp: (n, names) => `岩盤レベル${n}突破。` + (names.length ? `${names.join('と')}が可能になりました。` : ''), stagePop: n => `岩盤レベル${n}突破`,
    nextRock: 'まだ研究できません（条件がそろうと出ます）', nextCo: n => `会社レベル${n}で研究できます`,
    hStart: '創業（社長ひとり・ドリル1台）', hOffice: n => `事務所をレベル${n}に`, hStage: n => `岩盤レベル${n}を突破`, hMoney: v => `資金が${fmt(v)}を超えた`,
    tCont: 'つづきから', tLoad: '読み込む', slotL: 'セーブスロット', tLoadTo: (n, inf) => inf ? `セーブ${n}（${inf}）に上書きします` : `セーブ${n}に読み込みます`, slotNone: 'データなし', tLoadT: 'セーブを読み込む', tLoadFile: '画像・ファイルを選ぶ', tNew: 'はじめから', confirmNew: 'はじめからにしますか？（今の遊びかけは消えます）', confirmTitle: 'タイトルにもどりますか？（自動でセーブします）',
    dur: (h, m) => (h ? `${h}時間` : '') + `${m}分`, awayCalc: t => `おかえりなさい。留守の間（${t}）の工場を計算しています…`, awayEta: n => `完了まで あと約${n}秒`,
    awayCushion: v => `資金が尽きそうだったので、会長が ${v} を入れてくれました`,
    awayDone: (t, sale, net) => `留守の間（${t}）に、売上 ${fmt(sale)}・資金 ${net >= 0 ? '+' : ''}${fmt(net)}`,
    hAway: t => `留守の間 ${t} 工場が動いた`, autoSaveNote: 'ゲームは自動でセーブされます（30秒ごと・閉じる時・タイトルに戻る時）。', saveIO: 'セーブの書き出し・読み込み', saveIONote: '機種変更などの時に。今のゲームを書き出して、別の端末で読み込めます（読み込むと、今のゲームは上書きされます）。', exFile: 'セーブファイルを保存', imFile: 'ファイルから読み込む', exText: '文字でコピー', imText: '文字を貼り付けて読み込む', imTextPh: 'コピーした文字をここに貼り付け', imGo: '読み込む', copied: 'コピーしました', copyNG: 'コピーできませんでした。下の文字を全部選んでコピーしてください', badSave: 'ほりほり工場のセーブではないか、こわれています', sumNG: 'このファイルは、書き出した後に書きかえられたか、こわれているので読み込めません', trialNG: 'このセーブは読み込むと正しく動かないので、読み込みをやめました（今のゲームはそのままです）', undoB: '読み込む前に戻す', undoAsk: '最後に読み込む前のゲームに戻しますか？（今の状態は消えます）', undone: '読み込む前のゲームに戻しました',
    finance: '財務', history: '履歴', histEmpty: 'まだありません',
    prio: '優先度', pLow: '低', pMid: '普通', pHigh: '高',
    iRaw: '原料', iProd: '製品', iFrom: '作り方', iInto: '加工すると', iBag: '袋詰め機で5個を1袋にすると、売値が1.2倍になります。',
    iWhere: { soil: 'どこでも出る。1個は安いが、たくさん出る。', stone: '深いほど多い。クラッシャーで砂利にできる。', iron: '岩盤1より下から出る（岩盤3より下で多い）。',
      gold: '岩盤3より下から出る（岩盤5より下で多い）。', dia: '岩盤7より下から出る（岩盤9より下で多い）。' },
    autoMsg: (m, n) => `自動プレイ中… ${m}/${n}分`, autoDone: n => `自動プレイで${n}分進めました`,
    trade: '取引', watch: 'CMを見る', tradeInfo: 'CMを見ると特典がもらえます。続けて見ると、効果の時間が足されます（上限あり）。',
    deal: { idle2h: ['6時間ぶん進める', '6時間放置したのと同じだけ、工場が進みます。', '放置'], price2: ['売値2倍（1時間）', '1時間の間、売値が2倍になります。', '売値×2'],
      wage0: ['給料カット（1年）', '1年の間、給料が0になります。', '給料0'], speed10: ['速さ10倍（10分）', '10分の間、時間が10倍の速さで進みます。', '速さ×10'] },
    adWait: n => `CMを再生中…あと${n}秒`, adDummy: 'CM（準備中）', dealGot: n => `取引：${n}`, leftT: t => `あと${t}`, leftM: n => `あと${n}か月`,
    fac: { park: '噴水のある公園', spa: '温泉', power: '発電所', refinery: '製油所', vend: '自販機コーナー', hc: 'ホームセンター', shop: 'お店' }, facRes: 'この施設を地上に建てられるようになります。', resFac: '地上の施設',
    facDesc: { park: 'お湯をほんの少し使う、噴水のある公園。お湯が来ている間は噴水が上がり、近所の人が遊びに来ます（お金は入りません。作業員は要りません）', shop: '土・石・砂利を、庭やお花の好きな人に売る小さなお店。フォークリフトが運んで並べます（種類ごとに10個まで）。お客さんは1人ずつ、ゆっくり選んで、出荷より少し高く（1.05倍）買っていきます。', hc: '園芸・DIY用品から日用品まで、掘りたてほやほやの商品です。出荷するより高く売れます。', vend: '作業員の休憩が少し速くなります（1台ごとに+10%・3台まで）。休み明けの人が1本買います（100）。', spa: '湧いた温泉を利用した施設。観光客に人気です。売店に お湯の缶・湯の花・入浴剤を並べると（フォークリフトが運びます・種類ごとに10個まで）、3人に1人が帰りに1個買っていきます。', power: 'お湯（地熱）か石油で発電して、その場で売電。', refinery: '石油2つから燃料1つ。燃料はヤードからトラックで売ります。' },
    facNoOp: '作業員なし（とても遅い）', facBuilt: n => `${n}を建設`, guests: n => `お客さん ${n}組`, spaShop: '売店', tankOil: '石油', tankHot: 'お湯',
    pipe: 'パイプライン', pipeDesc: '湧き口から地上の施設まで、マスの辺の上に管を引きます（置く前に「横／縦」を選ぶ）。掘ってあるマスの辺なら、コンベアや機械と重ねて置けます。管の端（□）が同じ角で重なるとつながります。湧き口・施設・シャワー室・化学プラント（石油）は、その周りの角に管の端が重なるとつながります。1本の管には、お湯か石油の片方だけ流せます。', pipex: 'パイプの交差', pipexDesc: '縦2本・横2本分の大きな立体交差（マスの角に置く）。縦の管どうし、横の管どうしだけがつながり、縦と横は混ざりません（お湯と石油の管を横切らせる時に）。', pipeMix: 'お湯と石油が混ざるので、つなげません', pipeDug: 'パイプは、掘ってあるマスの辺にだけ置けます', pipeFlow: '流れています', pipeIdle: '流れていません', pipeRm: 'パイプ撤去', pipeAll: 'パイプを全部撤去', pipeToRm: 'パイプ撤去へ', pipeToPut: 'パイプ設置へ', oilInRule: '周りの角に石油のパイプ（または油田）をつなぐと、石油20杯で「石油の缶」1つ分として中で使う', oilPipeHave: n => `管の石油 ${n}/20`, pipeAllAsk: (n, b) => `パイプを全部撤去しますか？（${n}本・払い戻し ${fmt(b)}）`, pipeAllDone: (n, b) => `パイプを全部撤去しました（${n}本・+${fmt(b)}）`, pipeRmRule: 'パイプだけを外す（線を押すと1本・マスの真ん中で4辺）', pipeAxH: '横', pipeAxV: '縦', layerPipe: 'パイプレイヤー', layerMach: '機械レイヤー', pipeMig: (n, b) => `パイプを新しい形（マスの辺の上）に置き換えました${n ? `。どこにもつながっていなかった${n}本は払い戻し（${fmt(b)}）` : ''}`, facLiqNone: 'パイプがつながっていません（湧き口から施設の真下までつなぐ）',
    wellName: { oil: '油井', hot: '温泉の湧き口' }, wellDesc: { oil: '石油が湧き続けます（1秒に0.5）。', hot: 'お湯が湧き続けます（1秒に1）。' },
    wellOn: '施設につながっています', wellOff: 'まだ施設につながっていません（湧き口の角から、施設の下の角まで管を引く）', spaOily: '石油が混ざったパイプなので、お湯を入れません（お湯だけの管でつなぎ直す）',
    found: { oil: '石油が出た！パイプラインで地上につなごう', hot: '温泉が湧いた！パイプラインで地上につなごう' }, 
    land: '土地を買う', landBought: '土地を買い足した', landHint: '売地です。施設の「土地を買う」で買えます',
    skill: '研究', researchDone: n => `研究完了：${n}`, busy: 'ほかの研究中です', months: 'か月',
    startRes: '研究', got: '取得済み', 
    sk: {
      autoConv: ['コンベア自動設置', 'ドリルが掘り進むと、後ろに自動でコンベアを置きます（1マス5）。設定でオン・オフできます。'],
      speed: ['時間速度アップ', '時間の速さが1段ずつ速くなります（いちばん速くて約2.5倍）。上の ▶ を押すと切りかわります。'],
      dragPlus: ['ドラッグ設置の強化', 'コンベアをなぞると、なぞった向きにそろえて置けます（曲がり角もOK）。'],
      hr: ['人事力', '新しく雇う人に、Lv1やLv2の人が来やすくなります（Lv1：10%→25%→40%、Lv2：0%→5%→15%）。'],
      veteran: ['ベテラン教育', '作業員のレベルが2倍の速さで上がります。'],
      welfare: ['福利厚生', '作業員が疲れにくくなり、休憩も早く終わります。'],
      black: ['ブラック企業', '給料を2割安くします。'],
      digLv: ['掘削レベル', '硬い岩盤（10m、その後は20mごと）を、1段ずつ普通の速さで掘れるようになります。'],
      truck2: ['トラック増車', 'トラックが1台増え、交代で出発します（何台でも増やせます。1台ごとに高くなる）。'],
      speeding: ['スピード違反', 'トラックが出かけている時間が半分になります。'],
      beltMax: ['コンベア最高速アップ', 'コンベアのレベル上限が1つ上がります。'],
      yardPlus: ['ヤード拡張', 'トラックへの積み込みが2倍速くなり、ヤードに同時に入れるトラックが1台増えます（3台→4台）。'],
      saveSlot: ['セーブ枠の追加', 'セーブできる場所が1つ増えます。'],
      auto: ['自動化', '人がいない機械とフォークリフトも、わずかに動くようになります（×0.02 → ×0.035 → ×0.05）。人がいると、ずっと速く動きます。'], away: ['放置時間延長', '留守の間も工場が動く時間が、2時間のびます（最初は1時間・最大1日）。'],
    },
    needDig: n => `掘削レベル${n}が必要です（スキル）`,
    quit: '給料が払えず、作業員が1人やめました', bonusName: 'ボーナス（6月・12月）', bonusOpt0: 'なし', bonusOpt1: 'ふつう', bonusOpt2: 'はずむ', bonusEst: v => `次の額：${v}`, bonusNow: ['今：少し元気がない（業績不振でボーナスが出なかった）', '今：ふつう', '今：元気（体力が少し多い）', '今：とても元気（体力が多く、歩くのも速い）'], bonusPaid: v => `ボーナス ${v} を支給しました`, bonusShort: '業績不振で、今回のボーナスは出ませんでした。作業員の元気が少し落ちました', bonusPop: 'ボーナス', bonusBub: 'ボーナス！',
    homeAdd: 'ホーム画面に追加', guideLink: 'ガイド', diaryLink: '制作日誌', updLink: '更新情報', homeLead: 'ホーム画面に置くと、アプリのように全画面で遊べます（無料・インストール不要）。', homeDone: 'もうホーム画面から開いています。', homeInstallB: 'ホーム画面に追加する', homeSteps: { ios: ['Safari の下（または上）にある共有ボタン[share]を押す', '「ホーム画面に追加」を選ぶ', '右上の「追加」を押す'], android: ['Chrome の右上の[menu]（メニュー）を押す', '「ホーム画面に追加」または「アプリをインストール」を選ぶ', '「追加」（「インストール」）を押す'], pc: ['Chrome・Edge なら、アドレスバーの右にあるインストールの印を押す', 'または、メニューから「アプリとしてインストール」を選ぶ'] }, veinFound: '鉱脈だ！', veinIs: k => `${k}の鉱脈`, veinGray: '鉱脈（何の鉱脈かは、掘ると分かる）', planeLines: ['おう', 'やめて', 'あぶない', 'なに', 'びゅーん', 'さむい'], tutGoal: '目標：ドリルで資源を掘って、コンベアで地上に運ぼう', tutGoal2: '目標：お金をためて、会社レベルを上げよう', tutNeed: v => `（あと ${v}）`, tutCan: '（上げられます！事務所へ）', vendLine: 'ぷはー', vend: '自販機コーナー', vendDesc: '坑道の空いたマスか、坑道の横の土に置きます。近く（1マス以内）を通ったり働いたりする作業員が、疲れていたら寄って一息つき、1本買います（体力+25%・100）。一度に3人まで。同じ人は1分に1回まで。', vendN: n => `休憩の速さ +${n * 10}%`, hcEmpty: '棚はからっぽ（フォークリフトが製品を運んで来ると並びます）', sortInvL: '出す物', sortOnly: '選んだ物のみ', sortExcept: '選んだ物以外', unlockT: n => `会社レベル${n}　新しく使えるもの`, unlockUse: 'すぐ使えます（設置メニュー）', unlockRes: '研究所で研究できます', roomEmpty: '・・・しーん', roomLines: { post: ["今日も安全第一", "その機械、もう少し速く回せるな", "よし、いい流れだ", "報告書、まだ白紙…", "青いヘルメットは目立つなあ", "休憩はちゃんと取ってね", "この階はまかせて", "自販機、また値上がり？"], shower: ["ふう", "ああ、極楽", "お湯、ちょうどいい", "鼻歌が出る"], exhibit: ["記念の品です", "ぴかぴか", "ほこりを払っとこ", "触らないでね"], boss: ["ふむ", "ちょっと休憩", "もっと掘れ！", "ふー", "はあ", "やれやれ", "おっ", "さてと", "わっはっは", "zzz", "うむっ", "今月の数字は…", "いい土だ"], sec: ["お茶です", "スケジュール通りです", "ぐーぐー", "すやすや", "はっ", "あ、こんにちは", "あれれ", "次の予定は", "♪", "社長、はんこを", "書類はこちらです", "電話、鳴りっぱなしです"], hr: ["面接中", "履歴書の山…", "カタカタ", "お昼まだかな", "ロッカーにお菓子あったな", "はいはい", "そうですねえ", "ぼー", "みんなわがままだ", "どうしよう", "足りない", "はいはい、あーご家族がねー", "またゆうきゅう", "平均55歳・・・", "怪我はやめてね", "採用！", "カタカタ、お祈りしますっと", "えっ、弊社に天下りたい！？", "カタカタ「さいていちんぎん　ごまかす方法」"], tech: ["油、差しとこ", "異音なし", "営業の若造・・・", "レンチもってこーい！", "1ミリたりない", "どうぐは大事に", "らくしょう！", "なせばなる", "まあな", "おらっ", "ヨシッ", "あーあ", "だんどり！", "安全第一", "ネジが1本あまった"], sales: ["売れました！", "値上げ交渉中です", "え！弊社の車が駐車場に3時間！？", "はいはいごめんなさい", "お世話になります！！！", "ぼー", "ぷるるるる（誰も出ない）", "また技術部にお願いすればいっか", "うぇーい", "はいっ！しょうちしました！", "がちゃん、ツーツーツー", "もしもし！今から行きます！", "もしもし！すみません！", "ケっ", "ちっ", "名刺が切れた"], rest: ["あと5分…", "おなかすいた", "ぐう", "・・・ぷ", "すやすや", "ｚｚｚ", "ピコピコ", "ぷはー", "もくもく", "疲れた…", "うっ", "ばたり"], lab: ["できた！…と思ったら", "メモメモ", "カチャカチャ", "いま、研究中です", "こんなものかな", "肩こった"], spaS: ["湯加減はいかがですか", "タオルはこちらです", "足元に気をつけてください", "掃除の時間です", "源泉かけ流しです", "お湯、熱すぎないかな", "のぼせないでくださいね"], park: ["このゲームにいると年をとらない", "良い音楽じゃ", "あのフォークリフト、無音だ。", "ひるやすみ", "さんぽちゅう", "フンは持って帰りましょう", "鬼ごっこしようぜ！", "わーいわーい", "ぼー", "地面の下が揺れてる"], spa: ["いい湯だな", "肩までつかろう", "極楽、極楽", "地下から湧いたお湯かあ", "のぼせそう", "かぽーん", "ばしゃー", "ざばー", "ふー", "はー", "らんらん", "最高", "あっつ！"], museumS: ["お手を触れないでください", "こちらが今日の目玉です", "解説しましょうか", "館内はお静かに", "売店もどうぞ", "フラッシュは禁止です"], museum: ["これ、どこで掘ったの？", "キラキラしてる", "写真いいですか", "ほー", "勉強になる", "これが見たかった", "こんなもんか", "すごーい", "……"], vend: ["ぷはー", "どれにしようかな", "当たりが出たら、もう一本", "つめたい！", "このボタン、押すのが好き", "あと少し、がんばろ", "小銭が無い…", "炭酸、しみる～", "おしるこ…？ ここに？", "いつもの、ください"], refinery: ["石油、よし", "燃料、できあがり", "においが すごい", "火気厳禁！", "温度よし、圧力よし", "パイプ、異常なし", "今日もよく流れてる", "こぼすなよー"], shopS: ["いらっしゃい", "土は袋に入れますか？", "今日の砂利は粒がそろってます", "ごゆっくりどうぞ"], shop: ["この石、庭に合うかな", "うーん、迷う", "土を少しください", "砂利って種類あるの？", "花壇に入れよう", "こっちの石のほうが丸い", "全部ください…やっぱり一つ"], hcS: ["いらっしゃいませー", "品出し中です", "ポイントカードはお持ちですか", "レジはこちらへどうぞ", "掘りたて入荷しました", "台車はあちらです"], powerS: ["出力よし", "タービン、快調です", "燃料、残りどれくらいかな", "電気代、浮いてます", "ブーン……", "計器よし"], hc: ["棚、作ろうかな", "掘りたてって何？", "これ、あそこの工場の？", "レンガ、10個ください", "台車、どこ？", "セメントは重いなあ", "日曜大工の日", "ポイントカードありますか？", "これ、安い！", "ネジ、1本だけ欲しい"] }, elevOne: 'エレベーターは1本だけです（今ある列の上か下に足せます）', cellLook: '地面の中', otherMix: 'その他', fewMix: 'わずか', mixLine: (p, n) => `中身：${p}`, hDepth: '資源の出る深さ', dAlways: '最初から', dBelow: n => `岩盤${n}より下`, dWell: '温泉は岩盤3、石油は岩盤4より下で湧くことがあります。（1マス＝3m。岩盤0は15m、そのあとは18mごと）', colTitle: 'コレクション', col: { title: 'コレクション', 'p:worker': '作業員', 'p:boss': '社長', 'v:fork': 'フォークリフト', 'v:bossFork': '社長専用フォークリフト', 'v:truck': 'トラック', 'v:bus': '教習所のバス', 'b:office': '事務所', 'p:sec': '秘書', 'p:hr': '人事部の人', 'p:tech': '技術部の人', 'p:sales': '営業部の人', 'p:guest': 'お客さん', 'p:consult': 'コンサルタント', 'b:statue': '社長像', 'p:bather': '温泉のお客さん', clothNm: ['赤い服', '青い服', '黄色い服', '緑の服', '紫の服'], carNm: ['赤', '青', '黄色', '緑', '白', '黒'], 'v:sedan': '社長の黒い車', 'v:kei': '社長の軽トラ', 'v:guestCar': 'お客さんの車', 'x:plane': '飛行機', 'x:birds': '鳥の群れ', 'a:dog': '犬', 'x:stake': '土地の杭', 'x:rocket': '事務所ロケット', 'w:hot': '温泉の湧き口', 'w:oil': '油井', unknown: '？（まだ見ていません）', hint: 'タップで名前' }, bedBonus: (lv, n) => `岩盤${lv}を突破！ ご褒美の資源が${n}個、ドリルから出てきます`, coUnlock: (lv, n) => `会社レベル${lv}：${n} が使えるようになりました（研究所に出ている物もあります）`, sellB: '売る', sellFork: 'フォークリフトを1台売る（半額）', sellTruck: 'トラックを1台売る（半額）', truckSellNo: '最後の1台は売れません', consultLine: 'コンサル：人件費を削りましょう', consultMore: ['コンサル：あと一人減らしましょう', 'コンサル：あのポジション要らないね', 'コンサル：ベテランからさようなら', 'コンサル：まだ多い'], techTired: ['古傷がいたむ', '腰・・・', '肩・・・', '膝・・・'], hrDec: ['年末調整'], decoShort: { deco: '近くの作業員が疲れにくい（5%）', dc_fan: 'まわり2マスの作業員が少し疲れにくい', dc_board: 'まわり1マスの機械とコンベアが速い（10%）' }, autoConvOpt: 'コンベア自動設置', liteOpt: '重い時のいちばん軽い画質', liteTag: '画面軽量化中', rocketOpt: '事務所のロケット飾り', secAdvOpt: '秘書の提案', coLvMsg: '会社レベルを上げられます（タップで事務所へ）',
    adv: { jam: 'コンベアが詰まっています。人をつけるか、強化しては？', buf: n => `${n}の中に材料が溜まっています`, coUp: '会社レベルを上げられます',
      truck: 'ヤードに資源が溜まっています。トラックを強化しては？', fork: '地上に資源が溜まっています。フォークリフトを増やしては？',
      useRes: (a, b) => `${a}は、${b}で加工できます`, next: '次へ', none: '今は、提案はありません',
      ok: 'OK', truckDrv: 'トラックに運転手がいません。人を雇っては？', forkDrv: n => `運転手のいないフォークリフトが${n}台あります`, drillOff: '止めてあるドリルがあります',
      drillCap: n => `岩盤${n}を破るには、会社レベルを上げてドリルをもっと強化しましょう`, drillUp: n => `ドリルを強化すると、岩盤${n}が早く破れます`, drillStuck: 'ドリルが進めません。向きを変えては？',
      machNo: n => `${n}に人がいません（人がいないと止まります）`, machOut: n => `${n}の出口がふさがっています`, hire: '人を雇う余裕があります', capFull: '定員いっぱいです。会社レベルを上げると増えます',
      price: n => `${n}の売値アップが買えます`, lab: '研究所を建てましょう（設置 → 施設）', resFree: n => `研究室が空いています（研究できる物が${n}つ）`, auto: '研究「自動化」で、人のいない機械も少し動きます',
      well: n => `${n}がパイプにつながっていません`, tank: '地下のお湯や石油がたまっています。地上に施設を建てては？', museum: '珍しい物が見つかりました。博物館に飾れます',
      tired: '休んでいる人が多いです。福利厚生の研究や、会社レベルで休憩が速くなります', tiredVend: '休んでいる人が多いです。坑道に自販機を置くと、一息つけます',
      newMach: n => `${n}がまだ置かれていません`, rich: 'お金に余裕があります。強化や研究に使っては？' }, on: 'オン', off: 'オフ',
    save: 'セーブ', load: 'ロード', saved: 'セーブしました', loaded: 'ロードしました',
    confirmLoad: 'ロードしますか？（今の状態は消えます）', saveNG: 'この環境ではセーブできません',
    officeLv: '事務所', capP: n => `定員${n}人`, restSp: '休憩の速さ', full: '事務所の定員がいっぱいです', 
    build: '設置', works: '工事', grpName: { drill: 'ドリル', belt: 'コンベア', pipe: '管', machine: '機械', other: 'その他', deco: '飾り', fac: '施設', works: '掘削・撤去', keep: '保管庫' }, dc_board: '説明板', dc_flag: '旗', dc_sign: '看板', dc_plant: '植木鉢', dc_bench: 'ベンチ', dc_photo: '社員の写真', dc_ore: '鉱石の標本棚', dc_cart: 'トロッコの飾り', dc_elight: '非常灯', dc_ladder: 'はしご', dc_fence: '柵', dc_fan: '送風機', decoStack: '重ねて置けます（掘ってあるマスなら、コンベアや機械の上にも）', fanEff: '効き目：まわり2マスで働く作業員の体力が、ほんの少し減りにくくなります（2%・いくつあっても同じ）。', boardEff: '効き目：まわり1マスの機械とコンベアが、少し速くなります（10%・いくつあっても同じ）。', decoEff: '効き目：まわり1マスで働く作業員の体力が、少し減りにくくなります（1つにつき5%・3つまで）。', decoFlav: { dc_board: '機械の使い方が書いてあるボード。読むと、手際がよくなる。', dc_flag: '会社の旗。地下でも、ここがうちの現場だと分かります。', dc_sign: '文字の無い看板。何を書くかは、見る人しだい。', dc_plant: '小さな植木鉢。地下でも、緑があると落ち着きます。', dc_bench: 'ひと休みできそうなベンチ。あるだけで、ほっとします。', dc_photo: '社員の集合写真。みんな、いい顔をしています。', dc_ore: '掘り当てた鉱石の見本。ぴかぴかに磨いてあります。', dc_cart: '昔のトロッコ。もう走らない、記念の品です。', dc_elight: '緑の非常灯。いつも静かについています。', dc_ladder: '飾りのはしご。登っても、どこにも行けません。', dc_fence: '木の柵。ここから先は、ていねいに。', dc_fan: '地下の空気をかき回す送風機。ぶーん。' },
    fdrill: '高速ドリル', adrill: '自動ドリル', tee: 'T字路', cross: '交差', tri: '三叉路', branch: 'ト字路', sort2: '仕分け（両側）', abLab: '振り分ける物', abPort: { a: 'A口（左）', b: 'B口（右）' }, abNone: '（なし）', sort2Info: 'A口に選んだ物は左へ、B口に選んだ物は右へ出します。他はまっすぐ進みます。', resTool: '設置物', toolRes: 'この設置物を置けるようになります。',
    digDo: '掘削する', overwriteQ: '上書きしますか？（今ある物は撤去して半額戻ります）', advNote0: 'Lv2以上になると、地上の仕事（フォークリフト・トラック）にも就きます。',
    facility: '施設', labUnlocked: '研究所を建てられるようになりました（「設置」→施設→研究所）', labWhere: '研究所は地上の空いているマスに置けます', 
    labName: '研究所', needLab: '研究所が必要です（事務所レベル2で建てられます）', labBuilt: '研究所が建ちました',
    resMach: '機械', resBatch: 'まとめて強化', resSkill: 'スキル', machRes: 'この機械を置けるようになります。',
    batchName: 'まとめて強化', batchDesc: '同じ種類の設備を、まとめてレベルアップできるようになります。',
    wCount: (lv, n) => `Lv${lv} 作業員 ${n}人`, wBreak: (a, b, c) => `作業中${a}・移動中${b}・休憩中${c}`,
    hireLv: lv => `Lv${lv} を増員`, hireAdd: '増員', hireOdds: (a, b) => `Lv1が来る確率 ${a}%` + (b ? `・Lv2 ${b}%` : ''), wagePer: v => `給料 1人 ${v}/月`, fireOne: '1人解雇', 
    advNote: 'Lv2以上になると、地上・上級勤務（フォークリフト・トラック・研究所）にも就きます。',
    forkName: 'フォークリフト', buyFork: '購入', forkMax: (n, m) => `${n}/${m}台（事務所のレベルで増える）`, forkFull: 'これ以上は置けません（事務所のレベルで増える）',
    forksMax: n => `リフト${n}台`, driver: lv => `運転：Lv${lv}`, noDriver: '運転手なし（遅い）', truckNoDriver: '運転手なし（出かける時間2倍）',
    author: 'キノメノ', kofi: '☞ko-fiで支援', tip: '☞noteでチップ',
  },
  hira: {
    title: 'ほりほりこうじょう', money: 'おかね', date: (y, m) => `${y}ねん${m}がつ`, depthM: n => `${n * 3}m`,
    pan: 'うごかす', drill: 'ドリル', dig: 'あなほり', conv: 'コンベア', sort: 'しわけ', machine: 'きかい', remove: 'とりのぞく', power: 'パワーアップ',
    menu: 'メニュー', info: 'じょうほう', admin: 'かんり', map: 'ちず',
    play: '▶︎ うごかす', pause: '❚❚ とめる', top: 'ちじょう', dir: 'むき', zoom: 'ズーム', move: 'いどう', 
    help: 'あそびかた', settings: 'せってい', lang: 'もじ', reset: 'さいしょから',
    confirmReset: 'さいしょから やりなおしますか？', yes: 'はい', no: 'いいえ',
    noMoney: 'おかねが たりません', cantPlace: 'ここには おけません', underOnly: 'ドリル・コンベア・きかいは ちかに おきます',
    cantDig: 'ここは ほれません（ちじょうと つながる あなの となりだけ）', maxed: 'さいだい',
    drillDir: 'ドリル', convDir: 'コンベア', sortTitle: 'しわけコンベア',
    keepin: 'ほかんこに しまう', keepB: 'しまう', keepPop: 'ほかんこへ', keepFree: 'むりょう', keepRule: 'おいた ものを ほかんこに しまう（おかねは もどらない・レベルは そのまま）。「おく」の「ほかんこ」から、ただで おける',
    removeQ: 'とりのぞきますか？（はんがく もどります）', lidName: 'わきぐちの ふた', lidOn: 'ふたを する', lidOff: 'ふたを はずす', autoDirB: 'オート',
    lidDesc: 'ふたの うえには ものを おけます。うえの ものを とりのぞいても、ふたは のこります。ふたを して いる あいだは わきません。',
    filter: 'えらぶ もの', side: 'だす ほう', left: 'ひだり', right: 'みぎ', both: 'りょうがわ', sortNone: 'なにも えらんで いません（ふりわけません）',
    sortInfo: 'えらんだ ものだけを よこに だします。ほかは まっすぐ すすみます。',
    kv: { rec: 'つくりかた', out: 'だす むき', inp: 'ざいりょう', st: 'ようす', op: 'さぎょういん', none: 'なし（とまっています）', front: 'まえ' }, making: 'つくっている', waiting: 'ざいりょう まち', 
    truck: 'トラック', loadedN: 'つんだ かず', worth: 'うりね', depart: 'いますぐ しゅっぱつ', away: 'しゅっぱつちゅう', yard: 'おきば',
    lv: n => `レベル${n}`, levelUp: 'レベルアップ',
    pw: { drill: 'ほる ちから', belt: 'はやさ', machine: 'つくる はやさ', truck: 'つめる かず', fork: 'つめる かず' },
    pwUnit: { drill: v => `×${v}`, belt: v => `${v}マス/びょう`, machine: v => `×${v}`, truck: v => `${v}こ`, fork: v => `${v}こ` },
    grp: { drill: 'ドリル', belt: 'コンベア・しわけ', machine: 'きかい', truck: 'トラック', fork: 'フォークリフト' },
    allUp: (g, n) => `${g}を まとめて レベルアップ（${n}だい）`, none: 'ありません',
    items: { soil: 'つち', stone: 'いし', iron: 'てつ', gold: 'きん', dia: 'ダイヤの げんせき', gravel: 'じゃり', brick: 'レンガ',
      ironbar: 'てつの ぼう', goldbar: 'きんの ぼう', tool: 'てつの どうぐ', jewel: 'きんの かざり', diaClean: 'あらった ダイヤ',
      diaCut: 'カットした ダイヤ', gem: 'ほうせき', bag: 'ふくろづめ', fuel: 'ねんりょう' },
    mach: { kiln: 'レンガやき', crusher: 'クラッシャー', smelter: 'ようこうろ', factory: 'しょうひん こうば', bagger: 'ふくろづめき',
      washer: 'あらいき', cutter: 'カットき', polisher: 'みがきき' },
    glyph: { kiln: 'か', crusher: 'く', smelter: 'ろ', factory: 'せ', bagger: 'ふ', washer: 'あ', cutter: 'き', polisher: 'み' },
    postShort: 'かんとくが はたらく へや。その かいの きかいを はやく／うりねを たかく', showerShort: 'つかれた さぎょういんが その ばで やすむ（おゆを つかう）',
    bagRule: 'おなじ もの 5こ → 1ふくろ（うりね 1.2ばい・なんしゅるいでも いっしょに）', boxRule: 'なかみが おなじ ふくろ 5つ → きばこ 1つ（うりね 1.15ばい・なんしゅるいでも いっしょに）', hopRule: 'なんでも 2000こまで ためる。きめた あいだで、きめた かずずつ まえに だす（さぎょういんは いらない）', hopT: 'だす あいだ', hopN: 'だす かず', hopIn: 'なかみ', hopEject: 'なかみを ぜんぶ だす', valveRule: 'まわりの かどに パイプの はしを つなぐと、からの ドラムかんに おゆか せきゆを つめる（20ぱいで 1かん・さぎょういんは いらない）。おゆや せきゆは、おなじ パイプの しせつと はんぶんこ', valveRun: 'うごかす', valveOn: 'うごかす', valveOff: 'とめる', valveTank: (n, m, k) => `${k === 'oil' ? 'せきゆ' : 'おゆ'} ${n}/${m}`, valveNoPipe: 'となりに パイプが ありません', valveStop: 'とまっている', supL: 'じんじ', postRule: 'かんとくだけが はたらく つめしょ（よこ 2マス・がんばんと がんばんの あいだに 1つ）。かんとくの レベルで、たんとうの くかく（うえの がんばんの したから つぎの がんばんまで）の きかいと コンベアを はやく（さいだい 1.2ばい）するか、きかいから でる ものの うりねを たかく（さいだい 1.05ばい）する。なかの じはんきに、ちかくの さぎょういんも よる', postSpd: 'はやさ', postPrice: 'うりね', postModeL: 'じゅうし', postState: (md, x, n) => n ? `${md === 'price' ? 'うりね' : 'はやさ'} ×${x}（かんとく ${n}にん）` : 'かんとくが いません（こうか なし）', postStaffL: 'ぶしょの ひと', postStaff: n => `くかくに いる ひと ${n}にん`, postZoneL: 'たんとう', postZone: z => z ? `がんばん${z - 1}の した〜がんばん${z}` : 'ちひょう〜がんばん0',  supUp: 'かんとくに ばってき', supDown: 'かんとくを やめる', supFireB: 'かいこ', supFireQ: 'この さぎょういんを かいこ しますか？（もどせません）', supName: 'かんとく', supFull: n => `かんとくは いま ${n}にんまで です（ほった がんばん 1つに 2にん）`, supNone: 'がんばんを ほると、かんとくを おけるように なります', supDone: 'かんとくに ばってき しました', supOff: 'かんとくを やめて、さぎょういんに もどしました', supFired: 'かいこ しました', supOpen: 'かんとく リスト', supListT: (n, m) => `かんとく ${n}/${m}にん`, supEmpty: 'まだ かんとくは いません。さぎょういんを タップして「かんとくに ばってき」で えらべます', supSee: 'みる', supDemote: 'こうかく', supClose: 'とじる', showerRule: 'まわりの かどに おゆの パイプの はしを つなぐか、おゆの かんを コンベアで いれる（10こまで）。つかれた さぎょういんが じむしょまで もどらず、ここで やすむ（3にんまで・1にん おゆ 7はい・かん 1つで やく 3にんぶん）。からの かんは まえから でる', showerTank: (n, d, w, g) => `おゆ ${n}/20　おゆの かん ${d}　つかっている ひと ${w}/3${g ? `（むかっている ひと ${g}）` : ''}`, showerNone: 'おゆが ありません（まわりの かどに おゆの パイプか、おゆの かん）', showerLine: ['さっぱり', 'ふう', 'いい おゆ でした'], hopSec: n => `${n}びょう`, hopPcs: n => `${n}こ`, hopHold: (n, m) => `${n}/${m}こ`,
    office: 'じむしょ', workers: 'さぎょういん', hire: 'やとう', stamina: 'たいりょく', tech: 'うでまえ',
    wage: 'きゅうりょう', perMonth: '/つき', fee: 'やとう おかね', payroll: 'きゅうりょう（まいつき）', 
    nobody: 'まだ いません',
    manned: n => `さぎょういん：${n}`, unmanned: 'さぎょういん なし（とまっています）', unmannedAuto: 'さぎょういん なし（オートモード）',
    sortRare: 'めずらしい もの（まとめて）', sortGrp: { raw: 'げんりょう', prod: 'せいひん' }, eject: 'ざいりょうを だす', ejecting: n => `だしている…（のこり${n}）　とめる`, payPop: 'きゅうりょう', payMsg: v => `こんげつの きゅうりょう ${v} を はらいました`,
    infoRows: { money: 'おかね', mSale: 'こんげつ うれた', mCost: 'こんげつ つかった', mNet: 'こんげつの もうけ', lNet: 'せんげつの もうけ',
      tSale: 'うれた ごうけい', tCost: 'つかった ごうけい', ships: 'トラックで うりに いった かいすう', deepest: 'いちばん ふかい ところ', drills: 'ドリル',
      machines: 'きかい', belts: 'コンベア・しわけ', workers: 'さぎょういん（しごとちゅう）', yard: 'おきばの もの', loan: 'かりている おかね' },
    infoGrp: ['おかね', 'ぜんぶで', 'げんば'], rankTab: 'うれすじ', photoTab: 'ぜんけい', photoLead: 'こうじょうの けしきを 1まいの がぞうに します（しげんと ひとは うつりません）。', photoSns: 'SNSむけ（たてなが）', photoSq: 'せいほうけい', photoAll: 'ぜんぶ', photoSave: 'がぞうを ほぞん', photoShare: 'きょうゆう', photoRe: 'とりなおす', photoMaking: 'つくっています…', photoNg: 'うまく つくれませんでした', photoCut: m => `↓ ちか ${m}まで つづく`, rankT: 'よく うれている もの・しせつ（ことし）', prevM: v => `きょねん ${v}`, rankNone: 'まだ ありません',
    etaD: n => `${n}にち`, etaM: n => `${n}ふん`, etaS: n => `${n}びょう`, rockSlow: 'がんばんが とても かたい。ドリルを タップして つよく すると、はやく ほれます', startResNow: 'けんきゅう する（すぐ おわる）', drillAutoDone: 'ドリル じどう：ひとが いなくても、ドリルが うごくように なったよ',
    coHud: n => `かいしゃ Lv${n}`, coNext: (n, r) => `つぎの Lv${n} まで あと ${r}`, coNextOk: n => `Lv${n} に あげられます（じむしょ）`, secTrip: 'しゃいん りょこう', tripBtn: 'しゅっぱつ', tripBtnD: 'さぎょういんを ぜんいん じむしょに よびもどして、うちゅうへ しゅっぱつ します', tripMat: (g, n) => `${g} / ${n}`, tripMatNote: 'ざいりょうは じむしょ そうこに あつまります',
    tripReady: 'しゃいん りょこうの ざいりょうが そろいました。けんきゅうしょで「ロケットづくり」が できます', tripCall: 'きんきゅう れんらく：さぎょういんは ぜんいん じむしょに もどって ください。', tripCount: (n, m) => `しゅうごう ちゅう ${n}／${m}にん`, tripQ: 'ぜんいん そろいました。しゅっぱつ しますか？', tripGo: 'きんきゅう れんらく：しゃいん りょこうに しゅっぱつ します',
    tripHist: n => `しゃいん りょこうで うちゅうへ（${n}かいめ）`, spaceSub: n => `ほりほり こうじょう　しゃいん りょこう ${n}かいめ`, coNeed: n => `かいしゃLv${n}で かいほう`,
    roomBoss: 'しゃちょうしつ', roomExhibit: 'てんじしつ', roomSec: 'ひしょ', roomRest: 'きゅうけいしつ', roomLab: n => `けんきゅうしつ${n}`, roomFree: '（あき）',
    secDept: 'ぶしょ', secBoss: 'しゃちょう', secCo: 'かいしゃ', secVeh: 'くるま', secBatch: 'まとめて つよく', 
    deptHr: n => `じんじぶ：${n}にん やといました`, deptTech: n => `ぎじゅつぶ：${n}かしょ つよく しました`, deptSales: s2 => `えいぎょうぶ：${s2}の ねだんを あげました`,
    secCome: 'きょうから、ひしょが つきました。よろしく おねがいします。',
    yProfit: 'ことしの もうけ', ySale: 'ことし うれた', yCost: 'ことし つかった', lastY: v => `（きょねん ${v}）`,
    oilScan: n => (n ? `せきゆの でる ばしょを ${n}かしょ みつけました（ちずに しるし）` : 'せきゆの でる ばしょは みつかりませんでした'),
    loanPop: 'ぎんこうから かりた',
    unitN: 'だい', unitP: 'にん', unitK: 'こ', unitT: 'かい',
    gMoney: 'おかねの うごき', gMonth: 'つきごとの もうけ（みどり＝プラス・あか＝マイナス）',
    adm: { ura: 'うらがわ（あそびかたの きろく）', m1: 'おかね ＋1000', m10: 'おかね ＋10000', maxLv: 'ぜんぶ レベル さいだい', ace: 'すごい さぎょういんを やとう',
      month: '1かげつ すすめる', fast: 'はやさ ×16', clear: 'つちの なかを みる（きりかえ）', allSk: 'スキル ぜんぶ', finRes: 'けんきゅうを すぐ おわらせる', tune: 'ちょうせい', stageUp: 'だんかい ジャンプ', auto10: 'じどう プレイ 10ぷん', auto60: 'じどう プレイ 60ぷん', tripTest: 'しゃいん りょこう（テスト）', pixel: 'ドット へんしゅう', colReset: 'コレクションを リセット' },
    tuneInfo: 'バーを うごかすと すぐ かわります。「けっかを コピー」で チャットに はれます。',
    tuneCopy: 'けっかを コピー', tuneCopied: 'コピー しました', tuneReset: 'はじめの あたいに もどす', tuneT: 'ちょうせい',
    helpTopics: [
      ['そうさ', 'がめんは、ゆびで なぞるか、がめんの はし（▲▼◀▶の おび）を おすと うごきます。\nしたの タブを おすと ひきだしが ひらいて、どうぐを えらべます。もう いちど おすか、タブを おすと やめます。おいた ものを タップすると むきや レベルを かえられます。'],
      ['ほる', 'ドリルを あいている マスに おくと したへ ほります。ほった ものは ドリルの うしろに でて、くうちゅうの ものは したに おちます。\n10mごとに かたい がんばんが あり、けんきゅうじょで「あなほり レベル」を けんきゅうしないと ほれません。'],
      ['はこぶ', 'コンベアで はこびます。ちじょうに でた ものは フォークリフトが おきばまで はこび、トラックが かえってきたら おかねに なります。'],
      ['つくる', 'きかいは、まえ いがいから いれると、まえに だします。あわない ものは 2ばいの じかんで とおりぬけます。ほかの きかいは けんきゅうじょで ふえます。'],
      ['さぎょういん', 'じむしょで「Lv0を ふやす」で やといます。はたらくと レベルが あがり、Lv2いじょうは ちじょうの しごとも します。いない ところは、とまっていれば「z」、ひとが いなくても ゆっくり うごいていれば「A」の しるしが でます。'],
      ['じむしょと けんきゅうじょ', 'じむしょを レベルアップすると ひとや フォークリフトが ふえ、レベル2で けんきゅうじょが たちます。けんきゅうじょで きかい・まとめて つよく・スキルを けんきゅう できます。'],
      ['おかね', 'トラックが かえってきたら おかねが はいります。こまったら ぎんこうが かしてくれます。タイトルを おすと さいしょから。'],
      ['せきゆと おんせん', 'がんばん3より ふかい ところでは、ほりぬくと おんせんが わくことが あります（がんばん4より ふかいと せきゆも）。わきぐちの かどから パイプ（ますの へりに ひく くだ）を、つかう しせつの したの かどまで つなぐと、しせつに ながれます。パイプは ほってある ますの へりなら、コンベアや きかいと かさねて おけます。1ぽんの くだには、おゆか せきゆの どちらかだけ。\nちじょうには おんせん・はつでんしょ・せいゆじょを たてられます。さぎょういんが いないと とても おそく なります。とちが たりなければ「しせつ」の「とちを かう」で ひろげられます。'],
    ],
    stageUp: (n, names) => `がんばん レベル${n} とっぱ。` + (names.length ? `${names.join('と')}が できるように なりました。` : ''), stagePop: n => `がんばん レベル${n} とっぱ`,
    nextRock: 'まだ けんきゅう できません（じょうけんが そろうと でます）', nextCo: n => `かいしゃレベル${n}で けんきゅう できます`,
    hStart: 'かいしゃを はじめた（しゃちょう ひとり・ドリル1だい）', hOffice: n => `じむしょを レベル${n}に`, hStage: n => `がんばん レベル${n}を とっぱ`, hMoney: v => `おかねが ${fmt(v)}を こえた`,
    tCont: 'つづきから', tLoad: 'よみこむ', slotL: 'セーブスロット', tLoadTo: (n, inf) => inf ? `セーブ${n}（${inf}）に うわがきします` : `セーブ${n}に よみこみます`, slotNone: 'データなし', tLoadT: 'セーブを よみこむ', tLoadFile: 'がぞう・ファイルを えらぶ', tNew: 'はじめから', confirmNew: 'はじめから に しますか？（いまの あそびかけは きえます）', confirmTitle: 'タイトルに もどりますか？（じどうで セーブします）',
    dur: (h, m) => (h ? `${h}じかん` : '') + `${m}ふん`, awayCalc: t => `おかえりなさい。るすの あいだ（${t}）の こうじょうを けいさん しています…`, awayEta: n => `おわるまで あと やく${n}びょう`,
    awayCushion: v => `おかねが なくなりそうだったので、かいちょうが ${v} いれてくれました`,
    awayDone: (t, sale, net) => `るすの あいだ（${t}）に、うりあげ ${fmt(sale)}・おかね ${net >= 0 ? '+' : ''}${fmt(net)}`,
    hAway: t => `るすの あいだ ${t} こうじょうが うごいた`, autoSaveNote: 'ゲームは じどうで セーブ されます（30びょうごと・とじる とき・タイトルに もどる とき）。', saveIO: 'セーブの かきだし・よみこみ', saveIONote: 'スマホを かえた ときなどに つかいます。いまの ゲームを かきだして、べつの スマホや パソコンで よみこめます（よみこむと、いまの ゲームは きえて、いれかわります）。', exFile: 'セーブファイルを ほぞん', imFile: 'ファイルから よみこむ', exText: 'もじで コピー', imText: 'もじを はりつけて よみこむ', imTextPh: 'コピーした もじを ここに はりつけ', imGo: 'よみこむ', copied: 'コピーしました', copyNG: 'コピー できませんでした。したの もじを ぜんぶ えらんで コピーしてください', badSave: 'ほりほりこうじょうの セーブでは ないか、こわれています', sumNG: 'この ファイルは、かきだした あとに かきかえられたか、こわれているので よみこめません', trialNG: 'この セーブは よみこむと ただしく うごかないので、よみこみを やめました（いまの ゲームは そのままです）', undoB: 'よみこむ まえに もどす', undoAsk: 'さいごに よみこむ まえの ゲームに もどしますか？（いまの じょうたいは きえます）', undone: 'よみこむ まえの ゲームに もどしました',
    finance: 'おかね', history: 'れきし', histEmpty: 'まだ ありません',
    prio: 'ゆうせん', pLow: 'ひくい', pMid: 'ふつう', pHigh: 'たかい',
    iRaw: 'げんりょう', iProd: 'せいひん', iFrom: 'つくりかた', iInto: 'つくりかえると', iBag: 'ふくろづめきで 5こを 1ふくろに すると、うるねが 1.2ばいに なります。',
    iWhere: { soil: 'どこでも でる。1こは やすいが、たくさん でる。', stone: 'ふかいほど おおい。クラッシャーで じゃりに できる。', iron: 'がんばん1より したから でる（がんばん3より したで おおい）。',
      gold: 'がんばん3より したから でる（がんばん5より したで おおい）。', dia: 'がんばん7より したから でる（がんばん9より したで おおい）。' },
    autoMsg: (m, n) => `じどう プレイちゅう… ${m}/${n}ふん`, autoDone: n => `じどう プレイで ${n}ふん すすめました`,
    trade: 'とりひき', watch: 'CMを みる', tradeInfo: 'CMを みると とくてんが もらえます。つづけて みると、こうかの じかんが たされます（たせる じかんには かぎりが あります）。',
    deal: { idle2h: ['6じかんぶん すすめる', '6じかん るすに したのと おなじだけ、こうじょうが すすみます。', 'ほうち'], price2: ['うるね 2ばい（1じかん）', '1じかんの あいだ、うるねが 2ばいに なります。', 'うるね×2'],
      wage0: ['きゅうりょう カット（1ねん）', '1ねんの あいだ、きゅうりょうが 0に なります。', 'きゅうりょう0'], speed10: ['はやさ 10ばい（10ぷん）', '10ぷんの あいだ、じかんが 10ばいの はやさで すすみます。', 'はやさ×10'] },
    adWait: n => `CMを さいせいちゅう…あと${n}びょう`, adDummy: 'CM（じゅんびちゅう）', dealGot: n => `とりひき：${n}`, leftT: t => `あと${t}`, leftM: n => `あと${n}かげつ`,
    fac: { park: 'ふんすいの ある こうえん', spa: 'おんせん', power: 'はつでんしょ', refinery: 'せいゆじょ', vend: 'じはんき', hc: 'ホームセンター', shop: 'おみせ' }, facRes: 'この しせつを ちじょうに たてられるように なります。', resFac: 'ちじょうの しせつ',
    facDesc: { park: 'おゆを ほんの すこし つかう、ふんすいの ある こうえん。おゆが きている あいだは ふんすいが あがり、きんじょの ひとが あそびに きます（おかねは はいりません。さぎょういんは いりません）', shop: 'つち・いし・じゃりを うる ちいさな おみせ。フォークリフトが はこんで ならべます（しゅるいごとに 10こまで）。おきゃくさんは ひとりずつ、ゆっくり えらんで、しゅっかより すこし たかく かって いきます。', hc: 'フォークリフトが せいひんを みせの まえまで はこび、たなに ならべます（しゅるいごとに 10こまで）。おきゃくさんが 1.5ばいで かって いきます。', vend: 'さぎょういんの きゅうけいが すこし はやく なります。やすみあけの ひとが 1ぽん かいます（100）。', spa: 'おゆを つかって、おきゃくさんが くるまで きます。かえる ときに りょうきん。ばいてんに おゆの かん・ゆのはな・にゅうよくざいを ならべると、3にんに 1にんが かって かえります。', power: 'おゆ か せきゆで はつでんして、うります。', refinery: 'せきゆ 2つから ねんりょう 1つ。トラックで うります。' },
    facNoOp: 'さぎょういん なし（とても おそい）', facBuilt: n => `${n}を たてた`, guests: n => `おきゃくさん ${n}くみ`, spaShop: 'ばいてん', tankOil: 'せきゆ', tankHot: 'おゆ',
    pipe: 'パイプ', pipeDesc: 'わきぐちから ちじょうの しせつまで、ますの へりに くだを ひきます（おく まえに「よこ／たて」を えらぶ）。ほってある ますの へりなら、コンベアや きかいと かさねて おけます。くだの はし（□）が おなじ かどで かさなると つながります。わきぐちや しせつ・シャワーしつ・かがく プラント（せきゆ）は、まわりの かどに くだの はしが かさなると つながります。1ぽんの くだには、おゆか せきゆの どちらかだけ。', pipex: 'パイプの こうさ', pipexDesc: 'たて 2ほん・よこ 2ほんぶんの おおきな りったい こうさ（ますの かどに おく）。たては たてと、よこは よことだけ つながり、まざりません。', pipeMix: 'おゆと せきゆが まざるので、つなげません', pipeDug: 'パイプは ほってある ますの へりにだけ おけます', pipeFlow: 'ながれています', pipeIdle: 'ながれていません', pipeRm: 'パイプ とりのぞき', pipeAll: 'パイプを ぜんぶ とる', pipeToRm: 'とりのぞきへ', pipeToPut: 'おくほうへ', oilInRule: 'まわりの かどに せきゆの パイプ（または ゆでん）を つなぐと、せきゆ 20ぱいで「せきゆの かん」1つぶんとして なかで つかう', oilPipeHave: n => `くだの せきゆ ${n}/20`, pipeAllAsk: (n, b) => `パイプを ぜんぶ とりのぞきますか？（${n}ほん・はらいもどし ${fmt(b)}）`, pipeAllDone: (n, b) => `パイプを ぜんぶ とりのぞきました（${n}ほん・+${fmt(b)}）`, pipeRmRule: 'パイプだけを はずす（せんを おすと 1ぽん・ますの まんなかで 4へん）', pipeAxH: 'よこ', pipeAxV: 'たて', layerPipe: 'パイプ レイヤー', layerMach: 'きかい レイヤー', pipeMig: (n, b) => `パイプを あたらしい かたち（ますの へり）に おきかえました${n ? `。どこにも つながっていなかった ${n}ほんは はらいもどし（${fmt(b)}）` : ''}`, facLiqNone: 'パイプが つながっていません（わきぐちから しせつの まっしたまで）',
    wellName: { oil: 'ゆせい', hot: 'おんせんの わきぐち' }, wellDesc: { oil: 'せきゆが わきつづけます。', hot: 'おゆが わきつづけます。' },
    wellOn: 'しせつに つながっています', wellOff: 'まだ しせつに つながっていません（わきぐちの かどから、しせつの したの かどまで）', spaOily: 'せきゆが まざった パイプなので、おゆを いれません',
    found: { oil: 'せきゆが でた！パイプで ちじょうに つなごう', hot: 'おんせんが わいた！パイプで ちじょうに つなごう' }, 
    land: 'とちを かう', landBought: 'とちを かいたした', landHint: 'うりものの とちです。しせつの「とちを かう」で かえます',
    skill: 'けんきゅう', researchDone: n => `けんきゅう おわり：${n}`, busy: 'ほかの けんきゅうちゅう です', months: 'かげつ',
    startRes: 'けんきゅう', got: 'てにいれた', 
    sk: {
      autoConv: ['コンベア じどう おき', 'ドリルが ほりすすむと、うしろに じどうで コンベアを おきます（1マス5）。せっていで オン・オフ できます。'],
      speed: ['じかんの はやさ アップ', 'じかんの はやさが 1だんずつ はやく なります（いちばん はやくて やく 2.5ばい）。うえの ▶ を おすと かわります。'],
      dragPlus: ['なぞって おく', 'コンベアを なぞると、なぞった むきに そろえて おけます（まがりかども OK）。'],
      hr: ['ひとを みる ちから', 'あたらしく やとう ひとに、Lv1や Lv2の ひとが きやすく なるよ。'],
      veteran: ['ベテランきょういく', 'さぎょういんの レベルが 2ばいの はやさで あがります。'],
      welfare: ['はたらきやすい かいしゃ', 'さぎょういんが つかれにくく なり、やすみも はやく おわります。'],
      black: ['ブラックきぎょう', 'きゅうりょうを 2わり やすく します。'],
      digLv: ['あなほり レベル', 'かたい がんばん（10m、そのあとは 20mごと）を、1だんずつ ふつうに ほれるように なります。'],
      truck2: ['トラック ぞうしゃ', 'トラックが 1だい ふえます（なんだいでも）。'],
      speeding: ['スピードいはん', 'トラックが でかけている じかんが はんぶんに なります。'],
      beltMax: ['コンベア さいこうそく アップ', 'コンベアの レベルの さいだいが 1つ あがります。'],
      yardPlus: ['おきば かくちょう', 'トラックに つむのが 2ばい はやく なり、いっしょに はいれる トラックが 1だい ふえます。'],
      saveSlot: ['セーブわく ついか', 'セーブ できる ばしょが 1つ ふえます。'],
      auto: ['じどうか', 'ひとが いない きかいと フォークリフトも、すこしだけ うごくように なります。'], away: ['るすばん じかん のばし', 'るすの あいだも こうじょうが うごく じかんが 2じかん のびます（さいしょは 1じかん・さいだい 1にち）。'],
    },
    needDig: n => `あなほり レベル${n}が ひつよう です（スキル）`,
    quit: 'きゅうりょうが はらえず、さぎょういんが 1にん やめました', bonusName: 'ボーナス（6がつ・12がつ）', bonusOpt0: 'なし', bonusOpt1: 'ふつう', bonusOpt2: 'はずむ', bonusEst: v => `つぎの がく：${v}`, bonusNow: ['いま：すこし げんきが ない（ボーナスが でなかった）', 'いま：ふつう', 'いま：げんき（たいりょくが すこし おおい）', 'いま：とても げんき'], bonusPaid: v => `ボーナス ${v} を くばりました`, bonusShort: 'かいしゃの ちょうしが わるくて、ボーナスが でませんでした。すこし げんきが おちました', bonusPop: 'ボーナス', bonusBub: 'ボーナス！',
    homeAdd: 'ホームがめんに ついか', guideLink: 'ガイド', diaryLink: 'せいさく にっし', updLink: 'こうしん じょうほう', homeLead: 'ホームがめんに おくと、アプリのように ぜんがめんで あそべます（むりょう）。', homeDone: 'もう ホームがめんから ひらいています。', homeInstallB: 'ホームがめんに ついかする', homeSteps: { ios: ['Safari の した（または うえ）の きょうゆうボタン[share]を おす', '「ホーム画面に追加」を えらぶ', 'みぎうえの「追加」を おす'], android: ['Chrome の みぎうえの [menu]（メニュー）を おす', '「ホーム画面に追加」か「アプリをインストール」を えらぶ', '「追加」（「インストール」）を おす'], pc: ['Chrome・Edge なら、アドレスバーの みぎの インストールの しるしを おす', 'または、メニューから「アプリとしてインストール」を えらぶ'] }, veinFound: 'こうみゃくだ！', veinIs: k => `${k}の こうみゃく`, veinGray: 'こうみゃく（なにの こうみゃくかは、ほると わかる）', planeLines: ['おう', 'やめて', 'あぶない', 'なに', 'びゅーん', 'さむい'], tutGoal: 'もくひょう：ドリルで ほって、コンベアで ちじょうに はこぼう', tutGoal2: 'もくひょう：おかねを ためて、かいしゃ レベルを あげよう', tutNeed: v => `（あと ${v}）`, tutCan: '（あげられます！）', vendLine: 'ぷはー', vend: 'じはんき', vendDesc: 'あなの あいた マスか、あなの よこの つちに おきます。ちかくの つかれた さぎょういんが よって、1ぽん かって ひといき つきます（たいりょく+25%・100）。いちどに 3にんまで。', vendN: n => `きゅうけいの はやさ +${n * 10}%`, hcEmpty: 'たなは からっぽ（フォークリフトが せいひんを はこんで くると ならびます）', sortInvL: 'だす もの', sortOnly: 'えらんだ もの だけ', sortExcept: 'えらんだ もの いがい', unlockT: n => `かいしゃ レベル${n}　あたらしく つかえる もの`, unlockUse: 'すぐ つかえます（おく メニュー）', unlockRes: 'けんきゅうしょで けんきゅう できます', roomEmpty: '・・・しーん', roomLines: { post: ["きょうも あんぜん だいいち", "その きかい、もう すこし はやく まわせるな", "よし、いい ながれだ", "ほうこくしょ、まだ まっしろ…", "あおい ヘルメットは めだつなあ", "きゅうけいは ちゃんと とってね", "この かいは まかせて", "じはんき、また ねあがり？"], shower: ["ふう", "ああ、ごくらく", "おゆ、ちょうど いい", "はなうたが でる"], exhibit: ["きねんの しなです", "ぴかぴか", "ほこりを はらっとこ", "さわらないでね"], boss: ["ふむ", "ちょっと きゅうけい", "もっと ほれ！", "ふー", "はあ", "やれやれ", "おっ", "さてと", "わっはっは", "zzz", "うむっ", "こんげつの すうじは…", "いい つちだ"], sec: ["おちゃです", "よてい どおりです", "ぐーぐー", "すやすや", "はっ", "あ、こんにちは", "あれれ", "つぎの よていは", "♪", "しゃちょう、はんこを", "しょるいは こちらです", "でんわ、なりっぱなしです"], hr: ["めんせつちゅう", "りれきしょの やま…", "カタカタ", "おひる まだかな", "ロッカーに おかし あったな", "はいはい", "そうですねえ", "ぼー", "みんな わがままだ", "どうしよう", "たりない", "はいはい、あー ごかぞくがねー", "また ゆうきゅう", "へいきん 55さい・・・", "けがは やめてね", "さいよう！", "カタカタ、おいのり しますっと", "えっ、うちに あまくだりたい！？", "カタカタ「さいていちんぎん　ごまかす ほうほう」"], tech: ["えいぎょうの わかぞう・・・", "レンチ もってこーい！", "1ミリ たりない", "あぶら さしとこ", "へんな おと なし", "どうぐは だいじに", "らくしょう！", "なせば なる", "まあな", "おらっ", "ヨシッ", "あーあ", "だんどり！", "あんぜん だいいち", "ネジが 1ぽん あまった"], sales: ["はいはい ごめんなさい", "おせわに なります！！！", "ぼー", "ぷるるるる（だれも でない）", "また ぎじゅつぶに おねがいすれば いっか", "うれました！", "ねあげ こうしょうちゅう", "え！ うちの くるまが ちゅうしゃじょうに 3じかん！？", "うぇーい", "はいっ！ しょうち しました！", "がちゃん、ツーツーツー", "もしもし！ いまから いきます！", "もしもし！ すみません！", "ケっ", "ちっ", "めいしが きれた"], rest: ["あと 5ふん…", "おなか すいた", "ぐう", "・・・ぷ", "すやすや", "ｚｚｚ", "ピコピコ", "ぷはー", "もくもく", "つかれた…", "うっ", "ばたり"], lab: ["できた！…と おもったら", "メモメモ", "カチャカチャ", "いま、けんきゅうちゅうです", "こんな ものかな", "かた こった"], spaS: ["ゆかげんは いかがですか", "タオルは こちらです", "あしもとに きを つけて", "そうじの じかんです", "げんせん かけながしです", "おゆ、あつすぎないかな", "のぼせないでね"], park: ["この ゲームに いると としを とらない", "よい おんがくじゃ", "あの フォークリフト、むおんだ。", "ひるやすみ", "さんぽちゅう", "フンは もって かえりましょう", "おにごっこ しようぜ！", "わーい わーい", "ぼー", "じめんの したが ゆれてる"], spa: ["いい ゆだな", "かたまで つかろう", "ごくらく、ごくらく", "ちかから わいた おゆかあ", "のぼせそう", "かぽーん", "ばしゃー", "ざばー", "ふー", "はー", "らんらん", "さいこう", "あっつ！"], museumS: ["さわらないで くださいね", "こちらが きょうの めだまです", "せつめい しましょうか", "おしずかに おねがいします", "ばいてんも どうぞ"], museum: ["これ、どこで ほったの？", "キラキラしてる", "しゃしん いいですか", "ほー", "べんきょうに なる", "これが みたかった", "こんな もんか", "すごーい", "……"], vend: ["ぷはー", "どれに しようかな", "あたりが でたら、もう 1ぽん", "つめたい！", "この ボタン、おすのが すき", "あと すこし、がんばろ", "こぜにが ない…", "たんさん、しみる～", "おしるこ…？ ここに？", "いつもの、ください"], refinery: ["せきゆ、よし", "ねんりょう、できあがり", "においが すごい", "ひのき げんきん！", "おんど よし、あつりょく よし", "パイプ、いじょう なし", "きょうも よく ながれてる", "こぼすなよー"], shopS: ["いらっしゃい", "つちは ふくろに いれますか？", "きょうの じゃりは つぶが そろってます", "ごゆっくり どうぞ"], shop: ["この いし、にわに あうかな", "うーん、まよう", "つちを すこし ください", "じゃりって しゅるい あるの？", "かだんに いれよう", "こっちの いしの ほうが まるい", "ぜんぶ ください…やっぱり ひとつ"], hcS: ["いらっしゃいませー", "しなだしちゅうです", "ポイントカードは おもちですか", "レジは こちらへ どうぞ", "ほりたて にゅうか しました", "だいしゃは あちらです"], powerS: ["しゅつりょく よし", "タービン、かいちょうです", "ねんりょう、あと どれくらいかな", "でんきだい、ういてます", "ブーン……", "けいき よし"], hc: ["たな、つくろうかな", "ほりたてって なに？", "これ、あそこの こうじょうの？", "レンガ、10こ ください", "だいしゃ、どこ？", "セメントは おもいなあ", "にちようだいくの ひ", "ポイントカード ありますか？", "これ、やすい！", "ネジ、1ぽんだけ ほしい"] }, elevOne: 'エレベーターは 1ぽんだけ です（いまの れつの うえか したに たせます）', cellLook: 'じめんの なか', otherMix: 'そのほか', fewMix: 'すこし', mixLine: (p, n) => `なかみ：${p}`, hDepth: 'しげんの でる ふかさ', dAlways: 'さいしょから', dBelow: n => `がんばん${n}より した`, dWell: 'おんせんは がんばん3、せきゆは がんばん4より したで わくことが あります。', colTitle: 'コレクション', col: { title: 'コレクション', 'p:worker': 'さぎょういん', 'p:boss': 'しゃちょう', 'v:fork': 'フォークリフト', 'v:bossFork': 'しゃちょうの フォークリフト', 'v:truck': 'トラック', 'v:bus': 'きょうしゅうじょの バス', 'b:office': 'じむしょ', 'p:sec': 'ひしょ', 'p:hr': 'じんじぶの ひと', 'p:tech': 'ぎじゅつぶの ひと', 'p:sales': 'えいぎょうぶの ひと', 'p:guest': 'おきゃくさん', 'p:consult': 'コンサルタント', 'b:statue': 'しゃちょうぞう', 'p:bather': 'おんせんの おきゃくさん', clothNm: ['あかい ふく', 'あおい ふく', 'きいろい ふく', 'みどりの ふく', 'むらさきの ふく'], carNm: ['あか', 'あお', 'きいろ', 'みどり', 'しろ', 'くろ'], 'v:sedan': 'しゃちょうの くろい くるま', 'v:kei': 'しゃちょうの けいトラ', 'v:guestCar': 'おきゃくさんの くるま', 'x:plane': 'ひこうき', 'x:birds': 'とりの むれ', 'a:dog': 'いぬ', 'x:stake': 'とちの くい', 'x:rocket': 'じむしょ ロケット', 'w:hot': 'おんせんの わきぐち', 'w:oil': 'ゆせい', unknown: '？（まだ みていません）', hint: 'タップで なまえ' }, bedBonus: (lv, n) => `がんばん${lv}を とっぱ！ ごほうびの しげんが ${n}こ、ドリルから でてきます`, coUnlock: (lv, n) => `かいしゃ レベル${lv}：${n} が つかえるように なりました`, sellB: 'うる', sellFork: 'フォークリフトを 1だい うる（はんがく）', sellTruck: 'トラックを 1だい うる（はんがく）', truckSellNo: 'さいごの 1だいは うれません', consultLine: 'コンサル：じんけんひを けずりましょう', consultMore: ['コンサル：あとひとり へらしましょう', 'コンサル：あの ポジション いらないね', 'コンサル：ベテランから さようなら', 'コンサル：まだ おおい'], techTired: ['ふるきずが いたむ', 'こし・・・', 'かた・・・', 'ひざ・・・'], hrDec: ['ねんまつちょうせい'], decoShort: { deco: 'ちかくの さぎょういんが つかれにくい', dc_fan: 'まわりの さぎょういんが すこし つかれにくい', dc_board: 'まわりの きかいと コンベアが はやい' }, autoConvOpt: 'コンベア じどう おき', liteOpt: 'おもい ときの いちばん かるい がしつ', liteTag: 'がめん けいりょうか ちゅう', rocketOpt: 'じむしょの ロケットの かざり', secAdvOpt: 'ひしょの ていあん', coLvMsg: 'かいしゃ レベルを あげられます（タップで じむしょへ）',
    adv: { jam: 'コンベアが つまっています。ひとを つけるか、つよく しては？', buf: n => `${n}の なかに ざいりょうが たまっています`, coUp: 'かいしゃ レベルを あげられます',
      truck: 'ヤードに しげんが たまっています。トラックを つよく しては？', fork: 'ちじょうに しげんが たまっています。フォークリフトを ふやしては？',
      useRes: (a, b) => `${a}は、${b}で べつの ものに つくりかえられます`, next: 'つぎへ', none: 'いまは、ていあんは ありません', ok: 'OK', truckDrv: 'トラックに うんてんしゅが いません', forkDrv: n => `うんてんしゅの いない フォークリフトが ${n}だい あります`, drillOff: 'とめてある ドリルが あります', drillCap: n => `がんばん${n}を わるには、かいしゃ レベルを あげましょう`, drillUp: n => `ドリルを つよく すると、がんばん${n}が はやく われます`, drillStuck: 'ドリルが すすめません', machNo: n => `${n}に ひとが いません`, machOut: n => `${n}の でぐちが ふさがっています`, hire: 'ひとを やとう よゆうが あります', capFull: 'もう これいじょう やとえません', price: n => `${n}の ねだんを あげられます`, lab: 'けんきゅうしょを たてましょう', resFree: n => `けんきゅうしつが あいています`, auto: 'けんきゅう「じどうか」で、ひとの いない きかいも すこし うごきます', well: n => `${n}が パイプに つながっていません`, tank: 'おゆや せきゆが たまっています', museum: 'めずらしい ものが みつかりました', tired: 'やすんでいる ひとが おおいです', tiredVend: 'やすんでいる ひとが おおいです。じはんきを おいては？', newMach: n => `${n}が まだ おかれていません`, rich: 'おかねに よゆうが あります' }, on: 'オン', off: 'オフ',
    save: 'セーブ', load: 'ロード', saved: 'セーブ しました', loaded: 'ロード しました',
    confirmLoad: 'ロード しますか？（いまの じょうたいは きえます）', saveNG: 'ここでは セーブ できません',
    officeLv: 'じむしょ', capP: n => `やとえる かず ${n}にん`, restSp: 'やすむ はやさ', full: 'じむしょが いっぱい です', 
    build: 'おく', works: 'こうじ', grpName: { drill: 'ドリル', belt: 'コンベア', pipe: 'くだ', machine: 'きかい', other: 'そのほか', deco: 'かざり', fac: 'しせつ', works: 'ほる・どける', keep: 'ほかんこ' }, dc_board: 'せつめいばん', dc_flag: 'はた', dc_sign: 'かんばん', dc_plant: 'うえきばち', dc_bench: 'ベンチ', dc_photo: 'しゃいんの しゃしん', dc_ore: 'こうせきの ひょうほんだな', dc_cart: 'トロッコの かざり', dc_elight: 'ひじょうとう', dc_ladder: 'はしご', dc_fence: 'さく', dc_fan: 'せんぷうき', decoStack: 'かさねて おけます（ほってある マスなら、コンベアや きかいの うえにも）', fanEff: 'ききめ：まわり2ますで はたらく さぎょういんが、ほんの すこし つかれにくく なります。', boardEff: 'ききめ：まわり1ますの きかいと コンベアが、すこし はやく なります。', decoEff: 'ききめ：まわり1ますで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（1つで 5%・3つまで）。', decoFlav: { dc_board: 'きかいの つかいかたが かいてある ボード。よむと、てぎわが よくなる。', dc_flag: 'かいしゃの はた。ちかでも、ここが うちの げんばだと わかります。', dc_sign: 'もじの ない かんばん。なにを かくかは、みる ひと しだい。', dc_plant: 'ちいさな うえきばち。みどりが あると おちつきます。', dc_bench: 'ひとやすみ できそうな ベンチ。あるだけで、ほっとします。', dc_photo: 'しゃいんの しゅうごう しゃしん。みんな、いい かおを しています。', dc_ore: 'ほりあてた こうせきの みほん。ぴかぴかに みがいて あります。', dc_cart: 'むかしの トロッコ。もう はしらない、きねんの しなです。', dc_elight: 'みどりの ひじょうとう。いつも しずかに ついています。', dc_ladder: 'かざりの はしご。のぼっても、どこにも いけません。', dc_fence: 'きの さく。ここから さきは、ていねいに。', dc_fan: 'ちかの くうきを かきまぜる せんぷうき。ぶーん。' },
    fdrill: 'はやい ドリル', adrill: 'じどう ドリル', tee: 'Tじろ', cross: 'こうさ', tri: 'さんさろ', branch: 'トじろ', sort2: 'しわけ（りょうがわ）', abLab: 'ふりわける もの', abPort: { a: 'Aぐち（ひだり）', b: 'Bぐち（みぎ）' }, abNone: '（なし）', sort2Info: 'Aぐちに えらんだ ものは ひだりへ、Bぐちに えらんだ ものは みぎへ だします。ほかは まっすぐ すすみます。', resTool: 'おく もの', toolRes: 'これを おけるように なります。',
    digDo: 'ほる', overwriteQ: 'うわがき しますか？（いまの ものは とりのぞいて はんがく もどります）', advNote0: 'Lv2いじょうに なると、ちじょうの しごと（フォークリフト・トラック）も します。',
    facility: 'しせつ', labUnlocked: 'けんきゅうじょを たてられるように なりました（「おく」→しせつ）', labWhere: 'けんきゅうじょは ちじょうの あいている マスに おけます', 
    labName: 'けんきゅうじょ', needLab: 'けんきゅうじょが ひつよう です（じむしょ レベル2で たてられます）', labBuilt: 'けんきゅうじょが たちました',
    resMach: 'きかい', resBatch: 'まとめて つよく', resSkill: 'スキル', machRes: 'この きかいを おけるように なります。',
    batchName: 'まとめて つよく', batchDesc: 'おなじ しゅるいの せつびを、まとめて レベルアップ できるように なります。',
    wCount: (lv, n) => `Lv${lv} さぎょういん ${n}にん`, wBreak: (a, b, c) => `しごと${a}・いどう${b}・やすみ${c}`,
    hireLv: lv => `Lv${lv} を ふやす`, hireAdd: 'ひとを ふやす', hireOdds: (a, b) => `Lv1が くる かくりつ ${a}%` + (b ? `・Lv2 ${b}%` : ''), wagePer: v => `きゅうりょう 1にん ${v}/つき`, fireOne: '1にん やめてもらう', 
    advNote: 'Lv2いじょうに なると、ちじょうの しごと（フォークリフト・トラック・けんきゅうじょ）も します。',
    forkName: 'フォークリフト', buyFork: 'かう', forkMax: (n, m) => `${n}/${m}だい（じむしょの レベルで ふえる）`, forkFull: 'これいじょう おけません',
    forksMax: n => `リフト${n}だい`, driver: lv => `うんてん：Lv${lv}`, noDriver: 'うんてんしゅ なし（おそい）', truckNoDriver: 'うんてんしゅ なし（でかける じかん 2ばい）',
    author: 'キノメノ', kofi: '☞ko-fiで おうえん', tip: '☞noteで チップ',
  },
  en: {
    title: 'Dig Factory', money: 'Money', date: (y, m) => `Y${y} M${m}`, depthM: n => `${n * 3}m`,
    pan: 'Move', drill: 'Drill', dig: 'Dig', conv: 'Conveyor', sort: 'Sorter', machine: 'Machines', remove: 'Remove', power: 'Upgrade',
    menu: 'Menu', info: 'Info', admin: 'Admin', map: 'Map',
    play: '▶︎ Play', pause: '❚❚ Pause', top: 'Top', dir: 'Dir', zoom: 'Zoom', move: 'Move', 
    help: 'How to play', settings: 'Settings', lang: 'Text', reset: 'Restart',
    confirmReset: 'Start over from the beginning?', yes: 'Yes', no: 'No',
    noMoney: 'Not enough money', cantPlace: 'Cannot place here', underOnly: 'Drills, conveyors and machines go underground',
    cantDig: 'Cannot dig here (only next to holes connected to the surface)', maxed: 'MAX',
    drillDir: 'Drill', convDir: 'Conveyor', sortTitle: 'Sorting conveyor',
    keepin: 'Put in storage', keepB: 'Store', keepPop: 'Stored', keepFree: 'Free', keepRule: 'Puts a placed item into storage (no refund, level kept). Place it again for free from Build > Storage.',
    removeQ: 'Remove it? (half refund)', lidName: 'Lid', lidOn: 'Put a lid on', lidOff: 'Take the lid off', autoDirB: 'Auto',
    lidDesc: 'You can build on the lid. Removing what is on it leaves the lid. Nothing flows while it is covered.',
    filter: 'Picks', side: 'Out to', left: 'Left', right: 'Right', both: 'Both', sortNone: 'Nothing picked (no sorting)',
    sortInfo: 'Sends the chosen item out to the side. Everything else goes straight.',
    kv: { rec: 'Recipes', out: 'Output', inp: 'Input', st: 'Status', op: 'Operator', none: 'None (stopped)', front: 'front' }, making: 'Working', waiting: 'Waiting', 
    truck: 'Truck', loadedN: 'Loaded', worth: 'Value', depart: 'Leave now', away: 'Away', yard: 'Yard',
    lv: n => `Lv ${n}`, levelUp: 'Level up',
    pw: { drill: 'Power', belt: 'Speed', machine: 'Work speed', truck: 'Capacity', fork: 'Capacity' },
    pwUnit: { drill: v => `×${v}`, belt: v => `${v} cells/s`, machine: v => `×${v}`, truck: v => `${v}`, fork: v => `${v}` },
    grp: { drill: 'drills', belt: 'conveyors & sorters', machine: 'machines', truck: 'truck', fork: 'forklifts' },
    allUp: (g, n) => `Level up all ${g} (${n})`, none: 'Nothing to upgrade',
    items: { soil: 'Dirt', stone: 'Stone', iron: 'Iron', gold: 'Gold', dia: 'Raw diamond', gravel: 'Gravel', brick: 'Brick',
      ironbar: 'Iron bar', goldbar: 'Gold bar', tool: 'Iron goods', jewel: 'Gold jewelry', diaClean: 'Clean diamond',
      diaCut: 'Cut diamond', gem: 'Gem', bag: 'Bag', fuel: 'Fuel' },
    mach: { kiln: 'Brick kiln', crusher: 'Crusher', smelter: 'Smelter', factory: 'Workshop', bagger: 'Bagger',
      washer: 'Washer', cutter: 'Cutter', polisher: 'Polisher' },
    glyph: { kiln: 'K', crusher: 'C', smelter: 'S', factory: 'W', bagger: 'B', washer: 'Wa', cutter: 'Cu', polisher: 'P' },
    postShort: 'Supervisors work here. Speeds up machines on that floor, or raises prices', showerShort: 'Tired workers rest right here (uses hot water)',
    bagRule: '5 of the same → 1 bag (value ×1.2, any number of kinds)', boxRule: '5 bags with the same contents → 1 crate (value ×1.15, any number of kinds)', hopRule: 'Stores up to 2000 of anything. Releases the chosen number at the chosen interval (no worker needed)', hopT: 'Interval', hopN: 'Release', hopIn: 'Inside', hopEject: 'Release all', valveRule: 'Connect a pipe end to one of its corners to fill empty drums with hot water or oil (20 units per drum, no worker needed). Liquid is shared equally with the facilities on the same pipe', valveRun: 'Running', valveOn: 'On', valveOff: 'Off', valveTank: (n, m, k) => `${k === 'oil' ? 'Oil' : 'Hot water'} ${n}/${m}`, valveNoPipe: 'No pipe next to it', valveStop: 'Stopped', supL: 'Staff', postRule: 'A post only supervisors work at (2 cells wide, one between each pair of bedrock layers). Depending on their level, it speeds up machines and conveyors in its section (from below one bedrock down to the next) (up to 1.2x) or raises the price of what the machines there make (up to 1.05x). Nearby workers also use its vending machine', postSpd: 'Speed', postPrice: 'Price', postModeL: 'Focus', postState: (md, x, n) => n ? `${md === 'price' ? 'Price' : 'Speed'} x${x} (${n} supervisor${n > 1 ? 's' : ''})` : 'No supervisor (no effect)', postStaffL: 'Floor staff', postStaff: n => `${n} in the section`, postZoneL: 'Section', postZone: z => z ? `below bedrock ${z - 1} to bedrock ${z}` : 'surface to bedrock 0',  supUp: 'Promote to supervisor', supDown: 'Step down', supFireB: 'Fire', supFireQ: 'Fire this worker? (This cannot be undone)', supName: 'Supervisor', supFull: n => `You can have up to ${n} supervisors now (2 per bedrock dug)`, supNone: 'Dig through bedrock to appoint supervisors', supDone: 'Promoted to supervisor', supOff: 'Back to a regular worker', supFired: 'Fired', supOpen: 'Supervisors', supListT: (n, m) => `Supervisors ${n}/${m}`, supEmpty: 'No supervisors yet. Tap a worker and choose "Promote to supervisor". Supervisors are not the first to quit when wages cannot be paid', supSee: 'View', supDemote: 'Demote', supClose: 'Close', showerRule: 'Connect a hot water pipe end to one of its corners, or feed hot water drums in by conveyor (up to 10). Tired workers rest here instead of walking back to the office (3 at a time, 7 units of hot water each, about 3 people per drum). Empty drums come out the front', showerTank: (n, d, w, g) => `Hot water ${n}/20  Drums ${d}  In use ${w}/3${g ? ` (${g} on the way)` : ''}`, showerNone: 'No hot water (a hot water pipe at a corner, or hot water drums)', showerLine: ['Refreshing!', 'Ahh, much better', 'Nice and hot'], hopSec: n => `${n}s`, hopPcs: n => `×${n}`, hopHold: (n, m) => `${n}/${m}`,
    office: 'Office', workers: 'Workers', hire: 'Hire', stamina: 'Stamina', tech: 'Skill',
    wage: 'Wage', perMonth: '/mo', fee: 'Signing fee', payroll: 'Payroll (monthly)', 
    nobody: 'Nobody yet',
    manned: n => `Operator: ${n}`, unmanned: 'No operator (stopped)', unmannedAuto: 'No operator (auto mode)',
    sortRare: 'Rarities (all)', sortGrp: { raw: 'Raw', prod: 'Products' }, eject: 'Eject materials', ejecting: n => `Ejecting… (${n} left)  Stop`, payPop: 'Wages', payMsg: v => `Paid this month's wages: ${v}`,
    infoRows: { money: 'Money', mSale: 'Sales this month', mCost: 'Costs this month', mNet: 'Net this month', lNet: 'Net last month',
      tSale: 'Total sales', tCost: 'Total costs', ships: 'Shipments', deepest: 'Deepest', drills: 'Drills',
      machines: 'Machines', belts: 'Conveyors & sorters', workers: 'Workers (working)', yard: 'Items in yard', loan: 'Loan (repaid from sales)' },
    infoGrp: ['Money', 'Totals', 'Site'], rankTab: 'Best sellers', photoTab: 'Panorama', photoLead: 'Turns your factory scenery into one image (no resources or people).', photoSns: 'For social (tall)', photoSq: 'Square', photoAll: 'Whole factory', photoSave: 'Save image', photoShare: 'Share', photoRe: 'Retake', photoMaking: 'Making…', photoNg: 'Could not make the image', photoCut: m => `↓ continues down to ${m}`, rankT: 'Top sellers & facilities (this year)', prevM: v => `last year ${v}`, rankNone: 'None yet',
    etaD: n => `${n}d`, etaM: n => `${n}m`, etaS: n => `${n}s`, rockSlow: 'This bedrock is very hard. Tap the drill and upgrade it to dig faster.', startResNow: 'Research (instant)', drillAutoDone: 'Auto drill: drills now work even with nobody on them',
    coHud: n => `Company Lv${n}`, coNext: (n, r) => `${r} more to Lv${n}`, coNextOk: n => `Lv${n} is ready (office)`, secTrip: 'Company trip', tripBtn: 'Depart', tripBtnD: 'Calls every worker back to the office and departs for space', tripMat: (g, n) => `${g} / ${n}`, tripMatNote: 'Materials gather in the office storeroom (the boss carries them; a conveyor right under the office also works)',
    tripReady: 'All trip materials are ready. Research "Construction" at the lab', tripCall: 'Emergency notice: all staff, please return to the office.', tripCount: (n, m) => `Gathering ${n}/${m}`, tripQ: 'Everyone is here. Depart?', tripGo: 'Emergency notice: the company trip is departing!',
    tripHist: n => `Company trip to space (#${n})`, spaceSub: n => `Dig Factory Tycoon - company trip #${n}`, coNeed: n => `Company Lv${n} needed`,
    roomBoss: 'Boss', roomExhibit: 'Showroom', roomSec: 'Secretary', roomRest: 'Break room', roomLab: n => `Lab ${n}`, roomFree: '(free)',
    secDept: 'Departments', secBoss: 'Boss', secCo: 'Company', secVeh: 'Vehicles', secBatch: 'Upgrade all', 
    deptHr: n => `HR: hired ${n}`, deptTech: n => `Engineering: upgraded ${n}`, deptSales: s2 => `Sales: raised the price of ${s2}`,
    secCome: 'From today you have a secretary. Nice to meet you.',
    yProfit: 'Profit this year', ySale: 'Sales this year', yCost: 'Costs this year', lastY: v => ` (last year ${v})`,
    oilScan: n => (n ? `Found ${n} oil fields (marked on the map)` : 'No oil fields found'),
    loanPop: 'Bank loan',
    unitN: '', unitP: '', unitK: '', unitT: '',
    gMoney: 'Money over time', gMonth: 'Monthly net (green = profit, red = loss)',
    adm: { ura: 'Open the back room (play records)', m1: 'Money +1000', m10: 'Money +10000', maxLv: 'Max all levels', ace: 'Hire an ace worker',
      month: 'Skip 1 month', fast: 'Speed ×16', clear: 'Reveal underground (toggle)', allSk: 'All skills', finRes: 'Finish research now', tune: 'Tuning', stageUp: 'Stage jump', auto10: 'Auto play 10 min', auto60: 'Auto play 60 min', tripTest: 'Company trip (test, not counted)', pixel: 'Pixel editor', colReset: 'Reset collection' },
    tuneInfo: 'Changes apply right away (starting money, ore and hardness after Restart). Copy the result to paste in chat.',
    tuneCopy: 'Copy result', tuneCopied: 'Copied', tuneReset: 'Reset to defaults', tuneT: 'Tuning',
    helpTopics: [
      ['Controls', 'Drag with your finger (mouse) or press the screen edges to scroll. Pinch, Ctrl+wheel or the magnifier buttons to zoom; "Map" shows everything.\nPick tools from the tabs at the bottom; a tab opens its drawer. Tap the tool again, or the tab, to cancel. Tap anything you placed to turn it or level it up.'],
      ['Digging', 'Place drills underground (they can replace soil next to holes connected to the surface). Drills dig down. Mined items come out behind the drill and fall through the air.\nEvery 10m there is hard bedrock that needs the Dig level research (no cap; the price keeps rising). Turn a drill sideways to keep digging. "Dig" clears cells next to holes connected to the surface.'],
      ['Moving', 'Conveyors carry items; a sorter sends the chosen item to its side.\nItems that reach the surface are dropped there; forklifts carry them to the yard, and you get paid when the truck returns.'],
      ['Processing', 'Machines take input from any side but the front and output to the front. Items they do not accept pass through at half speed.\nYou start with the Brick kiln and the Crusher; research more at the Lab.'],
      ['Workers', 'Add Lv0 workers at the office. They walk to drills and machines and level up as they work; places without one show "z" (stopped) or "A" (running slowly on their own).\nFrom Lv2 they also take surface jobs (forklifts, trucks, the Lab). Tired workers rest at the office. Wages are monthly; if you cannot pay, one quits.'],
      ['Office & Lab', 'Tap the office to upgrade it: more staff, more forklifts, faster rest. At level 2 you can build the Lab (1 cell, anywhere on the surface) from the Facilities tab.\nResearch machines, batch upgrades and skills at the Lab; without a Lv2+ researcher it is very slow. Buy forklifts from "Upgrade".'],
      ['Money', 'You get paid when the truck returns. If money is low and sales are zero, the bank lends you some (repaid from sales).\n"Info" shows graphs. Save from Settings. Tap the title to reset.'],
      ['Oil & hot springs', 'Below bedrock 3, digging out a cell may reveal a hot spring (oil below bedrock 4). Run pipe along cell edges from a corner of the source to a bottom corner of the facility to fill its tank.\nOn the surface you can build a Hot spring (guests arrive by car), a Power plant (geothermal or oil) and a Refinery (oil to fuel). Surface facilities are very slow without a worker. Need room? Facilities → Buy land.'],
    ],
    stageUp: (n, names) => `Broke through bedrock level ${n}.` + (names.length ? ` Now available: ${names.join(', ')}.` : ''), stagePop: n => `Bedrock ${n} cleared`,
    nextRock: 'Not available yet (appears when its conditions are met)', nextCo: n => `Available at company level ${n}`,
    hStart: 'Company founded (just the boss, one drill)', hOffice: n => `Office upgraded to level ${n}`, hStage: n => `Broke through bedrock level ${n}`, hMoney: v => `Money passed ${fmt(v)}`,
    tCont: 'Continue', tLoad: 'Load', slotL: 'Save slot', tLoadTo: (n, inf) => inf ? `Overwrites Save ${n} (${inf})` : `Loads into Save ${n}`, slotNone: 'No data', tLoadT: 'Load a save', tLoadFile: 'Choose image or file', tNew: 'New game', confirmNew: 'Start a new game? (your current game will be lost)', confirmTitle: 'Back to the title? (the game is saved automatically)',
    dur: (h, m) => (h ? `${h}h ` : '') + `${m}m`, awayCalc: t => `Welcome back. Working out your factory while you were away (${t})…`, awayEta: n => `About ${n}s left`,
    awayCushion: v => `Money was running out, so the chairman put in ${v}`,
    awayDone: (t, sale, net) => `While you were away (${t}): sales ${fmt(sale)}, money ${net >= 0 ? '+' : ''}${fmt(net)}`,
    hAway: t => `Factory ran for ${t} while away`, autoSaveNote: 'The game saves automatically (every 30s, when closing, and when returning to the title).', saveIO: 'Export / import save', saveIONote: 'For moving to another device. Export this game and import it there (importing overwrites the current game).', exFile: 'Save a save file', imFile: 'Load from file', exText: 'Copy as text', imText: 'Paste text to load', imTextPh: 'Paste the copied text here', imGo: 'Load', copied: 'Copied', copyNG: 'Could not copy. Select all of the text below and copy it', badSave: 'This is not a Dig Factory save, or it is damaged', sumNG: 'This file was changed after it was exported, or it is damaged, so it cannot be loaded', trialNG: 'This save does not run correctly, so it was not loaded (your current game is unchanged)', undoB: 'Undo last import', undoAsk: 'Go back to the game from before your last import? (current game will be lost)', undone: 'Went back to the game from before the import',
    finance: 'Finance', history: 'History', histEmpty: 'Nothing yet',
    prio: 'Priority', pLow: 'Low', pMid: 'Normal', pHigh: 'High',
    iRaw: 'Raw', iProd: 'Product', iFrom: 'Made from', iInto: 'Processes into', iBag: 'Bagging 5 of the same raises the price ×1.2.',
    iWhere: { soil: 'Everywhere. Cheap, but plenty.', stone: 'More the deeper you go. A crusher turns it into gravel.', iron: 'Below bedrock 1 (more below bedrock 3).',
      gold: 'Below bedrock 3 (more below bedrock 5).', dia: 'Below bedrock 7 (more below bedrock 9).' },
    autoMsg: (m, n) => `Auto play… ${m}/${n} min`, autoDone: n => `Auto play ran ${n} minutes`,
    trade: 'Deals', watch: 'Watch ad', tradeInfo: 'Watch an ad to get a bonus. Watching again adds more time (with a cap).',
    deal: { idle2h: ['Skip 6 hours', 'Your factory runs as if you left it for 6 hours.', 'Idle'], price2: ['Double price (1 hour)', 'Sale prices double for one hour.', 'Price×2'],
      wage0: ['Wage cut (1 year)', 'Wages are zero for a year.', 'Wages 0'], speed10: ['Speed ×10 (10 min)', 'Time runs ten times faster for 10 minutes.', 'Speed×10'] },
    adWait: n => `Playing ad… ${n}s left`, adDummy: 'Ad (coming soon)', dealGot: n => `Deal: ${n}`, leftT: t => `${t} left`, leftM: n => `${n} mo left`,
    fac: { park: 'Fountain park', spa: 'Hot spring', power: 'Power plant', refinery: 'Refinery', vend: 'Vending corner', hc: 'Home center', shop: 'Shop' }, facRes: 'Lets you build this facility on the surface.', resFac: 'Surface facilities',
    facDesc: { park: 'A park with a fountain that uses a tiny bit of hot water. While water flows the fountain runs and neighbours come to play (no income, no workers needed).', shop: 'A little shop that sells soil, stone and gravel to gardeners. Forklifts bring them in and shelve them (up to 10 of each). One customer at a time takes their time and pays a bit more than shipping (1.05x).', hc: 'Forklifts bring products (fresh from the mine and from the yard) to the store and shelve them (bags stay bags; up to 10 of each; extras go to the yard). Customers drive in and pay 1.5x the shipping price.', vend: 'Workers rest a little faster (+10% each, up to 3). A worker buys a drink after each break (100).', spa: 'Uses hot water. Guests come by car and pay when they leave. Stock the shop with hot water drums, hot spring flakes or bath salts (the forklift brings them, up to 10 each) and 1 in 3 guests buys one on the way out.', power: 'Burns hot water (geothermal) or oil and sells the power on the spot.', refinery: '2 oil make 1 fuel. Fuel goes to the yard and sells by truck.' },
    facNoOp: 'No worker (very slow)', facBuilt: n => `Built ${n}`, guests: n => `${n} guests`, spaShop: 'Shop', tankOil: 'Oil', tankHot: 'Hot water',
    pipe: 'Pipeline', pipeDesc: 'Lays pipe along cell edges from a source to a surface facility (choose Horizontal or Vertical first). Any edge of a dug cell works, even next to conveyors and machines. Pipes join where their ends (□) meet at the same corner. Sources, facilities, shower rooms and chemical plants (oil) connect when a pipe end meets one of their corners. One network carries only hot water or only oil.', pipex: 'Pipe crossing', pipexDesc: 'A large overpass, two lengths each way (placed on a cell corner). Vertical joins only vertical and horizontal only horizontal, so they never mix.', pipeMix: 'Hot water and oil would mix, so they cannot be joined', pipeDug: 'Pipes can only go on edges of dug cells', pipeFlow: 'Flowing', pipeIdle: 'Not flowing', pipeRm: 'Remove pipes', pipeAll: 'Remove all pipes', pipeToRm: 'Remove mode', pipeToPut: 'Place mode', oilInRule: 'Connect an oil pipe (or an oil well) to one of its corners: every 20 units of oil count as one oil drum, used inside', oilPipeHave: n => `Piped oil ${n}/20`, pipeAllAsk: (n, b) => `Remove all pipes? (${n} pieces, refund ${fmt(b)})`, pipeAllDone: (n, b) => `All pipes removed (${n} pieces, +${fmt(b)})`, pipeRmRule: 'Removes pipes only (tap a line for one piece, a cell center for its four edges)', pipeAxH: 'Horiz', pipeAxV: 'Vert', layerPipe: 'Pipe layer', layerMach: 'Machine layer', pipeMig: (n, b) => `Pipes were converted to the new style (along cell edges)${n ? `. ${n} pieces that connected to nothing were refunded (${fmt(b)})` : ''}`, facLiqNone: 'No pipe connected (pipe from a source to the cell below this facility)',
    wellName: { oil: 'Oil well', hot: 'Hot spring source' }, wellDesc: { oil: 'Oil keeps flowing (0.5/s).', hot: 'Hot water keeps flowing (1/s).' },
    wellOn: 'Connected to a facility', wellOff: 'Not connected yet (run pipe from a corner of the source to a bottom corner of a facility)', spaOily: 'Oil is mixed into this pipe, so no hot water goes in (reconnect with a hot-water-only pipe)',
    found: { oil: 'Struck oil! Connect it to the surface with pipes', hot: 'Hot spring found! Connect it to the surface with pipes' }, 
    land: 'Buy land', landBought: 'Bought more land', landHint: 'Land for sale. Buy it from Facilities → Buy land',
    skill: 'R&D', researchDone: n => `Research done: ${n}`, busy: 'Another research is in progress', months: ' mo',
    startRes: 'Research', got: 'Acquired', 
    sk: {
      autoConv: ['Auto conveyor', 'Drills lay conveyors behind them as they dig (5 per cell). Toggle in Settings.'],
      speed: ['Faster time', 'Each level adds a faster time speed (up to about 2.5x). Tap the ▶ button at the top to switch.'],
      dragPlus: ['Smart drag', 'Dragged conveyors follow the direction you draw, corners included.'],
      hr: ['HR power', 'New hires are more likely to be Lv1 or Lv2 (Lv1: 10%→25%→40%, Lv2: 0%→5%→15%).'],
      veteran: ['Veteran training', 'Workers level up twice as fast.'],
      welfare: ['Welfare', 'Workers tire more slowly and rest faster.'],
      black: ['Black company', 'Wages are 20% cheaper.'],
      digLv: ['Dig level', 'Dig the hard bedrock (at 10m, then every 20m) at normal speed, one layer per level.'],
      truck2: ['Extra truck', 'Adds one more truck; they take turns (repeatable, each costs more).'],
      speeding: ['Speeding', 'Trucks are away for half the time.'],
      beltMax: ['Conveyor top speed', 'Raises the conveyor level cap by one.'],
      yardPlus: ['Bigger yard', 'Trucks load twice as fast and one more truck fits in the yard (3 → 4).'],
      saveSlot: ['Extra save slot', 'Adds one more save slot.'],
      auto: ['Automation', 'Unstaffed machines and forklifts move a little (x0.02 -> x0.035 -> x0.05). Staffed ones are much faster.'], away: ['Idle time', 'The factory keeps running 2 more hours while you are away (starts at 1 hour, up to 1 day).'],
    },
    needDig: n => `Needs dig level ${n} (skill)`,
    quit: 'Could not pay wages: one worker quit', bonusName: 'Bonus (June & December)', bonusOpt0: 'None', bonusOpt1: 'Normal', bonusOpt2: 'Generous', bonusEst: v => `Next: ${v}`, bonusNow: ['Now: a bit low (the bonus was skipped)', 'Now: normal', 'Now: cheerful (more stamina)', 'Now: very cheerful (more stamina, faster walk)'], bonusPaid: v => `Paid a bonus of ${v}`, bonusShort: 'Business was bad, so no bonus this time. Workers are a little less cheerful', bonusPop: 'Bonus', bonusBub: 'Bonus!',
    homeAdd: 'Add to Home Screen', guideLink: 'Guide', diaryLink: 'Dev diary', updLink: 'Updates', homeLead: 'Put it on your home screen to play full screen like an app (free, no install from a store).', homeDone: 'You are already playing from your home screen.', homeInstallB: 'Add to Home Screen', homeSteps: { ios: ['In Safari, tap the Share button [share]', 'Choose "Add to Home Screen"', 'Tap "Add" at the top right'], android: ['In Chrome, tap [menu] (menu) at the top right', 'Choose "Add to Home screen" or "Install app"', 'Tap "Add" ("Install")'], pc: ['In Chrome or Edge, click the install icon at the right of the address bar', 'Or choose "Install app" from the menu'] }, veinFound: 'A vein!', veinIs: k => `${k} vein`, veinGray: 'Ore vein (dig into it to see what it is)', planeLines: ['Whoa', 'Stop it', 'Careful!', 'What?', 'Zoom', 'Brrr'], tutGoal: 'Goal: dig with drills and carry it up with conveyors', tutGoal2: 'Goal: save up and raise the company level', tutNeed: v => ` (${v} more)`, tutCan: ' (ready! go to the office)', vendLine: 'Ahh!', vend: 'Vending corner', vendDesc: 'Place it in an empty tunnel cell or in soil next to a tunnel. Tired workers passing or working within 1 cell walk over for a drink (+25% stamina, 100). Up to 3 at a time. Once a minute per worker.', vendN: n => `Rest speed +${n * 10}%`, hcEmpty: 'Shelves are empty (forklifts bring products here)', sortInvL: 'Send out', sortOnly: 'Only picked', sortExcept: 'All but picked', unlockT: n => `Company level ${n}: new things`, unlockUse: 'Ready to use (Build menu)', unlockRes: 'Research it at the Lab', roomEmpty: '... silence', roomLines: { post: ["Safety first, as always", "That machine could go a bit faster", "Good, nice and smooth", "My report is still blank...", "This blue helmet really stands out", "Remember to take your breaks", "Leave this floor to me", "Did the vending machine go up again?"], shower: ["Phew", "Ahh, heaven", "Just the right temperature", "Humming in the shower"], exhibit: ["Our souvenirs", "Shiny", "A little dusting", "Please do not touch"], boss: ["Hmm.", "Coffee break", "Dig more!", "Phew", "Sigh", "Oh well", "Oh?", "Right then", "Ha ha ha!", "zzz", "Mm-hm!", "This month's numbers...", "Fine soil, this"], sec: ["Tea is ready", "Right on schedule", "Zzz...", "Snooze...", "Oh!", "Oh, hello", "Huh?", "Next on the agenda...", "♪", "Boss, your stamp please", "Papers are here", "The phone keeps ringing"], hr: ["Interviewing", "A mountain of CVs...", "Clack clack", "Is it lunch yet?", "There were snacks in my locker", "Yes, yes", "Well, let me see", "...", "Everyone wants something", "What do I do", "Not enough people", "Yes, yes, family matters...", "Another day off", "Average age 55...", "No injuries, please", "Hired!", "Tap tap... \"we wish you the best\"", "Wait, a retired official wants to join US?!", "Tap tap: \"minimum wage loopholes\""], tech: ["Those young sales guys...", "Bring me a wrench!", "One millimeter short", "A drop of oil here", "No odd noises", "Take care of your tools", "Easy!", "Where there is a will...", "I guess", "Hup!", "All good!", "Oops", "Plan first!", "Safety first", "One screw left over"], sales: ["Yes yes, so sorry", "Thank you for your business!!!", "...", "Ring ring (no one answers)", "Eh, I will just ask the tech team again", "Sold!", "Negotiating a raise", "What! Our truck's been parked there 3 hours?!", "Wahey!", "Yes! Right away!", "Click. Beep beep beep", "Hello! I'm on my way!", "Hello! So sorry!", "Tch", "Ugh", "Out of business cards"], rest: ["5 more minutes...", "I'm hungry", "Zzz", "...pff", "Snooze...", "zzz", "Beep boop (game)", "Ahh!", "Munch munch", "So tired...", "Ugh", "Thud"], lab: ["Done! ...or not", "Taking notes", "Clink clank", "Research in progress", "That should do", "Stiff shoulders"], spaS: ["How is the water?", "Towels are over here", "Mind your step", "Cleaning time", "Straight from the spring", "Is it too hot?", "Don't stay in too long"], park: ["Nobody ages in this game", "Nice music, this", "That forklift makes no sound.", "Lunch break", "Out for a walk", "Please pick up after your dog", "Let's play tag!", "Wheee", "...", "The ground is shaking down there"], spa: ["What a bath", "Up to the shoulders", "Pure bliss", "Water from underground!", "Getting dizzy", "Ahh...", "Splash", "Sploosh", "Phew", "Haa...", "La la la", "The best", "Hot!"], museumS: ["Please do not touch", "Today's highlight is here", "Shall I explain?", "Quiet in the hall, please", "Try the gift shop"], museum: ["Where was this dug up?", "So shiny", "Can I take a photo?", "Ooh", "Very educational", "I came to see this", "Is that it?", "Amazing!", "..."], vend: ["Ahh!", "Which one, which one", "If I win, I get another", "So cold!", "I love pushing this button", "Just a bit more work", "No change...", "Fizzy!", "Hot soup...? Down here?", "The usual, please"], refinery: ["Oil, check", "Fuel is ready", "What a smell", "No open flames!", "Temp OK, pressure OK", "Pipes look fine", "Flowing nicely today", "Don't spill it"], shopS: ["Hello there", "Want the soil bagged?", "Nice even gravel today", "Take your time"], shop: ["Will this stone suit my garden?", "Hmm, so hard to choose", "A little soil, please", "There are kinds of gravel?", "For the flower bed", "This stone is rounder", "I'll take them all... no, just one"], hcS: ["Welcome!", "Restocking!", "Do you have a points card?", "This register, please", "Freshly dug, just in", "Carts are over there"], powerS: ["Output OK", "Turbine running fine", "How much fuel is left?", "Saving on power bills", "Hmmmm...", "Gauges OK"], hc: ["Maybe I'll build a shelf", "Freshly dug? What does that mean?", "Is this from the factory over there?", "Ten bricks, please", "Where are the carts?", "Cement is heavy...", "DIY day", "Do you have a points card?", "What a bargain!", "I just need one screw"] }, elevOne: 'Only one elevator shaft (extend the current one up or down)', cellLook: 'Underground', otherMix: 'other', fewMix: 'trace', mixLine: (p, n) => `Contents: ${p}`, hDepth: 'Where resources appear', dAlways: 'From the start', dBelow: n => `Below bedrock ${n}`, dWell: 'Hot springs may appear below bedrock 3, oil below bedrock 4. (1 cell = 3m; bedrock 0 at 15m, then every 18m)', colTitle: 'Collection', col: { title: 'Collection', 'p:worker': 'Worker', 'p:boss': 'Boss', 'v:fork': 'Forklift', 'v:bossFork': "Boss's forklift", 'v:truck': 'Truck', 'v:bus': 'Driving school bus', 'b:office': 'Office', 'p:sec': 'Secretary', 'p:hr': 'HR staff', 'p:tech': 'Engineer', 'p:sales': 'Sales rep', 'p:guest': 'Customer', 'p:consult': 'Consultant', 'b:statue': 'Boss statue', 'p:bather': 'Hot spring guest', clothNm: ['red', 'blue', 'yellow', 'green', 'purple'], carNm: ['red', 'blue', 'yellow', 'green', 'white', 'black'], 'v:sedan': "Boss's black car", 'v:kei': "Boss's kei truck", 'v:guestCar': "Customer's car", 'x:plane': 'Airplane', 'x:birds': 'Flock of birds', 'a:dog': 'Dog', 'x:stake': 'Land stake', 'x:rocket': 'Office rocket', 'w:hot': 'Hot spring source', 'w:oil': 'Oil well', unknown: '? (not seen yet)', hint: 'Tap for the name' }, bedBonus: (lv, n) => `Broke through bedrock ${lv}! ${n} bonus resources pour out of the drill`, coUnlock: (lv, n) => `Company level ${lv}: ${n} now available (some appear in the Lab)`, sellB: 'Sell', sellFork: 'Sell a forklift (half price)', sellTruck: 'Sell a truck (half price)', truckSellNo: 'You cannot sell your last truck', consultLine: "Consultant: Let's cut labor costs.", consultMore: ["Consultant: Let's lose one more.", "Consultant: Do we need that position?", 'Consultant: Veterans first, goodbye.', 'Consultant: Still too many.'], techTired: ['My old injury aches', 'My back...', 'My shoulders...', 'My knees...'], hrDec: ['Year-end tax paperwork'], decoShort: { deco: 'Nearby workers tire less (5%)', dc_fan: 'Workers within 2 cells tire slightly less', dc_board: 'Machines & conveyors within 1 cell +10%' }, autoConvOpt: 'Auto conveyor', liteOpt: 'Lightest graphics when slow', liteTag: 'Lightweight display', rocketOpt: 'Rocket parts on the office', secAdvOpt: 'Secretary tips', coLvMsg: 'You can raise the company level (tap to open the office)',
    adv: { jam: 'A conveyor is jammed. Add a worker or upgrade it?', buf: n => `Materials are piling up in the ${n}`, coUp: 'You can raise the company level',
      truck: 'Resources are piling up in the yard. Upgrade the truck?', fork: 'Resources are piling up on the surface. Buy more forklifts?',
      useRes: (a, b) => `${a} can be processed in the ${b}`, next: 'Next', none: 'No tips right now', ok: 'OK', truckDrv: 'The truck has no driver. Hire someone?', forkDrv: n => `${n} forklift(s) have no driver`, drillOff: 'A drill is switched off', drillCap: n => `To break bedrock ${n}, raise the company level and upgrade the drill`, drillUp: n => `Upgrade the drill to break bedrock ${n} sooner`, drillStuck: 'A drill cannot go on. Turn it?', machNo: n => `No one works the ${n} (it stops)`, machOut: n => `The ${n} output is blocked`, hire: 'You can afford to hire', capFull: 'Staff limit reached; raise the company level', price: n => `You can raise the ${n} price`, lab: 'Build a Lab (Build → Facilities)', resFree: n => `A lab room is free (${n} to research)`, auto: 'The Automation research keeps unstaffed machines moving a little', well: n => `The ${n} is not piped up`, tank: 'Hot water or oil is piling up; build a surface facility?', museum: 'You found a rarity; a museum can show it', tired: 'Many workers are resting; welfare research or company level speeds up breaks', tiredVend: 'Many workers are resting; a vending corner in a tunnel helps', newMach: n => `The ${n} is not placed yet`, rich: 'You have money to spare; upgrade or research?' }, on: 'On', off: 'Off',
    save: 'Save', load: 'Load', saved: 'Saved', loaded: 'Loaded',
    confirmLoad: 'Load this save? (current game will be lost)', saveNG: 'Saving is not available here',
    officeLv: 'Office', capP: n => `${n} staff max`, restSp: 'Rest speed', full: 'The office is full', 
    build: 'Build', works: 'Works', grpName: { drill: 'Drills', belt: 'Conveyors', pipe: 'Pipes', machine: 'Machines', other: 'Other', deco: 'Decor', fac: 'Facilities', works: 'Dig / Remove', keep: 'Storage' }, dc_board: 'Instruction board', dc_flag: 'Flag', dc_sign: 'Signboard', dc_plant: 'Potted plant', dc_bench: 'Bench', dc_photo: 'Staff photo', dc_ore: 'Ore display shelf', dc_cart: 'Mine cart (decor)', dc_elight: 'Emergency light', dc_ladder: 'Ladder', dc_fence: 'Fence', dc_fan: 'Fan', decoStack: 'Can be stacked (on any dug cell, even over conveyors and machines)', fanEff: 'Effect: workers within 2 cells tire very slightly more slowly (2%, does not stack).', boardEff: 'Effect: machines and conveyors within 1 cell run a little faster (10%, does not stack).', decoEff: 'Effect: workers within 1 cell lose stamina a little more slowly (5% each, up to 3).', decoFlav: { dc_board: 'A board that explains how the machines work. Reading it makes everyone a bit handier.', dc_flag: 'The company flag. Even underground, it shows whose site this is.', dc_sign: 'A signboard with no words. What it says is up to you.', dc_plant: 'A small potted plant. A bit of green helps underground.', dc_bench: 'A bench for a short break. Just having it is a relief.', dc_photo: 'A group photo of the staff. Everyone looks happy.', dc_ore: 'Samples of ore you dug up, polished to a shine.', dc_cart: 'An old mine cart. It no longer runs; it is a keepsake.', dc_elight: 'A green emergency light, always quietly on.', dc_ladder: 'A decorative ladder. Climbing it leads nowhere.', dc_fence: 'A wooden fence. Careful beyond this point.', dc_fan: 'A fan that stirs the air underground. Whirr.' },
    fdrill: 'Fast drill', adrill: 'Auto drill', tee: 'T-junction', cross: 'Crossing', tri: '3-way splitter', branch: 'Side splitter', sort2: 'Sorter (both sides)', abLab: 'Sort', abPort: { a: 'Exit A (left)', b: 'Exit B (right)' }, abNone: '(none)', sort2Info: 'Items picked for A go left, items picked for B go right. Everything else goes straight.', resTool: 'Equipment', toolRes: 'Lets you place this equipment.',
    digDo: 'Dig', overwriteQ: 'Replace it? (the current one is removed for a half refund)', advNote0: 'From Lv2, workers also take surface jobs (forklifts, trucks).',
    facility: 'Facilities', labUnlocked: 'You can now build the Lab (Build → Facilities)', labWhere: 'Place the Lab on a free surface cell', 
    labName: 'Lab', needLab: 'You need a Lab (available at office level 2)', labBuilt: 'The Lab has been built',
    resMach: 'Machines', resBatch: 'Batch upgrade', resSkill: 'Skills', machRes: 'Lets you build this machine.',
    batchName: 'Batch upgrade', batchDesc: 'Lets you level up all equipment of one kind at once.',
    wCount: (lv, n) => `Lv${lv} workers ×${n}`, wBreak: (a, b, c) => `working ${a} / moving ${b} / resting ${c}`,
    hireLv: lv => `Add a Lv${lv} worker`, hireAdd: 'Hire', hireOdds: (a, b) => `Chance of Lv1: ${a}%` + (b ? `, Lv2: ${b}%` : ''), wagePer: v => `Wage ${v}/mo each`, fireOne: 'Dismiss 1', 
    advNote: 'From Lv2, workers also take surface jobs (forklifts, trucks, the Lab).',
    forkName: 'Forklift', buyFork: 'Buy', forkMax: (n, m) => `${n}/${m} (more with office level)`, forkFull: 'No more forklifts (raise the office level)',
    forksMax: n => `${n} forklifts`, driver: lv => `Driver: Lv${lv}`, noDriver: 'No driver (slow)', truckNoDriver: 'No driver (trips take 2x)',
    author: 'Kinomeno', kofi: '☞Support on Ko-fi', tip: '☞Tip on note',
  },
};
// ---- v0.40〜で増えた言葉（足りない言葉は、漢字の言葉をそのまま使う） ----
const TXT_ADD = {
  kanji: {
    t3: { sec: { 0: '', 1: 'ドリルをつかおう', 2: '荷物をはこぼう', 3: '人を雇おう', 4: '荷物を売ろう', 5: '会社レベルを上げよう', 6: '機械を置いてみよう', 7: '研究をしよう' },
      pick: 'どこを掘りますか？', yes: 'ですよね', buy: 'では、ドリルをつかってみましょう。', easy: 'これでどんどん掘れますね', hello: 'ほるぞ！', tired: 'しんどい・・・', buy2: '光っているところに置いてください。', yesBoss: 'はい', hire3: ['これで楽になるはずです。協力して出荷しましょう'],
      hire1: ['一人だと大変ですよね'], hire2: '事務所で人を雇えます',
      sell1: ['満タンのトラックが荷物を売りに出発しました'], sell2: '戻りを待ちましょう', sell3: ['やりました！なかなかの売り上げですね！'],
      co1: ['ではこのお金で会社レベルを上げましょう', '足りないようなので、私がポケットマネーで補填してあげます'], co2: 'ではこのお金で会社レベルを上げましょう', co4: ['お祝いに、私からおこづかいをあげますね。', '順調です、これで新しい機械が手に入りました'], gift: '秘書からおこづかい', pocket: '秘書のポケットマネー',
      m0: 'さっそく置いてみましょう。', mSort: '次に、土だけを機械へ回す分かれ道を作ります（仕分けコンベア）', mKiln: 'まず、機械を置きます（レンガ焼成機）', mConv: '最後に、戻り道を作ります（コンベア）。レンガはここから本線に合流して、地上へ運ばれます',
      kp: ['レンガ焼成機は、土からレンガを作ります（石は使えません）', '向きは合わせてあります（あとで変えられます）', '「設置する」を押してください'],
      sp: ['「土」を選んでください', '出す側（機械のある方）も合わせてあります', '機械がいっぱいの時は、土もそのまま上へ流れます', '「設置する」を押してください'],
      soilP: ['ドリルから土が出ました'], stoneP: ['灰色の資源は石です（土より少し高く売れます）'], convP: ['ドリルが掘った所には、上へ運ぶコンベアが自動で敷かれます', 'この縦の道を「本線」と呼びます'],
      lock: '案内が終わると使えます（スキップもできます）', n: n => `案内 ${n}/7`, recL: '作れる物', co3: '会社レベル1になりました！\n新しく使える物が増えました（見たら ✕ で閉じてください）', lgStone: '石の道（そのまま上へ）', lgSoil: '土の道（機械でレンガに）', goalT: '会社レベル２に上げよう', goalM: (c, r) => `目標資金 ${c}（あと ${r}）`, goalOk: '事務所で上げられます', mWait: '機械を置くために、ドリルがもう少し掘り進むのを待ちましょう（早送り中）', watch: 'しばらく見守りましょう', m2: 'ちょっと試してみましょう',
      m3: ['ばっちりです！ 土が機械を通るとレンガになって、高く売れます', '石は機械を通らず、本線をそのまま上へ流れます', '機械やコンベアは、タップしてレベルアップできます。レベルによってレンガの値段も、コンベアのスピードもアップしますよ！', 'それでは、がんばってくださいね！\n次は会社レベル2を目指すといいですね（あと{need}）'],
      r1: ['あ、すいません', '大事なことを忘れていました', 'このレベルから、研究ができます'], r2: 'やってみましょう（研究所 →「ドリル自動」）',
      r3: ['研究が完了しました。', 'これで、人が乗っていなくても、', 'ドリルが自動で動くようになりました！', 'うれしい！', '便利な研究も施設もたくさんあります。お楽しみに！', '今度こそ説明は終わりです。', 'それでは！'] },
    licGo: '教習所に出発！', licAll: '全員がフォークリフト免許を取得しました', licBack: '教習所から戻りました',
    truckNo: n => `${n}号車`, driverOn: '運転手あり', tsLoad: '積み込み中', tsIdle: '待機中', tsGo: d => `輸送中（${d}へ）`, tsUnload: d => `荷下ろし中（${d}にて）`, tsBack: '帰社中', tsStandby: '車庫で待機', truckDest: ['みなと埠頭', '山田運輸', '中央センター', '北の港', 'ほりほり倉庫', '駅前市場'],
    profQ: p => `「${p}」`, vendHit: '当たった！', followB: 'ついていく', dogName: '犬', dogProf: '犬', dogDig: n => `犬が${n}を掘り当てた！`, dogJoin: '社長ひとりになった。犬が手伝いに来た！', dogBack: '人が来たので、犬は地上にもどった', dogHelp: 'てつだっている', dogMood: ['おなかがすいている', 'なにかをなめている', 'げんき', 'ふてくされている', 'きげんがわるい', 'たのしい', '虫をおいかけている', 'ふくろであそんでいる', 'ありあまっている', 'うれしそう', 'しゅうちゅうしている', 'ねむそう', 'なにかをじっと見ている', 'においをかいでいる', 'しっぽを追いかけたい', 'ほめてほしい', 'ちょっとさびしい', 'あくびをしている', '耳だけこっちを向いている', 'どこかに行きたい', 'そわそわしている'], dogDo: { walk: 'さんぽ中', run: '走っている', sit: 'おすわり', tail: 'しっぽをふっている', shake: 'ぶるぶるしている', jump: 'くるっと回った', yay: 'よろこんでいる', fork: 'フォークリフトの上', roof: '事務所の屋上' }, wkKv: { prof: 'プロフィール', st: '状況', hp: '体力' }, followOn: 'ついていきます（画面をなぞると終わり）', followTag: '観察中', obsMove: '移動', followIn: n => `観察中：${n}の中`, followUp: '観察中：地上に着きました', workerName: '作業員', workerInfo: n => `体力 ${n}%`, statueDesc: '社長像：会社の顔。金色に光っている。……うつくしい', bossPoke1: ['なんかふとったかも', 'うーん', 'ん？', 'おつかれ'], bossPoke2: '連打が好き？', bossPoke3: 'いたいいたい', facOpenOn: '営業中', facOpenWait: '準備中（満タンで開店）',
    wellMix: '別の液体のパイプとつながっているので、流れていません（この湧き口は、別のパイプで施設へ）',
    officeLv: '会社', coMaxTag: '最大', machHint: { sieve: 'ふるいは、土6つから鉄を、砂利（クラッシャーで石を砕いた物）5つから銅を拾います', smelter: '溶鉱炉は、鉄や銅を2つで延べ棒にします。ふるいで拾った鉄を回すと、高く売れます' }, coNextUnl: t => `次のレベルで：${t}`, coMaxNote: '新しく解放される物は、もうありません（上げると定員などは増えます）', hOffice: n => `会社をレベル${n}に`, needLab: '研究所が必要です（会社レベル1で建てられます）',
    forkMax: (n, m) => `${n}/${m}台（会社のレベルで増える）`, forkFull: 'これ以上は置けません（会社のレベルで増える）',
    landBought: '土地を買収した（1列広がった）', landHint: 'よその土地です。研究「土地買収」で、1列ずつ（左→右→左…）広げられます',
    companyLv: '会社レベル', placeDo: '設置する', pendNote: '掘る向きを選んで「設置する」', pendNote2: '向き（仕分けは選ぶ資源・出す側も）を選んで「設置する」',
    drillStop: n => `ドリル${n}が停止しています`, drillNoConv: n => `ドリル${n}：コンベア代が足りず、止まっています`, convFixed: n => `途切れていたコンベアを${n}マス、つなぎ直しました`, monthNet: '今月', avgHud: v => `平均（24ヶ月）　${v}/月`,
    matSoil: '土のマス：土が出る', matStone: '石のマス：石が多く出る（少し硬い）', matRock: '岩盤',
    catalog: 'カタログ', catNote: '今つくれる・売れる物の一覧（売値は今の値段）。', 
    priceSec: '売値アップ', priceName: n => `${n}の売値`, priceSpec: (m, list) => `売値 ×${m}` + (list ? `（${list}にも掛かる）` : ''),
    priceNote: '売ったことのある資源だけ出ます。加工した物・袋詰めにも同じ倍率が掛かります。', yardHas: 'ヤードの中身',
    close: '閉じる',
    aiHire: n => `作業員を${n}人雇った`, aiCompany: n => `会社をレベル${n}に`, aiLab: '研究所を建てた', aiRes: n => `研究を始めた：${n}`,
    aiTruck: n => `トラックをレベル${n}に`, aiForkBuy: 'フォークリフトを買った', aiFork: 'フォークリフトを強化', aiDrill: 'ドリルを増やした',
    aiDrillUp: 'ドリルを強化', aiTurn: '止まったドリルを横に向けた', aiMach: n => `${n}を振り分けで設置`, aiMachUp: '機械を強化',
    aiPrice: n => `${n}の売値アップ`, aiPipe: '湧き口をパイプでつないだ', aiFac: n => `${n}を建てた`,
    aiRemove: '掘れないドリルを撤去した', aiRebuild: '使わなくなった機械を撤去した', aiUnsort: 'もっと良い使い道があるので、仕分けを外した', valueUp: '作った物の売値', beltCapT: '1マスに乗る数', tutHello: 'ほるぞ！', tutTired: 'つらすぎる…', tutGanbaru: 'がんばるぞ！', 
    tutPick: 'どこを掘りますか？（光っているマスをタップ）', tutBuy: 'ドリルを買ってみましょう！\n（「設置」→ドリル）', tutEasy: 'これで楽になりましたね。', tutYes: '・・・ですよね',
    tut2: { kiln: '機械を置いてみましょう。土を焼くとレンガになって、高く売れます。\nまず、土だけを横へ出す「仕分けコンベア」を置きます。光っている所を順に押してください。', hire: '社長ひとりで、掘って・運んで・出荷するのは大変ですね。\n人を雇うと、手分けして働きます。事務所をタップして「雇う」', drillDir: 'ドリルをタップすると、掘る向きを変えられます。\n横にも掘れます。', lvup: '地上に資源がたまってきました。\nフォークリフトをタップして強化しましょう（一度に多く運べます）。', office: 'お金がたまったら、事務所で会社レベルを上げましょう。\n雇える人数や、強化できる上限が増えます。', lab: '研究所を建てましょう（「設置」→施設→研究所）。\n研究すると、新しい機械や便利な力が手に入ります。' , kiln2: '次に、仕分けコンベアの横に「レンガ焼成機」を置きます。光っている所を押してください。', kilnDone: 'これでレンガが作れます。\n会社レベルを上げると、新しい機械も使えるようになりますよ。', resAuto: '研究所ができました。研究「ドリル自動」を選んでみましょう。\n無料で、すぐ終わります。人がいなくても、ドリルが動くようになります。', bedrock: 'ドリルが岩盤に当たりました。岩盤はとても硬い層です。\nドリルをタップしてレベルを上げると、早く掘り抜けます。', final: '研究すると、こうして会社が便利になります。新しい機械も出てきましたね。使ってみましょう。\nこれからは自由に、どんどん会社を大きくしてくださいね！'},
    tutDone: 'ドリルやコンベアを置いて、土を出荷しましょう', tutSkipB: 'スキップ', adReady: '広告を見ると、特典がもらえます', adWatch: '広告を見る', adCancel: 'やめる', adSkip: '最後まで見なかったので、特典はありません', brandUp: (n, p) => `会社レベル${n}！ブランド力が上がりました（売値 +${p}%）`, resOnly: '未取得のみ', resAllB: 'すべて',
    yardNone: 'トラックヤードがありません（工事から置いてください）', labNone: '研究所をたたみました（設置→施設から建て直せます。研究は続きから）',
    hBasic: '基本操作', hDig: '掘る・運ぶ', hMake: '加工と売る', hLevel: 'レベルアップと研究', hItems: '施設・設置物・資源', pleaseT: 'おねがい',
    levelHelp: '強化（下のタブ）：お金で、ドリル・機械・コンベア・トラック・フォークリフトのレベルや、資源の売値を上げます。置いた物をタップしても強化できます。\n研究（研究所）：時間をかけて、深く掘る力（掘削レベル）・高級な機械・地上の施設・会社の力（スキル）を手に入れます。研究員がいると速く進みます。\n機械や道具の多くは、段階が上がると自動で使えるようになります（研究はいりません）。',
    please: 'ご意見・ご感想をお待ちしています（Xやnoteへどうぞ）。いただいた声で、このゲームは育っています。\nこのゲームは無料で遊べます。気に入っていただけたら、応援（寄付）していただけるとうれしいです。開発を続ける力になります。',
    privacy: 'プライバシーポリシー', feedbackX: 'ご意見・ご感想（X）', feedbackNote: 'ご意見・ご感想（note）', kinoLead: 'キノメノのサイトには、ほかのゲームや、ちょっと変わった道具もあります。よかったら、のぞいてみてください。', kinoSite: 'kinomeno.com（ほかのゲーム）',
    yard: 'トラックヤード', elevPut: 'エレベーターを置く', seeBelow: '下の物を見る', truckAddT: 'トラック増車', truckAddN: n => `今 ${n}台（交代で出発。何台でも増やせます）`, truckAddB: '1台増やす', truckAdded: n => `トラックを増車（${n}台）`,
    hFacs: '地上の施設', hTools: '設置物', hMachs: '機械', hRes: '資源・製品（今手に入る物）', labDesc: '研究をする建物です（会社レベル1で建てられます）。研究室を増やすと、同時に研究できます。',
    toolDesc: { dc_flag: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_sign: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_plant: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_bench: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_photo: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_ore: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_cart: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_elight: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_ladder: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_fence: '近くで働く作業員の体力が、少し減りにくくなります（飾り）。', dc_fan: 'まわり2マスで働く作業員の体力が、ほんの少し減りにくくなります（設備）。', drill: '地面を掘るドリル。固い地面だと遅くなる。', fdrill: '普通のドリルより速い。', adrill: 'ぶつかると自分で向きを変えるドリル。', conv: '資源を運びます。なぞって続けて置けます。',
      sort: '選んだ資源だけを横へ出します。', sort2: '選んだ物をA口（左）とB口（右）に振り分けます。他はまっすぐ。', tee: '真ん中で左右に振り分けます。', cross: '2つの流れを交差させます。', tri: 'まっすぐ・左・右に、順番に均等に分けます。', branch: 'まっすぐと横に、順番に均等に分けます（横は左か右を選べます）。', pipe: '湧き口と地上の施設をつなぎます（掘ってあるマスなら何の上にも）。', pipex: '縦と横の管を、つながずに交差させます。', elev: '作業員待望の移動設備。乗っている時は疲れません。（ほかの物の上にも置けます）' },
    rareFound: n => `珍しい物を掘り当てました：${n}！`, museumNew: n => `博物館に新しく展示：${n}`,
    lamp: '照明', lampDesc: 'ほかの物と別の層に置けます（機械やコンベアの上にも）。周り2マスの作業が少し速くなります。', museumCol: (n, m) => `展示 ${n}/${m}種類（2つ目からは売店で1.5倍で売ります）`, elev: 'エレベーター', elevDesc: 'ほかの物と別の層に置けます（コンベアや機械の上にも）。作業員が上り下りする時、とても速くなります。撤去で外せます。',
    pickT: 'どちらを選ぶ？', slotN: n => `セーブ${n}`, slotSub: (y, m, lv) => `${y}年${m}月・Lv${lv}`, slotEmpty: '空き', granted: n => `新しく使えるようになりました：${n}`,
    bossName: lv => `社長（あなた）　Lv${lv}`, bossDesc: '給料0。雇える人数には数えません。会社が大きくなると…少しずつ貫禄が出ます。ボタンで、現場で作業するか事務所にいるかを切りかえます。',
    bossOn: '現場で作業', bossOff: '事務所にいる', bossLock: '会社レベル1で選べます',
    chipRooms: '研究室', chipRes: '研究中', chipStaff: '研究員',
    resLeft: d => `あと ${d}（×1）`, resStop: '研究員なし（ゆっくり進んでいます）',
    
    
    permitBtn: n => `行政の許可待ち（会社レベル${n}）`, permitMsg: n => `この深さの掘削には、行政の許可が要ります（会社レベル${n}）`,
    facEmpty: '地上の施設：研究所で「温泉」「発電所」（段階5）・「製油所」（段階7）を研究すると、ここから建てられます。', beltInf: '無制限', beltN: n => `${n}個`,
    aiFail: c => `失敗：銀行の融資を受けた（${c}）`, aiFailRun: n => `融資を${n}回受けました（失敗）。管理メニュー「AIの失敗記録」に原因があります`,
    aiCause: { noDrill: 'ドリルが無い', drillStop: 'ドリルが全部止まっている', noWorker: '作業員がいない', yard: 'ヤードが山（トラック不足）', dock: '荷おろし場が山（フォークリフト不足）', jam: '地下で資源が詰まっている', noSale: '売上が無い', spend: 'お金の使いすぎ' },
    live10: '+10分', live60: '+60分',
    lt1m: '1分未満', durDHM: (d, h, m) => (d ? `${d}日` : '') + (d || h ? `${h}時間` : '') + `${m}分`,
    playTime: (mo, x1, others) => `ここまで：ゲーム内${mo}か月＝実際に遊ぶと ×1で${x1}（${others}）`,
    aditRule: '材料なし → その深さの資源（出続ける。岩盤の段にだけ・1段に1つ（研究「横穴増強」で2つ）・レベルアップは3回まで）', 
    
    items: { clay: '粘土', copper: '銅', coal: '石炭', quartz: '水晶', silver: '銀', kawara: '瓦', pottery: '陶器', copperBar: '銅の延べ棒', silverBar: '銀の延べ棒', steel: '鋼', ironPlate: '鉄板', copperPlate: '銅板',
      glass: 'ガラス', luxGlass: '高級ガラス', crate: '木箱', silicon: 'シリコン', silicone: 'シリコーン', squeeze: 'スクイーズ', drum: 'ドラム缶', drumHot: 'お湯の缶', drumOil: '石油の缶', paint: '金の塗料', yunohana: '湯の花', bathSalt: '入浴剤', goldRc: '金のラジコン', mansion: '豪邸', ironPot: '鉄鍋', copperPot: '銅鍋', wireMesh: '金網', silverware: '銀食器', steelPart: '鋼の部品', concrete: 'コンクリートブロック', copperWire: '銅線', cable: '電線', goldTile: '金縁タイル', lens: 'レンズ', engine: '機械', switchboard: '配電盤', decoPanel: '装飾パネル', telescope: '望遠鏡', plastic: 'プラスチック', hose: 'ホース', bucket: 'バケツ', rcCar: 'ラジコン', decoGravel: '化粧砂利', rebar: '鉄筋', rcBlock: '鉄筋コンクリート', window: '窓ガラス', house: '家', kintsugi: '金継ぎの器', glasses: 'めがね',
      goldDust: '金粉', tile: 'タイル', glossTile: 'つやタイル', wire: 'ワイヤー', goldleaf: '金箔', decoIron: '高級装飾品（鉄）', decoGold: '高級装飾品（金）',
      ammonite: 'アンモナイト', fossil: '化石', haniwa: '埴輪', rareMin: '稀少鉱物', relic: '古代文明の宝', mummy: 'ミイラ' },
    fac: { museum: '博物館' }, facDesc: { museum: 'フォークリフトが珍しい物を運び込み、展示します（種類ごとに10個まで）。お客さんが来て入場料（1組 1,000×展示の種類）。2つ目からは売店で1.5倍で売れていきます。' },
    mach: { drawer: '伸線機', atelier: '装飾工房', adit: '横穴掘削口', sieve: 'ふるい', roller: '圧延機', caster: '鋳造機', glassF: 'ガラス炉', metalwork: '金属加工機', assembler: '組立機', chem: '化学プラント', boxer: '箱詰め機', hopper: 'ホッパー', valve: 'バルブ', shower: 'シャワー室', post: '監督詰所' }, glyph: { boxer: '箱', hopper: 'ホ', valve: 'バ', shower: 'シ', post: '監', chem: '化', assembler: '組', drawer: '伸', atelier: '飾', adit: '横', sieve: '篩', roller: '圧', caster: '鋳', glassF: '硝', metalwork: '金' },
    adm: { diary: '制作日誌', failLog: 'AIの失敗記録', failNone: 'AIの失敗記録はまだありません（自動プレイで銀行の融資を受けると、ここに原因が残ります）',
      failHead: (r, t) => `自動プレイが銀行の融資を受けた記録（新しい順）\n学んだこと：お金を残す倍率 ×${r}・トラック強化の早さ ×${t}`,
      failRow: (t, st, d, c) => `・プレイ時間${t}（×1で遊んだ時間）・段階${st}・${d}m：${c}` }, facStaff: (n, m) => `作業員 ${n}/${m}人（多いほど速い）`,
    giftMsg: v => `社長、資金が底をつきそうです。\n会長からプレゼントが届きました！\n資金 +${v}（返さなくてよいお金です）`, obs: { goTo: n => `${n}に向かっています`, work: n => `${n}で作業中`, rest: '休憩しています', toRest: '休憩所へ向かっています', vend: '自販機で一休み', shower: 'シャワー室で一休み', idle: '待機中', office: '事務所にいます', bus: 'バスで教習所へ', truck: 'トラックで出荷中', truckWait: 'トラックで出発待ち', fork: 'フォークリフトを運転中', hp: p => `体力 ${p}%`,
      say: { tired: ['疲れてきた', 'ちょっと休みたい', 'ふう…'], far: ['遠い…', 'まだ着かない', 'けっこう歩くな'], lift: ['快適', 'らくちん', 'エレベーター最高'], thirsty: ['のどかわいたな', '何か飲みたい'], move: ['そろそろ行くか', 'どこに行こう', 'あっちのほうがいいか'], walk: ['てくてく'], idle: ['暇だな'], near: ['よう', 'あ、こんにちは'], work: ['どんどんやろう', 'いい調子', 'もうひとがんばり', '集中、集中'], boss: ['今月の売上はどうかな', 'よし、もうひと掘り', '会長に報告しなきゃ', 'みんな、よくやってる', '社長も現場が好き', 'ビル、もっと高くしたい', '次はどれを研究しよう', '腰が…'], any: ['今日もいい天気（地下だけど）', 'お昼なににしよう', 'がんばるぞ', 'ふんふーん', '社長、見てるかな', 'この仕事、けっこう好き', '腰が…', 'よし'] } },
    sndOpt: '音', bgmVol: '曲の音量', seVol: '効果音の音量', songOpt: '曲', songBy: '曲：志村ユリカ', sndT: on => '音：' + (on ? 'オン' : 'オフ'), sndL: '音', sndOnOff: on => on ? 'オン' : 'オフ', sndPanelT: '音', sndPos: '再生位置', sndNow: '再生中', sndPick: '選ぶ', sndTitleNote: 'タイトルでは、いつもメインテーマが流れます', songLocked: n => `研究「${n}」で手に入ります`, sndOpen: '音の窓を開く', admOpen: '管理メニューを開く', musicT: '曲について', musicText: 'このゲームのBGMは、アーティストの志村ユリカさんに提供していただきました。ありがとうございます。', musicQuote: 'メイン曲「4%」は上り勾配の標識が由来。なのにゲームでは下へ掘り進む。このちぐはぐさが気に入っています。\n気が向いたら歌詞入りの変な曲も聴きにきてください。', musicName: '志村ユリカ', musicSns: '志村ユリカさんの曲を聞く', musicList: 'ゲームの曲', sndAsk: '音を出して遊びますか？\n（あとから右上のスイッチや設定で変えられます）', sndYes: '音あり', sndNo: '音なし', sndLoad: '曲を読みこんでいます…', sndSkip: '待たずに始める',   /* v2.89：音（いまは管理モードだけ） */
    jamSold: (n, v) => `コンベアにたまりすぎていた資源 ${n}個を、まとめて売りました（+${v}）`, dayNow: (y, m, d) => `${y}年${m}月${d}日（給料日は月末）`, bossTitle: '社長', bossProfile: 'この会社の創業者', moveJob: '別の仕事へ', moveJobMsg: '別の持ち場を探しに行きます', bossErrand: ['ちょっとでかけてくる', '私用で出かける', '歯医者に行く', 'ちょっとそこまで', '会合に行く', '会計士に相談', '銀行に行く', 'あとはまかせた', '行ってきます', '早退します', '営業に行くよ', '会議に行く', '商工会に顔出す', '飲み会', '接待に行く', 'ああ忙しい'], card: { ex: 'セーブカード（画像）を書き出す', exT: '書き出す', exNote: 'セーブカードは画像のまま、Xなどで共有できます（セーブカードは、作業員の位置など一部の情報を省いています。そのままの状態を残すなら「セーブファイルを保存」）。', imT: '読み込む', imNote: 'セーブカード（画像）でも、セーブファイルでも読み込めます（今のゲームは上書きされます）。', load: '読み込む', game: 'ほりほり工場', sub: 'セーブカード', lv: '会社レベル', date: '年月', money: '資金', deep: 'いちばん深い所', deepV: n => `地下 ${n}マス`, staff: '作業員', staffV: n => `${n}人`, mach: '機械', machV: n => `${n}台`, howto: ['この画像を「設定 → 読み込む」で選ぶと、', '続きから遊べます。'], cut: 'ここから下はセーブデータ（切り取らないでね）', done: 'セーブカードを書き出しました', sellAsk: (n, v) => `このセーブデータは大きいので、カードに入れるには、コンベアの上の資源 ${n}個を売った扱い（+${v}）にします（いまの工場はそのまま）。資源の位置なども残すなら、「セーブファイルを保存」の方が正確です。カードを書き出しますか？`, tooBig: 'この工場はカードに入りきりません。「セーブファイルを保存」を使ってください。', noSupport: 'このブラウザでは、セーブカードを作れません', notCard: 'セーブカードの画像として読めませんでした（切り取られていないか確かめてください）', broken: 'セーブカードの中身がこわれていました（画像が縮められた可能性があります）' }, tapRingOpt: '録画用：タップした所に輪', titleHi: 'ハロー', giftHist: '会長からプレゼント 1000', bossOut: ['出荷してくる', 'ひとっ走り行ってくる', '安全運転で', 'お得意さんに届けてくる', '行ってきます', 'あとはまかせた', '道、混んでないかな', '帰りにお茶でも買うか', '今日も満載だ', '腕が鳴る', '社長自ら配達だ', 'ちょっとそこまで'], coUpBub: 'レベルアップ可能', soonName: '？？？', soonLv: n => `レベル${n}で解放`, bossFindT: '社長の居場所', bossFindB: 'さがす', bossInOff: '社長は事務所にいます', bossInTruck: '社長はトラックで出荷中です', bossInFork: '社長はフォークリフトに乗っています', bossCalled: '社長を事務所の前に呼びました', bossCallT: '事務所の前に呼ぶ（現場に出ます）', bossCallB: '呼ぶ', bossWhat: 'なに？',
    stageUp: (n, names) => `岩盤${n}を突破しました！` + (names.length ? `\n新しく：${names.join('・')}` : ''), stagePop: n => `岩盤${n}突破`, hStage: n => `岩盤${n}を突破`,
    greetT: 'ごあいさつ',
    greet: '「ほりほり工場」で遊んでくれて、ありがとうございます！　作者のキノメノです。\nこれは、地面を掘って、運んで、加工して、売る。そんな小さな工場を、少しずつ大きくしていくゲームです。ドリル1台と小さな事務所から始まります。\n最初は、レンガ作りと、トラック・フォークリフトの強化を目指してみてください。会社レベルを1にすると5mの岩盤を破れて、新しい資源が出てきます。\nまだ育てている途中のゲームです。ゆっくり、深くまで掘っていってもらえたらうれしいです。',
    drillOn: '稼働中（押すと止める）', drillOff: '停止中（押すと動かす）', digUpTo: n => `（岩盤${n}まで掘れる）`,
    needDig: n => `岩盤${n}：ドリルを強化すると破れます（強化の上限は会社レベルで上がります）`,
    help1: ['掘る', 'ドリルは地下に置きます（地上とつながった穴の隣なら、土を上書きして置けます）。置く所をタップして、掘る向きを選んで「設置する」。掘った資源はドリルの後ろに出て、空中の資源は下に落ちます。\n5mに岩盤0、その後は10mごとに硬い岩盤があります。岩盤0は会社レベルを1にすると、Lv1から先は研究所で「掘削レベル」を研究すると破れます。破れない間もドリルは止まらず、資源が半分の速さで出続けます。岩盤を掘り抜くと、新しい研究ができるようになります。5mより上は土しか出ません。ドリルはタップで止めたり動かしたりできます。'],
    sk: { autoHire: ['人事部', '持ち場に対して人が足りない時、自動で雇います（事務所でオン・オフ）。'],
      autoUpg: ['技術部', 'お金にかなり余裕がある時、ときどき強化します。どれを強化するかは気まぐれです（事務所でオン・オフ）。'],
      autoPrice: ['営業部', 'お金に余裕がある時、いちばん安い売値アップを自動で買います（事務所でオン・オフ）。'],
      goldUp: ['金の匂い', '金が出やすくなります（1段ごとに+10%。これから掘る所から）。'], diaUp: ['暗闇の光', 'ダイヤが出やすくなります（1段ごとに+10%。これから掘る所から）。'],
      newTech: ['新技術導入', '加工機械が速くなります（1段ごとに+5%）。'], bored: ['飽き性', '仕事の無い作業員が、早くほかの持ち場へ移ります（8秒 → 5秒 → 3秒 → 2秒）。'],
      sortPlus: ['仕分けコンベア改良', '仕分けコンベアで、選ぶ資源を複数にできます。'],
      sortPlus2: ['仕分けコンベア改良2', '仕分けコンベアで、選んだ資源「のみ」を横に出すか、選んだ資源「以外」を横に出すかを切りかえられます。'],
      drillAuto: ['ドリル自動', '人がいなくても、ドリルがゆっくり掘るようになります（無料・すぐ終わる）。'], secAdv: ['秘書の提案', '右下に秘書が出て、詰まり・溜まった材料・会社レベルなどを提案します（吹き出しをタップで、その場所へ）。'],
      oilScan: ['油田探索', '今の深さから下を調べて、石油の湧く場所を地図に印します。研究するたびに、調べる深さがのびます。'],
      warehouse: ['事務所倉庫', '事務所に倉庫の部屋ができます。社長の私物（？）を置けるようになります。'],
      trip: ['最高の社員旅行', '社員旅行の計画が始まります。必要な材料を事務所倉庫に集めましょう。社長が自分でヤードから運びます。事務所の真下まで地下からコンベアをつないでも運び込めます。'],
      build: ['建造', '事務所を、宇宙へ行ける形に作り直します。'], depart: ['出発', '事務所に「出発」ボタンができます。'],
      slot2: ['セーブスロット増設', 'タイトル画面で、セーブ1とセーブ2を切り替えられるようになります（このブラウザでは、ずっと使えます）。'],
      conne: ['コネ採用', '雇える人数が増えます（1段ごとに+10%・最低+2人。最大200人）。'],
      song_piko: ['ぴこぴこ研究室', '新しい曲「ぴこぴこ研究室」が加わります（音の窓で選べます。曲：志村ユリカ）。'],
      song_honobo: ['ほのぼの', '新しい曲「ほのぼの」が加わります（音の窓で選べます。曲：志村ユリカ）。'],
      song_inaba: ['因幡のごっこ遊び', '新しい曲「因幡のごっこ遊び」が加わります（音の窓で選べます。曲：志村ユリカ）。'],
      song_iseki: ['僕らはいつか遺跡になる', '新しい曲「僕らはいつか遺跡になる」が加わります（音の窓で選べます。曲：志村ユリカ）。'],
      slowLife: ['スローライフ', '再生の速さに×0.5（ゆっくり）が加わります。速さのボタンで、いちばん速い次に出ます。'],
      homeBtn: ['地上に戻るボタン', '画面の上のボタン列に、地上へ一気に戻るボタン（家の絵）が出ます。'], treasure: ['人間国宝見学', '作業員の経験がたまる速さが上がります（1段ごとに+25%）。'], statue: ['社長像', '事務所の前に、自分の銅像を建てたいと言い出した。'], forkLic: ['フォークリフト免許', 'みんなでフォークリフトの免許を取りに行きます。フォークリフトが少し速くなります（+5%）。'], consult: ['コンサルタント契約', 'コンサルタントが、経営に有益なアドバイスをくれます。'], techPlus: ['技術部増員', '技術部が、1か月に6か所まで強化できるようになります（研究前は3か所）。'], aditPlus: ['横穴増強', '横穴掘削口を、岩盤の段ごとに2つまで置けるようになります（研究前は1つ）。'], garden: ['屋上庭園', '事務所の屋上が森に。休憩が少し速くなります。虫も増えます。'],
      vein: ['鉱脈探知', '地面の中の鉱脈が、灰色の粒で見えるようになります（掘り始めると資源の色に）。珍しい物（化石・埴輪など）も出やすくなります（1段ごとに+25%）。'], labRoom: ['研究室の増室', '研究室が1つ増え、同時に研究できる数が増えます（最大4室）。研究所にいる研究員の数だけ、並んで進みます。'], land: ['土地買収', '自分の土地が1列ずつ広がります（左→右→左…の順。研究するごとに高くなる）。'], digLv: ['掘削レベル', '硬い岩盤（10mにLv1、その後は10mごと）を1段ずつ破れるようになります（Lv0は会社レベル1で破れる）。'] },
    deal: { land: ['地上げ', '土地買収のレベルが1つ上がります（土地が1列広がる）。', '地上げ'] },
    dealMax: '上限です',
    help0: ['操作', '画面は指（マウス）でなぞると動きます。画面の端（▲▼◀▶）を押しても動きます。2本指・Ctrl＋ホイール・虫眼鏡のボタンで拡大縮小、地図のボタンで全体を見られます。\n下のタブを押すと引き出しが開き、道具を選べます。ドリル・機械などは1つ置くと選択が外れます。コンベアなどは続けて置けて、左下の「×」かタブを押すと外れます。ドリルは、置く所をタップしてから掘る向きを選んで「設置する」。置いた物をタップすると、向きの変更やレベルアップができます。'],
    help7: ['石油と温泉', '岩盤3より深い所では、掘り抜くと温泉が湧くことがあります（岩盤4より深いと石油も）。湧き口の上には何も置けません。湧き口はパイプライン（マスの辺の上に引く管）でつなぎ、地上の施設の下の角まで届くとタンクにたまります。\n地上には温泉（お客さんが車で来る）・発電所（地熱か石油で売電）・製油所（石油から燃料）を建てられます。地上の施設は作業員がいないととても遅くなります。土地が足りなければ、研究「土地買収」で左右に広げられます。'],
  },
  hira: {
    t3: { sec: { 0: '', 1: 'ドリルを つかおう', 2: 'にもつを はこぼう', 3: 'ひとを やとおう', 4: 'にもつを うろう', 5: 'かいしゃの レベルを あげよう', 6: 'きかいを おいてみよう', 7: 'けんきゅうを しよう' },
      pick: 'どこを ほりますか？', yes: 'ですよね', buy: 'では、ドリルを つかって みましょう。', easy: 'これで どんどん ほれますね', hello: 'ほるぞ！', tired: 'しんどい・・・', buy2: 'ひかっている ところに おいてください。', yesBoss: 'はい', hire3: ['これで らくに なるはずです。きょうりょくして しゅっか しましょう'],
      hire1: ['ひとりだと たいへんですよね'], hire2: 'じむしょで ひとを やとえます',
      sell1: ['まんたんの トラックが にもつを うりに しゅっぱつしました'], sell2: 'もどりを まちましょう', sell3: ['やりました！ なかなかの うりあげですね！'],
      co1: ['では この おかねで かいしゃの レベルを あげましょう', 'たりないようなので、わたしが ポケットマネーで たしてあげます'], co2: 'では この おかねで かいしゃの レベルを あげましょう', co4: ['おいわいに、わたしから おこづかいを あげますね。', 'じゅんちょうです。これで あたらしい きかいが てに はいりました'], gift: 'ひしょから おこづかい', pocket: 'ひしょの ポケットマネー',
      m0: 'さっそく おいて みましょう。', mSort: 'つぎに、つちだけを きかいへ まわす わかれみちを つくります（しわけコンベア）', mKiln: 'まず、きかいを おきます（レンガやき）', mConv: 'さいごに、もどりみちを つくります（コンベア）。レンガは ここから ほんせんに あわさって、ちじょうへ はこばれます',
      kp: ['レンガやきは、つちから レンガを つくります（いしは つかえません）', 'むきは あわせて あります（あとで かえられます）', '「おく」を おしてください'],
      sp: ['「つち」を えらんで ください', 'だす がわ（きかいの ある ほう）も あわせて あります', 'きかいが いっぱいの ときは、つちも そのまま うえへ ながれます', '「おく」を おしてください'],
      soilP: ['ドリルから つちが でました'], stoneP: ['はいいろの しげんは いしです（つちより すこし たかく うれます）'], convP: ['ドリルが ほった ところには、うえへ はこぶ コンベアが じどうで しかれます', 'この たての みちを「ほんせん」と よびます'],
      lock: 'あんないが おわると つかえます（スキップも できます）', n: n => `あんない ${n}/7`, recL: 'つくれるもの', co3: 'かいしゃレベル1に なりました！\nあたらしく つかえるものが ふえました（みたら ✕ で とじてください）', lgStone: 'いしの みち（そのまま うえへ）', lgSoil: 'つちの みち（きかいで レンガに）', goalT: 'かいしゃレベル２に あげよう', goalM: (c, r) => `もくひょう しきん ${c}（あと ${r}）`, goalOk: 'じむしょで あげられます', mWait: 'きかいを おくために、ドリルが もうすこし ほりすすむのを まちましょう（はやおくり ちゅう）', watch: 'しばらく みまもりましょう', m2: 'ちょっと ためして みましょう',
      m3: ['ばっちりです！ つちが きかいを とおると レンガに なって、たかく うれます', 'いしは きかいを とおらず、ほんせんを そのまま うえへ ながれます', 'きかいや コンベアは、タップして レベルアップ できます。レベルで レンガの ねだんも、コンベアの はやさも あがりますよ！', 'それでは、がんばって くださいね！\nつぎは かいしゃ レベル2を めざすと いいですね（あと{need}）'],
      r1: ['あ、すいません', 'だいじな ことを わすれていました', 'この レベルから、けんきゅうが できます'], r2: 'やって みましょう（けんきゅうじょ →「ドリル じどう」）',
      r3: ['けんきゅうが おわりました。', 'これで、ひとが のっていなくても、', 'ドリルが じどうで うごくように なりました！', 'うれしい！', 'べんりな けんきゅうも しせつも たくさん あります。おたのしみに！', 'こんどこそ せつめいは おわりです。', 'それでは！'] },
    licGo: 'きょうしゅうじょに しゅっぱつ！', licAll: 'ぜんいんが フォークリフトの めんきょを とりました', licBack: 'きょうしゅうじょから もどりました',
    truckNo: n => `${n}ごうしゃ`, driverOn: 'うんてんしゅ あり', tsLoad: 'つみこみ ちゅう', tsIdle: 'まち ちゅう', tsGo: d => `はこんでいる（${d}へ）`, tsUnload: d => `おろしている（${d}で）`, tsBack: 'かいしゃへ かえる', tsStandby: 'しゃこで まち', truckDest: ['みなとの ふとう', 'やまだ うんゆ', 'ちゅうおう センター', 'きたの みなと', 'ほりほり そうこ', 'えきまえ いちば'],
    profQ: p => `「${p}」`, vendHit: 'あたった！', followB: 'ついていく', dogName: 'いぬ', dogProf: 'いぬ', dogDig: n => `いぬが ${n}を ほりあてた！`, dogJoin: 'しゃちょう ひとりに なった。いぬが てつだいに きた！', dogBack: 'ひとが きたので、いぬは ちじょうに もどった', dogHelp: 'てつだっている', dogMood: ['おなかが すいている', 'なにかを なめている', 'げんき', 'ふてくされている', 'きげんが わるい', 'たのしい', 'むしを おいかけている', 'ふくろで あそんでいる', 'ありあまっている', 'うれしそう', 'しゅうちゅう している', 'ねむそう', 'なにかを じっと みている', 'においを かいでいる', 'しっぽを おいかけたい', 'ほめてほしい', 'ちょっと さびしい', 'あくびを している', 'みみだけ こっちを むいている', 'どこかに いきたい', 'そわそわ している'], dogDo: { walk: 'さんぽちゅう', run: 'はしっている', sit: 'おすわり', tail: 'しっぽを ふっている', shake: 'ぶるぶる している', jump: 'くるっと まわった', yay: 'よろこんでいる', fork: 'フォークリフトの うえ', roof: 'じむしょの おくじょう' }, wkKv: { prof: 'プロフィール', st: 'ようす', hp: 'たいりょく' }, followOn: 'ついていきます（がめんを なぞると おわり）', followTag: 'かんさつちゅう', obsMove: 'いどう', followIn: n => `かんさつちゅう：${n}の なか`, followUp: 'かんさつちゅう：ちじょうに つきました', workerName: 'さぎょういん', workerInfo: n => `たいりょく ${n}%`, statueDesc: 'しゃちょうぞう：かいしゃの かお。きんいろに ひかっている。……うつくしい', bossPoke1: ['なんか ふとったかも', 'うーん', 'ん？', 'おつかれ'], bossPoke2: 'れんだが すき？', bossPoke3: 'いたい いたい', facOpenOn: 'えいぎょう ちゅう', facOpenWait: 'じゅんび ちゅう（まんたんで かいてん）',
    wellMix: 'べつの えきたいの パイプと つながっているので、ながれていません（この わきぐちは、べつの パイプで しせつへ）',
    toolDesc: { dc_flag: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_sign: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_plant: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_bench: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_photo: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_ore: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_cart: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_elight: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_ladder: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_fence: 'ちかくで はたらく さぎょういんの たいりょくが、すこし へりにくく なります（かざり）。', dc_fan: 'まわり 2マスで はたらく さぎょういんの たいりょくが、ほんの すこし へりにくく なります（せつび）。', drill: 'じめんを ほる ドリル。かたい じめんだと おそく なる。', fdrill: 'ふつうの ドリルより はやい。', adrill: 'ぶつかると じぶんで むきを かえる ドリル。', conv: 'しげんを はこびます。なぞって つづけて おけます。',
      sort: 'えらんだ しげんだけを よこへ だします。', sort2: 'えらんだ ものを Aぐち（ひだり）と Bぐち（みぎ）に ふりわけます。ほかは まっすぐ。', tee: 'まんなかで ひだりと みぎに ふりわけます。', cross: '2つの ながれを こうさ させます。', tri: 'まっすぐ・ひだり・みぎに、じゅんばんに おなじだけ わけます。', branch: 'まっすぐと よこに、じゅんばんに おなじだけ わけます（よこは ひだりか みぎを えらべます）。', pipe: 'わきぐちと ちじょうの しせつを つなぎます（ほってある マスなら なんの うえにも）。', pipex: 'たてと よこの くだを、つながずに こうさ させます。', elev: 'さぎょういん まちにまった いどうの せつび。のっている ときは つかれません。（ほかの ものの うえにも おけます）' },
    labDesc: 'けんきゅうを する たてもの です（かいしゃ レベル1で たてられます）。けんきゅうしつを ふやすと、いっしょに けんきゅう できます。',
    museumCol: (n, m) => `てんじ ${n}/${m}しゅるい（2つめからは ばいてんで 1.5ばいで うります）`,
    permitBtn: n => `やくしょの きょか まち（かいしゃ レベル${n}）`, permitMsg: n => `この ふかさを ほるには、やくしょの きょかが いります（かいしゃ レベル${n}）`,
    facEmpty: 'ちじょうの しせつ：けんきゅうじょで「おんせん」「はつでんしょ」（だんかい5）・「せいゆじょ」（だんかい7）を けんきゅう すると、ここから たてられます。',
    durDHM: (d, h, m) => (d ? `${d}にち` : '') + (d || h ? `${h}じかん` : '') + `${m}ふん`,
    officeLv: 'かいしゃ', coMaxTag: 'さいだい', machHint: { sieve: 'ふるいは、つち 6こから てつを、じゃり（クラッシャーで いしを くだいた もの）5こから どうを ひろいます', smelter: 'ようこうろは、てつや どうを 2こで のべぼうに します。ふるいで ひろった てつを まわすと、たかく うれます' }, coNextUnl: t => `つぎの レベルで：${t}`, coMaxNote: 'あたらしく つかえる ものは、もう ありません（あげると ていいん などは ふえます）', hOffice: n => `かいしゃを レベル${n}に`, needLab: 'けんきゅうじょが ひつよう です（かいしゃ レベル1で たてられます）',
    forkMax: (n, m) => `${n}/${m}だい（かいしゃの レベルで ふえる）`, forkFull: 'これいじょう おけません（かいしゃの レベルで ふえる）',
    landBought: 'とちを かった（1れつ ひろがった）', landHint: 'よその とち です。けんきゅう「とちを かう」で ひろげられます',
    companyLv: 'かいしゃ レベル', placeDo: 'おく', pendNote: 'ほる むきを えらんで「おく」', pendNote2: 'むき（しわけは えらぶ もの・だす ほうも）を えらんで「おく」',
    drillStop: n => `ドリル${n}が とまっています`, drillNoConv: n => `ドリル${n}：コンベアの おかねが たりなくて とまっています`, convFixed: n => `とぎれていた コンベアを ${n}マス つなぎなおしました`, monthNet: 'こんげつ', avgHud: v => `へいきん（24かげつ）　${v}/つき`,
    matSoil: 'つちの マス：つちが でる', matStone: 'いしの マス：いしが おおく でる（すこし かたい）', matRock: 'がんばん',
    catalog: 'カタログ', catNote: 'いま つくれる・うれる ものの いちらん（ねだんは いまの ねだん）。', 
    priceSec: 'ねだん アップ', priceName: n => `${n}の ねだん`, priceSpec: (m, list) => `ねだん ×${m}` + (list ? `（${list}にも かかる）` : ''),
    priceNote: 'うった ことの ある ものだけ でます。つくった ものも、おなじように ねだんが あがります。', yardHas: 'おきばの なかみ',
    close: 'とじる',
    items: { clay: 'ねんど', copper: 'どう', coal: 'せきたん', quartz: 'すいしょう', silver: 'ぎん', kawara: 'かわら', pottery: 'とうき', copperBar: 'どうの のべぼう', silverBar: 'ぎんの のべぼう', steel: 'はがね', ironPlate: 'てっぱん', copperPlate: 'どうばん',
      glass: 'ガラス', luxGlass: 'こうきゅう ガラス', crate: 'きばこ', silicon: 'シリコン', silicone: 'シリコーン', squeeze: 'スクイーズ', drum: 'ドラムかん', drumHot: 'おゆの かん', drumOil: 'せきゆの かん', paint: 'きんの とりょう', yunohana: 'ゆのはな', bathSalt: 'にゅうよくざい', goldRc: 'きんの ラジコン', mansion: 'ごうてい', ironPot: 'てつの なべ', copperPot: 'どうの なべ', wireMesh: 'かなあみ', silverware: 'ぎんの しょっき', steelPart: 'はがねの ぶひん', concrete: 'コンクリート', copperWire: 'どうせん', cable: 'でんせん', goldTile: 'きんぶち タイル', lens: 'レンズ', engine: 'きかい', switchboard: 'はいでんばん', decoPanel: 'かざり パネル', telescope: 'ぼうえんきょう', plastic: 'プラスチック', hose: 'ホース', bucket: 'バケツ', rcCar: 'ラジコン', decoGravel: 'きれいな じゃり', rebar: 'てっきん', rcBlock: 'てっきん コンクリート', window: 'まどガラス', house: 'いえ', kintsugi: 'きんつぎの うつわ', glasses: 'めがね',
      goldDust: 'きんぷん', tile: 'タイル', glossTile: 'つやつや タイル', wire: 'ワイヤー', goldleaf: 'きんぱく', decoIron: 'こうきゅう かざり（てつ）', decoGold: 'こうきゅう かざり（きん）',
      ammonite: 'アンモナイト', fossil: 'かせき', haniwa: 'はにわ', rareMin: 'めずらしい こうせき', relic: 'こだいの たから', mummy: 'ミイラ' },
    fac: { museum: 'はくぶつかん' }, facDesc: { museum: 'めずらしい ものを かざります。おきゃくさんが きて にゅうじょうりょう（1くみ 1,000×かざった しゅるい）。' },
    mach: { drawer: 'ひきのばし き', atelier: 'かざり こうぼう', adit: 'よこあな', sieve: 'ふるい', roller: 'のばし き', caster: 'いもの き', glassF: 'ガラス ろ', metalwork: 'きんぞく かこう き', assembler: 'くみたて き', chem: 'かがく こうじょう', boxer: 'はこづめき', hopper: 'ホッパー', valve: 'バルブ', shower: 'シャワーしつ', post: 'かんとく つめしょ' }, glyph: { boxer: 'は', hopper: 'ほ', valve: 'ば', shower: 'し', post: 'か', chem: 'か', assembler: 'く', drawer: '伸', atelier: '飾', adit: '横', sieve: 'ふ', roller: 'の', caster: 'い', glassF: 'が', metalwork: 'き' }, facStaff: (n, m) => `さぎょういん ${n}/${m}にん（おおいほど はやい）`,
    adm: { diary: 'せいさく にっし', liveOn: 'じどう プレイ（みる）', liveOff: 'じどう プレイ（みる）おわり', liveOnMsg: 'じどう プレイちゅう', liveTag: 'じどう プレイちゅう' },
    giftMsg: v => `しゃちょう、おかねが なくなりそうです。\nかいちょうから プレゼントが とどきました！\nおかね +${v}（かえさなくて いい おかねです）`, obs: { goTo: n => `${n}に むかっています`, work: n => `${n}で さぎょう ちゅう`, rest: 'きゅうけい しています', toRest: 'きゅうけいしょへ むかっています', vend: 'じはんきで ひとやすみ', shower: 'シャワーしつで ひとやすみ', idle: 'たいき ちゅう', office: 'じむしょに います', bus: 'バスで きょうしゅうじょへ', truck: 'トラックで しゅっか ちゅう', truckWait: 'トラックで しゅっぱつ まち', fork: 'フォークリフトを うんてん ちゅう', hp: p => `たいりょく ${p}%`,
      say: { tired: ['つかれてきた', 'ちょっと やすみたい', 'ふう…'], far: ['とおい…', 'まだ つかない', 'けっこう あるくな'], lift: ['かいてき', 'らくちん', 'エレベーター さいこう'], thirsty: ['のど かわいたな', 'なにか のみたい'], move: ['そろそろ いくか', 'どこに いこう', 'あっちの ほうが いいか'], walk: ['てくてく'], idle: ['ひまだな'], near: ['よう', 'あ、こんにちは'], work: ['どんどん やろう', 'いい ちょうし', 'もう ひとがんばり', 'しゅうちゅう、しゅうちゅう'], boss: ['こんげつの うりあげは どうかな', 'よし、もうひとほり', 'かいちょうに ほうこく しなきゃ', 'みんな、よく やってる', 'しゃちょうも げんばが すき', 'ビル、もっと たかく したい', 'つぎは どれを けんきゅう しよう', 'こしが…'], any: ['きょうも いい てんき（ちかだけど）', 'おひる なに にしよう', 'がんばるぞ', 'ふんふーん', 'しゃちょう、みてるかな', 'この しごと、けっこう すき', 'こしが…', 'よし'] } },
    sndOpt: 'おと', bgmVol: 'きょくの おおきさ', seVol: 'こうかおんの おおきさ', songOpt: 'きょく', songBy: 'きょく：しむら ゆりか', sndT: on => 'おと：' + (on ? 'オン' : 'オフ'), sndL: 'おと', sndOnOff: on => on ? 'オン' : 'オフ', sndPanelT: 'おと', sndPos: 'いまの ところ', sndNow: 'ながれている', sndPick: 'えらぶ', sndTitleNote: 'タイトルでは、いつも メインテーマが ながれます', songLocked: n => `けんきゅう「${n}」で てに はいります`, sndOpen: 'おとの まどを ひらく', admOpen: 'かんり メニューを ひらく', musicT: 'きょくに ついて', musicText: 'この ゲームの BGMは、アーティストの しむら ゆりかさんに ていきょう して いただきました。ありがとう ございます。', musicQuote: 'メインきょく「4%」は、のぼりざかの ひょうしきが ゆらい。なのに ゲームでは したへ ほりすすむ。この ちぐはぐさが きに いっています。\nきが むいたら、かしいりの へんな きょくも ききに きてください。', musicName: 'しむら ゆりか', musicSns: 'しむら ゆりかさんの きょくを きく', musicList: 'ゲームの きょく', sndAsk: 'おとを だして あそびますか？\n（あとから みぎうえの スイッチや せっていで かえられます）', sndYes: 'おと あり', sndNo: 'おと なし', sndLoad: 'きょくを よみこんでいます…', sndSkip: 'またずに はじめる',
    jamSold: (n, v) => `コンベアに たまりすぎていた しげん ${n}こを、まとめて うりました（+${v}）`, dayNow: (y, m, d) => `${y}ねん ${m}がつ ${d}にち（きゅうりょうびは つきの おわり）`, bossTitle: 'しゃちょう', bossProfile: 'この かいしゃを つくった ひと', moveJob: 'べつの しごとへ', moveJobMsg: 'べつの もちばを さがしに いきます', bossErrand: ['ちょっと でかけてくる', 'しようで でかける', 'はいしゃに いく', 'ちょっと そこまで', 'かいごうに いく', 'かいけいしに そうだん', 'ぎんこうに いく', 'あとは まかせた', 'いってきます', 'そうたい します', 'えいぎょうに いくよ', 'かいぎに いく', 'しょうこうかいに かおだす', 'のみかい', 'せったいに いく', 'ああ いそがしい'], card: { ex: 'セーブカード（がぞう）を かきだす', exT: 'かきだす', exNote: 'セーブカードは がぞうの まま、Xなどで みせあえます（セーブカードは、さぎょういんの いちなど いちぶを はぶいています。そのままを のこすなら「セーブファイルを ほぞん」）。', imT: 'よみこむ', imNote: 'セーブカード（がぞう）でも、セーブファイルでも よみこめます（いまの ゲームは うわがき されます）。', load: 'よみこむ', game: 'ほりほり工場', sub: 'セーブカード', lv: 'かいしゃ レベル', date: 'ねん・つき', money: 'おかね', deep: 'いちばん ふかい ところ', deepV: n => `ちか ${n}マス`, staff: 'さぎょういん', staffV: n => `${n}にん`, mach: 'きかい', machV: n => `${n}だい`, howto: ['この がぞうを「せってい → よみこむ」で えらぶと、', 'つづきから あそべます。'], cut: 'ここから したは セーブデータ（きりとらないでね）', done: 'セーブカードを かきだしました', sellAsk: (n, v) => `こうじょうが おおきいので、カードに いれるには、コンベアの うえの しげん ${n}こを うった ことに（+${v}）します（いまの こうじょうは そのまま）。しげんの いちまで のこしたい ときは「セーブファイルを ほぞん」の ほうが せいかくです。カードを かきだしますか？`, tooBig: 'この こうじょうは カードに はいりきりません。「セーブファイルを ほぞん」を つかってね。', noSupport: 'この ブラウザでは、セーブカードを つくれません', notCard: 'セーブカードの がぞうとして よめませんでした（きりとられて いないか たしかめてね）', broken: 'セーブカードの なかみが こわれていました（がぞうが ちぢめられたかも）' }, tapRingOpt: 'ろくがよう：タップした ところに わ', titleHi: 'ハロー', giftHist: 'かいちょうから プレゼント 1000', bossOut: ['しゅっか してくる', 'ひとっぱしり いってくる', 'あんぜん うんてんで', 'おとくいさんに とどけてくる', 'いってきます', 'あとは まかせた', 'みち、こんでないかな', 'かえりに おちゃでも かうか', 'きょうも まんさいだ', 'うでが なる', 'しゃちょう みずから はいたつだ', 'ちょっと そこまで'], coUpBub: 'レベルアップ できるよ', soonName: '？？？', soonLv: n => `レベル${n}で つかえる`, bossFindT: 'しゃちょうの いばしょ', bossFindB: 'さがす', bossInOff: 'しゃちょうは じむしょに います', bossInTruck: 'しゃちょうは トラックで しゅっか ちゅうです', bossInFork: 'しゃちょうは フォークリフトに のっています', bossCalled: 'しゃちょうを じむしょの まえに よびました', bossCallT: 'じむしょの まえに よぶ（げんばに でます）', bossCallB: 'よぶ', bossWhat: 'なに？',
    stageUp: (n, names) => `がんばん${n}を とっぱ しました！` + (names.length ? `\nあたらしく：${names.join('・')}` : ''), stagePop: n => `がんばん${n} とっぱ`, hStage: n => `がんばん${n}を とっぱ`,
    greetT: 'ごあいさつ',
    greet: '「ほりほりこうじょう」で あそんでくれて、ありがとう ございます！　つくった キノメノです。\nじめんを ほって、はこんで、つくって、うる。ちいさな こうじょうを すこしずつ おおきく していく ゲームです。\nさいしょは、レンガづくりと、トラック・フォークリフトを つよく することを めざしてみてね。かいしゃ レベルを 2に すると 5mの がんばんを われて、あたらしい しげんが でてきます。\nまだ そだてている とちゅうの ゲームです。ゆっくり、ふかくまで ほってみてください。',
    drillOn: 'うごいている（おすと とめる）', drillOff: 'とまっている（おすと うごかす）', digUpTo: n => `（がんばん${n}まで ほれる）`,
    needDig: n => `がんばん${n}：ドリルを つよく すると われます（つよく できる さいだいは、かいしゃ レベルで あがります）`,
    aditRule: 'ざいりょう なし → その ふかさの もの（でつづける。がんばんの だんに 1つ。けんきゅうで 2つ）', 
    help1: ['ほる', 'ドリルは おく ところを タップして、ほる むきを えらんで「おく」。ほった ものは ドリルの うしろに でます。\n5mに がんばん0、そのあとは 10mごとに かたい がんばんが あります。けんきゅうじょで「あなほり レベル」を けんきゅう しないと、とても ゆっくり です。5mより うえは つちしか でません。'],
    deal: { land: ['じあげ', '「とちを かう」の レベルが 1つ あがります。', 'じあげ'] },
    dealMax: 'もう いっぱい',
    sk: { land: ['とちを かう', 'じぶんの とちが 1れつずつ ひろがります（ひだり→みぎ→ひだり…の じゅん。けんきゅう するたびに たかく なる）。'], digLv: ['あなほり レベル', 'かたい がんばん（5mに Lv0、そのあとは 10mごと）を 1だんずつ ふつうに ほれるように なります。'],
      labRoom: ['けんきゅうしつを ふやす', 'けんきゅうしつが 1つ ふえて、いっしょに けんきゅう できる かずが ふえます（さいだい 4しつ）。'],
      vein: ['こうみゃく たんち', 'じめんの なかの こうみゃくが、はいいろの つぶで みえるように なります。めずらしい もの（かせき・はにわ など）も でやすく なります。'],
      autoHire: ['じんじぶ', 'ひとが たりない とき、じどうで やといます（じむしょで オン・オフ）。'],
      autoUpg: ['ぎじゅつぶ', 'おかねが たくさん ある とき、ときどき つよく します。どれを つよく するかは きまぐれ（じむしょで オン・オフ）。'],
      autoPrice: ['えいぎょうぶ', 'おかねに よゆうが ある とき、いちばん やすい ねだん アップを じどうで かいます（じむしょで オン・オフ）。'],
      goldUp: ['きんの におい', 'きんが でやすく なります。'], diaUp: ['くらやみの ひかり', 'ダイヤが でやすく なります。'],
      newTech: ['あたらしい ぎじゅつ', 'きかいが はやく なります。'], bored: ['あきっぽい', 'しごとの ない ひとが、はやく ほかの ばしょへ うつります。'],
      sortPlus: ['しわけコンベア かいりょう', 'しわけコンベアで、えらぶ しげんを いくつも えらべます。'],
      sortPlus2: ['しわけコンベア かいりょう2', 'えらんだ もの「だけ」か、えらんだ もの「いがい」を よこに だすか えらべます。'],
      drillAuto: ['ドリル じどう', 'ひとが いなくても、ドリルが ゆっくり ほるように なるよ（ただ・すぐ おわる）。'], secAdv: ['ひしょの ていあん', 'みぎしたに ひしょが でて、つまり・たまった ざいりょう・かいしゃ レベルなどを おしえて くれます。'],
      oilScan: ['せきゆ さがし', 'いまの ふかさから したを しらべて、せきゆの でる ばしょを ちずに しるしします。'],
      warehouse: ['じむしょ そうこ', 'じむしょに そうこの へやが できます。しゃちょうの もちもの（？）を おけます。'],
      trip: ['さいこうの しゃいん りょこう', 'しゃいん りょこうの けいかくが はじまります。ひつような ざいりょうを じむしょ そうこに あつめましょう。しゃちょうが じぶんで はこびます。じむしょの ましたまで コンベアを つないでも はこべます。'],
      build: ['ロケットづくり', 'じむしょを、うちゅうへ いける かたちに つくりなおします。'], depart: ['しゅっぱつ', 'じむしょに「しゅっぱつ」ボタンが できます。'],
      slot2: ['セーブ ふやし', 'タイトルで、セーブ1と セーブ2を きりかえられるように なるよ（この ブラウザでは ずっと つかえる）。'],
      conne: ['コネ さいよう', 'やとえる にんずうが ふえます（さいだい 200にん）。'],
      song_piko: ['ぴこぴこ けんきゅうしつ', 'あたらしい きょく「ぴこぴこ けんきゅうしつ」が ふえるよ（おとの まどで えらべます。きょく：しむら ゆりか）。'],
      song_honobo: ['ほのぼの', 'あたらしい きょく「ほのぼの」が ふえるよ（おとの まどで えらべます。きょく：しむら ゆりか）。'],
      song_inaba: ['いなばの ごっこあそび', 'あたらしい きょく「いなばの ごっこあそび」が ふえるよ（おとの まどで えらべます。きょく：しむら ゆりか）。'],
      song_iseki: ['ぼくらは いつか いせきに なる', 'あたらしい きょく「ぼくらは いつか いせきに なる」が ふえるよ（おとの まどで えらべます。きょく：しむら ゆりか）。'],
      slowLife: ['スローライフ', 'さいせいの はやさに ×0.5（ゆっくり）が ふえるよ。'],
      homeBtn: ['ちじょうに もどる ボタン', 'がめんの うえに、ちじょうへ いっきに もどる ボタン（いえの え）が でます。'], treasure: ['にんげん こくほう けんがく', 'さぎょういんの けいけんが はやく たまります。'], forkLic: ['フォークリフト めんきょ', 'みんなで フォークリフトの めんきょを とりに いきます。フォークリフトが すこし はやく なります。'], consult: ['コンサルタント けいやく', 'コンサルタントが、けいえいに やくだつ アドバイスを くれます。'], statue: ['しゃちょうぞう', 'じむしょの まえに、しゃちょうの どうぞうが たちます。'],
      techPlus: ['ぎじゅつぶ ぞういん', 'ぎじゅつぶが、1かげつに 6かしょまで きょうか できるように なります（まえは 3かしょ）。'], aditPlus: ['よこあな ぞうきょう', 'よこあなの くちを、がんばんの だんごとに 2つまで おけるように なります（まえは 1つ）。'], garden: ['おくじょう ていえん', 'じむしょの おくじょうが もりに。きゅうけいが すこし はやく なります。'],
      truck2: ['トラック ぞうしゃ', 'トラックが 1だい ふえます。'] },
    bossName: lv => `しゃちょう（あなた）　Lv${lv}`, bossDesc: 'きゅうりょう 0。やとえる にんずうには かぞえません。かいしゃが おおきく なると…すこしずつ からだが おおきく なります。ボタンで、げんばで はたらくか じむしょに いるかを きりかえます。',
    bossOn: 'げんばで さぎょう', bossOff: 'じむしょに いる', bossLock: 'かいしゃ レベル1で えらべます',
    resOnly: 'まだの ものだけ', resAllB: 'ぜんぶ', resLeft: d => `あと ${d}（×1）`, resStop: 'けんきゅういん なし（ゆっくり すすみます）', lt1m: '1ぷん みまん',
    chipRooms: 'けんきゅうしつ', chipRes: 'けんきゅうちゅう', chipStaff: 'けんきゅういん',
    tutHello: 'ほるぞ！', tutTired: 'つらすぎる…', tutGanbaru: 'がんばるぞ！', tutPick: 'どこを ほりますか？（ひかっている マスを タップ）',
    tutYes: '・・・ですよね',
    tut2: { kiln: 'きかいを おいて みましょう。つちを やくと レンガに なって、たかく うれます。\nまず、つちだけを よこへ だす「しわけコンベア」を おきます。ひかって いる ところを じゅんばんに おしてね。', hire: 'しゃちょう ひとりで、ほって・はこんで・うりに だすのは たいへんですね。\nひとを やとうと、てわけして はたらきます。じむしょを タップして「やとう」', drillDir: 'ドリルを タップすると、ほる むきを かえられます。\nよこにも ほれます。', lvup: 'ちじょうに しげんが たまって きました。\nフォークリフトを タップして つよく しましょう。', office: 'おかねが たまったら、じむしょで かいしゃ レベルを あげましょう。\nやとえる にんずうや、つよく できる さいだいが ふえます。', lab: 'けんきゅうしょを たてましょう（「おく」→しせつ→けんきゅうしょ）。\nけんきゅう すると、あたらしい きかいが つかえます。' , kiln2: 'つぎは、しわけコンベアの よこに「レンガやき」を おきます。ひかって いる ところを おしてね。', kilnDone: 'これで レンガが つくれるよ。\nかいしゃ レベルを あげると、あたらしい きかいも つかえるように なるよ。', resAuto: 'けんきゅうじょが できたよ。けんきゅう「ドリル じどう」を えらんで みよう。\nただで、すぐ おわるよ。ひとが いなくても、ドリルが うごくように なるよ。', bedrock: 'ドリルが がんばんに あたったよ。がんばんは とても かたい いしの そうだよ。\nドリルを タップして レベルを あげると、はやく ほれるよ。', final: 'けんきゅう すると、こうやって かいしゃが べんりに なるよ。あたらしい きかいも でてきたね。つかって みよう。\nこれからは じゆうに、どんどん かいしゃを おおきく してね！'}, tutBuy: 'ドリルを かって みましょう！\n（「おく」→ドリル）', tutEasy: 'これで らくに なりましたね。', tutDone: 'ドリルや コンベアを おいて、つちを うりに だしましょう', tutSkipB: 'スキップ',
    hBasic: 'きほんの そうさ', hDig: 'ほる・はこぶ', hMake: 'つくって うる', hLevel: 'レベルアップと けんきゅう', hItems: 'しせつ・おくもの・しげん', pleaseT: 'おねがい',
    hFacs: 'ちじょうの しせつ', hTools: 'おくもの', hMachs: 'きかい', hRes: 'しげん・せいひん（いま てに はいる もの）',
    please: 'ごいけん・ごかんそうを おまちして います（X や note へ どうぞ）。\nこの ゲームは むりょうで あそべます。きに いって もらえたら、おうえん して もらえると うれしいです。',
    lamp: 'しょうめい', lampDesc: 'ほかの ものと べつの そうに おけます。まわり 2マスの さぎょうが すこし はやく なります。',
    elev: 'エレベーター', elevPut: 'エレベーターを おく', seeBelow: 'したの ものを みる', pickT: 'どっちを えらぶ？', slotN: n => `セーブ${n}`, slotSub: (y, m, lv) => `${y}ねん${m}がつ・Lv${lv}`, slotEmpty: 'あき',
    elevDesc: 'ほかの ものと べつの そうに おけます。さぎょういんが のぼりおり する とき、とても はやく なります。',
    truckAddT: 'トラック ぞうしゃ', truckAddN: n => `いま ${n}だい（なんだいでも ふやせます）`, truckAddB: '1だい ふやす', truckAdded: n => `トラックを ぞうしゃ（${n}だい）`,
    granted: n => `あたらしく つかえる ように なりました：${n}`, brandUp: (n, p) => `かいしゃ レベル${n}！かいしゃの にんきが あがった（ねだん +${p}%）`,
    rareFound: n => `めずらしい ものを ほりあてた：${n}！`, museumNew: n => `はくぶつかんに あたらしく てんじ：${n}`,
    yard: 'トラックヤード', yardNone: 'トラックヤードが ありません（こうじ から おいてね）', labNone: 'けんきゅうじょを たたみました（おく→しせつ から たてなおせます）',
    beltCapT: '1マスに のる かず', beltInf: 'むせいげん', beltN: n => `${n}こ`, valueUp: 'つくった ものの ねだん', 
    playTime: (mo, x1, others) => `ここまで：ゲームで ${mo}かげつ＝×1で ${x1}（${others}）`,
    privacy: 'プライバシーポリシー', feedbackX: 'ごいけん（X）', feedbackNote: 'ごいけん（note）', kinoLead: 'キノメノの サイトには、ほかの ゲームや、ちょっと かわった どうぐも あります。よかったら、のぞいて みてね。', kinoSite: 'kinomeno.com（ほかの ゲーム）',
    help0: ['そうさ', 'がめんは ゆびで なぞると うごきます。がめんの はし（▲▼◀▶）を おしても うごきます。ちずの ボタンで ぜんたいを みられます。\nしたの タブを おすと ひきだしが ひらいて、どうぐを えらべます。ドリルや きかいは 1つ おくと えらぶのが おわります。コンベアは つづけて おけて、ひだりしたの「×」か タブを おすと おわります。ドリルは、おく ところを タップしてから ほる むきを えらんで「おく」。'],
    help7: ['せきゆと おんせん', 'がんばん3より ふかい ところでは、ほりぬくと おんせんが わくことが あります（がんばん4より ふかいと せきゆも）。わきぐちの うえには なにも おけません。わきぐちの かどから パイプ（ますの へりに ひく くだ）を、つかう しせつの したの かどまで つなぐと、しせつに ながれます。パイプは ほってある ますの へりなら、コンベアや きかいと かさねて おけます。1ぽんの くだには、おゆか せきゆの どちらかだけ。\nちじょうには おんせん・はつでんしょ・せいゆじょを たてられます。とちが たりなければ、けんきゅう「とちを かう」で ひろげられます。'],
  },
  en: {
    t3: { sec: { 0: '', 1: 'Use a drill', 2: 'Carry the load', 3: 'Hire help', 4: 'Sell the load', 5: 'Raise the company level', 6: 'Place a machine', 7: 'Do research' },
      pick: 'Where should we dig?', yes: 'Right?', buy: "Now, let's try using a drill.", easy: 'Now we can dig and dig', hello: "Let's dig!", tired: 'Exhausting...', buy2: 'Place it on a glowing spot.', yesBoss: 'Yes', hire3: ['That should make things easier. Work together to ship'],
      hire1: ['Doing it alone is hard, right?'], hire2: 'You can hire people at the office',
      sell1: ['A full truck has left to sell the load'], sell2: "Let's wait for it to come back", sell3: ['We did it! Nice sales!'],
      co1: ["Let's use this money to raise the company level", "Looks like it's not enough, so I'll chip in from my own pocket"], co2: "Let's use this money to raise the company level", co4: ["To celebrate, here's a little allowance from me.", 'Going well. You have a new machine now'], gift: 'Allowance from the secretary', pocket: "Secretary's pocket money",
      m0: "Let's place it right away.", mSort: 'Next, make a fork that sends only dirt to the machine (Sorting conveyor)', mKiln: 'First, place the machine (Brick kiln)', mConv: 'Last, make the way back (Conveyor). Bricks join the main line here and go up to the surface',
      kp: ['The brick kiln turns dirt into bricks (it cannot use stone)', 'The direction is already set (you can change it later)', 'Press "Place"'],
      sp: ['Pick "Dirt"', 'The output side (toward the machine) is already set too', 'When the machine is full, dirt just keeps going up', 'Press "Place"'],
      soilP: ['Dirt came out of the drill'], stoneP: ['The gray resource is stone (it sells for a bit more than dirt)'], convP: ['Where the drill digs, a conveyor going up is laid automatically', 'We call this vertical path the "main line"'],
      lock: 'Available after the guide (you can also Skip)', n: n => `Guide ${n}/7`, recL: 'Makes', co3: 'Company Lv1 reached!\nNew things are unlocked (close with ✕ when done)', lgStone: 'Stone route (straight up)', lgSoil: 'Dirt route (into bricks)', goalT: 'Raise the company to Lv2', goalM: (c, r) => `Goal: ${c} (${r} to go)`, goalOk: 'You can raise it at the office', mWait: 'To make room for the machine, let the drill dig a little deeper (fast-forwarding)', watch: "Let's watch for a while", m2: "Let's give it a try",
      m3: ['Perfect! Dirt that goes through the machine becomes bricks, which sell for more', 'Stone skips the machine and goes straight up the main line', 'Tap machines and conveyors to level them up. Bricks sell for more and conveyors get faster!', 'Good luck!\nNext, aim for company level 2 ({need} to go)'],
      r1: ['Oh, sorry', 'I forgot something important', 'From this level, you can do research'], r2: 'Give it a try (Lab > "Drill auto")',
      r3: ['Research complete.', 'Now, even with nobody on board,', 'drills run on their own!', 'Nice!', 'There are lots of handy research items and facilities. Look forward to them!', 'Now the guide really is over.', 'Good luck!'] },
    licGo: 'Off to driving school!', licAll: 'Everyone now has a forklift license', licBack: 'Back from driving school',
    truckNo: n => `Truck ${n}`, driverOn: 'Driver aboard', tsLoad: 'Loading', tsIdle: 'Waiting', tsGo: d => `On the road (to ${d})`, tsUnload: d => `Unloading (at ${d})`, tsBack: 'Coming back', tsStandby: 'In the garage', truckDest: ['Harbor Pier', 'Yamada Freight', 'Central Depot', 'North Port', 'Horihori Warehouse', 'Station Market'],
    profQ: p => `"${p}"`, vendHit: 'A winner!', followB: 'Follow', dogName: 'Dog', dogProf: 'Dog', dogDig: n => `The dog dug up: ${n}!`, dogJoin: 'Only the boss is left. The dog has come to help!', dogBack: 'Someone was hired, so the dog went back up to the surface', dogHelp: 'Helping out', dogMood: ['Hungry', 'Licking something', 'Full of beans', 'Sulking', 'In a bad mood', 'Having fun', 'Chasing a bug', 'Playing with a bag', 'Bursting with energy', 'Looks happy', 'Concentrating', 'Sleepy', 'Staring at something', 'Sniffing around', 'Wants to chase its tail', 'Wants praise', 'A little lonely', 'Yawning', 'Only its ears are listening', 'Wants to go somewhere', 'Restless'], dogDo: { walk: 'Out for a walk', run: 'Running', sit: 'Sitting', tail: 'Wagging its tail', shake: 'Shaking itself off', jump: 'Did a spin', yay: 'Happy', fork: 'On a forklift', roof: 'On the office roof' }, wkKv: { prof: 'Profile', st: 'Status', hp: 'Stamina' }, followOn: 'Following (drag the screen to stop)', followTag: 'Watching', obsMove: 'Move', followIn: n => `Watching: inside the ${n}`, followUp: 'Watching: reached the surface', workerName: 'Worker', workerInfo: n => `Stamina ${n}%`, statueDesc: 'Boss statue: the face of the company. Shining gold. ...Beautiful.', bossPoke1: ['Did I gain weight?', 'Hmm', 'Hm?', 'Good work'], bossPoke2: 'You like tapping?', bossPoke3: 'Ow, ow', facOpenOn: 'Open', facOpenWait: 'Preparing (opens when full)',
    wellMix: 'Joined to a pipe carrying the other liquid, so nothing flows from here (give this source its own pipe)',
    officeLv: 'Company', coMaxTag: 'MAX', machHint: { sieve: 'The sieve picks iron from 6 soil, and copper from 5 gravel (stone crushed by the crusher)', smelter: 'The smelter turns 2 iron or copper into a bar. Send it the iron from the sieve to sell for more' }, coNextUnl: t => `Next level: ${t}`, coMaxNote: 'Nothing new left to unlock (raising it still adds staff slots etc.)', hOffice: n => `Company upgraded to level ${n}`, needLab: 'You need a Lab (available at company level 1)',
    forkMax: (n, m) => `${n}/${m} (more with company level)`, forkFull: 'No more forklifts (raise the company level)',
    landBought: 'Bought land (one more column)', landHint: "Someone else's land. Research Land purchase to widen your land",
    companyLv: 'Company level', placeDo: 'Place', pendNote: 'Pick a direction, then Place', pendNote2: 'Pick the direction (and item/side for a sorter), then Place',
    drillStop: n => `Drill ${n} has stopped`, drillNoConv: n => `Drill ${n}: stopped, not enough money for conveyors`, convFixed: n => `Reconnected ${n} missing conveyor tiles`, monthNet: 'This month', avgHud: v => `Avg (24 mo)　${v}/mo`,
    matSoil: 'Soil cell: gives soil', matStone: 'Stone cell: gives mostly stone (a bit harder)', matRock: 'Bedrock',
    catalog: 'Catalog', catNote: 'Everything you can make and sell now (current prices).', 
    priceSec: 'Price up', priceName: n => `${n} price`, priceSpec: (m, list) => `Price ×${m}` + (list ? ` (also ${list})` : ''),
    priceNote: 'Only resources you have sold are shown. The same rate applies to products made from them and to bags.', yardHas: 'In the yard',
    close: 'Close',
    aiHire: n => `Hired ${n} worker(s)`, aiCompany: n => `Company to level ${n}`, aiLab: 'Built the Lab', aiRes: n => `Research: ${n}`,
    aiTruck: n => `Truck to level ${n}`, aiForkBuy: 'Bought a forklift', aiFork: 'Upgraded a forklift', aiDrill: 'Added a drill',
    aiDrillUp: 'Upgraded drills', aiTurn: 'Turned a stuck drill', aiMach: n => `Placed ${n} with a sorter`, aiMachUp: 'Upgraded machines',
    aiPrice: n => `${n} price up`, aiPipe: 'Piped a source', aiFac: n => `Built ${n}`,
    aiRemove: 'Removed a drill that could not dig', aiRebuild: 'Removed an unused machine', aiUnsort: 'Removed a sorter (found a better use)', valueUp: 'Product value', beltCapT: 'Items per cell', tutHello: "Let's dig!", tutTired: 'This is too hard...', tutGanbaru: "Let's do this!", 
    tutPick: 'Where do you want to dig? (tap a glowing cell)', tutBuy: 'Try buying a drill!\n(Build → Drill)', tutEasy: 'That makes it easier.', tutYes: '...I bet it is.',
    tut2: { kiln: 'Let\'s place a machine. Baked soil becomes bricks, which sell for more.\nFirst, place a Sorting conveyor that sends only soil to the side. Tap the glowing spots in order.', hire: 'Digging, hauling and shipping all by yourself is hard work.\nHire people to share the jobs. Tap the office and press Hire.', drillDir: 'Tap a drill to change its digging direction.\nIt can dig sideways too.', lvup: 'Resources are piling up on the surface.\nTap the forklift and upgrade it to carry more.', office: 'When you have the money, raise the company level at the office.\nYou can hire more and upgrade further.', lab: 'Build a Lab (Build → Facilities → Lab).\nResearch unlocks new machines and handy skills.' , kiln2: 'Next, place a Brick kiln beside the sorting conveyor. Tap the glowing spot.', kilnDone: 'Now you can make bricks.\nRaise your company level to unlock new machines too.', resAuto: 'Your lab is ready. Choose the research "Auto drill".\nIt is free and finishes at once. Drills will work even with nobody on them.', bedrock: 'Your drill hit bedrock. Bedrock is a very hard layer.\nTap the drill and raise its level to break through faster.', final: 'Research makes your company handier like this. New machines have appeared too; try them out.\nFrom now on, play freely and grow your company!'},
    tutDone: 'Place drills and conveyors, and ship the soil', tutSkipB: 'Skip', adReady: 'Watch an ad to get the reward', adWatch: 'Watch ad', adCancel: 'Cancel', adSkip: 'The ad was skipped, so no reward this time', brandUp: (n, p) => `Company level ${n}! Brand power up (prices +${p}%)`, resOnly: 'Not yet', resAllB: 'All',
    yardNone: 'No truck yard (place one from Works)', labNone: 'The Lab was taken down (rebuild it from Build > Facilities; research resumes)',
    hBasic: 'Basics', hDig: 'Dig & carry', hMake: 'Make & sell', hLevel: 'Upgrades & research', hItems: 'Buildings & items', pleaseT: 'A request',
    levelHelp: 'Upgrades (bottom tab): spend money to level up drills, machines, conveyors, the truck and forklifts, and raise prices. You can also tap a building to upgrade it.\nResearch (Lab): takes time; gives Dig level, advanced machines, surface facilities and company skills. Faster with a researcher.\nMost machines and tools unlock by themselves as you reach new stages.',
    please: 'Your thoughts and feedback help this game grow.\nThe game is free to play. If you enjoy it, a small tip would mean a lot and keeps development going.',
    privacy: 'Privacy policy', feedbackX: 'Feedback (X)', feedbackNote: 'Feedback (note)', kinoLead: 'Kinomeno\'s site has other games and a few unusual tools too. Take a look if you like.', kinoSite: 'kinomeno.com (more games)',
    yard: 'Truck yard', elevPut: 'Place elevator', seeBelow: 'Open the one below', truckAddT: 'Extra truck', truckAddN: n => `${n} now (they take turns; add as many as you like)`, truckAddB: 'Add one', truckAdded: n => `Added a truck (${n})`,
    hFacs: 'Surface facilities', hTools: 'Placeables', hMachs: 'Machines', hRes: 'Resources & products (available now)', labDesc: 'Where research happens (build at company level 1). More rooms = more research at once.',
    toolDesc: { dc_flag: 'Workers nearby tire a little more slowly (decor).', dc_sign: 'Workers nearby tire a little more slowly (decor).', dc_plant: 'Workers nearby tire a little more slowly (decor).', dc_bench: 'Workers nearby tire a little more slowly (decor).', dc_photo: 'Workers nearby tire a little more slowly (decor).', dc_ore: 'Workers nearby tire a little more slowly (decor).', dc_cart: 'Workers nearby tire a little more slowly (decor).', dc_elight: 'Workers nearby tire a little more slowly (decor).', dc_ladder: 'Workers nearby tire a little more slowly (decor).', dc_fence: 'Workers nearby tire a little more slowly (decor).', dc_fan: 'Workers within 2 cells tire very slightly more slowly (equipment).', drill: 'Digs forward; mined items come out behind.', fdrill: 'A faster drill.', adrill: 'Turns by itself when blocked.', conv: 'Carries items. Drag to lay many.',
      sort: 'Sends only the chosen item to the side.', sort2: 'Sends picked items out of exit A (left) or B (right). Others go straight.', tee: 'Splits left and right.', cross: 'Lets two flows cross.', tri: 'Splits evenly straight, left and right in turn.', branch: 'Splits evenly straight and to one side in turn.', pipe: 'Connects sources to surface facilities (on any dug cell).', pipex: 'Lets vertical and horizontal pipes cross without joining.', elev: 'Workers climb much faster here (can sit over other things).' },
    rareFound: n => `Found something rare: ${n}!`, museumNew: n => `New exhibit at the museum: ${n}`,
    lamp: 'Lamp', lampDesc: 'Sits on its own layer (over machines and conveyors too). Work within 2 cells runs a little faster.', museumCol: (n, m) => `Exhibits ${n}/${m} kinds (duplicates sell at the shop ×1.5)`, elev: 'Elevator', elevDesc: 'Sits on its own layer (over conveyors and machines too). Workers climb much faster here. Remove to take it away.',
    pickT: 'Which one?', slotN: n => `Save ${n}`, slotSub: (y, m, lv) => `Y${y} M${m} · Lv${lv}`, slotEmpty: 'Empty', granted: n => `Now available: ${n}`,
    bossName: lv => `The boss (you)  Lv${lv}`, bossDesc: 'No wage. Not counted in the staff limit. As the company grows... so does the boss. The button switches between working on site and staying in the office.',
    bossOn: 'On site', bossOff: 'In office', bossLock: 'Available at company level 1',
    chipRooms: 'Labs', chipRes: 'Running', chipStaff: 'Researchers',
    resLeft: d => `${d} left (×1)`, resStop: 'No researcher (slow)',
    
    
    permitBtn: n => `Needs a permit (company level ${n})`, permitMsg: n => `Digging this deep needs a government permit (company level ${n})`,
    facEmpty: 'Research Hot spring / Power plant (stage 5) or Refinery (stage 7) at the Lab to build them on the surface here.', beltInf: 'Unlimited', beltN: n => `${n}`,
    aiFail: c => `Failed: took a bank loan (${c})`, aiFailRun: n => `Took ${n} bank loan(s) (failure). See Admin > AI failure log`,
    aiCause: { noDrill: 'no drill', drillStop: 'all drills stopped', noWorker: 'no workers', yard: 'yard piled up (truck too small)', dock: 'docks piled up (forklifts)', jam: 'items jammed underground', noSale: 'no sales', spend: 'overspending' },
    live10: '+10 min', live60: '+60 min',
    lt1m: '<1m', durDHM: (d, h, m) => (d ? `${d}d ` : '') + (d || h ? `${h}h ` : '') + `${m}m`,
    playTime: (mo, x1, others) => `So far: ${mo} months in game = ${x1} of real play at ×1 (${others})`,
    aditRule: 'No input → resources of its depth (keeps coming; only on a bedrock row, one per row; two after Adit expansion)', 
    
    items: { clay: 'Clay', copper: 'Copper', coal: 'Coal', quartz: 'Crystal', silver: 'Silver', kawara: 'Roof tile', pottery: 'Pottery', copperBar: 'Copper bar', silverBar: 'Silver bar', steel: 'Steel', ironPlate: 'Iron plate', copperPlate: 'Copper plate',
      glass: 'Glass', luxGlass: 'Fine glass', crate: 'Crate', silicon: 'Silicon', silicone: 'Silicone', squeeze: 'Squishy toys', drum: 'Drum', drumHot: 'Hot water drum', drumOil: 'Oil drum', paint: 'Gold paint', yunohana: 'Hot spring flakes', bathSalt: 'Bath salts', goldRc: 'Gold RC car', mansion: 'Mansion', ironPot: 'Iron pot', copperPot: 'Copper pot', wireMesh: 'Wire mesh', silverware: 'Silverware', steelPart: 'Steel parts', concrete: 'Concrete block', copperWire: 'Copper wire', cable: 'Cable', goldTile: 'Gold-rim tile', lens: 'Lens', engine: 'Engine', switchboard: 'Switchboard', decoPanel: 'Deco panel', telescope: 'Telescope', plastic: 'Plastic', hose: 'Hose', bucket: 'Bucket', rcCar: 'RC car', decoGravel: 'Decorative gravel', rebar: 'Rebar', rcBlock: 'Reinforced concrete', window: 'Window', house: 'House', kintsugi: 'Kintsugi bowl', glasses: 'Glasses',
      goldDust: 'Gold dust', tile: 'Tile', glossTile: 'Glossy tile', wire: 'Wire', goldleaf: 'Gold leaf', decoIron: 'Luxury ornament (iron)', decoGold: 'Luxury ornament (gold)',
      ammonite: 'Ammonite', fossil: 'Fossil', haniwa: 'Haniwa', rareMin: 'Rare mineral', relic: 'Ancient treasure', mummy: 'Mummy' },
    fac: { museum: 'Museum' }, facDesc: { museum: 'Shows the rare things you dig up. Visitors pay admission (1,000 per group × kinds on show). Duplicates sell at the shop ×1.5.' },
    mach: { drawer: 'Wire drawer', atelier: 'Ornament workshop', adit: 'Adit', sieve: 'Sieve', roller: 'Rolling mill', caster: 'Caster', glassF: 'Glass furnace', metalwork: 'Metalworks', assembler: 'Assembler', chem: 'Chemical plant', boxer: 'Crate packer', hopper: 'Hopper', valve: 'Valve', shower: 'Shower room', post: 'Supervisor post' }, glyph: { boxer: 'Bx', hopper: 'Hp', valve: 'V', shower: 'Sh', post: 'Su', drawer: 'W', atelier: 'O', adit: 'A', sieve: 'Sv', roller: 'R', caster: 'Ca', glassF: 'G', metalwork: 'M', assembler: 'A', chem: 'Ch' }, facStaff: (n, m) => `Workers ${n}/${m} (more = faster)`,
    adm: { failLog: 'AI failure log', failNone: 'No AI failures yet (they are recorded when auto play takes a bank loan)',
      failHead: (r, t) => `Times auto play took a bank loan (newest first)\nLearned: money reserve ×${r}, truck priority ×${t}`,
      failRow: (t, st, d, c) => `- at ${t}, stage ${st}, ${d}m: ${c}`, diary: 'Dev diary', liveOn: 'Auto play (watch)', liveOff: 'Stop auto play (watch)', liveOnMsg: 'Auto play: the AI decides every 3 seconds', liveTag: 'Auto play' },
    giftMsg: v => `Boss, we are almost out of money.\nA present from the chairman has arrived!\nMoney +${v} (no need to pay it back)`, obs: { goTo: n => `Heading to the ${n}`, work: n => `Working at the ${n}`, rest: 'Resting', toRest: 'Going to rest', vend: 'Break at the vending machine', shower: 'Shower break', idle: 'Waiting', office: 'In the office', bus: 'On the bus to driving school', truck: 'Out delivering in a truck', truckWait: 'Waiting in the truck', fork: 'Driving a forklift', hp: p => `Stamina ${p}%`,
      say: { tired: ['Getting tired', 'Could use a break', 'Phew...'], far: ['So far...', 'Not there yet', 'Long walk'], lift: ['Comfy', 'Easy ride', 'Love this elevator'], thirsty: ['Thirsty', 'I want a drink'], move: ['Time to move on', 'Where should I go?', 'Maybe over there'], walk: ['Step, step'], idle: ['Nothing to do'], near: ['Hey', 'Oh, hello'], work: ["Let's keep going", 'Going well', 'One more push', 'Focus, focus'], boss: ['How are sales this month?', 'One more dig', 'Must report to the chairman', 'Everyone is doing great', 'The boss loves the site too', 'I want a taller building', 'What to research next?', 'My back...'], any: ['Nice weather today (underground)', "What's for lunch", "Let's do this", 'Hmm hmm hmm', 'Is the boss watching?', 'I kind of like this job', 'My back...', 'Right'] } },
    sndOpt: 'Sound', bgmVol: 'Music volume', seVol: 'Effects volume', songOpt: 'Music', songBy: 'Music: Yurika Shimura', sndT: on => 'Sound: ' + (on ? 'On' : 'Off'), sndL: 'Sound', sndOnOff: on => on ? 'On' : 'Off', sndPanelT: 'Sound', sndPos: 'Position', sndNow: 'Playing', sndPick: 'Play', sndTitleNote: 'The title screen always plays the main theme', songLocked: n => `Get it with the research "${n}"`, sndOpen: 'Open the sound window', admOpen: 'Open the admin menu', musicT: 'About the music', musicText: 'The music in this game was kindly provided by the artist Yurika Shimura. Thank you!', musicQuote: 'The main theme "4%" is named after the road sign for an uphill slope. Yet in this game, you dig your way down. I love that mismatch.\nIf you feel like it, come and listen to my strange songs with lyrics too.', musicName: 'Yurika Shimura', musicSns: 'Listen to Yurika Shimura', musicList: 'Songs in the game', sndAsk: 'Play with sound?\n(You can change it later with the switch at the top right, or in Settings)', sndYes: 'Sound on', sndNo: 'No sound', sndLoad: 'Loading the music...', sndSkip: 'Start without waiting',
    jamSold: (n, v) => `Sold ${n} items that had piled up on conveyors (+${v})`, dayNow: (y, m, d) => `Year ${y}, month ${m}, day ${d} (payday at month end)`, bossTitle: 'Boss', bossProfile: 'Founder of this company', moveJob: 'Another job', moveJobMsg: 'Off to find another post', bossErrand: ['Heading out for a bit', 'Personal errand', 'Off to the dentist', 'Just down the road', 'Off to a meeting', 'Seeing the accountant', 'Off to the bank', 'I leave it to you', 'See you later', 'Leaving early today', 'Off to sell', 'Meeting time', 'Dropping by the chamber of commerce', 'Drinks tonight', 'Client dinner', 'So busy, so busy'], card: { ex: 'Export save card (image)', exT: 'Export', exNote: 'Share a save card image as is, on X and elsewhere (a save card leaves out some details, such as where workers are; to keep everything exactly, use Save a save file).', imT: 'Load', imNote: 'Load a save card image or a save file (your current game will be replaced).', load: 'Load', game: 'Dig Factory Tycoon', sub: 'SAVE CARD', lv: 'Company level', date: 'Date', money: 'Money', deep: 'Deepest', deepV: n => `${n} below ground`, staff: 'Workers', staffV: n => `${n}`, mach: 'Machines', machV: n => `${n}`, howto: ['Choose this image in Settings → Load', 'to keep playing from here.'], cut: 'Save data below (do not crop)', done: 'Save card exported', sellAsk: (n, v) => `Your factory is large, so to fit on the card the ${n} items on conveyors are counted as sold (+${v}). Your current game is not changed. This save is large: Save a save file keeps item positions and is more exact. Export the card?`, tooBig: 'This factory does not fit on a card. Please use Save a save file.', noSupport: 'This browser cannot make save cards', notCard: 'Could not read this as a save card image (check it is not cropped)', broken: 'The save card data was damaged (the image may have been compressed)' }, tapRingOpt: 'For recording: show a ring where you tap', titleHi: 'Hello', giftHist: 'Present from the chairman: 1000', bossOut: ['Off to deliver', 'Quick run, back soon', 'Drive safe', 'Taking this to a client', 'See you later', 'I leave it to you', 'Hope the road is clear', 'Maybe a drink on the way back', 'Full load again', 'Time to drive', 'The boss delivers in person', 'Just down the road'], coUpBub: 'Level up ready', soonName: '???', soonLv: n => `Unlocks at Lv ${n}`, bossFindT: 'Where is the boss', bossFindB: 'Find', bossInOff: 'The boss is in the office', bossInTruck: 'The boss is out delivering in the truck', bossInFork: 'The boss is driving a forklift', bossCalled: 'Called the boss back to the office', bossCallT: 'Call to the office (goes to work)', bossCallB: 'Call', bossWhat: 'Yes?',
    stageUp: (n, names) => `Broke through bedrock ${n}!` + (names.length ? `\nNew: ${names.join(', ')}` : ''), stagePop: n => `Bedrock ${n} cleared`, hStage: n => `Broke through bedrock ${n}`,
    greetT: 'Welcome',
    greet: 'Thank you for playing Dig Factory! I am Kinomeno, the maker.\nDig the ground, carry, process and sell: grow a tiny factory, little by little. You start with one drill and a small office.\nFirst, try making bricks and upgrading the truck and forklift. Raise the company to level 2 to break the bedrock at 5m and find new resources.\nThe game is still growing. I hope you enjoy digging deep, at your own pace.',
    drillOn: 'Running (tap to stop)', drillOff: 'Stopped (tap to start)', digUpTo: n => ` (bedrock ${n} and above)`,
    needDig: n => `Bedrock ${n}: upgrade the drill to break it (the upgrade limit rises with company level)`,
    help1: ['Digging', 'Tap a spot, pick a direction and Place to put a drill. Mined items come out behind the drill and fall through the air.\nBedrock 0 is at 5m (break it at company level 1), then every 10m (research Dig level). Until then drills keep running and give resources at half speed. Above 5m there is only soil. Tap a drill to stop or start it.'],
    sk: { autoHire: ['HR department', 'Hires automatically when posts outnumber staff (toggle in the office).'],
      autoUpg: ['Tech department', 'Sometimes upgrades something when money is plentiful. It picks on a whim (toggle in the office).'],
      autoPrice: ['Sales dept.', 'Buys the cheapest price-up when you can afford it (toggle in the office).'],
      goldUp: ['Nose for gold', 'More gold (+10% per level, in cells dug from now on).'], diaUp: ['Light in the dark', 'More diamonds (+10% per level, in cells dug from now on).'],
      newTech: ['New technology', 'Machines run faster (+5% per level).'], bored: ['Easily bored', 'Idle workers move on sooner (8s → 5s → 3s → 2s).'],
      sortPlus: ['Better sorter', 'Sorting conveyors can pick more than one resource.'],
      sortPlus2: ['Better sorter 2', 'Sorters can send out only the picked items, or everything except them.'],
      drillAuto: ['Auto drill', 'Drills dig slowly even with nobody on them (free, finishes at once).'], secAdv: ['Secretary tips', 'Your secretary appears at the bottom right with tips: jams, piled-up materials, company level and more (tap a tip to go there).'],
      oilScan: ['Oil survey', 'Surveys below your current depth and marks where oil will spring on the map. Each level searches deeper.'],
      warehouse: ['Office storeroom', 'Adds a storeroom to the office. The boss can keep personal things (?) there.'],
      trip: ['The best company trip', 'Planning starts. Collect the materials in the office storeroom. The boss carries them from the yard; a conveyor coming up right under the office also delivers.'],
      build: ['Construction', 'Rebuilds the office into something that can reach space.'], depart: ['Departure', 'Adds a Depart button to the office.'],
      slot2: ['Extra save slot', 'Switch between save 1 and save 2 on the title screen (stays available in this browser).'],
      conne: ['Connections', 'More staff you can hire (+10% per level, at least +2; up to 200).'],
      song_piko: ['Piko-piko Lab', 'Adds the song "Piko-piko Lab" (choose it in the sound window. Music: Yurika Shimura).'],
      song_honobo: ['Honobono', 'Adds the song "Honobono" (choose it in the sound window. Music: Yurika Shimura).'],
      song_inaba: ['Make-believe in Inaba', 'Adds the song "Make-believe in Inaba" (choose it in the sound window. Music: Yurika Shimura).'],
      song_iseki: ['Someday We Will Be Ruins', 'Adds the song "Someday We Will Be Ruins" (choose it in the sound window. Music: Yurika Shimura).'],
      slowLife: ['Slow Life', 'Adds a ×0.5 (slow) playback speed. It comes after the fastest speed on the speed button.'],
      homeBtn: ['Back to surface button', 'Adds a button (a house icon) at the top that jumps straight back to the surface.'], treasure: ['Master craftsman tour', 'Workers gain experience faster (+25% per level).'], forkLic: ['Forklift license', 'Everyone goes to get a forklift license. Forklifts get a little faster (+5%).'], consult: ['Consultant contract', 'A consultant gives you valuable management advice.'], statue: ['Boss statue', 'A bronze statue of the boss stands at the entrance.'], techPlus: ['More engineers', 'The engineering team can upgrade up to 6 things a month (3 before).'], aditPlus: ['Adit expansion', 'Allows up to 2 Adits on each bedrock row (1 before).'], garden: ['Rooftop garden', 'A forest on the office roof. Rest is a little faster.'],
      vein: ['Vein finder', 'Ore veins underground show as grey specks (in colour once you dig into them). Rare finds (fossils, haniwa...) also appear more often (+25% per level).'], labRoom: ['Extra lab room', 'Adds a lab room so more research can run at once (up to 4). Each research needs its own researcher in the Lab.'], land: ['Land purchase', 'Your land grows by one column (left, right, left... in turn; each purchase costs more).'], digLv: ['Dig level', 'Break hard bedrock (Lv1 at 10m, then every 10m), one layer per level (Lv0 breaks at company level 1).'] },
    deal: { land: ['Land deal', 'Raises Land purchase by one level (one more column of land).', 'Land'] },
    dealMax: 'Maxed',
    help0: ['Controls', 'Swipe the screen to scroll (or press the screen edges). Pinch, Ctrl+wheel or the magnifier buttons to zoom; "Map" shows everything.\nPick tools from the tabs at the bottom. Drills and machines are deselected after placing one; conveyors stay selected until you press the "x" (bottom left) or a tab. For a drill, tap the spot, pick a direction, then Place.'],
    help7: ['Oil & hot springs', 'Below bedrock 3, digging out a cell may reveal a hot spring (oil below bedrock 4). Nothing can be built on a source. Run pipe along cell edges from a corner of the source to a bottom corner of the facility to fill its tank.\nOn the surface you can build a Hot spring, a Power plant and a Refinery. Surface facilities are very slow without a worker. Need room? Research Land purchase.'],
  },
};
for (const l of Object.keys(TXT_ADD)) {
  const a = TXT_ADD[l];
  for (const k of Object.keys(a)) {
    if (k === 'sk' || k === 'deal') Object.assign(TXT[l][k], a[k]);
    else if (k === 'help0') TXT[l].helpTopics[0] = a[k];
    else if (k === 'help7') TXT[l].helpTopics[7] = a[k];
    else if (k === 'help1') TXT[l].helpTopics[1] = a[k];
    else if (k === 'adm' || k === 'items' || k === 'mach' || k === 'glyph' || k === 'fac' || k === 'facDesc') Object.assign(TXT[l][k] || (TXT[l][k] = {}), a[k]);   // 中の言葉は足す（上書きしない）
    else TXT[l][k] = a[k];
  }
}
// v1.37 遊び方を今の決まりに合わせて書き直し（97）
const HELP_V2 = {
  kanji: {
    topics: [
      ['操作', '画面は、指（マウス）でなぞると動きます。2本指・Ctrl＋ホイール・虫眼鏡のボタンで拡大縮小、地図のボタンで全体を見られます。\n下のタブ（設置・研究・強化・情報）を押すと引き出しが開きます。選んだ道具は、もう一度押すと解除できます。置いた物をタップすると、向き・レベルアップ・撤去ができます。右上のボタンで、ヘッダーと下のメニューを隠せます。'],
      ['掘る', 'ドリルは地下に置きます（坑道の隣の土なら、上書きして置けます）。掘った資源は、ドリルの後ろの出口から出ます。地面は1マス3mです。\n普通の層が5つ続くと、硬い岩盤があります（岩盤0は15m、そのあとは18mごと）。岩盤はドリルを強化すると破れます。強化の上限は会社レベルで上がります。岩盤を20秒で破れるドリルでも、次の岩盤には約24時間かかるほど硬くなります。破るまでの間も資源は出続け、破るとご褒美が地上に出ます。\n資源は岩盤1より下から増えていきます（「資源の出る深さ」）。1マスから出る資源の数は決まっているので、深く掘るほど新しい資源に出会えます。'],
      ['運ぶ', 'コンベアで資源を運びます。仕分けコンベアは選んだ資源を横へ（改良すると「以外」も選べます）、T字路は左右へ、三叉路・ト字路は順番に均等に分けます。交差は2つの流れを交差させます。\n地上に出た資源はその場に積もり、フォークリフト（運転手が必要）がヤードへ運びます。トラックはヤードに並んで積み、出発して帰ってくると売上になります。'],
      ['加工', '機械は、前以外の方向から材料を入れると、前に製品を出します。作り方がいくつもある機械は、材料のそろった物から並行して作ります。材料は種類ごとに500個まで中で待ち、いっぱいの材料は通り抜けます。メニューの「材料を排出」で中の材料を出せます。\n加工の段が増えるほど高く売れます（最後の段は組立機）。'],
      ['作業員', '事務所で雇います。作業員はドリル・機械・フォークリフトなどへ歩いて行って働き、仕事をするほどレベルが上がります（暇な時は上がりません）。\n機械とフォークリフトは、作業員がいないと止まります（研究「自動化」で、わずかに動くようになります）。ドリルも、研究「ドリル自動」をするまでは、人がいないと止まります。疲れると休憩室で休みます。給料は毎月で、上級ほど・会社が大きいほど高くなります。'],
      ['事務所と研究所', '事務所で会社レベルを上げると、新しい機械や研究が出てきます（カードで知らせます）。定員・フォークリフトの台数・ドリルの強化の上限も上がります。\n研究所は会社レベル2から建てられます（設置 → 施設。前からのセーブでは1から）。研究室は最大6室まで増やせ、研究員がいると速く進みます。研究「秘書の提案」で、右下の秘書が困りごとを教えてくれます。'],
      ['お金', '売上はトラックが帰ってきた時に入ります。お金が少なく売上も無い時は、銀行が融資してくれます（売上から少しずつ返します）。\n「情報」で経営の様子をグラフで見られます。ゲームは自動でセーブされます。'],
      ['石油と温泉', '岩盤3より深い所では、掘り抜くと温泉が湧くことがあります（岩盤4より深いと石油も）。湧き口の上には何も置けません。湧き口の角からパイプライン（マスの辺の上に引く管）を、使う施設の下の角までつなぐと、施設に流れます。パイプは掘ってあるマスの辺なら、コンベアや機械と重ねて置けます。1本の管には、お湯か石油の片方だけ流せます（横切る時は「パイプの交差」）。パイプは、温泉・発電所・製油所のどれかを研究すると使えます。\n地上には温泉（お湯）・発電所（お湯か石油）・製油所（石油）などを建てられます。地上の施設は作業員がいると速く動きます。土地が足りなければ、研究「土地買収」で広げられます。'],
      ['ホーム画面に追加', 'スマホのホーム画面に置くと、アプリのように全画面で遊べます（無料）。\niPhone：Safari の共有ボタン[share]→「ホーム画面に追加」→「追加」。\nAndroid：Chrome の右上の[menu] →「ホーム画面に追加」（または「アプリをインストール」）。\nパソコン：Chrome・Edge のアドレスバーの右にあるインストールの印。\nタイトル画面の「ホーム画面に追加」からも、やり方を見られます。'],
    ],
    levelHelp: '強化（下のタブ）：お金で、ドリル・機械・コンベア・トラック・フォークリフトのレベルや、資源の売値を上げます。置いた物をタップしても強化できます。\n研究（研究所）：時間をかけて、高級な機械・地上の施設・会社の力（スキル）を手に入れます。研究員がいると速く進みます。\n機械や道具の多くは、会社レベルが上がると研究なしで使えるようになります。',
  },
  hira: {
    topics: [
      ['そうさ', 'がめんは、てのひらで つかんで うごかします（ゆびで なぞっても うごきます）。2ほんゆびや ＋－で おおきく・ちいさく、ちずの ボタンで ぜんたいを みられます。\nしたの タブを おすと ひきだしが ひらきます。おいた ものを タップすると、むき・レベルアップ・どける が できます。'],
      ['ほる', 'ドリルは ちかに おきます。ほった ものは ドリルの うしろの でぐちから でます。じめんは 1マス 3mです。\nふつうの そうが 5つ つづくと、かたい がんばんが あります。がんばんは ドリルを つよく すると われます。つぎの がんばんは、とても かたく なります。われるまでも しげんは でつづけ、わると ごほうびが でます。\nしげんは がんばん1より したから ふえて いきます（「しげんの でる ふかさ」）。'],
      ['はこぶ', 'コンベアで はこびます。しわけコンベアは えらんだ ものを よこへ、Tじろは さゆうへ、さんさろ・トじろは じゅんばんに わけます。\nちじょうに でた ものは フォークリフト（うんてんしゅが いる）が ヤードへ はこびます。トラックが つんで でかけ、かえって くると うりあげに なります。'],
      ['かこう', 'きかいは、まえ いがいから ざいりょうを いれると、まえに せいひんを だします。つくりかたが いくつも ある きかいは、いっしょに つくります。「ざいりょうを だす」で なかの ものを だせます。\nつくりかえを かさねるほど たかく うれます。'],
      ['さぎょういん', 'じむしょで やといます。さぎょういんは あるいて いって はたらき、しごとを するほど レベルが あがります。\nきかいと フォークリフトは、ひとが いないと とまります（けんきゅう「じどうか」で すこし うごきます）。ドリルも、けんきゅう「ドリル じどう」を するまでは、ひとが いないと とまります。つかれると やすみます。'],
      ['じむしょと けんきゅうしょ', 'じむしょで かいしゃ レベルを あげると、あたらしい きかいや けんきゅうが でて きます。\nけんきゅうしょは かいしゃ レベル1から たてられます（おく → しせつ）。'],
      ['おかね', 'うりあげは トラックが かえって きた ときに はいります。おかねが たりない ときは、ぎんこうが かして くれます。\nゲームは じどうで セーブされます。'],
      ['せきゆと おんせん', 'がんばん3より ふかい ところでは、ほりぬくと おんせんが わくことが あります（がんばん4より ふかいと せきゆも）。わきぐちの かどから パイプ（ますの へりに ひく くだ）を、つかう しせつの したの かどまで つなぐと、しせつに ながれます。パイプは ほってある ますの へりなら、コンベアや きかいと かさねて おけます。1ぽんの くだには、おゆか せきゆの どちらかだけ。\nちじょうには おんせん・はつでんしょ などを たてられます。'],
      ['ホームがめんに ついか', 'スマホの ホームがめんに おくと、アプリのように ぜんがめんで あそべます（むりょう）。\niPhone：Safari の きょうゆうボタン[share]→「ホーム画面に追加」→「追加」。\nAndroid：Chrome の みぎうえの [menu] →「ホーム画面に追加」（または「アプリをインストール」）。\nパソコン：Chrome・Edge の アドレスバーの みぎの インストールの しるし。'],
    ],
    levelHelp: 'つよくする（したの タブ）：おかねで、ドリル・きかい・コンベア・トラック・フォークリフトの レベルや、ねだんを あげます。\nけんきゅう（けんきゅうしょ）：じかんを かけて、あたらしい きかいや ちからを てに いれます。\nきかいや どうぐの おおくは、かいしゃ レベルが あがると つかえるように なります。',
  },
  en: {
    topics: [
      ['Controls', 'Drag with the hand tool (or swipe) to move. Pinch, Ctrl+wheel or +/− to zoom; Map shows everything.\nThe bottom tabs (Build, Research, Upgrade, Info) open drawers. Tap a selected tool again to put it down. Tap a placed thing to turn, upgrade or remove it. The top-right button hides the header and menu.'],
      ['Digging', 'Place drills underground (they can replace soil next to a tunnel). Mined items come out of the opening at the back. One cell is 3m.\nEvery five normal layers there is hard bedrock (bedrock 0 at 15m, then every 18m). Upgrade the drill to break it; the upgrade limit rises with company level. Even a drill that breaks one bedrock in 20s needs about a day for the next. Resources keep coming meanwhile, and breaking through gives a bonus.\nNew resources appear below bedrock 1 (see "Where resources appear"). Each cell holds a fixed number of items, so dig deeper to find more.'],
      ['Moving', 'Conveyors carry items. Sorters send picked items sideways (or everything else, after research); T-junctions split left/right; 3-way and side splitters share evenly in turn; crossings let flows cross.\nItems reaching the surface pile up; forklifts (they need a driver) bring them to the yard. Trucks load side by side, leave, and you get paid when they return.'],
      ['Processing', 'Machines take materials from any side but the front and output products to the front. Machines with several recipes work on them in parallel. Up to 500 of each material wait inside; extra ones pass through. "Eject materials" empties a machine.\nThe more steps of processing, the higher the price (the Assembler is the last step).'],
      ['Workers', 'Hire at the office. Workers walk to drills, machines and forklifts and level up by working (not while idle).\nMachines and forklifts stop without a worker (the Automation research lets them move a little). Drills also stop unstaffed until you research Auto drill. Tired workers rest in the break room. Wages are monthly and higher for senior staff and bigger companies.'],
      ['Office & Lab', 'Raising the company level unlocks new machines and research (a card shows them). It also raises staff limits, forklift count and the drill upgrade limit.\nYou can build the Lab from company level 1 (Build → Facilities). Up to 6 lab rooms. The Secretary tips research adds helpful hints at the bottom right.'],
      ['Money', 'You get paid when a truck returns. If you are short of money with no sales, the bank lends you some (repaid from sales).\nInfo shows charts of your business. The game saves automatically.'],
      ['Oil & hot springs', 'Below bedrock 3, digging out a cell may reveal a hot spring (oil below bedrock 4). Nothing can be built on a source. Run pipe along cell edges from a corner of the source to a bottom corner of the facility that uses it. Any edge of a dug cell works, even next to conveyors and machines. One network carries only hot water or only oil (use a Pipe crossing to cross). Pipes unlock with the hot spring, power plant or refinery research.\nOn the surface you can build a Hot spring (hot water), Power plant (either) and Refinery (oil). Surface facilities run faster with workers.'],
      ['Home Screen', 'Put the game on your phone home screen to play full screen like an app (free).\niPhone: Safari Share button [share] → "Add to Home Screen" → "Add".\nAndroid: Chrome [menu] at the top right → "Add to Home screen" (or "Install app").\nComputer: the install icon at the right of the Chrome/Edge address bar.\nYou can also open the steps from "Add to Home Screen" on the title screen.'],
    ],
    levelHelp: 'Upgrades (bottom tab): spend money to level up drills, machines, conveyors, the truck and forklifts, and raise prices. You can also tap a placed thing to upgrade it.\nResearch (Lab): takes time; gives advanced machines, surface facilities and company skills. Faster with researchers.\nMany machines and tools become available as the company level rises, without research.',
  },
};
for (const l of Object.keys(HELP_V2)) if (TXT[l]) { TXT[l].helpTopics = HELP_V2[l].topics; TXT[l].levelHelp = HELP_V2[l].levelHelp; }
/* v2.99：遊び方を作り直し（キノメノ「もっとわかりやすく内容や構成やデザインを」）。まとまり（はじめに・しくみ・調べる・そのほか）に分け、
   1項目＝ひとこと（>）＋小見出し（#）＋箇条書き（・）＋手順（1.）＋「項目：本文」の行＋注（※）。下に前後へ進むボタン。曲についてはそのまま */
const HELP3 = {
  kanji: {
    groups: { start: 'はじめに', how: 'しくみ', ref: '調べる', other: 'そのほか' },
    toc: '目次', prev: '前', next: '次', rel: 'あわせて読む',
    t: {
      greet: ['ごあいさつ', '「ほりほり工場」で遊んでくれて、ありがとうございます！　作者のキノメノです。\n地面を掘って、運んで、加工して、売る。そんな小さな工場を、少しずつ大きくしていくゲームです。ドリル1台と小さな事務所から始まります。\n遊び方に迷ったら、次の「遊びの流れ」から読んでみてください。\nまだ育てている途中のゲームです。ゆっくり、深くまで掘っていってもらえたらうれしいです。'],
      flow: ['遊びの流れ', '>掘る → 運ぶ → 加工する → 売る。このくり返しで、会社を大きくしていきます。\n# ひと回り\n1. 掘る：地下に置いたドリルが、土や石などの資源を掘り出します\n1. 運ぶ：コンベアで地上へ。地上に積もった資源は、フォークリフトがヤードへ運びます\n1. 加工する：途中に機械を置くと、資源が製品に変わって、高く売れます\n1. 売る：トラックがヤードの荷を積んで出発し、帰ってくると売上が入ります\n1. 大きくする：お金で強化・会社レベル・研究。もっと深く掘れるようになります\n# 最初の目標\n・土を焼いてレンガを作り、売ってみる\n・トラックとフォークリフトを強化して、たくさん運べるようにする\n・会社レベルを2にして、深さ15mの岩盤0を破る（新しい資源が出てきます）\n※困った時は、画面に出るお知らせやカードも見てみてください。'],
      ctrl: ['操作', '>画面はなぞって動かし、下のタブから物を置きます。\n動かす：指（マウス）でなぞる\n拡大・縮小：2本指・Ctrl＋ホイール・虫眼鏡のボタン\n全体を見る：地図のボタン\n置く：下のタブ（設置・研究・強化・情報）で引き出しを開いて、道具を選ぶ。もう一度押すと解除\n置いた物：タップすると、向き・レベルアップ・撤去\n画面を広く：右上のボタンで、ヘッダーと下のメニューを隠す'],
      dig: ['掘る', '>ドリルを地下に置くと、後ろの出口から資源が出てきます。\n# ドリル\n・地下に置きます。坑道の隣の土なら、上書きして置けます\n・掘った資源は、ドリルの後ろの出口から出ます\n・地面は1マス3mです\n# 岩盤\n・普通の層が5つ続くと、硬い岩盤があります（岩盤0は15m、そのあとは18mごと）\n・ドリルを強化すると破れます。強化の上限は、会社レベルで上がります\n・深い岩盤ほど、とても硬くなります（20秒で破れるドリルでも、次は約24時間）\n・破るまでの間も資源は出続け、破るとご褒美が地上に出ます\n# 資源\n・岩盤1より下から、新しい資源が増えていきます\n・1マスから出る数は決まっているので、深く掘るほど新しい資源に出会えます'],
      carry: ['運ぶ', '>コンベアで地上へ運び、フォークリフトとトラックで売りに出します。\n# コンベアの種類\nコンベア：資源を前へ運ぶ\n仕分け：選んだ資源を横へ（改良すると「以外」も選べる）\nT字路：左右へ分ける\n三叉路・ト字路：順番に均等に分ける\n交差：2つの流れを交差させる\n# 地上\n・地上に出た資源は、その場に積もります\n・フォークリフト（運転手が必要）が、ヤードへ運びます\n・トラックはヤードの荷を積んで出発し、帰ってくると売上になります'],
      make: ['加工する', '>機械で資源を作りかえると、高く売れます。\n# 機械の決まり\n・前以外の方向から材料を入れると、前に製品を出します\n・作り方がいくつもある機械は、材料のそろった物から並行して作ります\n・材料は種類ごとに500個まで中で待ちます。いっぱいの材料は通り抜けます\n・メニューの「材料を排出」で、中の材料を出せます\n# 高く売るには\n・加工の段が増えるほど高く売れます（最後の段は組立機）\n・強化（下のタブ）で、資源の売値も上げられます'],
      worker: ['作業員', '>作業員は、ドリルや機械へ歩いて行って働きます。\n# 雇う・育てる\n・事務所で雇います（定員は会社レベルで増えます）\n・仕事をするほどレベルが上がります（暇な時は上がりません）\n・給料は毎月。上級ほど・会社が大きいほど高くなります\n# 人がいないと\n・機械とフォークリフトは止まります（研究「自動化」で、わずかに動きます）\n・ドリルも、研究「ドリル自動」をするまでは止まります\n# 疲れたら\n・疲れると、事務所の休憩室で休みます\n・自販機コーナーやシャワー室があると、その場で一息つけます'],
      grow: ['会社を大きく', '>会社レベル・強化・研究の3つで、会社を大きくします。\n会社レベル：事務所で上げます。新しい機械や研究が出てきて（カードで知らせます）、定員・フォークリフトの台数・ドリルの強化の上限も上がります\n強化：下のタブ。お金で、ドリル・機械・コンベア・トラック・フォークリフトのレベルや、資源の売値を上げます。置いた物をタップしても強化できます\n研究：研究所で、時間をかけて、高級な機械・地上の施設・会社の力を手に入れます。研究員がいると速く進みます\n# 研究所\n・会社レベル2から建てられます（設置 → 施設）\n・研究室は最大6室まで増やせます\n※機械や道具の多くは、会社レベルが上がると研究なしで使えるようになります。'],
      money: ['お金', '>売上は、トラックが帰ってきた時に入ります。\n・お金が少なく売上も無い時は、銀行が融資してくれます（売上から少しずつ返します）\n・資金の横に小さく出る「+〇〇」「-〇〇」で、お金の出入りが分かります\n・「情報」のタブで、経営の様子をグラフで見られます\n・ゲームは自動でセーブされます'],
      oil: ['石油と温泉', '>深い所を掘り抜くと、温泉や石油が湧くことがあります。\n# 湧く所\n・岩盤3より深い所で温泉、岩盤4より深い所で石油も\n・湧き口の上には何も置けません\n# パイプでつなぐ\n・湧き口の角から、使う施設の下の角まで、パイプ（マスの辺の上に引く管）をつなぎます\n・掘ってあるマスの辺なら、コンベアや機械と重ねて置けます\n・1本の管には、お湯か石油の片方だけ（横切る時は「パイプの交差」）\n・温泉・発電所・製油所のどれかを研究すると使えます\n# 地上の施設\n温泉：お湯を使う\n発電所：お湯か石油を使う\n製油所：石油を使う\n※地上の施設は、作業員がいると速く動きます。土地が足りなければ、研究「土地買収」で広げられます。'],
      depth: ['資源の出る深さ', ''],
      items: ['施設・設置物・資源', ''],
      home: ['ホーム画面に追加', '>スマホのホーム画面に置くと、アプリのように全画面で遊べます（無料）。\niPhone：Safari の共有ボタン[share]→「ホーム画面に追加」→「追加」\nAndroid：Chrome の右上の[menu]→「ホーム画面に追加」（または「アプリをインストール」）\nパソコン：Chrome・Edge のアドレスバーの右にある、インストールの印\n※タイトル画面の「ホーム画面に追加」からも、やり方を見られます。'],
    },
  },
  hira: {
    groups: { start: 'はじめに', how: 'しくみ', ref: 'しらべる', other: 'そのほか' },
    toc: 'もくじ', prev: 'まえ', next: 'つぎ', rel: 'あわせて よむ',
    t: {
      greet: ['ごあいさつ', '「ほりほりこうじょう」で あそんでくれて、ありがとう ございます！　つくった キノメノです。\nじめんを ほって、はこんで、つくって、うる。ちいさな こうじょうを すこしずつ おおきく していく ゲームです。\nあそびかたに まよったら、つぎの「あそびの ながれ」から よんでみてね。\nまだ そだてている とちゅうの ゲームです。ゆっくり ふかくまで ほって いってね。'],
      flow: ['あそびの ながれ', '>ほる → はこぶ → つくる → うる。この くりかえしで、かいしゃを おおきく します。\n# ひとまわり\n1. ほる：ちかに おいた ドリルが、つちや いしを ほりだします\n1. はこぶ：コンベアで ちじょうへ。フォークリフトが ヤードへ はこびます\n1. つくる：とちゅうに きかいを おくと、たかく うれる ものに かわります\n1. うる：トラックが にもつを つんで でかけ、かえって くると おかねが はいります\n1. おおきく する：おかねで つよく したり、けんきゅう したり。もっと ふかく ほれます\n# さいしょの もくひょう\n・つちを やいて レンガを つくって、うってみる\n・トラックと フォークリフトを つよく する\n・かいしゃ レベルを 2に して、ふかさ 15mの がんばん0を わる'],
      ctrl: ['そうさ', '>がめんは なぞって うごかし、したの タブから ものを おきます。\nうごかす：ゆびで なぞる\nおおきく・ちいさく：2ほんゆび・むしめがねの ボタン\nぜんたい：ちずの ボタン\nおく：したの タブで ひきだしを ひらいて えらぶ。もういちど おすと やめる\nおいた もの：タップすると、むき・レベルアップ・どける'],
      dig: ['ほる', '>ドリルを ちかに おくと、うしろの でぐちから しげんが でます。\n# ドリル\n・ちかに おきます\n・ほった ものは、ドリルの うしろから でます\n・じめんは 1マス 3mです\n# がんばん\n・ふつうの そうが 5つ つづくと、かたい がんばんが あります\n・ドリルを つよく すると われます\n・ふかい がんばんほど、とても かたく なります\n・われるまでも しげんは でつづけ、わると ごほうびが でます\n# しげん\n・がんばん1より したから、あたらしい しげんが ふえて いきます'],
      carry: ['はこぶ', '>コンベアで ちじょうへ はこび、トラックで うりに いきます。\n# コンベア\nコンベア：まえへ はこぶ\nしわけ：えらんだ ものを よこへ\nTじろ：さゆうへ わける\nさんさろ・トじろ：じゅんばんに わける\nこうさ：2つの ながれを まじわらせる\n# ちじょう\n・ちじょうに でた ものは、その ばに つもります\n・フォークリフト（うんてんしゅが いる）が ヤードへ はこびます\n・トラックが つんで でかけ、かえって くると うりあげに なります'],
      make: ['つくる', '>きかいで つくりかえると、たかく うれます。\n・まえ いがいから ざいりょうを いれると、まえに せいひんを だします\n・つくりかたが いくつも ある きかいは、いっしょに つくります\n・「ざいりょうを だす」で なかの ものを だせます\n・つくりかえを かさねるほど、たかく うれます'],
      worker: ['さぎょういん', '>さぎょういんは、ドリルや きかいへ あるいて いって はたらきます。\n・じむしょで やといます\n・しごとを するほど レベルが あがります\n・きかいと フォークリフトは、ひとが いないと とまります（けんきゅう「じどうか」で すこし うごきます）\n・ドリルも、けんきゅう「ドリル じどう」を するまでは とまります\n・つかれると やすみます'],
      grow: ['かいしゃを おおきく', '>かいしゃ レベル・つよくする・けんきゅう の 3つで おおきく します。\nかいしゃ レベル：じむしょで あげます。あたらしい きかいや けんきゅうが でて きます\nつよくする：したの タブ。おかねで、ドリルや きかいの レベル、ねだんを あげます\nけんきゅう：けんきゅうしょで、じかんを かけて あたらしい きかいや ちからを てに いれます\n※きかいや どうぐの おおくは、かいしゃ レベルが あがると つかえるように なります。'],
      money: ['おかね', '>うりあげは トラックが かえって きた ときに はいります。\n・おかねが たりない ときは、ぎんこうが かして くれます\n・しきんの よこの「+〇〇」「-〇〇」で、おかねの でいりが わかります\n・ゲームは じどうで セーブされます'],
      oil: ['せきゆと おんせん', '>ふかい ところを ほりぬくと、おんせんや せきゆが わくことが あります。\n・がんばん3より ふかいと おんせん、がんばん4より ふかいと せきゆも\n・わきぐちの かどから、つかう しせつの したの かどまで パイプ（ますの へりに ひく くだ）を つなぎます\n・1ぽんの くだには、おゆか せきゆの どちらかだけ\n・ちじょうには おんせん・はつでんしょ などを たてられます'],
      depth: ['しげんの でる ふかさ', ''],
      items: ['しせつ・おくもの・しげん', ''],
      home: ['ホームがめんに ついか', '>スマホの ホームがめんに おくと、アプリのように ぜんがめんで あそべます（むりょう）。\niPhone：Safari の きょうゆうボタン[share]→「ホーム画面に追加」→「追加」\nAndroid：Chrome の みぎうえの [menu]→「ホーム画面に追加」（または「アプリをインストール」）\nパソコン：Chrome・Edge の アドレスバーの みぎの インストールの しるし'],
    },
  },
  en: {
    groups: { start: 'Start here', how: 'How it works', ref: 'Look up', other: 'More' },
    toc: 'Contents', prev: 'Back', next: 'Next', rel: 'See also',
    t: {
      greet: ['Welcome', 'Thank you for playing Dig Factory! I am Kinomeno, the maker.\nDig the ground, carry, process and sell: grow a tiny factory, little by little. You start with one drill and a small office.\nIf you are not sure what to do, read "How to play" next.\nThe game is still growing. I hope you enjoy digging deep, at your own pace.'],
      flow: ['How to play', '>Dig → carry → process → sell. Repeat this loop to grow your company.\n# The loop\n1. Dig: drills placed underground mine soil, stone and more\n1. Carry: conveyors bring items to the surface; forklifts take them to the yard\n1. Process: machines on the way turn items into products that sell for more\n1. Sell: the truck loads the yard, leaves, and you get paid when it returns\n1. Grow: spend money on upgrades, company level and research, and dig deeper\n# First goals\n- Bake soil into bricks and sell them\n- Upgrade the truck and forklift so they carry more\n- Raise the company to level 2 and break bedrock 0 at 15m (new resources appear)\nNote: When stuck, check the messages and cards that appear on screen.'],
      ctrl: ['Controls', '>Drag to move around; place things from the bottom tabs.\nMove: drag with a finger or the mouse\nZoom: two fingers, Ctrl+wheel or the zoom buttons\nOverview: the Map button\nPlace: open a drawer from the bottom tabs (Build, Research, Upgrade, Info) and pick a tool; tap it again to put it down\nPlaced things: tap to turn, upgrade or remove\nMore room: the top-right button hides the header and menu'],
      dig: ['Digging', '>Place a drill underground and items come out of the opening at its back.\n# Drills\n- Place them underground; they can replace soil next to a tunnel\n- Mined items come out at the back\n- One cell is 3m\n# Bedrock\n- Every five normal layers there is hard bedrock (bedrock 0 at 15m, then every 18m)\n- Upgrade the drill to break it; the upgrade limit rises with company level\n- Deeper bedrock is much harder (a drill that breaks one in 20s needs about a day for the next)\n- Resources keep coming meanwhile, and breaking through gives a bonus\n# Resources\n- New resources appear below bedrock 1\n- Each cell holds a fixed number of items, so dig deeper to find more'],
      carry: ['Moving', '>Conveyors bring items up; forklifts and the truck take them to market.\n# Conveyor types\nConveyor: carries items forward\nSorter: sends picked items sideways (or everything else, after research)\nT-junction: splits left and right\n3-way, side splitter: share evenly in turn\nCrossing: lets two flows cross\n# On the surface\n- Items reaching the surface pile up there\n- Forklifts (they need a driver) bring them to the yard\n- The truck loads the yard, leaves, and you get paid when it returns'],
      make: ['Processing', '>Machines turn items into products that sell for more.\n# Machine rules\n- Materials go in from any side but the front; products come out of the front\n- Machines with several recipes work on them in parallel\n- Up to 500 of each material wait inside; extra ones pass through\n- "Eject materials" in the menu empties a machine\n# Selling higher\n- The more steps of processing, the higher the price (the Assembler is the last step)\n- Upgrades (bottom tab) also raise resource prices'],
      worker: ['Workers', '>Workers walk to drills and machines and run them.\n# Hire and grow\n- Hire at the office (the staff limit rises with company level)\n- They level up by working (not while idle)\n- Wages are monthly, higher for senior staff and bigger companies\n# Without a worker\n- Machines and forklifts stop (the Automation research lets them move a little)\n- Drills also stop until you research Auto drill\n# When tired\n- Tired workers rest in the office break room\n- A vending corner or shower room lets them take a break on the spot'],
      grow: ['Growing', '>Grow your company with company level, upgrades and research.\nCompany level: raise it at the office. New machines and research appear (a card shows them), and the staff limit, forklift count and drill upgrade limit go up\nUpgrades: the bottom tab. Spend money to level up drills, machines, conveyors, the truck and forklifts, and raise prices. You can also tap a placed thing\nResearch: at the Lab. Takes time; gives advanced machines, surface facilities and company skills. Faster with researchers\n# The Lab\n- You can build it from company level 2 (Build → Facilities)\n- Up to 6 lab rooms\nNote: Many machines and tools become available as the company level rises, without research.'],
      money: ['Money', '>You get paid when the truck returns.\n- If you are short of money with no sales, the bank lends you some (repaid from sales)\n- The small "+..." and "-..." next to your funds show money coming in and going out\n- Info shows charts of your business\n- The game saves automatically'],
      oil: ['Oil & hot springs', '>Digging out deep cells may reveal hot springs or oil.\n# Where\n- Hot springs below bedrock 3, oil also below bedrock 4\n- Nothing can be built on a source\n# Pipes\n- Run pipe along cell edges from a corner of the source to a bottom corner of the facility that uses it\n- Any edge of a dug cell works, even next to conveyors and machines\n- One network carries only hot water or only oil (use a Pipe crossing to cross)\n- Pipes unlock with the hot spring, power plant or refinery research\n# Surface facilities\nHot spring: uses hot water\nPower plant: uses either\nRefinery: uses oil\nNote: Surface facilities run faster with workers. Short of land? The Buy land research makes room.'],
      depth: ['Where resources appear', ''],
      items: ['Buildings & items', ''],
      home: ['Home Screen', '>Put the game on your phone home screen to play full screen like an app (free).\niPhone: Safari Share button [share] → "Add to Home Screen" → "Add"\nAndroid: Chrome [menu] at the top right → "Add to Home screen" (or "Install app")\nComputer: the install icon at the right of the Chrome/Edge address bar\nNote: You can also open the steps from "Add to Home Screen" on the title screen.'],
    },
  },
};
const HELP3_FIG = { greet: 'greet', flow: 'flow', ctrl: 0, dig: 1, carry: 2, make: 3, worker: 4, grow: 5, money: 6, oil: 7 };
const HELP3_REL = { flow: ['ctrl', 'dig'], dig: ['depth', 'carry'], carry: ['make'], make: ['items', 'money'], worker: ['grow'], grow: ['worker'], oil: ['items'] };

for (const l of ['hira', 'en']) for (const k of Object.keys(TXT.kanji)) if (TXT[l][k] === undefined) TXT[l][k] = TXT.kanji[k];
// 中の言葉（研究の名前・管理メニューなど）も、足りない物は漢字の言葉で補う
for (const l of ['hira', 'en']) for (const k of Object.keys(TXT.kanji)) {
  const v = TXT.kanji[k];
  if (v && typeof v === 'object' && !Array.isArray(v) && TXT[l][k] !== v) for (const k2 of Object.keys(v)) if (TXT[l][k][k2] === undefined) TXT[l][k][k2] = v[k2];
}

function loadLang() {
  try { const v = localStorage.getItem('saikutsu.lang'); if (TXT[v]) return v; } catch (e) { /* 保存できない環境 */ }
  const ls = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']).map(x => String(x).toLowerCase());
  return ls[0].startsWith('ja') ? 'kanji' : 'en';   // 端末のいちばん目の言語が日本語なら漢字、それ以外は英語（選び直したら覚える）
}
let lang = loadLang();
const tx = () => TXT[lang];

// ---- 状態 ----
let S;
const key = (c, r) => r * COLS + c;
const cOf = k => ((k % COLS) + COLS) % COLS;
const rOf = k => Math.floor(k / COLS);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inB = (c, r) => c >= S.landL && c <= S.landR && r >= 0;   // 自分の土地の中か
const isBelt = s => !!s && (s.type === 'conv' || s.type === 'sort' || s.type === 'sort2' || s.type === 'tee' || s.type === 'cross' || s.type === 'tri' || s.type === 'branch');
const isLineLike = s => isBelt(s) || (!!s && s.type === 'pipe');   // コンベア・パイプ：撤去・上書きを尋ねない
const isDrillTool = t => t === 'drill' || t === 'fdrill' || t === 'adrill';
const isStation = s => !!s && (s.type === 'drill' || (s.type === 'machine' && !(MACHINES[s.m] && MACHINES[s.m].noOp)) || isBelt(s));   /* v2.67：ホッパーは作業員がつかない */   // 作業員がつく物（コンベア類も）
const isYard = (c, r) => r === YARD_R && c === YARD_C;
const isOffice = (c, r) => r === YARD_R && (c === OFFICE_C || c === OFFICE_C + 1);
const isLab = (c, r) => S.lab.built && c === S.lab.c && r <= YARD_R && r >= YARD_R + 1 - Math.ceil(0.95 + (labRooms() - 1) * 0.42 + 0.2);   // 増室して上に積んだ階も   // 研究所（1マス・地上のどこでも）
const labC = () => (S.lab.built ? S.lab.c : OFFICE_C + 1);
// 地上（施設の段）で空いているマス：施設どうしだけが重ならない。地下とはお互いに干渉しない
const facAt = c => S.fac.find(f => f.c === c);
const owned = c => c >= S.landL && c <= S.landR;
const surfaceFree = c => inB(c, YARD_R) && owned(c) && !isYard(c, YARD_R) && !isOffice(c, YARD_R) && !isLab(c, YARD_R) && !facAt(c);
const OFFICE_K = key(OFFICE_C + 1, YARD_R);   // 事務所の出入り口
// 元の資源（売値アップの倍率をどれに掛けるか）
const ROOT = { clay: 'soil', kawara: 'soil', pottery: 'soil', concrete: 'stone', glass: 'stone', copper: 'iron', copperBar: 'iron', copperPlate: 'iron', copperPot: 'iron', copperWire: 'iron', cable: 'iron',
  engine: 'iron', switchboard: 'iron', decoPanel: 'gold', lens: 'dia', telescope: 'dia', plastic: 'fuel', hose: 'fuel', silicon: 'dia', silicone: 'fuel', squeeze: 'fuel', drum: 'iron', drumHot: 'fuel', drumOil: 'fuel', paint: 'gold', yunohana: 'fuel', bathSalt: 'fuel', goldRc: 'gold', mansion: 'gold', bucket: 'fuel', rcCar: 'fuel', decoGravel: 'stone', rebar: 'iron', rcBlock: 'iron', window: 'iron', house: 'iron', kintsugi: 'gold', glasses: 'dia',
  ironPlate: 'iron', ironPot: 'iron', wireMesh: 'iron', steel: 'iron', steelPart: 'iron', coal: 'fuel', quartz: 'dia', luxGlass: 'dia', silver: 'gold', silverBar: 'gold', silverware: 'gold', goldTile: 'gold',
  goldDust: 'gold', soil: 'soil', brick: 'soil', stone: 'stone', gravel: 'stone', tile: 'stone', glossTile: 'stone', iron: 'iron', ironbar: 'iron', tool: 'iron', wire: 'iron',
  gold: 'gold', goldbar: 'gold', jewel: 'gold', goldleaf: 'gold', dia: 'dia', diaClean: 'dia', diaCut: 'dia', gem: 'dia', decoIron: 'dia', decoGold: 'dia', fuel: 'fuel',
  ammonite: 'dia', fossil: 'dia', haniwa: 'dia', rareMin: 'dia', relic: 'dia', mummy: 'dia' };
const ROOT_ORDER = ['soil', 'stone', 'iron', 'gold', 'dia', 'fuel'];
const rootOf = it => ROOT[it.k === 'bag' || it.k === 'crate' ? it.of : it.k] || 'soil';
const PRICE_BASE = { soil: 120, stone: 160, iron: 350, gold: 900, dia: 2200, fuel: 1500 };   // 売値アップ1回目の値段
const priceLv = r => (S.priceLv && S.priceLv[r]) || 0;
const priceMul = r => Math.pow(BAL.priceUpMul, priceLv(r));                                         // 1回ごとに1.15倍
const priceCost = r => Math.round(PRICE_BASE[r] * Math.pow(BAL.priceCostG, priceLv(r)) * TUNE.resCost / 10) * 10;
const itemVal = it => Math.round((it.v !== undefined ? it.v : ITEMS[it.k].v) * TUNE.price * priceMul(rootOf(it)) * brandMul());   // 売値（調整の倍率・売値アップつき）
function priceUp(r) {
  const c = priceCost(r);
  if (S.money < c) { say(tx().noMoney); return; }
  spend(c, BED + 0.5, YARD_R); S.priceLv = S.priceLv || {}; S.priceLv[r] = priceLv(r) + 1;
}
const grpOf = s => (s === 'truck' || (s && s.type === 'truck') ? 'truck' : s.type === 'fork' ? 'fork' : s.type === 'drill' ? 'drill' : isBelt(s) ? 'belt' : 'machine');
const lvOf = s => (s === 'truck' ? (S.fleet.length ? Math.min(...S.fleet.map(x => x.lv || 0)) : S.truck.lv) : s.lv);   // v2.40：'truck'＝いちばん低い車
const valOf = s => lvVal(grpOf(s), lvOf(s));
const sk = id => (S.skills[id] || 0);
const lvCap = g => (g === 'belt' ? BELT_CAP.length - 1 : LV[g].cap);   // レベルの上限
const BELT_CAP = [5, 8, 10, 14, 20, 25, 30, 40, 50, 60];   /* v2.87：10段 */   // v2.34：最大レベルは60（100だと詰まりの悩みが無くなる）   // v0.98：最大レベルも100まで（無制限はやめる）   // コンベア1マスに同時に乗る数（レベルごと。最大レベルは無制限）
const beltCap = s => BELT_CAP[Math.min(s.lv || 0, BELT_CAP.length - 1)];
const beltHard = s => 600;   /* v2.54：1マスにこれ以上は入れない数（レベルに関係なく600。渋滞の見た目は残し、ループで何千個もたまって重くなるのだけ止める。キノメノ） */
const beltFull = (c, r) => { const t = S.st.get(key(c, r)); return !!t && isBelt(t) && (beltN.get(key(c, r)) || 0) >= beltHard(t); };
// 時間の速さ：最初は×1だけ。スキルで増える（管理メニューの×16はテスト用）
function speeds() { const a = autoLive ? [1, 2, 4, 8] : [1, 1.5, 2, 2.5].slice(0, 1 + sk('speed')); if (!autoLive && S && sk('slowLife')) a.push(0.5); if (S.adminFast || autoLive) a.push(16); return a; }   // v1.01：研究で手に入る速さは2.5倍まで（自動プレイを見る間は16倍まで）
const drainMul = () => [1, 0.88, 0.78][sk('welfare')];   /* v2.99：後半も疲れて休むように弱めた（前は 0.75・0.5） */                         // 福利厚生：疲れにくい
// 会社レベル：表の先も上限なし。値段はインフレ（3倍ずつ）、定員は1.3倍ずつ、フォークリフトは1台ずつ、休憩は0.25ずつ
const offLast = a => a[a.length - 1];
const offCost = lv => { if (lv < OFFICE_LV.cost.length) return OFFICE_LV.cost[lv]; const n = lv - OFFICE_LV.cost.length + 1, n2 = Math.max(0, lv - BAL.offCostFrom + 1); return Math.round(offLast(OFFICE_LV.cost) * Math.pow(BAL.offCostG, n - n2) * Math.pow(BAL.offCostG2, n2) / 1000) * 1000; };   /* v3.18：会社Lv16 から先は ×2.5（前はずっと ×3。Lv25 が 571T → 92.3T） */
const offCap0 = lv => (lv < OFFICE_LV.cap.length ? OFFICE_LV.cap[lv] : Math.round(offLast(OFFICE_LV.cap) * Math.pow(BAL.offCapG, lv - OFFICE_LV.cap.length + 1)));
const offCap = lv => { const b = offCap0(lv), n = S ? sk('conne') : 0; return Math.min(BAL.capMax, b + n * Math.max(2, Math.round(b * BAL.conneP))); };   // コネ採用で増える   // 定員は200人まで（重くならないように）
const offForks = lv => (lv < OFFICE_LV.forks.length ? OFFICE_LV.forks[lv] : offLast(OFFICE_LV.forks) + (lv - OFFICE_LV.forks.length + 1));   // v2.24：5から先は1台ずつ（会社レベル11で14台）   // v0.98：1台で運べる数が減ったので、台数を多く
const offRest = lv => (lv < OFFICE_LV.rest.length ? OFFICE_LV.rest[lv] : offLast(OFFICE_LV.rest) + 0.25 * (lv - OFFICE_LV.rest.length + 1));
const brandMul = () => Math.pow(BAL.brandMul, Math.floor((S.office.lv + 1) / 10));   // 会社レベル10・20…ごとに、売値が上がる（ブランド力）
const BONUS_STAM = { '-1': 0.9, 0: 1, 1: 1.15, 2: 1.3 }, BONUS_WALK = { '-1': 0.95, 0: 1, 1: 1.05, 2: 1.1 };   // v1.79：ボーナスの効き目（無し＝0が普通・ふつう＝1・はずむ＝2で体力に割り増し・業績不振で出なかった＝-1で少し落ちる）
const bonusLv = () => (S && S.bonusFx && S.month < S.bonusFx.until ? S.bonusFx.lv : 0);
const restRes = () => [1, 1.25, 1.5][sk('welfare')] * (sk('garden') ? 1.1 : 1);   /* v2.99：休憩が速くなる分を弱めた（前は 1.5・2、庭園1.2） */   /* v2.54：休憩を速くする研究の分だけ（会社レベルでは速くならない） */
const restTime = w => BAL.restSec * (1 + BAL.restLv * Math.min(w.lv || 0, 10));   /* v3.17：Lv0は10秒で満タン。Lvが上がるほど休憩が長い（Lv10で15秒） */
const restMul = () => [1, 1.25, 1.5][sk('welfare')] * offRest(S.office.lv) * (sk('garden') ? 1.1 : 1); // 休憩の速さ（屋上庭園で少し速い）
const newTruck = phase => ({ type: 'truck', op: null, load: 0, value: 0, phase, t: 0, acc: 0, lv: S && S.fleet && S.fleet.length ? Math.min(...S.fleet.map(x => x.lv || 0)) : (S && S.truck ? S.truck.lv : 0) });   // v2.40：1台ずつレベル（新しい車は、いちばん低い車と同じ）
const truckCapOf = t => lvVal('truck', t && t.lv !== undefined ? t.lv : (S.truck ? S.truck.lv : 0));   // v2.40：その車の積める数
const syncTruckLv = () => { if (S.fleet.length) S.truck.lv = Math.min(...S.fleet.map(x => x.lv || 0)); };   // 共有のレベル（＝いちばん低い車）。絵・AI・案内用
const lowTruck = () => S.fleet.reduce((a, x) => (!a || (x.lv || 0) < (a.lv || 0) ? x : a), null);

// ■をつくる（中身は見えない）
// 硬さ（1個出すのに必要な削る量）：浅い所はやわらかく、深いほどどんどん硬くなる（放置しても進みにくい→強化したくなる）
// 1マスを掘りきるのに要る力の合計（v0.79）
// 岩盤0（5m）＝ドリルLv3で約20秒。次の岩盤は、その4300倍（同じドリルで約24時間）
// 岩盤と岩盤の間の地面：上の岩盤と同じ硬さから始まり、次の岩盤の真上で約19倍まで（BAL.zoneHard）、だんだん硬くなる
const ROCK_HP0 = 56, ROCK_G = 4300;   // v1.08：岩盤を20秒で破るドリルで、次の岩盤は約24時間（約21レベル）に戻す   // v1.04：次の岩盤は約17倍（ドリルで約7レベル）。前は4300倍（約21レベル・同じドリルで24時間）   // v0.95：ドリルLv3（作業員つき）で岩盤0が約20秒になるように
const rockHp = n => ROCK_HP0 * Math.pow(ROCK_G, n - 1);   // 岩盤（中の番号n：1＝5m）
const itemHpAt = d => { const hp = cellHp(Math.max(0, d)) * TUNE.hard; return hp / Math.min(BAL.itemMax, Math.max(14, Math.round(hp / BAL.itemHp))); };   // v2.33：その深さの普通の地面で、1個出すのに要る力（makeBlock と同じ数え方）
const emitHp = d => BAL.itemHp * TUNE.hard * (d < 5 ? 1 : Math.pow(ROCK_G, BAL.emitExp * (d - 5) / 6));   // v2.33：資源1個ぶんの力。深さで伸びるが、硬さ（岩盤ごとに4300倍）よりゆるやか
function cellHp(d) {
  if (d < layerDepth(1)) return 14 * Math.pow(40 / 14, d / layerDepth(1));   // 最初の岩盤まで：やわらかい
  let n = 1; while (layerDepth(n + 1) <= d) n++;
  const f = (d - layerDepth(n)) / (layerDepth(n + 1) - layerDepth(n));
  return rockHp(n) * Math.pow(ROCK_G, BAL.zoneHard * f);
}
function makeBlock(r) {
  const d = r - SKY, ly = layerAt(d);
  if (ly) {   // 硬い岩盤（掘削レベルが無いと、とても遅くしか掘れない）
    return { mat: 'rock', layer: ly, ore: null, yieldN: 4, left: 4, h: rockHp(ly) * TUNE.hard / 4, p: 0 };
  }
  const stone = d >= 5 && Math.random() < clamp(0.04 + 0.02 * d, 0, 0.6);   // 岩盤0（5m）より上は土だけ
  const ore = oreRoll(d), O = TUNE.ore;
  const yieldN = Math.round(Math.min(30, 14 + Math.floor(d / 4)) * TUNE.yield);   // 1マスから出る数（たくさん出て、コンベアがにぎやかに）
  const hp = cellHp(d) * TUNE.hard * (stone ? 1.3 : 1), yN = Math.min(BAL.itemMax, Math.max(yieldN, Math.round(hp / BAL.itemHp)));   // 硬いマスほど、たくさん出る（稼ぎはドリルの力で決まる）
  const h = hp / yN;   // 1つ出すのに要る力
  const y2 = Math.random(), pocket = d > BR(4) && y2 < BAL.oilP * 1.6 * O ? 'oil' : d > BR(3) && y2 < BAL.hotP * O ? 'hot' : null;   // v1.48：温泉は岩盤3・石油は岩盤4の下から（石油は1.6倍出やすく）   // 掘り抜くと湧き口になる
  return { mat: stone ? 'stone' : 'soil', ore, yieldN: yN, left: yN, h, p: 0, pocket, d, sd: Math.random() };   // v2.23：深さとマスの個性（sd）も持つ（1個ごとに、その層で出る物すべてを混ぜるため）
}
// その深さで鉱石が入っているか（入っていなければ null）
// 段階1(〜10m)：鉄が少し／段階2(10〜30m)：鉄が多く・金が少し／段階3(30〜50m)：金が多く・ダイヤが少し／段階4(50m〜)：ダイヤが多く
function oreRoll(d) {
  const O = TUNE.ore;
  const list = [   // 珍しい物から順に（v0.83：粘土 5〜15m・銅 10m〜・石炭 20m〜・石英 30m〜・銀 40m〜）
    // v1.04：岩盤ごとに出始める（鉄・粘土＝岩盤1の下・銅＝2・金＝3・石炭＝4・石英＝5・銀＝6・ダイヤ＝7）
    ['dia', (d <= BR(7) ? 0 : d <= BR(9) ? BAL.diaP30 : BAL.diaP50) * (1 + 0.1 * sk('diaUp'))],   // 暗闇の光
    ['silver', d <= BR(6) ? 0 : BAL.silverP],
    ['gold', (d <= BR(3) ? 0 : d <= BR(5) ? BAL.goldP10 : BAL.goldP30) * (1 + 0.1 * sk('goldUp'))],   // 金の匂い
    ['quartz', d <= BR(5) ? 0 : BAL.quartzP],
    ['copper', d <= BR(2) ? 0 : d <= BR(6) ? BAL.copperP : BAL.copperP / 2],
    ['coal', d <= BR(3) ? 0 : BAL.coalP],   // v1.48：岩盤3の下から
    ['iron', d <= BR(1) ? 0 : d <= BR(3) ? BAL.ironP5 : BAL.ironP10],
    ['clay', d <= BR(1) ? 0 : d <= BR(3) ? BAL.clayP : BAL.clayP * 0.15],   /* v2.57：深い層でもまれに（家に要る瓦が作れなくなる詰みを防ぐ。キノメノ81） */
  ];
  let x = Math.random();
  for (const [k, pr] of list) { const q = pr * O; if (x < q) return k; x -= q; }
  return null;
}
function oreFrom(b) {
  if (S && S.t3 && S.t3.wantStone && b.mat !== 'rock') { S.t3.wantStone = 0; return 'stone'; }   /* v3.11：案内「灰色の資源は石です」で、次の1個は必ず石 */
  if (b.mat === 'rock') {   // 岩盤：その深さの普通のマスと同じ割合で出る（浅い所はほとんど土）
    const d = layerDepth(b.layer), o = oreRoll(d);
    if (o && Math.random() < 0.5) return o;
    return d >= 5 && Math.random() < clamp(0.04 + 0.02 * d, 0, 0.6) ? 'stone' : 'soil';
  }
  const share = { iron: 0.6, gold: 0.5, dia: 0.4, clay: 0.6, copper: 0.55, coal: 0.6, quartz: 0.4, silver: 0.45 };   // v0.72：鉱石のマスから出る鉱石の割合を多く
  if (b.d === undefined) return b.ore && Math.random() < share[b.ore] ? b.ore : b.mat;   // 深さを持たない古いマス（念のため）
  const mx = cellMixOf(b); let x = Math.random() * mx.sum;
  for (const [k, w] of mx.ws) { if (x < w) return k; x -= w; }
  return b.mat;
}
// v2.23：マスの中身の割合（その層で出る物は全部入る。割合はマスごとにばらつく）
// 例：土50%・鉄30%・石10%・銅5%・石炭2%・金やダイヤは少し。出始める岩盤より上の物は0（珍品は割合に入れず、掘りきった時にまれに出るまま）
const mixCache = new WeakMap();
function cellMixOf(b) {
  const mk = sk('diaUp') + ',' + sk('goldUp') + ',' + TUNE.ore; let m = mixCache.get(b); if (m && m.mk === mk) return m;   /* v2.64：研究（金・ダイヤが出やすい）を取ったら計算し直す（前は一度計算したマスが研究前のままだった） */
  const d = b.d, O = TUNE.ore, sd = b.sd === undefined ? (b.sd = Math.random()) : b.sd;
  const rnd = i => { const v = Math.sin((sd * 997 + i * 31.7) * 12.9898) * 43758.5453; return v - Math.floor(v); };   // マスごとに決まった乱数
  const share = { iron: 0.6, gold: 0.5, dia: 0.4, clay: 0.6, copper: 0.55, coal: 0.6, quartz: 0.4, silver: 0.45 };
  const P = { dia: (d <= BR(7) ? 0 : d <= BR(9) ? BAL.diaP30 : BAL.diaP50) * (1 + 0.1 * sk('diaUp')), silver: d <= BR(6) ? 0 : BAL.silverP,
    gold: (d <= BR(3) ? 0 : d <= BR(5) ? BAL.goldP10 : BAL.goldP30) * (1 + 0.1 * sk('goldUp')), quartz: d <= BR(5) ? 0 : BAL.quartzP,
    copper: d <= BR(2) ? 0 : d <= BR(6) ? BAL.copperP : BAL.copperP / 2, coal: d <= BR(3) ? 0 : BAL.coalP,
    iron: d <= BR(1) ? 0 : d <= BR(3) ? BAL.ironP5 : BAL.ironP10, clay: d <= BR(1) ? 0 : d <= BR(3) ? BAL.clayP : BAL.clayP * 0.15 };
  const PREC = { dia: 1, gold: 1, silver: 1 };   // 貴重な物は少なめ
  const ws = []; let i = 0, ores = 0;
  for (const k of Object.keys(P)) {
    i++; if (!(P[k] > 0)) continue;
    let w = P[k] * O * (0.3 + 1.4 * rnd(i)) * 0.35 * (PREC[k] ? 0.5 : 1);   // その層の割合どおり（マスごとに0.3〜1.7倍）
    w = Math.max(w, 0.004);                                                    // 出る層なら必ず少しは出る
    if (k === b.ore) w += share[k] * 0.6;                                      // マスの主な鉱石は多め
    ws.push([k, w]); ores += w;
  }
  const rest = Math.max(0.15, 1 - ores), sp = d >= 5 ? clamp(0.04 + 0.02 * d, 0, 0.6) : d >= 1 ? 0.2 : 0;   // 残りは土と石（石のマスは石が多め）   /* v3.11：浅い所（深さ1〜4）の土からも石が1割（案内で「土だけを機械へ」の意味が分かるように。深さ0の手掘りは土だけ） */
  const stoneW = rest * (b.mat === 'stone' ? Math.max(0.5, sp) : sp * 0.5);
  if (stoneW > 0) ws.push(['stone', stoneW]);
  ws.push(['soil', rest - stoneW]);
  m = { ws, sum: ws.reduce((a, [, w]) => a + w, 0), mk };
  mixCache.set(b, m); return m;
}
// 鉱脈：これから作る地面の少し先まで、鉱脈の中心を決めておく（10段に1つくらい）
function makeVeins(upto) {
  S.veins = S.veins || [];
  let r = Math.max(S.veinTo || 0, SKY + 6);
  while (r < upto) {
    const rr = r + Math.floor(Math.random() * 10), d = rr - SKY;
    const ks = [...(d > BR(1) ? ['iron'] : []), ...(d > BR(1) && d <= BR(3) ? ['clay'] : []), ...(d > BR(2) ? ['copper'] : []), ...(d > BR(3) ? ['gold'] : []), ...(d > BR(3) ? ['coal'] : []), ...(d > BR(5) ? ['quartz'] : []), ...(d > BR(6) ? ['silver'] : []), ...(d > BR(7) ? ['dia'] : [])];   // v1.04：岩盤1より上に鉱脈は無い
    if (ks.length && !layerAt(d)) S.veins.push({ c: Math.floor(Math.random() * COLS), r: rr, k: ks[Math.floor(Math.random() * ks.length)], rad: 2 + Math.floor(Math.random() * 2) });
    r += 10;
  }
  S.veinTo = r;
}
// そのマスに鉱脈の出やすさがあれば [資源, 強さ0〜1]（中心ほど強い）
function veinAt(c, r) {
  for (const v of S.veins || []) {
    const dd = Math.hypot(c - v.c, r - v.r); if (dd > v.rad + 0.5) continue;
    return [v.k, 1 - dd / (v.rad + 1), v];
  }
  return null;
}
/* v2.65（70）エンディング用の、のべの数字（この版から数える。前のセーブは読み込んだ時の数から） */
const life = () => S.life || (S.life = { since: S.time || 0, belt: 0, hired: 0, quit: 0, wage: 0, dug: 0, fac: {} });
const lifeFac = f => { const L = life(); L.fac[f] = (L.fac[f] || 0) + 1; };
function veinDug(c, r) {
  life().dug++;   // v2.65：掘ったマスの数（人・ドリル・留守の間も）   // 鉱脈のマスを掘った：その鉱脈は色が見えるようになる（初めての時は「鉱脈だ！」）
  const vn = S.veins && S.veins.length ? veinAt(c, r) : null; if (!vn || vn[2].found) return;
  vn[2].found = true;
  if (catchBusy || autoBusy) return;
  let best = null, bd = 4;
  for (const w of S.workers) { const d = Math.hypot(w.x - (c + 0.5), w.y - (r + 0.5)); if (d < bd) { bd = d; best = w; } }
  if (best) bubble(best, tx().veinFound, 2.6);
}
function row(r) {
  let a = S.rows.get(r);
  if (!a) {
    a = [];
    if (r >= SKY && r + 4 > (S.veinTo || 0)) makeVeins(r + 30);
    for (let c = 0; c < COLS; c++) {
      const b = r < SKY ? null : makeBlock(r);
      const vn = b && b.mat !== 'rock' && veinAt(c, r);
      if (vn && Math.random() < 0.3 + 0.65 * vn[1]) b.ore = vn[0];   // 鉱脈の中心はほとんど鉱石
      a.push(b);
    }
    S.rows.set(r, a);
  }
  return a;
}
const blk = (c, r) => (r < 0 ? null : row(r)[c]);
const digCost = b => Math.round((10 + Math.sqrt(b.h * b.yieldN) * 6) * TUNE.digCost);  // 掘削の費用（硬いほど高い。v0.85：硬さの平方根で、上がりすぎない）

// ---- 作業員 ----
// 作業員：見た目の個性は出さず「Lv」で管理。内部で少しだけばらつき（体力 vs・腕 vt）
const maxStamina = w => Math.round((60 + 1.8 * Math.min(w.lv, 10)) * (w.vs || 1) * (w.boss ? 10 : BONUS_STAM[bonusLv()]));   // 働ける秒数（v1.77：社長は一般の作業員の10倍・v1.79：ボーナスで割り増し）
const techFactor = w => (1 + 0.15 * w.lv) * (w.vt || 1);              // 作業の速さ
function addWorker(lv) {
  const w = {
    id: ++S.wid, lv, exp: lv ? LV_EXP[lv - 1] : 0, vs: rand(0.9, 1.1), vt: rand(0.92, 1.08),
    stamina: 0, state: 'idle', x: OFFICE_C + 1.5, y: YARD_R + 0.5, path: [], target: null,
  };
  w.stamina = maxStamina(w); w.pf = profPick();   /* v2.70：プロフィールはランダム */
  S.workers.push(w); life().hired++;   // v2.65：のべの従業員
  return w;
}
// 社長：特別な作業員（雇える人数に数えない・辞めない・給料0）。会社が大きくなると、じわじわ太る
function addBoss() { const w = addWorker(0); w.boss = true; w.stamina = maxStamina(w); S.bossWork = true; S.bossFat = 0; return w; }
const bossOf = () => S.workers.find(w => w.boss);
const bossFatTarget = () => Math.min(1.2, BAL.bossFatPer * S.office.lv);                  // 会社レベルごとに13%ずつ横に（目標）
function updateBoss(dt) {
  const b0 = bossOf(), onSite = !!(b0 && S.bossWork && (b0.state === 'work' || b0.state === 'toWork' || b0.state === 'drive'));
  if (onSite) { S.bossFat = Math.max(0, (S.bossFat || 0) - dt * BAL.bossFatRate * 0.35); return; }   // v2.38：現場で働いている間は、ゆっくりやせる（太るより痩せる方が難しい）
  const t = bossFatTarget();
  S.bossFat = (S.bossFat || 0) + Math.sign(t - (S.bossFat || 0)) * Math.min(Math.abs(t - (S.bossFat || 0)), dt * BAL.bossFatRate);   // 1分で0.6%ずつ（あれ？太ってない？）
}
// 作業員のレベルの上限：8（人間国宝見学で+2ずつ）。8の先に要る経験は1.3倍ずつ
const maxWorkerLv = () => 10;   /* v2.88：最大Lv10（前は上限なし） */
const expNeed = lv => (lv < LV_EXP.length ? LV_EXP[lv] : Math.round(LV_EXP[LV_EXP.length - 1] * Math.pow(1.3, lv - LV_EXP.length + 1)));
const hireLv = () => Math.min(2, sk('hr'));   // 契約金の段（人事力で上がる）
const HIRE_ODDS = [[0.1, 0], [0.25, 0.05], [0.4, 0.15]];   /* v2.88：人事力の段ごとの、Lv1・Lv2の人が来る確率（前は人事力でLv1→Lv2に決まっていた） */
const hireOdds = () => HIRE_ODDS[Math.min(2, sk('hr'))];
const hireRoll = () => { const [p1, p2] = hireOdds(), r = Math.random(); return r < p2 ? 2 : r < p2 + p1 ? 1 : 0; };
function gainExp(w, dt) {
  if (w.dog) return;   // v3.15：手伝いの犬は Lv0 のまま
  if (!w.ex) w.ex = 0.7 + Math.random() * 0.6;   // 覚えの速さ（人ごと。レベルがばらける）
  w.exp += w.ex * dt * (sk('veteran') ? 2 : 1) * (1 + 0.25 * sk('treasure'));   // 人間国宝見学：経験がたまる速さ+25%ずつ
  if (w.lv < maxWorkerLv() && w.exp >= expNeed(w.lv)) { w.lv++; w.stamina = Math.min(w.stamina + 10, maxStamina(w)); bubble(w, 'Lv' + w.lv + '!'); }   // v0.97：頭の上に吹き出し
}

// v2.32：ゲームの状態を丸ごと入れ替えた時（新しく始める・つづきから・ロード・読み込み）、控えを全部捨てる。
// 控えは「置いた物の数と変更回数」で作り直しを決めていたので、同じセーブを読み直すと数字がそろってしまい、前の工場の控えが残っていた
// （つづきからでドリルが止まり、作業員が事務所に帰り、資源が減っていった）
function resetCaches() {
  typeLists = { stamp: '', mach: [], drill: [] }; stKeyMap = new Map(); stKeyStamp = '';
  litKey = ''; lampVer++; boardCache = { sig: '', set: new Set() }; pipeVer++; pnCache = { sig: '', nets: [], at: new Map(), wells: new Map() };
  netCache = { ver: -1, info: new Map() }; pathCache.ver = -1; digCache.ver = -1;
  if (S && S.st) { const n = fixDrillGaps(); if (n) setTimeout(() => say(tx().convFixed(n), 6000, 'good'), 1500); }
  if (S && S.items && S.items.length > 2000) trimJams();
  if (S && S.fleet) for (const t of S.fleet) delete t.say;   /* v2.55：前の版のトラックの一言（実際の時計の値）が残っていると、しゃべり続ける */
  if (S && S.workers) for (const w of S.workers) delete w.bub;
  if (S && S.money < -1000) S.money = BAL.awayCushion;   /* v2.52：前の版の留守中の見積もりでマイナスになった資金は、+5,000 から（0からは気の毒） */
}
function trimJams() {   /* v2.54：前の版で、ループになったコンベアに何千個もたまったセーブ：上限を超えた分をまとめて売る（重さの原因） */
  const per = new Map();
  for (const it of S.items) { const k = key(Math.floor(it.x), Math.floor(it.y)); (per.get(k) || per.set(k, []).get(k)).push(it); }
  let n = 0, v = 0; const drop = new Set();
  for (const [k, list] of per) { const t = S.st.get(k), cap = t && isBelt(t) ? beltHard(t) : 60; if (list.length <= cap) continue; for (const it of list.slice(cap)) { drop.add(it); n++; v += itemVal(it); } }
  if (!n) return;
  S.items = S.items.filter(it => !drop.has(it)); v = Math.round(v);
  S.money += v; S.stats.saleTotal += v; addHist(tx().jamSold(fmt(n), fmt(v)));
  setTimeout(() => say(tx().jamSold(fmt(n), fmt(v)), 8000, 'good'), 2000);
}
function fixDrillGaps() {   /* v2.52：前の版で、お金が足りずにコンベアが途切れたドリル（真上に、掘った空きマスが続いてからコンベア）を、無料の上向きコンベアでつなぎ直す */
  if (!S.opts || !S.opts.autoConv) return 0;
  let n = 0;
  for (const [k, s] of [...S.st]) {
    if (s.type !== 'drill' || s.dir !== 'down') continue;
    const c = cOf(k), gap = [];
    for (let r = rOf(k) - 1; r >= SKY; r--) {
      const k2 = key(c, r), t = S.st.get(k2);
      if (t) { if (gap.length && gap.length <= 12 && t.type !== 'drill') { for (const g2 of gap) S.st.set(g2, { type: 'conv', dir: 'up', lv: 0 }); n += gap.length; } break; }
      if (blk(c, r) !== null || S.elev[k2]) break;   /* 掘っていない所・エレベーターでは止める */
      gap.push(k2);
    }
  }
  if (n) S.stVer = (S.stVer || 0) + 1;
  return n;
}
function newGame() {
  resetCaches();
  S = {
    rows: new Map(),
    st: new Map(),      // 設備：key -> {type:'drill'|'conv'|'sort'|'machine', dir, lv, op?, ...}
    items: [],          // 資源レイヤー：{k, x, y, vy, lane, spd, ox, oy, tk, v?, of?}
    yard: [],           // ヤードに溜まった資源：{k, v?, of?, rx, ry}
    money: TUNE.startMoney,
    truck: { lv: 0 }, fleet: [Object.assign(newTruck('here'), { lv: 0 })],   // v2.45：はじめからはLv0（前は、まだ残っている前のゲームの車のレベルを受け継いでいた）   // トラック（レベルは共通）
    skills: {}, away2: 1, resN2: 1, researches: [], opts: { autoConv: true }, office: { lv: 0 }, adminFast: false, belt87: 1, co84: 1,
    workers: [], wid: 0, month: 0, elev: {}, lamps: {}, decos: {}, vends: {}, lids: {}, veins: [], veinTo: 0, museum: {}, seen: {}, seenRes: {}, seenIt: { soil: 1 },
    lab: { type: 'lab', built: false, op: null },   // 研究所
    unlock: { kiln: true },                         // 研究で使えるようになった物（クラッシャーは岩盤0を抜けると）
    time: 0,
    deepest: SKY + 1,   // 最初のドリルの深さ（5mの岩盤0より上から始まる）
    pops: [],
    dock: {},           // 地上に出て、フォークリフトを待っている資源（列ごと）
    forks: [],          // フォークリフト（最初から1台）
    digVer: 0,          // 地形が変わった回数（掘れる場所・歩ける道の再計算用）
    stats: { saleTotal: 0, costTotal: 0, ships: 0, cur: { sale: 0, cost: 0 }, months: [], hist: [], histT: 0 },
    reveal: false,
    sold: {}, priceLv: {},   // 売った物の数（'@資源'＝その系統を売った）・売値アップのレベル
    loan1: false,            // 最初の融資（1000）を受けたか
    stage: 1,           // 段階（岩盤を掘り抜くと上がる。新しい研究が出る）
    history: [],        // 会社の履歴（年月つき）
    moneyMark: 0,       // 資金の節目（履歴用）
    boost: { priceT: 0, wageM: 0, speedUntil: 0 }, mon2: 1, land1: 1,   // 取引の効果：売値2倍の残り秒・給料カットの残り月・速さ10倍の終わる時刻
    fac: [],            // 地上の施設 {type:'fac', f, c, op, t}
    pe: {}, px: {},   // v2.80：辺のパイプ・立体交差（前は pipes：マスのパイプ）   // v1.72：パイプの層（キー→{x:1 なら交差}）。掘ってあるマスなら、ほかの物と重ねて置ける
    cars: [],           // 温泉のお客さんの車
    landL: LAND0[0], landR: LAND0[1],   // 持っている土地（列の左端・右端）
    stVer: 0,           // 設備が変わった回数（パイプのつながりの再計算用）
    hp95: true, bed104: true,   // v1.34：新しいゲームは、古いセーブ用の作り直しをしない
  };
  // 最初は社長ひとり（自分）。給料0・赤いヘルメット。ほかの作業員は事務所で雇う
  addBoss();
  S.forks.push(Object.assign(newFork(), { x: PARK_X }));
  row(SKY)[OFFICE_C - 1] = null;   // 最初からドリルが1つ置いてある（左から2マス目の地下1段目）
  S.st.set(key(OFFICE_C - 1, SKY), { type: 'drill', tid: 'drill', dir: 'down', lv: 0, t: 0, hit: -99, op: null, no: 1 });
  S.drillNo = 1;
  addHist(tx().hStart);
  grantCheck(true);
  setYard(YARD_C0);
  resetCam();
}

// 設備を置けるマス
const isOpen = (c, r) => inB(c, r) && r >= SKY && blk(c, r) === null && !S.st.has(key(c, r));   // 地下の空いたマス
// 設置する道具を選んでいるか／そのマスに置けるか（ドリルは地上にも、コンベア・機械は地下だけ）
const isBuildTool = () => isDrillTool(tool) || tool === 'elev' || tool === 'lamp' || tool === 'vend' || tool === 'yard' || tool === 'conv' || tool === 'sort' || tool === 'sort2' || tool === 'tee' || tool === 'cross' || tool === 'tri' || tool === 'branch' || tool === 'machine' || tool === 'lab' || tool === 'pipe' || tool === 'pipex' || tool === 'pipeRm' || tool.startsWith('dc_') || isFacTool(tool);
// そのマスに置けるか
// ・研究所：地上の段、施設の無いマス
// ・ドリル：地下1段目より下。空いたマス、または地上とつながった穴の隣の土・石（上書きして置く）
// ・コンベア・機械：地下の空いたマス
function canPlaceAt(c, r) {
  if (tool === 'lab') return r === YARD_R && surfaceFree(c) && !S.lab.built;
  if (isFacTool(tool)) return r === YARD_R && surfaceFree(c);
  if (!inB(c, r) || r < SKY) return false;
  if (tool === 'machine' && machSel === 'adit' && (!layerAt(r - SKY) || !aditFree(c, r))) return false;   // v2.37：横穴掘削口は岩盤の段にだけ・1段に1つ（前は土を上書きして置くと何個でも置けた）
  { const rv = tutResv(); if (rv && c === rv.c && (r === SKY || (S.co0 && r === SKY + 1)) && tool !== 'pipe' && tool !== 'pipex') return false; }   // v1.92：焼成機の置き場所に取っておく
  if (tool === 'pipeRm') return false;
  if (tool === 'pipe' || tool === 'pipex') { const w0 = S.st.get(key(c, r)); return blk(c, r) === null && !(w0 && w0.type === 'well'); }   // v1.72：パイプは掘ってあるマスだけ（ほかの物と重なってよい）
  if (postOf(c, r)) return false;   /* v2.78：詰所の右のマス */
  const b = blk(c, r);
  if (S.tut && isDrillTool(tool) && (r !== SKY || !tutDrillOk(c))) return false;   // 31：はじめの手順の間、ドリルは地下1段目だけ   // v1.92：横に焼成機を置ける所だけ
  if (isDrillTool(tool) && b) return diggable().has(key(c, r));   // 岩盤にも置ける（レベル不足ならとても遅い）
  // 機械・コンベア類・パイプも、坑道に隣接した土なら上書きして置ける（中の資源はなくなる）。破れない岩盤は不可
  if (b && (tool === 'machine' || tool === 'vend' || tool === 'conv' || tool === 'sort' || tool === 'sort2' || tool === 'tee' || tool === 'cross' || tool === 'tri' || tool === 'branch' || tool === 'pipe')) return diggable().has(key(c, r)) && !(b.mat === 'rock' && false);
  const s0 = S.st.get(key(c, r));
  if (s0 && s0.type === 'well') return false;   // 温泉・油井の上には何も置けない
  if (tool === 'vend' && (s0 || (S.vends || {})[key(c, r)])) return false;   // 自販機は、物の無いマスだけ
  if (tool === 'machine' && machSel === 'adit' && !aditFree(c, r)) return false;
  if (tool === 'machine' && machSel === 'post') { const c2 = c + 1, k2 = key(c2, r); if (!postFree(c, r) || !inB(c2, r) || !owned(c2) || S.st.has(k2) || postOf(c2, r) || (S.vends || {})[k2]) return false; const b2 = blk(c2, r); if (b2 && !diggable().has(k2) && blk(c, r) !== null) return false; }   /* v2.78：右のマスも空いていること・1つの階に1つ */   // 横穴掘削口は、岩盤と岩盤の間に1つだけ
  return b === null;   // 何か置いてあっても上書きできる
}
// 落ちてきた資源が止まるマス（下に支えがある）
function isSolid(c, r) {
  if (c < S.landL || c > S.landR) return true;
  if (r < 0) return false;
  if (blk(c, r) !== null) return true;
  const s = S.st.get(key(c, r));
  return !!s && !isBelt(s);
}
// 資源を出せるマス（空いたマス・コンベア。地上なら そのままヤードへ）
function canPut(c, r) {
  if (!inB(c, r) || blk(c, r) !== null) return false;
  const s = S.st.get(key(c, r));
  return !s || (isBelt(s) && !beltFull(c, r));   /* v2.54：あふれたコンベアには出さない（機械は出口が詰まって待つ） */
}

// ---- 会社の履歴（お知らせ・節目を年月つきで） ----
function addHist(text) { S.history.push({ m: Math.floor(S.time / TUNE.month), t: text }); if (S.history.length > 400) S.history.shift(); }
// ---- 段階：岩盤を掘り抜いたら上がる。研究できる物が増える ----
// 研究ごとに、出てくる段階（無い物は段階1から）
// 段階1＝0〜5m（土だけ）・2＝5〜10m・3＝10〜20m・4＝20〜30m・5＝30〜40m・6＝40〜50m・7＝50〜60m・8＝60〜70m・9＝70m〜
// 行政の許可：この掘削レベルにする研究には、会社レベルが要る（キー＝研究後の掘削レベル、値＝要る会社レベル）
// 掘削レベル4＝岩盤3（30m）・6＝Lv5（50m）・8＝Lv7（70m）
const DIG_PERMIT = { 4: 3, 6: 4, 8: 5 };
const permitNeed = () => DIG_PERMIT[sk('digLv') + 1] || 0;           // 次の掘削レベルに要る会社レベル（0＝要らない）
const permitOk = () => coLv() >= permitNeed();
const RES_STAGE = { 'm:sieve': 2, 'm:roller': 4, 'm:caster': 4, 'm:glassF': 5, 'm:metalwork': 6, 't:lamp': 4, 'f:museum': 6, 't:elev': 3, 'm:adit': 2, 'sk:away': 2, 'sk:land': 2, 'm:smelter': 3, 't:tee': 3, 'sk:dragPlus': 3, 'm:bagger': 4, 'sk:yardPlus': 4,
  'm:factory': 4, 't:cross': 5, 't:fdrill': 5, batch: 5, 't:pipe': 5, 'f:spa': 5, 'f:power': 5,
  'sk:truck2': 6, 'sk:black': 6, 'sk:speeding': 6,
  'm:washer': 5, 'm:cutter': 5, 't:adrill': 7, 'sk:veteran': 7, 'f:refinery': 7, 'm:polisher': 7, 'm:drawer': 4, 'm:atelier': 8 };   // v0.51：ダイヤが出たら加工できるように・段階8を埋める
const SK_STAGE_VEIN = 5;   // 鉱脈探知は段階5から
const SK_NEW_STAGE = { secAdv: 3, autoHire: 2, autoUpg: 3, autoPrice: 3, goldUp: 3, diaUp: 5, newTech: 4, bored: 2, treasure: 4, statue: 3, garden: 3, conne: 3, sortPlus: 4, oilScan: 6 };   // 新しい研究が出る段階
const SK_STAGE = { speed: [3, 7, 9], welfare: [3, 7], hr: [4, 7], beltMax: [8, 9], labRoom: [3, 5, 7, 8, 9] };   // 段ごとに出てくる段階
// v1.04：会社レベル（画面の数字）で出る物。機械・道具は研究なしで使えるようになり、ほかは研究に出る
// 重要度の順に並べ、Lv2〜15に2つずつ（岩盤kの下の資源が出る会社レベルに、その資源の機械を合わせる）
/* v2.84：新しく足した物（バルブ・シャワー室・公園＝13、ホッパー・監督詰所＝14）を間に入れ、前の13以上は2つ後ろへ（1段の数を増やさない。キノメノ） */
const CO_UNLOCK = { 'sk:drillAuto': 0,   // v2.37：1レベルで「すぐ置ける物」2つ・研究2つまで（段ごとの研究も1つと数える）。会社Lv6までは加工機械は1つずつ。全部そろうのは会社Lv23
  'm:crusher': 2, 'sk:autoHire': 2,
  'm:sieve': 3, 'm:smelter': 3, 'sk:away': 3, 'sk:hr': 3,   // v2.39：破砕機→ふるい→溶鉱炉のラインを序盤で（キノメノ）
  't:vend': 4, 't:tee': 4, 'sk:bored': 4,
  'm:adit': 4, 't:branch': 5, 'sk:secAdv': 5, 'batch': 5, 'sk:forkLic': 5,   /* v2.57：教習所は会社Lv4→5（キノメノ65） */
  'm:bagger': 6, 't:elev': 6, 'sk:autoUpg': 6, 'sk:land': 6, 'sk:homeBtn': 6,
  'm:roller': 7, 'sk:autoPrice': 7,
  'm:drawer': 8, 't:lamp': 8, 'sk:vein': 8,
  't:sort2': 9, 't:tri': 9, 't:pipe': 9, 'f:spa': 9,   /* v2.58：パイプは、温泉・発電所・製油所のどれかの研究が終わった時（キノメノ21） */
  'sk:statue': 9,
  'm:factory': 10, 'm:glassF': 10, 'f:power': 10, 'm:hopper': 14,   /* v2.67：ホッパー */
  't:cross': 11, 'm:caster': 11, 'm:post': 14, 'sk:slowLife': 11, 'sk:slot2': 11,
  't:fdrill': 12, 'm:metalwork': 12, 'f:hc': 12, 'f:park': 13, 'm:valve': 13, 'm:shower': 13,   /* v2.68（30）噴水のある公園 */
  'm:chem': 15, 'm:washer': 15, 'sk:consult': 15, 'sk:goldUp': 15,
  'm:cutter': 16, 't:adrill': 16, 'sk:sortPlus': 16, 'sk:techPlus': 16,
  'm:assembler': 17, 'f:refinery': 17,
  'sk:newTech': 15, 'sk:yardPlus': 18, 'm:boxer': 18,   /* v2.66：箱詰め機 */
  'm:polisher': 19,   /* v3.19：ロケットの材料（レンズ・望遠鏡・金タイル）が会社Lv20でそろうように、研磨機 21→19・装飾工房 24→20。押し出された物は1段ずつ後ろへ（キノメノ） */
  'm:atelier': 20, 'sk:warehouse': 20,   /* v3.19：事務所倉庫（ロケットの入口）は会社Lv20で（前は上限のある研究が全部そろった時） */
  'sk:sortPlus2': 21, 'sk:veteran': 21,
  'sk:treasure': 22, 'f:museum': 22,
  'sk:black': 23, 'sk:aditPlus': 23,
  'sk:diaUp': 24, 'sk:garden': 24,
  'sk:speeding': 25, 'sk:oilScan': 25,
};
const CO_OLD84 = { 'm:hopper': 10, 'm:post': 11, 'm:valve': 12, 'm:shower': 12, 'm:chem': 13, 'm:washer': 13, 'm:cutter': 14, 't:adrill': 14, 'm:assembler': 15, 'm:boxer': 16, 'm:polisher': 19, 'm:atelier': 22 };   // v2.84 の前の解放レベル（読み込みの引っ込めに使う）
const CO_SK = { auto: [4, 11, 23], speed: [2, 8, 19], hr: [3, 10], welfare: [6, 17], labRoom: [2, 7, 12] };   /* v2.84：13以上は2つ後ろ */   // v2.37：解放をばらした表に合わせる   // 何段もある研究：段ごとの会社レベル
const coMaxLv = () => Math.max(...Object.values(CO_UNLOCK), ...Object.values(CO_SK).flat(), ...Object.values(DECO_LV), FAN_LV, BOARD_LV);   // v2.58：新しい解放がある最後の会社レベル
const coLv = () => S.office.lv + (S.co0 ? 0 : 1);   // v2.46：新しい案内で始めたゲーム（S.co0）は、解放が1段うしろ（レベル0は掘るだけ・1で焼成機と仕分け・2で研究所など）
const tut1On = () => !!(S && (S.tut || (S.t3 && S.t3.p === 1)));   // v2.46：案内1の間（会長のお金・融資・余計な知らせは出さない）
const coCost = lv => (S && S.co0 ? (lv === 0 ? BAL.co0Cost : offCost(lv - 1)) : offCost(lv));   // v2.46：S.co0 は 300・600・2000…（今までのセーブは 600・2000…のまま）
const facOk = () => coLv() >= 2;   // 施設・研究所が使える（今までのセーブは会社レベル1から）
const SONG_SK = { song_piko: ['piko', 4], song_honobo: ['honobo', 8], song_inaba: ['inaba', 12], song_iseki: ['iseki', 16] };   /* v2.91：曲の研究（曲の id・出る会社レベル）。4%・へげへげ・人類は最初から */
const SONG_LINKS = [['TikTok', 'https://www.tiktok.com/@yurika_shimura'], ['Instagram', 'https://www.instagram.com/yurika_shimura'], ['YouTube', 'https://youtube.com/channel/UC7BzMC0krwQu44rbOWI6t8A']];   /* v2.92：志村ユリカさんの SNS［[名前, URL]…］（空の間はボタンを出さない） */
const SNS_SVG = {   /* v2.92：SNS の小さな印（絵文字でなく、線と面だけ。色は文字と同じ） */
  TikTok: '<path d="M8.5 2v8.3a2.3 2.3 0 1 1-2.3-2.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.5 2.2c.3 1.9 1.6 3.1 3.6 3.2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  Instagram: '<rect x="2" y="2" width="12" height="12" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8" r="2.8" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="11.6" cy="4.4" r=".9" fill="currentColor"/>',
  YouTube: '<rect x="1" y="3.2" width="14" height="9.6" rx="3" fill="currentColor"/><path d="M6.6 5.6v4.8L10.6 8z" fill="#fff"/>',
};
function snsIcons(cls) {   // 志村ユリカさんの SNS を印だけで並べる（押すと別タブ）
  const row = document.createElement('span'); row.className = 'snsIcons ' + (cls || '');
  for (const [nm, url] of SONG_LINKS) { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.title = nm; a.setAttribute('aria-label', nm); a.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${SNS_SVG[nm] || ''}</svg>`; row.append(a); }
  return row;
}
const songSkOf = id => Object.keys(SONG_SK).find(k => SONG_SK[k][0] === id);
const songOwned = id => { const k = songSkOf(id); return !k || !!(S && sk(k) > 0); };
const coNeedOf = id => { if (id.startsWith('sk:song_') && SONG_SK[id.slice(3)]) return SONG_SK[id.slice(3)][1]; if (id.startsWith('sk:') && CO_SK[id.slice(3)]) { const a = CO_SK[id.slice(3)]; return a[Math.min(sk(id.slice(3)), a.length - 1)]; } return CO_UNLOCK[id] || 2; };
function resAvail(id) {
  if (isGrant(id)) return false;   // 付与される物は研究に出さない
  if (id === 'sk:truck2') return false;   // v0.61：トラック増車は「強化」へ
  if (id === 'sk:slot2') return false;   // v3.05（試作）：セーブは最初から3つなので、研究には出さない
  if (id === 'sk:warehouse') return coLv() >= coNeedOf(id);   // v3.19：会社Lv20で（前は「上限のある研究が全部そろったら」＝実際は Lv25 以降）
  if (id === 'sk:trip') return sk('warehouse') > 0;
  if (id === 'sk:build') return sk('trip') > 0 && tripFull();
  if (id === 'sk:depart') return sk('build') > 0;
  if (id === 'sk:digLv') return false;   // v0.79：掘削レベルは廃止（岩盤はドリルの強化で破る）   // 次の岩盤のぶんだけ・会社レベルの分だけ研究できる（会社レベルが主な目標）
  if (id.startsWith('sk:song_') && !sndOpen()) return false;   // v2.91：曲の研究は、いまは管理モードだけ
  if (id === 'sk:conne') return false;   // v2.88：コネ採用は廃止（どうせ200人になる）。研究済みの段の効き目はそのまま
  if (id === 'sk:beltMax') return false;   // v0.49：コンベアはLv5まで（この研究は無くなった）
  if (id === 'sk:dragPlus') return false;   // v0.61：基本機能になった
  return coLv() >= coNeedOf(id);   // v1.04：会社レベルだけで出る
}
const allResIds = () => [...Object.keys(RESEARCH_TOOL).map(t => 't:' + t), ...Object.keys(RESEARCH_MACH).map(m => 'm:' + m), ...Object.keys(RESEARCH_FAC).map(f => 'f:' + f), 'batch', ...SKILL_ORDER.map(x => 'sk:' + x)];
// 付与：機械・道具は、出る段階になったら研究なしで使えるようになる（高等な物は研究のまま）
const RES_ADV = new Set(['m:polisher', 'm:atelier', 'f:spa', 'f:power', 'f:refinery', 'f:museum', 'batch']);
const isGrant = id => (id.startsWith('m:') || id.startsWith('t:')) && !RES_ADV.has(id);
function grantCheck(quiet) {
  const names = [];
  if (coLv() >= 1 && !S.unlock.kiln) { S.unlock.kiln = true; S.unlock.sort = true; names.push(tx().mach.kiln, tx().sort); }   // v2.46：S.co0 は会社レベル1でレンガ焼成機と仕分けコンベア
  if (coLv() >= CO_UNLOCK['m:crusher'] && !S.unlock.crusher) { S.unlock.crusher = true; names.push(tx().mach.crusher); }
  if (coLv() >= 3 && !S.unlock.shop) { S.unlock.shop = true; names.push(tx().fac.shop); }   // v2.40：お店は会社Lv2から（研究なし）   // クラッシャー（石を砂利に）
  for (const id of [...Object.keys(RESEARCH_MACH).map(m => 'm:' + m), ...Object.keys(RESEARCH_TOOL).map(t => 't:' + t)]) {
    if (!isGrant(id) || S.unlock[id.slice(2)] || coLv() < coNeedOf(id)) continue;
    if (id === 't:pipe' && !Object.keys(LIQ_FAC).some(f => S.unlock[f])) continue;
    S.unlock[id.slice(2)] = true; names.push(resDef(id).name);
  }
  if (names.length && !quiet) { const msg = tx().granted(names.join('・')); say(msg, 6000, 'good'); addHist(msg); }
  return names;
}
function checkStage() {
  while (S.deepest - SKY >= layerDepth(S.stage)) {
    const before = new Set(allResIds().filter(id => resAvail(id) && !resDef(id).done));
    S.stage++;
    const names = allResIds().filter(id => id !== 'sk:digLv' && resAvail(id) && !resDef(id).done && !before.has(id)).map(id => resDef(id).name);
    const lv = rockLv(S.stage - 1), msg = tx().stageUp(lv, []);   // v1.04：新しい物は会社レベルで出る（岩盤では出ない）
    say(msg, 7000, 'good'); pop(tx().stagePop(lv), OFFICE_C + 1, YARD_R - 0.6, 'sale');
    addHist(tx().hStage(lv));
  }
}

// ---- お金と浮き文字 ----
// お金の表示：1万までは そのまま（3けた区切り）、それより上は K・M・B・T（インフレ感）
function fmt(v) {
  if (typeof v !== 'number' || !isFinite(v)) return String(v);
  const a = Math.abs(v), sg = v < 0 ? '-' : '';
  if (a < 10000) return sg + Math.round(a).toLocaleString('en-US');
  const u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']].find(([d]) => a >= d);
  const n = a / u[0];
  return sg + (n >= 100 ? Math.floor(n) : n >= 10 ? Math.floor(n * 10) / 10 : Math.floor(n * 100) / 100) + u[1];
}
/* v2.97：お金が増えた・減った時、資金の横に小さく「+〇〇」「-〇〇」（ぱっと出て、すぐ消える）。0.3秒の間の分はまとめる。収入と支出が同時なら右に並ぶ。消えたら詰まる */
let monIn = 0, monOut = 0, monBase = null, monBaseS = null, monChipT = 0;
function monFlow(v) { if (v > 0) monIn += v; else monOut -= v; }
function monChipTick() {
  const now = performance.now(); if (now - monChipT < 300) return; monChipT = now;
  const box = $('monChips'); if (!box) return;
  if (!S || inTitle || catchBusy || autoBusy || noDraw || monBaseS !== S) { monBaseS = S; monBase = S ? S.money : null; monIn = monOut = 0; return; }
  const diff = S.money - monBase - (monIn - monOut); if (diff > 0) monIn += diff; else monOut -= diff;   // earn・spend を通らない増減（会長からのお金など）も入れる
  monBase = S.money;
  for (const [v, cls] of [[monIn, 'in'], [-monOut, 'out']]) {
    if (Math.abs(v) < 1) continue;
    const el = document.createElement('i'); el.className = 'mchip ' + cls; el.textContent = (v > 0 ? '+' : '') + fmt(v);
    el.addEventListener('animationend', () => el.remove()); box.append(el);
    while (box.children.length > 4) box.firstChild.remove();
  }
  monIn = monOut = 0;
}
function pop(text, wx, wy, kind) { S.pops.push({ text, wx, wy, kind, t0: performance.now() }); }
function spend(cost, wx, wy, label, quiet) {
  S.money -= cost; monFlow(-cost); S.stats.cur.cost += cost; S.stats.costTotal += cost;
  if (!quiet) pop((label ? label + ' ' : '') + '-' + fmt(cost), wx, wy, 'cost');
}
/* v2.89：効果音。画面に見えている所だけ・計算中や自動プレイでは鳴らさない */
const SFX_FAR = { knock: 1, boh: 1, gari: 1, out: 1, drill: 1, pop: 1, puha: 1, mSmelt: 1, mGlass: 1, mCast: 1, mChem: 1, mCrush: 1, mRoll: 1, mSieve: 1, mCut: 1, mPolish: 1, mPress: 1, mBag: 1, mWash: 1, mDraw: 1, mAtelier: 1, mAsm: 1, mMetal: 1, mBox: 1 };   /* v3.00：ぷはーも */   /* v2.97：機械・ドリルの音は、画面のまん中から遠いほど小さく（いちばん遠くて2割） */
/* v3.06：音の距離。画面の端までの距離で測る（上下・左右それぞれの半分を1とする＝拡大率と関係なし）。まん中1.5倍・画面の端で約0.35・画面の外へ半画面ぶんで0（そこから少しずつ聞こえ始める）。キノメノ「画面端までの距離によるように」「画面外のものの音が少しずつ聞こえ始め、最接近で最大音（1.5倍とか）」 */
const SND_FAR = 2;
function sndNear(sx, sy) { const e = Math.hypot((sx - cw / 2) / (cw / 2), (sy - ch / 2) / (ch / 2)); return e >= SND_FAR ? 0 : 1.5 * Math.pow(1 - e / SND_FAR, 2.1); }
const SFX_UI = { build: 1, place: 1, remove: 1 };
const sndTrk = [];   /* v3.08：動く物の長い音（トラック・エレベーター・車）は、鳴っている間も今の位置で大きさと左右を変える */
function sndTrkTick() { const A = window.SND; if (!A || !A.trk || !sndTrk.length) return; const now = performance.now(); for (let i = sndTrk.length - 1; i >= 0; i--) { const o = sndTrk[i]; if (now > o.end) { sndTrk.splice(i, 1); continue; } let p; try { p = o.pos(); } catch (e) { p = null; } if (!p) continue; const sx = offX + (p[0] - cam.x) * cp, sy = (p[1] - cam.y) * cp; A.trk(o.h, sndNear(sx, sy), Math.max(-1, Math.min(1, (sx - cw / 2) / (cw / 2))) * 0.75); } }
function sfx(n, c, r, obj, pos) {
  const A = window.SND; if (!A || !A.on() || catchBusy || autoBusy || noDraw || autoLive || inTitle) return;
  let v, pan;
  if (pos) { const p = pos(); c = p[0]; r = p[1]; const sx = offX + (c - cam.x) * cp, sy = (r - cam.y) * cp; v = sndNear(sx, sy); pan = Math.max(-1, Math.min(1, (sx - cw / 2) / (cw / 2))) * 0.75; const h = A.se(n, v, pan, true); if (h) sndTrk.push({ h, pos, end: performance.now() + 2200 }); return; }   // 画面の外から入ってくる音もあるので、小さくても鳴らし始める
  if (c !== undefined) { const sx = offX + (c - cam.x) * cp, sy = (r - cam.y) * cp, far = !SFX_UI[n];   /* v3.08：場所のある音は、操作の音（工事・置く・撤去）のほかは全部、距離で大きさと左右が変わる（キノメノ「鳴っている位置が分かる音は全部距離による音量変化。左右の変化も」） */ if (!far && (sx < -cp || sx > cw + cp || sy < -cp || sy > ch + cp)) return;
    const focus = obj && obj === popTarget && !$('pop').hidden; if (!focus) pan = Math.max(-1, Math.min(1, (sx - cw / 2) / (cw / 2))) * 0.75;   /* v2.98：画面の左にある物の音は左から、右は右から（詳細を開いている物はまん中） */
    if (far && !focus) { v = sndNear(sx, sy); if (v < 0.02) return; } else if (far && (sx < -cp || sx > cw + cp || sy < -cp || sy > ch + cp)) return; }   /* v3.00：変化を大きく。近いほど大きく（まん中で1.6倍・4分の1の距離で約1倍・半分で約5割・いちばん遠くて0.1。前は1〜0.2） */   // 詳細を開いている機械は元の大きさ
  A.se(n, v, pan);
}
const MACH_SND = { kiln: 'boh', smelter: 'mSmelt', glassF: 'mGlass', caster: 'mCast', chem: 'mChem', crusher: 'mCrush', roller: 'mRoll', sieve: 'mSieve', adit: 'out', cutter: 'mCut', polisher: 'mPolish', factory: 'mPress', bagger: 'mBag', washer: 'mWash', drawer: 'mDraw', atelier: 'mAtelier', assembler: 'mAsm', metalwork: 'mMetal', boxer: 'mBox' };   /* v3.00：機械ごとに別の音（横穴・窯はそのまま） */   /* v2.90：機械ごとの作る音（ほかは こんこん） */
const sfxAway = () => sfx('done');   // 留守の計算が終わった
const sndKnock = new WeakMap();   // 機械ごとの、前に鳴らした段（保存しない）
const sndMute = x => !!(popTarget && popTarget !== x && !$('pop').hidden);   /* v2.95：詳細の窓を開いている間は、ほかの機械・ドリルの音を鳴らさない */
function sfxMach(m, k, done) { if (sndMute(m)) return; if (done) { sfx(MACH_SND[m.m] || 'knock', cOf(k) + 0.5, rOf(k) + 0.5, m); } }   /* v3.08：物が出る瞬間に、その機械の作業の音を1回（前は加工の半ばに作業の音、出る時に共通の だっ）。横穴は だっ（キノメノ「物が出る瞬間に、その機械の作業の音を鳴らす形 採用。横穴は機械から出る音で」） */
/* v2.90：画面の様子から、メニューの開け閉めの音・環境音・地下の曲の大きさを決める（毎こま） */
let sndSig = null, sndClickT = 0, sndAmbT = 0;
function sndUiSig() { return [openCat || '', ...PANELS.filter(x => !$(x).hidden), $('info').hidden ? '' : 'info', $('mapPanel').hidden ? '' : 'map'].join(','); }
function sndTick() {
  const A = window.SND; if (!A) return;
  if (A.hold) A.hold(adBusy);
  sndTrkTick();
  if (A.duck) A.duck(!!tutTyping);   /* v3.08：案内の文が1文字ずつ出ている間は、曲を少し小さく */
  if (A.solo) A.solo(!!$('sndTestBox') && !$('sndTestBox').hidden);   /* v3.08：サウンドテストを開いている間は、押した音だけ */
  if (A.busy) A.busy(catchBusy);   /* v2.98：再開の計算中は曲なし（終わったら頭からフェードイン） */   /* v2.97：CM（取引）の間は、曲も効果音も環境音も止める。ゲームも止まっている */
  { const bar = $('sndTopBar'), show = inTitle && A.on() && !A.ready() && A.loadingNow(); if (bar.hidden !== !show) bar.hidden = !show; if (show) bar.style.width = ((1 - A.progress()) * 100).toFixed(1) + '%'; }   // v2.91：タイトルで曲を読んでいる間、画面の上端に細いバー（100%から減って0で完了）
  const sig = sndUiSig();
  if (sndSig !== null && sig !== sndSig) { const n0 = sndSig ? sndSig.split(',').filter(Boolean).length : 0, n1 = sig.split(',').filter(Boolean).length; if (!inTitle) A.on() && A.se(n1 >= n0 ? 'open' : 'close'); sndClickT = 0; }
  sndSig = sig;
  if (A.menu) A.menu(!inTitle && sig.split(',').some(x => x && x !== 'sndPanel'));   /* v3.00：下のメニューを開いている間は曲を小さく（♪の窓は曲を聞くので除く） */
  if (sndClickT && performance.now() - sndClickT > 30) { sndClickT = 0; if (A.on()) A.se('click'); }   // メニューが開け閉めしなかった時だけ「とん」
  const now = performance.now(); if (now - sndAmbT < 300) return; sndAmbT = now;
  { const h = !sndOpen(); if ($('sndBtn').hidden !== h) { $('sndBtn').hidden = h; if (h && !$('sndPanel').hidden) $('sndPanel').hidden = true; } }   // v2.91：音のボタン（いまは管理モードだけ）
  if (!A.on() || !S || inTitle || catchBusy || autoBusy || autoLive || noDraw || document.hidden) { A.amb(null); A.deep(0); if (A.room) A.room(false); if (A.echo) A.echo(0); return; }
  const lv = {};
  const mid = cam.y + ch / cp / 2 - (YARD_R + 1);   // 画面のまん中が地面から何マス下か
  A.deep((mid - layerDepth(5)) / (layerDepth(11) - layerDepth(5)));   /* v3.06：岩盤4（地面から29マス）までは変化なし、そこから岩盤10（65マス）にかけて こもり・響きが増える（キノメノ「岩盤４くらいまでは変化無し、そこから岩盤１０にかけて変化」） */    /* v2.95：深いほど こもり＋ほんのり残響＋少しだけ小さく。いちばん深い＝岩盤10（地面から65マス）。前は深いほど小さく（最小3割） */
  const gy = (YARD_R + 1 - cam.y) * cp;   // 地面の線の画面の高さ
  if (gy > -cp && gy < ch + cp * 3) lv.town = Math.min(1, 0.3 + Math.max(0, gy) / ch) * 0.55;   // 地上が見えている：町の音
  const onScr = (c, r) => { const sx = offX + (c - cam.x) * cp, sy = (r - cam.y) * cp; return sx > -cp && sx < cw + cp && sy > -cp && sy < ch + cp; };
  if (S.fac.some(f => f.f === 'park' && f.open && onScr(f.c + 0.5, YARD_R))) lv.fountain = 0.6;
  { let n = 0; const x0 = cam.x - 1, x1 = cam.x + cw / cp + 1, y0 = cam.y - 1, y1 = cam.y + ch / cp + 1; for (const it of S.items) if (it.x > x0 && it.x < x1 && it.y > y0 && it.y < y1 && ++n > 40) break; if (n) lv.belt = Math.min(1, n / 40) * 0.5; }
  // 断面図（中の様子）が開いている：人が多ければ雑踏、いなければ機械のうなりか小鳥
  let cut = null, ppl = 0;
  if (!$('office').hidden) { cut = 'office'; ppl = cutRooms('office').reduce((a, r) => a + (r.n || 0), 0); }
  else if (!$('skillPanel').hidden) { cut = 'lab'; ppl = cutRooms('lab').reduce((a, r) => a + (r.n || 0), 0); }
  else if (popTarget && !$('popView').hidden) {
    const f = popTarget;
    if (f.type === 'fac') { cut = f.f; ppl = S.cars.filter(c2 => c2.f === f.c && c2.st === 'inside').length + (opOf(f) ? 1 : 0); }
    else if (f.type === 'lamp' && f.vend) { cut = 'vend'; ppl = S.workers.filter(w => w.state === 'vend').length; }
    else { cut = 'room'; ppl = S.workers.filter(w => w.target === f).length; }
  }
  if (cut) {
    lv.town = (lv.town || 0) * 0.3; lv.belt = 0;
    if (cut === 'office') lv.crowd = Math.min(1, 0.35 + ppl / 12);   /* v2.95：事務所はいつも誰かいる（無人の音は鳴らさない） */
    else if (ppl >= 3) lv.crowd = Math.min(1, 0.3 + ppl / 12);
    else if (cut === 'park' || cut === 'shop' || cut === 'hc' || cut === 'museum') lv.chirp = 1;
    else lv.hum = 0.7;
    if (cut === 'park' && popTarget.open) lv.fountain = 1;
    if (cut === 'spa') { lv.bath = 1; if (ppl < 3) lv.chirp = 0.6; }
    if (cut === 'hc') lv.shop = 0.9;   /* v2.98：ホームセンターは店内の曲が流れている */
    for (const k2 of ['crowd', 'hum', 'chirp', 'bath', 'fountain']) if (lv[k2]) lv[k2] *= 1.8;   /* v2.95：室内の音を はっきり聞こえるように（曲は小さくこもらせる） */
  }
  if (A.room) A.room(!!cut);
  if (A.echo) A.echo(cut === 'spa' ? 1 : 0);   /* v2.98：温泉の中はお風呂場のように響く */
  A.amb(lv);
}
function earn(v, wx, wy) {
  if (v > 0) sfx('sell', wx, wy);
  S.money += v; monFlow(v);
  if (v >= 0) { S.stats.cur.sale += v; S.stats.saleTotal += v; }
  pop((v >= 0 ? '+' : '') + fmt(v), wx, wy, v >= 0 ? 'sale' : 'cost');
}

// ---- 機械 ----
const BUF_MAX = 500;   // 機械の中に溜められる数（材料ごと）
// v2.22：分かれ道の出口の先が「受け取れない機械」（いっぱい・材料でない）か
function outBlocked(c, r, dir, it) {
  const [dx, dy] = DIRS[dir], nc = c + dx, nr = r + dy; if (!inB(nc, nr)) return false;
  const t = S.st.get(key(nc, nr)); return !!t && t.type === 'machine' && !!MACHINES[t.m] && !accepts(t, it);
}
function accepts(m, it) {
  const def = MACHINES[m.m];
  if (def.shower) return it.k === 'drumHot' && (m.buf.drumHot || 0) < 10;   /* v2.76 シャワー室：お湯の缶だけ（10個まで） */
  if (def.valve) return it.k === 'drum' && (m.buf.drum || 0) < 50;   /* v2.74 バルブ：空のドラム缶だけ（50個まで待てる） */
  if (def.hop) return (m.hold ? m.hold.length : 0) < def.hop;   /* v2.67（26）ホッパー：何でも、全部で2000個まで（いっぱいなら通り抜け） */
  if (def.box) {   /* v2.66（27）箱詰め機：中身のある袋だけ（中身ごとに数える） */
    if (it.k !== 'bag' || !it.of || !ITEMS[it.of]) return false;
    const b = m.bags || (m.bags = {});
    return (b[it.of] || 0) < BUF_MAX;
  }
  if (def.bag) {   // 袋詰め機：3種類まで同時に詰められる
    if (it.k === 'bag' || it.k === 'crate') return false;   // 袋・木箱は袋に入れない
    const b = m.bags || (m.bags = {});
    return (b[it.k] || 0) < BUF_MAX;   // v0.98：何種類でも同時に
  }
  const rec = def.recipes.find(x => x.in === it.k || (x.ins && x.ins[it.k]));
  return !!rec && (m.buf[it.k] || 0) < BUF_MAX;   // 材料は500個まで中で待つ。いっぱいの材料は、機械の中を通って出口へ（機械を並べれば解決できる）
}
const boxBag = (m, of) => { const n = (m.bags && m.bags[of]) || 1; return { k: 'bag', of, v: ((m.boxV && m.boxV[of]) || ITEMS[of].v * 5 * 1.2 * n) / n }; };   // 箱詰め機の中の袋1つ（値段は入った袋の平均）
function absorb(m, it) {
  if (it === followObj || (followWait && followWait.from === it)) { followWait = { m, t: S.time }; followObj = null; }   // v2.41：ついていく物が機械に入った → 機械の前で待つ（次に出てくる物へ乗りかえる）
  if (MACHINES[m.m].hop) { const h = m.hold || (m.hold = []), o = { k: it.k }; if (it.v !== undefined) o.v = it.v; if (it.of !== undefined) o.of = it.of; h.push(o); }
  else if (MACHINES[m.m].box) { const b = m.bags || (m.bags = {}), bv = m.boxV || (m.boxV = {}); b[it.of] = (b[it.of] || 0) + 1; bv[it.of] = (bv[it.of] || 0) + (it.v || 0); }   // v2.66：袋の値段も合わせて覚える
  else if (MACHINES[m.m].bag) { const b = m.bags || (m.bags = {}); b[it.k] = (b[it.k] || 0) + 1; }
  else m.buf[it.k] = (m.buf[it.k] || 0) + 1;
}
const machineAt = (c, r) => { const s = inB(c, r) && S.st.get(key(c, r)); return s && s.type === 'machine' ? s : null; };
// 作業員がついていれば普通の速さ（技術で上がる）、いなければとても遅い
let lampVer = 0, litKey = '', litSt = new Set();
function lampLit() {   // 照明から2マス以内の持ち場
  const k0 = lampVer + ':' + S.stVer; if (k0 === litKey) return litSt;
  litKey = k0; litSt = new Set();
  for (const lk in S.lamps) { const c = cOf(+lk), r = rOf(+lk); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { if (Math.hypot(dx, dy) > 2.3 || !inB(c + dx, r + dy)) continue; const st = S.st.get(key(c + dx, r + dy)); if (st) litSt.add(st); } }
  return litSt;
}
const AUTO_MUL = [0, 0.02, 0.035, 0.05];   // 研究「自動化」の段ごとの、人がいない時の速さ
const unmannedOf = s => (s && s.type === 'drill' ? (sk('drillAuto') ? Math.max(0.05, AUTO_MUL[sk('auto')] || 0) : 0) : s && s.type === 'machine' && MACHINES[s.m] && MACHINES[s.m].src ? Math.max(0.3, AUTO_MUL[sk('auto')] || 0) : AUTO_MUL[sk('auto')] || 0);   // v1.90：ドリルは研究「ドリル自動」までは人がいないと止まる・横穴は人がいなくても動く   // v1.05：ドリルは人がいなくても×0.05（序盤に詰まらない）
function workFactor(s) {
  const w = opOf(s);
  return (w ? techFactor(w) : unmannedOf(s)) * (S.lamps && lampLit().has(s) ? BAL.lampMul : 1) * boardMul(s) * (s.type === 'machine' ? supMulK(stationKey(s), 'speed') : 1);   /* v2.78：監督詰所の階 */   // 照明で少し速い。v2.23：説明板のそばも
}
// v2.23：説明板のまわり1マスにある設備（機械・コンベアなど）。飾りか設備が変わった時だけ作り直す
let boardCache = { sig: '', set: new Set() };
let boardStep = { t: -1, bk: [] };
function boardMul(st) {
  const D = S.decos; if (!D) return 1;
  if (boardStep.t !== S.time || boardStep.d !== D) boardStep = { t: S.time, d: D, bk: Object.keys(D).filter(k => D[k] === 'dc_board') };   /* v2.54：飾りの並べ直しは、計算の1刻みに1回だけ（前は資源1個ごとで重かった） */
  const bk = boardStep.bk;
  if (!bk.length) return 1;
  const sig = bk.join(',') + '|' + S.stVer;
  if (boardCache.sig !== sig) {
    const set = new Set();
    for (const ks of bk) { const c0 = cOf(+ks), r0 = rOf(+ks); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!inB(c0 + dx, r0 + dy)) continue; const t = S.st.get(key(c0 + dx, r0 + dy)); if (t) set.add(t); } }
    boardCache = { sig, set };
  }
  return boardCache.set.has(st) ? 1.1 : 1;
}

let typeLists = { stamp: '', mach: [], drill: [] };
function typeList(kind) {   // 機械だけ・ドリルだけの一覧
  const stamp = S.st.size + ':' + S.stVer;
  if (typeLists.stamp !== stamp) { typeLists = { stamp, mach: [], drill: [] }; for (const v of S.st.values()) { if (v.type === 'machine') typeLists.mach.push(v); else if (v.type === 'drill') typeLists.drill.push(v); } }
  return typeLists[kind];
}
// 作り方ごとに1つずつ、同時に作る（m.jobs[作り方の番号]）。表示用に m.cur・m.prog は動いている1つ目
function parMachine(m, k, def, dt) {
  m.jobs = m.jobs || [];
  if (m.cur && !m.jobs.some(Boolean)) { const i0 = def.recipes.findIndex(x => x.out === m.cur.k); m.jobs[i0 < 0 ? 0 : i0] = { cur: m.cur, prog: m.prog || 0 }; }   // 前の形のセーブ
  def.recipes.forEach((rec, i) => {
    if (m.jobs[i]) return;
    if (rec.ins) { if (Object.entries(rec.ins).every(([k2, n]) => (m.buf[k2] || 0) >= n)) { for (const [k2, n] of Object.entries(rec.ins)) m.buf[k2] -= n; m.jobs[i] = { cur: { k: rec.out, v: ITEMS[rec.out].v * valueMul(m) }, prog: 0 }; } }
    else if ((m.buf[rec.in] || 0) >= rec.n) { m.buf[rec.in] -= rec.n; m.jobs[i] = { cur: { k: rec.out, v: ITEMS[rec.out].v * valueMul(m), n: rec.outN || 1 }, prog: 0 }; }
  });
  const sp = dt * valOf(m) * workFactor(m) * (1 + 0.05 * sk('newTech'));
  let first = null;
  m.jobs.forEach((j, i) => {
    if (!j) return;
    j.prog = Math.min(def.time, j.prog + sp);
    if (j.prog >= def.time) {
      const keep = m.cur; m.cur = j.cur; const ok = emitFront(k, m); m.cur = keep;
      if (ok) { sfxMach(m, k, true); if ((j.cur.n || 1) > 1) j.cur.n--; else { m.jobs[i] = null; return; } }
    }
    if (!first) first = j;
  });
  m.cur = first ? first.cur : null; m.prog = first ? first.prog : 0;
}
/* v2.67（26）ホッパー：ためた物を、来た順に出す。hopT 秒ごとに hopN 個（0＝ためるだけ）。出せない時は待つ（待つ分は1回分まで） */
const HOP_T = [1, 2, 5, 10, 30, 60], HOP_N = [0, 1, 2, 5, 10, 20, 50];
function hopEmit(m, k) {
  const h = m.hold; if (!h || !h.length) return false;
  const keep = m.cur; m.cur = h[0]; const ok = emitFront(k, m); m.cur = keep;
  if (ok) h.shift(); return ok;
}
function hopMachine(m, k, def, dt) {
  const h = m.hold || (m.hold = []);
  if (m.eject) { if (!h.length) m.eject = false; else { let i = 0; while (i++ < 4 && hopEmit(m, k)); } return; }
  const n = m.hopN || 0, T = m.hopT || 5;
  if (!n || !h.length) { m.hopAcc = 0; m.hopQ = 0; return; }
  m.hopAcc = (m.hopAcc || 0) + dt;
  if (m.hopAcc >= T) { m.hopAcc %= T; m.hopQ = Math.min(n, (m.hopQ || 0) + n); }
  let i = 0; while (m.hopQ > 0 && i++ < 10 && hopEmit(m, k)) m.hopQ--;
}
/* v2.74 バルブ：となり（上下左右）のパイプの網から、施設と平等にお湯・石油をもらう（updateLiquids）。20杯たまって、空の缶があれば詰めて前に出す */
function valveNet(m) { const l = pipeNets().valves.get(m); return l ? (l.find(n => n.kind && !n.mixed) || l[0]) : null; }   /* v2.80：周りの角に管の端が重なる網 */
function valveMachine(m, k, def, dt) {
  if (m.off) return;
  if (!m.cur && (m.buf.drum || 0) >= 1 && (m.liq || 0) >= def.valve - 1e-6) {
    m.buf.drum--; if (!m.buf.drum) delete m.buf.drum; m.liq = Math.max(0, m.liq - def.valve);
    const out = m.lk === 'oil' ? 'drumOil' : 'drumHot'; m.cur = { k: out, v: ITEMS[out].v }; m.prog = 0;
  }
  if (m.cur) { m.prog = Math.min(def.time, m.prog + dt); if (m.prog >= def.time && emitFront(k, m)) { sfxMach(m, k, true); m.cur = null; } }
}
/* v2.78（34・36・50）監督詰所：左のマスが本体、右のマスは詰所の続き（ほかの物は置けない）。働く監督のレベルで、その階（岩盤と岩盤の間）の機械・コンベアを速く／機械から出る物を高く */
const isPost = m => !!m && m.type === 'machine' && !!MACHINES[m.m] && !!MACHINES[m.m].post;
const postOf = (c, r) => { const m = inB(c - 1, r) ? S.st.get(key(c - 1, r)) : null; return isPost(m) ? m : null; };
const postFree = (c, r) => { const z = zoneOf(r); for (const [k, s2] of S.st) if (isPost(s2) && k !== key(c, r) && zoneOf(rOf(k)) === z) return false; return true; };
const supPow = w => Math.min(0.5, 0.1 + (w.lv || 0) * 0.04);
const postSups = m => { const k = stationKey(m); return k < 0 ? [] : S.workers.filter(w => w.sup && w.target === m && w.state === 'work' && wKey(w) === k); };
let supZ = { t: -1, z: new Map() };
function supZones() {
  if (supZ.t === S.time) return supZ.z;
  const z = new Map();
  for (const m of typeList('mach')) { if (!isPost(m)) continue; const k = stationKey(m); if (k < 0) continue; const f = Math.min(1, postSups(m).reduce((a, w) => a + supPow(w), 0)); if (f > 0) z.set(zoneOf(rOf(k)), { f, mode: m.mode === 'price' ? 'price' : 'speed' }); }
  supZ = { t: S.time, z }; return z;
}
const supMulK = (k, mode) => { const z = supZones(); if (!z.size || !(k >= 0)) return 1; const e = z.get(zoneOf(rOf(k))); return e && e.mode === mode ? (mode === 'price' ? 1 + 0.05 * e.f : 1 + 0.2 * e.f) : 1; };
function postFor(w) {   // 空きのある詰所（近い順）
  const { dist } = officeMap(); let best = null, bd = Infinity;
  for (const m of typeList('mach')) { if (!isPost(m)) continue; const k = stationKey(m); if (k < 0) continue;
    if (S.workers.filter(o => o !== w && o.target === m && (o.state === 'toWork' || o.state === 'work')).length >= MACHINES.post.post) continue;
    const d = dist.get(k); if (d !== undefined && d < bd) { bd = d; best = m; } }
  return best;
}
const postStaffN = t => { const k = stationKey(t); if (k < 0) return 0; const z = zoneOf(rOf(k)); return S.workers.filter(w => w.state !== 'off' && !w.onBus && !(w.sup && w.target === t) && (() => { const r = rOf(wKey(w)); return r >= SKY && zoneOf(r) === z; })()).length; };   /* v2.85：部署の人員＝担当の区画（上の岩盤の下〜次の岩盤）にいる人（前は機械についている人だけ） */
const postZoneTxt = t => { const k = stationKey(t), z = k < 0 ? 0 : zoneOf(rOf(k)); return tx().postZone(z); };
const postState = t => { const T = tx(), n = postSups(t).length, f = Math.min(1, postSups(t).reduce((a, w) => a + supPow(w), 0)), md = t.mode === 'price' ? 'price' : 'speed'; return T.postState(md, (md === 'price' ? 1 + 0.05 * f : 1 + 0.2 * f).toFixed(2), n); };
const vendOk = k => !!(S.vends || {})[k] || isPost(S.st.get(+k));
/* v2.76（35）シャワー室：お湯は バルブと同じく となりのパイプから（お湯だけ）。缶は1人分が足りない時に開け、空いた缶は前から出す */
const SHOWER_USE = 7;
const isShower = m => !!m && m.type === 'machine' && !!MACHINES[m.m] && !!MACHINES[m.m].shower;
const showerUsers = k => S.workers.filter(w => w.shower === k && (w.state === 'shower' || w.state === 'toShower')).length;
const showerWater = m => (m.liq || 0) + (m.buf.drumHot || 0) * 20;
function showerMachine(m, k, def, dt) {
  if (!m.cur && m.emptyN > 0) { m.emptyN--; m.cur = { k: 'drum', v: ITEMS.drum.v }; m.prog = 0; }
  if (m.cur) { m.prog = Math.min(def.time, m.prog + dt); if (m.prog >= def.time && emitFront(k, m)) { sfxMach(m, k, true); m.cur = null; } }
}
function showerTake(m) {   // 1人分のお湯を使う（足りなければ缶を開ける）
  if ((m.liq || 0) < SHOWER_USE - 1e-6 && (m.buf.drumHot || 0) > 0) { m.buf.drumHot--; if (!m.buf.drumHot) delete m.buf.drumHot; m.liq = (m.liq || 0) + 20; m.lk = 'hot'; m.emptyN = (m.emptyN || 0) + 1; }
  if ((m.liq || 0) < SHOWER_USE - 1e-6) return false;
  m.liq -= SHOWER_USE; return true;
}
function showerFor(w, offLen) {   // 事務所より近くて、お湯と空きのあるシャワー室
  let best = null; const wk = wKey(w);
  for (const m of typeList('mach')) {
    if (!isShower(m)) continue;
    const k = stationKey(m); if (k < 0) continue;
    const u = showerUsers(k); if (u >= 3 || showerWater(m) < SHOWER_USE * (u + 1) - 1e-6) continue;
    const p = pathBetween(wk, postKey(m)); if (!p || p.length >= (best ? best.p.length : offLen)) continue;
    best = { k, p };
  }
  return best;
}
const showerState = t => { const T = tx(), k = stationKey(t); return showerWater(t) < SHOWER_USE - 1e-6 ? T.showerNone : T.showerTank(Math.floor(t.liq || 0), t.buf.drumHot || 0, k < 0 ? 0 : S.workers.filter(w => w.shower === k && w.state === 'shower').length, k < 0 ? 0 : S.workers.filter(w => w.shower === k && w.state === 'toShower').length); };   /* v2.84：使っている人＝断面図に居る人。歩いている人は別に */
const valveState = t => { const T = tx(), n = valveNet(t); return t.off ? T.valveStop : !n ? T.valveNoPipe : T.valveTank(Math.floor(t.liq || 0), MACHINES.valve.valve, t.lk || n.kind || 'hot'); };
const hopHave = t => { const c = {}; for (const it of t.hold || []) { const nm = hcName(hcKey(it)) || tx().items[it.k]; c[nm] = (c[nm] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([a, n]) => `${a}×${n}`).join(' ') || '-'; };
function updateMachines(dt) {
  for (const m of typeList('mach')) {
    const k = stationKey(m); if (k < 0) continue;
    const def = MACHINES[m.m];
    if (def.hop) { hopMachine(m, k, def, dt); continue; }
    if (m.eject) {   // 材料を排出中：1回に1個ずつ前へ出す（出せない時は待つ）
      const left = Object.entries(m.bags && def.bag ? m.bags : m.buf).find(([, n]) => n > 0);
      if (!left) m.eject = false;
      else { const keep = m.cur; m.cur = def.box ? boxBag(m, left[0]) : { k: left[0] }; if (emitFront(k, m)) { if (def.box && m.boxV) m.boxV[left[0]] = Math.max(0, (m.boxV[left[0]] || 0) - m.cur.v); const src = def.bag ? m.bags : m.buf; src[left[0]]--; if (!src[left[0]]) delete src[left[0]]; } m.cur = keep; continue; }
    }
    if (def.post) continue;   /* v2.78：詰所は物を作らない */
    if (def.shower) { showerMachine(m, k, def, dt); continue; }
    if (def.valve) { valveMachine(m, k, def, dt); continue; }
    if (def.oilIn && !m.off && (m.liq || 0) >= MACHINES.valve.valve - 1e-6 && (m.buf.drumOil || 0) < 3) { m.liq = Math.max(0, m.liq - MACHINES.valve.valve); m.buf.drumOil = (m.buf.drumOil || 0) + 1; }   /* v2.81：管の石油 20杯 → 中の石油の缶1つ（3つまで） */
    if (!def.bag && !def.src && def.recipes.length > 1) { parMachine(m, k, def, dt); continue; }   // 作り方が複数：並行して作る
    if (!m.cur && def.src) { m.cur = { k: aditOre(rOf(k)) }; m.prog = 0; }   // 横穴：材料なしで次の1個を掘り出す
    if (!m.cur) {
      if (def.bag) {
        const b = m.bags || (m.bags = {});
        const kind = Object.keys(b).find(k2 => b[k2] >= def.bag);
        if (kind && def.box) {   // v2.66：袋5つ → 木箱（入った袋の値段の合計×1.15）
          const bv = m.boxV || (m.boxV = {}), per = (bv[kind] || 0) / b[kind], sum = per * def.bag;
          m.cur = { k: 'crate', of: kind, v: (sum > 0 ? sum * 1.15 : sum) * valueMul(m) };
          b[kind] -= def.bag; bv[kind] = Math.max(0, (bv[kind] || 0) - sum); if (!b[kind]) { delete b[kind]; delete bv[kind]; }
          m.prog = 0;
        } else if (kind) {
          const v1 = ITEMS[kind].v;
          m.cur = { k: 'bag', of: kind, v: (v1 > 0 ? v1 * def.bag * 1.2 : v1 * def.bag) * valueMul(m) };
          b[kind] -= def.bag; if (!b[kind]) delete b[kind];
          m.prog = 0;
        }
      } else {
        for (const rec of def.recipes) {
          if (rec.ins) {   // 2つの材料がそろったら
            if (Object.entries(rec.ins).every(([k2, n]) => (m.buf[k2] || 0) >= n)) { for (const [k2, n] of Object.entries(rec.ins)) m.buf[k2] -= n; m.cur = { k: rec.out, v: ITEMS[rec.out].v * valueMul(m) }; m.prog = 0; break; }
          } else if ((m.buf[rec.in] || 0) >= rec.n) { m.buf[rec.in] -= rec.n; m.cur = { k: rec.out, v: ITEMS[rec.out].v * valueMul(m), n: rec.outN || 1 }; m.prog = 0; break; }
        }
      }
    }
    if (m.cur) {
      m.prog = Math.min(def.time, m.prog + dt * valOf(m) * workFactor(m) * (def.src ? 1 : 1 + 0.05 * sk('newTech')) * (def.src ? Math.pow(BAL.aditMaxSpeed, (m.lv || 0) / BAL.aditMax) : 1));   // 横穴：最大レベルの速さは、今までの半分（途中のレベルはなめらかに）
      sfxMach(m, k);
      if (m.prog >= def.time && emitFront(k, m)) { sfxMach(m, k, true); sndKnock.delete(m); if ((m.cur.n || 1) > 1) m.cur.n--; else m.cur = null; }   // 2つ出る物は、続けてもう1つ
    }
  }
}
// 対応していない資源は、機械の中をそのまま通って前に出る。出られた／機械に入ったら true
// 機械の中を通り抜け中の数（混みすぎたら、それ以上は入れない）
// 数は刻みごとに1回だけ数えて覚えておく（資源が多い時も重くならない）。入った分はその場で足す
let thruMap = new Map();
let beltN = new Map();   // コンベアのマスごとの、乗っている資源の数
let beltMan = new Set(); // 作業員がついているコンベア
function countThru() {
  thruMap = new Map(); beltN = new Map();
  beltMan = new Set(S.workers.filter(w => w.state === 'work' && w.target && isBelt(w.target)).map(w => w.target));
  for (const it of S.items) {
    const k = key(Math.floor(it.x), Math.floor(it.y));
    if (it.thru) thruMap.set(k, (thruMap.get(k) || 0) + 1); else beltN.set(k, (beltN.get(k) || 0) + 1);
  }
}
// あふれたコンベア：乗る数を超えた割合で、運ぶ速さがとても遅くなる（0にはしない）
function beltSlow(s, k) { const cap = beltCap(s), n = beltN.get(k) || 0; return n <= cap ? 1 : Math.max(BAL.beltSlowMin, Math.pow(cap / n, BAL.beltSlowPow)); }
const thruIn = (c, r) => thruMap.get(key(c, r)) || 0;
const thruAdd = (c, r) => thruMap.set(key(c, r), thruIn(c, r) + 1);
const THRU_MAX_ = () => TUNE.thruMax;
let hops = [];   /* v2.52：機械から隣の機械へ移る所の絵だけ（流れの速さは変えない。保存しない） */
function postName(t) {   /* v2.54：持ち場の名前（観察中の札） */
  const T = tx(); if (!t) return '';
  if (t === S.lab || t.type === 'lab') return T.labName;
  if (t.type === 'machine') return (T.mach || {})[t.m] || '';
  if (t.type === 'fac') return (T.fac || {})[t.f] || '';
  if (t.type === 'truck') return T.truck;
  if (t.type === 'fork') return T.forkName;
  if (t.type === 'drill') return T[t.tid] || T.drill;
  return T[t.type] || T.conv;
}
function workerDoing(w) {   /* v2.54：観察中の作業員の、いまの様子 */
  const O = tx().obs, st = w.state, t = w.target;
  if (w.onBus) return O.bus;
  if (st === 'drive' && t && t.type === 'truck' && t.phase !== 'here') return O.truck;
  if (st === 'drive' && t && t.type === 'fork') return O.fork;
  if (st === 'drive' && t && t.type === 'truck') return O.truckWait;
  if (st === 'toWork' && t) return O.goTo(postName(t));
  if (st === 'work' && t) return O.work(postName(t));
  if (st === 'toRest') return O.toRest;
  if (st === 'rest') return O.rest;
  if (st === 'toVend' || st === 'vend') return O.vend;
  if (st === 'toShower' || st === 'shower') return O.shower;
  if (st === 'off') return O.office;
  return O.idle;
}
let obsSayAt = 0;
const obsNear = w => S.workers.some(o => o !== w && !o.onBus && o.state !== 'off' && Math.hypot(o.x - w.x, o.y - w.y) < 1.6);   /* v3.03：すぐ近くにほかの作業員 */
const obsIdle = w => !!w.target && (w.target === S.lab ? !S.researches.length : workNeed(w.target) <= 0 || (w.idleT || 0) > 0.5);   /* v3.03：持ち場で仕事がない */
function obsSay(w, text) { if (w && w.dog) return; const now = performance.now(); obsSayAt = now + 12000 + Math.random() * 12000; if (obsIn) { obsCutSay(w, text); return; } w.bub = { text, until: now + 2800 }; }   /* v3.03：観察中の吹き出し（すぐ出す） */
function obsTalk(w) {   /* v2.54：観察中だけ、ときどき独り言（ふだんは言わない） */
  if (w.dog) return;   // v3.15：手伝いの犬は言わない（キノメノ「観察で、独り言言わない」）
  const now = performance.now(); if (!obsSayAt) obsSayAt = now + 6000 + Math.random() * 6000;
  if (now < obsSayAt || !running || inTitle) return;
  if (w.state === 'drive' && w.target && w.target.type === 'truck' && w.target.phase !== 'here') { obsSayAt = now + 3000; return; }   /* v2.54：トラックで出かけている間は言わない（前は空のヤードに吹き出しが出た） */
  obsSayAt = now + 20000 + Math.random() * 20000;
  const L = tx().obs.say, pk = a => a[Math.floor(Math.random() * a.length)], r = Math.random();
  let text = null;
  if (w.stamina / maxStamina(w) < 0.3 && r < 0.7) text = pk(L.tired);
  else if (inLift(w) && r < 0.7) text = pk(L.lift);
  else if (obsNear(w) && r < 0.4) text = pk(L.near);   /* v3.03：すぐ近くに作業員がいる時 */
  else if (w.state === 'work' && obsIdle(w) && r < 0.7) text = pk(L.idle);   /* v3.03：持ち場で暇な時 */
  else if (w.path && w.path.length > 12 && r < 0.6) text = pk(L.far);
  else if (w.path && w.path.length > 1 && /^to/.test(w.state) && r < 0.45) text = pk(L.walk);   /* v3.03：歩いている時 てくてく */
  else if (Object.keys(S.vends || {}).length && w.stamina / maxStamina(w) < 0.6 && r < 0.4) text = pk(L.thirsty);
  else if (w.state === 'work' && r < 0.5) text = pk(L.work);
  else text = pk(w.boss ? L.any.filter(x => !/社長|しゃちょう|boss/i.test(x)) : L.any);   /* v2.55：社長も作業員と同じ独り言（「社長、見てるかな」だけ言わない） */
  if (obsIn) { obsCutSay(w, text); return; }   /* v2.59：建物の中にいる時は、断面図の中で */
  w.bub = { text, until: now + 2800 };
}
/* v2.59（57）：観察中の作業員が建物に入ったら、その断面図（中の様子）を開き、出たら閉じる。独り言は断面図の中で */
let obsIn = null, obsCand = null, obsCandT = 0;   // { id, kind:'fac'|'office'|'lab', t }・入ってすぐ出る時に開いたり閉じたりしないよう、1.5秒いたら開く
function obsPlace(w) {
  if (w.state === 'work' && w.target && w.target.type === 'fac' && w.target.f !== 'vend') return { id: 'f' + w.target.c, kind: 'fac', t: w.target };
  if (w.state === 'work' && w.target && w.target.type === 'lab') return { id: 'lab', kind: 'lab' };
  if (w.state === 'work' && isPost(w.target)) return { id: 'p' + stationKey(w.target), kind: 'fac', t: w.target };   /* v2.78 */
  if (w.state === 'shower' && w.shower !== undefined && S.st.get(w.shower)) return { id: 's' + w.shower, kind: 'fac', t: S.st.get(w.shower) };   /* v2.76 */
  if (w.state === 'vend' && w.vend && S.st.get(w.vend.k)) return { id: 'v' + w.vend.k, kind: 'fac', t: S.st.get(w.vend.k) };
  if (w.state === 'rest' || w.state === 'idle' || w.state === 'off') return { id: 'office', kind: 'office' };
  return null;
}
function obsShut() {   // 自分で開いた物だけ閉じる（人が開き直した物は、そのまま）
  const o = obsIn; obsIn = null; if (!o) return;
  if (o.kind === 'fac') { if (popTarget === o.t) closePop(); }
  else { const id = o.kind === 'office' ? 'office' : 'skillPanel'; if (!$(id).hidden) togglePanel(id); }
}
function obsInside(w) {
  const p = w ? obsPlace(w) : null;
  if (obsIn && (!p || p.id !== obsIn.id)) obsShut();
  if (!p || obsIn || catchBusy) { obsCand = null; return; }
  if (!obsCand || obsCand !== p.id) { obsCand = p.id; obsCandT = performance.now(); return; }
  if (performance.now() - obsCandT < 1500) return;
  const busy = !$('confirm').hidden || (popTarget && popTarget !== p.t) || [...document.querySelectorAll('.panel')].some(e => !e.hidden && e.id !== 'office' && e.id !== 'skillPanel');
  if (busy) return;   // ほかの画面を開いている時は、じゃましない
  obsIn = p;
  if (p.kind === 'fac') { if (popTarget !== p.t) openPop(p.t); }
  else { const id = p.kind === 'office' ? 'office' : 'skillPanel'; if ($(id).hidden) togglePanel(id); }
}
function obsCutSay(w, text) {   // 断面図の中で独り言（人の頭の上）
  const now = performance.now(); sfx('talk');   // v2.96
  if (obsIn.kind === 'fac') { const who = Math.max(0, facHeads.findIndex(h => h[2] === 's')); cutBub = { kind: 'fac', i: 0, text, until: now + 2800, who }; return; }
  const rooms = cutRooms(obsIn.kind); let i = obsIn.kind === 'office' ? rooms.findIndex(r => r.key === (w.boss ? 'boss' : 'rest')) : rooms.findIndex(r => r.n > 0);
  if (i < 0) i = 0; cutBub = { kind: obsIn.kind, i, text, until: now + 2800, who: 0 };
}
function addHop(k, of, c, r, dx, dy) {
  if (hops.length > 200 || catchBusy || autoBusy) return;   /* 重い時も描く（出たり出なかったりは混乱するので。1つにつき資源の絵1回ぶんで軽い） */
  hops.push({ k, of, x0: c + 0.5 + dx * 0.3, y0: r + 0.5 + dy * 0.3, x1: c + 0.5 + dx * 0.7, y1: r + 0.5 + dy * 0.7, t0: S.time });
}
function passThrough(m, mc, mr, it) {
  const [dx, dy] = DIRS[m.dir];
  const fc = mc + dx, fr = mr + dy;
  const next = machineAt(fc, fr);
  if (next) {
    if (accepts(next, it)) { addHop(it.k, it.of, mc, mr, dx, dy); absorb(next, it); it.gone = true; return true; }
    if (thruIn(fc, fr) >= THRU_MAX_()) return false;   // 次の機械も受け付けない → その中を通り抜ける
    it.x = fc + 0.5 - dx * 0.4; it.y = fr + 0.5 - dy * 0.4; it.vy = 0; it.thru = true; it.tk = -1; thruAdd(fc, fr);
    return true;
  }
  if (!canPut(fc, fr)) return false;
  it.x = clamp(mc + 0.5 + dx * 0.72 + rand(-0.1, 0.1), fc + 0.04, fc + 0.96);
  it.y = clamp(mr + 0.5 + dy * 0.72 + rand(-0.1, 0.1), fr + 0.04, fr + 0.96);
  it.vy = 0; it.tk = -1;
  return true;
}
function emitFront(k, m) {
  const c = cOf(k), r = rOf(k);
  const [dx, dy] = DIRS[m.dir];
  const fc = c + dx, fr = r + dy;
  const proto = { k: m.cur.k, v: m.cur.v, of: m.cur.of };
  if (!m.eject && !MACHINES[m.m].noOp) { const pm = supMulK(k, 'price'); if (pm > 1 && (proto.v !== undefined || (proto.k !== 'bag' && proto.k !== 'crate'))) proto.v = (proto.v !== undefined ? proto.v : ITEMS[proto.k].v) * pm; }   /* v2.78：監督詰所（売値重視）の階の機械から出る物 */
  const next = machineAt(fc, fr);
  if (next) {
    if (followWait && followWait.m === m) followWait.from = proto;   // 次の機械へ直接入る時も、ついて行く
    if (accepts(next, proto)) { addHop(proto.k, proto.of, c, r, dx, dy); absorb(next, proto); if (followWait && followWait.from === proto) followWait.from = null; return true; }
    if (followWait && followWait.from === proto) followWait.from = null;
    if (thruIn(fc, fr) >= THRU_MAX_()) return false;   // 次の機械が受け付けない物は、その中を通り抜けさせる
    const it = spawnItem(proto.k, fc + 0.5 - dx * 0.4, fr + 0.5 - dy * 0.4, fc, fr);
    it.thru = true; thruAdd(fc, fr); if (proto.v !== undefined) { it.v = proto.v; it.of = proto.of; }
    if (followWait && followWait.m === m) { followObj = it; followWait = null; }
    return true;
  }
  if (!canPut(fc, fr)) return false;
  const it = spawnItem(proto.k, c + 0.5 + dx * 0.72, r + 0.5 + dy * 0.72, fc, fr);
  if (proto.v !== undefined) { it.v = proto.v; it.of = proto.of; }
  if (followWait && followWait.m === m) { followObj = it; followWait = null; }   // v2.41：出てきた製品に乗りかえる
  return true;
}

// 資源を1個つくる（マスの中で少しばらけた位置に）
function spawnItem(k, x, y, cc, cr) {
  const it = {
    k, x: x + rand(-0.15, 0.15), y: y + rand(-0.15, 0.15), vy: 0,
    lane: rand(-0.22, 0.22),        // コンベア上で横にずれる量（整列させない）
    spd: rand(0.8, 1.2),            // 1個ずつ少し速さが違う
    ox: rand(-0.28, 0.28), oy: rand(-0.28, 0.28), // 溜まるときの位置
    tk: -1,
  };
  if (cc !== undefined) { it.x = clamp(it.x, cc + 0.04, cc + 0.96); it.y = clamp(it.y, cr + 0.04, cr + 0.96); }
  S.items.push(it);
  if (S.seenIt && !S.seenIt[k]) S.seenIt[k] = 1;   // 一度でも出た資源（カタログ・振り分け・コレクション用）
  return it;
}
const PARK_X = OFFICE_C - 0.35;   // フォークリフトの待機場所（事務所の左横）
function dockCol(c) {   // v2.05：荷おろし場に使える列（自分の土地で、ヤードの列でない。事務所・研究所の前でもよい）のうち、c にいちばん近い列（同じ近さなら左）
  const ok = x => x >= S.landL && x <= S.landR && x !== YARD_C;
  for (let d = 1; d < COLS; d++) for (const x of [c - d, c + d]) if (ok(x)) return x;
  return clamp(c, S.landL, S.landR);
}
function dockFix() {   // v2.04：前の版で自分の土地の外に積まれた山は、近くの荷おろし場へ移す
  for (const k of Object.keys(S.dock)) { const c = +k; if (owned(c) && c !== YARD_C) continue; const c2 = dockCol(c); if (c2 === c) continue; (S.dock[c2] || (S.dock[c2] = [])).push(...S.dock[c]); delete S.dock[c]; }
}
function toSurface(it) {
  if (it === followObj) { followObj = null; followWait = { up: S.time, x: it.x, y: it.y }; }   // v2.41：地上に着いたら、少し見せて終わり
  const c = clamp(Math.floor(it.x), 0, COLS - 1);
  if ((c === OFFICE_C || c === OFFICE_C + 1) && S.trip && tripAdd(it.k === 'bag' || it.k === 'crate' ? it.of : it.k, it.k === 'bag' ? 5 : it.k === 'crate' ? 25 : 1)) return;   // 事務所の真下：足りない材料は倉庫へ
  if (c === YARD_C || !owned(c)) {   // ヤードには直接上げられない：近くの荷おろし場へ（事務所・研究所の列はさける）。v2.04：自分の土地の外には積まない（作業員が行けず、リフトに乗れなくて詰む）
    const c2 = dockCol(c);
    (S.dock[c2] || (S.dock[c2] = [])).push({ k: it.k, v: it.v, of: it.of, rx: Math.random(), ry: Math.random() }); return;
  }
  (S.dock[c] || (S.dock[c] = [])).push({ k: it.k, v: it.v, of: it.of, rx: Math.random(), ry: Math.random() });
}
// 次に取りに行く荷おろし場（他の車が向かっていない、いちばん近い所）
function pickDock(f) {
  const taken = new Map();   // v2.22：その山に向かっている台数。山が大きければ、積める数で割った台数まで向かう（前は1つの山に1台だけ）
  for (const o of S.forks) if (o !== f && o.tc !== null && (o.state === 'toPick' || o.state === 'loading')) taken.set(o.tc, (taken.get(o.tc) || 0) + 1);
  let best = null, bd = Infinity;
  for (const c of Object.keys(S.dock)) {
    if (!S.dock[c].length || (taken.get(+c) || 0) >= Math.max(1, Math.ceil(S.dock[c].length / Math.max(1, valOf(f))))) continue;
    const d = Math.abs(+c + 0.5 - f.x);
    if (d < bd) { bd = d; best = +c; }
  }
  return best;
}
// v2.19 ホームセンター：フォークリフトが製品を店の前まで運ぶ（地上に出てきた物も、ヤードの物も）。いっぱいの物はヤードへ
// v2.20：袋は「袋（中身）」という別の商品として並べて売る（中身が製品の袋だけ）。棚の名前は 'bag:中身'
const hcKey = it => it.k === 'bag' ? (it.of ? 'bag:' + it.of : '') : it.k === 'crate' ? (it.of ? 'crate:' + it.of : '') : it.k;
const hcProd = k => !!k && !k.startsWith('crate:') && k !== 'crate' && (k.startsWith('bag:') ? !!ITEMS[k.slice(4)] && hcProd(k.slice(4)) : (!RAW_KINDS.has(k) && k !== 'bag' && !isRare(k) && k !== 'fuel' && !SPA_KINDS.has(k)));
const hcItem = k => k.startsWith('bag:') ? { k: 'bag', of: k.slice(4), v: ITEMS[k.slice(4)].v * 5 * 1.2 } : k.startsWith('crate:') ? { k: 'crate', of: k.slice(6), v: ITEMS[k.slice(6)].v * 25 * 1.2 * 1.15 } : { k };
const hcName = k => { const T = tx(); return k.startsWith('bag:') ? `${T.items.bag}（${T.items[k.slice(4)]}）` : k.startsWith('crate:') ? `${T.items.crate}（${T.items[k.slice(6)]}）` : T.items[k]; };
// v2.23：博物館も同じ仕組み（珍品だけ）。中身はホームセンター＝f.stock・博物館＝S.museum
const SHOP_KINDS = new Set(['soil', 'stone', 'gravel']);
const SPA_KINDS = new Set(['drumHot', 'yunohana', 'bathSalt']);   /* v2.75：温泉の売店に並べる物（お湯関連だけ。ホームセンターには並べない） */
const facSlotsOf = f => f && f.f === 'shop' ? 1 : BAL.facSlots;   // v2.40：お店は店番1人   // v2.40：お店に置ける物（土・石・砂利）
const storeFits = (h, k) => (h.f === 'hc' && hcProd(k)) || (h.f === 'shop' && SHOP_KINDS.has(k)) || (h.f === 'spa' && SPA_KINDS.has(k)) || (h.f === 'museum' && !!k && isRare(k));
const storeOf = h => (h.f === 'museum' ? (S.museum || (S.museum = {})) : (h.stock || (h.stock = {})));
function hcFor(k, load) {   // その物をまだ置けるホームセンター・博物館（load：もう積んでいる物も数える）
  if (!k || (!hcProd(k) && !isRare(k) && !SHOP_KINDS.has(k) && !SPA_KINDS.has(k))) return null;
  const extra = (load || []).filter(it => hcKey(it) === k).length;
  return S.fac.find(h => storeFits(h, k) && (storeOf(h)[k] || 0) + extra < 10) || null;
}
const hcYardJob = () => YARD_C >= 0 && S.fac.some(h => h.f === 'hc' || h.f === 'museum' || h.f === 'shop' || h.f === 'spa') && S.yard.some(it => hcFor(hcKey(it)));
function hcAfterLoad(f) {   // 積み終わったら：店に置ける物があれば店へ、無ければヤードへ
  const it = f.load.find(x => hcFor(hcKey(x))), h = it && hcFor(hcKey(it));
  if (h) { f.hcC = h.c; f.state = 'toHc'; } else f.state = 'toYard';
}
function updateForks(dt) {
  dockFix();   // v2.04：土地の外の山を、近くの荷おろし場へ
  for (const f of S.forks) {
    const move = tx => {
      const d = tx - f.x;
      if (Math.abs(d) > 0.01) { const nf = Math.sign(d); if (f.face && nf !== f.face) sfx('beep', f.x, YARD_R); f.face = nf; }   // v2.90：向きを変える時の「ぴっぴっ」
      const drv = opOf(f);   // 運転手がいないと遅い（自分で運転）
      f.x += Math.sign(d) * Math.min(Math.abs(d), forkSpeed(f.lv) * TUNE.fork * (drv ? techFactor(drv) : unmannedOf(f)) * dt);   // v1.05：運転手がいないと止まる（自動化でわずかに動く）
      f.moving = Math.abs(tx - f.x) > 0.01;
      return !f.moving;
    };
    f.moving = false;
    if (f.state === 'idle' || f.state === 'toPark') {
      if (hcYardJob() && !S.forks.some(o => o !== f && (o.state === 'toYardPick' || o.state === 'yardLoad'))) { f.state = 'toYardPick'; continue; }   // v2.19：ヤードの製品を店へ（1台ずつ）
      const c = pickDock(f);
      if (c !== null) { f.tc = c; f.state = 'toPick'; }
      else if (Math.abs(f.x - PARK_X) > 0.01) { f.state = 'toPark'; if (move(PARK_X)) f.state = 'idle'; }   // 仕事が無ければ事務所の横へ
      else f.state = 'idle';
      continue;
    }
    if (f.state === 'toPick') { if (move(f.tc + 0.5)) { f.state = 'loading'; f.acc = 0; } continue; }
    if (f.state === 'loading') {
      const pile = S.dock[f.tc] || [];
      f.acc += dt * FORK.rate;
      while (f.acc >= 1 && pile.length && f.load.length < valOf(f)) { f.load.push(pile.pop()); f.acc--; }   // v1.02：新しく溜まった物（山の上）から取る
      if (!pile.length) delete S.dock[f.tc];
      if (f.load.length >= valOf(f) || !pile.length) {
        const c = f.load.length < valOf(f) ? pickDock(f) : null;   // まだ積めるなら、ほかの山にも寄る
        if (c !== null) { f.tc = c; f.state = 'toPick'; } else { f.tc = null; hcAfterLoad(f); }
      }
      continue;
    }
    if (f.state === 'toYard') { if (YARD_C < 0) continue; if (move(YARD_C + 0.5)) { f.state = 'unloading'; f.acc = 0; } continue; }   // ヤードが無い間は、積んだまま待つ
    if (f.state === 'unloading') {
      f.acc += dt * FORK.rate * 1.5;
      while (f.acc >= 1 && f.load.length) { const it = f.load.shift(); S.yard.push({ ...it, rx: Math.random(), ry: Math.random() }); f.acc--; }
      if (!f.load.length) f.state = 'idle';
    }
    if (f.state === 'toHc') {   // 店の前へ
      const h = S.fac.find(x => (x.f === 'hc' || x.f === 'museum' || x.f === 'shop' || x.f === 'spa') && x.c === f.hcC);
      if (!h) { f.state = 'toYard'; continue; }
      if (move(h.c + 0.5)) { f.state = 'hcUnload'; f.acc = 0; }
      continue;
    }
    if (f.state === 'hcUnload') {   // 店の前でおろす。置けない物は積んだままヤードへ
      const h = S.fac.find(x => (x.f === 'hc' || x.f === 'museum' || x.f === 'shop' || x.f === 'spa') && x.c === f.hcC), st = h ? storeOf(h) : null;
      f.acc += dt * FORK.rate * 1.5;
      while (st && f.acc >= 1) {
        const i = f.load.findIndex(it => storeFits(h, hcKey(it)) && (st[hcKey(it)] || 0) < 10); if (i < 0) break;
        const k = hcKey(f.load.splice(i, 1)[0]); f.acc--;
        if (h.f === 'museum' && !st[k]) { const msg = tx().museumNew(tx().items[k]); say(msg, 5000, 'good'); addHist(msg); }   // はじめての珍品
        st[k] = (st[k] || 0) + 1;
      }
      if (!st || !f.load.some(it => storeFits(h, hcKey(it)) && (st[hcKey(it)] || 0) < 10)) { f.hcC = null; if (f.load.length) hcAfterLoad(f); else f.state = 'idle'; }   /* v2.85：残りを並べられるほかの店（温泉・お店・博物館・ホームセンター）へ続けて回る */
      continue;
    }
    if (f.state === 'toYardPick') { if (YARD_C < 0) { f.state = 'idle'; continue; } if (move(YARD_C + 0.5)) { f.state = 'yardLoad'; f.acc = 0; } continue; }
    if (f.state === 'yardLoad') {   // ヤードで、店に置ける製品だけを積む
      f.acc += dt * FORK.rate;
      let more = true;
      while (f.acc >= 1 && f.load.length < valOf(f)) {
        const i = S.yard.findIndex(it => hcFor(hcKey(it), f.load)); if (i < 0) { more = false; break; }
        const it = S.yard.splice(i, 1)[0]; f.load.push({ k: it.k, v: it.v, of: it.of }); f.acc--;
      }
      if (!more || f.load.length >= valOf(f) || !S.yard.some(it => hcFor(hcKey(it), f.load))) { if (f.load.length) hcAfterLoad(f); else f.state = 'idle'; }
      continue;
    }
  }
}

// ---- パイプライン：湧き口から地上（地下1段目のパイプ）までつながっていれば、タンクにたまる ----
let netCache = { ver: -1, info: new Map() };
// ---- v2.80 パイプは辺の上（キノメノ19の作り直し） ----
// 角 vk(c,r)＝マス(c,r)の左上の角。辺 e＝vk*2（右へ1本＝横）／vk*2+1（下へ1本＝縦）。S.pe[e]＝1
// 立体交差 S.px[v]＝1：中心の角から上下左右に1本ずつ腕が出る。縦の腕どうし・横の腕どうしだけがつながり、縦と横は混ざらない。中心の角には何もつなげない
// つながる：管の端（□）が同じ角で重なる時だけ。湧き口・地上の施設・シャワー室・バルブは、その周りの角に管の端が重なればつながる（建物は管どうしを中継しない）
const LIQ_FAC = { spa: ['hot'], park: ['hot'], power: ['hot', 'oil'], refinery: ['oil'] };   // その施設が使う液体
let pipeMigNote = null;   // v2.80：置き換えのお知らせ（遊び始めたら1回）
let pipeVer = 0, pnCache = { sig: '', nets: [], at: new Map(), wells: new Map(), valves: new Map(), touch: [] };
const PBIT = { up: 1, right: 2, down: 4, left: 8 };   // 古いパイプ（v2.79まで）の向きの印。置き換えに使う
const dName = (dx, dy) => (dx === 1 ? 'right' : dx === -1 ? 'left' : dy === 1 ? 'down' : 'up');
let pipeLastK = null, pipeLastT = 0, pipeSides = 0;   // 使わなくなった（古いボタンのため残す）
const VW = COLS + 2;   // 角の列（左の外側の1列も入れる）
const vk = (c, r) => r * VW + c + 1, vcOf = v => (v % VW) - 1, vrOf = v => Math.floor(v / VW);
const eKey = (c, r, vert) => vk(c, r) * 2 + (vert ? 1 : 0);
const eA = e => e >> 1, eB = e => (e & 1 ? (e >> 1) + VW : (e >> 1) + 1);   // 辺の両端の角
const eVert = e => !!(e & 1);
const pxV = v => !!(S.px && S.px[v]);
const pxArms = v => { const c = vcOf(v), r = vrOf(v); return [eKey(c - 1, r, 0), eKey(c, r, 0), eKey(c, r - 1, 1), eKey(c, r, 1)]; };
const pxEnds = v => { const c = vcOf(v), r = vrOf(v); return [vk(c, r - 1), vk(c, r + 1), vk(c - 1, r), vk(c + 1, r)]; };   // 縦の両端・横の両端
const cellCorners = (c, r) => [vk(c, r), vk(c + 1, r), vk(c, r + 1), vk(c + 1, r + 1)];
const pipeCount = () => Object.keys(S.pe || {}).length + Object.keys(S.px || {}).length;
function edgeSpot(e) {   // この辺に管を置ける場所か（となりのマスのどちらかが掘ってある。地面の線の上もよい）
  const v = eA(e), c = vcOf(v), r = vrOf(v), dug = (cc, rr) => inB(cc, rr) && rr >= SKY && blk(cc, rr) === null;
  if (r < SKY) return false;
  if (eVert(e)) return dug(c - 1, r) || dug(c, r);
  if (!inB(c, r)) return false;
  return r === SKY || dug(c, r - 1) || dug(c, r);
}
function pipeNets() {
  const sig = pipeVer + '|' + S.stVer + '|' + S.fac.map(f => f.f + f.c).join(',');
  if (pnCache.sig === sig) return pnCache;
  const par = new Map(), adj = new Map();
  const fd = x => { let r = x; while (par.get(r) !== r) r = par.get(r); while (x !== r) { const n = par.get(x); par.set(x, r); x = n; } return r; };
  const add = v => { if (!par.has(v)) { par.set(v, v); adj.set(v, []); } };
  const link = (a, b) => { add(a); add(b); adj.get(a).push(b); adj.get(b).push(a); const ra = fd(a), rb = fd(b); if (ra !== rb) par.set(ra, rb); };
  for (const ks of Object.keys(S.pe || {})) { const e = +ks; link(eA(e), eB(e)); }
  for (const ks of Object.keys(S.px || {})) { const [a, b, c2, d] = pxEnds(+ks); link(a, b); link(c2, d); }
  { /* v2.84 直づけ：湧き口と、液体を使う建物（施設・バルブ・シャワー室・化学プラント）が角を共有していれば、管が無くてもその角でつながる */
    const wv = new Set(); for (const [k, s] of S.st) if (s.type === 'well') for (const v of cellCorners(cOf(k), rOf(k))) wv.add(v);
    const us = []; for (const [k, s] of S.st) if (s.type === 'machine' && MACHINES[s.m] && (MACHINES[s.m].valve || MACHINES[s.m].shower || MACHINES[s.m].oilIn)) us.push(cellCorners(cOf(k), rOf(k)));
    for (const f of S.fac) if (LIQ_FAC[f.f]) us.push(cellCorners(f.c, YARD_R));
    if (wv.size) for (const cs of us) { const sh = cs.filter(v => wv.has(v)); sh.forEach((v, i) => { add(v); if (i) link(sh[0], v); }); }
  }
  const nets = [], at = new Map(), byRoot = new Map(), wells = new Map(), valves = new Map(), touch = [];
  for (const v of par.keys()) { const rt = fd(v); let net = byRoot.get(rt); if (!net) { net = { id: nets.length, verts: [], wells: [], facs: [], kinds: new Set(), flow: false, dist: new Map() }; nets.push(net); byRoot.set(rt, net); } net.verts.push(v); at.set(v, net); }
  const contact = (c, r, cb, cons, use) => { for (const v of cellCorners(c, r)) { const n = at.get(v); if (n) { cb(n); touch.push({ v, bx: c + 0.5, by: r + 0.5, net: n, cons, use }); } } };   // use：その建物が使う液体（null＝どちらでも）
  for (const [k, s] of S.st) {
    if (s.type === 'well') contact(cOf(k), rOf(k), n => { if (!n.wells.includes(k)) { n.wells.push(k); n.kinds.add(s.kind); } if (!wells.has(k)) wells.set(k, n); }, false);
    else if (s.type === 'machine' && MACHINES[s.m] && (MACHINES[s.m].valve || MACHINES[s.m].shower || MACHINES[s.m].oilIn)) contact(cOf(k), rOf(k), n => { if (!valves.has(s)) valves.set(s, []); if (!valves.get(s).includes(n)) valves.get(s).push(n); }, true, MACHINES[s.m].shower ? ['hot'] : MACHINES[s.m].oilIn ? ['oil'] : null);
  }
  for (const f of S.fac) if (LIQ_FAC[f.f]) contact(f.c, YARD_R, n => { if (!n.facs.includes(f)) n.facs.push(f); }, true, LIQ_FAC[f.f]);
  const dq = [];   // 使う所（施設・バルブ・シャワー室）の角からの距離（流れの向きの絵に使う）
  for (const q of touch) if (q.cons && !q.net.dist.has(q.v)) { q.net.dist.set(q.v, 0); dq.push(q.v); }
  for (let i = 0; i < dq.length; i++) { const v = dq[i], n = at.get(v), d = n.dist.get(v); for (const u of adj.get(v)) if (!n.dist.has(u)) { n.dist.set(u, d + 1); dq.push(u); } }
  for (const net of nets) {
    net.mixed = net.kinds.size > 1;
    if (net.mixed) {   // v2.30：お湯と石油が混ざった網。湧き口の多い方を流す（同じならお湯）
      const cnt = {}; for (const wk of net.wells) { const kd = (S.st.get(wk) || {}).kind; cnt[kd] = (cnt[kd] || 0) + 1; }
      net.kind = (cnt.oil || 0) > (cnt.hot || 0) ? 'oil' : 'hot';
    } else net.kind = net.kinds.size === 1 ? [...net.kinds][0] : null;
  }
  pnCache = { sig, nets, at, wells, valves, touch };
  return pnCache;
}
const wellNet = k => pipeNets().wells.get(k) || null;
const pipeNetAtV = v => pipeNets().at.get(v) || null;
function pipeMigrate() {   // v2.80：マスのパイプ（v1.72〜v2.79）を辺のパイプへ。マス(c,r)の節 → 角(c,r)、つないだ向き → となりの角までの辺
  const old = S.pipes || {}; S.pe = S.pe || {}; S.px = S.px || {};
  const isW = (c, r) => inB(c, r) && (S.st.get(key(c, r)) || {}).type === 'well';
  const has = (o, d) => !!o && (o.x || o.l === undefined || !!(o.l & PBIT[d]));   // l の無い古い管は全部の向き
  const keys = Object.keys(old).map(Number).sort((a, b) => a - b);
  let drop = 0, back = 0;
  for (const k of keys) {   // 交差を先に（腕が重なる時や、置けない時は普通の継ぎ目にする）
    if (!old[k].x) continue; const v = vk(cOf(k), rOf(k));
    if (pxEnds(v).some(pxV) || pxArms(v).some(e => !edgeSpot(e))) { old[k] = { l: 15, wasX: 1 }; continue; }
    S.px[v] = 1;
  }
  for (const k of keys) {
    const o = old[k]; if (o.x) continue;
    const c = cOf(k), r = rOf(k); let any = false;
    for (const [dx, dy] of NB) {
      const d = dName(dx, dy), nc = c + dx, nr = r + dy; if (!has(o, d)) continue;
      const no = inB(nc, nr) && old[key(nc, nr)];
      const ok = no ? has(no, OPP[d]) : isW(nc, nr);
      if (!ok) continue;
      any = true;
      if (!no && (dx === -1 || dy === -1)) continue;   // 左・上の湧き口とは、もう角が重なっている
      const e = dx === 1 ? eKey(c, r, 0) : dx === -1 ? eKey(c - 1, r, 0) : dy === 1 ? eKey(c, r, 1) : eKey(c, r - 1, 1);
      if (pxV(eA(e)) || pxV(eB(e)) || !edgeSpot(e)) continue;   // 交差の腕と重なる所は、腕が受け持つ
      S.pe[e] = 1;
    }
    if (!any) { drop++; back += Math.floor(COST.pipe / 2); }
  }
  S.money += back; delete S.pipes; pipeVer++;
  return { n: drop, back };
}
// 1秒ごと：湧き口の量を、つながった施設が空いている分だけ分け合う（いっぱいなら流れない）
function updateLiquids(dt) {
  S.liqT = (S.liqT || 0) + dt;
  if (S.liqT < 1) return;
  S.liqT -= 1;
  const valves = new Map();   /* v2.74：網ごとのバルブ（動いている物） */
  for (const m of typeList('mach')) { if (!MACHINES[m.m] || !(MACHINES[m.m].valve || MACHINES[m.m].shower || MACHINES[m.m].oilIn) || m.off) continue; const n = valveNet(m); if (n) { if (!valves.has(n)) valves.set(n, []); valves.get(n).push(m); } }
  for (const net of pipeNets().nets) {
    net.flow = false;
    const vs = (valves.get(net) || []).filter(m => (!(m.liq > 0) || m.lk === net.kind) && !(MACHINES[m.m].shower && (net.kind !== 'hot' || net.mixed)) && !(MACHINES[m.m].oilIn && net.kind !== 'oil'));   /* v2.81：化学プラントは石油だけ */   /* v2.76：シャワー室はお湯だけ（石油の混ざった管からは取らない） */
    if (!net.kind || (!net.facs.length && !vs.length)) continue;
    let left = net.wells.filter(wk => (S.st.get(wk) || {}).kind === net.kind).length * WELL_RATE[net.kind];   // v2.30：混ざった網では、流す方の湧き口だけ
    const take = net.facs.filter(f => LIQ_FAC[f.f].includes(net.kind) && (!(f.liq > 0) || f.lk === net.kind) && !(net.mixed && (f.f === 'spa' || f.f === 'park')));   /* v2.58：石油の混ざった網のお湯は、温泉に送らない（油の混ざったお風呂には入らない。キノメノ28） */
    for (let loop = 0; loop < 4 && left > 1e-6; loop++) {
      const open = [...take, ...vs].filter(f => (f.liq || 0) < (f.type === 'machine' ? MACHINES.valve.valve : BAL.tankCap)); if (!open.length) break;
      const share = left / open.length;   // 施設とバルブで平等に
      for (const f of open) { const add = Math.min(share, (f.type === 'machine' ? MACHINES.valve.valve : BAL.tankCap) - (f.liq || 0)); f.liq = (f.liq || 0) + add; f.lk = net.kind; left -= add; if (add > 0) net.flow = true; }
    }
  }
}
// 地上の施設：製油所（石油2→燃料1、ヤードへ）・発電所（お湯か石油を燃やして売電）・温泉（お客さんが来る）
const facWorkers = f => S.workers.filter(w => w.target === f && w.state === 'work');
const facRate = f => { const ws = facWorkers(f); return ws.length ? ws.reduce((a, w) => a + techFactor(w), 0) : BAL.facSlow; };
const visitors = f => S.cars.filter(c => c.f === f.c).length;
const CAR_COLS = ['#d8543c', '#3f7cc4', '#e8c34a', '#5aa36a', '#eeeeea', '#4a4a50'];
// v2.40 免許のバス：研究「フォークリフト免許」の後、事務所の左にバスが来る。休憩中で免許のない人が乗り、
// 20人か40秒で出発→しばらくして戻って降ろす。全員が取るか8往復で終わり（効果は研究の時点でもう付いている＝演出だけ）
let licBus = null;   // {ph:'come'|'wait'|'go'|'away'|'back', t, x, riders, sayT}（保存しない）
const LIC_X = () => OFFICE_C - 1.75;
let busWalk = [];   /* v2.59（66）：乗り降りの人の絵（事務所の入口⇔バスの戸を歩く。見た目だけ・保存しない） */
function busWalkAdd(w, toBus, i) { const a = OFFICE_C + 0.7, z = LIC_X() + 1.1; busWalk.push({ id: w.id, x0: toBus ? a : z, x1: toBus ? z : a, t0: S.time + i * 0.45, d: Math.abs(z - a) / 1.4 }); }
function updateLicBus(dt) {
  if (!sk('forkLic')) return;
  if (!S.lic) S.lic = { n: 0 };
  if (S.lic.done) { licBus = null; return; }
  const left = () => S.workers.filter(w => isStaff(w) && !w.lic);
  if (!licBus) { if (!left().length) return licDone(); licBus = { ph: 'come', t: 0, x: -3, riders: [], sayT: -99 }; }
  const b = licBus, spd = 2.2; b.t += dt;
  b.riders = b.riders.filter(w => S.workers.includes(w));
  if (b.ph === 'come') { b.x = Math.min(LIC_X(), b.x + spd * dt); if (b.x >= LIC_X()) { b.ph = 'wait'; b.t = 0; } }
  else if (b.ph === 'wait') {
    let nb = 0; for (const w of S.workers) if (b.riders.length < 20 && isStaff(w) && !w.lic && !w.onBus && (w.state === 'rest' || w.state === 'idle')) { w.onBus = 1; if (w.state === 'idle') { w.state = 'rest'; w.path = []; w.target = null; } b.riders.push(w); busWalkAdd(w, true, nb++); }   /* v2.59：待機の人も乗る。待っている間、仕事を探す前にバスへ（機械より先） */
    const walking = busWalk.some(q => S.time < q.t0 + q.d);
    if (!walking && (b.riders.length >= 20 || (b.t > 45 && b.riders.length))) { b.ph = 'go'; b.t = 0; b.sayT = S.time; sfx('horn', b.x, YARD_R, null, () => [b.x, YARD_R]); }   /* v2.59：待ち時間を長く（15→45秒）。乗り込む人が歩いている間は出ない */
  } else if (b.ph === 'go') { b.x -= spd * dt; if (b.x < -3) { b.ph = 'away'; b.t = 0; } }
  else if (b.ph === 'away') { if (b.t > 20) { b.ph = 'back'; b.t = 0; } }   // v2.49：短く（人が抜ける時間を減らす）
  else if (b.ph === 'back') {
    b.x = Math.min(LIC_X(), b.x + spd * dt);
    if (b.x >= LIC_X()) {
      b.riders.forEach((w, i) => { w.lic = 1; w.onBus = 0; w.stamina = Math.max(w.stamina, maxStamina(w)); busWalkAdd(w, false, i); });   /* v2.59：降りて事務所へ歩く絵 */
      b.riders = []; S.lic.n++; addHist(tx().licBack);
      if (!left().length || S.lic.n >= 8) return licDone();
      b.ph = 'wait'; b.t = 0;
    }
  }
}
function licDone() {
  for (const w of S.workers) { if (isStaff(w)) w.lic = 1; w.onBus = 0; }
  S.lic.done = 1; licBus = null; const m = tx().licAll; say(m, 5000, 'good'); addHist(m);
}
function drawLicBus(cell) {
  busWalk = busWalk.filter(q => S.time < q.t0 + q.d);
  for (const q of busWalk) { const p = (S.time - q.t0) / q.d; if (p < 0) continue; const ww = S.workers.find(x => x.id === q.id); if (!ww) continue; const f = { id: ww.id, boss: ww.boss, lv: ww.lv, stamina: ww.stamina, path: [0], state: 'walk', lx: 0, vT: -9, face: q.x1 < q.x0 ? -1 : 1, dx: q.x1 < q.x0 ? -1 : 1 }; drawWorker((q.x0 + (q.x1 - q.x0) * p) * cell, (YARD_R + 0.5) * cell, f); }
  const b = licBus; if (!b || b.ph === 'away') return;
  const x = b.x * cell, by = groundY(), w = cell * 1.5, h = cell * 0.5;
  drawBusShape(x, by, w, h, b.riders.length);
  if (S.time - b.sayT < 2.5) bubbles.push([x + w * 0.5, by - h - 2, tx().licGo, true]);   // v2.48：画面の外までバスについて行く   // 出発の時だけ。バスについて行って、少しで消える
}
function drawBusShape(x, by, w, h, riders) {   // v2.47：コレクションでも使う
  ctx.fillStyle = '#e8b830'; ctx.fillRect(x, by - h, w, h * 0.8);   // 黄色い車体
  ctx.fillStyle = '#3a7bd5'; ctx.fillRect(x, by - h * 0.42, w, h * 0.08);   // 青い線
  ctx.fillStyle = '#cfe6f5'; for (let i = 0; i < 4; i++) ctx.fillRect(x + w * (0.08 + i * 0.2), by - h * 0.9, w * 0.14, h * 0.3);   // 窓
  ctx.fillStyle = '#2b2b2e'; ctx.fillRect(x + w * 0.12, by - h * 0.22, w * 0.14, h * 0.22); ctx.fillRect(x + w * 0.72, by - h * 0.22, w * 0.14, h * 0.22);   // タイヤ
  const n = Math.min(4, riders); ctx.fillStyle = '#f2c79a'; for (let i = 0; i < n; i++) ctx.fillRect(x + w * (0.13 + i * 0.2), by - h * 0.78, w * 0.05, h * 0.14);   // 窓の顔
}
function updateFacs(dt) {
  for (const f of S.fac) {
    if (LIQ_FAC[f.f]) {   // v2.37：満タンで開店・0で閉店（開いている間も補給は効く）。v2.58：製油所も（キノメノ74）
      if (!f.open && (f.liq || 0) >= BAL.tankCap - 0.01) f.open = true;
      else if (f.open && (f.liq || 0) <= 0.01) f.open = false;
    }
    f.t = (f.t || 0) + dt * facRate(f);
    if (f.f === 'refinery') {
      if (f.t >= 4) { if (f.open && (f.liq || 0) >= 2 && f.lk === 'oil') { f.t -= 4; f.liq -= 2; S.yard.push({ k: 'fuel', rx: Math.random(), ry: Math.random() }); } else f.t = 4; }
    } else if (f.f === 'power') {
      while (f.t >= 1) {
        f.t -= 1;
        // v1.72：自分のタンクにある液体（つないだ管がお湯ならお湯、石油なら石油）
        const src = f.open && (f.liq || 0) >= 1 ? f.lk : null;   // v2.37：開店中だけ
        if (!src) { f.t = 0; break; }
        f.liq -= 1; f.acc = (f.acc || 0) + (src === 'oil' ? 4 : 2) * TUNE.price / 2.5;
        if (f.acc >= 20) { earn(Math.round(f.acc), f.c + 0.5, YARD_R - 0.2); addRev('f:power', Math.round(f.acc)); f.acc = 0; }   /* v2.57：売れ筋に施設も */
      }
    } else if (f.f === 'shop') {   // v2.40 お店：土・石・砂利だけ。お客さんは1人ずつ、長く居る。出荷の1.05倍
      const st = f.stock || (f.stock = {});
      if (f.t >= 12) {
        const ks = Object.keys(st).filter(k => st[k] > 0);
        if (ks.length && visitors(f) < 1) {
          f.t -= 12; let fee = 0;
          for (let q = 1 + Math.floor(Math.random() * 3); q > 0 && ks.length; q--) { const k = ks.splice(Math.floor(Math.random() * ks.length), 1)[0]; st[k]--; const v1 = itemVal({ k }) * 1.05; fee += v1; addRev(k, v1); }
          S.cars.push({ f: f.c, x: -1.2, st: 'in', t: 0, fee: Math.round(fee), shop: 1, col: CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)] });
        } else f.t = 12;
      }
    } else if (f.f === 'hc') {   // 46 ホームセンター
      const st = f.stock || (f.stock = {});
      if (f.cr) delete f.cr;   // v2.19：店員の運び込みはやめた（フォークリフトが店の前まで運ぶ）
      if (f.t >= 8) {
        const ks = Object.keys(st).filter(k => st[k] > 0);
        if (ks.length && visitors(f) < 5) {   // v2.22：5組まで。1組が1〜3種類を1個ずつ買う
          f.t -= 8;
          const pick = Math.floor(Math.random() * (ks.length + 1));   /* v2.58：来る前に買う物を決める（今ある商品＋「来ない」で抽選。品数が多いほど来やすい）。買うのは店に着いてから。売り切れなら買わずに帰る（キノメノ79） */
          if (pick < ks.length) {
            const want = [ks.splice(pick, 1)[0]];
            for (let q = Math.floor(Math.random() * 3); q > 0 && ks.length; q--) want.push(ks.splice(Math.floor(Math.random() * ks.length), 1)[0]);
            S.cars.push({ f: f.c, x: -1.2, st: 'in', t: 0, want, col: CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)] });
          }
        }
        else f.t = 8;
      }
    } else if (f.f === 'museum') {
      const col = S.museum || (S.museum = {});   // v2.23：珍品はフォークリフトが運び込む（前はヤードから一瞬で移っていた）
      const kinds = Object.keys(col).filter(k => col[k] > 0).length;
      if (f.t >= 10) {
        if (kinds && visitors(f) < 3) {
          f.t -= 10; let fee = BAL.museumFee * kinds * TUNE.price / 2.5; const mus = Math.round(fee);   /* v2.64：入館料は売れ筋の「博物館」に（売店の珍品は品物の方へ） */
          const dup = Object.keys(col).filter(k => col[k] > 1);   // 売店：2個以上ある珍品を1個買っていく（展示の1個は必ず残す）
          if (dup.length && Math.random() < 0.5) { const k = dup[Math.floor(Math.random() * dup.length)]; col[k]--; const v1 = itemVal({ k }) * 1.5; fee += v1; addRev(k, v1); }
          S.cars.push({ f: f.c, x: -1.2, st: 'in', t: 0, fee: Math.round(fee), mus, col: CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)] });
        }
        else f.t = 10;
      }
    } else if (f.f === 'park') {   /* v2.68（30）公園：噴水がお湯をほんの少し使う（1秒に0.05） */
      if (f.open && (f.liq || 0) > 0) f.liq = Math.max(0, f.liq - 0.05 * dt);
    } else if (f.f === 'spa') {
      if (f.open && (f.liq || 0) > 0) f.liq = Math.max(0, f.liq - 0.4 * dt);   // v2.22：掛け流し（お湯が1秒に0.4ずつ流れ出る）。v2.37：開店中だけ
      // v2.24：お客さんは30人まで（1秒に1組くらい・作業員で速い）。入っている間、1人が1秒に0.15ずつお湯を使う → 湧き口が何本もあると混む
      const inside = S.cars.filter(c => c.f === f.c && c.st === 'inside').length;
      if (inside && f.lk === 'hot') f.liq = Math.max(0, (f.liq || 0) - 0.15 * inside * dt);
      if (f.t >= 1) {
        // v2.37：お客さんの来方に波（数分の周期で、多い時と少ない時。前はずっと30人満員だった）
        const wave = 0.5 + 0.45 * Math.sin(S.time / 45 + f.c * 1.7) + 0.05 * Math.sin(S.time / 7);
        if (f.open && f.lk === 'hot' && visitors(f) < 30) { f.t -= 1; if (Math.random() < wave) S.cars.push({ f: f.c, x: -1.2, st: 'in', t: 0, spa: 1, col: CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)] }); }
        else f.t = 1;
      }
    }
  }
  // 温泉のお客さん：車で来る → 歩いて入る → 入浴 → 歩いて出る → 車で帰る（帰る時に料金）
  for (let i = S.cars.length - 1; i >= 0; i--) {
    const car = S.cars[i], slot = S.cars.filter(o => o.f === car.f && o.st !== 'out').indexOf(car), to = car.f + 0.1 - (Math.max(0, slot) % 3) * 0.06;   // v2.39：駐車場は1台分の幅（重なって止まる。少しずつずらす。地上がごちゃつくので）
    if (car.st === 'in') { car.x = Math.min(to, car.x + 2.5 * dt); if (car.x >= to) { car.st = 'walkIn'; car.t = 0; } }
    else if (car.st === 'walkIn') { car.t += dt; if (car.t >= 0.8) { car.st = 'inside'; car.t = 0; if (car.spa && Math.random() < 0.35) sfx('zabu', car.f + 0.5, YARD_R);   /* v3.06：お客さんが入るたびではなく、ときどき */ } }
    else if (car.st === 'inside') { car.t += dt; if (car.t >= (car.spa ? 10 : car.shop ? 10 : 8)) { car.st = 'walkOut'; car.t = 0; { const hf0 = facAt(car.f); if (hf0) lifeFac(hf0.f); } if (car.want) { car.fee = 0; const hf = facAt(car.f), st = hf && hf.stock; for (const k of car.want) if (st && st[k] > 0) { st[k]--; const v1 = itemVal(hcItem(k)) * 1.5; car.fee += v1; addRev(k, v1); } car.fee = Math.round(car.fee); if (!car.fee) continue; }   /* v2.58：ホームセンターは、出る時に棚にある物だけ買う */
      const fee0 = car.fee || Math.round(40 * TUNE.price / 2.5); let buy = 0;
      if (car.spa && Math.random() < 1 / 3) { const hf = facAt(car.f), st = hf && hf.stock, ks = st ? Object.keys(st).filter(k => st[k] > 0 && SPA_KINDS.has(k)) : []; if (ks.length) { const k = ks[Math.floor(Math.random() * ks.length)]; st[k]--; buy = Math.round(itemVal({ k }) * 1.3); addRev(k, buy); } }   /* v2.75：温泉の売店（3人に1人が1個・出荷の1.3倍） */
      earn(fee0 + buy, car.f + 0.5, YARD_R - 0.2); if (car.spa) addRev('f:spa', fee0); if (car.mus) addRev('f:museum', car.mus); } }
    else if (car.st === 'walkOut') { car.t += dt; if (car.t >= 0.8) { car.st = 'out'; car.t = 0; } }
    else { car.x -= 2.5 * dt; if (car.x < -2) S.cars.splice(i, 1); }
    if (!facAt(car.f) && car.st !== 'out') car.st = 'out';   // 温泉が無くなった
  }
}

// 最初の資金ショート：1000のプレゼント（返さなくてよい。1回だけ）
// 人事部・技術部・市場調査（研究して、事務所でオン・オフ）
// 部署の報告：たまった分を、部署ごとに順番に1つずつ知らせる（多い時はまとめて「3人」など）
let deptLog = { hr: 0, tech: 0, sales: [], techAt: null }, deptTurn = 0, deptSaid = {};
const DEPT_GAP = 120;   // 同じ部署の報告は、ゲームの2か月に1回まで（その間の分はまとめる）
function autoDepts() {
  const mBefore = S.money; try { autoDepts0(); } finally { if (S.money < mBefore) S.stats.deptCost = (S.stats.deptCost || 0) + (mBefore - S.money); }   // 部署が使ったお金（放置の見積もりで使う）
}
function autoDepts0() {
  if (catchBusy) return;   // v0.98：放置中は部署は動かない（社長の裁可が下りない）
  const o = S.opts || {};
  if (sk('autoHire') && o.autoHire !== false) {   // 人事部：持ち場（コンベア以外）が人より多い時だけ、余裕があれば雇う
    const posts = [...S.st.values()].filter(x => x.type === 'drill' || x.type === 'machine').length + S.fac.length + (S.lab.built ? 1 : 0) + S.forks.length;
    if (staffN() < Math.min(offCap(S.office.lv), posts) && S.money > HIRE_FEE(hireLv()) * 3) { const n0 = staffN(); hire(); if (staffN() > n0) deptLog.hr++; }
  }
  if (S.techMon && S.techMon.m !== S.month) S.techMon = null;
  if (sk('autoUpg') && o.autoUpg !== false && (!S.techMon || S.techMon.n < (sk('techPlus') ? 6 : 3)) && Math.random() < 0.3) {   // v0.98：月に3か所まで   // 技術部：気まぐれ。たまに、適当に選んだ物を、お金がかなりある時だけ強化
    const ts = [...S.st.values()].filter(x => x.type === 'drill' || x.type === 'machine' || isBelt(x));
    const t = ts[Math.floor(Math.random() * ts.length)], c = t ? nextCost(t) : null;
    if (c !== null && S.money > c * 8) { levelUp(t); deptLog.tech++; S.techMon = { m: S.month, n: (S.techMon ? S.techMon.n : 0) + 1 }; const tk = findKey(t); if (tk >= 0) deptLog.techAt = { c: cOf(tk), r: rOf(tk), open: () => { if ([...S.st.values()].includes(t)) openPop(t); } }; }   // 最後に強化した物へ飛べる
  }
  if (sk('autoPrice') && o.autoPrice !== false) {   // 営業部：売ったことのある資源のうち、いちばん安い売値アップを、余裕があれば
    const rs = ROOT_ORDER.filter(r => S.sold['@' + r]).sort((a, b) => priceCost(a) - priceCost(b));
    if (rs.length && S.money > priceCost(rs[0]) * 4) { priceUp(rs[0]); if (!deptLog.sales.includes(rs[0])) deptLog.sales.push(rs[0]); }
  }
  if (autoBusy || catchBusy) { deptLog = { hr: 0, tech: 0, sales: [], techAt: null }; return; }   // 早送り・放置の計算中は知らせない   // 早送りの計算中は知らせない
  const T = tx(), order = ['hr', 'tech', 'sales'];
  for (let i = 0; i < 3; i++) {
    const d = order[(deptTurn + i) % 3], v = deptLog[d];
    if (d === 'sales' ? !v.length : !v) continue;
    if (S.time - (deptSaid[d] || -1e9) < DEPT_GAP) continue;
    deptTurn = (deptTurn + i + 1) % 3; deptSaid[d] = S.time;
    say(d === 'hr' ? T.deptHr(v) : d === 'tech' ? T.deptTech(v) : T.deptSales(v.map(k2 => T.items[k2]).join('・')), 3500, 'good', d === 'tech' ? deptLog.techAt : null, d);
    if (d === 'sales') deptLog.sales = []; else deptLog[d] = 0;
    if (d === 'tech') deptLog.techAt = null;
    break;
  }
}
// ---- はじめの手順（チュートリアル） ----
// 段：hello（ほるぞ！）→ pick（どこを掘る？）→ walk → dig（スコップ）→ carry（ヤードへ）→ load（トラックに積む）→ away（出荷）
//     → tired（つらすぎる）→ buy（ドリルを買ってみましょう）→ easy（楽になりましたね）→ ganbaru（がんばるぞ！）→ 終わり
const TUT_SOIL = 2;
const TUT_DIG = 1.25;   /* v2.51：1つ掘る秒数（前は2.5。せかせか掘る） */   // 社長が掘って出す土の数（最初のトラックが積める数）
let tutBubble = null, tutBubbleT = 0;
function startTutorial() {
  // 最初から置いてあるドリルは外して、土に戻す（社長が手で掘るところから）
  for (const [k, s2] of [...S.st]) if (s2.type === 'drill') { S.st.delete(k); row(rOf(k))[cOf(k)] = makeBlock(rOf(k)); }
  S.digVer++; S.stVer++;
  const b = bossOf(); b.state = 'tut'; b.target = null; b.path = []; b.x = OFFICE_C - 0.3; b.y = YARD_R + 0.5; b.carry = 0;
  S.tut = { step: 'hello', t: 0 };
  S.co0 = true; S.goalOff = true; S.unlock.kiln = false;   // v2.46：新しい案内（会社レベル0から・目標の行は出さない。焼成機は会社レベル1から）
  tutShow();
}
function tutSet(step) { S.tut.step = step; S.tut.t = 0; tutShow(); }   // うらがわ：tutShow の中で記録する（2026-12-08：セリフごと）
// 画面：吹き出し（社長）・メッセージ（秘書ではない）・メニューの隠しと光らせ
function tutDotsShow() {   // v1.94：スキップの横に、残りの案内の数だけ灰色の小さな●（1つ終わるごとに1つ消える）
  const el = $('tutDots'), sk2 = $('tutSkip'); if (!el) return;
  document.body.classList.toggle('tutSkipOn', !sk2.hidden);   // v1.99：スキップが出ている間は、右上の窓を下げる
  if (!S || inTitle || S.tutDone || sk2.hidden) { el.hidden = true; return; }
  const E = (S.tut2 && S.tut2.end) || {}, n = (S.tut ? 1 : 0) + TUT2.filter(k => E[k] === undefined).length;
  const tx2 = '●'.repeat(Math.max(0, n)); if (el.textContent !== tx2) el.textContent = tx2;
  el.hidden = !n; const r = sk2.getBoundingClientRect();
  el.style.top = Math.round(r.top + r.height / 2 - 6) + 'px'; el.style.right = Math.round(window.innerWidth - r.left + 6) + 'px';
}
function tutGoalShow() {
  tutDotsShow();   // 6：はじめの手順の目標（小さく固定）
  const g = $('tutGoal'); if (!g) return;
  const on = !!(S && !inTitle && !S.tutDone && !S.goalOff);   // v1.90：案内が終わったら消える
  g.hidden = !on; if (on) { const need = coCost(S.office.lv) - S.money, t2 = staffN() >= 1 ? tx().tutGoal2 + (need > 0 ? tx().tutNeed(fmt(need)) : tx().tutCan) : ''; const txt = tx().tutGoal + (t2 ? '\n' + t2 : ''); if (g.dataset.txt !== txt) { g.dataset.txt = txt; g.textContent = ''; for (const ln of txt.split('\n')) { const d = document.createElement('div'); d.className = 'gl'; d.textContent = ln; g.append(d); } fitGoal(); } }
}
// v1.70：目標の行は1行のまま。画面に入らない時は、字を少しずつ小さくする（iPhone で変な所で折り返さない）
function fitGoal() {
  const g = $('tutGoal'); if (!g || g.hidden || g.classList.contains('mini') || !g.offsetWidth) return;   // 見えていない時は測らない（あとで測り直す）
  if (performance.now() - (g._unmini || 0) < 300) return;   // v1.87：○から広がっている途中は測らない（途中の幅で測って、はみ出たままになっていた）
  g.style.fontSize = ''; g.classList.remove('wrap');
  let fs = parseFloat(getComputedStyle(g).fontSize) || 13;
  const over = () => [...g.children].some(d => d.scrollWidth > d.clientWidth + 0.5);
  while (fs > 9 && over()) { fs -= 0.5; g.style.fontSize = fs + 'px'; }
  if (over()) g.classList.add('wrap');   // 9ピクセルでも入らない時は折り返す（切れて読めないよりよい）
  g.dataset.fitKey = window.innerWidth + '|' + g.dataset.txt;
}
window.addEventListener('resize', () => fitGoal());
// v1.70：ほかのフロート（タップメニュー・パネル・窓）を開いている間は、目標の行を小さな○に畳む。閉じたら自動で開く（○を押しても開く）
setInterval(() => {
  const g = $('tutGoal'); if (!g || g.hidden) return;
  const busy = ['pop', 'info', 'mapPanel', 'unlockCard', ...PANELS].some(id => $(id) && !$(id).hidden) || [...document.querySelectorAll('.modal')].some(m => !m.hidden);
  if (!busy) delete g.dataset.open;
  const mini = busy && !g.dataset.open;
  if (g.classList.contains('mini') !== mini) { g.classList.toggle('mini', mini); if (!mini) { g._unmini = performance.now(); g.dataset.fitKey = ''; } }   // 開いたら、広がりきってから測り直す
  if (!mini && g.dataset.fitKey !== window.innerWidth + '|' + g.dataset.txt) fitGoal();   // v1.86：測った時と幅や文が違えば測り直す（iPhone で、最初の測り方がずれて、はみ出たままになっていた）
}, 200);
setTimeout(() => $('tutGoal').addEventListener('click', () => { const g = $('tutGoal'); if (g.classList.contains('mini')) { g.dataset.open = '1'; g.classList.remove('mini'); g._unmini = performance.now(); g.dataset.fitKey = ''; } }), 0);   // $ の準備ができてから
// v1.92：設置メニューの中で光らせる物（焼成機の段で、選べる所を絞っている時は光る枠の方で案内する）
function tutSubPulse(id, g) {
  if (S.tut && S.tut.step === 'buy') return id === 'drill' || g === 'drill';
  if (S.tut2 && S.tut2.step === 'kiln' && tutKilnPhase() === 'free') return id === 'm:kiln' || g === 'machine';
  return false;
}
function tutSubSync() { document.querySelectorAll('#subMenu [data-tool], #subMenu [data-grp]').forEach(el => el.classList.toggle('tutPulse', tutSubPulse(el.dataset.tool || null, el.dataset.grp || null))); }
function tutAfterLoad() {   /* v2.52：案内の途中で別のセーブを読み込んだ時、前のゲームの案内（下のメニューを隠す・スキップ・矢印・光る所）を残さない。読み込んだゲームに案内が無ければ、スキップしたのと同じ扱い */
  const own = S.tut || S.t3 || (S.tut2 && S.tut2.step !== 'wait');
  if (!own) S.tutDone = true;   /* 目標の行（goalOff）は、そのセーブのまま */
  t3Frames = null; tutCell = null;
  document.querySelectorAll('.tutPulse2, .tutPulse, .tutShake').forEach(el => el.classList.remove('tutPulse2', 'tutPulse', 'tutShake'));
  document.body.classList.remove('tut', 'tutFrame'); $('tutArrow').setAttribute('hidden', '');
  if (!own) { $('tutMsg').hidden = true; $('tutSkip').hidden = true; $('tutTitle').textContent = ''; }
  tutShow();
}
function tutShow() {
  tutGoalShow(); tutSubSync();
  const T = tx(), st = S.tut ? S.tut.step : null, st2 = S.tut2 && S.tut2.step !== 'wait' ? S.tut2.step : null;
  if (!st && st2 && !S.t3) {   // はじめの手順のあとの案内（メニューは隠さない。▼で閉じる）
    document.body.classList.remove('tut');
    const pages = String(st2 === 'kiln' && tutKilnPhase() === 'mach' ? T.tut2.kiln2 : T.tut2[st2]).split('\n'), pg = (S.tut2.pg || 0) % pages.length, last = pg >= pages.length - 1;   // v2.01：▼ で最後まで行ったら、また最初の文へ（ループ）   // v1.99：長い文は1文ずつ（▼で次へ）
    $('tutMsg').hidden = false; setTutText(pages[pg]); $('tutNext').hidden = pages.length < 2 || (last && TUT2_MSG.includes(st2)); $('tutOk').hidden = !(last && TUT2_MSG.includes(st2)); $('tutX').hidden = false; $('tutSkip').hidden = false;
    document.querySelectorAll('[data-open="build"], #catBar [data-cat="build"]').forEach(el => el.classList.toggle('tutPulse', st2 === 'kiln'));
    return;
  }
  document.body.classList.toggle('tut', !!st && !['buy', 'easy', 'ganbaru'].includes(st));   // ドリルを買うまではメニューを隠す
  document.querySelectorAll('[data-open="build"], #catBar [data-cat="build"]').forEach(el => el.classList.toggle('tutPulse', st === 'buy'));
  tutBubble = st === 'hello' ? (S.co0 ? T.t3.hello : T.tutHello) : st === 'tired' ? (S.co0 ? T.t3.tired : T.tutTired) : st === 'ganbaru' ? T.tutGanbaru : null; tutBubbleT = 0;
  const msg = st === 'pick' ? T.tutPick : st === 'yes' ? T.tutYes : st === 'buy' ? T.tutBuy : st === 'easy' ? T.tutEasy : '';
  $('tutMsg').hidden = !msg; setTutText(msg); $('tutX').hidden = true; $('tutOk').hidden = true;   // はじめの手順：× と OK は出さない（スキップはある）
  $('tutNext').hidden = st !== 'easy' && st !== 'yes';   // タップ待ちのメッセージは、端に小さな▼
  $('tutSkip').hidden = !!S.tutDone || inTitle;   // v1.90：案内が終わるまで、ずっと出す
  if (!st) $('tutArrow').setAttribute('hidden', '');
  t3Render();
  uraTutMark();
}
// 2026-12-08 うらがわ：案内のどのセリフ（段とページ）が出たかを、出た時に1回だけ記録（a.＝はじめの手順・b.＝案内1・2。名前の一覧は ura/src/admin.js の TUT）
function uraTutKey() {
  if (!S || inTitle) return '';
  if (S.tut) return S.co0 ? 'a.' + S.tut.step : '';
  const t = S.t3; if (!t) return '';
  const d = T3[t.step]; if (!d && !['w600', 'wMsg', 'wLv'].includes(t.step)) return '';
  if (t.step === 'm1') { const q = t3MP(); return 'b.m1.' + t3Phase() + (q ? '.' + q.i : ''); }
  return 'b.' + t.step + (d && d.pages ? '.' + Math.min(t.pg || 0, 9) : '');
}
function uraTutMark() { try { const k = uraTutKey(); if (k) ura.tu(k); } catch (e) { } }
// 「ドリルを買ってみましょう」：今押すべき所（設置 → ドリル → ドリル50）まで、メッセージから矢印を伸ばす
// 工場の中の物（マス）の、画面での四角
function cellRect(c, r, w = 1, h = 1) {
  const b = cv.getBoundingClientRect(), x = b.left + offX + (c - cam.x) * cp, y = b.top + (r - cam.y) * cp;
  return { left: x, top: y, right: x + w * cp, bottom: y + h * cp, width: w * cp, height: h * cp, cell: { c, r, w, h } };
}
const firstDrillKey = () => { for (const [k, v] of S.st) if (v.type === 'drill') return k; return -1; };
function tutTarget() {
  const vis = el => el && el.offsetParent !== null;
  const st2 = S.tut2 && S.tut2.step !== 'wait' ? S.tut2.step : null;
  const g3 = t3Def() ? t3Def().guide : null;   // v2.46：新しい案内の誘導
  if (g3 === 'mach') {
    const pl = S.t3.plan, ph = t3Phase(); if (!pl || ph === 'done') return null;
    const id = ph === 'sort' ? 'sort' : ph === 'kiln' ? 'm:kiln' : 'conv', grp = ph === 'kiln' ? 'machine' : 'belt';
    const [cc, rr] = ph === 'sort' ? [pl.sc, pl.sr] : ph === 'kiln' ? [pl.mc, pl.sr] : [pl.rc, pl.rr];
    if (popTarget && popTarget.type === 'pend') { if (!(popTarget.c === cc && popTarget.r === rr)) return $('popX') || null; const q = t3MP(); if (!q || q.p.go) return $('popAction'); if (q.p.pick) return document.querySelector(`#popFilters [data-pf="${q.p.pick}"]`); return null; }   /* v3.11：窓の中の説明の間は ▼ だけ */
    if (toolId() === id) return cellRect(cc, rr);
    const tb = [...document.querySelectorAll('#subMenu .si')].find(b => b.dataset.tool === id); if (vis(tb)) return tb;
    const gb = [...document.querySelectorAll('#subMenu .grp')].find(b => b.dataset.grp === grp); if (vis(gb)) return gb;
    return [...document.querySelectorAll('[data-open="build"], #catBar [data-cat="build"]')].find(vis) || null;
  }
  if (g3 === 'hire' || g3 === 'coUp') {
    const bt = document.querySelector(`#officeBody [data-tut="${g3}"]`); if (vis(bt)) return bt;
    if (g3 === 'coUp' && !$('office').hidden) { const fh = document.querySelector('#officeBody .fold[data-fold="co"]'); if (vis(fh)) return fh; }   // 「会社」の項目が畳まれている時は、まず見出しを押す
    if (!$('office').hidden) return null;
    const fl = Math.ceil(0.72 * offFloors(S.office.lv) + 0.1); return cellRect(OFFICE_C, YARD_R + 1 - fl, 2, fl);
  }
  if (g3 === 'resAuto') {
    const bt = document.querySelector('#skillBody [data-tut="resAuto"]'); if (vis(bt)) return bt;
    if (!$('skillPanel').hidden) return null;
    const rt = [...document.querySelectorAll('[data-open="skillPanel"], #skillBtn')].find(vis);
    return rt || (S.lab.built ? cellRect(S.lab.c, YARD_R) : null);
  }
  if (st2 === 'kiln' && tutKilnPhase() !== 'free') {   // v1.90：仕分けコンベア（土・横）→ その横にレンガ焼成機。押せる所は光っている所だけ
    const pl = S.tut2.plan, ph = tutKilnPhase(), id = ph === 'sort' ? 'sort' : 'm:kiln', grp = ph === 'sort' ? 'belt' : 'machine';
    const cc = ph === 'sort' ? pl.sc : pl.mc;
    if (popTarget && popTarget.type === 'pend') return popTarget.c === cc && popTarget.r === pl.sr ? $('popAction') : $('popX') || null;
    if (toolId() === id) return cellRect(cc, pl.sr);
    const tb = [...document.querySelectorAll('#subMenu .si')].find(b => b.dataset.tool === id); if (vis(tb)) return tb;
    const gb = [...document.querySelectorAll('#subMenu .grp')].find(b => b.dataset.grp === grp); if (vis(gb)) return gb;
    return [...document.querySelectorAll('[data-open="build"], #catBar [data-cat="build"]')].find(vis) || null;
  }
  if (st2 === 'resAuto') {   // v1.90：研究所 →「ドリル自動」
    const bt = document.querySelector('#skillBody [data-tut="resAuto"]'); if (vis(bt)) return bt;
    if (!$('skillPanel').hidden) return null;
    const rt = [...document.querySelectorAll('[data-open="skillPanel"], #skillBtn')].find(vis);   // 下の「研究」のタブ（無ければ研究所）
    return rt || cellRect(S.lab.c, YARD_R);
  }
  if (st2 === 'kiln' && !(popTarget && popTarget.type === 'pend')) {   // 置き場所が見つからない時：今までの案内（設置 → 機械 → レンガ焼成機 → 置く所）
    if (tool === 'machine' && machSel === 'kiln') { for (const [k, v] of S.st) if (v.type === 'conv') return cellRect(cOf(k), rOf(k)); return null; }
    const tb2 = [...document.querySelectorAll('#subMenu .si')].find(b => b.dataset.tool === 'm:kiln'); if (vis(tb2)) return tb2;
    const gb2 = [...document.querySelectorAll('#subMenu .grp')].find(b => b.dataset.grp === 'machine'); if (vis(gb2)) return gb2;
    return [...document.querySelectorAll('[data-open="build"], #catBar [data-cat="build"]')].find(vis) || null;
  }
  if (st2 === 'hire' || st2 === 'office') {   // 事務所 → 「雇う」／「レベルアップ」
    const bt = document.querySelector(`#officeBody [data-tut="${st2 === 'hire' ? 'hire' : 'coUp'}"]`); if (vis(bt)) return bt;
    if (!$('office').hidden) return null;
    const fl = Math.ceil(0.72 * offFloors(S.office.lv) + 0.1); return cellRect(OFFICE_C, YARD_R + 1 - fl, 2, fl);
  }
  if (st2 === 'lab') {   // 研究所を建てよう：設置 → 施設 → 研究所 → 地上の置く所
    if (tool === 'lab') return cellRect(S.landL, YARD_R, S.landR - S.landL + 1, 1);   // v1.70：地上の置ける所（メッセージはここをよける）
    const tb3 = [...document.querySelectorAll('#subMenu .si')].find(b => b.dataset.tool === 'lab'); if (vis(tb3)) return tb3;
    const gb3 = [...document.querySelectorAll('#subMenu .grp')].find(b => b.dataset.grp === 'fac'); if (vis(gb3)) return gb3;
    return [...document.querySelectorAll('[data-open="build"], #catBar [data-cat="build"]')].find(vis) || null;
  }
  if (st2 === 'lvup') {   // フォークリフト → レベルアップ
    if (popTarget && popTarget.type === 'fork') return $('popLvUp');
    const f = S.forks[0]; return f ? cellRect(Math.floor(f.x), YARD_R) : null;
  }
  if (st2 === 'drillDir') {   // ドリル → 向き（今は使っていない）
    if (popTarget && popTarget.type === 'drill') return st2 === 'drillDir' ? $('popDirs') : $('popLvUp');
    const k = firstDrillKey(); return k >= 0 ? cellRect(cOf(k), rOf(k)) : null;
  }
  if (S.tut && S.tut.step === 'pick') { const cs = [...Array(COLS).keys()].filter(tutCanDig); return cs.length ? cellRect(cs[0], SKY, cs[cs.length - 1] - cs[0] + 1, 1) : null; }   // 掘る所を選ぶ：光っているマスの列（メッセージはそこを避ける）
  if (S.tut && S.tut.step === 'buy' && popTarget && popTarget.type === 'pend') { const pa = $('popAction'); return vis(pa) ? pa : null; }   /* v2.52：ドリルを置く場所を押したら「設置する」も光らせる */
  if (!S.tut || S.tut.step !== 'buy' || isDrillTool(tool) || (popTarget && popTarget.type === 'pend')) return null;
  const tb = [...document.querySelectorAll('#subMenu .si')].find(b => b.dataset.tool === 'drill');
  if (vis(tb)) return tb;
  const gb = [...document.querySelectorAll('#subMenu .grp')].find(b => b.dataset.grp === 'drill');
  if (vis(gb)) return gb;
  return [...document.querySelectorAll('[data-open="build"], #catBar [data-cat="build"]')].find(vis) || null;
}
let tutCell = null;   // 光らせる工場の中の物（マス）
function tutPlace(b) {   // 案内のメッセージの位置：ふだんは画面の上の真ん中。重なる物があれば、空いている所へ下げる
  const m = $('tutMsg'); if (m.hidden || m.classList.contains('frame')) return;   // v2.46：案内の枠は固定
  const W = window.innerWidth, H = window.innerHeight, h = m.offsetHeight, w = m.offsetWidth, top0 = hdrH + 8;
  const left = (W - w) / 2, right = left + w;
  const visEl = el => el && !el.hidden && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
  const must = [b, ...['tutSkip', 'pop', 'tutGoal'].map($).filter(visEl).map(el => el.getBoundingClientRect())].filter(Boolean);   // 目標の行もよける   // 必ずよける物：説明する物・スキップ・選んだ物のメニュー
  const soft = ['office', 'skillPanel', 'powerPanel', 'tradePanel', 'subMenu'].map($).filter(visEl).map(el => el.getBoundingClientRect());   // できればよける：開いている画面
  const dash = $('dash'), floor = visEl(dash) ? dash.getBoundingClientRect().top - 4 : H - 4;
  const hit = (y, list) => list.some(r => r.left < right && r.right > left && r.top < y + h + 6 && r.bottom > y - 6);
  const cands = [top0, ...[...must, ...soft].map(r => r.bottom + 8)].filter(y => y >= top0 && y + h <= floor).sort((p2, q) => p2 - q);
  let top = cands.find(y => !hit(y, must) && !hit(y, soft));
  if (top === undefined) top = cands.find(y => !hit(y, must));   // 全部はよけられない時は、必ずよける物だけ
  if (top === undefined) top = top0;
  m.style.top = Math.round(top) + 'px';
}
function tutArrow() {
  { const mk = S && S.t3 ? t3MarkEl() : null; document.querySelectorAll('.tutMark').forEach(el => { if (el !== mk) el.classList.remove('tutMark'); }); if (mk && !mk.classList.contains('tutMark')) mk.classList.add('tutMark'); }   /* v3.11：説明している所に赤い枠（点滅しない） */
  const svg = $('tutArrow'), tg = tutTarget(), m = $('tutMsg');
  tutCell = tg && tg.cell ? tg.cell : null;
  document.querySelectorAll('.tutPulse2').forEach(el => { if (el !== tg) el.classList.remove('tutPulse2'); });
  if (tg && !tg.cell) tg.classList.add('tutPulse2');   // ボタンなどもゆっくり光らせる
  const b = !tg ? null : tg.cell ? tg : tg.getBoundingClientRect();
  if (b && tg.cell && m.classList.contains('frame')) {   // v2.46：押すマスが枠や下のメニューに隠れていたら、画面を少しずらす
    const top = $('moneyHud').getBoundingClientRect().bottom + 10, dash = $('dash'), bot = dash && dash.offsetParent ? dash.getBoundingClientRect().top - 10 : window.innerHeight - 10;
    if (b.top < top) { cam.y -= (top - b.top) / cp; metrics(); } else if (b.bottom > bot && b.height < bot - top) { cam.y += (b.bottom - bot) / cp; metrics(); }
  }
  tutPlace(b);
  if (!tg || m.hidden) { svg.setAttribute('hidden', ''); return; }   // SVG は .hidden が効かないので、属性で切りかえる
  const a = m.getBoundingClientRect();
  const below = b.top >= a.bottom, x1 = a.left + a.width / 2, y1 = below ? a.bottom + 4 : a.top - 4, x2 = b.left + b.width / 2, y2 = below ? b.top - 4 : b.bottom + 4;
  svg.removeAttribute('hidden');
  svg.innerHTML = `<defs><marker id="tah" markerWidth="10" markerHeight="10" refX="6" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#d0661f"/></marker></defs>`
    + `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#d0661f" stroke-width="3" stroke-dasharray="7 5" marker-end="url(#tah)"/>`;
}
const tutWait = () => S.tut && (S.tut.step === 'hello' || S.tut.step === 'tired' || S.tut.step === 'yes' || S.tut.step === 'easy');
function tutGo() { const b = bossOf(); tutEnd(); if (b) b.bub = { text: tx().tutGanbaru, until: performance.now() + 2600 }; }   // v1.90：「がんばるぞ」と言いながら、すぐ動き出す
let tutTyping = null;   /* v2.54：案内の文を1文字ずつ（0.02秒ずつ。下の絵を見ている人に、新しい文が出たことを動きで知らせる） */
let tutClearT = 0;
function setTutText(t) {   /* v2.55：同じ文は打ち直さない。続きの文は続きから。一瞬だけ空になる時はすぐ消さない（段の切り替わりで2回出ていた） */
  const el = $('tutText'); t = t || '';
  if (!t) { if (!tutClearT && (el.textContent || tutTyping)) tutClearT = setTimeout(() => { tutClearT = 0; if (tutTyping) { clearInterval(tutTyping.id); tutTyping = null; } el.textContent = ''; }, 150); return; }
  if (tutClearT) { clearTimeout(tutClearT); tutClearT = 0; }
  if (tutTyping && tutTyping.full === t) return;
  if (!tutTyping && el.textContent === t) return;
  const shown = el.textContent, from = t.startsWith(shown) ? shown.length : 0;
  if (tutTyping) clearInterval(tutTyping.id);
  const o = { full: t, i: from }; tutTyping = o;
  const step = () => { o.i = Math.min(t.length, o.i + 1); el.textContent = t.slice(0, o.i); if (o.i % 3 === 1 && !/[s、。，．！？!?.,…「」『』（）()・ー〜]/.test(t[o.i - 1] || ' ')) sfx('type');   /* v3.08：文字が出る音（3文字に1回・記号や空白では鳴らさない） */ if (o.i >= t.length) { clearInterval(o.id); if (tutTyping === o) tutTyping = null; } };
  o.id = setInterval(step, 20); step();
}
function tutTypeSkip() { if (!tutTyping) return false; clearInterval(tutTyping.id); $('tutText').textContent = tutTyping.full; tutTyping = null; return true; }   /* 出ている途中で押したら、まず全文を出す */
function tutNext() {   // タップ待ちの段で押した
  sfx('tick');
  if (tutTypeSkip()) return;
  const st = S.tut.step;
  if (st === 'hello') tutSet('pick');
  else if (st === 'tired') tutSet('yes');
  else if (st === 'yes') tutSet('buy');
  else if (st === 'easy') tutGo();
}
let tutSkipped = false;
function tutEnd() {
  const b = bossOf(); if (b) { b.state = 'idle'; b.lastLook = -9; b.target = null; b.carry = 0; if (tutSkipped) { b.path = []; b.x = cOf(OFFICE_K) + 0.5; b.y = rOf(OFFICE_K) + 0.5; } }   // 42（スキップの時だけ）：事務所に戻して、ふつうに働き出す（歩いている途中で止まらない）
  S.tut = null; S.tut2 = null;
  if (S.co0 && !tutSkipped) S.t3 = { p: 1, step: 'soilW', at: performance.now() };   // v2.46：2 荷物をはこぼう へ   /* v3.11：その前に、土・石・自動のコンベア（本線）を見せる */
  else { S.tutDone = true; S.goalOff = true; if (tutSkipped) co0Free(); else { ura.add('tu', 'end'); try { if (window.knTrack) window.knTrack('goal'); } catch (e) { } } }   // v2.46：古い案内の続き（焼成機など）はもう出さない
  tutSkipped = false;
  tutShow();   // v1.70：「ドリルやコンベアを置いて〜」は目標の行と同じなので出さない
}
// はじめの手順のあとの案内：待つ（wait）→ 案内を出す → できたら（または▼を押したら）少し待って次へ
const TUT2 = ['kiln', 'kilnDone', 'hire', 'lvup', 'office', 'lab', 'resAuto', 'final'];   // v1.90：順番待ち。kilnDone・final はメッセージだけ   // v1.46：掘る向きの段は外す・レベルアップはフォークリフト   // v1.30：研究所の段
const TUT2_WAIT = 25;
const TUT2_MSG = ['kilnDone', 'final', 'bedrock'];   // v1.99：メッセージだけの段（最後のページに OK）   // 次の案内までの秒数（ゲームの時間）
function tut2Done(st) {
  if (st === 'kiln') return [...S.st.values()].some(x => x.type === 'machine' && x.m === 'kiln');
  if (st === 'resAuto') return sk('drillAuto') > 0;
  if (st === 'kilnDone' || st === 'final' || st === 'bedrock') return false;   // メッセージだけ（▼で次へ）
  if (st === 'hire') return staffN() >= 1;
  if (st === 'drillDir') return !!(S.tut2 && S.tut2.did);
  if (st === 'lvup') return S.forks.some(f => (f.lv || 0) > 0);   // 8：フォークリフトを強化した
  if (st === 'office') return S.office.lv >= 1;
  if (st === 'lab') return S.lab.built;
  return false;
}
// v1.93：発動リスト。条件がそろった案内を、TUT2 の順で1つずつ出す（出ている案内に割り込まない）
// 終わり方：やった（できた）／▼で閉じた（拒否）／見て閉じた（事務所・フォークリフトの窓を開いて、しないで閉じた＝離脱）。時間切れでは終わらない
function tut2Ready(st, t) {
  const E = t.end, ago = k => E[k] === undefined ? -1 : t.clk - E[k];
  if (st === 'kiln') return [...S.st.values()].filter(x => isBelt(x)).length >= 2 || t.clk >= 120;
  if (st === 'kilnDone') return E.kiln !== undefined;
  if (st === 'hire') return (S.soloTrips || 0) >= 1;   // 社長ひとりで1回出荷したら
  if (st === 'lvup') return ago('hire') >= 5;   // 雇うの案内が終わって5秒
  if (st === 'office') return S.money >= coCost(S.office.lv);
  if (st === 'lab') return S.office.lv >= 1;
  if (st === 'resAuto') return S.lab.built;
  if (st === 'final') return TUT2.every(k => k === 'final' || E[k] !== undefined);
  return false;
}
function tut2Update(dt) {
  const t = S.tut2; if (!t) return;
  t.t += dt; t.clk = (t.clk || 0) + dt;
  if (!t.end) { t.end = {}; const i0 = t.next ? TUT2.indexOf(t.next) : TUT2.length; TUT2.forEach((k, i) => { if (i < i0 && k !== t.step) t.end[k] = 0; }); }   // 前のセーブ（順番待ちの形）から
  if (t.step === 'wait') {
    for (const k of TUT2) if (t.end[k] === undefined && tut2Done(k)) t.end[k] = t.clk;   // もう自分でやった案内は終わり
    if (S.tutRockPend) { S.tutRockPend = 0; t.step = 'bedrock'; t.t = 0; t.pg = 0; tutShow(); return; }   // 岩盤の説明も、割り込まずに順番待ち
    if (TUT2.every(k => t.end[k] !== undefined)) { tutFinish(); return; }
    for (const k of TUT2) {
      if (t.end[k] !== undefined || !tut2Ready(k, t)) continue;
      const gap = k === 'lvup' ? 0 : ['kilnDone', 'resAuto', 'final'].includes(k) ? 1.5 : TUT2_WAIT;
      if (t.t < gap) break;
      if (k === 'kiln') { S.tutKilnGo = true; tutKilnPlan(); }
      if (k === 'lvup' && dockTotal() < 5) tutPileUp(5 - dockTotal());   // 地上の荷が5個より少なければ、山に足す
      t.step = k; t.t = 0; t.saw = 0; t.pg = 0; tutShow(); break;
    }
    return;
  }
  if (tut2Poll()) return;   // v1.96：どの案内も、できたら開いた画面・メニューは閉じる
  // 離脱：案内した窓を開いて、しないで閉じた
  const winOpen = t.step === 'hire' || t.step === 'office' ? !$('office').hidden : t.step === 'lvup' ? !!(popTarget && popTarget.type === 'fork') : null;
  if (winOpen !== null) { if (winOpen) t.saw = 1; else if (t.saw) { tut2Next(); return; } }
  if (t.step === 'kiln') { const ph = tutKilnPhase(); if (ph !== t.ph) { t.ph = ph; t.pg = 0; tutShow(); } }   // 仕分け → 焼成機 で、文を替える
}
// ==== v2.46 新しい案内（案内の仕様（決定）.txt）。S.co0＝新しい案内で始めたゲーム。0〜1は社長の手順（S.tut）、2〜6は S.t3 の一本道 ====
// hold＝時間を止める。pages＝▼で送る文（最後が ok なら OK ボタン）。guide＝押す所を光らせて絞る
const T3 = {
  soilW: { sec: 1 }, soilP: { sec: 1, pages: 'soilP', hold: 1, then: 'stoneW' }, stoneW: { sec: 1 }, stoneP: { sec: 1, pages: 'stoneP', hold: 1, then: 'convW' }, convW: { sec: 1 }, convP: { sec: 1, pages: 'convP', hold: 1, then: 'carry' },   /* v3.11 */
  carry: { sec: 2 }, hire1: { sec: 3, pages: 'hire1', hold: 1, then: 'hire1b' }, hire1b: { sec: 3, hold: 1 }, hire2: { sec: 3, hold: 1, guide: 'hire' }, hire3: { sec: 3, pages: 'hire3', hold: 1, then: 'sellW' },
  sellW: { sec: 4 }, sell1: { sec: 4, pages: 'sell1', hold: 1, then: 'sell2' }, sell2: { sec: 4 }, sell3: { sec: 4, pages: 'sell3', ok: 1, hold: 1, then: 'co1' },
  co1: { sec: 5, pages: 'co1', hold: 1, then: 'co2' }, co2: { sec: 5, hold: 1, guide: 'coUp' }, co3: { sec: 5, hold: 1 }, co4: { sec: 5, pages: 'co4', hold: 1, then: 'm1' },
  m1: { sec: 6, hold: 1, guide: 'mach' }, m2: { sec: 6 }, m3: { sec: 6, pages: 'm3', ok: 1, hold: 1, then: 'end1' },
  w600: {}, wMsg: { hold: 1 }, wLv: {},
  r1: { sec: 7, pages: 'r1', hold: 1, then: 'r2' }, r2: { sec: 7, hold: 1, guide: 'resAuto' }, r3: { sec: 7, pages: 'r3', ok: 1, hold: 1, then: 'end2' },
};
let t3Item = null;   /* v3.11：案内で枠を付ける資源（流れている実物） */
const t3MainConv = () => { const k = firstDrillKey(); if (k < 0) return []; const c = cOf(k), out = []; for (let r = SKY; r < rOf(k); r++) { const v = S.st.get(key(c, r)); if (v && v.type === 'conv') out.push([c, r]); } return out; };   // ドリルの上の、自動で敷かれたコンベア（本線）
const T3_MP = { kiln: [{ m: 'rec' }, { m: 'dir' }, { go: 1 }], sort: [{ pick: 'soil' }, { m: 'side' }, {}, { go: 1 }] };   /* v3.11：置く窓の中の説明。m＝赤い枠・pick＝選ばせる・go＝「設置する」 */
const t3PendHere = () => { const pl = S.t3 && S.t3.plan; if (!pl || !popTarget || popTarget.type !== 'pend') return false; const ph = t3Phase(), [cc, rr] = ph === 'sort' ? [pl.sc, pl.sr] : ph === 'kiln' ? [pl.mc, pl.sr] : [pl.rc, pl.rr]; return popTarget.c === cc && popTarget.r === rr; };
const t3MP = () => { if (!S || !S.t3 || S.tut || S.t3.step !== 'm1' || !t3PendHere()) return null; const ph = t3Phase(), L = T3_MP[ph]; if (!L) return null; const i = Math.min(S.t3.mp || 0, L.length - 1); return { i, p: L[i], kind: ph }; };
function t3LegendTick() {   /* v3.11：道の矢印の意味（――▶：石の道 など）。矢印を出している間だけ */
  const el = $('tutLegend'); if (!el) return;
  const t = S && S.t3, on = !!(t && !S.tut && !inTitle && t.plan && (t.step === 'm2' || (t.step === 'm3' && t.pg <= 1)));
  if (on) { const X = tx().t3, sig = X.lgStone + X.lgSoil; if (el.dataset.sig !== sig) { el.dataset.sig = sig; const ln = c => `<svg width="46" height="12" viewBox="0 0 46 12" aria-hidden="true"><path d="M2 6H34" stroke="#fff" stroke-width="6" stroke-dasharray="7 5"/><path d="M2 6H34" stroke="${c}" stroke-width="3" stroke-dasharray="7 5"/><path d="M33 1L44 6L33 11Z" fill="${c}" stroke="#fff" stroke-width="1.5"/></svg>`; el.innerHTML = `<div>${ln('#5b616c')}<span>${X.lgStone}</span></div><div>${ln('#d0661f')}<span>${X.lgSoil}</span></div>`; } }
  if (el.hidden === on) el.hidden = !on;
}
function t3GoalTick() {   /* v3.11：案内1のあと、案内2までの目標（会社レベル２・目標資金とあと幾ら）。スキップした人には出ない */
  const el = $('t3Goal'); if (!el) return;
  const t = S && S.t3, on = !!(t && !S.tut && !inTitle && t.p === 2 && ['w600', 'wMsg', 'wLv'].includes(t.step) && S.office.lv < 2);
  if (on) { const X = tx().t3, c = coCost(1), r = Math.max(0, Math.ceil(c - S.money)), txt = X.goalT + '\n' + (r > 0 ? X.goalM(fmt(c), fmt(r)) : X.goalOk); if (el.textContent !== txt) el.textContent = txt; el.classList.toggle('ok', r <= 0); }
  if (el.hidden === on) el.hidden = !on;
}
function t3MText(X) { if (!S.t3.plan) return X.mWait; const q = t3MP(); if (q) return (q.kind === 'kiln' ? X.kp : X.sp)[q.i]; return { kiln: X.m0 + '\n' + X.mKiln, sort: X.mSort, conv: X.mConv }[t3Phase()] || ''; }
function t3MarkEl() { const q = t3MP(), pl = S.t3 && S.t3.plan; if (!q || !q.p.m || !pl) return null; return q.p.m === 'rec' ? $('popRecipeRow') : q.p.m === 'dir' ? document.querySelector(`#popDirs [data-pdir="${pl.mdir}"]`) : document.querySelector(`#popSideRow [data-ps="${pl.side}"]`); }
function t3StoneDemo() { const pl = S.t3 && S.t3.plan; if (!pl) return; t3Item = spawnItem('stone', pl.sc + 0.5, pl.sr + 0.85, pl.sc, pl.sr); }   /* v3.11：「石はそのまま上へ」：仕分けの手前に石を1個（止まっている間は枠つきで待つ） */
const t3FfOn = () => !!(S && S.t3 && !S.tut && !inTitle && !S.t3.hold && (['soilW', 'stoneW', 'convW', 'sellW', 'sell2'].includes(S.t3.step) || (S.t3.step === 'carry' && S.t3.watch) || (S.t3.step === 'm1' && !S.t3.plan)));   /* v3.11：待つだけの場面は早送り（6倍） */
const tutLockOn = () => !!(S && !inTitle && ((S.co0 && S.tut) || (S.t3 && !S.tut && (S.t3.p === 1 || ['r1', 'r2', 'r3'].includes(S.t3.step)))));   /* v3.11：案内1・案内2の間は、案内している物しか押せない */
let tutLockSayT = 0;
function tutLockSay() { const n = performance.now(); if (n - tutLockSayT < 1800) return; tutLockSayT = n; setTimeout(() => { tutSayOk = true; try { say(tx().t3.lock); } finally { tutSayOk = false; } }, 0); }   /* 押した瞬間の「ほかを押したらメッセージを消す」の後に出す */
const tutFrameOn = () => !!(S && !inTitle && ((S.co0 && S.tut && !['hello', 'walk', 'dig', 'carry', 'load', 'away', 'tired'].includes(S.tut.step)) ||   // v2.47：掘る所を選んでから「ですよね」までは、書くことが無いので枠を出さない（スキップは残す）
 (S.t3 && (S.t3.p === 1 || ['r1', 'r2', 'r3'].includes(S.t3.step)))));
function sndOpen() { return true; }   /* v3.00：音と曲をみんなに公開（前は管理モードだけ。曲の使用許可をいただいた） */
const tutHold = () => !!(S && ((S.co0 && S.tut && ['pick', 'tired', 'yes', 'buy', 'easy'].includes(S.tut.step)) || (S.t3 && S.t3.hold && !(S.t3.step === 'm3' && S.t3.pg === 1))));   /* v3.11：「石はそのまま上へ」の間だけ時間を流して、石が上る所を見せる */
const t3Def = () => (S && S.t3 && !S.tut ? T3[S.t3.step] : null);
function t3Go(step) {
  const t = S.t3; if (!t) return;
  if (step === 'end1') { S.tutDone = true; S.goalOff = true; ura.add('tu', 'end'); try { if (window.knTrack) window.knTrack('goal'); } catch (e) { } S.t3 = { p: 2, step: 'w600', at: performance.now() }; t3Frames = null; tutShow(); updateUI(); return; }
  if (step === 'end2') { try { ura.tu('end2'); } catch (e) { } S.t3 = null; tutShow(); updateUI(); return; }
  t.yes = 0; t.watch = 0;
  t.step = step; t.pg = 0; t.at = performance.now(); t.hold = !!(T3[step] && T3[step].hold); t.paid = 0; t.brickT = 0; t.mp = 0;
  if (step === 'stoneW') t.wantStone = 1;   /* v3.11：次に掘れる1個は石 */
  if (step === 'r1') { tool = 'none'; openCat = null; renderSub(); closePanels(); }   /* v3.11：案内2は遊んでいる途中で始まるので、開いている窓・選んでいる道具を閉じる */
  if (step === 'co1' && S.money >= coCost(S.office.lv)) { t3Go('co2'); return; }   // 足りていれば、補う文はとばす
  if (step === 'm1') { tutResv(); S.tutKilnGo = true; tut3Plan(); }
  if (step === 'm2') { const pl = t.plan; t.brick = pl ? spawnItem('brick', pl.rc + 0.5, pl.rr + 0.5, pl.rc, pl.rr) : null; }   // レンガが1個出て、戻り道を流れていくところを見せる
  if (step === 'sellW') t.ships0 = S.stats.ships || 0;
  if (step === 'r3') { const k = firstDrillKey(); if (k >= 0) jumpTo({ c: cOf(k), r: rOf(k) }); }   // 研究が終わったら、ドリルの所へ
  closePop(); tutShow(); updateUI();
}
function t3Tap() {   // ▼・OK
  if (tutTypeSkip()) return;
  if (S.t3 && S.t3.step === 'm1') { const q = t3MP(); if (q && !q.p.go && !q.p.pick) { S.t3.mp = q.i + 1; tutShow(); } return; }   /* v3.11：置く窓の中の説明（▼で次へ） */
  const t = S.t3, d = t3Def(); if (!d || !d.pages) return;
  const pg = tx().t3[d.pages];
  if (t.step === 'co4' && t.pg === 0 && !t.gift) { t.gift = 1; const g = BAL.co0Cost; S.money += g; pop('+' + fmt(g), OFFICE_C + 1, YARD_R, 'sale'); addHist(tx().t3.gift + ' ' + fmt(g)); }   // v2.47：会社レベル0→1のお祝いに、秘書から300（払った分がすぐ戻る）
  if (t.pg < pg.length - 1) { t.pg++; if (t.step === 'm3' && t.pg === 1) { t.demoN = 1; t.demoAt = performance.now(); t3StoneDemo(); } tutShow(); return; }
  if (t.step === 'co1') { const need = coCost(S.office.lv) - S.money; if (need > 0) { S.money += need; pop('+' + fmt(need), OFFICE_C + 1, YARD_R, 'sale'); addHist(tx().t3.pocket + ' ' + fmt(need)); } }   // 秘書のポケットマネー
  t3Go(d.then);
}
let t3Frames = null;   // 5の説明で、機械とコンベアに付ける枠（マス）
function t3Poll() {   // 毎フレーム（時間を止めていても）：できたら次へ
  if (S && S.tut && S.co0 && S.tut.step === 'buy') { const d = isDrillTool(tool); if (d !== !!S.tut.dsel) { S.tut.dsel = d; tutShow(); } }   // ドリルを選んだら「光っているところに置いてください」
  if (S && S.tut && S.co0 && S.tut.step === 'buy' && !inTitle && [...S.st.values()].some(x => x.type === 'drill')) { closePop(); tool = 'none'; openCat = null; renderSub(); tutSet('easy'); }   // ドリルを置いた（時間を止めているので、ここで見る）
  { const ff = $('tutFf'); if (ff) { const on = t3FfOn(); if (ff.hidden === on) ff.hidden = !on; } }   /* v3.11：早送り中は ▶▶ */
  t3LegendTick(); t3GoalTick();
  if (S && S.t3 && S.t3.step === 'm1') uraTutMark();   /* 2026-12-08：機械を置く段は、置いた物で文が替わる（tutShow を通らない時も記録） */
  const t = S && S.t3; if (!t || S.tut || inTitle) return;
  const now = performance.now(), age = now - (t.at || 0);
  const st = t.step;
  if (st === 'hire1b') { if (!t.yes && age > 600) t.yes = 1; if (age > 1900) t3Go('hire2'); }   // v2.47：▼のあと、ひと呼吸おいて社長が「はい」→ 文と同時に消える
  if ((st === 'carry' || st === 'sellW') && !t.watch && age > 1200) { t.watch = 1; tutShow(); }   /* v2.52：社長が動き出して少ししてから「しばらく見守りましょう」（文は段が変わった時しか作り直さないので、ここで出す） */
  if (st === 'soilW') { const it = S.items.find(x => x.k === 'soil'); if (it) { t3Item = it; t3Go('soilP'); } }   /* v3.11：ドリルから土が出たら止めて見せる */
  else if (st === 'stoneW') { const it = S.items.find(x => x.k === 'stone'); if (it) { t3Item = it; t3Go('stoneP'); } else if (!t.wantStone && age > 6000) t.wantStone = 1; }
  else if (st === 'convW') { if (t3MainConv().length) t3Go('convP'); }
  else if (st === 'm3' && t.pg === 1) { if ((!t3Item || t3Item.k !== 'stone' || !S.items.includes(t3Item)) && (t.demoN || 0) < 3 && Math.abs(now - (t.demoAt || 0)) > 1500) { t.demoN = (t.demoN || 0) + 1; t.demoAt = now; t3StoneDemo(); } }   /* v3.11：石が上りきったら、もう1個（3個まで。続きからの時も出す） */
  else if (st === 'carry') { const b = bossOf(); if (staffN() >= 1) t3Go('sellW'); else if ((b && b.state === 'drive' && b.target && b.target.type === 'fork' && b.target.load && b.target.load.length) || age > 15000) t3Go('hire1'); }
  else if (st === 'hire2') { if (staffN() >= 1) { closePanels(); t3Go('hire3'); } }
  else if (st === 'sellW') { if (S.fleet.some(x => x.load > 0 && ((x.phase === 'leaving' && x.t > animSec() * 0.45) || x.phase === 'away'))) { const s0 = t.ships0; t3Go('sell1'); S.t3.ships0 = s0 === undefined ? (S.stats.ships || 0) : s0; } }
  else if (st === 'sell2') { if ((S.stats.ships || 0) > (t.ships0 || 0)) t3Go('sell3'); }   // トラックが着いた瞬間
  else if (st === 'co2') { if (S.office.lv >= 1) { closePanels(); t3Go('co3'); } }
  else if (st === 'co3') { if ($('unlockCard').hidden && age > 300) t3Go('co4'); }
  else if (st === 'm1') { const ph = t3Phase(); if (ph !== t.ph) { t.ph = ph; t.mp = 0; tutShow(); }
    { const ph2 = t3PendHere(); if (ph2 !== !!t.pend) { t.pend = ph2; if (!ph2) t.mp = 0; tutShow(); } }   /* v3.11：置く窓を開いた・閉じた時に文を切り替える（閉じたら、窓の中の説明は最初から） */
    { const q = t3MP(); if (q && q.p.pick && popTarget.filter === q.p.pick) { t.mp = q.i + 1; tutShow(); } }   /* 「土」を選んだら次へ */ if (!t.plan) { t.hold = false; if (tut3Plan()) { t.hold = true; tutShow(); } } else if (t3Phase() === 'done') { t3PreUp(); closePop(); tool = 'none'; openCat = null; renderSub(); t3Go('m2'); } }
  else if (st === 'm2') { if (!t.brick || (!S.items.includes(t.brick) && age > 1500) || age > 12000) { t.brickT = t.brickT || now; if (now - t.brickT > 600) t3Go('m3'); } }
  else if (st === 'w600') { if (S.office.lv >= 2) t3Go('wLv'); else if (S.office.lv === 1 && S.money >= coCost(1)) t3Go('wMsg'); }
  else if (st === 'wMsg') { if (age > 800 && (!$('msg').textContent || age > 6000)) t3Go('wLv'); }
  else if (st === 'wLv') { if (S.office.lv >= 2 && $('unlockCard').hidden) t3Go('r1'); }
  else if (st === 'r2') { if (sk('drillAuto') > 0) { closePanels(); t3Go('r3'); } else if (t.hold && S.researches.some(r => r.id === 'sk:drillAuto')) { t.hold = false; tutShow(); } }
  t3Frames = st === 'convP' ? t3MainConv() : st === 'm3' && t.pg === 2 && t.plan ? [[t.plan.sc, t.plan.sr], [t.plan.mc, t.plan.sr], [t.plan.rc, t.plan.rr], [t.plan.sc, t.plan.rr]] : null;
}
function t3PreUp() {   /* v2.51：案内で置いた仕分け・焼成機・戻り道は、今の上限まで強化して渡す */
  const pl = S.t3 && S.t3.plan; if (!pl) return;
  for (const [c, r] of [[pl.sc, pl.sr], [pl.mc, pl.sr], [pl.rc, pl.rr]]) { const v = S.st.get(key(c, r)); if (v) { const cap = capOf(v); if (cap > (v.lv || 0)) v.lv = cap; } }
}
function tut3Plan() {   // 5の置き場所：ドリルの列の地下2段目に仕分け、その横に焼成機（上向き）、その上（地下1段目）に戻り道（本線へ合流）
  const t = S.t3; if (!t) return null; if (t.plan) return t.plan;
  const rv = S.tutResv, ok = (x, r) => inB(x, r) && owned(x) && x !== YARD_C && !S.st.has(key(x, r)) && !(blk(x, r) && blk(x, r).mat === 'rock') && !S.elev[key(x, r)];
  const upConv = (c, r) => { const v = S.st.get(key(c, r)); return v && v.type === 'conv' && v.dir === 'up'; };
  const cols = [...Array(COLS).keys()].filter(c => upConv(c, SKY) && upConv(c, SKY + 1));
  if (rv) cols.sort((a, b) => (b === rv.sc) - (a === rv.sc));
  for (const c of cols) for (const d of rv && c === rv.sc ? [rv.c - rv.sc, rv.sc - rv.c] : [1, -1]) {
    const x = c + d; if (!ok(x, SKY) || !ok(x, SKY + 1)) continue;
    row(SKY)[x] = null; row(SKY + 1)[x] = null; S.digVer++; S.stVer++;   // 案内の場所は、先に掘っておく
    return (t.plan = { sc: c, sr: SKY + 1, mc: x, side: d > 0 ? 'right' : 'left', mdir: 'up', rc: x, rr: SKY, rdir: d > 0 ? 'left' : 'right' });
  }
  return null;
}
const t3Phase = () => { const pl = S.t3 && S.t3.plan; if (!pl) return 'wait'; const a = S.st.get(key(pl.sc, pl.sr)), b = S.st.get(key(pl.mc, pl.sr)), c2 = S.st.get(key(pl.rc, pl.rr)); return !(b && b.type === 'machine') ? 'kiln' : !(a && a.type === 'sort') ? 'sort' : !(c2 && c2.type === 'conv') ? 'conv' : 'done'; };   /* v3.11：機械 → 分かれ道 → 戻り道の順（「機械は土しか使えない」から「土だけを分ける」へ） */
function co0Free() {   // スキップした時：会社レベル0なら、しれっとレベル1に（焼成機・仕分けが使える）
  if (S.co0 && S.office.lv === 0) { S.office.lv = 1; grantCheck(true); }
}
function t3SkipQuiet() { if (S.tut) { tutSkipped = true; S.goalOff = true; tutEnd(); } co0Free(); S.t3 = null; S.tutDone = true; S.goalOff = true; tutShow(); }
function t3Skip() {   // 案内をとばす（案内1・案内2とも）
  const in1 = tut1On();
  if (S.tut) { tutSkipped = true; S.goalOff = true; ura.add('tu', 'skip'); tutEnd(); }
  else if (in1) { ura.add('tu', 'skip'); co0Free(); }
  S.t3 = null; S.tutDone = true; S.goalOff = true; t3Frames = null;
  closePop(); document.querySelectorAll('.tutPulse2, .tutPulse').forEach(el => el.classList.remove('tutPulse2', 'tutPulse'));
  tutShow(); updateUI();
}
function t3Render() {   // 案内の枠（上に固定。ヘッダーの上に重ねる。資金はこの間だけ下へ）
  const on = tutFrameOn(), m = $('tutMsg');
  const was = document.body.classList.contains('tutFrame');
  document.body.classList.toggle('tutFrame', on); m.classList.toggle('frame', on);
  if (was !== on) setTimeout(() => { fitHeader(); }, 0);
  if (!on) { $('tutTitle').textContent = ''; if (S && S.t3 && !S.tut) { m.hidden = true; $('tutSkip').hidden = true; } return; }
  const X = tx().t3; let sec = 0, text = '', next = false, ok = false;
  if (S.tut) {
    const st = S.tut.step; sec = st === 'buy' || st === 'easy' ? 1 : 0;
    text = st === 'pick' ? X.pick : st === 'yes' ? X.yes : st === 'buy' ? X.buy + (isDrillTool(tool) ? '\n' + X.buy2 : '') : st === 'easy' ? X.easy : '';
    next = st === 'tired' || st === 'yes'; ok = st === 'easy';
  } else {
    const d = t3Def(); sec = d ? d.sec : 0;
    if (d && d.pages) { const pg = X[d.pages], last = S.t3.pg >= pg.length - 1; text = pg[Math.min(S.t3.pg, pg.length - 1)]; next = !(last && d.ok); ok = !!(last && d.ok); }
    else { const st = S.t3.step; text = st === 'carry' || st === 'sellW' ? (S.t3.watch ? X.watch : '') : st === 'hire1b' ? X.hire1[0] : st === 'hire2' ? X.hire2 : st === 'sell2' ? X.sell2 : st === 'co2' ? X.co2 : st === 'co3' ? X.co3 : st === 'm2' ? X.m2 : st === 'r2' ? X.r2 : st === 'm1' ? t3MText(X) : ['soilW', 'stoneW', 'convW'].includes(st) ? X.watch : ''; if (st === 'm1') { const q = t3MP(); next = !!(q && !q.p.go && !q.p.pick); } }
    if (text.includes('{need}')) { const need = coCost(S.office.lv) - S.money; text = need > 0 ? text.replace('{need}', fmt(need)) : text.replace(/[（(][^（(]*\{need\}[^）)]*[）)]/, ''); }
  }
  $('tutTitle').textContent = sec === undefined || !X.sec[sec] ? ' ' : `${X.n(sec)}　${X.sec[sec]}`;   /* v3.11：あとどれくらいか（案内 2/7） */   // 0 は題なし（行は残す）
  setTutText(text);
  $('tutNext').hidden = !next; $('tutOk').hidden = !ok; $('tutX').hidden = true;
  m.hidden = false; $('tutSkip').hidden = false;
}
// v1.90：案内の終わり（スキップも）。目標の行・案内の制限も終わり
function tutFinish() { S.tut2 = null; S.tutDone = true; S.goalOff = true; tutShow(); document.querySelectorAll('.tutPulse2, .tutPulse, .tutShake').forEach(el => el.classList.remove('tutPulse2', 'tutPulse', 'tutShake')); }
// v1.90：焼成機の段の置き場所を、始まる時に1つに決める（縦穴の上向きコンベアの1つを仕分けに・その横に焼成機）
function tutKilnPlan() {
  if (S.tut2 && S.tut2.plan) return S.tut2.plan;
  { const rv = S.tutResv, s0 = rv && S.st.get(key(rv.sc, SKY)); if (s0 && s0.type === 'conv' && s0.dir === 'up' && tutSideOk(rv.c)) { const plan = { sc: rv.sc, sr: SKY, mc: rv.c, side: rv.c > rv.sc ? 'right' : 'left', mdir: 'up' }; if (S.tut2) S.tut2.plan = plan; return plan; } }   // v1.92：取っておいたマス
  const ok = (c, r) => inB(c, r) && owned(c) && r >= SKY && !S.st.has(key(c, r)) && (blk(c, r) === null || (blk(c, r).mat !== 'rock' && diggable().has(key(c, r))));
  const cands = [...S.st.entries()].filter(([, x]) => x.type === 'conv' && x.dir === 'up').map(([k]) => [cOf(k), rOf(k)]).sort((a, b) => a[1] - b[1]);
  for (const [c, r] of cands) { if (r !== SKY) continue; for (const dx of [1, -1]) if (ok(c + dx, r) && c + dx !== YARD_C) { const plan = { sc: c, sr: r, mc: c + dx, side: dx > 0 ? 'right' : 'left', mdir: 'up' }; if (S.tut2) S.tut2.plan = plan; return plan; } }   // 地下1段目だけ：焼成機は上向き＝レンガはそのまま地上へ（機械は前から入らないので、縦穴の方へは向けない）
  return null;
}
const tutSideOk = x => inB(x, SKY) && owned(x) && x !== YARD_C && !S.st.has(key(x, SKY)) && (blk(x, SKY) === null || blk(x, SKY).mat !== 'rock');
function tutResv() {   // v1.92：はじめのドリルの横1マスは、焼成機の案内まで取っておく（ほかの物を置けない）
  if (!S || S.tutDone || S.tutKilnGo) return null;
  if (S.tutResv) return S.tutResv;
  const k = firstDrillKey(); if (k < 0) return null;
  const dc = cOf(k), d = [1, -1].find(d2 => tutSideOk(dc + d2)); if (!d) return null;
  return (S.tutResv = { c: dc + d, sc: dc });
}
const tutDrillOk = c => [1, -1].some(d => tutSideOk(c + d));   // v1.92：はじめのドリルの横に、焼成機の置き場所が残るか
const tutKilnPhase = () => { const pl = S.tut2 && S.tut2.plan; if (!pl) return 'free'; const s0 = S.st.get(key(pl.sc, pl.sr)); return s0 && s0.type === 'sort' ? 'mach' : 'sort'; };
const tutGuided = () => !!(S && ((S.tut2 && ['kiln', 'lab', 'resAuto'].includes(S.tut2.step) && !(S.tut2.step === 'kiln' && tutKilnPhase() === 'free')) || (t3Def() && t3Def().guide && !(S.t3.step === 'm1' && !S.t3.plan) && !(S.t3.step === 'r2' && !S.t3.hold))));   // 選べる所を絞る段
const tutDirLock = () => !!(S && !S.tutDone && !S.tutKilnGo);   // 焼成機の段までは、ドリルの向きを変えられない
let tutShakeUntil = 0;
function tutCellOk(c, r) {   // 案内で絞っている時：光っているマスか（ボタンが光っている時は、マスはどこも押せない）
  const lk = tutLockOn() && !!S.t3 && !S.tut;   /* v3.11：新しい案内の間は、押す所が無い時もマスは押せない（画面を動かすのはできる） */
  if (!tutGuided() && !lk) return true;
  const tg = tutTarget(); if (!tg) return !lk;
  if (!tg.cell) return false;
  const q = tg.cell; return c >= q.c && c < q.c + q.w && r >= q.r && r < q.r + q.h;
}
// ボタンなど：案内で絞っている時は、光っている物・スキップ・案内のメッセージ・ゲーム画面（マスは上で決める）以外は押せない
function tutLockEvt(e) {
  const lk = !!S && tutLockOn();
  if (!S || (!tutGuided() && !lk)) return;
  const el = e.target; if (!el || !el.closest) return;
  if (el.closest('#tutSkip') || el.closest('#tutMsg') || el.closest('.modal') || el.closest('#unlockCard') || el === cv) return;
  if (el.closest('#hdr') || el.closest('[data-close]') || el.closest('#colPanel, #help, #settings, #info, #sndPanel')) return;   // v1.94：変更を伴わない所（上の帯・閉じる・見るだけの画面）は押せる（詰み予防）   // v1.92：確認・お知らせの窓は押せる（詰まらない）
  const tg = tutTarget(); if (!tg || tg.cell) { if (!tg && !lk) return; }
  else if (tg === el || tg.contains(el) || (tg.dataset && tg.dataset.px && pxOf(tg) === el)) return;   // 下のタブは、裏のボタンを押して開く（それも通す）
  e.preventDefault(); e.stopPropagation(); if (e.type === 'pointerdown') { tutShake(); if (lk) tutLockSay(); }   /* v3.11：押せない理由を一言 */
}
for (const ev of ['pointerdown', 'pointerup', 'click']) document.addEventListener(ev, tutLockEvt, true);
function tutShake() {   // 違う所を押した：誘導の赤枠がぷるぷる（ここだよ）
  tutShakeUntil = performance.now() + 420;
  document.querySelectorAll('.tutPulse2, .tutPulse').forEach(el => { el.classList.remove('tutShake'); void el.offsetWidth; el.classList.add('tutShake'); setTimeout(() => el.classList.remove('tutShake'), 450); });
}
function tutPileUp(n) {   // 案内用：荷おろし場に土が積み上がる
  const c0 = YARD_C >= 0 ? YARD_C : S.landL;
  for (let i = 0; i < n; i++) toSurface({ k: 'soil', v: ITEMS.soil.v, x: c0 + 0.5 });
  const c1 = Object.keys(S.dock).map(Number).sort((a, b) => Math.abs(a - c0) - Math.abs(b - c0))[0];
  if (c1 !== undefined) pop('+' + n, c1 + 0.5, YARD_R + 0.2, 'sale');
}
function tut2Poll() {   // v2.00：出ている案内ができたら、開いた画面・メニューを閉じて終わり（ゲームを止めていても、押した時に見る）
  const t = S && S.tut2; if (!t || t.step === 'wait' || !tut2Done(t.step)) return false;
  closePanels(); closePop(); if (openCat) { openCat = null; renderSub(); } tut2Next(); return true;
}
function tut2Next() {   // 出ている案内を終わりにして、発動リストの待ちへ
  const t = S.tut2; if (!t) return;
  if (!t.end) t.end = {};
  if (t.step !== 'wait' && t.step !== 'bedrock') t.end[t.step] = t.clk || 0;
  t.step = 'wait'; t.t = 0; t.saw = 0;
  if (TUT2.every(k => t.end[k] !== undefined)) { tutFinish(); return; }
  tutShow();
}
// 掘れるマス：地下1段目の、自分の土地の土（ヤードの列は除く）
const tutCanDig = c => c >= S.landL && c <= S.landR && c !== YARD_C && !!blk(c, SKY) && blk(c, SKY).mat !== 'rock';
function tutTap(p) {
  if (!S.tut) return false;
  if (tutWait()) { tutNext(); return true; }
  if (S.tut.step === 'pick') { if (tutCanDig(p.c) && (p.r === SKY || p.r === YARD_R)) { S.tut.c = p.c; tutSet('walk'); $('tutMsg').hidden = true; } return true; }
  if (['walk', 'dig', 'carry', 'load', 'away'].includes(S.tut.step)) return true;   // 社長が動いている間は待つ
  return false;   // buy などは、ふつうに操作できる
}
function tutUpdate(dt) {
  const t = S.tut; if (!t) return;
  const b = bossOf(); if (!b) { S.tut = null; return; }
  t.t += dt;
  const walkTo = x => { const d = x - b.x, sp = BAL.walkH * TUNE.walk * dt; if (Math.abs(d) <= sp) { b.x = x; return true; } b.x += Math.sign(d) * sp; return false; };
  if (t.step === 'walk') { b.y = YARD_R + 0.5; if (walkTo(t.c + 0.5)) tutSet('dig'); }
  else if (t.step === 'dig') {   // スコップで掘る（ゆっくり）。少しずつ土が出る
    b.carry = Math.min(TUT_SOIL, Math.floor(t.t / TUT_DIG));
    if (t.t >= TUT_DIG * TUT_SOIL + 0.25) { const gb = blk(t.c, SKY); if (gb) { gb.left = Math.max(1, gb.left - TUT_SOIL); gb.scraped = true; } tutSet('carry'); }   // v1.30：穴はできない（少し削れるだけ）
  }
  else if (t.step === 'carry') { if (walkTo(YARD_C + 0.5)) { for (let i = 0; i < b.carry; i++) S.yard.push({ k: 'soil', rx: Math.random(), ry: Math.random() }); b.carry = 0; tutSet('load'); } }
  else if (t.step === 'load') {   // トラックに積んだら、社長が運転して出荷
    const tr = S.fleet.find(x => x.phase === 'here' || x.phase === 'leaving');   // 満杯になると、トラックは自分で出かけ始める
    if (tr && (tr.phase === 'leaving' || (!S.yard.length && tr.load > 0))) { b.state = 'drive'; b.target = tr; tr.op = b.id; if (tr.phase === 'here') { tr.phase = 'leaving'; tr.t = 0; } tutSet('away'); }
  }
  else if (t.step === 'away') {
    if (S.fleet.some(x => x.phase === 'here') && t.t > 1) { b.state = 'tut'; b.target = null; b.x = YARD_C + 0.5; b.y = YARD_R + 0.5; tutSet('tired'); }
  }
  else if (t.step === 'buy') { if ([...S.st.values()].some(x => x.type === 'drill')) tutSet('easy'); }
  else if (t.step === 'easy') { if (!S.co0 && t.t > 2.2) { tutGo(); return; } }   // v2.46：新しい案内は OK を待つ   // タップを待たない
  if (t.step !== 'away') { if (b.state === 'drive') b.state = 'tut'; }
}
// 社長の吹き出し（小さく）・掘っている間のスコップ・運んでいる土
function drawTutBoss() {
  const b = bossOf(); if (!b || !S.tut || b.state === 'drive') return;
  const cell = cp, x = b.x * cell, y = b.y * cell;
  if (S.tut.step === 'dig') {   // スコップを上下に
    const a = Math.sin(S.tut.t * 16) * 0.7;   /* v2.51：早送りのように、せかせか */
    ctx.save(); ctx.translate(x + cell * 0.12, y + cell * 0.1); ctx.rotate(a);
    ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = Math.max(1.5, cell * 0.04); ctx.beginPath(); ctx.moveTo(0, -cell * 0.18); ctx.lineTo(0, cell * 0.12); ctx.stroke();
    ctx.fillStyle = '#9aa0a8'; ctx.fillRect(-cell * 0.05, cell * 0.12, cell * 0.1, cell * 0.08); ctx.restore();
  }
  if (b.carry) { for (let i = 0; i < b.carry; i++) drawItemShape({ k: 'soil' }, x + cell * 0.17, y + cell * (0.3 - i * 0.1), 0.34); }   // 手に抱えた土（体の前に）
  if (tutBubble) {
    ctx.save(); ctx.font = `bold ${Math.max(10, Math.round(cell * 0.22))}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(tutBubble).width + cell * 0.24, h = cell * 0.34, bx = x - w / 2, by = y - cell * 0.95;
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2b2b2e'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, 6) : ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
    const tl = x - cell * 0.07, tr2 = x + cell * 0.07, tip = by + h + cell * 0.11;
    ctx.beginPath(); ctx.moveTo(tl, by + h - 1.5); ctx.lineTo(x, tip); ctx.lineTo(tr2, by + h - 1.5); ctx.closePath(); ctx.fill();   // 枠の線を消すように少し上から塗る
    ctx.beginPath(); ctx.moveTo(tl, by + h); ctx.lineTo(x, tip); ctx.lineTo(tr2, by + h); ctx.stroke();                            // ▽の両側だけ線
    ctx.fillStyle = '#2b2b2e'; ctx.fillText(tutBubble, x, by + h / 2 + 1);
    if (tutWait()) {   // タップ待ち：吹き出しの右下に小さな▼（ゆっくり明るさが変わる。小さいので点滅の刺激はない）
      ctx.globalAlpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(performance.now() / 110));
      const tx4 = bx + w - cell * 0.08, ty4 = by + h - cell * 0.07, a4 = cell * 0.05;
      ctx.beginPath(); ctx.moveTo(tx4 - a4, ty4 - a4 * 0.6); ctx.lineTo(tx4 + a4, ty4 - a4 * 0.6); ctx.lineTo(tx4, ty4 + a4 * 0.6); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}
// 掘る所を選ぶ間：掘れるマスを薄く示す
function drawTutPick() {
  if (!S.tut || S.tut.step !== 'pick') return;
  const cell = cp; ctx.fillStyle = THEME.okFill; ctx.strokeStyle = THEME.okLine; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
  for (let c = 0; c < COLS; c++) if (tutCanDig(c)) { ctx.fillRect(c * cell + 1, SKY * cell + 1, cell - 2, cell - 2); ctx.strokeRect(c * cell + 2.5, SKY * cell + 2.5, cell - 5, cell - 5); }
  ctx.setLineDash([]);
}
const giftOk = () => !tut1On() && !S.rich2k && (S.giftN || 0) < 10;   /* v2.51：資金が2000に届くまでは、10回まで */
function giftFirst() {
  S.loan1 = true; S.giftN = (S.giftN || 0) + 1; S.money += BAL.gift;
  addHist(tx().giftHist); S.notice = tx().giftMsg(fmt(BAL.gift)); sfx('gift');
}
// ---- 時間を進める ----
let simStep = SUB_SEC;   // 計算の刻み（放置の計算中だけ粗く）
function sim(sec) {
  while (sec > 1e-9) {
    const dt = Math.min(simStep, sec);
    sec -= dt;
    S.time += dt;
    if (window.__prof) {   // 試験用：どこが重いかを測る
      const P = window.__prof, tm = (k, f) => { const t0 = performance.now(); f(); P[k] = (P[k] || 0) + performance.now() - t0; };
      tm('items', () => updateItems(dt)); tm('workers', () => updateWorkers(dt)); tm('drills', () => updateDrills(dt)); tm('machines', () => updateMachines(dt));
      tm('forks', () => updateForks(dt)); tm('truck', () => updateTruck(dt)); tm('research', () => updateResearch(dt)); tm('liquids', () => updateLiquids(dt)); tm('facs', () => updateFacs(dt)); tm('boss', () => { updateBoss(dt); updateBossFork(dt); });
    } else {
    updateItems(dt);
    updateWorkers(dt);
    updateDrills(dt);
    updateMachines(dt);
    updateForks(dt);
    updateTruck(dt);
    updateResearch(dt);
    updateLiquids(dt);
    updateFacs(dt); updateLicBus(dt);
    updateBoss(dt); updateBossFork(dt);
    }
    if (S.tut) tutUpdate(dt); else if (S.tut2) tut2Update(dt);
    S.mgT = (S.mgT || 0) + dt; if (S.mgT >= 5) { S.mgT = 0; autoDepts(); }
    updateMonth();
    if (!S.rich2k && S.money >= 2000) S.rich2k = true; if (giftOk() && S.money < 30 && S.time > 10) giftFirst();   // 最初の資金ショート：プレゼント（1回だけ）
    if (S.boost.priceT > 0) S.boost.priceT = Math.max(0, S.boost.priceT - dt);
    S.stats.histT += dt;   // 情報グラフ用に資金を記録（1秒ごと）
    if (S.stats.histT >= 1) { S.stats.histT -= 1; S.stats.hist.push(S.money); if (S.stats.hist.length > 300) S.stats.hist.shift(); }
  }
}

// v1.78：ボーナス（6月・12月の初め）。額は事務所で選ぶ（なし／ふつう＝給料1か月分／はずむ＝3か月分 v2.26）。払うとマイナスになる時は出ない
const BONUS_MON = [0, 1, 3];
// v1.79：ボーナスは無いのが普通。出た時は次の6か月、体力に割り増し（はずむと歩くのも速い）。出すはずが業績不振で出なかった時だけ、少し元気が落ちる
function payBonus(m) {
  const mo = m % 12 + 1; if (mo !== 6 && mo !== 12) return;
  const staff = S.workers.filter(isStaff); if (!staff.length) return;
  const T = tx(), opt = (S.opts || {}).bonus === undefined ? 0 : S.opts.bonus;   // v1.99：はじめは「なし」
  if (opt === 0) { S.bonusFx = { lv: 0, until: m + 6 }; return; }   // v1.79：出さないと決めている時は、ふつう（何も変わらない）
  const total = Math.round(staff.reduce((a, w) => a + wageOf(w), 0) * (sk('black') ? 0.8 : 1) * TUNE.wage * BONUS_MON[opt]);
  if (total <= 0) return;
  if (S.money - total < 0) { S.bonusFx = { lv: sk('black') ? 0 : -1, until: m + 6 }; if (!catchBusy) say(T.bonusShort, 3500); addHist(T.bonusShort); return; }   // v1.79：業績不振で出ない時は、元気が少し落ちる（ブラック企業なら落ちない）
  spend(total, OFFICE_C + 1, YARD_R, T.bonusPop, true); life().wage += total; S.stats.cur.run = (S.stats.cur.run || 0) + total;   /* v3.17：毎月かかる分（粗利の計算用） */   // v2.65：ボーナスも給料に
  S.bonusFx = { lv: opt, until: m + 6 };
  if (!catchBusy) { say(T.bonusPaid(fmt(total)), 3500, 'good'); sfx('bonus'); const until = performance.now() + 2600; for (const w of staff.slice().sort(() => Math.random() - 0.5).slice(0, 6)) w.bub = { text: T.bonusBub, until }; }
  addHist(T.bonusPaid(fmt(total)));
}
// v3.17：24か月平均の粗利（売上 − 給料・ボーナス。建設・研究・強化などの買い物は入れない）。v3.17 より前の月は run が無いので、今の給料で埋める
const monthWage = () => (S.co0 && coLv() < 2) ? 0 : Math.round(S.workers.reduce((a, w) => a + wageOf(w), 0) * (sk('black') ? 0.8 : 1) * TUNE.wage);
function coNextNames() {   /* v3.18：次の会社レベルで増える物の名前（事務所の窓。キノメノ「C良い」）。解放項目.txt と同じ表から */
  const T = tx(), L = coLv() + 1, ids = [];
  if (L === 1) ids.push('m:kiln', 'sort'); if (L === 2) ids.push('lab'); if (L === 3) ids.push('f:shop');
  for (const [id, lv] of Object.entries(CO_UNLOCK)) if (lv === L && !(id.startsWith('sk:') && CO_SK[id.slice(3)])) ids.push(id);
  for (const [x, lvs] of Object.entries(CO_SK)) if (lvs.includes(L)) ids.push('sk:' + x);
  for (const [d, lv] of Object.entries(DECO_LV)) if (lv === L) ids.push(d);
  if (FAN_LV === L) ids.push('dc_fan'); if (BOARD_LV === L) ids.push('dc_board');
  const nm = id => { if (id === 'sort') return T.sort; if (id === 'lab') return T.labName; if (id.startsWith('m:')) return T.mach[id.slice(2)]; if (id.startsWith('dc_')) return T[id]; if (id.startsWith('f:') && !RESEARCH_FAC[id.slice(2)]) return T.fac[id.slice(2)]; try { return resDef(id).name; } catch (e) { return ''; } };
  return [...new Set(ids.map(nm).filter(Boolean))];
}
function coNextLine() {   /* v3.18：案内のあと、次の会社レベルまであと幾ら（資金の下・たためる側。キノメノ「必ず畳めるように」）。最後の解放のレベルまで */
  if (S.tut || S.t3 || coLv() >= coMaxLv()) return '';
  const T = tx(), c = coCost(S.office.lv), r = Math.ceil(c - S.money), n = S.office.lv + 1;
  return '　' + (r > 0 ? T.coNext(n, fmt(r)) : T.coNextOk(n));
}
function avgGross() { const ms = (S.stats && S.stats.months) || []; if (!ms.length) return null; const wm = monthWage(); return ms.reduce((a, m) => a + (m.sale || 0) - (m.run !== undefined ? m.run : wm), 0) / ms.length; }
// 月が変わったら：給料を払う・その月の収支を記録・雇える人を入れかえ
function updateMonth() {
  const m = Math.floor(S.time / TUNE.month);
  if (m === S.month) return;
  S.month = m;
  const cut = S.boost.wageM > 0; if (cut) S.boost.wageM--;
  const free = S.co0 && coLv() < 2;   // v2.46：新しい案内のゲームは、会社レベル2まで給料がかからない（なぜか）
  const total = cut || free ? 0 : Math.round(S.workers.reduce((a, w) => a + wageOf(w), 0) * (sk('black') ? 0.8 : 1) * TUNE.wage);
  if (total > 0 && giftOk() && S.money < total + 30) giftFirst();   // 最初は、給料が払えない時も融資
  if (total > 0) {
    if (S.money >= total) { spend(total, OFFICE_C + 1, YARD_R, tx().payPop, true); life().wage += total; S.stats.cur.run = (S.stats.cur.run || 0) + total; if (!catchBusy) { say(tx().payMsg(fmt(total)), 2600); sfx('pay'); } }   // 給料は秘書のメッセージで
    else {
      // 払えない月：給料は払わず、いちばん給料の高い作業員が1人やめる（借金が雪だるまにならないように）
      const staff0 = S.workers.filter(isStaff), staff = staff0.some(x => !x.sup) ? staff0.filter(x => !x.sup) : staff0;   // 社長は辞めない（v2.77：監督は後回し）
      const w = staff.length ? staff.reduce((a, b) => (wageOf(b) > wageOf(a) ? b : a)) : null;
      if (w) fireWorker(w.id);
      if (w && !S.workers.some(isStaff) && !S.workers.some(o => o.dog)) S.dogAt = S.time + 10;   /* v3.17：10秒後に来る（前は2.5秒） */   /* v3.15：社長だけになったら、犬が手伝いに来る（キノメノ「給料が払えず一人辞め、社長だけになった時、犬が地下に歩いていき、作業を手伝う」） */
      say(tx().quit); addHist(tx().quit);
    }
  }
  payBonus(m);
  // 銀行の融資：お金が100未満で、先月の売上が0なら300貸してくれる（売上の2割ずつ返す。合計1500まで）
  if (!tut1On() && S.money < 100 && S.stats.cur.sale === 0 && (S.loan || 0) + BAL.loan <= BAL.loanMax && S.month > 1) {   // 返している途中でも、上限までは借りられる
    S.money += BAL.loan; S.loan = (S.loan || 0) + BAL.loan;
    if (autoBusy || autoLive) autoFail();   // 自動プレイが救済の融資を受けた＝失敗。原因を残す
    say(tx().loanPop + ' +' + BAL.loan); addHist(tx().loanPop + ' ' + BAL.loan);
  }
  // 資金の節目（1000・1万・10万…を初めて超えた月）
  while (S.money >= Math.pow(10, 3 + S.moneyMark)) { addHist(tx().hMoney(Math.pow(10, 3 + S.moneyMark))); S.moneyMark++; }
  S.stats.months.push(S.stats.cur); if (S.stats.months.length > 24) S.stats.months.shift();
  revYear();   // v2.23：品物ごとの売上は年をまたぐ時に去年へ
  S.stats.cur = { sale: 0, cost: 0, run: 0 };
}

function approach(v, target, d) { return Math.abs(target - v) <= d ? target : v + Math.sign(target - v) * d; }

function updateItems(dt) {
  if ((S.ctT = (S.ctT || 0) + dt) >= 0.06 || !beltN.size) { S.ctT = 0; countThru(); }   // マスごとの数え直しは、0.06秒ごと（毎回はしない）
  let rmN = 0;
  for (let i = S.items.length - 1; i >= 0; i--) {
    const it = S.items[i];
    if (it.rm) { rmN++; continue; }
    if (it.y < SKY) { toSurface(it); (it.rm = true); continue; }   // 地上に出た → その場に置く（フォークリフトが運ぶ）
    const c = Math.floor(it.x), r = Math.floor(it.y), k = key(c, r);
    const s = S.st.get(k);
    if (s && s.type === 'machine' && it.thru) {   // 機械の中を通り抜け中（コンベアの半分の速さ＝2倍の時間）
      const [dx, dy] = DIRS[s.dir], v = (it.ps || 0.8) * TUNE.thru * it.spd * dt * TUNE.belt;
      if (dx !== 0) it.y = approach(it.y, r + 0.5 + it.lane, v); else it.x = approach(it.x, c + 0.5 + it.lane, v);
      const nx = it.x + dx * v, ny = it.y + dy * v, nc = Math.floor(nx), nr = Math.floor(ny);
      if (nc === c && nr === r) { it.x = nx; it.y = ny; continue; }
      const m2 = machineAt(nc, nr);
      if (m2 && accepts(m2, it)) { absorb(m2, it); (it.rm = true); continue; }
      if (m2 && thruIn(nc, nr) < THRU_MAX_()) { thruAdd(nc, nr); it.x = nx; it.y = ny; continue; }   // 次の機械も通り抜ける
      if (!m2 && inB(nc, nr) && blk(nc, nr) === null && (nr < SKY || isBelt(S.st.get(key(nc, nr))))) { it.x = nx; it.y = ny; it.thru = false; continue; }
      if (dx) it.x = c + 0.5 + dx * 0.42; else it.y = r + 0.5 + dy * 0.42;   // 出口がふさがっている
      continue;
    }
    if (!isBelt(s)) {
      it.x = approach(it.x, c + 0.5 + it.ox, dt * 0.6);
      const restY = r + 0.78 + it.oy * 0.3;
      if (!isSolid(c, r + 1)) {
        it.vy = Math.min(it.vy + BAL.grav * dt, 9); it.y += it.vy * dt;
      } else if (it.y < restY) {
        it.vy = Math.min(it.vy + BAL.grav * dt, 9); it.y = Math.min(restY, it.y + it.vy * dt);
      } else {
        it.vy = 0;
        const m = machineAt(c, r + 1);
        if (m && accepts(m, it)) { absorb(m, it); (it.rm = true); }
        else if (m && passThrough(m, c, r + 1, it) && it.gone) (it.rm = true);   // 上から落ちてきた対応外の物も通す
      }
      continue;
    }
    it.vy = 0;
    it.ps = valOf(s);
    const v = valOf(s) * it.spd * dt * TUNE.belt * beltSlow(s, k) * (beltMan.has(s) ? BAL.beltManned : 1) * boardMul(s) * supMulK(k, 'speed');   // v2.23：説明板のそばは少し速い   // 作業員がいるコンベアは速い
    let md = s.dir;
    if (s.type === 'cross') md = it.cd || s.dir;            // 交差：入ってきた向きのまま抜ける
    if (s.type === 'tee') {                                  // T字路：真ん中で左右どちらかへ（ランダム）
      if (it.tk !== k) {
        const [ddx, ddy] = DIRS[s.dir];
        const along = ddx ? (it.x - (c + 0.5)) * ddx : (it.y - (r + 0.5)) * ddy;
        if (along >= 0) { it.tk = k; it.ts = Math.random() < 0.5 ? 'left' : 'right'; const d0 = it.ts === 'left' ? CCW[s.dir] : CW[s.dir], d1 = it.ts === 'left' ? CW[s.dir] : CCW[s.dir]; if (outBlocked(c, r, d0, it) && !outBlocked(c, r, d1, it)) it.ts = it.ts === 'left' ? 'right' : 'left'; }   // v2.22：受け取れない機械の側は避ける
      }
      if (it.tk === k) md = it.ts === 'left' ? CCW[s.dir] : CW[s.dir];
    }
    if (s.type === 'tri' || s.type === 'branch') {   // 73：三叉路・ト：順番に均等に分ける（ランダムではない）
      if (it.tk !== k) {
        const [ddx, ddy] = DIRS[s.dir];
        const along = ddx ? (it.x - (c + 0.5)) * ddx : (it.y - (r + 0.5)) * ddy;
        if (along >= 0) {
          it.tk = k; const outs = s.type === 'tri' ? ['fwd', 'left', 'right'] : ['fwd', s.side || 'right'], od = o => o === 'fwd' ? s.dir : o === 'left' ? CCW[s.dir] : CW[s.dir];
          const first = s.rr = ((s.rr || 0) + 1) % outs.length;   // 順番に分ける。v2.22：受け取れない機械の出口は飛ばす（全部だめなら順番どおり）
          for (let q = 0; q < outs.length && outBlocked(c, r, od(outs[s.rr]), it); q++) s.rr = (s.rr + 1) % outs.length;
          if (outBlocked(c, r, od(outs[s.rr]), it)) s.rr = first;
          it.ts = outs[s.rr];
        }
      }
      if (it.tk === k) md = it.ts === 'fwd' ? s.dir : it.ts === 'left' ? CCW[s.dir] : CW[s.dir];
    }
    if (s.type === 'sort' && sortHit(s, it.k)) {
      if (it.tk !== k) {
        const [dx, dy] = DIRS[s.dir];
        const along = dx ? (it.x - (c + 0.5)) * dx : (it.y - (r + 0.5)) * dy;
        if (along >= 0) { it.tk = k; it.ts = 'side'; }
      }
      if (it.tk === k) {   // v2.36：横の出口（機械）が受け取れない時は、まっすぐ進む（前は横で待ち続けていた）
        const sdD = s.side === 'left' ? CCW[s.dir] : CW[s.dir];
        if (it.ts !== 'fwd' && outBlocked(c, r, sdD, it) && !outBlocked(c, r, s.dir, it)) { it.ts = 'fwd'; s.gateT = S.time; s.gateD = sdD; }   /* v2.57：横の出口が受け取れない時は遮断機を描く */
        md = it.ts === 'fwd' ? s.dir : sdD;
      }
    }
    if (s.type === 'sort2') {   // v2.23 両側振り分け：Aに選んだ物は左（A口）、Bに選んだ物は右（B口）、他はまっすぐ
      const sd = sort2Side(s, it.k);
      if (sd && it.tk !== k) {
        const [dx, dy] = DIRS[s.dir];
        const along = dx ? (it.x - (c + 0.5)) * dx : (it.y - (r + 0.5)) * dy;
        if (along >= 0) { it.tk = k; it.ts = 'side'; }
      }
      if (sd && it.tk === k) {   // v2.36：振り分け先が受け取れない時は、まっすぐ
        const sdD = sd === 'a' ? CCW[s.dir] : CW[s.dir];
        if (it.ts !== 'fwd' && outBlocked(c, r, sdD, it) && !outBlocked(c, r, s.dir, it)) { it.ts = 'fwd'; s.gateT = S.time; s.gateD = sdD; }   /* v2.57：横の出口が受け取れない時は遮断機を描く */
        md = it.ts === 'fwd' ? s.dir : sdD;
      }
    }
    const [dx, dy] = DIRS[md];
    if (dx !== 0) it.y = approach(it.y, r + 0.5 + it.lane, v * 0.6);
    else it.x = approach(it.x, c + 0.5 + it.lane, v * 0.6);
    const nx = it.x + dx * v, ny = it.y + dy * v;
    const nc = Math.floor(nx), nr = Math.floor(ny);
    if (nc === c && nr === r) { it.x = nx; it.y = ny; continue; }
    it.cd = md;   // 次のマスへ進む向き（交差で使う）
    const m = machineAt(nc, nr);
    if (m) {
      if (accepts(m, it)) { absorb(m, it); (it.rm = true); continue; }
      if (thruIn(nc, nr) < THRU_MAX_()) { thruAdd(nc, nr); it.thru = true; it.x = nx; it.y = ny; continue; }   // 対応外：機械の中をとてもゆっくり通り抜ける（混んでいたら手前で待つ）
    }
    else if (inB(nc, nr) && blk(nc, nr) === null && (nr < SKY || (isBelt(S.st.get(key(nc, nr))) && !beltFull(nc, nr)))) {
      if (nr >= SKY) { const nk = key(nc, nr); beltN.set(nk, (beltN.get(nk) || 0) + 1); }   /* 数え直しまでの間も、入った分を足しておく */
      it.x = nx; it.y = ny; continue;
    }
    const edge = 0.42 - Math.abs(it.ox) * 0.4;
    if (dx) it.x = c + 0.5 + dx * edge; else it.y = r + 0.5 + dy * edge;
  }
  if (S.items.some(x => x.rm)) S.items = S.items.filter(x => !x.rm);   // 取り除いた物を、まとめて外す（1回だけ書き写す）
}

function updateDrills(dt) {
  feverTick(dt);
  S.stopT = (S.stopT || 0) + dt;
  const check = S.stopT >= 1; if (check) S.stopT -= 1;
  for (const s of typeList('drill').slice()) {   // ドリルは掘り進むと場所が変わるので、場所はその都度引く
    const k = stationKey(s); if (k < 0 || s.type !== 'drill' || s.off) continue;   // 止めてあるドリルは動かない
    if (check && s.noConv && S.money - COST.conv >= -100) s.noConv = false;   /* v2.52：お金ができたら、また進める */
    if (check && s.stuck && !s.noConv && drillFrontOk(k, s) && !drillOutFull(k, s)) s.stuck = false;   // v1.98：前があいたら、動かす人がいなくても印を消す
    if (check) {   // 1秒ごと：10秒以上止まっていたら知らせる（同じドリルは3分に1回まで）
      s.stuckT = s.stuck ? (s.stuckT || 0) + 1 : 0;
      if (s.stuckT >= 10 && S.time - (s.stopSaid || -1e9) > 180) {
        s.stopSaid = S.time;
        if (!s.no) s.no = (S.drillNo = (S.drillNo || 0) + 1);
        say(s.noConv ? tx().drillNoConv(s.no) : tx().drillStop(s.no), 4000, 'bad', { c: cOf(k), r: rOf(k), open: () => { const st2 = [...S.st.values()].includes(s) ? s : null; if (st2) openPop(st2); } }); pop(tx().drillStop(s.no), cOf(k) + 0.5, rOf(k) + 0.1, 'cost');
      }
    }
    s.t += dt;
    const iv = drillIv(s);   // 高速ドリルは速い
    if (s.t < iv) continue;
    s.t -= iv;
    drillHit(k, s);
  }
}
const drillBeltOn = (s, r) => !!(S.opts.autoConv && r >= SKY && !s.off);   /* v2.58：ドリルのマスに薄いコンベア（自動コンベアがオンの時。物はこのコンベアに乗って後ろへ） */
const drillBack = (s, r) => (drillBeltOn(s, r) && s.came ? OPP[s.came] : OPP[s.dir]);   // 掘った物が出ていく向き（向きを変えたドリルは、入ってきた側＝コンベアの出口へ）
function drillOutFull(k, s) {   /* v2.55：出口（後ろ）がいっぱいか。いっぱいの間は「止まっている」のままにして、作業員は暇として離れる */
  const c = cOf(k), r = rOf(k), [bx, by] = DIRS[drillBack(s, r)];
  return beltFull(c + bx, r + by) || (beltN.get(key(c, r)) || 0) >= beltHard();
}
function drillFrontOk(k, s) {   // 前を掘れる・前へ進める（drillHit と同じ決まり）
  const [dx, dy] = DIRS[s.dir], tc = cOf(k) + dx, tr = rOf(k) + dy;
  if (!inB(tc, tr)) return false;
  const g = blk(tc, tr); if (g !== null) return true;
  return s.dir === 'down' && !S.st.has(key(tc, tr)) && !isYard(tc, tr) && !isOffice(tc, tr);
}
function moveDrill(k, s, nk) {
  if (S.opts.autoConv && rOf(k) >= SKY && blk(cOf(k), rOf(k)) === null && S.money - COST.conv < -100) { s.stuck = true; s.noConv = true; return false; }   /* v2.52：後ろにコンベアを置くお金が無い時は進まない（前は置かずに進み、コンベアが途切れて詰んでいた） */
  s.noConv = false;
  S.st.delete(k); S.st.set(nk, s); S.deepest = Math.max(S.deepest, rOf(nk)); checkStage();
  const came = s.came; s.came = s.dir;   // そのマスに入ってきた向きを覚える
  // スキル「コンベア自動設置」：空いた後ろのマスに、後ろ向き（↓に掘るなら↑）のコンベアを置く
  if (S.opts.autoConv) {
    const c = cOf(k), r = rOf(k);
    if (r >= SKY && isOpen(c, r) && S.money - COST.conv >= -100) {   // お金が尽きても少しは置く（コンベアが途切れて売上が止まる詰みを防ぐ）
      spend(COST.conv, c + 0.5, r + 0.3);
      S.st.set(k, { type: 'conv', dir: OPP[came || s.dir], lv: 0 });
    }
  }
  return true;
}

// その向きは掘り進められないか（自動ドリルの向き替え用）
function blockedFor(c, r, d) {
  const [dx, dy] = DIRS[d], tc = c + dx, tr = r + dy;
  if (!inB(tc, tr) || tr < SKY) return true;
  const g = blk(tc, tr);
  if (g === null) return !(d === 'down' && !S.st.has(key(tc, tr)));
  return g.mat === 'rock' && false;
}
const drillIv = s => (s.tid === 'fdrill' ? 0.35 : BAL.drillHit);
const drillPw = s => valOf(s) * workFactor(s) * TUNE.drill;
function drillEta(tc, tr) {
  const g = blk(tc, tr); if (!g) return 0;
  let rate = 0;
  for (const [k2, s2] of S.st) { if (s2.type !== 'drill' || s2.off) continue; const [dx, dy] = DIRS[s2.dir]; if (cOf(k2) + dx === tc && rOf(k2) + dy === tr) rate += drillPw(s2) / drillIv(s2); }
  if (!rate) return Infinity;
  const left = (g.left - 1) * g.h + (g.h - g.p);
  return Math.max(left / rate, g.left * drillIv({}));   // 1回に1個までなので、最低でも残りの数×1回
}
const oreCnt = { man: 0, auto: 0 };
function drillHit(k, s) {
  const c = cOf(k), r = rOf(k);
  if (s.tid === 'adrill' && blockedFor(c, r, s.dir)) {   // 自動ドリル：ふさがったら掘れる向きへ
    const nd = ['down', 'right', 'left'].find(d => !blockedFor(c, r, d));
    if (nd) { s.dir = nd; s.stuck = false; }
  }
  const [dx, dy] = DIRS[s.dir];
  const tc = c + dx, tr = r + dy;
  if (!inB(tc, tr)) { s.stuck = true; return; }
  if (drillOutFull(k, s)) { s.stuck = true; return; }   /* v2.54：後ろ（出口）がいっぱいの時は掘らずに待つ。空いたら自動で再開 */
  const g = blk(tc, tr);
  if (g === null) {
    if (s.dir === 'down' && !S.st.has(key(tc, tr)) && !isYard(tc, tr) && !isOffice(tc, tr)) { s.stuck = false; moveDrill(k, s, key(tc, tr)); }
    else s.stuck = true;
    return;
  }
  s.stuck = false; s.hit = S.time; if (!sndMute(s)) sfx('drill', tc, tr, s);
  if (fpsCtl.lite < 2 && !noDraw && !autoBusy && !catchBusy) dust(tc, tr, s.dir, g);   // 当たった所に土の粒（重い時は出さない）
  const pw = drillPw(s);
  g.p += pw;
  let n2 = 0;
  while (g.p >= g.h && g.left > 0 && n2 < 1) { g.p -= g.h; g.left--; n2++; }   // 掘り進む（マスの硬さどおり）
  if (n2 >= 1) g.p = Math.min(g.p, g.h * 0.99);
  if (g.mat === 'rock' && g.left <= 0 && tut1On()) g.left = 1;   // v2.46：案内1の間は岩盤0を抜けない（資源は出る）   // 強すぎる分は捨てる（1マスに最低の時間がかかる）
  // v2.33：資源の出方は、掘り進む速さと分けた。地面も岩盤も、その深さの「1個ぶんの力」（emitHp）ごとに1個（1回に1個まで）。
  // 前は地面は硬さどおり（深いと1個に何分も）、岩盤だけ浅い土と同じ基準で、岩盤の前のドリルからだけバンバン出ていた
  const he = Math.min(g.mat === 'rock' ? itemHpAt(tr - SKY - 1) : g.h, emitHp(tr - SKY));   // 浅い所は今までどおり（マスの硬さの方が小さい）。岩盤は、すぐ上の地面と同じ
  const nMax = BAL.multi100 && pw >= he * BAL.multi100 ? 3 : BAL.multi10 && pw >= he * BAL.multi10 ? 2 : 1;   // v2.41 案B：力に余りがあるほど1回に多く（10倍で2個・100倍で3個まで）
  s.racc = Math.min((s.racc || 0) + pw, he * 3);
  const man = !!opOf(s);
  let n3 = 0, nOut = 0;
  if (man) while (s.racc >= he && n3 < nMax) { s.racc -= he; n3++; nOut++; emitOre(c, r, s, oreFrom(g)); }
  else {   /* v2.95：人が乗っていないドリルは「出る分の半分（2個に1個・v2.87）」と「3回当てて1個まで」の少ない方（キノメノ「無人のドリル、最大で3アタック毎に1つ」→ 案A） */
    s.uh = Math.min(3, (s.uh || 0) + 1);
    while (s.racc >= he && n3 < nMax) { s.racc -= he; n3++; s.hv = s.hv ? 0 : 1; if (!s.hv) s.upend = 1; }   // 2個に1個だけ「出してよい1個」になる（ためられるのは1個まで）
    if (s.upend && s.uh >= 3) { s.upend = 0; s.uh = 0; nOut = 1; emitOre(c, r, s, oreFrom(g)); }
  }   /* v2.87：人が乗っていないドリルは出る量が半分（2個に1個） */
  if (nOut) oreCnt[man ? 'man' : 'auto'] += nOut;   // 開発用：人あり／人なしのドリルが出した数（測定用・セーブしない）
  if (n3) s.lastOre = S.time; else if (s.lastOre === undefined || s.lastOre > S.time) s.lastOre = S.time; else if (!(pw > 0) || s.off) s.lastOre = S.time; else if (S.time - s.lastOre >= 10 && (man || s.uh >= 3)) { s.lastOre = S.time; if (!man) s.uh = 0; emitOre(c, r, s, oreFrom(g)); }   /* v2.59：止まっている（動かす人がいない・停止中の）ドリルは最低保証なし（キノメノ） */   /* v2.54：最低保証。10秒出なければ1個（マスの中の残りは減らさない） */
  if (!S.rockSeen && g.mat === 'rock' && !autoBusy && !catchBusy && !tut1On()) { S.rockSeen = 1; if (!S.tutDone && S.tut2) S.tutRockPend = 1; else say(tx().tut2.bedrock, 8000, 'info', { c, r }); }   // v1.90：初めて岩盤に当たった時だけ説明（毎回の「とても硬い」はやめた）   // 岩盤が硬い：ドリルを強化しよう
  if (g.left <= 0 && g.mat !== 'rock') {   // まれに珍しい物を掘り当てる（深いほど種類が増える）
    const d = tr - SKY, can = RARE.filter(([, md]) => d >= md);   // v2.28：深いほど出やすい（出始めから12段ごとに+1倍・最大5倍。博物館が空のままだった）
    if (can.length && Math.random() < BAL.rareP * (1 + 0.25 * sk('vein')) * Math.min(5, 1 + Math.max(0, d - RARE[0][1]) / 12)) { const k2 = can[Math.floor(Math.random() * can.length)][0]; emitOre(c, r, s, k2); say(tx().rareFound(tx().items[k2]), 5000, 'good', { c: tc, r: tr }); sfx('rare'); }
  }
  if (g.left <= 0) { row(tr)[tc] = null; S.digVer++; veinDug(tc, tr); if (g.mat === 'rock') bedBonus(tc, g, s); else breakBurst(tc, g, s); if (g.pocket) { makeWell(tc, tr, g.pocket); s.stuck = true; } else moveDrill(k, s, key(tc, tr)); }
}
// 湧き口ができる（石油・お湯）。パイプラインで地上につなぐとタンクにたまる
function makeWell(c, r, kind) {
  S.st.set(key(c, r), { type: 'well', kind, lv: 0 }); S.stVer++;
  const T = tx(); say(T.found[kind], 5000, 'good', { c, r }); addHist(T.found[kind]);
}
// 49：岩盤を突破したご褒美：その深さの資源が、地上にどっと出る（岩盤のレベルが高いほど多い）
function bonusPile(c, kinds) {   // ご褒美を地上に積む（放置の計算中・出せない時）
  const c2 = owned(c) && c !== YARD_C ? c : dockCol(c);   // v2.04：自分の土地の中へ（v2.05：事務所・研究所の前でもよい）
  const pile = S.dock[c2] || (S.dock[c2] = []);
  for (const k of kinds) { pile.push({ k, rx: Math.random(), ry: Math.random() }); if (S.seenIt) S.seenIt[k] = 1; }
  sfx('bonus', c2, YARD_R);
  return c2;
}
function bedBonus(c, g, s) {
  const lv = rockLv(g.layer), n = 15 + 10 * lv, kinds = Array.from({ length: n }, () => oreFrom(g));
  if (catchBusy || autoBusy || !s) { bonusPile(c, kinds); return; }
  sfx('rock', c, rOf(stationKey(s)));   // v2.89
  s.fever = { left: kinds, t: 0, w: 0, c };   // v1.96：ドリルの後ろから順に出す（フィーバー）
  const msg = tx().bedBonus(lv, n); say(msg, 5000, 'good', { c, r: SKY }); addHist(msg);
}
// v2.41：普通のマスを掘り抜いた瞬間も、少しどどどと出る（メッセージなし。コンベアの上に濃淡ができる）
function breakBurst(c, g, s) {
  const d = rOf(stationKey(s)) - SKY, n = Math.round(clamp(d / 2, 1, BAL.breakBurst | 0)); if (!(BAL.breakBurst | 0) || !s) return;   // 浅い所は1個・深さ20で10個（キノメノ）（浅いマスはすぐ抜けるので、序盤に荷おろし場があふれないように）
  const kinds = Array.from({ length: n }, () => oreFrom(g));
  if (catchBusy || autoBusy) { bonusPile(c, kinds); return; }
  if (s.fever) s.fever.left.push(...kinds); else s.fever = { left: kinds, t: 0, w: 0, c };
}
// v1.96 フィーバー：ご褒美の資源が、ドリルの後ろの口から 0.07秒ごとに、どどどどっと出る（後ろが詰まっている間は待つ。15秒出せなければ残りは地上へ）
function feverTick(dt) {
  for (const [k, s] of S.st) {
    const f = s.fever; if (!f || s.type !== 'drill') continue;
    f.t = Math.min(f.t + dt, 1); f.w += dt;
    const c = cOf(k), r = rOf(k), [bx, by] = DIRS[OPP[s.dir]], bc = c + bx, br = r + by;
    while (f.t >= 0.07 && f.left.length) {
      const m = machineAt(bc, br);
      if (!(m && accepts(m, { k: f.left[0] })) && !canPut(bc, br)) break;
      f.t -= 0.07; f.w = 0; const kd = f.left.shift(); if (S.seenIt) S.seenIt[kd] = 1; emitOre(c, r, s, kd);
    }
    if (f.left.length && f.w > 15) { bonusPile(f.c, f.left); f.left = []; }
    if (!f.left.length) delete s.fever;
  }
}
function emitOre(c, r, s, kind) {
  if (!sndMute(s)) sfx('pop', c, r, s);
  const [bx, by] = DIRS[drillBack(s, r)], belt = drillBeltOn(s, r);
  const bc = c + bx, br = r + by;
  const m = machineAt(bc, br);
  if (m && accepts(m, { k: kind })) { absorb(m, { k: kind }); return; }
  if (canPut(bc, br)) {   // v1.70：ドリルの後ろの黒い口から出す（口のはばの中・ふちのすぐ外）。掘った物が出てくるのが分かるように
    const it = spawnItem(kind, c + 0.5 + bx * 0.56, r + 0.5 + by * 0.56, bc, br);
    it.x = clamp(c + 0.5 + bx * 0.56 + (bx ? 0 : rand(-0.07, 0.07)), bc + 0.04, bc + 0.96); it.y = clamp(r + 0.5 + by * 0.56 + (by ? 0 : rand(-0.07, 0.07)), br + 0.04, br + 0.96);
    // v1.89：見た目だけ、出た直後は「今のドリルの後ろの穴」（掘り進んで前へずれている）から半分顔を出し、押し出されて出てくる
    const [ox, oy] = drillShift(key(c, r), s), pu = drillPunch(s), [fx, fy] = DIRS[s.dir];
    it.pop = { x: c + 0.5 + ox + fx * pu + bx * 0.5 + (it.x - (c + 0.5 + bx * 0.56)), y: r + 0.5 + oy + fy * pu + by * 0.5 + (it.y - (r + 0.5 + by * 0.56)), t0: S.time };
    if (belt) {   /* v2.58：ドリルの後ろの穴から出て、ドリルのマスの薄いコンベアに乗って（曲がる所は真ん中で曲がって）後ろのマスへ。速さはコンベアと同じ */
      const ah = ox * fx + oy * fy + pu - 0.5, jx = fx ? 0 : rand(-0.12, 0.12), jy = fy ? 0 : rand(-0.12, 0.12);   /* キノメノ：穴から前へ（ドリルの下へ）戻る動きは変 → 曲がる所は、穴より後ろ（真ん中か、穴の位置のどちらか後ろの方）。横に少しばらける */
      const hx = c + 0.5 + fx * ah + jx, hy = r + 0.5 + fy * ah + jy, mx = c + 0.5 + fx * Math.min(ah, 0) + jx, my = r + 0.5 + fy * Math.min(ah, 0) + jy, L = Math.hypot(mx - hx, my - hy) + Math.hypot(it.x - mx, it.y - my);
      it.pop = { x: hx, y: hy, mx, my, t0: S.time, d: clamp(L / (valOf({ type: 'conv', lv: 0 }) * TUNE.belt * it.spd), 0.2, 1.6) };
    }
  }
  else spawnItem(kind, c + 0.5, r + 0.5, c, r);
}

const awaySec = () => (S && S.tut ? 0.3 : TUNE.away * (sk('speeding') ? 0.5 : 1));   // スピード違反。32：はじめの手順の間は、出発したらすぐヤードに帰ってくる
const animSec = () => ANIM_SEC * (sk('speeding') ? 0.7 : 1);
const awayDur = t => awaySec() * (S.tut || !opOf(t) ? 1 : 1 / techFactor(opOf(t)));   // v2.49：無人で出ている車（前のセーブ）も、ふつうの速さで帰る   // v2.23：運転手の力の分だけ早く帰る（v2.40：一覧の表示にも使う）
// 駐車場にいる（または出入り中の）トラック
const bayTruck = () => S.fleet.find(t => t.phase === 'here' || t.phase === 'leaving' || t.phase === 'returning');
const inBay = t => t.phase === 'here' || t.phase === 'leaving' || t.phase === 'returning';
const BAYS = () => (sk('yardPlus') ? 4 : 3);   // v1.26：ヤードに同時に入れるトラックの数（横に並ぶ）
const bayFull = () => S.fleet.filter(inBay).length >= BAYS();
// v2.23：品物ごとの売上（今月・先月・累計）。トラックに積んだ時・ホームセンターと博物館の売店で売れた時に数える
function revYear() {   // v2.23：今年の分を去年へ（1年あいたら去年は0）
  const r = S.rev || (S.rev = { cur: {}, prev: {}, total: {} }), y = Math.floor(S.month / 12);
  if (r.y === undefined) r.y = y;
  if (r.y !== y) { r.prev = r.y === y - 1 ? r.cur : {}; r.cur = {}; r.y = y; }
  return r;
}
function addRev(k, v) { const r = revYear(); r.cur[k] = (r.cur[k] || 0) + v; r.total[k] = (r.total[k] || 0) + v; }
function payTruck(t) {
  earn(t.value, BED + 0.5, YARD_R);        // 帰ってきたら売上
  if (staffN() === 0 && t.value > 0) S.soloTrips = (S.soloTrips || 0) + 1;   // v2.00：はじめの手順の間の出荷も数える   // v1.74：社長ひとりで回した出荷の回数
  if (S.loan > 0 && t.value > 0) {         // 融資の返済（売上の2割）
    const back = Math.min(S.loan, Math.ceil(t.value * 0.2));
    S.money -= back; S.loan -= back;
  }
  S.stats.ships++;
  t.load = 0; t.value = 0; t.cargo = [];
}
function truckShown(x) {   // v2.43：一覧に出す積んだ数と売値（行き先で荷をおろした後は0。お金は帰ってから入る）
  if (x.phase === 'returning' || x.phase === 'standby' || (x.phase === 'away' && x.t >= awayDur(x) / 2 + 0.8)) return { ld: 0, val: 0 };
  return { ld: x.load || 0, val: Math.round(x.value || 0) };
}
const FACE_PIX = ['..hhhh..', '.hhhhhh.', 'hhhhhhhh', '.ssssss.', '.sesses.', '.ssssss.', '..ssss..'];
function drawDriverFace(cv, kind) {   // v2.43：運転手の顔（ヘルメットと顔・目は2ドット。社長は赤いヘルメット。いない時はうすい影）
  const g = cv.getContext('2d'); g.clearRect(0, 0, 8, 8);
  const col = kind === 2 ? { h: '#d8402c', s: WORKER_COL.b, e: WORKER_COL.d } : kind === 1 ? { h: WORKER_COL.a, s: WORKER_COL.b, e: WORKER_COL.d } : { h: 'rgba(128,128,128,.28)', s: 'rgba(128,128,128,.18)', e: 'rgba(128,128,128,.18)' };
  FACE_PIX.forEach((row, y) => [...row].forEach((ch, x2) => { const c2 = ch === 'h' ? col.h : ch === 's' ? col.s : ch === 'e' ? col.e : null; if (c2) { g.fillStyle = c2; g.fillRect(x2, y + 1, 1, 1); } }));
}
function truckStatus(x) {   // v2.40：いまの様子（行き先は順番に。効き目は同じ）
  const T = tx(), ds = T.truckDest, d = ds[(x.dest || 0) % ds.length];
  if (x.phase === 'here') return x.load > 0 ? T.tsLoad : T.tsIdle;
  if (x.phase === 'leaving') return T.tsGo(d);
  if (x.phase === 'away') { const D = awayDur(x), m = D / 2; return x.t < m - 0.8 ? T.tsGo(d) : x.t < m + 0.8 ? T.tsUnload(d) : T.tsBack; }
  if (x.phase === 'returning') return T.tsBack;
  return T.tsStandby;
}
function updateTruck(dt) {
  for (const t of S.fleet) {
    const cap = truckCapOf(t);   // v2.40：車ごと
    if (t.phase === 'here') {
      if (t.load < cap && S.yard.length) {
        const drv0 = opOf(t); t.acc += dt * BAL.loadRate * (sk('yardPlus') ? 2 : 1) * (drv0 ? 1 + techFactor(drv0) : 1);   // v2.23：乗っている人の力の分だけ速く積む
        while (t.acc >= 1 && t.load < cap && S.yard.length) {
          const it = S.yard.pop();   // v1.08：トラックも山の新しい物（外側）から積む
          const v1 = itemVal(it) * (S.boost.priceT > 0 ? 2 : 1); t.value += v1; t.load++; t.acc--; addRev(hcKey(it), v1); (t.cargo || (t.cargo = [])).push(it);   // v2.39：積んだ物も覚える（売った時にヤードへ戻す）
          const sd = S.sold || (S.sold = {}); sd[it.k] = (sd[it.k] || 0) + 1; sd['@' + rootOf(it)] = 1;   // 売った物（売値アップ・カタログ用）
        }
        t.wait = 0;
      } else { t.acc = 0; t.wait = (t.wait || 0) + dt; }
      // 満杯で出発。積みかけでも、積む物が15秒来なければ、積んだ分で出発（売上が止まったままにならない）
      const drvComing = !opOf(t) && S.workers.some(o => o.target === t && o.state === 'toWork');   // v2.23：運転手が向かっている途中なら、自動でも5秒まで待つ
      t.drvWait = truckReady(t) && drvComing ? (t.drvWait || 0) + dt : 0;
      if (truckReady(t) && (opOf(t) || S.tut)) {   /* v2.49：トラックは運転手が乗るまで出発しない（前は研究「自動化」で無人でも出発し、人の50分の1の速さで、往復に数か月かかって詰んでいた） */ t.phase = 'leaving'; t.t = 0; t.wait = 0; t.drvWait = 0; sfx('truck', BED + 0.5, YARD_R, null, () => { const p = t.phase === 'leaving' ? ease(t.t / animSec()) : t.phase === 'returning' ? 1 - ease(t.t / animSec()) : t.phase === 'here' ? 0 : 1; return [BED + 0.5 + p * (COLS + 2 - BED), YARD_R]; }); S.destN = ((S.destN || 0) + 1) % 1000; t.dest = S.destN; }   // v2.40：行き先（順番に）   /* v2.54：社長が運転する時は一言 */   // v1.88：基本は満タンで出発   // v1.39：運転手がいないと出発しない
      continue;
    }
    if (t.phase === 'standby') { if (!bayFull()) { t.phase = 'returning'; t.t = 0; } continue; }   // 空きがあれば入る
    t.t += dt;
    if (t.phase === 'leaving' && t.t >= animSec()) { t.phase = 'away'; t.t = 0; }
    else if (t.phase === 'away' && t.t >= awayDur(t)) {   // v2.23：運転手の力の分だけ早く帰る   // 運転手がいない時（自動化）：とてもゆっくり
      t.t = 0;
      if (bayFull()) { payTruck(t); t.phase = 'standby'; } else { t.phase = 'returning'; t.t = 0; sfx('truckBack', BED + 0.5, YARD_R, null, () => { const p = t.phase === 'leaving' ? ease(t.t / animSec()) : t.phase === 'returning' ? 1 - ease(t.t / animSec()) : t.phase === 'here' ? 0 : 1; return [BED + 0.5 + p * (COLS + 2 - BED), YARD_R]; }); }
    } else if (t.phase === 'returning' && t.t >= animSec()) {
      if (t.load) payTruck(t);
      t.phase = 'here'; t.t = 0;
      /* v2.55：謎の±100は、事務所モードの社長が車で出かけて帰ってきた時（トラックでは出さない） */
    }
  }
}
// v1.88：出発できるトラック（満タン。積む物が truckWait 秒来なければ、積んだ分でも）。運転手はこの時だけ乗りに行く
// v2.23：運転手を呼ぶ度合い（0〜1）。満タン（または待ち切り）で1。10台分以上積めるトラックは、半分から少しずつ上がる
function truckWant(t) {
  if (!t || t.phase !== 'here' || !t.load) return 0;
  if (truckReady(t)) return 1;
  const cap = truckCapOf(t); if (cap < 10) return 0;
  const f = t.load / cap; return f < 0.5 ? 0 : (f - 0.5) / 0.5;
}
const truckCall = t => truckWant(t) > 0;
function truckReady(t) {
  if (!t || t.phase !== 'here' || !t.load) return false;
  return t.load >= truckCapOf(t) || (t.wait || 0) >= (S.tut ? 15 : BAL.truckWait);
}
function departNow() { let n = 0; for (const t of S.fleet) if (t.phase === 'here' && t.load > 0) { t.phase = 'leaving'; t.t = 0; t.wait = 0; t.drvWait = 0; sfx('truck', BED + 0.5, YARD_R, null, () => { const p = t.phase === 'leaving' ? ease(t.t / animSec()) : t.phase === 'returning' ? 1 - ease(t.t / animSec()) : t.phase === 'here' ? 0 : 1; return [BED + 0.5 + p * (COLS + 2 - BED), YARD_R]; }); S.destN = ((S.destN || 0) + 1) % 1000; t.dest = S.destN; n++; } return n; }   // v2.43：ヤードにいて積んでいる車が、一斉に出発

// ---- 研究（研究所で：機械・まとめて強化・スキル） ----
// 研究の中身：id は 'm:機械' / 'batch' / 'sk:スキル'
// 研究の費用：終えた研究の数だけ、すべての研究が少しずつ高くなる（×1.07 ずつ積み重なる）
const resMul = () => Math.pow(BAL.resGrow, S.resN || 0);
// v2.28：何段もある研究（掘削レベル・トラック増車・放置時間・金/ダイヤ・新技術・鉱脈・土地・コネ・油田探索）は数えない
//   それぞれ自分の値段がもう段ごとに上がるので、二重に上がって最後の研究が何兆にもなっていた
const resCounts = id => !id.startsWith('sk:') || (SKILLS[id.slice(3)] && SKILLS[id.slice(3)].max <= 3);
const resNOf = d => Object.entries(d.unlock || {}).filter(([k2, v]) => v && (RESEARCH_MACH[k2] || RESEARCH_TOOL[k2] || RESEARCH_FAC[k2] || k2 === 'batch')).length
  + Object.entries(d.skills || {}).reduce((a, [k2, v]) => a + (SKILLS[k2] && SKILLS[k2].max <= 3 ? +v || 0 : 0), 0);
function resDef(id) { const d = resDef0(id); d.cost = Math.round(d.cost * resMul() / 10) * 10; if (id !== 'sk:labRoom') d.months = Math.max(1, Math.round(d.months * BAL.resMonthMul)); d.months = d.months / MON_MUL; return d; }   /* v2.56：月が2倍なので、か月は半分（0.5か月刻み）。実際の時間は前と同じ */   // v2.37：研究の期間は1.5倍（研究室の増室はそのまま）
function resDef0(id) {
  if (id.startsWith('m:')) {
    if (!RESEARCH_MACH[id.slice(2)]) return { name: tx().mach[id.slice(2)], desc: '', cost: 0, months: 1, done: !!S.unlock[id.slice(2)] };   // v2.37：研究の無い機械（破砕機）も表に載るようになったので、落ちないように
    const m = id.slice(2), [c, mo] = RESEARCH_MACH[m];
    return { name: tx().mach[m], desc: tx().machRes, cost: Math.round(c * TUNE.resCost / 10) * 10, months: Math.max(1, Math.round(mo * TUNE.resTime)), done: !!S.unlock[m] };
  }
  if (id.startsWith('t:')) {
    if (!RESEARCH_TOOL[id.slice(2)]) return { name: tx()[id.slice(2)] || id.slice(2), desc: '', cost: 0, months: 1, done: !!S.unlock[id.slice(2)] };   // v2.37：研究の無い道具でも落ちない
    const t = id.slice(2), [c, mo] = RESEARCH_TOOL[t];
    return { name: tx()[t], desc: tx().toolRes, cost: Math.round(c * TUNE.resCost / 10) * 10, months: Math.max(1, Math.round(mo * TUNE.resTime)), done: !!S.unlock[t] };
  }
  if (id.startsWith('f:')) {
    const f = id.slice(2), [c, mo] = RESEARCH_FAC[f];
    return { name: tx().fac[f], desc: tx().facRes, cost: Math.round(c * TUNE.resCost / 10) * 10, months: Math.max(1, Math.round(mo * TUNE.resTime)), done: !!S.unlock[f] };
  }
  if (id === 'batch') {
    const [c, mo] = RESEARCH_BATCH;
    return { name: tx().batchName, desc: tx().batchDesc, cost: Math.round(c * TUNE.resCost / 10) * 10, months: Math.max(1, Math.round(mo * TUNE.resTime)), done: !!S.unlock.batch };
  }
  const sid = id.slice(3), lv = sk(sid), def = SKILLS[sid];
  return { name: tx().sk[sid][0], desc: tx().sk[sid][1], cost: skCost(sid, lv), months: skMonths(sid, lv), done: lv >= def.max, lv, max: def.max };
}
// 研究：研究室の数（最大4）まで並べて始められる。研究所にいる研究員の数だけ同時に進む（足りない分は止まる）
// 進む速さ＝研究員の技術（レベルが高いほど速い。Lv8なら約2.2倍＝本来の半分くらいの時間）
const labRooms = () => 1 + sk('labRoom');
const labStaff = () => S.workers.filter(w => w.target === S.lab && w.state === 'work').sort((a, b) => techFactor(b) - techFactor(a));
const labSeats = () => S.researches.length;   // 研究の数だけ席がある
function startResearch(id) {
  if (SKILLS[id]) id = 'sk:' + id;             // 古い呼び方にも対応
  if (!S.lab.built) { say(tx().needLab); return; }
  const d = resDef(id);
  if (d.done || !resAvail(id)) return;
  if (S.researches.length >= labRooms()) { say(tx().busy); return; }
  if (S.researches.some(r => r.id === id)) return;   // 同じ研究は1つずつ
  if (id === 'sk:drillAuto') { gainSkill('drillAuto'); say(tx().drillAutoDone, 4000, 'good'); addHist(tx().drillAutoDone); return; }   // v1.90：無料・すぐ終わる
  if (id === 'sk:digLv' && !permitOk()) { say(tx().permitMsg(permitNeed())); return; }   // 行政の許可がまだ
  if (S.money < d.cost) { say(tx().noMoney); return; }
  spend(d.cost, labC() + 0.5, YARD_R);
  S.researches.push({ id, t: 0, total: d.months * TUNE.month }); sfx('research');
}
function gainSkill(id) {
  S.skills[id] = sk(id) + 1;
  if (id === 'slot2') { try { localStorage.setItem(SLOTS_KEY, '1'); } catch (e) { } }   // v2.60：このブラウザで、ずっと
  // v1.01：倍速を手に入れても、今の速さは変えない（▶ を押すと速くなる）
  if (id === 'truck2') S.fleet.push(newTruck('standby'));
  if (id === 'autoConv') S.opts.autoConv = true;
  if (id === 'land') { const goL = (sk('land') % 2 === 1 && S.landL > 0) || S.landR >= COLS - 1; if (goL) S.landL = Math.max(0, S.landL - 1); else S.landR = Math.min(COLS - 1, S.landR + 1);   /* v2.58：1列ずつ（左→右→左…）。キノメノ78 */ digCache.ver = -1; pathCache.ver = -1; S.digVer++; addHist(tx().landBought); }
}
// 油田探索：今いちばん深い所から下（段ごとに深く）を調べて、油田の湧き口になるマスに印
function oilSurvey() {
  S.oilMarks = S.oilMarks || {};
  const from = S.deepest + 1, to = S.deepest + 40 + 30 * sk('oilScan');
  let n = 0;
  for (let r = from; r <= to; r++) { const a = row(r); for (let c = 0; c < COLS; c++) if (a[c] && a[c].pocket === 'oil' && !S.oilMarks[key(c, r)]) { S.oilMarks[key(c, r)] = 1; n++; } }
  say(tx().oilScan(n), 6000, n ? 'good' : 'normal'); addHist(tx().oilScan(n));
}
// ---- 最後の目標：社員旅行 ----
// v1.07：15種類（多段の加工の最後の段も）。並びは事務所の倉庫の表の順
const TRIP_NEED = { ironPlate: 4000, copperPlate: 4000, steelPart: 3000, engine: 1000, wireMesh: 3000, cable: 3000, switchboard: 800,
  glass: 3000, luxGlass: 2000, lens: 1000, telescope: 300, goldleaf: 1000, goldTile: 1000, concrete: 5000, fuel: 4000 };   // 宇宙に行くのに要る材料（数は仮）
const TRIP_SK = ['warehouse', 'trip', 'build', 'depart'];
function cappedAllDone() {   // 上限のある研究が全部そろったか
  for (const t of Object.keys(RESEARCH_TOOL)) if (!S.unlock[t]) return false;
  for (const m of Object.keys(RESEARCH_MACH)) if (!S.unlock[m]) return false;
  for (const f of Object.keys(RESEARCH_FAC)) if (!S.unlock[f]) return false;
  if (!S.unlock.batch) return false;
  for (const [k, d] of Object.entries(SKILLS)) { if (k.startsWith('song_')) continue; if (TRIP_SK.includes(k) || ['beltMax', 'dragPlus', 'digLv', 'truck2', 'conne'].includes(k) || !(d.max < 99)) continue; if (k === 'slot2') continue; if (sk(k) < d.max) return false; }   /* v2.85：セーブスロットは、このブラウザで解放済みなら研究に出ないので、済み扱い（前はロケットの研究が出なかった） */
  return true;
}
const tripNeedLeft = k => (S.trip && TRIP_NEED[k] ? Math.max(0, TRIP_NEED[k] - (S.trip.got[k] || 0)) : 0);
const tripFull = () => !!S.trip && Object.keys(TRIP_NEED).every(k => tripNeedLeft(k) === 0);
const tripCollecting = () => sk('trip') > 0 && !tripFull();
function tripAdd(k, n) { if (tripNeedLeft(k) <= 0) return false; S.trip.got[k] = Math.min(TRIP_NEED[k], (S.trip.got[k] || 0) + n); if (tripFull()) { say(tx().tripReady, 6000, 'good'); addHist(tx().tripReady); } return true; }
// 社長のフォークリフト：材料がそろうまで、社長が自分でヤードから横取りして事務所倉庫へ運ぶ（トラックより先に取る）
function updateBossFork(dt) {
  const b = bossOf(); if (!b) return;
  if (!tripCollecting() || tripGather) {
    if (S.bossFork) { if (b.target === S.bossFork) { b.target = null; b.state = 'idle'; b.lastLook = -9; } S.bossFork = null; }
    return;
  }
  let f = S.bossFork;
  if (!f) f = S.bossFork = { type: 'fork', boss: true, x: OFFICE_C + 1, load: [], state: 'toYard', face: 1, lv: 0, tc: null };
  f.lv = Math.max(f.lv, ...S.forks.map(o => o.lv || 0)); f.op = b.id;   // 会社でいちばんいいフォークリフトと同じ
  const cap = lvVal('fork', f.lv), sp = forkSpeed(f.lv) * TUNE.fork;
  const goTo = x => { const d = x - f.x; f.moving = Math.abs(d) > 0.01; if (f.moving) f.face = Math.sign(d); if (Math.abs(d) <= sp * dt) { f.x = x; return true; } f.x += Math.sign(d) * sp * dt; return false; };
  if (YARD_C < 0) { goTo(OFFICE_C + 1); return; }
  if (f.state === 'toYard') { if (goTo(YARD_C + 0.5)) { f.state = 'load'; f.waitT = 0; } }
  else if (f.state === 'load') {   // 足りない材料だけを横取り
    for (let i = S.yard.length - 1; i >= 0 && f.load.length < cap; i--) {
      const it = S.yard[i], k = it.k === 'bag' || it.k === 'crate' ? it.of : it.k, n = it.k === 'bag' ? 5 : it.k === 'crate' ? 25 : 1;
      if (tripNeedLeft(k) - f.load.filter(x => x.k === k).length >= n) { for (let j = 0; j < n; j++) f.load.push({ k }); S.yard.splice(i, 1); }
    }
    f.waitT = (f.waitT || 0) + dt;
    if (f.load.length >= cap || (f.load.length && f.waitT > 2)) f.state = 'toOffice';
  }
  else if (f.state === 'toOffice') { if (goTo(OFFICE_C + 1)) { for (const it of f.load) tripAdd(it.k, 1); f.load = []; f.state = 'toYard'; } }
}
// 出発：作業員を全員事務所に呼び戻す（歩いて戻る。その間もゲームは進む）→ そろったら「出発しますか？」→ 発進 → 宇宙
let tripGather = false, tripAsked = false, tripMsgT = 0, launchT = 0, tripTestOn = false;
function tripStart() {
  if (tripGather || launchT) return;
  tripGather = true; tripAsked = false; tripMsgT = 0; closePanels(); closePop();
  for (const w of S.workers) if (w.state !== 'rest' && w.state !== 'off' && w.state !== 'toRest') goRest(w);
  tripDogStart(); ascT = null; boostDone = false;
  if (window.SND) SND.endLoad();   // v3.19：エンディングの曲（歌入りの4%）を、今のうちに読んでおく
  updateUI();
}
function tripTick() {   // 画面の更新ごと（実時間）
  if (!tripGather || launchT) return;
  const T = tx(), n = S.workers.filter(w => w.state === 'rest' || w.state === 'off').length, m = S.workers.length;
  if (!tripAsked && performance.now() - tripMsgT > 900) { tripMsgT = performance.now(); say(`${T.tripCall}\n${T.tripCount(n, m)}`, 1500, 'normal'); }
  if (n >= m && !tripAsked) {
    tripAsked = true;
    askConfirm(T.tripQ, () => {   // 29：開いている画面は全部閉じ、倍率・倍速を戻して、事務所に画面を合わせる
      closePanels(); closePop(); openCat = null; renderSub(); speedIdx = 0; cam.z = START_ZOOM; jumpTo({ c: OFFICE_C + 0.5, r: YARD_R - 1 }, true); updateUI();
      say(T.tripGo, 4000, 'normal');
      if (followObj === dog) followObj = null;
      if (tripDog) tripDog.ph = 'wait';   // v3.19：犬がまだ出ていく途中なら、もう画面の外で待っている事に
      if (window.SND) { SND.endMode(true); [0, 500, 1000].forEach(ms => setTimeout(() => SND.se('rBeep'), ms)); }   /* v3.19：音を全部止めて、秒読み（ぴっ・ぴっ・ぴっ → ぴーっ） */
      setTimeout(() => { launchT = performance.now(); if (window.SND) { SND.se('rGo'); SND.se('rIgnite'); } }, 1500); },
      () => { tripGather = false; tripTestOn = false; tripDogBack(); for (const w of S.workers) if (w.state === 'rest') w.lastLook = -9; say(''); });   // やめる：みんな持ち場へ戻る（犬も戻ってくる）
  }
}
function tripEnd() {   // 宇宙から戻る：何事もなかったように続く
  if (endRoll) { endRoll.done = true; endRoll.el.remove(); endRoll = null; }   // v3.19：エンディングの画面を片づける
  tripDog = null; ascT = null; boostDone = false; dog.on = 'ground'; dog.hop = null; dog.goal = null; dog.fork = null; dog.x = OFFICE_C - 0.9; dog.dir = -1; dog.mode = 'sit'; dog.t = 0; dog.dur = 4;   // 犬も一緒に戻ってくる
  if (window.SND) SND.endMode(false);   // ふだんの音に戻す
  launchT = 0; jumpTo({ c: OFFICE_C + 0.5, r: YARD_R - 1 }, true);   // 画面は事務所に戻す（発射の間は空の上まで行っていた）
  $('space').hidden = true; launchT = 0; tripGather = false; rocketSmoke = []; smokeT = 0;
  if (tripTestOn) tripTestOn = false; else { S.tripN = (S.tripN || 0) + 1; addHist(tx().tripHist(S.tripN)); }   // テストは数えない
  for (const w of S.workers) if (w.state === 'rest') w.lastLook = -9;
  updateUI();
}
// 宇宙の絵（動かない絵。光らせない）
function showSpace() {
  const T = tx(); let box = $('space');
  if (!box) {
    box = document.createElement('div'); box.id = 'space'; box.className = 'modal space';
    box.innerHTML = '<div class="spbox"><canvas id="spaceCv"></canvas><h2 id="spaceT"></h2><p id="spaceSub"></p><div class="btns"><button id="spaceOk" class="active">OK</button></div></div>';
    document.body.append(box);
    $('spaceOk').addEventListener('click', () => { const b2 = $('spaceOk'); if (b2.disabled) return; b2.disabled = true; box.style.opacity = '0'; setTimeout(() => { b2.disabled = false; tripEnd(); }, 1000); });   // OK：ゆっくり消えてから戻る
  }
  $('spaceT').textContent = 'Thank you for playing!'; $('spaceSub').textContent = T.spaceSub((S.tripN || 0) + 1);
  box.hidden = false; box.style.opacity = '0'; void box.offsetWidth; box.style.opacity = '1';   // ゆっくり出てくる
  const c = $('spaceCv'), W = Math.min(window.innerWidth - 40, 420), H = Math.round(W * 0.62), dpr = window.devicePixelRatio || 1;
  c.width = W * dpr; c.height = H * dpr; c.style.width = W + 'px'; c.style.height = H + 'px';
  const g = c.getContext('2d');
  const paint = () => {
    if (box.hidden) return;
    const t = performance.now() / 1000, fy = Math.sin(t * 0.9) * H * 0.035, tilt = Math.sin(t * 0.55) * 0.04;   // ふわふわ上下・少し傾く
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b1030'); bg.addColorStop(1, '#1d2b5c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const rnd = seeded(777); g.fillStyle = '#e8ecff'; for (let i = 0; i < 90; i++) { const sz = rnd() < 0.15 ? 2 : 1; g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H), sz, sz); }   // 星（動かない）
    g.fillStyle = '#3a78c8'; g.beginPath(); g.arc(W * 0.86, H * 1.05, H * 0.42, 0, Math.PI * 2); g.fill();   // 地球
    g.fillStyle = '#5aa36a'; g.beginPath(); g.arc(W * 0.8, H * 0.86, H * 0.1, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(W * 0.93, H * 0.8, H * 0.07, 0, Math.PI * 2); g.fill();
    const bw = W * 0.2, bh = H * 0.42, bx = W * 0.32, by = H * 0.34 + fy;   // 事務所ロケット
    g.save(); g.translate(bx + bw / 2, by + bh / 2); g.rotate(tilt); g.translate(-(bx + bw / 2), -(by + bh / 2));
    g.fillStyle = '#e8e2d8'; g.fillRect(bx, by, bw, bh);
    g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(bx - 3, by); g.lineTo(bx + bw / 2, by - bh * 0.45); g.lineTo(bx + bw + 3, by); g.closePath(); g.fill();   // ▲
    g.beginPath(); g.moveTo(bx, by + bh * 0.55); g.lineTo(bx - bw * 0.45, by + bh); g.lineTo(bx, by + bh); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(bx + bw, by + bh * 0.55); g.lineTo(bx + bw + bw * 0.45, by + bh); g.lineTo(bx + bw, by + bh); g.closePath(); g.fill();   // 羽
    const fl = bh * (0.28 + 0.05 * Math.sin(t * 3));   // 火（長さがゆっくり変わるだけ）
    g.fillStyle = '#f0a040'; g.beginPath(); g.moveTo(bx + bw * 0.2, by + bh); g.lineTo(bx + bw / 2, by + bh + fl); g.lineTo(bx + bw * 0.8, by + bh); g.closePath(); g.fill();
    const ws = Math.min(9, S.workers.length), cols = 3;
    for (let i = 0; i < ws; i++) { const wx = bx + 4 + (i % cols) * (bw - 8) / cols, wy = by + 8 + Math.floor(i / cols) * 18; g.fillStyle = '#9fd0f0'; g.fillRect(wx, wy, (bw - 8) / cols - 3, 14); g.drawImage(WORKER_FR[1], 3, 0, 2, 3, wx + 2, wy + 2, 6, 9); }   // 窓からのぞく作業員
    g.drawImage(BOSS_FR[1], bx + bw / 2 - 8, by - bh * 0.45 - 16, 16, 16);   // てっぺんに社長
    g.restore();
    requestAnimationFrame(paint);
  };
  paint();
}
// ---- v3.19 エンディング（キノメノ「エンディング」・作業フォルダの エンディングの流れ（案）.txt）----
// 上がって地面が見えなくなったら、ゲーム画面の上に一枚かぶせる：空を上がっていく所 → 歌入りの4% → 16秒で見送り → 18秒からスタッフロール → 宇宙の絵
// 光らせない：空はゆっくり暗くなるだけ。手前の雲は半分すけて、画面の大部分を一度に覆わない（間隔もばらばら）。星はまたたかない
// v3.19：エンディングの文（〇〇＝まだ決めていない所。キノメノ「思いつかないものは〇〇で行を稼いでもいい」）
const END_TXT = {
  kanji: {
    title: 'ほりほり工場', rec: 'この会社の記録', since: '創業から', ym: (y, m) => `${y}年${m}か月`, co: '会社レベル', deep: 'いちばん深い所', deepV: n => `地下 ${n}マス`,
    sale: '売上の合計', ships: 'トラックの出荷', times: n => `${n}回`, staff: '社員', people: n => `${n}人`, trip: '社員旅行', nth: n => `${n}回目`,
    cast: '登場人物', things: '集めた物', music: '音楽', composer: '曲', yurika: '志村ユリカ', vocal: '歌', tbd: '〇〇', se: '効果音', seBy: '効果音',
    staffH: '制作', prog: 'プログラム', art: '絵', text: '文', test: 'テストプレイ', beta: 'βテストに参加してくれた皆さん', help: '協力', thanks: 'スペシャルサンクス', you: '遊んでくれた、あなた',
    made: '企画・制作', kinomeno: 'キノメノ', skip: 'とばす', safe: 'ギリギリセーフ！',
    cd: { 'p:boss': 'この会社の創業者。スコップ一本から始めた。', 'p:worker': '掘って、運んで、休んで、また掘る。', 'p:sec': '社長の予定と、会社の全部を知っている。', 'p:hr': '人を雇う係。', 'p:tech': '機械の強化を任されている。', 'p:sales': '値段を決める係。', 'p:consult': 'ときどき来て、いいことを言って帰る。', 'p:guest': '工場を見に来てくれた人たち。', 'p:bather': '温泉が目当て。', 'a:dog': 'いつのまにか住みついた。ギリギリセーフ。', 'b:statue': '社長が建てたいと言い出した。', 'v:fork': '置き場とトラックの間を行ったり来たり。', 'v:bossFork': '社長専用。乗り心地はふつう。', 'v:truck': '製品を売りに行く。', 'v:bus': '教習所のバス。', 'v:sedan': '社長の黒い車。', 'v:kei': '社長の軽トラ。', 'v:guestCar': 'お客さんが乗ってきた車。', 'x:birds': '空を横切っていく。', 'x:plane': 'ずっと高い所を飛んでいる。', 'x:stake': 'ここまでが、うちの土地。', 'w:hot': '掘ったら湧いた。', 'w:oil': '掘ったら出た。', 'b:office': 'すべては、ここから。', lab: '研究は、ここで。', 'x:rocket': '事務所。今は宇宙。' },
  },
  hira: {
    title: 'ほりほり こうじょう', rec: 'この かいしゃの きろく', since: 'そうぎょう してから', ym: (y, m) => `${y}ねん ${m}かげつ`, co: 'かいしゃ レベル', deep: 'いちばん ふかい ところ', deepV: n => `ちか ${n}マス`,
    sale: 'うりあげの ごうけい', ships: 'トラックの しゅっか', times: n => `${n}かい`, staff: 'しゃいん', people: n => `${n}にん`, trip: 'しゃいん りょこう', nth: n => `${n}かいめ`,
    cast: 'とうじょう じんぶつ', things: 'あつめた もの', music: 'おんがく', composer: 'きょく', yurika: 'しむら ゆりか', vocal: 'うた', tbd: '〇〇', se: 'こうかおん', seBy: 'こうかおん',
    staffH: 'せいさく', prog: 'プログラム', art: 'え', text: 'ぶん', test: 'テストプレイ', beta: 'βテストに さんか してくれた みなさん', help: 'きょうりょく', thanks: 'スペシャルサンクス', you: 'あそんでくれた、あなた',
    made: 'きかく・せいさく', kinomeno: 'キノメノ', skip: 'とばす', safe: 'ギリギリセーフ！',
    cd: { 'p:boss': 'この かいしゃを つくった ひと。スコップ 1ぽんから はじめた。', 'p:worker': 'ほって、はこんで、やすんで、また ほる。', 'p:sec': 'しゃちょうの よていと、かいしゃの ぜんぶを しっている。', 'p:hr': 'ひとを やとう かかり。', 'p:tech': 'きかいを つよくする かかり。', 'p:sales': 'ねだんを きめる かかり。', 'p:consult': 'ときどき きて、いいことを いって かえる。', 'p:guest': 'こうじょうを みに きてくれた ひとたち。', 'p:bather': 'おんせんが おめあて。', 'a:dog': 'いつのまにか すみついた。ギリギリセーフ。', 'b:statue': 'しゃちょうが たてたいと いいだした。', 'v:fork': 'おきばと トラックの あいだを いったり きたり。', 'v:bossFork': 'しゃちょう せんよう。のりごこちは ふつう。', 'v:truck': 'せいひんを うりに いく。', 'v:bus': 'きょうしゅうじょの バス。', 'v:sedan': 'しゃちょうの くろい くるま。', 'v:kei': 'しゃちょうの けいトラ。', 'v:guestCar': 'おきゃくさんが のってきた くるま。', 'x:birds': 'そらを よこぎって いく。', 'x:plane': 'ずっと たかい ところを とんでいる。', 'x:stake': 'ここまでが、うちの とち。', 'w:hot': 'ほったら わいた。', 'w:oil': 'ほったら でた。', 'b:office': 'すべては、ここから。', lab: 'けんきゅうは、ここで。', 'x:rocket': 'じむしょ。いまは うちゅう。' },
  },
  en: {
    title: 'Dig Factory Tycoon', rec: 'Company record', since: 'In business for', ym: (y, m) => `${y} yr ${m} mo`, co: 'Company level', deep: 'Deepest point', deepV: n => `${n} cells down`,
    sale: 'Total sales', ships: 'Truck shipments', times: n => `${n}`, staff: 'Staff', people: n => `${n}`, trip: 'Company trip', nth: n => `#${n}`,
    cast: 'Cast', things: 'Collected', music: 'Music', composer: 'Music', yurika: 'Yurika Shimura', vocal: 'Vocals', tbd: '〇〇', se: 'Sound effects', seBy: 'Sound effects',
    staffH: 'Production', prog: 'Programming', art: 'Art', text: 'Text', test: 'Playtesting', beta: 'Everyone who joined the beta test', help: 'Support', thanks: 'Special thanks', you: 'You, for playing',
    made: 'Created by', kinomeno: 'Kinomeno', skip: 'Skip', safe: 'Just in time!',
    cd: { 'p:boss': 'Founder of this company. Started with one shovel.', 'p:worker': 'Dig, carry, rest, dig again.', 'p:sec': 'Knows the boss\'s schedule, and everything else.', 'p:hr': 'In charge of hiring.', 'p:tech': 'In charge of machine upgrades.', 'p:sales': 'In charge of prices.', 'p:consult': 'Drops by, says something wise, leaves.', 'p:guest': 'People who came to see the factory.', 'p:bather': 'Here for the hot spring.', 'a:dog': 'Moved in at some point. Just in time.', 'b:statue': 'The boss insisted on it.', 'v:fork': 'Back and forth between the yard and the trucks.', 'v:bossFork': 'The boss\'s own. The ride is so-so.', 'v:truck': 'Takes the products to market.', 'v:bus': 'The driving school bus.', 'v:sedan': 'The boss\'s black car.', 'v:kei': 'The boss\'s little truck.', 'v:guestCar': 'The cars visitors came in.', 'x:birds': 'Crossing the sky.', 'x:plane': 'Flying very high up.', 'x:stake': 'Our land ends here.', 'w:hot': 'We dug, and it came up.', 'w:oil': 'We dug, and it came out.', 'b:office': 'Where it all began.', lab: 'Where research happens.', 'x:rocket': 'The office. Now in space.' },
  },
};
const END_SKY = [[0, '#6fa9d6'], [16, '#4f86c6'], [40, '#2c5592'], [70, '#17295a'], [110, '#0b1230'], [150, '#05071a']];
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
function endSky(s) {   // その秒の空の色 [r, g, b]
  const A = END_SKY; if (s <= A[0][0]) return hexRgb(A[0][1]);
  for (let i = 1; i < A.length; i++) if (s <= A[i][0]) { const k = (s - A[i - 1][0]) / (A[i][0] - A[i - 1][0]), a = hexRgb(A[i - 1][1]), b = hexRgb(A[i][1]); return a.map((v, j) => Math.round(v + (b[j] - v) * k)); }
  return hexRgb(A[A.length - 1][1]);
}
const rgbS = c => `rgb(${c[0]},${c[1]},${c[2]})`;
// 犬が乗る、事務所ロケットの左の「窓のふち」と犬（ロケットと一緒に動く。x0＝事務所の左のかべ・base＝事務所の床）
function drawRideDog(x0, base, cell, t, dogOn) {
  ctx.fillStyle = '#8a8f98'; ctx.fillRect(x0 - cell * 0.34, base - cell * 0.45, cell * 0.38, Math.max(2, cell * 0.06));   // ふち
  if (!dogOn) return;
  const u = cell * 0.045, A = DOG_PIX.tail, img = dogFrame('tail', Math.floor(t / DOG_M.tail.fr) % A.length);
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(x0 - cell * 0.16), Math.round(base - cell * 0.45 - 9 * u)); ctx.drawImage(img, -5.5 * u, -u, img.width * u, img.height * u); ctx.restore();
}
function endStart() {
  if (endRoll) return;
  const now = performance.now(), e = (now - launchT) / 1000, P = launchPose(e), lift = P.lift, cell = cp;
  const tilt0 = Math.min(0.14, Math.max(0, lift - 1) * 0.012), sxR = Math.max(0, lift - 1) * 0.08;
  const SW = Math.ceil(cell * 3), SH = Math.ceil(cell * 14), spr = document.createElement('canvas'); spr.width = SW; spr.height = SH;   // 事務所ロケットの絵（今の形のまま）
  { const saved = [ctx, cp]; ctx = spr.getContext('2d'); try { ctx.translate(-(OFFICE_C - 0.5) * cell, SH - cell * 1.2 - (YARD_R + 1) * cell); drawOffice0(); } catch (er) { /* 描けなくても続ける */ } finally { [ctx, cp] = saved; } }
  const el = document.createElement('div'); el.id = 'endRoll';
  el.innerHTML = '<canvas></canvas><div class="endCred"></div><button class="endSkip" hidden></button>';
  document.body.append(el);
  const cv2 = el.firstChild, dpr = Math.min(2, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight;
  cv2.width = Math.round(W * dpr); cv2.height = Math.round(H * dpr);
  const R = endRoll = { el, cv: cv2, g: cv2.getContext('2d'), dpr, W, H, t0: now, last: now, cell, spr, SW, SH,
    rx: offX + (OFFICE_C + 1 + P.sx + sxR - cam.x) * cell, ry: (YARD_R + 1 - lift - cam.y) * cell, tilt0,
    gY0: (SKY - cam.y) * cell, gv: Math.max(1, 0.12 + 0.64 * (e - (ascT || e))) * cell,   // 地面の近くの空（下の明るい所）と、その時の上がる速さ
    songAt: null, clouds: [], nextB: 0, nextF: 0.6, stars: [], cover: false, fin: false, done: false };
  const rnd = seeded(4040); for (let i = 0; i < 150; i++) R.stars.push([rnd() * W, rnd() * H, rnd() < 0.15 ? 2 : 1, 0.4 + rnd() * 0.6]);
  endCredits(R);
  const sk2 = el.querySelector('.endSkip'); sk2.textContent = END_TXT[lang].skip;
  if (S.tripN || tripTestOn) { sk2.hidden = false; sk2.addEventListener('click', () => endFinish()); }   // 2回目からは「とばす」
  requestAnimationFrame(endFrame);
}
function endFinish() {   // 宇宙の絵へ（エンディングの画面は、その後ろに残す）
  const R = endRoll; if (!R || R.fin) return;
  R.fin = true; R.el.querySelector('.endSkip').hidden = true;
  if (window.SND) { SND.endFade(2.5); SND.roar(0, 0); }
  showSpace();
}
const END_CAST = ['p:boss', 'p:worker', 'p:sec', 'p:hr', 'p:tech', 'p:sales', 'p:consult', 'p:guest', 'p:bather', 'a:dog', 'b:statue', 'v:fork', 'v:bossFork', 'v:truck', 'v:bus', 'v:sedan', 'v:kei', 'v:guestCar', 'x:birds', 'x:plane', 'x:stake', 'w:hot', 'w:oil', 'b:office', 'lab', 'x:rocket'];
function endCredits(R) {
  const E = END_TXT[lang], T = tx(), box = R.el.querySelector('.endCred'), add = (tag, cls, html) => { const d = document.createElement(tag); if (cls) d.className = cls; if (html !== undefined) d.textContent = html; box.append(d); return d; };
  const row = (k, v) => { const d = add('div', 'row'); const a = document.createElement('span'); a.className = 'k'; a.textContent = k; const b = document.createElement('span'); b.className = 'v'; b.textContent = v; d.append(a, b); };
  const pic = (id, px) => { const c2 = document.createElement('canvas'); c2.width = c2.height = 48; c2.style.width = c2.style.height = px + 'px'; try { c2.getContext('2d').drawImage(colPic(id), 0, 0); } catch (er) { /* 絵が無い時は空 */ } return c2; };
  add('h1', '', E.title);
  add('h3', '', E.rec);
  const mo = Math.floor(S.time / TUNE.month);
  row(E.since, E.ym(Math.floor(mo / 12), mo % 12)); row(E.co, 'Lv' + S.office.lv); row(E.deep, E.deepV(Math.max(0, Math.floor(S.deepest - SKY))));
  row(E.sale, fmt(Math.round(S.stats.saleTotal || 0))); row(E.ships, E.times(S.stats.ships || 0)); row(E.staff, E.people(staffN())); row(E.trip, E.nth((S.tripN || 0) + 1));
  add('h3', '', E.cast);
  const has = id => id === 'p:guest' ? colIds().some(x => (x === 'p:guest' || x.startsWith('p:guest_')) && colHave(x)) : id === 'v:guestCar' ? colIds().some(x => (x === 'v:guestCar' || x.startsWith('v:guestCar_')) && colHave(x)) : id === 'a:dog' || colHave(id);   // 犬はいつもいる
  for (const id of END_CAST) {
    if (!has(id)) continue;
    const d = add('div', 'endCast'), tx2 = document.createElement('div'), b = document.createElement('b'), sp = document.createElement('span');
    b.textContent = id === 'p:guest' ? T.col['p:guest'] : id === 'v:guestCar' ? T.col['v:guestCar'] : colName(id); sp.textContent = E.cd[id] || '';
    tx2.append(b, sp); d.append(pic(id === 'p:guest' ? 'p:guest_1' : id === 'v:guestCar' ? 'v:guestCar_0' : id, 64), tx2);
  }
  const rest = colIds().filter(id => colHave(id) && !END_CAST.includes(id) && !id.startsWith('p:guest') && !id.startsWith('v:guestCar'));
  if (rest.length) {
    add('h3', '', E.things);
    const grid = add('div', 'endGrid');
    for (const id of rest) { const c = document.createElement('div'); const nm = document.createElement('span'); nm.textContent = colName(id); c.append(pic(id, 48), nm); grid.append(c); }
  }
  add('h3', '', E.music);
  const sk = lang === 'en' ? 'en' : lang === 'hira' ? 'hira' : 'ja';
  for (const so of (window.SND ? SND.SONGS : [])) add('div', 'song', so[sk]);
  row(E.composer, E.yurika); row(E.vocal, E.tbd);
  add('h3', '', E.se); row(E.seBy, E.tbd);
  add('h3', '', E.staffH);
  row(E.prog, E.tbd); row(E.art, E.tbd); row(E.text, E.tbd); row(E.test, E.tbd);
  add('div', 'line', E.beta);
  add('h3', '', E.help); add('div', 'line', E.tbd); add('div', 'line', E.tbd); add('div', 'line', E.tbd);
  add('h3', '', E.thanks); add('div', 'line', E.you);
  const last = add('div', 'endLast'); const a = document.createElement('span'); a.textContent = E.made; const b = document.createElement('b'); b.textContent = E.kinomeno; last.append(a, b);
  R.cred = box; R.lastEl = last;
}
function endCloud(front, W, H) {   // 雲：いくつかの丸を合わせた形（1回で塗る＝重なっても濃くならない）
  const w = (front ? 0.22 + Math.random() * 0.16 : 0.1 + Math.random() * 0.14) * W, h = w * (0.34 + Math.random() * 0.12), n = 5 + Math.floor(Math.random() * 3), b = [];
  for (let i = 0; i < n; i++) { const k = i / (n - 1); b.push([(k - 0.5) * w * 0.78, (Math.random() - 0.5) * h * 0.3 - Math.sin(Math.PI * k) * h * 0.25, h * (0.32 + Math.sin(Math.PI * k) * 0.28)]); }
  return { front, x: -0.1 * W + Math.random() * 1.2 * W, y: -h, h, b, v: (front ? 1.1 + Math.random() * 0.5 : 0.32 + Math.random() * 0.28) * H, a: front ? 0.42 : 0.32, said: false };
}
function endFrame() {
  const R = endRoll; if (!R || R.done) return;
  const now = performance.now(), oT = (now - R.t0) / 1000, dt = Math.min(0.1, (now - R.last) / 1000); R.last = now;
  const snd = !!(window.SND && SND.on());
  // 曲：上がるのが落ち着いて（2秒）から鳴らす。読めていなければ、読み終わるまで（12秒まで）待つ
  if (R.songAt === null && oT >= 2) {
    const p = snd ? SND.endPos() : null;
    if (!snd) R.songAt = oT;
    else if (p !== null) R.songAt = oT - p;
    else if (oT > 12) { R.songAt = oT; SND.endGiveUp(); }
    else SND.endPlay();
  }
  let s = null; if (R.songAt !== null) { const p = snd ? SND.endPos() : null; s = p !== null ? p : oT - R.songAt; }
  const sc = s === null ? 0 : s, dur = snd ? SND.endDur() : 183.9;
  if (snd && !R.fin) SND.roar(oT < 2 ? 1 - 0.55 * oT / 2 : Math.max(0, 0.45 * (1 - sc / 14)), 0.6 * Math.max(0, 1 - sc / 40));   // ごおおは小さく、風もだんだん止む
  const g = R.g, W = R.W, H = R.H, cell = R.cell;
  g.setTransform(R.dpr, 0, 0, R.dpr, 0, 0);
  // 空：上ほど少し先の色（暗い）。はじめはゲーム画面の空の色から、ゆっくり
  const kk = Math.min(1, oT / 6), top = endSky(sc + 12 * kk), low = endSky(sc);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, rgbS(top)); bg.addColorStop(1, rgbS(low)); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const dark = Math.min(1, Math.max(0, (sc - 10) / 90));
  // 星（またたかない。ゆっくり下へ流れる＝上がっている）
  const sa = Math.min(1, Math.max(0, (sc - 30) / 70));
  if (sa > 0) { g.fillStyle = '#e8ecff'; for (const st of R.stars) { st[1] += 5 * dt; if (st[1] > H) st[1] -= H; g.globalAlpha = sa * st[3]; g.fillRect(Math.round(st[0]), Math.round(st[1]), st[2], st[2]); } g.globalAlpha = 1; }
  // 地面の近くの明るい空（はじめの2秒くらいで下へ消える）
  const gy = R.gY0 + R.gv * oT;
  if (gy - 6 * cell < H) { const lg = g.createLinearGradient(0, gy - 6 * cell, 0, gy); lg.addColorStop(0, 'rgba(185,215,236,0)'); lg.addColorStop(1, 'rgba(185,215,236,1)'); g.fillStyle = lg; g.fillRect(0, gy - 6 * cell, W, Math.min(H, 6 * cell)); }
  // 雲を足す（暗くなるほど少なく。手前の雲は1つずつ）
  const dens = Math.max(0, 1 - sc / 55);
  if (dens > 0 && oT >= R.nextB) { R.clouds.push(endCloud(false, W, H)); R.nextB = oT + (0.35 + Math.random() * 0.7) / Math.max(0.15, dens); }
  if (dens > 0.05 && oT >= R.nextF && !R.clouds.some(c => c.front)) { R.clouds.push(endCloud(true, W, H)); R.nextF = oT + (1.6 + Math.random() * 2.6) / Math.max(0.2, dens); }
  const drawClouds = front => { for (const c of R.clouds) { if (c.front !== front) continue; g.fillStyle = `rgba(255,255,255,${(c.a * (1 - 0.75 * dark)).toFixed(3)})`; g.beginPath(); for (const [bx, by, br] of c.b) { g.moveTo(c.x + bx + br, c.y + by); g.arc(c.x + bx, c.y + by, br, 0, Math.PI * 2); } g.fill(); } };
  for (const c of R.clouds) c.y += c.v * dt;
  R.clouds = R.clouds.filter(c => c.y - c.h < H + 10);
  drawClouds(false);
  // 事務所ロケット：画面の真ん中へ寄って、ゆっくり上下。曲の0〜16秒で上へ行き、16秒ちょうどで火の先まで見えなくなる
  const ease2 = x => x * x * (3 - 2 * x), km = ease2(Math.min(1, oT / 3));
  const fl = cell * (0.9 + 0.2 * Math.sin(oT * 4)), flMax = cell * 1.1;
  const yC = H * 0.55, bob = Math.sin(oT * 1.6) * cell * 0.12;
  let ry = R.ry + (yC - R.ry) * ease2(Math.min(1, oT / 2)) + bob * km;
  if (s !== null && s > 0) ry -= (yC + flMax + cell * 0.4) * Math.pow(Math.min(1, s / 16), 2);
  const rx = R.rx + (W / 2 - R.rx) * km, tilt = R.tilt0 * (1 - km);
  if (ry + flMax > -cell) {
    g.save(); g.translate(rx, ry); g.rotate(tilt); g.imageSmoothingEnabled = false;
    g.drawImage(R.spr, -1.5 * cell, -(R.SH - 1.2 * cell));
    const w = cell * 1.92, x0 = -w / 2;
    g.fillStyle = '#f0a040'; g.beginPath(); g.moveTo(x0 + w * 0.15, 0); g.lineTo(0, fl); g.lineTo(x0 + w * 0.85, 0); g.closePath(); g.fill();
    g.fillStyle = '#ffd36a'; g.beginPath(); g.moveTo(x0 + w * 0.32, 0); g.lineTo(0, fl * 0.6); g.lineTo(x0 + w * 0.68, 0); g.closePath(); g.fill();
    { const saved = ctx; ctx = g; try { drawRideDog(x0 - cell * 0.0, 0, cell, oT, true); } finally { ctx = saved; } }
    g.restore();
  }
  drawClouds(true);
  if (snd) for (const c of R.clouds) if (c.front && !c.said && c.y > ry - cell * 2 && ry > 0) { c.said = true; SND.se('whoosh', 0.55); }   // 雲を通り抜ける：しゅわー
  // スタッフロール：18秒から。最後の「企画・制作　キノメノ」が、曲の終わりの8秒前に画面の真ん中に来る
  if (R.cred) {
    const lastC = R.lastEl.offsetTop + R.lastEl.offsetHeight / 2, endY = H / 2 - lastC, t1 = dur - 8, sp = (H - endY) / Math.max(20, t1 - 18);
    const y = s === null || s < 18 ? H : Math.max(endY, H - (s - 18) * sp);
    R.cred.style.transform = `translateY(${Math.round(y)}px)`;
  }
  if (!R.cover && oT > 0.05) R.cover = true;   // かぶせたら、下のゲーム画面は描かない
  if (s !== null && s >= dur - 3) endFinish();
  requestAnimationFrame(endFrame);   // 宇宙の絵の後ろでも、空と星はそのまま
}
function finishResearch(id) {
  if (id.startsWith('sk:song_') && window.SND) setTimeout(sndOwnedPrefetch, 0);
  if (resCounts(id)) S.resN = (S.resN || 0) + 1;
  if (id === 'sk:trip' && !S.trip) S.trip = { got: {} };   // 材料集めの始まり
  if (id === 'sk:oilScan') setTimeout(oilSurvey, 0);
  if (id.startsWith('m:') || id.startsWith('t:') || id.startsWith('f:')) { S.unlock[id.slice(2)] = true; if (id.startsWith('f:') && LIQ_FAC[id.slice(2)]) grantCheck(); }
  else if (id === 'batch') S.unlock.batch = true;
  else gainSkill(id.slice(3));
}
function updateResearch(dt) {
  if (!S.researches.length) return;
  const ws = labStaff();
  S.researches.forEach((r, i) => { r.on = !!ws[i]; r.t += dt * (ws[i] ? techFactor(ws[i]) : BAL.labAlone); });   // 研究員がいない研究は、ゆっくり進む
  for (const r of S.researches.filter(x => x.t >= x.total)) {
    S.researches.splice(S.researches.indexOf(r), 1);
    const name = resDef(r.id).name;
    finishResearch(r.id);
    const msg = tx().researchDone(name);
    say(msg, 3500, 'good', { c: labC(), r: YARD_R, open: () => togglePanel('skillPanel') }); addHist(msg);
  }
}
// 事務所のレベルアップ（レベル2で研究所が建つ）
function secHello() { if (S.t3 && secOn() && !S.secHi) { S.secHi = true; return; }   // v2.46：案内の途中なら、秘書のあいさつは省く
  if (secOn() && !S.secHi) { S.secHi = true; setTimeout(() => say(tx().secCome, 6000, 'good'), 2500); } }
let coSeen = null;   // 前に知らせた時点で出ていた研究
function coUnlockSay() {
  const u0 = new Set(Object.keys(S.unlock).filter(k => S.unlock[k]));
  const grants = grantCheck(true);
  const gIds = Object.keys(S.unlock).filter(k => S.unlock[k] && !u0.has(k)).map(k => (MACHINES[k] ? 'm:' + k : k));
  const dIds = DECO_IDS.filter(d => DECO_LV[d] === S.office.lv); if (S.office.lv === FAN_LV) dIds.push('dc_fan'); if (S.office.lv === BOARD_LV) dIds.push('dc_board'); gIds.push(...dIds);   // v1.81：この会社レベルで置ける飾り
  const now = allResIds().filter(id => resAvail(id) && !resDef(id).done);
  const freshIds = coSeen ? now.filter(id => !coSeen.has(id)) : [];
  coSeen = new Set(now);
  const names = [...grants, ...dIds.map(d => tx()[d]), ...freshIds.map(id => resDef(id).name)];
  if (!names.length) return;
  const msg = tx().coUnlock(S.office.lv, names.join('・')); addHist(msg);
  if (catchBusy || autoBusy) return;
  unlockCard(gIds, freshIds);   // 99：絵と名前の大きめのカード
}
// その物が何か（機械は作り方・道具は説明・研究は研究の説明）
function unlockDesc(id) {
  const T = tx();
  if (id.startsWith('m:')) { const def = MACHINES[id.slice(2)]; if (!def) return ''; return def.post ? T.postRule : def.shower ? T.showerRule : def.valve ? T.valveRule : def.hop ? T.hopRule : def.box ? T.boxRule : def.bag ? T.bagRule : def.src ? T.aditRule : recLines(def); }
  if (id.startsWith('f:')) return (T.facDesc || {})[id.slice(2)] || '';
  if (isFacTool(id) && (T.facDesc || {})[id]) return T.facDesc[id];   // v2.40：お店（研究なしで置ける施設）
  if (id.startsWith('sk:') || id === 'batch') { try { return resDef(id).desc || ''; } catch (e) { return ''; } }
  const t = id.startsWith('t:') ? id.slice(2) : id;
  if (t.startsWith('dc_')) return `${(T.decoFlav || {})[t] || ''}\n${t === 'dc_fan' ? T.fanEff : t === 'dc_board' ? T.boardEff : T.decoEff}`;   // v1.81：飾りは、ひとこと説明と効き目
  return t === 'vend' ? T.vendDesc : ((T.toolDesc || {})[t] || TXT.kanji.toolDesc[t] || '');
}
// 99 解放された物を、絵と名前で知らせる（タップで閉じる）
function unlockCard(gIds, rIds) {
  const T = tx(), box = $('unlockCard'), list = $('unlockList'); list.innerHTML = '';
  closePanels(); closePop(); openCat = null; renderSub();   // 開いている画面・メニューは閉じる
  $('unlockTitle').textContent = T.unlockT(S.office.lv);
  const face = $('unlockFace'); if (face && !face.dataset.ok) { face.width = face.height = 16; face.getContext('2d').drawImage(secFace('good'), 0, 0); face.dataset.ok = 1; }   // にこにこの秘書
  const add = (id, sub) => {
    const row = document.createElement('div'); row.className = 'ulRow';
    let pic = null; try { if (id.startsWith('m:') || isDrillTool(id) || ['tee', 'sort', 'sort2', 'cross', 'tri', 'branch', 'pipe', 'pipex', 'elev', 'lamp', 'vend'].includes(id) || id.startsWith('dc_') || isFacTool(id)) pic = thumb(id); } catch (e) { }
    const pc = document.createElement('canvas'); pc.width = pc.height = 48; pc.className = 'ulPic'; if (pic) pc.getContext('2d').drawImage(pic, 0, 0); else { const g = pc.getContext('2d'); g.fillStyle = '#e8eef2'; g.fillRect(4, 4, 40, 40); g.fillStyle = '#5a6a78'; g.fillRect(20, 10, 8, 12); g.beginPath(); g.moveTo(20, 22); g.lineTo(12, 38); g.lineTo(36, 38); g.lineTo(28, 22); g.closePath(); g.fill(); g.fillStyle = '#9fd0f0'; g.fillRect(16, 30, 16, 6); }   // 研究：フラスコ
    const tx2 = document.createElement('div'); const b = document.createElement('b'); b.textContent = id === 'sort' ? T.sort : id.startsWith('m:') ? T.mach[id.slice(2)] : id.startsWith('dc_') ? T[id] : isFacTool(id) && !RESEARCH_FAC[id] ? T.fac[id] : resDef(id.includes(':') || id === 'batch' ? id : 't:' + id).name; const sm = document.createElement('small'); sm.textContent = unlockDesc(id) || sub; tx2.append(b, sm);
    row.append(pc, tx2); list.append(row);
  };
  for (const id of gIds) add(id, T.unlockUse);
  for (const id of rIds) add(id, T.unlockRes);
  box.onclick = () => { box.hidden = true; };   // タップで閉じる
  box.hidden = false;
}

/* v2.85 紙吹雪：画面の上から色紙が舞い落ちる（明るさは変えない・点滅なし）。軽量表示・描画なしの時は出さない */
function confetti() {
  if (noDraw || fpsCtl.lite >= 2 || document.body.classList.contains('title')) return;
  let cv = $('confetti'); if (!cv) { cv = document.createElement('canvas'); cv.id = 'confetti'; document.body.append(cv); }
  const W = window.innerWidth, H = window.innerHeight, dpr = window.devicePixelRatio || 1; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.hidden = false;
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cols = ['#e86a5a', '#ffd34d', '#6fa9d6', '#8fc07a', '#9a7bd0', '#f08a3c'];
  const ps = Array.from({ length: 90 }, (_, i) => ({ x: Math.random() * W, y: -10 - Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 50, vy: 70 + Math.random() * 110, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 6, w: 5 + Math.random() * 5, h: 3 + Math.random() * 3, c: cols[i % cols.length] }));
  const t0 = performance.now(); let last = t0; cv.dataset.t0 = t0;
  const step = now => {
    if (cv.dataset.t0 != t0) return;   // 新しい紙吹雪に替わった
    const dt = Math.min(0.05, (now - last) / 1000); last = now; g.clearRect(0, 0, W, H); let alive = false;
    for (const p of ps) { p.x += p.vx * dt + Math.sin(now / 400 + p.a) * 0.5; p.y += p.vy * dt; p.a += p.va * dt; if (p.y < H + 20) alive = true; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); }
    if (alive && now - t0 < 7000) requestAnimationFrame(step); else { g.clearRect(0, 0, W, H); cv.hidden = true; }
  };
  requestAnimationFrame(step);
}
function officeUp() {
  if (!coSeen) coSeen = new Set(allResIds().filter(id => resAvail(id) && !resDef(id).done));
  const ol = S.office.lv;
  if (S.money < coCost(ol)) { say(tx().noMoney); return; }
  spend(coCost(ol), OFFICE_C + 1, YARD_R); S.office.lv++; addHist(tx().hOffice(S.office.lv));
  confetti(); sfx('levelup');   /* v2.85：会社レベルアップの紙吹雪・v2.89：短いファンファーレ */
  if (S.office.lv % 10 === 0) { const msg = tx().brandUp(S.office.lv, Math.round((brandMul() - 1) * 100)); say(msg, 6000, 'good'); addHist(msg); }   // 区切り

  if (S.co0 && coLv() >= 2 && !S.lab.built) autoLab();   // v2.46：新しい案内のゲームは、会社レベル2で研究所がひとりでに建つ
  else if (coLv() === 2 && !S.lab.built) say(tx().labUnlocked);   // 研究所を建てられるようになった（メニュー「施設」）
  coUnlockSay();   // v1.04：この会社レベルで出た物を知らせる
  secHello();   // 会社レベル3：秘書がつく
}
// フォークリフトを買う（台数の上限は事務所のレベル）
const forkMax = () => offForks(S.office.lv);
const truckAddAt = k => (k <= 0 ? BAL.truck2nd : Math.round(BAL.truckAdd0 * Math.pow(BAL.truckAddG, k) / 100) * 100);   // v2.49：2台目は安く（3,000）。3台目からは今まで
const truckAddCost = () => truckAddAt(S.fleet.length - 1);
function addTruck() {
  const c = truckAddCost();
  if (S.money < c) { say(tx().noMoney); return; }
  spend(c, BED + 0.5, YARD_R); S.fleet.push(Object.assign(newTruck('standby'), { lv: 0 }));   /* v2.51：増車はいつもレベル0 */ addHist(tx().truckAdded(S.fleet.length));
}
// v2.23：売却（買った値段の半分）。最後の1台は売れない。フォークリフトの荷は近くの荷おろし場へ戻す。トラックは止まっていて空のものだけ
const forkSellVal = () => Math.round(FORK_BUY(S.forks.length) / 2);
const truckSellVal = () => Math.round(BAL.truckAdd0 * Math.pow(BAL.truckAddG, Math.max(0, S.fleet.length - 2)) / 200) * 100;
function sellFork() {
  if (S.forks.length <= 1) return;
  const f = [...S.forks].sort((a, b) => (a.load.length - b.load.length) || ((a.state === 'idle' ? 0 : 1) - (b.state === 'idle' ? 0 : 1)))[0];
  if (f.load.length) { const c = dockCol(Math.floor(f.x)); (S.dock[c] || (S.dock[c] = [])).push(...f.load.map(it => ({ ...it, rx: Math.random(), ry: Math.random() }))); f.load = []; }
  for (const w of S.workers) if (w.target === f) { f.op = null; w.target = null; w.state = 'idle'; w.lastLook = -9; w.path = []; }
  earn(forkSellVal(), f.x, YARD_R); S.forks.splice(S.forks.indexOf(f), 1);
}
const truckValOf = t => { let up = 0; for (let l = 0; l < (t.lv || 0); l++) up += lvCost('truck', l) || 0; return truckSellVal() + Math.round(up / 2); };   /* v2.54：その車の売値（買った値段の半分＋強化に使ったお金の半分） */
function sellTruck(t0) {   // v2.39：いつでも売れる（いちばん新しい車から）。積んでいた物はヤードへ戻す   /* v2.54：一覧から選んだ車も売れる。最後の1台は売れない */
  if (S.fleet.length <= 1) { say(tx().truckSellNo); return; }
  const t = t0 && S.fleet.includes(t0) ? t0 : S.fleet[S.fleet.length - 1];
  for (const w of S.workers) if (w.target === t) { w.target = null; if (w.state === 'drive' || w.state === 'toWork' || w.state === 'work') { w.state = 'idle'; w.lastLook = -9; w.path = []; w.x = BED + 0.5; w.y = YARD_R + 0.5; } }
  const cg = t.cargo || [];
  for (const it of cg) S.yard.push(it);
  if (t.load > cg.length && t.value > 0) earn(Math.round(t.value * (t.load - cg.length) / t.load), BED + 0.5, YARD_R);   // 前のセーブで積んでいた分（中身が分からない）は、その値段で精算
  earn(truckValOf(t), BED + 0.5, YARD_R); S.fleet.splice(S.fleet.indexOf(t), 1);
}
function buyFork() {
  if (S.forks.length >= forkMax()) { say(tx().forkFull); return; }
  const c = FORK_BUY(S.forks.length + 1);
  if (S.money < c) { say(tx().noMoney); return; }
  spend(c, OFFICE_C, YARD_R);
  S.forks.push(Object.assign(newFork(), { x: PARK_X }));
}

// ---- セーブ／ロード（ブラウザに保存。枠はスキルで増える） ----
const SAVE_KEY = n => `digfactory.save.${n}`;
function serialize() {
  const keyOf = new Map(); for (const [k, v] of S.st) keyOf.set(v, k);
  const data = { ...S, rows: [...S.rows], st: [...S.st], pops: [],
    workers: S.workers.map(w => ({ ...w, lx: 0, leftFrom: null, target: !w.target ? null : w.target.type === 'lab' ? 'lab'
      : w.target.type === 'fork' ? 'f' + S.forks.indexOf(w.target) : w.target.type === 'truck' ? 't' + S.fleet.indexOf(w.target)
      : w.target.type === 'fac' ? 'a' + S.fac.indexOf(w.target)
      : keyOf.has(w.target) ? keyOf.get(w.target) : null })) };
  return JSON.stringify({ v: VERSION, at: Date.now(), S: data });
}
function deserialize(json) {
  const d = JSON.parse(json).S;
  d.rows = new Map(d.rows); d.st = new Map(d.st); d.pops = [];
  for (const [r, row] of d.rows) for (const b of row || []) if (b && b.mat !== 'rock' && b.d === undefined) b.d = r - SKY;   // v2.23：前のセーブのマスにも深さを付ける
  for (const w of d.workers || []) w.bub = null;   // v2.22：吹き出しは持ち越さない（読み込み後に「ぷはー」などが2時間近く残っていた）
  d.dock = d.dock || {}; d.forks = d.forks || [Object.assign(newFork(), { x: PARK_X })];
  d.stage = d.stage || stageOf(d.deepest); d.history = d.history || []; d.moneyMark = d.moneyMark || 0;
  d.boost = d.boost || { priceT: 0, wageM: 0, speedUntil: 0 };
  d.fac = (d.fac || []).filter(f => f.f !== 'vend'); d.vends = d.vends || {}; d.pe = d.pe || {}; d.px = d.px || {}; d.cars = d.cars || []; d.stVer = d.stVer || 0;   // v2.29：v1.91 のコメントにまた飲まれていたので行を分けた
  if (d.tut2) { d.tut2 = null; d.tutDone = true; d.goalOff = true; }   // v2.46：古い案内（焼成機・雇う…）の途中のセーブは、案内を終わった扱い
  if (d.tutDone === undefined && !d.tut && !d.tut2) d.tutDone = true;   // v1.91：案内が終わっている前のセーブは、案内を終わった扱いに。v1.35：自販機は地下の設備になった（v1.43：コメントに飲まれていた cars・stVer を戻す）
  if (d.landL === undefined) {   // v0.39までのセーブ：土地はぜんぶ持っている。ヤードが1マスになったので、そこにある物はずらす
    d.landL = 0; d.landR = COLS - 1; d.skills = d.skills || {}; d.skills.land = LAND_MAX; delete d.land;
    const busy = c => (d.lab && d.lab.built && d.lab.c === c) || (d.fac || []).some(x => x.c === c) || c === OFFICE_C || c === OFFICE_C + 1 || c === YARD_C;
    const moveOff = o => { if (o.c !== YARD_C) return true; const c2 = [...Array(COLS).keys()].find(c => !busy(c)); if (c2 === undefined) return false; o.c = c2; return true; };
    if (d.lab && d.lab.built) moveOff(d.lab);
    d.fac = (d.fac || []).filter(moveOff);
    for (const c of Object.keys(d.dock || {})) if (+c === YARD_C) { for (const it of d.dock[c]) d.yard.push(it); delete d.dock[c]; }
    if (d.truck) d.truck.lv = Math.min(d.truck.lv + 2, 9);      // 積める数の表が変わった（最初2個から）
    for (const [r, a] of d.rows) for (const b of a) if (b && b.mat === 'rock') b.layer = layerAt(r - SKY) || b.layer;   // 岩盤の数え方が変わった
    const dl = (d.skills.digLv || 0); d.skills.digLv = dl ? 2 * dl : (d.deepest - SKY >= 5 ? 1 : 0);
    d.stage = stageOf(d.deepest); d.unlock = d.unlock || {}; if (d.stage >= 2) d.unlock.crusher = true;
    for (const f2 of d.forks || []) f2.lv = Math.min((f2.lv || 0) + 3, 9);
  }
  // 古いセーブへの対応
  d.lab = d.lab || { type: 'lab', built: false, op: null };
  if (!d.workers.some(w => w.boss)) {   // v0.52：社長がいない古いセーブには、社長を足す
    const w = { id: ++d.wid, lv: 0, exp: 0, vs: 1, vt: 1, stamina: 100, state: 'idle', x: OFFICE_C + 1.5, y: YARD_R + 0.5, path: [], target: null, boss: true };
    d.workers.push(w); d.bossWork = true; d.bossFat = 0;
  }
  if (d.bossWork === undefined) d.bossWork = true;
  if (d.tut === undefined) d.tut = null;
  if (!d.hp79) {   // v0.79：硬さの決め方が変わった
    d.hp79 = true;
    for (const [r, a] of d.rows) for (const b of a) {
      if (!b) continue;
      const dd = r - SKY;
      if (b.mat === 'rock') { const h2 = rockHp(b.layer) * TUNE.hard / 4; b.p = b.h ? b.p / b.h * h2 : 0; b.h = h2; continue; }
      const hp = cellHp(dd) * TUNE.hard * (b.mat === 'stone' ? 1.3 : 1), yN = Math.min(BAL.itemMax, Math.max(b.yieldN, Math.round(hp / BAL.itemHp)));
      const fr = b.yieldN ? b.left / b.yieldN : 1; b.yieldN = yN; b.left = Math.max(1, Math.round(fr * yN)); b.h = hp / yN; b.p = 0;
    }
  }
  if (!d.bed104) {   // v1.04：岩盤の並び（5段ごと＋硬い層）と硬さが変わった。まだ一度も掘っていない深い行は作り直す（掘った行・物がある行はそのまま）
    d.bed104 = true; d.hp95 = true;
    const deep = (d.deepest || SKY) + 1, used = new Set([...d.st.keys()].map(k => Math.floor(+k / COLS)));   // v1.34：Map から読む（前は配列のつもりで、古いセーブが読めなかった）
    for (const [r, a] of [...d.rows]) if (!(r <= deep || used.has(r) || a.some(b => !b))) d.rows.delete(r);
    d.veins = (d.veins || []).filter(v => v.r <= deep); d.veinTo = Math.min(d.veinTo || 0, deep + 1);
  }
  if (!d.hp95) {   // v0.95：岩盤の硬さの元が 100 → 56 になった（5mより深い所はその分やわらかく）
    d.hp95 = true;
    for (const [r, a] of d.rows) { if (r - SKY < 5) continue; for (const b of a) if (b && b.h) { b.h *= 0.56; b.p = (b.p || 0) * 0.56; } }
  }
  if (d.secHi === undefined) d.secHi = d.office && d.office.lv >= 2;   // 前からのセーブで、もうレベル3以上なら、あいさつはしない
  if (!d.resN2) { d.resN = resNOf(d); d.resN2 = 1; }   // v2.28：数え方を変えたので、前のセーブは数え直す
  if (d.resN === undefined) d.resN = Object.values(d.unlock || {}).filter(Boolean).length + Object.entries(d.skills || {}).reduce((a, [k2, v]) => a + (k2 === 'away' ? 0 : +v || 0), 0);   // v0.72：前からのセーブは、今までに終えた研究の数から
  d.veins = d.veins || []; if (d.veinTo === undefined) d.veinTo = Math.max(SKY, ...[...d.rows.keys()]) + 1;   // v0.73：鉱脈は、これから掘る所から
  d.elev = d.elev || {}; d.lamps = d.lamps || {}; d.decos = d.decos || {}; d.lids = d.lids || {}; d.museum = d.museum || {};
  if (d.yardC === undefined) d.yardC = YARD_C0;
  YARD_C = BED = CAB = d.yardC;   // 読み込んだヤードの列
  d.opts = d.opts || {};
  if (d.skills && d.skills.away > 23) d.skills.away = 23;   // v0.61：放置時間は1時間ごと（最大23段）
  if (!d.away2) { if (d.skills && d.skills.away) d.skills.away = Math.ceil(d.skills.away / 2); d.away2 = 1; }   // v2.27：2時間ずつの段に読みかえ（のびた時間は減らさない）
  if (!d.seenIt) {   // v0.96：前からのセーブは、今ある資源・売った物を「出た」ことにする
    d.seenIt = { soil: 1 };
    for (const k in d.sold || {}) if (ITEMS[k]) d.seenIt[k] = 1;
    for (const it of [...(d.items || []), ...(d.yard || [])]) if (it && ITEMS[it.k]) d.seenIt[it.k] = 1;
    for (const c in d.dock || {}) for (const it of d.dock[c]) if (it && ITEMS[it.k]) d.seenIt[it.k] = 1;
  }
  if (!d.seen) {   // v0.59：前からのセーブは、今ある物はもう見たことにする（印だらけにならないよう）
    d.seen = {}; for (const m of MACHINE_ORDER) if (d.unlock && d.unlock[m]) d.seen['m:' + m] = 1;
    for (const t of ['fdrill', 'adrill', 'tee', 'cross', 'pipe', 'elev', 'lab', ...FAC_IDS]) if ((d.unlock && d.unlock[t]) || t === 'lab') d.seen[t] = 1;
  }
  if (d.seenRes === undefined) d.seenRes = null;   // null＝次に研究を開いた時、今ある研究を見たことにする
  { // v2.17：前は読み込むたびに「深さ」で機械・道具を出していた（v0.59 の名残り）。深さの表に無い組立機・化学プラントは、会社レベル1でも出ていた。
    // 今は会社レベルだけで出す（grantCheck）。読み込みの時に、会社レベルが足りないのに出ている物は引っ込める（もう置いてある物・研究で取った物は残す）
    const co0 = ((d.office && d.office.lv) || 0) + (d.co0 ? 0 : 1), placed = new Set(); for (const v of d.st.values()) if (v && v.type === 'machine') placed.add('m:' + v.m); else if (v && v.type) placed.add('t:' + v.type);
    const researched = new Set((d.researchedIds || []));
    for (const id of [...Object.keys(RESEARCH_MACH).map(m => 'm:' + m), ...Object.keys(RESEARCH_TOOL).map(t => 't:' + t)]) {
      if (!isGrant(id) || !d.unlock || !d.unlock[id.slice(2)] || placed.has(id) || researched.has(id)) continue;
      if (co0 < Math.min(CO_UNLOCK[id] || 2, d.co84 ? 99 : (CO_OLD84[id] || 99))) delete d.unlock[id.slice(2)];   /* v2.84：表を組み直す前のセーブは、前の表で出ていた物を残す */
    }
    d.co84 = 1;
  }   // v0.59：付与
  d.researches = d.researches || (d.research ? [d.research] : []); delete d.research;   // v0.52：研究は並べて進む
  if (d.office && d.office.lv >= 1) { d.skills = d.skills || {}; d.skills.digLv = Math.max(d.skills.digLv || 0, 1); }
  const belt87 = d.belt87; d.belt87 = 1;   /* v2.87：コンベアは5段→10段。乗る数が同じ段に読み替え */
  for (const s2 of d.st.values()) {
    if (isBelt(s2) && !belt87) s2.lv = [0, 2, 4, 7, 9][Math.min(s2.lv || 0, 4)];   // v0.49：レベルの上限が変わった（機械5・横穴3・コンベア4＝Lv5）
    if (s2.type === 'machine') s2.lv = Math.min(s2.lv || 0, MACHINES[s2.m] && MACHINES[s2.m].src ? BAL.aditMax : LV.machine.cap);
    if (isBelt(s2)) s2.lv = Math.min(s2.lv || 0, BELT_CAP.length - 1);
  }   // v0.44：会社レベル1なら岩盤0は破れる
  if (d.lab.built && d.lab.c === undefined) d.lab.c = OFFICE_C + 2;   // v0.17のセーブ（予定地に建っていた）
  d.unlock = d.unlock || Object.fromEntries(MACHINE_ORDER.map(m => [m, true]));
  for (const f of d.forks) { f.type = 'fork'; f.lv = f.lv || 0; f.op = f.op || null; }
  if (d.office && d.office.lv >= 1 && d.unlock && !d.unlock.shop) d.unlock.shop = true;   // v2.40：会社Lv2以上のセーブは、お店をすぐ置ける
  if (d.lic === undefined && d.skills && d.skills.forkLic) d.lic = { n: 0, done: 1 };   /* v2.40：前に免許を取ったセーブは、バスは来ない */ for (const w of d.workers || []) delete w.onBus;   // バスは保存しない（乗っていた人は休憩室に戻る）
  d.fleet = d.fleet || []; for (const t of d.fleet) { t.type = 'truck'; t.op = t.op || null; if (t.lv === undefined) t.lv = (d.truck && d.truck.lv) || 0; }   // v2.40：前のセーブは、共有のレベルを全車に
  if (!d.drillNo) { d.drillNo = 0; for (const s of d.st.values()) if (s.type === 'drill') s.no = ++d.drillNo; }   // ドリルに番号
  d.sold = d.sold || {}; d.priceLv = d.priceLv || {};
  if (d.loan1 === undefined) d.loan1 = (d.loan || 0) > 0 || d.time > 600;   // 遊び進めたセーブには、最初の融資は出さない
  if (!d.land1) { d.land1 = 1; if (d.skills && d.skills.land) d.skills.land = Math.min(LAND_MAX, d.skills.land * 2); }   /* v2.58：土地買収は1回で左右1マスずつ→1列ずつ。今までの回数は2倍に数え直す（広さはそのまま） */
  if (!d.mon2) {   /* v2.56：1か月が60秒→120秒。セーブに残る「月の番号」を半分に数え直す（今の月・履歴・ボーナスの期限・技術部・コンサル・月ごとの売上・給料カット・年ごとの売上） */
    d.mon2 = 1; const h = m => Math.floor((m || 0) / 2);
    d.month = Math.floor((d.time || 0) / TUNE.month);
    for (const e of d.history || []) e.m = h(e.m);
    if (d.bonusFx && d.bonusFx.until !== undefined) d.bonusFx.until = h(d.bonusFx.until);
    if (d.techMon) d.techMon.m = h(d.techMon.m);
    if (d.consultAt !== undefined) d.consultAt = h(d.consultAt);
    if (d.boost && d.boost.wageM) d.boost.wageM = Math.ceil(d.boost.wageM / 2);
    if (d.rev && d.rev.y !== undefined) d.rev.y = Math.floor(d.month / 12);
    if (d.stats && Array.isArray(d.stats.months)) {   // 2か月ずつまとめて1か月に（新しい方から）
      const a = d.stats.months, out = [];
      for (let i = a.length; i > 0; i -= 2) { const x = a[i - 1] || {}, y = i >= 2 ? a[i - 2] : null; out.unshift(y ? { sale: (x.sale || 0) + (y.sale || 0), cost: (x.cost || 0) + (y.cost || 0) } : x); }
      d.stats.months = out;
    }
  }
  if (!d.life) d.life = { since: d.time || 0, old: 1, belt: [...d.st.values()].filter(s => s && isBelt(s)).length, hired: (d.workers || []).filter(w => !w.boss).length, quit: 0, wage: 0, dug: 0, fac: {} };   /* v2.65（70）：のべの数字は、この版から数える（コンベアと従業員は、今ある数から） */
  if (d.giftN === undefined) { d.giftN = d.loan1 ? 1 : 0; d.rich2k = d.money >= 2000 || !!(d.office && d.office.lv >= 2) || ((d.stats && d.stats.saleTotal) || 0) > 20000; }   /* v2.51：会長のプレゼントの回数 */
  for (const w of d.workers) {
    if (w.lv === undefined) { w.lv = Math.max(0, (w.techLv || 1) - 1); w.exp = w.lv ? LV_EXP[w.lv - 1] : 0; w.vs = 1; w.vt = 1; }
    if (w.lv > 10) w.lv = 10;   // v2.88：最大Lv10
    const t = w.target;
    w.target = t === null || t === undefined ? null : t === 'lab' ? d.lab
      : typeof t === 'string' && t[0] === 'f' ? d.forks[+t.slice(1)] || null
      : typeof t === 'string' && t[0] === 't' ? d.fleet[+t.slice(1)] || null
      : typeof t === 'string' && t[0] === 'a' ? d.fac[+t.slice(1)] || null
      : d.st.get(t) || null;
  }
  d.pe = d.pe || {}; d.px = d.px || {};
  if (d.pipes) { if (Object.keys(d.pipes).length) { const s0 = S; S = d; try { pipeMigNote = pipeMigrate(); } catch (e) { console.error(e); d.pipes = null; } finally { S = s0; } } delete d.pipes; }   /* v2.80：古いマスのパイプを辺のパイプへ（どの読み込みでも通る所） */
  return d;
}
function saveTo(n) {
  try { localStorage.setItem(SAVE_KEY(n), serialize()); say(tx().saved); } catch (e) { say(tx().saveNG); }
}
function loadFrom(n) {
  let j = null;
  try { j = localStorage.getItem(SAVE_KEY(n)); } catch (e) { say(tx().saveNG); return; }
  if (!j) return;
  askConfirm(tx().confirmLoad, () => {
    S = deserialize(j); resetCaches();
    pathCache.ver = -1; digCache.ver = -1; speedIdx = 0;
    closePop(); closePanels(); tutAfterLoad(); updateUI(); say(tx().loaded);
  });
}
// 自動セーブ：1つだけ。30秒ごと・ページを閉じる時・タイトルに戻る時
const SLOTS_KEY = 'digfactory.slots', SLOT_KEY = 'digfactory.slot';   /* v2.60（68）：セーブスロット（ブラウザに覚える） */
const SLOT_N = 3;   /* v3.05（試作）：セーブは最初から3つ（研究「セーブスロット増設」はやめた。キノメノ「初めからスロット２個～３個ある（研究を廃止する）」） */
const slotsOn = () => true;
const curSlot = () => { try { const n = +localStorage.getItem(SLOT_KEY); return n >= 2 && n <= SLOT_N ? n : 1; } catch (e) { return 1; } };
const slotKey = n => (n >= 2 ? 'digfactory.auto' + n : 'digfactory.auto');
const autoKey = () => slotKey(curSlot());
/* v3.07：サウンドテスト（管理メニュー）。効果音・機械の作業の音・うなり・環境音を、名前つきで鳴らす */
const SND_TEST = [
  ['操作', [['click', 'ボタンを押す：とん'], ['open', 'メニューを開く：しゃー'], ['close', 'メニューを閉じる：しゅー'], ['tab', 'タブを切り替える：ぴっ'], ['detail', '物の詳細を開く：すわっ'], ['deny', 'できない操作'], ['tick', '案内の ▼'], ['type', '案内の文字：ぷぷぷ'], ['place', '物を置く：どしゃ'], ['remove', '撤去：ぽこっ'], ['build', '工事：とんかん・ぎゅいん']]],
  ['掘る・運ぶ', [['drill', 'ドリルで掘る'], ['rock', '硬い岩'],  ['truck', 'トラックが出る：ごー'], ['truckBack', 'トラックが戻る'], ['horn', '車：ぷっぷー'], ['beep', 'フォークリフトのバック：ぴっぴっ'], ['elev', 'エレベーター：うぃーん・ちん']]],
  ['お金・会社', [['sell', '売れた（収入）'], ['pay', '給料'], ['gift', '会長からのお金'], ['bonus', 'ボーナス'], ['good', 'よい知らせ'], ['bad', 'わるい知らせ'], ['levelup', '会社のレベルアップ'], ['lvup', '機械のレベルアップ'], ['hire', '雇う'], ['quit', '作業員がやめた'], ['research', '研究を始める：ぽこぽこ'], ['rare', '珍しい物が出た'], ['done', '留守の計算が終わった']]],
  ['人・建物', [['mumble', '作業員の詳細：もごもご'], ['puha', '休憩：ぷはー'], ['talk', '断面図の吹き出し（人）'], ['empty', '断面図の吹き出し（無人）：ひゅう'], ['bossPop', '会長をつつく：ぽん'], ['ouch', '会長をつつきすぎ：いたいいたい'], ['gashan', '自販機：がしゃん'], ['win', '自販機の当たり'], ['shopOpen', '開店：からんころん'], ['zabu', '温泉に入る：ざぶん'], ['wan', '犬：わんわん']]],
  ['空', [['crow', '鳥：かーかー'], ['whoosh', '飛行機：しゅわー'], ['pop', 'ぷっ']]],
];
const SND_TEST_AMB = [['town', '地上の町'], ['belt', 'コンベア'], ['crowd', '人が多い部屋（雑踏）'], ['hum', '機械の部屋（断面図）'], ['chirp', '小鳥'], ['fountain', '噴水'], ['bath', '温泉の中：ちょろちょろ'], ['shop', 'ホームセンターの店内の曲']];
function stBarRun(bar, d) { bar.style.transition = 'none'; bar.style.width = '0%'; bar.style.opacity = '1'; void bar.offsetWidth; bar.style.transition = `width ${d.toFixed(2)}s linear`; bar.style.width = '100%'; clearTimeout(bar._t); bar._t = setTimeout(() => { bar.style.transition = 'opacity .4s'; bar.style.opacity = '0'; }, d * 1000 + 150); }
function sndTestOpen() {
  const A = window.SND; let box = $('sndTestBox');
  if (!box) { box = document.createElement('div'); box.id = 'sndTestBox'; box.className = 'modal'; box.hidden = true; box.addEventListener('click', e => { if (e.target === box) box.hidden = true; }); document.body.append(box); }
  box.replaceChildren(); const b = document.createElement('div'); b.className = 'box sndTestBox'; box.append(b);
  const hd = document.createElement('div'); hd.className = 'hhead'; const h = document.createElement('b'); h.textContent = 'サウンドテスト'; const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.addEventListener('click', () => { box.hidden = true; }); hd.append(h, x); b.append(hd);
  const note = document.createElement('p'); note.className = 'sub'; note.textContent = A && A.on() ? '押すと鳴ります（この窓を開いている間は、ほかのゲームの音と曲は止まります）。下のバーは音の長さ。機械・ドリルの音は、画面のまん中にある時の大きさ（1.5倍）で鳴らします。' : '音がオフです。右上の ♪ で音をオンにしてから押してください。'; b.append(note);
  const list = document.createElement('div'); list.className = 'sndTestList'; b.append(list);
  const grp = (title, items) => { const t2 = document.createElement('h4'); t2.textContent = title; const g = document.createElement('div'); g.className = 'sndTestGrid'; for (const [label, play] of items) { const btn = document.createElement('button'); const lb = document.createElement('span'); lb.textContent = label; const bar = document.createElement('i'); bar.className = 'stBar'; btn.append(lb, bar); btn.addEventListener('click', e => { e.stopPropagation(); if (!A || !A.on()) { say('音がオフです'); return; } const d = play(); if (d > 0) stBarRun(bar, d); }); g.append(btn); } list.append(t2, g); };   /* v3.08：ボタンの下の色のバーが、その音の長さで伸びる */
  const known = new Set();
  for (const [title, items] of SND_TEST) grp(title, items.map(([k, label]) => { known.add(k); return [label, () => A.seTest(k, SFX_FAR[k] ? 1.5 : undefined)]; }));
  const mach = Object.entries(MACH_SND).map(([m, k]) => { known.add(k); return [tx().mach[m] || m, () => A.seTest(k, 1.5)]; }); known.add('knock'); mach.push(['ほかの機械：こんこん', () => A.seTest('knock', 1.5)]);
  grp('機械の作業の音', mach);
  grp('環境音（4秒）', SND_TEST_AMB.map(([k, label]) => [label, () => (A.ambTest && A.ambTest(k, 4) ? 4.5 : 0)]));
  const rest = A ? A.seList().filter(k => !known.has(k) && !SND_TEST.some(([, it]) => it.some(([k2]) => k2 === k))) : [];
  if (rest.length) grp('そのほか', rest.map(k => [k, () => A.seTest(k)]));
  box.hidden = false;
}
function contInfoUI() {   /* v3.04（試作）：「つづきから」の中の2行目に、年月・会社レベル・資金 */
  const el = $('tContInfo'); if (!el) return; let t = '';
  try { const raw = savedJson(); if (raw) { const j = JSON.parse(raw), d = j && j.S ? (typeof j.S === 'string' ? JSON.parse(j.S) : j.S) : j, mo = Math.floor((d.time || 0) / TUNE.month); t = tx().slotSub(Math.floor(mo / 12) + 1, mo % 12 + 1, (d.office && d.office.lv) || 0) + '・' + fmt(Math.floor(d.money || 0)); } } catch (e) { }
  el.textContent = t; el.hidden = !t;
}
function tLoadOpen() {   /* v3.04（試作）：タイトルからセーブを読み込む小さな窓（画像・ファイル・文字の貼り付け） */
  const T = tx(); let box = $('tLoadBox');
  if (!box) { box = document.createElement('div'); box.id = 'tLoadBox'; box.className = 'modal'; box.hidden = true; box.addEventListener('click', e => { if (e.target === box) box.hidden = true; }); document.body.append(box); }
  box.replaceChildren(); const b = document.createElement('div'); b.className = 'box tLoadBox'; box.append(b);
  const hd = document.createElement('div'); hd.className = 'hhead'; const h = document.createElement('b'); h.textContent = T.tLoadT; const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.setAttribute('aria-label', 'close'); x.addEventListener('click', () => { box.hidden = true; }); hd.append(h, x); b.append(hd);
  const to = document.createElement('div'); to.className = 'tLoadTo'; to.textContent = T.tLoadTo(curSlot(), $('tContInfo') && savedJson() ? (contInfoUI(), $('tContInfo').textContent) : '')   /* v3.18：セーブを切り替えた直後（切り替えの動きの途中）に開くと、前のセーブの中身を出していた */; b.append(to);   /* v3.05（試作）：どのセーブに入るか（キノメノ「どのスロットに読み込まれるか分かるように」） */
  const p = document.createElement('p'); p.className = 'sub'; p.textContent = T.card.imNote; b.append(p);
  const file = document.createElement('input'); file.type = 'file'; file.accept = '.horihori,application/json,text/plain,image/png,image/jpeg,image/webp'; file.hidden = true;
  file.addEventListener('change', () => { const f = file.files && file.files[0]; if (!f) return; if (f.size > 30e6) { say(T.badSave); return; } box.hidden = true; if (/^image\//.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name)) cardImport(f); else f.text().then(importSave, () => say(T.badSave)); });
  const fb = document.createElement('button'); fb.className = 'active'; fb.textContent = T.tLoadFile; fb.addEventListener('click', () => file.click());
  const ta = document.createElement('textarea'); ta.className = 'saveText'; ta.rows = 3; ta.placeholder = T.imTextPh;
  const go = document.createElement('button'); go.textContent = T.imGo; go.addEventListener('click', () => { if (!ta.value.trim()) { ta.focus(); return; } box.hidden = true; importSave(ta.value); });
  const or = document.createElement('div'); or.className = 'tLoadOr'; or.textContent = T.imText;
  b.append(fb, file, or, ta, go); box.hidden = false;
}
function slotInfo(n) {   // v2.86：スロットの中身の一言（年月・会社レベル）。読めなければ null
  try { const raw = n >= 2 ? localStorage.getItem(slotKey(n)) : localStorage.getItem(slotKey(1)) || localStorage.getItem(SAVE_KEY(1)); if (!raw) return null;
    const j = JSON.parse(raw), d = j && j.S ? (typeof j.S === 'string' ? JSON.parse(j.S) : j.S) : j, mo = Math.floor((d.time || 0) / TUNE.month); return { y: Math.floor(mo / 12) + 1, m: mo % 12 + 1, lv: (d.office && d.office.lv) || 0 }; } catch (e) { return null; }
}
/* v2.91：音の窓（ヘッダーの音のボタン）。曲はカセットのドット絵。動きはつまみと棒の高さだけ（明るさは変えない） */
const CASSETTE = ['xxxxxxxxxxxxxxxx', 'x..............x', 'x.LLLLLLLLLLLL.x', 'x.L.oo....oo.L.x', 'x.L.oo....oo.L.x', 'x.LLLLLLLLLLLL.x', 'x..............x', 'x...xxxxxxxx...x', 'x..x........x..x', 'xxxxxxxxxxxxxxxx'];
function cassette(color, locked, scale) {
  const u = scale || 2, cv2 = document.createElement('canvas'); cv2.width = 16 * u; cv2.height = 10 * u; cv2.className = 'cas';
  const g = cv2.getContext('2d'), pal = { x: locked ? '#8a8f96' : '#3a3f4b', '.': locked ? '#c9ccd0' : color, L: locked ? '#e4e6e8' : '#f3efe4', o: locked ? '#8a8f96' : '#3a3f4b' };
  CASSETTE.forEach((row, y) => [...row].forEach((ch2, x) => { g.fillStyle = pal[ch2]; g.fillRect(x * u, y * u, u, u); }));
  return cv2;
}
function sndSwitch(on, onClick) {
  const b = document.createElement('button'); b.className = 'sndSw' + (on ? ' on' : ''); b.setAttribute('aria-pressed', String(on));
  const l = document.createElement('span'); l.className = 'swL'; l.textContent = tx().sndL; const t2 = document.createElement('span'); t2.className = 'swT'; t2.append(document.createElement('i'));
  const st = document.createElement('span'); st.className = 'swS'; st.textContent = tx().sndOnOff(on); b.append(l, t2, st); b.addEventListener('click', onClick); return b;
}
function renderSnd() {
  const A = window.SND, T = tx(), box = $('sndBody'); if (!A || !box) return; box.replaceChildren();
  const top = document.createElement('div'); top.className = 'sndTop';
  const now = document.createElement('canvas'); now.id = 'sndNow'; now.width = 160; now.height = 40; top.append(now);
  top.append(sndSwitch(!!A.pref.on, () => { A.pref.asked = 1; A.set('on', !A.pref.on); A.unlock(); renderSnd(); sndUI(); }));
  box.append(top);
  if (A.pref.on) {
    for (const [k, labT] of [['bgm', T.bgmVol], ['se', T.seVol]]) {
      const row = document.createElement('label'); row.className = 'sndRow'; const lb = document.createElement('span'); lb.textContent = labT;
      const rg = document.createElement('input'); rg.type = 'range'; rg.min = 0; rg.max = 1; rg.step = 0.05; rg.value = A.pref[k]; rg.className = 'sndVol';
      const val = document.createElement('b'); val.textContent = Math.round(A.pref[k] * 100);
      rg.addEventListener('input', () => { A.set(k, +rg.value); val.textContent = Math.round(rg.value * 100); });
      if (k === 'se') rg.addEventListener('change', () => A.se('good'));
      row.append(lb, rg, val); box.append(row);
    }
  }
  if (A.pref.on) {   // 再生位置：●を動かすと、その所から聞ける
    const row = document.createElement('div'); row.className = 'sndRow seek'; const lb = document.createElement('span'); lb.textContent = T.sndPos;
    const rg = document.createElement('input'); rg.type = 'range'; rg.min = 0; rg.max = 1; rg.step = 0.001; rg.value = 0; rg.className = 'sndVol'; rg.id = 'sndSeek';
    const tm = document.createElement('b'); tm.id = 'sndSeekT'; tm.className = 'tm';
    rg.addEventListener('pointerdown', () => { rg.dataset.hold = 1; }); const up = () => { delete rg.dataset.hold; }; rg.addEventListener('pointerup', up); rg.addEventListener('pointercancel', up);
    rg.addEventListener('input', () => { const p = A.pos(); if (p) A.seek(+rg.value * p.d); });
    row.append(lb, rg, tm); box.append(row);
  }
  const h = document.createElement('div'); h.className = 'sndHead'; h.textContent = T.songOpt; box.append(h);
  const list = document.createElement('div'); list.className = 'sndSongs';
  for (const so of A.SONGS) {
    const own = songOwned(so.id), playing = A.now() === so.id, chosen = (A.pref.song === so.id && own) || (so.id === 'm4' && !songOwned(A.pref.song));
    const b = document.createElement('button'); b.className = 'sndSong' + (chosen ? ' active' : '') + (own ? '' : ' locked'); b.disabled = !own || !A.pref.on;
    const nm = document.createElement('span'); nm.className = 'nm'; const t1 = document.createElement('b'); t1.textContent = so[lang] || so.ja; const t2 = document.createElement('small');
    t2.textContent = own ? (playing ? T.sndNow : chosen ? '' : T.sndPick) : T.songLocked(resDef('sk:' + songSkOf(so.id)).name); nm.append(t1, t2);
    b.append(cassette(so.c, !own, 2), nm);
    if (own) b.addEventListener('click', () => { A.set('song', so.id); A.unlock(); renderSnd(); });
    list.append(b);
  }
  box.append(list);
  const nt = document.createElement('div'); nt.className = 'sub'; nt.textContent = T.sndTitleNote; const by = document.createElement('div'); by.className = 'sub sndBy'; const bt = document.createElement('span'); bt.textContent = T.songBy; by.append(bt); if (SONG_LINKS.length) by.append(snsIcons()); box.append(nt, by);
}
function drawSndNow() {   // 再生中の曲：カセットと、音に合わせて上下する棒（棒の高さだけが動く）
  const cv2 = $('sndNow'), A = window.SND; if (!cv2 || !A) return;
  const g = cv2.getContext('2d'), id = A.now(), so = A.SONGS.find(x => x.id === id) || A.SONGS.find(x => x.id === A.pref.song) || A.SONGS[0], on = !!(A.on() && id);
  g.clearRect(0, 0, 160, 40); g.imageSmoothingEnabled = false;
  g.drawImage(cassette(so.c, !on, 3), 2, 5);
  const t = performance.now() / 1000;
  g.fillStyle = '#5a6a78';
  for (let i = 0; i < 8; i++) { const hh = on ? 4 + Math.round((Math.sin(t * (2.1 + i * 0.37) + i * 1.7) * 0.5 + 0.5) * 18) : 2; g.fillRect(60 + i * 6, 36 - hh, 4, hh); }
  g.fillStyle = '#3a3f4b'; g.font = 'bold 11px sans-serif'; g.textBaseline = 'top';
  g.fillText(on ? (so[lang] || so.ja) : tx().sndOnOff(false), 60, 1, 98);
  const sk2 = $('sndSeek'), p = A.pos(), mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  if (sk2) { sk2.disabled = !p; if (p && !sk2.dataset.hold) sk2.value = (p.t / p.d).toFixed(3); const tt = $('sndSeekT'), s2 = p ? mmss(p.t) + '/' + mmss(p.d) : '-'; if (tt.textContent !== s2) tt.textContent = s2; }
}
function musicHelp(body, text) {   // 遊び方「曲について」
  for (const para of text.split('\n')) { const p = document.createElement('p'); p.textContent = para; body.append(p); }
  body.append(document.createElement('hr'));   /* v2.92：志村ユリカさんのことば（吹き出し）と、名前・SNS の印 */
  const q = document.createElement('div'); q.className = 'musicBubble'; for (const para of tx().musicQuote.split('\n')) { const p = document.createElement('p'); p.textContent = para; q.append(p); } body.append(q);
  const by = document.createElement('div'); by.className = 'sndBy musicBy'; const fc = document.createElement('img'); fc.className = 'musicFace'; fc.src = 'img/dog_face.jpg'; fc.alt = ''; fc.width = 40; fc.height = 40; fc.decoding = 'async'; const nm = document.createElement('b'); nm.textContent = tx().musicName; by.append(fc, nm);   /* v3.05（試作）：名前の前に犬の顔 */ if (SONG_LINKS.length) by.append(snsIcons('big')); body.append(by);
  const h = document.createElement('h4'); h.textContent = tx().musicList; body.append(h);
  const list = document.createElement('div'); list.className = 'sndSongs help';
  for (const so of (window.SND ? SND.SONGS : [])) { const own = songOwned(so.id); const d = document.createElement('div'); d.className = 'sndSong' + (own ? '' : ' locked'); const nm = document.createElement('span'); nm.className = 'nm'; const t1 = document.createElement('b'); t1.textContent = so[lang] || so.ja; const t2 = document.createElement('small'); t2.textContent = own ? '' : tx().songLocked(resDef('sk:' + songSkOf(so.id)).name); nm.append(t1, t2); d.append(cassette(so.c, !own, 2), nm); list.append(d); }
  body.append(list);
}
function sndOwnedPrefetch() { if (window.SND && S) { SND.prefetch(SND.SONGS.map(x => x.id).filter(songOwned)); SND.refresh(); if (!$('sndPanel').hidden) renderSnd(); } }
function sndUI() {   /* v2.89：タイトルの音のオン・オフ（いまは管理モードだけ）。v2.90：右上のスイッチ・はじめての時は先に聞く */
  const el = $('tSnd'); if (!el) return; el.hidden = !(window.SND && sndOpen()); if (el.hidden) { $('sndAsk').hidden = true; return; }
  const T = tx(), on = !!SND.pref.on, b = $('tSndBtn'); b.classList.toggle('on', on); el.classList.toggle('on', on); $('tSndNote').setAttribute('aria-label', T.sndL + '：' + T.sndOnOff(on)); b.setAttribute('aria-pressed', String(on)); $('tSndL').textContent = T.sndL; $('tSndS').textContent = T.sndOnOff(on);
  if (!SND.pref.asked && inTitle) { $('sndAskT').textContent = T.sndAsk; $('sndAskYes').textContent = T.sndYes; $('sndAskNo').textContent = T.sndNo; $('sndAsk').hidden = false; }
  else if (on) SND.preload();   // タイトルを出したら、曲を先に読みはじめる
}
function sndPick(on) { SND.pref.asked = 1; SND.set('on', on); if (on) SND.unlock(); $('sndAsk').hidden = true; sndUI(); }
// 曲がまだ読めていなければ、読みこみ画面を出して待つ（待たずに始めることもできる。曲はあとから鳴る）
function sndWait(go) {
  const A = window.SND; if (!A || !A.on() || A.ready()) { go(); return; }
  const T = tx(), box = $('sndLoad'); $('sndLoadT').textContent = T.sndLoad; $('sndLoadSkip').textContent = T.sndSkip; $('sndLoadBar').style.width = '0%'; box.hidden = false; A.preload();
  let done = false; const fin = () => { if (done) return; done = true; clearInterval(id); box.hidden = true; go(); };
  const id = setInterval(() => { $('sndLoadBar').style.width = Math.round(A.progress() * 100) + '%'; if (A.ready()) fin(); }, 100);
  $('sndLoadSkip').onclick = fin;
}
function slotUI() {   // タイトルの「セーブ1／セーブ2」
  sndUI(); contInfoUI(); if ($('tLoad')) $('tLoad').hidden = false;   /* v3.04（試作）：つづきからの2行目・左上の「読み込む」（タイトルの時だけ CSS で出す） */
  const el = $('tSlot'); if (!el) return; el.hidden = !slotsOn(); if (el.hidden) return;
  const T = tx(); el.querySelectorAll('button').forEach(b => { const n = +b.dataset.slot, inf = slotInfo(n); b.textContent = n; b.setAttribute('aria-label', T.slotN(n) + '：' + (inf ? T.slotSub(inf.y, inf.m, inf.lv) : T.slotEmpty)); b.classList.toggle('active', n === curSlot()); b.classList.toggle('empty', !inf); });   /* v3.05（試作）：細い1行「セーブスロット ‖ 1 | 2 | 3」。中身の年月はつづきからのボタンに出す */   /* v2.86：名前の下に、そのセーブの年月と会社レベル（無ければ「空き」） */
  contBtnUI();
}
function contBtnUI() {   /* v3.05（試作）：どれかのセーブにデータがあれば「つづきから」の場所は残す（空きのセーブでは押せない灰色＋「データなし」）。スロットの行がずれないように */
  const has = !!savedJson(), any = [1, 2, 3].some(n => slotInfo(n)), c = $('tCont');
  c.hidden = !has && !any; c.disabled = !has; c.classList.toggle('none', !has);
  if (!has && $('tContInfo')) { $('tContInfo').textContent = tx().slotNone; $('tContInfo').hidden = false; }
}
let inTitle = true;
function autoSave() {
  if (inTitle || !S || catchBusy) return;   // v2.29：放置の計算中は書かない（途中の状態を書くと、残りの放置時間が消える。閉じられても前のセーブから計算し直せる）
  try { localStorage.setItem(autoKey(), serialize()); } catch (e) { /* 保存できない環境 */ }
}
function savedJson() {
  try { return curSlot() >= 2 ? localStorage.getItem(autoKey()) : localStorage.getItem(autoKey()) || localStorage.getItem(SAVE_KEY(1)); } catch (e) { return null; }
}
// 放置できる時間（秒）：最初は1時間、研究「放置時間延長」で2時間ずつ、最大1日（v2.27〜）
const awayLimit = () => Math.min(86400, 3600 * (1 + 2 * sk('away')));   // v2.27：放置できる時間：1時間＋研究ごとに2時間（最大1日）
const fmtDur = sec => { const m = Math.round(sec / 60), T = tx(); return T.dur(Math.floor(m / 60), m % 60); };
// 留守の間を、本当に時間を進めて計算する（バーで進み具合を見せる）
// 見積もりの間のドリル：ドリルの力で前のマスを順に削る。掘りきったら進む（普段と同じ動き）。出た資源は見積もったお金に入っている扱い
function drillsAway(sec) {
  for (const s of typeList('drill').slice()) {
    if (s.off) continue;
    let budget = drillPw(s) / drillIv(s) * sec;
    for (let n = 0; n < 400 && budget > 0; n++) {
      const k = stationKey(s); if (k < 0) break;
      const [dx, dy] = DIRS[s.dir], tc = cOf(k) + dx, tr = rOf(k) + dy;
      if (!inB(tc, tr)) break;
      const g = blk(tc, tr);
      if (g === null) { if (s.dir === 'down' && !S.st.has(key(tc, tr)) && !isYard(tc, tr) && !isOffice(tc, tr) && moveDrill(k, s, key(tc, tr))) continue; break; }
      const rem = (g.left - 1) * g.h + (g.h - g.p);
      if (budget < rem) { const nr = rem - budget; g.left = Math.max(1, Math.ceil(nr / g.h)); g.p = g.left * g.h - nr; budget = 0; break; }
      budget -= rem; row(tr)[tc] = null; S.digVer++; veinDug(tc, tr);
      if (g.pocket) { makeWell(tc, tr, g.pocket); s.stuck = true; break; }
      if (!moveDrill(k, s, key(tc, tr))) break;
    }
  }
}
let catchBusy = false;   // 放置の計算中：画面は描かない（真っ暗にバーだけ）
async function catchUp(sec) {
  if (catchBusy) return;
  catchBusy = true; closePop(); if (window.SND && SND.busy) SND.busy(true);   /* v2.98：再開の計算中は曲なし（毎こまの処理はこの間 走らない） */
  const T = tx(), box = $('away');
  box.hidden = false; box.classList.add('calc'); $('awayOk').hidden = true;
  { const bb = $('awayBar'); bb.parentNode.classList.remove('done'); bb.style.transition = 'none'; bb.style.width = '0%'; void bb.offsetWidth; bb.style.transition = ''; }   /* v2.58：バーは0からなめらかに伸びる（キノメノ53） */
  $('awayMsg').textContent = T.awayCalc(fmtDur(sec)); $('awayEta').textContent = '';
  const m0 = S.money, s0 = S.stats.saleTotal, c0 = S.stats.costTotal, r0 = performance.now(), dpt = () => S.stats.deptCost || 0;
  const AB_MIN = 450, abSet = p => { $('awayBar').style.width = Math.min(p, 100 * (performance.now() - r0) / AB_MIN) + '%'; };   /* v2.59：一瞬で終わっても、バーは約1.4秒かけて伸びるのを見せる（キノメノ） */   /* v2.87：一瞬で終わる時は約0.45秒で描き切る（前は1.4秒・キノメノ「もっと早く」） */
  const hm = (S.stats.months || []).slice(-3); let cushion = false;   /* v2.52：中断前に実際に遊んだ直近3か月（見積もりの基準） */
  // 本当に計算する時間（ゲームの秒）：2分以下の放置は全部。それより長い時は放置の2%（最小2分・最大5分）
  let exact = window.__awayExactForce || (sec <= BAL.awayExact ? sec : clamp(sec * BAL.awayRatio, BAL.awayExact, BAL.awayMax));
  let done = 0, half = null, awayStp = 20; simStep = BAL.awayStep;
  while (done < exact) {
    const t0 = performance.now();
    while (done < exact && performance.now() - t0 < 45) {
      const st = Math.min(awayStp, exact - done), t1 = performance.now(); sim(st); done += st;
      if (performance.now() - t1 > 40 && awayStp > 2) awayStp = Math.max(2, awayStp / 2);   /* v2.59：大きな工場で1回が長すぎると、その間バーが描かれない → 刻みを細かく */
      if (!half && done >= exact / 2) half = { t: done, m: S.money, s: S.stats.saleTotal, c: S.stats.costTotal, d: dpt() };   // 後ろ半分の始まり
    }
    if (!window.__awayExactForce && sec > BAL.awayExact && done >= 60 && done < exact && performance.now() - r0 > 6000) { exact = done; half = half && half.t < done ? half : null; }   /* v2.54：大きな工場（iPhoneなど）では、きちんと計算する部分を実際の6秒までに（残りは直近の月の売上で見積もる） */
    abSet(sec > exact ? 85 * done / exact : 100 * done / sec);   /* v2.52：見積もりがある時は、きちんと計算する部分を85%までに広げて見せる（前は2〜5%で止まって、いきなり100%） */
    const el = (performance.now() - r0) / 1000;
    if (el > 0.6 && done < exact) $('awayEta').textContent = T.awayEta(Math.max(1, Math.ceil(el / done * (exact - done))));   // 完了まで あと約○秒
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));   /* v2.59：必ず1回描いてから続ける（前は setTimeout だけで、真っ黒のまま描かれず、最後に100%で急に出た） */
  }
  const rest = sec - exact;
  if (rest > 0) {   // 残りは見積もり：計算した時間の後ろ半分の、1秒あたりのお金・売上・経費で進める（戻った直後のいつもどおりでない動きは使わない）
    const h = half && exact - half.t > 1 ? half : { t: 0, m: m0, s: s0, c: c0, d: 0 }, span = exact - h.t, dd = dpt() - h.d;
    // 部署の買い物（強化・売値アップ）は、続けて伸ばさず、見積もりの間も5秒ごとに本当に買わせる（買った強化や売値は本当に上がる）
    let ds = (S.stats.saleTotal - h.s) / span;
    const dc = (S.stats.costTotal - h.c - dd) / span; let fixed = ds - (S.money - h.m + dd) / span;   // 部署の買い物以外の出費（給料など）
    if (hm.length) {   /* v2.52：計算した1〜2.5分だけだと、トラックが戻らない窓では売上0・給料だけになり、赤字に見積もっていた。直近の月の売上の平均を主に、今の給料を引く */
      const dsM = hm.reduce((a, m) => a + (m.sale || 0), 0) / hm.length / TUNE.month;
      const free = S.co0 && coLv() < 2, wage = free ? 0 : S.workers.reduce((a, w) => a + wageOf(w), 0) * (sk('black') ? 0.8 : 1) * TUNE.wage / TUNE.month;
      ds = 0.8 * dsM + 0.2 * ds; fixed = wage;
    }
    { const ag = avgGross(); if (ag !== null && ds - fixed < 0 && ag / TUNE.month > ds - fixed) { ds = ag / TUNE.month + fixed; window.__awayAvg = ag; } }   /* v3.17：直近3か月＋計算した数分が赤字なら、24ヶ月平均の粗利と比べて良いほうを使う（キノメノ：大量に雇った直後でも大丈夫。これがマイナスなら赤字でも納得） */
    const roots = ROOT_ORDER.filter(r2 => S.sold['@' + r2]), lvSum = () => roots.reduce((a, r2) => a + priceLv(r2), 0);
    let left = rest, lv0 = lvSum(), short = false;
    let tick = performance.now();
    const wageSec = S.co0 && coLv() < 2 ? 0 : S.workers.reduce((a, w) => a + wageOf(w), 0) * (sk('black') ? 0.8 : 1) * TUNE.wage / TUNE.month;   // v2.65：見積もりの間の給料も数える
    while (left > 0) {
      if (performance.now() - tick > 12) { abSet(85 + 15 * (1 - left / rest)); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); tick = performance.now(); }   /* 残りの15%も少しずつ伸ばす */
      const st = Math.min(5, left); left -= st;
      { const dm = (ds - fixed) * st, fl = Math.min(S.money, 0); if (dm < 0 && S.money + dm < fl) short = true; S.money = dm < 0 ? Math.max(S.money + dm, fl) : S.money + dm; }   /* v2.52：赤字を延ばして資金をマイナスにしない（本当は給料が払えず人がやめて止まる。前は何時間分も赤字が積み上がった） */
      S.stats.saleTotal += ds * st; S.stats.costTotal += dc * st; S.time += st; life().wage += wageSec * st;
      autoDepts();
      const lv1 = lvSum(); if (lv1 > lv0 && roots.length) { ds *= Math.pow(BAL.priceUpMul, (lv1 - lv0) / roots.length); lv0 = lv1; }   // 営業部が売値を上げた分、売上も上がる
    }
    if (short) { S.money += BAL.awayCushion; cushion = true; addHist(tx().awayCushion(fmt(BAL.awayCushion))); }   /* v2.52：赤字で資金が尽きた時は、0から始めるのは気の毒なので +5,000 */
    S.month = Math.floor(S.time / TUNE.month);   // 給料は見積もりに入っているので、ここでは払わない
    updateResearch(rest);   // 研究は時間どおり進む（研究員の速さで）
    drillsAway(rest);       // ドリルも、その力で掘り進む（残り時間の表示どおり）
    if (S.boost.priceT > 0) S.boost.priceT = Math.max(0, S.boost.priceT - rest);
    { const w0 = parseFloat($('awayBar').style.width) || 0, tf = performance.now(), dur = Math.max(120, AB_MIN - (tf - r0)); for (;;) { const q = Math.min(1, (performance.now() - tf) / dur); $('awayBar').style.width = (w0 + (100 - w0) * q) + '%'; if (q >= 1) break; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); } }   /* v2.52：最後も一瞬で埋めず、少しかけて伸ばす。v2.59：始めから1.4秒より早くは埋まらない */
  }
  if ((parseFloat($('awayBar').style.width) || 0) < 100) { const w0 = parseFloat($('awayBar').style.width) || 0, tf = performance.now(), dur = Math.max(120, AB_MIN - (tf - r0)); for (;;) { const q = Math.min(1, (performance.now() - tf) / dur); $('awayBar').style.width = (w0 + (100 - w0) * q) + '%'; if (q >= 1) break; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); } }   /* v2.59：短い留守（全部きちんと計算）でも、伸びるのを見せる */
  $('awayBar').parentNode.classList.add('done');   /* v2.58：できたら、バーの色が液体のように青へ変わる（消さない） */
  simStep = SUB_SEC; S.pops = []; catchBusy = false; if (window.SND && SND.busy) SND.busy(false);   /* v2.98：終わったら曲を頭からフェードイン */ box.classList.remove('calc'); $('awayEta').textContent = ''; last = performance.now();
  sfxAway(); $('awayMsg').textContent = T.awayDone(fmtDur(sec), S.stats.saleTotal - s0, S.money - m0) + (cushion ? String.fromCharCode(10) + T.awayCushion(fmt(BAL.awayCushion)) : '');
  $('awayOk').hidden = false;
  addHist(T.hAway(fmtDur(sec)));
  autoSave();
}

// ---- 道（地上とつながった空きマス）と作業員の移動 ----
const NB = Object.values(DIRS);
let pathCache = { ver: -1, prev: null, dist: null };
// 事務所から、空いたマスをたどる（距離つき）
// 1マス動くのにかかる時間（横＝1。縦ははしごで遅い。エレベーターのあるマスの縦はとても速い）
let elevVer = 0;
function stepTime(k, nk, dy) {
  if (!dy) return 1;
  const v = BAL.walkH / BAL.walkV;
  return (S.elev[k] && S.elev[nk]) ? v / BAL.elevSpeed : v;
}
// かかる時間がいちばん短い道（小さな盤面なので、ふつうのダイクストラ）
function timeSearch(fromK, toK) {
  const dist = new Map([[fromK, 0]]), prev = new Map(), heap = [[0, fromK]];
  const push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p2 = (i - 1) >> 1; if (heap[p2][0] <= heap[i][0]) break; [heap[p2], heap[i]] = [heap[i], heap[p2]]; i = p2; } };
  const pop2 = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r2 = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r2 < heap.length && heap[r2][0] < heap[m][0]) m = r2; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, k] = pop2();
    if (d > dist.get(k)) continue;
    if (k === toK) break;
    const c = cOf(k), r = rOf(k);
    for (const [dx, dy] of NB) {
      const nc = c + dx, nr = r + dy;
      if (!inB(nc, nr) || blk(nc, nr) !== null) continue;
      const nk = key(nc, nr), nd = d + stepTime(k, nk, dy);
      if (!dist.has(nk) || nd < dist.get(nk)) { dist.set(nk, nd); prev.set(nk, k); push(nd, nk); }
    }
  }
  return { dist, prev };
}
function officeMap() {
  if (pathCache.ver === S.digVer + elevVer * 1e7) return pathCache;
  const { dist, prev } = timeSearch(OFFICE_K, -1);
  pathCache = { ver: S.digVer + elevVer * 1e7, prev, dist };
  return pathCache;
}
function pathFromOffice(toK) {
  const { prev, dist } = officeMap();
  if (!dist.has(toK)) return null;
  const p = [];
  for (let k = toK; k !== OFFICE_K; k = prev.get(k)) p.push(k);
  return p.reverse();
}
function pathBetween(fromK, toK) {
  if (fromK === toK) return [];
  const { dist, prev } = timeSearch(fromK, toK);
  if (!dist.has(toK)) return null;
  const p = []; for (let x = toK; x !== fromK; x = prev.get(x)) p.push(x);
  return p.reverse();
}
const wKey = w => key(clamp(Math.floor(w.x), 0, COLS - 1), Math.max(0, Math.floor(w.y)));
// 持ち場の場所（マス）
function postKey(p) {
  if (p.type === 'lab') return key(labC(), YARD_R);
  if (p.type === 'fac') return key(p.c, YARD_R);
  if (p.type === 'fork') return key(clamp(Math.floor(p.x), 0, COLS - 1), YARD_R);
  if (p.type === 'truck') return key(BED, YARD_R);
  return stationKey(p);
}
function postAlive(p) {
  if (p.type === 'lab') return S.lab.built;
  if (p.type === 'fac') return S.fac.includes(p);
  if (p.type === 'fork') return S.forks.includes(p);
  if (p.type === 'truck') return S.fleet.includes(p);
  return stationKey(p) >= 0;
}
// その持ち場で今働いている（運転している）作業員
const opOf = p => (p && p.op ? S.workers.find(w => w.id === p.op && w.target === p && (w.state === 'work' || w.state === 'drive')) : null);
let stKeyMap = new Map(), stKeyStamp = '';
function stationKey(s) {
  let k = stKeyMap.get(s);
  if (k !== undefined && S.st.get(k) === s) return k;   // 表のとおり
  const stamp = S.st.size + ':' + S.stVer;
  if (k === undefined && stamp === stKeyStamp) return -1;   // 表を作ったあと何も変わっていない＝置いた物ではない
  stKeyMap = new Map(); for (const [k2, v] of S.st) stKeyMap.set(v, k2); stKeyStamp = stamp;   // 作り直す（動いた・増えた・減った）
  k = stKeyMap.get(s); return k === undefined ? -1 : k;
}

// 1マスずつ歩く（横は速く、縦ははしごでゆっくり）
const inLift = w => w.elevT !== undefined && S.time - w.elevT <= 0.25;   // v2.28：いまエレベーターで縦に動いている（体力が減らない）
function walk(w, dt) {
  while (w.path.length && dt > 0) {
    const k = w.path[0], tx_ = cOf(k) + 0.5, ty = rOf(k) + 0.5;
    const ddx = tx_ - w.x, ddy = ty - w.y;
    if (Math.abs(ddx) < 1e-3 && Math.abs(ddy) < 1e-3) { w.path.shift(); continue; }
    const vert = Math.abs(ddy) > Math.abs(ddx), inElev = vert && (S.elev[k] || S.elev[wKey(w)]);
    if (inElev) { if (S.time - (w.elevT || -9) > 1) sfx('elev', w.x, w.y, null, () => [w.x, w.y]); w.elevT = S.time; }   // エレベーターで縦に動いた時刻（箱を出し続けるため）
    if (vert && !inElev) w.vT = S.time; else if (!vert && Math.abs(ddx) > 0.02) w.vT = -9;   // 縦に歩いた時刻（絵を境目の線へ寄せる）
    else if (!vert && Math.abs(ddx) > 0.02) w.elevT = -9;   // 横に歩き出したら、箱はもう出さない
    const sp = (vert ? BAL.walkV * (inElev ? BAL.elevSpeed : 1) : BAL.walkH) * TUNE.walk * (w.boss ? 1 : BONUS_WALK[bonusLv()]);   // エレベーターのあるマスは、縦がとても速い（ボーナスで少し速い）
    const d = Math.hypot(ddx, ddy), step = sp * dt;
    if (step >= d) { w.x = tx_; w.y = ty; dt -= d / sp; w.path.shift(); }
    else { w.x += ddx / d * step; w.y += ddy / d * step; dt = 0; }
  }
  return w.path.length === 0;
}

let bossChk = { t: 0, bad: 0, x: 0, y: 0, still: 0 };
function bossCall() {   /* v2.52：事務所の前に呼ぶ（現場に出る形になる）。「なに？」と言って少し立ち止まる */
  const b = bossOf(), T = tx(); if (!b || S.tut) return;
  S.bossWork = true; bossHome(b); b.x = OFFICE_C + 1.42; followObj = null; followWait = null;
  closePanels(); closePop(); jumpTo({ c: OFFICE_C, r: YARD_R });
  b.callUntil = performance.now() + 2300; b.bub = { text: T.bossWhat, until: performance.now() + 1800 };
  updateUI();
}
function bossFind() {   /* v2.51：社長をさがす（いない時は事務所の前に呼ぶ） */
  const b = bossOf(), T = tx(); if (!b) return;
  closePanels(); closePop(); updateUI();
  if (bossBad(b)) { bossHome(b); jumpTo({ c: OFFICE_C, r: YARD_R }); say(T.bossCalled, 3500); return; }
  if (['idle', 'rest', 'off'].includes(b.state) || !S.bossWork) { jumpTo({ c: OFFICE_C, r: YARD_R }); say(T.bossInOff, 3000); return; }
  if (b.state === 'drive' && b.target && b.target.type === 'truck') { jumpTo({ c: Math.max(0, BED), r: YARD_R }); say(T.bossInTruck, 3000); return; }
  if (b.state === 'drive' && b.target && b.target.type === 'fork') { jumpTo({ c: Math.floor(b.target.x || 0), r: YARD_R }); say(T.bossInFork, 3000); return; }
  followObj = b; followWait = null; say(T.followOn, 2500);
}
function bossBad(b) {   /* v2.51：社長がどこにもいない（持ち場が消えた・地図の外・歩けずに止まっている） */
  if (!isFinite(b.x) || !isFinite(b.y) || b.x < 0 || b.x > COLS || b.y < 0) return true;
  if ((b.state === 'work' || b.state === 'drive' || b.state === 'toWork') && (!b.target || !postAlive(b.target))) return true;
  return false;
}
function bossHome(b) {   /* 事務所の前へ戻す */
  if (b.target && b.target.op === b.id) b.target.op = null;
  b.target = null; b.state = 'idle'; b.path = []; b.lastLook = -9; b.x = OFFICE_C + 1; b.y = YARD_R + 0.5; bossChk.bad = 0; bossChk.still = 0;
}
function bossGuard(dt) {
  bossChk.t += dt; if (bossChk.t < 2) return; const d = bossChk.t; bossChk.t = 0;
  const b = bossOf(); if (!b || S.tut || !S.bossWork || S.bossFork) { bossChk.bad = 0; bossChk.still = 0; return; }
  const moving = /^to/.test(b.state) && b.state !== 'toVend';
  if (moving && Math.abs(b.x - bossChk.x) + Math.abs(b.y - bossChk.y) < 0.01) bossChk.still += d; else bossChk.still = 0;
  bossChk.x = b.x; bossChk.y = b.y;
  if (bossBad(b) || bossChk.still > 20) bossChk.bad++; else bossChk.bad = 0;
  if (bossChk.bad >= 2) bossHome(b);
}
function updateWorkers(dt) {
  bossGuard(dt);
  { const dw = S.workers.find(w => w.dog), hasStaff = S.workers.some(isStaff);   // v3.15：人を雇ったら、犬は地上へ戻る（v3.17：雇って3秒後に引き継ぎ）
    if (dw) { if (!hasStaff) delete dw.leaveAt; else if (dw.leaveAt === undefined) dw.leaveAt = S.time + 3; else if (S.time >= dw.leaveAt) dogLeave(dw); }
    if (S.dogAt !== undefined) { if (hasStaff || dw) delete S.dogAt; else if (S.time >= S.dogAt) { delete S.dogAt; dogJoin(); } }   /* v3.17：社長だけになって10秒後に犬が来る */ }
  let taken = null, facN = null, labN = 0;
  const busyMake = () => {   // 暇な人が持ち場を探す時だけ作る（毎回は作らない）。地上施設は数人まで
    const busyW = S.workers.filter(w => w.target && (w.state === 'toWork' || w.state === 'work' || w.state === 'drive'));
    taken = new Set(busyW.map(w => w.target));
    facN = new Map(); for (const w of busyW) if (w.target.type === 'fac') facN.set(w.target, (facN.get(w.target) || 0) + 1);
    labN = busyW.filter(w => w.target === S.lab).length; taken.delete(S.lab);
  };
  const vks = [...Object.keys(S.vends || {}), ...typeList('mach').filter(isPost).map(m => String(stationKey(m))).filter(k => k !== '-1')];   /* v2.78：詰所の中の自販機も */
  for (const w of S.workers) {
    const maxS = maxStamina(w);
    if (!(w.stamina <= maxS)) w.stamina = maxS;   /* v2.69：体力は上限まで（セーブカードの読み込みで 1e9 のままになっていた・数でない値も） */
    else if (!(w.stamina >= 0)) w.stamina = 0;
    if (w.dog) w.stamina = maxS;   // v3.15：手伝いの犬は体力が無限（休まない・自販機に寄らない）
    if (vks.length && isStaff(w) && w.stamina < maxS * 0.6 && S.time - (w.vendT || -99) > 60 && (w.state === 'toWork' || w.state === 'work' || w.state === 'toRest')) {   // 43：自販機で一息
      const wc = Math.floor(w.x), wr = Math.floor(w.y);
      const vk = vks.find(k => Math.abs(cOf(+k) - wc) <= 1 && Math.abs(rOf(+k) - wr) <= 1 && S.workers.filter(o => o.vend && o.vend.k === +k).length < 3), vp = vk !== undefined && pathBetween(wKey(w), +vk);
      if (vp) {   // v2.07：その場で飲まず、自販機まで寄る（持ち場は一度はなれる）
        if (w.target && w.target.op === w.id) w.target.op = null;
        w.vendT = S.time; w.target = null; w.path = vp; w.state = 'toVend'; w.vend = { k: +vk, t: 0 };
      }
    }
    if (w.boss && S.tut) continue;   // はじめの手順の間、社長は手順どおりに動く
    if (w.boss && w.callUntil) { if (performance.now() < w.callUntil) continue; delete w.callUntil; }   /* v2.52：呼ばれて「なに？」の間は立ち止まる */
    if (w.boss && S.bossFork && !tripGather) { w.state = 'drive'; w.target = S.bossFork; w.path = []; w.x = S.bossFork.x; w.y = YARD_R + 0.5; continue; }   // 社長は材料運び専属
    if (w.boss && !S.bossWork) {   // 社長が作業しない：事務所（屋上・窓）にいる
      if (w.target) { if (w.target.op === w.id) w.target.op = null; w.target = null; }
      w.state = 'off'; w.path = []; w.stamina = maxS; w.x = OFFICE_C + 1; w.y = YARD_R + 0.5;
      continue;
    }
    if (w.boss && w.state === 'off') { w.state = 'idle'; w.lastLook = -9; }
    if (tripGather && w.state !== 'rest' && w.state !== 'toRest' && w.state !== 'off') goRest(w);   // 集合：歩いて事務所へ
    // 持ち場が無くなった → 戻る
    if (w.target && !postAlive(w.target)) {
      if (w.target.op === w.id) w.target.op = null;
      w.target = null;
      if (w.state === 'toWork' || w.state === 'work' || w.state === 'drive') goRest(w);
    }
    const __p = window.__prof, __t0 = __p ? performance.now() : 0, __st = w.state;   /* 試験用：状態ごとの重さ */
    try {
    switch (w.state) {
      case 'idle': {
        if (S.time - (w.lastLook || -9) < (fpsCtl.lite >= 2 ? 1.5 : 0.5)) break;   // 重い時は、持ち場を探す回数を減らす（人ごとに時刻がずれているので、同じ時に集中しない）
        w.lastLook = S.time;
        if (!taken) busyMake();
        const { dist } = officeMap();
        let best = null, bd = Infinity; const waitT = [];   /* v2.58：優先の順＝出発できるトラック＞フォークリフト＞材料のそろった機械＞積み込み待ちのトラック（キノメノ58） */
        // Lv2以上は、地上・上級勤務（研究所・フォークリフト・トラック）を先に
        if (w.sup && !w.boss) { const pp = postFor(w); if (pp && pp !== w.leftFrom) best = pp; }   /* v2.78：監督は詰所を先に */
        if (!best && w.lv >= BAL.advLv) {
          const adv = [];
          if (S.lab.built && labN < labSeats()) adv.push(S.lab);   // 研究所：研究の数だけ席
          for (const f of S.forks) adv.push(f);
          for (const t of S.fleet) if (truckCall(t)) (truckReady(t) ? adv.push(t) : waitT.push(t));   // v2.23：半分から呼ぶ   // v1.88：出発できるトラックにだけ乗りに行く（荷待ちは暇）
          for (const p of adv) { if (p === w.leftFrom || p !== S.lab && taken.has(p) || p.type === 'fork' && p.state === 'idle' && !p.load.length && dockTotal() < 5) continue; const d0 = dist.get(postKey(p)), d = d0 === undefined ? undefined : d0 - (p.type === 'truck' ? 200 : 0); if (d !== undefined && d < bd) { bd = d; best = p; } }
        }
        if (!best && w.lv < BAL.advLv) {   // v1.05：フォークリフトは運転手がいないと止まるので、Lv1の人も、運ぶ物がある時は乗る
          for (const f of S.forks) { if (f === w.leftFrom || taken.has(f) || opOf(f) || !(f.load.length || dockTotal() >= 5 || hcYardJob())) continue; const d = dist.get(postKey(f)); if (d !== undefined && d - 60 < bd) { bd = d - 60; best = f; } }
          for (const t of S.fleet) { if (t === w.leftFrom || !truckCall(t) || taken.has(t) || opOf(t)) continue; if (!truckReady(t)) { waitT.push(t); continue; } const d = dist.get(postKey(t)), bon = 200; if (d !== undefined && d - bon < bd) { bd = d - bon; best = t; } }   // v2.23：満タンに近いほど先   // v1.39：トラックも運転手が要る
        }
        const advBest = best;
        if (!best) for (const [k, st] of S.st) {
          if (!isStation(st) || taken.has(st) || st === w.leftFrom) continue;
          const need = workNeed(st); if (need <= 0) continue;   // v2.23：仕事の無い持ち場は候補にしない（前は近くの「材料の無い機械」が選ばれてから捨てられ、資源の流れるコンベアがあっても待機していた）
          const d = dist.get(k);
          if (d === undefined) continue;
          const sc = d - need * 3 - (st.prio === undefined ? (isBelt(st) ? 0 : 1) : st.prio) * 40;   // 小さいほど先に行く（コンベアは後回し）
          if (sc < bd) { bd = sc; best = st; }
        }
        if (!advBest) for (const f of S.fac) {   // 地上の施設（上級勤務に決まった人は除く）
          const fn = facN.get(f) || 0;
          if (fn >= facSlotsOf(f) || f === w.leftFrom || workNeed(f) <= 0) continue;   // v2.23：仕事の無い施設は候補にしない
          const d = dist.get(postKey(f));
          if (d === undefined) continue;
          const sc = d - workNeed(f) * 3 - (f.prio === undefined ? 1 : f.prio) * 40;
          if (sc < bd) { bd = sc; best = f; }
        }
        if (!best) for (const t of waitT) { if (t === w.leftFrom || taken.has(t) || opOf(t)) continue; const d0 = dist.get(postKey(t)); if (d0 === undefined) continue; const d = d0 - 70 * truckWant(t); if (d < bd) { bd = d; best = t; } }   /* v2.58：積み込み待ちのトラックは、ほかに仕事が無い時だけ */
        // v1.78：仕事の無い持ち場（材料の無い機械・空のコンベア・止まったドリルなど）には行かない。行く所が無ければ事務所に戻って待つ（うろうろしない）
        if (best && best !== S.lab && best.type !== 'fork' && best.type !== 'truck' && workNeed(best) <= 0) best = null;
        if (!best && wKey(w) !== OFFICE_K && !w.boss) { w.path = pathBetween(wKey(w), OFFICE_K) || []; if (w.path.length) w.state = 'toIdle'; }
        if (best) {
          w.target = best; if (best !== S.lab) taken.add(best); else labN++; if (best.type === 'fac') facN.set(best, (facN.get(best) || 0) + 1);
          w.path = (wKey(w) === OFFICE_K ? pathFromOffice(postKey(best)) : pathBetween(wKey(w), postKey(best))) || [];   // 今いる所から
          w.state = 'toWork';
          w.leftFrom = null;   /* v2.84：「別の仕事へ」で離れた所は、ほかの仕事に決まるまで選ばない（前は1回探すと忘れて、同じ所へ戻ることがあった） */
        }
        break;
      }
      case 'toVend':   // v2.07：自販機へ歩く
        if (!w.vend || !vendOk(w.vend.k)) { w.vend = null; w.state = 'idle'; w.lastLook = -9; break; }
        if (walk(w, dt)) { w.state = 'vend'; w.vend.t = 0; }
        break;
      case 'vend': {   // v2.07：自販機の前で1秒ほど飲む → +100・ぷはー → 仕事へ戻る
        const vk = w.vend && w.vend.k;
        if (vk === undefined || !vendOk(vk)) { w.vend = null; w.state = 'idle'; w.lastLook = -9; break; }
        w.vend.t += dt;
        if (w.vend.t >= 1) {
          w.stamina = Math.min(maxS, w.stamina + maxS * 0.25); earn(100, cOf(vk) + 0.5, rOf(vk) + 0.3); addRev('f:vend', 100); lifeFac('vend');
          if (!catchBusy && !autoBusy) { const hit = Math.random() < 0.03; sfx('gashan', cOf(vk) + 0.5, rOf(vk) + 0.5); setTimeout(() => { if (S.workers.includes(w)) bubble(w, hit ? tx().vendHit : tx().vendLine); sfx(hit ? 'win' : 'puha', cOf(vk) + 0.5, rOf(vk) + 0.5); }, hit ? 380 : 650); }   /* v3.01：吹き出しも音と同じ時に（前は がしゃん と同時に出ていた） */   /* v2.97：ぷはーは収入の音のあと */   /* v2.95：売れた時に がしゃん、少しして ぷはー */   // v2.38：まれに当たり（効果は同じ）
          w.vend = null; w.state = 'idle'; w.lastLook = -9;
        }
        break;
      }
      case 'toWork': {
        if (!inLift(w)) w.stamina = Math.max(0, w.stamina - dt * BAL.walkDrain * drainMul());   /* v3.17：歩く間も疲れやすく（前は0.3） */   // v2.28：エレベーターに乗っている間は疲れない
        const stK = postKey(w.target);
        if (isPost(w.target) && !w.sup) { leavePost(w); break; }   /* v2.78：降格した人は詰所へ向かわない */
        if (w.stamina <= 0) { goRest(w); break; }   /* v2.54：向かう途中で体力が尽きたら、その場で休憩へ引き返す */
        if (w.target.type === 'truck' && w.target.phase !== 'here') { goRest(w); break; }   // トラックが出てしまった
        if (walk(w, dt)) {
          if (wKey(w) === stK) { w.state = w.target.type === 'fork' || w.target.type === 'truck' ? 'drive' : 'work'; w.target.op = w.id; }
          else w.path = pathBetween(wKey(w), stK) || [];      // 持ち場が動いた → 追いかける
        }
        break;
      }
      case 'work': {   // ドリル・機械・研究所
        const stK = postKey(w.target);
        if (wKey(w) !== stK) {
          if (!w.path.length) w.path = pathBetween(wKey(w), stK) || [];
          walk(w, dt);
        }
        w.target.op = w.id;
        if (isPost(w.target) ? !w.sup : (w.sup && (w.supT = (w.supT || 0) + dt) > 5 && !(w.supT = 0) && postFor(w))) { leavePost(w); break; }   /* v2.78：降格した人は詰所を出る・監督は空いた詰所へ */
        if (!inLift(w)) w.stamina -= dt * drainMul() * decoCalm(w);   // v1.79：近くに飾りがあると、少し減りにくい・v2.28：エレベーターに乗っている間は疲れない
        if (wKey(w) === stK && (w.target === S.lab ? S.researches.length > 0 : workNeed(w.target) > 0)) gainExp(w, dt);   // 着いていて、仕事がある時だけ
        if (w.stamina <= 0) { w.stamina = 0; goRest(w); break; }
        if (w.target === S.lab && S.workers.filter(o => o.target === S.lab && o.state === 'work').length > labSeats()) { leavePost(w); break; }   // 研究が減って席が余った
        // 暇な持ち場（材料が無い機械・止まったドリル・液体の無い施設）に8秒いたら、仕事のある空いた持ち場へ移る
        if (w.target.type !== 'lab') {
          const sig = progSig(w.target);   // 進み具合が変わらない＝先が詰まって止まっている
          if (sig !== w.pSig) { w.pSig = sig; w.pT = 0; } else if (wKey(w) === stK) w.pT = (w.pT || 0) + dt;
          w.idleT = workNeed(w.target) <= 0 || (sig && w.pT > (w.target.type === 'drill' ? Math.max(4, drillIv(w.target) * 3) : 4)) ? (w.idleT || 0) + dt : 0;
          if (w.idleT > (w.boss ? 1 : [8, 5, 3, 2][sk('bored')])) { w.idleT = 0; if (betterPost(w)) leavePost(w); break; }   // v0.98：最速2秒（せわしなくない）。社長は1秒
          // v1.70：社長と、少人数（3人まで）の時は、働いていても3秒ごとに見比べて、ずっと大事な持ち場が空いていれば移る
          if ((w.boss || staffN() <= 3) && wKey(w) === stK) {
            w.prioT = (w.prioT || 0) + dt;
            if (w.prioT > 3) { w.prioT = 0; if (bestFreeNeed(w) > workNeed(w.target) + 3) leavePost(w); }
          }
        }
        break;
      }
      case 'drive': {  // フォークリフト・トラックを運転（乗り物と一緒に動く）
        const v = w.target;
        v.op = w.id;
        if (v.type === 'fork') {
          w.x = v.x; w.y = YARD_R + 0.5;
          v.idleT = v.state === 'idle' && !v.load.length ? (v.idleT || 0) + dt : 0;
          if (v.idleT > (staffN() === 0 ? 3 : 8)) { v.idleT = 0; leavePost(w); break; }   // 8秒仕事が無ければ降りて、ほかの持ち場を探す（v1.74：社長ひとりの時は3秒）
          if (w.boss || staffN() <= 3) { w.prioT = (w.prioT || 0) + dt; if (w.prioT > 3) { w.prioT = 0; if (bestFreeNeed(w) > 6 + 3) { leavePost(w); break; } } }   // v1.93：運んでいる最中のリフトは6。満タンで運転手のいないトラック（10）があれば降りる
        }
        else {
          w.x = BED + 0.5; w.y = YARD_R + 0.5;
          if (v.phase === 'here') {   // v1.74：前は、出荷から戻った空のトラックに乗ったままだった
            const solo = staffN() === 0;
            v.idleT = !truckCall(v) ? (v.idleT || 0) + dt : 0;   // v2.23：積んでいる最中は乗ったまま   // v1.88：満タンを待っている間は暇
            if (v.idleT > (solo ? 1.5 : 3)) { v.idleT = 0; leavePost(w); break; }   // 降りて、ほかの仕事へ（満タンになったら、また乗りに来る）
          }
        }
        w.stamina = Math.max(0, w.stamina - dt * drainMul());
        const vBusy = v.type === 'fork' ? !(v.state === 'idle' && !v.load.length) : (v.phase !== 'here' || S.yard.length > 0);
        if (vBusy) gainExp(w, dt);   // v1.00：乗り物も、暇な時（荷が無く待っているだけ）は経験値が増えない
        if (w.stamina <= 0 && (v.type === 'fork' || v.phase === 'here')) goRest(w);   // トラックは戻ってから降りる
        break;
      }
      case 'toRest':
        if (walk(w, dt)) w.state = 'rest';
        break;
      case 'toShower': {   /* v2.76 シャワー室へ歩く → 着いたら1人分のお湯を使う（無ければ事務所へ） */
        const m = S.st.get(w.shower);
        if (!isShower(m)) { goRest(w); break; }
        if (walk(w, dt)) { if (showerTake(m)) w.state = 'shower'; else { delete w.shower; w.path = pathBetween(wKey(w), OFFICE_K) || []; w.state = 'toRest'; } }
        break;
      }
      case 'shower': {   // 休憩と同じ速さで回復（休憩の時間は要る）
        const m = S.st.get(w.shower);
        if (!isShower(m)) { delete w.shower; w.state = 'idle'; w.lastLook = -9; break; }
        w.stamina = Math.min(maxS, w.stamina + dt * maxS * restRes() / restTime(w));
        if (w.stamina >= maxS) { delete w.shower; w.state = 'idle'; w.lastLook = -9; if (!catchBusy && !autoBusy) { const L = tx().showerLine; bubble(w, L[Math.floor(Math.random() * L.length)]); } }
        break;
      }
      case 'toIdle':   // 休まずに次の持ち場へ（事務所に戻ってから探す）
        if (walk(w, dt)) { w.state = 'idle'; w.lastLook = -9; }
        break;
      case 'rest':
        w.stamina = Math.min(maxS, w.stamina + dt * maxS * restRes() / restTime(w));   /* v2.54：体力0から満タンまで、だれでも・どの会社レベルでも8秒（キノメノ）。研究（福利厚生・屋上庭園）の分だけ速くなる */   // 休みきるまで最低3秒
        if (w.stamina >= maxS && !tripGather && !w.onBus) { w.state = 'idle'; w.lastLook = -9; }   // 集合中は休憩室で待つ（ぎゅうぎゅう）
        break;
    }
    } finally { if (__p) __p['w_' + __st] = (__p['w_' + __st] || 0) + performance.now() - __t0; }
  }
}
// 持ち場を離れて、その場で次の持ち場を探す（休まない）
function leavePost(w) {
  if (w.target && w.target.op === w.id) w.target.op = null;
  w.leftFrom = w.target; w.target = null; w.path = []; w.state = 'idle'; w.lastLook = -9;
}
// ドリル・機械の進み具合（変わらなければ、止まっている）。ほかの持ち場は '' で調べない
function progSig(st) {
  if (isPost(st)) return '';
  if (st.type === 'drill') return 'd' + (st.hit || 0);
  if (st.type === 'machine' && !MACHINES[st.m].src) return 'm' + (st.prog || 0).toFixed(2) + '|' + (st.cur ? st.cur.k || 1 : 0) + '|' + (st.jobs ? st.jobs.length : 0);
  return '';
}
// 仕事があって、まだ誰もいない持ち場があるか（移る価値があるか）
function betterPost(w) {
  const { dist } = officeMap();
  for (const f of S.forks) if (f !== w.target && !opOf(f) && (f.load.length || dockTotal() >= 5 || hcYardJob()) && !S.workers.some(o => o.target === f)) return true;   // 23：運ぶ物があるのに運転手のいないフォークリフト
  for (const t of S.fleet) if (t !== w.target && truckCall(t) && !opOf(t) && !S.workers.some(o => o.target === t)) return true;   // 積んだのに運転手のいないトラック
  for (const [k, st] of S.st) if (isStation(st) && st !== w.target && !opOf(st) && dist.has(k) && workNeed(st) > 0 && !S.workers.some(o => o.target === st)) return true;
  for (const f of S.fac) if (f !== w.target && workNeed(f) > 0 && S.workers.filter(o => o.target === f).length < facSlotsOf(f)) return true;
  return false;
}
// v1.70：まだ誰もいない持ち場の中で、いちばん大事な所の「仕事の多さ」（運転手のいない乗り物は大事）
function bestFreeNeed(w) {
  const { dist } = officeMap(); let best = -99;
  const dockN = Object.values(S.dock).reduce((a2, p2) => a2 + p2.length, 0);
  for (const f of S.forks) if (f !== w.target && !opOf(f) && (f.load.length || dockN >= 5 || hcYardJob()) && !S.workers.some(o => o.target === f)) best = Math.max(best, 9);   // 地上に5個以上たまった時だけ急ぐ
  for (const t of S.fleet) if (t !== w.target && truckCall(t) && !opOf(t) && !S.workers.some(o => o.target === t)) best = Math.max(best, truckReady(t) ? 14 : Math.min(4, Math.round(4 * truckWant(t))));   /* v2.58：出発できるトラック14＞フォークリフト13＞機械（〜12）＞積み込み待ち（〜4） */
  for (const [k, st] of S.st) if (isStation(st) && st !== w.target && !opOf(st) && dist.has(k) && !S.workers.some(o => o.target === st)) best = Math.max(best, workNeed(st));
  for (const f of S.fac) if (f !== w.target && S.workers.filter(o => o.target === f).length < facSlotsOf(f)) best = Math.max(best, workNeed(f));
  return best;
}
// 持ち場の「仕事の多さ」：ドリルは掘っていれば5（ふさがっていれば-30）、機械は中の材料の数（0なら-10）
function workNeed(st) {
  if (isPost(st)) return 5;   /* v2.78：監督の詰所（監督だけが来る） */
  if (st.type === 'drill') return st.off ? -60 : st.stuck ? -30 : 5;
  if (isBelt(st)) {   // コンベア：資源が乗っていれば少しだけ仕事。詰まっていれば（乗る数いっぱい）大きな仕事・地上に近いほど先
    const k2 = stationKey(st), n = beltN.get(k2) || 0; if (!n) return -5;
    return n >= BELT_CAP[st.lv || 0] ? 7 + Math.max(0, 5 - (rOf(k2) - SKY) / 6) : 1;
  }
  // v2.30：温泉は、お湯が少しでもあるか、お客さんがいれば仕事あり（前は5以上。お客さんが使うので5にたまらず、作業員が来なくなっていた）
  if (st.type === 'fac') return st.f === 'vend' || st.f === 'park' ? -10 : st.f === 'hc' || st.f === 'shop' ? (Object.values(st.stock || {}).some(n => n > 0) ? 6 : -10) : (st.f === 'museum' ? Object.keys(S.museum || {}).length > 0 : st.f === 'refinery' ? (st.liq || 0) >= 2 : st.f === 'spa' || st.f === 'power' ? !!st.open : (st.liq || 0) >= 1) ? 8 : -10;
  if (st.type === 'machine' && MACHINES[st.m] && MACHINES[st.m].src) return 1;   // v1.90：横穴は人がいなくても動くので、作業員は後回し
  if (st.type === 'machine') {
    const n = st.cur ? 3 : 0, b = Object.values(st.buf || {}).reduce((a, v) => a + v, 0) + Object.values(st.bags || {}).reduce((a, v) => a + v, 0);
    return n + b > 0 ? Math.min(12, n + b) : -10;
  }
  return 0;
}
function goRest(w) {
  if (w.target && w.target.op === w.id) w.target.op = null;
  w.target = null;
  const op = pathBetween(wKey(w), OFFICE_K);
  w.path = op || [];
  w.state = 'toRest'; delete w.shower;
  if (isStaff(w) && !tripGather && w.stamina < maxStamina(w) * 0.5) { const sh = showerFor(w, op ? op.length : 1e9); if (sh) { w.path = sh.p; w.state = 'toShower'; w.shower = sh.k; } }   /* v2.76：事務所より近いシャワー室があれば、そこで休む */
}
// 雇う：選ばずに「Lv0（人事力でLv1・Lv2）を増員」
function hire() {
  if (staffN() >= offCap(S.office.lv)) { say(tx().full); return; }
  const lv = hireLv(), fee = HIRE_FEE(lv);
  if (S.money < fee) { say(tx().noMoney); return; }
  spend(fee, OFFICE_C + 1, YARD_R);
  addWorker(hireRoll()); sfx('hire');
}
// その レベルの人を1人やめさせる（休んでいる人から）
/* v2.77（34・36・50）監督：作業員から抜擢（掘った岩盤1つにつき2人まで）。青いヘルメット（v2.79）。事務所の監督リストで見る・降格 */
const supMax = () => Math.max(0, (S.stage || 1) - 1) * 2;
const supN = () => S.workers.filter(w => w.sup && !w.boss).length;
function openSupList() {
  const T = tx(), list = $('supList'); $('supHead').textContent = T.supListT(supN(), supMax()); $('supClose').textContent = T.supClose;
  list.replaceChildren();
  const ws = S.workers.filter(w => w.sup && !w.boss);
  if (!ws.length) { const p = document.createElement('div'); p.className = 'sub'; p.textContent = T.supEmpty; list.append(p); }
  for (const w of ws) {
    const row = document.createElement('div'); row.className = 'supRow';
    const cv = document.createElement('canvas'); cv.width = cv.height = 8; cv.getContext('2d').drawImage(SUP_FR[1], 0, 0);
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = `${T.supName}　${T.lv(w.lv)}\n${workerDoing(w)}`;
    const b1 = document.createElement('button'); b1.textContent = T.supSee;
    b1.addEventListener('click', () => { $('supBox').hidden = true; closePanels(); closePop(); if (['idle', 'rest', 'off'].includes(w.state)) { jumpTo({ c: OFFICE_C, r: YARD_R }); say(workerDoing(w), 2500); } else { followObj = w; followWait = null; say(T.followOn, 2500); } updateUI(); });
    const b2 = document.createElement('button'); b2.textContent = T.supDemote;
    b2.addEventListener('click', () => { delete w.sup; openSupList(); });
    row.append(cv, nm, b1, b2); list.append(row);
  }
  $('supBox').hidden = false;
}
function fireLevel(lv) {
  const order = ['rest', 'idle', 'toIdle', 'toRest', 'toWork', 'work', 'drive'];
  const ws = S.workers.filter(w => w.lv === lv && isStaff(w) && !w.sup).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
  if (ws.length) fireWorker(ws[0].id);
}
function dogJoin() {   /* v3.15：手伝いの犬。作業員と同じ動き（Lv0・地上の仕事も）。給料なし・辞めない・体力は無限・雇える人数に数えない。セーブに入る（w.dog） */
  const w = addWorker(0); life().hired--; w.dog = true; delete w.pf; w.stamina = maxStamina(w);
  if (dog.on === 'ground' && !dog.hop && dog.x > OFFICE_C - 1 && dog.x < OFFICE_C + 3) w.x = clamp(dog.x, OFFICE_C + 0.6, OFFICE_C + 1.9);   // 事務所の前にいたら、そこから
  if (followObj === dog) followObj = w;
  const c = S.col || (S.col = {}); if (!c['a:dog']) { c['a:dog'] = 1; colSync(); }
  const msg = tx().dogJoin; say(msg, 7000, 'good'); addHist(msg); sfx('wan', w.x, w.y);
}
function dogLeave(w) {   // 地上へ戻る（事務所から出てきて、いつもの犬に）
  if (w.target && w.target.op === w.id) w.target.op = null;
  S.workers = S.workers.filter(x => x !== w);
  if (followObj === w) followObj = dog;
  Object.assign(dog, { on: 'in', inTo: 'ground', t: 0, dur: 2, goal: null, hop: null, fork: null, mode: 'walk', stay: 20 });
  const msg = tx().dogBack; say(msg, 5000); addHist(msg);
}
function fireWorker(id) {
  const w = S.workers.find(x => x.id === id);
  if (!w || w.boss || w.dog) return;   // 社長はやめない（v3.15：犬も）
  life().quit++;   // v2.65：のべ（やめた人）
  sfx('quit');
  if (w.target && w.target.op === w.id) w.target.op = null;
  S.workers = S.workers.filter(x => x !== w);
}

// ---- 掘削（地上とつながった穴の隣だけ） ----
let digCache = { ver: -1, set: null };
function diggable() {
  if (digCache.ver === S.digVer) return digCache.set;
  const seen = new Set(), q = [];
  for (let r = 0; r < SKY; r++) for (let c = 0; c < COLS; c++) { const k = key(c, r); seen.add(k); q.push(k); }
  while (q.length) {
    const k = q.pop(), c = cOf(k), r = rOf(k);
    for (const [dx, dy] of NB) {
      const nc = c + dx, nr = r + dy;
      if (!inB(nc, nr)) continue;
      const nk = key(nc, nr);
      if (seen.has(nk) || blk(nc, nr) !== null) continue;
      seen.add(nk); q.push(nk);
    }
  }
  const set = new Set();
  for (const k of seen) {
    const c = cOf(k), r = rOf(k);
    for (const [dx, dy] of NB) {
      const nc = c + dx, nr = r + dy;
      if (inB(nc, nr) && blk(nc, nr) !== null) set.add(key(nc, nr));
    }
  }
  digCache = { ver: S.digVer, set };
  return set;
}
function digAt(c, r) {
  const b = inB(c, r) && blk(c, r);
  if (!b || !diggable().has(key(c, r))) { say(tx().cantDig); return; }
  if (b.mat === 'rock' && false) { say(tx().needDig(rockLv(b.layer))); return; }
  const cost = digCost(b);
  if (S.money < cost) { say(tx().noMoney); return; }
  spend(cost, c + 0.5, r + 0.3);
  row(r)[c] = null; S.digVer++; veinDug(c, r);
  if (b.pocket) makeWell(c, r, b.pocket);
  S.deepest = Math.max(S.deepest, r); checkStage();
}

// ---- 設置・レベル ----
let tool = 'none', machSel = 'kiln', dir = 'right', running = true, speedIdx = 0;

// 値段：ドリル（種類ごと）と機械（種類ごと）は、すでに建っている数だけ「値上がりの倍率」が掛かる
const grows = id => isDrillTool(id) || id.startsWith('m:') || isFacTool(id);
const countOf = id => { if (isFacTool(id)) return S.fac.filter(f => f.f === id).length; let n = 0; for (const s of S.st.values()) if (id.startsWith('m:') ? s.type === 'machine' && s.m === id.slice(2) : s.type === 'drill' && (s.tid || 'drill') === id) n++; return n; };
// v1.90：案内中は、案内で置くように言った物だけ無料（ドリルを買う段のドリル・コンベア6本まで・焼成機の段の仕分けと焼成機・研究所）
function tutFreeId(id) {
  if (!S || S.tutDone) return false;
  if (S.t3 && S.t3.step === 'm1' && !S.tut && (id === 'sort' || id === 'm:kiln' || id === 'conv')) return true;   // v2.46
  if (S.tut && S.tut.step === 'buy' && isDrillTool(id)) return true;
  if (id === 'conv') { let n = 0; for (const x of S.st.values()) if (x.type === 'conv') n++; return n < 6; }
  const st2 = S.tut2 && S.tut2.step;
  return (st2 === 'kiln' && (id === 'sort' || id === 'm:kiln')) || (st2 === 'lab' && id === 'lab');
}
function buildCost(id, back = 0) {
  if (!back && tutFreeId(id)) return 0;
  const base = id.startsWith('m:') ? MACHINES[id.slice(2)].cost : COST[id];
  return grows(id) ? Math.round(base * Math.pow(TUNE.costGrow, Math.max(0, countOf(id) - back))) : base;
}
const idOfSt = s => (s.type === 'machine' ? 'm:' + s.m : s.type === 'drill' ? s.tid || 'drill' : s.type);
function costOf(s) { return buildCost(idOfSt(s), 1); }   // 撤去で戻る額の元（その物の値段）
// 同じ物がもう置いてあるか（同じなら何もしない）
function sameAs(st, dragging, ed) {   // なぞって置く時だけ向きも比べる（タップの上書きは下の物の向きを引き継ぐので、同じ種類なら何もしない）
  if (!st) return false;
  if (st.type === 'drill') return isDrillTool(tool) && (st.tid || 'drill') === tool;
  if (st.type === 'machine') return tool === 'machine' && st.m === machSel && (st.dir === ed || !dragging);
  if (st.type === 'pipe') return tool === 'pipe';
  return st.type === tool && (st.dir === ed || !dragging);
}
// コンベアの向き「オート」：流れ込んでくるコンベアがあれば同じ向きに続ける。なければ隣のコンベア・機械へ流す。どれも無ければ上（地上へ）
function autoDir(c, r) {
  const at = (dx, dy) => (inB(c + dx, r + dy) ? S.st.get(key(c + dx, r + dy)) : null);
  const toMe = (s, dx, dy) => s && s.dir && DIRS[s.dir] && DIRS[s.dir][0] === -dx && DIRS[s.dir][1] === -dy;
  for (const [dx, dy] of Object.values(DIRS)) { const s = at(dx, dy); if (isBelt(s) && toMe(s, dx, dy)) return s.dir; }
  for (const [d, [dx, dy]] of Object.entries(DIRS)) { const s = at(dx, dy); if (s && (isBelt(s) || s.type === 'machine') && !toMe(s, dx, dy)) return d; }
  return 'up';
}
let dragDir = null;   // なぞっている向き（「オート」の時も、なぞった向きが優先）
const effDir = (c, r, dragging) => (dragging && dragDir ? dragDir : dir === 'auto' ? (tool === 'conv' ? autoDir(c, r) : 'right') : dir);
// 道具ごとに、最後に選んだ向き・仕分けの設定を覚える
function memSet(k, v) { S.opts = S.opts || {}; S.opts.dirMem = S.opts.dirMem || {}; S.opts.dirMem[k] = v; }
const memGet = k => ((S.opts || {}).dirMem || {})[k];
// 続けて置くかもしれない道具（選んだまま）。それ以外（ドリル・機械・施設）は1つ置くと選択が外れる
const isDragTool = t => t === 'conv' || t === 'pipe' || t === 'pipeRm' || t === 'elev' || t === 'remove' || t === 'keepin';   // なぞって続けて置ける（なぞっても画面は動かない）
function apply(c, r, dragging, p) {
  if (!inB(c, r) || tool === 'pan' || tool === 'none') return;
  if (!tutCellOk(c, r)) { if (!dragging) tutShake(); return; }   // v1.90：案内で絞っている時は、光っているマスだけ
  if (tool === 'dig') { if (!dragging) digAt(c, r); return; }
  if (tool === 'pipe' || tool === 'pipex' || tool === 'pipeRm') { const wx = p && p.wx !== undefined ? p.wx : c + 0.5, wy = p && p.wy !== undefined ? p.wy : r + 0.5; if (tool === 'pipeRm') pipeRmAt(wx, wy, dragging); else placePipe(wx, wy, dragging); return; }   /* v2.80 */
  const k = key(c, r), s = S.st.get(k);
  if (tool === 'keepin') { if (s && s.type !== 'well') storeAt(k); else if (!dragging) say(tx().keepRule); return; }   /* v2.62（12）保管庫にしまう（尋ねない・なぞってもよい） */
  if (tool === 'remove') {   // コンベア・パイプはそのまま。ほかは尋ねる（なぞっている時は、とばす）
    const ask = f => { if (!dragging) askConfirm(tx().removeQ, () => { f(); updateUI(); }); };
    /* v2.80：パイプは「パイプ撤去」で外す（ふつうの撤去はパイプに触れない） */

    if (s) { if (isLineLike(s)) removeAt(k); else ask(() => removeAt(k)); }
    else if (S.elev[k]) ask(() => removeElev(k));
    else if (S.lamps[k]) ask(() => removeLamp(k));
    else if ((S.decos || {})[k]) ask(() => removeDeco(k));
    else if ((S.vends || {})[k]) ask(() => { delete S.vends[k]; const back = Math.floor(COST.vend / 2); S.money += back; pop('+' + back, c + 0.5, r + 0.3, 'sale'); });
    else if (r === YARD_R && facAt(c)) { const f0 = facAt(c); ask(() => removeFac(f0)); }
    else if (r === YARD_R && c === YARD_C && YARD_C >= 0) ask(removeYard);
    else if (r === YARD_R && S.lab.built && isLab(c, r)) ask(removeLab);   // v2.46
    return;
  }
  if (tool === 'yard') {   // トラックヤードを置く（マップに1つ）
    if (YARD_C >= 0 || r !== YARD_R || !surfaceFree(c) || c === OFFICE_C || c === OFFICE_C + 1) { if (!dragging) say(tx().cantPlace); return; }
    if (S.money < COST.yard) { say(tx().noMoney); return; }
    spend(COST.yard, c + 0.5, YARD_R); setYard(c);
    if (S.dock[c]) { for (const it of S.dock[c]) S.yard.push(it); delete S.dock[c]; }
    tool = 'none'; S.digVer++; return;
  }
  if (tool === 'vend') {   // 43 自販機コーナー：坑道の空いたマスに置く（物の無いマス）
    if (r < SKY || (S.vends || {})[k]) return;
    if (s || !canPlaceAt(c, r)) { if (!dragging) say(tx().cantPlace); return; }   // v1.98：機械と同じく、坑道の横の土にも置ける
    if (S.money < COST.vend) { if (!dragging) say(tx().noMoney); return; }
    spend(COST.vend, c + 0.5, r + 0.3); if (blk(c, r)) { row(r)[c] = null; S.digVer++; } (S.vends || (S.vends = {}))[k] = 1; return;
  }
  if (tool.startsWith('dc_')) {   // v1.79：飾りの層（照明と同じく、掘ってあるマスなら何の上にも）
    if (r < SKY || (S.decos || {})[k] === tool) return;
    if (blk(c, r) || (s && s.type === 'well')) { if (!dragging) say(tx().cantPlace); return; }
    if (S.money < COST[tool]) { if (!dragging) say(tx().noMoney); return; }
    spend(COST[tool], c + 0.5, r + 0.3); (S.decos || (S.decos = {}))[k] = tool; return;
  }
  if (tool === 'lamp') {   // 照明：別の層に置く（何の上にも置ける）
    if (r < SKY || S.lamps[k]) return;
    if (blk(c, r)) { if (!dragging) say(tx().cantPlace); return; }
    if (S.money < COST.lamp) { if (!dragging) say(tx().noMoney); return; }
    spend(COST.lamp, c + 0.5, r + 0.3); S.lamps[k] = 1; lampVer++; return;
  }
  if (tool === 'elev') {   // エレベーター：ほかの物と別の層に置く（コンベアや機械の上にも置ける）
    if (r < SKY || S.elev[k] || (s && s.type === 'well')) return;
    const ec = Object.keys(S.elev).map(k2 => cOf(+k2)); if (ec.length && !ec.includes(c)) { if (!dragging) say(tx().elevOne); return; }   // 75：エレベーターは1本だけ
    if (s && !dragging) { openPop({ type: 'elevPlace', c, r }); return; }   // 物があるマス：エレベーターを置くか、下の物を見るか
    const b = blk(c, r); if (b && !(diggable().has(k) && !(b.mat === 'rock' && false))) { if (!dragging) say(tx().cantPlace); return; }
    if (S.money < COST.elev) { if (!dragging) say(tx().noMoney); return; }
    spend(COST.elev, c + 0.5, r + 0.3); if (b) { row(r)[c] = null; S.digVer++; }
    S.elev[k] = 1; elevVer++; return;
  }
  if (dragging && tool !== 'conv' && tool !== 'pipe') return;
  if (tool === 'lab' && !facOk()) { say(tx().needLab); return; }
  if (!canPlaceAt(c, r)) {
    if (!dragging) say(tool === 'lab' ? tx().labWhere : r < SKY ? tx().underOnly : tx().cantPlace);
    return;
  }
  const ed = effDir(c, r, dragging);
  if (s && tool === 'conv' && s.type === 'conv') {   // コンベアの上にコンベア：お金はかからず、向きだけ変える（「オート」でタップした時は、そのコンベアを選ぶ）
    if (dir === 'auto' && !dragging) { openPop(s); return; }
    if (s.dir !== ed) { s.dir = ed; S.stVer++; }
    return;
  }
  if (sameAs(s, dragging, ed)) return;
  const cost = placeCost(toolId());
  if (S.money < cost) { if (!dragging) say(tx().noMoney); return; }
  if (isDrillTool(tool) && !dragging) { openPop({ type: 'pend', c, r, dir: 'down', tid: tool }); return; }   // ドリル：仮置き → 向きを選んで「設置する」
  if (!dragging && (tool === 'machine' || tool === 'sort' || tool === 'sort2' || tool === 'tee' || tool === 'cross' || tool === 'tri' || tool === 'branch')) {   // 機械・仕分けなども：仮置き → 向き・選ぶ資源 → 「設置する」
    const pdir0 = s && s.dir && s.type !== 'drill' ? s.dir : ed;
    const f0 = '';   // v2.23：はじめは何も選ばない（選ぶまで振り分けない）
    const pl0 = tutGuided() && S.tut2 && S.tut2.step === 'kiln' ? S.tut2.plan : (S.t3 && S.t3.step === 'm1' && !S.tut ? S.t3.plan : null);   // v1.90：案内中は選択を決めておく
    if (pl0) { const t3p = !!(S.t3 && S.t3.step === 'm1'); if (t3p) sortFold.raw = false; openPop({ type: 'pend', c, r, dir: tool === 'machine' ? pl0.mdir : 'up', tid: toolId(), filter: t3p ? '' : 'soil', side: pl0.side }); return; }   /* v3.11：新しい案内では「土」を自分で選ぶ */
    openPop({ type: 'pend', c, r, dir: pdir0, tid: toolId(), filter: s && s.type === 'sort' ? s.filter : f0, side: s && s.type === 'sort' ? s.side : (memGet('sort.s') || 'left'), a: s && s.type === 'sort2' ? [...(s.a || [])] : [], b: s && s.type === 'sort2' ? [...(s.b || [])] : [], ed: 'a' });
    return;
  }
  if (tool === 'conv' && !dragging && s && s.type === 'conv') {   // もう一度押すと向きが回る（お金はかからない）
    const order = ['up', 'right', 'down', 'left']; s.dir = order[(order.indexOf(s.dir) + 1) % 4]; dir = s.dir; S.stVer++; updateUI(); return;
  }
  if (tool === 'conv' && S.t3 && S.t3.step === 'm1' && !S.tut && S.t3.plan && c === S.t3.plan.rc && r === S.t3.plan.rr) { placeAt(c, r, cost, S.t3.plan.rdir); return; }   // v2.46：戻り道は本線向き
  const pdir = s && s.dir && s.type !== 'drill' && !dragging ? s.dir : ed;   // 上書きは、下の物と同じ向きで置く
  // 上書き：今ある物を撤去（半額戻る）してから置く。コンベア・パイプ以外は確認してから（なぞっている時は上書きしない）
  if (s && !isLineLike(s)) { if (dragging) return; askConfirm(tx().overwriteQ, () => { removeAt(k); placeAt(c, r, cost, pdir); updateUI(); }); return; }
  if (s) removeAt(k);
  placeAt(c, r, cost, pdir);
}
// 仮置きしたドリルを、選んだ向きで設置する
function placePend(pd) {
  if (!isDrillTool(pd.tid)) return placePend2(pd);
  if (!canPlaceAt(pd.c, pd.r) || S.st.has(key(pd.c, pd.r)) && S.st.get(key(pd.c, pd.r)).type === 'drill') { say(tx().cantPlace); return false; }
  const cost = placeCost(pd.tid);
  if (S.money < cost) { say(tx().noMoney); return false; }
  const k = key(pd.c, pd.r);
  if (S.st.has(k) && !isLineLike(S.st.get(k)) && !pd.okOver) { askConfirm(tx().overwriteQ, () => { pd.okOver = true; if (placePend(pd)) closePop(); updateUI(); }); return false; }
  if (S.st.has(k)) removeAt(k);
  spend(cost, pd.c + 0.5, pd.r + 0.3);
  S.stVer++;
  if (blk(pd.c, pd.r)) { row(pd.r)[pd.c] = null; S.digVer++; }   // 土を上書きして置く（中の資源はなくなる）
  S.st.set(k, { type: 'drill', tid: pd.tid, dir: pd.dir, lv: 0, t: 0, hit: -99, op: null, no: (S.drillNo = (S.drillNo || 1) + 1) });
  tool = 'none'; keepTake(k);
  return true;
}
// 仮置きした機械・仕分け・T字路・交差を設置する（今ある物は撤去してから）
function placePend2(pd) {
  const keep = tool; tool = pd.tid.startsWith('m:') ? 'machine' : pd.tid; const keepM = machSel; if (pd.tid.startsWith('m:')) machSel = pd.tid.slice(2);
  const ok = canPlaceAt(pd.c, pd.r); tool = keep; machSel = keepM;
  if (!ok) { say(tx().cantPlace); return false; }
  const cost = placeCost(pd.tid);
  if (S.money < cost) { say(tx().noMoney); return false; }
  const k = key(pd.c, pd.r);
  if (S.st.has(k) && !isLineLike(S.st.get(k)) && !pd.okOver) { askConfirm(tx().overwriteQ, () => { pd.okOver = true; if (placePend(pd)) closePop(); updateUI(); }); return false; }
  if (S.st.has(k)) removeAt(k);
  spend(cost, pd.c + 0.5, pd.r + 0.3); S.stVer++;
  if (blk(pd.c, pd.r)) { row(pd.r)[pd.c] = null; S.digVer++; }   // 土を上書きして置く
  if (pd.tid.startsWith('m:')) { S.st.set(k, { type: 'machine', m: pd.tid.slice(2), dir: pd.dir, lv: 0, buf: {}, bags: {}, cur: null, prog: 0, op: null }); machHint(pd.tid.slice(2)); if (tool === 'machine') tool = 'none'; if (pd.tid === 'm:post' && blk(pd.c + 1, pd.r)) { row(pd.r)[pd.c + 1] = null; S.digVer++; } }   // 機械は1つ置いたら選択を外す
  else if (pd.tid === 'sort') S.st.set(k, { type: 'sort', dir: pd.dir, lv: 0, filter: pd.filter, filters: pd.filters || [], side: pd.side, inv: !!pd.inv });
  else if (pd.tid === 'sort2') S.st.set(k, { type: 'sort2', dir: pd.dir, lv: 0, a: [...(pd.a || [])], b: [...(pd.b || [])] });   // v2.23 両側振り分け
  else S.st.set(k, pd.tid === 'branch' ? { type: 'branch', dir: pd.dir, lv: 0, side: pd.side || 'right' } : { type: pd.tid, dir: pd.dir, lv: 0 });
  dir = pd.dir; memSet(pd.tid, pd.dir);   // 次に置く時も同じ向きから（道具ごとに覚える）
  if (pd.tid === 'sort') { memSet('sort.f', pd.filter); memSet('sort.s', pd.side); }
  keepTake(k);
  return true;
}
function placeAt(c, r, cost, pdir = dir) {
  const k = key(c, r);
  spend(cost, c + 0.5, r + 0.3);
  if (tool === 'lab' || isFacTool(tool)) { sfx('build', c, r); if (window.SND) setTimeout(() => sfx('shopOpen', c, r), 1100); } else sfx('place', c, r);   /* v2.90：施設は工事の音 → 開店のベル。ほかは「どしゃ」 */
  if (tool === 'lab') { S.lab.built = true; S.lab.c = c; tool = 'none'; say(tx().labBuilt); addHist(tx().labBuilt); return; }
  if (isFacTool(tool)) { S.fac.push({ type: 'fac', f: tool, c, op: null, t: 0, lv: 0 }); addHist(tx().facBuilt(tx().fac[tool])); tool = 'none'; return; }
  S.stVer++;
  if (blk(c, r)) { row(r)[c] = null; S.digVer++; }   // 土を上書きして置く（中の資源はなくなる）
  if (isDrillTool(tool)) S.st.set(k, { type: 'drill', tid: tool, dir: 'down', lv: 0, t: 0, hit: -99, op: null, no: (S.drillNo = (S.drillNo || 1) + 1) });
  else if (tool === 'sort') S.st.set(k, { type: 'sort', dir: pdir, lv: 0, filter: 'iron', side: 'left' });
  else if (tool === 'sort2') S.st.set(k, { type: 'sort2', dir: pdir, lv: 0, a: [], b: [] });
  else if (tool === 'machine') { S.st.set(k, { type: 'machine', m: machSel, dir: pdir, lv: 0, buf: {}, bags: {}, cur: null, prog: 0, op: null }); machHint(machSel); if (machSel === 'post' && blk(c + 1, r)) { row(r)[c + 1] = null; S.digVer++; } tool = 'none'; }   // 機械は1つ置いたら選択を外す
  else S.st.set(k, { type: tool, dir: pdir, lv: 0 });   // conv / tee / cross
  if (cost > 0 && isBelt(S.st.get(k))) life().belt++;   // v2.65：のべのコンベア（消した物も数えたまま）
  keepTake(k);
}
function removeFac(f) {
  const back = Math.floor(buildCost(f.f, 1) / 2);
  S.money += back; pop('+' + back, f.c + 0.5, YARD_R, 'sale');
  S.fac.splice(S.fac.indexOf(f), 1);
  if (f.f !== 'museum' && f.stock) {   /* v2.62（76）：ホームセンター・お店の並べていた品は、その場の荷おろし場に落ちる（フォークリフトがヤードへ） */
    const c = f.c !== YARD_C && f.c >= S.landL && f.c <= S.landR ? f.c : dockCol(f.c), pile = S.dock[c] || (S.dock[c] = []);
    for (const [k2, n] of Object.entries(f.stock)) { if (!(n > 0) || !hcItem(k2) || !(k2.startsWith('bag:') ? ITEMS[k2.slice(4)] : ITEMS[k2])) continue; for (let i = 0; i < n; i++) pile.push({ ...hcItem(k2), rx: Math.random(), ry: Math.random() }); }
    if (!pile.length) delete S.dock[c];
  }
}
// トラックヤードをたたむ：置いてあった資源は、その場の荷おろし場に戻る（フォークリフトが次のヤードへ運ぶ）
function autoLab() {   // v2.46：事務所の横（空いていなければ近い空き地）に、研究所がひとりでに建つ
  const cs = [OFFICE_C + 2, OFFICE_C - 1, OFFICE_C + 3, OFFICE_C - 2, ...[...Array(COLS).keys()].sort((a, b) => Math.abs(a - OFFICE_C) - Math.abs(b - OFFICE_C))];
  const c = cs.find(x => surfaceFree(x)); if (c === undefined) return false;
  S.lab.built = true; S.lab.c = c; S.digVer++; addHist(tx().labBuilt); return true;
}
function removeLab() {   // v2.46：研究所をたたむ（ヤードと同じ。研究は止まり、建て直すと続きから）
  if (!S.lab.built) return;
  for (const w of S.workers) if (w.target === S.lab) { w.target = null; if (w.state !== 'rest' && w.state !== 'off') { w.state = 'idle'; w.lastLook = -9; } }
  S.lab.built = false; S.digVer++; say(tx().labNone, 4000);
}
function removeYard() {
  const c = YARD_C; if (c < 0) return;
  for (const it of S.yard) (S.dock[c] || (S.dock[c] = [])).push(it);
  S.yard = []; setYard(-1); S.digVer++;
  const back = Math.floor(COST.yard / 2); S.money += back; pop('+' + back, c + 0.5, YARD_R, 'sale'); say(tx().yardNone, 4000);
}
function decoCalm(w) {   // まわり1マスの飾りの数（3つまで）× 5%
  const D = S.decos; if (!D) return 1; let n = 0; const k0 = wKey(w), c0 = cOf(k0), r0 = rOf(k0);
  for (let dy = -1; dy <= 1 && n < 3; dy++) for (let dx = -1; dx <= 1 && n < 3; dx++) { const d = D[key(c0 + dx, r0 + dy)]; if (d && d !== 'dc_fan' && d !== 'dc_board') n++; }
  let fan = false; for (let dy = -2; dy <= 2 && !fan; dy++) for (let dx = -2; dx <= 2 && !fan; dx++) if (D[key(c0 + dx, r0 + dy)] === 'dc_fan') fan = true;   // v1.93：送風機はまわり2マス・2%（いくつあっても同じ）
  return (1 - 0.05 * n) * (fan ? 0.98 : 1);
}
function removeDeco(k) { const id = (S.decos || {})[k]; if (!id) return; delete S.decos[k]; const back = Math.floor(COST[id] / 2); S.money += back; pop('+' + back, cOf(k) + 0.5, rOf(k) + 0.3, 'sale'); }
function removeLamp(k) { if (!S.lamps[k]) return; delete S.lamps[k]; lampVer++; const back = Math.floor(COST.lamp / 2); S.money += back; pop('+' + back, cOf(k) + 0.5, rOf(k) + 0.3, 'sale'); }
// v2.80：パイプを置く・外す（辺と立体交差）
const pipeAxis = () => memGet('pipeAx') || 'h';
const pipeEdgeAt = (wx, wy, ax) => (ax === 'v' ? eKey(Math.round(wx), Math.floor(wy), 1) : eKey(Math.floor(wx), Math.round(wy), 0));
const pipeMixAny = vs => { const pn = pipeNets(); return vs.some(v => { const n = pn.at.get(v); return !!(n && n.mixed); }); };
const eMid = e => { const a = eA(e), b = eB(e); return [(vcOf(a) + vcOf(b)) / 2, (vrOf(a) + vrOf(b)) / 2]; };
function placePipe(wx, wy, dragging) {
  const T = tx();
  if (tool === 'pipex') {   // 立体交差：いちばん近い角に
    const v = vk(Math.round(wx), Math.round(wy)); if (pxV(v)) return;
    const arms = pxArms(v), ends = pxEnds(v);
    if (arms.some(e => !edgeSpot(e))) { if (!dragging) say(T.pipeDug); return; }
    if (ends.some(pxV)) { if (!dragging) say(T.cantPlace); return; }   // となりの交差と腕が重なる
    if (S.money < COST.pipex) { if (!dragging) say(T.noMoney); return; }
    const old = arms.filter(e => S.pe[e]), was = pipeMixAny(ends);   // 腕の所にある管は、交差に置き換える
    for (const e of old) delete S.pe[e]; S.px[v] = 1; pipeVer++;
    if (!was && pipeMixAny(ends)) { delete S.px[v]; for (const e of old) S.pe[e] = 1; pipeVer++; say(T.pipeMix); return; }
    if (old.length) S.money += old.length * Math.floor(COST.pipe / 2);
    spend(COST.pipex, vcOf(v), vrOf(v)); return;
  }
  const e = pipeEdgeAt(wx, wy, pipeAxis()); if (S.pe[e]) return;
  if (!edgeSpot(e)) { if (!dragging) say(T.pipeDug); return; }
  if (pxV(eA(e)) || pxV(eB(e))) { if (!dragging) say(T.cantPlace); return; }   // 交差の腕の所
  if (S.money < COST.pipe) { if (!dragging) say(T.noMoney); return; }
  const ends = [eA(e), eB(e)], was = pipeMixAny(ends);
  S.pe[e] = 1; pipeVer++;
  if (!was && pipeMixAny(ends)) { delete S.pe[e]; pipeVer++; say(T.pipeMix); return; }
  const [mx, my] = eMid(e); spend(COST.pipe, mx, my);
}
function removePipeEdge(e, quiet) { if (!S.pe[e]) return 0; delete S.pe[e]; pipeVer++; const back = Math.floor(COST.pipe / 2); S.money += back; if (!quiet) { const [mx, my] = eMid(e); pop('+' + back, mx, my, 'sale'); } return back; }
function removeCross(v) { if (!pxV(v)) return; delete S.px[v]; pipeVer++; const back = Math.floor(COST.pipex / 2); S.money += back; pop('+' + back, vcOf(v), vrOf(v), 'sale'); }
function pipeNear(wx, wy, lim) {   // 押した所にいちばん近いパイプ（{e}＝辺／{x}＝交差）
  let best = null, bd = lim;
  const seg = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((wx - ax) * dx + (wy - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(wx - ax - dx * t, wy - ay - dy * t); };
  const c0 = Math.floor(wx), r0 = Math.floor(wy);
  for (let r = r0 - 1; r <= r0 + 2; r++) for (let c = c0 - 1; c <= c0 + 2; c++) {
    const v = vk(c, r);
    if (pxV(v)) { const d = Math.min(seg(c, r - 1, c, r + 1), seg(c - 1, r, c + 1, r)); if (d < bd) { bd = d; best = { x: v }; } }
    for (const vert of [0, 1]) { const e = eKey(c, r, vert); if (!S.pe[e]) continue; const d = seg(c, r, c + (vert ? 0 : 1), r + (vert ? 1 : 0)); if (d < bd) { bd = d; best = { e }; } }
  }
  return best;
}
const cellEdges = (c, r) => [eKey(c, r, 0), eKey(c, r + 1, 0), eKey(c, r, 1), eKey(c + 1, r, 1)];
const pipeRmCenter = (wx, wy) => { const fx = wx - Math.floor(wx), fy = wy - Math.floor(wy); return Math.abs(fx - 0.5) < 0.3 && Math.abs(fy - 0.5) < 0.3; };
function pipeRmAt(wx, wy, dragging) {   // パイプ撤去：線の近く→その1本（交差は丸ごと）。マスの真ん中→そのマスの4辺
  const hit = pipeNear(wx, wy, 0.22);
  if (hit) { if (hit.e !== undefined) removePipeEdge(hit.e); else removeCross(hit.x); return; }
  if (dragging || !pipeRmCenter(wx, wy)) return;
  const c = Math.floor(wx), r = Math.floor(wy); let back = 0;
  for (const e of cellEdges(c, r)) back += removePipeEdge(e, true);
  if (back) pop('+' + back, c + 0.5, r + 0.3, 'sale');
}
/* v2.83：パイプ撤去中の「全部撤去」（確認つき）。払い戻しは1本ずつ撤去した時と同じ半額 */
let pipeLastTool = 'pipe';   /* v2.84：パイプの設置⇔撤去の切り替えボタン（撤去から戻る先） */
const pipeAllCount = () => { const ne = Object.keys(S.pe || {}).length, nx = Object.keys(S.px || {}).length; return { n: ne + nx, back: ne * Math.floor(COST.pipe / 2) + nx * Math.floor(COST.pipex / 2) }; };
function removeAllPipes() { const { n, back } = pipeAllCount(); if (!n) return; S.pe = {}; S.px = {}; pipeVer++; S.money += back; say(tx().pipeAllDone(n, back), 3000); }
function removeElev(k) { if (!S.elev[k]) return; delete S.elev[k]; elevVer++; const back = Math.floor(COST.elev / 2); S.money += back; pop('+' + back, cOf(k) + 0.5, rOf(k) + 0.3, 'sale'); }
/* v2.62（12）保管庫：置いた物（地下の物だけ）を、お金を戻さずにしまう。レベルはそのまま・設定は消える。置く時は無料 */
const keepList = () => S.keep || (S.keep = []);
let keepSel = null;   // 保管庫から選んでいる物 { id, lv }（セーブしない）
const keepOn = id => !!(keepSel && keepSel.id === id && keepList().some(e => e.id === id && e.lv === keepSel.lv));
const placeCost = id => (keepOn(id) ? 0 : buildCost(id));
function keepTake(k) {   // 置いたばかりの物を、保管庫の1つに置きかえる（レベルを戻す）
  const st = S.st.get(k); if (!st) return;
  const id = idOfSt(st); if (!keepOn(id)) return;
  const L = keepList(), i = L.findIndex(e => e.id === id && e.lv === keepSel.lv); if (i < 0) return;
  st.lv = L[i].lv; L.splice(i, 1);
  if (!L.some(e => e.id === id && e.lv === keepSel.lv)) { keepSel = null; tool = 'none'; }
}
/* v2.70：しまった物が、下の「設置」へ小さくなりながら飛んでいき、シュッと消える（見た目だけ） */
function keepFly(id, c, r) {
  if (fpsCtl.lite >= 2 || !document.body.animate) return;
  const b = [...document.querySelectorAll('[data-open="build"], #catBar [data-cat="build"]')].find(e => e.getBoundingClientRect().width > 0); if (!b) return;   // 「設置」のボタン（スマホは下のメニュー・広い画面は横の列。見えている方）
  let src; try { src = thumb(id); } catch (e) { return; } if (!src) return;
  const cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0);
  const sx = offX + (c - cam.x) * cp, sy = (r - cam.y) * cp, br = b.getBoundingClientRect();
  cv.style.cssText = `position:fixed;left:${sx}px;top:${sy}px;width:${cp}px;height:${cp}px;z-index:60;pointer-events:none;image-rendering:pixelated`;
  document.body.append(cv);
  const dx = br.left + br.width / 2 - (sx + cp / 2), dy = br.top + br.height * 0.4 - (sy + cp / 2);
  const done = () => cv.remove();
  const rot = (Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 270);   /* v2.71：飛びながら、ランダムな向き・角度に回る（キノメノ） */
  const a = cv.animate([
    { transform: 'translate(0,0) rotate(0deg) scale(1)' },
    { transform: `translate(${dx * 0.12}px,${dy * 0.12 - 18}px) rotate(${rot * 0.15}deg) scale(0.9)`, offset: 0.18 },
    { transform: `translate(${dx}px,${dy}px) rotate(${rot}deg) scale(0.32)`, offset: 0.82 },
    { transform: `translate(${dx}px,${dy + 6}px) rotate(${rot}deg) scale(0.02,0.5)`, opacity: 0 }], { duration: 720, easing: 'ease-in' });
  a.onfinish = done; setTimeout(done, 1500);
}
function storeAt(k) {
  const s = S.st.get(k); if (!s || s.type === 'well') return false;
  S.stVer++;
  keepList().push({ id: idOfSt(s), lv: s.lv || 0 });
  keepFly(idOfSt(s), cOf(k), rOf(k));
  pop(tx().keepPop, cOf(k) + 0.5, rOf(k) + 0.3, 'sale');
  S.st.delete(k);
  if (s.type === 'machine') spillMachine(s, cOf(k), rOf(k));   // 中の物は、その場に落ちる
  return true;
}
function keepGroups() {   // 同じ物・同じレベルをまとめる
  const m = new Map(); for (const e of keepList()) { if (!e || !e.id || !(e.id.startsWith('m:') ? MACHINES[e.id.slice(2)] : true)) continue; const g = e.id + '@' + (e.lv || 0); if (!m.has(g)) m.set(g, { id: e.id, lv: e.lv || 0, n: 0 }); m.get(g).n++; }
  return [...m.values()];
}
function removeAt(k) {
  const s = S.st.get(k); if (!s || s.type === 'well') return;   // 湧き口は撤去できない
  sfx('remove', cOf(k), rOf(k));
  S.stVer++;
  const back = Math.floor(costOf(s) / 2);
  S.money += back; pop('+' + back, cOf(k) + 0.5, rOf(k) + 0.3, 'sale');
  S.st.delete(k);
  if (s.type === 'machine') spillMachine(s, cOf(k), rOf(k));
}
// 撤去した機械の中身（順番待ちの材料・加工中の材料）を、そのマスにばらまく（コンベアを置けば回収できる）
function spillMachine(m, c, r) {
  const def = MACHINES[m.m], out = [];
  for (const [k2, n] of Object.entries(m.buf || {})) for (let i = 0; i < n; i++) out.push(k2);
  const bagsOut = [];   // v2.66：箱詰め機の中の袋は、袋のまま落とす
  for (const [k2, n] of Object.entries(m.bags || {})) for (let i = 0; i < n; i++) { if (def.box) bagsOut.push(boxBag(m, k2)); else out.push(k2); }
  for (const it of m.hold || []) { const o = spawnItem(it.k, c + 0.5, r + 0.5, c, r); if (it.v !== undefined) { o.v = it.v; o.of = it.of; } }   /* v2.67：ホッパーの中身も落とす */
  if (m.cur && !def.src) {   // 加工中の物は、材料に戻す
    if (m.cur.k === 'crate') { for (let i = 0; i < def.bag; i++) bagsOut.push({ k: 'bag', of: m.cur.of, v: m.cur.v / 1.15 / valueMul(m) / def.bag }); }
    else if (m.cur.k === 'bag') { for (let i = 0; i < def.bag; i++) out.push(m.cur.of); }
    else { const rec = (def.recipes || []).find(x => x.out === m.cur.k); if (rec) for (const x of recInsOf(rec)) for (let i = 0; i < recNOf(rec, x); i++) out.push(x); }
  }
  for (const k2 of out) spawnItem(k2, c + 0.5, r + 0.5, c, r);
  for (const b of bagsOut) Object.assign(spawnItem('bag', c + 0.5, r + 0.5, c, r), { of: b.of, v: b.v });
}
// 会社レベルで解放される強化の上限（会社レベルが主な目標。上げるほど強くできる）
const CO_CAP = { drill: ol => 4 + 15 * ol, truck: ol => 2 + 2 * ol, fork: ol => 2 + 2 * ol, machine: ol => 1 + ol, belt: ol => 1 + ol };
const capOf0 = t => (t !== 'truck' && t.type === 'machine' && MACHINES[t.m].noOp ? 0 : t !== 'truck' && t.type === 'machine' && MACHINES[t.m].src ? BAL.aditMax : lvCap(grpOf(t)));   /* v2.67：ホッパーは強化なし */
const capOf = t => { const g = grpOf(t), c0 = capOf0(t); return CO_CAP[g] ? Math.min(c0, CO_CAP[g](S.office.lv)) : c0; };
// 会社レベルが足りなくて止まっている時：あと何レベルの会社で上げられるか（でなければ null）
function coNeed(t) {
  const g = grpOf(t), lv = lvOf(t); if (!CO_CAP[g] || lv >= capOf0(t) || lv < capOf(t)) return null;
  let ol = S.office.lv; while (CO_CAP[g](ol) <= lv && ol < 999) ol++;
  return ol + 1;
}
function nextCost(t) { const g = grpOf(t), lv = lvOf(t); return lv < capOf(t) ? lvCost(g, lv) : null; }
function posOf(t) { if (t === 'truck' || t.type === 'truck') return [BED + 0.5, YARD_R]; if (t.type === 'fork') return [t.x, YARD_R]; const k = findKey(t); return [cOf(k) + 0.5, rOf(k) + 0.3]; }
function levelUp(t) {
  const cost = nextCost(t);
  if (cost === null) return false;
  if (S.money < cost) { say(tx().noMoney); return false; }
  spend(cost, ...posOf(t));
  if (t === 'truck') { const lo = lowTruck(); if (lo) lo.lv = (lo.lv || 0) + 1; syncTruckLv(); } else if (t.type === 'truck') { t.lv = (t.lv || 0) + 1; syncTruckLv(); } else t.lv++;
  sfx('lvup');
  return true;
}
function groupTargets(g) {
  if (g === 'truck') return S.fleet.filter(t => nextCost(t) !== null);   // v2.43：1台ずつ
  if (g === 'fork') return S.forks.filter(f => nextCost(f) !== null);
  return [...S.st.values()].filter(s => grpOf(s) === g && nextCost(s) !== null);
}
// v2.24：まとめて強化は「いちばん高いレベルにそろえる」。低いものから1つずつ上げ、高いものは他が追いつくまで上げない
//   全部そろっていたら、全部を+1。v2.25：1回押すと、いちばん低い物だけ1段
function batchTop(g) {
  const ts = groupTargets(g); if (!ts.length) return null;
  const all = g === 'truck' ? S.fleet : g === 'fork' ? S.forks : [...S.st.values()].filter(s => grpOf(s) === g);
  const top = Math.max(...all.map(lvOf));
  return ts.some(t => lvOf(t) < top) ? top : top + 1;
}
// v2.25：1回押すと1段だけ。いちばん低いレベルの物だけが+1（全部そろっていたら全部+1）
function batchStep(g) {
  const top = batchTop(g); if (top === null) return [];
  const ts = groupTargets(g).filter(t => lvOf(t) < top); if (!ts.length) return [];
  const low = Math.min(...ts.map(lvOf));
  return ts.filter(t => lvOf(t) === low).sort((a, b) => nextCost(a) - nextCost(b));
}
function batchCost(g) { return batchStep(g).reduce((a, t) => a + nextCost(t), 0); }   // この1段に要る合計
function levelUpAll(g) {
  let n = 0;
  for (const t of batchStep(g)) { if (S.money < nextCost(t)) break; if (!levelUp(t)) break; n++; }   // 足りなければ、安い物から足りる分だけ
  if (!n) say(tx().noMoney);
}

// ---- カメラ（拡大縮小・移動） ----
const $ = id => document.getElementById(id);
const cv = $('cv');
let ctx = cv.getContext('2d');
const cam = { x: 0, y: 0, z: START_ZOOM };
let cw = 0, ch = 0, cp = 30, offX = 0, hover = null, hdrH = 44;
const camLim = { x0: 0, x1: 0, y0: 0, y1: 0 };   // 画面が動ける範囲
const dashOn = true;   // 下のタブ方式に決定（2026-11-23）。旧メニュー（右下の「メニュー」）の部品は、タブが中で使っている
const camTop = () => -0.3 - hdrH / cp;      // ゲーム画面はヘッダーの下にも広がっている

function metrics() {
  cw = cv.clientWidth; ch = cv.clientHeight;
  hdrH = document.body.classList.contains('hideUI') ? 0 : ($('hdr').offsetHeight || 44);
  const base = Math.min(cw / COLS, 46);
  cam.z = clamp(cam.z, Math.min(3, cw / (COLS * base)), 6);   // v2.38：拡大は6倍まで（ドット絵なので粗くても見られる）   // 縮小は、左右に空きが出ないところまで
  cp = base * cam.z;
  const worldW = COLS * cp;
  if (worldW <= cw) { offX = (cw - worldW) / 2; cam.x = 0; camLim.x0 = camLim.x1 = 0; }
  else { offX = 0; camLim.x0 = 0; camLim.x1 = COLS - cw / cp; cam.x = clamp(cam.x, 0, camLim.x1); }
  camLim.y0 = Math.min(camTop() - 0.7, SKY - ch / cp + 0.6);   // v1.23：地上の線が画面の下に来るくらいまで上を見られる
  camLim.y1 = Math.max(camLim.y0, S.deepest - hdrH / cp);   // いちばん深い所が、画面のいちばん上に見える所まで（v1.43：v1.23でこの行がコメントに飲まれ、下へ動かせなかった）
  if (!inTitle && !launchT) cam.y = clamp(cam.y, camLim.y0, camLim.y1);   // v3.19：発射の間は、ロケットを追いかけて上へ（制限なし）
}
// v1.70：地上（置ける所）が画面の上下の邪魔な物に隠れていたら、地上が真ん中より少し下に来るように動かす
function showSurface() {
  metrics();
  const top = cam.y + (hdrH + 70) / cp, bot = cam.y + (ch - 130) / cp;
  if (YARD_R - 1 >= top && YARD_R + 1 <= bot) return;
  cam.y = Math.max(camTop(), YARD_R + 1 - (ch / cp) * 0.55); metrics();
}
function resetCam() {
  cam.z = START_ZOOM;
  if (cv.clientWidth) { metrics(); cam.y = camTop(); cam.x = (S.landL + S.landR + 1) / 2 - cw / cp / 2; metrics(); }   // 自分の土地の真ん中
}
function zoomAt(sx, sy, f) {
  metrics();
  const wc = (sx - offX) / cp + cam.x, wr = sy / cp + cam.y;
  cam.z *= f; metrics();
  if (COLS * cp > cw) cam.x = wc - (sx - offX) / cp;
  cam.y = wr - sy / cp;
  metrics();
}
// 画面の解像度：ふだんは端末どおり（2倍など）。f/s が低い時は1倍で描く（描く点の数が1/4になる）
const viewDpr = () => (fpsCtl.lowRes ? 1 : window.devicePixelRatio || 1);
function resize() {
  const dpr = viewDpr();
  cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr;
  metrics(); placePop();
}

// ---- タップメニュー ----
let popTarget = null;   // 設備 or 'truck'
// 仕分けの資源を選ぶ：ふつうは1つ。「仕分けコンベア改良」の後は、押すたびに足す／外す（1つは残す）
const RARE_SET = new Set(RARE.map(x => x[0]));
const RAW_KINDS = new Set(['soil', 'stone', 'iron', 'gold', 'dia', 'clay', 'copper', 'coal', 'quartz', 'silver']);
// 仕分けで選ばれている資源か（「珍品」は珍しい物をまとめて）
const sortHit = (s, k) => (!(s.filter || (s.filters && s.filters.length)) ? false : s.inv ? !sortHit0(s, k) : sortHit0(s, k));   // 68：「以外」なら逆。v2.23：何も選んでいなければ振り分けない
// v2.23 両側振り分け：s.a（A口＝左）・s.b（B口＝右）。どちらにも無ければ null（まっすぐ）
const abHit = (list, k) => !!list && (list.includes(k) || (RARE_SET.has(k) && list.includes('rare')));
const sort2Side = (s, k) => (abHit(s.a, k) ? 'a' : abHit(s.b, k) ? 'b' : null);
function pickAB(t, k) {   // 今選んでいる口（t.ed）に足す／外す。もう一方の口からは外す
  const ed = t.ed === 'b' ? 'b' : 'a', ot = ed === 'a' ? 'b' : 'a';
  t.a = t.a || []; t.b = t.b || [];
  const i = t[ed].indexOf(k); if (i >= 0) t[ed].splice(i, 1); else { t[ed].push(k); t[ot] = t[ot].filter(x => x !== k); }
}
function buildABBox(box, t) {
  const T = tx(); box.innerHTML = ''; t.a = t.a || []; t.b = t.b || [];
  const ed = t.ed === 'b' ? 'b' : 'a', nm = k => (k === 'rare' ? T.sortRare : T.items[k]);
  const redo = () => { if (popTarget) { buildABBox(box, popTarget); updatePop(); } };
  for (const ab of ['a', 'b']) {   // A口・B口：押すとその口を選ぶ。中の物は×で外す
    const w = document.createElement('div'); w.className = 'pfSel abRow' + (ab === ed ? ' on' : '');
    const h = document.createElement('button'); h.className = 'abHead' + (ab === ed ? ' active' : ''); h.textContent = T.abPort[ab];
    h.addEventListener('click', () => { if (popTarget) { popTarget.ed = ab; redo(); } }); w.append(h);
    if (!t[ab].length) { const n = document.createElement('span'); n.className = 'abNone'; n.textContent = T.abNone; w.append(n); }
    for (const k of t[ab]) { const b = document.createElement('button'); b.textContent = nm(k) + ' ×'; b.addEventListener('click', () => { if (popTarget) { popTarget[ab] = popTarget[ab].filter(x => x !== k); redo(); } }); w.append(b); }
    box.append(w);
  }
  const ks = sortChoices('');
  const btn = k => { const b = document.createElement('button'); b.dataset.pab = k; b.textContent = nm(k); const on = t.a.includes(k) ? 'a' : t.b.includes(k) ? 'b' : ''; if (on) { b.classList.add('active'); b.textContent += on === 'a' ? '（A）' : '（B）'; } b.addEventListener('click', () => { if (popTarget) { pickAB(popTarget, k); redo(); } }); return b; };
  const groups = [['raw', ks.filter(k => RAW_KINDS.has(k))], ['prod', ks.filter(k => !RAW_KINDS.has(k) && !RARE_SET.has(k))]];
  for (const [g, list] of groups) {
    if (!list.length) continue;
    const hd = document.createElement('div'); hd.className = 'pfHead' + (sortFold[g] ? '' : ' open'); hd.textContent = T.sortGrp[g];
    hd.addEventListener('click', () => { sortFold[g] = !sortFold[g]; redo(); }); box.append(hd);
    if (!sortFold[g]) { const w = document.createElement('div'); w.className = 'pfList'; for (const k of list) w.append(btn(k)); box.append(w); }
  }
  if (ks.some(k => RARE_SET.has(k))) { const w = document.createElement('div'); w.className = 'pfList'; w.append(btn('rare')); box.append(w); }
}
const sortHit0 = (s, k) => k === s.filter || (s.filters && s.filters.includes(k)) || (RARE_SET.has(k) && (s.filter === 'rare' || (s.filters && s.filters.includes('rare'))));
let sortFold = { raw: false, prod: false };   // 畳んでいるか（開いたまま覚えておく）
function buildFilterBox(box, t) {
  const T = tx(); box.innerHTML = '';
  const ks = sortChoices(t.filter), sel = [t.filter, ...(t.filters || [])].filter(Boolean);
  { const w = document.createElement('div'); w.className = 'pfSel';   // v2.23：選んでいる物（×で外す）
    if (!sel.length) { w.textContent = T.sortNone; w.classList.add('none'); }
    for (const k of sel) { const b = document.createElement('button'); b.textContent = (k === 'rare' ? T.sortRare : T.items[k]) + ' ×'; b.addEventListener('click', () => { if (popTarget) { pickFilter(popTarget, k); buildFilterBox(box, popTarget); updatePop(); } }); w.append(b); }
    box.append(w); }
  const groups = [['raw', ks.filter(k => RAW_KINDS.has(k))], ['prod', ks.filter(k => !RAW_KINDS.has(k) && !RARE_SET.has(k))]];
  const btn = k => { const b = document.createElement('button'); b.dataset.pf = k; b.textContent = k === 'rare' ? T.sortRare : T.items[k]; b.addEventListener('click', () => { if (popTarget) { pickFilter(popTarget, k); buildFilterBox(box, popTarget); updatePop(); } }); return b; };   // v2.23：選んだ物の表示も作り直す
  for (const [g, list] of groups) {
    if (!list.length) continue;
    const hd = document.createElement('div'); hd.className = 'pfHead' + (sortFold[g] ? '' : ' open');
    const has = list.filter(k => sel.includes(k)).map(k => T.items[k]);
    hd.textContent = T.sortGrp[g] + (sortFold[g] && has.length ? '：' + has.join('・') : '');
    hd.addEventListener('click', () => { sortFold[g] = !sortFold[g]; buildFilterBox(box, popTarget || t); updatePop(); });
    box.append(hd);
    if (!sortFold[g]) { const w = document.createElement('div'); w.className = 'pfList'; for (const k of list) w.append(btn(k)); box.append(w); }
  }
  if (ks.some(k => RARE_SET.has(k)) || sel.includes('rare')) { const w = document.createElement('div'); w.className = 'pfList'; w.append(btn('rare')); box.append(w); }
}
function pickFilter(t, k) {   // v2.23：もう一度押すと外れる（0個でもよい）
  if (!sk('sortPlus')) { t.filter = t.filter === k ? '' : k; t.filters = []; return; }
  const all = [t.filter, ...(t.filters || [])].filter(Boolean), i = all.indexOf(k);
  if (i >= 0) all.splice(i, 1); else all.push(k);
  t.filter = all[0] || ''; t.filters = all.slice(1);
}
const findKey = s => stationKey(s);
/* v2.63（31）作業員のプロフィール：profiles.js の PROF から、作業員の番号で1つ（番号が違えば、全部使うまで重ならない） */
/* v2.70：雇った時にランダムで決めて w.pf に覚える（今いる人と重ならない物から）。前からいる人（pf の無い人）は、今までの番号の決め方のまま */
function profPick() {
  const P = window.PROF; if (!P || !P.length) return undefined;
  for (const o of S.workers) if (isStaff(o)) profOf(o);   // 前からいる人の番号を先に決めておく（重ならないように）
  const used = new Set(S.workers.map(o => o.pf)), free = []; for (let i = 0; i < P.length; i++) if (!used.has(i)) free.push(i);
  return free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * P.length);
}
function profOf(w) {
  const P = window.PROF; if (!P || !P.length || !w || w.boss || !Number.isFinite(w.id)) return '';
  const n = P.length;
  if (!(Number.isInteger(w.pf) && w.pf >= 0 && w.pf < n)) { const step = [37, 41, 43, 47, 53].find(p => n % p) || 1; w.pf = (((Math.round(w.id) * step) % n) + n) % n; }
  const i = w.pf;
  return P[i][lang === 'en' ? 2 : lang === 'hira' ? 1 : 0] || P[i][0];
}
function popCell() {
  if (!popTarget) return null;
  if (popTarget === 'truck') return { c: BED, r: YARD_R };
  if (popTarget.type === 'fork') return { c: popTarget.x - 0.5, r: YARD_R };
  if (popTarget.type === 'digcell' || popTarget.type === 'item' || popTarget.type === 'worker' || popTarget.type === 'dog' || popTarget.type === 'pend' || popTarget.type === 'pick' || popTarget.type === 'elev' || popTarget.type === 'elevPlace' || popTarget.type === 'lid' || popTarget.type === 'lamp' || popTarget.type === 'pipe' || popTarget.type === 'deco') return { c: popTarget.c, r: popTarget.r };
  if (popTarget.type === 'fac') return { c: popTarget.c, r: YARD_R };
  const k = findKey(popTarget);
  return k < 0 ? null : { c: cOf(k), r: rOf(k) };
}
let popAnchor = null;   // メニューを開いた時の位置（中身の行数が変わっても、ボタンが動かないように）
function tutDirHide() { const t = popTarget; if (t && tutDirLock() && (t.type === 'drill' || (t.type === 'pend' && isDrillTool(t.tid || '')))) $('popDirs').hidden = true; }   // v1.90
function openPop(t) { if (t && !inTitle) { sfx(t.type === 'worker' ? (t.w && t.w.dog ? 'wan' : 'mumble') : t.type === 'dog' ? 'wan' : 'detail'); sndClickT = 0; } $('popSupRow').hidden = true; closePanels(); $('popInfo').dataset.sig = ''; if (cutBub && cutBub.kind === 'fac') { cutBub = null; $('cutBub').hidden = true; } popTarget = t; popAnchor = null; $('popView').hidden = !(isShower(t) || isPost(t)); buildPop(); $('pop').hidden = false; placePop(); }
function buildPop() {
  $('popInfo').dataset.sig = ''; $('popKeep').hidden = true; $('popRecipeRow').hidden = true;
  if ($('popTrucks')) { $('popTrucks').hidden = true; $('popTrucks').dataset.sig = ''; }   // v2.43：「どちらを選ぶ？」などに前のトラック一覧を残さない
  const t = popTarget, T = tx();
  const isTruck = t === 'truck', isFork = t.type === 'fork';
  if (t.type === 'elevPlace') {   // 物の上にエレベーターを置くか、下の物を見るか
    for (const id of ['popDirs', 'popFilterRow', 'popSideRow', 'popLevel', 'popLvUp', 'popAction', 'popPrioRow', 'popRemove']) $(id).hidden = true;
    $('popTitle').textContent = T.elev; const box = $('popInfo'); box.hidden = false; box.innerHTML = '';
    const st = S.st.get(key(t.c, t.r));
    const put = () => { const k = key(t.c, t.r); if (!S.elev[k] && S.money >= COST.elev) { spend(COST.elev, t.c + 0.5, t.r + 0.3); S.elev[k] = 1; elevVer++; } else if (S.money < COST.elev) say(T.noMoney); closePop(); updateUI(); };
    for (const [label, f] of [[`${T.elevPut}（${fmt(COST.elev)}）`, put], [T.seeBelow, () => openPop(st)]]) { const b = document.createElement('button'); b.textContent = label; b.style.margin = '2px 4px'; b.addEventListener('click', f); box.append(b); }
    return;
  }
  if (t.type === 'deco') {   // v1.79：飾り
    for (const id of ['popDirs', 'popFilterRow', 'popSideRow', 'popLevel', 'popLvUp', 'popAction', 'popPrioRow']) $(id).hidden = true;
    $('popRemove').hidden = false; $('popInfo').hidden = false; $('popTitle').textContent = T[t.id]; $('popInfo').innerText = `${(T.decoFlav || {})[t.id] || ''}\n${T.decoEff}`; return;
  }
  if (t.type === 'pick' || t.type === 'elev' || t.type === 'lid' || t.type === 'lamp') {   // 重なっている物を選ぶ／エレベーター／湧き口のふた／照明
    for (const id of ['popDirs', 'popFilterRow', 'popSideRow', 'popLevel', 'popLvUp', 'popAction', 'popPrioRow']) $(id).hidden = true;
    $('popRemove').hidden = t.type !== 'elev' && t.type !== 'lamp'; $('popInfo').hidden = false;
    if (t.type === 'lamp') { $('popTitle').textContent = t.vend ? T.vend : T.lamp; $('popInfo').innerText = t.vend ? T.vendDesc : T.lampDesc; $('popView').hidden = !t.vend; return; }   // v2.09：自販機コーナーは中の様子も
    if (t.type === 'elev') { $('popTitle').textContent = T.elev; $('popInfo').innerText = T.elevDesc; return; }
    if (t.type === 'lid') { $('popTitle').textContent = T.lidName; $('popInfo').innerText = T.lidDesc; $('popAction').hidden = false; $('popAction').disabled = false; $('popAction').textContent = T.lidOff; $('popAction').classList.remove('active'); return; }
    $('popTitle').textContent = T.pickT; const box = $('popInfo'); box.innerHTML = '';
    for (const [label, f] of t.opts) {
      const b = document.createElement('button'); b.textContent = label; b.style.margin = '2px 4px'; b.addEventListener('click', f); box.append(b);
    }
    return;
  }
  if (t.type === 'item') {   // 資源の説明：名前・種類・売値・どこで出る／何から作る・何に加工できる
    $('popTitle').textContent = (t.k === 'bag' || t.k === 'crate') && t.of ? `${T.items[t.k]}（${T.items[t.of]}）` : T.items[t.k];
    for (const id of ['popDirs', 'popFilterRow', 'popSideRow', 'popLevel', 'popLvUp', 'popRemove', 'popAction', 'popPrioRow']) $(id).hidden = true;
    $('popInfo').hidden = false; $('popInfo').innerText = itemInfo(t.k, t.of);
    if (t.obj && S.items.includes(t.obj)) { const a = $('popAction'); a.hidden = false; a.disabled = false; a.classList.remove('active'); a.textContent = T.followB; }   // v2.38：この資源についていく
    return;
  }
  if (t.type === 'dog') {   // v3.13：犬（プロフィールは「犬」・ついていく）
    $('popTitle').textContent = T.dogName;
    for (const id of ['popDirs', 'popFilterRow', 'popSideRow', 'popLevel', 'popLvUp', 'popRemove', 'popPrioRow']) $(id).hidden = true;
    { const box = $('popInfo'), K = T.wkKv; box.hidden = false; box.innerHTML = ''; const gr = document.createElement('div'); gr.className = 'kv';
      for (const [k2, v] of [[K.prof, T.profQ(T.dogProf)], [K.st, T.dogMood[Math.floor(Math.random() * T.dogMood.length)]]]) { const a = document.createElement('span'); a.className = 'k'; a.textContent = k2; const cn = document.createElement('span'); cn.className = 'c'; cn.textContent = '：'; const b = document.createElement('span'); b.className = 'v'; b.textContent = v; gr.append(a, cn, b); }
      box.append(gr); }
    const a = $('popAction'); a.hidden = false; a.disabled = false; a.classList.remove('active'); a.textContent = T.followB;
    return;
  }
  if (t.type === 'worker') {   // v2.38：作業員（ついていく）
    const w = t.w;
    $('popTitle').textContent = w.dog ? T.dogName : w.boss ? T.bossTitle : `${w.sup ? T.supName : T.workerName}　${T.lv(w.lv)}`;
    for (const id of ['popDirs', 'popFilterRow', 'popSideRow', 'popLevel', 'popRemove', 'popPrioRow']) $(id).hidden = true;
    { const box = $('popInfo'), rows = [], K = T.wkKv; box.hidden = false;   /* v2.84：見出しの列をそろえる（プロフィール・状況・体力） */
      const pf = w.dog ? T.profQ(T.dogProf) : w.boss ? T.bossProfile : profOf(w) ? T.profQ(profOf(w)) : ''; if (pf) rows.push([K.prof, pf]);
      if (w.dog) rows.push([K.st, T.dogHelp]); else rows.push([K.st, workerDoing(w)], [K.hp, Math.round(100 * w.stamina / Math.max(1, maxStamina(w))) + '%']);   // v3.15：犬は「てつだっている」（体力は無限なので出さない）
      const sig = 'wk' + JSON.stringify(rows);
      if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = ''; const gr = document.createElement('div'); gr.className = 'kv';
        for (const [k2, v] of rows) { const a = document.createElement('span'); a.className = 'k'; a.textContent = k2; const cn = document.createElement('span'); cn.className = 'c'; cn.textContent = '：'; const b = document.createElement('span'); b.className = 'v'; b.textContent = v; gr.append(a, cn, b); }
        box.append(gr); } }   /* v2.54：社長は「この会社の創業者」。いまの様子も */
    { const mb = $('popLvUp'), away = w.state === 'drive' && w.target && w.target.type === 'truck' && w.target.phase !== 'here'; mb.hidden = false; mb.textContent = T.moveJob; mb.disabled = !w.target || away || (w.boss && !S.bossWork); }   /* v2.54：別の仕事へ（持ち場を離れて、ほかを探す） */
    const a = $('popAction'); a.hidden = false; a.disabled = false; a.classList.remove('active'); a.textContent = T.followB;
    $('popSupRow').hidden = !!w.boss || !!w.dog; if (!w.boss && !w.dog) { $('popSup').textContent = w.sup ? T.supDown : T.supUp; $('popFire').textContent = T.supFireB; $('popFire').disabled = !!(w.lic || w.onBus); }   /* v2.77：抜擢・解雇 */
    return;
  }
  if (t.type === 'fac' || t.type === 'well' || t.type === 'pipe') {   // 施設・湧き口・パイプ：説明と状態
    $('popTitle').textContent = t.type === 'fac' ? T.fac[t.f] : t.type === 'well' ? T.wellName[t.kind] : t.x !== undefined ? T.pipex : T.pipe;
    for (const id of ['popDirs', 'popFilterRow', 'popSideRow', 'popLevel', 'popLvUp', 'popAction']) $(id).hidden = true;
    $('popRemove').hidden = t.type === 'well'; $('popPrioRow').hidden = t.type !== 'fac' || t.f === 'vend' || t.f === 'park';   /* v2.87：公園は人が働かないので優先度なし */
    $('popView').hidden = !((t.type === 'fac' && t.f !== 'vend') || (t.type === 'lamp' && t.vend) || isShower(t));   /* v2.76：シャワー室の中 */   // 施設の中の様子（v2.09：自販機コーナーも）
    if (t.type === 'well') { $('popAction').hidden = false; $('popAction').disabled = false; $('popAction').textContent = T.lidOn; $('popAction').classList.remove('active'); }   // 湧き口：ふたをする
    $('popInfo').hidden = false;
    updatePop();
    return;
  }
  if (t.type === 'pend') {   // 仮置き：向き（仕分けは選ぶ資源・出す側も）を選んで「設置する」
    const drillP = isDrillTool(t.tid);
    $('popTitle').textContent = t.tid.startsWith('m:') ? T.mach[t.tid.slice(2)] : t.tid === 'sort' ? T.sortTitle : T[t.tid];
    $('popFilterLab').textContent = t.tid === 'sort2' ? T.abLab : T.filter;
    for (const id of ['popLevel', 'popLvUp', 'popRemove', 'popPrioRow']) $(id).hidden = true;
    $('popFilterRow').hidden = t.tid !== 'sort' && t.tid !== 'sort2'; $('popSideRow').hidden = t.tid !== 'sort' && t.tid !== 'branch';   // ト字路も横の向きを選ぶ
    { const def = t.tid.startsWith('m:') ? MACHINES[t.tid.slice(2)] : null, recs = def && def.recipes ? def.recipes.filter(x => x.out && recInsOf(x).every(k => S.seenIt && S.seenIt[k])) : [];   /* v3.11：置く前に、その機械で作れる物（見たことのある材料の分だけ） */
      $('popRecipeRow').hidden = !recs.length; if (recs.length) { $('popRecipeLab').textContent = tx().t3.recL; $('popRecipe').textContent = recs.map(x => recIn(x) + ' → ' + tx().items[x.out]).join('\n'); } }
    if (t.tid === 'sort') {
      buildFilterBox($('popFilters'), t);
    }
    if (t.tid === 'sort2') buildABBox($('popFilters'), t);
    $('popDirs').hidden = false; tutDirHide(); $('popInfo').hidden = false; $('popInfo').innerText = drillP ? T.pendNote : T.pendNote2;
    document.querySelector('#pop [data-pdir=up]').hidden = false;   // ドリルも上向きに置ける
    const a = $('popAction'); a.hidden = false; a.innerHTML = '';
    a.append(document.createTextNode(T.placeDo + ' ')); const sm = document.createElement('small'); sm.textContent = placeCost(t.tid) ? fmt(placeCost(t.tid)) : T.keepFree; a.append(sm);
    a.disabled = S.money < placeCost(t.tid);
    updatePop();
    return;
  }
  document.querySelector('#pop [data-pdir=up]').hidden = false;
  if (t.type === 'digcell') {   // 土をタップ：「掘削？」
    $('popTitle').textContent = T.dig;
    for (const id of ['popDirs', 'popFilterRow', 'popSideRow', 'popLevel', 'popLvUp', 'popRemove', 'popPrioRow']) $(id).hidden = true;
    const bb = blk(t.c, t.r); $('popInfo').hidden = false; const vn = bb.mat !== 'rock' && S.veins && S.veins.length ? veinAt(t.c, t.r) : null, vLine = vn && (vn[2].found || sk('vein')) ? (vn[2].found ? T.veinIs(T.items[vn[0]]) : T.veinGray) + '\n' : '';   /* v2.57：鉱脈のマスは「〇〇の鉱脈」（割合は鉱脈の分も入った値） */
    $('popInfo').innerText = vLine + (bb.mat === 'stone' ? T.matStone : bb.mat === 'rock' ? T.matRock : T.matSoil) + '\n' + cellMix(bb);   // 45：中の資源の割合
    const a = $('popAction'); a.hidden = !!t.look; a.innerHTML = ''; if (t.look) { $('popTitle').textContent = T.cellLook; return; }   // 掘れない所は見るだけ
    a.append(document.createTextNode(T.digDo + ' ')); const sm = document.createElement('small'); sm.textContent = fmt(digCost(blk(t.c, t.r))); a.append(sm);
    a.disabled = S.money < digCost(blk(t.c, t.r));
    return;
  }
  for (const id of ['popInfo', 'popLevel', 'popLvUp']) $(id).hidden = false;
  if (t !== 'truck' && t.type === 'machine' && MACHINES[t.m] && MACHINES[t.m].noOp) $('popLevel').hidden = $('popLvUp').hidden = true;   /* v2.67：ホッパーは強化なし */
  $('popTitle').textContent = isTruck ? T.truck : isFork ? T.forkName
    : t.type === 'drill' ? T[t.tid || 'drill'] + (t.no ? ' ' + t.no : '') : t.type === 'sort' ? T.sortTitle : t.type === 'tee' || t.type === 'cross' || t.type === 'tri' || t.type === 'branch' || t.type === 'sort2' ? T[t.type]
    : t.type === 'machine' ? T.mach[t.m] : T.convDir;
  $('popDirs').hidden = isTruck || isFork; tutDirHide();
  $('popPrioRow').hidden = !(t !== 'truck' && (isStation(t) || t.type === 'fac'));
  $('popFilterRow').hidden = !(t !== 'truck' && (t.type === 'sort' || t.type === 'sort2')); if (t !== 'truck') $('popFilterLab').textContent = t.type === 'sort2' ? T.abLab : T.filter; $('popSideRow').hidden = !(t !== 'truck' && (t.type === 'sort' || t.type === 'branch'));
  $('popAction').hidden = !isTruck && t.type !== 'drill';
  $('popAction').textContent = isTruck ? T.depart : t.off ? T.drillOff : T.drillOn;
  $('popRemove').hidden = isTruck || isFork;
  $('popKeep').hidden = isTruck || isFork || findKey(t) < 0;   /* v2.62：保管庫にしまう（地下の物だけ） */
  if (!isTruck && t.type === 'sort') {
    buildFilterBox($('popFilters'), t);
  }
  if (!isTruck && t.type === 'sort2') { t.ed = t.ed || 'a'; buildABBox($('popFilters'), t); }
  updatePop();
}
// 遊び方：施設・設置物・資源の一覧（今使える物だけ。絵つき）
function helpItemList() {
  const T = tx(), box = document.createElement('div'); box.className = 'hlist';
  const sec = (title, list) => {
    if (!list.length) return;
    const h = document.createElement('h4'); h.textContent = title; box.append(h);
    for (const [pic, name, desc] of list) {
      const row = document.createElement('div'); row.className = 'hrow2';
      const tx2 = document.createElement('div'); const b = document.createElement('b'); b.textContent = name; const d = document.createElement('div'); d.className = 'sub'; d.textContent = desc; tx2.append(b, d);
      row.append(pic, tx2); box.append(row);
    }
  };
  const itemPic = k => { const c2 = document.createElement('canvas'); c2.width = c2.height = 32; c2.className = 'thumb'; const g = c2.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(itemSprite(k), 4, 4, 24, 24); return c2; };
  const facs = ['lab', ...FAC_IDS.filter(f => S.unlock[f])];
  sec(T.hFacs, facs.map(f => [thumb(f), f === 'lab' ? T.labName : T.fac[f], f === 'lab' ? T.labDesc : T.facDesc[f]]));
  const tools = ['drill', 'fdrill', 'adrill', 'conv', 'sort', 'sort2', 'tee', 'cross', 'pipe', 'pipex', 'elev'].filter(t => ['drill', 'conv', 'sort'].includes(t) || S.unlock[t === 'pipex' ? 'pipe' : t]);
  sec(T.hTools, tools.map(t => [thumb(t), T[t], T.toolDesc[t] || '']));
  sec(T.hMachs, MACHINE_ORDER.filter(m => S.unlock[m]).map(m => { const def = MACHINES[m]; return [thumb('m:' + m), T.mach[m], def.post ? T.postRule : def.shower ? T.showerRule : def.valve ? T.valveRule : def.hop ? T.hopRule : def.box ? T.boxRule : def.bag ? T.bagRule : def.src ? T.aditRule : def.recipes.map(x => `${recIn(x)} → ${T.items[x.out]}`).join(' / ')]; }));
  sec(T.hRes, catalogIds().map(k => [itemPic(k), T.items[k], itemInfo(k).split('\n')[0]]));
  return box;
}
// 資源の説明文（データから作る）
// 45 そのマスの中の資源の割合（少ない物は「その他」。残りの数も）
function cellMix(b) {
  const T = tx(), cnt = {}; const N = 300;
  if (b.mat !== 'rock' && b.d !== undefined) {   // v2.23：割合の表から出す（0%は出さない・3%以下は「わずか」）
    const mx = cellMixOf(b), sum = mx.sum, parts = [];
    for (const [k, w] of [...mx.ws].sort((x, y) => y[1] - x[1])) {
      if (!(w > 0)) continue; const pc = w / sum * 100, nm = S.seenIt && S.seenIt[k] ? T.items[k] : '？';
      parts.push(pc > 3 ? `${nm} ${Math.round(pc)}%` : `${nm} ${T.fewMix}`);
    }
    return T.mixLine(parts.join('・'), b.left);
  }
  for (let i = 0; i < N; i++) { const k = oreFrom(b); cnt[k] = (cnt[k] || 0) + 1; }
  let other = 0; const parts = [];
  for (const [k, n] of Object.entries(cnt).sort((x, y) => y[1] - x[1])) { const pc = Math.round(n / N * 100); if (pc < 1) other += pc; else parts.push(`${S.seenIt && S.seenIt[k] ? T.items[k] : '？'} ${pc}%`); }
  if (other) parts.push(`${T.otherMix} ${other}%`);
  return T.mixLine(parts.join('・'), b.left);
}
function itemInfo(k, of) {
  const T = tx(), lines = [];
  const raw = RAW_NOTE[k];
  const bagOf = k === 'bag' && of && ITEMS[of] ? of : null;   // 袋詰めは中身の5個分×1.2
  lines.push(`${raw ? T.iRaw : T.iProd}　${T.worth} ${fmt(bagOf ? itemVal({ k: 'bag', of: bagOf, v: ITEMS[bagOf].v * 5 * 1.2 }) : itemVal({ k }))}`);
  if (raw) lines.push(T.iWhere[raw]);
  const made = []; const into = [];
  for (const m of MACHINE_ORDER) for (const rc of (MACHINES[m].recipes || [])) {
    if (rc.out === k) made.push(`${recIn(rc)}（${T.mach[m]}）`);
    if (rc.in === k || (rc.ins && rc.ins[k])) into.push(`${T.items[rc.out]}（${T.mach[m]}）`);
  }
  if (made.length) lines.push(`${T.iFrom}：${made.join('、')}`);
  if (k === 'fuel') lines.push(`${T.iFrom}：${T.facDesc.refinery}`);
  if (into.length) lines.push(`${T.iInto}：${into.join('、')}`);
  if (k !== 'bag' && k !== 'crate') lines.push(T.iBag);
  return lines.join('\n');
}
// レシピの材料の書き方（「鉄の延べ棒×1＋宝石×1」など）
const recIn = x => x.ins ? Object.entries(x.ins).map(([k2, n]) => `${tx().items[k2]}×${n}`).join('＋') : `${tx().items[x.in]}×${x.n}`;
// 81 資源の出る深さの表（岩盤ごと。まだ出ていない物は「？」）
function depthTable() {
  const T = tx(), nm = k => (S.seenIt && S.seenIt[k] ? T.items[k] : '？');
  const rows = [[T.dAlways, ['soil', 'stone']], [1, ['iron', 'clay']], [2, ['copper']], [3, ['gold', 'coal', 'ammonite']], [4, ['fossil']], [5, ['quartz', 'haniwa']], [6, ['silver', 'rareMin']], [7, ['dia']], [8, ['relic']], [9, ['mummy']]];
  return rows.map(([b, ks]) => `${typeof b === 'number' ? T.dBelow(b) : b}：${ks.map(nm).join('・')}`).join('\n') + '\n' + T.dWell;
}
// 原料の出る場所（言葉は iWhere）
const RAW_NOTE = { soil: 'soil', stone: 'stone', iron: 'iron', gold: 'gold', dia: 'dia' };
function popInfoText() {
  const t = popTarget, T = tx();
  if (t === 'truck') {
    const cnt = {}; for (const it of S.yard) cnt[it.k] = (cnt[it.k] || 0) + 1;   // v2.43：1号車だけの「積んだ数・売値・運転手」は消した（一覧の行ごとに出す）。v2.96：数える所がコメントの中に入ってしまっていた（いつも「-」だった）を直した
    const has = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]).slice(0, 5).map(k2 => `${T.items[k2]}×${cnt[k2]}`).join(' ');
    return `${T.yardHas}：${has || '-'}`;
  }
  if (t.type === 'fork') {
    const d = opOf(t);
    return `${T.loadedN} ${t.load.length}/${valOf(t)}\n${d ? T.driver(d.lv) : T.noDriver}`;
  }
  if (t.type === 'sort') return T.sortInfo;
  if (t.type === 'sort2') return T.sort2Info;
  const opW = isStation(t) ? opOf(t) : null;
  const opLine = isStation(t) ? '\n' + (opW ? T.manned(`Lv${opW.lv}`) : unmannedOf(t) > 0 ? T.unmannedAuto : T.unmanned) : '';   // v2.07：人がいなくても動いている時は（オートモード）
  if (t.type === 'machine') {
    const def = MACHINES[t.m];
    const rule = def.post ? T.postRule : def.shower ? T.showerRule : def.valve ? T.valveRule : def.hop ? T.hopRule : def.box ? T.boxRule : def.bag ? T.bagRule : def.src ? T.aditRule
      : def.recipes.map(x => `${recIn(x)} → ${T.items[x.out]}`).join(' / ');
    const have = def.hop ? hopHave(t) : def.bag ? (Object.entries(t.bags || {}).map(([k2, n]) => `${T.items[k2]}×${n}`).join(' ') || '-')
      : [def.oilIn && (t.liq || 0) > 0 ? T.oilPipeHave(Math.floor(t.liq)) : '', ...Object.entries(t.buf).filter(([, n]) => n > 0).map(([k2, n]) => `${T.items[k2]}×${n}`)].filter(Boolean).join(' ') || '-';   /* v2.84：化学プラントは管の石油も */
    const K = T.kv, rows = [];
    if (def.bag || def.src || def.hop || def.valve || def.shower || def.post) rows.push([K.rec, rule]); else rows.push([K.rec, def.recipes.map(x => `${recIn(x)} → ${T.items[x.out]}`).join('\n') + (def.oilIn ? '\n' + T.oilInRule : '')]);   // 作り方は1行に1つ
    if (!def.post) rows.push([K.out, `${ARROW[t.dir]}`], [def.hop ? T.hopIn : K.inp, have]);   /* v2.78：詰所は出す向き・材料なし */
    rows.push([K.st, def.post ? postState(t) : def.shower ? showerState(t) : def.valve ? valveState(t) : def.hop ? T.hopHold((t.hold || []).length, def.hop) : t.cur ? T.making : T.waiting]);
    if (isStation(t)) rows.push([K.op, opW ? `Lv${opW.lv}` : K.none]);
    if (def.post) rows.push([T.postZoneL, postZoneTxt(t)], [T.postStaffL, T.postStaff(postStaffN(t))]);
    return { kv: rows };
  }
  return opLine.trim();
}
function updateEject() {   // 機械の「材料を排出」ボタン
  const t = popTarget, b = $('popEject'), T = tx();
  const ok = t && t !== 'truck' && t.type === 'machine' && !MACHINES[t.m].src && !MACHINES[t.m].post;
  const n = !ok ? 0 : MACHINES[t.m].hop ? (t.hold || []).length : Object.values(MACHINES[t.m].bag ? t.bags || {} : t.buf || {}).reduce((a, v) => a + v, 0);
  b.hidden = !ok; if (!ok) return;
  b.textContent = t.eject ? T.ejecting(n) : (MACHINES[t.m].hop ? T.hopEject : T.eject) + (n ? `（${n}）` : ''); b.disabled = !n && !t.eject; b.classList.toggle('active', !!t.eject);
}
function updatePop() {
  $('pop').classList.toggle('workerPop', !!(popTarget && (popTarget.type === 'worker' || popTarget.type === 'dog')));   /* v2.55：作業員の窓は「ついていく」が主、「別の仕事へ」は控えめ */
  updateEject();
  { const t = popTarget, on = t !== 'truck' && isPost(t); $('popPostRow').hidden = !on; if (on) { $('popDirs').hidden = true; document.querySelectorAll('#popPostRow [data-pm]').forEach(b => b.classList.toggle('active', b.dataset.pm === (t.mode === 'price' ? 'price' : 'speed'))); } }   /* v2.78：詰所の切り替え */
  { const t = popTarget, on = !!(t && t !== 'truck' && t.type === 'machine' && MACHINES[t.m] && MACHINES[t.m].valve);   /* v2.74：バルブの稼働／停止 */
    $('popValveRow').hidden = !on; if (on) document.querySelectorAll('#popValveRow [data-vo]').forEach(b => b.classList.toggle('active', (b.dataset.vo === '1') === !t.off)); }
  { const t = popTarget, on = !!(t && t !== 'truck' && t.type === 'machine' && MACHINES[t.m] && MACHINES[t.m].hop);   /* v2.67：ホッパーの出し方 */
    $('popHopRow').hidden = $('popHopNRow').hidden = !on;
    if (on) { const T = tx(), fill = (id, arr, attr, f, cur) => { const el = $(id), sig = lang + arr.join(); if (el.dataset.sig !== sig) { el.dataset.sig = sig; el.replaceChildren(...arr.map(v => { const b = document.createElement('button'); b.dataset[attr] = v; b.textContent = f(v); return b; })); } el.querySelectorAll('button').forEach(b => b.classList.toggle('active', +b.dataset[attr] === cur)); };
      fill('popHopT', HOP_T, 'ht', T.hopSec, t.hopT || 5); fill('popHopN', HOP_N, 'hn', T.hopPcs, t.hopN || 0); } }
  { const t = popTarget, on = !!(t && t !== 'truck' && (t.type === 'sort' || (t.type === 'pend' && t.tid === 'sort')) && sk('sortPlus2'));   // 68：のみ／以外
    $('popInvRow').hidden = !on; if (on) document.querySelectorAll('#pop [data-pinv]').forEach(b => b.classList.toggle('active', (b.dataset.pinv === '1') === !!t.inv)); }
  if (!popTarget || popTarget.type === 'digcell' || popTarget.type === 'item' || popTarget.type === 'worker' || popTarget.type === 'dog' || popTarget.type === 'pick' || popTarget.type === 'elev' || popTarget.type === 'elevPlace' || popTarget.type === 'lid' || popTarget.type === 'lamp' || popTarget.type === 'deco') return;   // v1.81：飾りも（前は説明がすぐ上書きされて消えた）
  const t = popTarget, T = tx();
  if (t.type === 'pend') {
    document.querySelectorAll('#pop [data-pdir]').forEach(b => b.classList.toggle('active', b.dataset.pdir === t.dir));
    document.querySelectorAll('#pop [data-pf]').forEach(b => b.classList.toggle('active', b.dataset.pf === t.filter || (t.filters || []).includes(b.dataset.pf)));
    document.querySelectorAll('#pop [data-ps]').forEach(b => b.classList.toggle('active', b.dataset.ps === t.side));
    $('popAction').disabled = S.money < placeCost(t.tid); return;
  }
  if (t.type === 'fac' || t.type === 'well' || t.type === 'pipe') {
    document.querySelectorAll('#pop [data-pp]').forEach(b => b.classList.toggle('active', +b.dataset.pp === (t.prio === undefined ? 1 : t.prio)));
    const tanks = t.type === 'fac' && LIQ_FAC[t.f] ? (t.liq > 0 || pipeNets().nets.some(n => n.facs.includes(t)) ? `${t.lk === 'oil' ? T.tankOil : T.tankHot} ${Math.floor(t.liq || 0)}/${BAL.tankCap}` + (`　${t.open ? T.facOpenOn : T.facOpenWait}`) + (t.f === 'spa' && pipeNets().nets.some(n => n.mixed && n.facs.includes(t)) ? '\n' + T.spaOily : '') : T.facLiqNone) : '';   /* v2.58：製油所も営業中／準備中。石油の混ざった管の温泉は、その理由 */   // v2.37：営業中／準備中
    if (t.type === 'fac') {
      const ws = facWorkers(t), col = S.museum || {};
      const extra = t.f === 'museum' ? `${T.museumCol(Object.keys(col).length, RARE.length)}\n${Object.entries(col).map(([k2, n]) => `${T.items[k2]}×${n}`).join('　') || '-'}\n${T.guests(visitors(t))}` : `${tanks}` + (t.f === 'spa' ? `\n${T.guests(visitors(t))}\n${T.spaShop}：${Object.entries(t.stock || {}).filter(([, n]) => n > 0).map(([k2, n]) => `${T.items[k2]} ${n}/10`).join('　') || T.hcEmpty}` : '');
      $('popInfo').innerText = t.f === 'park' ? `${T.facDesc.park}\n${tanks}` : t.f === 'hc' || t.f === 'shop' ? `${T.facDesc[t.f]}\n${Object.entries(t.stock || {}).filter(([, n]) => n > 0).map(([k2, n]) => `${hcName(k2)} ${n}/10`).join('　') || T.hcEmpty}\n${T.guests(visitors(t))}\n${ws.length ? T.facStaff(ws.length, facSlotsOf(t)) : T.facNoOp}` : t.f === 'vend' ? `${T.facDesc.vend}\n${T.vendN(Math.min(3, S.fac.filter(f2 => f2.f === 'vend').length))}` : `${T.facDesc[t.f]}\n${extra}\n${ws.length ? T.facStaff(ws.length, facSlotsOf(t)) : T.facNoOp}`;   // 自販機は人がいらない
    }
    else if (t.type === 'well') { const n = wellNet(findKey(t)); $('popInfo').innerText = `${T.wellDesc[t.kind]}\n${n && n.facs.length ? (n.kind !== t.kind ? T.wellMix : T.wellOn) : T.wellOff}`; }   // v2.30：混ざった網で流れていない方の湧き口
    else { const cr = t.x !== undefined, n = cr ? (pipeNetAtV(pxEnds(t.x)[0]) || pipeNetAtV(pxEnds(t.x)[2])) : pipeNetAtV(eA(t.e)); $('popInfo').innerText = `${cr ? T.pipexDesc : T.pipeDesc}\n${n && n.mixed ? T.pipeMix : n && n.kind ? (n.kind === 'oil' ? T.tankOil : T.tankHot) + '：' + (n.flow ? T.pipeFlow : T.pipeIdle) : T.pipeIdle}`; }
    return;
  }
  document.querySelectorAll('#pop [data-pdir]').forEach(b => b.classList.toggle('active', t !== 'truck' && b.dataset.pdir === t.dir));
  document.querySelectorAll('#pop [data-pf]').forEach(b => b.classList.toggle('active', b.dataset.pf === t.filter || (t.filters || []).includes(b.dataset.pf)));
  document.querySelectorAll('#pop [data-ps]').forEach(b => b.classList.toggle('active', b.dataset.ps === t.side));
  document.querySelectorAll('#pop [data-pp]').forEach(b => b.classList.toggle('active', t !== 'truck' && +b.dataset.pp === (t.prio === undefined ? 1 : t.prio)));
  const info = popInfoText();
  $('popInfo').hidden = !info;
  if (info && info.kv) {   // 見出し（固定の列）＋中身（右で折り返す）
    const box = $('popInfo'), sig = JSON.stringify(info.kv);
    if (box.dataset.sig !== sig) { box.dataset.sig = sig; box.innerHTML = ''; const gr = document.createElement('div'); gr.className = 'kv';
      for (const [k2, v] of info.kv) { const a = document.createElement('span'); a.className = 'k'; a.textContent = k2; const cn = document.createElement('span'); cn.className = 'c'; cn.textContent = k2 ? '：' : ''; const b = document.createElement('span'); b.className = 'v'; b.textContent = v; if (k2) gr.append(a, cn, b); else { b.style.gridColumn = '1 / -1'; gr.append(b); } }   // 「：」は自分の列（位置がそろう）
      box.append(gr); }
  } else { $('popInfo').dataset.sig = ''; $('popInfo').innerText = info; }
  {   // v2.40：ヤード：トラックの一覧（v2.43：運転手の顔・積んだ数・売値・いまの様子を行ごとに。行の高さは様子が変わっても同じ）
    const tl = $('popTrucks');
    if (t !== 'truck') { tl.hidden = true; tl.dataset.sig = ''; }
    else {
      tl.hidden = false;
      const rows = S.fleet.map((x, i) => { const d = opOf(x), sh = truckShown(x); return { n: i + 1, lv: x.lv || 0, ld: sh.ld, val: sh.val, cap: truckCapOf(x), st: truckStatus(x), c: nextCost(x), drv: d ? (d.boss ? 2 : 1) : 0, x }; });
      const sig = JSON.stringify(rows.map(r => [r.n, r.lv, r.ld, r.val, r.cap, r.st, r.c, r.drv, r.c !== null && S.money >= r.c]));
      if (tl.dataset.sig !== sig) {
        tl.dataset.sig = sig; tl.innerHTML = '';
        for (const r of rows) {
          const row = document.createElement('div'); row.className = 'trow';   // v2.44：3段（号車・積んだ数・売値／いまの様子／レベルとボタン）。省略しないで全部読める
          const face = document.createElement('canvas'); face.className = 'tface'; face.width = face.height = 8; drawDriverFace(face, r.drv); face.title = r.drv ? T.driverOn : T.truckNoDriver;
          const l1 = document.createElement('div'); l1.className = 'tl1';
          const a = document.createElement('span'); a.className = 'tname'; a.textContent = `${T.truckNo(r.n)}　${r.ld}/${r.cap}　${T.worth} ${fmt(r.val)}`;
          l1.append(face, a);
          const b = document.createElement('div'); b.className = 'tst'; b.textContent = r.st;
          const l3 = document.createElement('div'); l3.className = 'tl3';
          const lv = document.createElement('span'); lv.className = 'tlv'; lv.textContent = T.lv(r.lv);
          let btn; if (r.c === null) { btn = document.createElement('button'); btn.textContent = T.maxed; btn.disabled = true; }
          else { btn = costBtn(T.levelUp, r.c, () => { levelUp(r.x); updatePop(); updateUI(); }); btn.disabled = S.money < r.c; }
          l3.append(lv, btn);
          if (rows.length > 1) {   /* v2.54：いつでも売れる（積んでいた物はヤードへ） */ const sb = document.createElement('button'); sb.className = 'tsell'; sb.textContent = `${T.sellB} +${fmt(truckValOf(r.x))}`; sb.addEventListener('click', () => { sellTruck(r.x); updatePop(); updateUI(); }); l3.append(sb); }   /* v2.54：車ごとに売る（出かけている車は戻ってから） */
          row.append(l1, b, l3); tl.append(row);
        }
      }
      $('popLevel').hidden = true; $('popLvUp').hidden = true;   // v2.43：ヤードの窓のレベルアップは1号車しか上がらなかったので廃止（行ごとのボタンで）
      $('popAction').disabled = !S.fleet.some(x => x.phase === 'here' && x.load > 0);   // 今すぐ出発：積んでいる車がいる時だけ
    }
  }
  const g = grpOf(t), lv = lvOf(t), cost = nextCost(t), unit = T.pwUnit[g];
  const showPw = g !== 'drill';   // ドリルの掘る強さは小数になるので、レベルだけ
  $('popLevel').textContent = `${T.lv(lv)}` + (showPw ? `
${T.pw[g]} ${unit(lvVal(g, lv))}` + (cost !== null ? ` → ${unit(lvVal(g, lv + 1))}` : '') : '')
    + (g === 'belt' ? `\n${T.beltCapT} ${capTxt(BELT_CAP[lv])}` + (cost !== null ? ` → ${capTxt(BELT_CAP[lv + 1])}` : '') : '')
    + (g === 'machine' && t.m && !MACHINES[t.m].src ? `\n${T.valueUp} ×${fmtMul(valueMul({ lv }))}` + (cost !== null ? ` → ×${fmtMul(valueMul({ lv: lv + 1 }))}` : '') : '')
    ;
  const btn = $('popLvUp'); btn.innerHTML = '';
  if (cost === null) { const cn = t !== 'truck' || true ? coNeed(t) : null; btn.textContent = cn ? T.coNeed(cn) : T.maxed; btn.disabled = true; }
  else {
    btn.append(document.createTextNode(T.levelUp + ' '));
    const sm = document.createElement('small'); sm.textContent = fmt(cost); btn.append(sm);
    btn.disabled = S.money < cost;
  }
  $('popAction').disabled = t === 'truck' && !S.fleet.some(x => x.phase === 'here' && x.load > 0);
  if (t !== 'truck' && t.type === 'drill') { $('popAction').textContent = t.off ? T.drillOff : T.drillOn; $('popAction').classList.toggle('active', !t.off); }
  else $('popAction').classList.remove('active');
}
const popLive = t => !!t && (t === 'truck' || t.type === 'truck' || t.type === 'machine' || t.type === 'drill' || t.type === 'fac' || (t.type === 'lamp' && !!(t.vend || (S.vends || {})[key(t.c, t.r)])));   // v2.21：時間を止めないメニュー（コンベア・資源・重なりの選択などは止める）。v2.42：ヤード（トラック）の窓も止めない（キノメノ）
let popDragPos = null;   // v2.39：詳細の窓を動かした位置（閉じたら元へ）
const moneyBot = () => { const b = $('moneyHud') && $('moneyHud').querySelector('b'), r = b && b.getBoundingClientRect(); return r && r.height && !document.body.classList.contains('hideUI') ? Math.round(r.bottom + 4) : hdrH + 4; };   // v2.39：資金の行の下（その下の情報は除く）
function closePop() { popTarget = null; popDragPos = null; $('pop').hidden = true; if (cutBub && cutBub.kind === 'fac') { cutBub = null; $('cutBub').hidden = true; } }
function placePop() {
  if (!popTarget) return;
  const p = popCell();
  if (!p) { closePop(); return; }
  const pop2 = $('pop');
  const sx = offX + (p.c + 0.5 - cam.x) * cp, sy = (p.r - cam.y) * cp;
  let x = sx - pop2.offsetWidth / 2;
  if (!popAnchor) popAnchor = { h: pop2.offsetHeight, above: sy + cp + 6 + pop2.offsetHeight > window.innerHeight - 8 };
  let y = popAnchor.above ? sy - popAnchor.h - 6 : sy + cp + 6;
  x = clamp(x, 8, window.innerWidth - pop2.offsetWidth - 8);
  const dsh = $('dash'), bot = dsh && !dsh.hidden && getComputedStyle(dsh).display !== 'none' ? dsh.getBoundingClientRect().top : window.innerHeight;   // 下のタブより上に収める
  const mb = moneyBot();
  pop2.style.maxHeight = Math.max(160, bot - mb - 10) + 'px';   // 画面より高い時は、中をスクロール。v2.39：資金の行より下
  if (popDragPos) { pop2.style.left = clamp(popDragPos.x, 4, window.innerWidth - pop2.offsetWidth - 4) + 'px'; pop2.style.top = clamp(popDragPos.y, mb, Math.max(mb, bot - 40)) + 'px'; return; }   // v2.39：動かした位置
  pop2.style.left = x + 'px'; pop2.style.top = Math.max(mb, Math.min(y, bot - pop2.offsetHeight - 4)) + 'px';
}
{   // v2.39：詳細の上（題の行）をつかんで動かす
  const hd = $('pop').querySelector('.head'); let dr = null;
  hd.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = $('pop').getBoundingClientRect(); dr = { sx: e.clientX, sy: e.clientY, x0: r.left, y0: r.top, moved: false }; try { hd.setPointerCapture(e.pointerId); } catch (err) { } });
  hd.addEventListener('pointermove', e => { if (!dr) return; const dx = e.clientX - dr.sx, dy = e.clientY - dr.sy; if (!dr.moved && Math.abs(dx) + Math.abs(dy) < 6) return; dr.moved = true; popDragPos = { x: dr.x0 + dx, y: dr.y0 + dy }; placePop(); });
  const end = () => { dr = null; }; hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
  hd.style.touchAction = 'none'; hd.style.cursor = 'grab';
}
document.querySelectorAll('#pop [data-pdir]').forEach(b => b.addEventListener('click', () => {
  if (S.tut2 && S.tut2.step === 'drillDir' && popTarget && popTarget.type === 'drill') S.tut2.did = true;   // 案内：ドリルの向きを変えた
  if (popTarget && popTarget !== 'truck' && popTarget.type !== 'fork' && popTarget.type !== 'digcell') { popTarget.dir = b.dataset.pdir; popTarget.stuck = false; updatePop(); }
}));
document.querySelectorAll('#pop [data-pinv]').forEach(b => b.addEventListener('click', () => {
  if (popTarget && popTarget !== 'truck') { popTarget.inv = b.dataset.pinv === '1'; updatePop(); }
}));
document.querySelectorAll('#pop [data-ps]').forEach(b => b.addEventListener('click', () => {
  if (popTarget && popTarget !== 'truck') { popTarget.side = b.dataset.ps; updatePop(); }
}));
$('popPostRow').addEventListener('click', e => { const b = e.target.closest('[data-pm]'), t = popTarget; if (!b || !isPost(t)) return; t.mode = b.dataset.pm === 'price' ? 'price' : 'speed'; supZ.t = -1; updatePop(); });   /* v2.78 */
$('popSup').addEventListener('click', () => { const t = popTarget; if (!t || t.type !== 'worker' || !t.w || t.w.boss) return; const w = t.w, T = tx();
  if (w.sup) { delete w.sup; say(T.supOff, 2500); }
  else if (supN() >= supMax()) { say(supMax() ? T.supFull(supMax()) : T.supNone, 3500); return; }
  else { w.sup = 1; say(T.supDone, 2500); }
  openPop(t); updateUI(); });   /* v2.77 */
$('popFire').addEventListener('click', () => { const t = popTarget; if (!t || t.type !== 'worker' || !t.w || t.w.boss) return; const w = t.w, T = tx();
  askConfirm(T.supFireQ, () => { if (followObj === w) followObj = null; fireWorker(w.id); closePop(); say(T.supFired, 2500); updateUI(); }); });
$('supClose').addEventListener('click', () => { $('supBox').hidden = true; });
$('popValveRow').addEventListener('click', e => { const b = e.target.closest('[data-vo]'), t = popTarget; if (!b || !t || t.type !== 'machine' || !MACHINES[t.m] || !MACHINES[t.m].valve) return; t.off = b.dataset.vo !== '1'; updatePop(); });   /* v2.74 */
['popHopT', 'popHopN'].forEach(id => $(id).addEventListener('click', e => { const b = e.target.closest('button'), t = popTarget; if (!b || !t || t.type !== 'machine' || !MACHINES[t.m] || !MACHINES[t.m].hop) return; if (b.dataset.ht) t.hopT = +b.dataset.ht; if (b.dataset.hn !== undefined) t.hopN = +b.dataset.hn; t.hopAcc = 0; t.hopQ = 0; updatePop(); }));   /* v2.67 */
$('popEject').addEventListener('click', () => { const t = popTarget; if (t && t.type === 'machine') { t.eject = !t.eject; updatePop(); } });
$('popLvUp').addEventListener('click', () => { if (popTarget && popTarget.type === 'worker') { const w = popTarget.w; if (w && w.target) { leavePost(w); say(tx().moveJobMsg, 2500); } closePop(); updateUI(); return; } if (popTarget) { levelUp(popTarget); updatePop(); updateUI(); } });   /* v2.54：作業員の窓では「別の仕事へ」 */
document.querySelectorAll('#pop [data-pp]').forEach(b => b.addEventListener('click', () => { if (popTarget && popTarget !== 'truck') { popTarget.prio = +b.dataset.pp; updatePop(); } }));
$('popAction').addEventListener('click', () => {
  if (popTarget && popTarget.type === 'dog') { followObj = dog; followWait = null; say(tx().followOn, 2500); closePop(); updateUI(); return; }   // v3.13：犬についていく
  if (popTarget && (popTarget.type === 'item' || popTarget.type === 'worker')) { const o = popTarget.obj || popTarget.w; if (o) { followObj = o; followWait = null; say(tx().followOn, 2500); } closePop(); updateUI(); return; }   // v2.38：ついていく
  if (popTarget && popTarget.type === 'well') { const k = findKey(popTarget); if (k >= 0) { S.lids[k] = popTarget; S.st.delete(k); S.stVer++; } closePop(); updateUI(); return; }   // ふたをする
  if (popTarget && popTarget.type === 'lid') { const k = key(popTarget.c, popTarget.r); if (!S.st.has(k) && S.lids[k]) { S.st.set(k, S.lids[k]); delete S.lids[k]; S.stVer++; } closePop(); updateUI(); return; }   // ふたを外す
  if (popTarget && popTarget.type === 'digcell') { digAt(popTarget.c, popTarget.r); closePop(); updateUI(); return; }
  if (popTarget && popTarget.type === 'pend') { if (placePend(popTarget)) closePop(); updateUI(); return; }
  if (popTarget && popTarget !== 'truck' && popTarget.type === 'drill') { popTarget.off = !popTarget.off; popTarget.stuck = false; updatePop(); return; }
  departNow(); updatePop();
});
$('popKeep').addEventListener('click', () => {
  const t = popTarget; if (!t || t === 'truck') return;
  const k = findKey(t); if (k >= 0 && storeAt(k)) { closePop(); updateUI(); }
});
$('popRemove').addEventListener('click', () => {
  const t = popTarget; if (!t || t === 'truck') return;
  const doRm = () => {
    if (t.type === 'fac') removeFac(t);
    else if (t.type === 'elev') removeElev(key(t.c, t.r));
    else if (t.type === 'lamp' && t.vend) { const k2 = key(t.c, t.r); if (S.vends[k2]) { delete S.vends[k2]; const back = Math.floor(COST.vend / 2); S.money += back; pop('+' + back, t.c + 0.5, t.r + 0.3, 'sale'); } }
    else if (t.type === 'lamp') removeLamp(key(t.c, t.r));
    else if (t.type === 'pipe') { if (t.x !== undefined) removeCross(t.x); else removePipeEdge(t.e); }
    else if (t.type === 'deco') removeDeco(key(t.c, t.r));
    else { const k = findKey(t); if (k >= 0) removeAt(k); }
    closePop(); updateUI();
  };
  if (t.type !== 'fac' && t.type !== 'elev' && t.type !== 'lamp' && isLineLike(t)) doRm(); else askConfirm(tx().removeQ, doRm);   // コンベア以外は尋ねる
});
onTap($('popClose'), closePop);

// ---- 下のメニュー：設置（ドリル・コンベア・機械）／施設／スキル／強化／工事（掘削・撤去） ----
let menuOpen = false, openCat = null, openGrp = null;
// 設置の中の3つの項目と、その種類（研究したものだけ。レベル1では追加要素は見せない）
const grpList = g => g === 'drill' ? ['drill', ...['fdrill', 'adrill'].filter(t => S.unlock[t])]
  : g === 'belt' ? ['conv', ...(coLv() >= 1 ? ['sort'] : []), ...['sort2', 'tee', 'branch', 'tri', 'cross'].filter(t => S.unlock[t])]
  : g === 'pipe' ? (S.unlock.pipe ? ['pipe', 'pipex'] : [])
  : g === 'other' ? [...['elev', 'lamp', 'vend'].filter(t => S.unlock[t]), ...(S.unlock.adit ? ['m:adit'] : []), ...OTHER_M.filter(m => S.unlock[m]).map(m => 'm:' + m)]   /* v2.54：横穴掘削口は「その他」 */   /* v2.79：シャワー室・監督詰所も「その他」 */
  : g === 'deco' ? [...DECO_IDS.filter(d => S.office.lv >= DECO_LV[d]), ...(S.office.lv >= FAN_LV ? ['dc_fan'] : []), ...(S.office.lv >= BOARD_LV ? ['dc_board'] : [])]   // v1.98：送風機も飾りの中   // v1.81：飾りは会社レベルで順に増える
  : g === 'fac' ? (facOk() ? facTools() : [])
  : g === 'works' ? ['dig', 'remove', ...(S.unlock.pipe ? ['pipeRm'] : []), 'keepin', ...(YARD_C < 0 ? ['yard'] : [])]
  : g === 'keep' ? keepGroups().map(e => 'k:' + e.id + '@' + e.lv)
  : MACHINE_ORDER.filter(m => S.unlock[m] && m !== 'adit' && !OTHER_M.includes(m)).map(m => 'm:' + m);
const OTHER_M = ['shower', 'post'];   // v2.79：物を作らない部屋は「機械」でなく「その他」に並べる
const DECO_IDS = ['dc_flag', 'dc_sign', 'dc_plant', 'dc_bench', 'dc_photo', 'dc_ore', 'dc_cart', 'dc_elight', 'dc_ladder', 'dc_fence'];
const BOARD_LV = 8;   // v2.23：説明板（会社レベル6）
const FAN_LV = 2;   // v1.93：送風機（設備・飾りと同じ層に置く）が置けるようになる会社レベル
const DECO_LV = { dc_plant: 3, dc_fence: 4, dc_flag: 5, dc_sign: 6, dc_bench: 6, dc_ladder: 7, dc_elight: 7, dc_cart: 8, dc_photo: 9, dc_ore: 9 };   /* v2.54：1レベルに0〜2つ（序盤は1つまで）。送風機は2のまま */   // v1.81：飾りが置けるようになる会社レベル
const BUILD_GRPS = ['drill', 'belt', 'pipe', 'machine', 'other', 'deco', 'fac', 'works', 'keep'];   /* v2.62：保管庫（しまった物があれば出る） */   // v1.00：工事（掘削・撤去・施設）も設置の中へ
const SOON_GRP = { drill: ['fdrill', 'adrill'], belt: ['sort', 'sort2', 'tee', 'branch', 'tri', 'cross'], pipe: ['pipe'], other: ['elev', 'lamp', 'vend'] };
function soonList(g) {   /* v2.51：あと2レベルまでに置けるようになる物（[道具, 会社レベル]） */
  if (!S || S.tut) return [];
  const off = S.co0 ? 0 : 1, ol = S.office.lv, out = [];
  const add = (tid, L) => { if (L > ol && L <= ol + 2) out.push([tid, L]); };
  if (g === 'machine') { for (const m of MACHINE_ORDER) { if (S.unlock[m]) continue; const id = 'm:' + m; if (m === 'adit' || OTHER_M.includes(m)) continue; if (m === 'kiln') add(id, 1 - off); else if (CO_UNLOCK[id] !== undefined && isGrant(id)) add(id, CO_UNLOCK[id] - off); } }
  if (g === 'other') for (const m of OTHER_M) { const id = 'm:' + m; if (!S.unlock[m] && CO_UNLOCK[id] !== undefined && isGrant(id)) add(id, CO_UNLOCK[id] - off); }
  if (g === 'other' && !S.unlock.adit) add('m:adit', CO_UNLOCK['m:adit'] - off);   /* v2.54：横穴掘削口は「その他」 */
  else if (SOON_GRP[g]) { for (const t of SOON_GRP[g]) { if (t === 'sort') { if (coLv() < 1) add('sort', 1 - off); continue; } const id = 't:' + t; if (!S.unlock[t] && CO_UNLOCK[id] !== undefined && isGrant(id)) add(t, CO_UNLOCK[id] - off); } }
  else if (g === 'deco') { for (const d of DECO_IDS) add(d, DECO_LV[d]); add('dc_fan', FAN_LV); add('dc_board', BOARD_LV); }
  return out.sort((a, b) => a[1] - b[1]);
}
function soonBtn(id, L) {   /* 灰色の影（名前はふせる） */
  const T = tx(), b = document.createElement('button'); b.className = 'si soon'; b.disabled = true;
  b.append(thumb(id));
  const lab = document.createElement('span'); lab.className = 'nm'; lab.append(document.createTextNode(T.soonName));
  const sm = document.createElement('small'); sm.textContent = T.soonLv(L); lab.append(sm); b.append(lab);
  return b;
}
const facTools = () => [...(!S.lab.built ? ['lab'] : []), ...FAC_IDS.filter(f => S.unlock[f])];
const toolId = () => (tool === 'machine' ? 'm:' + machSel : tool);
const grpOfTool = () => (keepSel && toolId() === keepSel.id ? 'keep' : BUILD_GRPS.find(g => grpList(g).includes(toolId())) || null);
function catOfTool() {
  if (grpOfTool()) return 'build';
  return null;
}
const NEW_BASIC = new Set(['drill', 'conv', 'sort', 'dig', 'remove', 'm:kiln']);
const isNewTool0 = id => id.startsWith('k:');   // 最初からある物は「new」にしない
const isNewTool = id => !NEW_BASIC.has(id) && !isNewTool0(id) && !(S.seen && S.seen[id]);
function setTool(id) {
  keepSel = null;
  if (S.seen && id && id !== 'none' && id !== 'pan') S.seen[id] = 1;   // 一度使ったら「new」は消える
  if (id.startsWith('m:')) { machSel = id.slice(2); tool = 'machine'; }
  else tool = id;
  if (id === 'lab' || isFacTool(id)) showSurface();   // v1.70：地上に置く物は、置ける所が見えるように
  const m = memGet(toolId());   // 前に選んだ向き（コンベアは、はじめは「オート」）
  dir = m || (tool === 'conv' ? 'auto' : dir === 'auto' ? 'right' : dir);
}
// 縮小した絵（メニュー用）：いつもの描画を小さなキャンバスに描く
const thumbCache = new Map();
function thumb(id) {
  const key2 = id + ':' + (id === 'machine' ? machSel : '');
  if (thumbCache.has(key2) && id !== 'conv' && id !== 'sort' && id !== 'sort2') return thumbCache.get(key2);
  const c2 = document.createElement('canvas'); c2.width = c2.height = 48; c2.className = 'thumb';
  const saved = [ctx, cp]; ctx = c2.getContext('2d'); cp = 48;
  try {
    if (id.startsWith('m:')) drawMachine(0, 0, { m: id.slice(2), dir: 'right', cur: null });
    else if (isDrillTool(id)) drawDrill(0, 0, { dir: 'down', tid: id });
    else if (id === 'conv' || id === 'sort' || id === 'sort2' || id === 'tee' || id === 'cross' || id === 'tri' || id === 'branch') drawBeltCell(0, 0, { type: id, dir: id === 'tee' || id === 'tri' || id === 'branch' || id === 'sort2' ? 'up' : 'right', filter: 'iron', side: 'left', a: ['iron'], b: ['gold'] }, 0, true);
    else if (id === 'lab') { ctx.translate(0, -YARD_R * cp); drawLabAt(0, true); }
    else if (isFacTool(id)) { ctx.imageSmoothingEnabled = false; ctx.drawImage(sprite(id), 0, 0, 48, 48); }
    else if (id === 'pipe' || id === 'pipex') drawPipeIcon(0, 0, id === 'pipex');
    else if (id.startsWith('dc_')) drawDeco(0, 0, id);
    else if (id === 'elev') drawElev(0, 0);
    else if (id === 'lamp') { drawLamp(0, 0, false); }
    else if (id === 'vend') { ctx.imageSmoothingEnabled = false; ctx.drawImage(sprite('vend'), 0, 0, 48, 48); }
    else if (id === 'yard') { ctx.fillStyle = '#9aa0a8'; ctx.fillRect(2, 30, 44, 14); ctx.fillStyle = '#3f7cc4'; ctx.fillRect(8, 14, 22, 18); ctx.fillStyle = '#2b2b2e'; ctx.fillRect(30, 20, 12, 12); }
    else if (id === 'dig') { ctx.fillStyle = groundColor({ mat: 'soil' }, SKY); ctx.fillRect(4, 4, 40, 40); ctx.strokeStyle = '#2b2b2e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(12, 36); ctx.lineTo(34, 14); ctx.moveTo(26, 12); ctx.lineTo(38, 20); ctx.stroke(); }
    else if (id === 'yardX') {}
    else if (id === 'keepin') { ctx.fillStyle = '#b08a55'; ctx.fillRect(8, 18, 32, 24); ctx.fillStyle = '#8a6a3e'; ctx.fillRect(6, 12, 36, 8); ctx.fillStyle = '#5b4426'; ctx.fillRect(20, 24, 8, 3); ctx.strokeStyle = '#2b2b2e'; ctx.lineWidth = 2; ctx.strokeRect(8, 18, 32, 24); ctx.strokeRect(6, 12, 36, 8); }   /* 倉庫の箱 */
    else if (id === 'pipeRm') { ctx.lineCap = 'butt'; ctx.strokeStyle = THEME.pipe.line; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 28, 28); ctx.strokeStyle = THEME.pipe.body; ctx.lineWidth = 5; ctx.strokeRect(10, 10, 28, 28); ctx.fillStyle = THEME.pipe.joint; for (const [x, y] of [[10, 10], [38, 10], [10, 38], [38, 38]]) ctx.fillRect(x - 4, y - 4, 8, 8); ctx.strokeStyle = '#2b2b2e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(18, 18); ctx.lineTo(30, 30); ctx.moveTo(30, 18); ctx.lineTo(18, 30); ctx.stroke(); }   /* v2.80：パイプ撤去 */
    else if (id === 'remove') { ctx.strokeStyle = '#2b2b2e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(36, 36); ctx.moveTo(36, 12); ctx.lineTo(12, 36); ctx.stroke(); }
  } finally { [ctx, cp] = saved; }
  thumbCache.set(key2, c2);
  return c2;
}
// v2.23：作り方を読みやすく改行（1行に1つ。短い物は2つを1行に）
function recLines(def) {
  const T = tx(), xs = def.recipes.map(x => `${recIn(x)}→${T.items[x.out]}`), out = [];
  for (let i = 0; i < xs.length; i++) { if (i + 1 < xs.length && xs[i].length + xs[i + 1].length <= 12) { out.push(xs[i] + '・' + xs[i + 1]); i++; } else out.push(xs[i]); }
  return out.join('\n');
}
function keepBtn(id) {   // 保管庫の1行（同じ物・同じレベル ×n）
  const T = tx(), b = document.createElement('button'); b.className = 'si';
  const at = id.lastIndexOf('@'), rid = id.slice(2, at), lv = +id.slice(at + 1), n = keepList().filter(e => e.id === rid && (e.lv || 0) === lv).length;
  const name = rid.startsWith('m:') ? T.mach[rid.slice(2)] : T[rid] || rid;
  b.append(thumb(rid));
  const lab = document.createElement('span'); lab.className = 'nm'; lab.append(document.createTextNode(name));
  const sm = document.createElement('small'); sm.textContent = `Lv${lv + 1} ×${n}`; lab.append(sm); b.append(lab);
  if (rid.startsWith('m:')) { const def = MACHINES[rid.slice(2)]; const rc = document.createElement('span'); rc.className = 'rec'; rc.textContent = def.post ? T.postRule : def.shower ? T.showerRule : def.valve ? T.valveRule : def.hop ? T.hopRule : def.box ? T.boxRule : def.bag ? T.bagRule : def.src ? T.aditRule : recLines(def); b.append(rc); }
  b.classList.toggle('active', !!(keepSel && keepSel.id === rid && keepSel.lv === lv && toolId() === rid));
  b.addEventListener('click', () => {
    if (keepSel && keepSel.id === rid && keepSel.lv === lv && toolId() === rid) { tool = 'none'; keepSel = null; }
    else { setTool(rid); keepSel = { id: rid, lv }; }
    openCat = null; renderSub(); closePop(); updateUI();
  });
  return b;
}
function toolBtn(id) {
  if (id.startsWith('k:')) return keepBtn(id);
  const T = tx(), b = document.createElement('button'); b.className = 'si';
  let name, cost;
  if (id.startsWith('m:')) { const m = id.slice(2); name = T.mach[m]; cost = buildCost(id); }
  else { name = id === 'lab' ? T.labName : isFacTool(id) ? T.fac[id] : T[id]; cost = buildCost(id); }
  b.append(thumb(id));
  const lab = document.createElement('span'); lab.className = 'nm'; lab.append(document.createTextNode(name));
  if (cost) { const sm = document.createElement('small'); sm.textContent = fmt(cost); lab.append(sm); }
  if (isNewTool(id)) { const nt = document.createElement('small'); nt.className = 'newtag'; nt.textContent = 'new'; lab.append(nt); }
  b.append(lab);
  if (id.startsWith('m:')) { const def = MACHINES[id.slice(2)]; const rc = document.createElement('span'); rc.className = 'rec'; rc.textContent = def.post ? T.postShort : def.shower ? T.showerShort : def.valve ? T.valveRule : def.hop ? T.hopRule : def.box ? T.boxRule : def.bag ? T.bagRule : def.src ? T.aditRule : recLines(def); b.append(rc); }
  else if (id.startsWith('dc_')) { const rc = document.createElement('span'); rc.className = 'rec'; rc.textContent = (T.decoShort || {})[id === 'dc_fan' || id === 'dc_board' ? id : 'deco'] || ''; b.append(rc); }   // v2.23：飾りにも効き目
  b.classList.toggle('active', toolId() === id && !keepSel);
  if (id === 'keepin' || id === 'pipeRm') { const rc = document.createElement('span'); rc.className = 'rec'; rc.textContent = id === 'pipeRm' ? T.pipeRmRule : T.keepRule; b.append(rc); }
  b.dataset.tool = id; b.classList.toggle('tutPulse', tutSubPulse(id, null));   // はじめの手順：「ドリル50」も光らせる
  b.addEventListener('click', () => {
    if (toolId() === id) tool = 'none'; else setTool(id);   // もう一度押すと解除
    openCat = null; renderSub(); closePop(); updateUI();
  });
  return b;
}
let subKey = '';   // v2.79：作り直す前と同じ中身なら、スクロール位置を保つ（違う中身なら下端＝項目名の所を見せる）
function renderSub() {
  const box = $('subMenu'), T = tx();
  const key = (openCat || '') + '|' + (openGrp || ''), st = box.scrollTop, same = key === subKey; subKey = key;
  box.innerHTML = '';
  if (!openCat) { box.hidden = true; return; }
  if (openCat === 'build') {
    // 3つの項目（ドリル・コンベア・機械）。押した項目の種類が横に並ぶ
    for (const g of BUILD_GRPS) {
      if (!grpList(g).length && !soonList(g).length) continue;
      const rowD = document.createElement('div'); rowD.className = 'brow';
      const lb = document.createElement('button'); lb.className = 'grp'; lb.textContent = T.grpName[g];
      lb.classList.toggle('active', grpOfTool() === g);
      lb.classList.toggle('hasNew', grpList(g).some(isNewTool));   // 中に使ったことの無い物があれば●
      lb.dataset.grp = g; lb.classList.toggle('tutPulse', tutSubPulse(null, g));   // はじめの手順：「ドリル」を光らせる
      lb.classList.toggle('open', openGrp === g);
      lb.addEventListener('click', () => { openGrp = openGrp === g ? null : g; renderSub(); updateUI(); });
      rowD.append(lb);
      if (openGrp === g) { const list = document.createElement('div'); list.className = 'types'; for (const id of grpList(g)) list.append(toolBtn(id)); for (const [id, L] of soonList(g)) list.append(soonBtn(id, L)); if (g === 'deco') { const nt = document.createElement('small'); nt.className = 'grpNote'; nt.textContent = T.decoStack; list.append(nt); } rowD.append(list); if (S.seen) for (const id of grpList(g)) S.seen[id] = 1; }   // v1.92：見たら「new」は消える
      box.append(rowD);
    }
  } else if (openCat === 'infoCat') {
    const list = document.createElement('div'); list.className = 'types ipick';
    for (const [id, name] of [['fin', T.finance], ['hist', T.history], ['cat', T.catalog], ['rank', T.rankTab], ['photo', T.photoTab]]) {
      const b = document.createElement('button'); b.textContent = name;
      b.addEventListener('click', () => { openInfo(id); });
      list.append(b);
    }
    box.append(list);
  } else {
    const list = document.createElement('div'); list.className = 'types';
    const facs = facOk() ? facTools() : [];
    const ids = openCat === 'works' ? ['dig', 'remove', ...(S.unlock.pipe ? ['pipeRm'] : []), 'keepin', ...(YARD_C < 0 ? ['yard'] : []), ...facs] : facs;   // ヤードが無い時は「トラックヤード」を出す   // 工事：掘削・撤去と、地上の施設（研究所・温泉など）
    for (const id of ids) list.append(toolBtn(id));
    if (openCat === 'works' && facOk() && S.lab.built && !FAC_IDS.some(f => S.unlock[f])) { const n = document.createElement('div'); n.className = 'sub'; n.textContent = T.facEmpty; list.append(n); }
    if (!ids.length) { const n = document.createElement('div'); n.className = 'sub'; n.textContent = T.facEmpty; list.append(n); }
    box.append(list);
  }
  box.hidden = false;
  box.scrollTop = same ? st : box.scrollHeight;
}
$('menuBtn').addEventListener('click', () => { menuOpen = true; closePanels(); updateUI(); });
$('menuClose').addEventListener('click', () => { menuOpen = dashOn; openCat = null; renderSub(); updateUI(); });
document.querySelectorAll('#catBar .cat').forEach(b => b.addEventListener('click', () => {
  closePop(); closePanels();
  const cat = b.dataset.cat;
  // その項目の道具を選んでいる時は、1段目を押すと解除
  if (catOfTool() === cat) { tool = 'none'; openCat = null; }
  else { openCat = openCat === cat ? null : cat; if (cat === 'build') openGrp = grpOfTool(); }
  renderSub(); updateUI();
}));
$('panBtn').addEventListener('click', () => { tool = tool === 'pan' ? 'none' : 'pan'; closePop(); updateUI(); });

// ---- パネル（強化・事務所・遊び方・設定・管理） ----
let helpIdx = 0;
// パネルの中身は時々作り直して数字を新しくする。ただし、マウスが乗っている間・押した直後は作り直さない
// （作り直した瞬間に押すとボタンが反応しない・ホバーがちらつくため）
let panelTouchAt = -1e9;
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.panel')) panelTouchAt = performance.now(); }, true);
const panelBusy = el => el.matches(':hover') || performance.now() - panelTouchAt < 1200;
const PANELS = ['powerPanel', 'skillPanel', 'office', 'help', 'settings', 'admin', 'tune', 'tradePanel', 'colPanel', 'sndPanel'];   // 情報・地図は別（開いたまま遊べる）
let resShown = new Set();   // 研究の画面に出した研究（閉じた時に「見た」にする）
function closePanels() {
  if (!$('skillPanel').hidden && S.seenRes) { for (const id of resShown) S.seenRes[id] = 1; resShown = new Set(); }
  PANELS.forEach(x => { $(x).hidden = true; });
}
function togglePanel(id) {
  if ($('cutBub')) $('cutBub').hidden = true;
  const show = $(id).hidden;
  if (show && $(id).classList.contains('bottom') && document.body.classList.contains('hideUI')) setHideUI(false);   /* v3.17：全画面モードでは下の引き出しが無く、窓が画面の上の外に出ていた（研究所をタップ）。全画面を解いてから開く */
  closePanels(); closePop();
  if (id === 'skillPanel') resShown = new Set();
  $(id).hidden = !show;
  if (show) renderPanel(id);
  updateUI();
}
// 畳める見出し：押すと開く・閉じる（最初は畳んである。開け閉めは覚える）。案内で使う所は開いておく
function foldSec(box, key, title, pid, defOpen) {
  S.opts = S.opts || {}; S.opts.fold = S.opts.fold || {};
  const fv = S.opts.fold[key], open = (fv === undefined ? !!defOpen : !!fv) || !!(S.tut2 && ((S.tut2.step === 'office' && key === 'co')));
  const h = secEl(title); h.classList.add('fold'); h.classList.toggle('open', open); h.dataset.fold = key;
  h.addEventListener('click', () => { S.opts.fold[key] = !open; renderPanel(pid); });   // 開閉を覚える
  const body = document.createElement('div'); body.className = 'foldBody'; body.hidden = !open;
  box.append(h, body); return body;
}
const secEl = t => { const h = document.createElement('div'); h.className = 'secT'; h.textContent = t; return h; };   // 見出し（下に線）
function rowEl(nameText, specText, btn) {
  const el = document.createElement('div'); el.className = 'row2';
  const name = document.createElement('div'); name.className = 'name'; name.textContent = nameText;
  const spec = document.createElement('div'); spec.className = 'spec'; spec.textContent = specText;
  el.append(name, spec);
  if (btn) el.append(btn);
  return el;
}
function costBtn(label, cost, onClick) {
  const b = document.createElement('button');
  b.append(document.createTextNode(label + ' '));
  if (cost !== undefined) { const sm = document.createElement('small'); sm.textContent = fmt(cost); b.append(sm); b.disabled = S.money < cost; }
  b.addEventListener('click', onClick);
  return b;
}
// 断面図：部屋を並べて、それぞれの部屋で人が働く（2枚の動き。重い時は止める）
// 施設の中の様子（メニューの上の小さな絵）。お客さん・作業員は歩いて行き来する（重い時は止まる）
/* v2.68（30）公園の中：空・芝生・木・柵・ベンチ・すべり台・まん中に噴水。お湯がある間は人が来る（ボール遊びの子・ベンチの人・散歩） */
let parkHeads = [];
const PARK_PPL = Array.from({ length: 6 }, (_, i) => ({ col: CAR_COLS[i % CAR_COLS.length], gh: (i * 3) % 4, gc: (i * 5) % 4 }));
function drawParkView(g, f, W, floor, t, anim) {
  const on = !!f.open;
  g.fillStyle = '#8fc86a'; g.fillRect(3, floor - 2, W - 6, 9);   // 芝生
  g.fillStyle = '#9a7a52'; for (let x = 6; x < W - 6; x += 9) g.fillRect(x, floor - 12, 2, 10); g.fillRect(4, floor - 10, W - 8, 1); g.fillRect(4, floor - 6, W - 8, 1);   // 柵
  for (const tx0 of [16, W - 20]) { g.fillStyle = '#7a5a3a'; g.fillRect(tx0 - 2, floor - 38, 4, 36);   /* v2.84：幹を葉までのばす（葉が浮いていた） */ g.fillStyle = '#4f8a5b'; g.fillRect(tx0 - 11, floor - 50, 22, 14); g.fillRect(tx0 - 8, floor - 56, 16, 8); g.fillStyle = '#62a06a'; g.fillRect(tx0 - 6, floor - 48, 8, 5); }   // 木
  const bx = Math.round(W * 0.72); g.fillStyle = '#a3703c'; g.fillRect(bx, floor - 9, 22, 3); g.fillRect(bx, floor - 15, 22, 2); g.fillStyle = '#5e6168'; g.fillRect(bx + 2, floor - 6, 2, 6); g.fillRect(bx + 18, floor - 6, 2, 6);   // ベンチ
  const sx = Math.round(W * 0.2); g.fillStyle = '#d8543c'; g.fillRect(sx + 18, floor - 28, 3, 28); g.fillStyle = '#e8c34a'; for (let i = 0; i < 9; i++) g.fillRect(sx + 18 - i * 2 - 2, floor - 28 + i * 3, 3, 3); g.fillStyle = '#5e6168'; g.fillRect(sx + 22, floor - 26, 2, 26);   // すべり台
  const fx = Math.round(W * 0.5); g.fillStyle = '#b9bcc2'; g.fillRect(fx - 16, floor - 8, 32, 8); g.fillStyle = '#8d9096'; g.fillRect(fx - 3, floor - 18, 6, 10); g.fillStyle = on ? '#8fc6e0' : '#c9c2b4'; g.fillRect(fx - 14, floor - 7, 28, 4);   // 噴水
  if (on) { g.fillStyle = '#6fb3dc'; for (let i = 0; i < 16; i++) { const p = anim ? (t * 0.8 + i / 16) % 1 : i / 16, side = (i % 3) - 1, px = fx + side * 14 * p, py = floor - 18 - (side ? 14 : 22) * 4 * p * (1 - p); g.fillRect(Math.round(px - 1), Math.round(py - 1), 2, 2); } }
  parkHeads = [];
  if (!on) return;
  const n = 3 + Math.floor(3 * (0.5 + 0.5 * Math.sin(S.time / 40 + f.c)));   // 3〜6人（ゆっくり増えたり減ったり）
  const kid = (x, i) => { drawGuest(x, floor + 1, 13, anim ? Math.floor(t * 5 + i) % 2 : 1, PARK_PPL[i]); parkHeads.push([x, floor - 12]); };
  // ボール遊びの子2人と、行き来するボール
  const k1 = Math.round(W * 0.3), k2 = Math.round(W * 0.42); kid(k1, 0); kid(k2, 1);
  { const p = anim ? (t * 0.7) % 2 : 0.5, u = p < 1 ? p : 2 - p, bx2 = k1 + 6 + (k2 - k1 - 12) * u, by2 = floor - 6 - 12 * 4 * u * (1 - u); g.fillStyle = '#e86a5a'; g.fillRect(Math.round(bx2 - 2), Math.round(by2 - 2), 4, 4); }
  if (n >= 3) { drawGuest(bx + 11, floor - 6, 16, 1, PARK_PPL[2]); parkHeads.push([bx + 11, floor - 22]); }   // ベンチに座る人
  if (n >= 4) { const ph = anim ? (t * 0.12) % 2 : 0.3, u = ph < 1 ? ph : 2 - ph, x = 30 + (W - 60) * u; drawGuest(x, floor + 2, 16, anim ? Math.floor(t * 4) % 2 : 1, PARK_PPL[3]); parkHeads.push([x, floor - 14]); }   // 散歩
  if (n >= 5) kid(sx + 8, 4);   // すべり台の子
  if (n >= 6) { const ph = anim ? (t * 0.3 + 0.5) % 2 : 1.2, u = ph < 1 ? ph : 2 - ph, x = 20 + (W - 40) * u; kid(x, 5); }   // 鬼ごっこ
}
function drawFacView(cv2, f) {
  if (!cv2 || cv2.offsetParent === null || !f) return;
  const W = cv2.clientWidth || 240, H = 78, dpr = window.devicePixelRatio || 1;
  if (cv2.width !== Math.round(W * dpr) || cv2.height !== Math.round(H * dpr)) { cv2.width = Math.round(W * dpr); cv2.height = Math.round(H * dpr); cv2.style.height = H + 'px'; }
  const g = cv2.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
  const t = performance.now() / 1000, anim = !(fpsCtl.lite >= 2), floor = H - 10;
  const wall = { park: '#cfe8f4', museum: '#efe7da', spa: '#e6eef2', power: '#e4e6ea', refinery: '#ece6dc', hc: '#f1ece0', shop: '#eef0e2' }[f.f] || '#eeeeee';
  g.fillStyle = '#8a7a66'; g.fillRect(0, 0, W, H); g.fillStyle = wall; g.fillRect(3, 3, W - 6, H - 6);
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(3, floor, W - 6, 7);   // 床
  const keep = [ctx, cp]; ctx = g; cp = 26;   // いつもの描き方（資源・お客さん）を、この小さな絵に使う
  try {
    if (f.f === 'park') drawParkView(g, f, W, floor, t, anim);   /* v2.68（30）公園 */
    else if (f.f === 'museum') {   // 展示台に、集めた珍しい物を並べる
      const col = Object.keys(S.museum || {}), n = Math.max(3, Math.min(6, col.length || 3)), gap = (W - 20) / n;
      for (let i = 0; i < n; i++) {
        const x = 10 + gap * i + gap / 2;
        g.fillStyle = '#b8a48a'; g.fillRect(x - 10, floor - 16, 20, 16); g.fillStyle = 'rgba(200,230,255,.35)'; g.fillRect(x - 10, floor - 38, 20, 22); g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(x - 10.5, floor - 38.5, 21, 23);   // 台とガラスのケース
        if (col[i]) drawItemShape({ k: col[i] }, x, floor - 27, 1.6);
      }
    } else if (f.f === 'spa') {   // v1.75：左に洗い場、右に湯船
      const bx = Math.round(W * 0.46);   // 湯船の左のふち
      g.fillStyle = '#d6dde2'; g.fillRect(3, floor - 1, bx - 6, 2);   // 洗い場の床（タイル）
      for (let i = 0; i < 3; i++) {   // 洗い場：鏡・シャワー・いす・桶
        const sx = 14 + i * (bx - 24) / 3;
        g.fillStyle = '#b9cdd8'; g.fillRect(sx, floor - 44, 12, 9); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(sx + 1, floor - 43, 4, 3);   // 鏡
        g.fillStyle = '#8a9096'; g.fillRect(sx + 13, floor - 46, 2, 16); g.fillRect(sx + 11, floor - 46, 4, 2);   // シャワー
        g.fillStyle = '#c98a4a'; g.fillRect(sx + 1, floor - 5, 9, 2); g.fillRect(sx + 2, floor - 3, 1, 3); g.fillRect(sx + 8, floor - 3, 1, 3);   // いす
        g.fillStyle = '#e8c34a'; g.fillRect(sx + 11, floor - 4, 5, 4);   // 桶
      }
      g.fillStyle = '#8fc6e0'; g.fillRect(bx, floor - 14, W - bx - 38, 14); g.fillStyle = '#6aa8c8'; g.fillRect(bx, floor - 14, W - bx - 38, 2);   // v2.23：右に従業員の立つ床を空ける
      g.fillStyle = '#9a8a76'; g.fillRect(bx - 4, floor - 16, 4, 16); g.fillRect(W - 38, floor - 16, 4, 16);
      { const list = []; for (const k of SPA_KINDS) for (let q = 0; q < Math.min(3, (f.stock || {})[k] || 0); q++) list.push(k); if (list.length) { g.fillStyle = '#9a7a52'; g.fillRect(W - 36, floor - 34, 33, 2); list.slice(0, 5).forEach((k, i) => drawItemShape({ k }, W - 31 + i * 6.5, floor - 39, 0.7)); } }   /* v2.75：売店の棚（並んでいる物） */
    } else if (f.f === 'power') {   // 発電機（ランプはついたまま。点滅しない）
      for (let i = 0; i < 3; i++) { const x = 20 + i * (W - 40) / 3; g.fillStyle = '#6a6f78'; g.fillRect(x, floor - 30, 34, 30); g.fillStyle = '#3a3d44'; g.fillRect(x + 4, floor - 26, 26, 8); g.fillStyle = (f.liq || 0) >= 1 ? '#7ad07a' : '#5a5d64'; g.fillRect(x + 26, floor - 14, 5, 5); }
    } else if (f.f === 'shop') {   // v2.40 お店：木の台に、土・石・砂利の山（ある数だけ）・右にレジ
      g.fillStyle = '#3f8f4e'; g.fillRect(3, 3, W - 6, 4);   // 天井の帯（緑の看板）
      const ks = ['soil', 'stone', 'gravel'], bw = (W - 60) / 3;
      ks.forEach((k, i) => { const x = Math.round(8 + bw * i), w = Math.round(bw - 8), n = (f.stock || {})[k] || 0;
        g.fillStyle = '#9a7a52'; g.fillRect(x, floor - 14, w, 3); g.fillRect(x + 2, floor - 11, 2, 11); g.fillRect(x + w - 4, floor - 11, 2, 11);
        for (let q = 0; q < n; q++) drawItemShape({ k }, x + 7 + (q % 5) * Math.max(6, (w - 14) / 4), floor - 20 - Math.floor(q / 5) * 9, 0.85); });
      g.fillStyle = '#c9b48a'; g.fillRect(W - 44, floor - 14, 26, 14); g.fillStyle = '#5e6168'; g.fillRect(W - 38, floor - 21, 11, 7); g.fillStyle = '#7ad07a'; g.fillRect(W - 36, floor - 19, 7, 2);   // レジ
    } else if (f.f === 'hc') {   // v2.18 ホームセンター：棚に、店員が並べた製品（ある数だけ）・右にレジ
      const list = []; for (const [k, n] of Object.entries(f.stock || {})) for (let q = 0; q < n; q++) list.push(k);
      const n = Math.max(2, Math.min(4, Math.floor((W - 54) / 48))), sw = (W - 54) / n;
      g.fillStyle = '#e07a3c'; g.fillRect(3, 3, W - 6, 4);   // 天井の帯（看板の色）
      const slots = [];   // 置き場所：目の高さの段から、全部の棚に順に
      for (let i = 0; i < n; i++) {
        const x = Math.round(8 + sw * i), w = Math.round(sw - 8), per = Math.max(1, Math.floor((w - 4) / 11));
        g.fillStyle = '#9a7a52'; g.fillRect(x, floor - 52, 2, 52); g.fillRect(x + w - 2, floor - 52, 2, 52);
        for (let lv = 0; lv < 3; lv++) { const y = floor - 2 - lv * 17; g.fillRect(x, y, w, 2); for (let q = 0; q < per; q++) slots.push([[1, 0, 2][lv], q, i, x + 7 + q * 11, y - 6]); }
      }
      slots.sort((p1, p2) => p1[0] - p2[0] || p1[1] - p2[1] || p1[2] - p2[2]);
      slots.forEach((sl, q) => { if (q < list.length) drawItemShape({ ...hcItem(list[q]), noBig: 1 }, sl[3], sl[4], 0.95); });   // 棚の上は棚の大きさ
      g.fillStyle = '#c9b48a'; g.fillRect(W - 44, floor - 14, 26, 14); g.fillStyle = '#5e6168'; g.fillRect(W - 38, floor - 21, 11, 7); g.fillStyle = '#7ad07a'; g.fillRect(W - 36, floor - 19, 7, 2);   // レジ
    } else if (f.f === 'refinery') {   // タンク（中の石油の量）
      for (let i = 0; i < 3; i++) { const x = 18 + i * (W - 36) / 3, th = 40, lv = Math.min(1, (f.liq || 0) / (BAL.tankCap || 100)); g.fillStyle = '#8a8478'; g.fillRect(x, floor - th, 30, th); g.fillStyle = '#2a2420'; g.fillRect(x + 3, floor - 3 - (th - 6) * lv, 24, (th - 6) * lv); }
    }
    // 作業員（施設で働いている人）と、お客さん（温泉・博物館）
    const ws = facWorkers(f).length;
    facHeads = f.f === 'park' ? parkHeads : [];
    for (let i = 0; i < ws; i++) { const fr = anim ? Math.floor(t * 2.4 + i) % 2 : 1; g.drawImage(WORKER_FR[fr], Math.round(W - 26 - i * 14), floor - 16, 16, 16); facHeads.push([W - 18 - i * 14, floor - 16, 's']); }   // v2.23：従業員もしゃべる（役目 s）   // 製油所：作業員の頭（セリフの吹き出し）
    const guests = S.cars.filter(c => c.f === f.c && c.st !== 'out').slice(0, 5);
    guests.forEach((car, i) => {
      const span = W - 60, ph = anim ? (t * 0.25 + i * 0.37) % 2 : i * 0.3, u = ph < 1 ? ph : 2 - ph, x = 14 + span * u;   // 左右に行ったり来たり
      if (f.f === 'spa') {
        const bx = Math.round(W * 0.46);
        if (i % 2 === 1) {   // 洗い場：いすに座って洗う（体が少し上下する）
          const sx = 14 + (Math.floor(i / 2) % 3) * (bx - 24) / 3 + 5, bob = anim ? Math.floor(t * 3 + i) % 2 : 0;
          drawGuest(sx, floor - 3 - bob, 16, 1, car, true); facHeads.push([sx, floor - 20]);
        } else {   // 湯船：ゆっくり行ったり来たりして、肩までつかる
          const span = Math.max(10, W - bx - 66), ph = anim ? (t * 0.2 + i * 0.37) % 2 : i * 0.3, u = ph < 1 ? ph : 2 - ph, x2 = bx + 12 + span * u;
          drawGuest(x2, floor - 4, 18, 1, car, true); g.fillStyle = 'rgba(143,198,224,.95)'; g.fillRect(x2 - 11, floor - 15, 22, 11); g.fillStyle = '#6aa8c8'; g.fillRect(x2 - 11, floor - 15, 22, 2); facHeads.push([x2, floor - 22]);   // v2.23：首から下はお湯の中（水面の線）
        }
      }
      else { drawGuest(x, floor + 2, 18, anim ? Math.floor(t * 5 + i) % 2 : 1, car); facHeads.push([x, floor - 16]); }
    });
  } finally { [ctx, cp] = keep; }
  if (cutBub && cutBub.kind === 'fac') { if (performance.now() < (cutBub.showAt || 0)) $('cutBub').hidden = true; else if (performance.now() <= cutBub.until) placeCutBub(cv2, facHeads.length ? facHeads[cutBub.who % facHeads.length] : [W / 2, 20], cutBub.text); else { cutBub = null; $('cutBub').hidden = true; } }
}
// v2.09 自販機コーナーの断面図：奥の壁に自販機が並び、飲みに来た作業員（3人まで）が前に立って飲む
function drawVendView(cv2, t) {
  if (!cv2 || cv2.offsetParent === null || !t) return;
  const W = cv2.clientWidth || 240, H = 78, dpr = window.devicePixelRatio || 1;
  if (cv2.width !== Math.round(W * dpr) || cv2.height !== Math.round(H * dpr)) { cv2.width = Math.round(W * dpr); cv2.height = Math.round(H * dpr); cv2.style.height = H + 'px'; }
  const g = cv2.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
  const tm = performance.now() / 1000, anim = !(fpsCtl.lite >= 2), floor = H - 10;
  g.fillStyle = '#6e5a44'; g.fillRect(0, 0, W, H); g.fillStyle = '#e9e3d6'; g.fillRect(3, 3, W - 6, H - 6);   // 坑道の中の小さな部屋
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(3, floor, W - 6, 7);   // 床
  g.fillStyle = '#d6cdb8'; g.fillRect(3, 3, W - 6, 5);   // 天井の梁
  const n = 3, gap = (W - 20) / n, sp = sprite('vend');   // v2.22：3人までなので3台
  for (let i = 0; i < n; i++) {   // 自販機が並ぶ（明かりはついたまま。点滅しない）
    const x = Math.round(10 + gap * i + (gap - 30) / 2);
    g.drawImage(sp, x, floor - 46, 30, 46);
  }
  g.fillStyle = '#4a5260'; g.fillRect(W - 16, floor - 14, 8, 14); g.fillStyle = '#6a7280'; g.fillRect(W - 16, floor - 14, 8, 2);   // 空き缶入れ
  const k = key(t.c, t.r), ws = S.workers.filter(w => w.vend && w.vend.k === k && (w.state === 'vend' || w.state === 'toVend')).slice(0, 3);
  facHeads = [];
  ws.forEach((w, i) => {   // 自販機の前で飲む（飲んでいる人は少し上を向くように、ゆっくり上下）
    const x = Math.round(10 + gap * i + gap / 2 - 8), bob = anim && w.state === 'vend' ? Math.floor(tm * 2 + i) % 2 : 0;
    g.drawImage(WORKER_FR[w.state === 'vend' ? 1 : (anim ? Math.floor(tm * 5 + i) % 2 : 1)], x, floor - 16 - bob, 16, 16);
    if (w.state === 'vend') { g.fillStyle = ['#d8402c', '#3f7cc4', '#e8c34a'][i % 3]; g.fillRect(x + 11, floor - 13 - bob, 3, 5); }   // 缶
    facHeads.push([x + 8, floor - 16]);
  });
  if (cutBub && cutBub.kind === 'fac') { if (performance.now() < (cutBub.showAt || 0)) $('cutBub').hidden = true; else if (performance.now() <= cutBub.until) placeCutBub(cv2, facHeads.length ? facHeads[cutBub.who % facHeads.length] : [W / 2, 20], cutBub.text); }
}
/* v2.76 シャワー室の断面図：タイルの壁に3つの仕切り。使っている人の所だけお湯が落ちる（しずくがゆっくり下へ・明るさは変えない） */
function drawShowerView(cv2, t) {
  if (!cv2 || cv2.offsetParent === null || !t) return;
  const W = cv2.clientWidth || 240, H = 78, dpr = window.devicePixelRatio || 1;
  if (cv2.width !== Math.round(W * dpr) || cv2.height !== Math.round(H * dpr)) { cv2.width = Math.round(W * dpr); cv2.height = Math.round(H * dpr); cv2.style.height = H + 'px'; }
  const g = cv2.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
  const tm = performance.now() / 1000, anim = !(fpsCtl.lite >= 2), floor = H - 10;
  g.fillStyle = '#6e5a44'; g.fillRect(0, 0, W, H); g.fillStyle = '#e4ecef'; g.fillRect(3, 3, W - 6, H - 6);
  g.fillStyle = 'rgba(120,150,165,.18)'; for (let x = 3; x < W - 3; x += 8) g.fillRect(x, 3, 1, H - 6); for (let y = 3; y < H - 3; y += 8) g.fillRect(3, y, W - 6, 1);   // タイルの目地
  g.fillStyle = '#b8c6cc'; g.fillRect(3, floor, W - 6, 7);   // 床
  const tankW = 26, n = 3, gap = (W - 20 - tankW - 6) / n;
  { const lv = Math.min(1, (t.liq || 0) / 20); g.fillStyle = '#8a9096'; g.fillRect(W - 10 - tankW, floor - 40, tankW, 40); g.fillStyle = '#5a9fd0'; g.fillRect(W - 7 - tankW, floor - 3 - 34 * lv, tankW - 6, 34 * lv); }   // お湯のタンク
  for (let i = 0; i < (t.buf.drumHot || 0) && i < 5; i++) { g.drawImage(itemSprite('drumHot'), W - 12 - tankW + (i % 3) * 9, floor - 52 - Math.floor(i / 3) * 10, 12, 12); }   // お湯の缶
  const k = stationKey(t), ws = S.workers.filter(w => w.shower === k && w.state === 'shower').slice(0, 3);
  facHeads = [];
  for (let i = 0; i < n; i++) {
    const x = Math.round(10 + gap * i), cx = x + gap / 2;
    g.fillStyle = '#8a9096'; g.fillRect(cx - 1, 8, 2, 10); g.fillRect(cx - 5, 18, 10, 3);   // シャワー
    g.fillStyle = '#c9d4d8'; if (i > 0) g.fillRect(x - 1, 14, 2, floor - 14);   // 仕切り
    const w = ws[i];
    if (w) {
      g.fillStyle = 'rgba(111,179,220,.9)'; for (let q = 0; q < 6; q++) { const ph = anim ? (tm * 1.6 + q / 6) % 1 : q / 6; g.fillRect(Math.round(cx - 4 + (q % 3) * 4), Math.round(22 + ph * (floor - 40)), 1, 3); }   // 落ちるお湯
      g.drawImage(WORKER_FR[1], Math.round(cx - 8), floor - 16, 16, 16); facHeads.push([cx, floor - 16]);
    }
  }
  if (cutBub && cutBub.kind === 'fac') { if (performance.now() < (cutBub.showAt || 0)) $('cutBub').hidden = true; else if (performance.now() <= cutBub.until) placeCutBub(cv2, facHeads.length ? facHeads[cutBub.who % facHeads.length] : [W / 2, 20], cutBub.text); else { cutBub = null; $('cutBub').hidden = true; } }
}
/* v2.78 監督詰所の断面図：左に机と監督（青いヘルメット）、まん中にホワイトボード、右に自販機（寄った作業員） */
function drawPostView(cv2, t) {
  if (!cv2 || cv2.offsetParent === null || !t) return;
  const W = cv2.clientWidth || 240, H = 78, dpr = window.devicePixelRatio || 1;
  if (cv2.width !== Math.round(W * dpr) || cv2.height !== Math.round(H * dpr)) { cv2.width = Math.round(W * dpr); cv2.height = Math.round(H * dpr); cv2.style.height = H + 'px'; }
  const g = cv2.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
  const tm = performance.now() / 1000, anim = !(fpsCtl.lite >= 2), floor = H - 10;
  g.fillStyle = '#6e5a44'; g.fillRect(0, 0, W, H); g.fillStyle = '#ece6d8'; g.fillRect(3, 3, W - 6, H - 6);
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(3, floor, W - 6, 7); g.fillStyle = '#d6cdb8'; g.fillRect(3, 3, W - 6, 5);
  const bx = Math.round(W * 0.42);   // ホワイトボード
  g.fillStyle = '#8a9096'; g.fillRect(bx - 1, 13, 52, 30); g.fillStyle = '#fbfbf8'; g.fillRect(bx + 1, 15, 48, 26);
  g.fillStyle = '#3f7cc4'; for (let i = 0; i < 5; i++) g.fillRect(bx + 6 + i * 8, 37 - [6, 10, 8, 14, 18][i], 5, [6, 10, 8, 14, 18][i]);   // 棒グラフ
  g.fillStyle = t.mode === 'price' ? '#3fa05a' : '#d8402c'; g.fillRect(bx + 4, 18, 18, 2);
  const sups = postSups(t); facHeads = [];
  for (let i = 0; i < 2; i++) {   // 机
    const x = 12 + i * 34;
    g.fillStyle = '#9a7a52'; g.fillRect(x, floor - 12, 26, 3); g.fillRect(x + 2, floor - 9, 2, 9); g.fillRect(x + 22, floor - 9, 2, 9);
    g.fillStyle = '#f4f1ea'; g.fillRect(x + 4, floor - 15, 8, 3);   // 書類
    const w = sups[i];
    if (w) { const bob = anim ? Math.floor(tm * 1.5 + i) % 2 : 0; g.drawImage(SUP_FR[1], x + 12, floor - 16 - bob, 16, 16); facHeads.push([x + 20, floor - 16, 's']); }
  }
  const vx = W - 34, sp = sprite('vend'); if (sp) g.drawImage(sp, vx, floor - 46, 30, 46);   // 自販機（明かりはつけたまま）
  const k = stationKey(t), vs = S.workers.filter(w => w.vend && String(w.vend.k) === String(k) && (w.state === 'vend' || w.state === 'toVend')).slice(0, 2);
  vs.forEach((w, i) => { const x = vx - 18 - i * 14; g.drawImage(WORKER_FR[w.state === 'vend' ? 1 : (anim ? Math.floor(tm * 5 + i) % 2 : 1)], x, floor - 16, 16, 16); if (w.state === 'vend') { g.fillStyle = '#3f7cc4'; g.fillRect(x + 11, floor - 13, 3, 5); } facHeads.push([x + 8, floor - 16]); });
  if (cutBub && cutBub.kind === 'fac') { if (performance.now() < (cutBub.showAt || 0)) $('cutBub').hidden = true; else if (performance.now() <= cutBub.until) placeCutBub(cv2, facHeads.length ? facHeads[cutBub.who % facHeads.length] : [W / 2, 20], cutBub.text); else { cutBub = null; $('cutBub').hidden = true; } }
}
function cutRooms(kind) {
  const T = tx(), rooms = [];
  if (kind === 'office') {
    const bs = bossOf();
    const bossSleep = !!(bs && bs.state === 'rest');
    rooms.push({ key: 'boss', name: T.roomBoss, n: bs && (!S.bossWork || bs.state === 'idle' || bs.state === 'off' || bossSleep) ? 1 : 0, boss: true, desk: !bossSleep, sleep: bossSleep, poster: true });
    if (secOn()) rooms.push({ key: 'sec', name: T.roomSec, n: 1, who: 'sec', desk: true, walk: true });   // 40：秘書は机の向こうでうろうろ、たまに座る
    if (sk('autoHire')) rooms.push({ key: 'hr', name: T.sk.autoHire[0], n: (S.opts || {}).autoHire !== false ? 2 : 0, desk: true });
    if (sk('autoUpg')) rooms.push({ key: 'tech', name: T.sk.autoUpg[0], n: (S.opts || {}).autoUpg !== false ? 2 : 0, desk: false, machine: true });   // 38：技術部は机ではなく機械をいじる
    if (sk('autoPrice')) rooms.push({ key: 'sales', name: T.sk.autoPrice[0], n: (S.opts || {}).autoPrice !== false ? 2 : 0, desk: true, phone: true });   // 83：営業部は電話中
    const exh = [...RARE.map(x => x[0]).filter(k => S.seenIt && S.seenIt[k]), ...ITEM_ORDER.filter(k => S.seenIt && S.seenIt[k] && !RAW_KINDS.has(k) && !isRare(k) && k !== 'bag' && k !== 'crate').sort((a2, b2) => ITEMS[b2].v - ITEMS[a2].v)].slice(0, 6);
    if (exh.length) rooms.push({ key: 'exhibit', name: T.roomExhibit, n: 0, exhibit: exh });   // 23：展示室
    rooms.push({ key: 'rest', name: T.roomRest, n: S.workers.filter(w => isStaff(w) && (w.state === 'rest' || w.state === 'idle')).length, sofa: true });   // v1.12：待機の部屋はなくし、休憩室に
  } else {
    const staff = labStaff();
    for (let i = 0; i < labRooms(); i++) {
      const r = S.researches[i];
      rooms.push({ key: 'lab', name: T.roomLab(i + 1), n: r && staff[i] ? 1 : 0, desk: true, prog: r ? r.t / r.total : null, label: r ? resDef(r.id).name : T.roomFree });
    }
  }
  return rooms;
}
let cutBub = null;   // 断面図の吹き出し {kind, i, text, until}
let facHeads = [];   // 施設の中の絵：お客さんの頭の位置
function placeCutBub(cv2, [hx, hy], text) {   // 吹き出しを画面の上に置き、▽を頭に向ける
  const bubEl = $('cutBub'), cr = cv2.getBoundingClientRect();
  bubEl.textContent = text; bubEl.hidden = false;
  const bw = bubEl.offsetWidth, bh = bubEl.offsetHeight, left = clamp(cr.left + hx - bw / 2, 4, window.innerWidth - bw - 4);
  bubEl.style.left = left + 'px'; bubEl.style.top = (cr.top + hy - bh - 8) + 'px'; bubEl.style.setProperty('--tail', (cr.left + hx - left) + 'px');
}
$('popView').addEventListener('click', () => {   // 温泉・博物館の中をタップ：お客さんがしゃべる（製油所は作業員）
  const f = popTarget, isV = !!(f && f.type === 'lamp' && f.vend), isM = isPost(f) || isShower(f); if (!f || (!isV && !isM && (f.type !== 'fac' || (f.f !== 'spa' && f.f !== 'park' && f.f !== 'museum' && f.f !== 'refinery' && f.f !== 'hc' && f.f !== 'shop' && f.f !== 'power')))) return;   // v1.76：製油所は作業員がしゃべる（v2.09：自販機コーナーも）
  const kind = isV ? 'vend' : isM ? f.m : f.f, RL = tx().roomLines, who = Math.floor(Math.random() * Math.max(1, facHeads.length)), h0 = facHeads[who];
  const L = (h0 && h0[2] === 's' ? RL[kind + 'S'] || RL[kind] : RL[kind]) || [], text = facHeads.length ? L[Math.floor(Math.random() * L.length)] : tx().roomEmpty;   // v2.23：従業員とお客さんでセリフを分ける
  sfx(facHeads.length ? 'talk' : 'empty');   /* v2.96：吹き出しの音（人がいればしゃべる声・だれもいなければ ひゅう） */
  cutBub = { kind: 'fac', i: 0, text, until: performance.now() + 2600, who, showAt: performance.now() + 110 }; $('cutBub').hidden = true;   // v1.79：一瞬消えてから出る（押した感触）
});
function cutTap(cv2, kind, e) {
  const r = cv2.getBoundingClientRect(), rooms = cutRooms(kind), cols = kind === 'lab' ? 2 : 3, rw = (r.width - 8) / cols, rh = 46;
  const i = Math.floor((e.clientX - r.left - 4) / rw) + cols * Math.floor((e.clientY - r.top - 5) / rh);
  const rm = rooms[i]; if (!rm) return;
  const T0 = tx(), pick = a => a[Math.floor(Math.random() * a.length)];
  let L = rm.sleep ? (lang === 'en' ? ['zzz...', 'Mumble...', '...rocket...'] : ['zzz…', 'むにゃ…', '…ロケット…']) : T0.roomLines[rm.key] || [];
  if (!rm.sleep && rm.key === 'tech') { const ws = S.workers.filter(isStaff), rest = ws.filter(w => w.state === 'rest').length; if (Math.random() < (ws.length && rest / ws.length > 0.3 ? 0.5 : 0.1)) L = T0.techTired; }   // v2.24：休む人が多い時は体の痛み
  if (!rm.sleep && rm.key === 'hr' && S.month % 12 === 11 && Math.random() < 0.4) L = T0.hrDec;   // v2.24：12月は年末調整
  let text = rm.n || rm.exhibit ? (L.length ? pick(L) : '...') : T0.roomEmpty;
  if (!(rm.key === 'boss' && rm.n)) sfx(rm.n || rm.exhibit ? 'talk' : 'empty');   /* v2.96：吹き出しの音（社長室は今までどおり ぽん・いたいいたい） */
  if (!rm.sleep && rm.key === 'boss' && rm.n) {   // v2.47：社長室を続けて押すと「連打が好き？」→「いたいいたい」（前は地図の社長）
    const now = performance.now(); bossPokeN = now - bossPokeT < 700 ? bossPokeN + 1 : 1; bossPokeT = now;   /* v2.97：0.7秒以内に続けて押した数 */
    if (bossPokeN >= 10) text = T0.bossPoke3; else if (bossPokeN >= 4) text = T0.bossPoke2;   /* v2.97：「いたいいたい」は短い間に大量に連打した時だけ（10回目から。珍しい反応）。「連打が好き？」は4回目から */ else if (Math.random() < 0.3) text = pick(T0.bossPoke1);
    sfx(bossPokeN >= 10 ? 'ouch' : 'bossPop');
  }
  const cons = rm.key === 'boss' && consultHere() && Math.random() < 0.5;   // v2.23：コンサルがいる時は半分の確率でコンサルがしゃべる
  if (cons && S.consultAt === undefined) S.consultAt = S.month;   // v2.24：はじめて会った月。半年たつと言うことが増える（きつくなる）
  const consT = cons ? (S.month - S.consultAt >= 6 && Math.random() < 0.6 ? pick(T0.consultMore) : T0.consultLine) : null;
  cutBub = { kind, i, text: cons ? consT : text, consult: cons, until: performance.now() + 2600, who: Math.floor(Math.random() * 6), showAt: performance.now() + 110 }; $('cutBub').hidden = true;   // しゃべる人はランダム（v1.79：一瞬消えてから出る）
}
$('officeView').addEventListener('click', e => cutTap($('officeView'), 'office', e));
$('labView').addEventListener('click', e => cutTap($('labView'), 'lab', e));
function drawCutaway(cv2, kind) {
  if (!cv2 || cv2.offsetParent === null) return;
  const rooms = cutRooms(kind), cols = kind === 'lab' ? 2 : 3, rowsN = Math.ceil(rooms.length / cols);   // 研究所は2部屋ずつの段
  const W = cv2.clientWidth || 300, rh = 46, H = rowsN * rh + 10, dpr = window.devicePixelRatio || 1;
  if (cv2.width !== Math.round(W * dpr) || cv2.height !== Math.round(H * dpr)) { cv2.width = Math.round(W * dpr); cv2.height = Math.round(H * dpr); cv2.style.height = H + 'px'; }
  const g = cv2.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.imageSmoothingEnabled = false;
  const wall = kind === 'office' ? '#efe7da' : '#e4ecf0', frame = kind === 'office' ? '#8a7a66' : '#6f8592';
  g.fillStyle = frame; g.fillRect(0, 0, W, H);   // 建物の外壁
  const rw = (W - 8) / cols, t = performance.now(), anim = !(fpsCtl.lite >= 2);
  rooms.forEach((rm, i) => {
    const x = 4 + (i % cols) * rw, y = 5 + Math.floor(i / cols) * rh, w = rw - 4, h = rh - 6;
    g.fillStyle = wall; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y + h - 4, w, 4);   // 床
    g.fillStyle = '#5a5248'; g.font = '9px sans-serif'; g.textBaseline = 'top'; g.fillText(rm.name, x + 3, y + 2, w - 6);
    if (rm.label) { g.fillStyle = '#7a7a80'; g.font = '8px sans-serif'; g.fillText(rm.label, x + 3, y + 12, w - 6); }
    if (rm.exhibit) {   // 展示室：台の上に、記念の品を並べる
      const n2 = rm.exhibit.length, sz2 = Math.min(14, (w - 8) / Math.max(3, n2) - 2);
      rm.exhibit.forEach((k, j) => { const px = x + 4 + j * ((w - 8) / n2) + ((w - 8) / n2 - sz2) / 2, py = y + h - 7 - sz2; g.fillStyle = '#c9b98a'; g.fillRect(px - 1, y + h - 7, sz2 + 2, 3); g.drawImage(itemSprite(k), Math.round(px), Math.round(py), Math.round(sz2), Math.round(sz2)); });
      return;
    }
    if (rm.sofa) {   // 休憩室：たたみに雑魚寝（横になって、少しずつ重なって並ぶ）
      g.fillStyle = '#c9b98a'; g.fillRect(x + 3, y + h - 7, w - 6, 3);
      const n0 = Math.min(rm.n, 8), sz0 = 16;
      for (let j = 0; j < n0; j++) {
        g.save(); g.translate(x + 6 + j * ((w - sz0 - 10) / Math.max(1, n0 - 1)) + sz0 / 2, y + h - 7 - sz0 * 0.25); g.rotate(j % 2 ? -Math.PI / 2 : Math.PI / 2);
        g.drawImage(WORKER_FR[1], -sz0 / 2, -sz0 / 2, sz0, sz0); g.restore();
      }
      if (rm.n > 8) { g.fillStyle = '#5a5248'; g.font = '9px sans-serif'; g.fillText('×' + rm.n, x + w - 22, y + 2); }
      return;
    }
    if (rm.poster) { g.fillStyle = '#1d2b5c'; g.fillRect(x + w - 16, y + 4, 11, 8); g.fillStyle = '#e8ecff'; g.fillRect(x + w - 13, y + 6, 1, 1); g.fillRect(x + w - 9, y + 8, 1, 1); g.fillStyle = '#3a78c8'; g.fillRect(x + w - 11, y + 9, 3, 2); }   // 39：宇宙のポスター（小さく）
    if (rm.sleep) {   // 22：社長は社長室で寝ている
      g.save(); g.translate(x + w * 0.5, y + h - 9); g.rotate(-Math.PI / 2); g.drawImage(BOSS_FR[1], -9, -9, 18, 18); g.restore();
      g.fillStyle = '#5a5248'; g.font = 'bold 9px sans-serif'; g.fillText('z', x + w * 0.5 + 10, y + h - 24 - (Math.floor(t / 600) % 2) * 3);
      rm.heads = [[x + w * 0.5 + 6, y + h - 14]]; return;
    }
    if (rm.machine) { g.fillStyle = '#8a909a'; g.fillRect(x + w * 0.38, y + h - 18, w * 0.24, 14); g.fillStyle = '#5a5e66'; g.fillRect(x + w * 0.42, y + h - 15, w * 0.16, 4); g.fillStyle = '#e8c34a'; g.fillRect(x + w * 0.47, y + h - 9, 3, 3); }   // 技術部の機械
    const n = Math.min(rm.n, rm.desk ? 2 : 6), sz = 20;
    rm.heads = [];
    for (let j = 0; j < n; j++) {   // 人（机の部屋は机の向こうで働く・休憩室と待機はならぶ）
      const f = anim ? Math.floor(t / 420 + j * 0.7 + i) % 2 : 1, px = rm.desk ? x + w * (n > 1 ? 0.3 + 0.32 * j : 0.45) - sz / 2 : x + 4 + j * ((w - sz - 8) / Math.max(1, n - 1));
      const fr = rm.boss ? BOSS_FR[f] : rm.who === 'sec' ? SEC_FR[f] : WORKER_FR[f];
      let px2 = px, sit = false, wv = 0;
      if (rm.walk) {   // 40：20秒のうち14秒は机の向こうをうろうろ、6秒は机の真ん中に座る
        const cyc = (t / 1000) % 20, k = Math.min(cyc, 14);
        sit = cyc > 14; wv = Math.cos(k * 0.9);
        px2 = x + w * 0.45 - sz / 2 + (sit ? 0 : Math.sin(k * 0.45) * (w * 0.3 - sz / 2));   // 机の真ん中から出て、真ん中へ戻って座る
        if (!sit) wv = Math.cos(k * 0.45);
      }
      if (rm.machine) px2 = x + w * (j ? 0.62 : 0.14);   // 機械の左右で作業
      const flip = rm.phone ? false : rm.walk ? (!sit && wv < 0) : Math.floor(t / 4000 + j * 1.7 + i) % 3 === 0;   // 38：ときどき向きが変わる
      const py2 = Math.round(y + h - 4 - sz + (sit ? 2 : 0));   // 座ると少し低くなる（机に隠れる）
      if (sit) { g.save(); g.beginPath(); g.rect(x, y, w, h - 4); g.clip(); }   // 座った時は、机の下（床）に足が出ないように切る
      if (flip) { g.save(); g.translate(Math.round(px2) + sz, 0); g.scale(-1, 1); g.drawImage(fr, 0, py2, sz, sz); g.restore(); } else g.drawImage(fr, Math.round(px2), py2, sz, sz);
      if (sit) g.restore();
      rm.heads.push([px2 + sz / 2, py2 + 2]);
      if (rm.phone) {   // 受話器を耳に当てて、手で持つ（8×8の絵の1ドット＝sz/8）
        const u = sz / 8, top = y + h - 4 - sz, hx = px + u * 5, hy = top + u * 0.6;
        g.fillStyle = '#2b2b2e'; g.fillRect(Math.round(hx), Math.round(hy), Math.max(2, Math.round(u)), Math.round(u * 2.6));   // 受話器
        g.fillStyle = '#c9b57a'; g.fillRect(Math.round(hx + u * 0.6), Math.round(hy + u * 1.8), Math.max(2, Math.round(u)), Math.max(2, Math.round(u)));   // 手
        g.fillStyle = '#7ac5c9'; g.fillRect(Math.round(hx + u * 0.6), Math.round(hy + u * 2.8), Math.max(2, Math.round(u)), Math.max(2, Math.round(u * 1.2)));   // 袖
      }
    }
    if (rm.boss && consultHere()) { const cz = 20, cx = Math.round(x + w - cz - 3), cy = Math.round(y + h - 4 - cz); g.drawImage(CONSULT_FR()[1], cx, cy, cz, cz); rm.consultHead = [cx + cz / 2, cy + 2]; }   // v2.23：コンサル（ドアの前に立つ）
    if (rm.desk) { g.fillStyle = '#b08a5a'; g.fillRect(x + w * 0.14, y + h - 12, w * 0.72, 3); g.fillStyle = '#8a6a44'; g.fillRect(x + w * 0.14, y + h - 9, w * 0.72, 5); }   // 机（人の前）
    if (rm.n > (rm.desk ? 2 : 6)) { g.fillStyle = '#5a5248'; g.font = '9px sans-serif'; g.fillText('×' + rm.n, x + w - 22, y + 2); }
    if (rm.prog !== null && rm.prog !== undefined) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x + 3, y + h - 3, w - 6, 2); g.fillStyle = '#d0661f'; g.fillRect(x + 3, y + h - 3, (w - 6) * rm.prog, 2); }
  });
  const bubEl = $('cutBub');   // 15：吹き出しは画面の上に重ねる（断面図からはみ出してよい）。▽はしゃべる人の頭に向く
  if (cutBub && cutBub.kind === kind && t < (cutBub.showAt || 0)) bubEl.hidden = true;   // 押した直後は一瞬消す
  else if (cutBub && cutBub.kind === kind && t <= cutBub.until && rooms[cutBub.i]) {
    const rm = rooms[cutBub.i], hs = rm.heads && rm.heads.length ? rm.heads : null, cr = cv2.getBoundingClientRect();
    const i = cutBub.i, rx = 4 + (i % cols) * rw + rw / 2, ry = 5 + Math.floor(i / cols) * rh + 14;
    placeCutBub(cv2, cutBub.consult && rm.consultHead ? rm.consultHead : hs ? hs[cutBub.who % hs.length] : [rx, ry], cutBub.text);
  } else if (!bubEl.hidden && (!cutBub || cutBub.kind === kind)) { bubEl.hidden = true; if (cutBub && t > cutBub.until) cutBub = null; }
}
function renderPanel(id) {
  const T = tx();
  if (id === 'colPanel') { renderCol(); return; }
  if (id === 'sndPanel') { renderSnd(); return; }
  if (id === 'powerPanel') {
    const box0 = $('powerItems'); box0.innerHTML = '';
    // v2.36：種類ごとに分ける（上の切り替えで1つずつ。情報メニューのように）。案内の間は会社
    const roots0 = ROOT_ORDER.filter(r => S.sold && S.sold['@' + r]);
    const ptabs = [['co', T.secCo], ['veh', T.secVeh]]; if (S.unlock.batch) ptabs.push(['batch', T.secBatch]); if (roots0.length) ptabs.push(['price', T.priceSec]);
    S.opts = S.opts || {}; let pt = S.tut2 || S.tut ? 'co' : S.opts.pTab; if (!ptabs.some(t => t[0] === pt)) pt = 'co';
    { const bar = document.createElement('div'); bar.className = 'ptabs';
      for (const [k, lb] of ptabs) { const b = document.createElement('button'); b.textContent = lb; b.className = k === pt ? 'on' : ''; b.addEventListener('click', () => { S.opts.pTab = k; renderPanel('powerPanel'); }); bar.append(b); }
      box0.append(bar); }
    const psec = k => { const b = document.createElement('div'); if (k === pt) box0.append(b); return b; };   // 選んでいない種類は作るだけで出さない
    let box = psec('co');
    {   // 会社レベル（事務所をタップした時と同じ）
      const ol = S.office.lv;
      let ob;
      ob = costBtn(T.levelUp, coCost(ol), () => { officeUp(); renderPanel('powerPanel'); updateUI(); });
      box.append(rowEl(`${T.companyLv}　${T.lv(ol)}`, `${T.capP(offCap(ol))}・${T.forksMax(offForks(ol))}`, ob));
    }
    box = psec('veh');
    // フォークリフト購入（台数の上限は会社のレベル）
    const fn = S.forks.length, fm = forkMax();
    let fb;
    if (fn >= fm) { fb = document.createElement('button'); fb.textContent = T.maxed; fb.disabled = true; }
    else fb = costBtn(T.buyFork, FORK_BUY(fn + 1), () => { buyFork(); renderPanel('powerPanel'); updateUI(); });
    box.append(rowEl(T.forkName, T.forkMax(fn, fm), fb));
    if (fn > 1) { const sb = document.createElement('button'); sb.textContent = `${T.sellB} +${fmt(forkSellVal())}`; sb.addEventListener('click', () => { sellFork(); renderPanel('powerPanel'); updateUI(); }); box.append(rowEl(T.sellFork, '', sb)); }   // v2.23
    {   // トラック増車（何台でも。1台ごとに高くなる）
      const tc = truckAddCost();
      box.append(rowEl(T.truckAddT, T.truckAddN(S.fleet.length), costBtn(T.truckAddB, tc, () => { addTruck(); renderPanel('powerPanel'); updateUI(); })));
      /* v2.54：トラックの売却はヤードの一覧だけ（強化メニューからは消した） */
    }
    if (S.unlock.batch) box = psec('batch');   // v2.43：トラックも「まとめて強化」に（研究前は車両の欄に置く）
    for (const g of S.unlock.batch ? ['drill', 'belt', 'machine', 'fork', 'truck'] : []) {   /* v2.51：トラックも研究のあとだけ */
      const ts = groupTargets(g), stp = batchStep(g), total = batchCost(g), first = stp.length ? nextCost(stp[0]) : 0;   // v2.25：この1段の値段（足りなくても、足りる分だけ上がる）
      const name = g === 'truck' ? T.allUp(T.grp.truck, S.fleet.length) : T.allUp(T.grp[g], ts.length);
      const spec = g === 'truck' ? (() => { const l0 = Math.min(...S.fleet.map(x => x.lv || 0)), l1 = Math.max(...S.fleet.map(x => x.lv || 0)); return l0 === l1 ? T.lv(l0) : `${T.lv(l0)}〜${T.lv(l1)}`; })() : (ts.length ? '' : T.none);
      let btn;
      if (!ts.length) { btn = document.createElement('button'); btn.textContent = g === 'truck' ? T.maxed : '-'; btn.disabled = true; }
      else { btn = costBtn(T.levelUp, total, () => { levelUpAll(g); renderPanel('powerPanel'); updateUI(); }); btn.disabled = S.money < first; }
      box.append(rowEl(name, spec, btn));
    }
    // 売値アップ：売ったことのある資源だけ。加工した物にも同じ倍率が掛かる
    const roots = ROOT_ORDER.filter(r => S.sold && S.sold['@' + r]);
    if (roots.length) {
      box = psec('price');
      const nt = document.createElement('div'); nt.className = 'sub'; nt.textContent = T.priceNote; box.append(nt);
      for (const r of roots) {
        const prods = ITEM_ORDER.filter(k => k !== r && ROOT[k] === r && S.sold[k]).map(k => T.items[k]).join('・');
        box.append(rowEl(`${T.priceName(T.items[r])}　${T.lv(priceLv(r))}`, T.priceSpec(Math.round(priceMul(r) * 100) / 100, prods),
          costBtn(T.levelUp, priceCost(r), () => { priceUp(r); renderPanel('powerPanel'); updateUI(); })));
      }
    }
  } else if (id === 'office') {
    const box = $('officeBody'); box.innerHTML = '';
    const pay = Math.round(S.workers.reduce((a, w) => a + wageOf(w), 0) * (sk('black') ? 0.8 : 1) * TUNE.wage);
    const ol = S.office.lv, cap = offCap(ol);
    const sum = document.createElement('div'); sum.className = 'sub';
    sum.textContent = `${T.workers} ${staffN()}/${cap}${T.unitP}　${T.payroll} ${fmt(pay)}`;
    box.append(sum);
    const hl = hireLv();   // 雇う：いつもいちばん上（押しているうちに、解雇のボタンと入れかわらないように）
    box.append(rowEl(T.hireAdd, T.hireOdds(Math.round(hireOdds()[0] * 100), Math.round(hireOdds()[1] * 100)),
      (b0 => { b0.dataset.tut = 'hire'; return b0; })(costBtn(T.hire, HIRE_FEE(hl), () => { hire(); renderPanel('office'); updateUI(); }))));
    if (S.trip) {   // 社員旅行：集めた材料／出発
      const tBox = foldSec(box, 'trip', T.secTrip, 'office');
      if (sk('depart')) { const b = document.createElement('button'); b.textContent = T.tripBtn; b.className = 'active'; b.disabled = tripGather || !!launchT; b.addEventListener('click', () => tripStart()); tBox.append(rowEl(T.tripBtn, T.tripBtnD, b)); }
      const nt = document.createElement('div'); nt.className = 'sub'; nt.textContent = T.tripMatNote; tBox.append(nt);
      for (const k of Object.keys(TRIP_NEED)) {
        const g = S.trip.got[k] || 0, el = rowEl(T.items[k], T.tripMat(g.toLocaleString(), TRIP_NEED[k].toLocaleString()));
        const bar = document.createElement('div'); bar.className = 'bar'; const fl = document.createElement('i'); fl.style.width = (100 * g / TRIP_NEED[k]) + '%'; bar.append(fl); el.querySelector('.spec').append(bar);
        tBox.append(el);
      }
    }
    {   // v1.78：ボーナス（6月・12月）
      const opt = (S.opts || {}).bonus === undefined ? 0 : S.opts.bonus, grp = document.createElement('span'); grp.className = 'bonusOpt';
      [[0, T.bonusOpt0], [1, T.bonusOpt1], [2, T.bonusOpt2]].forEach(([v, lb]) => { const b = document.createElement('button'); b.textContent = lb; b.classList.toggle('active', opt === v); b.addEventListener('click', () => { S.opts.bonus = v; renderPanel('office'); }); grp.append(b); });
      const est = Math.round(S.workers.filter(isStaff).reduce((a, w) => a + wageOf(w), 0) * (sk('black') ? 0.8 : 1) * TUNE.wage * BONUS_MON[opt]);
      box.append(rowEl(T.bonusName, `${T.bonusEst(fmt(est))}\n${T.bonusNow[bonusLv() + 1]}`, grp));
    }
    // 会社のレベル（定員・休憩の速さ・フォークリフトの台数）
    const coBox = foldSec(box, 'co', T.secCo, 'office');
    const olBtn = costBtn(T.levelUp, coCost(ol), () => { officeUp(); renderPanel('office'); updateUI(); }); olBtn.dataset.tut = 'coUp';
    const nx = ` → ${T.capP(offCap(ol + 1))}・${T.forksMax(offForks(ol + 1))}`;
    const coMx = coLv() >= coMaxLv();   /* v2.58：新しい解放が全部済んだら「最大」と見せる（その先も、定員などのために上げられる。キノメノ54） */
    const nn = coMx ? [] : coNextNames();   // v3.18：次のレベルで増える物
    const coRow = rowEl(`${T.officeLv}　${T.lv(ol)}${coMx ? '　' + T.coMaxTag : ''}`, `${T.capP(cap)}・${T.forksMax(offForks(ol))}・${T.restSp} ×${offRest(ol)}${nx}${coMx ? '\n' + T.coMaxNote : ''}`, olBtn);
    if (nn.length) { const d = document.createElement('div'); d.className = 'coNext'; d.textContent = T.coNextUnl(nn.join('・')); coRow.querySelector('.spec').append(d); }   // 別の行に
    if (performance.now() < coFocusUntil) coRow.classList.add('focusRow');   // 知らせから来た時は枠
    coBox.append(coRow);
    if (sk('autoHire') || sk('autoUpg') || sk('autoPrice')) {   // 自動の部署（研究したもの）
      const dBox = foldSec(box, 'dept', T.secDept, 'office');
      for (const [sid, key2] of [['autoHire', 'autoHire'], ['autoUpg', 'autoUpg'], ['autoPrice', 'autoPrice']]) {
        if (!sk(sid)) continue;
        const on = (S.opts || {})[key2] !== false;
        const b = document.createElement('button'); b.textContent = on ? T.on : T.off; b.classList.toggle('active', on);
        b.addEventListener('click', () => { S.opts[key2] = !on; renderPanel('office'); });
        dBox.append(rowEl(T.sk[sid][0], T.sk[sid][1], b));
      }
    }
    const bs = bossOf();
    if (bs) {   // 社長（自分）：会社レベル1から、作業するかどうかを選べる
      const bBox = foldSec(box, 'boss', T.secBoss, 'office');
      let bb;
      if (S.office.lv >= 1) { bb = document.createElement('button'); bb.textContent = S.bossWork ? T.bossOn : T.bossOff; bb.classList.toggle('active', !!S.bossWork); bb.addEventListener('click', () => { S.bossWork = !S.bossWork; renderPanel('office'); updateUI(); }); }
      else { bb = document.createElement('button'); bb.textContent = T.bossLock; bb.disabled = true; }
      bBox.append(rowEl(T.bossName(bs.lv), T.bossDesc, bb));
      if (S.bossWork) { const fb2 = document.createElement('button'); fb2.textContent = T.bossFindB; fb2.addEventListener('click', bossFind); bBox.append(rowEl(T.bossFindT, '', fb2)); }   /* v2.51（v2.52：現場に出ている時だけ） */
      { const cb2 = document.createElement('button'); cb2.textContent = T.bossCallB; cb2.addEventListener('click', bossCall); bBox.append(rowEl(T.bossCallT, '', cb2)); }   /* v2.52：事務所の前に呼ぶ */
    }
    // 作業員：レベルごとの人数
    const wBox = foldSec(box, 'workers', T.workers, 'office');
    const note = document.createElement('div'); note.className = 'sub'; note.textContent = S.lab.built ? T.advNote : T.advNote0; wBox.append(note);
    if (!staffN()) { const n = document.createElement('div'); n.className = 'sub'; n.textContent = T.nobody; wBox.append(n); }
    const lvs = [...new Set(S.workers.filter(isStaff).map(w => w.lv))].sort((a, b) => a - b);
    for (const lv of lvs) {
      const ws = S.workers.filter(w => w.lv === lv && isStaff(w));
      const cnt = st => ws.filter(w => st.includes(w.state)).length;
      const el = rowEl(T.wCount(lv, ws.length), T.wBreak(cnt(['work', 'drive']), cnt(['toWork', 'toRest', 'toIdle', 'idle']), cnt(['rest'])) + '　' + T.wagePer(fmt(Math.round(wageOf({ lv }) * (sk('black') ? 0.8 : 1) * TUNE.wage))),   /* v2.88：1人分の給料 */
        costBtn(T.fireOne, undefined, () => { fireLevel(lv); renderPanel('office'); }));
      const bar = document.createElement('div'); bar.className = 'bar';
      const avg = ws.reduce((a, w) => a + w.stamina / maxStamina(w), 0) / ws.length;
      const fill = document.createElement('i'); fill.style.width = (100 * avg) + '%'; bar.append(fill);
      el.querySelector('.spec').append(bar);
      wBox.append(el);
    }
    if (staffN()) { const sb = document.createElement('button'); sb.textContent = T.supOpen; sb.addEventListener('click', openSupList); wBox.append(rowEl(T.supListT(supN(), supMax()), '', sb)); }   /* v2.77：監督リスト */
  } else if (id === 'skillPanel') {
    const box = $('skillBody'), box0 = box; box.innerHTML = '';
    if (S.seenRes === null) { S.seenRes = {}; for (const id2 of allResIds()) if (resAvail(id2)) S.seenRes[id2] = 1; }   // 前からのセーブ：今ある研究は見たことに
    if (!S.lab.built) { const n = document.createElement('div'); n.className = 'sub'; n.textContent = T.needLab; box.append(n); return; }
    const staff = labStaff();
    const chips = document.createElement('div'); chips.className = 'chips';   // 研究室・研究中・研究員（数字だけ）
    for (const [lb, v] of [[T.chipRooms, labRooms()], [T.chipRes, S.researches.length], [T.chipStaff, staff.length]]) { const c2 = document.createElement('span'); c2.className = 'chip'; const i2 = document.createElement('i'); i2.textContent = lb; const b2 = document.createElement('b'); b2.textContent = v; c2.append(i2, b2); chips.append(c2); }
    box.append(chips);
    S.researches.forEach((r, i) => {
      const el = document.createElement('div'); el.className = 'sub lvline';
      el.textContent = `${resDef(r.id).name}　${Math.round(100 * r.t / r.total)}%` + (staff[i] ? `　${T.resLeft(realDur((r.total - r.t) / techFactor(staff[i])))}` : `　${T.resStop}　${T.resLeft(realDur((r.total - r.t) / BAL.labAlone))}`);
      const bar = document.createElement('div'); bar.className = 'bar';
      const fill = document.createElement('i'); fill.style.width = (100 * r.t / r.total) + '%'; bar.append(fill);
      box.append(el, bar);
    });
    {   // 表示の切り替え：未取得のみ（標準）／すべて
      const row = document.createElement('div'); row.className = 'segRow'; const opts2 = document.createElement('span'); opts2.className = 'seg';
      for (const [v, lb] of [[false, T.resOnly], [true, T.resAllB]]) { const b = document.createElement('button'); b.textContent = lb; b.classList.toggle('active', !!S.opts.resAll === v); b.addEventListener('click', () => { S.opts.resAll = v; renderPanel('skillPanel'); }); opts2.append(b); }
      row.append(opts2); box.append(row);
    }
    const section = (title, ids) => {
      const list = ids.filter(id => S.opts.resAll ? (resAvail(id) || resDef(id).done || (id.startsWith('sk:') && sk(id.slice(3)) > 0)) && !isGrant(id) && !['sk:dragPlus', 'sk:truck2', 'sk:digLv', 'sk:beltMax'].includes(id)
        : resAvail(id) && !resDef(id).done);
      if (!list.length) return;
      const costOf = id2 => { const d2 = resDef(id2); return d2.done ? Infinity : (+d2.cost || 0); };
      list.sort((a2, b2) => costOf(a2) - costOf(b2) || coNeedOf(a2) - coNeedOf(b2));   // v2.36：安い順（終わった物は後ろ）。同じ値段なら出る会社レベルの順
      const body = foldSec(box0, 'r' + title, title, 'skillPanel', true);   // 101：見出しで畳める
      for (const id of list) {
        const d = resDef(id);
        const title2 = id === 'sk:digLv' ? d.name + (d.lv ? T.digUpTo(d.lv - 1) : '') : d.max > 50 ? `${d.name}　Lv${d.lv}` : d.max > 1 ? `${d.name}　${d.lv}/${d.max}` : d.name;
        let btn;
        if (d.done || !resAvail(id)) { btn = document.createElement('button'); btn.textContent = d.done ? T.got : coNeedOf(id) > coLv() ? T.nextCo(coNeedOf(id) - (S.co0 ? 0 : 1)) : T.nextRock; btn.disabled = true; }   /* v2.58：岩盤の条件はもう無い（キノメノ指摘）。会社レベルが足りなければそのレベルを出す */
        else if (id === 'sk:digLv' && !permitOk()) { btn = document.createElement('button'); btn.textContent = T.permitBtn(permitNeed()); btn.disabled = true; }
        else if (id === 'sk:drillAuto') { btn = costBtn(T.startResNow, undefined, () => { startResearch(id); renderPanel('skillPanel'); updateUI(); }); btn.dataset.tut = 'resAuto'; }
        else { btn = costBtn(`${T.startRes}（${d.months}${T.months}）`, d.cost, () => { startResearch(id); renderPanel('skillPanel'); updateUI(); }); if (S.researches.length >= labRooms() || S.researches.some(r => r.id === id)) btn.disabled = true; }
        const re = rowEl(title2, d.desc, btn);
        if (S.seenRes && !S.seenRes[id] && !d.done) { const nt = document.createElement('small'); nt.className = 'newtag'; nt.textContent = 'new'; re.querySelector('.name').append(nt); }
        resShown.add(id); body.append(re);
      }
    };
    section(T.resTool, Object.keys(RESEARCH_TOOL).map(t => 't:' + t));
    section(T.resMach, Object.keys(RESEARCH_MACH).map(m => 'm:' + m));
    section(T.resFac, Object.keys(RESEARCH_FAC).map(f => 'f:' + f));
    section(T.resBatch, ['batch']);
    section(T.resSkill, SKILL_ORDER.map(x => 'sk:' + x));
  } else if (id === 'tradePanel') {
    const box = $('tradeBody'); box.innerHTML = '';
    const n = document.createElement('div'); n.className = 'sub'; n.textContent = T.tradeInfo; box.append(n);
    for (const d of DEALS) {
      const b = document.createElement('button'); b.textContent = T.watch;
      if (d.id === 'land' && sk('land') >= LAND_MAX) { b.textContent = T.dealMax; b.disabled = true; }
      b.addEventListener('click', () => showAd(() => { d.run(); addHist(T.deal[d.id][0]); say(T.dealGot(T.deal[d.id][0]), 3000, 'good'); renderPanel('tradePanel'); updateUI(); }));
      const left = dealLeft(d.id);
      box.append(rowEl(T.deal[d.id][0], T.deal[d.id][1] + (left ? `（${left}）` : ''), b));
    }
  } else if (id === 'tune') {
    // 調整：バーで数値を変える（すぐ反映・保存）。結果をコピーして Claude に渡せる
    const box = $('tuneBody'); box.innerHTML = '';
    const note = document.createElement('div'); note.className = 'sub'; note.textContent = T.tuneInfo; box.append(note);
    for (const d of TUNE_DEF) {
      const row = document.createElement('div'); row.className = 'tuneRow';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = lang === 'en' ? d.en : d.ja;
      const val = document.createElement('b');
      const inp = document.createElement('input'); inp.type = 'range'; inp.min = d.min; inp.max = d.max; inp.step = d.step; inp.value = TUNE[d.k];
      const show = () => { val.textContent = TUNE[d.k] + (TUNE[d.k] !== d.def ? ` (${d.def})` : ''); val.classList.toggle('chg', TUNE[d.k] !== d.def); };
      inp.addEventListener('input', () => { TUNE[d.k] = +inp.value; saveTune(); show(); });
      show();
      row.append(lab, val, inp); box.append(row);
    }
    const out = document.createElement('textarea'); out.className = 'tuneOut'; out.readOnly = true; out.hidden = true;
    const copy = document.createElement('button'); copy.className = 'wide'; copy.textContent = T.tuneCopy;
    copy.addEventListener('click', () => {
      out.value = tuneReport(); out.hidden = false; out.select();
      if (navigator.clipboard) navigator.clipboard.writeText(out.value).then(() => say(T.tuneCopied), () => {});
    });
    const reset = document.createElement('button'); reset.className = 'wide'; reset.textContent = T.tuneReset;
    reset.addEventListener('click', () => { for (const d of TUNE_DEF) TUNE[d.k] = d.def; saveTune(); renderPanel('tune'); });
    box.append(copy, out, reset);
  } else if (id === 'admin') {
    const box = $('adminBody'); box.innerHTML = '';
    const A = T.adm;
    const add = (label, f) => { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', () => { f(); updateUI(); }); box.append(b); };
    add(A.ura, () => { window.open(ura.admin(), '_blank', 'noopener'); });   // 管理モードからだけ行ける
    add(A.m1, () => { S.money += 1000; });
    add(A.m10, () => { S.money += 10000; });
    add(A.maxLv, () => { for (const s of S.st.values()) s.lv = Math.min(capOf(s), s.lv + 5); for (const t2 of S.fleet) t2.lv = Math.min(lvCap('truck'), (t2.lv || 0) + 5); syncTruckLv(); for (const f2 of S.forks) f2.lv += 5; });
    add(A.ace, () => { addWorker(5); });
    add(A.month, () => { S.time = (Math.floor(S.time / TUNE.month) + 1) * TUNE.month; updateMonth(); });
    add(A.fast, () => { S.adminFast = true; speedIdx = speeds().length - 1; });
    add(A.clear, () => { S.reveal = !S.reveal; });
    add(A.allSk, () => { for (const sid of SKILL_ORDER) { const mx = SKILLS[sid].max; const lim = mx < 99 ? mx : 10; let g2 = 0; while (sk(sid) < lim && g2++ < 200) gainSkill(sid); } for (const m of MACHINE_ORDER) S.unlock[m] = true; for (const t of Object.keys(RESEARCH_TOOL)) S.unlock[t] = true; for (const f of Object.keys(RESEARCH_FAC)) S.unlock[f] = true; S.unlock.batch = true; /* v2.36：上限のある物は上限まで（放置時間12段など）・道具と施設も（最後の目標の条件に届くように） */ if (sk('trip') && !S.trip) S.trip = { got: {} }; if (S.trip) for (const k2 of Object.keys(TRIP_NEED)) S.trip.got[k2] = Math.max(S.trip.got[k2] || 0, TRIP_NEED[k2]); /* v2.36：社員旅行の記録も作る（研究を終えた時にだけ作られ、無いと出発のボタンが出なかった） */ if (!S.lab.built) { S.office.lv = Math.max(1, S.office.lv); const c = [...Array(COLS).keys()].find(surfaceFree); S.lab.built = true; S.lab.c = c; } });
    add(A.finRes, () => { for (const r of S.researches) r.t = r.total; });
    add(A.tune, () => { togglePanel('tune'); });
    add('釣り合い調整（全部の数字）', () => { closePanels(); openBalance(); });
    add('サウンドテスト', () => { closePanels(); sndTestOpen(); });   /* v3.07：何が何の音か聞ける（キノメノ「管理メニューの中にサウンドテストの項目をつくり、何が何の音か聞けるようにする」） */
    add(A.stageUp, () => {   // 段階ジャンプ：次の岩盤を突破したことにする（掘削レベルも追いつかせる）
      S.deepest = Math.max(S.deepest, SKY + layerDepth(S.stage)); S.skills.digLv = Math.max(sk('digLv'), S.stage); checkStage();
    });
    add(A.auto10, () => { closePanels(); autoPlay(10); });
    add(A.auto60, () => { closePanels(); autoPlay(60); });
    add(A.tripTest, () => { closePanels(); tripTestOn = true; tripStart(); });   // 社員旅行を試す（研究や材料なしで。回数・履歴に残さない）
    add(autoLive ? A.liveOff : A.liveOn, () => { autoLive = !autoLive; liveT = 0; aiLog = []; showAiLog(); say(autoLive ? tx().adm.liveOnMsg : tx().adm.liveOff, 2500); renderPanel('admin'); });
    add(A.failLog, () => { closePanels(); showNotice(aiFailText(), 'normal'); });
    add(A.pixel, () => { window.open('tools/pixel.html', '_blank'); });
    add(A.colReset, () => { if (confirm(A.colReset + '?')) { colReset(); say(A.colReset, 2500); } });   /* v2.58 */
    add(A.diary, () => { window.open('diary/', '_blank'); });
  } else if (id === 'help') {
    /* v2.99：遊び方（作り直し）。左（スマホは上の「目次」）に まとまりごとの項目、右に説明。下に前後へ進むボタン */
    const nav = $('helpNav'), body = $('helpBody'), HL = HELP3[lang] || HELP3.kanji;
    nav.innerHTML = '';
    const topics = [];   // { id, g（まとまり）, title, text }
    const addT = (id, g, title, text) => topics.push({ id, g, title, text });
    for (const k of ['greet', 'flow', 'ctrl']) addT(k, 'start', HL.t[k][0], HL.t[k][1]);
    for (const k of ['dig', 'carry', 'make', 'worker', 'grow', 'money']) addT(k, 'how', HL.t[k][0], HL.t[k][1]);
    if (S.stage >= 5 || S.deepest - SKY > BR(4)) addT('oil', 'how', HL.t.oil[0], HL.t.oil[1]);   // 石油と温泉（段階5から）
    addT('depth', 'ref', HL.t.depth[0], ''); addT('items', 'ref', HL.t.items[0], '');
    if (window.SND && sndOpen()) addT('music', 'other', T.musicT, T.musicText);   // 曲について（いまは管理モードだけ・中身は前のまま）
    addT('home', 'other', HL.t.home[0], HL.t.home[1]);
    addT('please', 'other', T.pleaseT, T.please);
    const idxOf = id => topics.findIndex(x => x.id === id);
    // 文の決まり：>ひとこと　#小見出し　・（- ）箇条書き　1. 手順　※（Note:）注　「項目：本文」は左右2列
    const para = (el, text) => fillIcons(el, text);
    const fillText = text => {
      let list = null, rows = null;
      const end = () => { list = null; rows = null; };
      for (const ln0 of text.split('\n')) {
        const ln = ln0.trim(); if (!ln) { end(); continue; }
        let m;
        if (ln[0] === '>') { end(); body.append(para(Object.assign(document.createElement('p'), { className: 'hlead' }), ln.slice(1).trim())); continue; }
        if (ln[0] === '#') { end(); const h = document.createElement('h4'); h.textContent = ln.replace(/^#\s*/, ''); body.append(h); continue; }
        if ((m = ln.match(/^(?:※|Note:\s*)(.+)$/))) { end(); body.append(para(Object.assign(document.createElement('p'), { className: 'hnote' }), m[1])); continue; }
        if ((m = ln.match(/^(?:・|- )(.+)$/))) { rows = null; if (!list || list.tagName !== 'UL') { list = document.createElement('ul'); list.className = 'hul'; body.append(list); } list.append(para(document.createElement('li'), m[1])); continue; }
        if ((m = ln.match(/^\d+\.\s*(.+)$/))) {
          rows = null; if (!list || list.tagName !== 'OL') { list = document.createElement('ol'); list.className = 'hol'; body.append(list); }
          const li = document.createElement('li'), mm = m[1].match(/^([^：:]{1,14})[：:]\s*(.+)$/);
          if (mm) { const b = document.createElement('b'); b.textContent = mm[1]; li.append(b, para(document.createElement('span'), mm[2])); } else para(li, m[1]);
          list.append(li); continue;
        }
        if ((m = ln.match(/^([^：:。、.!?]{1,22})[：:](.+)$/))) {
          list = null; if (!rows) { rows = document.createElement('div'); rows.className = 'helpRows'; body.append(rows); }
          const row = document.createElement('div'); row.className = 'helpRow'; const hl = document.createElement('b'); hl.className = 'hl'; hl.textContent = m[1];
          row.append(hl, para(document.createElement('span'), m[2].trim())); rows.append(row); continue;
        }
        end(); body.append(para(document.createElement('p'), ln));
      }
    };
    const fill = i => {
      const tp = topics[i]; body.innerHTML = '';
      const h = document.createElement('h3'); h.textContent = tp.title; body.append(h);
      if (tp.id === 'items') body.append(helpItemList());
      else if (tp.id === 'depth') body.append(depthTable());
      else if (tp.id === 'music') musicHelp(body, tp.text);
      else if (tp.id === 'please') {   // おねがい：ご意見と、応援（寄付）
        for (const p of tp.text.split('\n')) { const pEl = document.createElement('p'); pEl.textContent = p; body.append(pEl); }
        const row = document.createElement('div'); row.className = 'pleaseBtns';
        const link = (label, url) => { const a = document.createElement('a'); a.className = 'btnLink'; a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = label; row.append(a); };
        if (X_URL) link(T.feedbackX, X_URL);
        link(T.feedbackNote, NOTE_URL);
        link(T.kofi, 'https://ko-fi.com/kinomeno'); link(T.tip, NOTE_URL); link(T.privacy, 'privacy/');
        body.append(row);
        const pk = document.createElement('p'); pk.className = 'kinoLead'; pk.textContent = T.kinoLead; body.append(pk);
        const row2 = document.createElement('div'); row2.className = 'pleaseBtns'; const ak = document.createElement('a'); ak.className = 'btnLink'; ak.href = 'https://www.kinomeno.com/'; ak.target = '_blank'; ak.rel = 'noopener'; ak.textContent = T.kinoSite; row2.append(ak); body.append(row2);
      } else {
        const fk = HELP3_FIG[tp.id]; const fg = fk !== undefined ? helpFig(fk) : null; if (fg) body.append(fg);
        fillText(tp.text);
      }
      // あわせて読む
      const rel = (HELP3_REL[tp.id] || []).map(idxOf).filter(j => j >= 0);
      if (rel.length) { const r = document.createElement('div'); r.className = 'hrel'; const l = document.createElement('span'); l.textContent = HL.rel; r.append(l); for (const j of rel) { const b = document.createElement('button'); b.textContent = topics[j].title; b.addEventListener('click', () => show(j)); r.append(b); } body.append(r); }
      // 前・次
      const pg = document.createElement('div'); pg.className = 'hpager';
      for (const [d, lab] of [[-1, HL.prev], [1, HL.next]]) {
        const j = i + d, b = document.createElement('button'); b.className = d < 0 ? 'hprev' : 'hnext';
        if (j < 0 || j >= topics.length) { b.style.visibility = 'hidden'; b.disabled = true; }
        else { b.innerHTML = ''; const s1 = document.createElement('small'); s1.textContent = lab; const s2 = document.createElement('span'); s2.textContent = topics[j].title; b.append(s1, s2); b.addEventListener('click', () => show(j)); }
        pg.append(b);
      }
      body.append(pg);
    };
    // 目次（スマホでは、押すと開く）
    const tocBtn = document.createElement('button'); tocBtn.className = 'htoc';
    const tocT = document.createElement('b'); tocT.textContent = HL.toc; const tocCur = document.createElement('span'); const tocArr = document.createElement('i'); tocArr.textContent = '▾';
    tocBtn.append(tocT, tocCur, tocArr); tocBtn.addEventListener('click', () => nav.classList.toggle('open'));
    const lst = document.createElement('div'); lst.className = 'hlist';
    const mark = document.createElement('span'); mark.className = 'hmark'; lst.append(mark);
    const btns = [];
    let g0 = null;
    topics.forEach((tp, i) => {
      if (tp.g !== g0) { g0 = tp.g; const gl = document.createElement('div'); gl.className = 'hgroup'; gl.textContent = HL.groups[tp.g]; lst.append(gl); }
      const b = document.createElement('button'); b.textContent = tp.title; b.addEventListener('click', () => { nav.classList.remove('open'); show(i); }); lst.append(b); btns.push(b);
    });
    nav.append(tocBtn, lst);
    const moveMark = (b, anim) => {
      mark.style.transition = anim ? '' : 'none';
      mark.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
      mark.style.width = b.offsetWidth + 'px'; mark.style.height = b.offsetHeight + 'px';
    };
    const show = (i, anim = true) => {
      helpIdx = i;
      btns.forEach((b, j) => { b.classList.toggle('active', i === j); if (i === j) moveMark(b, anim); });
      tocCur.textContent = topics[i].title + `　${i + 1}/${topics.length}`;
      fill(i); body.scrollTop = 0; const pnl = $('help'); if (pnl && pnl.scrollTop > nav.offsetTop) pnl.scrollTop = 0;
    };
    body.style.minHeight = '';
    show(Math.min(helpIdx, topics.length - 1), false);
    const reMark = () => { const b = lst.querySelector('button.active'); if (b) moveMark(b, false); };
    requestAnimationFrame(reMark);
    if (window.ResizeObserver) { if (nav._ro) nav._ro.disconnect(); nav._ro = new ResizeObserver(reMark); nav._ro.observe(nav); }
  } else if (id === 'settings') {
    document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('active', b.dataset.lang === lang));
    const box = $('setExtra'); box.innerHTML = '';
    if (DEV || adminMode()) {   /* v3.03：管理メニュー（前はヘッダーのボタン） */
      const row = document.createElement('div'); row.className = 'prow labeled'; const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = T.admin; const opts = document.createElement('span'); opts.className = 'opts';
      const b = document.createElement('button'); b.textContent = T.admOpen; b.addEventListener('click', () => togglePanel('admin')); opts.append(b); row.append(lab, opts); box.append(row);
    }
    if (!isStandalone()) {   // 62：ホーム画面に追加
      const row = document.createElement('div'); row.className = 'prow labeled';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = T.homeAdd;
      const b = document.createElement('button'); b.textContent = T.homeAdd; b.addEventListener('click', openHome);
      const opts = document.createElement('span'); opts.className = 'opts'; opts.append(b); row.append(lab, opts); box.append(row);
    }
    {   // コンベア自動（基本機能）のオン・オフ
      const row = document.createElement('div'); row.className = 'prow labeled';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = T.autoConvOpt;
      const opts = document.createElement('span'); opts.className = 'opts';
      for (const v of [true, false]) {
        const b = document.createElement('button'); b.textContent = v ? T.on : T.off;
        b.classList.toggle('active', S.opts.autoConv === v);
        b.addEventListener('click', () => { S.opts.autoConv = v; renderPanel('settings'); });
        opts.append(b);
      }
      row.append(lab, opts); box.append(row);
    }
    {   /* v2.61（84）：重い時のいちばん軽い画質（資源を色の点で）のオン・オフ */
      const row = document.createElement('div'); row.className = 'prow labeled';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = T.liteOpt;
      const opts = document.createElement('span'); opts.className = 'opts';
      for (const v of [true, false]) {
        const b = document.createElement('button'); b.textContent = v ? T.on : T.off;
        b.classList.toggle('active', (S.opts.liteMax !== false) === v);
        b.addEventListener('click', () => { S.opts.liteMax = v; if (!v && fpsCtl.lite > 3) fpsCtl.lite = 3; renderPanel('settings'); });
        opts.append(b);
      }
      row.append(lab, opts); box.append(row);
    }
    if (window.SND && sndOpen()) {   /* v2.89：音（いまは管理モードだけ）。v2.91：細かい設定は ヘッダーの音の窓へ */
      const row = document.createElement('div'); row.className = 'prow labeled'; const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = T.sndOpt; const opts = document.createElement('span'); opts.className = 'opts';
      const b = document.createElement('button'); b.textContent = T.sndOpen; b.addEventListener('click', () => togglePanel('sndPanel')); opts.append(b); row.append(lab, opts); box.append(row);
    }
    {   /* v2.57：録画用：タップした所に細い輪（キノメノ10） */
      const row = document.createElement('div'); row.className = 'prow labeled';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = T.tapRingOpt;
      const opts = document.createElement('span'); opts.className = 'opts';
      for (const v of [true, false]) {
        const b = document.createElement('button'); b.textContent = v ? T.on : T.off;
        b.classList.toggle('active', !!S.opts.tapRing === v);
        b.addEventListener('click', () => { S.opts.tapRing = v; renderPanel('settings'); });
        opts.append(b);
      }
      row.append(lab, opts); box.append(row);
    }
    if (sk('build')) {   // v2.22：事務所のロケットの飾り（屋上の▲と羽）のオン・オフ
      const row = document.createElement('div'); row.className = 'prow labeled';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = T.rocketOpt;
      const opts = document.createElement('span'); opts.className = 'opts';
      for (const v of [true, false]) {
        const b = document.createElement('button'); b.textContent = v ? T.on : T.off;
        b.classList.toggle('active', (S.opts.rocketDeco !== false) === v);
        b.addEventListener('click', () => { S.opts.rocketDeco = v; renderPanel('settings'); });
        opts.append(b);
      }
      row.append(lab, opts); box.append(row);
    }
    if (sk('secAdv')) {   // 秘書の提案のオン・オフ
      const row = document.createElement('div'); row.className = 'prow labeled';
      const lab = document.createElement('span'); lab.className = 'lab'; lab.textContent = T.secAdvOpt;
      const opts = document.createElement('span'); opts.className = 'opts';
      for (const v of [true, false]) {
        const b = document.createElement('button'); b.textContent = v ? T.on : T.off;
        b.classList.toggle('active', (S.opts.secAdv !== false) === v);
        b.addEventListener('click', () => { S.opts.secAdv = v; renderPanel('settings'); advSync(); });
        opts.append(b);
      }
      row.append(lab, opts); box.append(row);
    }
    const h = document.createElement('div'); h.className = 'sub'; h.textContent = T.autoSaveNote; box.append(h);
    saveIOSection(box);   // v1.79：セーブの書き出し・読み込み（救済用）
  }
}
// ---- v1.79 セーブの書き出し・読み込み（機種変更などの救済用。設定の中だけに置く） ----
// ファイルは「.horihori」（中身は JSON）。文字のコピー・貼り付けでも同じ物を受け渡せる。読み込む前に、中身の形を確かめる
function exportSave() { const d = JSON.parse(serialize()); d.app = 'horihori'; d.sum = saveSum(d.S); return JSON.stringify(d); }   /* v2.64：中身の印（書きかえ・こわれの検出） */
const saveSum = x => crc32(new TextEncoder().encode(JSON.stringify(x)));
/* v2.64：外から来たセーブ（ファイル・貼り付け・カード）の点検。JSON なのでプログラムとしては動かないが、
   おかしな値（大きすぎる数・巨大な配列・深すぎる入れ子・特別な名前のキー・知らない種類）で固まったり落ちたりしないよう、読む前に取り除く */
const SAVE_LIM = { depth: 24, nodes: 6e6, str: 600, arr: 400000, workers: 5000, rows: 200000, hist: 500 };
function saveTreeClean(o) {   // 全体を1回なめる：特別な名前のキーを消す・数でない数を0に・長すぎる文字を切る。大きすぎ・深すぎは失敗（throw）
  let nodes = 0;
  const walk = (v, dep) => {
    if (++nodes > SAVE_LIM.nodes || dep > SAVE_LIM.depth) throw 0;
    if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
    if (typeof v === 'string') return v.length > SAVE_LIM.str ? v.slice(0, SAVE_LIM.str) : v;
    if (v === null || typeof v === 'boolean') return v;
    if (Array.isArray(v)) { if (v.length > SAVE_LIM.arr) throw 0; for (let i = 0; i < v.length; i++) v[i] = walk(v[i], dep + 1); return v; }
    if (typeof v === 'object') { for (const k of Object.keys(v)) { if (k === '__proto__' || k === 'constructor' || k === 'prototype') { delete v[k]; continue; } v[k] = walk(v[k], dep + 1); } return v; }
    return null;
  };
  return walk(o, 0);
}
function saveShapeClean(x) {   // 形の点検：知らない資源・機械・施設、範囲外のマスは取り除く（ゲームが描けなくなるのを防ぐ）
  const obj = v => v && typeof v === 'object' && !Array.isArray(v), int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const okIt = it => obj(it) && !!ITEMS[it.k] && (it.of === undefined || it.of === null || it.of === 0 || !!ITEMS[it.of]);
  const items = a => (Array.isArray(a) ? a : []).filter(okIt);
  x.rows = x.rows.filter(e => Array.isArray(e) && int(e[0], 0, SAVE_LIM.rows) && Array.isArray(e[1]) && e[1].length === COLS).map(e => [e[0], e[1].map(b => obj(b) ? b : null)]);
  x.st = x.st.filter(e => Array.isArray(e) && int(+e[0], 0, SAVE_LIM.rows * COLS) && obj(e[1]) && typeof e[1].type === 'string' && (e[1].type !== 'machine' || !!MACHINES[e[1].m]));
  for (const e of x.st) { const m = e[1]; if (m.type !== 'machine') continue; if (m.hold !== undefined) m.hold = items(m.hold).slice(0, 2000).map(it => { const o = { k: it.k }; if (Number.isFinite(it.v)) o.v = it.v; if (it.of) o.of = it.of; return o; }); if (m.hopT !== undefined && !HOP_T.includes(m.hopT)) m.hopT = 5; if (m.hopN !== undefined && !HOP_N.includes(m.hopN)) m.hopN = 0; if (m.lk !== undefined && m.lk !== 'hot' && m.lk !== 'oil') delete m.lk; if (m.liq !== undefined) m.liq = Math.max(0, Math.min(40, +m.liq || 0)); if (m.mode !== undefined && m.mode !== 'speed' && m.mode !== 'price') delete m.mode; if (m.emptyN !== undefined) m.emptyN = Math.max(0, Math.min(10, Math.floor(+m.emptyN || 0))); }   /* v2.76：シャワー室は缶を開けると20を超える・空いた缶の数 */   /* v2.67：ホッパーの中身と設定 */
  x.workers = x.workers.filter(obj).slice(0, SAVE_LIM.workers);
  x.money = Math.max(-1e15, Math.min(1e15, x.money)); x.time = Math.max(0, Math.min(1e10, x.time));
  if (x.items !== undefined) x.items = items(x.items).filter(it => Number.isFinite(it.x) && Number.isFinite(it.y));
  if (x.yard !== undefined) x.yard = items(x.yard);
  if (x.dock !== undefined) { const d = obj(x.dock) ? x.dock : {}; for (const c of Object.keys(d)) { if (!int(+c, 0, COLS - 1)) { delete d[c]; continue; } d[c] = items(d[c]); } x.dock = d; }
  if (x.fleet !== undefined) x.fleet = (Array.isArray(x.fleet) ? x.fleet : []).filter(obj).map(t => (t.cargo !== undefined && (t.cargo = items(t.cargo)), t));
  if (x.forks !== undefined) x.forks = (Array.isArray(x.forks) ? x.forks : []).filter(obj).map(f => (f.load !== undefined && (f.load = items(f.load)), f));
  if (x.fac !== undefined) x.fac = (Array.isArray(x.fac) ? x.fac : []).filter(f => obj(f) && (FAC_IDS.includes(f.f) || f.f === 'vend'));
  if (x.history !== undefined) x.history = (Array.isArray(x.history) ? x.history : []).filter(obj).slice(-SAVE_LIM.hist);
  if (x.keep !== undefined) x.keep = (Array.isArray(x.keep) ? x.keep : []).filter(e => obj(e) && typeof e.id === 'string' && int(e.lv, 0, 99));
  for (const k of ['skills', 'unlock', 'opts', 'office', 'lab', 'pipes', 'pe', 'px', 'elev', 'lamps', 'decos', 'lids', 'museum', 'vends', 'sold', 'priceLv', 'seen', 'seenIt', 'stats', 'boost'])
    if (x[k] !== undefined && x[k] !== null && !obj(x[k])) delete x[k];
  return x;
}
function checkSave(text) {   // ほりほり工場のセーブの形をしていれば、点検した後の文字を返す。違えば null・書きかえは 'sum'
  if (typeof text !== 'string' || text.length > 30e6) return null;
  let d; try { d = JSON.parse(text.trim()); } catch (e) { return null; }
  if (!d || typeof d !== 'object' || d.app !== 'horihori' || !d.S || typeof d.S !== 'object' || Array.isArray(d.S)) return null;
  if (d.sum !== undefined && d.sum !== saveSum(d.S)) return 'sum';   /* v2.64：書き出した後に書きかえられた・こわれた（印の無い前のファイルは、点検だけ） */
  const x = d.S;
  if (!Array.isArray(x.rows) || !Array.isArray(x.st) || !Array.isArray(x.workers) || typeof x.money !== 'number' || !isFinite(x.money) || typeof x.time !== 'number' || !x.office || typeof x.office.lv !== 'number') return null;
  const y0 = YARD_C;
  try {
    saveTreeClean(x); saveShapeClean(x);
    const json = JSON.stringify({ v: typeof d.v === 'string' ? d.v.slice(0, 20) : undefined, at: typeof d.at === 'number' ? d.at : 0, S: x });
    const st = deserialize(json); return st && st.rows instanceof Map ? json : null;
  } catch (e) { return null; } finally { YARD_C = BED = CAB = y0; }   // 点検だけ：今のゲームのヤードの列は変えない
}
/* v2.64：読み込む前のゲームを1つ取っておく（IndexedDB：localStorage は大きなセーブ2つで満杯になりうるので使わない） */
const kvDB = (() => {
  let p = null; const open = () => p || (p = new Promise((res, rej) => { try { const q = indexedDB.open('horihori', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); } catch (e) { rej(e); } }));
  const run = (mode, f) => open().then(db => new Promise((res, rej) => { const t = db.transaction('kv', mode), r = f(t.objectStore('kv')); t.oncomplete = () => res(r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }));
  return { get: k => run('readonly', o => o.get(k)).catch(() => undefined), set: (k, v) => run('readwrite', o => o.put(v, k)).catch(() => { }), del: k => run('readwrite', o => o.delete(k)).catch(() => { }) };
})();
const preKey = () => 'preload' + curSlot();
function applySave(st) {   // 読み込んだ状態に入れかえる（ヤードの列も合わせる）
  S = st; YARD_C = BED = CAB = S.yardC; resetCaches(); pathCache.ver = -1; digCache.ver = -1; speedIdx = 0; pipeVer++;
}
function trialRun(json) {   // 試しに少し動かして描いてみる。失敗したら false（今のゲームに戻す）
  const old = S, y0 = YARD_C;
  try { applySave(deserialize(json)); sim(0.2); draw(); return true; }
  catch (e) { console.error(e); S = old; YARD_C = BED = CAB = y0; resetCaches(); pathCache.ver = -1; digCache.ver = -1; pipeVer++; return false; }
}
function importSave(text) {
  const json = checkSave(text); if (!json || json === 'sum') { say(json === 'sum' ? tx().sumNG : tx().badSave, 4500); return; }
  askConfirm(tx().confirmLoad, () => {
    let before = null; try { before = inTitle ? savedJson() : serialize(); } catch (e) { }
    if (!trialRun(json)) { say(tx().trialNG, 5000); return; }
    applySave(deserialize(json));   // 試しに動かした分を捨てて、読み込んだままの状態から
    if (before) kvDB.set(preKey(), { json: before, at: Date.now() });
    if (inTitle) leaveTitle();
    closePop(); closePanels(); tutAfterLoad(); autoSave(); updateUI(); say(tx().loaded);
  });
}
function undoImport() {   // v2.64：最後に読み込む前のゲームに戻す
  kvDB.get(preKey()).then(b => {
    if (!b || typeof b.json !== 'string') return;
    askConfirm(tx().undoAsk, () => {
      let st; const y0 = YARD_C; try { st = deserialize(b.json); } catch (e) { YARD_C = BED = CAB = y0; say(tx().badSave); return; }
      applySave(st); kvDB.del(preKey());
      if (inTitle) leaveTitle();
      closePop(); closePanels(); tutAfterLoad(); autoSave(); updateUI(); say(tx().undone);
    });
  });
}
/* ===== v2.56：セーブカード（画像） =====
   上がカード（工場の絵・会社の数字・住所）、切り取り線から下がセーブの中身（8色・1マス6点の色の帯）。
   帯の1行目は白黒の目印、2行目は8色の見本（画像が縮められて色が少し変わっても、見本と見比べて読む）。
   中身：先頭12バイト（'HC'・版・印・長さ4・CRC32 4）＋縮めたセーブ。資源は種類と位置だけ、細かい数字は丸める。 */
const CARD_W = 1080, CARD_TOP = 720, CARD_B = 8, CARD_COLS = CARD_W / CARD_B, CARD_MAX = 30000;   /* 30000：縮めた中身の上限（誤り訂正を足して約34KB）。v3.10：マスを6→8点に（X などで半分以下に縮められても読める。カードの縦は約1.8倍・最大で約6,000点） */
const CARD_PAL = [[0, 0, 0], [255, 255, 255], [225, 30, 30], [30, 165, 45], [40, 75, 225], [245, 210, 20], [20, 195, 215], [195, 40, 195]];
let crcTab = null;
function crc32(b) { if (!crcTab) { crcTab = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcTab[n] = c >>> 0; } } let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcTab[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
async function zipBytes(bytes, inflate) {
  const cs = inflate ? new DecompressionStream('deflate-raw') : new CompressionStream('deflate-raw'), rd = new Blob([bytes]).stream().pipeThrough(cs).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (inflate && n > 30e6) { try { rd.cancel(); } catch (e) { } throw 1; } parts.push(value); }   /* v2.64：解くと巨大になる物は途中でやめる */
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const CARD_WK = ['id', 'lv', 'exp', 'vs', 'vt', 'boss', 'lic', 'pf', 'sup', 'dog'];   /* v3.15：手伝いの犬 */   /* v2.77：監督も */   /* v2.70：プロフィールの番号も（前のカードは無いので、今までの決め方） */   // カードに残す作業員の値（ほかは、その場限りの値）
function cardCompact(json, sell) {   // カード用に詰めたセーブ（文字）。sell：コンベアの上の資源を売った扱いにする
  const d = JSON.parse(json), X = d.S; let sold = 0, n = 0; delete d.sum;   // v2.64：中身を詰めるので、ファイルの印は外す（カードには自分の CRC がある）
  if (sell) { for (const it of X.items || []) { try { sold += itemVal(it); } catch (e) { } n++; } X.items = []; sold = Math.round(sold); X.money += sold; if (X.stats) X.stats.saleTotal = (X.stats.saleTotal || 0) + sold; }
  else X.items = (X.items || []).map(it => [it.k, Math.round(it.x * 10) / 10, Math.round(it.y * 10) / 10, it.of || 0, it.v === undefined ? 0 : Math.round(it.v * 100) / 100]);
  X.workers = (X.workers || []).map(w => CARD_WK.map(k => k === 'exp' ? Math.round(w.exp || 0) : w[k] === undefined ? (k === 'pf' ? -1 : 0) : w[k]));   /* v2.56：持ち場・位置・道すじなどは残さない（読み込むと事務所の前から仕事を探す） */
  X.history = (X.history || []).slice(-80);
  X.pops = []; X.cars = []; if (X.stats) X.stats.hist = [];
  const rnd = o => typeof o === 'number' ? (Number.isInteger(o) ? o : Math.round(o * 1000) / 1000) : Array.isArray(o) ? o.map(rnd) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rnd(v)])) : o;
  d.S = rnd(X); d.card = 2;
  return { text: JSON.stringify(d), sold, n };
}
function cardExpand(text) {   // カードから戻した文字を、ふつうのセーブの形に（資源・作業員を元の形に）
  const d = JSON.parse(text); if (!d || !d.S) return text;
  d.S.items = (d.S.items || []).map(a => Array.isArray(a) ? Object.assign({ k: a[0], x: a[1], y: a[2], vy: 0, lane: rand(-0.22, 0.22), spd: rand(0.8, 1.2), ox: rand(-0.28, 0.28), oy: rand(-0.28, 0.28), tk: -1 }, a[3] ? { of: a[3] } : {}, a[4] ? { v: a[4] } : {}) : a);
  if (d.card >= 2) d.S.workers = (d.S.workers || []).map(a => { if (!Array.isArray(a)) return a; const w = { stamina: 1e9, state: 'idle', x: OFFICE_C + 1.5, y: YARD_R + 0.5, path: [], target: null }; CARD_WK.forEach((k, i) => { if (a[i] || k === 'lv' || k === 'exp' || k === 'id' || (k === 'pf' && a[i] === 0)) w[k] = a[i]; }); if (!w.boss) delete w.boss; if (!w.lic) delete w.lic; if (!w.dog) delete w.dog; return w; });
  delete d.card; return JSON.stringify(d);
}
/* v2.56：リード・ソロモン符号（GF(256)・RS(255,223)：255バイトごとに16バイトまでの誤りを直せる） */
const RS_N = 255, RS_K = 223, RS_T = 32;
let GF_EXP = null, GF_LOG = null, RS_GEN = null;
function gfInit() { if (GF_EXP) return; GF_EXP = new Uint8Array(512); GF_LOG = new Uint8Array(256); let x = 1; for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]; }
const gMul = (a, b) => (a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0);
const gDiv = (a, b) => (a ? GF_EXP[(GF_LOG[a] + 255 - GF_LOG[b]) % 255] : 0);
const gPow = (x, p) => GF_EXP[(((GF_LOG[x] * p) % 255) + 255) % 255];
const gInv = x => GF_EXP[255 - GF_LOG[x]];
const pScale = (p, x) => p.map(v => gMul(v, x));
function pAdd(p, q) { const n = Math.max(p.length, q.length), r = new Array(n).fill(0); for (let i = 0; i < p.length; i++) r[i + n - p.length] = p[i]; for (let i = 0; i < q.length; i++) r[i + n - q.length] ^= q[i]; return r; }
function pMul(p, q) { const r = new Array(p.length + q.length - 1).fill(0); for (let j = 0; j < q.length; j++) for (let i = 0; i < p.length; i++) r[i + j] ^= gMul(p[i], q[j]); return r; }
function pEval(p, x) { let y = p[0]; for (let i = 1; i < p.length; i++) y = gMul(y, x) ^ p[i]; return y; }
function pDivRem(a, b) { const o = a.slice(); for (let i = 0; i < a.length - (b.length - 1); i++) { const c = o[i]; if (c) for (let j = 1; j < b.length; j++) if (b[j]) o[i + j] ^= gMul(b[j], c); } return o.slice(o.length - (b.length - 1)); }
function rsGen() { if (RS_GEN) return RS_GEN; gfInit(); let g = [1]; for (let i = 0; i < RS_T; i++) g = pMul(g, [1, gPow(2, i)]); return (RS_GEN = g); }
function rsEncode(msg) {   // msg：223バイト → 255バイト
  const g = rsGen(), o = new Array(RS_N).fill(0); for (let i = 0; i < RS_K; i++) o[i] = msg[i];
  for (let i = 0; i < RS_K; i++) { const c = o[i]; if (c) for (let j = 1; j < g.length; j++) o[i + j] ^= gMul(g[j], c); }
  for (let i = 0; i < RS_K; i++) o[i] = msg[i]; return o;
}
function rsDecode(cw) {   // 255バイト → 223バイト（直せなければ null）
  gfInit(); const msg = Array.from(cw);
  const synd = [0]; let bad = false; for (let i = 0; i < RS_T; i++) { const s = pEval(msg, gPow(2, i)); synd.push(s); if (s) bad = true; }
  if (!bad) return msg.slice(0, RS_K);
  let el = [1], ol = [1];
  for (let i = 0; i < RS_T; i++) {
    const K = i + 1; let d = synd[K];
    for (let j = 1; j < el.length; j++) d ^= gMul(el[el.length - 1 - j], synd[K - j]);
    ol = ol.concat([0]);
    if (d) { if (ol.length > el.length) { const nl = pScale(ol, d); ol = pScale(el, gInv(d)); el = nl; } el = pAdd(el, pScale(ol, d)); }
  }
  while (el.length && el[0] === 0) el.shift();
  const errs = el.length - 1; if (errs * 2 > RS_T) return null;
  const rev = el.slice().reverse(), pos = [];
  for (let i = 0; i < RS_N; i++) if (pEval(rev, gPow(2, i)) === 0) pos.push(RS_N - 1 - i);
  if (pos.length !== errs) return null;
  const cp = pos.map(p => RS_N - 1 - p);
  let loc = [1]; for (const i of cp) loc = pMul(loc, pAdd([1], [gPow(2, i), 0]));
  const sr = synd.slice().reverse(), ev = pDivRem(pMul(sr, loc), [1].concat(new Array(loc.length).fill(0))).reverse();
  const X = cp.map(c => gPow(2, -(RS_N - c)));
  // Forney
  const E = new Array(RS_N).fill(0);
  for (let i = 0; i < X.length; i++) {
    const xi = gInv(X[i]); let lp = 1;
    for (let j = 0; j < X.length; j++) if (j !== i) lp = gMul(lp, 1 ^ gMul(xi, X[j]));
    if (!lp) return null;
    const y = gMul(X[i], pEval(ev.slice().reverse(), xi));
    E[pos[i]] = gDiv(y, lp);
  }
  for (let i = 0; i < RS_N; i++) msg[i] ^= E[i];
  for (let i = 0; i < RS_T; i++) if (pEval(msg, gPow(2, i))) return null;   // 直したあとも合わなければ失敗
  return msg.slice(0, RS_K);
}

function cardDraw(bytes) {   // カードの絵（canvas）を作る
  const T = tx(), C = T.card, len = bytes.length, head = new Uint8Array(12);
  head.set([72, 67, 2, 0]); new DataView(head.buffer).setUint32(4, len); new DataView(head.buffer).setUint32(8, crc32(bytes));
  const msg = new Uint8Array(12 + len); msg.set(head); msg.set(bytes, 12);
  const nb = Math.ceil(msg.length / RS_K), cws = [];   /* v2.56：リード・ソロモン符号（255バイトごとに16バイトまで直せる）。ブロックを1バイトずつ交互に並べて、傷が1か所に集まらないように */
  for (let b = 0; b < nb; b++) { const part = new Array(RS_K).fill(0); for (let i = 0; i < RS_K; i++) part[i] = msg[b * RS_K + i] || 0; cws.push(rsEncode(part)); }
  const all = new Uint8Array(6 + nb * RS_N); for (let k = 0; k < 3; k++) { all[k * 2] = nb >> 8; all[k * 2 + 1] = nb & 255; }
  for (let j = 0; j < RS_N; j++) for (let b = 0; b < nb; b++) all[6 + j * nb + b] = cws[b][j];
  const sym = []; let acc = 0, nbit = 0; for (const by of all) { acc = (acc << 8) | by; nbit += 8; while (nbit >= 3) { nbit -= 3; sym.push((acc >> nbit) & 7); } acc &= (1 << nbit) - 1; } if (nbit) sym.push((acc << (3 - nbit)) & 7);
  const rows = Math.ceil(sym.length / CARD_COLS), H = Math.max(CARD_W, CARD_TOP + (2 + rows) * CARD_B);
  const c = document.createElement('canvas'); c.width = CARD_W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#faf7f0'; g.fillRect(0, 0, CARD_W, H);
  // 工場の絵（いまの画面から）
  { const bx = 48, by = 56, bw = 440, bh = 474, sw = cv.width, sh = cv.height, sc = Math.max(bw / sw, bh / sh), cw2 = bw / sc, ch2 = bh / sc;
    g.save(); g.beginPath(); g.roundRect ? g.roundRect(bx, by, bw, bh, 18) : g.rect(bx, by, bw, bh); g.clip(); g.imageSmoothingEnabled = false;
    try { g.drawImage(cv, (sw - cw2) / 2, Math.max(0, Math.min(sh - ch2, (sh - ch2) * 0.35)), cw2, ch2, bx, by, bw, bh); } catch (e) { }
    g.restore(); g.strokeStyle = '#968770'; g.lineWidth = 2; g.beginPath(); g.roundRect ? g.roundRect(bx, by, bw, bh, 18) : g.rect(bx, by, bw, bh); g.stroke(); }
  const font = (w, px) => `${w} ${px}px "Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif`;
  g.textBaseline = 'top'; g.fillStyle = '#3c342c'; g.font = font(700, 50); g.fillText(C.game, 528, 52);
  g.fillStyle = '#968770'; g.font = font(500, 26); g.fillText(C.sub, 532, 122);
  const m = Math.floor(S.time / TUNE.month), rowsT = [[C.lv, String(S.office.lv)], [C.date, T.date(Math.floor(m / 12) + 1, m % 12 + 1)], [C.money, fmt(S.money)], [C.deep, C.deepV(Math.max(0, S.deepest - SKY))], [C.staff, C.staffV(staffN())], [C.mach, C.machV(typeList('mach').length)]];
  let y = 180; for (const [k, v] of rowsT) { g.fillStyle = '#786e62'; g.font = font(500, 26); g.fillText(k, 532, y); g.fillStyle = '#322c26'; g.font = font(700, 28); g.fillText(v, 780, y); y += 48; }
  g.fillStyle = '#5a5248'; g.font = font(500, 21); C.howto.forEach((l, i) => g.fillText(l, 532, y + 14 + i * 30));
  g.fillStyle = '#d0661f'; g.font = font(700, 30); g.fillText('horihori.kinomeno.com', 48, 560);
  // 切り取り線
  const yl = CARD_TOP - 24; g.strokeStyle = '#968770'; g.lineWidth = 3; g.setLineDash([11, 11]); g.beginPath(); g.moveTo(0, yl); g.lineTo(CARD_W, yl); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#d6cebe'; g.beginPath(); g.arc(0, yl, 22, 0, Math.PI * 2); g.arc(CARD_W, yl, 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#968770'; g.font = font(500, 19); g.textAlign = 'center'; g.fillText(C.cut, CARD_W / 2, yl - 30); g.textAlign = 'left';
  // 目印（白黒）・色の見本・中身
  const blk = (col, row, rgb) => { g.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`; g.fillRect(col * CARD_B, CARD_TOP + row * CARD_B, CARD_B, CARD_B); };
  for (let i = 0; i < CARD_COLS; i++) blk(i, 0, CARD_PAL[i % 2]);
  for (let i = 0; i < CARD_COLS; i++) blk(i, 1, CARD_PAL[i % 8]);
  const total = Math.floor((H - CARD_TOP) / CARD_B) - 2;
  for (let i = 0; i < total * CARD_COLS; i++) blk(i % CARD_COLS, 2 + Math.floor(i / CARD_COLS), CARD_PAL[i < sym.length ? sym[i] : (i * 7 + 3) % 8]);
  return c;
}
async function cardExport() {
  const T = tx(), C = T.card, json = exportSave();
  if (!window.CompressionStream) { say(C.noSupport, 4000); return; }
  let pack = cardCompact(json, false), bytes = await zipBytes(new TextEncoder().encode(pack.text));
  const out = () => { const c = cardDraw(bytes); c.toBlob(b => { if (!b) return; const d = new Date(), p = n => String(n).padStart(2, '0'); const url = URL.createObjectURL(b); const a = document.createElement('a'); a.href = url; a.download = `horihori_card_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.png`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); say(C.done, 3500); }, 'image/png'); };
  if (bytes.length <= CARD_MAX) { out(); return; }
  pack = cardCompact(json, true); bytes = await zipBytes(new TextEncoder().encode(pack.text));
  if (bytes.length > CARD_MAX) { say(C.tooBig, 6000); return; }
  askConfirm(C.sellAsk(fmt(pack.n), fmt(pack.sold)), out);
}
async function cardImport(file) {   // 画像からセーブを読む
  const C = tx().card;
  try {
    const bmp = await createImageBitmap(file), W = bmp.width, H = bmp.height;
    if (W < 200 || W > 6000 || H < 200 || H > 60000 || W * H > 80e6) { if (bmp.close) bmp.close(); throw 0; }   /* v2.64：ありえない大きさの画像は開かない（メモリを使い切らないように） */
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
    const px = g.getImageData(0, 0, W, H).data;
    /* v3.10：マスの大きさを順に試す（8＝縮められても読める今の形・6＝前のカード）。X などで小さく縮められた画像も読めるように */
    const readCard = (B, inner, mode) => {
      const cols = Math.round(CARD_W / B), sc = W / CARD_W, b = B * sc;
      const Ho = Math.max(CARD_W, CARD_TOP + Math.round((H / sc - CARD_TOP) / B) * B), sy = H / Ho, by = B * sy;   /* v3.10：縦の縮み方（元の高さはマスの数から決まる）。横とほんの少し違うだけでも、下の行ほどずれていくので */
      const at = (x, y) => { const h = b * inner / 2, x0 = Math.max(0, Math.min(W - 1, Math.floor(x - h))), y0 = Math.max(0, Math.min(H - 1, Math.floor(y - h))), x1 = Math.max(x0 + 1, Math.min(W, Math.ceil(x + h))), y1 = Math.max(y0 + 1, Math.min(H, Math.ceil(y + h))); let r = 0, gg = 0, bb = 0, n = 0; for (let yi = y0; yi < y1; yi++) for (let xi = x0; xi < x1; xi++) { const o = (yi * W + xi) * 4; r += px[o]; gg += px[o + 1]; bb += px[o + 2]; n++; } return [r / n, gg / n, bb / n]; };   /* v3.10：マスのまん中の四角の平均（縮められた画像でも、となりのマスの色が混ざりにくい） */
      const lum = p => p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
      let y0 = -1;   // 目印の行（白黒が交互）を探す
      for (let y = Math.floor(H * 0.2); y < H - b * 3 && y0 < 0; y++) { let ok = true; for (let i = 0; i < 24 && ok; i++) { const L = lum(at((i + 0.5) * b, y)); ok = i % 2 ? L > 170 : L < 85; } if (ok) y0 = y; }
      if (y0 < 0) throw 0;
      // 目印の行のまん中へ（上の端から b/2 下）
      let top = y0; while (top > 0) { const L = lum(at(0.5 * b, top - 1)); if (L > 85) break; top--; }
      { const ex = CARD_TOP * sy; if (Math.abs(top - ex) < 2 * b) top = ex; }   /* v3.10：目印の位置は形から決まる。縮められた画像は境目がぼやけて1点ずれ、マスが小さいと読み違えるので、近くで見つかれば計算した位置を使う */
      const yMark = top + by / 2;
      const pal = CARD_PAL.map((_, i) => at((i + 0.5) * b, yMark + by));
      /* v3.10：マスの色をまとめて読んでから、記号に直す。iter＝マスのまん中の1点（間をなめらかに）を読み、となりのマスからにじんだ色を差し引いて、もとの8色とくらべ直す（縮められた画像向け） */
      const rowsN = Math.max(0, Math.floor((Ho - CARD_TOP) / B)), nC = rowsN * cols, G = new Float32Array(nC * 3);
      const bil = (x, y) => { x -= 0.5; y -= 0.5; let x0 = Math.floor(x), y0 = Math.floor(y); const fx = x - x0, fy = y - y0; x0 = Math.min(Math.max(x0, 0), W - 2); y0 = Math.min(Math.max(y0, 0), H - 2); const o = (y0 * W + x0) * 4, o2 = o + W * 4, r = [0, 0, 0]; for (let k = 0; k < 3; k++) r[k] = px[o + k] * (1 - fx) * (1 - fy) + px[o + 4 + k] * fx * (1 - fy) + px[o2 + k] * (1 - fx) * fy + px[o2 + 4 + k] * fx * fy; return r; };
      for (let r = 0; r < rowsN; r++) for (let c = 0; c < cols; c++) { const p = mode === 'iter' ? bil((c + 0.5) * b, yMark + r * by) : at((c + 0.5) * b, yMark + r * by), o = (r * cols + c) * 3; G[o] = p[0]; G[o + 1] = p[1]; G[o + 2] = p[2]; }
      const nearIn = (P, x0, x1, x2) => { let bi = 0, bd = 1e9; for (let i = 0; i < 8; i++) { const q = P[i], d = (x0 - q[0]) ** 2 + (x1 - q[1]) ** 2 + (x2 - q[2]) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };
      let S = new Uint8Array(nC); for (let i = 0; i < nC; i++) S[i] = nearIn(pal, G[i * 3], G[i * 3 + 1], G[i * 3 + 2]);
      if (mode === 'iter') { const a = 0.12; for (let t = 0; t < 3; t++) { const S2 = new Uint8Array(nC); for (let r = 0; r < rowsN; r++) for (let c = 0; c < cols; c++) { const i = r * cols + c, nb = [0, 0, 0]; for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const rr = Math.min(rowsN - 1, Math.max(0, r + dr)), cc = Math.min(cols - 1, Math.max(0, c + dc)), q = CARD_PAL[S[rr * cols + cc]]; nb[0] += q[0] / 4; nb[1] += q[1] / 4; nb[2] += q[2] / 4; } S2[i] = nearIn(CARD_PAL, (G[i * 3] - a * nb[0]) / (1 - a), (G[i * 3 + 1] - a * nb[1]) / (1 - a), (G[i * 3 + 2] - a * nb[2]) / (1 - a)); } S = S2; } }
      const sym = i => { const k = (2 + Math.floor(i / cols)) * cols + i % cols; return k < nC ? S[k] : 0; };
      const bytesFrom = (start, count) => { const outB = new Uint8Array(count); let acc = 0, nb = 0, k = 0, i = start; while (k < count) { acc = (acc << 3) | sym(i++); nb += 3; if (nb >= 8) { nb -= 8; outB[k++] = (acc >> nb) & 255; acc &= (1 << nb) - 1; } } return outB; };
      const pre = bytesFrom(0, 6), cand = [0, 1, 2].map(k => (pre[k * 2] << 8) | pre[k * 2 + 1]);
      const nb = cand[0] === cand[1] || cand[0] === cand[2] ? cand[0] : cand[1] === cand[2] ? cand[1] : -1; if (nb <= 0 || nb > 2000) throw 0;
      const raw = bytesFrom(16, nb * RS_N), msg = new Uint8Array(nb * RS_K); let fixed = 0;
      for (let b = 0; b < nb; b++) { const cw = new Array(RS_N); for (let j = 0; j < RS_N; j++) cw[j] = raw[j * nb + b]; const r = rsDecode(cw); if (!r) throw 1; for (let i = 0; i < RS_N; i++) if (i < RS_K && r[i] !== cw[i]) fixed++; msg.set(r, b * RS_K); }
      if (msg[0] !== 72 || msg[1] !== 67) throw 0;
      const dv = new DataView(msg.buffer), len = dv.getUint32(4), crc = dv.getUint32(8); if (len <= 0 || len > msg.length - 12) throw 0;
      const data = msg.slice(12, 12 + len); if (crc32(data) !== crc) throw 1;
      if (fixed) console.log('save card: fixed', fixed, 'bytes');
      return { data, fixed };
    };
    let got = null, err = 0; for (const [B, inner, mode] of [[CARD_B, 0.45, 'mean'], [CARD_B, 0, 'iter'], [6, 0.3, 'mean'], [6, 0, 'iter']]) { try { got = readCard(B, inner, mode); break; } catch (e2) { if (e2 === 1) err = 1; } }
    if (!got) throw err;
    const { data } = got;
    const text = new TextDecoder().decode(await zipBytes(data, true));
    importSave(cardExpand(text));
  } catch (e) { say(e === 1 ? C.broken : C.notCard, 5000); }
}
function saveIOSection(box) {
  const T = tx(), sec = document.createElement('div'); sec.className = 'saveIO';
  const h = document.createElement('div'); h.className = 'secT'; h.textContent = T.saveIO; sec.append(h);
  const note = document.createElement('div'); note.className = 'sub'; note.textContent = T.saveIONote; sec.append(note);
  const btn = (label, f) => { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', f); return b; };
    const file = document.createElement('input'); file.type = 'file'; file.accept = '.horihori,application/json,text/plain,image/png,image/jpeg,image/webp'; file.hidden = true;
  file.addEventListener('change', () => { const f = file.files && file.files[0]; if (!f) return; if (f.size > 30e6) { say(T.badSave); return; } if (/^image\//.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name)) cardImport(f); else f.text().then(importSave, () => say(T.badSave)); file.value = ''; });   /* v2.56：セーブカード（画像）も読める */
  const exCard = btn(T.card.ex, () => { cardExport(); });   /* v2.56：書き出す・読み込むのコーナーに分ける */
  const exFileB = btn(T.exFile, () => {
    const d = new Date(), name = `horihori_${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}_${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.horihori`;   /* v2.54：時刻も（同じ日のファイルが同じ名前にならない） */
    const url = URL.createObjectURL(new Blob([exportSave()], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
  const imB = btn(T.card.load, () => file.click());
  const ta = document.createElement('textarea'); ta.className = 'saveText'; ta.rows = 3; ta.placeholder = T.imTextPh; ta.hidden = true;
  const go = btn(T.imGo, () => importSave(ta.value)); go.hidden = true;
  const exTextB = btn(T.exText, async () => {
    const txt = exportSave();
    try { await navigator.clipboard.writeText(txt); say(T.copied); } catch (e) { ta.hidden = false; go.hidden = true; ta.value = txt; ta.select(); say(T.copyNG, 3500); }
  });
  const imTextB = btn(T.imText, () => { ta.hidden = false; go.hidden = false; ta.value = ''; ta.focus(); });
  const corner = (title, note, ...els) => { const c = document.createElement('div'); c.className = 'saveCorner'; const t = document.createElement('div'); t.className = 'cornerT'; t.textContent = title; c.append(t); if (note) { const n = document.createElement('div'); n.className = 'sub'; n.textContent = note; c.append(n); } const r = document.createElement('div'); r.className = 'saveIOrow'; r.append(...els); c.append(r); return c; };
  const undoB = btn(T.undoB, () => undoImport()); undoB.hidden = true; kvDB.get(preKey()).then(b => { undoB.hidden = !(b && typeof b.json === 'string'); });   /* v2.64：読み込む前のゲームがあれば戻せる */
  sec.append(corner(T.card.exT, T.card.exNote, exCard, exFileB, exTextB), corner(T.card.imT, T.card.imNote, imB, imTextB, undoB, file), ta, go);
  box.append(sec);
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { $(b.dataset.close).hidden = true; }));
document.addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('button'); if (!b || !window.SND || !SND.on()) return; if (b.dataset.itab) { SND.se('tab'); return; } sndClickT = performance.now(); }, true);   /* v2.89・v2.90：メニューが開け閉めした時は「しゃっ／しゅん」だけ */
let tSndT = 0;   /* v2.94：右上の♪を押すとスイッチがふわっと出る。切り替えたら閉じる・何もしなければ少しして消える */
const tSndShow = open => { const el = $('tSnd'); if (!el) return; clearTimeout(tSndT); el.classList.toggle('open', open); $('tSndNote').setAttribute('aria-expanded', String(open)); if (open) tSndT = setTimeout(() => tSndShow(false), 3500); };
if ($('tSndNote')) $('tSndNote').addEventListener('click', () => { tSndShow(!$('tSnd').classList.contains('open')); });
if ($('tSndBtn')) $('tSndBtn').addEventListener('click', () => { if (!window.SND) return; SND.pref.asked = 1; SND.set('on', !SND.pref.on); SND.unlock(); sndUI(); clearTimeout(tSndT); tSndT = setTimeout(() => tSndShow(false), 450); });
document.addEventListener('click', e => { const el = $('tSnd'); if (el && el.classList.contains('open') && !el.contains(e.target)) tSndShow(false); });
(function tSndWig() {   // ♪が、たまに（5〜11秒おき）ちょちょちょっと揺れる。スイッチを出している間と、タイトル以外では揺れない
  const n = $('tSndNote'), el = $('tSnd'); if (n && el && !el.hidden && inTitle && !el.classList.contains('open') && !document.hidden) { n.classList.remove('wig'); void n.offsetWidth; n.classList.add('wig'); }
  setTimeout(tSndWig, 5000 + Math.random() * 6000);
})();
$('sndAskYes').addEventListener('click', () => sndPick(true)); $('sndAskNo').addEventListener('click', () => sndPick(false));
let slotAnim = 0;
document.querySelectorAll('#tSlot [data-slot]').forEach(b => b.addEventListener('click', () => {   /* v3.05（試作）：スロットを選ぶと「つづきから・はじめから」の組が横から入る（前の組は反対へはける）。光らせず、動きだけ */
  const from = curSlot(), to = +b.dataset.slot; if (from === to) return;
  const set = [$('tCont'), $('tNew')], dir = to > from ? 1 : -1, me = ++slotAnim;
  const swap = () => { if (me !== slotAnim) return; try { localStorage.setItem(SLOT_KEY, String(to)); } catch (e) { } slotUI(); };
  if (!set[0].animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { swap(); return; }
  try { localStorage.setItem(SLOT_KEY, String(to)); } catch (e) { } $('tSlot').querySelectorAll('button').forEach(x => x.classList.toggle('active', +x.dataset.slot === to));
  const out = set.map(el => el.animate([{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-dir * 48}px)`, opacity: 0 }], { duration: 110, easing: 'ease-in', fill: 'forwards' }));
  out[1].onfinish = () => { if (me !== slotAnim) return; slotUI(); set.forEach((el, i) => { const a = el.animate([{ transform: `translateX(${dir * 48}px)`, opacity: 0 }, { transform: 'translateX(0)', opacity: 1 }], { duration: 160, delay: i * 30, easing: 'ease-out', fill: 'backwards' }); out[i].cancel(); }); };
}));   /* v2.60：セーブ1／2を切り替える（つづきから・はじめからは、選んだ方に） */
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
  lang = b.dataset.lang;
  try { localStorage.setItem('saikutsu.lang', lang); } catch (e) { /* 保存できない環境 */ }
  setupText(); renderPanel('settings'); renderSub(); if (popTarget) buildPop();
}));

// 調整の結果を文章にする（コピーしてチャットに貼る用）
function tuneReport() {
  const lines = [`【ほりほり工場 調整結果 v${VERSION}】`];
  for (const d of TUNE_DEF) lines.push(`${d.ja}: ${TUNE[d.k]}${TUNE[d.k] !== d.def ? `（初期値 ${d.def} から変更）` : ''}`);
  const m = Math.floor(S.time / TUNE.month);
  lines.push(`--- 今のゲーム：${Math.floor(m / 12) + 1}年${m % 12 + 1}月・資金 ${S.money}・作業員 ${S.workers.length}人・深さ ${Math.max(0, S.deepest - SKY)}m・出荷 ${S.stats.ships}回`);
  lines.push('JSON: ' + JSON.stringify(TUNE));
  return lines.join('\n');
}
// 浮いている窓を、見出しをつかんで動かせるようにする（情報・地図）
function makeDraggable(el) {
  const hd = el.querySelector('.handle');
  let drag = null;
  hd.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = el.getBoundingClientRect();
    drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    try { hd.setPointerCapture(e.pointerId); } catch (err) { /* 無視 */ }
  });
  hd.addEventListener('pointermove', e => {
    if (!drag) return;
    el.style.left = clamp(e.clientX - drag.dx, 0, window.innerWidth - 60) + 'px';
    el.style.top = clamp(e.clientY - drag.dy, 0, window.innerHeight - 40) + 'px';
    el.style.right = 'auto'; el.style.transform = 'none';
  });
  const end = () => { drag = null; };
  hd.addEventListener('pointerup', end); hd.addEventListener('pointercancel', end);
}

// ---- 情報パネル（経営状況） ----
let infoTab = 'fin';
function showInfoTab(id) {
  infoTab = id;
  document.querySelectorAll('[data-itab]').forEach(x => x.classList.toggle('active', x.dataset.itab === id));
  $('infoFin').hidden = id !== 'fin'; $('infoHist').hidden = id !== 'hist'; $('infoCatl').hidden = id !== 'cat'; $('infoRank').hidden = id !== 'rank'; $('infoPhoto').hidden = id !== 'photo';
  $('infoCatl').dataset.k = ''; $('infoPhoto').dataset.k = '';
  renderInfo();
}
function openInfo(id) { openCat = null; renderSub(); closePanels(); closePop(); showInfoTab(id); $('info').hidden = false; renderInfo(); updateUI(); }
document.querySelectorAll('[data-itab]').forEach(b => b.addEventListener('click', () => { showInfoTab(b.dataset.itab); updateUI(); }));
// 商品カタログ：今つくれる・売れる物（原料は出る段階、製品は研究した機械）と、説明・今の売値
// 仕分けで選べる資源：今手に入る物だけ（カタログと同じ）。今選んでいる物は残す
const sortChoices = cur => { const ids = catalogIds(); return ITEM_ORDER.filter(k => ids.includes(k) || k === cur || (k === 'bag' && S.unlock.bagger) || (k === 'crate' && S.unlock.boxer)); };
function catalogIds() {
  const have = new Set(['soil']);
  if (S.stage >= 1) have.add('stone');   // v1.04：鉄・金・ダイヤは、掘り出したら（seenIt）出る
  for (let pass = 0; pass < 5; pass++) for (const m of MACHINE_ORDER) if (S.unlock[m]) for (const rc of (MACHINES[m].recipes || [])) if (rc.ins ? Object.keys(rc.ins).every(k2 => have.has(k2)) : have.has(rc.in)) have.add(rc.out);
  if (S.unlock.refinery) have.add('fuel');
  for (const k in S.seenIt || {}) if (ITEMS[k] && k !== 'bag' && k !== 'crate') have.add(k);   // 掘り出したことのある資源（粘土・銅なども）
  for (let pass = 0; pass < 5; pass++) for (const m of MACHINE_ORDER) if (S.unlock[m]) for (const rc of (MACHINES[m].recipes || [])) if (rc.ins ? Object.keys(rc.ins).every(k2 => have.has(k2)) : have.has(rc.in)) have.add(rc.out);
  for (const [k] of RARE) if (S.sold[k] || (S.museum && S.museum[k])) have.add(k);   // 見つけたことのある珍しい物
  return ITEM_ORDER.filter(k => have.has(k));
}
function renderCatalog() {
  const T = tx(), box = $('infoCatl'), ids = catalogIds();
  const sig = lang + ids.join() + ids.map(k => itemVal({ k })).join();
  if (box.dataset.k === sig) return;
  box.dataset.k = sig; box.innerHTML = '';
  const n = document.createElement('div'); n.className = 'sub'; n.textContent = T.catNote; box.append(n);
  for (const k of ids) {
    const pr = document.createElement('b'); pr.className = 'cprice'; pr.textContent = fmt(itemVal({ k }));
    const el = rowEl(T.items[k], itemInfo(k).split('\n').slice(1).filter(x => x !== T.iBag).join('\n'), pr);
    el.querySelector('.spec').style.whiteSpace = 'pre-line';
    const sw = document.createElement('canvas'); sw.width = sw.height = 16; sw.className = 'cicon';
    const g2 = sw.getContext('2d'); g2.imageSmoothingEnabled = false; g2.drawImage(itemSprite(k), 0, 0, 16, 16);
    el.querySelector('.name').prepend(sw);
    box.append(el);
  }
}
function renderHist() {
  const T = tx(), box = $('infoHist');
  if (box.dataset.n === String(S.history.length) && box.dataset.lang === lang) return;   // 変わった時だけ作り直す
  box.dataset.n = S.history.length; box.dataset.lang = lang; box.innerHTML = '';
  if (!S.history.length) { box.textContent = T.histEmpty; return; }
  for (const e of [...S.history].reverse()) {   // 新しい順
    const r = document.createElement('div'); r.className = 'hrow2';
    const a = document.createElement('span'); a.textContent = T.date(Math.floor(e.m / 12) + 1, e.m % 12 + 1);
    const b = document.createElement('span'); b.textContent = e.t;
    r.append(a, b); box.append(r);
  }
}
function renderInfo() {
  if (infoTab === 'photo') { renderPhoto(); return; }   // v3.16 全景
  if (infoTab === 'hist') { renderHist(); return; }
  if (infoTab === 'cat') { renderCatalog(); return; }
  if (infoTab === 'rank') {   // v2.38：売れ筋（よく売れている物を単独に。絵つき。今年の多い順・下に去年）
    const T = tx(), r = revYear(), box = $('infoRank'); box.innerHTML = '';
    const ks = [...new Set([...Object.keys(r.cur), ...Object.keys(r.prev)])].sort((a, b) => ((r.cur[b] || 0) - (r.cur[a] || 0)) || ((r.prev[b] || 0) - (r.prev[a] || 0))).slice(0, 12);
    const hd = document.createElement('div'); hd.className = 'ihead'; hd.textContent = T.rankT; box.append(hd);
    if (!ks.length) { const n = document.createElement('div'); n.className = 'sub'; n.textContent = T.rankNone; box.append(n); return; }
    ks.forEach((k, i) => {
      const row = document.createElement('div'); row.className = 'rrow';
      const no = document.createElement('span'); no.className = 'rno'; no.textContent = i + 1;
      const fk = k.startsWith('f:') ? k.slice(2) : null;   /* v2.57：施設（温泉・発電所・自販機）の売上 */
      const c2 = document.createElement('canvas'); c2.width = c2.height = 32; c2.className = 'thumb'; const g = c2.getContext('2d'); g.imageSmoothingEnabled = false; if (fk) { try { g.drawImage(thumb(fk), 0, 0, 32, 32); } catch (e) { } } else { const it = hcItem(k); try { g.drawImage(itemSprite(it.k, it.of), 0, 0, 32, 32); } catch (e) { } }
      const nm = document.createElement('span'); nm.className = 'rname'; nm.textContent = fk ? (fk === 'vend' ? T.vend : T.fac[fk]) : hcName(k) || k;
      const v = document.createElement('span'); v.className = 'rval'; v.textContent = fmt(Math.round(r.cur[k] || 0)); const sm = document.createElement('small'); sm.textContent = T.prevM(fmt(Math.round(r.prev[k] || 0))); v.append(document.createElement('br'), sm);
      row.append(no, c2, nm, v); box.append(row);
    });
    return;
  }
  const T = tx(), R = T.infoRows, st = S.stats;
  const last = st.months[st.months.length - 1];
  const sts = [...S.st.values()];
  const num = v => typeof v === 'number' ? fmt(v) : v;
  const net = v => ({ v: typeof v === 'number' && v > 0 ? '+' + num(v) : num(v), cls: typeof v === 'number' ? (v > 0 ? 'pos' : v < 0 ? 'neg' : '') : '' });
  const mn = net(st.cur.sale - st.cur.cost), ln = net(last ? last.sale - last.cost : '-');
  // まとまりごと：[見出し, [[名前, 値, 強調?, 色], ...]]
  const groups = [
    [T.infoGrp[0], [
      [R.money, num(S.money), true],
      [R.mSale, num(st.cur.sale)], [R.mCost, num(st.cur.cost)],
      [R.mNet, mn.v, false, mn.cls], [R.lNet, ln.v, false, ln.cls],
      ...(() => {   // 今年（1月から今まで）と去年
        const done = S.month % 12, ms = st.months, thisY = [...ms.slice(Math.max(0, ms.length - done)), st.cur];
        const lastY = ms.length >= done + 12 ? ms.slice(ms.length - done - 12, ms.length - done) : null;
        const sum = (a, f) => a.reduce((v, m) => v + f(m), 0), yS = sum(thisY, m => m.sale), yC = sum(thisY, m => m.cost);
        const lS = lastY && sum(lastY, m => m.sale), lC = lastY && sum(lastY, m => m.cost), yp = net(yS - yC);
        const ly = v => (lastY ? '\n' + T.lastY(fmt(v)) : '');   // 去年は下の行に
        return [[T.yProfit, yp.v + ly(lS - lC), false, yp.cls], [T.ySale, num(yS) + ly(lS)], [T.yCost, num(yC) + ly(lC)]];
      })(),
      [R.loan, S.loan > 0 ? num(S.loan) : '-'],
    ]],
    [T.infoGrp[1], [
      [R.tSale, num(st.saleTotal)], [R.tCost, num(st.costTotal)], [R.ships, st.ships + T.unitT],
    ]],
    [T.infoGrp[2], [
      [R.deepest, T.depthM(Math.max(0, S.deepest - SKY))],
      [R.drills, sts.filter(s => s.type === 'drill').length + T.unitN],
      [R.machines, sts.filter(s => s.type === 'machine').length + T.unitN],
      [R.belts, sts.filter(isBelt).length + T.unitN],
      [R.workers, `${S.workers.length}${T.unitP}（${S.workers.filter(w => w.state === 'work').length}）`],
      [R.yard, S.yard.length + T.unitK],
    ]],
    // v2.38：よく売れている物は「売れ筋」へ移した

  ];
  const box = $('infoData'); box.innerHTML = '';
  const col2 = document.createElement('div'); col2.className = 'icol';   // 右の列：累計と現場
  groups.forEach(([title, rows], gi) => {
    const g = document.createElement('div'); g.className = 'igrp';
    const hd = document.createElement('div'); hd.className = 'ihead'; hd.textContent = title;
    const d = document.createElement('div'); d.className = 'data';
    for (const [a, b, big, cls] of rows) {
      const x = document.createElement('span'); x.textContent = a;
      const y = document.createElement(big ? 'b' : 'span'); if (cls) y.className = cls;
      const [v1, v2] = String(b).split('\n'); y.textContent = v1;
      if (v2) { const sm = document.createElement('small'); sm.className = 'lastY'; sm.textContent = v2; y.append(document.createElement('br'), sm); }   // 去年（カッコは1かたまりで改行しない）
      d.append(x, y);
    }
    g.append(hd, d);
    if (gi === 0) box.append(g, col2); else col2.append(g);
  });
  drawLine($('gMoney'), st.hist.concat([S.money]));
  drawBars($('gMonth'), st.months.concat([st.cur]).slice(-12).map(m => m.sale - m.cost));
}
function graphCtx(c) {
  const dpr = window.devicePixelRatio || 1, w = c.clientWidth || 340, h = c.clientHeight || 90;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  return [g, w, h];
}
function drawLine(c, vals) {
  const [g, w, h] = graphCtx(c);
  if (vals.length < 2) return;
  let lo = Math.min(...vals), hi = Math.max(...vals), pad = 12;   // その間のいちばん下〜上で目盛り（0から取らない）
  if (hi - lo < Math.max(1, Math.abs(hi) * 0.02)) { const m0 = (hi + lo) / 2, d0 = Math.max(1, Math.abs(m0) * 0.02); lo = m0 - d0; hi = m0 + d0; }   // ほぼ平らな時も天井に張り付かない
  const Y = v => h - pad - (v - lo) / (hi - lo) * (h - pad * 2);
  if (lo < 0 && hi > 0) { g.strokeStyle = 'rgba(255,255,255,.15)'; g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(w, Y(0)); g.stroke(); }
  g.strokeStyle = THEME.accent; g.lineWidth = 1.5; g.beginPath();
  vals.forEach((v, i) => { const x = i / (vals.length - 1) * (w - 4) + 2; if (i) g.lineTo(x, Y(v)); else g.moveTo(x, Y(v)); });
  g.stroke();
  g.fillStyle = THEME.graphText; g.font = '10px sans-serif'; g.textBaseline = 'top'; g.fillText(fmt(Math.round(hi)), 4, 1); g.textBaseline = 'bottom'; g.fillText(fmt(Math.round(lo)), 4, h - 1);   // 単位つき（340B など）
}
function drawBars(c, vals) {
  const [g, w, h] = graphCtx(c);
  if (!vals.length) return;
  const m = Math.max(1, ...vals.map(Math.abs)), mid = h / 2, bw = w / 12;
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.moveTo(0, mid); g.lineTo(w, mid); g.stroke();
  vals.forEach((v, i) => {
    const bh = Math.abs(v) / m * (mid - 6);
    g.fillStyle = v >= 0 ? THEME.good : THEME.bad;
    g.fillRect(i * bw + 3, v >= 0 ? mid - bh : mid, bw - 6, bh);
  });
  g.fillStyle = THEME.graphText; g.font = '10px sans-serif'; g.textBaseline = 'top'; g.fillText('+' + fmt(Math.round(m)), 4, 2); g.textBaseline = 'bottom'; g.fillText('-' + fmt(Math.round(m)), 4, h - 2);
}
$('infoBtn').addEventListener('click', () => { const el = $('info'); el.hidden = !el.hidden; if (!el.hidden) renderInfo(); });
makeDraggable($('info'));

// ---- 全体の縮小地図（タップした所へ画面が移る） ----
const MAP_W = 112;
function mapRows() { return Math.max(S.deepest + 4, SKY + 12); }
function mapScale() { return Math.min(MAP_W / COLS, 300 / mapRows()); }
function renderMap(c = $('mapCv')) {
  const rows = mapRows(), s = mapScale(c);
  const w = Math.round(COLS * s), h = Math.round(rows * s), dpr = window.devicePixelRatio || 1;
  if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; c.style.width = w + 'px'; c.style.height = h + 'px'; }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#7fb8e6'; g.fillRect(0, 0, w, SKY * s);
  g.fillStyle = '#2a2018'; g.fillRect(0, SKY * s, w, h - SKY * s);
  for (let r = SKY; r < rows; r++) {
    const a = row(r);
    for (let cc = 0; cc < COLS; cc++) {
      const b = a[cc]; if (!b) continue;
      g.fillStyle = groundColor(b, r); g.fillRect(cc * s, r * s, Math.ceil(s), Math.ceil(s));
    }
  }
  for (const [k, st] of S.st) {
    g.fillStyle = st.type === 'drill' ? '#ff5a4a' : st.type === 'machine' ? '#b9a8ff' : st.type === 'sort' || st.type === 'sort2' ? '#6fa3b5' : '#9a9ea6';
    g.fillRect(cOf(k) * s, rOf(k) * s, Math.ceil(s), Math.ceil(s));
  }
  g.fillStyle = THEME.office.wall; g.fillRect(OFFICE_C * s, YARD_R * s, 2 * s, s);           // 事務所
  if (S.lab.built) { g.fillStyle = THEME.lab.wall; g.fillRect(S.lab.c * s, YARD_R * s, s, s); }
  g.fillStyle = '#3a6ea5'; g.fillRect(BED * s, YARD_R * s, s, s);                    // トラック・ヤード
  g.fillStyle = 'rgba(0,0,0,.45)'; for (let cc = 0; cc < COLS; cc++) if (!owned(cc)) g.fillRect(cc * s, SKY * s, s, h - SKY * s);   // よその土地
  g.fillStyle = '#f2c230'; for (const f of S.forks) g.fillRect(f.x * s - 1.5, (YARD_R + 0.6) * s, 3, 3);   // フォークリフト
  g.fillStyle = '#ffb03a';
  for (const w2 of S.workers) if (w2.state !== 'idle' && w2.state !== 'rest') g.fillRect(w2.x * s - 1, w2.y * s - 1, 2, 2);
  // 今見ている範囲
  const vx = Math.max(0, cam.x - offX / cp), vw = Math.min(COLS, cw / cp);
  g.strokeStyle = THEME.mapView; g.lineWidth = 1.5;
  g.strokeRect(vx * s + 0.5, cam.y * s + 0.5, vw * s - 1, (ch / cp) * s - 1);
}
function mapJump(e, c = $('mapCv')) {
  const r = c.getBoundingClientRect(), s = mapScale(c);
  const wc = (e.clientX - r.left) / s, wr = (e.clientY - r.top) / s;
  metrics();
  cam.x = wc - cw / cp / 2; cam.y = wr - ch / cp / 2;
  metrics();
}
for (const c of [$('mapCv')]) {
  let on = false;
  c.addEventListener('pointerdown', e => { on = true; try { c.setPointerCapture(e.pointerId); } catch (err) { /* 無視 */ } mapJump(e, c); });
  c.addEventListener('pointermove', e => { if (on) mapJump(e, c); });
  c.addEventListener('pointerup', () => { on = false; });
  c.addEventListener('pointercancel', () => { on = false; });
}
for (const id of ['date', 'monthBar']) $(id).addEventListener('click', () => { if (!S || inTitle) return; const m = Math.floor(S.time / TUNE.month), d = Math.floor((S.time % TUNE.month) / TUNE.month * 30) + 1; say(tx().dayNow(Math.floor(m / 12) + 1, m % 12 + 1, d), 2500); });   /* v2.54：今日は何日か（1か月30日） */
$('homeBtn').addEventListener('click', () => { followObj = null; followWait = null; jumpTo({ c: OFFICE_C, r: YARD_R }); });   /* v2.54：地上に戻る */
$('mapBtn').addEventListener('click', () => { const el = $('mapPanel'); el.hidden = !el.hidden; if (!el.hidden) renderMap(); updateUI(); });
makeDraggable($('mapPanel'));
makeDraggable($('sndPanel'));   // v2.91：音の窓も動かせる

// 確認画面（ブラウザ標準の確認窓は環境によって出ないので、自前で出す）
let confirmYes = null;
let confirmNoF = null;
function askConfirm(msg, onYes, onNo) { $('confirmMsg').textContent = msg; confirmYes = onYes; confirmNoF = onNo || null; $('confirm').hidden = false; }
$('confirmNo').addEventListener('click', () => { $('confirm').hidden = true; confirmYes = null; const g = confirmNoF; confirmNoF = null; if (g) g(); });
$('confirmYes').addEventListener('click', () => { $('confirm').hidden = true; const f = confirmYes; confirmYes = null; confirmNoF = null; if (f) f(); });
$('pipeModeBtn').addEventListener('click', () => { closePop(); setTool(tool === 'pipeRm' ? pipeLastTool : 'pipeRm'); updateUI(); });   /* v2.84 */
$('pipeAllBtn').addEventListener('click', () => { const { n, back } = pipeAllCount(); if (n) askConfirm(tx().pipeAllAsk(n, back), removeAllPipes); });   /* v2.83 */

// ---- 描画 ----
// 画面の色（デザイン）。ここを変えるだけで見た目が変わる。ゲームの仕組みとは分けてある
const THEME = {
  // 明るいグレーが基本。色を付けるのは「資源（中身）・ドリル・お金・選択」だけに絞る
  bg: '#e6e6e3', skyTop: '#6fa9d6', skyLow: '#b9d7ec',   // 空は青（原色より少しだけ彩度を落とす）
  dug: '#8fa8ba', grass: '#5f8a44', paved: '#8d8f93',     // 穴＝空より少し暗い水色
  grassMid: '#7aa35a', grassDark: '#5f8a44', grassLight: '#a3c47e',   // 地表の草（ドット絵）
  soil: [[200, 186, 164], [142, 128, 108]], stone: [[152, 158, 170], [98, 103, 114]], rock: '#5b5a60', rockLine: 'rgba(255,255,255,.3)',
  gauge: '#2b2b2e', gaugeBg: 'rgba(255,255,255,.55)', depth: 'rgba(0,0,0,.45)',
  conv: { rail: '#3d3e43', railHi: '#a2a4aa', belt: '#5c5e63', slat: '#8a8c92' },
  pipe: { line: '#3d3e43', body: '#a9aeb5', joint: '#c9ced4', oil: '#3a2a1a', hot: '#6fc3e6' },   // パイプライン・液体   // コンベアのドット絵：外の枠・枠の光・ベルト・流れる板
  sortLine: '#e0782f', arrow: 'rgba(255,255,255,.7)',
  machBg: '#d6d6d3', machLine: '#6d6d70', machText: '#2b2b2e', machOut: '#2b2b2e', machProg: '#e0782f',
  drill: '#e0782f', drillStuck: '#9a9a9a', bit: '#4a4a4d',
  level: '#e0782f', levelLine: 'rgba(0,0,0,.35)', zBg: 'rgba(0,0,0,.6)', zText: '#ffffff',
  labLit: '#ffd76a', labIdle: '#e8d9a6',
  office: { wall: '#f6f6f4', wall2: '#dcdcd9', roof: '#4a4a4d', win: '#9aa3a8', door: '#4a4a4d', text: '#2b2b2e' },
  lab: { wall: '#f6f6f4', roof: '#4a4a4d', win: '#9aa3a8', line: '#8d8f93' },
  labOn: '#e0782f', labOff: '#9a9a9a',
  truck: { body: '#55565b', cab: '#f6f6f4', win: '#9aa3a8', load: '#b9b3a6', tire: '#2b2b2e' },
  fork: { body: '#e0a43a', mast: '#4a4a4d', frame: '#2b2b2e', tire: '#2b2b2e' },
  worker: { head: [224, 120, 47], body: '#3a3a3d' },
  sel: '#2b2b2e', hover: 'rgba(0,0,0,.6)', hatch: 'rgba(0,0,0,.38)', hatchHi: 'rgba(255,255,255,.35)', hatchFill: 'rgba(0,0,0,.06)',
  sale: '#2f7d4a', cost: '#c0392b', popLine: 'rgba(255,255,255,.9)',
  okFill: 'rgba(120, 205, 255, .42)', okLine: 'rgba(255, 255, 255, .75)',   // 置ける所（洞窟の茶色の上でも見える水色＋白い点線）
  otherLand: 'rgba(28, 24, 20, .42)', fence: '#6b5a48',
  bridge: { deck: '#8a6a48', dark: '#4e3c2a', truss: 'rgba(78, 60, 42, .85)', rail: '#5e4a36' },   // 穴の上の橋                         // よその土地（暗く）・境目の柵
  accent: '#e0782f', graphText: '#77767a', good: '#4f8a5b', bad: '#c0392b', mapView: '#2b2b2e',
};
// 穴（洞窟）の色：浅い所は明るめの茶、深いほど暗く
// 掘った穴の飾り：鉱脈の所は資源の色がうっすら・上と左右が地面なら影（くぼんで見える）・元は岩盤だった段は上下に境界線
function holeDeco(c, r, a, x, y) {
  const vn = veinAt(c, r);
  if (vn) { ctx.globalAlpha = 0.14 + 0.2 * vn[1]; ctx.fillStyle = ITEMS[vn[0]].c[0]; ctx.fillRect(x, y, cp, cp); ctx.globalAlpha = 1; }
  const up = r - 1 >= SKY && !!blk(c, r - 1), lf = c > 0 && !!a[c - 1], rt = c < COLS - 1 && !!a[c + 1], rk = !!layerAt(r - SKY);
  if (!up && !lf && !rt && !rk) return;
  const vr = (c * 7 + r * 3) % 3;   // ギザギザの形は3通り（となりと同じにならない）
  ctx.drawImage(cachedCell(`sh${+up}${+lf}${+rt}${+rk}${vr}`, () => {
    const k = cp, u = k / 16, rnd = seeded(900 + vr * 17);   // v0.97：影は太く・ふちはドット絵のギザギザ（16分割）
    if (up) for (let i = 0; i < 16; i++) { const d = 3 + Math.floor(rnd() * 3); ctx.fillStyle = 'rgba(0,0,0,.36)'; ctx.fillRect(i * u, 0, u + 0.5, d * u); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(i * u, d * u, u + 0.5, (1 + Math.floor(rnd() * 2)) * u); }
    if (lf) for (let i = 0; i < 16; i++) { const d = 2 + Math.floor(rnd() * 2); ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.fillRect(0, i * u, d * u, u + 0.5); }
    if (rt) for (let i = 0; i < 16; i++) { const d = 1 + Math.floor(rnd() * 2); ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fillRect(k - d * u, i * u, d * u, u + 0.5); }
    if (rk) { ctx.fillStyle = 'rgba(40,42,48,.75)'; ctx.fillRect(0, 0, k, Math.max(1.5, k * 0.04)); ctx.fillRect(0, k - Math.max(1.5, k * 0.04), k, Math.max(1.5, k * 0.04)); }
  }), x, y, cp, cp);
}
// 鉱脈の粒（16×16）：強さ1〜4で粒の数が変わる。資源の色・ふちの色の2色
function veinSpeck(k, lv, v) {
  return texOf('vs' + k + lv + ':' + v, g => {
    const rnd = seeded(500 + v * 31 + lv * 7), [c1, c2] = k === 'gray' ? ['#8c8a86', '#5a5854'] : ITEMS[k].c;
    for (let i = 0; i < 2 + lv * 3; i++) {
      const x = 1 + Math.floor(rnd() * 13), y = 1 + Math.floor(rnd() * 13);
      g.fillStyle = c2; g.fillRect(x - 1, y, 1, 2); g.fillRect(x, y + 1, 2, 1); g.fillStyle = c1; g.fillRect(x, y, 2, 1);
      if (k !== 'gray') { g.fillStyle = '#ffffff'; g.fillRect(x + 1, y, 1, 1); }   // 光る点（動かない）
    }
  });
}
function caveColor(r) {
  const t = clamp((r - SKY) / 60, 0, 1), a = [122, 94, 72], z = [58, 45, 38];
  return `rgb(${a.map((v, i) => Math.round(v + (z[i] - v) * t)).join(',')})`;
}
// 地面のマスのすき間の色：その深さの土より少し暗い
function seamColor(r) {
  const t = clamp((r - SKY) / 40, 0, 1), [a, z] = THEME.soil;
  return `rgb(${a.map((v, i) => Math.round((v + (z[i] - v) * t) * 0.9)).join(',')})`;
}
// そのマスを掘った割合（0〜1）
const digProg = g => clamp((g.yieldN - g.left + g.p / g.h) / g.yieldN, 0, 1);
// ドリルの絵のずれ：掘っているマスへ、掘った割合だけめり込む（データ上の位置は同じ）
function drillShift(k, s) {
  const [dx, dy] = DIRS[s.dir], tc = cOf(k) + dx, tr = rOf(k) + dy, g = inB(tc, tr) && tr >= SKY ? blk(tc, tr) : null;
  const p = g ? digProg(g) * 0.6 : 0;
  return [dx * p, dy * p];
}
function groundColor(b, r) {
  if (b.mat === 'rock') return THEME.rock;
  const t = clamp((r - SKY) / 40, 0, 1);
  const [a, z] = b.mat === 'stone' ? THEME.stone : THEME.soil;
  return `rgb(${a.map((v, i) => Math.round(v + (z[i] - v) * t)).join(',')})`;
}

// 地面の1マス（掘った穴・掘っている途中・土や岩・草・ゲージ）。ctx と cp で描く
function drawCell(c, r, a, digging, digSet) {
  const cell = cp;
      const b = a[c];
      const x = c * cell, y = r * cell;
      const v = (c * 7 + r * 13) % 4;   // 模様の種類（隣と同じにならないよう散らす）
      ctx.imageSmoothingEnabled = false;
      if (!b) { ctx.fillStyle = caveColor(r); ctx.fillRect(x, y, cell, cell); ctx.drawImage(caveTex(v), x, y, cell, cell); holeDeco(c, r, a, x, y); return; }   // 掘った穴：洞窟の壁
      const dg = digging.get(key(c, r));
      if (dg) {   // 掘られている途中：掘った側から削れて、奥の洞窟が見える
        ctx.fillStyle = caveColor(r); ctx.fillRect(x, y, cell, cell); ctx.drawImage(caveTex(v), x, y, cell, cell);
        const p = dg[1], cut = { down: [0, p, 1, 1 - p], up: [0, 0, 1, 1 - p], right: [p, 0, 1 - p, 1], left: [0, 0, 1 - p, 1] }[dg[0]];
        ctx.save(); ctx.beginPath(); ctx.rect(x + cut[0] * cell, y + cut[1] * cell, cut[2] * cell, cut[3] * cell); ctx.clip();
      }
      if (b.mat === 'rock') ctx.drawImage(rockTex(v), x + 1, y + 1, cell - 2, cell - 2);
      else {
        ctx.fillStyle = groundColor(b, r); ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        ctx.drawImage(groundTex(b.mat, v), x + 1, y + 1, cell - 2, cell - 2);
        const vn0 = S.veins && S.veins.length ? veinAt(c, r) : null;
        if (vn0 && (vn0[2].found || sk('vein'))) ctx.drawImage(veinSpeck(vn0[2].found ? vn0[0] : 'gray', Math.min(4, Math.ceil(vn0[1] * 4)), v), x + 1, y + 1, cell - 2, cell - 2);   // 鉱脈：掘り始めたら資源の色・「鉱脈探知」の後は灰色で存在だけ
      }
      if (dg) ctx.restore();
      if (r === SKY && c !== YARD_C) ctx.drawImage(grassTex(v), x, y, cell, cell);   // 地表の1段目は草（ヤードの所は舗装）
      if (S.oilMarks && S.oilMarks[key(c, r)]) { ctx.fillStyle = '#1e1a16'; ctx.beginPath(); ctx.arc(x + cell * 0.5, y + cell * 0.58, cell * 0.13, 0, Math.PI * 2); ctx.moveTo(x + cell * 0.38, y + cell * 0.54); ctx.lineTo(x + cell * 0.5, y + cell * 0.3); ctx.lineTo(x + cell * 0.62, y + cell * 0.54); ctx.fill(); }   // 油田探索の印
      if (S.reveal && b.pocket) { ctx.fillStyle = THEME.pipe[b.pocket]; ctx.fillRect(x + cell * 0.2, y + cell * 0.2, cell * 0.6, cell * 0.6); }
      if (S.reveal && b.ore) { ctx.fillStyle = ITEMS[b.ore].c[0]; ctx.fillRect(x + cell * 0.4, y + cell * 0.4, cell * 0.2, cell * 0.2); } // 管理：中身を見る
      if (b.left < b.yieldN || b.p > 0) {
        ctx.fillStyle = THEME.gaugeBg; ctx.fillRect(x + 3, y + cell - 6, cell - 6, 3);
        ctx.fillStyle = THEME.gauge; ctx.fillRect(x + 3, y + cell - 6, (cell - 6) * (b.left - b.p / b.h) / b.yieldN, 3);
      }
      if (digSet && digSet.has(key(c, r)) && !(b.mat === 'rock' && false)) { ctx.fillStyle = THEME.okFill; ctx.fillRect(x, y, cell, cell); }   // 掘れる所だけ薄い青
}
// 重い時用：掘っていない地面を、見えている所より少し広く1枚の絵に描いておき、そのまま貼る。
// 掘ったり、掘っているマスが変わったりした時だけ描き直す。掘っている途中のマスは毎回その場で描く
let terr = null;
function terrainCached(c0, c1, g0, r1, digging, digSet) {
  const cell = cp, dg = [...digging.keys()].join(',');
  const sig = [cell, S.digVer, digSet ? 1 : 0, sk('vein'), S.reveal ? 1 : 0, Object.keys(S.oilMarks || {}).length, (S.veins || []).filter(v => v.found).length, dg].join('|');
  if (!terr || terr.sig !== sig || c0 < terr.c0 || c1 > terr.c1 || g0 < terr.r0 || r1 > terr.r1) {
    let rr1 = r1; for (const k of S.rows.keys()) if (k > rr1 && k <= r1 + 8) rr1 = k;   // 下は、もう作ってある行まで（新しい行は作らない）
    const rr0 = Math.max(SKY, g0 - 8), cc0 = 0, cc1 = COLS - 1;
    const w0 = (cc1 - cc0 + 1) * cell, h0 = (rr1 - rr0 + 1) * cell;
    const sc = Math.min(viewDpr(), Math.sqrt(6e6 / Math.max(1, w0 * h0)));   // 大きすぎる時は、解像度を下げる（メモリを食べすぎない）
    if (sc < 0.5) return false;
    const cv = terr && terr.cv || document.createElement('canvas');
    cv.width = Math.ceil(w0 * sc); cv.height = Math.ceil(h0 * sc);
    const g = cv.getContext('2d'); g.setTransform(sc, 0, 0, sc, -cc0 * cell * sc, -rr0 * cell * sc); g.imageSmoothingEnabled = false;
    const keep = ctx; ctx = g;
    try {
      for (let r = rr0; r <= rr1; r++) { ctx.fillStyle = seamColor(r); ctx.fillRect(0, r * cell, COLS * cell, cell + 1); }
      for (let r = rr0; r <= rr1; r++) { const a = row(r); for (let c = cc0; c <= cc1; c++) if (!digging.has(key(c, r))) drawCell(c, r, a, digging, digSet); }
    } finally { ctx = keep; }
    terr = { cv, sig, c0: cc0, c1: cc1, r0: rr0, r1: rr1, w0, h0 };
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(terr.cv, terr.c0 * cell, terr.r0 * cell, terr.w0, terr.h0);
  for (const k of digging.keys()) { const c = cOf(k), r = rOf(k); if (c >= c0 && c <= c1 && r >= g0 && r <= r1) drawCell(c, r, row(r), digging, digSet); }   // 掘っている途中のマスだけ、その場で
  return true;
}
// ---- v3.16 全景写真（キノメノ意見「工場の全景を画像にする。資源、人は書かず景色だけ。白枠あり。枠外にほりほり工場（Dig Factory Tycoon）とurl」） ----
let photoMode = false;   // 写真を描いている間だけ true（資源・人・目印・吹き出しを描かない）
function photoFork() {   // フォークリフトは会社の機材なので写す。事務所の横に1台だけ（止まっている・空・運転手なし）
  const f0 = S.forks[0] || S.bossFork; if (!f0) return;
  const busy = c => c === YARD_C || (S.lab.built && S.lab.c === c) || S.fac.some(f => f.c === c) || c < S.landL || c > S.landR;
  const x = !busy(OFFICE_C + 2) ? OFFICE_C + 2.45 : !busy(OFFICE_C - 1) ? OFFICE_C - 0.55 : OFFICE_C + 2.45;
  drawFork({ ...f0, x, load: [], moving: false, op: null, face: x > OFFICE_C ? -1 : 1 });
}
function photoRows() {   // 写す段：空（いちばん高い建物の上まで）〜 いちばん深い物の1段下まで
  const fl = offFloors(S.office.lv), deco = sk('build') && S.opts.rocketDeco !== false ? 0.93 : 0;
  let top = Math.min(SKY - 2, YARD_R + 1 - 0.72 * fl - 0.2 - deco - 0.7);
  if (S.lab.built) top = Math.min(top, YARD_R + 1 - 0.95 - 0.42 * (labRooms() - 1) - 0.7);
  let bot = Math.max(SKY + 3, S.deepest + 1);
  for (const k of S.st.keys()) bot = Math.max(bot, rOf(k) + 1);
  for (const k in S.elev) bot = Math.max(bot, rOf(+k) + 1);
  let maxR = SKY + 3; for (const k of S.rows.keys()) maxR = Math.max(maxR, k);
  return [Math.floor(top), Math.min(bot, maxR)];   // まだ作っていない地面の段は作らない（セーブを変えない）
}
function makePhoto(kind) {   // all＝全部（深い工場はマスを小さく）・sns＝SNS向け（9:16 まで。はみ出す分は下を切る）・sq＝正方形（v3.17・インスタ向け。はみ出す分は下を切る）
  const full = kind === 'all', sq = kind === 'sq';
  const T = tx(), [top, bot] = photoRows(), W = 1080, M = 40, CAP = 120, maxH = full ? 6000 : sq ? 1080 : 1920;
  let cell = Math.floor((W - 2 * M) / COLS), rows = bot - top + 1, cut = 0;
  if (rows * cell > maxH - M - CAP) { if (full) cell = Math.max(8, Math.floor((maxH - M - CAP) / rows)); else { const fit = Math.floor((maxH - M - CAP - 40) / cell); cut = rows - fit; rows = fit; } }
  const sw = COLS * cell, sh = rows * cell, sc = document.createElement('canvas'); sc.width = sw; sc.height = sh;
  const keep = { ctx, cw, ch, cp, offX, x: cam.x, y: cam.y, low: fpsCtl.lowRes, lite: fpsCtl.lite, bub: bubbles };
  try { ctx = sc.getContext('2d'); cw = sw; ch = sh; cp = cell; offX = 0; cam.x = 0; cam.y = top; fpsCtl.lowRes = true; fpsCtl.lite = 0; bubbles = []; photoMode = true; draw(); }
  finally { photoMode = false; ({ ctx, cw, ch, cp, offX } = keep); cam.x = keep.x; cam.y = keep.y; fpsCtl.lowRes = keep.low; fpsCtl.lite = keep.lite; bubbles = keep.bub; }
  const H0 = M + sh + (cut ? 40 : 0) + CAP, H = sq ? 1080 : H0, top0 = M + (sq ? Math.max(0, Math.floor((H - H0) / 2)) : 0), out = document.createElement('canvas'); out.width = W; out.height = H;
  const g = out.getContext('2d'), sx = Math.round((W - sw) / 2), F = '"Hiragino Sans","Yu Gothic UI","Meiryo",system-ui,sans-serif';
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.imageSmoothingEnabled = false; g.drawImage(sc, sx, top0);
  g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 1; g.strokeRect(sx - 0.5, top0 - 0.5, sw + 1, sh + 1);   // 景色のふち（白い枠との境目）
  let y = top0 + sh;
  if (cut) { g.fillStyle = '#8a8f98'; g.font = `500 22px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(T.photoCut(T.depthM(bot - SKY)), W / 2, y + 22); y += 40; }
  g.fillStyle = '#2b2b2e'; g.font = `700 34px ${F}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('ほりほり工場（Dig Factory Tycoon）', M, y + CAP / 2);
  g.fillStyle = '#6b707a'; g.font = `500 24px ${F}`; g.textAlign = 'right'; g.fillText('horihori.kinomeno.com', W - M, y + CAP / 2 + 2);
  return { canvas: out, w: W, h: H, cut };
}
const photoKind = () => { const o = S.opts || {}; return o.photoKind || (o.photoFull ? 'all' : 'sns'); };   // v3.17：前の「全部」の選択はそのまま
let photoNow = null;   // いま見せている写真 { url, blob, full }
function renderPhoto() {   // 情報 → 全景：開いた時に撮る（何度も作り直さない）
  const T = tx(), box = $('infoPhoto'); if (box.dataset.k === 'on') return; box.dataset.k = 'on'; box.innerHTML = '';
  S.opts = S.opts || {};
  const lead = document.createElement('div'); lead.className = 'sub'; lead.textContent = T.photoLead;
  const bar = document.createElement('div'); bar.className = 'ptabs';
  const wrap = document.createElement('div'); wrap.className = 'pwrap'; const img = new Image(); img.alt = T.photoTab; wrap.append(img);
  const st = document.createElement('div'); st.className = 'sub';
  const btns = document.createElement('div'); btns.className = 'pbtns';
  const save = document.createElement('button'); save.textContent = T.photoSave; save.className = 'pbtn main';
  const share = document.createElement('button'); share.textContent = T.photoShare; share.className = 'pbtn';
  const again = document.createElement('button'); again.textContent = T.photoRe; again.className = 'pbtn';
  const name = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `horihori_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}.png`; };
  const gen = () => {
    save.disabled = share.disabled = true; st.textContent = T.photoMaking;
    if (launchT) { st.textContent = T.photoNg; return; }
    setTimeout(() => {
      try {
        const kind = photoKind(), full = kind === 'all', r = makePhoto(kind);
        r.canvas.toBlob(b => {
          if (!b) { st.textContent = T.photoNg; return; }
          if (photoNow) URL.revokeObjectURL(photoNow.url);
          photoNow = { url: URL.createObjectURL(b), blob: b, full }; img.src = photoNow.url;
          st.textContent = `${r.w}×${r.h}`; save.disabled = false; share.disabled = false;
        }, 'image/png');
      } catch (e) { console.warn(e); st.textContent = T.photoNg; }
    }, 30);
  };
  for (const [k, lb] of [['sns', T.photoSns], ['sq', T.photoSq], ['all', T.photoAll]]) { const b = document.createElement('button'); b.textContent = lb; b.className = photoKind() === k ? 'on' : ''; b.addEventListener('click', () => { if (photoKind() === k) return; S.opts.photoKind = k; delete S.opts.photoFull; [...bar.children].forEach(x => x.classList.toggle('on', x === b)); gen(); }); bar.append(b); }
  save.addEventListener('click', () => { if (!photoNow) return; const a = document.createElement('a'); a.href = photoNow.url; a.download = name(); document.body.append(a); a.click(); a.remove(); });
  share.addEventListener('click', async () => { if (!photoNow) return; try { const f = new File([photoNow.blob], name(), { type: 'image/png' }); await navigator.share({ files: [f] }); } catch (e) { } });
  share.hidden = !(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'a.png', { type: 'image/png' })] }));   // 共有できる端末（スマホ）だけ
  again.addEventListener('click', gen);
  btns.append(save, share, again);
  box.append(lead, bar, btns, st, wrap);   /* v3.17：保存ボタンを画像の上に（キノメノ「見つけづらい」。前は長い画像の下） */
  gen();
}
function draw() {
  const dpr = viewDpr();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = THEME.bg; ctx.fillRect(0, 0, cw, ch);
  const cell = cp;
  const r0 = Math.floor(cam.y) - 1, r1 = Math.ceil(cam.y + ch / cp) + 1;
  const c0 = Math.max(0, Math.floor(cam.x - offX / cp) - 1), c1 = Math.min(COLS - 1, Math.ceil(cam.x + (cw - offX) / cp) + 1);   // 見えている列（左右の画面外は描かない）
  const out = (c, r) => r < r0 || r > r1 || c < c0 || c > c1;
  const stKey = new Map(); for (const [k, v] of S.st) stKey.set(v, k);   // 持ち場 → マス（作業員ごとに探さない）
  ctx.save();
  const le = launchT ? (performance.now() - launchT) / 1000 : 0, sh = launchT ? launchShake(le) * Math.max(1.5, cp * 0.05) : 0;   // 発進の どどど
  if (launchT && le > 2) { const lift = launchPose(le).lift, ty = YARD_R + 1 - lift - ch / cp / 2; cam.y = Math.min(cam.y, ty); }   // v3.19：上の端で止めない（地面が画面の下へ消えるまで）   // 26：ロケットを画面の真ん中に追いかけ、上の端で見送る
  ctx.translate(offX - cam.x * cp + Math.sin(le * 97) * sh, -cam.y * cp + Math.cos(le * 83) * sh * 0.7);
  const W = COLS * cell;
  const sky = ctx.createLinearGradient(0, (SKY - 6) * cell, 0, SKY * cell);   // 空（落ち着いたグラデーション）
  sky.addColorStop(0, THEME.skyTop); sky.addColorStop(1, THEME.skyLow);
  ctx.fillStyle = sky; if (launchT) ctx.fillRect(-cw * 2, (r0 - 2) * cell, W + cw * 4, (SKY - r0 + 2) * cell); else ctx.fillRect(0, (r0 - 2) * cell, W, (SKY - r0 + 2) * cell);   // v3.19：発射の間は、左右の外も空
  const g0 = Math.max(SKY, r0);
  // ドリルが掘っているマス：key → [向き, 掘った割合]
  const digging = new Map();
  for (const [k, s2] of S.st) {
    if (s2.type !== 'drill') continue;
    const [dx, dy] = DIRS[s2.dir], tc = cOf(k) + dx, tr = rOf(k) + dy, g = inB(tc, tr) && tr >= SKY ? blk(tc, tr) : null;
    if (g) digging.set(key(tc, tr), [s2.dir, digProg(g)]);
  }

  const digSet = tool === 'dig' ? diggable() : null;
  if (!(fpsCtl.lite >= 1 && terrainCached(c0, c1, g0, r1, digging, digSet))) {   // 重い時は、掘っていない地面を1枚の絵として覚えて使う
    for (let r = g0; r <= r1; r++) { ctx.fillStyle = seamColor(r); ctx.fillRect(0, r * cell, W, cell + 1); }   // 地面の下地：マスのすき間は土より少し暗い色（目立たない線）
    for (let r = g0; r <= r1; r++) { const a = row(r); for (let c = c0; c <= c1; c++) drawCell(c, r, a, digging, digSet); }
  }
  if (!photoMode) for (let r = g0; r <= r1; r++) drawRockLabel(r, row(r));
  ctx.fillStyle = THEME.grass; ctx.fillRect(0, SKY * cell - 1, W, 1);
  ctx.fillStyle = THEME.depth; ctx.font = `${Math.max(9, Math.round(cell * 0.3))}px sans-serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  for (let r = g0; r <= r1; r++) if (!photoMode && r > SKY && (r - SKY) % 5 === 0) ctx.fillText(tx().depthM(r - SKY), S.landL * cell + 2, r * cell + 2);

  for (const k0 in S.lids) {   // 湧き口のふた（鉄板）。上に物があれば、その下に見える
    const c = cOf(+k0), r = rOf(+k0); if (out(c, r)) continue;
    const x = c * cell, y = r * cell, m = cell * 0.08;
    ctx.fillStyle = '#5d626b'; ctx.fillRect(x + m, y + m, cell - 2 * m, cell - 2 * m);
    ctx.fillStyle = '#7c828c'; ctx.fillRect(x + m, y + m, cell - 2 * m, cell * 0.06);
    ctx.fillStyle = '#3a3d44'; for (const [bx2, by2] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) ctx.fillRect(x + cell * bx2 - 1.5, y + cell * by2 - 1.5, 3, 3);
  }
  for (const [k, s] of S.st) {
    const c = cOf(k), r = rOf(k);
    if (out(c, r)) continue;
    const x = c * cell, y = r * cell;
    if (s.type === 'drill') {   /* v2.58：コンベア自動設置の時は、ドリルの下に「次に敷くコンベア」を薄く（曲がる所は曲げて。キノメノ7） */
      if (S.opts.autoConv && r >= SKY && !s.off) { const o = OPP[s.came || s.dir], g0 = { type: 'conv', dir: o, lv: 0, cs: s.dir === CCW[o] ? 'left' : s.dir === CW[o] ? 'right' : null };   /* 物は前（ドリルの進む側）から入る */ ctx.save(); ctx.globalAlpha = 0.4; try { drawBeltCell(x, y, g0, valOf(g0) * TUNE.belt, false, c, r); } catch (e) { } ctx.restore(); }
      continue;
    }
    if (s.type === 'machine') { drawMachine(x, y, s); drawLevel(x, y, s.lv); drawSupDot(x, y, r, s); continue; }
    if (s.type === 'well') { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(sprite(s.kind === 'oil' ? 'oilwell' : 'spring'), x, y, cell, cell); ctx.restore(); continue; }
    drawBeltCell(x, y, s, valOf(s) * TUNE.belt * beltSlow(s, k), false, c, r);
    if (s.gateT !== undefined && S.time - s.gateT < 0.4 && S.time >= s.gateT) drawGate(x, y, s.gateD);   /* v2.57：遮断機（出たり消えたりは許す。白と黒の目立たない縞） */   // あふれて遅いコンベアは、縞々もゆっくり
    drawBeltLv(x, y, s);
  }

  drawDecos(out);   // v1.79：飾りの層
  if (photoMode || effLayer() !== 2) drawPipes(out, effLayer() === 1 && !photoMode ? 0.22 : undefined);   /* v2.82：施設へ入る＝も、ここ（橋・施設の奥）で描く。手前に出るのはパイプレイヤーの時だけ */   // v1.72：パイプの層（v2.80：辺の上。機械レイヤーの時は薄く）
  for (const k0 in S.lids) {   /* v2.57：ふたの上に物を置いた時も分かるように、右下に小さな鉄板の札（中が石油なら黒、お湯なら橙の点）。キノメノ77 */
    if (!S.st.has(+k0)) continue; const c = cOf(+k0), r = rOf(+k0); if (out(c, r)) continue;
    const L = S.lids[k0], z = Math.max(5, cell * 0.28), x = (c + 1) * cell - z - 1, y = (r + 1) * cell - z - 1;
    ctx.fillStyle = '#3a3d44'; ctx.fillRect(x - 1, y - 1, z + 2, z + 2);
    ctx.fillStyle = '#5d626b'; ctx.fillRect(x, y, z, z); ctx.fillStyle = '#7c828c'; ctx.fillRect(x, y, z, Math.max(1, z * 0.2));
    ctx.fillStyle = L && L.kind === 'oil' ? '#15171b' : '#e8823a'; const d = Math.max(2, z * 0.4); ctx.fillRect(x + (z - d) / 2, y + (z - d) / 2 + z * 0.08, d, d);
  }
  drawLand(g0, r1);
  drawBridges();
  drawOffice();
  drawLab();
  drawDog();   // v3.13：犬（車・フォークリフトより奥）
  drawFacs();
  drawYard();
  drawTruck();
  drawDock();
  drawYardCount();
  drawDog(true);   // v3.13：屋上・フォークリフトの上の犬（手前）

  // 資源：マスごとに描く数を fpsCtl.cap までにする（重い時は減らす）。描かなかった分は「×数」で出す
  // FPSが保てない時（cap が減っている時）だけ、あふれたマスは1個ずつ描かず「くっついた山の絵」1枚にする
  const lite = false, cnt = new Map(), kinds = new Map();   // v0.56：山の絵はかくつくのでやめた（「×数」だけ）
  if (lite) for (const it of S.items) {
    if (it.y < r0 || it.y > r1 + 1) continue;
    const ck = key(Math.floor(it.x), Math.floor(it.y)); cnt.set(ck, (cnt.get(ck) || 0) + 1);
    let km = kinds.get(ck); if (!km) kinds.set(ck, km = new Map()); km.set(it.k, (km.get(it.k) || 0) + 1);
  }
  const drawn = new Map(), over = new Map();
  for (const it of photoMode ? [] : S.items) {
    if (it.y < r0 || it.y > r1 + 1 || it.x < c0 || it.x > c1 + 1) continue;
    const ck = key(Math.floor(it.x), Math.floor(it.y)), n = (drawn.get(ck) || 0) + 1;
    drawn.set(ck, n);
    if (lite && cnt.get(ck) > fpsCtl.cap) { over.set(ck, cnt.get(ck)); continue; }   // 山の絵にするマス
    if (n > fpsCtl.cap) { over.set(ck, n); continue; }
    if (fpsCtl.lite >= 4 && !it.pop) { const c = (ITEMS[it.k] || {}).c, d = Math.max(2, Math.round(cell * 0.16)); ctx.fillStyle = c ? c[0] : '#cccccc'; ctx.fillRect(Math.round(it.x * cell - d / 2), Math.round(it.y * cell - d / 2), d, d); continue; }   /* v2.61：いちばん軽い画質は、資源を色の点で */
    if (it.pop) {   // v1.89：穴から押し出されて出てくる（0.35秒。ドリルの胴体に半分隠れたところから）
      const P = it.pop, p = (S.time - P.t0) / (P.d || 0.35);
      if (p >= 1 || p < 0) delete it.pop;
      else if (P.mx !== undefined) {   // v2.58：ドリルのマスのコンベアの上を、同じ速さで（穴→真ん中→出口）
        const a = Math.hypot(P.mx - P.x, P.my - P.y), b = Math.hypot(it.x - P.mx, it.y - P.my), d = p * (a + b);
        const [px, py] = d < a ? [P.x + (P.mx - P.x) * d / (a || 1), P.y + (P.my - P.y) * d / (a || 1)] : [P.mx + (it.x - P.mx) * (d - a) / (b || 1), P.my + (it.y - P.my) * (d - a) / (b || 1)];
        drawItemShape(it, px * cell, py * cell, 1); continue;
      }
      else { const e = 1 - (1 - p) * (1 - p); drawItemShape(it, (it.pop.x + (it.x - it.pop.x) * e) * cell, (it.pop.y + (it.y - it.pop.y) * e) * cell, 1); continue; }
    }
    if (it.thru) ctx.globalAlpha = 0.45;   /* v2.54：受け入れの無い機械を通り抜け中（仕様と分かるように） */
    drawItemShape(it, it.x * cell, it.y * cell, 1);   /* v2.54：家はでかい（v2.73：drawItemShape の中で、どこでも） */
    if (it.thru) ctx.globalAlpha = 1;
  }
  if (hops.length && !photoMode) {   /* v2.52：機械から機械へ、境目をまたいで移る（0.35秒・ゲームの時間なので止めている間は止まる） */
    hops = hops.filter(h => S.time - h.t0 < 0.35 && S.time >= h.t0);
    for (const h of hops) { const p = (S.time - h.t0) / 0.35, x = h.x0 + (h.x1 - h.x0) * p, y = h.y0 + (h.y1 - h.y0) * p; if (y < r0 || y > r1 + 1 || x < c0 || x > c1 + 1) continue; drawItemShape(h, x * cell, y * cell, 1); }
  }
  if (lite) for (const [ck, n] of over) {
    if (cnt.get(ck) <= fpsCtl.cap) continue;
    const km = kinds.get(ck); let top = null, tn = -1; for (const [k2, v] of km) if (v > tn) { tn = v; top = k2; }   // いちばん多い資源の山
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(clumpSprite(top, n), cOf(ck) * cell, rOf(ck) * cell, cell, cell); ctx.restore();
  }
  if (over.size) {
    ctx.font = `bold ${Math.round(cell * 0.2)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [ck, n] of over) {
      const tx2 = cOf(ck) * cell + cell / 2, ty2 = rOf(ck) * cell + cell * 0.22;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.strokeText('×' + n, tx2, ty2);
      ctx.fillStyle = '#2b2b2e'; ctx.fillText('×' + n, tx2, ty2);
    }
  }

  for (const k of Object.keys(S.elev)) { const c = cOf(+k), r = rOf(+k); if (!out(c, r)) drawElev(c * cell, r * cell, S.elev[key(c, r - 1)] && S.elev[key(c, r + 1)]); }   // エレベーター（別の層。途中の階はレールだけ）
  for (const k of Object.keys(S.lamps || {})) { const c = cOf(+k), r = rOf(+k); if (r < r0 - 3 || r > r1 + 3) continue; drawLamp(c * cell, r * cell, true); }   // 照明（別の層）
  for (const k of Object.keys(S.vends || {})) { const c = cOf(+k), r = rOf(+k); if (r < r0 - 1 || r > r1 + 1) continue; ctx.imageSmoothingEnabled = false; ctx.drawImage(sprite('vend'), c * cell, r * cell, cell, cell); ctx.imageSmoothingEnabled = true; }   // 自販機（別の層）
  const etaDone = new Set();
  for (const [k, s] of S.st) {
    if (s.type !== 'drill') continue;
    const c = cOf(k), r = rOf(k);
    if (out(c, r)) continue;
    drawDrill(c * cell, r * cell, s);
    drawLevel(c * cell, r * cell, s.lv);
    const [dx, dy] = DIRS[s.dir], tc = c + dx, tr = r + dy, tk = key(tc, tr);   // 掘っているマスに残り時間（同じマスは1回だけ）
    if (!photoMode && !s.off && inB(tc, tr) && tr >= SKY && blk(tc, tr) && !etaDone.has(tk)) {
      etaDone.add(tk);
      const tt = etaText(drillEta(tc, tr)), fx = tc * cell + cell / 2, fy = tr * cell + cell * 0.5;
      ctx.font = `bold ${Math.max(9, Math.round(cell * 0.2))}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.strokeText(tt, fx, fy); ctx.fillStyle = '#ffffff'; ctx.fillText(tt, fx, fy);
    }
  }
  if (!photoMode) drawDust();
  // 作業員がいない持ち場には「z」の印（とても遅い）
  for (const [k, s] of S.st) {
    const c = cOf(k), r = rOf(k);
    if (photoMode || out(c, r) || !isStation(s) || isBelt(s) || workFactor(s) > unmannedOf(s)) continue;   // コンベアは人がいなくても普通に動くので「z」は出さない
    ctx.fillStyle = THEME.zBg; ctx.beginPath(); ctx.arc(c * cell + cell * 0.84, r * cell + cell * 0.16, cell * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = THEME.zText; ctx.font = `bold ${Math.round(cell * 0.18)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(unmannedOf(s) > 0 ? 'A' : 'z', c * cell + cell * 0.84, r * cell + cell * 0.17);   // v1.94：自動で動いている時は A（auto）
  }
  // 作業員（i の形）
  for (const w of photoMode ? [] : S.workers) {
    if (w.boss && w.callUntil && performance.now() < w.callUntil) { drawWorker(w.x * cell, w.y * cell, w); continue; }   /* v2.52：呼ばれた社長は事務所の前に立つ */
    if (w === followObj && w.bub && performance.now() < w.bub.until && w.state !== 'toWork' && w.state !== 'toRest' && w.state !== 'toIdle' && w.state !== 'toVend') { const v = w.state === 'drive' && w.target && w.target.x !== undefined ? w.target : null, k = w.state === 'work' && w.target && isStation(w.target) && stKey.has(w.target) ? stKey.get(w.target) : -1; if (k >= 0) { const c1 = cOf(k), r1 = rOf(k); if (isBelt(w.target)) { const b = beltWorkerBox(c1 * cell, r1 * cell, w.target); bubbles.push([b.px + b.w / 2, b.py - cp * 0.04, w.bub.text]); } else { const st2 = S.st.get(k), [ox, oy] = st2 && st2.type === 'drill' ? drillShift(k, st2) : [0, 0], h = workerHeadBox((c1 + ox) * cell, (r1 + oy) * cell, st2); bubbles.push([h.hx + h.s / 2, h.hy - cp * 0.04, w.bub.text]); } } else bubbles.push([(v ? v.x : w.x) * cell, ((v ? YARD_R + 0.3 : w.y - 0.3)) * cell, w.bub.text]); }   /* v2.58：機械についている時は、端に描いた頭の上から */   /* v2.54：観察中は、歩いていない時も独り言を出す */
    if (w.state === 'idle' || w.state === 'rest' || w.state === 'off' || w.state === 'shower') continue;      // 事務所の中（v2.76：シャワー室の中も）（作業しない社長は事務所の絵で描く）
    if (w.target && w.target.type === 'lab' && w.state === 'work') continue;   // 研究所の中
    if (w.state === 'drive') continue;                            // 乗り物の絵の中に描く
    if (w.state === 'work' && w.target && w.target.type === 'fac') continue;   // 地上の施設の中
    if (w.state === 'work' && w.target && isStation(w.target)) {   // ドリル・機械で作業中は、そのマスの右上に頭だけ
      const k = stKey.has(w.target) ? stKey.get(w.target) : -1;
      if (k >= 0 && !out(cOf(k), rOf(k)) && isBelt(w.target)) { drawBeltWorker(cOf(k) * cell, rOf(k) * cell, w.target, w.dog ? 3 : w.boss ? 1 : w.sup ? 2 : 0); continue; }   // コンベア：上半身
      if (k >= 0 && !out(cOf(k), rOf(k))) { const st2 = S.st.get(k), [ox, oy] = st2 && st2.type === 'drill' ? drillShift(k, st2) : [0, 0]; drawWorkerHead((cOf(k) + ox) * cell, (rOf(k) + oy) * cell, st2, w); }
      continue;
    }
    if (w.y < r0 || w.y > r1 + 1 || w.x < c0 || w.x > c1 + 1) continue;
    if (fpsCtl.lite >= 3 && w.id % 2 && !w.boss) continue;   // とても重い時は、歩いている作業員を半分だけ描く
    if (S.elev[wKey(w)] && S.time - (w.elevT || -9) < 0.5) drawElevCar((Math.floor(w.x) + 0.5) * cell, w.y * cell + cp * 0.48);   // エレベーターで上り下りしている間は、箱に乗っている（消えたり出たりしない）
    drawWorker(w.x * cell, w.y * cell, w);
  }
  if (photoMode) { ctx.restore(); return; }   // v3.16 全景写真：景色だけ（ここから先の案内の枠・カーソル・空を飛ぶ物・吹き出し・浮き文字は描かない）
  if (effLayer() === 2) { ctx.save(); ctx.globalAlpha = 0.62; ctx.fillStyle = THEME.bg; ctx.fillRect((c0 - 3) * cell, (r0 - 3) * cell, (c1 - c0 + 7) * cell, (r1 - r0 + 7) * cell); ctx.restore(); drawPipes(out); }   /* v2.80：パイプレイヤー：ほかを薄くして、パイプをいちばん上に */
  drawTutPick(); drawTutBoss();   // はじめの手順
  if (S.tut2 && S.tut2.step !== 'wait') {
    const cells = S.tut2.step === 'kiln' && tool === 'machine' && tutKilnPhase() === 'free' ? [...S.st.entries()].filter(([, v]) => v.type === 'conv').map(([k]) => ({ c: cOf(k), r: rOf(k), w: 1, h: 1 })) : tutCell ? [tutCell] : [];
    for (const q of cells) drawTutFrames(q.c * cell + 2, q.r * cell + 2, q.w * cell - 4, q.h * cell - 4);
  }
  if (S.t3 && !S.tut) {   // v2.46：新しい案内（押す所・5の説明の枠）
    const cells = t3Frames ? t3Frames.map(([c, r]) => ({ c, r, w: 1, h: 1 })) : tutCell ? [tutCell] : [];
    for (const q of cells) drawTutFrames(q.c * cell + 2, q.r * cell + 2, q.w * cell - 4, q.h * cell - 4);
    const pl = S.t3.plan, st3 = S.t3.step;
    if ((st3 === 'soilP' || st3 === 'stoneP' || (st3 === 'm3' && S.t3.pg === 1)) && t3Item && S.items.includes(t3Item)) { const it = t3Item, ix = it.x * cell, iy = it.y * cell; drawItemShape(it, ix, iy, 1.25); drawTutMark(ix - cell * 0.3, iy - cell * 0.3, cell * 0.6, cell * 0.6); }   /* v3.11：土・石の実物に赤い枠（ドリルの絵に隠れないよう、上にもう一度描く） */
    if (pl && (st3 === 'm2' || (st3 === 'm3' && S.t3.pg <= 1))) {   /* v3.11：2つの道を矢印で（土 → 機械 → レンガ → 戻り道 → 本線／石はそのまま上へ） */
      const sx = pl.sc + 0.5, mx = pl.mc + 0.5, y0 = pl.sr + 1.05, yS = pl.sr + 0.5, yR = pl.rr + 0.5, top = pl.rr - 0.35, o = (pl.mc > pl.sc ? 1 : -1) * 0.17;
      drawTutRoute([[sx + o, y0], [sx + o, yS], [mx, yS], [mx, yR], [sx + o, yR], [sx + o, top]], '#d0661f');
      drawTutRoute([[sx - o, y0], [sx - o, top]], '#5b616c');
    }
    if (st3 === 'm3' && !S.t3.pg && pl) {   /* v2.55：「ばっちりです」の時、出てきたレンガに枠（地下を流れているいちばん近い物。無ければ地上に積まれたレンガの所。窯には付けない） */
      let best = null, bd = 1e9; for (const it of S.items) if (it.k === 'brick') { const d = Math.abs(it.x - (pl.mc + 0.5)) + Math.abs(it.y - (pl.sr + 0.5)); if (d < bd) { bd = d; best = it; } }
      if (best) drawTutFrames(best.x * cell - cell * 0.22, best.y * cell - cell * 0.22, cell * 0.44, cell * 0.44);
      else { const dc = Object.keys(S.dock || {}).find(c => (S.dock[c] || []).some(x => x.k === 'brick')); if (dc !== undefined) drawTutFrames(+dc * cell + 2, YARD_R * cell + 2, cell - 4, cell - 4); }
    }
  }

  // 設置中：置けないマスに斜線、カーソルの所に置く物の半透明の見本
  if (isBuildTool()) {
    // 置ける所（空いているマス）だけ薄い青で塗る
    ctx.fillStyle = THEME.okFill; ctx.strokeStyle = THEME.okLine; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    for (let r = Math.max(0, r0); r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (canPlaceAt(c, r) && !S.st.has(key(c, r)) && tutCellOk(c, r)) { ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2); ctx.strokeRect(c * cell + 2.5, r * cell + 2.5, cell - 5, cell - 5); }
    }
    ctx.setLineDash([]);
    if (tool === 'pipe' || tool === 'pipex' || tool === 'pipeRm') drawPipeGhost();   /* v2.80 */
    else if (hover && inB(hover.c, hover.r) && canPlaceAt(hover.c, hover.r)) {
      ctx.save(); ctx.globalAlpha = 0.55;
      drawGhost(hover.c * cell, hover.r * cell);
      ctx.restore();
    }
  }
  if (popTarget && popTarget.type === 'pend') {   // 仮置き（選んだ向き）
    const pt = popTarget, px = pt.c * cell, py = pt.r * cell;
    ctx.save(); ctx.globalAlpha = 0.75;
    if (isDrillTool(pt.tid)) drawDrill(px, py, { dir: pt.dir, tid: pt.tid });
    else if (pt.tid.startsWith('m:')) drawMachine(px, py, { m: pt.tid.slice(2), dir: pt.dir, cur: null });
    else drawBeltCell(px, py, { type: pt.tid, dir: pt.dir, filter: pt.filter, side: pt.side }, 0, true);
    ctx.restore();
  }
  const p = popCell();
  if (p) {
    ctx.strokeStyle = THEME.sel; ctx.lineWidth = 2;
    ctx.strokeRect(p.c * cell + 1, p.r * cell + 1, cell - 2, cell - 2);
  }
  if (hover && inB(hover.c, hover.r) && tool !== 'pan' && tool !== 'none') {
    ctx.strokeStyle = THEME.hover; ctx.lineWidth = 2;
    ctx.strokeRect(hover.c * cell + 1, hover.r * cell + 1, cell - 2, cell - 2);
    if (tool === 'dig' && digSet && digSet.has(key(hover.c, hover.r))) {
      ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(cell * 0.32)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(digCost(blk(hover.c, hover.r)), hover.c * cell + cell / 2, hover.r * cell + cell / 2);
    }
  }
  drawSkyFliers();
  if (S.t3 && S.t3.step === 'hire1b' && S.t3.yes) {   // v2.47：社長の「はい」（リフトに乗っていても・事務所の中でも、その場所に）
    const b = bossOf(); if (b) { const v = b.state === 'drive' && b.target ? b.target : null; const inOff = ['rest', 'idle', 'off'].includes(b.state) && !v;
      const x = v && v.x !== undefined ? v.x : inOff ? OFFICE_C + 1 : b.x, y = v ? YARD_R + 0.3 : inOff ? YARD_R + 0.2 : b.y - 0.2; bubbles.push([x * cp, y * cp, tx().t3.yesBoss]); }
  }
  roofBub = null; drawRoofBub();   /* v2.51 */
  for (const [bx, by, bt, bf] of bubbles) drawBubble(bx, by, bt, bf);   // 吹き出し（いちばん前に）
  bubbles = [];
  const now = performance.now();
  S.pops = S.pops.filter(q => now - q.t0 < 1800);
  for (const q of S.pops) {
    const a = 1 - (now - q.t0) / 1800;
    ctx.globalAlpha = Math.min(1, a * 1.5);
    ctx.fillStyle = q.kind === 'cost' ? THEME.cost : THEME.sale;
    ctx.strokeStyle = THEME.popLine; ctx.lineWidth = 3;
    let fs = Math.round(Math.min(cell * 0.36, 16)); ctx.font = `bold ${fs}px sans-serif`;   // v2.07：小さめ。字の幅はマスの9割まで
    const tw = ctx.measureText(q.text).width; if (tw > cell * 0.9) { fs = Math.max(7, Math.floor(fs * cell * 0.9 / tw)); ctx.font = `bold ${fs}px sans-serif`; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const yy = (q.wy - 0.1 - (1 - a) * 0.8) * cell;   // 出た所の少し上から、上へ動きながら消える
    ctx.strokeText(q.text, q.wx * cell, yy); ctx.fillText(q.text, q.wx * cell, yy);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// 硬い岩盤：ひびの線と必要な掘削レベル（足りないと赤字）
// ---- 地面のドット絵（16×16。種類ごとに4通り、作ったら使い回す） ----
function seeded(n) { let s2 = (n * 9301 + 49297) % 233280; return () => (s2 = (s2 * 9301 + 49297) % 233280) / 233280; }
const TEX = {};
function texOf(k, make) {
  if (TEX[k]) return TEX[k];
  const c = document.createElement('canvas'); c.width = c.height = 16;
  make(c.getContext('2d')); return (TEX[k] = c);
}
// 土・石：ベタ塗りの上に重ねる、明るい点と暗い点の模様（色は深さで変わる下地のまま）
function groundTex(mat, v) {
  return texOf(mat + v, g => {
    const rnd = seeded((mat === 'stone' ? 50 : 10) + v * 7);
    if (mat === 'stone') {   // 小石：はっきりした丸い石（上に光、下に影）。土のマスと見分けがつくように
      for (let i = 0; i < 7; i++) {
        const x = Math.floor(rnd() * 12) + 1, y = Math.floor(rnd() * 11) + 1, w = 3 + Math.floor(rnd() * 2);
        g.fillStyle = 'rgba(30,34,44,.32)'; g.fillRect(x, y + 2, w, 1); g.fillRect(x + w, y + 1, 1, 1);
        g.fillStyle = 'rgba(210,216,228,.55)'; g.fillRect(x + 1, y, w - 1, 1);
        g.fillStyle = 'rgba(180,188,204,.35)'; g.fillRect(x, y + 1, w, 1);
      }
      return;   // 石のマスには土の粒を描かない
    }
    for (let i = 0; i < 20; i++) {   // 土の粒
      const x = Math.floor(rnd() * 16), y = Math.floor(rnd() * 16), dark = rnd() < 0.62;
      g.fillStyle = dark ? 'rgba(70,45,20,.16)' : 'rgba(255,255,255,.18)';
      g.fillRect(x, y, rnd() < 0.4 ? 2 : 1, 1);
    }
  });
}
// 洞窟の壁：下地（caveColor）の上に重ねる、暗い穴と明るい岩肌の模様
function caveTex(v) {
  return texOf('cave' + v, g => {
    const rnd = seeded(300 + v * 13);
    for (let i = 0; i < 4; i++) {   // 岩肌のでこぼこ（上に光・下に影）
      const x = Math.floor(rnd() * 12) + 1, y = Math.floor(rnd() * 12) + 1, w = 2 + Math.floor(rnd() * 3);
      g.fillStyle = 'rgba(255,230,200,.08)'; g.fillRect(x, y, w, 1);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, y + 1, w, 1);
    }
    for (let i = 0; i < 14; i++) {
      g.fillStyle = rnd() < 0.7 ? 'rgba(0,0,0,.16)' : 'rgba(255,230,200,.07)';
      g.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
    }
  });
}
// 草：マスの上の方に緑の帯。下のふちはギザギザ、ところどころ明るい葉先
function grassTex(v) {
  return texOf('grass' + v, g => {
    const rnd = seeded(90 + v * 5);
    for (let x = 0; x < 16; x++) {
      const d = 2 + Math.floor(rnd() * 3);
      g.fillStyle = THEME.grassMid; g.fillRect(x, 0, 1, d);
      g.fillStyle = THEME.grassDark; g.fillRect(x, d, 1, 1);
      if (rnd() < 0.35) { g.fillStyle = THEME.grassLight; g.fillRect(x, 0, 1, 1); }
    }
  });
}
// 岩盤：角ばった塊が組み合わさった、固そうな絵（塊ごとに少し明るさを変え、境目は暗く、境目の右下に光）
function rockTex(v) {
  return texOf('rock' + v, g => {
    const rnd = seeded(200 + v * 11), pts = [];
    for (let i = 0; i < 5; i++) pts.push([rnd() * 16, rnd() * 16, (rnd() - 0.5) * 0.22]);
    const near = (x, y) => {
      let a = 1e9, b2 = 1e9, ia = 0;
      pts.forEach(([px, py], i) => { const d = Math.max(Math.abs(px - x), Math.abs(py - y)); if (d < a) { b2 = a; a = d; ia = i; } else if (d < b2) b2 = d; });
      return [ia, b2 - a];
    };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const [i, gap] = near(x + 0.5, y + 0.5);
      let col = shade(THEME.rock, pts[i][2]);
      if (gap < 1) col = shade(THEME.rock, -0.45);                                   // 割れ目
      else if (near(x - 0.5, y - 0.5)[1] < 1) col = shade(THEME.rock, 0.28);          // 割れ目の右下は光る
      g.fillStyle = col; g.fillRect(x, y, 1, 1);
    }
  });
}
// 岩盤の段：Lvの字は、段の真ん中にいちばん近い岩のマスに1つだけ
// 掘っているマスの残り時間（1時間以上は 時:分、それより短いと 分 か 秒）
function etaText(sec) {
  const T = tx();
  if (!isFinite(sec)) return '--';
  if (sec >= 360000) { const d = Math.round(sec / 86400); return T.etaD(d > 999 ? '999+' : d); }   // v2.32：岩盤の前では何千億日にもなり、画面からはみ出していた
  if (sec >= 3600) { const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60); return `${h}:${String(m).padStart(2, '0')}`; }
  if (sec >= 60) return T.etaM(Math.ceil(sec / 60));
  return T.etaS(Math.max(1, Math.ceil(sec)));
}
function drawRockLabel(r, a) {
  let best = -1;
  for (let c = 0; c < COLS; c++) if (a[c] && a[c].mat === 'rock' && (best < 0 || Math.abs(c - (COLS - 1) / 2) < Math.abs(best - (COLS - 1) / 2))) best = c;
  if (best < 0) return;
  const b = a[best], cell = cp, x = best * cell + cell / 2, y = r * cell + cell / 2;
  ctx.font = `bold ${Math.round(cell * 0.32)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(String(rockLv(b.layer)), x, y);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(rockLv(b.layer)), x, y);
}
// コンベアのドット絵：16×16ドット（1ドットずつ）、4コマ。すっきり版：
// 左右の端1列は透明 → 細い枠（暗い線＋内側に光の線）→ ベルト。板は1ドットの細い線で、1コマに1ドットずつ流れる。
// 上下の端は付けない（縦につながると1本のベルトに見える）。上向き（↑）の絵を、向きに合わせて回して使う
// 横の位置（左右の端からの距離）→ 色。カーブでも同じ並びを使う
const convCol = (w, slat) => w < 1 ? null : w < 2 ? THEME.conv.rail : w < 3 ? THEME.conv.railHi : slat ? THEME.conv.slat : THEME.conv.belt;
const CONV_FRAMES = [0, 1, 2, 3].map(f => {
  const cv2 = document.createElement('canvas'); cv2.width = 16; cv2.height = 16;
  const g = cv2.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const col = convCol(Math.min(x, 15 - x), (y + f) % 4 === 0);
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  return cv2;
});
const CONV_ROT = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 };
// カーブの絵：右から入って上へ出る形（16×16）。左から入る時は左右反転
const CURVE_FRAMES = [0, 1, 2, 3].map(f => {
  const cv2 = document.createElement('canvas'); cv2.width = 16; cv2.height = 16;
  const g = cv2.getContext('2d');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const dx = x + 0.5 - 16, dy = y + 0.5, rr = Math.hypot(dx, dy);
    const sArc = (Math.atan2(dy, dx) - Math.PI / 2) * 8;   // 流れる向きの長さ
    const col = convCol(Math.min(rr, 16 - rr), (((f - Math.floor(sArc)) % 4) + 4) % 4 === 0);   // 角からの距離＝まっすぐの時の横の位置
    if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); }
  }
  return cv2;
});
// その向きのマスへ資源を送り込んでいるコンベアか
const outDirs = n => (n.type === 'tee' ? [CCW[n.dir], CW[n.dir]] : n.type === 'tri' || n.type === 'sort2' ? [n.dir, CCW[n.dir], CW[n.dir]] : n.type === 'branch' ? [n.dir, n.side === 'left' ? CCW[n.dir] : CW[n.dir]]
  : n.type === 'cross' ? [n.dir, CW[n.dir], OPP[n.dir], CCW[n.dir]] : n.type === 'drill' ? [drillBack(n, SKY)] : [n.dir]);   // その物から資源が出ていく向き
function feedsInto(nc, nr, c, r) {
  const n = inB(nc, nr) && S.st.get(key(nc, nr));
  if (!n || !(isBelt(n) || n.type === 'machine' || n.type === 'drill')) return false;
  return outDirs(n).some(d => { const [dx, dy] = DIRS[d]; return nc + dx === c && nr + dy === r; });
}
// 横からだけ資源が来ているコンベアは、自動でカーブの絵にする
function curveSide(c, r, s) {
  if (s.type !== 'conv') return null;
  const [bx, by] = DIRS[OPP[s.dir]];
  const back = feedsInto(c + bx, r + by, c, r);
  let side = null, n = 0;
  for (const sd of ['left', 'right']) {
    const [ax, ay] = DIRS[sd === 'left' ? CCW[s.dir] : CW[s.dir]];
    if (feedsInto(c + ax, r + ay, c, r)) { side = sd; n++; }
  }
  if (back) return n === 2 ? 'tboth' : n === 1 ? 't' + side : null;   // v1.70：後ろ＋横から＝合流のT字（ふちの線つき）
  return n === 1 ? side : n === 2 ? 'both' : null;   // 両側から：合流の形
}
const beltPh = new WeakMap();   // コンベアごとの縞々の進み具合（保存しない）
let animT = 0;   /* v2.52 */
let drawDt = 0;                 // 前の画面からのゲームの時間（止めている間は0）
function drawBeltCell(x, y, s, speed, ghost, c, r) {
  const cell = cp;
  let ph = null;
  if (!ghost) { ph = (beltPh.get(s) || 0) + drawDt * speed * 16; if (!isFinite(ph)) ph = 0; beltPh.set(s, ph % 4000); }   // 数でなくなったら0から
  if (s.type === 'tee') { drawTee(x, y, s, speed, ph); return; }
  if (s.type === 'tri' || s.type === 'branch') { drawArms(x, y, s, speed, ph, s.type === 'tri' ? ['fwd', 'left', 'right'] : ['fwd', s.side || 'right']); return; }
  const side = ghost ? null : s.cs !== undefined ? s.cs : curveSide(c, r, s);   // v2.58：cs＝決めた曲がり（ドリルの下の先置き）
  if (side === 'both') {   // 84：合流（左右から入って、真ん中でまっすぐへ）
    const cx = x + cell / 2, cy = y + cell / 2, w = cell * 0.56, a = CONV_ROT[s.dir];
    const part = (rx, ry, rw, rh, d) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.beginPath(); ctx.rect(rx, ry, rw, rh); ctx.rotate(-a); ctx.translate(-cx, -cy); ctx.clip(); drawConvSprite(x, y, d, speed, ph); ctx.restore(); };
    part(-cell / 2, -w / 2, cell / 2, w, CW[s.dir]);   // 左から入る腕
    part(0, -w / 2, cell / 2, w, CCW[s.dir]);          // 右から入る腕
    part(-w / 2, -cell / 2, w, cell / 2 + w / 2, s.dir);   // 真ん中から前へ
  } else if (side && side[0] === 't') {   // v1.70：合流のT字。まっすぐの上に、横から入る腕を重ねて、T字路と同じふちの線
    const cx = x + cell / 2, cy = y + cell / 2, w = cell * 0.56, a = CONV_ROT[s.dir], h = cell / 2, q = w / 2;
    const L = side === 'tleft' || side === 'tboth', Rt = side === 'tright' || side === 'tboth';
    drawConvSprite(x, y, s.dir, speed, ph);
    const part = (rx, ry, rw, rh, d) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.beginPath(); ctx.rect(rx, ry, rw, rh); ctx.rotate(-a); ctx.translate(-cx, -cy); ctx.clip(); drawConvSprite(x, y, d, speed, ph); ctx.restore(); };
    if (L) part(-h, -q, h - q, w, CW[s.dir]);
    if (Rt) part(q, -q, h - q, w, CCW[s.dir]);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = Math.max(1, cell * 0.03); ctx.beginPath();
    if (L) { ctx.moveTo(-q, -h); ctx.lineTo(-q, -q); ctx.lineTo(-h, -q); ctx.moveTo(-h, q); ctx.lineTo(-q, q); ctx.lineTo(-q, h); }
    else { ctx.moveTo(-q, -h); ctx.lineTo(-q, h); }
    if (Rt) { ctx.moveTo(q, -h); ctx.lineTo(q, -q); ctx.lineTo(h, -q); ctx.moveTo(h, q); ctx.lineTo(q, q); ctx.lineTo(q, h); }
    else { ctx.moveTo(q, -h); ctx.lineTo(q, h); }
    ctx.stroke(); ctx.restore();
  } else if (side) {
    const f0 = Math.floor(ph !== null ? ph : S.time * speed * 16), f = isFinite(f0) ? ((f0 % 4) + 4) % 4 : 0;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.translate(x + cell / 2, y + cell / 2); ctx.rotate(CONV_ROT[s.dir]); if (side === 'left') ctx.scale(-1, 1);
    ctx.drawImage(CURVE_FRAMES[f], -cell / 2, -cell / 2, cell, cell);
    ctx.restore();
  } else drawConvSprite(x, y, s.dir, speed, ph);
  if (s.type === 'sort' || s.type === 'sort2') for (const sd of s.type === 'sort2' ? [CCW[s.dir], CW[s.dir]] : [s.side === 'left' ? CCW[s.dir] : CW[s.dir]]) {   // 振り分ける側へ流れる部分：真ん中を先にして、出す側の端に向かって広がる三角形に、横向きのコンベアを描く（v2.23：両側振り分けは2つ）
    const [sx, sy] = DIRS[sd], h = cell * 0.46, cx = x + cell / 2, cy = y + cell / 2;
    ctx.save(); ctx.beginPath();
    ctx.moveTo(cx - sx * cell * 0.04, cy - sy * cell * 0.04);                    // 真ん中（先）
    ctx.lineTo(cx + sx * cell / 2 - sy * h, cy + sy * cell / 2 - sx * h);         // 出す側の端
    ctx.lineTo(cx + sx * cell / 2 + sy * h, cy + sy * cell / 2 + sx * h);
    ctx.closePath(); ctx.clip();
    drawConvSprite(x, y, sd, speed, ph);
    ctx.restore();
  }
  if (s.type === 'cross') { ctx.save(); ctx.globalAlpha = 0.7; drawConvSprite(x, y, CW[s.dir], speed, ph); ctx.restore(); }
  if (!side || side[0] === 't') drawChevron(x, y, s.dir, THEME.arrow);
  if (s.type === 'sort' && s.filter && !photoMode) {   // v2.23：何も選んでいなければ印は出さない
    const sd = s.side === 'right' ? CW[s.dir] : CCW[s.dir], [sx, sy] = DIRS[sd];
    drawItemShape({ k: s.filter === 'rare' ? 'ammonite' : s.filter }, x + cell / 2 + sx * cell * 0.3, y + cell / 2 + sy * cell * 0.3, 0.8);
  }
  if (s.type === 'sort2' && !photoMode) for (const [ab, sd] of [['a', CCW[s.dir]], ['b', CW[s.dir]]]) {   // v2.23：A口・B口の最初の1つを印に
    const k0 = (s[ab] || [])[0]; if (!k0) continue; const [sx, sy] = DIRS[sd];
    drawItemShape({ k: k0 === 'rare' ? 'ammonite' : k0 }, x + cell / 2 + sx * cell * 0.3, y + cell / 2 + sy * cell * 0.3, 0.8);
  }
}
// T字路の絵：向き（↑なら下から入る）の軸と、左右へ流れる横棒。┴ を上下にした「T」の形
function drawTee(x, y, s, speed, ph) {
  const cell = cp, cx = x + cell / 2, cy = y + cell / 2, w = cell * 0.56, a = CONV_ROT[s.dir];
  const part = (rx, ry, rw, rh, d) => {   // 回した座標で四角を切り抜いて、その向きのコンベアを描く
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.beginPath(); ctx.rect(rx, ry, rw, rh); ctx.rotate(-a); ctx.translate(-cx, -cy); ctx.clip();
    drawConvSprite(x, y, d, speed, ph); ctx.restore();
  };
  part(-w / 2, -w / 2, w, cell / 2 + w / 2, s.dir);          // 軸（入ってくる側）
  part(-cell / 2, -w / 2, cell / 2, w, CCW[s.dir]);          // 横棒の左
  part(0, -w / 2, cell / 2, w, CW[s.dir]);                   // 横棒の右
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);          // 形がわかるように、ふちの線
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = Math.max(1, cell * 0.03);
  ctx.beginPath(); ctx.moveTo(-cell / 2, -w / 2); ctx.lineTo(cell / 2, -w / 2); ctx.lineTo(cell / 2, w / 2); ctx.lineTo(w / 2, w / 2); ctx.lineTo(w / 2, cell / 2);
  ctx.lineTo(-w / 2, cell / 2); ctx.lineTo(-w / 2, w / 2); ctx.lineTo(-cell / 2, w / 2); ctx.closePath(); ctx.stroke();
  // 矢印：左右の端に ← →、軸に ↑
  ctx.fillStyle = THEME.arrow; const t = cell * 0.09;
  const tri = (px, py, dx, dy) => { ctx.beginPath(); ctx.moveTo(px + dx * t, py + dy * t); ctx.lineTo(px - dx * t - dy * t, py - dy * t + dx * t); ctx.lineTo(px - dx * t + dy * t, py - dy * t - dx * t); ctx.closePath(); ctx.fill(); };
  tri(-cell * 0.33, 0, -1, 0); tri(cell * 0.33, 0, 1, 0); tri(0, cell * 0.3, 0, -1);
  ctx.restore();
}
// 三叉路・ト：入口の軸と、出口（まっすぐ・左・右）の腕を描く。T字路と見分けやすいよう、まん中に丸
function drawArms(x, y, s, speed, ph, arms) {
  const cell = cp, cx = x + cell / 2, cy = y + cell / 2, w = cell * 0.56, a = CONV_ROT[s.dir];
  const part = (rx, ry, rw, rh, d) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.beginPath(); ctx.rect(rx, ry, rw, rh); ctx.rotate(-a); ctx.translate(-cx, -cy); ctx.clip(); drawConvSprite(x, y, d, speed, ph); ctx.restore(); };
  part(-w / 2, -w / 2, w, cell / 2 + w / 2, s.dir);   // 入口と、まっすぐ
  if (arms.includes('fwd')) part(-w / 2, -cell / 2, w, cell / 2, s.dir);
  if (arms.includes('left')) part(-cell / 2, -w / 2, cell / 2, w, CCW[s.dir]);
  if (arms.includes('right')) part(0, -w / 2, cell / 2, w, CW[s.dir]);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
  ctx.fillStyle = THEME.arrow; const t = cell * 0.09;
  const tri = (px, py, dx, dy) => { ctx.beginPath(); ctx.moveTo(px + dx * t, py + dy * t); ctx.lineTo(px - dx * t - dy * t, py - dy * t + dx * t); ctx.lineTo(px - dx * t + dy * t, py - dy * t - dx * t); ctx.closePath(); ctx.fill(); };
  if (arms.includes('fwd')) tri(0, -cell * 0.33, 0, -1);
  if (arms.includes('left')) tri(-cell * 0.33, 0, -1, 0);
  if (arms.includes('right')) tri(cell * 0.33, 0, 1, 0);
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = Math.max(1, cell * 0.03);
  ctx.beginPath(); ctx.arc(0, 0, cell * 0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();   // まん中の丸（均等に分ける印）
  ctx.restore();
}
function drawConvSprite(x, y, d, speed, ph) {
  const f0 = fpsCtl.lite >= 2 ? 0 : Math.floor(ph !== undefined && ph !== null ? ph : S.time * speed * 16), f = isFinite(f0) ? ((f0 % 4) + 4) % 4 : 0;   // いつも 0〜3   // 速さに合わせてコマを進める（1コマ＝1ドット）。重い時は止める
  blitCell(cachedCell(`cv${d}${f}`, () => {   // 向きごと・コマごとに回した絵を覚えておく
    const cell = cp; ctx.translate(cell / 2, cell / 2); ctx.rotate(CONV_ROT[d]);
    ctx.drawImage(CONV_FRAMES[f], -cell / 2, -cell / 2, cell, cell);
  }), x, y);
}
// 向きの小さな印（止まっている時も向きが分かるように、控えめに）
function drawChevron(x, y, d, color) {
  ctx.drawImage(cachedCell(`ch${d}${color}`, () => {
    const cell = cp;
    ctx.translate(cell / 2, cell / 2); ctx.rotate(CONV_ROT[d]);
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, cell * 0.05); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-cell * 0.12, cell * 0.05); ctx.lineTo(0, -cell * 0.08); ctx.lineTo(cell * 0.12, cell * 0.05); ctx.stroke();
  }), x, y, cp, cp);
}
function hatch(x, y, cell) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, cell, cell); ctx.clip();
  ctx.fillStyle = THEME.hatchFill; ctx.fillRect(x, y, cell, cell);
  const step = Math.max(6, cell / 4);
  ctx.lineWidth = Math.max(1.5, cell * 0.05);
  ctx.strokeStyle = THEME.hatch; ctx.beginPath();
  for (let d = -cell; d < cell; d += step) { ctx.moveTo(x + d, y + cell); ctx.lineTo(x + d + cell, y); }
  ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = THEME.hatchHi; ctx.beginPath();
  for (let d = -cell; d < cell; d += step) { ctx.moveTo(x + d + 2, y + cell); ctx.lineTo(x + d + cell + 2, y); }
  ctx.stroke();
  ctx.restore();
}
// レベルの印の色の並び：100ごとに金・10ごとに青・残りはふつう
function lvMarks(lv) {
  const a = [];
  for (let i = 0; i < Math.floor(lv / 100); i++) a.push('#e0b020');
  for (let i = 0; i < Math.floor((lv % 100) / 10); i++) a.push('#3a7bd5');
  for (let i = 0; i < lv % 10; i++) a.push(THEME.level);
  return a;
}
function drawLvPix(x, y, w, lv) { if (photoMode) return;   // x,y＝並べ始め、w＝本体の幅
  if (!lv) return;
  const mk = lvMarks(lv), d = Math.max(1 / (window.devicePixelRatio || 1), cp / 48), n = Math.min(mk.length, Math.floor(w / (d * 3)));   // 小さい時はモニターの1ドット、拡大すると車体に合わせて大きく
  for (let i = 0; i < n; i++) { ctx.fillStyle = mk[i]; ctx.fillRect(x + i * d * 3, y, d, d); }
}
// コンベアのレベル：小さな四角を、縦のコンベアなら縦に、横なら横に並べる（左上の端に沿って）
// 1マスの大きさの絵を一度だけ作って覚えておく（同じ印を毎回1つずつ描くと、スマホでは重い）
const sprC = new Map();
function cachedCell(key, paint) {
  const dpr = viewDpr(), cs = Math.max(4, Math.round(cp)), k = key + '|' + cs + '|' + dpr;
  let c = sprC.get(k);
  if (!c) {
    if (sprC.size > 800) sprC.clear();
    c = document.createElement('canvas'); c.width = c.height = Math.ceil(cs * dpr);
    const keep = [ctx, cp]; ctx = c.getContext('2d'); cp = cs; ctx.scale(dpr, dpr); ctx.imageSmoothingEnabled = false;
    try { paint(); } finally { [ctx, cp] = keep; }
    sprC.set(k, c);
  }
  return c;
}
const blitCell = (c, x, y) => { ctx.imageSmoothingEnabled = false; ctx.drawImage(c, x, y, cp, cp); ctx.imageSmoothingEnabled = true; };
function drawBeltLv(x, y, s) { if (photoMode) return;
  if (!s.lv) return;
  const vert = s.dir === 'up' || s.dir === 'down';
  blitCell(cachedCell(`bl${s.lv}${vert ? 'v' : 'h'}`, () => {
    const d = Math.max(1.5, cp * 0.05), g = d * 1.8;
    ctx.fillStyle = THEME.level;
    for (let i = 0; i < s.lv; i++) ctx.fillRect(cp * 0.06 + (vert ? 0 : i * g), cp * 0.06 + (vert ? i * g : 0), d, d);
  }), x, y);
}
/* v2.85：監督詰所の効果を受けている機械に緑の●（レベルの丸と同じ大きさ・2列目の左はし） */
function drawSupDot(x, y, r, s) { if (photoMode) return;
  if (isPost(s) || !(supZones().size)) return; const e = supZones().get(zoneOf(r)); if (!e) return;
  if (e.mode === 'price' && MACHINES[s.m] && MACHINES[s.m].noOp) return;   // 売値は物を作る機械だけ
  ctx.drawImage(cachedCell('supDot', () => { const cell = cp, rr = Math.max(1.2, cell * 0.042); ctx.strokeStyle = THEME.levelLine; ctx.lineWidth = 1; ctx.fillStyle = '#3fae5a'; ctx.beginPath(); ctx.arc(cell * 0.12, cell * 0.12 + rr * 2.6, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }), x, y, cp, cp);
}
function drawLevel(x, y, lv) { if (photoMode) return;
  if (!lv) return;
  const mk = lvMarks(lv).slice(0, 9), n = mk.length;
  ctx.drawImage(cachedCell('lv' + lv, () => {
    const cell = cp, r = Math.max(1.2, cell * 0.042);   // v0.97：丸は小さく
    ctx.strokeStyle = THEME.levelLine; ctx.lineWidth = 1;
    for (let i = 0; i < n; i++) { ctx.fillStyle = mk[i]; ctx.beginPath(); ctx.arc(cell * 0.12 + i * r * 2.6, cell * 0.12, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  }), x, y, cp, cp);
}
// 作業員：「i」の形（丸い頭＋縦の体）。疲れると頭の色がくすむ
// 作業員のドット絵（参考画像「New Piskel」：8×8・2コマ・0.17秒ごと）。a=ヘルメット b=肌 c=服 d=くつ
const WORKER_PIX = [
  ['...aa...', '...bb...', '....c...', '..bcccb.', '....c...', '....c...', '...c.c..', '..d...d.'],
  ['...aa...', '...bb...', '....c...', '...ccc..', '...ccc..', '...bcb..', '....c...', '...dd...'],
];
const WORKER_COL = { a: '#efff62', b: '#c9b57a', c: '#7ac5c9', d: '#000000' };
const workerFrames = col => WORKER_PIX.map(rows => {
  const c2 = document.createElement('canvas'); c2.width = c2.height = 8;
  const g = c2.getContext('2d');
  rows.forEach((rw, y) => [...rw].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } }));
  return c2;
});
const WORKER_FR = workerFrames(WORKER_COL);
// 秘書（断面図用）：横向きのドット絵。右を向いた絵（左へ歩く時は反転）。h=髪 b=肌 k=目 c=スーツ d=くつ
const SEC_PIX = [
  ['...hhh..', '..hhhbb.', '..hhbkb.', '...cc...', '..cccb..', '...cc...', '...cc...', '..d..d..'],
  ['...hhh..', '..hhhbb.', '..hhbkb.', '...cc...', '...ccb..', '...cc...', '...cc...', '...dd...'],
];
const CONSULT_FR = () => CONSULT_FR.c || (CONSULT_FR.c = workerFrames({ ...WORKER_COL, a: '#2b2b2e', c: '#1f1f24' }));   // v2.23：コンサル（ヘルメット無し・黒い服）
const consultHere = () => sk('consult') > 0 && Math.floor(performance.now() / 15000) % 3 === 0;   // 15秒ずつ、3回に1回いる
const SEC_FR = SEC_PIX.map(rows => { const c2 = document.createElement('canvas'); c2.width = c2.height = 8; const g = c2.getContext('2d'); const col = { h: '#3a2a22', b: '#e8c8a0', k: '#2b2b2e', c: '#3a4a6e', d: '#1a1a1a' }; rows.forEach((rw, y) => [...rw].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } })); return c2; });
const BELT_PIX = ['...aa...', '...bb...', '..cccc..', '..cccc..', '..bccb..'];   // コンベアについた作業員の上半身（8×5）：気を付け（動かない）
const BELT_FR = (() => { const c2 = document.createElement('canvas'); c2.width = 8; c2.height = 5; const g = c2.getContext('2d'); BELT_PIX.forEach((rw, y) => [...rw].forEach((ch, x) => { if (WORKER_COL[ch]) { g.fillStyle = WORKER_COL[ch]; g.fillRect(x, y, 1, 1); } })); return c2; })();
// コンベアの横の縁に立つ：縦のコンベアは右の縁、横のコンベアは奥（上）の縁から上半身がのぞく
function beltWorkerBox(x, y, s) {   /* v2.58：コンベアの縁の上半身の位置（吹き出しも、この頭の上から） */
  const u = cp * 0.42 / 8, w = 8 * u, h = 5 * u, vert = s && (s.dir === 'up' || s.dir === 'down');
  return { px: vert ? x + cp - w * 0.75 : x + cp / 2 - w / 2, py: vert ? y + cp / 2 - h / 2 : y + cp * 0.14 - h * 0.55, w, h };
}
function drawBeltWorker(x, y, s, boss) { if (photoMode) return;
  const { px, py, w, h } = beltWorkerBox(x, y, s);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(boss === 3 ? BELT_DOG() : boss === 2 ? BELT_SUP() : boss ? BELT_BOSS : BELT_FR, Math.round(px), Math.round(py), w, h); ctx.imageSmoothingEnabled = true;
}
const BELT_DOG = () => BELT_DOG.c || (BELT_DOG.c = (() => { const col = { ...WORKER_COL, b: '#ffffff' }, c2 = document.createElement('canvas'); c2.width = 8; c2.height = 5; const g = c2.getContext('2d'); BELT_PIX.forEach((rw, y) => [...rw].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } })); return c2; })());   /* v3.15：手伝いの犬（肌が白い） */
const BELT_SUP = () => BELT_SUP.c || (BELT_SUP.c = (() => { const col = { ...WORKER_COL, a: '#4a9cf0' }, c2 = document.createElement('canvas'); c2.width = 8; c2.height = 5; const g = c2.getContext('2d'); BELT_PIX.forEach((rw, y) => [...rw].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } })); return c2; })());   /* v2.77 */
const BELT_BOSS = (() => { const col = { ...WORKER_COL, a: '#d8402c' }, c2 = document.createElement('canvas'); c2.width = 8; c2.height = 5; const g = c2.getContext('2d'); BELT_PIX.forEach((rw, y) => [...rw].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } })); return c2; })();   // 38：社長は赤いヘルメット
const BOSS_FR = workerFrames({ ...WORKER_COL, a: '#d8402c' });
const SUP_FR = workerFrames({ ...WORKER_COL, a: '#4a9cf0' });   /* v2.77：監督：青いヘルメット（v2.79：白は黄色と見分けにくかったので） */
const DOGW_FR = workerFrames({ ...WORKER_COL, b: '#ffffff' });   // v3.15：手伝いの犬が機械に着いた姿（人と同じ・肌が白い）
const frOf = w => w && w.dog ? DOGW_FR : w && w.boss ? BOSS_FR : w && w.sup ? SUP_FR : WORKER_FR;   // 社長：赤いヘルメット
const GOLD_BOSS = workerFrames({ a: '#e8c04a', b: '#d8a830', c: '#c99a28', d: '#8a6a18' })[1];   // 35：金色の社長像
// お客さん：ヘルメットではなく髪。服と髪の色は人ごとにいろいろ（色の組み合わせごとに1回だけ作る）
const GUEST_HAIR = ['#2b2420', '#5e4026', '#8a5a2a', '#c9a46e', '#9a9a9a', '#2a2a2a'];
const GUEST_CLOTH = ['#d8543c', '#3f7cc4', '#e8c34a', '#5aa36a', '#9a7bd0', '#f08a3c', '#e86a8a', '#4a4a50', '#6fa9d6', '#eeeeea'];
const GUEST_FR = new Map();
function drawGuest(cx, footY, size, frame, car, towel) {   // towel：温泉ではタオル（白い服）
  if (car.gh === undefined) { car.gh = Math.floor(Math.random() * GUEST_HAIR.length); car.gc = Math.floor(Math.random() * GUEST_CLOTH.length); }
  const id = car.gh + ':' + (towel ? 'w' : car.gc);
  if (!GUEST_FR.has(id)) GUEST_FR.set(id, workerFrames({ ...WORKER_COL, a: GUEST_HAIR[car.gh], c: towel ? '#f4f3ef' : GUEST_CLOTH[car.gc] }));
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(GUEST_FR.get(id)[frame], Math.round(cx - size / 2), Math.round(footY - size), size, size);
  ctx.restore();
}
// 社長の横幅：画面の本当のドット単位で、じわじわ広がる
const BOSS_FAT_FR = new Map();
function bossFatFrame(frame, e) {   // 服（c）だけを左右に e ドットずつ広げた社長の絵（顔・手・足はそのまま）
  const id = frame + ':' + e; if (BOSS_FAT_FR.has(id)) return BOSS_FAT_FR.get(id);
  const col = { ...WORKER_COL, a: '#d8402c' }, c2 = document.createElement('canvas'); c2.width = 8 + 2 * e; c2.height = 8; const g = c2.getContext('2d');
  WORKER_PIX[frame].forEach((rw, y) => {
    let row = '.'.repeat(e) + rw + '.'.repeat(e);
    const a = rw.indexOf('c'), b = rw.lastIndexOf('c');
    if (y >= 3 && y <= 5 && a >= 0) {   // 胴（首は広げない）：服の左右に e 個ずつ足し、手（b）は外へ押し出す
      const left = rw.slice(0, a), mid = rw.slice(a, b + 1), right = rw.slice(b + 1);
      const lb = left.replace(/\.+$/, ''), rb = right.replace(/^\.+/, '');
      const body = lb.slice(-1) === 'b' ? 'b' : '', body2 = rb[0] === 'b' ? 'b' : '';
      const core = 'c'.repeat(e) + mid + 'c'.repeat(e);
      const inner = (body ? 'b' : '') + core + (body2 ? 'b' : ''), pad = 8 + 2 * e - inner.length, lp = a - (body ? 1 : 0);
      row = '.'.repeat(Math.max(0, lp)) + inner; row = row + '.'.repeat(Math.max(0, 8 + 2 * e - row.length)); row = row.slice(0, 8 + 2 * e);
    }
    [...row].forEach((ch, x) => { if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(x, y, 1, 1); } });
  });
  BOSS_FAT_FR.set(id, c2); return c2;
}
function drawWorkerSprite(cx, footY, size, frame, alpha, boss) { if (photoMode) return;
  ctx.save(); ctx.imageSmoothingEnabled = false; if (alpha < 1) ctx.globalAlpha = alpha;
  if (boss && (S.bossFat || 0) > 0.06) {   // 37：太っても顔と手は太らない
    const e = Math.min(4, Math.round((S.bossFat || 0) * 3.4)), u = size / 8;
    ctx.drawImage(bossFatFrame(frame, e), Math.round(cx - (8 + 2 * e) * u / 2), Math.round(footY - size), (8 + 2 * e) * u, size);
  } else ctx.drawImage((boss === 3 ? DOGW_FR : boss === 2 ? SUP_FR : boss ? BOSS_FR : WORKER_FR)[frame], cx - size / 2, Math.round(footY - size), size, size);
  ctx.restore();
}
// 作業中の印：作業員の頭（ヘルメットと顔）だけを、マスの中の右上に小さく
function workerHeadBox(x, y, st) {   /* v2.58：ドリル・機械の端の顔の位置（吹き出しも、この頭の上から） */
  const s = Math.max(4, Math.round(cp * 0.14));
  let lx = 0.42 - s / cp / 2, ly = -0.42 + s / cp / 2;
  if (st && st.type === 'drill') { const a = ANGLE[st.dir] || 0, c = Math.cos(a), n = Math.sin(a); [lx, ly] = [lx * c - ly * n, lx * n + ly * c]; }
  return { hx: Math.round(x + cp * (0.5 + lx) - s / 2), hy: Math.round(y + cp * (0.5 + ly) - s / 2), s };
}
function drawWorkerHead(x, y, st, w2) { if (photoMode) return;
  const s = Math.max(4, Math.round(cp * 0.14));
  // 基本はマスの右上。ドリルは刃の反対側（本体側）に来るよう、向きに合わせて回す（下向き＝右上）
  let lx = 0.42 - s / cp / 2, ly = -0.42 + s / cp / 2;          // マス中心からの位置（マス幅=1）
  if (st && st.type === 'drill') {
    const a = ANGLE[st.dir] || 0, c = Math.cos(a), n = Math.sin(a);
    [lx, ly] = [lx * c - ly * n, lx * n + ly * c];
  }
  const hx = Math.round(x + cp * (0.5 + lx) - s / 2), hy = Math.round(y + cp * (0.5 + ly) - s / 2);
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(frOf(w2)[1], 3, 0, 2, 2, hx, hy, s, s);   // 8×8の絵のうち、頭の2×2ドット
  ctx.restore();
}
// 吹き出し（作業員などの頭の上。数秒で消える）
function bubble(o, text, sec = 2.2) { if (o && o.dog) return;   /* v3.15：手伝いの犬は独り言を言わない（キノメノ「観察で、独り言言わない」） */ o.bub = { text, until: performance.now() + sec * 1000 }; }
let roofBub = null;   /* v2.51：屋上の吹き出しの場所（地図の座標。押すと事務所） */
let titleHi = -1e9;   /* v2.57：0だと、開いてから1.8秒は押したばかりの扱いになり、読み込みと同時に出ていた */   /* v2.54：タイトルで事務所を押した時刻 */
function drawRoofBub() {
  if (inTitle && performance.now() - titleHi < 1800) { const fl = offFloors(S ? S.office.lv : 0); drawBubble((OFFICE_C + 1) * cp, (YARD_R + 1 - 0.72 * fl - 0.12) * cp, tx().titleHi); return; }
  if (!S || inTitle || launchT || S.tut || tut1On()) return;   /* v2.52：案内の後半（600をためる間）は出す */
  const c = coCost(S.office.lv); if (c == null || S.money < c) return;
  const floors = offFloors(S.office.lv), deco = (sk('build') && S.opts.rocketDeco !== false) || tripTestOn;
  const top = YARD_R + 1 - 0.03 - 0.72 * floors - 0.07 - (deco ? 0.93 : 0);
  const bob = Math.sin(performance.now() / 650) * 0.07;   /* ゆっくり上下（光らない） */
  const r = drawBubble((OFFICE_C + 1) * cp, (top - 0.05 + bob) * cp, tx().coUpBub);
  if (r) roofBub = { x0: r[0] / cp, x1: (r[0] + r[2]) / cp, y0: r[1] / cp, y1: (r[1] + r[3]) / cp + 0.15 };
}
function drawGate(x, y, d) {   /* v2.57：分かれ道の横の出口の遮断機（マスの端に、白と黒の細い縞の棒） */
  const cell = cp, [dx, dy] = DIRS[d], t = Math.max(2, cell * 0.07), L = cell * 0.62, cx = x + cell / 2 + dx * cell * 0.42, cy = y + cell / 2 + dy * cell * 0.42;
  const horiz = dy !== 0, n = 5;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(60,60,64,.85)' : 'rgba(235,235,230,.9)';
    if (horiz) ctx.fillRect(cx - L / 2 + i * L / n, cy - t / 2, L / n + 0.5, t); else ctx.fillRect(cx - t / 2, cy - L / 2 + i * L / n, t, L / n + 0.5);
  }
}
function drawBubble(x, y, text, free) {   // free：画面の端に寄せない（バスと一緒に画面の外へ出ていく）   // x,y＝吹き出しのしっぽの先（画面座標）
  const fs = Math.round(clamp(cp * 0.22, 9, 13)); ctx.font = `bold ${fs}px sans-serif`;   // v2.22：少し小さく
  const m = ctx.getTransform(), off = m.a ? m.e / m.a : 0;   /* v2.40：描く場所がずれていても、画面の端で切れないように */
  const w = ctx.measureText(text).width + fs * 0.9, h = fs * 1.5, bx = free ? x - w / 2 : clamp(clamp(x - w / 2, 3 - off, Math.max(3, cw - w - 3) - off), x - w + fs * 0.8, x - fs * 0.8), by = y - h - fs * 0.45;   // v2.27：画面の端で切れないように（しっぽは頭のまま）。v3.13：ただし、しっぽの先からは離れない（言っている物が画面の外へ出たら、吹き出しも一緒に出ていく。キノメノ「レベルアップ可能吹き出し、敷地外までついてくる」）
  ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, h, h * 0.35) : ctx.rect(bx, by, w, h); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - fs * 0.3, by + h - 0.5); ctx.lineTo(x, y); ctx.lineTo(x + fs * 0.3, by + h - 0.5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - fs * 0.3, by + h); ctx.lineTo(x, y); ctx.lineTo(x + fs * 0.3, by + h); ctx.stroke();
  ctx.fillStyle = '#333'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + w / 2, by + h / 2 + 0.5);
  return [bx, by, w, h];
}
function drawWorker(x, y, w) {   // x,y＝マスの中心（画面座標）。小さく表示
  const tgt = S.time - (w.vT || -9) < 0.4 ? 0.5 : 0;   // 縦の移動中は、マスの右の線へ（なめらかに寄せる）。v1.71：左→右（作業で座る側と同じ）
  const lr = BAL.walkH * TUNE.walk * Math.min(0.1, drawDt || 0.016);   // v1.11：寄せる速さは歩く速さと同じ（前は一瞬で半マス動いて「ビュン」となっていた）
  w.lx = (w.lx || 0) + clamp(tgt - (w.lx || 0), -lr, lr); if (Math.abs(w.lx) < 0.01) w.lx = 0;
  x += w.lx * cp;
  if (w.dog) { if (!(tripDog && tripDog.ph !== 'under')) drawDogWorker(x, y, w); return; }   // v3.15（v3.19：社員旅行で地上の犬になったら、地下の犬は描かない）
  const moving = w.path && w.path.length, working = w.state === 'work' || w.state === 'vend';   // v2.07：自販機の前でも、機械に乗っている時と同じ形
  const f = fpsCtl.lite >= 1 ? 0 : moving || working ? Math.floor(S.time / 0.17) % 2 : 1;   // 重い時は大の字（1枚）のまま動く
  const tired = w.stamina / maxStamina(w) < 0.25;
  drawWorkerSprite(x, y + cp * 0.48, cp * 0.42, f, tired ? 0.6 : 1, w.boss ? 1 : w.sup ? 2 : 0);
  if (w.bub) { if (performance.now() > w.bub.until) w.bub = null; else bubbles.push([x, y + cp * 0.48 - cp * 0.42 * 1.05, w.bub.text]); }   // 吹き出しは最後にまとめて描く
}
let bubbles = [];
function drawDogPose(m, cx, footY, flip, t, glow, flipV) {   /* v3.15：犬の絵（足もとの位置に）。地上の犬と同じ大きさ */
  const u = cp * 0.045, A = DOG_PIX[m], i = fpsCtl.lite >= 2 ? 0 : Math.floor((t === undefined ? S.time : t) / DOG_M[m].fr) % A.length, img = dogFrame(m, i);
  ctx.save(); ctx.imageSmoothingEnabled = false; if (glow) { ctx.shadowColor = 'rgba(40,44,52,.32)'; ctx.shadowBlur = u * 2.2 * Math.abs(ctx.getTransform().a || 1); }   // 乗り物の上は、地上の犬と同じうすい影（白い建物の前でも見えるように）
  ctx.translate(Math.round(cx), Math.round(footY - 9 * u)); if (flip) ctx.scale(-1, 1); if (flipV) { ctx.translate(0, 10 * u); ctx.scale(1, -1); }   // 上下反転（縦の坑道を上る時）
  ctx.drawImage(img, -5.5 * u, -u, img.width * u, img.height * u); ctx.restore();
}
function drawDogWorker(x, y, w) {   /* v3.15：手伝いの犬が歩く（黄色いヘルメット）。縦に歩く時は後ろ姿・エレベーターでは座る。地下では走らない */
  const L = DOG_LAST.get(w) || {}, dx = w.x - (L.x === undefined ? w.x : L.x), dy = w.y - (L.y === undefined ? w.y : L.y); let fd = L.fd || -1, fv = L.fv || 1; if (Math.abs(dx) > 0.0005) fd = Math.sign(dx); if (Math.abs(dy) > 0.0005) fv = Math.sign(dy);
  DOG_LAST.set(w, { x: w.x, y: w.y, fd, fv });   // fv：縦に動く向き（1＝下る・-1＝上る）
  const lift = S.elev[wKey(w)] && S.time - (w.elevT || -9) < 0.5, vert = S.time - (w.vT || -9) < 0.4, moving = w.path && w.path.length;
  const m = lift ? 'usit' : vert ? 'uvert' : moving ? 'uwalk' : 'usit', foot = y + cp * 0.48;
  drawDogPose(m, x, foot, m !== 'uvert' && fd > 0, moving || m === 'usit' ? S.time : 0, false, m === 'uvert' && fv < 0);   // 縦の坑道を上る時は上下反転（キノメノ「縦に歩く犬の向き上に上るときは上下反転」）
  if (w.bub) { if (performance.now() > w.bub.until) w.bub = null; else bubbles.push([x, foot - cp * 0.42, w.bub.text]); }
}
// 資源・製品のドット絵（16×16）。形ごとの型に、資源の色（ふち・本体・光）を塗る
const SPR_CACHE = new Map();
function shade(hex, k) {   // 明るく（k>0）・暗く（k<0）
  const n = parseInt(hex.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255];
  return '#' + ch.map(v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0')).join('');
}
const TOY_DOTS = [[4, 5, 2.2], [10.5, 4, 2], [7.5, 9, 2.4], [3.5, 11.5, 2], [12, 10, 2.2], [9.5, 13.5, 1.8], [13, 6.5, 1.5]], TOY_COL = ['#e8483c', '#f2c230', '#3fa0e0', '#5cc06a', '#d060c0', '#f08a30', '#40c8c0'];
function shapeMask(sh) {
  const m = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const X = x + 0.5, Y = y + 0.5;
    let on = false;
    if (sh === 'circle') on = ((X - 8) ** 2) / 34 + ((Y - 8.6) ** 2) / 26 <= 1 && !(x === 12 && y < 7);   // ごつごつした塊
    else if (sh === 'small') on = [[5, 10, 3], [11, 11, 2.6], [8, 6, 2.6]].some(([cx, cy, rr]) => (X - cx) ** 2 + (Y - cy) ** 2 <= rr * rr);
    else if (sh === 'rect') on = x >= 2 && x <= 13 && y >= 5 && y <= 11;
    else if (sh === 'bar') on = y >= 6 && y <= 11 && x >= 2 + (11 - y) * 0.5 && x <= 13 - (11 - y) * 0.5;
    else if (sh === 'square') on = x >= 3 && x <= 12 && y >= 3 && y <= 12;
    else if (sh === 'bone') on = (y >= 7 && y <= 8 && x >= 4 && x <= 11) || [[3.5, 5.6], [3.5, 9.6], [12, 5.6], [12, 9.6]].some(([cx, cy]) => (X - cx) ** 2 + (Y - cy) ** 2 <= 3.2);   // 骨（化石）
    else if (sh === 'toys') on = TOY_DOTS.some(([cx, cy, rr]) => (X - cx) ** 2 + (Y - cy) ** 2 <= rr * rr);   /* v2.65：スクイーズ（小さなおもちゃがばらばら） */
    else if (sh === 'coil') { const rr = Math.hypot(X - 8, Y - 8.5); on = (rr >= 3.2 && rr <= 5.6) || (x >= 12 && x <= 14 && y === 4); }   // 巻いたワイヤー
    else if (sh === 'gem') on = Math.abs(X - 8) * 1.05 + Math.abs(Y - 8) * (Y < 6.5 ? 2.2 : 0.95) <= 7 && Y > 2.5;
    else if (sh === 'pot') on = (y >= 7 && y <= 13 && ((X - 8) ** 2) / 30 + ((Y - 7) ** 2) / 42 <= 1) || (y === 6 && x >= 2 && x <= 13) || ((x === 1 || x === 14) && y >= 7 && y <= 8) || ((x === 0 || x === 15) && y === 7);   // 鍋（取っ手つき）
    else if (sh === 'plate') on = y >= 6 && y <= 10 && x >= 1 + (10 - y) * 0.6 && x <= 12 + (10 - y) * 0.6;   // 板（ななめから見た薄い板）
    else if (sh === 'mesh') on = x >= 2 && x <= 13 && y >= 2 && y <= 13 && ((x - 2) % 3 === 0 || (y - 2) % 3 === 0 || x === 13 || y === 13);   // 金網
    else if (sh === 'cutlery') on = (x === 4 && y >= 6 && y <= 14) || (y >= 2 && y <= 5 && (x === 3 || x === 5) ) || (y === 5 && x === 4) || ((X - 11) ** 2 / 4.5 + (Y - 4.5) ** 2 / 7 <= 1) || (x === 11 && y >= 7 && y <= 14);   // フォークとスプーン
    else if (sh === 'gear') { const rr = Math.hypot(X - 8, Y - 8), th = Math.atan2(Y - 8, X - 8); on = rr >= 2 && (rr <= 4.8 || (rr <= 6.8 && Math.cos(th * 8) > 0.25)); }   // 歯車
    else if (sh === 'jar') on = (x >= 6 && x <= 9 && y >= 2 && y <= 4) || (y === 2 && x >= 5 && x <= 10) || ((X - 8) ** 2 / 28 + (Y - 9.5) ** 2 / 22 <= 1);   // 陶器（つぼ）
    else if (sh === 'cup') on = (y >= 3 && y <= 11 && x >= 3 + (y - 3) * 0.3 && x <= 12 - (y - 3) * 0.3) || (y >= 12 && y <= 13 && x >= 7 && x <= 8) || (y === 14 && x >= 5 && x <= 10);   // 杯
    else if (sh === 'house') on = (y >= 1 && y <= 6 && Math.abs(X - 8) <= (y - 0.5) * 1.25) || (x >= 3 && x <= 12 && y >= 7 && y <= 14 && !(x >= 7 && x <= 8 && y >= 10));   // 家：屋根・壁・戸口
    else if (sh === 'window') on = x >= 2 && x <= 13 && y >= 2 && y <= 13;   // 窓ガラス
    else if (sh === 'glasses') { const r1 = Math.hypot(X - 4.5, Y - 9), r2 = Math.hypot(X - 11.5, Y - 9); on = (r1 >= 1.9 && r1 <= 3.3) || (r2 >= 1.9 && r2 <= 3.3) || (y === 8 && x >= 7 && x <= 8); }   // めがね
    else if (sh === 'bowl') on = y >= 6 && y <= 12 && ((X - 8) ** 2) / 42 + ((Y - 6) ** 2) / 40 <= 1;   // 器
    else if (sh === 'block') on = x >= 2 && x <= 13 && y >= 4 && y <= 12 && !((x >= 4 && x <= 6 || x >= 9 && x <= 11) && y >= 7 && y <= 9);   // 穴あきブロック
    else if (sh === 'wave') on = x >= 1 && x <= 14 && y >= 6 + Math.round(Math.sin(x / 1.6) * 1.2) && y <= 10 + Math.round(Math.sin(x / 1.6) * 1.2);   // 瓦（波形）
    else if (sh === 'hammer') on = (x >= 3 && x <= 12 && y >= 3 && y <= 6) || (x >= 7 && x <= 8 && y >= 7 && y <= 14);   // かなづち
    else if (sh === 'ring') { const rr = Math.hypot(X - 8, Y - 9.5); on = (rr >= 2.6 && rr <= 4.9) || Math.abs(X - 8) + Math.abs(Y - 3.5) <= 2.4; }   // 指輪
    else if (sh === 'shell') { const rr = Math.hypot(X - 8, Y - 8.5); on = rr <= 6 && !(rr > 1.5 && rr < 2.6 && Math.atan2(Y - 8.5, X - 8) > -1.2) && !(rr > 3.6 && rr < 4.4 && Math.atan2(Y - 8.5, X - 8) < 1.8); }   // アンモナイト（うず）
    else if (sh === 'haniwa') on = ((X - 8) ** 2 / 14 + (Y - 4.5) ** 2 / 10 <= 1) || (x >= 5 && x <= 10 && y >= 7 && y <= 14) || ((x === 3 || x === 12) && y >= 8 && y <= 10);   // 埴輪（目と口は下で黒く塗る）
    else if (sh === 'mummy') on = x >= 5 && x <= 10 && y >= 1 && y <= 14 && !(y === 1 && (x === 5 || x === 10));   // ミイラ（包帯は下で）
    else if (sh === 'pellet') on = [[5, 6], [10, 5], [7, 10], [11, 11], [4, 12]].some(([cx, cy]) => (X - cx) ** 2 + (Y - cy) ** 2 <= 4.2);   // 粒（プラスチック）
    else if (sh === 'bucket') on = (y >= 6 && y <= 13 && x >= 3 + (13 - y) * 0.25 && x <= 12 - (13 - y) * 0.25) || (y === 5 && x >= 2 && x <= 13) || ((x === 3 || x === 12) && y >= 2 && y <= 4) || (y === 2 && x >= 4 && x <= 11);   // バケツ（取っ手）
    else if (sh === 'rc') on = (x >= 2 && x <= 13 && y >= 7 && y <= 10) || (x >= 5 && x <= 10 && y >= 5 && y <= 6) || ((X - 4.5) ** 2 + (Y - 11.5) ** 2 <= 3.2) || ((X - 11.5) ** 2 + (Y - 11.5) ** 2 <= 3.2) || (x === 12 && y >= 2 && y <= 6);   // ラジコン（車輪とアンテナ）
    else if (sh === 'engine') on = (x >= 2 && x <= 13 && y >= 8 && y <= 13) || ((x >= 3 && x <= 5 || x >= 7 && x <= 9) && y >= 4 && y <= 7) || (x >= 11 && x <= 12 && y >= 3 && y <= 7);   // 機械（エンジン）
    else if (sh === 'lens') on = ((X - 8) ** 2) / 30 + ((Y - 8) ** 2) / 12 <= 1;   // レンズ（横から見た凸レンズ）
    else if (sh === 'board') on = x >= 2 && x <= 13 && y >= 3 && y <= 12 && !((x === 5 || x === 10) && y >= 5 && y <= 10 && y % 2 === 1);   // 板に部品（配電盤・パネル）
    else if (sh === 'scope') on = Math.abs((X - 8) - (Y - 8) * -1.1) <= 2.2 && X >= 2 && X <= 14 && Y >= 2 && Y <= 14 || (x >= 6 && x <= 9 && y >= 12 && y <= 14);   // 望遠鏡（ななめの筒）
    else if (sh === 'bottle') on = (x >= 4 && x <= 11 && y >= 5 && y <= 14 && !((x === 4 || x === 11) && (y === 5 || y === 14))) || (x >= 6 && x <= 9 && y >= 2 && y <= 4);   /* v2.75：入浴剤のびん */
    else if (sh === 'drum') on = x >= 4 && x <= 11 && y >= 2 && y <= 14 && !((x === 4 || x === 11) && (y === 2 || y === 14));   /* v2.74：ドラム缶 */
    else if (sh === 'crate') on = x >= 2 && x <= 13 && y >= 2 && y <= 13;   /* v2.66：木箱（v2.70：12×12の正方形） */
    else if (sh === 'bag') on = (((X - 8) ** 2) / 30 + ((Y - 10) ** 2) / 22 <= 1) || (x >= 6 && x <= 9 && y >= 2 && y <= 5);
    m.push(on);
  }
  return m;
}
function itemSprite(k, of) {
  if (!ITEMS[k]) { if (!itemSprite.warned) { itemSprite.warned = 1; console.warn('unknown item', k); } k = 'stone'; }   // 知らない資源でも画面が止まらないように
  if (of && !ITEMS[of]) of = undefined;
  const id = k + (of || '');
  if (SPR_CACHE.has(id)) return SPR_CACHE.get(id);
  const def = ITEMS[k], sh = def.s;
  const base = k === 'bag' ? '#cdbb8e' : def.c[0], line = k === 'bag' ? '#6d5f3c' : def.c[1];
  const mask = shapeMask(sh), c2 = document.createElement('canvas'); c2.width = c2.height = 16;
  const g = c2.getContext('2d'), at = (x, y) => x >= 0 && y >= 0 && x < 16 && y < 16 && mask[y * 16 + x];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!at(x, y)) continue;
    const edge = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1);
    let col = base;   // 枠線は付けない（拡大縮小しても線の太さがばらつかないように）
    if (!at(x - 1, y - 1) || (!edge && (at(x - 2, y) === false || at(x, y - 2) === false))) col = shade(base, 0.4);   // 左上の光
    if (!at(x + 1, y + 1) && at(x - 1, y)) col = shade(base, -0.22);                                        // 右下の影
    if (sh === 'rect' && !edge && y === 8) col = shade(base, -0.3);                                        // レンガの目地
    if (sh === 'gem' && !edge && (x === 8 || y === 6)) col = shade(base, 0.6);                             // 宝石の面
    if (sh === 'pot' && y === 6) col = shade(base, -0.35);                                                 // 鍋のふち
    if (sh === 'plate' && y === 10) col = shade(base, -0.3);                                               // 板の厚み
    if (sh === 'mummy' && (y % 3 === 0)) col = shade(base, -0.25);
    if (sh === 'window' && !(x === 2 || x === 13 || y === 2 || y === 13 || x === 7 || y === 7)) col = shade(base, 0.25); else if (sh === 'window') col = '#6a7480';   // 枠と十字の桟
    if (sh === 'house' && y <= 6) col = k === 'mansion' ? (y <= 3 ? '#f0d060' : '#c89a20') : '#8a4a2a';   /* v2.75：豪邸は金の屋根 */   // 屋根（瓦）
    if (sh === 'house' && y >= 9 && y <= 10 && (x === 4 || x === 5 || x === 10 || x === 11)) col = '#9fd0f0';   // 窓
    if (sh === 'bowl' && (x === y || x === y + 3) && !edge) col = '#ffd34d';   // 金継ぎの線                                         // 包帯の線
    if (sh === 'haniwa' && (((x === 6 || x === 9) && y === 4) || (x >= 7 && x <= 8 && y === 6))) col = '#2a1a10';   // 21：目と口は暗い穴（中が暗く見える）
    if (sh === 'ring' && Math.abs(x + 0.5 - 8) + Math.abs(y + 0.5 - 3.5) <= 2.4) col = y < 3 ? '#e8f8ff' : '#9fd6f0';   // 指輪の石
    if (sh === 'cup' && k === 'glass' && !edge) col = shade(base, 0.25);
    if (sh === 'toys') { let bi = 0, bd = 1e9; TOY_DOTS.forEach(([cx, cy], i) => { const d2 = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2; if (d2 < bd) { bd = d2; bi = i; } }); const tc = TOY_COL[bi]; col = !at(x - 1, y - 1) ? shade(tc, 0.4) : !at(x + 1, y + 1) ? shade(tc, -0.25) : tc; }   // 粒ごとに色                                  // ガラスは明るく
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  if (k === 'bag' && of) { g.fillStyle = ITEMS[of].c[0]; g.fillRect(6, 9, 4, 3); g.fillStyle = ITEMS[of].c[1]; g.fillRect(6, 12, 4, 1); }   // 中身の色
  if (k === 'bag') { g.fillStyle = line; g.fillRect(5, 5, 6, 1); }   // 袋のひも
  if (sh === 'bottle') { g.fillStyle = line; g.fillRect(5, 8, 6, 3); g.fillRect(6, 2, 4, 1); }   /* v2.75：びんのラベルとふた */
  if (k === 'mansion') { g.fillStyle = '#d4a82a'; g.fillRect(3, 7, 10, 1); g.fillRect(7, 1, 2, 1); }   /* 豪邸の金の縁 */
  if (sh === 'drum') { g.fillStyle = line; g.fillRect(4, 5, 8, 1); g.fillRect(4, 11, 8, 1); g.fillRect(6, 2, 2, 1); }   /* v2.74：缶の帯と口 */
  if (k === 'crate') { g.fillStyle = line; g.fillRect(2, 2, 12, 1); g.fillRect(2, 13, 12, 1); g.fillRect(2, 2, 1, 12); g.fillRect(13, 2, 1, 12); g.fillRect(3, 5, 10, 1); g.fillRect(3, 10, 10, 1); g.fillRect(5, 3, 1, 10); g.fillRect(10, 3, 1, 10); if (of) { g.fillStyle = ITEMS[of].c[0]; g.fillRect(6, 6, 4, 3); g.fillStyle = ITEMS[of].c[1]; g.fillRect(6, 9, 4, 1); } }   /* v2.72：□に#の板（すき間は無し）・まん中に中身の印（袋と同じ形） */   // 板の継ぎ目・中身の色（すき間から見える）
  SPR_CACHE.set(id, c2);
  return c2;
}
// くっついた山の絵（FPSが保てない時だけ使う）：資源の絵を重ねて作り、種類×大きさごとに1回だけ作って取っておく
const CLUMP_CACHE = new Map();
function clumpSprite(k, n) {
  const b = n >= 100 ? 2 : n >= 30 ? 1 : 0, id = k + ':' + b;
  if (CLUMP_CACHE.has(id)) return CLUMP_CACHE.get(id);
  const c2 = document.createElement('canvas'); c2.width = c2.height = 48;
  const g = c2.getContext('2d'); g.imageSmoothingEnabled = false;
  const num = [10, 22, 40][b], hgt = [0.35, 0.6, 0.9][b], spr = itemSprite(k);
  let seed = 7; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let i = 0; i < num; i++) {   // 下から積む（山の形：上ほど細い）
    const yv = Math.pow(rnd(), 1.4) * hgt, half = (1 - yv / Math.max(hgt, 0.01) * 0.7) * 0.42;
    const px = 24 + (rnd() * 2 - 1) * half * 48, py = 44 - yv * 40;
    g.drawImage(spr, Math.round(px - 8), Math.round(py - 8), 16, 16);
  }
  CLUMP_CACHE.set(id, c2);
  return c2;
}
function drawItemShape(it, x, y, scale) {
  if ((it.k === 'house' || it.k === 'mansion') && !it.noBig) scale *= scale >= 1 ? 2.4 : 1.6;   /* v2.73（41の続き）家は出てきた瞬間から大きい（コンベア・機械から出る所・機械の間は2.4倍、ヤード・トラック・フォークリフトの小さい絵は1.6倍） */
  const sz = cp * 0.42 * scale;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(itemSprite(it.k, it.of), Math.round(x - sz / 2), Math.round(y - sz / 2), sz, sz);
}
function drawBelt(x, y, s) {
  const [dx, dy] = DIRS[s.dir], cell = cp;
  const phase = (S.time * valOf(s)) % 0.5;
  ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.lineWidth = 1;
  ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 2, cell - 4, cell - 4); ctx.clip();
  for (let i = -1; i < 3; i++) {
    const t = (i * 0.5 + phase) * cell;
    ctx.beginPath();
    if (dx) { const lx = x + (dx > 0 ? t : cell - t); ctx.moveTo(lx, y + 2); ctx.lineTo(lx, y + cell - 2); }
    else { const ly = y + (dy > 0 ? t : cell - t); ctx.moveTo(x + 2, ly); ctx.lineTo(x + cell - 2, ly); }
    ctx.stroke();
  }
  ctx.restore();
}
function glyph(ch, x, y, color, size) {
  ctx.fillStyle = color; ctx.font = `bold ${Math.round(cp * size)}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(ch, x + cp / 2, y + cp / 2 + 1);
}
// ---- ドット絵（sprites.js。ドット編集ツールで直した物はブラウザに保存され、こちらが優先） ----
const SPRITE_DATA = (() => {
  const base = window.DF_SPRITES || { palette: {}, sprites: {} };
  let over = {};
  try { over = JSON.parse(localStorage.getItem('digfactory.sprites') || '{}'); } catch (e) { over = {}; }
  return { palette: Object.assign({}, base.palette, over.palette || {}), sprites: Object.assign({}, base.sprites, over.sprites || {}) };
})();
const SPR_CV = {};
function sprite(name) {
  if (SPR_CV[name] !== undefined) return SPR_CV[name];
  const rows = SPRITE_DATA.sprites[name];
  if (!rows) return (SPR_CV[name] = null);
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;   /* v2.78：横長の絵（監督詰所 32×16）も */
  const g = c.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => { const col = SPRITE_DATA.palette[ch]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } }));
  return (SPR_CV[name] = c);
}
function drawMachine(x, y, m) {
  if (MACHINES[m.m] && MACHINES[m.m].post) { const s2 = sprite('post2'); if (s2) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(s2, x, y, cp * 2, cp); ctx.restore(); return; } }   /* v2.78：監督詰所は横2マス */
  const cell = cp, sp = sprite(m.m);
  if (sp) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(sp, x, y, cell, cell); ctx.restore(); }
  else {
    ctx.fillStyle = THEME.machBg; ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
    ctx.strokeStyle = THEME.machLine; ctx.lineWidth = 1.5; ctx.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
    glyph(tx().glyph[m.m], x, y + cell * 0.02, THEME.machText, 0.38);
  }
  if (m.cur && m.type === 'machine' && !(fpsCtl.lite >= 2)) drawMachAnim(x, y, m);
  if ((MACHINES[m.m].valve || MACHINES[m.m].shower || (MACHINES[m.m].oilIn && !m.cur)) && !m.cur && (m.liq || 0) > 0) { ctx.fillStyle = THEME.gaugeBg; ctx.fillRect(x + 4, y + cell - 7, cell - 8, 3); ctx.fillStyle = THEME.pipe[m.lk || 'hot']; ctx.fillRect(x + 4, y + cell - 7, (cell - 8) * Math.min(1, m.liq / MACHINES[m.m].valve), 3); }   /* v2.74：バルブの中の量 */
  if (m.hold && m.hold.length && MACHINES[m.m].hop) { ctx.fillStyle = THEME.gaugeBg; ctx.fillRect(x + 4, y + cell - 7, cell - 8, 3); ctx.fillStyle = THEME.machProg; ctx.fillRect(x + 4, y + cell - 7, Math.max(1, (cell - 8) * m.hold.length / MACHINES[m.m].hop), 3); }   /* v2.67：ホッパーのたまり具合 */   // 加工中のアニメーション（重い時は止める）
  ctx.drawImage(cachedCell('mo' + m.dir, () => {   // 出口の矢印
    const [dx, dy] = DIRS[m.dir];
    ctx.translate(cp / 2 + dx * cp * 0.38, cp / 2 + dy * cp * 0.38); ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = THEME.machOut; ctx.beginPath(); ctx.moveTo(cp * 0.08, 0); ctx.lineTo(-cp * 0.05, -cp * 0.08); ctx.lineTo(-cp * 0.05, cp * 0.08); ctx.closePath(); ctx.fill();
  }), x, y, cell, cell);
  if (m.cur) {
    const def = MACHINES[m.m];
    ctx.fillStyle = THEME.gaugeBg; ctx.fillRect(x + 4, y + cell - 7, cell - 8, 3);
    ctx.fillStyle = THEME.machProg; ctx.fillRect(x + 4, y + cell - 7, (cell - 8) * m.prog / def.time, 3);
  }
}
// 加工中のアニメーション（点滅はさせず、形と動きで見せる）。速さは加工の速さ（作業員がいないとゆっくり）
const machPh = new WeakMap();
function drawMachAnim(x, y, m) {
  const cell = cp, ph = (machPh.get(m) || 0) + drawDt * valOf(m) * workFactor(m) * 6;
  machPh.set(m, ph % 6283);
  const cx = x + cell / 2, cy = y + cell / 2;
  ctx.save();
  const flame = (px, py, w, h) => {   // 炎：3本の舌が、高さだけゆらゆら変わる（明るさは変えない）
    for (let i = 0; i < 3; i++) {
      const hh = h * (0.65 + 0.35 * Math.sin(ph * 1.7 + i * 2.1)), fx = px + (i - 1) * w * 0.32;
      ctx.fillStyle = i === 1 ? '#ffd34d' : '#f08a3c';
      ctx.beginPath(); ctx.moveTo(fx - w * 0.18, py); ctx.lineTo(fx, py - hh); ctx.lineTo(fx + w * 0.18, py); ctx.closePath(); ctx.fill();
    }
  };
  switch (m.m) {
    case 'kiln': case 'smelter': flame(cx, y + cell * 0.86, cell * 0.42, cell * 0.22); break;
    case 'crusher': {
      for (const sx of [-1, 1]) { ctx.save(); ctx.translate(cx + sx * cell * 0.13, cy + cell * 0.08); ctx.rotate(sx * ph); ctx.strokeStyle = '#2b2b2e'; ctx.lineWidth = Math.max(1, cell * 0.04); ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * cell * 0.11, Math.sin(a) * cell * 0.11); } ctx.stroke(); ctx.restore(); }
      break;
    }
    case 'cutter': case 'drawer': case 'polisher': {
      ctx.save(); ctx.translate(cx + cell * 0.2, cy - cell * 0.16); ctx.rotate(ph * (m.m === 'polisher' ? 1.4 : 2));
      const r = cell * 0.11;
      ctx.fillStyle = m.m === 'polisher' ? '#bfe9ff' : '#d8d2c4'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2b2b2e'; ctx.lineWidth = Math.max(1, cell * 0.03);
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.moveTo(Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4); ctx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); } ctx.stroke();
      ctx.restore(); break;
    }
    case 'factory': {   // ハンマーが上下する
      const hy = cy - cell * 0.12 + Math.abs(Math.sin(ph * 1.2)) * cell * 0.12;
      ctx.fillStyle = '#2b2b2e'; ctx.fillRect(cx - cell * 0.02, y + cell * 0.12, cell * 0.04, hy - y - cell * 0.12); ctx.fillRect(cx - cell * 0.1, hy, cell * 0.2, cell * 0.08);
      break;
    }
    case 'washer': {    // 泡が上がる
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#6fa9d6'; ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) { const t = ((ph * 0.25 + i / 3) % 1), bx = cx + (i - 1) * cell * 0.16, by = y + cell * (0.78 - t * 0.5); ctx.beginPath(); ctx.arc(bx, by, cell * (0.03 + 0.02 * t), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      break;
    }
    case 'bagger': {    // 袋がゆれる
      ctx.save(); ctx.translate(cx, y + cell * 0.72); ctx.rotate(Math.sin(ph * 1.5) * 0.25);
      ctx.fillStyle = '#d8c9a0'; ctx.strokeStyle = '#6d5f3c'; ctx.lineWidth = 1; ctx.fillRect(-cell * 0.08, -cell * 0.16, cell * 0.16, cell * 0.16); ctx.strokeRect(-cell * 0.08, -cell * 0.16, cell * 0.16, cell * 0.16);
      ctx.restore(); break;
    }
    case 'atelier': {   // 小さな光が作業台のまわりを回る
      const a = ph * 1.2, px = cx + Math.cos(a) * cell * 0.18, py = cy + Math.sin(a) * cell * 0.1;
      ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.moveTo(px, py - cell * 0.06); ctx.lineTo(px + cell * 0.02, py); ctx.lineTo(px, py + cell * 0.06); ctx.lineTo(px - cell * 0.02, py); ctx.closePath(); ctx.fill();
      break;
    }
    case 'adit': {      // 横穴：資源が穴の奥から、こちらに向かって大きくなって出てくる
      const t = Math.min(1, Math.max(0, (m.prog / MACHINES.adit.time - 0.5) / 0.5));
      if (t > 0 && !photoMode) drawItemShape({ k: m.cur.k }, cx, cy + cell * 0.02, 0.15 + 1.05 * t * t);
      break;
    }
  }
  ctx.restore();
}
// エレベーター：マスの左右に縦のレールと、横の桟（ほかの物の上に重ねて描く）
function drawElev(x, y, mid) {
  const cell = cp, lw = Math.max(2, cell * 0.07);
  if (mid) { ctx.fillStyle = 'rgba(58,61,68,.55)'; ctx.fillRect(x + cell * 0.12, y, Math.max(1, lw * 0.5), cell); ctx.fillRect(x + cell * 0.88 - Math.max(1, lw * 0.5), y, Math.max(1, lw * 0.5), cell); return; }   // 途中の階：細いレールだけ
  ctx.fillStyle = 'rgba(40,44,52,.28)'; ctx.fillRect(x + cell * 0.12, y, cell * 0.76, cell);                 // 縦穴の影
  ctx.fillStyle = '#3a3d44'; ctx.fillRect(x + cell * 0.12, y, lw, cell); ctx.fillRect(x + cell * 0.88 - lw, y, lw, cell);   // レール
  ctx.fillStyle = '#f0a030'; for (let i = 0; i < 2; i++) { const yy = y + cell * (0.25 + i * 0.5); ctx.fillRect(x + cell * 0.12, yy, cell * 0.76, Math.max(1, lw * 0.5)); }   // 黄色の桟（目立つように）
  ctx.fillStyle = '#9aa0a8'; ctx.fillRect(x + cell * 0.5 - 0.5, y, 1, cell);                                  // ワイヤー
}
// エレベーターに乗っている作業員：作業員をちょうど囲む箱
function drawElevCar(px, footY) {
  const cell = cp, w = cell * 0.5, h = cell * 0.62;
  ctx.fillStyle = 'rgba(240,160,48,.25)'; ctx.fillRect(px - w / 2, footY - h, w, h);
  ctx.strokeStyle = '#3a3d44'; ctx.lineWidth = Math.max(1.5, cell * 0.05); ctx.strokeRect(px - w / 2, footY - h, w, h);
  ctx.fillStyle = '#f0a030'; ctx.fillRect(px - w / 2, footY - h, w, Math.max(2, cell * 0.06));
}
// 置く物の見本（設置中のカーソル位置）
function drawLamp(x, y, glow) {
  const cell = cp, cx = x + cell / 2, cy = y + cell * 0.18;
  if (glow) { const g2 = ctx.createRadialGradient(cx, cy, cell * 0.2, cx, cy, cell * 2.4); g2.addColorStop(0, 'rgba(255,220,150,.22)'); g2.addColorStop(1, 'rgba(255,220,150,0)'); ctx.fillStyle = g2; ctx.fillRect(cx - cell * 2.4, cy - cell * 2.4, cell * 4.8, cell * 4.8); }   // やわらかい光（一定）
  ctx.fillStyle = '#3a3d44'; ctx.fillRect(cx - cell * 0.02, y, cell * 0.04, cell * 0.1);
  ctx.fillStyle = '#5a5d64'; ctx.beginPath(); ctx.moveTo(cx - cell * 0.14, cy); ctx.lineTo(cx + cell * 0.14, cy); ctx.lineTo(cx + cell * 0.08, y + cell * 0.08); ctx.lineTo(cx - cell * 0.08, y + cell * 0.08); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(cx, cy + cell * 0.02, cell * 0.06, 0, Math.PI * 2); ctx.fill();
}
function drawGhost(x, y) {
  if (tool === 'lamp') { drawLamp(x, y, false); return; }
  if (tool.startsWith('dc_')) { ctx.save(); ctx.globalAlpha = 0.7; drawDeco(x, y, tool); ctx.restore(); return; }
  if (tool === 'vend') { ctx.imageSmoothingEnabled = false; ctx.drawImage(sprite('vend'), x, y, cp, cp); ctx.imageSmoothingEnabled = true; return; }
  if (isDrillTool(tool)) { drawDrill(x, y, { dir: 'down', tid: tool }); return; }
  if (tool === 'lab') { drawLabAt(x / cp, true); return; }
  if (isFacTool(tool)) { ctx.imageSmoothingEnabled = false; ctx.drawImage(sprite(tool), x, y, cp, cp); return; }

  if (tool === 'elev') { drawElev(x, y); return; }
  const gd = dir === 'auto' ? (tool === 'conv' ? autoDir(Math.round(x / cp), Math.round(y / cp)) : 'right') : dir;
  if (tool === 'machine') { drawMachine(x, y, { m: machSel, dir: gd, cur: null }); return; }
  if (!['conv', 'sort', 'sort2', 'tee', 'cross', 'tri', 'branch'].includes(tool)) return;
  drawBeltCell(x, y, { type: tool, dir: gd, filter: 'iron', side: 'left' }, 0, true);
}
// ドリルのドット絵（16×16・下向き）：上が本体、下が刃。掘っている時は刃の模様が回る
function makeDrillFrames(body, light) {
  return [0, 1].map(f => {
    const c2 = document.createElement('canvas'); c2.width = 16; c2.height = 16;
    const g = c2.getContext('2d'), px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
    const K = '#2b2b2e', S1 = '#c4c8cc', S2 = '#eef0f2', S3 = '#7a7e84';
    for (let y = 0; y <= 6; y++) for (let x = 1; x <= 14; x++) {          // 本体
      if ((y === 0 || y === 6) && (x === 1 || x === 14)) continue;
      const edge = y === 0 || y === 6 || x === 1 || x === 14;
      px(x, y, edge ? K : y === 1 || x === 2 ? light : body);
    }
    for (let x = 4; x <= 11; x++) px(x, 4, K);                             // 通気口
    const span = [[4, 11], [4, 11], [5, 10], [5, 10], [6, 9], [6, 9], [7, 8], [7, 8], [7, 8]];
    span.forEach(([a1, b1], i) => {                                        // 刃（らせん）
      const y = 7 + i;
      for (let x = a1; x <= b1; x++) px(x, y, x === a1 || x === b1 ? K : ((x + y + f) % 3 === 0 ? S2 : (x + y + f) % 3 === 1 ? S1 : S3));
    });
    return c2;
  });
}
const DRILL_FR = { run: makeDrillFrames(THEME.drill, '#f1a46a'), stuck: makeDrillFrames('#9a9a9a', '#c4c4c4') };
// アタックの動き（マスの大きさに対する前後のずれ）：当たった直後にぐっと前へ・すぐ戻り・次の直前にすっと引く
const drillIdle = s => !opOf(s) && unmannedOf(s) <= 0;   // v1.94：人がいなくて止まっているドリル
function drillPunch(s) {
  if (s.stuck || s.off || drillIdle(s) || fpsCtl.lite >= 2) return 0;
  const iv = drillIv(s), t = S.time - (s.hit || -99);
  if (t < 0 || t > iv * 1.5) return 0;
  if (t < 0.05) return 0.12 * (t / 0.05);                       // がっ
  if (t < 0.14) return 0.12 * (1 - (t - 0.05) / 0.09);          // 戻る
  if (t > iv - 0.12 && t < iv) return -0.07 * ((t - (iv - 0.12)) / 0.12);   // すっ（引く）
  return 0;
}
let dusts = [];   // 土の粒（保存しない）
function dust(tc, tr, dir, g) {
  const [dx, dy] = DIRS[dir], col = g.mat === 'rock' ? '#5a5d64' : g.mat === 'stone' ? '#9a958d' : '#8a6a48';
  for (let i = 0; i < 3; i++) dusts.push({ x: tc + 0.5 - dx * 0.45 + (Math.random() - 0.5) * 0.5 * (dy ? 1 : 0.3), y: tr + 0.5 - dy * 0.45 + (Math.random() - 0.5) * 0.5 * (dx ? 1 : 0.3),
    vx: -dx * (0.6 + Math.random()) + (Math.random() - 0.5), vy: -dy * (0.6 + Math.random()) + (Math.random() - 0.5) - 0.6, t0: performance.now(), col });
  if (dusts.length > 120) dusts.splice(0, dusts.length - 120);
}
function drawDust() {
  if (!dusts.length) return;
  const now = performance.now(), cell = cp;
  dusts = dusts.filter(d => now - d.t0 < 350);
  for (const d of dusts) {
    const t = (now - d.t0) / 1000;
    ctx.globalAlpha = 1 - t / 0.35; ctx.fillStyle = d.col;
    ctx.fillRect((d.x + d.vx * t) * cell - 1.5, (d.y + d.vy * t + 2 * t * t) * cell - 1.5, Math.max(2, cell * 0.06), Math.max(2, cell * 0.06));
  }
  ctx.globalAlpha = 1;
}
function drawDrill(x, y, s) {
  const still = s.stuck || s.off || drillIdle(s), cell = cp, fr = still ? DRILL_FR.stuck : DRILL_FR.run;   // v1.94：人がいなくて止まっている時も、停止と同じ見た目
  const k = findKey(s);
  if (k >= 0) { const [ox, oy] = drillShift(k, s), pu = drillPunch(s), [ddx, ddy] = DIRS[s.dir]; x += (ox + ddx * pu) * cell; y += (oy + ddy * pu) * cell; }
  const f = !still && S.time - (s.hit || -99) < 0.7 ? Math.floor(S.time * (opOf(s) ? 10 : 2.5)) % 2 : 0;   // 61：人がいない時はゆっくり回る
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.translate(x + cell / 2, y + cell / 2); ctx.rotate(ANGLE[s.dir]);
  ctx.drawImage(fr[f], -cell / 2, -cell / 2, cell, cell);
  ctx.fillStyle = '#2b2b2e'; ctx.fillRect(-cell * 0.16, -cell * 0.5, cell * 0.32, cell * 0.08);   // 41：後ろの出口（黒い口）
  ctx.fillStyle = '#6a6f78'; ctx.fillRect(-cell * 0.2, -cell * 0.5 + cell * 0.08, cell * 0.4, Math.max(1, cell * 0.03));   // 口のふち
  ctx.restore();
  if (s.tid === 'fdrill' || s.tid === 'adrill') {   // 種類の印（本体に小さく）
    ctx.fillStyle = '#ffffff'; ctx.font = `bold ${Math.round(cell * 0.2)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const [dx, dy] = DIRS[OPP[s.dir]];
    ctx.fillText(s.tid === 'fdrill' ? 'F' : 'A', x + cell / 2 + dx * cell * 0.28, y + cell / 2 + dy * cell * 0.28);
  }
}
// 事務所：レベルが上がるほど高く・立派に（レベル1＝小屋 → レベル5＝塔つきのビル）
const offFloors = lv => (lv < 5 ? [1, 1.6, 2, 2.6, 3.2][lv] : Math.min(6, 3.2 + 0.3 * (lv - 4)));   // 事務所の高さ（階）。レベル5の先も少しずつ高く
// 事務所の見た目が入っているマス（上の方をタップしても選べるように）
const officeTap = (c, r) => (c === OFFICE_C || c === OFFICE_C + 1) && r <= YARD_R && r >= YARD_R + 1 - Math.ceil(0.72 * offFloors(S.office.lv) + 0.1);
// 発進の動き（e＝発進してからの秒）：lift＝上がった高さ（マス。マイナスは沈む）・sx＝横のゆれ・fl＝火の長さ
// v3.19：少し浮いた所（HOV マス）で、犬が乗るまでゆれながら待つ。ascT＝上がり始めた秒（犬が乗るまで null）。地面が見えなくなったらエンディングの画面へ
let rocketSmoke = [], smokeT = 0, ascT = null, boostDone = false, endRoll = null, rocketRide = null;   // ノズルの煙 {x, y, t0, s}・rocketRide＝犬が乗る所（x：マス・y：画面）
const HOV = 0.45;
function launchPose(e) {
  if (e < 0.45) return { lift: -0.05 * (e / 0.45), sx: 0, fl: 0.2 };                                        // ぐっ（重さで沈む）
  if (e < 1.3) return { lift: -0.05, sx: Math.sin(e * 95) * 0.035, fl: 0.35 + 0.15 * Math.sin(e * 40) };    // ぶるぶる
  if (e < 1.7) return { lift: -0.05 + (HOV + 0.05) * ((e - 1.3) / 0.4), sx: 0, fl: 0.6 };                   // ぐぐっ（少し浮く）
  if (ascT === null || e < ascT) return { lift: HOV + 0.05 * Math.sin((e - 1.7) * 5), sx: Math.sin(e * 85) * 0.03, fl: 0.65 + 0.1 * Math.sin(e * 50) };   // 浮いたまま、ぶるぶる待つ（「早く！」）
  const u = e - ascT;
  return { lift: HOV + 0.12 * u + 0.32 * u * u, sx: Math.sin(e * 70) * 0.03 / (1 + u), fl: 0.9 + 0.35 * Math.sin(e * 33) };   // ぐぐーん！
}
const launchShake = e => { if (e > 0.45 && e < 1.3) return 1; if (e < 1.7) return 0; if (ascT === null || e < ascT) return 0.45; const u = e - ascT; return u < 2.45 ? 1 - Math.max(0, u - 1.05) / 1.4 : 0; };   // どどど（画面のゆれの強さ）
function drawOffice() {
  const e = launchT ? (performance.now() - launchT) / 1000 : -1;
  if (e < 0) { drawOffice0(); return; }
  if (ascT === null && e > 8) { ascT = e; if (tripDog) tripDog.ph = 'ride'; }   // 念のため：犬が来なくても8秒で上がる
  const P = launchPose(e), lift = P.lift;
  const cell = cp, x0 = OFFICE_C * cell + cell * 0.04, w = cell * 1.92, base = (YARD_R + 1) * cell;
  if (window.SND && !endRoll) {   // v3.19：ごおお（浮いて待つ間も鳴り続ける）と、上がり始めの どおおん
    const u = ascT === null ? -1 : e - ascT;
    SND.roar(e < 0.45 ? 0.35 : e < 1.7 ? 0.6 : u < 0 ? 0.7 : 1, u > 1 ? Math.min(1, (u - 1) / 3) * 0.6 : 0);
    if (u >= 0 && !boostDone) { boostDone = true; SND.se('rBoost'); }
  }
  if (e > 0.45) {   // 地面のけむり：ロケットの足もとから左右へもくもく広がる（灰色。光らせない）
    const cx = x0 + w / 2, gy = base - cell * 0.1;
    for (let i = 0; i < 14; i++) {
      const t0 = 0.45 + i * 0.28; if (e < t0) break;
      const a2 = e - t0, side = i % 2 ? 1 : -1, dist = Math.min(4.5, a2 * (1.4 + (i % 3) * 0.3)) * cell;   // 左右へ転がる
      const rr = cell * (0.22 + Math.min(0.55, a2 * 0.22)), al = Math.max(0, 0.6 - a2 * 0.12);
      ctx.fillStyle = `rgba(150,150,155,${al.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(cx + side * (w * 0.3 + dist), gy - rr * 0.35 - (i % 3) * cell * 0.05, rr, 0, Math.PI * 2); ctx.fill();
    }
  }
  // ノズルの煙：出てから少しずつ左右へ流れ、古い（下の）物から順に消える
  const now = e, tiltA = Math.min(0.14, Math.max(0, lift - 1) * 0.012), sxR = Math.max(0, lift - 1) * 0.08;   // 少し右に傾いて上がる
  if (e > 1.7 && lift < 9 && now - smokeT > 0.06) { smokeT = now; rocketSmoke.push({ x: (x0 + w / 2) / cell + P.sx + sxR + (Math.random() - 0.5) * 0.3, y: (base / cell) - lift + 0.2, t0: now, s: Math.random() < 0.5 ? -1 : 1 }); }   // 上昇の半分くらいまで
  rocketSmoke = rocketSmoke.filter(q => now - q.t0 < 4.2);
  for (const q of rocketSmoke) { const a2 = now - q.t0; const al = Math.max(0, 0.55 - a2 * 0.13); ctx.fillStyle = `rgba(160,160,165,${al.toFixed(3)})`; ctx.beginPath(); ctx.arc((q.x + q.s * a2 * 0.25) * cell, q.y * cell, cell * (0.28 + a2 * 0.12), 0, Math.PI * 2); ctx.fill(); }
  ctx.save(); ctx.translate(P.sx * cell + sxR * cell, -lift * cell); ctx.translate(x0 + w / 2, base); ctx.rotate(tiltA); ctx.translate(-(x0 + w / 2), -base); drawOffice0();
  drawRideDog(x0, base, cell, e, !!(tripDog && tripDog.ph === 'ride'));   // v3.19：窓のふちと、乗った犬
  rocketRide = { x: (x0 - cell * 0.16) / cell + P.sx + sxR, y: base - lift * cell - cell * 0.45 };
  const L = cell * P.fl;
  ctx.fillStyle = '#f0a040'; ctx.beginPath(); ctx.moveTo(x0 + w * 0.15, base); ctx.lineTo(x0 + w / 2, base + L); ctx.lineTo(x0 + w * 0.85, base); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.moveTo(x0 + w * 0.32, base); ctx.lineTo(x0 + w / 2, base + L * 0.6); ctx.lineTo(x0 + w * 0.68, base); ctx.closePath(); ctx.fill();
  ctx.restore();
  if (tripDog && tripDog.boardE !== undefined && e - tripDog.boardE < 1.8) drawBubble(rocketRide.x * cell, rocketRide.y - cell * 0.5, END_TXT[lang].safe);   // ギリギリセーフ！
}
// 78 空：たまに鳥の群れか飛行機が横切る（ドット絵の影絵。重ねずに1ドットずつ描く。羽は上下に動くだけ）
const PLANE_PIX = ['......x', 'xxxxxxx', '...x...'];   // 7×3：上空8000mの小さな影（左向きの絵を、右へ飛ぶ時は反転）
const BIRD_PIX = [['x...x', '.x.x.', '..x..'], ['.....', 'xx.xx', '..x..']];   // 羽ばたき2コマ
let skyFx = null;   // 19・20：タップした時の動き {n, kind, t0, x, y, text}
function skyPos() {   // 今飛んでいる物と、その位置（マス）。いなければ null
  const T0 = 45, ph = S.time % T0, n = Math.floor(S.time / T0), kind = n % 3 === 2 ? 'plane' : 'birds', dur = kind === 'plane' ? 14 : 18;
  if (ph > dur || launchT) return null;
  const rnd = seeded(300 + n), dir = rnd() < 0.5 ? 1 : -1, y0 = kind === 'plane' ? Math.min(YARD_R - 2.6, Math.max(camLim.y0 + hdrH / cp + 1.6, YARD_R - 5 - rnd() * 2.5)) : YARD_R - 2.2 - rnd() * 2.5, u = ph / dur;   // 飛行機はずっと高い所（ただし見える空の中。ヘッダーの下に隠れない）
  return { n, kind, dir, x: dir > 0 ? -2 + u * (COLS + 4) : COLS + 2 - u * (COLS + 4), y: y0 };
}
function skyTap(wx, wy) {   // 空の物をタップ
  const p = skyPos(); if (!p) return false;
  const L = tx().planeLines, pick = () => L[Math.floor(Math.random() * L.length)];
  if (skyFx && skyFx.n === p.n) {   // 逃げている飛行機をもう一度押す：またしゃべる（鳥はもう飛び去った）
    if (p.kind !== 'plane') return false;
    const e = S.time - skyFx.t0, cx = skyFx.x + skyFx.dir * e * 0.9, cy = skyFx.y - e * 0.7;
    if (Math.abs(wx - cx) > 1.4 || Math.abs(wy - cy) > 1) return false;
    skyFx.text = pick(); skyFx.textT = S.time; sfx('whoosh'); return true;
  }
  if (Math.abs(wx - p.x) > 1.4 || Math.abs(wy - p.y) > 1) return false;
  skyFx = { n: p.n, kind: p.kind, t0: S.time, textT: S.time, x: p.x, y: p.y, dir: p.dir, text: pick() };
  sfx(p.kind === 'plane' ? 'whoosh' : 'crow');   // v2.90：鳥は「かーかー」、飛行機は「しゅわー」
  return true;
}
function pix(rows, x, y, u, flip) { for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) if (rows[r][c] === 'x') ctx.fillRect(Math.round(x + (flip ? rows[r].length - 1 - c : c) * u), Math.round(y + r * u), Math.ceil(u), Math.ceil(u)); }
function drawSkyFliers() {
  const p = skyPos(); if (!p) return;
  const cell = cp, u = Math.max(1, cell * 0.035);
  ctx.fillStyle = '#5a626e';
  const fx = skyFx && skyFx.n === p.n ? skyFx : null, e = fx ? S.time - fx.t0 : 0;
  if (p.kind === 'plane') {
    let x = p.x * cell, y = p.y * cell;
    const up = Math.max(0.8, cell * 0.022);
    if (fx) { x = (fx.x + fx.dir * e * 0.9) * cell; y = (fx.y - e * 0.7) * cell; }   // 斜め上へ逃げる
    pix(PLANE_PIX, x - 3.5 * up, y - 1.5 * up, up, p.dir > 0);
    if (fx && S.time - (fx.textT ?? fx.t0) < 2.2) drawBubble(x, y - 2 * up, fx.text);   // しっぽの先は機体の真上。少しして消える（押すとまた）
  } else {
    for (let i = 0; i < 5; i++) {
      let bx = p.x - p.dir * i * 0.22 - p.dir * Math.abs(i - 2) * 0.05, by = p.y + Math.abs(i - 2) * 0.1 + Math.sin(S.time * 3 + i) * 0.03;
      if (fx) { const ang = (i / 5) * Math.PI * 2 + fx.n; bx += Math.cos(ang) * e * 1.6; by += (Math.sin(ang) - 0.8) * e * 1.2; }   // ばらばらに飛び去る
      pix(BIRD_PIX[Math.floor(S.time * (fx ? 14 : 7) + i) % 2], bx * cell - 2.5 * u, by * cell - 1.5 * u, u, false);
    }
  }
}
// ---- v3.13 地上の犬（キノメノ「地上に犬がうろうろしている。様々な動きをする。タップすると選択でき、プロフィール「犬」」・絵は参考画像/ぶるぶる犬）。見た目だけ・保存しない ----
const DOG_PIX = { walk: [['...........','...........','...........','...........','...x.......','..xx...x...','...xxxxx...','...x..xx...','...x...x...','...........'], ['...........','...........','...........','...........','...x.......','..xx...x...','...xxxxx...','...x..xx...','..x...x....','...........']], run: [['...........','...........','...........','...........','..x........','.xx....x...','..xxxxx....','..x..xx....','.x...x.....','...........'], ['...........','...........','...........','..x........','.xx........','..xxx......','.xx..xxx...','.....xx....','.....x.....','...........'], ['...........','...........','...........','.x.........','xx.........','.xxx.......','xx..xxxx...','.....xx....','......x....','...........'], ['...........','...........','...........','..x........','.xx........','..x.xxxx...','..xx.xxx...','.xx........','...........','...........'], ['...........','...........','...........','...........','..x........','.xx...x....','..xxxxx....','..x..xxx...','..x........','...........'], ['...........','...........','...........','...........','..x........','.xx...x....','..xxxxx....','...xxxx....','....x......','...........']], sit: [['...........','...........','...........','...........','...x.......','..xxx......','...xxx.....','...xxx.....','..x.xxxx...','...........'], ['...........','...........','...........','...........','...........','...x.......','..xxx......','...xxx.x...','..x.xxx....','...........']], tail: [['...........','...........','...........','...........','..x........','.xx....x...','..xxxxx....','..x..xx....','.x...x.....','...........'], ['...........','...........','...........','...........','..x........','.xx...x....','..xxxxx....','..x..xx....','.x...x.....','...........'], ['...........','...........','...........','...........','..x........','.xx....x...','..xxxxx....','..x..xx....','.x...x.....','...........'], ['...........','...........','...........','...........','..x........','.xx........','..xxxxxx...','..x..xx....','.x...x.....','...........']], shake: [['...........','...........','...........','..x........','.xx........','..x...x....','..xxxxx....','..x..xx....','..x...x....','...........'], ['...........','...........','...........','...........','..x........','.xx...x....','..x..xx....','..xxxxx....','..x..x.....','...........'], ['...........','...........','...........','...........','..x........','.xx...x....','..x..xx....','..xxxxx....','..x..x.....','...........'], ['...........','...........','...........','..x........','.xx........','..x...x....','..xxxxx....','..x..xx....','..x..x.....','...........'], ['...........','...........','...........','.x.x.......','x.x.x......','.x.x...x...','x.xxxxx....','..x...x....','..x....x...','...........'], ['...........','...........','...........','..x........','.x.x.......','x.x...x....','.xxxxxx....','..x...x....','..x....x...','...........'], ['...........','...........','...........','...........','..x........','.xx....x...','..xxxxx....','..x...x....','..x....x...','...........']], yay: [['...........','...........','...........','...........','..x........','.xx....x...','..xxxxx....','..x..xx....','.x...x.....','...........'], ['...........','...........','...........','..x........','.xx........','..xxx......','..x..xxx...','.x...xx....','.....x.....','...........']], jump: [['...........','...........','...........','...........','...x.......','..xx...x...','...xxxxx...','...x..xx...','...x...x...','...........'], ['...........','...........','...........','...........','...........','...x...x...','..xx..xx...','...xxxxx...','...x...x...','...........'], ['...........','...........','...........','...........','...........','...........','...x...x...','..xxx.xx...','...xxxx....','...........'], ['...........','...........','...........','...........','...........','...........','...x...x...','..xxx.xx...','...xxxx....','...........'], ['...........','...........','...x.......','..xx.......','...x.......','.xxxxx.....','....xxx....','......xx...','...........','...........'], ['...........','...x..xx...','...xxxx....','....xx.....','....x......','....xx.....','....xx.....','.....xx....','...........','...........'], ['.......x...','......xxx..','.......xxx.','........xx.','........xxx','........x.x','...........','...........','...........','...........'], ['...........','...........','...........','........x..','.........xx','.....x..xx.','....xxxxx..','.....xxx...','....x......','...........'], ['...........','...........','...........','...........','...........','...........','..x..x.....','.xxxxxx....','..xx.xxx...','...x.......'], ['...........','...........','...........','...........','...x.......','..xx....x..','...xxxxx...','...x..xx...','...x...x...','...........']], dig: [['...........','...........','...........','...........','...........','.......x...','....x.xx...','...xxxxx...','...xx..xx..','...........'],['...........','...........','...........','...........','...........','........x..','....x.xx...','...xxxxx...','..xx...xx..','...........']], uwalk: [['...........','...........','...........','...........','..yy.......','..xx...x...','...xxxxx...','...x..xx...','...x...x...','...........'],['...........','...........','...........','...........','..yy.......','..xx...x...','...xxxxx...','...x..xx...','..x...x....','...........']], uvert: [['...........','....x......','....x.x....','.....xx....','.....x.....','...xyyyx...','....xxx....','....xxx....','....x.x....','......x....'],['...........','......x....','....x.x....','....xx.....','.....x.....','...xyyyx...','....xxx....','....xxx....','....x.x....','....x......']], usit: [['...........','...........','...........','...........','...yy......','..xxx......','...xxx.....','...xxx.....','..x.xxxx...','...........'],['...........','...........','...........','...........','...........','...yy......','..xxx......','...xxx.x...','..x.xxx....','...........']] };   /* v3.14：dig＝ここほれわんわん。v3.15 用：uwalk・uvert・usit＝地下（黄色いヘルメット） */
const DOG_M = { walk: { fr: 0.2, sp: 0.32 }, run: { fr: 0.08, sp: 1.25 }, sit: { fr: 0.2 }, tail: { fr: 0.09 }, shake: { fr: 0.08 }, jump: { fr: 0.1 }, yay: { fr: 0.13 }, dig: { fr: 0.13 }, uwalk: { fr: 0.2, sp: 0.32 }, uvert: { fr: 0.13 }, usit: { fr: 0.14 } };   // fr＝1コマの秒数・sp＝歩く速さ（マス/秒）
const DOG_FR = new Map();
const dog = { x: OFFICE_C - 0.9, y: YARD_R + 0.7, dir: -1, mode: 'sit', t: 0, dur: 4, dog: true, on: 'ground', stay: 10, goal: null, hop: null, fork: null, hold: 0, digCD: 60 + Math.random() * 120, prize: null };   // v3.14：hold＝鳴いて止まっている残り秒・digCD＝次に掘るまで・prize＝掘り出した物（飛び出す絵）
function dogFrame(mode, i) {   // 白いドット（1ドット＝1px）。左向きの絵
  const id = mode + i; if (DOG_FR.has(id)) return DOG_FR.get(id);
  const rows = DOG_PIX[mode][i], c2 = document.createElement('canvas'); c2.width = rows[0].length + 2; c2.height = rows.length + 2; const g = c2.getContext('2d');   // まわりに1ドットずつ余白
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] !== '.') { g.fillStyle = r[x] === 'y' ? '#fdfa8a' : '#ffffff'; g.fillRect(x + 1, y + 1, 1, 1); } });   // y＝黄色いヘルメット（v3.15）
  DOG_FR.set(id, c2); return c2;
}
// dog.on：'ground'＝地面／'roof'＝事務所の屋上／'fork'＝フォークリフトの屋根の上／'in'＝事務所の中（階段をのぼり下り中・見えない）
const DOG_DOOR = () => OFFICE_C + 1.39, DOG_HATCH = () => OFFICE_C + 1.55;   // 事務所の出入り口・屋上の出入り口（マス）
const dogRoofOk = () => !launchT && !((sk('build') && S.opts.rocketDeco !== false) || tripTestOn);   // 屋上にロケットの飾りがある時は、のぼらない
function dogRange() { return dog.on === 'roof' ? [OFFICE_C + 0.3, OFFICE_C + 1.7] : [0.3, COLS - 0.3]; }   // 地上のはしからはしまで（敷地の外も。キノメノ「わりと自由に敷地の外も歩く」）・屋上は屋上の上だけ
const DOG_LAST = new WeakMap();   // 車などの前の位置（セーブに入らないよう、物には書かない）
const dogVel = obj => (DOG_LAST.get(obj) || {}).v || 0;
function dogCars(dt) {   // 地上を走っている物の [左端, 右端, 動く向き]（止まっている物はよけない）
  const o = [], add = (obj, a, b) => { const L = DOG_LAST.get(obj); const v = L && dt > 0 ? (obj.x - L.x) / dt : 0; DOG_LAST.set(obj, { x: obj.x, v }); if (Math.abs(v) > 0.05) o.push([a, b, Math.sign(v)]); };
  for (const car of S.cars || []) add(car, car.x, car.x + 0.62);
  for (const f of S.forks || []) add(f, f.x - 0.45, f.x + 0.45);
  if (licBus) add(licBus, licBus.x, licBus.x + 1.5);
  return o;
}
function dogRoofY() { return groundY() - cp * 0.72 * offFloors(S.office.lv) - cp * 0.07; }   // 屋上の床（画面の y）
function dogForkTop(f) { const s = cp * 0.42; return { x: f.x - (f.face || 1) * 0.0945, y: groundY() - s * 0.02 - s * 0.95 - Math.max(1, s * 0.06) / 2 }; }   // フォークリフトの運転席の屋根（x はマス・y は画面）
function dogFoot() {   // いま描く足もとの位置 [x（マス）, y（画面）]
  if (tripDog && tripDog.ph === 'jump') { const j = tripDog, k = ease(Math.min(1, j.jt / j.jd)), to = rocketRide || { x: j.x0, y: groundY() }; return [j.x0 + (to.x - j.x0) * k, groundY() + (to.y - groundY()) * k - Math.sin(Math.PI * k) * cp * 0.6]; }   // v3.19：ロケットのふちへ飛び乗る
  if (dog.hop) {   // とび乗る・とび降りる途中（ジャンプ回転の間に、なめらかに移る）
    const h = dog.hop, k = ease(dog.t / dog.dur), to = h.f ? dogForkTop(h.f) : { x: h.x1, y: groundY() };
    return [h.x0 + (to.x - h.x0) * k, h.y0 + (to.y - h.y0) * k - Math.sin(Math.PI * k) * cp * 0.25];
  }
  if (dog.on === 'fork' && dog.fork) { const p = dogForkTop(dog.fork); dog.x = p.x; return [p.x, p.y]; }
  if (dog.on === 'roof') return [dog.x, dogRoofY()];
  return [dog.x, groundY()];
}
function dogNext() {   // 次の動き（気まぐれ）
  const [lo, hi] = dogRange(), r = Math.random(), up = dog.on !== 'ground';
  if (dog.mode === 'dig' && dog.on === 'ground') { dogDug(); dog.mode = 'sit'; dog.t = 0; dog.dur = 3 + Math.random() * 3; return; }   // v3.14：掘り終わったら、ぽんと出して座る
  if (dog.on === 'ground' && dog.digCD <= 0 && !inTitle && !tut1On() && YARD_C >= 0) { dog.mode = 'dig'; dog.t = 0; dog.dur = 2.5 + Math.random() * 2; dog.digCD = 120 + Math.random() * 120; return; }   /* v3.14：たまに地面を掘る（平均3分に1回・数秒。キノメノ「犬、たまに地面を掘る」） */
  if (dog.on === 'ground' && dog.stay <= 0 && dogRoofOk() && Math.random() < 0.06) { dog.goal = DOG_DOOR(); dog.mode = 'walk'; dog.t = 0; dog.dur = 99; return; }   // たまに事務所の屋上へ（入口から入って、階段で）
  if (dog.on === 'roof' && (dog.stay <= 0 || !dogRoofOk())) { dog.goal = DOG_HATCH(); dog.mode = 'walk'; dog.t = 0; dog.dur = 99; return; }   // 屋上から帰る
  if (dog.on === 'fork') {   // フォークリフトの上：座る・しっぽ・ぶるぶる。止まっている時に、ときどき とび降りる
    if (dog.stay <= 0 && (Math.abs(dogVel(dog.fork)) < 0.05 || dog.stay < -8)) {   /* 止まった時に降りる（走りっぱなしの時は、8秒待って降りる） */ const p = dogForkTop(dog.fork); dog.hop = { x0: p.x, y0: p.y, x1: clamp(p.x + (Math.random() < 0.5 ? -0.3 : 0.3), 0.3, COLS - 0.3) }; dog.on = 'ground'; dog.fork = null; dog.stay = 10 + Math.random() * 20; dog.mode = 'jump'; dog.t = 0; dog.dur = DOG_PIX.jump.length * DOG_M.jump.fr; return; }   // 降りたら、しばらくは乗らない
    const m2 = r < 0.6 ? 'sit' : r < 0.9 ? 'tail' : 'shake'; dog.mode = m2; dog.t = 0; dog.dur = m2 === 'shake' ? DOG_PIX.shake.length * DOG_M.shake.fr * 2 : 2 + Math.random() * 4; return;
  }
  const m = r < 0.36 ? 'walk' : r < 0.6 ? 'sit' : r < 0.8 ? 'tail' : r < 0.89 ? (up ? 'walk' : 'run') : r < 0.96 ? 'shake' : 'jump';
  dog.mode = m; dog.t = 0;
  const home = dog.on === 'ground' ? (dog.x < S.landL ? 1 : dog.x > S.landR + 1 ? -1 : 0) : 0;   // 敷地の外にいる時は、7割は敷地のほうへ（帰ってこられるように）
  if (m === 'walk' || m === 'run') { dog.dir = dog.x < lo + 0.3 ? 1 : dog.x > hi - 0.3 ? -1 : home && Math.random() < 0.7 ? home : Math.random() < 0.5 ? -1 : 1; dog.dur = m === 'walk' ? (up ? 1 + Math.random() * 2 : 2 + Math.random() * 6) : 0.8 + Math.random() * 1.4; }
  else if (m === 'sit') dog.dur = 3 + Math.random() * 5;
  else if (m === 'tail') dog.dur = 1.5 + Math.random() * 2;
  else dog.dur = DOG_PIX[m].length * DOG_M[m].fr * (m === 'shake' ? 2 : 1);   // ぶるぶるは2回・ジャンプ回転は1回
}
function dogStep(dt) {
  dog.t += dt; dog.stay -= dt; dog.digCD -= dt;
  const cars = dogCars(dt);
  if (dog.on === 'in') {   // 事務所の中（階段）：少したったら、屋上か入口に出てくる
    if (dog.t >= dog.dur) { const toRoof = dog.inTo === 'roof' && dogRoofOk(); dog.on = toRoof ? 'roof' : 'ground'; dog.x = toRoof ? DOG_HATCH() : DOG_DOOR(); dog.stay = toRoof ? 20 + Math.random() * 40 : 15 + Math.random() * 30; dog.dir = toRoof ? -1 : 1; dog.mode = toRoof ? 'shake' : 'walk'; dog.t = 0; dog.dur = toRoof ? DOG_PIX.shake.length * DOG_M.shake.fr * 2 : 1.5; }
    return;
  }
  if (dog.hop) { if (dog.t >= dog.dur) { const h = dog.hop; dog.hop = null; if (h.f) { if (S.forks.includes(h.f)) { dog.on = 'fork'; dog.fork = h.f; dog.stay = 5 + Math.random() * 12; } else dog.on = 'ground'; } else dog.x = h.x1; dogNext(); } return; }
  if (dog.hold > 0) { dog.hold -= dt; dog.t -= dt; return; }   // v3.14：鳴いている間は一瞬止まる（キノメノ「犬鳴く時は一瞬とまる」）
  if (dog.on === 'fork' && (!dog.fork || !S.forks.includes(dog.fork))) { dog.on = 'ground'; dog.fork = null; dog.x = clamp(dog.x, 0.3, COLS - 0.3); }   // フォークリフトが売られた
  if (dog.on === 'roof' && !dogRoofOk() && !dog.goal) dogNext();
  const [lo, hi] = dogRange(), M = DOG_M[dog.mode];
  if (dog.on !== 'fork' && !dog.goal && (dog.x < lo - 0.01 || dog.x > hi + 0.01)) dog.x = clamp(dog.x, lo, hi);   // 土地が変わった時など
  if (dog.goal !== undefined && dog.goal !== null) {   // 出入り口まで歩く → 中へ（見えなくなる）
    dog.mode = 'walk'; const d = dog.goal - dog.x; dog.dir = Math.sign(d) || dog.dir;
    if (Math.abs(d) < 0.04) { dog.inTo = dog.on === 'roof' ? 'ground' : 'roof'; dog.on = 'in'; dog.goal = null; dog.t = 0; dog.dur = 3 + Math.random() * 3; return; }
    dog.x += dog.dir * Math.min(Math.abs(d), DOG_M.walk.sp * dt);
  } else if (dog.on === 'ground') {
    if (dog.mode !== 'run' && dog.mode !== 'jump' && dog.mode !== 'yay' && dog.mode !== 'dig' && performance.now() - (dog.fleeT || -1e9) > 3000) {   // 向かってくる車・フォークリフト・バス → 走ってよけるか、座ってやり過ごす。よけた後3秒は、もうよけない（行ったり来たりしない）
      for (const [a, b, v] of cars) {
        const gap = v > 0 ? dog.x - b : a - dog.x;   // 進む先にいる時の、前との距離
        if (gap < -0.3 || gap > 0.9) continue;
        const d = v;   // 逃げる時は、車と同じ向きへ
        dog.fleeT = performance.now();
        if (Math.random() < 0.35 && ((d < 0 && dog.x > lo + 0.6) || (d > 0 && dog.x < hi - 0.6))) { dog.mode = 'run'; dog.t = 0; dog.dir = d; dog.dur = 1.1; }
        else if (dog.mode !== 'sit') { dog.mode = 'sit'; dog.t = 0; dog.dur = 2 + Math.random() * 2; }   // 6割5分は、座ってやり過ごす（車は犬の手前を通る。キノメノ「逃げないで座ってやり過ごすパターンもほしい」）
        break;
      }
    }
    if ((dog.mode === 'sit' || dog.mode === 'tail' || dog.mode === 'walk') && dog.stay <= 0 && Math.random() < dt / 40) {   // 止まっているフォークリフトのそばにいたら、たまに屋根へとび乗る（キノメノ「たまにフォークリフトの天井に座っていることもある」）
      const f = (S.forks || []).find(o => Math.abs(o.x - dog.x) < 0.45 && Math.abs(dogVel(o)) < 0.05);
      if (f) { dog.hop = { x0: dog.x, y0: groundY(), f }; dog.mode = 'jump'; dog.t = 0; dog.dur = DOG_PIX.jump.length * DOG_M.jump.fr; return; }
    }
  }
  if (M.sp && dog.goal == null && dog.on !== 'fork') { dog.x += dog.dir * M.sp * dt; if (dog.x <= lo || dog.x >= hi) { dog.x = clamp(dog.x, lo, hi); if (dog.mode === 'walk') dog.dir = -dog.dir; else dog.t = dog.dur; } }
  if (dog.t >= dog.dur && dog.goal == null) dogNext();
  if (Math.random() < dt / 40) { sfx('wan', dog.x, dog.y); dog.hold = 0.6; }   // v3.13：まれに わんわん（平均40秒に1回。場所のある音：画面から遠いと小さく・外なら鳴らない。キノメノ「まれに画面上でもわんわんSE（位置のある音）」）
}
function dogDug() {   /* v3.14：掘り当てる物：土か石 90%・金 9%・めがね 0.9%・化石 0.1%。くわえて持って帰った（という設定で）置き場の山に入る。トラックが売りに行く */
  const r = Math.random(), k = r < 0.9 ? (Math.random() < 0.5 ? 'soil' : 'stone') : r < 0.99 ? 'gold' : r < 0.999 ? 'glasses' : 'fossil';
  S.yard.push({ k, rx: Math.random(), ry: Math.random() });
  dog.prize = { k, t: 0, x: dog.x + dog.dir * 0.25 };
  sfx('pop', dog.x, dog.y);
  if (k !== 'soil' && k !== 'stone') { const msg = tx().dogDig(tx().items[k]); say(msg, 5000, 'good'); addHist(msg); }
}
function dogUp() { return dog.on === 'roof' || dog.on === 'fork' || !!dog.hop || !!(tripDog && tripDog.ph === 'jump'); }
// v3.19：社員旅行の犬（キノメノ「作業員達が戻ってきている段階で画面の外へ自力移動。犬好きな人はあれ？犬は？と探し不安になる」「少し浮いた段階で犬が走ってきて飛び乗る。ギリギリセーフ！」）
// ph：under＝地下で手伝い中（戻るのを待つ）→ leave＝画面の左の端へ → look＝止まって振り返る → out＝画面の外へ → wait＝外で待つ（見えない）→ run＝発射で走ってくる → jump → ride＝ロケットに乗っている
let tripDog = null;
function tripDogStart() {
  if (followObj === dog) followObj = null;
  tripDog = { ph: S.workers.some(w => w.dog) ? 'under' : 'leave' };
  if (dog.on !== 'ground' || dog.hop || dog.goal != null) { const p = dog.on === 'fork' && dog.fork ? dog.fork.x : dog.on === 'in' || dog.on === 'roof' || dog.goal != null ? DOG_DOOR() : dog.x; dog.on = 'ground'; dog.hop = null; dog.goal = null; dog.fork = null; dog.x = p; }
  dog.hold = 0; dog.prize = null;
}
function tripDogBack() {   // 出発をやめた：犬も戻ってくる
  if (!tripDog) return;
  if (tripDog.ph !== 'under') { dog.on = 'ground'; dog.x = clamp(dog.x, 0.3, COLS - 0.3); dog.mode = 'walk'; dog.dir = 1; dog.t = 0; dog.dur = 3; dog.goal = null; }
  tripDog = null;
}
function tripDogStep() {
  const j = tripDog, now = performance.now(), dt = Math.min(0.3, (now - (j.last || now)) / 1000);   /* 画面が重い時（1秒に数回しか描けない）も、同じ速さで動く */ j.last = now; dog.t += dt;
  const vl = cam.x - offX / cp, e = launchT ? (now - launchT) / 1000 : -1;   // vl＝画面の左の端（マス）
  if (j.ph === 'under') { if (!S.workers.some(w => w.dog && w.state !== 'rest' && w.state !== 'off')) { dog.on = 'ground'; dog.x = DOG_DOOR(); j.ph = 'leave'; } return; }   // 手伝いの犬が休みに入ったら、事務所から出てくる
  if (j.ph === 'leave') {
    const tx0 = vl + 0.7, d = dog.x - tx0;
    if (dog.x < vl - 0.6) { j.ph = 'wait'; return; }
    if (d <= 0.05) { j.ph = 'look'; j.t = 0; dog.mode = 'sit'; dog.dir = 1; dog.t = 0; return; }   // 画面の端で止まって、一度だけ振り返る
    const run = d > 4; dog.mode = run ? 'run' : 'walk'; dog.dir = -1; dog.x -= Math.min(d, (run ? 1.6 : 0.6) * dt); return;
  }
  if (j.ph === 'look') { j.t += dt; if (j.t > 1.4) { j.ph = 'out'; dog.mode = 'walk'; dog.dir = -1; dog.t = 0; } return; }
  if (j.ph === 'out') { dog.mode = 'walk'; dog.dir = -1; dog.x -= 0.6 * dt; if (dog.x < vl - 0.8) j.ph = 'wait'; return; }
  if (j.ph === 'wait') {
    const x0 = Math.min(vl - 0.6, OFFICE_C - 3), tx = OFFICE_C - 0.3, v = Math.max(3.2, (tx - x0) / 1.8);
    if (e >= Math.max(1.2, 3.2 - (tx - x0) / v)) { dog.on = 'ground'; dog.x = x0; dog.mode = 'run'; dog.dir = 1; dog.t = 0; j.ph = 'run'; j.v = v; j.tx = tx; if (window.SND) SND.se('wan'); }   // 発射のぶるぶるの間に、左から全速力で（画面の広さによらず、発射から約3.2秒で着く＝浮いてから約2秒、ロケットが待つ）
    return;
  }
  if (j.ph === 'run') { dog.mode = 'run'; dog.x += j.v * dt; if (dog.x >= j.tx) { dog.x = j.tx; j.ph = 'jump'; j.jt = 0; j.jd = 0.5; j.x0 = dog.x; dog.mode = 'jump'; dog.t = 0; } return; }
  if (j.ph === 'jump') { j.jt += dt; if (j.jt >= j.jd) { j.ph = 'ride'; j.boardE = e; if (ascT === null) ascT = Math.max(e + 0.45, 2.15); if (window.SND) { SND.se('rLand'); SND.se('good', 0.8); } } return; }
}   // 屋上・フォークリフトの上・とび移り中は、手前に描く
function drawDog(front) {
  if (!S || photoMode) return;
  if (tripDog) { if (!front) tripDogStep(); if (tripDog && (tripDog.ph === 'under' || tripDog.ph === 'wait' || tripDog.ph === 'ride')) { dog.wx = undefined; return; } }   // v3.19：社員旅行の間（外で待つ・乗っている時は、ここでは描かない）
  else if (S.workers.some(w => w.dog)) { dog.wx = undefined; dog.prize = null; return; }   // v3.15：地下で手伝っている間は、地上にいない
  if (!front && !tripDog) dogStep(Math.min(0.1, drawDt || 0.016));
  if (front && dog.prize) {   // v3.14：掘り出した物が、ぽんと飛び出す（明るさは変えず、最後だけ薄くなって消える）
    const p = dog.prize; p.t += Math.min(0.1, drawDt || 0.016);
    if (p.t > 1.1) dog.prize = null;
    else { const h = Math.sin(Math.min(1, p.t / 0.8) * Math.PI) * 0.38; ctx.save(); if (p.t > 0.8) ctx.globalAlpha = Math.max(0, (1.1 - p.t) / 0.3); drawItemShape({ k: p.k }, p.x * cp, groundY() - (0.1 + h) * cp, 0.5); ctx.restore(); }
  }
  if (dog.on === 'in' || !!front !== dogUp()) return;
  const cell = cp, u = cell * 0.045, [fx, fy] = dogFoot(), x = fx * cell;
  dog.y = fy / cell - 0.15; dog.wx = fx; dog.wy = fy / cell;   // ついていく・タップ・鳴く場所
  if (x < -cell || x > (COLS + 1) * cell) return;
  const A = DOG_PIX[dog.mode], i = fpsCtl.lite >= 2 ? 0 : Math.floor(dog.t / DOG_M[dog.mode].fr) % A.length, img = dogFrame(dog.mode, i);
  ctx.save(); ctx.imageSmoothingEnabled = false;
  if ((dog.on === 'fork' || (dog.on === 'ground' && !dog.hop && ((fx > OFFICE_C - 0.15 && fx < OFFICE_C + 2.15) || (S.lab.built && fx > S.lab.c - 0.15 && fx < S.lab.c + 1.15))))) { ctx.shadowColor = 'rgba(40,44,52,.32)'; ctx.shadowBlur = u * 2.2 * Math.abs(ctx.getTransform().a || 1); }   // 白い事務所・研究所の前と、フォークリフトの上だけ、うすい影のぼかし（キノメノ「リフトに乗った時もシャドーが出るように」）。（キノメノ「縁はいらない。白い建物の上だけ、フワッと光彩（の影バージョン、薄く）」）
  ctx.translate(Math.round(x), Math.round(fy - 9 * u));
  if (dog.dir > 0) ctx.scale(-1, 1);
  ctx.drawImage(img, -5.5 * u, -u, img.width * u, img.height * u);
  ctx.restore();
}
function dogHit(wx, wy) { if (dog.on === 'in' || dog.wx === undefined) return false; return Math.abs(wx - dog.wx) < 0.38 && wy > dog.wy - 0.6 && wy < dog.wy + 0.15; }
function dogTap() {
  if (!dog.hop && dog.goal == null) { dog.mode = 'yay'; dog.t = 0; dog.dur = 1.8; }
  const c = S.col || (S.col = {}); if (!c['a:dog']) { c['a:dog'] = 1; colSync(); }
  openPop({ type: 'dog', c: Math.floor(dog.x), r: YARD_R });
}
function drawTutMark(x, y, w, h) {   /* v3.11：説明している物の赤い枠（動かない・明るさも変えない。白いふちで地面の上でも見える） */
  const lw = Math.max(2, cp * 0.06); ctx.save(); ctx.lineWidth = lw + 3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.strokeRect(x, y, w, h); ctx.lineWidth = lw; ctx.strokeStyle = '#e0402a'; ctx.strokeRect(x, y, w, h); ctx.restore();
}
function drawTutRoute(pts, col) {   /* v3.11：案内の道すじ（点線＋矢じり。動かない・明るさも変えない） */
  const cell = cp; ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(2, cell * 0.08); ctx.lineJoin = 'round'; ctx.setLineDash([cell * 0.16, cell * 0.11]);
  const lw = ctx.lineWidth, path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x * cell, y * cell) : ctx.moveTo(x * cell, y * cell)); };
  const [x1, y1] = pts[pts.length - 2], [x2, y2] = pts[pts.length - 1], a = Math.atan2(y2 - y1, x2 - x1), h = cell * 0.26;
  const head = () => { ctx.beginPath(); ctx.moveTo(x2 * cell, y2 * cell); ctx.lineTo(x2 * cell - h * Math.cos(a - 0.5), y2 * cell - h * Math.sin(a - 0.5)); ctx.lineTo(x2 * cell - h * Math.cos(a + 0.5), y2 * cell - h * Math.sin(a + 0.5)); ctx.closePath(); };
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = lw + 3; path(); ctx.stroke(); ctx.setLineDash([]); head(); ctx.stroke();   // 白いふち（コンベアの灰色の上でも見える）
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash([cell * 0.16, cell * 0.11]); path(); ctx.stroke(); ctx.setLineDash([]); head(); ctx.fill(); ctx.restore();
}
function drawTutFrames(x, y, w, h) {   // 64：枠は1本。少し大きくなったり戻ったりするだけ（明るさは変えない）   v1.70：v1.51 で誤って消していたのを戻す（無いと案内の「雇う」等で描画が止まり、事務所が消えた）
  const cell = cp, lw = Math.max(2, cell * 0.07), d = (0.5 + 0.5 * Math.sin(performance.now() / 260)) * cell * 0.08;
  if (performance.now() < tutShakeUntil) x += Math.sin(performance.now() / 22) * cell * 0.1;   // v1.90：違う所を押した時は、ぷるぷる
  ctx.save(); ctx.strokeStyle = 'rgba(208,102,31,.9)'; ctx.lineWidth = lw; ctx.strokeRect(x - d, y - d, w + d * 2, h + d * 2); ctx.restore();
}
function drawBossCar(x, base, kind) {   // 1マスの車（黒塗りの車か軽トラ）。前の席に赤いヘルメットが小さく見える
  const cell = cp, y = base;
  if (kind === 'sedan') {
    ctx.fillStyle = '#1c1c20'; ctx.fillRect(x, y - cell * 0.3, cell * 0.9, cell * 0.18); ctx.fillRect(x + cell * 0.18, y - cell * 0.44, cell * 0.5, cell * 0.15);
    ctx.fillStyle = '#7f9fb8'; ctx.fillRect(x + cell * 0.24, y - cell * 0.41, cell * 0.18, cell * 0.1); ctx.fillRect(x + cell * 0.46, y - cell * 0.41, cell * 0.18, cell * 0.1);
    ctx.fillStyle = '#d8402c'; ctx.fillRect(x + cell * 0.27, y - cell * 0.4, cell * 0.07, cell * 0.04);   // 赤いヘルメット（前の席）
  } else {
    ctx.fillStyle = '#eeeeea'; ctx.fillRect(x, y - cell * 0.4, cell * 0.32, cell * 0.28); ctx.fillStyle = '#d8d8d2'; ctx.fillRect(x + cell * 0.32, y - cell * 0.24, cell * 0.58, cell * 0.12);
    ctx.fillStyle = '#7f9fb8'; ctx.fillRect(x + cell * 0.04, y - cell * 0.36, cell * 0.2, cell * 0.1);
    ctx.fillStyle = '#d8402c'; ctx.fillRect(x + cell * 0.1, y - cell * 0.35, cell * 0.07, cell * 0.04);
  }
  ctx.fillStyle = '#2b2b2e'; for (const wx of [0.2, 0.72]) { ctx.beginPath(); ctx.arc(x + cell * wx, y - cell * 0.1, cell * 0.08, 0, Math.PI * 2); ctx.fill(); }
}
const OFF_ARROW = ['#..', '##.', '###', '##.', '#..'];   /* v2.52：キノメノのドット絵（▶ が左へ下がって戻る・4コマ×0.17秒） */
const OFF_TEXT = ['....##.##........', '###.#..#...##.##.', '#.#######..#..##.', '#.#.#..#.#.#..#..', '###.#..#.#.##.###'];
function drawOffSign(lx, by, cell) {
  const p = cell * 0.034; if (p < 0.8) return;   /* 小さすぎる時は描かない */
  const ax = [2, 1, 0, 2][Math.floor(performance.now() / 170) % 4], left = lx, top = by - 5 * p, q = p + 0.4;
  ctx.fillStyle = THEME.office.win;   /* v2.52：窓と同じ色 */
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 3; c++) if (OFF_ARROW[r][c] === '#') ctx.fillRect(left + (ax + c) * p, top + r * p, q, q);
    for (let c = 0; c < 17; c++) if (OFF_TEXT[r][c] === '#') ctx.fillRect(left + (6 + c) * p, top + r * p, q, q);
  }
}
function drawOffice0() {
  const cell = cp, T2 = THEME.office, lv = S.office.lv;
  const x = OFFICE_C * cell, base = groundY();   // v0.96：地面の線の上に建つ
  const floors = offFloors(lv);
  if (S.tut2 && (S.tut2.step === 'hire' || S.tut2.step === 'office')) {   // 案内：事務所をタップ
    const hh = cell * 0.72 * floors;
    drawTutFrames(x - cell * 0.04, base - hh - cell * 0.14, cell * 2.08, hh + cell * 0.14);
  }
  const w = cell * 1.92, x0 = x + cell * 0.04;   // いつも2マス幅
  const h = cell * 0.72 * floors, top = base - h;
  ctx.fillStyle = T2.wall; ctx.fillRect(x0, top, w, h);
  ctx.fillStyle = T2.wall2; ctx.fillRect(x0 + w * 0.82, top, w * 0.18, h);       // 影
  ctx.fillStyle = T2.roof; ctx.fillRect(x0 - cell * 0.04, top - cell * 0.07, w + cell * 0.08, cell * 0.09);   // 屋根（平ら）
  if ((sk('build') && (S.opts.rocketDeco !== false || launchT)) || tripTestOn) {   // 建造：屋上に▲、左右に羽（テストの時も）。v2.22：設定で隠せる（発進の時は出す）
    ctx.fillStyle = '#c0392b';
    ctx.beginPath(); ctx.moveTo(x0 - cell * 0.04, top - cell * 0.07); ctx.lineTo(x0 + w / 2, top - cell * 1.0); ctx.lineTo(x0 + w + cell * 0.04, top - cell * 0.07); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x0, base - h * 0.45); ctx.lineTo(x0 - cell * 0.42, base); ctx.lineTo(x0, base); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x0 + w, base - h * 0.45); ctx.lineTo(x0 + w + cell * 0.42, base); ctx.lineTo(x0 + w, base); ctx.closePath(); ctx.fill();
  }
  // 窓（階ごと）
  const rows = Math.max(1, Math.round(floors * 1.4)), cols = 3;
  ctx.fillStyle = T2.win;
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const wy = top + cell * 0.12 + i * (h - cell * 0.4) / rows;
    if (wy > base - cell * 0.45) continue;
    ctx.fillRect(x0 + w * (0.1 + j * 0.27), wy, w * 0.16, cell * 0.12);
  }
  ctx.fillStyle = T2.door; ctx.fillRect(x0 + w * 0.62, base - cell * 0.36, w * 0.17, cell * 0.36);   // 出入り口
  drawOffSign(x0 + w * 0.1, base - cell * 0.08, cell);
  ctx.fillStyle = THEME.lab.line; ctx.fillRect(x0, base - Math.max(1, cell * 0.02), w, Math.max(1, cell * 0.02));   /* v2.52：土台の線（草の上端に置くと、ふちの無い白い壁が埋まって見えるので） */   /* v2.52：左端（▶がいちばん左に来た時）を窓の左端にそろえる */   /* v2.52：1階の「▶office」（押せる所の目印） */
  if (lv >= 4) {   // 屋上のアンテナ
    ctx.strokeStyle = T2.roof; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x0 + w * 0.3, top - cell * 0.07); ctx.lineTo(x0 + w * 0.3, top - cell * 0.4); ctx.stroke();
  }
  // 43：事務所のレベルの印は出さない
  if (sk('garden')) {   // 屋上庭園：屋上が森に
    ctx.fillStyle = '#4f8a5b'; ctx.fillRect(x0, top - cell * 0.1, w, cell * 0.06);
    for (let i = 0; i < 5; i++) { const tx3 = x0 + w * (0.08 + i * 0.21), r3 = cell * (0.09 + 0.03 * ((i * 7) % 3)); ctx.fillStyle = i % 2 ? '#8fc07a' : '#4f8a5b'; ctx.beginPath(); ctx.arc(tx3, top - cell * 0.1 - r3 * 0.7, r3, 0, Math.PI * 2); ctx.fill(); }
  }
  if (sk('statue')) {   // 社長像：玄関の前（台の上に、赤いヘルメットの社長）
    const sx = x0 + w * 0.42, sb = base;
    ctx.fillStyle = '#9a958d'; ctx.fillRect(sx - cell * 0.1, sb - cell * 0.12, cell * 0.2, cell * 0.12);
    const gw = cell * 0.26 * (1 + (S.bossFat || 0));
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(GOLD_BOSS, sx - gw / 2, sb - cell * 0.12 - cell * 0.26, gw, cell * 0.26); ctx.restore();   // 金色
    const ph = (S.time % 7) / 7;   // 7秒に1回、0.8秒かけて出て消える
    if (ph < 0.12) { const a = Math.sin(ph / 0.12 * Math.PI) * 0.8, cx2 = sx + gw * 0.25, cy2 = sb - cell * 0.32, L = cell * 0.06, t2 = Math.max(1, cell * 0.015);
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#fff6c8'; ctx.fillRect(cx2 - L, cy2 - t2 / 2, L * 2, t2); ctx.fillRect(cx2 - t2 / 2, cy2 - L, t2, L * 2); ctx.restore(); }
    // v2.38：社長が現場にいない時、たまに像を拭いている（90秒に12秒。タオルを持った手だけ2コマで振る）
    const bz = bossOf();
    if (bz && !S.bossWork && (S.time % 90) < 12) {
      const bx = sx + gw * 0.5 + cell * 0.12, fr = Math.floor(S.time * 3) % 2;
      drawWorkerSprite(bx, sb, cell * 0.36, 0, 1, true);
      const u = Math.max(1, Math.round(cell * 0.03)), hx = bx - cell * 0.1 - (fr ? u * 2 : 0), hy = sb - cell * 0.22 - (fr ? u : 0);
      ctx.fillStyle = '#f2d2b0'; ctx.fillRect(hx, hy, u * 2, u * 2);   // 手
      ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - u * 2, hy - u, u * 2, u * 3);   // タオル（2ドット幅）
    }
  }
  const boss = bossOf();
  const car = S.bossCar;
  if (car) {   // 出かける車：事務所の前 → 左へ出ていく → しばらく → 戻ってくる
    const e2 = S.time - car.t0, go = 4, away = 25, x1 = x0 - cell * 0.2;
    let cx3 = null;
    if (e2 < go) cx3 = x1 - ease(e2 / go) * (x1 + cell * 2);
    else if (e2 < go + away) cx3 = null;
    else if (e2 < go * 2 + away) cx3 = -cell * 2 + ease((e2 - go - away) / go) * (x1 + cell * 2);
    else { S.bossCar = null; if (!car.paid && !catchBusy && !autoBusy) { car.paid = 1; if (Math.random() < 0.5 && S.money > 1000) spend(100, OFFICE_C + 1, YARD_R); else earn(100, OFFICE_C + 1, YARD_R); } }   /* v2.55：帰ってきた瞬間に謎の±100（お金が少ない時はプラスだけ） */
    if (cx3 !== null) { drawBossCar(cx3, base, car.kind); if (car.say && S.time - car.t0 < 2.6) bubbles.push([cx3 + cell * 0.4, base - cell * 0.62, car.say, true]); }   /* v2.55：出かける時の一言（車について画面の外へ） */
  }
  if (boss && boss.state === 'off' && !S.bossCar && Math.floor(S.time / 30) !== S.carRoll) {   // 30秒に1回、ときどき出かける
    S.carRoll = Math.floor(S.time / 30); if (Math.random() < 0.25 && !catchBusy && !autoBusy) { const L = tx().bossErrand; S.bossCar = { t0: S.time, kind: Math.random() < 0.5 ? 'sedan' : 'kei', say: L[Math.floor(Math.random() * L.length)] }; sfx('horn', OFFICE_C + 1, YARD_R); }
  }
  if (boss && boss.state === 'off' && !(S.bossCar && S.time - S.bossCar.t0 > 0.3) && !(sk('statue') && (S.time % 90) < 12)) {   // v2.38：像を拭いている間は、ここには描かない
    const ph = Math.floor(S.time / 25) % 3;   // 25秒ごとに：屋上（2回）か、窓
    if (ph < 2) {   // 屋上をうろうろ
      const u = (Math.sin(S.time * 0.35 + ph) + 1) / 2, bx = x0 + w * (0.12 + u * 0.76);
      drawWorkerSprite(bx, top - cell * 0.07, Math.round(cell * 0.4), Math.floor(S.time / 0.25) % 2, 1, true);
    } else {        // 窓から顔を出す（いちばん上の段・まん中の窓）
      const wy = top + cell * 0.12, wx = x0 + w * (0.1 + 0.27) + w * 0.08, s2 = Math.max(4, Math.round(cell * 0.16));
      if (!photoMode) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(BOSS_FR[1], 3, 0, 2, 2, Math.round(wx - s2 / 2), Math.round(wy + cell * 0.12 - s2), s2, s2); ctx.restore(); }
    }
  }
  // 45：「i×人数」は出さない（中の様子は事務所の断面図で見る）
}
// 研究所：1マスの小さな建物（地上のどこでも）
function drawLab() { if (S.lab.built) drawLabAt(S.lab.c, false); }
// パイプ：つながっている向きへ管をのばす。地上につながって流れていれば、中に液体の色
// v1.79：飾り。マスの左下寄りに小さく描く（コンベアは真ん中・パイプは左上・作業員は右）。光らせない
function drawDecos(out) {
  for (const [ks, id] of Object.entries(S.decos || {})) { const k = +ks, c = cOf(k), r = rOf(k); if (out(c, r)) continue; drawDeco(c * cp, r * cp, id); }
}
function drawDeco(x, y, id) {
  const u = cp / 16, P = (px, py, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x + px * u, y + py * u, w * u, h * u); };
  switch (id) {
    case 'dc_fan': { P(4, 11, 1, 3, '#5a626e'); P(2, 14, 5, 1, '#5a626e'); P(1, 3, 7, 8, '#7a8a96'); P(2, 4, 5, 6, '#cfd8de');   // 送風機（羽根はゆっくり回る。光らない）
      const f = Math.floor(animT * 1000 / 160) % 2; if (f) { P(4, 4, 1, 6, '#5a7a8a'); P(2, 7, 5, 1, '#5a7a8a'); } else { P(2, 4, 1, 1, '#5a7a8a'); P(3, 5, 1, 1, '#5a7a8a'); P(5, 8, 1, 1, '#5a7a8a'); P(6, 9, 1, 1, '#5a7a8a'); P(6, 4, 1, 1, '#5a7a8a'); P(5, 5, 1, 1, '#5a7a8a'); P(3, 8, 1, 1, '#5a7a8a'); P(2, 9, 1, 1, '#5a7a8a'); }
      P(4, 6, 1, 2, '#3a3d44'); break; }
    case 'dc_board': P(3, 10, 1, 5, '#6a4a2a'); P(6, 10, 1, 5, '#6a4a2a'); P(1, 3, 8, 7, '#6a4a2a'); P(2, 4, 6, 5, '#2f5d46'); P(3, 5, 4, 1, '#e8efe8'); P(3, 7, 3, 1, '#e8efe8'); P(6, 7, 1, 1, '#e8c34a'); break;   // v2.23 説明板（黒板に字と図）
    case 'dc_flag': P(2, 4, 1, 11, '#7a7f88'); P(3, 4, 5, 3, '#d8402c'); P(3, 7, 3, 1, '#d8402c'); break;   // 旗
    case 'dc_sign': P(4, 9, 1, 6, '#8a5a2b'); P(1, 5, 7, 5, '#c98a4a'); P(1, 5, 7, 1, '#8a5a2b'); P(1, 9, 7, 1, '#8a5a2b'); P(2, 7, 5, 1, '#e8c98f'); break;   // 看板（文字なし）
    case 'dc_plant': P(2, 12, 5, 3, '#b05a2a'); P(3, 15, 3, 1, '#8a4420'); P(2, 8, 2, 4, '#4f9a3a'); P(4, 6, 2, 6, '#5fb04a'); P(6, 9, 2, 3, '#4f9a3a'); break;   // 植木鉢
    case 'dc_bench': P(1, 11, 8, 1, '#a8703a'); P(1, 9, 8, 1, '#a8703a'); P(2, 12, 1, 3, '#6a4520'); P(7, 12, 1, 3, '#6a4520'); break;   // ベンチ
    case 'dc_photo': P(1, 5, 7, 6, '#3a3a40'); P(2, 6, 5, 4, '#e6eef2'); P(4, 7, 1, 1, '#e7b48a'); P(3, 8, 3, 2, '#4a7ab8'); break;   // 社員の写真
    case 'dc_ore': P(1, 8, 8, 1, '#8a5a2b'); P(1, 12, 8, 1, '#8a5a2b'); P(1, 8, 1, 7, '#6a4520'); P(8, 8, 1, 7, '#6a4520'); P(2, 6, 2, 2, '#ffd34d'); P(5, 6, 2, 2, '#7ad0e0'); P(3, 10, 2, 2, '#c8ccd2'); P(6, 10, 2, 2, '#d0661f'); break;   // 鉱石の標本棚
    case 'dc_cart': P(1, 9, 8, 4, '#7a7f88'); P(1, 9, 8, 1, '#5a5e66'); P(2, 13, 2, 2, '#2b2b2e'); P(6, 13, 2, 2, '#2b2b2e'); P(2, 7, 2, 2, '#8a6a4a'); P(4, 7, 3, 2, '#a07a52'); break;   // トロッコの飾り
    case 'dc_elight': P(1, 2, 6, 3, '#2f9a5a'); P(2, 3, 4, 1, '#e8f6ee'); break;   // 非常灯（いつもついている。点滅しない）
    case 'dc_ladder': P(1, 1, 1, 15, '#8a5a2b'); P(5, 1, 1, 15, '#8a5a2b'); for (let i = 3; i < 16; i += 4) P(2, i, 3, 1, '#a8703a'); break;   // はしご
    case 'dc_fence': P(0, 10, 9, 1, '#a8703a'); P(0, 13, 9, 1, '#a8703a'); P(1, 9, 1, 7, '#8a5a2b'); P(7, 9, 1, 7, '#8a5a2b'); break;   // 柵
  }
}
// v1.72：パイプは細く、マスの左上寄せ（コンベアは真ん中・作業員はマスの右を歩く）。中を流れている時だけ、液体が動いて見える
const effLayer = () => (!S || !S.unlock || !S.unlock.pipe ? 0 : tool === 'pipe' || tool === 'pipex' || tool === 'pipeRm' ? 2 : ((S.opts && S.opts.layer) || 0));   /* v2.80：0＝両方・1＝機械・2＝パイプ（パイプの道具を持つ間はパイプ） */
const PIPE_O = 0.16;   // 節の位置（マスの左上からの割合）
function drawPipes(out, alpha, part) {   // v2.80：辺の上の管・立体交差・建物へのつなぎ（短い＝）。part：'low'＝地上の施設へのつなぎ以外／'top'＝それだけ（施設の絵の上に）
  const cell = cp, w = Math.max(4, cell * 0.16), pn = pipeNets(), t = animT;
  const vis = v => { const c = vcOf(v), r = vrOf(v); return !(out(c, r) && out(c - 1, r - 1)); };
  const segs = [], joints = new Set(), top = part === 'top';
  if (!top) for (const ks of Object.keys(S.pe || {})) {
    const e = +ks, a = eA(e), b = eB(e); if (!vis(a) && !vis(b)) continue;
    const net = pn.at.get(a), da = net && net.dist.get(a), db = net && net.dist.get(b);
    segs.push([vcOf(a) * cell, vrOf(a) * cell, vcOf(b) * cell, vrOf(b) * cell, net, da !== undefined && db !== undefined && da < db ? -1 : 1]); joints.add(a); joints.add(b);
  }
  const pxs = top ? [] : Object.keys(S.px || {}).map(Number).filter(vis);
  for (const v of pxs) {   // 縦の腕（下になる方）は線と一緒に描く
    const [a, b, c2, d] = pxEnds(v), net = pn.at.get(a), da = net && net.dist.get(a), db = net && net.dist.get(b);
    segs.push([vcOf(a) * cell, vrOf(a) * cell, vcOf(b) * cell, vrOf(b) * cell, net, da !== undefined && db !== undefined && da < db ? -1 : 1]);
    for (const q of [a, b, c2, d]) joints.add(q);
  }
  for (const q of pn.touch) {   // 建物の角から、建物の方へ短い＝（つながっている印）
    if (!vis(q.v) || (part && (q.by < SKY) !== top)) continue;
    if (q.use && q.net.kind && !q.use.includes(q.net.kind)) continue;   /* v2.81：中身が決まった管は、その液体を使う建物にだけ＝を出す（となりの施設と角を分け合う時） */
    const x0 = vcOf(q.v), y0 = vrOf(q.v), dx = q.bx - x0, dy = q.by - y0, L = Math.hypot(dx, dy) || 1, k = 0.34 / L;
    segs.push([x0 * cell, y0 * cell, (x0 + dx * k) * cell, (y0 + dy * k) * cell, q.net, q.cons ? 1 : -1]);
  }
  const line = (a, col, wd) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[2], a[3]); ctx.stroke(); };
  ctx.save(); ctx.lineCap = 'butt'; if (alpha !== undefined) ctx.globalAlpha = alpha;
  for (const a of segs) line(a, THEME.pipe.line, w + 2);
  for (const a of segs) line(a, THEME.pipe.body, w);
  // 中身：種類が決まった管は液体の色。流れている時は、粒（お湯＝丸い泡・石油＝琥珀色の四角）がゆっくり動く。光らせない
  for (const a of segs) {
    const net = a[4]; if (!net || !net.kind || net.mixed) continue;
    line(a, THEME.pipe[net.kind], w * 0.56);
    if (!net.flow || (alpha !== undefined && alpha < 1)) continue;
    const len = Math.hypot(a[2] - a[0], a[3] - a[1]); if (len < 1) continue;
    const step = cell * 0.32, ph = (t * cell * 0.45) % step;
    ctx.fillStyle = net.kind === 'hot' ? 'rgba(235,250,255,.95)' : 'rgba(222,168,84,.95)';
    for (let d = ph; d < len; d += step) {
      const d2 = a[5] < 0 ? len - d : d, px = a[0] + (a[2] - a[0]) * d2 / len, py = a[1] + (a[3] - a[1]) * d2 / len;
      if (net.kind === 'hot') { ctx.beginPath(); ctx.arc(px, py, w * 0.2, 0, Math.PI * 2); ctx.fill(); }
      else ctx.fillRect(px - w * 0.18, py - w * 0.18, w * 0.36, w * 0.36);
    }
  }
  for (const v of pxs) {   // 立体交差：横の腕が縦の腕をまたぐ（影と継ぎ目で上下が分かる）
    const c = vcOf(v) * cell, r = vrOf(v) * cell, nh = pn.at.get(pxEnds(v)[2]);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(c - w * 1.2, r - w / 2 - 3, w * 2.4, w + 6);
    ctx.fillStyle = THEME.pipe.line; ctx.fillRect(c - cell, r - w / 2 - 1, cell * 2, w + 2); ctx.fillStyle = THEME.pipe.body; ctx.fillRect(c - cell, r - w / 2, cell * 2, w);
    if (nh && nh.kind && !nh.mixed) { ctx.fillStyle = THEME.pipe[nh.kind]; ctx.fillRect(c - cell, r - w * 0.28, cell * 2, w * 0.56); }
    ctx.fillStyle = THEME.pipe.joint; ctx.fillRect(c - w * 1.25, r - w / 2 - 1, w * 0.35, w + 2); ctx.fillRect(c + w * 0.9, r - w / 2 - 1, w * 0.35, w + 2);
  }
  for (const v of joints) {   // 端の□（ここで重なるとつながる）
    if (!vis(v)) continue; const x0 = vcOf(v) * cell, y0 = vrOf(v) * cell;
    ctx.fillStyle = THEME.pipe.line; ctx.fillRect(x0 - w * 0.7, y0 - w * 0.7, w * 1.4, w * 1.4); ctx.fillStyle = THEME.pipe.joint; ctx.fillRect(x0 - w * 0.5, y0 - w * 0.5, w, w);
  }
  ctx.restore();
}
function drawPipeGhost() {   // v2.80：置く前の見本（辺・交差）。パイプ撤去は、外れる所を白く囲む
  if (!hover || hover.wx === undefined) return;
  const cell = cp, w = Math.max(4, cell * 0.16);
  ctx.save(); ctx.lineCap = 'butt';
  const bar = (ax, ay, bx, by) => { for (const [cl, wd] of [[THEME.pipe.line, w + 2], [THEME.pipe.body, w]]) { ctx.strokeStyle = cl; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(ax * cell, ay * cell); ctx.lineTo(bx * cell, by * cell); ctx.stroke(); } };
  const mark = (ax, ay, bx, by) => { ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = w + 8; ctx.beginPath(); ctx.moveTo(ax * cell, ay * cell); ctx.lineTo(bx * cell, by * cell); ctx.stroke(); };
  if (tool === 'pipeRm') {
    const h = pipeNear(hover.wx, hover.wy, 0.22);
    if (h && h.x !== undefined) { const c = vcOf(h.x), r = vrOf(h.x); mark(c, r - 1, c, r + 1); mark(c - 1, r, c + 1, r); }
    else if (h) { const a = eA(h.e), b = eB(h.e); mark(vcOf(a), vrOf(a), vcOf(b), vrOf(b)); }
    else if (pipeRmCenter(hover.wx, hover.wy)) for (const e of cellEdges(Math.floor(hover.wx), Math.floor(hover.wy))) if (S.pe[e]) { const a = eA(e), b = eB(e); mark(vcOf(a), vrOf(a), vcOf(b), vrOf(b)); }
  } else {
    ctx.globalAlpha = 0.6;
    if (tool === 'pipex') { const c = Math.round(hover.wx), r = Math.round(hover.wy); bar(c, r - 1, c, r + 1); bar(c - 1, r, c + 1, r); }
    else { const e = pipeEdgeAt(hover.wx, hover.wy, pipeAxis()), a = eA(e), b = eB(e); bar(vcOf(a), vrOf(a), vcOf(b), vrOf(b)); for (const v of [a, b]) { ctx.fillStyle = THEME.pipe.joint; ctx.fillRect(vcOf(v) * cell - w * 0.5, vrOf(v) * cell - w * 0.5, w, w); } }
  }
  ctx.restore();
}
function drawPipeIcon(x, y, cross, ghost) {
  const cell = cp, w = Math.max(3, cell * (ghost ? 0.13 : 0.16)), x0 = x + cell * (ghost ? PIPE_O : 0.5), y0 = y + cell * (ghost ? PIPE_O : 0.5);
  ctx.save(); if (ghost) ctx.globalAlpha = 0.7;
  const bar = (vx) => { ctx.fillStyle = THEME.pipe.line; if (vx) ctx.fillRect(x0 - w / 2 - 1, y, w + 2, cell); else ctx.fillRect(x, y0 - w / 2 - 1, cell, w + 2); ctx.fillStyle = THEME.pipe.body; if (vx) ctx.fillRect(x0 - w / 2, y, w, cell); else ctx.fillRect(x, y0 - w / 2, cell, w); };
  bar(true); if (cross) bar(false);
  ctx.restore();
}
// よその土地：地下は暗く、土地の境目に柵
function drawLand(g0, r1) {
  const cell = cp;
  ctx.fillStyle = THEME.otherLand;
  for (let c = 0; c < COLS; c++) if (!owned(c)) ctx.fillRect(c * cell, g0 * cell, cell, (r1 - g0 + 1) * cell);
  ctx.fillStyle = THEME.fence;
  for (const fx of [S.landL, S.landR + 1]) {
    if (fx <= 0 || fx >= COLS) continue;
    const x = fx * cell, top = (YARD_R + 0.55) * cell;
    ctx.fillRect(x - 1.5, top, 3, SKY * cell - top);                                   // 杭（v0.97：横木はなし）
  }
}
// 橋：地表の段（地下1段目）が掘られた所。床は地面と同じ高さ（フォークリフトの高さは変わらない）。両端に橋台
function drawBridges() {
  const cell = cp, y = SKY * cell, a = row(SKY);
  for (let c = S.landL; c <= S.landR; c++) {
    if (a[c] !== null) continue;
    const x = c * cell, left = c === S.landL || a[c - 1] !== null, right = c === S.landR || a[c + 1] !== null;
    ctx.fillStyle = THEME.bridge.deck; ctx.fillRect(x, y, cell, cell * 0.1);            // 床（v2.52：上端を草の上端にそろえる）
    ctx.fillStyle = THEME.bridge.dark; ctx.fillRect(x, y + cell * 0.1, cell, Math.max(1, cell * 0.03));
    ctx.strokeStyle = THEME.bridge.truss; ctx.lineWidth = Math.max(1, cell * 0.03);                  // 下のトラス（三角）
    ctx.beginPath(); ctx.moveTo(x, y + cell * 0.12); ctx.lineTo(x + cell / 2, y + cell * 0.28); ctx.lineTo(x + cell, y + cell * 0.12);
    ctx.moveTo(x, y + cell * 0.28); ctx.lineTo(x + cell, y + cell * 0.28); ctx.stroke();
    ctx.fillStyle = THEME.bridge.rail;                                                                // 手すり
    ctx.fillRect(x, y - cell * 0.17, cell, Math.max(1, cell * 0.025));
    for (const px of [0.1, 0.5, 0.9]) ctx.fillRect(x + cell * px - 0.5, y - cell * 0.17, Math.max(1, cell * 0.025), cell * 0.16);
    ctx.fillStyle = THEME.bridge.dark;                                                                // 橋台（両端だけ）
    if (left) ctx.fillRect(x, y, cell * 0.06, cell * 0.32);
    if (right) ctx.fillRect(x + cell * 0.94, y, cell * 0.06, cell * 0.32);
  }
}
// 地上の施設と、温泉のお客さん
let gyK = 0;   /* 下端を草の上端から少し上げる量（マスに対する割合） */
const groundY = () => (YARD_R + 1) * cp - cp * gyK;   /* v2.52：地上の物の下端＝草の上端（測って確かめた）。事務所・研究所・トラック・リフト・バス・車をここにそろえる */
function drawFountain(x, y, cell) {
  const cx = x + cell * (10.5 / 16), by = y + cell * (5.5 / 16), t = S.time;   /* v2.84：絵の噴水の先（16ドットの10列目・5段目）から出す */
  ctx.fillStyle = 'rgba(200,232,250,.95)';
  for (let i = 0; i < 9; i++) {
    const p = (t * 0.9 + i / 9) % 1, side = (i % 3) - 1, vx = side * cell * 0.16, h = cell * (side ? 0.22 : 0.34);
    const px = cx + vx * p, py = by - h * 4 * p * (1 - p), r = Math.max(1, cell * 0.035);
    ctx.fillRect(Math.round(px - r / 2), Math.round(py - r / 2), Math.ceil(r), Math.ceil(r));
  }
}
function drawFacs() {
  const cell = cp;
  for (const f of S.fac) {
    const x = f.c * cell, y = YARD_R * cell;
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(sprite(f.f), x, y, cell, cell); ctx.restore();
    if (f.f === 'park' && f.open && !(fpsCtl.lite >= 2)) drawFountain(x, y, cell);   /* v2.68：噴水（水の粒が上がって落ちる。明るさは変えない） */
    if (!photoMode && f.f !== 'park' && !facWorkers(f).length) { ctx.fillStyle = THEME.zMark || '#2b2b2e'; ctx.font = `bold ${Math.round(cell * 0.22)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('z', x + cell * 0.84, y + cell * 0.17); }
    if (!LIQ_FAC[f.f]) continue;   // タンクのある施設だけ（v1.72：施設ごとのタンク）
    ctx.fillStyle = THEME.gaugeBg; ctx.fillRect(x + 3, y + cell - 5, cell - 6, 3);
    ctx.fillStyle = THEME.pipe[f.lk || (f.f === 'refinery' ? 'oil' : 'hot')]; ctx.fillRect(x + 3, y + cell - 5, (cell - 6) * Math.min(1, (f.liq || 0) / BAL.tankCap), 3);
  }
  for (const car of photoMode ? [] : S.cars) {
    const cx = car.x * cell, by = groundY(), w = cell * 0.62, h = cell * 0.26;
    ctx.fillStyle = car.col; ctx.fillRect(cx, by - h, w, h * 0.62); ctx.fillRect(cx + w * 0.18, by - h * 1.45, w * 0.55, h * 0.5);
    ctx.fillStyle = '#cfe6f5'; ctx.fillRect(cx + w * 0.24, by - h * 1.35, w * 0.2, h * 0.35); ctx.fillRect(cx + w * 0.48, by - h * 1.35, w * 0.2, h * 0.35);
    ctx.fillStyle = '#2b2b2e'; ctx.fillRect(cx + w * 0.12, by - h * 0.42, w * 0.2, h * 0.42); ctx.fillRect(cx + w * 0.66, by - h * 0.42, w * 0.2, h * 0.42);
    if (car.st === 'walkIn' || car.st === 'walkOut') {   // 車と入口の間を歩く人
      const p = car.st === 'walkIn' ? car.t / 0.8 : 1 - car.t / 0.8, px = (car.x + 0.62 + (car.f + 0.55 - car.x - 0.62) * p) * cell;
      drawGuest(px, groundY(), Math.round(cell * 0.4), Math.floor(S.time * 6) % 2, car);   // お客さん（ヘルメットなし・服と髪はいろいろ）
    }
  }
  if (!photoMode) drawLicBus(cell);
}
function drawLabAt(c, ghost) {
  const cell = cp, T2 = THEME.lab, x0 = c * cell + cell * 0.06, base = groundY();   /* v2.52：めり込まない */
  const w = cell * 0.88, h = cell * 0.95, top = base - h;
  ctx.fillStyle = T2.wall; ctx.fillRect(x0, top, w, h);
  ctx.fillStyle = T2.roof; ctx.fillRect(x0, top, w, cell * 0.1);                    // 屋根の帯
  ctx.beginPath(); ctx.arc(x0 + w * 0.68, top, cell * 0.17, Math.PI, 0); ctx.fill();  // 観測ドーム
  ctx.fillStyle = T2.win; ctx.fillRect(x0 + w * 0.12, top + cell * 0.24, w * 0.46, cell * 0.18);
  ctx.strokeStyle = T2.line; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, top + 0.5, w - 1, h - 1);
  ctx.fillStyle = T2.roof; ctx.fillRect(x0 + w * 0.64, base - cell * 0.32, w * 0.2, cell * 0.32);   // 扉
  if (ghost) return;
  const rooms = labRooms(), staff = labStaff(), fh = cell * 0.42;
  for (let i = 0; i < rooms; i++) {   // 研究室：1階（元の建物）から上へ積む
    const ry = i === 0 ? top + cell * 0.2 : top - i * fh, r = S.researches[i];
    if (i > 0) {   // 増室した階
      ctx.fillStyle = T2.wall; ctx.fillRect(x0, ry, w, fh);
      ctx.strokeStyle = T2.line; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, ry + 0.5, w - 1, fh - 1);
      ctx.fillStyle = T2.roof; ctx.fillRect(x0, ry, w, cell * 0.05);
    }
    const wx = x0 + w * 0.12, wy = i === 0 ? top + cell * 0.24 : ry + cell * 0.1, ww = w * 0.76, wh = cell * 0.18;
    ctx.fillStyle = r ? (r.on ? THEME.labLit : THEME.labIdle) : T2.win; ctx.fillRect(wx, wy, ww, wh);
    if (r && staff[i] && !photoMode) { ctx.save(); ctx.imageSmoothingEnabled = false; const s2 = Math.max(3, Math.round(cell * 0.12)); ctx.drawImage(frOf(staff[i])[1], 3, 0, 2, 2, Math.round(wx + ww * 0.3), Math.round(wy + wh - s2), s2, s2); ctx.restore(); }
    if (r) { ctx.fillStyle = THEME.gaugeBg; ctx.fillRect(wx, wy + wh + 1, ww, 2); ctx.fillStyle = THEME.labOn; ctx.fillRect(wx, wy + wh + 1, ww * r.t / r.total, 2); }
  }
  if (rooms > 1) { ctx.fillStyle = T2.roof; ctx.fillRect(x0 - cell * 0.03, top - (rooms - 1) * fh - cell * 0.04, w + cell * 0.06, cell * 0.05); }
}
function drawYard() {   // ヤード（1マス）：トラックの後ろに山が積もる（荷台からはみ出た分がトラックと重なる）
  const cell = cp, x0 = YARD_C * cell, y = YARD_R * cell, n = S.yard.length;
  ctx.fillStyle = THEME.paved; ctx.fillRect(x0, SKY * cell - 3, cell, 3);
  if (!photoMode) {   // 置き場の点線の枠（全景写真には入れない）
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1;
    ctx.strokeRect(x0 + 2, y + 2, cell - 4, cell - 4); ctx.setLineDash([]);
  }
  const h = Math.min(sk('yardPlus') ? 1.5 : 0.85, 0.12 + n * 0.014);   // ヤード拡張で高く積める
  const show = photoMode ? 0 : Math.min(n, sk('yardPlus') ? 120 : 50);
  for (let i = 0; i < show; i++) {
    const it = S.yard[i];
    const px = x0 + cell * (0.14 + it.rx * 0.72);
    const py = y + cell * (0.86 - it.ry * h * (1 - Math.abs(it.rx - 0.5)));
    drawItemShape(it, px, py, 0.8);
  }
}
function drawYardCount() {   // 山の数（トラックの上に重ねて読めるように、いちばん最後に描く）
  const n = S.yard.length; if (!n || photoMode) return;
  const cell = cp, x0 = YARD_C * cell, y = YARD_R * cell;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 3;
  ctx.font = `bold ${Math.round(cell * 0.26)}px sans-serif`; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  ctx.strokeText('×' + n, x0 + cell - 3, y + 2); ctx.fillText('×' + n, x0 + cell - 3, y + 2);
}
// 荷おろし場：地上に出た資源の小さな山（フォークリフト待ち）
function drawDock() {
  const cell = cp, y = YARD_R * cell;
  for (const c of photoMode ? [] : Object.keys(S.dock)) {
    const pile = S.dock[c]; if (!pile.length) continue;
    const x0 = +c * cell, h = Math.min(0.5, 0.08 + pile.length * 0.02);
    for (let i = 0; i < Math.min(pile.length, 25); i++) {
      const it = pile[i];
      drawItemShape(it, x0 + cell * (0.25 + it.rx * 0.5), y + cell * (0.885 - it.ry * h), 0.7);   // v0.96：地面に置く（絵の下の余白ぶん）
    }
    if (pile.length > 3) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 3;
      ctx.font = `bold ${Math.round(cell * 0.24)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      const t = '×' + pile.length, ty = y + cell * (0.8 - h);
      ctx.strokeText(t, x0 + cell / 2, ty); ctx.fillText(t, x0 + cell / 2, ty);
    }
  }
  if (photoMode) { photoFork(); return; }   // v3.16 全景写真：フォークリフトは事務所の横に1台だけ
  for (const f of S.forks) drawFork(f);
  if (S.bossFork) drawFork(S.bossFork);   // 社長のフォークリフト（赤）
}
// フォークリフト：小さく、走るとちょこちょこ揺れる
function drawFork(f) {
  const cell = cp, s = cell * 0.42;
  const bob = f.moving && opOf(f) ? Math.abs(Math.sin(S.time * 22)) * cell * 0.025 : 0;   // 人が乗っていない時はゆれない
  const x = f.x * cell, yb = groundY() - s * 0.02 - bob;   /* v2.52：事務所とそろえる */   // 車輪の下（v0.96：地面にぴったり）
  const dir = f.face || 1;
  ctx.save(); ctx.translate(x, yb); ctx.scale(dir, 1);
  ctx.fillStyle = f.boss ? '#c0392b' : THEME.fork.body; ctx.fillRect(-s * 0.55, -s * 0.55, s * 0.8, s * 0.38);           // 車体
  ctx.strokeStyle = THEME.fork.frame; ctx.lineWidth = Math.max(1, s * 0.06);
  ctx.strokeRect(-s * 0.45, -s * 0.95, s * 0.45, s * 0.42);                                  // 運転席の枠
  ctx.fillStyle = THEME.fork.mast; ctx.fillRect(s * 0.3, -s * 1.05, s * 0.08, s * 0.95);              // マスト
  ctx.fillRect(s * 0.3, -s * 0.16, s * 0.42, s * 0.06);                                      // フォーク
  if (opOf(f) && opOf(f).dog) drawDogPose('usit', -s * 0.225, -s * 0.95 - Math.max(1, s * 0.06) / 2, true, undefined, true);   /* v3.15：犬は運転席の屋根に座る（キノメノ「車・フォークリフトには座った姿勢で屋根にのる」） */
  else if (opOf(f)) { ctx.scale(dir, 1); drawWorkerSprite(-s * 0.22 * dir, -s * 0.5, s * 0.6, 1, 1, opOf(f).boss); ctx.scale(dir, 1); }   // 運転手（社長は赤いヘルメット）
  ctx.fillStyle = THEME.fork.tire;
  for (const wx of [-s * 0.35, s * 0.12]) { ctx.beginPath(); ctx.arc(wx, -s * 0.1, s * 0.12, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  drawLvPix(x - s * 0.5 * dir + (dir < 0 ? -s * 0.8 : 0) + s * 0.05, yb - s * 0.5, s * 0.7, f.lv);   // 車体の上の線に1ドットずつ
  // 積んでいる物（フォークの上に小さく）
  for (let i = 0; i < Math.min(f.load.length, 3); i++) {
    drawItemShape(f.load[i], x + dir * s * 0.52, yb - s * 0.28 - i * s * 0.22, 0.45);
  }
}
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function drawTruck() {
  if (photoMode) { const t0 = S.fleet && S.fleet[0]; if (t0) drawTruck1({ ...t0, phase: 'here', t: 0, load: 0, op: null }); return; }   // v3.16 全景写真：トラックはヤードに1台（空荷）   // ヤードにいるトラックを全部（2台目からは右へ少しずつずらして、後ろに並ぶ）
  const bay = S.fleet.filter(inBay);
  for (let i = bay.length - 1; i >= 0; i--) drawTruck1(bay[i]);   // 35：同じ所に重ねる（いちばん手前の1台が見える）
}
function drawTruck1(t) {   // 1マスの小さなトラック。右からヤードに直接入ってきて、右へ出ていく
  const cell = cp, y = YARD_R * cell, bx = BED * cell;
  let p = 0;
  if (t.phase === 'leaving') p = ease(t.t / animSec());
  else if (t.phase === 'returning') p = 1 - ease(t.t / animSec());
  ctx.save();
  ctx.translate(p * cell * (COLS + 2 - BED), groundY() - (y + cell * 0.92));   // v1.94：右の画面の外まで（薄くしない）   /* v2.52：タイヤの下を地面に（浮いていた） */
  ctx.fillStyle = THEME.truck.body;
  ctx.fillRect(bx + cell * 0.04, y + cell * 0.52, cell * 0.6, cell * 0.24);              // 荷台
  ctx.fillRect(bx + cell * 0.04, y + cell * 0.34, cell * 0.05, cell * 0.2);
  const fill = t.phase === 'returning' ? 0 : Math.min(1, t.load / truckCapOf(t));   // 帰りは空荷
  ctx.fillStyle = THEME.truck.load;
  ctx.fillRect(bx + cell * 0.1, y + cell * 0.52 - cell * 0.18 * fill, cell * 0.54, cell * 0.18 * fill);
  const cx = bx + cell * 0.64;
  ctx.fillStyle = THEME.truck.cab; ctx.fillRect(cx, y + cell * 0.34, cell * 0.32, cell * 0.42);   // 運転席
  ctx.fillStyle = THEME.truck.win; ctx.fillRect(cx + cell * 0.14, y + cell * 0.4, cell * 0.14, cell * 0.14);
  if (opOf(t) && opOf(t).dog) drawDogPose('usit', cx + cell * 0.16, y + cell * 0.34, true, undefined, true);   // v3.15：トラックも屋根に
  else if (opOf(t)) drawWorkerSprite(cx + cell * 0.2, y + cell * 0.6, cell * 0.22, 1, 1, opOf(t).boss);   // 運転手（社長は赤いヘルメット）
  ctx.fillStyle = THEME.truck.tire;
  for (const wx of [bx + cell * 0.22, bx + cell * 0.8]) { ctx.beginPath(); ctx.arc(wx, y + cell * 0.82, cell * 0.1, 0, Math.PI * 2); ctx.fill(); }
  drawLvPix(bx + cell * 0.08, y + cell * 0.55, cell * 0.52, t.lv !== undefined ? t.lv : S.truck.lv);   // 荷台の横に1ドットずつ
  ctx.restore();
  /* v2.55：トラックの一言はやめた（セーブに残って、読み込み直すとしゃべり続けていた） */
}

// 遊び方の挿絵：ゲームのドット絵を並べる
const HELP_FIG = { flow: ['drill', '>', 'conv', '>', 'm:kiln', '>', '@truck'], adit: ['m:adit', '@rock', '#stone', '#iron'], greet: ['drill', 'conv', 'm:kiln', '@truck'], 0: ['drill', 'conv', 'remove'], 1: ['drill', '@rock', '#soil', '#stone'], 2: ['conv', 'sort', '#brick', '@truck'],
  3: ['m:kiln', 'm:crusher', 'm:smelter'], 4: ['@worker', 'drill', 'm:kiln'], 5: ['lab', '@worker'], 6: ['#goldbar', '#gem', '@truck'], 7: ['@spring', '@oilwell', 'spa', 'power'] };
function helpFig(k) {
  const list = HELP_FIG[k]; if (!list) return null;
  const box = document.createElement('div'); box.className = 'hfig';
  for (const id of list) {
    let c;
    if (id === '>') { const ar = document.createElement('span'); ar.className = 'harr'; ar.textContent = '›'; box.append(ar); continue; }   // v2.99：流れの矢印
    if (id === '@sec') { c = secIcon('good', 'hpic'); }
    else if (id[0] === '#') { c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d').drawImage(itemSprite(id.slice(1)), 0, 0); c.className = 'hpic'; }
    else if (id[0] === '@') {
      c = document.createElement('canvas'); c.width = c.height = 48; c.className = 'hpic';
      const saved = [ctx, cp]; ctx = c.getContext('2d'); cp = 48; ctx.imageSmoothingEnabled = false;
      try {
        if (id === '@worker') ctx.drawImage(WORKER_FR[0], 8, 8, 32, 32);
        else if (id === '@rock') ctx.drawImage(rockTex(1), 0, 0, 48, 48);
        else if (id === '@truck') { ctx.translate(0, -YARD_R * 48 - 6); const t0 = S.fleet, b0 = S.truck; drawTruckAt(0); }
        else ctx.drawImage(sprite(id.slice(1)), 0, 0, 48, 48);
      } finally { [ctx, cp] = saved; }
    } else { const t = thumb(id); c = document.createElement('canvas'); c.width = c.height = 48; c.getContext('2d').drawImage(t, 0, 0); c.className = 'hpic'; }
    box.append(c);
  }
  return box;
}
// 挿絵用のトラック（止まっている形）
function drawTruckAt(col) {
  const cell = cp, y = YARD_R * cell, bx = col * cell;
  ctx.fillStyle = THEME.truck.body; ctx.fillRect(bx + cell * 0.04, y + cell * 0.52, cell * 0.6, cell * 0.24);
  ctx.fillStyle = THEME.truck.load; ctx.fillRect(bx + cell * 0.1, y + cell * 0.36, cell * 0.54, cell * 0.16);
  ctx.fillStyle = THEME.truck.cab; ctx.fillRect(bx + cell * 0.64, y + cell * 0.34, cell * 0.32, cell * 0.42);
  ctx.fillStyle = THEME.truck.win; ctx.fillRect(bx + cell * 0.78, y + cell * 0.4, cell * 0.14, cell * 0.14);
  ctx.fillStyle = THEME.truck.tire; for (const wx of [bx + cell * 0.22, bx + cell * 0.8]) { ctx.beginPath(); ctx.arc(wx, y + cell * 0.82, cell * 0.1, 0, Math.PI * 2); ctx.fill(); }
}
// ---- 画面の数字・ボタン ----
const pxOf = b => { const q = b.dataset.px; return q.startsWith('#') ? document.querySelector(q) : $(q); };
// v2.36：指を離した時に反応する（iPhone でクリックが取り消されて「何度か押さないと反応しない」ことがあった）。キーボードなどのクリックも受ける（二重には動かない）
function onTap(el, fn) {
  let sx = 0, sy = 0, st = 0, down = false, fired = -1e9;
  el.addEventListener('pointerdown', e => { down = true; sx = e.clientX; sy = e.clientY; st = performance.now(); });
  el.addEventListener('pointerup', e => { if (!down) return; down = false; if (Math.hypot(e.clientX - sx, e.clientY - sy) < 18 && performance.now() - st < 1200) { fired = performance.now(); fn(e); } });
  el.addEventListener('pointercancel', () => { down = false; });
  el.addEventListener('click', e => { if (performance.now() - fired < 700) return; fn(e); });
}
document.querySelectorAll('#dash .dtab').forEach(b => { const v = document.createElement('s'); v.className = 'dv'; v.setAttribute('aria-hidden', 'true'); b.append(v); });   // 開いているタブに「∨」（押せば畳める）
document.querySelectorAll('#dash [data-px]').forEach(b => onTap(b, () => {
  // 引き出しは1つだけ：パネルのタブを押したら、設置などの引き出しは閉じる（逆は元のボタンが閉じる）
  const k = b.dataset.open;
  if (tool !== 'none' && tool !== 'pan') { tool = 'none'; closePop(); }   // メニューを開くと、道具の選択は外れる
  if (k === 'infoCat' && !$('info').hidden) { $('info').hidden = true; updateUI(); return; }   // 情報を開いている時は閉じるだけ
  $('info').hidden = true;
  if (isPanelKey(k) && openCat) { openCat = null; renderSub(); }
  const o = pxOf(b); if (o) o.click();
  updateUI();
}));
function closeDrawers() { openCat = null; renderSub(); closePanels(); closePop(); $('info').hidden = true; updateUI(); }
onTap($('dClose'), closeDrawers);
function applyDash() {
  document.body.classList.toggle('dash', dashOn);
  const inf = $('info');
  inf.classList.toggle('bottom', dashOn);
  inf.style.left = inf.style.top = inf.style.bottom = '';
  $('dash').hidden = !dashOn;
  if (dashOn) menuOpen = true;   // 計器盤では命令がいつも見えている
}
const isPanelKey = k => !!document.getElementById(k);   // パネル（強化・スキル・情報） or 設置などの項目名
const isOpenTab = k => k === 'infoCat' ? openCat === k || !$('info').hidden : isPanelKey(k) ? !$(k).hidden : openCat === k;
const drawerOf = k => k === 'infoCat' ? (openCat === k ? $('subMenu') : $('info')) : isPanelKey(k) ? $(k) : $('subMenu');
// 使ったことの無い物・見ていない研究があるメニュー（タブに●）
function newCats() {
  const facs = facOk() ? facTools() : [];
  return {
    build: BUILD_GRPS.some(g => grpList(g).some(isNewTool)),
    skillPanel: !!(S.lab.built && S.seenRes && allResIds().some(id => resAvail(id) && !resDef(id).done && !S.seenRes[id])),
  };
}
function syncNewLamps() {
  const nc = newCats();
  document.querySelectorAll('#dash .dtab').forEach(b => b.classList.toggle('hasNew', !!nc[b.dataset.open]));
  document.querySelectorAll('#catBar .cat').forEach(b => b.classList.toggle('hasNew', !!nc[b.dataset.cat]));
  const sb = $('skillBtn'); if (sb) sb.classList.toggle('hasNew', !!nc.skillPanel);
}
function syncDash() {
  syncNewLamps();
  const hd = $('dHandle');
  if (!dashOn) { hd.hidden = true; return; }
  let open = null;
  document.querySelectorAll('#dash .dtab').forEach(b => {
    const o = pxOf(b); if (!o) return;
    b.hidden = o.hidden;
    const on = isOpenTab(b.dataset.open);
    b.classList.toggle('open', on);
    b.classList.toggle('cur', o.classList.contains('active'));
    if (on) open = b;
  });
  // 取っ手：開いている引き出しの左上に、タブの名前を付ける
  const drawer = open && drawerOf(open.dataset.open);
  const was = !hd.hidden && hd.dataset.k;
  hd.hidden = !drawer || drawer.hidden;
  if (!hd.hidden && (was !== open.dataset.open || hd.dataset.d !== drawer.id)) {   // 開いたとき・別のタブに替えたとき：引き出しと一緒にせり上がる   /* v2.57：同じタブでも、中身の引き出しが替わった時（情報の項目一覧→情報の窓）も一緒に。前は見出しだけ先に上にいて、せり上がる途中に浮いて見えた */
    hd.dataset.k = open.dataset.open; hd.dataset.d = drawer.id;
    hd.style.setProperty('--dh', drawer.offsetHeight + 'px');
    hd.classList.remove('go'); drawer.style.animation = 'none'; void hd.offsetWidth; drawer.style.animation = ''; hd.classList.add('go');
    const dc0 = $('dClose'); dc0.style.setProperty('--dh', drawer.offsetHeight + 'px'); dc0.classList.remove('go'); void dc0.offsetWidth; dc0.classList.add('go');   // ×も一緒にせり上がる
  }
  if (hd.hidden) { hd.dataset.k = ''; hd.dataset.d = ''; }
  if (!hd.hidden) {
    hd.querySelector('b').textContent = open.querySelector('b').textContent;
    hd.querySelector('i').textContent = open.querySelector('i').textContent;
    hd.style.left = (drawer.offsetLeft + 8) + 'px'; hd.style.top = (drawer.offsetTop - 22) + 'px';   // 伸びる動きの途中でもずれないよう offset で
  }
  const dc = $('dClose');   // 引き出しを閉じる「×」（右上）
  dc.hidden = hd.hidden;
  if (!dc.hidden) { dc.style.top = (drawer.offsetTop - dc.offsetHeight) + 'px'; dc.style.right = 'auto'; dc.style.left = (drawer.offsetLeft + drawer.offsetWidth - dc.offsetWidth - 8) + 'px'; }
}
// メッセージをタップ：関係する所へ画面を動かし、そのメニューを開く
let camGlide = null;   /* v2.55→v2.57：視点の移動（すばやく加速→巡航→すばやく減速。着いてからメニューを開く） */
function jumpTo(at, instant) {
  metrics();
  const x0 = cam.x, y0 = cam.y;
  cam.x = at.c + 0.5 - cw / cp / 2; cam.y = at.r + 0.5 - ch / cp / 2; metrics();   // 行き先（端の制限も入れた位置）
  const x1 = cam.x, y1 = cam.y, d = Math.hypot(x1 - x0, y1 - y0);
  if (instant || d < 0.3 || inTitle) { camGlide = null; if (at.open) at.open(); return; }
  cam.x = x0; cam.y = y0; metrics();
  camGlide = { x0, y0, x1, y1, t0: performance.now(), dur: 280 + Math.min(520, d * 18), open: at.open || null };
}
function camGlideStep() {
  const g = camGlide; if (!g) return;
  const p = Math.min(1, (performance.now() - g.t0) / g.dur), a = 0.2;   // 最初の2割で加速・最後の2割で減速・間は一定の速さ
  const e = p < a ? (p * p) / (2 * a * (1 - a)) : p > 1 - a ? 1 - ((1 - p) * (1 - p)) / (2 * a * (1 - a)) : (p - a / 2) / (1 - a);
  cam.x = g.x0 + (g.x1 - g.x0) * e; cam.y = g.y0 + (g.y1 - g.y0) * e; metrics();
  if (p >= 1) { camGlide = null; if (g.open) g.open(); }
}
// v1.99：メッセージを押しても消えない。▼＝次の文へ、OK＝この段の終わり、×＝この案内を断る（終わり扱い）
function tutInTarget(c, r) { const tg = tutTarget(), q = tg && tg.cell; return !!q && c >= q.c && c < q.c + q.w && r >= q.r && r < q.r + q.h; }   // 光っているマスを押したか
function tutPageNext() { if ($('tutNext').hidden) return false; if (tutTypeSkip()) return true; S.tut2.pg = (S.tut2.pg || 0) + 1; tutShow(); updateUI(); return true; }   // ▼ が出ている時だけ（v2.01：最後の文の次は最初の文へ）
$('tutNext').addEventListener('click', e => { e.stopPropagation(); if (S && S.t3 && !S.tut) { t3Tap(); updateUI(); return; } if (!S.tut && S.tut2 && S.tut2.step !== 'wait') { tutPageNext(); return; } if (tutWait()) { tutNext(); updateUI(); } });
$('tutOk').addEventListener('click', e => { e.stopPropagation(); if (S && S.t3 && !S.tut) { t3Tap(); updateUI(); return; } if (S && S.co0 && S.tut && S.tut.step === 'easy') { tutNext(); updateUI(); return; } if (!S.tut && S.tut2 && S.tut2.step !== 'wait') { tut2Next(); updateUI(); } });
$('tutX').addEventListener('click', e => { e.stopPropagation(); if (!S.tut && S.tut2 && S.tut2.step !== 'wait') { closePanels(); closePop(); if (openCat) { openCat = null; renderSub(); } if (tool !== 'none') tool = 'none'; tut2Next(); updateUI(); } });
// v2.46：案内で ▼・OK が出ている間は、どこを押しても文送り（ほかの操作や知らせは起きない）。スキップと ▼・OK のボタンは、そのまま
function tutPageTap(e) {
  if (!S || inTitle || !tutFrameOn()) return;
  const nx = $('tutNext'), ok = $('tutOk'); if (nx.hidden && ok.hidden) return;
  const el = e.target; if (el && el.closest && (el.closest('#tutSkip') || el.closest('#tutNext') || el.closest('#tutOk') || el.closest('.modal'))) return;
  e.preventDefault(); e.stopPropagation();
  if (e.type === 'pointerup') { const now = performance.now(); if (now - (tutPageTap.at || 0) < 250) return; tutPageTap.at = now; (nx.hidden ? ok : nx).click(); }
}
for (const ev of ['pointerdown', 'pointerup', 'click', 'mousedown', 'mouseup', 'touchstart', 'touchend']) document.addEventListener(ev, tutPageTap, { capture: true, passive: false });
$('tutSkip').addEventListener('click', () => {   // はじめの手順をとばす（ドリルを1台もらって、ふつうに始める）。そのあとの案内も出さない
  if (S && (S.co0 || S.t3)) { t3Skip(); return; }   // v2.46
  if (!S.tut) { tutFinish(); document.querySelectorAll('.tutPulse2, .tutPulse').forEach(el => el.classList.remove('tutPulse2', 'tutPulse')); updateUI(); return; }
  tutSkipped = true; S.goalOff = true; ura.add('tu', 'skip');   // v1.70：スキップしたら目標の行も消す
  tutEnd(); updateUI();   // v1.44：スキップした時、ドリルは置かない（41）
});
document.addEventListener('pointerdown', e => {   /* v2.57：録画用のタップの輪（設定でオンの時だけ。細い実線が0.35秒で広がって消える） */
  if (!S || !S.opts || !S.opts.tapRing) return;
  const r = document.createElement('div'); r.className = 'tapRing'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
  document.body.append(r); setTimeout(() => r.remove(), 400);
}, true);
let msgTapEat = false;   // v2.50：地図を押した時、知らせが出ていたら、その1回目は知らせを消すだけ（なぞる・画面を動かす・ボタンは今までどおり）
document.addEventListener('pointerdown', e => { const m = $('msg'); msgTapEat = !!(m && m.textContent && e.target === cv); if (m && m.textContent && !(e.target.closest && e.target.closest('#msg'))) say(''); }, true);   // v2.39：メッセージは、ほかの所を押すと消える
$('msg').addEventListener('pointerup', () => { const a = msgAt; say(''); if (a) { jumpTo(a); updateUI(); } });   // タップで消える（飛べる物は飛ぶ）
$('curTool').addEventListener('pointerup', e => { e.preventDefault(); tool = 'none'; closePop(); updateUI(); });
// ---- 会社レベルの知らせ・秘書の提案 ----
// 事務所を開いて、会社レベルの行へ（光らせる。点滅はしない）
let coFocusUntil = 0;   // この時刻まで、会社レベルの行に枠
function focusCoUp() {
  S.opts = S.opts || {}; S.opts.fold = S.opts.fold || {}; S.opts.fold.co = true;
  if ($('office').hidden) togglePanel('office'); else renderPanel('office');
  coFocusUntil = performance.now() + 3000; renderPanel('office');
  setTimeout(() => { const b = document.querySelector('#officeBody [data-tut="coUp"]'); if (b) b.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
}
const advOn = () => !!S && sk('secAdv') > 0 && (S.opts || {}).secAdv !== false && !inTitle;
let coCanUp = null;
function coLvWatch() {   // 会社レベルを上げられるようになった時に1回だけ（秘書の提案がある時は、そちらに入る）
  if (!S || inTitle || autoBusy || catchBusy) return;
  const c = coCost(S.office.lv), can = c != null && S.money >= c;
  if (tut1On()) { coCanUp = can; return; }   // v2.46：案内1の間は出さない（案内の中で上げる）
  if (coCanUp === false && can && !advOn()) say(tx().coLvMsg, 5000, 'good', { c: OFFICE_C, r: YARD_R, open: focusCoUp });
  coCanUp = can;
}
let advCache = [], advT = 0, advIdx = 0, advOpen = false;
function advList() {   // 今の提案（大事な順）。sig が変わるまで、OKを押した物は出さない
  const T = tx(), A = T.adv, out = [], add = (id, text, at, sig) => out.push({ id, text, at, sig: id + '|' + (sig ?? '') });
  const stOf = (k) => ({ c: cOf(k), r: rOf(k) });
  // 1. 詰まり・止まり（いちばん大事）
  let jam = null;
  for (const st of S.st.values()) { if (!isBelt(st)) continue; const k = stationKey(st); if (k < 0) continue; if ((beltN.get(k) || 0) >= BELT_CAP[st.lv || 0] && (!jam || rOf(k) < rOf(jam))) jam = k; }
  if (jam !== null) add('jam', A.jam, { ...stOf(jam), open: () => { const s2 = S.st.get(jam); if (s2) openPop(s2); } }, jam);
  const trNo = S.fleet.find(t => truckReady(t) && !opOf(t) && !sk('auto'));   // v1.88：出発できるのに運転手がいない時だけ
  if (trNo && S.yard.length > 10) add('truckDrv', A.truckDrv, { c: YARD_C, r: YARD_R, open: () => openPop('truck') });
  const dockN = Object.values(S.dock).reduce((a2, q) => a2 + q.length, 0);
  const fNo = S.forks.filter(f => !opOf(f)).length;
  if (dockN > 20 && fNo) add('forkDrv', A.forkDrv(fNo), { c: OFFICE_C, r: YARD_R, open: () => togglePanel('office') });
  for (const s2 of typeList('drill')) {
    const k = stationKey(s2); if (k < 0) continue;
    const [dx, dy] = DIRS[s2.dir], g = blk(cOf(k) + dx, rOf(k) + dy);
    if (s2.off) { add('drillOff' + k, A.drillOff, { ...stOf(k), open: () => openPop(s2) }); break; }
    if (g && g.mat === 'rock' && drillEta(cOf(k) + dx, rOf(k) + dy) > 3600) {
      const c2 = nextCost(s2);
      if (c2 === null) add('drillCap', A.drillCap(rockLv(g.layer)), { c: OFFICE_C, r: YARD_R, open: focusCoUp }, S.office.lv);
      else if (S.money >= c2) add('drillUp' + k, A.drillUp(rockLv(g.layer)), { ...stOf(k), open: () => openPop(s2) }, s2.lv);
      break;
    }
    if (s2.stuck && !g) { add('drillStuck' + k, A.drillStuck, { ...stOf(k), open: () => openPop(s2) }); break; }
  }
  for (const m of typeList('mach')) {
    const k = stationKey(m); if (k < 0) continue;
    const n = Object.values(m.buf || {}).reduce((a2, v) => a2 + v, 0) + Object.values(m.bags || {}).reduce((a2, v) => a2 + v, 0);
    if (n >= 100) { add('buf' + k, A.buf(T.mach[m.m]), { ...stOf(k), open: () => openPop(m) }); break; }
    if (n > 0 && !opOf(m) && !unmannedOf(m)) { add('machNo' + k, A.machNo(T.mach[m.m]), { ...stOf(k), open: () => openPop(m) }); break; }
    if (m.cur && m.prog >= MACHINES[m.m].time) { add('machOut' + k, A.machOut(T.mach[m.m]), { ...stOf(k), open: () => openPop(m) }); break; }
  }
  // 2. お金でできること
  const oc = coCost(S.office.lv); if (oc != null && S.money >= oc) add('co', A.coUp, { c: OFFICE_C, r: YARD_R, open: focusCoUp }, S.office.lv);
  if (YARD_C >= 0 && S.yard.length > valOf('truck') * 3) add('truck', A.truck, { c: YARD_C, r: YARD_R, open: () => openPop('truck') }, S.truck.lv);
  if (dockN > 30 && S.forks.length && !fNo) add('fork', A.fork, { c: OFFICE_C, r: YARD_R, open: () => openPop(S.forks[0]) }, S.forks.length);
  const posts = typeList('drill').length + typeList('mach').length + S.forks.length + S.fleet.length;
  if (staffN() < offCap(S.office.lv) && posts > staffN() + 1 && S.money > HIRE_FEE(0) * 4) add('hire', A.hire, { c: OFFICE_C, r: YARD_R, open: () => togglePanel('office') }, staffN());
  if (staffN() >= offCap(S.office.lv) && posts > staffN() + 2) add('capFull', A.capFull, { c: OFFICE_C, r: YARD_R, open: focusCoUp }, S.office.lv);
  const rs = ROOT_ORDER.filter(r2 => S.sold['@' + r2]).sort((x, y) => priceCost(x) - priceCost(y));
  if (rs.length && S.money > priceCost(rs[0]) * 3) add('price', A.price(T.items[rs[0]]), { c: OFFICE_C, r: YARD_R, open: () => togglePanel('powerPanel') }, priceLv(rs[0]));
  // 3. 研究
  if (!S.lab.built && facOk()) add('lab', A.lab, { c: OFFICE_C, r: YARD_R, open: () => { openCat = 'build'; openGrp = 'fac'; renderSub(); updateUI(); } });
  if (S.lab.built && S.researches.length < labRooms()) {
    const ids = allResIds().filter(id => resAvail(id) && !resDef(id).done && !S.researches.some(r2 => r2.id === id));
    if (ids.length) add('resFree', A.resFree(ids.length), { c: S.lab.c, r: YARD_R, open: () => togglePanel('skillPanel') }, S.researches.length + ':' + ids.length);
  }
  if (!sk('auto') && resAvail('sk:auto') && typeList('mach').some(m => !opOf(m))) add('auto', A.auto, { c: S.lab.c || OFFICE_C, r: YARD_R, open: () => togglePanel('skillPanel') });
  // 4. 地上・湧き口・珍品
  for (const [k, w] of S.st) { if (w.type !== 'well') continue; const n2 = wellNet(k); if (!(n2 && n2.facs.length)) { add('well' + k, A.well(T.wellName[w.kind]), { ...stOf(k), open: () => openPop({ type: 'well', ...w, c: cOf(k), r: rOf(k) }) }); break; } }
  if (S.yard.some(it => isRare(it.k)) && !S.fac.some(f => f.f === 'museum')) add('museum', A.museum, { c: YARD_C, r: YARD_R, open: () => openPop('truck') });
  const tired = S.workers.filter(w => w.state === 'rest' || w.state === 'toRest').length;
  if (S.workers.length >= 6 && tired / S.workers.length > 0.5) add('tired', S.unlock.vend && !Object.keys(S.vends || {}).length ? A.tiredVend : A.tired, { c: OFFICE_C, r: YARD_R, open: () => togglePanel('office') });
  // 5. まだ使っていない資源・機械
  const have = new Set(typeList('mach').map(m => m.m));
  for (const k of Object.keys(S.seenIt || {})) {
    if (!RAW_KINDS.has(k) || k === 'soil' || k === 'stone') continue;
    const m = MACHINE_ORDER.find(mm => S.unlock[mm] && !have.has(mm) && (MACHINES[mm].recipes || []).some(rc => rc.in === k || (rc.ins && rc.ins[k])));
    if (m) { add('use' + k, A.useRes(T.items[k], T.mach[m]), null); break; }
  }
  const idle = MACHINE_ORDER.find(mm => S.unlock[mm] && !have.has(mm) && !MACHINES[mm].src && !MACHINES[mm].noOp && mm !== 'bagger');
  if (idle && typeList('mach').length >= 2) add('newMach' + idle, A.newMach(T.mach[idle]), { c: OFFICE_C, r: YARD_R, open: () => { openCat = 'build'; openGrp = 'machine'; renderSub(); updateUI(); } });
  if (S.money > (oc || 0) * 5 && S.money > 5000) add('rich', A.rich, { c: OFFICE_C, r: YARD_R, open: () => togglePanel('powerPanel') }, Math.floor(Math.log10(S.money)));
  const ok = S.advOk || {};
  return out.filter(a2 => ok[a2.id] !== a2.sig);
}
function advSync() {   // 右下の顔と吹き出しを今の状態に
  const box = $('secAdv'), bub = $('secAdvBub');
  if (!advOn()) { box.hidden = true; bub.hidden = true; advOpen = false; return; }
  box.hidden = false;
  const fc = $('secAdvFace'); if (!fc.dataset.ok) { fc.width = fc.height = 16; fc.getContext('2d').drawImage(secFace('normal', 'sec'), 0, 0); fc.dataset.ok = 1; }   // 顔は最初に出す時に描く（メッセージと同じ人）
  const min = !!S.opts.advMin; box.classList.toggle('min', min);
  const seen = S.advSeen || {}, unseen = advCache.filter(a2 => seen[a2.id] !== a2.sig).length;   // 56：見た提案は数えない
  $('secAdvN').textContent = !min && unseen ? unseen : ''; $('secAdvN').hidden = min || !unseen;
  $('secAdvX').hidden = min;
  bub.hidden = !advOpen;
  if (advOpen) {
    const T = tx(), a = advCache[advIdx % Math.max(1, advCache.length)];
    $('secAdvT').textContent = a ? a.text : T.adv.none; $('secAdvT').classList.toggle('jump', !!(a && a.at));
    $('secAdvNext').hidden = advCache.length < 2; $('secAdvNext').textContent = T.adv.next + `（${advIdx % advCache.length + 1}/${advCache.length}）`;
    $('secAdvOk').hidden = !a; $('secAdvOk').textContent = T.adv.ok;
    if (a) { (S.advSeen || (S.advSeen = {}))[a.id] = a.sig; const n2 = advCache.filter(a2 => S.advSeen[a2.id] !== a2.sig).length; $('secAdvN').textContent = n2 || ''; $('secAdvN').hidden = !n2; }   // 見たら消える
  }
}
function advTick() {
  if (!S || inTitle) return;
  if (!advTick.t || performance.now() - advTick.t > 2000) { advTick.t = performance.now(); colScan(); }
  coLvWatch();
  if (!advOn()) { if (!$('secAdv').hidden) advSync(); return; }
  if (performance.now() - advT < 1000) return;
  advT = performance.now(); advCache = advList(); advSync();
}
{
  $('secAdvFace').addEventListener('click', () => { if (S.opts.advMin) { S.opts.advMin = false; advOpen = true; advIdx = 0; } else { advOpen = !advOpen; advIdx = 0; } advCache = advList(); advSync(); });
  $('secAdvX').addEventListener('click', e => { e.stopPropagation(); S.opts.advMin = true; advOpen = false; advSync(); });   // かなり小さく灰色に。次に押すまで出ない
  $('secAdvNext').addEventListener('click', e => { e.stopPropagation(); advIdx++; advSync(); });
  $('secAdvOk').addEventListener('click', e => { e.stopPropagation(); const a2 = advCache[advIdx % Math.max(1, advCache.length)]; if (a2) { (S.advOk || (S.advOk = {}))[a2.id] = a2.sig; } advCache = advList(); if (!advCache.length) advOpen = false; advSync(); });   // 52：はいはい、わかりました
  $('secAdvT').addEventListener('click', () => { const a = advCache[advIdx % Math.max(1, advCache.length)]; if (a && a.at) { advOpen = false; advSync(); jumpTo(a.at); updateUI(); } });
}
// 100：メッセージが、開いている画面の×に重なる時は、×だけメッセージの下へ下げる（画面は動かさない）
function xAvoidMsg() {
  const m = $('msg'), mr = m && m.childNodes.length ? m.getBoundingClientRect() : null;
  for (const x of document.querySelectorAll('.panel:not([hidden]) > .head .x, #pop:not([hidden]) #popClose')) {
    const dy0 = +(x.dataset.dy || 0), r = x.getBoundingClientRect(), top = r.top - dy0, bot = r.bottom - dy0;
    let dy = 0;
    if (mr && mr.width && r.right > mr.left && r.left < mr.right && bot > mr.top && top < mr.bottom) dy = Math.ceil(mr.bottom - top + 4);
    if (dy !== dy0) { x.dataset.dy = dy; x.style.transform = dy ? `translateY(${dy}px)` : ''; x.style.position = dy ? 'relative' : ''; x.style.zIndex = dy ? '50' : ''; }
  }
}
// ---- 111 コレクション：画面で見た物が格子に並ぶ（まだの物は灰色の影絵・タップでぶるぶる） ----
const colIds = () => [
  'p:boss', 'b:statue', 'p:worker', 'p:sec', 'p:hr', 'p:tech', 'p:sales', 'p:consult', 'p:guest_0', 'p:guest_1', 'p:guest', 'p:guest_3', 'p:guest_4', 'p:bather', 'v:fork', 'v:bossFork', 'v:truck', 'v:bus', 'v:sedan', 'v:kei', 'v:guestCar_0', 'v:guestCar', 'v:guestCar_2', 'v:guestCar_3', 'v:guestCar_4', 'v:guestCar_5', 'x:plane', 'x:birds', 'a:dog', 'x:stake', 'x:rocket', 'w:hot', 'w:oil', 'b:office', 'lab', ...FAC_IDS,
  'drill', 'fdrill', 'adrill', 'conv', 'sort', 'sort2', 'tee', 'branch', 'tri', 'cross', 'pipe', 'pipex', 'elev', 'lamp', 'vend', 'dc_fan', 'dc_board', ...DECO_IDS,
  ...MACHINE_ORDER.map(m => 'm:' + m), ...ITEM_ORDER.filter(k => k !== 'bag' && k !== 'crate').map(k => 'i:' + k)];
// v2.58：コレクションはブラウザにも覚える（別のセーブを読み込んでも消えない。リセットは管理メニュー。キノメノ69）
const COL_KEY = 'digfactory.col';
let colB = null;
function colBrowser() { if (!colB) { try { colB = JSON.parse(localStorage.getItem(COL_KEY) || '{}') || {}; } catch (e) { colB = {}; } } return colB; }
function colSync() { const b = colBrowser(); let ch = false; for (const id in S.col || {}) if (!b[id]) { b[id] = 1; ch = true; } if (ch) { try { localStorage.setItem(COL_KEY, JSON.stringify(b)); } catch (e) { } } }
const colHave = id => !!(S.col && S.col[id]) || !!colBrowser()[id];
function colReset() { colB = {}; try { localStorage.removeItem(COL_KEY); } catch (e) { } if (S) S.col = {}; colScan(); }
function colScan() {   // 見た物を覚える（なくなっても数える）
  const c = S.col || (S.col = {}), on = id => { c[id] = 1; };
  try { colScanIn(on); } finally { colSync(); }
}
function colScanIn(on) {
  on('p:boss'); on('v:fork'); on('v:truck'); on('b:office'); on('x:stake');
  if (licBus) on('v:bus');   // v2.47：免許のバス
  if (secOn()) on('p:sec');
  if (sk('autoHire')) on('p:hr'); if (sk('autoUpg')) on('p:tech'); if (sk('autoPrice')) on('p:sales');
  if (sk('consult')) on('p:consult');   // v2.28：コンサル（v2.23で増えた人）
  if (sk('statue')) on('b:statue');   // v2.38：社長像
  for (const car of S.cars || []) {   // v2.28：お客さんと車は色ごと
    const ci = CAR_COLS.indexOf(car.col); if (ci >= 0) on(ci === 1 ? 'v:guestCar' : 'v:guestCar_' + ci);
    if (car.gh === undefined) { car.gh = Math.floor(Math.random() * GUEST_HAIR.length); car.gc = Math.floor(Math.random() * GUEST_CLOTH.length); }
    if (car.gc <= 4) on(car.gc === 2 ? 'p:guest' : 'p:guest_' + car.gc);
    if (car.spa) on('p:bather');
  }
  if (S.bossCar) on(S.bossCar.kind === 'sedan' ? 'v:sedan' : 'v:kei');
  if (S.time > 45 * 3) { on('x:birds'); on('x:plane'); }   // 空を横切るのを見た頃
  if (S.tripN || launchT) on('x:rocket');
  for (const w of S.st.values()) if (w.type === 'well') on(w.kind === 'oil' ? 'w:oil' : 'w:hot');
  if (staffN() > 0) on('p:worker');
  if (S.bossFork) on('v:bossFork');
  if (S.lab.built) on('lab');
  for (const f of S.fac) on(f.f);
  for (const k in S.seenIt || {}) if (k !== 'bag' && k !== 'crate') on('i:' + k);
  for (const st of S.st.values()) {
    if (st.type === 'machine') on('m:' + st.m); else if (st.type === 'drill') on(st.tid || 'drill');
    else if (['conv', 'sort', 'sort2', 'tee', 'cross', 'tri', 'branch', 'pipe'].includes(st.type)) on(st.type);
  }
  if (Object.keys(S.elev || {}).length) on('elev');
  if (Object.keys(S.lamps || {}).length) on('lamp');
  if (Object.keys(S.vends || {}).length) on('vend');
  for (const d of Object.values(S.decos || {})) on(d);   // v1.92：飾り
}
const colCache = new Map();
function colPic(id) {   // 48×48 の絵（ゲームの絵をそのまま使う。大きい物だけ小さく描き直す）
  if (colCache.has(id)) return colCache.get(id);
  let c2;
  if (id.startsWith('i:')) { c2 = document.createElement('canvas'); c2.width = c2.height = 48; const g = c2.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(itemSprite(id.slice(2)), 4, 4, 40, 40); }
  else if (id.startsWith('m:') || isDrillTool(id) || ['conv', 'sort', 'sort2', 'tee', 'cross', 'tri', 'branch', 'pipe', 'pipex', 'elev', 'lamp', 'vend', 'lab'].includes(id) || id.startsWith('dc_') || isFacTool(id)) { const t = thumb(id); c2 = document.createElement('canvas'); c2.width = c2.height = 48; c2.getContext('2d').drawImage(t, 0, 0); }
  else {
    c2 = document.createElement('canvas'); c2.width = c2.height = 48;
    const saved = [ctx, cp]; ctx = c2.getContext('2d'); ctx.imageSmoothingEnabled = false;
    try {
      if (id === 'p:worker' || id === 'p:boss') { cp = 48; drawWorkerSprite(24, 46, 40, 1, 1, id === 'p:boss'); }
      else if (id === 'v:fork' || id === 'v:bossFork') { cp = 48; ctx.translate(0, -YARD_R * 48 - 6); drawFork({ x: 0.45, lv: 0, load: [], face: 1, boss: id === 'v:bossFork' }); }
      else if (id === 'v:truck') { cp = 48; ctx.translate(0, -YARD_R * 48); drawTruckAt(0); }
      else if (id === 'v:bus') { drawBusShape(2, 38, 44, 22, 2); }
      else if (id === 'p:sec' || id === 'p:hr' || id === 'p:tech' || id === 'p:sales') { ctx.drawImage(secFace('good', id.slice(2)), 8, 8, 32, 32); }
      else if (id === 'p:guest' || id.startsWith('p:guest_')) { cp = 48; drawGuest(24, 46, 40, 1, { gh: 1, gc: id === 'p:guest' ? 2 : +id.slice(8) }); }
      else if (id === 'p:bather') { cp = 48; drawGuest(24, 46, 40, 1, { gh: 2, gc: 0 }, true); }
      else if (id === 'p:consult') { ctx.drawImage(CONSULT_FR()[1], 4, 6, 40, 40); }
      else if (id === 'v:sedan' || id === 'v:kei') { cp = 48; drawBossCar(2, 44, id === 'v:sedan' ? 'sedan' : 'kei'); }
      else if (id === 'v:guestCar' || id.startsWith('v:guestCar_')) { ctx.fillStyle = CAR_COLS[id === 'v:guestCar' ? 1 : +id.slice(11)]; ctx.fillRect(6, 24, 36, 10); ctx.fillRect(12, 16, 22, 9); ctx.fillStyle = '#bfe0f0'; ctx.fillRect(15, 18, 7, 6); ctx.fillRect(24, 18, 7, 6); ctx.fillStyle = '#2b2b2e'; ctx.beginPath(); ctx.arc(14, 36, 4, 0, 7); ctx.arc(34, 36, 4, 0, 7); ctx.fill(); }
      else if (id === 'x:plane') { ctx.fillStyle = '#5a626e'; ctx.fillRect(8, 22, 32, 4); ctx.fillRect(22, 14, 4, 20); ctx.fillRect(8, 18, 3, 6); }
      else if (id === 'a:dog') { const im = dogFrame('tail', 0); ctx.save(); ctx.translate(46, 0); ctx.scale(-1, 1); ctx.drawImage(im, -2, 0, im.width * 4, im.height * 4); ctx.restore(); }   // v3.13：犬（右向き）
      else if (id === 'x:birds') { ctx.strokeStyle = '#5a626e'; ctx.lineWidth = 2; for (const [bx, by] of [[14, 20], [26, 16], [34, 26], [20, 30]]) { ctx.beginPath(); ctx.moveTo(bx - 5, by - 3); ctx.lineTo(bx, by); ctx.lineTo(bx + 5, by - 3); ctx.stroke(); } }
      else if (id === 'b:statue') {   // v2.38：社長像（台座つき・きらっと光る＋）
        ctx.fillStyle = '#9a958d'; ctx.fillRect(12, 36, 24, 8); ctx.fillStyle = '#b5b0a6'; ctx.fillRect(12, 36, 24, 2);
        ctx.drawImage(GOLD_BOSS, 12, 10, 24, 26);
        ctx.fillStyle = '#fff6c8'; ctx.fillRect(34, 8, 8, 2); ctx.fillRect(37, 5, 2, 8);
      }
      else if (id === 'x:stake') { ctx.fillStyle = '#7a5a3a'; ctx.fillRect(22, 10, 4, 32); ctx.fillStyle = '#5e4026'; ctx.fillRect(22, 10, 4, 3); }
      else if (id === 'x:rocket') { ctx.fillStyle = '#e8e2d8'; ctx.fillRect(18, 14, 12, 22); ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(16, 14); ctx.lineTo(24, 4); ctx.lineTo(32, 14); ctx.fill(); ctx.beginPath(); ctx.moveTo(18, 28); ctx.lineTo(12, 38); ctx.lineTo(18, 36); ctx.fill(); ctx.beginPath(); ctx.moveTo(30, 28); ctx.lineTo(36, 38); ctx.lineTo(30, 36); ctx.fill(); ctx.fillStyle = '#f0a040'; ctx.beginPath(); ctx.moveTo(20, 36); ctx.lineTo(24, 44); ctx.lineTo(28, 36); ctx.fill(); ctx.fillStyle = '#9fd0f0'; ctx.fillRect(22, 18, 4, 4); }
      else if (id === 'w:hot' || id === 'w:oil') { ctx.drawImage(sprite(id === 'w:oil' ? 'oilwell' : 'spring'), 0, 0, 48, 48); }
      else if (id === 'b:office') { cp = 24; ctx.translate(-OFFICE_C * 24, -(YARD_R + 1) * 24 + 44); const lv0 = S.office.lv; S.office.lv = 0; try { drawOffice0(); } finally { S.office.lv = lv0; } }
    } catch (e) { } finally { [ctx, cp] = saved; }
  }
  colCache.set(id, c2); return c2;
}
const paren = (a, b) => lang === 'en' ? `${a} (${b})` : `${a}（${b}）`;
const colName = id => { const T = tx(); if (id === 'p:guest' || id.startsWith('p:guest_')) return paren(T.col['p:guest'], T.col.clothNm[id === 'p:guest' ? 2 : +id.slice(8)]);
  if (id === 'v:guestCar' || id.startsWith('v:guestCar_')) return paren(T.col['v:guestCar'], T.col.carNm[id === 'v:guestCar' ? 1 : +id.slice(11)]);   // v2.28：色ごと
  return id.startsWith('i:') ? T.items[id.slice(2)] : id.startsWith('m:') ? T.mach[id.slice(2)] : id === 'lab' ? T.labName : isFacTool(id) ? T.fac[id] : T.col[id] || T[id] || id; };
function renderCol() {
  colScan();
  const T = tx(), ids = colIds(), got = ids.filter(colHave).length, box = $('colBody');
  $('colCount').textContent = `${got} / ${ids.length}`;
  if (box.dataset.k === lang + got) return;
  box.dataset.k = lang + got; box.innerHTML = '';
  for (const id of ids) {
    const have = colHave(id), cell = document.createElement('button'); cell.className = 'colCell' + (have ? '' : ' none');
    const pic = colPic(id), cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext('2d'); g.drawImage(pic, 0, 0);
    if (!have) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#9a9a9e'; g.fillRect(0, 0, 48, 48); }   // まだの物は灰色の影絵
    cell.append(cv); cell.title = have ? colName(id) : '？';
    cell.addEventListener('click', () => { cell.classList.remove('wig'); void cell.offsetWidth; cell.classList.add('wig'); $('colName').textContent = have ? colName(id) : T.col.unknown; });
    box.append(cell);
  }
}
// v1.98：資金の数字は、1ずつ数えて（だーっと）、桁がドラムのように上下に回る（点滅はしない）
let monD = null, monRaf = 0, monS = null, monLast = 0, monTo = 0, monSp = 60;
function moneyShow(m) {
  const v = Math.round(S.money);   // v2.02：お金に端数があっても、数字は整数の位置で止める（一の桁が半分ずれたまま、にならない）
  if (monD === null || monS !== S || inTitle || document.hidden) { monS = S; monD = monTo = v; }
  else if (v !== monTo) { monTo = v; monSp = Math.max(Math.abs(v - monD) / 0.6, 60); if (!monRaf) { monLast = performance.now(); monRaf = requestAnimationFrame(monStep); } }   // v2.00：同じ速さで数える（0.6秒で着く。最低でも1秒に60）
  moneyReel(m, monD);
}
function monStep(now) {
  const dt = Math.min(0.1, (now - monLast) / 1000); monLast = now;
  if (Math.round(S.money) !== monTo) { monTo = Math.round(S.money); monSp = Math.max(Math.abs(monTo - monD) / 0.6, 60); }
  const rem = monTo - monD, sp = monSp * dt;
  monD = Math.abs(rem) <= sp ? monTo : monD + Math.sign(rem) * sp;
  moneyReel($('money'), monD);
  monRaf = monD !== monTo ? requestAnimationFrame(monStep) : 0;
}
function moneyReel(m, vf) {   // 桁ごとに 0〜9 と 0 を縦に並べた帯。1万までは連続で回る（一の桁がくるくる、繰り上がりで上の桁もぐるっ）
  const vi = Math.round(vf), str = fmt(vi); m.classList.toggle('neg', vi < 0);
  const ch = [...str], isD = c => c >= '0' && c <= '9';
  let cells = [...m.children];
  if (cells.length !== ch.length || cells.some((c2, i) => (c2.className === 'reel') !== isD(ch[i]))) {
    m.textContent = '';
    cells = ch.map(c2 => { const sp = document.createElement('span'); if (isD(c2)) { sp.className = 'reel'; const st = document.createElement('i'); st.innerHTML = '0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9<br>0'; sp.append(st); } else sp.textContent = c2; m.append(sp); return sp; });
  }
  const plain = Math.abs(vi) < 10000, a = Math.abs(vf);
  for (let i = ch.length - 1, di = 0; i >= 0; i--) {
    if (!isD(ch[i])) { if (cells[i].textContent !== ch[i]) cells[i].textContent = ch[i]; continue; }
    let pos = +ch[i];
    if (plain) { const p10 = Math.pow(10, di), low = a % p10; pos = Math.floor(a / p10) % 10 + (di === 0 ? a % 1 : Math.max(0, low - (p10 - 1))); }
    const st = cells[i].firstChild; st.style.transition = plain ? 'none' : ''; st.style.transform = `translateY(${-pos}em)`; di++;
  }
}
function updateUI() {
  document.body.classList.toggle('noTrade', !adminMode());   // v2.15：取引メニューは管理モードの時だけ（報酬つき広告が使えるまで）
  if (S && !S.tut) tut2Poll();
  advTick(); xAvoidMsg(); tutGoalShow();
  const T = tx(), m = $('money');
  moneyShow(m);
  $('goalHud').textContent = S && !inTitle ? tx().coHud(S.office.lv) + coNextLine() : '';
  { let open = false; try { open = localStorage.getItem('dfMoneyOpen') === '1'; } catch (e) { } document.body.classList.toggle('moneyFold', !open); }   // 会社レベル（主な目標）
  const mn = S.stats.cur.sale - S.stats.cur.cost, mh = $('monthHud');   // 今月の収支（リアルタイム）
  mh.textContent = `${T.monthNet} ${mn > 0 ? '+' : ''}${fmt(mn)}`; mh.className = mn > 0 ? 'pos' : mn < 0 ? 'neg' : '';
  { const ag = avgGross(), ah = $('avgHud'), txt = ag === null ? '' : T.avgHud((ag > 0 ? '+' : ag < 0 ? '-' : '±') + fmt(Math.abs(Math.round(ag)))); if (ah.textContent !== txt) ah.textContent = txt; ah.className = ag > 0 ? 'pos' : ag < 0 ? 'neg' : ''; }   /* v3.17：24か月平均の粗利（キノメノ「ほっておくとこのくらいは増える会社」） */
  const month = Math.floor(S.time / TUNE.month);
  { const dt = T.date(Math.floor(month / 12) + 1, month % 12 + 1), de = $('date'); if (de.textContent !== dt) { const grow = dt.length !== de.textContent.length; de.textContent = dt; if (grow) fitHeader(); } }
  { const mb = $('monthFill'); if (mb && S) { const h = Math.round(100 * ((S.time % TUNE.month) / TUNE.month)); if (mb.dataset.h !== String(h)) { mb.dataset.h = h; mb.style.height = h + '%'; } } }   /* v2.54：月の進み具合（給料日までどれくらいか） */   // v2.27：日付の字数が変わったら、ヘッダーのはみ出しを測り直す
  const pTxt = running ? T.pause : T.play; if ($('playBtn').textContent !== pTxt) { $('playBtn').textContent = pTxt; fitHeader(); }   // 字が変わったら、はみ出しを測り直す
  const spSlow = (speeds()[speedIdx] || 1) < 1, spN = spSlow ? 0 : speedIdx + 1, spB = $('speedBtn');   /* v2.88：×0.5 は中の抜けた三角1つ */   // 速いほど ▶ が増える（数字は出さない）。文字だと iPhone で絵文字になって幅が変わるので、三角を描く
  if (spB.dataset.n !== String(spN)) { spB.dataset.n = spN; const W = 16, tw = 6, step = spN > 1 ? (W - tw) / (spN - 1) : 0, x0 = spN > 1 ? 0 : (W - tw) / 2;   // いつも同じ幅（16）に収める。数が多いほど詰める
    spB.innerHTML = spN === 0 ? `<svg viewBox="0 0 ${W} 8" width="20" height="10" aria-hidden="true"><path d="M${(W - tw) / 2 + 0.6} 0.9L${(W + tw) / 2 - 0.4} 4L${(W - tw) / 2 + 0.6} 7.1Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>` : `<svg viewBox="0 0 ${W} 8" width="20" height="10" fill="currentColor" aria-hidden="true">${[...Array(spN)].map((_, i) => `<path d="M${x0 + i * step} 0L${x0 + i * step + tw} 4L${x0 + i * step} 8Z"/>`).join('')}</svg>`; }
  spB.title = spB.ariaLabel = '×' + speeds()[speedIdx];
  const spHide = speeds().length < 2; if ($('speedBtn').hidden !== spHide) { $('speedBtn').hidden = spHide; fitHeader(); }   // 速くできるようになるまで出さない（出た時は、はみ出しを測り直す）
  // 端まで来た向きの▲▼◀▶は消す
  // 63：▲▼◀▶ の帯はなくした
  $('panBtn').classList.toggle('active', tool === 'pan');
  $('mapBtn').classList.toggle('active', !$('mapPanel').hidden);
  { const hb = $('homeBtn'), on = !!S && sk('homeBtn') > 0 && !inTitle; if (hb.hidden === on) { hb.hidden = !on; fitHeader(); } }
  $('menuBtn').hidden = menuOpen;
  $('catBar').hidden = !menuOpen;
  if (!menuOpen) $('subMenu').hidden = true;
  const curCat = catOfTool();
  document.querySelectorAll('#catBar .cat').forEach(b => {
    b.classList.toggle('active', curCat === b.dataset.cat);
    b.classList.toggle('open', openCat === b.dataset.cat);
  });
  // まだ使えない物は見せない（施設＝事務所レベル2から、スキル＝研究所ができてから）
  $('facBtn').hidden = true;   // v0.56：施設は「工事」にまとめた
  $('powerBtn').hidden = coLv() < 2 && S.stage < 2;   // 会社レベル1・岩盤0の前は「強化」を出さない（トラック・フォークリフトはタップで強化できる）
  $('skillBtn').hidden = !S.lab.built;
  $('tradeBtn').hidden = S.office.lv < 1;
  const curName = tool === 'none' || tool === 'pan' ? '' : tool === 'machine' ? T.mach[machSel] : tool === 'lab' ? T.labName : T[tool];
  const pipeTool = tool === 'pipe', dirTool = pipeTool || tool === 'conv' ||   /* v2.60：パイプの向きのボタン（部品）は、いったんやめてオートだけに（キノメノ。対策を考えてから） */ tool === 'sort' || tool === 'sort2' || tool === 'tee' || tool === 'cross' || tool === 'tri' || tool === 'branch' || tool === 'machine';
  $('menuCur').textContent = curName ? `（${curName}）` : '';
  // 選択中の道具（左下に表示）：名前・向き・費用
  const ct = $('curTool');
  ct.hidden = !curName;
  if (curName) {
    const cost = buildCost(toolId());
    const txt = `${curName}${cost ? '　' + fmt(cost) : ''}`;   // 向きは、すぐ右の向きのバーに出る
    if (ct.dataset.txt !== txt) {   // 変わった時だけ作り直す（押している間に作り直すと、押せない）
      ct.dataset.txt = txt; ct.textContent = '';
      const xb = document.createElement('span'); xb.className = 'ctx'; xb.textContent = '✕';
      const nm = document.createElement('span'); nm.textContent = txt; ct.append(xb, nm);   // ✕ を左に
    }
  } else ct.dataset.txt = '';
  document.querySelectorAll('.dir').forEach(b => b.classList.toggle('active', b.dataset.dir === dir));
  $('dirBar').hidden = !dirTool; document.querySelector('.dir[data-dir="auto"]').hidden = tool !== 'conv' || pipeTool;
  document.querySelectorAll('#dirBar .dir').forEach(b => { if (b.dataset.dir !== 'auto') b.hidden = pipeTool; });   /* v2.58：パイプは、引く向きのボタン（点線の四角の1辺が太い）に替える */
  document.querySelectorAll('.pside').forEach(b => { b.hidden = true; });
  document.querySelectorAll('.pax').forEach(b => { b.hidden = !pipeTool; b.classList.toggle('active', b.dataset.pax === pipeAxis()); });   /* v2.80：パイプは横／縦 */
  { const L = effLayer(); $('layerBtn').hidden = !(S.unlock && S.unlock.pipe); $('layerBtn').classList.toggle('active', !!(S.opts && S.opts.layer)); $('layerTag').hidden = !L || document.body.classList.contains('title'); $('layerTag').textContent = L === 2 ? T.layerPipe : L === 1 ? T.layerMach : ''; $('pipeAllBtn').hidden = tool !== 'pipeRm' || !pipeAllCount().n || document.body.classList.contains('title'); $('pipeAllBtn').textContent = T.pipeAll; const pm = $('pipeModeBtn'), pt = tool === 'pipe' || tool === 'pipex' || tool === 'pipeRm'; pm.hidden = !pt || document.body.classList.contains('title'); if (pt && tool !== 'pipeRm') pipeLastTool = tool; pm.textContent = tool === 'pipeRm' ? T.pipeToPut : T.pipeToRm; pm.classList.toggle('rm', tool !== 'pipeRm'); }   /* v2.80：レイヤー */
  if (pipeMigNote && !document.body.classList.contains('title') && !S.tut) { const q = pipeMigNote; pipeMigNote = null; say(T.pipeMig(q.n, q.back), 7000); }
  cv.classList.toggle('grab', tool === 'pan' && !(gesture && gesture.type === 'pan'));
  cv.classList.toggle('grabbing', !!(gesture && gesture.type === 'pan'));
  cv.classList.toggle('place', tool !== 'pan' && tool !== 'none');
  layoutFloats();
  if (S.tut || S.tut2 || (S.t3 && tutFrameOn())) tutArrow(); else if (!$('tutArrow').hasAttribute('hidden')) $('tutArrow').setAttribute('hidden', '');
}
// 浮いているボタン類の位置（実際の大きさを見て、重ならないように）
// 右下：メニュー（またはメニューを開いた列）→ その上に種類 → その上に向き
function layoutFloats() {
  const H = window.innerHeight;
  $('msg').style.top = '';   // メッセージは上の真ん中（資金などに重なってよい）
  const mh = $('moneyHud');
  if (S && !S.tut && !(S.tut2 && S.tut2.step !== 'wait')) $('tutMsg').style.top = '';   // はじめの手順のメッセージも、上に（引き出しと重ならない）   // 資金・目標・AIの表示と重ならないように
  const base = dashOn ? $('dash') : !$('catBar').hidden ? $('catBar') : $('menuBtn');
  const bt = base.getBoundingClientRect().top;
  let bottom = H - bt + 4;
  if (dashOn) bottom = H - bt;
  if (!$('subMenu').hidden) { $('subMenu').style.bottom = bottom + 'px'; bottom += $('subMenu').offsetHeight + 4 + (dashOn ? 22 : 0); }
  // 向きのバーは、左下の「× コンベア」のすぐ右に1本につなげる（入らない時は、その上の段）
  const ct2 = $('curTool'), db = $('dirBar');
  if (!ct2.hidden && !db.hidden) {
    const r2 = ct2.getBoundingClientRect(), W2 = window.innerWidth;
    db.classList.add('joined'); db.style.right = 'auto';
    if (r2.right + db.offsetWidth <= W2 - 4) { db.style.left = (r2.right - 1) + 'px'; db.style.bottom = (H - r2.bottom) + 'px'; db.style.height = r2.height + 'px'; db.classList.remove('above'); }
    else { db.style.left = r2.left + 'px'; db.style.bottom = (H - r2.top + 2) + 'px'; db.style.height = ''; db.classList.add('above'); }
  } else { db.classList.remove('joined', 'above'); db.style.left = ''; db.style.right = ''; db.style.height = ''; db.style.bottom = bottom + 'px'; }
  document.querySelectorAll('.panel.bottom').forEach(p => { p.style.bottom = (H - bt + (dashOn ? 0 : 4)) + 'px'; });
  syncDash();
}
let msgTimer = 0;
// 秘書の顔（16×16のドット絵）：good＝笑顔・bad＝困り顔・normal＝ふつう
const SEC_PAL = { k: '#2b2420', h: '#3b2b26', s: '#f6d2b4', S: '#e7b693', e: '#2b2b2e', w: '#ffffff', m: '#c0583c', c: '#f0a0a0', b: '#3f4a5c', B: '#56647c', t: '#f4f2ee', g: '#8a96a8' };
const SEC_BASE = [
  '.....hhhhhh.....', '...hhhhhhhhhh...', '..hhhhhhhhhhhh..', '..hhhsssssshhh..', '.hhhssssssssshh.', '.hhsssssssssshh.',
  '.hhsssssssssshh.', '.hhsssssssssshh.', '.hhsssssssssshh.', '..hhssssssssh...', '...hSsssssSh....', '.....SssssS.....',
  '....bbtttbbb....', '..bbbbBtBbbbbb..', '.bbbbbBtBbbbbbb.', '.bbbbbbbbbbbbbb.',
];
const SEC_FACE = {   // 目（行6）・まゆ（行5）・口（行9）・ほお（行8）
  normal: { 5: [[5, 'h'], [10, 'h']], 6: [[5, 'e'], [10, 'e']], 9: [[7, 'm'], [8, 'm']] },
  good:   { 5: [[5, 'h'], [10, 'h']], 6: [[4, 'e'], [6, 'e'], [9, 'e'], [11, 'e']], 7: [[5, 'e'], [10, 'e']], 8: [[4, 'c'], [11, 'c']], 9: [[6, 'm'], [9, 'm']], 10: [[7, 'm'], [8, 'm']] },
  bad:    { 5: [[4, 'h'], [6, 'h'], [9, 'h'], [11, 'h']], 4: [[5, 'h'], [10, 'h']], 6: [[5, 'e'], [10, 'e']], 9: [[7, 'm'], [8, 'm']], 10: [[6, 'm'], [9, 'm']] },
};
const SEC_CV = {};
const WHO_PAL = {   // 部署の人：髪（h）・服（b,B）・えり（t）の色を変える
  sec: {}, hr: { h: '#7a4a2a', b: '#3f7a52', B: '#5a9a6e' }, tech: { h: '#2a2a2a', b: '#6a6f78', B: '#8a909a', t: '#e8c34a' }, sales: { h: '#4a3020', b: '#2a3550', B: '#3a4a6a', t: '#d8402c' },
};
function secFace(mood, who = 'sec') {
  const id = mood + who; if (SEC_CV[id]) return SEC_CV[id];
  const pal = { ...SEC_PAL, ...(WHO_PAL[who] || {}) };
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
  const base = who === 'sec' ? SEC_BASE : SEC_BASE.map((row, y) => (y < 3 ? row.replace(/h/g, (m2, x) => (x > 3 && x < 12 ? 'h' : '.')) : row));   // 部署の人は短い髪
  base.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  for (const [y, pts] of Object.entries(SEC_FACE[mood] || SEC_FACE.normal)) for (const [x, ch] of pts) { g.fillStyle = pal[ch]; g.fillRect(x, +y, 1, 1); }
  return (SEC_CV[id] = c);
}
const secOn = () => !!S && S.office.lv >= 2;   // 秘書は、会社レベル3から（それまでは名前も顔もないお知らせ）
// 気分：困った知らせは bad、うれしい知らせは good
function moodOf(t) {
  const T = tx();
  const bad = [T.noMoney, T.cantPlace, T.cantDig, T.underOnly, T.full, T.quit, T.busy, T.forkFull, T.needLab, T.labWhere, T.saveNG, T.landHint];
  if (bad.includes(t)) return 'bad';
  return 'normal';
}
function secIcon(mood, cls, who) { const c = document.createElement('canvas'); c.width = c.height = 16; c.className = cls || 'secIcon'; const g = c.getContext('2d'); g.drawImage(secFace(mood, who), 0, 0); return c; }
let msgAt = null, tutSayOk = false;   // メッセージに関係する所・案内中でも出す知らせ（大事な物だけ）（タップでそこへ飛ぶ）
function machHint(m) {   /* v3.18：ふるい・溶鉱炉を、はじめて自分で置いた時に1回だけ秘書が使い方を言う（キノメノ「やってみるか」。Lv3 で止まる人が多い） */
  const h = (tx().machHint || {})[m]; if (!h || !S) return;
  const o = S.hintM || (S.hintM = {}); if (o[m]) return; o[m] = 1;
  setTimeout(() => say(h, 9000, 'good'), 400);
}
function say(t, ms, mood, at, who) {
  const el = $('msg');
  if (t && S && (S.tut || S.tut2) && t !== tx().tutDone && !tutSayOk) return;   // v1.40：案内が全部終わるまで、ふつうのメッセージは出さない   // 案内の間は、ふつうのメッセージは出さない
  if (t && (tripGather || launchT) && !t.startsWith(tx().tripCall) && t !== tx().tripGo) return;   // 集合・発進の間は、社員旅行の知らせだけ
  msgAt = at || null; el.classList.toggle('jump', !!msgAt);
  if (!t) { el.innerHTML = ''; xAvoidMsg(); return; }
  mood = mood || moodOf(t);
  if (t === tx().noMoney || t === tx().full || t === tx().busy) sfx('deny'); else if (mood === 'good' || mood === 'bad') sfx(mood);   // v2.89・v2.90：押せない時は「ぶっ」
  el.innerHTML = ''; el.className = 'msg ' + mood + (msgAt ? ' jump' : '');
  const tx_ = document.createElement('span'); tx_.className = 'mtext'; tx_.textContent = t;
  if (who || secOn()) el.append(secIcon(mood, null, who || 'sec'), tx_); else el.append(tx_);
  const mx = document.createElement('span'); mx.className = 'mx'; mx.textContent = '✕'; el.append(mx);   // v1.42：消す×（メッセージのどこを押しても消える）
  el.classList.toggle('jump', !!msgAt);
  clearTimeout(msgTimer);
  msgTimer = setTimeout(() => { el.innerHTML = ''; xAvoidMsg(); }, ms || Math.max(2200, 900 + t.length * 90));   // 長い文は長めに出す
  requestAnimationFrame(xAvoidMsg);   // ×と重なったら下げる
}

function setupText() {
  document.title = lang === 'en' ? 'Dig Factory Tycoon' : 'ほりほり工場';   // 共有・ホーム画面の名前も言語に合わせる
  { const m = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (m) m.content = lang === 'en' ? 'Dig Factory' : 'ほりほり工場'; }
  const T = tx();
  document.documentElement.lang = lang === 'en' ? 'en' : 'ja';
  document.title = T.title;
  document.querySelectorAll('[data-t]').forEach(el => { const v = T[el.dataset.t]; if (typeof v === 'string') el.textContent = v; });
  { const sb = ITCH ? 'https://horihori.kinomeno.com/' : '', gl = $('tGuide'); if (gl) gl.href = sb + (lang === 'en' ? 'en/guide/' : 'guide/'); const ul = $('tUpd'); if (ul) ul.href = sb + (lang === 'en' ? 'en/guide/updates.html' : 'guide/updates.html'); }   /* itch.io 版は本サイトのページへ */   /* v2.52：更新情報も */   // v2.13：ガイド（説明ページ）は言葉に合わせる
  { const sl = ITCH ? ' (' + (window.KN_SITE || 'itch.io') + ')' : ''; $('ver').textContent = 'v' + VERSION + sl; $('tVer').textContent = 'v' + VERSION + sl; }   /* v3.11：ほかのサイトに載せる版は、そのサイトの名前（KN_SITE） */
  document.querySelectorAll('[data-lang]').forEach(b => b.classList.toggle('active', b.dataset.lang === lang)); slotUI();
  document.querySelector('#hdr .wm').hidden = lang === 'en';
  $('adminBtn').hidden = true; admDotUpd();   /* v3.03：管理のボタンは設定の中へ（ヘッダーだとスクショに写る）。管理モードの時は左上に小さな点 */
  $('panBtn').title = T.pan;
  document.querySelectorAll('.credit').forEach(el => {
    el.innerHTML = '';
    const who = document.createElement('span'); who.append(document.createTextNode(T.author + '：'));
    const a = document.createElement('a'); a.href = SITE_URL; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'kinomeno.com';
    who.append(a);
    const k = document.createElement('a'); k.href = 'https://ko-fi.com/kinomeno'; k.target = '_blank'; k.rel = 'noopener'; k.textContent = T.kofi;
    const n = document.createElement('a'); n.href = NOTE_URL; n.target = '_blank'; n.rel = 'noopener'; n.textContent = T.tip;
    el.append(who, k, n);
  });
  for (const id of PANELS) if (!$(id).hidden) renderPanel(id);
  updateUI(); fitHeader();   // 言葉を変えたら、ヘッダーのはみ出しを測り直す
}

// ---- 入力 ----
const ptrs = new Map();
let gesture = null, down = false, lastK = -1, dragSet = new Set(), lastPend = false;
// 指を離した時のタップ：設置中は置く（地上の施設・地下の物はメニュー）
function tapPlace(p) {
  if (S.tut && tutTap(p)) return;
  if (tool !== 'dig' && (!isBuildTool() || p.r < SKY) && tapAt(p)) return;
  apply(p.c, p.r, false, p);
}
function local(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function cellAtXY(x, y) { const wx = (x - offX) / cp + cam.x, wy = y / cp + cam.y; return { c: Math.floor(wx), r: Math.floor(wy), wx, wy }; }
const stLabel = st => { const T = tx(); return st.type === 'machine' ? T.mach[st.m] : st.type === 'sort' ? T.sortTitle : st.type === 'well' ? T.wellName[st.kind] : st.type === 'pipe' ? T.pipe : T[st.tid || st.type] || st.type; };
// v2.38：社長を押すと一言（続けて押すと「連打が好き？」「いたいいたい」）・社長像を押すと説明
let bossPokeN = 0, bossPokeT = -1e9, followObj = null, followWait = null;
if ($('followTag')) onTap($('followTag'), () => { followObj = null; followWait = null; });
const obsJobOk = w => !!(w && w.target && !(w.state === 'drive' && w.target.type === 'truck' && w.target.phase !== 'here') && !(w.boss && !S.bossWork));   /* v3.00：観察中の「別の仕事へ」が押せるか（作業員の窓と同じ条件） */
if ($('followJob')) onTap($('followJob'), () => { const w = followObj; if (!w || w.stamina === undefined || !S.workers.includes(w) || !obsJobOk(w)) return; leavePost(w); const L = tx().obs.say.move; obsSay(w, L[Math.floor(Math.random() * L.length)]); });   /* v3.03：押したら吹き出し（前は画面の上に知らせ）。v3.00：観察中に、別の仕事へ行かせる（ずっと同じ機械だと見ていて退屈） */   /* 古い index.html が残っていても止まらないように */   // 札を押すと、ついていくのをやめる   // v2.41：followWait＝機械の中で待っている／地上に着いた
function pokeAt(wx, wy) {
  const T = tx();
  if (sk('statue') && Math.abs(wx - (OFFICE_C + 0.846)) < 0.22 && wy > YARD_R + 0.5 && wy < YARD_R + 1.05) { say(T.statueDesc, 4500); return true; }
  return false;   // v2.47：地図で社長を押してもしゃべらない（社長が重なるマスで「どちらを選ぶ」が出なかった）。連打の「いたいいたい」は事務所の断面図の社長室だけ
}
function tapAt(p) {
  if (!S.tut && S.tut2 && S.tut2.step !== 'wait' && !$('tutNext').hidden && !tutInTarget(p.c, p.r)) { if (tutCell) tutShake(); tutPageNext(); return true; }   // v2.00：▼ が出ている時は、地図を押しても文字送り
  if (!tutCellOk(p.c, p.r)) { tutShake(); if (tutLockOn() && !tutTarget()) tutLockSay(); return true; }   // v1.90
  if (S.tut && tutTap(p)) return true;   // はじめの手順
  if (tool === 'none' && t3Def() && (t3Def().guide === 'hire' || t3Def().guide === 'coUp') && (isOffice(p.c, p.r) || officeTap(p.c, p.r))) { if ($('office').hidden) togglePanel('office'); return true; }   // v2.47：案内で事務所へ誘導中は、社長・リフト・資源が重なっていても事務所を開く
  if (p.wx !== undefined && tool === 'none' && dogUp() && dogHit(p.wx, p.wy)) { dogTap(); return true; }   // v3.13：屋上・フォークリフトの上の犬は、吹き出しや事務所より先
  if (p.wx !== undefined && roofBub && tool === 'none' && p.wx >= roofBub.x0 && p.wx <= roofBub.x1 && p.wy >= roofBub.y0 && p.wy <= roofBub.y1) { focusCoUp(); return true; }   /* v2.51：屋上の吹き出し */
  if (p.wx !== undefined && p.wy < YARD_R && skyTap(p.wx, p.wy)) return true;   // 19・20：空の鳥・飛行機
  if (p.wx !== undefined && (tool === 'none' || tool === 'pan') && pokeAt(p.wx, p.wy)) return true;   // v2.38：社長・社長像を押す
  const truckT = p.r === YARD_R && p.c === BED && BED >= 0, offT = isOffice(p.c, p.r) || officeTap(p.c, p.r), labT = isLab(p.c, p.r);
  const openLab = () => { if (S.lab.built) togglePanel('skillPanel'); else say(tx().needLab); };
  if (tool !== 'none') {   // 道具を持っている時：撤去なら、そのまま撤去へ（メニューは開かない）
    if (tool !== 'remove' && tool !== 'keepin') { if (truckT) { openPop('truck'); return true; } if (offT) { togglePanel('office'); return true; } if (labT) { openLab(); return true; } }
  }
  if (!owned(p.c) && p.r >= YARD_R && tool === 'none' && p.wx !== undefined && dogHit(p.wx, p.wy)) { dogTap(); return true; }   // v3.13：敷地の外の犬
  if (!owned(p.c) && p.r >= YARD_R && tool === 'none') { say(tx().landHint, 3500); return true; }
  const T = tx(), s = inB(p.c, p.r) && (S.st.get(key(p.c, p.r)) || postOf(p.c, p.r)), ev = inB(p.c, p.r) && S.elev[key(p.c, p.r)];
  if (tool === 'none') {   // 重なっている物は、全部どれを選ぶか選べる（1つだけなら、すぐそれ）
    const cands = [];
    if (truckT) cands.push([T.truck, () => openPop('truck')]);
    if (offT) cands.push([T.office, () => togglePanel('office')]);
    if (labT) cands.push([T.labName, openLab]);
    const addKinds = (list, c0, r0) => {   // 資源は種類ごとにまとめる（数つき）
      const cnt = new Map();
      for (const it of list) { const id = it.k + '|' + (it.of || ''); const e = cnt.get(id) || { k: it.k, of: it.of, n: 0, obj: it }; e.n++; cnt.set(id, e); }
      for (const e of [...cnt.values()].sort((x, y) => y.n - x.n)) cands.push([((e.k === 'bag' || e.k === 'crate') && e.of ? `${T.items[e.k]}（${T.items[e.of]}）` : T.items[e.k]) + (e.n > 1 ? ` ×${e.n}` : ''), () => openPop({ type: 'item', k: e.k, of: e.of, c: c0, r: r0, obj: e.obj })]);
    };
    if (p.wx !== undefined) addKinds(S.items.filter(it => Math.hypot(it.x - p.wx, it.y - p.wy) < 0.4), p.c, p.r);   // 資源（動いている物）
    if (p.wx !== undefined) {   /* v2.95：絵の位置で当てる（キノメノ「作業員を選びたいとタップしても、なかなか選択の中に出ない」）。前は足元の点から0.38で、絵は少し下・縦に動く時は半マス右に描くので、絵の半分ほどしか当たらなかった（測定：絵の45%・縦に動く時は7%）。近い順に3人まで */
      const ws = []; for (const w of S.workers) { if (w.state === 'off' || w.state === 'rest' || w.state === 'idle' || (w.state === 'drive' && w.target && w.target.type === 'truck' && w.target.phase !== 'here')) continue; const walk = w.state !== 'drive' && w.state !== 'work'; const cx = w.x + (walk ? (w.lx || 0) : 0), cy = w.y + (walk ? 0.27 : 0), d = Math.hypot(cx - p.wx, cy - p.wy); if (d < (walk ? 0.45 : 0.38)) ws.push([d, w]); }
      ws.sort((x, y) => x[0] - y[0]); for (const [, w0] of ws.slice(0, 3)) cands.push([w0.dog ? T.dogName : w0.boss ? T.bossTitle : `${T.workerName}　${T.lv(w0.lv)}`,   /* v2.54：社長も選べる */ () => openPop({ type: 'worker', w: w0, c: p.c, r: p.r })]);
    }   // v2.38：作業員
    if (p.wx !== undefined && dogHit(p.wx, p.wy)) cands.push([T.dogName, dogTap]);   // v3.13：犬
    if (p.r === YARD_R && facAt(p.c)) { const f0 = facAt(p.c); cands.push([T.fac[f0.f], () => openPop(f0)]); }
    if (p.r === YARD_R) { const f = S.forks.find(o => Math.abs(o.x - (p.c + 0.5)) < 0.6); if (f) cands.push([T.forkName, () => openPop(f)]); }
    if (p.r === YARD_R && S.dock[p.c] && S.dock[p.c].length) addKinds(S.dock[p.c], p.c, p.r);   // 地上に出た資源の山：種類ごと
    if (s) cands.push([stLabel(s), () => openPop(s)]);
    if (ev) cands.push([T.elev, () => openPop({ type: 'elev', c: p.c, r: p.r })]);
    if (p.wx !== undefined) { const h = pipeNear(p.wx, p.wy, 0.22); if (h) cands.push([h.x !== undefined ? T.pipex : T.pipe, () => openPop({ type: 'pipe', e: h.e, x: h.x, c: p.c, r: p.r })]); }   // v2.80：辺のパイプ・立体交差
    if (inB(p.c, p.r) && S.lamps[key(p.c, p.r)]) cands.push([T.lamp, () => openPop({ type: 'lamp', c: p.c, r: p.r })]);
    if (inB(p.c, p.r) && (S.decos || {})[key(p.c, p.r)]) { const id = S.decos[key(p.c, p.r)]; cands.push([T[id], () => openPop({ type: 'deco', id, c: p.c, r: p.r })]); }
    if (inB(p.c, p.r) && (S.vends || {})[key(p.c, p.r)]) cands.push([T.vend, () => openPop({ type: 'lamp', vend: true, c: p.c, r: p.r })]);
    if (!s && inB(p.c, p.r) && S.lids[key(p.c, p.r)]) cands.push([T.lidName, () => openPop({ type: 'lid', c: p.c, r: p.r })]);
    { const L = effLayer(), isP = q => q[0] === T.pipe || q[0] === T.pipex; if (L === 2) { const pc = cands.filter(isP); if (!pc.length) return true; cands.length = 0; cands.push(...pc); } else if (L === 1) { for (let i = cands.length - 1; i >= 0; i--) if (isP(cands[i])) cands.splice(i, 1); } }   /* v2.80：レイヤー */
    if (cands.length === 1) { cands[0][1](); return true; }
    if (cands.length > 1) { openPop({ type: 'pick', c: p.c, r: p.r, opts: cands }); return true; }
  } else {
    if (p.r === YARD_R && facAt(p.c) && tool !== 'remove' && tool !== 'keepin') { openPop(facAt(p.c)); return true; }
    if (s && tool !== 'remove' && tool !== 'keepin') { openPop(s); return true; }
  }
  // 何も選んでいない時に土をタップ → 「掘削？」（掘れる所だけ）
  const b = tool === 'none' && inB(p.c, p.r) && p.r >= SKY && blk(p.c, p.r);
  if (b) {
    if (diggable().has(key(p.c, p.r)) && !(b.mat === 'rock' && false)) { openPop({ type: 'digcell', c: p.c, r: p.r }); return true; }
    if (b.mat === 'rock' && diggable().has(key(p.c, p.r))) { say(tx().needDig(rockLv(b.layer))); return true; }
    if (owned(p.c)) { openPop({ type: 'digcell', c: p.c, r: p.r, look: true }); return true; }   // 45：掘れない所も、中の資源の割合を見られる
  }
  return false;
}
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  const q = local(e);
  ptrs.set(e.pointerId, q);
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 指の情報が無い環境 */ }
  if (ptrs.size === 2) {
    down = false; if (gesture && gesture.tm) clearTimeout(gesture.tm);
    const [a, b] = [...ptrs.values()];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    gesture = { type: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: cam.z,
      wc: (mx - offX) / cp + cam.x, wr: my / cp + cam.y };
    return;
  }
  if (ptrs.size > 2) return;
  const hadPop = !!popTarget || PANELS.some(id => !$(id).hidden) || !!openCat;
  const eat = msgTapEat;   // v2.50：知らせを消しただけの1回目のタップは、置かない・開かない（なぞる・画面を動かすは今までどおり）
  lastPend = !!popTarget && popTarget.type === 'pend';
  closePop(); closePanels();
  if (openCat) { openCat = null; renderSub(); }
  const pendTap = popTarget === null && hadPop && lastPend;   // ドリルの仮置き中に別のマスを押した → そこへ置き直す
  if (tool === 'pan' || e.button === 1 || e.button === 2 || !isDragTool(tool)) {
    gesture = { type: 'pan', sx: q.x, sy: q.y, cx: cam.x, cy: cam.y, moved: false, hadPop: hadPop && !pendTap, tap: e.button === 0 && tool !== 'pan', eat };
    updateUI();
    return;
  }
  const p = cellAtXY(q.x, q.y);
  dragDir = null;
  if (e.pointerType !== 'mouse') {   // 指：すぐ離したら1つ置く・動かしたら画面の移動・長押ししてからなぞると続けて置く
    gesture = { type: 'hold', sx: q.x, sy: q.y, cx: cam.x, cy: cam.y, p, hadPop, eat };
    const g = gesture;
    g.tm = setTimeout(() => { if (gesture === g && !g.hadPop && g.p.r >= SKY) startDrag(g.p); }, 380);
    updateUI();
    return;
  }
  // 設置中は、地下の物をタップすると上書き（地上の施設はいつもどおりメニュー）
  if (tool !== 'dig' && (!isBuildTool() || p.r < SKY) && tapAt(p)) return;
  if (hadPop || eat) return;   // マウス：知らせを消した1回目は置かない
  startDrag(p);
});
// なぞって続けて置く（マウスは押したらすぐ。指は長押ししてから）
function startDrag(p) {
  gesture = null;
  down = true; lastK = key(p.c, p.r); dragSet = new Set(); apply(p.c, p.r, false, p);
  const s0 = S.st.get(lastK); if (s0 && s0.type === 'conv') dragSet.add(s0);
  try { if (navigator.vibrate) navigator.vibrate(12); } catch (err) { /* 震えない端末 */ }
  updateUI();
}
cv.addEventListener('pointermove', e => {
  const q = local(e);
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, q);
  hover = cellAtXY(q.x, q.y);
  if (gesture && gesture.type === 'pinch' && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()];
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    cam.z = gesture.z0 * Math.hypot(a.x - b.x, a.y - b.y) / gesture.d0;
    metrics();
    if (COLS * cp > cw) cam.x = gesture.wc - (mx - offX) / cp;
    cam.y = gesture.wr - my / cp;
    metrics();
    return;
  }
  if (gesture && gesture.type === 'hold') {   // 長押しの前に指が動いた → 画面の移動（置かない）
    if (Math.abs(q.x - gesture.sx) + Math.abs(q.y - gesture.sy) <= 10) return;
    clearTimeout(gesture.tm);
    gesture = { type: 'pan', sx: gesture.sx, sy: gesture.sy, cx: gesture.cx, cy: gesture.cy, moved: true, hadPop: true, tap: false };
  }
  if (gesture && gesture.type === 'pan') {
    if (Math.abs(q.x - gesture.sx) + Math.abs(q.y - gesture.sy) > 8) { gesture.moved = true; followObj = null; followWait = null; camGlide = null; }   // v2.38：なぞったら、ついていくのをやめる
    if (!gesture.moved) return;   // 少し動いただけなら、まだタップ扱い（画面は動かさない）
    cam.x = gesture.cx - (q.x - gesture.sx) / cp;
    cam.y = gesture.cy - (q.y - gesture.sy) / cp;
    metrics();
    return;
  }
  if (!down) return;
  const k = key(hover.c, hover.r);
  if (k !== lastK) {
    const pk = lastK; lastK = k;
    if (tool === 'conv') {   // なぞった向きにそろえる（曲がり角も）。v0.61から基本機能
      const dc = cOf(k) - cOf(pk), dr = rOf(k) - rOf(pk);
      const d = dc === 1 && !dr ? 'right' : dc === -1 && !dr ? 'left' : dr === 1 && !dc ? 'down' : dr === -1 && !dc ? 'up' : null;
      if (d) { const ps = S.st.get(pk); if (ps && dragSet.has(ps)) ps.dir = d; dragDir = d; }
    }
    apply(hover.c, hover.r, true, hover);

    const ns = S.st.get(k); if (ns && ns.type === 'conv') dragSet.add(ns);
    updateUI();
  }
});
function endPtr(e) {
  const q = ptrs.get(e.pointerId);
  ptrs.delete(e.pointerId);
  if (gesture && gesture.type === 'hold') {   // 長押しにならずに離した → 1つ置く（物があればメニュー）
    clearTimeout(gesture.tm); const g = gesture; gesture = null;
    if (!g.hadPop && !g.eat && e.type === 'pointerup') { const p = g.p; if (!(tool !== 'dig' && (!isBuildTool() || p.r < SKY) && tapAt(p))) apply(p.c, p.r, false, p); }
  }
  if (gesture && gesture.type === 'pan' && !gesture.moved && e.button === 0 && q && !gesture.hadPop && !gesture.eat) { const p = cellAtXY(q.x, q.y); if (gesture.tap) tapPlace(p); else tapAt(p); }
  if (ptrs.size === 0) gesture = null;
  else if (gesture && gesture.type === 'pinch') gesture = null;
  down = false;
  updateUI();
}
cv.addEventListener('pointerup', endPtr);
cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('pointerleave', () => { hover = null; });
cv.addEventListener('wheel', e => {
  e.preventDefault();
  const q = local(e);
  if (e.ctrlKey) zoomAt(q.x, q.y, Math.exp(-e.deltaY * 0.002));
  else { cam.y += e.deltaY / cp; cam.x += e.deltaX / cp; metrics(); }
}, { passive: false });

// ▲▼◀▶：押している間なめらかに動く
const moveHeld = new Set();
document.querySelectorAll('.mv').forEach(b => {
  const d = b.dataset.mv;
  const start = e => { e.preventDefault(); moveHeld.add(d); try { b.setPointerCapture(e.pointerId); } catch (err) { /* 無視 */ } };
  const stop = () => moveHeld.delete(d);
  b.addEventListener('pointerdown', start);
  b.addEventListener('pointerup', stop);
  b.addEventListener('pointercancel', stop);
  b.addEventListener('pointerleave', stop);
});
function applyMove(dt) {
  if (!moveHeld.size) return;
  const sp = 8 * dt;
  for (const d of moveHeld) { const [dx, dy] = DIRS[d]; cam.x += dx * sp; cam.y += dy * sp; }
  metrics();
}

document.querySelectorAll('.dir').forEach(b => b.addEventListener('click', () => { dir = b.dataset.dir; memSet(toolId(), dir); updateUI(); }));
document.querySelectorAll('.pax').forEach(b => b.addEventListener('click', () => { memSet('pipeAx', b.dataset.pax); updateUI(); }));   /* v2.80 */
$('layerBtn').addEventListener('click', () => { S.opts = S.opts || {}; S.opts.layer = (((S.opts.layer || 0) + 1) % 3); updateUI(); });   /* v2.80：両方 → 機械 → パイプ */
document.querySelectorAll('.pside').forEach(b => b.addEventListener('click', () => { const v = +b.dataset.ps; pipeSides = v ? pipeSides ^ v : 0; updateUI(); }));   /* v2.58：向きは何個でも選べる。オートで全部外す */
$('playBtn').addEventListener('click', () => { running = !running; updateUI(); });
$('speedBtn').addEventListener('click', () => { speedIdx = (speedIdx + 1) % speeds().length; updateUI(); });
$('zoomIn').addEventListener('click', () => zoomAt(cw / 2, ch / 2, 1.25));
$('zoomOut').addEventListener('click', () => zoomAt(cw / 2, ch / 2, 0.8));
$('topBtn').addEventListener('click', () => { cam.y = camTop(); metrics(); });
$('powerBtn').addEventListener('click', () => togglePanel('powerPanel'));
$('tradeBtn').addEventListener('click', () => togglePanel('tradePanel'));
$('skillBtn').addEventListener('click', () => { if (S.lab.built) togglePanel('skillPanel'); });
$('helpBtn').addEventListener('click', () => togglePanel('help'));
$('t3Goal').addEventListener('click', e => { e.stopPropagation(); if ($('office').hidden) togglePanel('office'); });   /* v3.11：目標の札を押すと事務所 */
$('moneyHud').addEventListener('click', () => { let open = false; try { open = localStorage.getItem('dfMoneyOpen') === '1'; localStorage.setItem('dfMoneyOpen', open ? '0' : '1'); } catch (e) { } updateUI(); });   // 7：資金をタップで開く／畳む
const setHideUI = on => { document.body.classList.toggle('hideUI', on); $('unhideBtn').hidden = !on; if (!on) fitHeader(); closePanels(); closePop(); openCat = null; renderSub(); resize(); updateUI(); };   // v2.16：戻した瞬間に、ヘッダーを詰め直す
$('hideBtn').addEventListener('click', () => setHideUI(true));
$('unhideBtn').addEventListener('click', () => setHideUI(false));
{ let taps = []; $('tVer').addEventListener('click', () => {   // 管理モードの入り口（ふつうの人は押さない所）
  if (ITCH_LOCK) return;   // itch.io 版は入れない
  const now = performance.now(); taps = taps.filter(t => now - t < 3000); taps.push(now);
  if (taps.length < 5) return; taps = [];
  const on = !adminMode(); try { localStorage.setItem('dfAdminMode', on ? '1' : '0'); } catch (e) { }
  admDotUpd();
  const el = $('tVer'); el.dataset.v = el.dataset.v || el.textContent; el.textContent = el.dataset.v + (on ? '　admin ON' : '　admin OFF'); setTimeout(() => { el.textContent = el.dataset.v; }, 2000);
}); }
$('colBtn').addEventListener('click', () => togglePanel('colPanel'));
$('sndBtn').addEventListener('click', () => togglePanel('sndPanel'));
$('setBtn').addEventListener('click', () => togglePanel('settings'));
if ($('tLoad')) $('tLoad').addEventListener('click', () => tLoadOpen());   /* v3.04（試作） */
$('adminBtn').addEventListener('click', () => togglePanel('admin'));
function admDotUpd() { let d = $('admDot'); if (!d) { d = document.createElement('i'); d.id = 'admDot'; d.setAttribute('aria-hidden', 'true'); document.body.append(d); } d.hidden = !adminMode(); }   /* v3.03：管理モードの印（左上の小さな点・さりげなく） */
// タイトルを押すと「タイトルにもどりますか？」（自動でセーブしてから）
document.querySelector('#hdr .brand').addEventListener('click', () => askConfirm(tx().confirmTitle, () => { autoSave(); showTitle(); }));
$('resetBtn').addEventListener('click', () => askConfirm(tx().confirmReset, () => {
  closePop(); closePanels(); newGame(); resetCam(); updateUI(); autoSave();
}));
window.addEventListener('keydown', e => {
  if (!$('confirm').hidden || inTitle) return;
  if (e.code === 'Space') { e.preventDefault(); running = !running; }
  else if (e.key === 'r' || e.key === 'R') { dir = ROT[(ROT.indexOf(dir) + 1) % 4]; memSet(toolId(), dir); }
  else if (e.key === '0') tool = tool === 'pan' ? 'none' : 'pan';
  else if (e.key === '1') tool = 'drill';
  else if (e.key === '2') tool = 'conv';
  else if (e.key === '3') tool = 'sort';
  else if (e.key === '4') tool = 'remove';
  else if (e.key === '5') tool = 'dig';
  else if (e.key === 'Escape') { if (!popTarget && PANELS.every(id => $(id).hidden)) tool = 'none'; closePop(); closePanels(); }
  else return;
  updateUI();
});
window.addEventListener('resize', resize); window.addEventListener('resize', () => { if (inTitle) titleCam(); });   /* v2.52 */
if (window.ResizeObserver) new ResizeObserver(() => { resize(); if (inTitle) titleCam(); }).observe(cv);   /* v2.58：タイトルの出入りで画面の高さだけ変わる時も合わせる（ずれていて、事務所を押してもハローが出なかった） */
// ヘッダーがはみ出していたら、段階的に詰める（画面幅の決め打ちではなく、実際に測る）
function fitHeader() {
  try { document.documentElement.style.setProperty('--mb', moneyBot() + 'px'); } catch (e) { }   // v2.39：資金の行の下（窓・メッセージはここより下）
  const h = $('hdr'), rows = [...h.querySelectorAll('.hrow')];
  if (document.body.classList.contains('hideUI') || h.offsetParent === null && getComputedStyle(h).display === 'none') return;   // v2.16：隠れている間は測らない（測れずに詰めた形が外れ、戻った瞬間ずれていた）
  const over = () => rows.some(r => r.scrollWidth > r.clientWidth + 1);
  h.classList.remove('c1', 'c2', 'c3', 'c4', 'c5', 'c6');
  for (const c of ['c1', 'c2', 'c3', 'c4', 'c5', 'c6']) { if (!over()) break; h.classList.add(c); }   // c4：「ズーム」の字と区切りを消す・c5：さらに詰める・c6：タイトルを小さく（v2.27：ひらがな＋幅320で足りなかった）
}
window.addEventListener('resize', fitHeader);
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });   // iOS：ページ全体の拡大を止める
function setFold(f) {
  document.body.classList.toggle('hfold', f);
  $('unfoldBtn').hidden = !f;
  fitHeader(); resize(); updateUI();
}
onTap($('foldBtn'), () => setFold(true));
onTap($('unfoldBtn'), () => setFold(false));
setInterval(fitHeader, 1000);   // 資金の桁が増えたときも
requestAnimationFrame(fitHeader);

// ---- テスト用：自動プレイ（簡単なAI） ----
// 雇う・会社レベル・研究所・研究・強化（ドリル・トラック・フォークリフト・売値）に加えて、
// build=true なら「設置」も考える：ドリルを増やす／コンベアの列の途中に機械を入れる／湧き口をパイプでつなぐ／地上の施設を建てる
// 機械を入れる段（地下1段目から数えて）：上ほど最後の仕上げ。下の機械で作った物が、上の機械に流れて行く
const AUTO_SLOT = { bagger: 0, kiln: 1, crusher: 2, factory: 3, smelter: 4, polisher: 5, cutter: 6, washer: 7 };
const dockTotal = () => Object.values(S.dock).reduce((a, p2) => a + p2.length, 0);   // v1.90：地上にたまった荷の数
const autoFreeCol = () => { for (let c = S.landL; c <= S.landR; c++) if (surfaceFree(c)) return c; return undefined; };
function autoPut(k, obj, cost) {   // 地下に置く（今ある物は撤去してから）
  if (S.money < cost) return false;
  if (S.st.has(k)) removeAt(k);
  spend(cost, cOf(k) + 0.5, rOf(k) + 0.3); S.st.set(k, obj); S.stVer++;
  return true;
}
// 湧き口から地下1段目まで、空いたマスをたどってパイプの道を探す
// 湧き口から地下1段目まで、パイプの道を探す。空いたマス（安い）と、掘れる土（掘る費用がかかる）を通れる。
// 縦穴のコンベアなど、置いた物のあるマスは通れない（湧き口はたいてい縦穴の底にできるので、横の土を掘って上がる）
function autoPipePath(wk, kind) {   // v1.72：湧き口から、その液体を使う施設の真下（地下1段目）まで、掘ってあるマスだけを通る道
  const goal = new Set(S.fac.filter(f => LIQ_FAC[f.f] && LIQ_FAC[f.f].includes(kind)).map(f => key(f.c, SKY)));
  if (!goal.size) return null;
  const badV = new Set(); for (const [k2, w2] of S.st) if (w2.type === 'well' && w2.kind !== kind) for (const v of cellCorners(cOf(k2), rOf(k2))) badV.add(v);   /* v2.80：別の液体の湧き口の角を通ると混ざる */
  const free = (c, r) => { if (!inB(c, r) || r < SKY) return false; const b0 = blk(c, r); if (b0 !== null && !(r === SKY && b0.mat !== 'rock')) return false; /* 地下1段目だけは、土を掘って通ってよい（安い） */ const w = S.st.get(key(c, r)); if (w && w.type === 'well') return false; if (pxV(vk(c, r)) || badV.has(vk(c, r))) return false; const n = pipeNetAtV(vk(c, r)); return !(n && n.kind && n.kind !== kind); };   /* v2.80：マスの左上の角を通る */
  const c0 = cOf(wk), r0 = rOf(wk), prev = new Map(), q = [];
  for (const [dx, dy] of NB) { const c = c0 + dx, r = r0 + dy; if (free(c, r)) { const k = key(c, r); prev.set(k, -1); q.push(k); } }
  for (let i = 0; i < q.length && i < 6000; i++) {
    const k = q[i]; if (goal.has(k)) { const path = []; for (let x = k; x !== -1; x = prev.get(x)) path.push(x); return { path, cost: path.reduce((a, x) => a + COST.pipe + (blk(cOf(x), rOf(x)) ? digCost(blk(cOf(x), rOf(x))) : 0), 0) }; }
    const c = cOf(k), r = rOf(k);
    for (const [dx, dy] of NB) { const nc = c + dx, nr = r + dy, nk = key(nc, nr); if (!prev.has(nk) && free(nc, nr)) { prev.set(nk, k); q.push(nk); } }
  }
  return null;
}
// ---- 機械の使い方を、AIが自分で考える（MACHINES のレシピから。新しい機械が増えても、そのまま使える） ----
// 振り分けの組み方：縦のコンベア（↑）の途中を仕分けにして、材料だけを横の機械へ。機械は上向き、製品は1マス上のコンベアで列に戻す。
//   ↑ ← 戻し        （r-1）
//   仕 → 機械↑      （r）      材料が2つの機械は、もう1段下に「仕 → ↑」を足して、下からも入れる（r+1）
// 上の段ほど後の工程（下で作った物が、上の機械に流れて行く）
const AUTO_RAW = [...RAW_KINDS];   // v1.68：原料は全部（前は土・石・鉄・金・ダイヤだけで、粘土・銅・石炭・石英・銀を使う機械をAIが選べなかった）
const recInsOf = rec => (rec.ins ? Object.keys(rec.ins) : [rec.in]);
const recNOf = (rec, x) => (rec.ins ? rec.ins[x] : rec.n);
const AUTO_LINES = (() => {
  const depth = {}; for (const r of AUTO_RAW) depth[r] = 0;
  const all = [];
  for (const m of MACHINE_ORDER) for (const rec of MACHINES[m].recipes || []) all.push({ m, rec, ins: recInsOf(rec), id: m + ':' + rec.out });
  for (let pass = 0; pass < 12; pass++) for (const l of all) {
    if (l.ins.some(x => depth[x] === undefined)) continue;
    const d = Math.max(...l.ins.map(x => depth[x])) + 1;
    if (depth[l.rec.out] === undefined || depth[l.rec.out] < d) depth[l.rec.out] = d;
  }
  const lines = all.filter(l => depth[l.rec.out] !== undefined).map(l => ({ ...l, depth: depth[l.rec.out] }));
  lines.sort((a, b) => a.depth - b.depth);   // 前の工程から
  return lines;
})();
// 今使う工程を選ぶ：掘っている資源から作れる物だけ。材料ごとに、いちばん得になる使い道を1つ
function autoPlan() {
  const lines = AUTO_LINES.filter(l => S.unlock[l.m]);
  const raw = AUTO_RAW.filter(r => S.sold[r] || S.sold['@' + r]);
  const prod = new Set(raw);
  for (let p = 0; p < 8; p++) for (const l of lines) if (l.ins.every(x => prod.has(x))) prod.add(l.rec.out);
  const usable = lines.filter(l => l.ins.every(x => prod.has(x)));
  // 1個あたりの値打ち：売る・加工する のうち高い方。材料が2つの物は、もうけを材料で山分けして考える
  const value = cand => {
    const w = {}; for (const k of ITEM_ORDER) w[k] = ITEMS[k].v;
    const single = cand.filter(l => l.ins.length === 1), multi = cand.filter(l => l.ins.length > 1);
    const up = () => { for (let p = 0; p < 8; p++) for (const l of single) w[l.ins[0]] = Math.max(w[l.ins[0]], w[l.rec.out] / l.rec.n); };
    up();
    const w1 = { ...w }, per = new Map();
    for (const l of multi) {
      const n = l.ins.reduce((a, y) => a + recNOf(l.rec, y), 0), gain = w[l.rec.out] - l.ins.reduce((a, y) => a + w1[y] * recNOf(l.rec, y), 0);
      per.set(l, x => w1[x] + gain / n);
    }
    for (const l of multi) for (const x of l.ins) w[x] = Math.max(w[x], per.get(l)(x));
    up();
    return { w, per: (l, x) => (l.ins.length > 1 ? per.get(l)(x) : w[l.rec.out] / l.rec.n) };
  };
  // 選ぶ：材料ごとに、いちばん値打ちの出る使い道。選べなかった使い道は外して、もう一度考える
  const out = new Set();
  let cand = usable;
  for (let loop = 0; loop < 10; loop++) {
    const { w, per } = value(cand);
    const chosen = new Set(), have = new Set(raw), failed = [];
    for (const l of cand) {   // 浅い工程から
      if (!l.ins.every(x => have.has(x))) { failed.push(l); continue; }
      if (!l.ins.every(x => per(l, x) > ITEMS[x].v + 1e-9 && per(l, x) >= w[x] - 1e-9)) { failed.push(l); continue; }
      chosen.add(l.id); have.add(l.rec.out);
    }
    // 材料なのに使い道が1つも選ばれていない物があれば、それを当てにして選べなかった工程を外す
    const drop = failed.filter(l => l.ins.some(x => have.has(x) && !cand.some(o => chosen.has(o.id) && o.ins.includes(x))) && per0(l, w, per));
    out.clear(); for (const id of chosen) out.add(id);
    if (!drop.length) break;
    cand = cand.filter(l => !drop.includes(l));
  }
  return out;
  function per0(l, w, per) { return l.ins.some(x => per(l, x) >= w[x] - 1e-9); }   // その材料のいちばんの使い道だった
}
// 縦穴（列c）に今ある工程を読み取る：仕分けの段と、横の機械から
function shaftLines(c) {
  const out = [];
  for (let rr = SKY + 1; rr <= S.deepest + 1; rr++) {
    const s = S.st.get(key(c, rr));
    if (!s || s.type !== 'sort') continue;
    const dx = s.side === 'right' ? 1 : -1;
    const m = machineAt(c + dx, rr), below = S.st.get(key(c + dx, rr));
    if (m && m.dir === 'up') {
      const rec = (MACHINES[m.m].recipes || []).find(x => recInsOf(x).includes(s.filter));
      if (rec) out.push({ id: m.m + ':' + rec.out, top: rr - 1, bot: rr, ins: [s.filter], out: rec.out, rows: [rr] });
    } else if (below && below.type === 'conv' && below.dir === 'up' && out.length && out[out.length - 1].bot === rr - 1) {   // 2つ目の材料（下から入れる段）
      const l = out[out.length - 1]; l.bot = rr; l.ins.push(s.filter); l.rows.push(rr);
    }
  }
  return out;
}
function autoSortLines(drills) {
  const chosen = autoPlan();
  const drillCols = new Set(drills.map(([k]) => cOf(k)));
  const free = (c, r) => inB(c, r) && !S.st.has(key(c, r)) && !drillCols.has(c) && (blk(c, r) === null || blk(c, r).mat !== 'rock');
  const upConv = s => s && s.type === 'conv' && s.dir === 'up';
  for (const [dk] of drills) {
    const c = cOf(dk);
    let have = shaftLines(c);
    // もっと良い使い道ができた工程は、仕分けをただのコンベアに戻す
    for (const l of have) if (!chosen.has(l.id)) {   // 使わなくなった工程：仕分けはただのコンベアに、横の機械は撤去して縦穴向きのコンベアに（敷きなおせるよう場所を空ける）
      for (const rr of l.rows) { const s = S.st.get(key(c, rr)); const dx2 = s.side === 'right' ? 1 : -1; s.type = 'conv'; delete s.filter; delete s.side; S.stVer++;
        const mk = key(c + dx2, rr), ms2 = S.st.get(mk); if (ms2 && (ms2.type === 'machine' || ms2.type === 'conv')) { removeAt(mk); S.st.set(mk, { type: 'conv', dir: dx2 > 0 ? 'left' : 'right', lv: 0 }); aiNote.push(tx().aiRebuild); } }
    }
    have = have.filter(l => chosen.has(l.id));
    for (const l of AUTO_LINES) {   // 前の工程から順に
      if (!chosen.has(l.id) || have.some(h => h.id === l.id)) continue;
      // 置ける段：材料を作る工程より上、製品を使う工程より下。その中でいちばん深い所（上は後の工程のために空けておく）
      const raw = l.ins.every(x => AUTO_RAW.includes(x));
      const prods = have.filter(h => l.ins.includes(h.out)), cons = have.filter(h => h.ins.includes(l.rec.out));
      if (!raw && !l.ins.every(x => AUTO_RAW.includes(x) || prods.some(h => h.out === x))) continue;   // 材料をこの縦穴で作っていない
      const hi = prods.length ? Math.min(...prods.map(h => h.top)) - 1 : rOf(dk) - 2;   // ここより上（ブロックの一番下の段）
      const lo = cons.length ? Math.max(...cons.map(h => h.bot)) + 1 : SKY;             // ここより下（ブロックの一番上の段）
      const n = l.ins.length;
      for (let bot = hi; bot - n >= lo; bot--) {
        const r = bot - n + 1, rows = l.ins.map((_, i) => r + i), side = [r - 1, ...rows];
        if (have.some(h => h.bot >= r - 1 && h.top <= bot)) continue;   // ほかの工程と重なる
        if (!rows.every(rr => upConv(S.st.get(key(c, rr)))) || !isBelt(S.st.get(key(c, r - 1)))) continue;
        const dx = [1, -1].find(d => side.every(rr => free(c + d, rr)));
        if (dx === undefined) continue;
        const digs = side.map(rr => blk(c + dx, rr)).filter(Boolean).reduce((a, b) => a + digCost(b), 0);
        const cost = buildCost('m:' + l.m) + (COST.sort + COST.conv) * n + digs;
        if (S.money < cost * 2 * aiR()) return;
        for (const rr of side) if (blk(c + dx, rr)) { spend(digCost(blk(c + dx, rr)), c + dx + 0.5, rr + 0.3); row(rr)[c + dx] = null; S.digVer++; }
        autoPut(key(c + dx, r), { type: 'machine', m: l.m, dir: 'up', lv: 0, buf: {}, bags: {}, cur: null, prog: 0, op: null }, buildCost('m:' + l.m));
        autoPut(key(c + dx, r - 1), { type: 'conv', dir: dx > 0 ? 'left' : 'right', lv: 0 }, COST.conv);
        if (n > 1) autoPut(key(c + dx, rows[1]), { type: 'conv', dir: 'up', lv: 0 }, COST.conv);   // 2つ目の材料は下から
        rows.forEach((rr, i) => autoPut(key(c, rr), { type: 'sort', dir: 'up', lv: 0, filter: l.ins[i], side: dx > 0 ? 'right' : 'left' }, COST.sort));
        return;   // 1回に1つずつ
      }
    }
  }
}
// 地上の施設：使う液体（新しい施設はここに足すだけで、AIも使う）
const FAC_USE = { spa: ['hot'], park: ['hot'], power: ['hot', 'oil'], refinery: ['oil'], museum: ['rare'] };   // v1.72：液体は LIQ_FAC（パイプで直接つなぐ）

// ---- 自動プレイの「失敗」：銀行の融資（300）はプレイヤーの救済なので、AIが借りたら失敗として原因を残す ----
// 学んだこと（お金の残し方など）は、この端末に覚えておき、次の自動プレイで使う
const AI_KEY = 'digfactory.aiLearn';
const aiLearn = (() => { let d = null; try { d = JSON.parse(localStorage.getItem(AI_KEY)); } catch (e) { /* 読めない時は初期値 */ } return Object.assign({ reserve: 1, truck: 1, fails: [] }, d || {}); })();
const aiR = () => aiLearn.reserve;   // お金を残す倍率（失敗すると上がる）
function aiSave() { try { localStorage.setItem(AI_KEY, JSON.stringify(aiLearn)); } catch (e) { /* 保存できなくても続ける */ } }
function autoDiagnose() {
  const c = [], sts = [...S.st.values()], drills = sts.filter(s => s.type === 'drill');
  const ms = S.stats.months.slice(-3), sale = ms.reduce((a, m) => a + m.sale, 0), cost = ms.reduce((a, m) => a + m.cost, 0);
  if (!drills.length) c.push('noDrill');
  else if (drills.every(d => d.off || d.stuck)) c.push('drillStop');
  if (!S.workers.length) c.push('noWorker');
  if (S.yard.length > valOf('truck') * 4) c.push('yard');
  if (Object.values(S.dock).reduce((a, p) => a + p.length, 0) > 20) c.push('dock');
  if (S.items.length > 300) c.push('jam');
  if (sale === 0) c.push('noSale');
  if (!c.length || cost > sale * 1.2) c.push('spend');
  return c;
}
function autoFail() {
  const causes = autoDiagnose();
  aiLearn.fails.unshift({ at: Date.now(), t: Math.round(S.time), stage: S.stage, depth: S.deepest - SKY, causes });
  aiLearn.fails = aiLearn.fails.slice(0, 20);
  if (causes.includes('spend') || causes.includes('noSale')) aiLearn.reserve = Math.min(3, Math.round((aiLearn.reserve + 0.25) * 100) / 100);   // 使いすぎ → 次はお金を多めに残す
  if (causes.includes('yard')) aiLearn.truck = Math.max(0.5, Math.round((aiLearn.truck - 0.1) * 100) / 100);    // ヤードが山 → 次はトラックを早めに強化
  aiSave(); autoRun.fails++;
  const T = tx(); aiLog = [T.aiFail(causes.map(x => T.aiCause[x]).join('・')), ...aiLog].slice(0, 4); showAiLog();
}
function aiFailText() {
  const T = tx(), A = T.adm;
  if (!aiLearn.fails.length) return A.failNone;
  return A.failHead(aiLearn.reserve, aiLearn.truck) + '\n' + aiLearn.fails.slice(0, 8).map(f =>
    A.failRow(fmtDur(f.t), f.stage, f.depth, f.causes.map(x => T.aiCause[x]).join('・'))).join('\n');
}

// 自動プレイ（見る）：AIが何をしたかを、前後の様子を比べて短い文にする（資金の下に小さく出す）
function autoSnap() {
  const sts = [...S.st.values()];
  return { w: S.workers.length, ol: S.office.lv, lab: S.lab.built, res: S.researches.map(r => r.id), tl: S.truck.lv, fn: S.forks.length,
    fl: S.forks.reduce((a, f2) => a + f2.lv, 0), dl: sts.filter(s => s.type === 'drill').reduce((a, s) => a + s.lv, 0),
    ml: sts.filter(s => s.type === 'machine').reduce((a, s) => a + s.lv, 0), pr: { ...(S.priceLv || {}) },
    dn: sts.filter(s => s.type === 'drill').length, ms: sts.filter(s => s.type === 'machine').map(s => s.m),
    pn: pipeCount(), fac: S.fac.map(x => x.f), dirs: sts.filter(s => s.type === 'drill').map(s => s.dir).join(),
    sorts: sts.filter(s => s.type === 'sort').length };
}
let aiNote = [];   // その場で起きたこと（ドリルの撤去など）
function autoDiff(a, b) {
  const T = tx(), o = [...aiNote]; aiNote = [];
  if (b.w > a.w) o.push(T.aiHire(b.w - a.w));
  if (b.ol > a.ol) o.push(T.aiCompany(b.ol + 1));
  if (b.lab && !a.lab) o.push(T.aiLab);
  for (const id of b.res) if (!a.res.includes(id)) o.push(T.aiRes(resDef(id).name));
  if (b.tl > a.tl) o.push(T.aiTruck(b.tl + 1));
  if (b.fn > a.fn) o.push(T.aiForkBuy); else if (b.fl > a.fl) o.push(T.aiFork);
  if (b.dn > a.dn) o.push(T.aiDrill); else if (b.dl > a.dl) o.push(T.aiDrillUp);
  if (b.dirs !== a.dirs && b.dn === a.dn) o.push(T.aiTurn);
  for (const m of b.ms) { const i = a.ms.indexOf(m); if (i < 0) o.push(T.aiMach(T.mach[m])); else a.ms.splice(i, 1); }
  if (b.sorts < a.sorts) o.push(T.aiUnsort);
  if (b.ml > a.ml) o.push(T.aiMachUp);
  for (const r of Object.keys(b.pr)) if (b.pr[r] > (a.pr[r] || 0)) o.push(T.aiPrice(T.items[r]));
  if (b.pn > a.pn) o.push(T.aiPipe);
  for (const x of b.fac) if (!a.fac.includes(x)) o.push(T.aiFac(T.fac[x]));
  return o;
}
let aiLog = [];
function autoLiveStep() {
  const a = autoSnap(); autoStep(true);
  const lines = autoDiff(a, autoSnap());
  if (lines.length) { aiLog = [...lines.reverse(), ...aiLog].slice(0, 4); showAiLog(); }
}
function showAiLog() {
  const el = $('aiHud'); el.textContent = autoLive ? aiLog.map(x => '・' + x).join('\n') : '';
  $('liveBar').hidden = !autoLive; fitHeader();
}
// (c,r)から上へ、上向きのコンベア（仕分け）が地上まで続いているか（掘った物が地上まで上がるか）
function upToTop(c, r) {
  for (let rr = r; rr >= SKY; rr--) { const s = S.st.get(key(c, rr)); if (blk(c, rr) !== null || !s || !(s.type === 'conv' || s.type === 'sort') || s.dir !== 'up') return false; }
  return true;
}
// 新しいドリルを置く場所：地表か、上向きのコンベアの真下（撤去したドリルの縦穴など）。深いほど良い
function autoNewDrill(drills) {
  const used = new Set(drills.map(([k]) => cOf(k)));
  let best = null, side = null;
  for (const k of diggable()) {
    const c = cOf(k), r = rOf(k);
    if (r < SKY || c === YARD_C || used.has(c)) continue;
    const g = blk(c, r); if (!g || g.mat === 'rock' && false) continue;
    const upAt = upToTop;
    // 横向き（下向きが置けない時だけ）：縦穴の横から外へ掘る。掘った物は縦穴に戻って上がる
    for (const dx of [1, -1]) if (inB(c - dx, r) && upAt(c - dx, r) && (!side || r > side.r)) side = { c, r, ur: r, dir: dx > 0 ? 'right' : 'left' };
    if (used.has(c - 1) || used.has(c + 1)) continue;
    let ur = r - 1;   // 上の空いたマスをたどって、上向きのコンベアか地上に着けば、掘った物が上がる
    while (ur >= SKY && blk(c, ur) === null && !S.st.has(key(c, ur))) ur--;
    if (ur >= SKY && !upAt(c, ur)) continue;
    if (!best || r > best.sc) best = { c, r, ur, dir: 'down', sc: r };
  }
  if (!best) best = side;
  if (!best) return false;
  const keep = tool; tool = 'drill';
  const ok = canPlaceAt(best.c, best.r) && placePend({ c: best.c, r: best.r, dir: best.dir, tid: 'drill' });
  tool = keep;
  if (ok) for (let rr = Math.max(SKY, best.ur + 1); rr < best.r; rr++) autoPut(key(best.c, rr), { type: 'conv', dir: 'up', lv: 0 }, COST.conv);   // すき間にも上向きのコンベア
  return ok;
}
function autoAdit(drills) {
  const drillCols = new Set(drills.map(([k]) => cOf(k))), cost = buildCost('m:adit');
  if (S.money < cost + 60) return;   // 横穴は稼ぎの元なので、買えればすぐ置く
  for (const [dk] of drills) {
    const c = cOf(dk);
    for (let r = rOf(dk) - 2; r > SKY; r--) {   // 深い所から
      const sh = S.st.get(key(c, r));
      if (!sh || sh.type !== 'conv' || sh.dir !== 'up' || !upToTop(c, r) || !aditFree(c, r) || !layerAt(r - SKY)) continue;
      for (const dx of [1, -1]) {
        const ac = c + dx, b = inB(ac, r) && blk(ac, r);
        if (!inB(ac, r) || drillCols.has(ac) || S.st.has(key(ac, r)) || b && b.mat === 'rock') continue;
        if (S.money < (b ? digCost(b) : 0) + cost * 1.2) continue;   // v1.44：掘る代金も払えない時はやめる（前は掘る代金を確かめず、資金が大きくマイナスになった）
        if (b) { spend(digCost(b), ac + 0.5, r + 0.3); row(r)[ac] = null; S.digVer++; }
        autoPut(key(ac, r), { type: 'machine', m: 'adit', dir: dx > 0 ? 'left' : 'right', lv: 0, buf: {}, bags: {}, cur: null, prog: 0, op: null }, cost);
        return;
      }
    }
  }
}
// AIのお金の使い方（試走で「24・60・120か月後の資金」が大きくなるように調整する重み）
// 数字＝「値段の何倍のお金があったら買うか」。大きいほど慎重
const AI_W = { belt: 1.5, hire: 100, office: 1.6, office0: 2.1, drill: 2, mach: 3, price: 3, resPad: 300, truck: 1.3, fork: 1.3,
  save: 0.5, gate: 1, mq: 1 };   // mq＝機械を強化する時の、順番待ちの数の下限   // save＝次の会社レベルの値段の何割を残しておくか／gate＝1なら、効く時だけ強化（機械は順番待ちがたまっている・ドリルは運ぶ所が空いている）
const AI_SKIP = new Set(['sk:speed', 'sk:dragPlus', 'sk:away']);   // 稼ぎに関係しない研究（画面の速さ・操作・放置時間）はAIは買わない
const aiResRank = id => (id === 'sk:drillAuto' ? -1 : id === 'sk:digLv' ? 0 : id === 'm:adit' ? 1 : id === 'sk:labRoom' ? 1 : 2);
function autoStep(build = true) {
  if (S.tut || (S.t3 && S.t3.p === 1)) t3SkipQuiet();   // v2.46：自動プレイは案内をとばす
  const R = aiR(), W = AI_W;
  const all = [...S.st.entries()];
  const drills = all.filter(([, x]) => x.type === 'drill'), machines = all.filter(([, x]) => x.type === 'machine');
  const posts = drills.length + machines.length + S.fac.length + (S.lab.built ? 1 : 0);
  if (staffN() < Math.min(offCap(S.office.lv), posts + 1) && S.money > HIRE_FEE(hireLv()) + W.hire * R) hire();
  if (S.money > coCost(S.office.lv) * (coLv() > 1 ? W.office : W.office0) * R) officeUp();   // v2.46：最初の段（S.co0 はレベル0と1）は office0
  if (facOk() && !S.lab.built && S.money > COST.lab + 50 * R) { const c = autoFreeCol(); if (c !== undefined) { spend(COST.lab, c + 0.5, YARD_R); S.lab.built = true; S.lab.c = c; addHist(tx().labBuilt); } }
  if (S.lab.built && S.researches.length < labRooms()) {
    const ids = allResIds().filter(id => resAvail(id) && !resDef(id).done && !AI_SKIP.has(id) && (id !== 'sk:digLv' || permitOk()) && !S.researches.some(r => r.id === id)).sort((a, b) => aiResRank(a) - aiResRank(b) || resDef(a).cost - resDef(b).cost);   // 掘削レベル → 横穴掘削口 → 安い順
    for (const id of ids) if (S.money >= resDef(id).cost + (aiResRank(id) < 2 ? 0 : W.resPad * R + coCost(S.office.lv) * W.save)) { startResearch(id); break; }
  }
  // 止まったドリル：掘れる向きがあれば向きを変える（横を先に、次に下）。どこも掘れなければ撤去して、別の所に置き直す
  for (const [dk, d] of drills) {
    if (!build || d.off || !d.stuck || (d.stuckT || 0) < 10) continue;
    // 向きを変えてよいのは、掘った物の出口（後ろ）が上へつながっている時だけ（つながらないと地下で詰まる）
    const c0 = cOf(dk), r0 = rOf(dk), exitOk = x => { const [bx, by] = DIRS[OPP[x]], bc = c0 + bx, br = r0 + by; return br < SKY || upToTop(bc, br) || (S.st.get(key(bc, br)) || {}).type === 'conv' && by === 0; };
    const nd = ['left', 'right', 'down'].find(x => x !== d.dir && !blockedFor(c0, r0, x) && exitOk(x));
    if (nd) { d.dir = nd; d.stuck = false; d.stuckT = 0; }
    else { removeAt(dk); aiNote.push(tx().aiRemove); }
    break;   // 1回に1台ずつ
  }
  // 運ぶ所が詰まっていたら、トラック・フォークリフトを先に強化
  const dockN = Object.values(S.dock).reduce((a, p) => a + p.length, 0);
  if (S.yard.length > valOf('truck') * 2 * aiLearn.truck) { const c = nextCost('truck'); if (c !== null && S.money > c * W.truck) levelUp('truck'); else if (c === null && S.money > truckAddCost() * 2 * R) addTruck(); }   // 上限なら増車
  if (dockN > 6) {
    const f0 = S.forks.reduce((a, b) => (a.lv <= b.lv ? a : b));
    const c = nextCost(f0);
    if (S.forks.length < forkMax() && S.money > FORK_BUY(S.forks.length + 1) * 1.5 && (f0.lv >= 2 || c === null)) buyFork();   // v0.98：台数を増やす方が効く
    else if (c !== null && S.money > c * W.fork) levelUp(f0);
  }
  if (S.yard.length > valOf('truck') * 4 && nextCost('truck') !== null && S.money < nextCost('truck') * 3) return;   // ヤードが山になっている → トラックのためにお金を残す
  // 会社レベル（目標）のためにためておく額。ほかの買い物は、これを割らない範囲で
  const keep = coCost(S.office.lv) * W.save;
  const can = c => c !== null && S.money - c >= keep;
  const queue = m => Object.values(m.buf || {}).reduce((a, v) => a + v, 0) + Object.values(m.bags || {}).reduce((a, v) => a + v, 0);
  const flowOk = S.yard.length <= valOf('truck') * 2 && dockN <= 6 && S.items.length < 60;
  // あふれているコンベア（乗る数を超えている）を、混んでいる所から強化する
  const jam = [...S.st.entries()].filter(([k2, b]) => isBelt(b) && (beltN.get(k2) || 0) > beltCap(b)).sort((a, b) => (beltN.get(b[0]) || 0) - (beltN.get(a[0]) || 0));
  for (const [, b] of jam.slice(0, 6)) { const c = nextCost(b); if (c !== null && S.money > c * W.belt * R) levelUp(b); }
  for (const [dk, d] of drills) {   // v0.79：硬い所（残り5分以上）を掘っているドリルは、ためている額より先に強化する
    const [dx, dy] = DIRS[d.dir], c = nextCost(d);
    if (c !== null && S.money > c * 3 && drillEta(cOf(dk) + dx, rOf(dk) + dy) > 300) levelUp(d);
  }
  for (const [, d] of drills) { const c = nextCost(d); if (c !== null && S.money > c * W.drill * R && can(c) && (!W.gate || flowOk)) levelUp(d); }
  for (const [, m] of machines) { const c = nextCost(m); if (c !== null && S.money > c * W.mach * R && can(c) && (MACHINES[m.m].src || !W.gate || queue(m) >= W.mq)) levelUp(m); }   // 横穴は順番待ちが無いので、いつでも
  for (const r of ROOT_ORDER) if (S.sold['@' + r] && S.money > priceCost(r) * W.price * R && can(priceCost(r))) priceUp(r);
  if (!build) return;
  // ドリルを増やす・置き直す：段階＋1台まで（撤去された時も、ここで補う）
  const live = [...S.st.entries()].filter(([, x]) => x.type === 'drill');
  if (live.length < S.stage + 1 && S.money > buildCost('drill') * 2.5 * R) autoNewDrill(live);
  if (build === 'inline') {   // 比べる用：縦のコンベアの途中に機械をそのまま入れる（受け付けない物は機械の中をゆっくり通る）
    for (const [dk] of drills) {
      const c = cOf(dk);
      for (const m of MACHINE_ORDER) {
        if (!S.unlock[m] || AUTO_SLOT[m] === undefined) continue;
        const k = key(c, SKY + AUTO_SLOT[m]), s = S.st.get(k);
        if (!s || s.type !== 'conv' || s.dir !== 'up' || rOf(dk) <= SKY + AUTO_SLOT[m] + 1) continue;
        const cost = buildCost('m:' + m);
        if (S.money < cost * 2.5) continue;
        if (autoPut(k, { type: 'machine', m, dir: 'up', lv: 0, buf: {}, bags: {}, cur: null, prog: 0, op: null }, cost)) break;
      }
    }
  } else autoSortLines(live);
  if (S.unlock.adit) autoAdit(live);
  // 湧き口：パイプで地下1段目までつなぐ
  if (S.unlock.pipe) {   // v1.72：つながっていない湧き口は、合う施設の真下までパイプを敷く（掘ってあるマスだけを通る）
    for (const [wk, w] of all) {
      if (w.type !== 'well') continue;
      const n = wellNet(wk); if (n && n.facs.length) continue;
      const found = autoPipePath(wk, w.kind);
      if (!found || S.money < found.cost * 2 + 50) continue;
      for (const k of found.path) { const b0 = blk(cOf(k), rOf(k)); if (b0) { if (S.money < digCost(b0) + COST.pipe) break; spend(digCost(b0), cOf(k) + 0.5, rOf(k) + 0.3); row(rOf(k))[cOf(k)] = null; S.digVer++; } }
      { const es = [], pa = found.path, c0 = cOf(wk), r0 = rOf(wk), last = pa[pa.length - 1];   /* v2.80：マスの道 → 角どうしの辺。湧き口の左・上から出る時は、湧き口の角まで1本足す */
        for (let i = 0; i + 1 < pa.length; i++) { const a = pa[i], b = pa[i + 1], ca = cOf(a), ra = rOf(a), cb = cOf(b), rb = rOf(b); es.push(ra === rb ? eKey(Math.min(ca, cb), ra, 0) : eKey(ca, Math.min(ra, rb), 1)); }
        if (cOf(last) === c0 - 1) es.push(eKey(c0 - 1, r0, 0)); else if (rOf(last) === r0 - 1) es.push(eKey(c0, r0 - 1, 1));
        for (const e of es) { if (S.pe[e] || pxV(eA(e)) || pxV(eB(e)) || !edgeSpot(e) || S.money < COST.pipe) continue; S.pe[e] = 1; pipeVer++; const [mx, my] = eMid(e); spend(COST.pipe, mx, my); } }
      break;
    }
  }
  // 地上の施設：使う液体がたまっていれば建てる（1種類1つ）
  for (const fid of FAC_IDS) {
    const use = FAC_USE[fid] || [];
    const wellKinds = new Set(all.filter(([, x]) => x.type === 'well').map(([, x]) => x.kind));
    const ok = fid === 'museum' ? RARE.some(([k2]) => S.sold[k2] || S.yard.some(it => it.k === k2))   // 博物館は珍しい物を見つけてから
      : fid === 'shop' ? S.money > 3000   // v2.40 お店：少しお金がたまったら
      : fid === 'hc' ? Object.keys(S.sold).some(k2 => k2[0] !== '@' && !RAW_KINDS.has(k2) && !isRare(k2) && k2 !== 'bag' && k2 !== 'crate' && k2 !== 'fuel')   // v1.68 ホームセンター：製品を作って売っていたら（前はAIの条件に無く、建たなかった）
      : (LIQ_FAC[fid] || []).some(l => wellKinds.has(l)) && !(fid === 'power' && wellKinds.size === 1 && wellKinds.has('hot') && !S.fac.some(x => x.f === 'spa'));   // v1.72：合う湧き口があれば（お湯だけなら温泉を先に）
    if (!ok || !S.unlock[fid] || S.fac.some(x => x.f === fid)) continue;
    const c = autoFreeCol(), cost = buildCost(fid);
    if (c === undefined || S.money < cost * 1.5 * R) continue;
    spend(cost, c + 0.5, YARD_R); S.fac.push({ type: 'fac', f: fid, c, op: null, t: 0, lv: 0 }); addHist(tx().facBuilt(tx().fac[fid]));
  }
}
let autoBusy = false, autoBuild = true, autoLive = false, liveT = 0;
// 実際に遊ぶと何日何時間かかるか（ゲームの時間＝×1で遊んだ時間。研究の倍速なら、その分短い）
const capTxt = n => (n === Infinity ? tx().beltInf : tx().beltN(n));
const fmtMul = v => (v < 100 ? (Math.round(v * 100) / 100).toString() : fmt(Math.round(v)));
function realDur(sec) {
  const T = tx(), m = Math.round(sec / 60), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60;
  if (sec > 0 && m === 0) return T.lt1m;   // 1分に満たない
  return T.durDHM(d, h, mm);
}
function playTimeText() {
  const T = tx(), t = S.time;
  return T.playTime(Math.floor(t / TUNE.month), realDur(t), [2, 4, 8].map(x => `×${x} ${realDur(t / x)}`).join('・'));
}
const autoRun = { fails: 0 };
async function autoPlay(min) {
  const T = tx(), sec = min * 60;
  autoBusy = true; autoRun.fails = 0;
  $('away').hidden = false; $('awayOk').hidden = true;
  let done = 0;
  while (done < sec) {
    const t0 = performance.now();
    while (done < sec && performance.now() - t0 < 30) { sim(3); if (autoLive) autoLiveStep(); else autoStep(autoBuild); done += 3; }
    $('awayMsg').textContent = T.autoMsg(Math.round(done / 60), min) + '\n' + playTimeText();
    $('awayBar').style.width = (100 * done / sec) + '%';
    await new Promise(r => setTimeout(r, 0));
  }
  S.pops = [];
  $('awayMsg').textContent = T.autoDone(min) + (autoRun.fails ? '\n' + T.aiFailRun(autoRun.fails) : '');
  $('awayOk').hidden = false;
  autoBusy = false;
}

// ---- 取引：CMを見ると特典。続けて見ると効果時間が足される（上限あり） ----
// 今は広告サービスの代わりに数秒待つだけ（showAd）。本物のCMを入れる時は showAd の中だけ差し替える
const DEALS = [
  { id: 'idle2h', run: () => catchUp(21600) },   // v1.48：6時間ぶん                                                                     // 2時間ぶん放置と同じ
  { id: 'price2', run: () => { S.boost.priceT = Math.min(28800, S.boost.priceT + 3600); } },   // 1時間                       // 30分 売値2倍（最大8時間ぶん）
  { id: 'wage0',  run: () => { S.boost.wageM = Math.min(36, S.boost.wageM + 12); } },   // 1年                               // 半年間 給料カット（最大2年ぶん）
  { id: 'speed10', run: () => { S.boost.speedUntil = Math.min(Date.now() + 1800e3, Math.max(Date.now(), S.boost.speedUntil) + 600e3); } },   // 10分   // 3分間 速さ10倍（最大30分ぶん）
  { id: 'land', run: () => { if (sk('land') < LAND_MAX) gainSkill('land'); } },                                   // 地上げ：土地買収のレベルが1つ上がる
];
let adBusy = false;
// ---- 広告：本物の広告サービスが読み込まれていれば、それを使う。無ければ今までどおり「CM（仮）」で5秒待つ ----
// 本物にする時：index.html の広告スクリプト（Google の H5 ゲーム広告＝adBreak など）を有効にし、AD_ON を true にする（広告の準備.txt を参照）
const AD_ON = false;   // 広告サービスの用意ができたら true
let adLastAt = 0;      // 前に広告を見た時刻（短い間に何度も出さない）
let adBusyAt = 0;
function showAd(done) {
  if (adBusy && $('adBox').hidden && performance.now() - adBusyAt > 1500) adBusy = false;   // 46：見えていないのに「CM中」のまま残っていたら、やり直せるように
  if (adBusy) return;
  if (AD_ON && typeof window.adBreak === 'function') {   // 本物の広告（報酬つき）
    adBusy = true; adBusyAt = performance.now(); let got = false;
    window.adBreak({
      type: 'reward', name: 'deal',
      // 広告の用意ができた：「広告を見る」ボタンを出し、押した時に広告を出す（広告は、遊ぶ人が押した操作の中で出す決まり）
      beforeReward: showAdFn => adAsk(() => showAdFn(), () => { adBusy = false; }),
      adViewed: () => { got = true; },               // 最後まで見た → 特典
      adDismissed: () => { got = false; },           // 途中でやめた → 特典なし
      adBreakDone: info => {
        adBusy = false; adLastAt = Date.now();
        if (got) done();
        else if (info && info.breakStatus !== 'viewed' && info.breakStatus !== 'dismissed') fakeAd(done);   // 広告が無かった時は、仮のCMで特典（遊ぶ人が損をしない）
        else say(tx().adSkip, 3000);
      },
    });
    return;
  }
  fakeAd(done);
}
// 「広告を見る／やめる」を聞く（本物の広告の時）
function adAsk(onWatch, onCancel) {
  const box = $('adBox'), T = tx();
  box.hidden = false; $('adMsg').textContent = T.adReady; $('adBar').style.width = '0%';
  let row = $('adAsk'); if (!row) { row = document.createElement('div'); row.id = 'adAsk'; row.className = 'adAsk'; box.querySelector('.box').append(row); }
  row.hidden = false; row.innerHTML = '';
  const mk = (label, f) => { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', () => { row.hidden = true; box.hidden = true; f(); }); row.append(b); };
  mk(T.adWatch, onWatch); mk(T.adCancel, onCancel);
}
function fakeAd(done) {   // CM（仮）：5秒待つ
  if (adBusy) return; adBusy = true; adBusyAt = performance.now();
  const box = $('adBox'), T = tx(), len = 5;
  box.hidden = false; let t = 0;
  if ($('adAsk')) $('adAsk').hidden = true;
  const tick = () => {
    $('adMsg').textContent = T.adWait(Math.ceil(len - t));
    $('adBar').style.width = (100 * t / len) + '%';
    if (t >= len) { box.hidden = true; adBusy = false; done(); return; }
    box.hidden = false;   // 途中でほかの処理に隠されても、また出す
    t = Math.min(len, t + 0.1); setTimeout(tick, 100);
  };
  tick();
}
function dealLeft(id) {
  const B = S.boost, T = tx();
  if (id === 'price2' && B.priceT > 0) return T.leftT(fmtDur(B.priceT));
  if (id === 'wage0' && B.wageM > 0) return T.leftM(B.wageM);
  if (id === 'speed10' && Date.now() < B.speedUntil) return T.leftT(fmtDur((B.speedUntil - Date.now()) / 1000));
  return '';
}
const mmss = sec => { sec = Math.max(0, Math.ceil(sec)); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s2 = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s2).padStart(2, '0'); };
function cmBoxText() {   // 時間で切れる効果（売値2倍・速さ10倍）
  const T = tx(), B = S.boost, a = [];
  if (B.priceT > 0) a.push(`${T.deal.price2[2]} ${mmss(B.priceT)}`);
  if (Date.now() < B.speedUntil) a.push(`${T.deal.speed10[2]} ${mmss((B.speedUntil - Date.now()) / 1000)}`);
  if (B.wageM > 0) a.push(`${T.deal.wage0[2]} ${B.wageM}${T.months}`);   // 給料カットは残りの月数
  return a.join('\n');
}
function boostText() {
  const T = tx(), a = [];
  for (const d of DEALS) { const l = dealLeft(d.id); if (l) a.push(`${T.deal[d.id][2]} ${l}`); }
  return a.join('・');
}

// ---- タイトル画面 ----
function showTitle() {
  inTitle = true; if (window.SND) (SND.restart || SND.refresh)();   /* v2.98：タイトルに戻ったら曲を頭からフェードイン */ document.body.classList.add('title'); $('title').hidden = false;
  closePop(); closePanels(); $('info').hidden = true; $('mapPanel').hidden = true;   /* v2.60：地図を出したままトップに戻ると、地図だけ残っていた */  tool = 'none'; openCat = null; renderSub();
  slotUI();
  document.body.classList.remove('tut');
  $('tutMsg').hidden = true; $('tutSkip').hidden = true; $('tutArrow').setAttribute('hidden', '');   // 案内の物は残さない
  document.querySelectorAll('.tutPulse2, .tutPulse').forEach(el => el.classList.remove('tutPulse2', 'tutPulse'));
  // 地上を画面の下に置き、上はぜんぶ空にする
  titleCam();
  updateUI(); setTimeout(titleCam, 0);   /* 「つづきから」の有無などで並びが決まってから、もう一度 */
}
function titleCam() {   /* v2.52：タイトルの背景（事務所など）を、リンクの下に収める（URL欄のある iPhone など、縦が短い画面で重なっていた） */
  cam.z = START_ZOOM; metrics();
  const tl = document.querySelector('#title .tlinks'), ct = cv.getBoundingClientRect().top;
  const lb = tl && tl.offsetParent ? tl.getBoundingClientRect().bottom - ct : 0;   /* リンクの下端（画面の上から） */
  const need = 1.35;   /* 地面の上に事務所（約0.9マス）＋地面の下を少し */
  if (lb && ch - lb < need * cp) { cam.z = cam.z * Math.max(0.3, (ch - lb) / (need * cp)); metrics(); }   /* 足りなければ少し縮小（下限は metrics が決める） */
  const gy = Math.min(Math.max(ch - 2.6 * cp, lb + 0.95 * cp), ch - 0.35 * cp);   /* 地面の線の画面の高さ */
  cam.y = SKY - gy / cp; cam.x = OFFICE_C + 1 - cw / cp / 2; metrics();
}
function leaveTitle() {
  inTitle = false; if (window.SND) { (SND.restart || SND.refresh)();   /* v2.98：ゲームに入ったら曲を頭からフェードイン */ sndOwnedPrefetch(); } document.body.classList.remove('title'); $('title').hidden = true;
  if (typeof tutShow === 'function' && S) tutShow();
  fitHeader(); resize(); resetCam(); updateUI();
}
$('tNew').addEventListener('click', () => {
  const go = () => sndWait(() => { newGame(); leaveTitle(); startTutorial(); autoSave(); ura.start('new'); });   // v2.90：曲が間に合わなければ読みこみ画面
  if (savedJson()) askConfirm(tx().confirmNew, go); else go();
});
$('tCont').addEventListener('click', () => { sndWait(contGame); });
function contGame() {
  const j = savedJson(); if (!j) return;
  let at = 0;
  try { S = deserialize(j); at = JSON.parse(j).at || 0; } catch (e) { say(tx().saveNG); return; }
  resetCaches();   // v2.32
  pathCache.ver = -1; digCache.ver = -1; speedIdx = 0;
  leaveTitle(); ura.start('cont');
  const gone = at ? Math.min((Date.now() - at) / 1000, awayLimit()) : 0;
  if (gone >= 10) catchUp(gone);
}
$('tHelp').addEventListener('click', () => togglePanel('help'));
$('title').addEventListener('pointerdown', e => {   /* v2.54：タイトルで事務所の絵を押すと「ハロー」 */
  if (e.target !== $('title') && !e.target.classList.contains('tbox')) return;
  const r0 = cv.getBoundingClientRect(), p = cellAtXY(e.clientX - r0.left, e.clientY - r0.top), fl = offFloors(S ? S.office.lv : 0);
  if (p.wx >= OFFICE_C - 0.3 && p.wx <= OFFICE_C + 2.3 && p.wy <= YARD_R + 1.3 && p.wy >= YARD_R + 1 - 0.72 * fl - 0.6) titleHi = performance.now();   /* v2.58：押せる範囲を絵の周りまで少し広く（指は大きいので） */
});
// 手順の中の [share]（iPhone の共有ボタン）・[menu]（︙）を、本物に近い形の絵にして並べる
const STEP_ICON = {
  share: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.6 6.2H4.2v7.6h7.6V6.2h-1.4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M8 1.6v8.2M5.6 4 8 1.6 10.4 4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  menu: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="3.2" r="1.35" fill="currentColor"/><circle cx="8" cy="8" r="1.35" fill="currentColor"/><circle cx="8" cy="12.8" r="1.35" fill="currentColor"/></svg>',
};
function fillIcons(el, text) {
  for (const part of String(text).split(/(\[(?:share|menu)\])/)) {
    const m = /^\[(share|menu)\]$/.exec(part);
    if (m) { const sp = document.createElement('span'); sp.className = 'stepIco'; sp.innerHTML = STEP_ICON[m[1]]; sp.setAttribute('role', 'img'); sp.setAttribute('aria-label', m[1]); el.append(sp); }
    else if (part) el.append(document.createTextNode(part));
  }
  return el;
}
// 62：ホーム画面に追加（専用のフロート）。Android・PC の Chrome は、その場で追加できる（beforeinstallprompt）
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function openHome() {
  const T = tx(), ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  $('homeLead').textContent = isStandalone() ? T.homeDone : T.homeLead;
  const ol = $('homeSteps'); ol.innerHTML = '';
  if (!isStandalone()) for (const st of T.homeSteps[ios ? 'ios' : android ? 'android' : 'pc']) { ol.append(fillIcons(document.createElement('li'), st)); }
  const ib = $('homeInstall'); ib.hidden = !installEvt || isStandalone(); ib.textContent = T.homeInstallB;
  $('homeImg').hidden = !(ios && lang !== 'en' && !isStandalone());   // iPhone（日本語）：共有メニューの絵
  $('homeBox').hidden = false;
}
$('tHome').addEventListener('click', openHome);
$('homeX').addEventListener('click', () => { $('homeBox').hidden = true; });
$('homeOk').addEventListener('click', () => { $('homeBox').hidden = true; });
$('homeInstall').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { } installEvt = null; $('homeBox').hidden = true; });
window.addEventListener('appinstalled', () => { installEvt = null; });
$('awayOk').addEventListener('click', () => { $('away').hidden = true; });
$('noticeOk').addEventListener('click', () => { $('notice').hidden = true; });
window.addEventListener('pagehide', autoSave);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { autoSave(); hiddenAt = Date.now(); return; }
  const gone = hiddenAt ? (Date.now() - hiddenAt) / 1000 : 0; hiddenAt = 0;
  last0 = last = performance.now(); lastWall = Date.now();   // 画面のすき間の検出と、二重に計算しないように
  if (gone >= AWAY_MIN && !inTitle && S && !autoBusy) catchUp(Math.min(gone, awayLimit()));
});
setInterval(autoSave, 30000);

// ---- うらがわ（遊び方の記録）：どこまで進んだか・何を使ったかを、名前の分からない形で記録する ----
// 送るもの：どの案内の段まで進んだか・会社レベル・岩盤・ゲーム内の月・置いた物の種類・研究・遊んだ秒数・言語・PC/スマホ。
// 送らないもの：名前・入力した文字・資金そのもの・セーブの中身（平均（24ヶ月）の収支だけ、丸めて遊んだ時間の知らせに載せる。2026-12-08）。来た人の目印は、この端末の中で作ったでたらめな文字。
// 送らない時：本番のアドレス以外（localStorage digfactory.uraDev=1 の時だけ送る）・管理モード・?dev・?kn_notrack=1・自動プレイ
const URA = 'https://horihori-ura-57e41c.kinomeno.workers.dev';
const ura = (() => {
  const q = new URLSearchParams(location.search);
  let dev = false; try { dev = localStorage.getItem('digfactory.uraDev') === '1'; } catch (e) { }
  const on = () => (location.hostname === 'horihori.kinomeno.com' || dev) && !adminMode() && !q.has('dev') && !q.has('kn_notrack') && !autoTainted;
  let autoTainted = false;
  const rid = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); return [...a].map(b => b.toString(16).padStart(2, '0')).join(''); };
  let vid = ''; try { vid = localStorage.getItem('digfactory.vid') || ''; if (!/^[0-9a-f]{16}$/.test(vid)) { vid = rid(); localStorage.setItem('digfactory.vid', vid); } } catch (e) { vid = rid(); }
  const sid = rid(), dv = matchMedia('(pointer: coarse)').matches ? 'sp' : 'pc';
  let q2 = [], base = null, playSec = 0, sentSec = 0, lastTu = '';
  const ctxOf = () => S ? { mo: S.month | 0, lv: S.office.lv | 0, br: S.stage | 0 } : { mo: 0, lv: 0, br: 0 };
  function add(k, t, n = 0) { if (!on()) return; q2.push({ k, t: String(t).slice(0, 40), n: Math.round(n) || 0, ...ctxOf() }); if (q2.length >= 30) flush(); }
  function flush(beacon) {
    if (!q2.length || !on()) { q2 = []; return; }
    const body = JSON.stringify({ a: 'horihori', v: vid, s: sid, l: lang, d: dv, ev: q2.splice(0, 40) });
    try {
      if (beacon && navigator.sendBeacon) navigator.sendBeacon(URA + '/e', new Blob([body], { type: 'text/plain' }));
      else fetch(URA + '/e', { method: 'POST', body, headers: { 'Content-Type': 'text/plain' }, keepalive: true, mode: 'cors' }).catch(() => { });
    } catch (e) { /* 記録の失敗は、遊びに影響させない */ }
  }
  function builtSet() {
    const b = new Set();
    for (const x of S.st.values()) b.add(x.type === 'machine' ? 'm:' + x.m : x.type === 'drill' ? 'd:' + (x.tid || 'drill') : 't:' + x.type);
    for (const f of S.fac || []) b.add('f:' + f.f);
    if (S.lab && S.lab.built) b.add('f:lab');
    if (Object.keys(S.elev || {}).length) b.add('t:elev');
    if (Object.keys(S.lamps || {}).length) b.add('t:lamp');
    if (Object.keys(S.vends || {}).length) b.add('t:vend');
    if (Object.keys(S.pe || {}).length) b.add('t:pipe'); if (Object.keys(S.px || {}).length) b.add('t:pipex');
    return b;
  }
  const resDone = () => new Set(allResIds().filter(id => !id.startsWith('sk:') && resDef0(id).done));
  const skillLv = () => { const o = {}; for (const x of SKILL_ORDER) o[x] = sk(x); return o; };
  const tuStep = () => !S.tut && S.tut2 && S.tut2.step !== 'wait' ? S.tut2.step : '';   // 前の案内（古いセーブ）だけ。今の案内は tutShow で記録（2026-12-08）
  function snap() { return { lv: S.office.lv | 0, br: S.stage | 0, built: builtSet(), res: resDone(), sk: skillLv() }; }
  function hbTag() {   // 2026-12-08：遊んだ時間の知らせに、平均（24ヶ月）の収支を丸めて載せる（p:+2.4M。書き込みは増やさない。プライバシーの「おおまかな収支」）
    try { const ag = S && !inTitle ? avgGross() : null; if (ag === null || !isFinite(ag)) return 'p'; const a = Math.abs(ag), sg = ag < 0 ? '-' : '+';
      let t; if (a < 999.5) t = String(Math.round(a)); else { const [d, u] = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']].find(([d0]) => a >= d0 * 0.9995), n = a / d; t = (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10) + u; }
      t = 'p:' + sg + t; return /^p:[+-]?\d{1,4}(\.\d{1,2})?[KMBT]?$/.test(t) ? t : 'p'; } catch (e) { return 'p'; }
  }
  function markTu(tu) { if (tu && tu !== lastTu) { add('tu', tu); lastTu = tu; } }
  function start(kind) { base = null; lastTu = ''; add('st', kind); }
  function tick(sec) {   // 5秒ごと：前と比べて、新しく起きたことだけを送る
    if (autoBusy || autoLive) { autoTainted = true; q2 = []; return; }
    if (!S || inTitle || document.hidden) return;
    playSec += sec;
    if (playSec - sentSec >= (playSec <= 600 ? 60 : 300)) { add('hb', hbTag(), playSec - sentSec); sentSec = playSec; }   /* 2026-12-08：開いてから10分までは1分ごと、そのあとは5分ごと（前はずっと1分。やめた時の端数は今までどおり送る） */
    markTu(tuStep());
    const now = snap();
    if (base) {
      for (let l = base.lv + 1; l <= now.lv; l++) add('lv', 'L' + l);
      for (let b = base.br + 1; b <= now.br; b++) add('br', 'B' + b);
      for (const x of now.built) if (!base.built.has(x)) add('bd', x);
      for (const x of now.res) if (!base.res.has(x)) add('rs', x);
      for (const x in now.sk) if (now.sk[x] > (base.sk[x] || 0)) add('sk', x, now.sk[x]);
    }
    base = now;
  }
  setInterval(() => { try { tick(5); } catch (e) { } }, 5000);
  setInterval(() => flush(), 30000);
  const bye = () => { try { if (playSec > sentSec) { add('hb', hbTag(), playSec - sentSec); sentSec = playSec; } flush(true); } catch (e) { } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) bye(); });
  addEventListener('pagehide', bye);
  return { start, add, flush, tu: markTu, admin: () => URA + '/admin' };
})();

function showNotice(text, mood) {
  const nm = $('noticeMsg'); nm.innerHTML = ''; nm.append(secIcon(mood, 'secBig'));
  const sp = document.createElement('span'); sp.textContent = text; nm.append(sp);
  $('notice').hidden = false;
}
$('live10').addEventListener('click', () => { if (!autoBusy) autoPlay(10); });
$('live60').addEventListener('click', () => { if (!autoBusy) autoPlay(60); });
// ---- 今の目標（段階ごと）：資金の下に1行 ----
// ---- FPS：測って表示する。目標（50f/s）を下回ったら、マスごとに描く資源の数を減らす（計算は変えない） ----
const fpsCtl = { fps: 60, cap: 30, t: 0 };
// 1フレームの内訳（ミリ秒・ならした値）
function fpsMs(k, v) { const m = fpsCtl.ms || (fpsCtl.ms = {}); m[k] = (m[k] || 0) * 0.9 + v * 0.1; }
function fpsTick(dt) {
  if (dt > 0) fpsCtl.fps = fpsCtl.fps * 0.95 + (1 / dt) * 0.05;
  fpsCtl.t += dt; if (fpsCtl.t < 0.5) return;
  fpsCtl.t = 0;
  if (fpsCtl.fps < 25) fpsCtl.cap = Math.max(3, Math.floor(fpsCtl.cap * 0.7));   // スマホは30f/sまでのことがあるので、25を下回った時だけ
  // 重い時は段階的に軽くする（3秒続いたら1段）。1＝作業員の動きを1枚に 2＝ほかの動きも止める・1倍の解像度 3＝描く作業員を半分に
  // 軽くなったら（15秒続いたら）1段ずつ戻す
  fpsCtl.lowT = fpsCtl.fps < 25 ? (fpsCtl.lowT || 0) + 0.5 : 0;
  fpsCtl.highT = fpsCtl.fps > 48 ? (fpsCtl.highT || 0) + 0.5 : 0;
  const lite0 = fpsCtl.lite || 0;
  const liteTop = S && S.opts && S.opts.liteMax === false ? 3 : 4;   /* v2.61（84）：4＝いちばん軽い画質（資源を色の点で）。設定でオフにできる */
  if (fpsCtl.lowT >= 3 && lite0 < liteTop) { fpsCtl.lite = lite0 + 1; fpsCtl.lowT = 0; }
  else if (lite0 > liteTop) fpsCtl.lite = liteTop;
  else if (fpsCtl.highT >= 15 && lite0 > 0) { fpsCtl.lite = lite0 - 1; fpsCtl.highT = 0; }
  { const tg = $('liteTag'), on = (fpsCtl.lite || 0) >= 4 && !inTitle; if (tg && tg.hidden === on) { tg.textContent = tx().liteTag; tg.hidden = !on; } }   // 「画面軽量化中」
  const lr = (fpsCtl.lite || 0) >= 2 && (window.devicePixelRatio || 1) > 1;
  if (lr !== !!fpsCtl.lowRes) { fpsCtl.lowRes = lr; resize(); }
  else if (fpsCtl.fps > 27) fpsCtl.cap = Math.min(30, fpsCtl.cap + 1);
  const pm = fpsCtl.ms || {}, ms = v => (v || 0).toFixed(v < 10 ? 1 : 0);
  $('fpsHud').textContent = `${Math.round(fpsCtl.fps)} f/s`; $('fpsHud').hidden = !(adminMode() || (!ITCH_LOCK && new URLSearchParams(location.search).has('dev')));   // 5：f/s は管理モードの時だけ   // 右上は f/s だけ（内訳 fpsCtl.ms は試験用に残す）
}
// ---- ループ ----
let last = performance.now(), panelTick = 0;
// スリープ・ほかのアプリを見ていた間も放置あつかい（20秒以上あいたら、戻った時にまとめて計算）
const AWAY_MIN = 20;
let last0 = performance.now(), hiddenAt = 0, lastWall = Date.now();   // v2.31：lastWall＝実際の時刻（スマホのスリープ中は、描画の時刻が止まることがある）
let noDraw = false;   // 試走用：画面を描かず計算だけ（自動プレイ10分・60分の間も描かない）
function frame(now) {
  const dt = Math.min(now - last, 250) / 1000; last = now;
  const wall = Date.now(), gapW = wall - lastWall; lastWall = wall;
  const gap0 = Math.max(now - last0, gapW); last0 = now;   // v2.31：描画の時刻と実際の時刻の、大きい方のすき間
  if (catchBusy) { requestAnimationFrame(frame); return; }   // 放置の計算中は、何も描かない（バーだけ）
  if (gap0 > AWAY_MIN * 1000 && !inTitle && !autoBusy && !document.hidden) { catchUp(Math.min(gap0 / 1000, awayLimit())); requestAnimationFrame(frame); return; }   // スリープ解除など
  if (noDraw || autoBusy) { requestAnimationFrame(frame); return; }   // 画面表示カット
  fpsTick(dt);
  camGlideStep();
  if (followObj) {   // v2.38：ついていく（v2.41：機械に入ったら、出てくる製品に乗りかえる）
    const alive = followObj === dog || (followObj.boss !== undefined || followObj.stamina !== undefined ? S.workers.includes(followObj) : S.items.includes(followObj) || followObj.rm);
    if (!alive || inTitle) followObj = null;
    else if (!followObj.rm) { cam.x += (followObj.x - cw / cp / 2 - cam.x) * 0.15; cam.y += (followObj.y - ch / cp / 2 - cam.y) * 0.15; metrics(); }
  }
  if (followWait && !followObj) {   // 機械の中で待つ間は、その機械を映す
    const mk = followWait.m ? stationKey(followWait.m) : -1;
    if (inTitle || (followWait.m && mk < 0) || (followWait.up !== undefined && S.time - followWait.up > 4) || (followWait.t !== undefined && S.time - followWait.t > 600)) followWait = null;
    else { const fx = followWait.m ? cOf(mk) + 0.5 : followWait.x, fy = followWait.m ? rOf(mk) + 0.5 : followWait.y; cam.x += (fx - cw / cp / 2 - cam.x) * 0.15; cam.y += (fy - ch / cp / 2 - cam.y) * 0.15; metrics(); }
  }
  {   // 小さな「観察中」の札（押すと、ついていくのをやめる）
    const tag = $('followTag'), T = tx();
    const isW = followObj && followObj.stamina !== undefined && S.workers.includes(followObj);
    if (isW) { obsInside(followObj); obsTalk(followObj); } else if (obsIn) obsShut();
    const txt0 = isW && followObj.dog ? `${T.followTag}：${T.dogName}・${workerDoing(followObj)}` : isW ? `${T.followTag}：${workerDoing(followObj)}・${T.obs.hp(Math.round(100 * followObj.stamina / maxStamina(followObj)))}` :   /* v3.15：犬は体力（無限）を出さない */ followObj ? T.followTag : followWait ? (followWait.m ? T.followIn(T.mach[followWait.m.m]) : T.followUp) : '', txt = txt0 ? txt0 + '  ✕' : '';   /* v2.54：押すと終わる印。作業員は、いまの様子と体力も */
    if (tag && tag.textContent !== txt) { tag.textContent = txt; tag.hidden = !txt; }
    const jb = $('followJob');   /* v3.00：観察中の作業員を別の仕事へ */
    if (jb) { const on = !!isW && followObj.state === 'work' && obsJobOk(followObj); if (jb.hidden === on) jb.hidden = !on; if (on && jb.textContent !== T.obsMove) jb.textContent = T.obsMove; }   /* v3.01：持ち場で作業している時だけ・「移動」 */
  }
  const sp = speeds(); if (speedIdx >= sp.length) speedIdx = sp.length - 1;
  try { t3Poll(); } catch (e) { }
  drawDt = 0;   /* v2.52：時間が止まっている時（停止・案内・メニュー）は、コンベアや機械の動きも止める */
  if (running && !inTitle && !launchT && !adBusy && $('away').hidden && (!$('sndPanel') || $('sndPanel').hidden) && !tutHold() && !(popTarget && !popLive(popTarget))) {   // v2.21：機械・ドリル・施設・自販機コーナーのメニューでは止めない（中の様子と数字がそのまま動く）   // 16：タップメニューを開いている間は止める（閉じると再開）   // 発進〜宇宙の間・広告の間（56）は、ゲームを止める
    const gdt = dt * sp[speedIdx] * (Date.now() < S.boost.speedUntil ? 10 : 1) * (t3FfOn() ? 6 : 1);   /* v2.51：案内でドリルを待つ間は早送り */
    drawDt = gdt; animT += dt;   /* animT：ゲームが動いている間だけ進む時計（送風機・配管の流れ） */
    const tS = performance.now(); sim(gdt); fpsMs('sim', performance.now() - tS);
    if (autoLive) { liveT += gdt; if (liveT >= 3) { liveT = 0; autoLiveStep(); } }   // 自動プレイ（見る）：ゲームの3秒ごとにAIが考える
  }
  if (!running || inTitle) drawDt = 0;
  applyMove(dt);
  const tU = performance.now();
  tripTick();
  if (launchT && !endRoll) { const le2 = (performance.now() - launchT) / 1000; if ((ascT !== null && launchPose(le2).lift > ch / cp / 2 + 1.5) || le2 > 40) endStart(); }   // v3.19：地面が画面の下へ消えたら、エンディングへ
  updateUI();
  if (S.notice && !autoBusy) { showNotice(S.notice, 'good'); S.notice = null; }
  if ((panelTick = (panelTick + 1) % 15) === 0) {
    for (const id of ['powerPanel', 'office', 'skillPanel', 'tradePanel']) if (!$(id).hidden && !panelBusy($(id))) renderPanel(id);
    $('aiTime').textContent = autoLive ? playTimeText() : '';   // 自動プレイ（見る）：実際に遊ぶと何日何時間か
    const cmT = cmBoxText(), bt = boostText().split('・').filter(x => x && !cmT.includes(x.split(' ')[0])).join('・');   // 上の枠に出した物は、資金の下には出さない   // 時間の効果は上の枠へ
    $('boostHud').textContent = (autoLive ? tx().adm.liveTag + (bt ? '・' : '') : '') + bt;
    const cb = $('cmBox');
    if (cb.dataset.t !== cmT) { cb.dataset.t = cmT; cb.innerHTML = ''; for (const x of cmT ? cmT.split('\n') : []) { const sp = document.createElement('span'); sp.textContent = x; cb.append(sp); } }   // 効果ごとに1つ（狭い画面では折り返す）
    cb.hidden = !cmT; document.body.classList.toggle('cmOn', !!cmT);
    if (cmT) document.body.style.setProperty('--cmH', cb.offsetHeight + 'px');
    if (!$('info').hidden) renderInfo();
    if (popTarget) updatePop();
    syncDash();
  }
  if (!$('mapPanel').hidden && panelTick % 5 === 0) renderMap();
  metrics();
  placePop(); sndTick(); monChipTick();
  if (!$('office').hidden) drawCutaway($('officeView'), 'office');   // 断面図（開いている時だけ）
  if (cutBub) {   // 吹き出しの持ち主（断面図・施設の絵）が閉じたら、吹き出しも消す
    const own = cutBub.kind === 'office' ? $('office') : cutBub.kind === 'lab' ? $('skillPanel') : $('pop');
    if (own.hidden || (cutBub.kind === 'fac' && $('popView').hidden)) { cutBub = null; $('cutBub').hidden = true; }
  }
  if (popTarget && popTarget.type === 'fac' && !$('popView').hidden) drawFacView($('popView'), popTarget);
  else if (popTarget && popTarget.type === 'lamp' && popTarget.vend && !$('popView').hidden) drawVendView($('popView'), popTarget);
  else if (isShower(popTarget) && !$('popView').hidden) drawShowerView($('popView'), popTarget);
  else if (isPost(popTarget) && !$('popView').hidden) drawPostView($('popView'), popTarget);
  if (!$('skillPanel').hidden) drawCutaway($('labView'), 'lab');
  if (!$('sndPanel').hidden) drawSndNow();
  const tD = performance.now(); fpsMs('ui', tD - tU);
  if (!(endRoll && endRoll.cover)) try { draw(); } catch (e) { if (!frame.errSaid) { frame.errSaid = true; console.error(e); } }   // 描くのに失敗しても、ループは止めない
  fpsMs('draw', performance.now() - tD);
  tutDotsShow();   // v1.95：●はいつもスキップの左横に（スキップが動いても付いていく）
  requestAnimationFrame(frame);
}

// ---- 釣り合い調整：ゲームの数字の表をたどり、数字1つずつに入力欄を作る。変えた所だけコピーできる ----
const BAL_ROOTS = { ITEMS, MACHINES, LV, COST, OFFICE_LV, RESEARCH_MACH, RESEARCH_TOOL, RESEARCH_FAC, RESEARCH_BATCH, SKILLS, RES_STAGE, SK_STAGE,
  DIG_PERMIT, BELT_CAP, PRICE_BASE, FORK, WELL_RATE, TUNE, AI_W, BAL };
const BAL_KEY = 'digfactory.balance';
function balLeaves() {
  const out = [];
  const walk = (o, path) => {
    for (const k of Object.keys(o)) {
      const v = o[k], p2 = path + '.' + k;
      if (typeof v === 'number') { if (Number.isFinite(v)) out.push(p2); }
      else if (v && typeof v === 'object') walk(v, p2);
    }
  };
  for (const r of Object.keys(BAL_ROOTS)) walk(BAL_ROOTS[r], r);
  return out;
}
const balGet = path => path.split('.').slice(1).reduce((o, k) => o[k], BAL_ROOTS[path.split('.')[0]]);
function balSet(path, v) {
  const ks = path.split('.'), last = ks.pop();
  const o = ks.slice(1).reduce((a, k) => a[k], BAL_ROOTS[ks[0]]);
  o[last] = v;
}
// キノメノが「釣り合い調整」で決めた数字（2026-11-24）。標準として先に入れる
const BAL_PRESET = {"ITEMS.iron.v": 15, "ITEMS.gold.v": 50, "ITEMS.dia.v": 100, "ITEMS.gravel.v": 5, "ITEMS.brick.v": 7, "ITEMS.ironbar.v": 200, "ITEMS.goldbar.v": 800, "ITEMS.tool.v": 700, "ITEMS.jewel.v": 2200, "ITEMS.diaClean.v": 800, "ITEMS.diaCut.v": 1200, "ITEMS.gem.v": 1800, "ITEMS.tile.v": 8, "ITEMS.glossTile.v": 16, "ITEMS.wire.v": 300, "ITEMS.goldleaf.v": 950, "ITEMS.decoIron.v": 3200, "ITEMS.decoGold.v": 7000, "COST.fdrill": 1200, "COST.adrill": 1500, "OFFICE_LV.cap.0": 8, "OFFICE_LV.cap.1": 14, "OFFICE_LV.cap.2": 22, "OFFICE_LV.cap.3": 32, "OFFICE_LV.cap.4": 44, "RESEARCH_TOOL.pipe.0": 200, "RESEARCH_TOOL.pipe.1": 1, "RESEARCH_BATCH.0": 10000, "RESEARCH_BATCH.1": 6, "SKILLS.speed.cost.2": 10000, "SKILLS.dragPlus.months.0": 1, "SKILLS.welfare.cost.0": 4000, "SKILLS.welfare.cost.1": 8000, "SKILLS.black.cost.0": 5000, "SKILLS.labRoom.cost.0": 1000, "SKILLS.labRoom.cost.1": 4000, "SKILLS.labRoom.cost.2": 8000, "RES_STAGE.m:bagger": 2, "RES_STAGE.sk:yardPlus": 3, "RES_STAGE.t:cross": 4, "RES_STAGE.t:pipe": 4, "RES_STAGE.sk:truck2": 4, "SK_STAGE.speed.0": 2, "SK_STAGE.labRoom.0": 2, "LV.truck.cap": 10, "OFFICE_LV.cost.0": 600, "OFFICE_LV.cost.1": 2000, "OFFICE_LV.cost.2": 7000, "OFFICE_LV.cost.3": 32000, "OFFICE_LV.cost.4": 140000, "RES_STAGE.sk:land": 4, "RES_STAGE.batch": 3, "RES_STAGE.sk:veteran": 3, "RES_STAGE.f:refinery": 5, "SK_STAGE.labRoom.1": 3, "SK_STAGE.labRoom.2": 4, "BAL.priceUpMul": 1.2, "BAL.priceCostG": 2, "BAL.hotP": 0.033, "BAL.beltSlowMin": 0.03};
for (const [p2, v] of Object.entries(BAL_PRESET)) balSet(p2, v);
const BAL_DEF = new Map(balLeaves().map(p2 => [p2, balGet(p2)]));   // 標準の数字（変えた所を見分ける）
for (const d of TUNE_DEF) if (BAL_DEF.has('TUNE.' + d.k)) BAL_DEF.set('TUNE.' + d.k, d.def);   // 「調整」は保存済みの値が先に入っているので、標準は表の値
const balChanged = () => { const o = {}; for (const [p2, d] of BAL_DEF) { const v = balGet(p2); if (v !== d) o[p2] = v; } return o; };
function balApply(obj) { for (const [p2, v] of Object.entries(obj || {})) if (BAL_DEF.has(p2) && typeof v === 'number' && Number.isFinite(v)) balSet(p2, v); }
function balSave() { try { localStorage.setItem(BAL_KEY, JSON.stringify(balChanged())); } catch (e) { /* 保存できなくても続ける */ } saveTune(); }
try { balApply(JSON.parse(localStorage.getItem(BAL_KEY) || '{}')); } catch (e) { /* 読めない時は標準のまま */ }
// 名前（日本語）：表の名前と、中の言葉
const BAL_GROUP = { ITEMS: '資源・製品', MACHINES: '機械', LV: 'レベルの表', COST: '設置の値段', OFFICE_LV: '会社レベル', RESEARCH_MACH: '研究：機械（値段・か月）',
  RESEARCH_TOOL: '研究：道具（値段・か月）', RESEARCH_FAC: '研究：地上の施設（値段・か月）', RESEARCH_BATCH: '研究：まとめて強化（値段・か月）', SKILLS: '研究：スキル',
  RES_STAGE: '研究が出る段階', SK_STAGE: 'スキルが出る段階（段ごと）', DIG_PERMIT: '行政の許可（掘削レベル → 要る会社レベル）', BELT_CAP: 'コンベア1マスに乗る数（レベルごと）',
  PRICE_BASE: '売値アップ1回目の値段', FORK: 'フォークリフト', WELL_RATE: '湧き口が1秒に出す量', TUNE: '全体の倍率（前からの「調整」）', AI_W: 'AIのお金の使い方', BAL: 'その他（単独の数字・式の中の数字）' };
const BAL_WORD = { v: '売値', cost: '値段', time: '加工の時間（秒）', n: '使う数', recipes: '作り方', val: '値', v0: '最初の値', vg: '値の伸び（倍）', c0: '最初の値段', cg: '値段の伸び（倍）',
  cap: '上限', rest: '休憩の速さ', forks: 'フォークリフトの台数', months: 'か月', max: '上限', speed: '速さ', rate: '積みおろしの速さ', ins: '材料',
  emitExp: '資源1個ぶんの力の深さでの伸び（硬さの何乗か）', resMonthMul: '研究の期間の倍率（研究室の増室は除く）', wageLateG: '後半の給料の伸び（会社1レベルごと・倍）', wageLateFrom: 'その伸びが始まる会社レベル（この次から）', tankCap: '施設のタンクの容量', facSlow: '作業員なしの施設の速さ', drillHit: 'ドリルが1回削る間隔（秒）', grav: '資源が落ちる強さ', loadRate: 'トラックに積む速さ（個/秒）',
  walkH: '歩く速さ（横）', walkV: 'はしごの速さ（縦）', restSec: '休みきるまでの秒（Lv0）', restLv: 'Lv1ごとに休憩が長くなる割合', walkDrain: '歩く間の疲れ（働く時を1として）', valueUp: '機械レベルごとの売値の倍率（付加価値）', loan: '銀行の融資の額', loanMax: '融資の上限',
  advLv: '研究所・運転に要る作業員のレベル', facSlots: '地上施設で働ける人数', aditMax: '横穴のレベルアップ回数', aditMaxSpeed: '横穴の最大レベルの速さ（倍）',
  hireFee0: '契約金（基本）', hireFeeLv: '契約金（レベルごと）', wage0: '給料（基本）', wageLv: '給料（レベルごと）', forkSpd0: 'フォークリフトの速さ（基本）',
  forkSpdG: 'フォークリフトの速さの伸び（倍）', forkSpdMax: 'フォークリフトの速さの上限', forkBuy0: 'フォークリフト2台目の値段', forkBuyStep: 'フォークリフト1台ごとの値上がり',
  digCost0: '掘削レベル研究の値段（基本）', digCostG: '掘削レベル研究の値段の伸び（倍）', digMon0: '掘削レベル研究のか月（基本）', digMonG: '掘削レベル研究のか月の伸び（倍）',
  landCost0: '土地買収の値段（基本）', landCostG: '土地買収の値段の伸び（倍）', awayCost0: '放置時間の値段（基本）', awayCostG: '放置時間の値段の伸び（倍）',
  priceUpMul: '売値アップ1回の倍率', priceCostG: '売値アップの値段の伸び（倍）', ironP5: '鉄の出やすさ（5〜10m）', ironP10: '鉄の出やすさ（10m〜）',
  goldP10: '金の出やすさ（10〜30m）', goldP30: '金の出やすさ（30m〜）', diaP30: 'ダイヤの出やすさ（30〜50m）', diaP50: 'ダイヤの出やすさ（50m〜）',
  oilP: '石油が湧く確率（50m〜）', hotP: '温泉が湧く確率（30m〜）', bossFatPer: '社長の太り方（会社レベルごと）', bossFatRate: '社長の太る速さ（1秒あたり）',
  beltSlowPow: 'あふれた時の遅くなり方（乗数）', beltSlowMin: 'あふれた時のいちばん遅い速さ（倍）', truckWait: 'トラックが満タンを待つ最長の秒（これを過ぎたら積んだ分で出る）', gift: '最初の資金ショートのプレゼント',
  oil: '石油', hot: 'お湯', 0: '値段', 1: 'か月' };
function balLabel(path) {
  const T = tx(), ks = path.split('.'), g = ks[0], rest = ks.slice(1);
  const word = (k, i) => {
    if (g === 'ITEMS' && i === 0) return T.items[k] || k;
    if ((g === 'MACHINES' || g === 'RESEARCH_MACH') && i === 0) return T.mach[k] || k;
    if (g === 'SKILLS' && i === 0) return (T.sk[k] || [k])[0];
    if ((g === 'RESEARCH_FAC' || g === 'COST') && T.fac && T.fac[k]) return T.fac[k];
    if (g === 'RES_STAGE') { const id = k; try { return resDef(id).name; } catch (e) { return k; } }
    if (g === 'MACHINES' && rest[i - 1] === 'recipes') { const rc = MACHINES[rest[0]].recipes[+k]; return rc ? (T.items[rc.out] || rc.out) : k; }
    if (g === 'MACHINES' && rest[i - 1] === 'ins') return T.items[k] || k;
    if (g === 'TUNE') { const d = TUNE_DEF.find(x => x.k === k); if (d) return d.ja; }
    if (g === 'LV' && rest[i - 1] === 'cost' && /^\d+$/.test(k)) return `Lv${+k + 1}→Lv${+k + 2}の強化`;
    if ((g === 'OFFICE_LV' || g === 'BELT_CAP' || g === 'SK_STAGE' || (g === 'LV' && (rest[i - 1] === 'val' || rest[i - 1] === 'cost')) || (g === 'SKILLS' && (rest[i - 1] === 'cost' || rest[i - 1] === 'months'))) && /^\d+$/.test(k)) return (g === 'OFFICE_LV' ? 'レベル' : 'Lv') + (+k + (g === 'OFFICE_LV' && rest[i - 1] === 'cost' ? 2 : 1));
    if (g === 'DIG_PERMIT') return '掘削レベル' + k;
    if (g === 'LV' && (k === 'v0' || k === 'val')) return (T.pw[rest[0]] || k) + (k === 'v0' ? '（最初）' : '');
    if (g === 'LV' && k === 'vg') return (T.pw[rest[0]] || '値') + 'の伸び（倍）';
    if (g === 'LV' && i === 0) return ({ drill: 'ドリル', belt: 'コンベア', machine: '機械', truck: 'トラック', fork: 'フォークリフト' })[k] || k;
    return BAL_WORD[k] !== undefined ? BAL_WORD[k] : k;
  };
  return rest.map(word).join(' ・ ');
}
function openBalance() {
  let box = $('balPanel');
  if (!box) { box = document.createElement('div'); box.id = 'balPanel'; document.body.append(box); }
  box.hidden = false; box.innerHTML = '';
  const head = document.createElement('div'); head.className = 'balHead';
  const title = document.createElement('b'); title.textContent = '釣り合い調整';
  const q = document.createElement('input'); q.type = 'search'; q.placeholder = '探す（例：売値・ドリル・研究）';
  const cnt = document.createElement('small');
  const mk = (label, f) => { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', f); return b; };
  const ta = document.createElement('textarea'); ta.placeholder = 'ここに貼り付けて「読み込む」'; ta.hidden = true;
  const showCnt = () => { cnt.textContent = `変えた数字 ${Object.keys(balChanged()).length}個`; };
  head.append(title, q, cnt,
    mk('変えた所をコピー', () => { const txt = JSON.stringify(balChanged(), null, 1); ta.hidden = false; ta.value = txt; ta.select(); if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => say('コピーしました'), () => {}); }),
    mk('貼り付け', () => { ta.hidden = false; ta.value = ''; ta.focus(); }),
    mk('読み込む', () => { try { balApply(JSON.parse(ta.value)); balSave(); openBalance(); say('読み込みました'); } catch (e) { say('読み込めませんでした（形が違います）'); } }),
    mk('全部元に戻す', () => askConfirm('全部の数字を標準に戻しますか？', () => { for (const [p2, d] of BAL_DEF) balSet(p2, d); balSave(); openBalance(); })),
    mk('閉じる', () => { box.hidden = true; updateUI(); }));
  box.append(head, ta);
  const body = document.createElement('div'); body.className = 'balBody'; box.append(body);
  const groups = new Map();
  for (const p2 of BAL_DEF.keys()) { const g = p2.split('.')[0]; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p2); }
  const rows = [];
  for (const [g, list] of groups) {
    const det = document.createElement('details'); const sum = document.createElement('summary'); sum.textContent = `${BAL_GROUP[g] || g}（${list.length}）`; det.append(sum);
    for (const p2 of list) {
      const def = BAL_DEF.get(p2), row = document.createElement('div'); row.className = 'balRow';
      const lab = document.createElement('span'); lab.className = 'bl'; lab.textContent = balLabel(p2); lab.title = p2;
      const step = Number.isInteger(def) ? 1 : Math.pow(10, Math.floor(Math.log10(Math.abs(def) || 0.1)) - 1);
      const num = document.createElement('input'); num.type = 'number'; num.step = step; num.value = balGet(p2);
      const rng = document.createElement('input'); rng.type = 'range'; rng.min = 0; rng.max = def > 0 ? def * 3 : 10; rng.step = step; rng.value = balGet(p2);
      const rst = document.createElement('button'); rst.textContent = '標準'; rst.title = `標準：${def}`;
      const mark = () => { row.classList.toggle('chg', balGet(p2) !== def); showCnt(); };
      const set = v => { if (!Number.isFinite(v)) return; balSet(p2, v); num.value = v; rng.value = v; mark(); balSave(); };
      num.addEventListener('change', () => set(parseFloat(num.value)));
      rng.addEventListener('input', () => set(parseFloat(rng.value)));
      rst.addEventListener('click', () => set(def));
      row.append(lab, rng, num, rst); mark(); det.append(row); rows.push([row, (BAL_GROUP[g] || '') + ' ' + lab.textContent + ' ' + p2, det]);
    }
    body.append(det);
  }
  q.addEventListener('input', () => {
    const w = q.value.trim();
    for (const [row, text, det] of rows) { const hit = !w || text.includes(w); row.hidden = !hit; if (w && hit) det.open = true; }
  });
  showCnt();
}

newGame();
applyDash();
setupText();
resize();
resetCam();
showTitle();
window.__game = { endDbg: () => ({ td: tripDog && tripDog.ph, dx: +dog.x.toFixed(2), mode: dog.mode, dir: dog.dir, vl: +(cam.x - offX / cp).toFixed(2), camY: +cam.y.toFixed(2), ascT, e: launchT ? +((performance.now() - launchT) / 1000).toFixed(2) : null, lift: launchT ? +launchPose((performance.now() - launchT) / 1000).lift.toFixed(2) : null, end: !!endRoll, song: endRoll && endRoll.songAt, clouds: endRoll ? endRoll.clouds.length : 0, credY: endRoll && endRoll.cred ? endRoll.cred.style.transform : null }), endSkipTo: sec => { if (endRoll) { endRoll.t0 -= sec * 1000; if (endRoll.songAt !== null) endRoll.songAt -= 0; } },   /* v3.19：試験用 */ oreCnt, aditFree: (c, r) => aditFree(c, r), resList: () => allResIds().filter(id => resAvail(id) && !resDef(id).done), thumb: id => thumb(id), view: () => ({ cp, cw, ch, offX, SKY, YARD_R }), cr: k => [cOf(k), rOf(k)],   /* 開発用：ガイドの絵を書き出す */
  showTitle: () => showTitle(), catchUp: sec => catchUp(sec), adSet: v => { adBusy = !!v; }, earn: v => earn(v), spend: v => spend(v),   /* 開発用：CM中・お金の出入りの試験 */
  drillDbg: () => typeList('drill').map(s => { const k = stationKey(s), c = cOf(k), r = rOf(k), [dx, dy] = DIRS[s.dir], tc = c + dx, tr = r + dy, g = inB(tc, tr) ? blk(tc, tr) : null; const he = g ? Math.min(g.mat === 'rock' ? itemHpAt(tr - SKY - 1) : g.h, emitHp(tr - SKY)) : 0; return { man: !!opOf(s), lv: lvOf(s), pw: drillPw(s), he, rock: !!(g && g.mat === 'rock'), rockSec: g && g.mat === 'rock' ? g.h * g.left / Math.max(1e-9, drillPw(s)) * drillIv(s) : 0, stuck: !!s.stuck, out: drillOutFull(k, s), d: r - SKY, tid: s.tid || 'drill' }; }),   /* 開発用：ドリルの測定 */
   specDump: () => {   // 開発用：今の仕様（解放の順番・物・機械・研究・説明文）を書き出す
    const T = tx(), toolIds = Object.keys(TXT.kanji.toolDesc || {});
    return { co: CO_UNLOCK, cosk: CO_SK, stage: RES_STAGE, rare: RARE, br: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(BR), cost: COST, offCost: OFFICE_LV.cost,
      items: Object.entries(ITEMS).map(([k, v]) => ({ k, name: T.items[k], v: v.v, raw: RAW_NOTE[k] || '' })),
      machines: Object.entries(MACHINES).map(([m, d]) => ({ m, name: (T.mach || {})[m], cost: d.cost, time: d.time, recipe: unlockDesc('m:' + m) })),
      fac: FAC_IDS.map(f => ({ f, name: T.fac[f], desc: (T.facDesc || {})[f] || '' })),
      tools: toolIds.map(t => ({ t, name: T[t] || t, desc: unlockDesc('t:' + t) })),
      research: allResIds().map(id => { let d = {}; try { d = resDef(id); } catch (e) { } return { id, name: d.name, cost: d.cost, months: d.months, desc: unlockDesc(id) || d.desc || '' }; }) };
  }, tapAt: p => tapAt(p), bossFatFrame: (f, e) => bossFatFrame(f, e), key: (c, r) => key(c, r), updateMachines: dt => updateMachines(dt), itemSprite: (k, of) => itemSprite(k, of), ITEMS: () => ITEMS, get YARD_R() { return YARD_R; }, get OFFICE_C() { return OFFICE_C; }, get SKY() { return SKY; }, // 動作確認用
  get S() { return S; }, titleHiT: () => titleHi, pipeNear, pipeNets, vk, eKey, effLayer, placePipe: (wx, wy) => placePipe(wx, wy, false), pipeRmAt: (wx, wy) => pipeRmAt(wx, wy, false), pipeMigrate, applySave: st => applySave(st), pipeMigNote: () => pipeMigNote, cellAt: (x, y) => cellAtXY(x, y), draw: () => draw(), openPop: t => openPop(t), launchAt: e => { launchT = performance.now() - e * 1000; }, tutTarget: () => tutTarget(), closePop: () => closePop(), tripStart: () => tripStart(), cappedAllDone: () => cappedAllDone(), TRIP_NEED, toggle: id => togglePanel(id), openCatT: c => { openCat = c; renderSub(); updateUI(); }, tutStart: () => startTutorial(), tutSet: st => tutSet(st), setNoDraw: v => { noDraw = !!v; }, BAL, openBalance, balChanged, TUNE, OFFICE_LV, AI_W, BELT_CAP, fpsCtl, row, canPlaceAt, officeUp, buyFork, finishResearch, sim, apply, gainSkill, startResearch, saveTo, loadFrom, speeds, bayTruck, levelUp, levelUpAll, departNow, cam, diggable, hire,
  cp: () => cp, offX: () => offX, groundY: () => groundY(), setGy: k => { gyK = k; },
  loadFrom: n => loadFrom(n),
  hopsN: () => hops.length, hop0: () => hops[0],
  cardExport: () => cardExport(), cardImport: f => cardImport(f), checkSave: t => checkSave(t), cellMixOf: b => cellMixOf(b), itemSprite: (k, of) => itemSprite(k, of), openPop: t => openPop(t), storeAt: k => storeAt(k), addWorker: lv => addWorker(lv), profOf: w => profOf(w), isStation: s => isStation(s), accepts: (m, it) => accepts(m, it), spillMachine: (m, c, r) => spillMachine(m, c, r), setLite: n => { fpsCtl.lite = n; fpsCtl.highT = -1e9; }, revYear: () => revYear(), importSave: t => importSave(t), undoImport: () => undoImport(), kvGet: k => kvDB.get(k), preKey: () => preKey(), cardCompact: (j, sell) => cardCompact(j, sell), exportSave: () => exportSave(),
  jumpTo: (at, i) => jumpTo(at, i),
  roofBub: () => roofBub, bossFind: () => bossFind(), bossCall: () => bossCall(), soonList: g => soonList(g), t3PreUp: () => t3PreUp(), giftN: () => S.giftN,
  setTool: t => setTool(t), setDir: d => { dir = d; }, dog: () => dog, dogJoin: () => dogJoin(), t3Item: () => t3Item, pause: () => { running = false; }, licBus: () => licBus, tutHold: () => tutHold(), tapPlace: p => tapPlace(p), t3Texts: () => tx().t3, t3Plan: () => S.t3 && S.t3.plan, coCost: lv => coCost(lv), coLv: () => coLv(), togglePanel: id => togglePanel(id), follow: o => { followObj = o; followWait = null; }, followState: () => ({ o: !!followObj, k: followObj && followObj.k, w: followWait && (followWait.m ? followWait.m.m : 'up') }),
  checkStage, resAvail, buildCost, allResIds, resDef, autoSave, catchUp, showTitle, leaveTitle, autoPlay, autoStep, workNeed,
  deserialize, serialize, newGame: () => newGame(), aiLearn, autoPlan, AUTO_LINES, autoDiagnose, setLive: v => { autoLive = v; showAiLog(); }, autoPipePath, setAutoBuild: v => { autoBuild = v; }, fmt, itemVal, placePend, priceUp, lvVal, lvCost, catalogIds, makeBlock, oreFrom, BR, spawnItem, cellMix, removeFac, storeAt, keepList, keepPick: (id, lv) => { setTool(id); keepSel = { id, lv }; }, keepSel: () => keepSel, tool: () => tool, kcr: k => [cOf(k), rOf(k)], dbgPlace: (c, r) => [canPlaceAt(c, r), tutCellOk(c, r), tool, dir, S.money, inB(c, r), isBuildTool()], applyAt: (c, r) => apply(c, r, false),
};
requestAnimationFrame(frame);
})();
