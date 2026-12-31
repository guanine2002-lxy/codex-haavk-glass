# Codex · HAAVK 液态玻璃

为 Windows 版 Codex 制作的个人皮肤。启动时，蓝白色徽记在黑底上聚合，随后淡入聊天区的粒子背景。移动鼠标可以拨开粒子，移开后粒子会回到原位。开场用 WebGL 2 绘制，聊天标志用 Canvas 2D 绘制，流体背景实时运行。

**当前版本为 `haavk-20261231.1`。** 桌面皮肤的开场约 5.35 秒，默认无声。11.2 秒的模拟录屏是独立的演示工程。

## 从哪里开始

| 目标 | 文件 |
| --- | --- |
| 修改标志、粒子采样和开场 | [haavk-shape.ts](work/liquid-src/src/decorations/haavk-shape.ts) · [haavk-mark.ts](work/liquid-src/src/decorations/haavk-mark.ts) · [opening.ts](work/liquid-src/src/decorations/opening.ts) |
| 修改流体着色器与配色 | [fluid-shader.ts](work/liquid-src/src/core/fluid-shader.ts) · [fluid-tones.ts](work/liquid-src/src/core/fluid-tones.ts) |
| 修改设置面板或加载逻辑 | [panel.ts](work/liquid-src/src/skin/panel.ts) · [runtime.ts](work/liquid-src/src/skin/runtime.ts) · [Windows 启动器](work/Glass.cs) |
| 重绘启动到聊天的演示 | [模拟录屏](movie/README.md) |
| 查阅参考、上游提交和许可 | [来源与改动记录](REFERENCES.md) |

## 构建和预览

推荐 Windows x64、PowerShell 7、Node.js 24、pnpm 11 和 .NET Framework 4.8。克隆后，在仓库根目录运行以下命令。

```powershell
Set-Location work/liquid-src
pnpm install --frozen-lockfile
Set-Location ../..
./build.ps1 -PreviewOnly
```

用浏览器打开 `outputs/哈夫克预览.html`。预览在独立的示例页面中运行，设置和实际客户端分开保存。此步骤会运行类型检查、构建与单元测试。只需要预览时可以停在这里。

### 桌面入口

运行 `./build.ps1` 生成 `outputs/CodexGlass.exe`、`outputs/LiquidGlass/` 以及预览文件。脚本只做启动器自检，不启动 Codex，也不替换原快捷方式。请保留生成的目录结构。

1. 启动器核验 Node.js、加载脚本和运行包的 SHA-256。当前代码固定了 Windows 默认安装路径下的 Node.js 24.18.0 x64 版本。不同版本需先确认安装来源和摘要，再调整 [Glass.cs](work/Glass.cs) 中的固定值并重新构建。修改运行时代码时同步更新 `buildId`。
2. 从托盘完全退出正在运行的应用，再打开 `outputs/CodexGlass.exe`。也可为它单独建立快捷方式。用原入口重新启动即可回到常规界面。
3. 按 **Ctrl + Alt + Shift + G** 调节流体颜色、玻璃材质、标志大小和不透明度。单击或按 **Esc** 跳过开场。系统开启减少动画时会停用自动开场及粒子拨散。

> 专用入口在本次运行期间启用 `127.0.0.1:9223` 调试连接。其他本机程序可能通过该端口查看或控制客户端。请只在可信设备上使用，完全退出应用后连接才会关闭。换用普通入口前请先退出应用。

[手动构建说明](work/BUILD.md)列出了编译步骤。仓库只收录哈夫克版本，主入口为 `outputs/CodexGlass.exe`。

## 来源及使用范围

主皮肤基于 [SuperSgdk/codex-liquid-glass 的 a03a8d0 版本](https://github.com/SuperSgdk/codex-liquid-glass/tree/a03a8d059f97668955a09766ca8cee8f2d6f1ce8)，保留 [AGPL-3.0-only](LICENSE) 和 [来源声明](NOTICE)。本版改动涉及徽记、开场、交互、配置、Windows 启动器和离线预览。徽记按用户提供的图片描绘，动作参考[开场视频](https://www.bilibili.com/video/BV1zQ6gBfE4K/)。本项目与应用及游戏官方无关。代码许可不授予商标、标志或第三方素材的独立使用权。

各文件的来源、引用和改动详见 [REFERENCES.md](REFERENCES.md)，包括流体效果、动画参考和演示配音。主皮肤没有音频依赖，也不会从参考站点加载内容。

仓库保留源码、依赖锁文件和使用示例文本的预览页面。安装包、依赖目录、运行日志、原始截图、平台音频、导出视频和本机光标位图不随源码提交。
