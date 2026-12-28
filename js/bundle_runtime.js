

(function(){
  var pack = window.__ASSET_PACK || {};
  var urls = {}, blobs = {}, mimes = {};
  function b64u8(s){ var bin = atob(s), n = bin.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return u; }
  function getBlob(k){
    if (blobs[k]) return blobs[k];
    var rec = pack[k]; if (!rec) return null;
    try {
      var raw = b64u8(rec.d);
      var bytes = (window.fflate && fflate.gunzipSync) ? fflate.gunzipSync(raw) : raw;
      blobs[k] = new Blob([bytes], { type: rec.m }); mimes[k] = rec.m;
      return blobs[k];
    } catch (e) { console.warn('[bundle] asset failed', k, e); return null; }
  }
  function getUrl(k){ if (urls[k]) return urls[k]; var b = getBlob(k); if (!b) return null; urls[k] = URL.createObjectURL(b); return urls[k]; }
  window.__ASSET_KEYS = Object.keys(pack);
  window.__ASSET_BLOBS = blobs; window.__ASSET_MIMES = mimes;
  var KEY_MAP = {}, KEY_LIST = [];
  for (var kk in pack) { KEY_MAP[kk] = 1; KEY_LIST.push(kk); }
  var PREFIXES = ['models/', 'ui/', 'config/'];
  function norm(u) {
    if (!u) return '';
    var s = String(u).split('?')[0].split('#')[0];
    if (KEY_MAP[s]) return s;
    s = s.replace(/^\.\//, '').replace(/^\/+/, '');
    if (KEY_MAP[s]) return s;
    // 绝对 URL（file://、content://、http(s)://…）：按已知资源前缀截到相对路径
    for (var i = 0; i < PREFIXES.length; i++) {
      var pre = PREFIXES[i];
      if (s.indexOf(pre) === 0 && KEY_MAP[s]) return s;
      var pos = s.indexOf('/' + pre);
      if (pos >= 0) {
        var cand = s.slice(pos + 1);
        if (KEY_MAP[cand]) return cand;
      }
    }
    try { var dec = decodeURIComponent(s); if (KEY_MAP[dec]) return dec; } catch (e) {}
    return s;
  }
  window.__assetUrl = function (u) { var k = norm(u); return getUrl(k) || u; };
  var of = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    var u = (typeof input === 'string') ? input : ((input && input.url) || '');
    var k = norm(u);
    if (pack[k]) {
      var b = getBlob(k);
      if (b) return Promise.resolve(new Response(b, { status: 200, statusText: 'OK', headers: { 'Content-Type': mimes[k], 'Content-Length': String(b.size) } }));
    }
    if (of) return of(input, init);
    return Promise.reject(new Error('fetch unavailable: ' + u));
  };
  try {
    var d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    if (d && d.set) Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true, get: d.get,
      set: function (v) { var k = norm(v); var u2 = getUrl(k); d.set.call(this, u2 || v); }
    });
  } catch (e) {}
  function fixEl(el) {
    try {
      if (!el || el.nodeType !== 1) return;
      if (el.tagName === 'IMG') {
        var s = el.getAttribute('src'), k = norm(s);
        var u = k ? getUrl(k) : null;
        if (u) el.setAttribute('src', u);
      }
      var st = el.getAttribute && el.getAttribute('style');
      if (st && st.indexOf('url(') >= 0) {
        var n = st.replace(/url\((['"]?)([^'")]+)\1\)/g, function (m, q, p2) { var kk = norm(p2); var uu = kk ? getUrl(kk) : null; return uu ? ('url(' + q + uu + q + ')') : m; });
        if (n !== st) el.setAttribute('style', n);
      }
    } catch (e) {}
  }
  function scan(node) {
    fixEl(node);
    if (node && node.querySelectorAll) node.querySelectorAll('img, [style*="url("]').forEach(fixEl);
  }
  window.__assetFix = scan;
  try {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'attributes') fixEl(m.target);
        else if (m.addedNodes) for (var j = 0; j < m.addedNodes.length; j++) scan(m.addedNodes[j]);
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'src'] });
  } catch (e) {}
  try { window.addEventListener('error', function (e) { if (e && e.target && e.target.tagName === 'IMG') fixEl(e.target); }, true); } catch (e) {}
})();

