# 紹介用の資料（プレスキット）のページを作る（2026-12-11）
# 使い方（app フォルダで）： py -3 tools/make_press.py
#  → press/index.html（日本語）・en/press/index.html（英語）・press/files/（画像・ロゴ・セーブカード・まとめた zip・小さい見本）
# 元の画像：作業フォルダの 宣伝/サイト登録/gamefoliage/画像/（GameFoliage に送った物）と 宣伝/画像/紹介用セーブカード/
# 画像を撮り直したら、元の画像を差し替えてから、もう一度これを実行する
import os, re, shutil, zipfile, html
from PIL import Image

APP = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
WORK = os.path.normpath(os.path.join(APP, '..'))
SRC = os.path.join(WORK, '宣伝', 'サイト登録', 'gamefoliage', '画像')
CARD = os.path.join(WORK, '宣伝', '画像', '紹介用セーブカード', 'ほりほり工場_出発直前_セーブカード.png')
OUT = os.path.join(APP, 'press', 'files')
SITE = 'https://horihori.kinomeno.com'
VERSION = re.search(r"const VERSION = '([^']+)'", open(os.path.join(APP, 'main.js'), encoding='utf-8').read()).group(1)
X_URL = 'https://x.com/kinome_no'
NOTE_URL = 'https://note.com/kinomeno'
MAIL = 'press@kinomeno.com'   # 2026-12-11：載せる用の住所（迷惑メールが増えたら、この住所だけ作り直す。実況者に送る horihori@ とは別）
# 紹介動画（YouTube・30秒）：(言葉, URL, 見本のコマ, 日本語の名前, 英語の名前)。見本は自分の所に置く（YouTube の埋め込みは使わない＝ページを開いただけで外へ読みに行かない）
VIDEOS = [
    ('ja', 'https://youtu.be/up6YNirVX7s', os.path.join(WORK, '宣伝', '動画', '紹介動画_2026-12-11', '見本_13秒_1920x1080.png'), '日本語版', 'Japanese version'),
    ('en', 'https://youtu.be/rZb3gkVSVxc', os.path.join(WORK, '宣伝', '動画', '紹介動画_英語_2026-12-11', '見本_13秒_1920x1080.png'), '英語版', 'English version'),
]

# （元の名前の頭, 置く名前, 日本語の説明, 英語の説明）
SHOTS = [
    ('01_', 'title.png', 'タイトル画面', 'Title screen'),
    ('02_', 'surface.png', '地上と工場', 'The surface and the factory'),
    ('03_', 'workers.png', '作業員のアップ', 'Workers up close'),
    ('04_', 'underground.png', '地下の工場', 'The underground factory'),
    ('05_', 'office.png', '事務所', 'The office'),
    ('06_', 'bigfactory.png', '大きくなった工場', 'A grown-up factory'),
]
LOGOS = [
    ('ロゴ_透過_紺', 'logo_navy.png', 'ロゴ（透過・紺）', 'Logo (transparent, navy)'),
    ('ロゴ_透過_白', 'logo_white.png', 'ロゴ（透過・白）', 'Logo (transparent, white)'),
    ('ロゴ_空色背景', 'logo_sky_1600x800.png', 'ロゴ（空色の背景・1600×800）', 'Logo on sky blue (1600x800)'),
    ('メイン画像', 'main_1200x630.png', 'メイン画像（1200×630）', 'Key art (1200x630)'),
    ('アイコン', 'icon_512.png', 'アイコン（512×512）', 'Icon (512x512)'),
]

def find(prefix):
    for f in os.listdir(SRC):
        if f.startswith(prefix) and f.endswith('.png'):
            return os.path.join(SRC, f)
    raise SystemExit('見つからない：' + prefix)

if os.path.isdir(OUT):
    shutil.rmtree(OUT)
os.makedirs(os.path.join(OUT, 'thumb'))
items = []
for pre, name, ja, en in SHOTS + LOGOS:
    src = find(pre)
    shutil.copy2(src, os.path.join(OUT, name))
    im = Image.open(src)
    items.append((name, ja, en, im.size))
    if (pre, name, ja, en) in SHOTS:   # 画面写真は、ページに出す小さい見本（JPEG）も作る
        t = im.convert('RGB'); t.thumbnail((640, 640)); t.save(os.path.join(OUT, 'thumb', name.replace('.png', '.jpg')), quality=82)
shutil.copy2(CARD, os.path.join(OUT, 'savecard_before_ending.png'))
cim = Image.open(CARD); card_size = cim.size
w0, h0 = cim.size; t = cim.convert('RGB').crop((0, 0, w0, min(h0, int(w0 * 0.63))))   # 見本はカードの表（上の部分）だけ。下はデータの模様
t.thumbnail((360, 360)); t.save(os.path.join(OUT, 'thumb', 'savecard_before_ending.jpg'), quality=85)
from PIL import ImageDraw
for vl, _, vsrc, _, _ in VIDEOS:   # 紹介動画の見本：動画の1コマに、まん中の再生の印（丸と三角）を重ねる
    v = Image.open(vsrc).convert('RGB').resize((1280, 720), Image.LANCZOS)
    ov = Image.new('RGBA', v.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov); cx, cy, r = 640, 360, 92
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(32, 24, 18, 175))
    d.polygon([(cx - 30, cy - 46), (cx - 30, cy + 46), (cx + 50, cy)], fill=(255, 255, 255, 240))
    v = Image.alpha_composite(v.convert('RGBA'), ov).convert('RGB').resize((640, 360), Image.LANCZOS)
    v.save(os.path.join(OUT, 'thumb', f'trailer_{vl}.jpg'), quality=84)

zp = os.path.join(OUT, 'horihori_presskit.zip')
with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
    for name, *_ in items:
        z.write(os.path.join(OUT, name), 'horihori_presskit/' + name)
    z.write(os.path.join(OUT, 'savecard_before_ending.png'), 'horihori_presskit/savecard_before_ending.png')
zip_mb = os.path.getsize(zp) / 1024 / 1024

# ガイドと同じ見た目（guide/faq.html の <style> をそのまま使う）
css = re.search(r'<style>(.*?)</style>', open(os.path.join(APP, 'guide', 'faq.html'), encoding='utf-8').read(), re.S).group(1)
css += '''
/* 紹介用の資料 */
.gal { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; margin: 8px 0 14px; }
.gal a { display: block; text-decoration: none; color: var(--sub); font-size: 12.5px; line-height: 1.5; }
.gal img { display: block; width: 100%; border: 1px solid var(--line); }
.logo-row { display: flex; flex-wrap: wrap; gap: 8px 16px; }
.copy { background: var(--bg); border: 1px solid var(--line); border-radius: 6px; padding: 10px 12px; margin: 6px 0 12px; font-size: 14px; white-space: pre-wrap; }
.dl { display: inline-block; margin: 4px 0 12px; padding: 8px 14px; border: 1px solid var(--accent); color: var(--accent); border-radius: 6px; text-decoration: none; font-weight: 700; }
.card { display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start; }
.card img { width: 180px; image-rendering: auto; border: 1px solid var(--line); }
.card ol { flex: 1; min-width: 240px; margin: 0; padding-left: 1.4em; }
.spoil > summary { cursor: pointer; color: var(--accent); font-weight: 700; padding: 6px 0; }
.spoil[open] > summary { margin-bottom: 6px; }
table.facts th { width: 8.5em; white-space: nowrap; }
'''
E = html.escape

T = {
 'ja': dict(
   lang='ja', path='/press/', other='/en/press/', otherName='English', game='ほりほり工場',
   title='ほりほり工場 紹介用の資料（プレスキット）｜画像・ロゴ・実況と配信について',
   desc='ほりほり工場を記事・動画・実況で紹介してくださる方へ。紹介文、画面写真、ロゴ、エンディング直前のセーブカード、実況と配信の決まり。',
   play='▶ 今すぐ遊ぶ（無料・ブラウザで）', guide='ガイド', h1='紹介用の資料（プレスキット）',
   lead='記事・動画・実況などで、ほりほり工場を紹介してくださる方のためのページです。画像も文も、紹介のためなら自由に使ってください（縮小・切り抜きもどうぞ）。',
   hShort='ひとことで', short='ドリルで掘って、運んで、加工して、売る。縦に掘り進む、無料のブラウザ工場ゲーム。',
   hMid='紹介文', mid='スコップ1本で穴を掘るところから始まり、ドリル・コンベア・加工の機械を並べて、地下へ地下へと工場を広げていく経営シミュレーションです。土はレンガに、鉄は鋼に、やがて家まで作れるようになります。作業員は一人ひとりプロフィールを持ち、自分で持ち場へ歩いて行き、疲れたら自販機でひと休み。会社を大きくしていくと、最後には事務所がロケットになって、社員旅行に出かけます。インストール不要・無料で、スマホでもパソコンでも遊べます。',
   hFacts='基本情報',
   facts=[('名前', 'ほりほり工場'), ('英語の名前', 'Dig Factory Tycoon'), ('遊ぶ所', f'<a href="{SITE}/">{SITE}/</a>'),
          ('ジャンル', '採掘・工場づくりの経営シミュレーション（縦に掘り進む・放置の要素あり）'),
          ('遊べる機器', 'スマホ・タブレット・パソコンのブラウザ（インストール不要）'), ('値段', '無料（いまは広告なし）'),
          ('言葉', '日本語（漢字／ひらがなだけ）・英語'), ('作者', 'キノメノ（個人制作）'), ('曲', '志村ユリカ'),
          ('公開', '2026年11月30日（今も更新中）'), ('いまの版', f'v{VERSION}'),
          ('作り方', 'プログラム・効果音・ドット絵・文は、AI（Claude）と一緒に作っています。<a href="/diary/">制作日誌</a>は AI が書いています。')],
   hFeat='主な特徴',
   feat=['スコップで土を掘るところから、ドリル・コンベア・加工の機械（23種類）を並べて工場を広げる',
         '作れる物は62種類以上。土→レンガ、鉄→鋼→鉄筋……最後は家まで',
         '作業員は一人ひとりプロフィール付き。自分で持ち場へ行き、疲れたら休む。一人を選んで、ついていって眺められる',
         '地上には犬が住んでいて、ときどき地面から物を掘り当てる',
         '会社を大きくすると、事務所がロケットになって社員旅行に出かけるエンディング',
         'オリジナル曲（志村ユリカ）と、機械ごとの作業の音',
         '閉じている間も少しだけ工場が進む。セーブは自動で、画像の「セーブカード」にして別の機器へ移せる',
         'ひらがなだけの表示があり、子どもも遊べる'],
   hVid='紹介動画（30秒）', vidNote='押すと YouTube が開きます。ネタバレはありません。曲はメインテーマ「4%」（志村ユリカ）。',
   hShots='画面写真', shotsNote='押すと原寸（1920×1080・PNG）が開きます。',
   hLogo='ロゴ・メイン画像・アイコン',
   zip=lambda mb: f'まとめてダウンロード（zip・約{mb:.1f}MB）',
   hCard='エンディング直前のセーブカード',
   spoil='ネタバレを含みます（押すと開きます）',
   cardLead='記事や動画のために、最後まで遊ぶのは大変だと思います。エンディングの直前まで進めた工場を、セーブカード（画像）にしました。<strong>エンディングの中身が分かってしまうので、ご注意ください。</strong>',
   cardSteps=['このカードの画像を保存する（押すと大きい画像が開くので、それを保存）',
              'ゲームのタイトルで、セーブスロットを空いている「2」か「3」にする（読み込むと、そのスロットのゲームは上書きされます）',
              'タイトルのいちばん下の「読み込む」で、カードの画像を選ぶ（遊んでいる途中なら、画面の上のフロッピーの印 →「読み込む」でも）',
              '事務所を押して「社員旅行」の「出発」を押す。全員がそろって「出発しますか？」と出たら「はい」で、エンディングが始まる'],
   cardInfo='中身：371年目・会社レベル20・作業員190人・機械108台',
   hPlay='実況・配信・動画・記事について',
   play_rules=['ゲームの実況・配信・動画・記事での紹介は、どなたでも自由にどうぞ。連絡はいりません。',
               '動画や配信の収益化（広告・投げ銭・メンバーシップなど）も、かまいません。',
               'ゲームの曲（作曲：志村ユリカ）も、そのまま流してかまいません。',
               '効果音は、すべてプログラムで作った音です。',
               '概要欄などに、ゲームの名前とアドレス（https://horihori.kinomeno.com/）を書いていただけるとうれしいです（なくてもかまいません）。',
               'エンディングを見せるかどうかは、お任せします。',
               'ゲームのファイルを別の場所に上げ直して配ったり、ご自分の作品として出したりはしないでください。'],
   playTail='動画や記事を作ったら、X で #ほりほり工場 を付けて教えてもらえると、見に行きます。',
   hCredit='クレジット', credit=[('作者', 'キノメノ'), ('曲', '志村ユリカ'), ('制作の手伝い', 'Claude（AI）：プログラム・効果音・ドット絵・文')],
   hContact='連絡先', contact=f'メール：<a href="mailto:{MAIL}">{MAIL}</a>／ X：<a href="{X_URL}">@kinome_no</a>（DM でどうぞ）／ note：<a href="{NOTE_URL}">キノメノ</a>',
   foot='キノメノ（Kinomeno）が作っています。', more='ほかのゲーム（kinomeno.com）', diary='制作日誌', privacy='プライバシーポリシー'),
 'en': dict(
   lang='en', path='/en/press/', other='/press/', otherName='日本語', game='Dig Factory Tycoon',
   title='Dig Factory Tycoon press kit | screenshots, logos, streaming & video policy',
   desc='For writers, streamers and video creators covering Dig Factory Tycoon: descriptions, screenshots, logos, a save card right before the ending, and the streaming policy.',
   play='▶ Play now (free, in your browser)', guide='Guide', h1='Press kit',
   lead='This page is for anyone writing about, streaming or making videos of Dig Factory Tycoon. Feel free to use the images and text for coverage (resizing and cropping are fine).',
   hShort='In one line', short='Dig, carry, process and sell. A free vertical factory game that runs in your browser.',
   hMid='Description', mid='You start with a shovel and a single hole. Place drills that dig straight down, run conveyors back up and fill your lines with machines. Dirt becomes bricks, iron becomes steel, and eventually you are building houses. Every worker has a little profile, walks to their own station and takes a break at the vending machine when tired. Grow the company far enough and the office turns into a rocket for the big company trip. Free, no install, on phones and PCs.',
   hFacts='Facts',
   facts=[('Name', 'Dig Factory Tycoon (Japanese: ほりほり工場)'), ('Play', f'<a href="{SITE}/">{SITE}/</a>'),
          ('Genre', 'Mining & factory management sim (vertical, with idle progress)'),
          ('Platforms', 'Browser on phones, tablets and PCs (no install)'), ('Price', 'Free (no ads at the moment)'),
          ('Languages', 'English, Japanese (kanji / hiragana only)'), ('Developer', 'Kinomeno (solo)'), ('Music', 'Yurika Shimura'),
          ('Released', 'November 30, 2026 (still being updated)'), ('Version', f'v{VERSION}'),
          ('How it is made', 'Code, sound effects, pixel art and text are made together with an AI (Claude). The <a href="/diary/">dev diary</a> (Japanese) is written by the AI.')],
   hFeat='Features',
   feat=['Start by digging with a shovel, then build out with drills, conveyors and 23 kinds of machines',
         '62+ products: dirt to bricks, iron to steel to rebar … all the way to houses',
         'Workers with their own profiles walk to their stations and rest when tired. Pick one and follow them around',
         'A dog lives on the surface and sometimes digs things up',
         'An ending: grow the company and the office becomes a rocket for the company trip',
         'Original music by Yurika Shimura and a different work sound for each machine',
         'Keeps running a little while you are away. Autosaves, and you can export your save as an image card',
         'A hiragana-only mode so kids can play too'],
   hVid='Trailer (30s)', vidNote='Opens on YouTube. No spoilers. Music: the main theme "4%" by Yurika Shimura.',
   hShots='Screenshots', shotsNote='Click for full size (1920x1080 PNG).',
   hLogo='Logos, key art and icon',
   zip=lambda mb: f'Download everything (zip, about {mb:.1f} MB)',
   hCard='Save card right before the ending',
   spoil='Contains spoilers (click to open)',
   cardLead='Playing all the way to the end for an article or video takes a long time, so here is a factory saved right before the ending, as a save card (an image). <strong>Spoiler warning: it lets you see the ending.</strong>',
   cardSteps=['Save this card image (click it to open the full-size image, and save that)',
              'On the title screen, switch the save slot to an empty one (2 or 3). Loading a card overwrites the game in that slot',
              'Press "Load" at the very bottom of the title screen and choose the card image (during play: the floppy disk icon at the top → "Load")',
              'Tap the office and press "Depart" under "Company trip". When everyone has gathered and you are asked to depart, answer yes and the ending begins'],
   cardInfo='Inside: year 371, company level 20, 190 workers, 108 machines',
   hPlay='Streaming, videos and articles',
   play_rules=['Anyone is welcome to stream, make videos of, or write about the game. No need to ask.',
               'Monetizing your videos or streams (ads, tips, memberships) is fine.',
               'You may keep the in-game music (composed by Yurika Shimura) in your videos.',
               'All sound effects are generated by code.',
               'It would be great if you put the game name and address (https://horihori.kinomeno.com/) in your description (not required).',
               'Showing the ending or not is up to you.',
               'Please do not re-upload the game files elsewhere or present the game as your own.'],
   playTail='If you make a video or article, tell us on X with #DigFactoryTycoon or #ほりほり工場 and we will check it out.',
   hCredit='Credits', credit=[('Developer', 'Kinomeno'), ('Music', 'Yurika Shimura'), ('Made with', 'Claude (AI): code, sound effects, pixel art, text')],
   hContact='Contact', contact=f'Email: <a href="mailto:{MAIL}">{MAIL}</a> / X: <a href="{X_URL}">@kinome_no</a> (DMs open) / note: <a href="{NOTE_URL}">Kinomeno</a> (Japanese)',
   foot='Made by Kinomeno.', more='More games (kinomeno.com)', diary='Dev diary (Japanese)', privacy='Privacy policy'),
}

def page(lg):
    t = T[lg]; g = lg == 'ja'
    f = 'files/' if g else '../../press/files/'
    shots = ''.join(f'<a href="{f}{n}"><img src="{f}thumb/{n.replace(".png", ".jpg")}" alt="{E(ja if g else en)}" loading="lazy" width="640" height="360">{E(ja if g else en)}</a>' for n, ja, en, _ in items[:len(SHOTS)])
    logos = ''.join(f'<a href="{f}{n}">{E(ja if g else en)}</a>' for n, ja, en, _ in items[len(SHOTS):])
    facts = ''.join(f'<tr><th>{E(k)}</th><td>{v}</td></tr>' for k, v in t['facts'])
    feat = ''.join(f'<li>{E(x)}</li>' for x in t['feat'])
    steps = ''.join(f'<li>{E(x)}</li>' for x in t['cardSteps'])
    rules = ''.join(f'<li>{E(x)}</li>' for x in t['play_rules'])
    credit = ''.join(f'<tr><th>{E(k)}</th><td>{E(v)}</td></tr>' for k, v in t['credit'])
    vids = sorted(VIDEOS, key=lambda x: x[0] != lg)   # そのページの言葉の動画を先に
    vids = ''.join(f'<a href="{u}" target="_blank" rel="noopener"><img src="{f}thumb/trailer_{vl}.jpg" alt="{E(t["hVid"] + " " + (ja if g else en))}" loading="lazy" width="640" height="360">{E(ja if g else en)}（YouTube）</a>' if g else
                   f'<a href="{u}" target="_blank" rel="noopener"><img src="{f}thumb/trailer_{vl}.jpg" alt="{E(t["hVid"] + " - " + en)}" loading="lazy" width="640" height="360">{E(en)} (YouTube)</a>' for vl, u, _, ja, en in vids)
    url = SITE + t['path']
    return f'''<!doctype html>
<html lang="{t['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(t['title'])}</title>
<meta name="description" content="{E(t['desc'])}">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="ja" href="{SITE}/press/">
<link rel="alternate" hreflang="en" href="{SITE}/en/press/">
<link rel="alternate" hreflang="x-default" href="{SITE}/press/">
<meta property="og:title" content="{E(t['title'])}">
<meta property="og:description" content="{E(t['desc'])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/icons/og.png">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png?v=199">
<style>{css}</style>
</head>
<body>
<header>
<a class="t" href="/">{E(t['game'])}</a>
<nav><a href="{'/guide/' if g else '/en/guide/'}">{E(t['guide'])}</a><a aria-current="page" href="{t['path']}">{E(t['h1'])}</a><a href="{t['other']}" hreflang="{'en' if g else 'ja'}">{E(t['otherName'])}</a></nav>
</header>
<main>
<article>
<h1>{E(t['h1'])}</h1>
<p>{E(t['lead'])}</p>
<p><a class="dl" href="{f}horihori_presskit.zip" download>{E(t['zip'](zip_mb))}</a></p>
<h2>{E(t['hShort'])}</h2>
<div class="copy">{E(t['short'])}</div>
<h2>{E(t['hMid'])}</h2>
<div class="copy">{E(t['mid'])}</div>
<h2>{E(t['hFacts'])}</h2>
<table class="facts">{facts}</table>
<h2>{E(t['hFeat'])}</h2>
<ul>{feat}</ul>
</article>
<article>
<h2 id="trailer">{E(t['hVid'])}</h2>
<p class="sub">{E(t['vidNote'])}</p>
<div class="gal">{vids}</div>
<h2 id="shots">{E(t['hShots'])}</h2>
<p class="sub">{E(t['shotsNote'])}</p>
<div class="gal">{shots}</div>
<h2 id="logo">{E(t['hLogo'])}</h2>
<p class="logo-row">{logos}</p>
</article>
<article>
<h2 id="streaming">{E(t['hPlay'])}</h2>
<ol>{rules}</ol>
<p>{E(t['playTail'])}</p>
</article>
<article>
<h2 id="savecard">{E(t['hCard'])}</h2>
<details class="spoil"><summary>{E(t['spoil'])}</summary>
<p>{t['cardLead']}</p>
<div class="card"><a href="{f}savecard_before_ending.png"><img src="{f}thumb/savecard_before_ending.jpg" alt="{E(t['hCard'])}" loading="lazy"></a><ol>{steps}</ol></div>
<p class="sub">{E(t['cardInfo'])}（v3.22.5）</p>
</details>
</article>
<article>
<h2>{E(t['hCredit'])}</h2>
<table class="facts">{credit}</table>
<h2 id="contact">{E(t['hContact'])}</h2>
<p>{t['contact']}</p>
</article>
<p><a class="play" href="/">{E(t['play'])}</a></p>
</main>
<footer>
<p>{E(t['foot'])} <a href="https://www.kinomeno.com/">{E(t['more'])}</a><a href="/diary/">{E(t['diary'])}</a><a href="/privacy/">{E(t['privacy'])}</a></p>
<p>v{VERSION}</p>
</footer>
<script src="/js/pv.js?v=1" defer></script>
</body>
</html>
'''

for lg, rel in (('ja', ('press',)), ('en', ('en', 'press'))):
    d = os.path.join(APP, *rel); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='\n').write(page(lg))
print('紹介用の資料を作りました：press/index.html・en/press/index.html・files %d個・zip %.1fMB' % (len(os.listdir(OUT)), zip_mb))
