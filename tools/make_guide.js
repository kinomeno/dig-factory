// 説明ページ（検索・AI検索向け）を作る：main.js のデータ（資源・機械・言葉）から、日本語と英語のページを書き出す
// 使い方：node tools/make_guide.js （app フォルダで実行）→ guide/ ・ en/guide/ ・ sitemap.xml を書き出す
// ゲームの中身（資源・機械）を変えたら、公開の前にもう一度実行する
const fs = require('fs'), path = require('path');
const app = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(app, 'main.js'), 'utf8');
const SITE = 'https://horihori.kinomeno.com';
const VERSION = (src.match(/const VERSION = '([\d.]+)'/) || [])[1] || '';

// ---- main.js から、オブジェクトの書き方のまま取り出して読む ----
function block(head) {
  const i = src.indexOf(head); if (i < 0) throw new Error('not found: ' + head);
  const j = src.indexOf('\n};', i); return src.slice(i + head.length - 1, j + 2);
}
const ev = t => Function('"use strict"; return (' + t + ');')();
const ITEMS = ev(block('const ITEMS = {'));
const MACHINES = ev(block('const MACHINES = {'));
const TXT = ev(block('const TXT = {'));
const TXT_ADD = ev(block('const TXT_ADD = {'));
const RARE = ev(src.match(/const RARE = (\[.*?\]);/)[1]);
const BAL_PRESET = ev(src.match(/const BAL_PRESET = (\{.*?\});/)[1]);
const FAC_IDS = ev(src.match(/const FAC_IDS = (\[.*?\]);/)[1]);
const HELP3 = ev(block('const HELP3 = {'));   // v2.99：ゲームの中の遊び方（作り直した物）と同じ文
for (const l of Object.keys(TXT_ADD)) {   // ゲームと同じように言葉を足す
  const a = TXT_ADD[l];
  for (const k of Object.keys(a)) {
    if (k === 'sk' || k === 'deal') Object.assign(TXT[l][k], a[k]);
    else if (k === 'help0') TXT[l].helpTopics[0] = a[k];
    else if (k === 'help7') TXT[l].helpTopics[7] = a[k];
    else if (k === 'help1') TXT[l].helpTopics[1] = a[k];
    else if (['adm', 'items', 'mach', 'glyph', 'fac', 'facDesc'].includes(k)) Object.assign(TXT[l][k] || (TXT[l][k] = {}), a[k]);
    else TXT[l][k] = a[k];
  }
}
for (const [p, v] of Object.entries(BAL_PRESET)) {   // 調整の表（売値など）
  const [root, ...rest] = p.split('.'); const obj = { ITEMS, MACHINES }[root]; if (!obj) continue;
  let o = obj; for (let i = 0; i < rest.length - 1; i++) { o = o[rest[i]]; if (!o) break; } if (o) o[rest[rest.length - 1]] = v;
}

// ---- 加工のつながり ----
const rareSet = new Set(RARE.map(r => r[0]));
const recipes = [];   // { m, ins: {k:n}, out, outN }
for (const [m, d] of Object.entries(MACHINES)) for (const r of d.recipes || []) recipes.push({ m, ins: r.ins ? r.ins : { [r.in]: r.n }, out: r.out, outN: r.outN || 1 });
const DEPTH_ROWS = src.match(/const rows = (\[\[T\.dAlways[\s\S]*?\]\]);/)[1];   // 資源の出る深さ（ゲームの「資源の出る深さ」と同じ表）
const depthOf = (lg, k) => { const rows = Function('T', 'return ' + DEPTH_ROWS)(T[lg]); for (const [b, ks] of rows) if (ks.includes(k)) return typeof b === 'number' ? T[lg].dBelow(b) : b; return ''; };
const RAW = ['soil', 'stone', 'clay', 'iron', 'copper', 'coal', 'gold', 'quartz', 'silver', 'dia'];

// ---- 書き出しの部品 ----
/* v2.99：ゲームの絵（guide/img/s/*.png：資源 i_・機械 m_・道具 t_）と画面写真（guide/img/*.jpg）。絵は tools の外で書き出した物（ガイドの絵を作り直す時は、試験用の書き出しで作る） */
const IMGDIR = path.join(app, 'guide', 'img');
const hasS = n => fs.existsSync(path.join(IMGDIR, 's', n + '.png'));
const ico = (n, alt, cls) => hasS(n) ? `<img class="${cls || 'ico'}" src="/guide/img/s/${n}.png" alt="${esc(alt || '')}" width="48" height="48" loading="lazy">` : '';
const shot = (n, alt, cap) => fs.existsSync(path.join(IMGDIR, n + '.jpg')) ? `<figure class="shot"><img src="/guide/img/${n}.jpg" alt="${esc(alt)}" loading="lazy">${cap ? `<figcaption>${esc(cap)}</figcaption>` : ''}</figure>` : '';
const strip = list => `<div class="strip">${list.map(n => n === '>' ? '<span class="arr">›</span>' : ico(n, '', 'pic')).join('')}</div>`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const nl = s => esc(s).replace(/\n/g, '<br>').replace(/\[[a-z]+\]/g, '');
const L = {
  ja: { lang: 'ja', game: 'ほりほり工場', play: '▶ 今すぐ遊ぶ（無料・ブラウザで）', home: 'ガイド', items: '資源と製品の一覧', machines: '機械の一覧', faq: 'よくある質問', updates: '更新情報', other: 'English', otherPath: '/en/guide/',
        foot: 'キノメノ（Kinomeno）が作っています。', more: 'ほかのゲーム（kinomeno.com）', diary: '制作日誌', privacy: 'プライバシーポリシー', press: '紹介用の資料（実況・配信について）', pressPath: '/press/', base: '/guide/' },
  en: { lang: 'en', game: 'Dig Factory Tycoon', play: '▶ Play now (free, in your browser)', home: 'Guide', items: 'Resources & products', machines: 'Machines', faq: 'FAQ', updates: 'Updates', other: '日本語', otherPath: '/guide/',
        foot: 'Made by Kinomeno.', more: 'More games (kinomeno.com)', diary: 'Dev diary (Japanese)', privacy: 'Privacy policy', press: 'Press kit (streaming & videos)', pressPath: '/en/press/', base: '/en/guide/' },
};
const T = { ja: TXT.kanji, en: TXT.en };
const iname = (lg, k) => (T[lg].items || {})[k] || k;
const mname = (lg, m) => (T[lg].mach || {})[m] || m;
const insText = (lg, ins) => Object.entries(ins).map(([k, n]) => `${iname(lg, k)}×${n}`).join(lg === 'ja' ? '＋' : ' + ');

function page(lg, file, title, desc, body, ld) {
  const t = L[lg], url = SITE + t.base + (file === 'index' ? '' : file + '.html');
  const alt = SITE + (lg === 'ja' ? '/en/guide/' : '/guide/') + (file === 'index' ? '' : file + '.html');
  const nav = [['index', t.home], ['items', t.items], ['machines', t.machines], ['faq', t.faq], ['updates', t.updates]].map(([f, n]) => `<a href="${t.base}${f === 'index' ? '' : f + '.html'}"${f === file ? ' aria-current="page"' : ''}>${esc(n)}</a>`).join('');
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="${lg}" href="${url}">
<link rel="alternate" hreflang="${lg === 'ja' ? 'en' : 'ja'}" href="${alt}">
<link rel="alternate" hreflang="x-default" href="${SITE}/guide/${file === 'index' ? '' : file + '.html'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/icons/og.png">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png?v=199">
<style>
:root { --bg: #f4f2ec; --paper: #fff; --text: #2b2b2e; --sub: #6b6a70; --line: rgba(0,0,0,.12); --accent: #d0661f; }
@media (prefers-color-scheme: dark) { :root { --bg: #1d1f24; --paper: #25282e; --text: #e8e6e1; --sub: #a3a2a8; --line: rgba(255,255,255,.14); } }
body { margin: 0; background: var(--bg); color: var(--text); font-family: "Hiragino Sans", "Yu Gothic UI", "Meiryo", system-ui, sans-serif; line-height: 1.8; }
header, main, footer { max-width: 760px; margin: 0 auto; padding: 0 16px; }
header { padding-top: 18px; } header .t { font-family: "Shippori Mincho B1", "Yu Mincho", serif; font-size: 22px; font-weight: 600; letter-spacing: .04em; color: inherit; text-decoration: none; }
nav { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 8px 0 4px; font-size: 14px; } nav a { color: var(--sub); } nav a[aria-current] { color: var(--text); font-weight: 700; text-decoration: none; }
.play { display: inline-block; margin: 12px 0; padding: 10px 18px; background: var(--accent); color: #fff; border-radius: 6px; text-decoration: none; font-weight: 700; }
article { background: var(--paper); border: 1px solid var(--line); border-radius: 6px; padding: 18px 18px 8px; margin: 12px 0; }
h1 { font-size: 22px; margin: 0 0 6px; line-height: 1.4; } h2 { font-size: 17px; margin: 22px 0 6px; } h3 { font-size: 15px; margin: 16px 0 4px; }
p, li, td, th { font-size: 14.5px; } .sub { color: var(--sub); font-size: 13px; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 14px; } th, td { border-bottom: 1px solid var(--line); padding: 6px 6px; text-align: left; vertical-align: top; } th { font-size: 13px; color: var(--sub); font-weight: 600; }
td.n { white-space: nowrap; font-variant-numeric: tabular-nums; text-align: right; }
img { max-width: 100%; height: auto; border-radius: 6px; }
footer { padding: 10px 16px 40px; font-size: 13px; color: var(--sub); } footer a { color: var(--sub); margin-right: 12px; }
a { color: #3f7cc4; }
/* v2.99：絵とスクショ */
img.ico { width: 24px; height: 24px; image-rendering: pixelated; vertical-align: -6px; margin-right: 6px; border-radius: 0; }
img.pic { width: 44px; height: 44px; image-rendering: pixelated; border-radius: 0; }
.strip { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 10px; background: #eceae4; border-radius: 6px; margin: 6px 0 12px; }
@media (prefers-color-scheme: dark) { .strip { background: #30333a; } }
.strip .arr { font-size: 22px; color: var(--sub); }
figure.shot { margin: 8px 0 14px; } figure.shot img { display: block; width: 100%; border: 1px solid var(--line); } figure.shot figcaption { font-size: 12.5px; color: var(--sub); margin-top: 4px; }
.hero { display: grid; grid-template-columns: 1fr 230px; gap: 18px; align-items: start; }
.hero figure.shot { margin: 0; } .hero figure.shot img { border-radius: 14px; }
.play.big { font-size: 17px; padding: 12px 22px; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 10px; margin: 8px 0 14px; padding: 0; list-style: none; }
.cards li { display: grid; grid-template-columns: 44px 1fr; gap: 4px 10px; align-items: start; padding: 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); }
.cards li img.pic, .cards li .badge { grid-row: span 2; }
.cards li b { font-size: 15px; } .cards li span { font-size: 13.5px; line-height: 1.6; color: var(--text); }
.badge { display: flex; align-items: center; justify-content: center; width: 44px; height: 44px; background: #2b2b2e; color: #fff; font-weight: 700; font-size: 20px; border-radius: 6px; }
.toc { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 12px; } .toc a { font-size: 13px; padding: 4px 10px; border: 1px solid var(--line); border-radius: 999px; text-decoration: none; color: var(--text); background: var(--bg); }
section.topic { border-top: 1px solid var(--line); padding-top: 4px; margin-top: 18px; scroll-margin-top: 10px; }
section.topic.two { display: grid; grid-template-columns: 1fr 260px; gap: 0 18px; } section.topic.two > h2 { grid-column: 1 / -1; } section.topic.two > figure { grid-column: 2; grid-row: 2 / span 20; }
.lead { font-weight: 700; padding: 8px 12px; background: var(--bg); border-left: 3px solid var(--accent); border-radius: 0 4px 4px 0; }
ol.steps { list-style: none; padding: 0; counter-reset: st; } ol.steps li { counter-increment: st; position: relative; padding: 6px 0 6px 36px; border-top: 1px solid var(--line); } ol.steps li:first-child { border-top: 0; }
ol.steps li::before { content: counter(st); position: absolute; left: 0; top: 8px; width: 24px; height: 24px; line-height: 24px; text-align: center; border-radius: 50%; background: var(--text); color: var(--paper); font-size: 13px; font-weight: 700; }
ol.steps li b { display: block; }
dl.rows { display: grid; grid-template-columns: max-content 1fr; gap: 6px 14px; margin: 6px 0 12px; font-size: 14.5px; } dl.rows dt { font-weight: 700; } dl.rows dd { margin: 0; }
.hico { display: inline-flex; gap: 2px; vertical-align: middle; margin-right: 8px; } dl.rows dt.hasIco .hico { width: 62px; flex: none; } .hico img { width: 30px; height: 30px; margin: 0; image-rendering: pixelated; } dl.rows dt.hasIco, li.hasIco { display: flex; align-items: center; } dl.rows { align-items: center; }
p.note { font-size: 13px; color: var(--sub); }
td .nm { display: inline-flex; align-items: center; } td .nm img { flex: none; }
article > figure.shot { max-width: 340px; margin-left: auto; margin-right: auto; }
.cards li span.badge { color: #fff; }
@media (max-width: 600px) {
  .hero { grid-template-columns: 1fr; } .hero figure.shot { max-width: 260px; margin: 0 auto; }
  section.topic.two { display: block; } section.topic.two > figure { max-width: 100%; }
  dl.rows { grid-template-columns: 1fr; gap: 0; } dl.rows dd { margin: 0 0 8px; }
  table.cardt thead { display: none; } table.cardt, table.cardt tbody, table.cardt tr, table.cardt td { display: block; width: auto; }
  table.cardt tr { border: 1px solid var(--line); border-radius: 6px; padding: 8px 10px; margin: 0 0 8px; background: var(--bg); }
  table.cardt td { border: 0; padding: 2px 0; text-align: left; } table.cardt td.n { text-align: left; }
  table.cardt td[data-l]::before { content: attr(data-l) '：'; color: var(--sub); font-size: 12.5px; }
  table.cardt td:first-child { font-weight: 700; font-size: 15px; }
}
</style>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
</head>
<body>
<header>
<a class="t" href="/">${esc(t.game)}</a>
<nav>${nav}<a href="${t.otherPath}${file === 'index' ? '' : file + '.html'}" hreflang="${lg === 'ja' ? 'en' : 'ja'}">${esc(t.other)}</a></nav>
</header>
<main>
${body}
<p><a class="play" href="/">${esc(t.play)}</a></p>
</main>
<footer>
<p>${esc(t.foot)} <a href="https://www.kinomeno.com/">${esc(t.more)}</a><a href="/diary/">${esc(t.diary)}</a><a href="/privacy/">${esc(t.privacy)}</a><a href="${t.pressPath}">${esc(t.press)}</a></p>
<p>v${VERSION}</p>
</footer>
<script src="/js/pv.js?v=1" defer></script>
<script src="/js/totop.js?v=1" defer></script>
</body>
</html>
`;
}

// ---- ページの中身 ----
const nProducts = Object.keys(ITEMS).filter(k => k !== 'bag' && !RAW.includes(k) && !rareSet.has(k) && k !== 'fuel').length;
const nMach = Object.keys(MACHINES).length;
const GAME_LD = lg => ({
  '@context': 'https://schema.org', '@type': 'VideoGame', name: lg === 'ja' ? 'ほりほり工場' : 'Dig Factory Tycoon', alternateName: lg === 'ja' ? 'Dig Factory Tycoon' : 'ほりほり工場',
  url: SITE + '/', image: SITE + '/icons/og.png', inLanguage: ['ja', 'en'], genre: lg === 'ja' ? ['経営シミュレーション', '採掘ゲーム', '放置ゲーム'] : ['Management simulation', 'Mining', 'Idle game'],
  gamePlatform: ['Web browser', 'iOS (Safari)', 'Android (Chrome)', 'PC'], applicationCategory: 'Game', operatingSystem: 'Any (web browser)',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' }, author: { '@type': 'Person', name: 'キノメノ / Kinomeno', url: 'https://www.kinomeno.com/' },
  description: lg === 'ja' ? 'ドリルで地面を掘り、コンベアと機械で資源を運んで加工し、トラックで売る。縦に掘り進む採掘経営ゲーム。無料・ブラウザで遊べます。' : 'Dig down with drills, carry resources on conveyors, process them in machines and sell by truck. A free browser mining & factory management game.',
});

const INTRO = {
  ja: () => `<article>
<div class="hero"><div>
<h1>ほりほり工場 ガイド：縦に掘り進む、無料の採掘・工場経営ゲーム</h1>
<p>「ほりほり工場」は、ドリルで地面を掘り、コンベアで資源を地上へ運び、機械で加工して、トラックで売る、ブラウザで遊べる採掘・工場経営ゲームです。スマホでもパソコンでも、インストールせずに無料で遊べます。</p>
<p>はじめは社長ひとり。スコップで穴を掘るところから始まり、ドリルを置き、作業員を雇い、研究を進めて、深い岩盤の下へ掘り進みます。</p>
<p><a class="play big" href="/">▶ 今すぐ遊ぶ（無料）</a></p>
</div>
${shot('hero', 'ほりほり工場のゲーム画面（スマホ）')}</div>
<h2>こんなゲームです</h2>
<ul class="cards">
<li>${ico('t_drill', '', 'pic')}<b>掘る</b><span>ドリルが土・石・鉄・金・ダイヤなどを掘り出します。深いほど、珍しい資源や化石が出ます。</span></li>
<li>${ico('t_conv', '', 'pic')}<b>運ぶ</b><span>コンベア・仕分け・エレベーター・フォークリフト・トラック。流れを組むのがパズルのように楽しい。</span></li>
<li>${ico('m_kiln', '', 'pic')}<b>加工する</b><span>${nMach}種類の機械で、レンガから宝石、ラジコン、そして「家」まで、${nProducts}種類以上の製品を作れます。</span></li>
<li>${ico('t_vend', '', 'pic')}<b>人を雇う</b><span>作業員はドリルや機械へ自分で歩いて行き、働くほど上手に。疲れたら事務所で休みます。</span></li>
<li>${ico('t_lab', '', 'pic')}<b>研究する</b><span>研究所で新しい機械や便利な力を研究。会社レベルを上げて、硬い岩盤を破っていきます。</span></li>
<li>${ico('t_spa', '', 'pic')}<b>放置もOK</b><span>留守の間も工場は動きます（最初は1時間、研究で最大1日）。</span></li>
<li><span class="badge">あ</span><b>ひらがなモード</b><span>10歳くらいの子どもでも読める「ひらがな」、ふつうの「漢字」、「English」から選べます。</span></li>
</ul>
<h2>はじめ方（3ステップ）</h2>
<ol class="steps">
<li><b>「はじめから」を押す</b>トップページで「はじめから」を押します。</li>
<li><b>ドリルを置く</b>社長が穴を掘って見せてくれます。案内に沿って、ドリルを置きましょう。</li>
<li><b>運んで売る</b>コンベアで地上へ運び、トラックで売ってお金をためます。あとは自由に会社を大きくしてください。</li>
</ol>
${shot('help', 'ゲームの中の「遊び方」', '迷ったら、ゲームの中の「遊び方」（画面の上の ? ）でも読めます')}
</article>`,
  en: () => `<article>
<div class="hero"><div>
<h1>Dig Factory Tycoon guide: a free vertical mining & factory game</h1>
<p><b>Dig Factory Tycoon</b> (ほりほり工場) is a browser game about digging down with drills, carrying resources up with conveyors, processing them in machines and selling them by truck. It runs on phones and PCs with no install, and it is free.</p>
<p>You start as a lone boss with a shovel. Place drills, hire workers, research new machines and break through harder and harder bedrock.</p>
<p><a class="play big" href="/">▶ Play now (free)</a></p>
</div>
${shot('hero', 'Dig Factory Tycoon gameplay on a phone')}</div>
<h2>What you do</h2>
<ul class="cards">
<li>${ico('t_drill', '', 'pic')}<b>Dig</b><span>Drills dig soil, stone, iron, gold, diamonds and more. Deeper layers hide rare finds and fossils.</span></li>
<li>${ico('t_conv', '', 'pic')}<b>Carry</b><span>Conveyors, sorters, elevators, forklifts and trucks. Building the flow is a relaxing puzzle.</span></li>
<li>${ico('m_kiln', '', 'pic')}<b>Process</b><span>${nMach} machines turn raw resources into ${nProducts}+ products, from bricks to gems, RC cars and even houses.</span></li>
<li>${ico('t_vend', '', 'pic')}<b>Hire</b><span>Workers walk to drills and machines, get better as they work, and rest at the office when tired.</span></li>
<li>${ico('t_lab', '', 'pic')}<b>Research</b><span>Unlock machines and perks at the lab, raise your company level and break bedrock.</span></li>
<li>${ico('t_spa', '', 'pic')}<b>Idle friendly</b><span>The factory keeps running while you are away (1 hour at first, up to a day with research).</span></li>
<li><span class="badge">A</span><b>Languages</b><span>English, Japanese (kanji) and a simple Japanese hiragana mode for kids.</span></li>
</ul>
<h2>Getting started</h2>
<ol class="steps">
<li><b>Press "New game"</b>Open the game and start a new game.</li>
<li><b>Place a drill</b>The boss digs the first hole for you. Follow the guide and place a drill.</li>
<li><b>Carry and sell</b>Carry resources up with conveyors and sell them by truck. Then grow your company your own way.</li>
</ol>
${shot('help', 'The in-game help', 'You can also read the in-game help (the ? button at the top)')}
</article>`,
};

/* v2.99：ゲームの中の遊び方（HELP3）と同じ文。目次・項目ごとの絵と画面写真つき */
const HOW_ORDER = ['flow', 'ctrl', 'dig', 'carry', 'make', 'worker', 'grow', 'money', 'oil', 'home'];
const HOW_STRIP = { flow: ['t_drill', '>', 't_conv', '>', 'm_kiln', '>', 'i_brick'], dig: ['t_drill', 'i_soil', 'i_stone', 'i_iron', 'i_gold'], carry: ['t_conv', 't_sort', 't_tee', 't_tri', 't_cross', 't_elev'], make: ['m_kiln', 'm_crusher', 'm_smelter', 'm_polisher', 'm_assembler'], worker: ['t_vend', 'm_shower'], grow: ['t_lab'], money: ['i_goldbar', 'i_gem'], oil: ['t_pipe', 't_spa', 't_power', 't_refinery'] };
const HOW_SHOT = { dig: 'dig', carry: 'carry', make: 'make', worker: 'office', oil: 'oil' };
function hmd(text) {   // ゲームと同じ決まり：>ひとこと #小見出し ・箇条書き 1.手順 ※注 「項目：本文」
  const out = []; let list = null, rows = null;
  const flush = () => { if (list) out.push(list.tag === 'ul' ? `<ul>${list.a.join('')}</ul>` : `<ol class="steps">${list.a.join('')}</ol>`); if (rows) out.push(`<dl class="rows">${rows.join('')}</dl>`); list = null; rows = null; };
  const t = x => esc(x).replace(/\[br\]/g, '<br>').replace(/\[[a-z]+\]/g, '');
  for (const ln0 of text.split('\n')) {
    let ln = ln0.trim(), m, ic = ''; if (!ln) { flush(); continue; }
    if ((m = ln.match(/^((?:・|- )?)\[\[([^\]]+)\]\]\s*/))) { ic = `<span class="hico">${m[2].split(',').map(id => ico(id.includes(':') ? id.replace(':', '_') : 't_' + id, '', 'ico')).join('')}</span>`; ln = m[1] + ln.slice(m[0].length); }   // 2026-12-12：行の頭の絵
    if (ln[0] === '>') { flush(); out.push(`<p class="lead">${t(ln.slice(1).trim())}</p>`); continue; }
    if (ln[0] === '#') { flush(); out.push(`<h3>${t(ln.replace(/^#\s*/, ''))}</h3>`); continue; }
    if ((m = ln.match(/^(?:※|Note:\s*)(.+)$/))) { flush(); out.push(`<p class="note">${t(m[1])}</p>`); continue; }
    if ((m = ln.match(/^(?:・|- )(.+)$/))) { if (rows || (list && list.tag !== 'ul')) flush(); list = list || { tag: 'ul', a: [] }; list.a.push(`<li${ic ? ' class="hasIco"' : ''}>${ic}${t(m[1])}</li>`); continue; }
    if ((m = ln.match(/^\d+\.\s*(.+)$/))) { if (rows || (list && list.tag !== 'ol')) flush(); list = list || { tag: 'ol', a: [] }; const mm = m[1].match(/^([^：:]{1,14})[：:]\s*(.+)$/); list.a.push(mm ? `<li><b>${t(mm[1])}</b>${t(mm[2])}</li>` : `<li>${t(m[1])}</li>`); continue; }
    if ((m = ln.match(/^([^：:。、.!?]{1,22})[：:](.+)$/))) { if (list) flush(); rows = rows || []; rows.push(`<dt${ic ? ' class="hasIco"' : ''}>${ic}${t(m[1])}</dt><dd>${t(m[2].trim())}</dd>`); continue; }
    flush(); out.push(`<p>${t(ln)}</p>`);
  }
  flush(); return out.join('\n');
}
function howto(lg) {
  const H = HELP3[lg === 'ja' ? 'kanji' : 'en'];
  const toc = `<nav class="toc" aria-label="${lg === 'ja' ? '遊び方の目次' : 'How to play contents'}">${HOW_ORDER.map(k => `<a href="#${k}">${esc(H.t[k][0])}</a>`).join('')}</nav>`;
  const secs = HOW_ORDER.map(k => {
    const [title, text] = H.t[k], sh = HOW_SHOT[k] ? shot(HOW_SHOT[k], title) : '';
    return `<section class="topic${sh ? ' two' : ''}" id="${k}"><h2>${esc(title)}</h2>${sh}${HOW_STRIP[k] ? strip(HOW_STRIP[k]) : ''}${hmd(text)}</section>`;
  }).join('\n');
  return `<article><h2>${lg === 'ja' ? '遊び方（ゲームの中の説明と同じ）' : 'How to play (same as the in-game help)'}</h2>\n${toc}\n${secs}\n<p class="note">${lg === 'ja' ? `資源と製品は<a href="/guide/items.html">資源と製品の一覧</a>、機械は<a href="/guide/machines.html">機械の一覧</a>で、絵つきで見られます。` : `See <a href="/en/guide/items.html">Resources & products</a> and <a href="/en/guide/machines.html">Machines</a> for illustrated lists.`}</p></article>`;
}

function itemsPage(lg) {
  const madeBy = k => recipes.filter(r => r.out === k).map(r => `${insText(lg, r.ins)} → ${mname(lg, r.m)}${r.outN > 1 ? ` (×${r.outN})` : ''}`);
  const usedIn = k => recipes.filter(r => r.ins[k]).map(r => `${iname(lg, r.out)}（${mname(lg, r.m)}）`);
  const where = (T[lg].iWhere || {});
  const head = lg === 'ja' ? ['名前', '売値', '作り方・出る場所', '使い道'] : ['Name', 'Price', 'How to get', 'Used for'];
  const how = k => (RAW.includes(k) || rareSet.has(k)) ? [where[k] || (depthOf(lg, k) + (rareSet.has(k) ? (lg === 'ja' ? '（まれに掘り当てる）' : ' (rare find)') : '')), ...madeBy(k).map(x => (lg === 'ja' ? '機械でも：' : 'Also: ') + x)].filter(Boolean).join(' / ') : madeBy(k).join(' / ');
  const row = k => `<tr><td><span class="nm">${ico('i_' + k)}${esc(iname(lg, k))}</span></td><td class="n" data-l="${head[1]}">${ITEMS[k].v}</td><td data-l="${head[2]}">${esc(how(k))}${(T[lg].iNote || {})[k] ? `<br><small>${esc(T[lg].iNote[k])}</small>` : ''}</td><td data-l="${head[3]}">${esc([...new Set(usedIn(k))].join(lg === 'ja' ? '、' : ', ')) || '―'}</td></tr>`;
  const table = (keys, cap) => `<h2>${esc(cap)}</h2><table class="cardt"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${keys.map(row).join('')}</tbody></table>`;
  const products = Object.keys(ITEMS).filter(k => k !== 'bag' && !RAW.includes(k) && !rareSet.has(k)).sort((a, b) => ITEMS[a].v - ITEMS[b].v);
  const rare = RARE.map(r => r[0]).filter(k => ITEMS[k]);
  const body = `<article>
<h1>${lg === 'ja' ? 'ほりほり工場 資源と製品の一覧（作り方・売値・使い道）' : 'Dig Factory Tycoon: all resources & products (recipes, prices, uses)'}</h1>
<p>${lg === 'ja' ? `掘って出る資源と、機械で作れる製品の一覧です。売値は、売値アップなどをしていない時の1個の値段です。` : `Every resource you can dig and every product you can make. Prices are the base price for one item, before any price upgrades.`}</p>
${table(RAW.filter(k => ITEMS[k]), lg === 'ja' ? '掘って出る資源' : 'Raw resources')}
${table(products, lg === 'ja' ? '機械で作る製品（安い順）' : 'Products (cheapest first)')}
${table(rare, lg === 'ja' ? '珍しい物（深い所でまれに掘り当てる）' : 'Rare finds (dug up rarely in deep layers)')}
</article>`;
  return body;
}

function machinesPage(lg) {
  const head = lg === 'ja' ? ['機械', '値段', '1回の時間', '作れる物'] : ['Machine', 'Cost', 'Time', 'Recipes'];
  const rows = Object.entries(MACHINES).map(([m, d]) => {
    const rec = d.post ? (T[lg].postRule || '') : d.shower ? (T[lg].showerRule || '') : d.valve ? (T[lg].valveRule || '') : d.hop ? (T[lg].hopRule || '') : d.box ? (T[lg].boxRule || '') : d.bag ? (T[lg].bagRule || '') : d.src ? (T[lg].aditRule || '') : (d.recipes || []).map(r => `${insText(lg, r.ins ? r.ins : { [r.in]: r.n })} → ${iname(lg, r.out)}${r.outN > 1 ? ` ×${r.outN}` : ''}`).join(lg === 'ja' ? '　/　' : '  /  ');
    return `<tr><td><span class="nm">${ico('m_' + m)}${esc(mname(lg, m))}</span></td><td class="n" data-l="${head[1]}">${d.cost}</td><td class="n" data-l="${head[2]}">${d.time}${lg === 'ja' ? '秒' : 's'}</td><td data-l="${head[3]}">${esc(rec)}</td></tr>`;
  }).join('');
  const facs = FAC_IDS.map(f => `<li>${ico('t_' + f)}<b>${esc((T[lg].fac || {})[f] || f)}</b>：${esc((T[lg].facDesc || {})[f] || '')}</li>`).join('');
  return `<article>
<h1>${lg === 'ja' ? 'ほりほり工場 機械の一覧（レシピ・値段）' : 'Dig Factory Tycoon: all machines (recipes & costs)'}</h1>
<p>${lg === 'ja' ? '機械は、前以外の方向から材料を入れると、前に製品を出します。人がいると速く動きます。' : 'Feed a machine from any side except its front; the product comes out of the front. Machines run much faster with a worker.'}</p>
<table class="cardt"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
<h2>${lg === 'ja' ? '地上の施設' : 'Surface facilities'}</h2>
<ul>${facs}</ul>
</article>`;
}

const FAQ = {
  ja: [
    ['ほりほり工場は無料ですか？', 'はい、無料です。お金はかかりません。アプリのインストールもいりません。ブラウザ（Safari・Chrome・Edge など）で、ページを開くだけで遊べます。'],
    ['スマホでも遊べますか？', 'はい。iPhone・Android・パソコンで遊べます。ホーム画面に追加すると、アプリのように全画面で遊べます。'],
    ['セーブはどうなりますか？', '遊んだ記録は、ブラウザに自動で保存されます。機種を変える時は、設定の「書き出す」でファイルにして、新しい機種で「読み込む」と続きから遊べます。'],
    ['放置しても進みますか？', 'はい。留守の間も工場は動きます。はじめは1時間ぶん、研究「放置時間延長」で1段ごとに2時間ずつのびて、最大1日ぶん進みます。'],
    ['子どもでも遊べますか？', 'はい。「ひらがな」モードがあり、10歳くらいの子どもでも読める言葉で遊べます。はじめての人には、社長が操作を案内します。'],
    ['どんな言葉に対応していますか？', 'ひらがな・漢字（日本語）・English の3つです。タイトル画面で選べます。'],
    ['どんなジャンルのゲームですか？', '縦に掘り進む採掘ゲームと、工場づくり・経営シミュレーションを合わせたゲームです。放置ゲームのように、少しずつ大きくなる工場を眺めて楽しめます。'],
    ['作ったのは誰ですか？', 'キノメノ（Kinomeno）です。ほかのゲームや道具は kinomeno.com にあります。制作の様子は「制作日誌」で読めます。'],
  ],
  en: [
    ['Is Dig Factory Tycoon free?', 'Yes. It is free to play and needs no install. Just open the page in a browser such as Safari, Chrome or Edge.'],
    ['Can I play on my phone?', 'Yes. It works on iPhone, Android and PC. Add it to your home screen to play full screen like an app.'],
    ['How does saving work?', 'Your progress is saved automatically in your browser. To move to a new device, use Export in Settings and Import the file on the new device.'],
    ['Does it progress while I am away?', 'Yes. The factory keeps running while you are away: 1 hour at first, plus 2 hours for each level of the Longer idle research, up to a full day.'],
    ['Is it OK for kids?', 'Yes. There is a simple Japanese hiragana mode, and the boss walks new players through the controls.'],
    ['Which languages are supported?', 'English, Japanese (kanji) and Japanese hiragana. Choose on the title screen.'],
    ['What kind of game is it?', 'A vertical mining game combined with factory building and management simulation, with relaxing idle-game growth.'],
    ['Who made it?', 'Kinomeno. More games and tools are at kinomeno.com.'],
  ],
};
function faqPage(lg) {
  const qa = FAQ[lg].map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join('\n');
  return `<article><h1>${lg === 'ja' ? 'ほりほり工場 よくある質問' : 'Dig Factory Tycoon FAQ'}</h1>\n${qa}</article>`;
}
const FAQ_LD = lg => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ[lg].map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

// ---- 更新情報（tools/updates.json：版ごとに1行。新しい物を上に） ----
const UPD_RAW = JSON.parse(fs.readFileSync(path.join(__dirname, 'updates.json'), 'utf8'));
/* v2.92：項目の少ない版（日本語で60字まで）が続く所は「v2.89〜v2.92」の1つにまとめる（キノメノ「項目の少ない版はver〇〇〜ver〇〇とまとめて」） */
const UPD_SMALL = u => u.ja.length <= 60 && !String(u.v).includes('〜');   // もともと幅のある版（v2.00〜2.16 など）はまとめない
const UPD = [];
for (const u of UPD_RAW) {
  const last = UPD[UPD.length - 1];
  if (UPD_SMALL(u) && last && (last.group ? true : UPD_SMALL(last))) { if (!last.group) UPD[UPD.length - 1] = { group: [last] }; UPD[UPD.length - 1].group.push(u); }
  else UPD.push(u);
}
const UPD_PER = 10, UPD_PAGES = Math.ceil(UPD.length / UPD_PER);   /* v2.54：10件ずつのページに分ける（新しい物が1ページ目） */
const updFile = p => (p === 1 ? 'updates' : 'updates-' + p);
let DIARY = []; try { DIARY = JSON.parse(fs.readFileSync(path.join(app, 'diary', 'list.json'), 'utf8')); } catch (e) { }
const diaryShown = new Set();   // 日誌は、その日のいちばん新しい版にだけ付ける
function updatesPage(lg, p) {
  if (p === 1) diaryShown.clear();
  const rows = UPD.slice((p - 1) * UPD_PER, p * UPD_PER).map(u => {
    if (u.group) {   // まとめた版：見出しは「新しい版〜古い版」ではなく「古い版〜新しい版」、中身は版ごとの1行
      const g = u.group, lo = g[g.length - 1], hi = g[0], dd = lo.d === hi.d ? hi.d : `${lo.d}〜${hi.d}`;
      const ds = DIARY.filter(d => g.some(x => x.d === d.date) && !diaryShown.has(d.file)); ds.forEach(d => diaryShown.add(d.file));
      const dl = ds.length ? `<p class="sub">${lg === 'ja' ? '制作日誌' : 'Dev diary (Japanese)'}：${ds.map(d => `<a href="/diary/${esc(d.file.replace(/^d|\.md$/g, ''))}/">${esc(d.title)}</a>`).join(' ／ ')}</p>` : '';
      return `<h2>v${esc(lo.v)}〜v${esc(hi.v)} <span class="sub">${esc(dd)}</span></h2><ul>${g.map(x => `<li><b>v${esc(x.v)}</b>　${esc(x[lg])}</li>`).join('')}</ul>${dl}`;
    }   /* v2.58：3つ以上の変更は、最初の1つ＋畳んだ箇条書き。同じ日の制作日誌へのリンク（キノメノ43） */
    const parts = lg === 'ja' ? (u.ja.match(/[^。]+。?/g) || [u.ja]).map(x => x.trim()).filter(Boolean) : (u.en.match(/.+?(?:\.(?=\s+[A-Z("']|\s*$)|$)/g) || [u.en]).map(x => x.trim()).filter(Boolean);
    const body = parts.length >= 3 ? `<p>${esc(parts[0])}</p><details><summary>${lg === 'ja' ? `この版の変更をすべて見る（${parts.length}件）` : `All changes in this version (${parts.length})`}</summary><ul>${parts.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : `<p>${esc(u[lg])}</p>`;
    const ds = DIARY.filter(d => d.date === u.d && !diaryShown.has(d.file)); ds.forEach(d => diaryShown.add(d.file));
    const dl = ds.length ? `<p class="sub">${lg === 'ja' ? '制作日誌' : 'Dev diary (Japanese)'}：${ds.map(d => `<a href="/diary/${esc(d.file.replace(/^d|\.md$/g, ''))}/">${esc(d.title)}</a>`).join(' ／ ')}</p>` : '';
    return `<h2>v${esc(u.v)} <span class="sub">${esc(u.d)}</span></h2>${body}${dl}`;
  }).join(String.fromCharCode(10));
  const lead = lg === 'ja' ? 'ほりほり工場のバージョンごとの変更です。新しい物が上です。' : 'Changes in each version of Dig Factory Tycoon, newest first.';
  const base = lg === 'ja' ? '/guide/' : '/en/guide/', link = (q, label) => `<a href="${base}${updFile(q)}.html">${esc(label)}</a>`;
  const nums = [...Array(UPD_PAGES).keys()].map(k => k + 1 === p ? `<b>${k + 1}</b>` : link(k + 1, String(k + 1))).join(' ');
  const pager = UPD_PAGES > 1 ? `<p class="sub">${p > 1 ? link(p - 1, lg === 'ja' ? '← 新しい更新' : '← Newer') + '　' : ''}${nums}${p < UPD_PAGES ? '　' + link(p + 1, lg === 'ja' ? '前の更新 →' : 'Older →') : ''}</p>` : '';
  return `<article><h1>${lg === 'ja' ? 'ほりほり工場 更新情報' : 'Dig Factory Tycoon updates'}${p > 1 ? `（${p}）` : ''}</h1><p>${esc(lead)}</p>${pager}${rows}${pager}<p class="sub">${lg === 'ja' ? '制作の様子は「制作日誌」でも読めます。' : 'The making-of is in the dev diary (Japanese).'}</p></article>`;
}

// ---- 書き出す ----
const out = [];
for (const lg of ['ja', 'en']) {
  const dir = path.join(app, lg === 'ja' ? 'guide' : 'en/guide'); fs.mkdirSync(dir, { recursive: true });
  const w = (f, html) => { fs.writeFileSync(path.join(dir, f + '.html'), html.replace(/\r?\n/g, '\n')); out.push((lg === 'ja' ? '/guide/' : '/en/guide/') + (f === 'index' ? '' : f + '.html')); };
  const g = L[lg].game;
  w('index', page(lg, 'index', lg === 'ja' ? 'ほりほり工場 ガイド｜無料ブラウザの採掘・工場経営ゲーム' : 'Dig Factory Tycoon guide | Free browser mining & factory game',
    lg === 'ja' ? 'ほりほり工場の遊び方ガイド。ドリルで掘って、コンベアで運んで、機械で加工して売る、無料のブラウザ採掘・工場経営ゲーム。スマホ・PC対応、ひらがなモードあり。' : 'How to play Dig Factory Tycoon, a free browser game where you dig with drills, carry resources on conveyors, process them in machines and sell them. Works on phone and PC.',
    INTRO[lg]() + howto(lg), GAME_LD(lg)));
  w('items', page(lg, 'items', lg === 'ja' ? `${g} 資源と製品の一覧｜作り方・売値・使い道` : `${g}: resources & products list | recipes, prices, uses`,
    lg === 'ja' ? `ほりほり工場の資源と製品、全部の一覧。鉄・金・ダイヤから、鉄の延べ棒・宝石・ラジコン・家まで、作り方と売値と使い道。` : 'Every resource and product in Dig Factory Tycoon, from iron, gold and diamonds to iron bars, gems, RC cars and houses, with recipes, prices and uses.',
    itemsPage(lg), null));
  w('machines', page(lg, 'machines', lg === 'ja' ? `${g} 機械の一覧｜レシピ・値段` : `${g}: machines list | recipes & costs`,
    lg === 'ja' ? 'ほりほり工場の機械の一覧。レンガ焼成機・溶鉱炉・研磨機・組立機など、作れる物と値段。地上の施設（温泉・博物館など）も。' : 'All machines in Dig Factory Tycoon (kiln, smelter, polisher, assembler and more) with what they make and their cost, plus surface facilities.',
    machinesPage(lg), null));
  w('faq', page(lg, 'faq', lg === 'ja' ? `${g} よくある質問｜無料？スマホ？セーブは？` : `${g} FAQ | free? mobile? saving?`,
    lg === 'ja' ? 'ほりほり工場のよくある質問。無料で遊べる？スマホは？セーブや放置は？子どもでも遊べる？' : 'Frequently asked questions about Dig Factory Tycoon: is it free, does it work on mobile, how saving and idle progress work.',
    faqPage(lg), FAQ_LD(lg)));
  for (let p = UPD_PAGES + 1; fs.existsSync(path.join(dir, updFile(p) + ".html")); p++) fs.unlinkSync(path.join(dir, updFile(p) + ".html"));   /* v2.92：まとめて頁が減った時、余った古い頁を消す */
  for (let p = 1; p <= UPD_PAGES; p++) w(updFile(p), page(lg, updFile(p), (lg === 'ja' ? `${g} 更新情報｜バージョンごとの変更` : `${g} updates | changes by version`) + (p > 1 ? ` (${p})` : ''),
    lg === 'ja' ? `ほりほり工場の更新情報。最新は v${UPD[0].v}（${UPD[0].d}）。最初の遊べる版 v0.01 から、バージョンごとの主な変更。` : `Dig Factory Tycoon update history. Latest: v${UPD[0].v} (${UPD[0].d}). Main changes in each version since the first playable v0.01.`,
    updatesPage(lg, p), null));
}
// sitemap.xml（日誌は1本ずつ）
let diaries = []; try { diaries = JSON.parse(fs.readFileSync(path.join(app, 'diary', 'list.json'), 'utf8')); } catch (e) { }
const today = new Date().toISOString().slice(0, 10);
const urls = ['/', ...out, '/diary/', ...diaries.map((d, i) => `/diary/${i + 1}/`), '/privacy/', '/press/', '/en/press/'];   // 2026-12-11：紹介用の資料（tools/make_press.py）   // 日誌は1本ずつのページも
const sm = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(app, 'sitemap.xml'), sm);
console.log('pages:', out.length, 'products:', nProducts, 'machines:', nMach, 'diaries:', diaries.length);
require('./make_unlocks.js');   // v2.54：解放項目.txt も一緒に作り直す
