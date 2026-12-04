// 会社レベルごとの解放項目の一覧（採掘ゲーム/解放項目.txt）を、main.js の表から書き出す
// 使い方：node tools/make_unlocks.js （make_guide.js からも呼ばれる）
// レベルは「新しい案内で始めたゲーム」の会社レベル（レベル0から）。今までのセーブは表示が1つ小さい
const fs = require('fs'), path = require('path');
const app = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(app, 'main.js'), 'utf8');
const VERSION = (src.match(/const VERSION = '([\d.]+)'/) || [])[1] || '';
function block(head) { const i = src.indexOf(head); if (i < 0) throw new Error('not found: ' + head); const j = src.indexOf('\n};', i); return src.slice(i + head.length - 1, j + 2); }
const ev = t => Function('"use strict"; return (' + t + ');')();
const TXT = ev(block('const TXT = {')), TXT_ADD = ev(block('const TXT_ADD = {'));
const J = TXT.kanji; const add = TXT_ADD.kanji || {};
for (const k of Object.keys(add)) { if (k === 'sk' || ['items', 'mach', 'fac'].includes(k)) Object.assign(J[k] || (J[k] = {}), add[k]); else if (!(k in J)) J[k] = add[k]; }
const grab = re => ev(src.match(re)[1]);
const CO_UNLOCK = grab(/const CO_UNLOCK = (\{[\s\S]*?\n\});/);
const CO_SK = grab(/const CO_SK = (\{.*?\});/);
const RES_ADV = new Set(grab(/const RES_ADV = new Set\((\[.*?\])\);/));
const DECO_LV = grab(/const DECO_LV = (\{.*?\});/);
const FAN_LV = +src.match(/const FAN_LV = (\d+);/)[1], BOARD_LV = +src.match(/const BOARD_LV = (\d+);/)[1];
const isGrant = id => (id.startsWith('m:') || id.startsWith('t:')) && !RES_ADV.has(id);
const name = id => {
  const [p, x] = id.includes(':') ? id.split(':') : ['', id];
  if (p === 'm') return (J.mach || {})[x] || x;
  if (p === 'f') return (J.fac || {})[x] || x;
  if (p === 'sk') return ((J.sk || {})[x] || [x])[0];
  if (p === 't') return J[x] || x;
  if (id === 'batch') return J.resBatch || 'まとめて強化';
  if (id.startsWith('dc_')) return J[id] || id;
  return J[id] || id;
};
const L = {};   // レベル → 行
const put = (lv, text) => (L[lv] || (L[lv] = [])).push(text);
put(1, `${name('m:kiln')}（すぐ使える）`); put(1, `${J.sort || '仕分けコンベア'}（すぐ使える）`);
put(2, `${J.labName || '研究所'}（施設・すぐ建てられる）`);
put(3, `${(J.fac || {}).shop || 'お店'}（施設・すぐ建てられる）`);
for (const [id, lv] of Object.entries(CO_UNLOCK)) {
  if (id.startsWith('sk:') && CO_SK[id.slice(3)]) continue;
  put(lv, `${name(id)}（${id === 't:pipe' ? '温泉・発電所・製油所のどれかの研究が終わった時' : isGrant(id) ? 'すぐ使える' : '研究'}）`);
}
for (const [x, lvs] of Object.entries(CO_SK)) lvs.forEach((lv, i) => put(lv, `${name('sk:' + x)} ${i + 1}段目（研究）`));
for (const [d, lv] of Object.entries(DECO_LV)) put(lv, `${name(d)}（飾り）`);
put(FAN_LV, `${J.dc_fan || '送風機'}（飾り・効き目あり）`); put(BOARD_LV, `${J.dc_board || '説明板'}（飾り・効き目あり）`);
const out = [`■ ほりほり工場 解放項目（会社レベルごと）　v${VERSION} 時点`, '（新しい案内で始めたゲームの会社レベル。今までのセーブは表示が1つ小さい）', '（このファイルは node tools/make_unlocks.js で作り直す。手で直さない）', ''];
for (const lv of Object.keys(L).map(Number).sort((a, b) => a - b)) { out.push(`■ 会社レベル${lv}`); for (const t of L[lv]) out.push(t); out.push(''); }
fs.writeFileSync(path.join(app, '..', '解放項目.txt'), out.join('\n'));
console.log('unlocks:', Object.keys(L).length, 'levels');
