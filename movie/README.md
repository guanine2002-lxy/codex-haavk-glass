# HAAVK 模拟录屏

WebGL 2 与 Canvas 2D 离线渲染，默认 1920 × 1080、60 fps、672 帧。模拟窗口使用示例文本，不读取 Codex 对话，也不录制桌面。

在 Windows x64 上使用 Node.js 24、PowerShell 7、.NET Framework 和带 libx264 的 FFmpeg。先在仓库根目录运行以下命令。

```powershell
./movie/prepare.ps1
node movie/export-ui.mjs (Get-Command ffmpeg.exe).Source
```

1. 准备脚本从本机 Windows 标准光标方案读取箭头、文本和手形资源及热点，随后按 [layout.json](layout.json) 组合渲染器。它不会更改光标方案。非标准的动画光标可能需要另行适配。
2. 服务器只监听本机回环地址。在支持 WebGL 2 的浏览器中打开终端列出的 `/pilot` 地址即可检查抽帧，输出位于 `movie/proof/`。
3. 等抽帧结束，打开同一次启动给出的 `/full` 地址。保持页面打开直到显示完成，成片写入 `movie/HAAVK-Relink.mp4`。已有文件不会被覆盖。再次导出前先改名或修改配置中的 `dest`。

默认导出无声视频。需要配音时可在启动导出服务前自行放入有使用权的 AAC 音轨 `movie/relink.m4a`，建议对齐至 11.2 秒。导出器不会在线下载音频。音轨、成片和本机生成的光标文件已在 Git 中忽略。

[draw.js](draw.js) 负责粒子和绘制工具，[motion.js](motion.js) 控制鼠标轨迹、网格与玻璃效果，[shell.js](shell.js) 绘制窗口，[render.js](render.js) 组合转场并输出帧。修改后重新运行准备脚本。
