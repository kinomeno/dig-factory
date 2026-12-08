# 開発用の資料を作る：現在の仕様.txt・説明文一覧.txt・加工チェーン.png（採掘ゲーム フォルダに書き出す）
# 2026-12-09：数字を手で写すのをやめ、動いているゲームの __game.specDump() から取る（v1.66 のまま古くなっていたため）
# 使い方：ゲームの試験用サーバー（http://127.0.0.1:8040）を動かしたまま、app フォルダで  py -3 tools/make_docs.py
#   見えない Chrome でゲームを開いてデータを取り出す（一時ファイル app/_spec.html を作って、終わったら消す）
import os, re, json, html, subprocess, tempfile, shutil
from PIL import Image, ImageDraw, ImageFont

here = os.path.dirname(os.path.abspath(__file__)); app = os.path.normpath(os.path.join(here, '..')); dst = os.path.normpath(os.path.join(app, '..'))
CHROME = next((p for p in [r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'] if os.path.exists(p)), None)

def fetch_spec():
    page = os.path.join(app, '_spec.html')
    open(page, 'w', encoding='utf-8').write('''<!doctype html><meta charset="utf-8"><iframe id="f" src="index.html?dev" style="width:400px;height:800px"></iframe><pre id="out">wait</pre>
<script>const iv=setInterval(()=>{try{const g=document.getElementById('f').contentWindow.__game;if(g&&g.specDump){document.getElementById('out').textContent='SPEC>>'+JSON.stringify(g.specDump())+'<<SPEC';clearInterval(iv);}}catch(e){}},200);</script>''')
    prof = tempfile.mkdtemp()
    try:
        out = subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--user-data-dir=' + prof, '--virtual-time-budget=15000', '--dump-dom', 'http://127.0.0.1:8040/_spec.html'], capture_output=True, timeout=90).stdout.decode('utf-8', 'replace')
    finally:
        os.remove(page); shutil.rmtree(prof, ignore_errors=True)
    m = re.search(r'SPEC&gt;&gt;(.*?)&lt;&lt;SPEC', out, re.S)
    if not m: raise SystemExit('ゲームからデータを取れませんでした（http://127.0.0.1:8040 のサーバーは動いていますか？）')
    return json.loads(html.unescape(m.group(1)))

D0 = fetch_spec()
mv = re.search(r'main\.js\?v=([\d.]+)', open(os.path.join(app, 'index.html'), encoding='utf-8').read())
VER = 'v' + (mv.group(1) if mv else '?')
NAME = {it['k']: it['name'] for it in D0['items']}; VAL = {it['k']: it['v'] for it in D0['items']}
RAW = [it['k'] for it in D0['items'] if it['raw']] + ['clay', 'copper', 'coal', 'quartz', 'silver']
RARE = [k for k, _ in D0['rare']]
LBL = {}
for r in D0['research']: LBL[r['id']] = r['name']
for m in D0['machines']: LBL['m:' + m['m']] = m['name']
for f in D0['fac']: LBL['f:' + f['f']] = f['name']
for t in D0['tools']: LBL['t:' + t['t']] = t['name']
kind = lambda i: '機械' if i.startswith('m:') else '設置物' if i.startswith('t:') else '施設' if i.startswith('f:') else '研究'

# ---- 現在の仕様.txt ----
L = [f'■ ほりほり工場　現在の仕様（{VER}）', '（tools/make_docs.py で作成。数字は動いているゲームの __game.specDump() から取ったもの。作り直す時は、もう一度このツールを動かす）', '',
     '━━ 会社レベルと解放（表示のレベル。新しい案内で始めたゲームは0から） ━━',
     '会社レベルを上げる値段：' + ' → '.join(f'Lv{i}→{i + 1}：{c:,}' for i, c in enumerate(D0['offCost'])) + '（その先も、前の段より高くなる）']
by = {}
for i, lv in D0['co'].items():
    if i.startswith('sk:') and i[3:] in D0['cosk']: continue
    if i in ('sk:slot2', 'sk:conne', 'sk:digLv', 'sk:truck2', 'sk:beltMax', 'sk:dragPlus'): continue   # 使わなくなった研究
    by.setdefault(lv, []).append(f'{LBL.get(i, i)}［{kind(i)}］')
for k, v in D0['cosk'].items():
    for j, lv in enumerate(v): by.setdefault(lv, []).append(f'{LBL.get("sk:" + k, k)}（{j + 1}段目）［研究］')
for lv in sorted(by): L.append(f'会社レベル{lv}：' + '・'.join(by[lv]))
L += ['（エンディングまわり：事務所倉庫 → 最高の社員旅行 → 建造 → 出発。エンディングを見ると「サウンドテスト」）', '',
      '━━ 深さ ━━', '岩盤の段（地表から何マス下）：' + '・'.join(f'岩盤{i}＝{d}段' for i, d in enumerate(D0['br'])),
      '珍しい物が出始める段：' + '・'.join(f'{NAME.get(k, k)} {d}段' for k, d in D0['rare']), '',
      '━━ 資源・製品（売値の基本） ━━',
      '原料：' + '・'.join(f'{NAME[k]} {VAL[k]:,}' for k in RAW if k in NAME),
      '製品：' + '・'.join(f'{it["name"]} {it["v"]:,}' for it in D0['items'] if it['k'] not in RAW and it['k'] not in RARE and it['v']),
      '珍品：' + '・'.join(f'{NAME[k]} {VAL[k]:,}' for k in RARE if k in NAME), '（袋詰めは中身の5倍×1.2、木箱は袋5つ×1.15）', '',
      '━━ 機械と作り方（値段・1回の秒数） ━━']
for m in D0['machines']: L.append(f'{m["name"]}（{m["cost"]:,}・{m["time"]}秒）：' + m['recipe'].replace('\n', ' / '))
L += ['', '━━ 地上の施設（置く値段） ━━']
for f in D0['fac']: L.append(f'{f["name"]}（{D0["cost"].get(f["f"], 0):,}）：{f["desc"]}')
L += ['', '━━ 設置物・飾り（置く値段） ━━']
for t in D0['tools']: L.append(f'{t["name"]}（{D0["cost"].get(t["t"], 0):,}）：' + t['desc'].replace('\n', ' '))
L += ['', '━━ 研究（説明） ━━']
for r in D0['research']:
    if r['id'].startswith('sk:') and r['id'] not in ('sk:digLv', 'sk:truck2', 'sk:beltMax', 'sk:dragPlus', 'sk:slot2', 'sk:conne'):
        L.append(f'{r["name"]}（{r["id"]}）：' + r['desc'].replace('\n', ' '))
L += ['（使わなくなった研究：掘削レベル・トラック増車・コンベア最高速アップ・ドラッグ設置の強化・セーブスロット増設・コネ採用）']
open(os.path.join(dst, '現在の仕様.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(L) + '\n')

# ---- 説明文一覧.txt（書き直し用） ----
D = [f'■ ひとこと説明文の一覧（書き直し用・{VER}）', '書き方：「新：」の後ろに新しい文を書いてください。空のままなら今のまま。', '機械の説明は作り方（材料→製品）を自動で出しています。', '']
D.append('━━ 設置物・飾り ━━')
for t in D0['tools']: D += [f'【{t["name"]}】（t:{t["t"]}）', '今：' + t['desc'].replace('\n', ' '), '新：', '']
D.append('━━ 地上の施設 ━━')
for f in D0['fac']: D += [f'【{f["name"]}】（f:{f["f"]}）', f'今：{f["desc"]}', '新：', '']
D.append('━━ 研究 ━━')
for r in D0['research']:
    if r['id'].startswith('sk:') or r['id'] == 'batch': D += [f'【{r["name"]}】（{r["id"]}）', '今：' + r['desc'].replace('\n', ' '), '新：', '']
open(os.path.join(dst, '説明文一覧.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(D) + '\n')

# ---- 加工チェーン.png（原料 → 製品の段で並べる） ----
edges = []
for m in D0['machines']:
    for line in re.split(r'\n|・(?=[^×]*×)', m['recipe']):
        if '→' not in line: continue
        a, o = line.split('→', 1); ins = [re.sub(r'×\d+$', '', x.strip()) for x in a.split('＋')]
        inv = {v: k for k, v in NAME.items()}; o = o.strip()
        for x in ins:
            if x in inv and o in inv: edges.append((inv[x], inv[o], m['name']))
RAWS = set(RAW)
lvl = {k: 0 for k in RAWS}
for _ in range(12):
    for a, o, n in edges:
        if a in lvl and o not in RAWS: lvl[o] = max(lvl.get(o, 0), lvl[a] + 1)
cols = {}
for k, v in lvl.items(): cols.setdefault(v, []).append(k)
order = [it['k'] for it in D0['items']]
for v in cols: cols[v].sort(key=lambda k: order.index(k) if k in order else 999)
font = ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc', 15); fs = ImageFont.truetype('C:/Windows/Fonts/meiryo.ttc', 11); fb = ImageFont.truetype('C:/Windows/Fonts/meiryob.ttc', 22)
CW, RH, BW, BH, TOP = 260, 44, 180, 30, 80
H = TOP + max(len(v) for v in cols.values()) * RH + 100; W = 60 + (max(cols) + 1) * CW
img = Image.new('RGB', (W, H), (250, 249, 245)); d = ImageDraw.Draw(img)
d.text((30, 20), f'ほりほり工場　加工チェーン（{VER}・左が原料、右へ行くほど加工）', font=fb, fill=(40, 40, 50))
pos = {k: (40 + v * CW, TOP + i * RH) for v, ks in cols.items() for i, k in enumerate(ks)}
pal = [(208, 74, 58), (63, 124, 196), (90, 160, 90), (200, 140, 40), (140, 90, 180), (60, 150, 160), (180, 90, 120), (120, 120, 60), (90, 90, 90)]
MN = []
for a, o, n in edges:
    if n not in MN: MN.append(n)
MC = {n: pal[i % len(pal)] for i, n in enumerate(MN)}; LANE = {n: i for i, n in enumerate(MN)}
for a, o, n in edges:
    if a not in pos or o not in pos: continue
    x1, y1 = pos[a][0] + BW, pos[a][1] + BH // 2; x2, y2 = pos[o][0], pos[o][1] + BH // 2; mx = x1 + 8 + LANE[n] * 4
    d.line([(x1, y1), (mx, y1), (mx, y2), (x2, y2)], fill=MC[n], width=2)
for k, (x, y) in pos.items():
    d.rounded_rectangle([x, y, x + BW, y + BH], radius=6, fill=(255, 244, 214) if k in RAWS else (255, 255, 255), outline=(120, 120, 130))
    d.text((x + 8, y + 5), NAME.get(k, k), font=font, fill=(30, 30, 40)); d.text((x + BW - 6, y + 9), f'{VAL.get(k, 0):,}', font=fs, fill=(130, 130, 140), anchor='ra')
ly, lx = H - 80, 30
d.text((30, ly - 20), '線の色＝その製品を作る機械', font=fs, fill=(90, 90, 100))
for n, col in MC.items():
    w = 26 + int(d.textlength(n, font=fs)) + 16
    if lx + w > W - 20: lx = 30; ly += 22
    d.line([(lx, ly + 8), (lx + 22, ly + 8)], fill=col, width=3); d.text((lx + 26, ly), n, font=fs, fill=(60, 60, 70)); lx += w
img.save(os.path.join(dst, '加工チェーン.png'))
print('ok', VER, len(D0['machines']), 'machines', len(D0['research']), 'research', W, H)
