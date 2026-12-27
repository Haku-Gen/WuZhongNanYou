# 屋中男友 v3.0.0 · 巳泷融合版

《代号757 / LingChat》官方资源与自研《屋中男友》深度融合的单软件版本：一套界面、官方模型/动作/骨骼/场景/捏脸/画质/DLC，加上本地大模型与 AI 工坊。

## 直接玩

- **网页在线版（GitHub Pages）**：https://haku-gen.github.io/WuZhongNanYou/
  - 根目录 `index.html` 即游戏本体，官方 `body_morph.glb` 因 GitHub 单文件 100MB 限制拆成 3 片（`models/orig/body_morph.glb.part1~3`），页面启动时自动合并，无需手动操作。
- **APK 下载**：https://github.com/Haku-Gen/WuZhongNanYou/releases/latest
- **单文件 HTML（离线测试 / 发给其他 AI 修改）**：见 Release 附件 `WuZhongNanYou-v3.0-single.html`（内嵌全部模型、贴图、wllama WASM，双击即可离线打开）。

## v3.0.0 内容

### 人物 / 捏脸 / 捏身材
- 官方模型与默认外观：黑短发、官方贴图眉睫、蓝色虹膜渐变、小麦肤、白衬衫黑领带；官方 69 条动作全部沿用官方骨骼。
- 眉 / 睫 / 头发随 morph 与精细五官位移同步（`applyFaceFollowers`）。
- **全身 45 个部位 × 10 轴**：眉 4 + 眼 8 + 鼻 5 + 唇口 8 + 轮廓 9 + **身材 11**（颈、肩、胸、腰、胯、上臂、前臂、手、大腿、小腿、脚）；每个部位都有位置 X/Y/Z、旋转 X/Y/Z、缩放 X/Y/Z + 等比（`js/patch200.js` FINE2）。
- **涂抹选区捏法**：`人物 → 部位微调 → 自定义选区 → 涂抹选区`，按住角色表面涂抹，涂过的地方权重最高并平滑过渡，松开后自动成选区；Shift/Alt/Ctrl 涂抹可擦除。
- **选区外圈 Gizmo**（`js/v3pro.js`，默认开启，可一键关闭恢复原版）：
  - 红/绿/蓝三个十字交叉圆环：左右（Y）/上下（X）/前后（Z）旋转；
  - 红/绿/蓝直角坐标轴：沿轴拖动平移，拖轴末端方块沿轴缩放；
  - 中间黄心：在屏幕平面内自由拖动所选区域；
  - 点选区线框选中，点空白取消选中；面板滑块实时同步。
  - 关闭「外圈坐标轴」即回到原版简单线框；选区/涂抹数据保留，可随时「显示选区」或「取消选中」。

### AI 工坊 / 酒馆 / 本地大模型（`js/v3ai.js`）
- 左侧 `AI 工坊` 面板：
  - **本机 GGUF**：上传 `.gguf`（推荐 Q4_K_M/Q4_0，手机 0.5B–3B）→ 用 **wllama（llama.cpp WASM）** 在本机离线推理聊天；模型 Blob 存在 IndexedDB，刷新/重开不丢，可重新加载；上下文长度可调。
  - **内置 API / Ollama / LM Studio / DeepSeek** 一键切换；聊天标题改为「巳泷酒馆 · 奈岐」，保留预设、世界书、表情/动作标签、TTS 朗读。
  - **Hugging Face 搜索**：按聊天 GGUF / 生图 / 视频 / 语音 / 3D 过滤，搜到即列文件；GGUF 选 Q4_K_M 优先，下载后自动加载；国际源失败自动切 `hf-mirror.com`。
  - **多模态模型槽位**：生图 / 视频 / 语音 / 3D 模型均可上传保存到本机仓库，并填对应推理接口（OpenAI 兼容生图、A1111 `sdapi/v1/txt2img`、ComfyUI、GPT-SoVITS、任意返回 `url` 的视频/3D 接口）。
  - 聊天命令：`画一张 …` → 生图并直接发到聊天框；`生成视频：…` → 视频直接发到聊天框；开启自动 TTS 后回复会朗读。
  - **AI 捏脸/捏身材**：输入自然语言描述（或点快捷人设），大模型输出 JSON 参数并直接应用 45 部位×10 轴；未配置模型时用本地关键词规则兜底。
  - **AI 造物**：描述家具/道具/服装 → 大模型生成几何体组合 JSON → 直接放进房间；也可上传 `.glb/.gltf/.obj` 直接导入场景；支持 3D AI 接口（Hunyuan3D / TripoSR / InstantMesh 等）返回 GLB 后导入。
  - 内置开源 3D/捏人项目入口：Hunyuan3D-2/1、TripoSR、InstantMesh、Stable-Fast-3D、CharacterGen、MakeHuman、TripoSG、LGM、One-2-3-45、Shap-E 等。

### 其它
- 保留官方 3 场景、DLC 资源面板、画质/灯光面板、双源下载回退、更新检测弱提醒。
- 单文件 HTML：内嵌 zip（fflate 解压 + fetch/XHR 拦截为 Blob URL），wllama 走内嵌 Blob 模块，离线全功能可用。

## 本地开发

```bash
python3 -m http.server 8812
# 打开 http://127.0.0.1:8812/
```

目录：`index.html` 入口；`js/avatar.js` 官方模型管线；`js/patch135.js` 选区基座；`js/patch137.js` 头发/修补；`js/patch200.js` 五官/身材 10 轴与画面资源面板；`js/v3pro.js` 涂抹选区+Gizmo；`js/v3ai.js` AI 工坊/本机 GGUF/3D 造物；`js/vendor/wllama/` 本机推理 WASM。

## 版本
- v3.0.0 (versionCode 300)：重做官方外观、45 部位 10 轴、涂抹选区、十字外圈+坐标轴 Gizmo、AI 工坊、本机 GGUF、HF 下载、AI 捏脸/造物、单文件 HTML、APK。
