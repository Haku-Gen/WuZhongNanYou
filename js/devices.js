(function () {
  var SITE = 'https://silong-respool.github.io/gay/';
  var el = document.getElementById('devOverlay');
  if (!el) return;
  var shell = document.getElementById('devShell');
  var frame = document.getElementById('devFrame');
  var boot = document.getElementById('devBoot');
  var title = document.getElementById('devTitle');
  var open = document.getElementById('devOpen');
  var timer = null;

  function show(mode) {
    el.classList.add('on');
    el.classList.toggle('phone', mode === 'phone');
    title.textContent = mode === 'phone' ? '奈岐的手机' : '奈岐的电脑';
    open.href = SITE;
    boot.style.display = 'flex';
    frame.src = 'about:blank';
    clearTimeout(timer);
    timer = setTimeout(function () {
      boot.style.display = 'none';
      frame.src = SITE;
    }, mode === 'phone' ? 1200 : 2000);
  }
  function close() {
    clearTimeout(timer);
    el.classList.remove('on');
    frame.src = 'about:blank';
  }
  el.addEventListener('click', function (e) {
    var t = e.target.closest('[data-dev]');
    if (!t) return;
    var act = t.getAttribute('data-dev');
    if (act === 'close') close();
    if (act === 'chat') { close(); if (window.__openChat) window.__openChat(); }
    if (act === 'site') { boot.style.display = 'none'; frame.src = SITE; }
    if (act === 'reload') { boot.style.display = 'flex'; setTimeout(function () { boot.style.display = 'none'; frame.src = SITE; }, 900); }
    if (act === 'fs') {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (shell.requestFullscreen) shell.requestFullscreen();
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && el.classList.contains('on')) close(); });

  var fab = document.createElement('div');
  fab.className = 'dev-fab';
  fab.innerHTML = '<button title="电脑">💻</button><button title="手机">📱</button>';
  document.body.appendChild(fab);
  fab.children[0].onclick = function () { show('pc'); };
  fab.children[1].onclick = function () { show('phone'); };

  window.LingDevices = { openPC: function () { show('pc'); }, openPhone: function () { show('phone'); }, close: close };
})();
