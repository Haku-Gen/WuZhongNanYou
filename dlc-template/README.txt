屋中男友 · DLC 扩展包制作说明
================================
1. 新建文件夹，里面放 manifest.json 和素材（图片建议 jpg/webp，宽 1600px 以上）。
2. manifest.json 字段：
   id         必填，仅字母/数字/下划线/短横线，最长 40 字符（解压目录名）
   name       显示名称
   version    版本号
   author     作者
   description 说明
   preview    可选，包内预览图相对路径
   scenes     可选，场景数组，每项：
       id / name / description / bg（包内图片路径）
       audio（可选，包内音频路径）/ audioVolume（可选，0~1）
       light（可选：fusion / official / soft / cinematic）
3. 把 manifest.json 和素材一起压缩成 zip（manifest.json 位于 zip 根目录，或只套一层文件夹）。
4. 在 App 左侧「资源」面板 → DLC 扩展包 → 导入 DLC，选择 zip。
5. 导入后扩展场景会自动出现在「场景」面板，同时保留官方三大场景与全部人物设置。
