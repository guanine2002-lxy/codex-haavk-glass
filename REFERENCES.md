# HAAVK 版的来源与改动

本页区分实际采用的代码、视觉参考和录屏配音。项目仅供个人定制，与 OpenAI、游戏发行方及视频作者没有隶属或合作关系。

## 采用的代码

| 来源 | 采用范围与改动 |
| --- | --- |
| SuperSgdk 的 [codex-liquid-glass，提交 a03a8d0](https://github.com/SuperSgdk/codex-liquid-glass/tree/a03a8d059f97668955a09766ca8cee8f2d6f1ce8) | 使用其 Codex 界面适配、流体背景、玻璃材质、设置、加载器和测试框架。本版改写装饰层、首次进入与重播逻辑、标志设置和相关测试，增加独立 Windows 启动器与单文件预览。 |
| SuperSgdk 的 [DSH-Liquid-Glass-Theme，提交 98d2873](https://github.com/SuperSgdk/DSH-Liquid-Glass-Theme/tree/98d2873334ce42e5cb26b5031165207d040645b1) | 经上述项目继承流体渲染器的 TypeScript 封装、调色、交互、气泡和浮游装饰。GLSL 与网格实现的演变见[上游核心说明](work/liquid-src/src/core/PROVENANCE.txt)。 |
| John Wu（WYH66666666）的 [Aqua / DSH-Transparent-UI-Plugin](https://github.com/WYH66666666/DSH-Transparent-UI-Plugin/tree/d94431a95bd147c11ef3fe95fa1915d1e96b028b) | 上游记录的早期来源。保留作者署名及 [Cyber-Yu-Git 的贡献记录](NOTICE)，包括隐藏画布时的处理。 |

代码沿用 [AGPL-3.0-only](LICENSE)，原始声明保存在 [work/liquid-src/NOTICE](work/liquid-src/NOTICE)。声明中提到的上游旧图形和对应点阵没有收录。构建工具 esbuild（MIT）和 TypeScript（Apache-2.0）由包管理器安装，各自许可证随依赖提供。

## 徽记、开场和录屏

- **徽记与字标**根据项目使用者提供的 1028 × 820 哈夫克标志截图手工描摹。见[轮廓坐标与色彩](work/liquid-src/src/decorations/haavk-shape.ts)和[粒子采样](work/liquid-src/src/decorations/haavk-mark.ts)。原始图片未打包。标志、游戏美术和商标权益归各自权利人。
- **开场动作**参考 [B 站视频 BV1zQ6gBfE4K](https://www.bilibili.com/video/BV1zQ6gBfE4K/) 的徽记出现、轮廓与光扫节奏。[opening.ts](work/liquid-src/src/decorations/opening.ts) 通过带符号距离场、WebGL 2 和 Canvas 2D 绘制。原视频、配乐和视频帧未嵌入。
- **桌面动态背景的展示方式**参考 [RICEDO 的抖音演示](https://www.douyin.com/video/7694543062169615717)。本版使用上表的流体代码，没有导入演示视频或其他皮肤包。
- **本地有声演示的播报**取自[铃声多多用户投稿《信息予你无限relink重塑未来》](https://shoujiduoduo.com/ioshelp2_330066150.html)，采用结尾为「欢迎使用 Relink 超感脑机」的版本。投稿的原始录制者和官方身份未核实。音频仅用于先前的本地演示，仓库不分发音轨或成片。
- **模拟桌面**由[演示渲染器](movie/README.md)用示例文字与上游预览图标绘制。Windows 指针由 [Extract.cs](movie/pointer/Extract.cs) 在使用者本机读取，仓库未打包系统光标资源。

本页链接用于说明出处。代码许可不包含第三方标志、语音、视频及其他素材的再授权。
