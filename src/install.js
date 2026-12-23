// ===== アプリとしてインストールするための部分（Webで開いたときだけ働く） =====
(function () {
  'use strict';
  if (!/^https?:$/.test(location.protocol)) return; // ファイルを直接開いたときは何もしない
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

  const btn = document.getElementById('install'), help = document.getElementById('installHelp');
  const isApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (isApp) return;
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let promptEvent = null;
  if (isIOS) btn.hidden = false;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptEvent = e; btn.hidden = false; });
  window.addEventListener('appinstalled', () => { btn.hidden = true; });
  btn.addEventListener('click', () => {
    if (promptEvent) { promptEvent.prompt(); promptEvent = null; btn.hidden = true; }
    else help.hidden = false;
  });
  document.getElementById('installClose').addEventListener('click', () => { help.hidden = true; });
})();
