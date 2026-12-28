/* js/v3ai.js */
/* ==========================================================================
 * 屋中男友 v3 AI 工坊 (v3ai)
 * - 本机 GGUF：上传即用（wllama / llama.cpp WASM 真正在本机推理聊天）
 * - 酒馆聊天：本地 GGUF / 内置 API / Ollama / LM Studio / 自定义端点 自由切换
 * - Hugging Face 搜索 + 下载（国际源/国内镜像自动回退）+ 模型槽位（生图/视频/语音/3D）
 * - AI 捏脸/捏身材：本地模型或 API 输出参数 JSON，直接应用 45 个部位×10 轴
 * - AI 造物：文字生成家具/道具/3D，GLB/OBJ 上传直接导入场景
 * - 3D AI 模型槽位 + 开源 3D 项目入口（Hunyuan3D / TripoSR / InstantMesh 等）
 * ========================================================================== */
(function (global) {
  'use strict';
  const T = global.THREE;
  const $ = (s, p) => (p || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const toast = (m) => { try { if (global.toast) global.toast(m, 2400); } catch (e) {} };
  const stOf = () => (global.__ling && global.__ling.state ? global.__ling.state() : null);
  const avOf = () => (global.__ling && global.__ling.AV) || null;
  const saveNow = () => { try { if (global.__ling && global.__ling.save) global.__ling.save(); } catch (e) {} };
  const refresh = () => { try { if (global.__ling && global.__ling.rerender) global.__ling.rerender(); } catch (e) {} };
  const fmtSize = (n) => { n = Number(n) || 0; return n > 1073741824 ? (n / 1073741824).toFixed(2) + ' GB' : (n / 1048576).toFixed(1) + ' MB'; };

  /* ---------------- 状态 ---------------- */
  function aiState() {
    const st = stOf(); if (!st) return {};
    if (!st.ai) st.ai = {};
    const a = st.ai;
    a.slots = a.slots || {};
    ['chat', 'image', 'video', 'tts', 'model3d'].forEach((k) => {
      a.slots[k] = Object.assign({ url: '', key: '', model: '', file: '', engine: k === 'image' ? 'openai' : 'openai' }, a.slots[k] || {});
    });
    a.saved = Array.isArray(a.saved) ? a.saved : [];
    a.props = Array.isArray(a.props) ? a.props : [];
    a.provider = a.provider || 'api';
    a.local = Object.assign({ ctx: 2048, loaded: false, fileId: '', name: '', threads: 1 }, a.local || {});
    a.hf = a.hf || { task: 'chat', q: '' };
    return a;
  }
  function syncChatFromAi() {
    const st = stOf(); if (!st) return; const a = aiState();
    if (a.provider === 'api') {
      if (st.chat) { st.chat.apiUrl = st.chat.apiUrl || 'https://api.deepseek.com/chat/completions'; }
    }
  }

  /* ---------------- IndexedDB 模型仓库 ---------------- */
  function openDB() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('wz_models_db', 1);
      r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('files')) db.createObjectStore('files'); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async function idbPut(key, blob) { const db = await openDB(); return new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(blob, key); tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); }); }
  async function idbGet(key) { const db = await openDB(); return new Promise((res, rej) => { const tx = db.transaction('files', 'readonly'); const rq = tx.objectStore('files').get(key); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => rej(rq.error); }); }
  async function idbDel(key) { const db = await openDB(); return new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').delete(key); tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); }); }

  /* ---------------- 本机 GGUF (wllama) ---------------- */
  let wl = null, wlLoading = false, localReady = false;
  async function ensureWllama() {
    if (wl) return wl;
    let mod, wasmUrl;
    if (global.__single && global.__single.wllamaJsUrl) {
      mod = await import(global.__single.wllamaJsUrl());
      wasmUrl = global.__single.wllamaWasmUrl();
    } else {
      mod = await import('./vendor/wllama/wllama.js');
      wasmUrl = new URL('./js/vendor/wllama/wllama.wasm', global.location.href).href;
    }
    wl = new mod.Wllama({ default: wasmUrl });
    try { if (wl.setLogger) wl.setLogger((lvl, msg) => { if (lvl <= 2) console.log('[wllama]', msg); }); } catch (e) {}
    return wl;
  }
  function setLocalStatus(text) { const el = $('#aiLocalStatus'); if (el) el.innerHTML = text; }
  async function loadLocalBlob(blob, name, fileId, ctx) {
    if (wlLoading) { toast('本机模型正在加载中，请稍候'); return false; }
    wlLoading = true; localReady = false;
    const a = aiState();
    setLocalStatus('⏳ 正在加载 <b>' + esc(name) + '</b> … 首次编译 WASM，手机上需要几十秒到几分钟');
    try {
      const w = await ensureWllama();
      const nctx = clamp(Number(ctx || a.local.ctx) || 2048, 512, 8192);
      await w.loadModel([blob], {
        n_ctx: nctx, n_threads: 1, n_batch: 128,
        progressCallback: (p) => { if (p && p.loaded != null) setLocalStatus('⏳ ' + esc(name) + ' ' + Math.round(p.loaded / Math.max(1, p.total || p.loaded) * 100) + '%'); }
      });
      localReady = true;
      a.local.loaded = true; a.local.fileId = fileId || ''; a.local.name = name; a.local.ctx = nctx;
      a.provider = 'local';
      setLocalStatus('✅ 本机 GGUF 已加载：<b>' + esc(name) + '</b> · 上下文 ' + nctx + ' · 完全离线运行');
      toast('本机 GGUF 已加载，聊天自动切到本机模型');
      saveNow(); refresh();
      return true;
    } catch (e) {
      localReady = false; a.local.loaded = false;
      setLocalStatus('❌ 加载失败：' + esc(e && e.message ? e.message : e) + '（建议 Q4/Q5 量化、≤2GB；手机内存不足时可先用 API/Ollama）');
      saveNow();
      return false;
    } finally { wlLoading = false; }
  }
  async function loadSavedModelLocal(fileId) {
    const a = aiState();
    const rec = a.saved.find((x) => x.id === fileId);
    if (!rec) { toast('找不到该模型记录'); return; }
    const blob = await idbGet(fileId);
    if (!blob) { toast('模型文件不在本机仓库（可能已被清理），请重新上传'); return; }
    await loadLocalBlob(blob, rec.name, rec.id, a.local.ctx);
  }
  async function localChat(messages, body) {
    if (!wl || !localReady) return null;
    const maxTok = clamp(Number(body && body.max_tokens) || 480, 32, 1200);
    let content = '';
    try {
      if (wl.getChatTemplate && wl.getChatTemplate()) {
        const r = await wl.createChatCompletion({ messages, max_tokens: maxTok, temperature: Number(body && body.temperature) || 0.8, top_p: 0.9 });
        content = (r && r.choices && r.choices[0] && r.choices[0].message && r.choices[0].message.content) || '';
      }
    } catch (e) { content = ''; }
    if (!content) {
      const prompt = messages.map((m) => (m.role === 'system' ? '系统：' : m.role === 'user' ? '用户：' : '奈岐：') + m.content).join('\n') + '\n奈岐：';
      const r = await wl.createCompletion({ prompt, max_tokens: maxTok, temperature: Number(body && body.temperature) || 0.8, top_p: 0.9 });
      content = (r && r.choices && r.choices[0] && (r.choices[0].text || (r.choices[0].message && r.choices[0].message.content))) || '';
      if (content.indexOf('奈岐：') === 0 || content.indexOf('Ass') === 0) content = content.replace(/^奈岐：/, '');
    }
    if (!content) return { ok: false, status: 0, error: '本机模型没有输出' };
    return { ok: true, status: 200, body: JSON.stringify({ choices: [{ message: { content } }] }) };
  }
  function hasProvider() {
    const a = aiState();
    if (a.provider === 'local' && localReady) return true;
    const st = stOf();
    if (a.provider === 'api' && st && st.chat && st.chat.apiKey) return true;
    return false;
  }
  async function chat(messages, body) {
    const a = aiState();
    if (a.provider === 'local') {
      if (localReady) return await localChat(messages, body);
      return { ok: false, status: 0, error: '本机 GGUF 尚未加载：在「AI 工坊」上传 GGUF 并加载，或切回 API' };
    }
    return null; // 交给 app 原有 API 请求
  }

  /* ---------------- Hugging Face 搜索与下载 ---------------- */
  let hfResults = [], hfRepo = null, hfFiles = [];
  async function fetchJson(url) {
    const r = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  }
  async function hfSearch() {
    const a = aiState(); const box = $('#aiHfResults'); if (!box) return;
    const q = ($('#aiHfQuery') && $('#aiHfQuery').value || '').trim() || 'qwen gguf';
    const task = ($('#aiHfTask') && $('#aiHfTask').value) || 'chat';
    a.hf = { q, task };
    box.innerHTML = '<div class="ai-note">正在搜索 Hugging Face…</div>';
    const filters = { chat: '&filter=gguf', image: '&pipeline_tag=text-to-image', video: '&pipeline_tag=text-to-video', tts: '&pipeline_tag=text-to-speech', model3d: '&pipeline_tag=image-to-3d' };
    const url = 'https://huggingface.co/api/models?search=' + encodeURIComponent(q) + '&limit=16&sort=downloads&direction=-1' + (filters[task] || '');
    try {
      const arr = await fetchJson(url);
      hfResults = Array.isArray(arr) ? arr : [];
      renderHfResults();
    } catch (e) {
      box.innerHTML = '<div class="ai-note">搜索失败：' + esc(e.message) + '（网络可能无法访问 Hugging Face，可切换手机网络或配置镜像）</div>';
    }
  }
  function renderHfResults() {
    const box = $('#aiHfResults'); if (!box) return;
    if (!hfResults.length) { box.innerHTML = '<div class="ai-note">没有结果</div>'; return; }
    const task = aiState().hf.task;
    let h = '';
    hfResults.forEach((m, i) => {
      const id = m.id || m.modelId || '';
      const tags = (m.tags || []).slice(0, 5).join(' · ');
      h += '<div class="ai-card"><div class="ai-card-t"><b>' + esc(id) + '</b><span>↓ ' + (m.downloads || 0) + ' · ♥ ' + (m.likes || 0) + '</span></div>' +
        '<div class="ai-note">' + esc(tags) + (m.pipeline_tag ? ' · ' + esc(m.pipeline_tag) : '') + '</div>' +
        '<div class="ai-row"><button class="btn" data-ai-act="hf-files" data-repo="' + esc(id) + '" data-task="' + esc(task) + '">' + (task === 'chat' ? '选择 GGUF 下载并加载' : '查看文件 / 下载') + '</button>' +
        '<a class="btn" target="_blank" rel="noopener" href="https://huggingface.co/' + esc(id) + '">打开模型页</a></div>' +
        '<div class="ai-files" id="aiFiles' + i + '"></div></div>';
    });
    box.innerHTML = h;
    hfRepo = null;
  }
  async function hfListFiles(repo, task) {
    const idx = hfResults.findIndex((m) => (m.id || m.modelId) === repo);
    const box = $('#aiFiles' + (idx >= 0 ? idx : 0)) || $('#aiHfResults');
    if (!box) return;
    box.innerHTML = '<div class="ai-note">读取文件列表…</div>';
    try {
      const info = await fetchJson('https://huggingface.co/api/models/' + repo + '?blobs=true');
      let files = (info.siblings || []).filter((f) => f.rfilename);
      if (task === 'chat') files = files.filter((f) => /\.gguf$/i.test(f.rfilename));
      files.sort((a, b) => {
        const sa = a.size || 0, sb = b.size || 0;
        if (task === 'chat') {
          const ra = /Q4_K_M/i.test(a.rfilename) ? 0 : /Q4_0|Q4_K_S/i.test(a.rfilename) ? 1 : /Q5_K_M/i.test(a.rfilename) ? 2 : 3;
          const rb = /Q4_K_M/i.test(b.rfilename) ? 0 : /Q4_0|Q4_K_S/i.test(b.rfilename) ? 1 : /Q5_K_M/i.test(b.rfilename) ? 2 : 3;
          if (ra !== rb) return ra - rb;
        }
        return sa - sb;
      });
      files = files.slice(0, 12);
      hfFiles = files; hfRepo = repo;
      if (!files.length) { box.innerHTML = '<div class="ai-note">该仓库没有匹配文件，可换个关键词搜（如 ' + esc(repo.split('/').pop()) + ' GGUF）</div>'; return; }
      box.innerHTML = files.map((f) => '<div class="ai-row ai-file"><span class="ai-file-n">' + esc(f.rfilename) + '</span><span>' + fmtSize(f.size) + '</span>' +
        '<button class="btn primary" data-ai-act="hf-download" data-repo="' + esc(repo) + '" data-file="' + esc(f.rfilename) + '" data-task="' + esc(task) + '">下载' + (task === 'chat' ? '并加载' : '') + '</button></div>').join('') +
        '<div class="ai-note" id="aiHfProg"></div>';
    } catch (e) { box.innerHTML = '<div class="ai-note">读取失败：' + esc(e.message) + '</div>'; }
  }
  async function hfDownload(repo, file, task, btn) {
    const a = aiState();
    const prog = $('#aiHfProg');
    const urls = ['https://huggingface.co/' + repo + '/resolve/main/' + file, 'https://hf-mirror.com/' + repo + '/resolve/main/' + file];
    let lastErr = '';
    for (const url of urls) {
      try {
        if (prog) prog.textContent = '连接 ' + url.split('/')[2] + ' …';
        const r = await fetch(url);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const total = Number(r.headers.get('content-length')) || 0;
        let blob;
        if (r.body && r.body.getReader) {
          const reader = r.body.getReader(); const chunks = []; let loaded = 0; let last = 0;
          for (;;) {
            const { done, value } = await reader.read(); if (done) break;
            chunks.push(value); loaded += value.length;
            if (prog && performance.now() - last > 150) { last = performance.now(); prog.textContent = '下载中 ' + (total ? Math.round(loaded / total * 100) + '% · ' : '') + fmtSize(loaded); }
          }
          blob = new Blob(chunks);
        } else blob = await r.blob();
        const id = 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
        const name = file.split('/').pop();
        await idbPut(id, blob);
        a.saved.unshift({ id, name, slot: task === 'model3d' ? 'model3d' : task, size: blob.size, at: Date.now(), source: repo + '/' + file });
        if (task === 'chat' || /\.gguf$/i.test(file)) {
          if (prog) prog.textContent = '下载完成，正在加载到本机推理…';
          await loadLocalBlob(blob, name, id, a.local.ctx);
        } else {
          if (prog) prog.textContent = '✅ 已保存到本机仓库：' + name + '（' + fmtSize(blob.size) + '）';
          a.slots[task] = Object.assign({}, a.slots[task] || {}, { file: name });
          toast('已保存模型文件：' + name);
        }
        saveNow(); refresh();
        return;
      } catch (e) { lastErr = e.message || String(e); }
    }
    if (prog) prog.textContent = '❌ 下载失败：' + lastErr + '（可复制链接到浏览器/下载器下载后再上传）';
  }

  /* ---------------- 生图 / 视频 / 语音 ---------------- */
  function headersOf(slot) { const h = { 'Content-Type': 'application/json' }; if (slot.key) h['Authorization'] = 'Bearer ' + slot.key; return h; }
  async function generateImage(prompt) {
    const sl = aiState().slots.image;
    if (!sl.url) return { err: '还没有配置生图接口：在 AI 工坊 → 生图模型槽位填 ComfyUI / A1111 / OneAPI 地址（上传的 .safetensors 模型需要这些本地推理服务加载）' };
    // 模型文件槽位提示
    const body = /sdapi/.test(sl.url)
      ? { prompt, negative_prompt: 'lowres, bad anatomy, text, watermark', steps: 24, width: 768, height: 768, cfg_scale: 7 }
      : { model: sl.model || 'gpt-image-1', prompt, n: 1, size: '1024x1024', response_format: 'url' };
    try {
      const r = await fetch(sl.url, { method: 'POST', headers: headersOf(sl), body: JSON.stringify(body) });
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 120));
      const data = await r.json();
      let url = '';
      if (data.images && data.images[0]) url = /^data:/.test(data.images[0]) || /^https?:/.test(data.images[0]) ? data.images[0] : 'data:image/png;base64,' + data.images[0];
      else if (data.data && data.data[0]) url = data.data[0].url || ('data:image/png;base64,' + data.data[0].b64_json);
      else if (data.url) url = data.url;
      if (!url) throw new Error('接口返回里没有图片');
      return { url };
    } catch (e) { return { err: '生图失败：' + (e.message || e) }; }
  }
  async function generateVideo(prompt) {
    const sl = aiState().slots.video;
    if (!sl.url) return { err: '还没有配置视频接口：在 AI 工坊 → 视频模型槽位填视频生成服务地址（如 ComfyUI / 自定义 HTTP 接口）' };
    try {
      const r = await fetch(sl.url, { method: 'POST', headers: headersOf(sl), body: JSON.stringify({ model: sl.model || 'local-video', prompt, n: 1 }) });
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 120));
      const data = await r.json();
      const url = data.video_url || data.url || (data.data && data.data[0] && (data.data[0].url || (data.data[0].b64_video && 'data:video/mp4;base64,' + data.data[0].b64_video))) || (data.video && 'data:video/mp4;base64,' + data.video);
      if (!url) throw new Error('接口返回里没有视频地址');
      return { url };
    } catch (e) { return { err: '视频生成失败：' + (e.message || e) }; }
  }
  function mediaEl(type, url) {
    if (type === 'image') { const img = document.createElement('img'); img.src = url; img.className = 'msg-media'; img.loading = 'lazy'; return img; }
    if (type === 'video') { const v = document.createElement('video'); v.src = url; v.controls = true; v.playsInline = true; v.muted = true; v.autoplay = true; v.loop = true; v.className = 'msg-media'; return v; }
    if (type === 'audio') { const a = document.createElement('audio'); a.src = url; a.controls = true; a.className = 'msg-media'; return a; }
    return null;
  }
  function decorateMsg(div, m) {
    if (!m || !m.media || !m.media.url) return;
    const el = mediaEl(m.media.type, m.media.url);
    if (el) div.appendChild(el);
    if (m.media.note) { const p = document.createElement('div'); p.className = 'msg-media-note'; p.textContent = m.media.note; div.appendChild(p); }
  }
  function pushMedia(role, type, url, note) {
    const st = stOf(); if (!st) return;
    const item = { role: role || 'assistant', text: note || '', time: new Date().toISOString(), media: { type, url } };
    st.messages.push(item);
    const box = $('#dlgBody');
    if (box) {
      const div = document.createElement('div');
      div.className = 'msg ' + (role === 'user' ? 'user' : 'bot');
      if (item.text) div.textContent = item.text;
      decorateMsg(div, item);
      box.appendChild(div); box.scrollTop = box.scrollHeight;
    }
    saveNow();
  }
  async function handleCommand(text) {
    const st = stOf(); if (!st) return false;
    const t = String(text || '').trim();
    let kind = '', prompt = '';
    if (/^(生成|做|来)(一段|个|张)?视频[：:，,\s]?/.test(t) || /^视频生成[：:\s]?/.test(t)) { kind = 'video'; prompt = t.replace(/^(生成|做|来)(一段|个|张)?视频[：:，,\s]?|^视频生成[：:\s]?/, '').trim(); }
    else if (/^(画一张|画个|画一个|生成图片|生成一张|生图|图片生成)[：:，,\s]?/.test(t)) { kind = 'image'; prompt = t.replace(/^(画一张|画个|画一个|生成图片|生成一张|生图|图片生成)[：:，,\s]?/, '').trim(); }
    if (!kind) return false;
    if (!prompt) { pushMedia('assistant', 'text', '', '想生成什么？写在命令后面，例如「画一张 暖灯房间里的黑发少年」'); return true; }
    toast(kind === 'image' ? '正在生成图片…' : '正在生成视频…');
    const res = kind === 'image' ? await generateImage(prompt) : await generateVideo(prompt);
    if (res.err) pushMedia('assistant', 'text', '', res.err);
    else pushMedia('assistant', kind, res.url, (kind === 'image' ? '🎨 ' : '🎬 ') + prompt);
    try { if (st.ui.autoTTS && global.__ling && global.__ling.AV) { /* 不自动朗读媒体提示 */ } } catch (e) {}
    return true;
  }
  async function testImageEndpoint() {
    const r = await generateImage('a warm lamp in a cozy room, anime style');
    toast(r.err ? r.err : '生图接口可用，已把测试图片发到聊天框'); if (r.url) pushMedia('assistant', 'image', r.url, '生图接口测试');
    return r;
  }

  /* ---------------- LLM 调用（用于 AI 捏脸 / AI 造物） ---------------- */
  async function llm(sys, user, maxTok) {
    const st = stOf(); if (!st) return '';
    const messages = [{ role: 'system', content: sys }, { role: 'user', content: user }];
    const a = aiState();
    if (a.provider === 'local' && localReady) {
      const r = await localChat(messages, { max_tokens: maxTok || 520, temperature: 0.5 });
      if (r && r.ok) { try { return JSON.parse(r.body).choices[0].message.content || ''; } catch (e) { return ''; } }
    }
    if (!st.chat.apiKey) return '';
    try {
      const r = await fetch(st.chat.apiUrl || 'https://api.deepseek.com/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + st.chat.apiKey },
        body: JSON.stringify({ model: st.chat.model || 'deepseek-chat', messages: messages, temperature: 0.4, max_tokens: maxTok || 900, stream: false })
      });
      if (!r.ok) return '';
      const d = await r.json();
      return (((d.choices || [])[0] || {}).message || {}).content || '';
    } catch (e) { return ''; }
  }
  function extractJson(text) {
    if (!text) return null;
    const m = String(text).match(/\{[\s\S]*\}/);
    if (!m) return null;
    try { return JSON.parse(m[0]); } catch (e) {}
    try { return JSON.parse(m[0].replace(/,\s*([}\]])/g, '$1')); } catch (e) {}
    return null;
  }

  /* ---------------- AI 捏脸 / 捏身材 ---------------- */
  const SCULPT_HELP = '可用部位ID与10轴：tx,ty,tz(mm，-25..25 平移)；rx,ry,rz(度，-60..60 旋转)；sx,sy,sz,s(百分比，-40..40 缩放)。';
  function ruleSculpt(prompt) {
    const fine = {};
    const put = (id, o) => { fine[id] = Object.assign(fine[id] || { side: 'both' }, o); };
    const s = String(prompt || '');
    if (/高鼻|挺鼻|鼻梁/.test(s)) put('nose_bridge', { sy: 18, sz: 14, ty: 2 });
    if (/翘鼻|鼻头|鼻尖/.test(s)) put('nose_tip', { ty: 12, tz: 6, s: 12 });
    if (/窄鼻|小鼻/.test(s)) put('nose_wing_l', { tx: 14, s: -18 }), put('nose_wing_r', { tx: -14, s: -18 });
    if (/宽鼻|大鼻/.test(s)) put('nose_wing_l', { tx: -12, s: 16 }), put('nose_wing_r', { tx: 12, s: 16 });
    if (/窄腰|细腰|小蛮腰|倒三角/.test(s)) put('b_waist', { sx: -22, sz: -18 });
    if (/粗腰|壮腰|水桶腰/.test(s)) put('b_waist', { sx: 18, sz: 14 });
    if (/宽肩|倒三角|衣架/.test(s)) put('b_shoulder', { sx: 20, sy: 8 });
    if (/窄肩/.test(s)) put('b_shoulder', { sx: -16 });
    if (/肌肉|健壮|壮硕|猛男|胸肌/.test(s)) { put('b_chest', { sx: 16, sy: 12, sz: 14 }); put('b_uarm', { sx: 18, sy: 12, sz: 18 }); put('b_farm', { s: 14 }); put('b_thigh', { s: 12 }); put('b_calf', { s: 10 }); }
    if (/瘦|纤细|纤瘦|少年感|清瘦/.test(s)) { put('b_chest', { sx: -10, sz: -10 }); put('b_uarm', { s: -12 }); put('b_thigh', { s: -10 }); put('b_waist', { sx: -10 }); }
    if (/长腿|高挑|大长腿/.test(s)) { put('b_thigh', { sy: 12 }); put('b_calf', { sy: 10 }); }
    if (/翘臀|蜜桃臀|丰臀/.test(s)) put('b_hip', { sz: 14, sy: 8 });
    if (/窄脸|瘦脸|瓜子脸/.test(s)) put('cheek_side', { sx: -12 }), put('jaw_contour', { sx: -14 });
    if (/圆脸|娃娃脸|可爱/.test(s)) put('cheek_front', { sx: 12, sy: 10, s: 8 }), put('jaw_contour', { sx: 10 });
    if (/宽下颌|方脸|硬朗/.test(s)) put('jaw_contour', { sx: 16, sy: 10 });
    if (/大眼|大眼仔|眼睛大/.test(s)) put('eye_upper', { sy: 12, s: 8 }), put('eye_lower', { sy: 8 });
    if (/小眼|细眼|眯眼/.test(s)) put('eye_upper', { sy: -12 }), put('eye_lower', { sy: -8 });
    if (/厚唇|丰唇|性感唇/.test(s)) put('lip_upper', { sy: 14, s: 8 }), put('lip_lower', { sy: 16, s: 8 });
    if (/薄唇/.test(s)) put('lip_upper', { sy: -16 }), put('lip_lower', { sy: -16 });
    if (/宽额|大脑门/.test(s)) put('forehead_center', { sy: 12 });
    if (/高眉|挑眉/.test(s)) put('brow_outer', { ty: 12 });
    const colors = {};
    const cmap = [[/银发|白发/, 'hair', '#e6e2da'], [/金发|金色头发/, 'hair', '#d8b25a'], [/红发/, 'hair', '#8e2a22'], [/蓝发/, 'hair', '#3f6aa8'], [/黑发|黑短发/, 'hair', '#14100e'], [/灰发/, 'hair', '#8a8f99'], [/蓝眼|蓝瞳/, 'eye', '#4d78ad'], [/红眼|红瞳/, 'eye', '#b34a44'], [/绿眼/, 'eye', '#4d8f68'], [/金眼|琥珀/, 'eye', '#b7843c']];
    cmap.forEach(([re, k, v]) => { if (re.test(s)) colors[k] = v; });
    return { fine, colors };
  }
  async function sculptFromText(prompt, opts) {
    const p = String(prompt || '').trim(); if (!p) { toast('先输入想捏成的样子'); return false; }
    const st = stOf(); if (!st) return false;
    toast('AI 正在理解并计算捏脸/身材参数…');
    let spec = null, usedLLM = false;
    const sys = '你是3D角色捏脸师。根据用户描述生成人物微调JSON，只输出JSON，不要解释。格式：{"fine":{"部位ID":{"tx":0,"ty":0,"tz":0,"rx":0,"ry":0,"rz":0,"sx":0,"sy":0,"sz":0,"s":0}},"colors":{"hair":"#14100e","eye":"#4d78ad"},"reply":"一句中文说明"}。' + SCULPT_HELP + ' 身材ID：b_neck,b_shoulder,b_chest,b_waist,b_hip,b_uarm,b_farm,b_hand,b_thigh,b_calf,b_foot（可加_l/_r单边）。脸ID可用：brow_inner,brow_mid,brow_outer,eye_upper,eye_lower,cheek_front,cheek_side,jaw_contour,chin_tip,chin_side,nose_bridge,nose_tip,nose_wing_l,nose_wing_r,lip_upper,lip_lower,forehead_center,temple,earlobe。';
    if (hasProvider()) {
      const out = await llm(sys, p, 700);
      spec = extractJson(out);
      if (spec) usedLLM = true;
    }
    const rule = ruleSculpt(p);
    if (!spec) spec = { fine: rule.fine, colors: rule.colors, reply: '已按关键词自动捏好（想更精准可在 AI 工坊填 API Key 或加载本机 GGUF 让大模型理解更细的描述）' };
    else {
      // 合并规则兜底（LLM 未给出部分）
      spec.fine = spec.fine || {}; spec.colors = spec.colors || {};
      Object.keys(rule.fine).forEach((id) => { if (!spec.fine[id]) spec.fine[id] = rule.fine[id]; });
      Object.keys(rule.colors).forEach((k) => { if (!spec.colors[k]) spec.colors[k] = rule.colors[k]; });
    }
    let applied = 0, skipped = 0;
    const valid = {};
    (global.FINE2 || (global.__v2 && global.__v2.FINE2) || []).forEach((f) => { valid[f.id] = f; });
    const AX = (global.__v2 && global.__v2.AXES) || [];
    const ranges = {}; AX.forEach((a) => { ranges[a[0]] = [a[3], a[4]]; });
    st.look.fine = st.look.fine || {};
    Object.keys(spec.fine || {}).forEach((id) => {
      const base = valid[id] || (/^b_/.test(id) ? { id: id } : null) || (/_(l|r)$/.test(id) ? valid[id.replace(/_(l|r)$/, '')] : null);
      if (!base) { skipped++; return; }
      const src = spec.fine[id] || {}; const dst = Object.assign({ side: /_l$/.test(id) ? 'left' : /_r$/.test(id) ? 'right' : 'both' }, st.look.fine[id] || {});
      Object.keys(src).forEach((k) => {
        if (k === 'side') { dst.side = src.side; return; }
        if (!ranges[k]) return;
        let v = Number(src[k]); if (!isFinite(v)) return;
        v = clamp(v, ranges[k][0], ranges[k][1]);
        if (Math.abs(v) > 0.01) dst[k] = Number(v.toFixed(1));
      });
      st.look.fine[id] = dst; applied++;
    });
    Object.keys(spec.colors || {}).forEach((k) => {
      const v = String(spec.colors[k] || '');
      if (/^#[0-9a-fA-F]{3,8}$/.test(v) && ['hair', 'eye', 'brow', 'lash', 'skin', 'lip'].indexOf(k) >= 0) {
        st.look.colors = st.look.colors || {}; st.look.colors[k] = v;
      }
    });
    const av = avOf();
    if (av) {
      av.fineTune = st.look.fine;
      try { av.applyFineTune(); } catch (e) {}
      try { if (av.setLook) av.setLook(st.look); } catch (e) {}
    }
    try { if (global.__v2 && global.__v2.applyVisual) global.__v2.applyVisual(false); } catch (e) {}
    saveNow();
    const status = $('#aiSculptStatus');
    if (status) status.innerHTML = '✅ 已应用 ' + applied + ' 个部位' + (skipped ? '（忽略 ' + skipped + ' 个未知部位）' : '') + ' · ' + esc(spec.reply || '') + (usedLLM ? ' · 由大模型生成' : ' · 本地规则生成');
    toast('AI 捏脸完成：已调整 ' + applied + ' 个部位');
    return true;
  }

  /* ---------------- AI 造物 / 上传 3D 模型 ---------------- */
  const props = new Map();
  function restoreProps() {
    const a = aiState();
    let changed = false, needSave = false;
    let h = '';
    a.props.forEach((p, i) => { h += '<div class="ai-row"><span class="ai-file-n">' + esc(p.name || '未命名') + '</span><span>' + esc(p.kind || '道具') + '</span><button class="btn danger" data-ai-act="prop-del" data-idx="' + i + '">移除</button></div>'; });
    const list = $('#aiPropList'); if (list) list.innerHTML = h || '<div class="ai-note">还没有生成的 3D 道具/家具</div>';
  }
  function propPreset(prompt, name) {
    const s = String(prompt || '');
    const P = (shape, size, pos, color, rot, extra) => Object.assign({ shape, size, pos, color, rot: rot || [0, 0, 0] }, extra || {});
    const pieces = [];
    if (/台灯|落地灯|灯/.test(s)) {
      pieces.push(P('cylinder', [0.16, 0.03, 0.16], [0, 0.015, 0], '#3a3340'), P('cylinder', [0.018, 0.55, 0.018], [0, 0.30, 0], '#c9a86a'), P('cone', [0.16, 0.18, 0.16], [0, 0.66, 0], '#f3d6a0'), P('sphere', [0.05, 0.05, 0.05], [0, 0.58, 0], '#fff2c0', null, { emissive: '#ffd27a' }));
    } else if (/椅|seat|chair/i.test(s)) {
      pieces.push(P('box', [0.42, 0.05, 0.42], [0, 0.42, 0], '#8a5a3c'), P('box', [0.42, 0.42, 0.05], [0, 0.64, -0.18], '#8a5a3c'));
      [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([x, z]) => pieces.push(P('box', [0.04, 0.42, 0.04], [x, 0.21, z], '#5a3a26')));
    } else if (/桌|table|desk/i.test(s)) {
      pieces.push(P('box', [0.9, 0.06, 0.55], [0, 0.72, 0], '#9a6a44'));
      [[-0.38, -0.2], [0.38, -0.2], [-0.38, 0.2], [0.38, 0.2]].forEach(([x, z]) => pieces.push(P('box', [0.06, 0.72, 0.06], [x, 0.36, z], '#6a4329')));
    } else if (/沙发|sofa|couch/i.test(s)) {
      pieces.push(P('box', [1.3, 0.32, 0.55], [0, 0.26, 0], '#6d7480'), P('box', [1.3, 0.45, 0.14], [0, 0.5, -0.22], '#5d6470'), P('box', [0.14, 0.38, 0.55], [-0.59, 0.42, 0], '#5d6470'), P('box', [0.14, 0.38, 0.55], [0.59, 0.42, 0], '#5d6470'));
    } else if (/床|bed/i.test(s)) {
      pieces.push(P('box', [1.2, 0.22, 1.9], [0, 0.22, 0], '#5a4a3e'), P('box', [1.16, 0.16, 1.2], [0, 0.4, 0.28], '#e8e2d8'), P('box', [1.2, 0.55, 0.1], [0, 0.5, -0.9], '#4a3a2e'), P('box', [0.5, 0.12, 0.3], [-0.3, 0.5, -0.68], '#f5f0e8'), P('box', [0.5, 0.12, 0.3], [0.3, 0.5, -0.68], '#f5f0e8'));
    } else if (/猫|cat/i.test(s)) {
      pieces.push(P('sphere', [0.16, 0.14, 0.22], [0, 0.26, 0], '#d9a066'), P('sphere', [0.12, 0.11, 0.12], [0, 0.42, 0.14], '#d9a066'), P('cone', [0.045, 0.09, 0.045], [-0.06, 0.53, 0.14], '#c98f55'), P('cone', [0.045, 0.09, 0.045], [0.06, 0.53, 0.14], '#c98f55'), P('cylinder', [0.025, 0.3, 0.025], [0, 0.38, -0.2], '#c98f55', [1.0, 0, 0]), P('box', [0.04, 0.18, 0.04], [-0.09, 0.09, -0.1], '#c98f55'), P('box', [0.04, 0.18, 0.04], [0.09, 0.09, -0.1], '#c98f55'));
    } else if (/机器人|robot/i.test(s)) {
      pieces.push(P('box', [0.3, 0.4, 0.2], [0, 0.55, 0], '#7f8c9b'), P('box', [0.22, 0.2, 0.2], [0, 0.9, 0], '#9fb0c2'), P('box', [0.06, 0.06, 0.02], [-0.06, 0.92, 0.11], '#58e0ff', null, { emissive: '#58e0ff' }), P('box', [0.06, 0.06, 0.02], [0.06, 0.92, 0.11], '#58e0ff', null, { emissive: '#58e0ff' }), P('box', [0.09, 0.35, 0.09], [-0.22, 0.55, 0], '#7f8c9b'), P('box', [0.09, 0.35, 0.09], [0.22, 0.55, 0], '#7f8c9b'), P('box', [0.1, 0.36, 0.12], [-0.09, 0.18, 0], '#65727f'), P('box', [0.1, 0.36, 0.12], [0.09, 0.18, 0], '#65727f'));
    } else if (/皇冠|crown|冠/i.test(s)) {
      pieces.push(P('cylinder', [0.11, 0.03, 0.11], [0, 0, 0], '#e8c35a'));
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; pieces.push(P('cone', [0.025, 0.09, 0.025], [Math.cos(a) * 0.09, 0.06, Math.sin(a) * 0.09], '#ffd76a', null, { emissive: '#7a5a10' })); }
    } else if (/花|flower|玫瑰|盆栽|树/i.test(s)) {
      pieces.push(P('cylinder', [0.1, 0.12, 0.1], [0, 0.06, 0], '#b5654a'), P('cylinder', [0.02, 0.35, 0.02], [0, 0.28, 0], '#4a7a45'));
      for (let i = 0; i < 5; i++) pieces.push(P('sphere', [0.07, 0.06, 0.07], [Math.cos(i * 1.26) * 0.08, 0.46 + (i % 2) * 0.04, Math.sin(i * 1.26) * 0.08], i % 2 ? '#ff7a8a' : '#ffb05c'));
      pieces.push(P('sphere', [0.05, 0.05, 0.05], [0, 0.48, 0], '#ffe08a'));
    } else {
      // 通用：按描述组合抽象雕塑
      let seed = 0; for (let i = 0; i < s.length; i++) seed = (seed * 131 + s.charCodeAt(i)) >>> 0;
      const cols = ['#c9a86a', '#6d8fb0', '#b5654a', '#7fa37a', '#d8c8b0'];
      for (let i = 0; i < 5; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const sh = ['box', 'cylinder', 'sphere', 'cone', 'torus'][seed % 5];
        const w = 0.12 + (seed % 20) / 100;
        pieces.push(P(sh, [w, 0.08 + ((seed >> 5) % 30) / 100, w], [((seed >> 9) % 30 - 15) / 100, 0.1 + i * 0.14, ((seed >> 13) % 30 - 15) / 100], cols[seed % cols.length], [(seed >> 17) % 30 - 15, (seed >> 21) % 60, 0]));
      }
    }
    return { name: name || (s.slice(0, 10) || 'AI 造物'), kind: '道具/家具', pieces };
  }
  async function propFromText(prompt) {
    const p = String(prompt || '').trim(); if (!p) { toast('先描述想做的家具/道具/服装'); return false; }
    toast('AI 正在生成 3D 造型…');
    let spec = null;
    if (hasProvider()) {
      const sys = '你是3D建模师。把用户描述变成简单几何体组合的JSON，只输出JSON。格式：{"name":"名称","kind":"家具|道具|服装","pieces":[{"shape":"box|cylinder|sphere|cone|torus","size":[x,y,z]米,"pos":[x,y,z]米,"rot":[x,y,z]度,"color":"#rrggbb"}]}。整体高度0.3-1.5米，部件最多12个，底层y从0开始摆放在地面。';
      spec = extractJson(await llm(sys, p, 900));
    }
    if (!spec || !Array.isArray(spec.pieces) || !spec.pieces.length) spec = propPreset(p);
    spec.pieces = spec.pieces.slice(0, 16);
    const a = aiState(); a.props.push(spec);
    buildProp(spec);
    restoreProps(); saveNow();
    toast('3D 造型已生成：' + (spec.name || ''));
    return true;
  }
  function buildProp(spec) {
    const av = avOf(); if (!av || !av.modelRoot || !T) return null;
    // 清掉同名旧模型
    if (props.has(spec.name)) { try { av.modelRoot.remove(props.get(spec.name)); } catch (e) {} }
    const g = new T.Group(); g.name = 'ai-prop-' + (spec.name || 'x');
    const geos = { box: () => new T.BoxGeometry(1, 1, 1), sphere: () => new T.SphereGeometry(1, 20, 14), cylinder: () => new T.CylinderGeometry(1, 1, 1, 20), cone: () => new T.ConeGeometry(1, 1, 20), torus: () => new T.TorusGeometry(1, 0.32, 10, 24) };
    (spec.pieces || []).forEach((pc) => {
      const mk = geos[pc.shape] || geos.box;
      const mesh = new T.Mesh(mk(), new T.MeshStandardMaterial({ color: pc.color || '#b9a37a', roughness: 0.55, metalness: 0.15, emissive: pc.emissive || '#000000', emissiveIntensity: pc.emissive ? 0.8 : 0 }));
      const sz = pc.size || [0.2, 0.2, 0.2];
      if (pc.shape === 'sphere') mesh.scale.set(sz[0], sz[1], sz[2]);
      else if (pc.shape === 'cylinder' || pc.shape === 'cone') mesh.scale.set(sz[0], sz[1], sz[2]);
      else mesh.scale.set(sz[0], sz[1], sz[2]);
      mesh.position.set((pc.pos || [0, 0, 0])[0], (pc.pos || [0, 0, 0])[1], (pc.pos || [0, 0, 0])[2]);
      const rt = pc.rot || [0, 0, 0];
      mesh.rotation.set(rt[0] * Math.PI / 180, rt[1] * Math.PI / 180, rt[2] * Math.PI / 180);
      mesh.castShadow = true; mesh.receiveShadow = true;
      g.add(mesh);
    });
    // 摆在角色右前方
    g.position.set(0.72, 0, 0.32);
    av.modelRoot.add(g);
    props.set(spec.name, g);
    return g;
  }
  function clearProps() {
    const av = avOf(); const a = aiState();
    a.props = [];
    props.forEach((g) => { try { av && av.modelRoot && av.modelRoot.remove(g); } catch (e) {} });
    props.clear(); restoreProps(); saveNow(); toast('已清空 AI 生成的 3D 道具');
  }
  function removeProp(idx) {
    const a = aiState(); const spec = a.props[idx]; if (!spec) return;
    const av = avOf(); const g = props.get(spec.name);
    if (g && av && av.modelRoot) av.modelRoot.remove(g);
    props.delete(spec.name); a.props.splice(idx, 1); restoreProps(); saveNow();
  }
  async function import3DFile(blob, name) {
    const av = avOf(); if (!av || !av.modelRoot) { toast('3D 场景尚未就绪'); return false; }
    const lower = String(name || '').toLowerCase();
    let objPromise;
    try {
      if (/\.(glb|gltf)$/.test(lower)) {
        const loader = new T.GLTFLoader();
        objPromise = new Promise((res, rej) => {
          try { loader.parse(blob instanceof ArrayBuffer ? blob : blob, '', (gltf) => res(gltf.scene || gltf.scenes[0]), (e) => rej(e)); } catch (e) { rej(e); }
        });
      } else if (/\.obj$/.test(lower)) {
        const loader = new T.OBJLoader();
        const text = await blob.text();
        objPromise = Promise.resolve(loader.parse(text));
      } else { toast('直接导入仅支持 .glb / .gltf / .obj；其他 3D AI 模型文件请放到下方槽位并用推理接口生成'); return false; }
      const obj = await objPromise;
      if (!obj) throw new Error('模型为空');
      obj.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(obj); const size = new T.Vector3(); box.getSize(size);
      const maxD = Math.max(size.x, size.y, size.z) || 1;
      const s = 0.9 / maxD; obj.scale.multiplyScalar(s);
      obj.position.set(0.8 - box.min.x * s, 0, 0.3 - box.min.z * s);
      obj.name = 'imported-' + name;
      av.modelRoot.add(obj);
      props.set(obj.name, obj);
      toast('3D 模型已导入场景：' + name);
      const a = aiState(); a.saved.unshift({ id: '3d_' + Date.now().toString(36), name, slot: 'model3d', size: blob.size, at: Date.now(), imported: true });
      try { await idbPut(a.saved[0].id, blob); } catch (e) {}
      saveNow(); refresh();
      return true;
    } catch (e) { toast('3D 导入失败：' + (e.message || e)); return false; }
  }
  async function generate3D(prompt) {
    const a = aiState(); const sl = a.slots.model3d;
    if (sl.url) {
      toast('正在调用 3D AI 接口…');
      try {
        const r = await fetch(sl.url, { method: 'POST', headers: headersOf(sl), body: JSON.stringify({ prompt, model: sl.model || 'hunyuan3d', format: 'glb' }) });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const d = await r.json();
        const url = d.url || d.model_url || (d.data && d.data[0] && (d.data[0].url || (d.data[0].b64 && 'data:model/gltf-binary;base64,' + d.data[0].b64)));
        if (!url) throw new Error('接口未返回 GLB 地址');
        let blob;
        if (/^data:/.test(url)) { const b64 = url.split(',')[1]; const bin = atob(b64); const arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); blob = new Blob([arr], { type: 'model/gltf-binary' }); }
        else blob = await (await fetch(url)).blob();
        return await import3DFile(blob, (specName(prompt) || 'ai3d') + '.glb');
      } catch (e) { toast('3D AI 接口失败：' + (e.message || e) + '，已改用本地程序化造物'); }
    }
    return await propFromText(prompt);
  }
  function specName(prompt) { return String(prompt || '').replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '').slice(0, 8); }

  /* ---------------- 上传处理 ---------------- */
  const ACCEPT = '.gguf,.safetensors,.ckpt,.pt,.pth,.bin,.onnx,.ggml,.glb,.gltf,.obj,.fbx,.ply,.zip,.yaml,.json';
  let uploadSlot = 'chat';
  function triggerUpload(slot) {
    uploadSlot = slot || 'chat';
    let inp = $('#aiFileInput');
    if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.id = 'aiFileInput'; inp.style.display = 'none'; document.body.appendChild(inp); inp.addEventListener('change', onUploadChange); }
    inp.accept = ACCEPT; inp.value = ''; inp.click();
  }
  async function onUploadChange(e) {
    const files = Array.from(e.target.files || []); if (!files.length) return;
    e.target.value = '';
    const a = aiState();
    for (const file of files) {
      const name = file.name;
      const lower = name.toLowerCase();
      const slot = uploadSlot || 'chat';
      const id = 'up_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5);
      try {
        setLocalStatus('⏳ 正在把 <b>' + esc(name) + '</b>（' + fmtSize(file.size) + '）保存到本机仓库…');
        await idbPut(id, file);
        a.saved.unshift({ id, name, slot, size: file.size, at: Date.now(), source: '本地上传' });
        if (/\.(glb|gltf|obj)$/i.test(lower)) {
          await import3DFile(file, name);
        } else if (slot === 'chat' || /\.gguf$/i.test(lower)) {
          a.slots.chat.file = name;
          if (/\.gguf$/i.test(lower)) await loadLocalBlob(file, name, id, a.local.ctx);
          else { setLocalStatus('已保存 <b>' + esc(name) + '</b>：该格式需要对应推理后端（如 Ollama / llama.cpp）；GGUF 可直接在本机加载'); toast('文件已保存到本机仓库'); }
        } else if (slot === 'model3d') {
          a.slots.model3d.file = name;
          if (/\.gguf$|\.safetensors$|\.onnx$|\.ckpt$|\.pt$|\.pth$/i.test(lower)) { toast('3D 生成模型已保存：填入 3D AI 推理服务地址（Hunyuan3D / ComfyUI）后即可调用'); }
        } else {
          a.slots[slot] = Object.assign({}, a.slots[slot] || {}, { file: name });
          toast('模型文件已保存到 ' + slot + ' 槽位：' + name);
        }
        saveNow();
      } catch (err) { toast('保存失败：' + (err.message || err)); }
    }
    refresh();
  }

  /* ---------------- 面板 HTML ---------------- */
  const CURATED_3D = [
    ['Tencent-Hunyuan/Hunyuan3D-2', '腾讯混元 3D 2.0：单图/文字生成高精度带纹理 3D 网格（GLB）'],
    ['stabilityai/TripoSR', 'TripoSR：单张图片秒级生成 3D 网格，显存需求低'],
    ['Tencent/Hunyuan3D-1', '混元 3D 1.0：文/图生 3D 开源模型'],
    ['zhaoxiangzhang/InstantMesh', 'InstantMesh：单图生成带网格的 3D 模型'],
    ['stabilityai/stable-fast-3d', 'Stable Fast 3D：单图 0.5 秒生成带 UV 纹理 3D'],
    ['ashawkey/LGM', 'LGM：高分辨率多视角 3D 高斯/网格生成'],
    ['One-2-3-45/One-2-3-45', 'One-2-3-45：单图到 360° 3D 网格'],
    ['harryhe2/CharacterGen', 'CharacterGen：单图生成 A-pose 3D 角色，适合 AI 捏人'],
    ['makehumancommunity/makehuman', 'MakeHuman：开源参数化人体网格（可程序化捏身材）'],
    ['VAST-AI-Research/TripoSG', 'TripoSG：大型 rectified flow 3D 生成模型'],
    ['openai/shap-e', 'Shap-E：文本/图片生成 3D 网格（OpenAI 开源）'],
    ['0xSean/Stable-Dreamfusion', 'Stable Dreamfusion：文本到 3D NeRF/网格']
  ];
  function savedRows() {
    const a = aiState();
    if (!a.saved.length) return '<div class="ai-note">本机仓库还是空的</div>';
    return a.saved.slice(0, 30).map((m) => '<div class="ai-row ai-saved"><span class="ai-file-n">' + esc(m.name) + '</span><span class="ai-tag">' + esc(m.slot || '') + '</span><span>' + fmtSize(m.size) + '</span>' +
      (m.id === a.local.fileId && localReady ? '<span class="ai-tag ai-ok">已加载</span>' : (/\.gguf$/i.test(m.name) ? '<button class="btn" data-ai-act="local-load" data-id="' + esc(m.id) + '">加载</button>' : '')) +
      '<button class="btn danger" data-ai-act="saved-del" data-id="' + esc(m.id) + '">删</button></div>').join('');
  }
  function slotCard(key, title, hint, accept, placeholder) {
    const a = aiState(); const sl = a.slots[key] || {};
    return '<div class="ai-card"><div class="ai-card-t"><b>' + title + '</b><span>' + (sl.file ? '已上传：' + esc(sl.file) : '未上传模型') + '</span></div>' +
      '<div class="ai-note">' + hint + '</div>' +
      '<input class="ai-input" data-ai-slot="' + key + '" data-k="url" value="' + esc(sl.url) + '" placeholder="' + esc(placeholder || '接口地址，如 http://127.0.0.1:8188/prompt') + '">' +
      '<div class="ai-row"><input class="ai-input grow" data-ai-slot="' + key + '" data-k="key" value="' + esc(sl.key) + '" placeholder="API Key（本地服务可留空）"><input class="ai-input grow" data-ai-slot="' + key + '" data-k="model" value="' + esc(sl.model) + '" placeholder="模型名"></div>' +
      '<div class="ai-row"><button class="btn" data-ai-act="upload" data-slot="' + key + '">上传' + accept + ' 模型文件</button>' + (key === 'image' ? '<button class="btn" data-ai-act="test-image">测试生图</button>' : '') + '</div></div>';
  }
  function panelHtml() {
    const a = aiState(); const st = stOf(); const c = (st && st.chat) || {};
    const prov = a.provider;
    let h = '<div class="ai-panel">';
    // 1 本地模型
    h += '<div class="sec"><div class="sec-title">本机大模型 <span>上传 GGUF 直接在本机推理聊天 · 无需联网/API Key</span></div>';
    h += '<div class="ai-chips"><button class="chip ' + (prov === 'api' ? 'on active' : '') + '" data-ai-act="provider" data-v="api">内置 API</button>' +
      '<button class="chip ' + (prov === 'local' ? 'on active' : '') + '" data-ai-act="provider" data-v="local">本机 GGUF</button></div>';
    h += '<div id="aiLocalStatus" class="ai-status">' + (localReady ? '✅ 本机 GGUF 已加载：<b>' + esc(a.local.name) + '</b> · 上下文 ' + a.local.ctx : (a.local.name ? '⚪ 已选择 <b>' + esc(a.local.name) + '</b>（刷新后需要重新加载）' : '⚪ 未加载本机模型')) + '</div>';
    h += '<div class="ai-row"><button class="btn primary" data-ai-act="upload" data-slot="chat">上传 GGUF 并加载</button>' +
      (a.local.fileId ? '<button class="btn" data-ai-act="local-load" data-id="' + esc(a.local.fileId) + '">重新加载上次模型</button>' : '') +
      '<button class="btn" data-ai-act="local-unload">卸载</button></div>';
    h += '<div class="ai-note">支持任意 GGUF（Q4_K_M / Q4_0 推荐，手机建议 0.5B–3B、≤2GB）。推理使用 wllama（llama.cpp WASM）在本机运行；首次加载会编译 WASM，请耐心等待。上下文长度：<input class="ai-num" type="number" data-ai-act="ctx" value="' + (a.local.ctx || 2048) + '" min="512" max="8192" step="512"> tokens</div>';
    h += '<div class="ai-card"><div class="ai-card-t"><b>内置 API（OpenAI 兼容 / Ollama / LM Studio / DeepSeek）</b><span>' + (c.apiKey ? '已填 Key' : '未填 Key') + '</span></div>' +
      '<input class="ai-input" id="aiChatUrl" value="' + esc(c.apiUrl || '') + '" placeholder="https://api.deepseek.com/chat/completions 或 http://127.0.0.1:11434/v1/chat/completions">' +
      '<div class="ai-row"><input class="ai-input grow" id="aiChatKey" type="password" value="' + esc(c.apiKey || '') + '" placeholder="API Key（Ollama 可填 ollama 或留空）"><input class="ai-input grow" id="aiChatModel" value="' + esc(c.model || '') + '" placeholder="模型名，如 qwen2.5:7b / deepseek-chat"></div>' +
      '<div class="ai-row"><button class="btn primary" data-ai-act="save-chat">保存接口设置</button><button class="btn" data-ai-act="quick-api" data-v="ollama">Ollama</button><button class="btn" data-ai-act="quick-api" data-v="lmstudio">LM Studio</button><button class="btn" data-ai-act="quick-api" data-v="deepseek">DeepSeek</button></div></div>';
    h += '<div class="sec-title" style="margin-top:8px">本机模型仓库 <span>IndexedDB · 刷新/重开 APP 不丢</span></div>' + savedRows() + '</div>';

    // 2 多模态模型槽位
    h += '<div class="sec"><div class="sec-title">生图 / 视频 / 语音 / 3D 模型 <span>文件保存在本机；推理可接本地服务或 API</span></div>';
    h += slotCard('image', '🎨 生图模型', '上传 .safetensors/.ckpt 模型文件保存到本机；填 A1111 / ComfyUI / OneAPI 生图地址后，聊天框说「画一张 …」直接发图。', '.safetensors/.ckpt', '生图接口，如 http://127.0.0.1:7860/sdapi/v1/txt2img 或 OneAPI /v1/images/generations');
    h += slotCard('video', '🎬 视频模型', '上传视频模型权重；填视频生成 HTTP 接口（返回 JSON 含 url / video_url）。聊天框说「生成视频：…」直接把视频发进聊天框。', '.safetensors/.gguf/.onnx', '视频接口地址，如 http://127.0.0.1:8189/generate');
    h += slotCard('tts', '🔊 语音模型', '上传语音模型/参考音频；填 GPT-SoVITS 等 TTS 接口后，开启自动朗读会用该接口念聊天回复（与设置里的语音接口同步）。', '.ckpt/.safetensors/.wav', 'TTS 接口地址，如 http://127.0.0.1:9880/tts');
    if (a.slots.tts && a.slots.tts.url && st && st.chat && st.chat.tts) { st.chat.tts.url = a.slots.tts.url; }
    h += slotCard('model3d', '🧊 3D AI 生成模型', '上传 3D 生成模型/权重（Hunyuan3D、TripoSR、InstantMesh 等）；填 3D 推理接口后，在下方输入描述即可生成 GLB 并导入场景。', '.gguf/.safetensors/.onnx', '3D 接口地址（返回 {url:"xxx.glb"}）');
    h += '</div>';

    // 3 Hugging Face 搜索
    h += '<div class="sec"><div class="sec-title">Hugging Face 模型搜索 <span>搜到即下载 · 国际源失败自动切 hf-mirror 国内镜像</span></div>';
    h += '<div class="ai-row"><input class="ai-input grow" id="aiHfQuery" value="' + esc(a.hf.q || '') + '" placeholder="搜索：qwen 1.5b gguf / flux / hunyuan3d …"><select class="ai-input" id="aiHfTask">' +
      [['chat', '聊天 GGUF'], ['image', '生图'], ['video', '视频'], ['tts', '语音'], ['model3d', '3D 生成']].map(([v, l]) => '<option value="' + v + '" ' + (a.hf.task === v ? 'selected' : '') + '>' + l + '</option>').join('') +
      '</select><button class="btn primary" data-ai-act="hf-search">搜索</button></div>';
    h += '<div id="aiHfResults" class="ai-hf">' + (hfResults.length ? '' : '<div class="ai-note">输入关键词后点搜索；聊天 GGUF 可直接下载并加载到本机模型。</div>') + '</div></div>';

    // 4 AI 3D 工坊
    h += '<div class="sec"><div class="sec-title">AI 捏脸 / 捏身材 <span>45 个部位 × 10 轴 · 大模型直接输出参数并应用</span></div>';
    h += '<textarea class="ai-ta" id="aiSculptPrompt" placeholder="描述想要的长相/身材，例如：高冷少年感，高鼻梁薄唇、窄腰、宽肩、肌肉线条明显，银发蓝眼"></textarea>';
    h += '<div class="ai-chips">' + ['高冷少年感：银发蓝眼、窄脸、高鼻梁、薄唇', '肌肉猛男：宽肩、胸肌、粗壮手臂和大腿、窄腰', '日系少年：少年感清瘦、圆脸大眼、黑短发', '御姐：瓜子脸、细长眼、丰满唇、细腰长腿'].map((s) => '<button class="chip" data-ai-act="sculpt-fill" data-v="' + esc(s) + '">' + esc(s.split('：')[0]) + '</button>').join('') + '</div>';
    h += '<div class="ai-row"><button class="btn primary" data-ai-act="ai-sculpt">AI 直接捏（捏脸 + 身材）</button><button class="btn" data-ai-act="sculpt-reset">重置 AI 五官/身材参数</button></div><div id="aiSculptStatus" class="ai-note"></div>';
    h += '<div class="sec-title" style="margin-top:10px">AI 造物 · 道具 / 家具 / 服装 / 3D 模型</div>';
    h += '<textarea class="ai-ta" id="aiPropPrompt" placeholder="描述想生成的东西，例如：一盏暖光落地灯 / 木质书桌和椅子 / 一只橘猫 / 皇冠 / 机器人"></textarea>';
    h += '<div class="ai-chips">' + ['暖光落地灯', '木质书桌', '橘猫', '皇冠', '机器人', '沙发'].map((s) => '<button class="chip" data-ai-act="prop-fill" data-v="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>';
    h += '<div class="ai-row"><button class="btn primary" data-ai-act="ai-prop">AI 生成 3D 并放进房间</button><button class="btn" data-ai-act="upload" data-slot="model3d">上传 GLB / OBJ 直接导入</button><button class="btn" data-ai-act="clear-props">清空造物</button></div>';
    h += '<div id="aiPropList"></div></div>';

    // 5 开源 3D 项目
    h += '<div class="sec"><div class="sec-title">开源 3D / 捏人项目 <span>可下载部署后填到上方 3D 接口，或直接打开原项目</span></div>';
    h += CURATED_3D.map(([repo, desc]) => '<div class="ai-row ai-repo"><a target="_blank" rel="noopener" href="https://huggingface.co/' + repo + '"><b>' + esc(repo.split('/').pop()) + '</b></a><span>' + esc(desc) + '</span><button class="btn" data-ai-act="hf-repo" data-repo="' + esc(repo) + '">搜同款</button></div>').join('');
    h += '<div class="ai-note">GitHub 原项目：TripoSR / InstantMesh / Hunyuan3D / Stable-Fast-3D / CharacterGen / MakeHuman。面板已把它们做成标准「3D 接口 + 模型槽位」，填服务地址即可在聊天/捏脸里直接调用；GLB/OBJ 上传即可放进当前房间。</div></div>';

    h += '<div class="ai-note">说明：本页所有文件只存在你本机 IndexedDB，不上传云端。本机 GGUF 为真实离线推理；扩散/视频/语音/3D 大模型需要对应本地推理服务（Ollama、ComfyUI、A1111、GPT-SoVITS、Hunyuan3D 等），应用负责模型管理与接口/聊天联动。</div>';
    h += '</div>';
    setTimeout(restoreProps, 0);
    return h;
  }

  /* ---------------- 事件 ---------------- */
  async function act(name, t, e) {
    const a = aiState(); const st = stOf();
    if (!a || !st) return;
    if (name === 'provider') {
      a.provider = t.dataset.v;
      if (a.provider === 'local' && !localReady && a.local.fileId) await loadSavedModelLocal(a.local.fileId);
      saveNow(); refresh(); toast(a.provider === 'local' ? '已切换到本机 GGUF 推理' : '已切换到内置 API 接口');
    } else if (name === 'upload') { triggerUpload(t.dataset.slot); }
    else if (name === 'local-load') {
      await loadSavedModelLocal(t.dataset.id);
    } else if (name === 'local-unload') {
      try { if (wl && wl.exit) wl.exit(); } catch (e2) {}
      localReady = false; a.local.loaded = false; if (a.provider === 'local') a.provider = 'api';
      saveNow(); refresh(); toast('已卸载本机模型');
    } else if (name === 'save-chat') {
      st.chat.apiUrl = ($('#aiChatUrl') || {}).value || st.chat.apiUrl;
      st.chat.apiKey = ($('#aiChatKey') || {}).value || '';
      st.chat.model = ($('#aiChatModel') || {}).value || st.chat.model;
      a.provider = 'api'; saveNow(); refresh(); toast('聊天接口已保存');
    } else if (name === 'quick-api') {
      const v = t.dataset.v;
      const P = { ollama: { apiUrl: 'http://127.0.0.1:11434/v1/chat/completions', model: 'qwen2.5:7b' }, lmstudio: { apiUrl: 'http://127.0.0.1:1234/v1/chat/completions', model: 'local-model' }, deepseek: { apiUrl: 'https://api.deepseek.com/chat/completions', model: 'deepseek-chat' } };
      const q = P[v]; if (q) { st.chat.apiUrl = q.apiUrl; st.chat.model = q.model; a.provider = 'api'; saveNow(); refresh(); toast('已填入 ' + v + ' 接口，请确认 Key 后保存'); }
    } else if (name === 'hf-search') {
      await hfSearch();
    } else if (name === 'hf-files') {
      await hfListFiles(t.dataset.repo, t.dataset.task);
    } else if (name === 'hf-download') {
      await hfDownload(t.dataset.repo, t.dataset.file, t.dataset.task, t);
    } else if (name === 'hf-repo') {
      a.hf = { q: t.dataset.repo.split('/').pop(), task: 'model3d' };
      const q = $('#aiHfQuery'); if (q) q.value = a.hf.q;
      const sel = $('#aiHfTask'); if (sel) sel.value = 'model3d';
      await hfSearch(); toast('已切到 3D 模型搜索：' + a.hf.q);
    } else if (name === 'sculpt-fill') {
      const ta = $('#aiSculptPrompt'); if (ta) ta.value = t.dataset.v;
    } else if (name === 'ai-sculpt') {
      const ta = $('#aiSculptPrompt'); await sculptFromText(ta ? ta.value : '');
    } else if (name === 'sculpt-reset') {
      st.look.fine = {}; const av = avOf(); if (av) { av.fineTune = st.look.fine; try { av.applyFineTune(); } catch (e2) {} }
      saveNow(); const s = $('#aiSculptStatus'); if (s) s.textContent = '已重置五官/身材精细参数（发型、衣服、肤色不受影响）';
      toast('已重置 AI 捏脸/身材参数');
    } else if (name === 'prop-fill') {
      const ta = $('#aiPropPrompt'); if (ta) ta.value = t.dataset.v;
    } else if (name === 'ai-prop') {
      const ta = $('#aiPropPrompt'); const prompt = ta ? ta.value : '';
      if (a.slots.model3d && a.slots.model3d.url) await generate3D(prompt); else await propFromText(prompt);
    } else if (name === 'generate-3d') {
      const ta = $('#aiPropPrompt'); await generate3D(ta ? ta.value : '');
    } else if (name === 'clear-props') { clearProps(); }
    else if (name === 'prop-del') { removeProp(Number(t.dataset.idx)); }
    else if (name === 'saved-del') {
      const id = t.dataset.id; await idbDel(id); a.saved = a.saved.filter((x) => x.id !== id);
      if (a.local.fileId === id) { a.local.fileId = ''; a.local.name = ''; }
      refresh(); toast('已从本机仓库删除');
    } else if (name === 'test-image') {
      const r = await testImageEndpoint(); toast(r.err || '生图接口测试已发送到聊天框');
    }
  }
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('[data-ai-act]') : null;
    if (!t) return;
    const name = t.getAttribute('data-ai-act');
    if (name === 'ctx') return;
    e.preventDefault();
    act(name, t, e).catch((err) => toast('操作失败：' + (err && err.message ? err.message : err)));
  }, false);
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t) return;
    const a = aiState();
    if (t.getAttribute && t.getAttribute('data-ai-act') === 'ctx') {
      a.local.ctx = clamp(Number(t.value) || 2048, 512, 8192); saveNow(); toast('上下文长度已设为 ' + a.local.ctx + '（重新加载模型后生效）');
    } else if (t.getAttribute && t.getAttribute('data-ai-slot')) {
      const k = t.getAttribute('data-k'); const s = t.getAttribute('data-ai-slot');
      a.slots[s] = a.slots[s] || {}; a.slots[s][k] = t.value;
      if (s === 'tts' && k === 'url' && stOf().chat && stOf().chat.tts) stOf().chat.tts.url = t.value;
      saveNow();
    }
  }, false);

  /* 暴露接口 */
  global.__v3ai = {
    aiState, chat, hasProvider, handleCommand, decorateMsg, pushMedia, localChat, loadLocalBlob, loadSavedModelLocal,
    sculptFromText, propFromText, generate3D, import3DFile, generateImage, generateVideo, testImageEndpoint,
    panelHtml, isLocalReady: () => localReady, isWllamaLoading: () => wlLoading, hfSearch, act
  };
  global.__aiPanelHtml = panelHtml;
  // 启动后恢复已保存的 3D 造物与模型
  let booted = false;
  const iv = setInterval(() => {
    if (booted) return;
    const av = avOf(); if (!av || !av.ready) return;
    booted = true; clearInterval(iv);
    setTimeout(() => { try { const a = aiState(); a.props.forEach((p) => buildProp(p)); restoreProps(); } catch (e) {} }, 1500);
  }, 400);
})(window);

