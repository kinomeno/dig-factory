// 上へ戻るボタン（ガイド・制作日誌の共通）。1画面ぶん下へ読み進めると右下に出る。
(function () {
  var en = (document.documentElement.lang || '').indexOf('en') === 0;
  var st = document.createElement('style');
  st.textContent =
    '#toTop{position:fixed;right:14px;bottom:14px;z-index:20;display:flex;align-items:center;gap:4px;padding:9px 14px;' +
    'font:600 13px/1 "Hiragino Sans","Yu Gothic UI","Meiryo",system-ui,sans-serif;color:#fff;background:rgba(43,43,46,.82);' +
    'border:1px solid rgba(255,255,255,.25);border-radius:22px;cursor:pointer;opacity:0;visibility:hidden;' +
    'transform:translateY(8px);transition:opacity .2s,transform .2s,visibility .2s;box-shadow:0 2px 8px rgba(0,0,0,.2)}' +
    '#toTop.on{opacity:1;visibility:visible;transform:none}#toTop:hover{background:rgba(43,43,46,.95)}' +
    '#toTop:focus-visible{outline:2px solid #d0661f;outline-offset:2px}' +
    '@media print{#toTop{display:none}}';
  document.head.appendChild(st);
  var b = document.createElement('button');
  b.id = 'toTop'; b.type = 'button';
  b.textContent = en ? '▲ Top' : '▲ 上へ';
  b.setAttribute('aria-label', en ? 'Back to top' : 'ページの上へ戻る');
  b.addEventListener('click', function () {
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
  });
  function upd() { b.classList.toggle('on', window.scrollY > window.innerHeight * 0.8); }
  function put() { document.body.appendChild(b); upd(); }
  window.addEventListener('scroll', upd, { passive: true });
  window.addEventListener('resize', upd);
  if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
})();
