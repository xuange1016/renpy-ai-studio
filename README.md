# ✨ Ren'Py AI Studio

> 🎮 **零代码创作你的视觉小说** —— 面向创作者的可视化 Ren'Py 编辑器，支持 AI 辅助写作

[快速开始](#快速开始)`·` [功能特性](#功能特性)`·` [截图展示](#截图展示)`·` [技术栈](#技术栈)`·` [开发计划](#开发计划)

---

## 🌟 项目简介

**Ren'Py AI Studio** 是一款本地化的可视化视觉小说编辑器，让**零编程基础**的用户也能轻松制作 Galgame/AVG 游戏。

无需记忆 Ren'Py 脚本语法，通过**拖拽式画布编辑**完成角色、场景、对话、分支的设计，一键导出标准 Ren'Py 工程。

```
🎨 所见即所得 → 🖱️ 拖拽编辑 → 🚀 一键导出 → 🎮 立即畅玩
```

## 🚀 快速开始

### 下载与运行

```bash
# 克隆项目
git clone https://github.com/xuange1016/renpy-ai-studio.git
cd renpy-ai-studio

# 安装依赖
npm install

# 启动开发模式
npm run dev
```

### 创建你的第一个视觉小说

1. **创建项目** —— 填写标题和作者
2. **导入素材** —— 背景图、角色立绘、背景音乐
3. **设置角色** —— 配置角色名、显示名称和颜色
4. **编排场景** —— 拖拽节点设计剧情流程
5. **预览&导出** —— 一键生成 Ren'Py 工程

📖 详细教程 → 查看 [操作手册](./docs/操作手册.md)

---

## ✨ 功能特性

| 功能 | 描述 | 状态 |
|------|------|------|
| 🎨 **可视化编辑** | 画布拖拽式节点编辑，实时预览布局 | ✅ v0.1.0 |
| 👤 **角色管理** | 角色绑定立绘、文字颜色、变量名 | ✅ v0.1.0 |
| 🖼️ **素材库** | 支持背景、立绘、音频导入与分类 | ✅ v0.1.0 |
| 🌳 **分支叙事** | 对话节点 + 选项分支，可视化流程图 | ✅ v0.1.0 |
| 📐 **立绘控制** | 拖动定位、缩放、图层、入场动画 | ✅ v0.1.0 |
| 🎬 **转场动画** | 20+ 种预设动画（淡入、滑动、晃动等） | ✅ v0.1.0 |
| 🤖 **AI 辅助** | OpenAI 兼容接口，自动生成剧情草稿 | ✅ v0.1.0 |
| 📦 **一键导出** | 生成标准 Ren'Py 项目文件结构 | ✅ v0.1.0 |
| 🎁 **本地打包** | 调用本机 Ren'Py SDK 生成发行版 | ✅ v0.1.0 |

### 🎥 核心概念

```
项目 (Project)
  ├── 角色 (Character)
  ├── 素材 (Asset) → 背景 / 立绘 / 音频
  └── 场景 (Scene) → 场景背景 + 节点链
          ├── 对话节点 (DialogueNode) → 说话人 + 文本 + 立绘布局 + 转场
          └── 选项节点 (ChoiceNode) → 分支选项 + 跳转目标
```

---

## 📸 截图展示

> 💡 *截图将在 v0.2.0 版本更新，欢迎星标关注最新进展！*

### 主界面布局

```
┌─────────────────────────────────────────────────────────────────────┐
│  [菜单栏]  [项目名称]                      [AI面板] [设置] [预览/导出]│
├──────────┬──────────────┬──────────────────────────┬────────────────┤
│          │              │                          │                │
│  角色    │              │     🎨 画布编辑器         │    属性面板     │
│  管理    │   🏞️ 素材库  │                          │    └── 节点设置 │
│          │   ├── 📁 背景│       [场景背景]          │    └── 角色配置 │
│          │   ├── 🧍 立绘│                          │    └── 转场/动画 │
│  场景    │   └── 🎵 音频│     [立绘A]  [立绘B]      │                │
│  列表    │              │        可拖拽摆放         │    节点树预览   │
│          │              │                          │    └── 流程图   │
│          │              │   [对话输入框]            │                │
│          │              │   [分支选项编辑器]        │    发行设置     │
└──────────┴──────────────┴──────────────────────────┴────────────────┘
```

### 动画效果一览

| 效果 | 名称 | 用途 |
|------|------|------|
| ✨ | 柔和溶解 (dissolve) | 日常对话过渡 |
| 🌙 | 淡入淡出 (fade) | 时间/场景切换 |
| ➡️ | 从右滑入 (moveinright) | 角色登场 |
| 💥 | 短促抖动 (shake) | 惊吓、冲击 |
| 🔍 | 轻微推近 (zoomin) | 强调、特写 |

---

## 🛠️ 技术栈

![Electron](https://img.shields.io/badge/Electron-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Ren'Py](https://img.shields.io/badge/Ren'Py-FF7F7F?logo=renpy&logoColor=white)

- **🖥️ 主进程**: Electron (桌面应用框架)
- **⚛️ 渲染进程**: React 18 + TypeScript
- **⚡ 构建工具**: Vite (极速开发体验)
- **🔧 测试**: Vitest (单元测试)
- **📝 目标引擎**: Ren'Py (视觉小说引擎)

---

## 📦 项目导出

导出的 Ren'Py 项目包含：

```
output/
├── game/
│   ├── script.rpy        # 主脚本文件（自动生成的对话和分支）
│   ├── images/           # 立绘图片
│   ├── bg/               # 背景图片
│   ├── audio/            # 音乐和音效
│   └── characters.rpy    # 角色定义
├── project.json          # 工程配置文件
└── renpy-project/        # 可直接用 Ren'Py 启动器打开
```

---

## 🗓️ 开发计划

| 版本 | 目标功能 | 预计时间 |
|------|----------|----------|
| ✅ **v0.1.0** | 可视化编辑、基础导出、AI辅助 | 当前版本 |
| 🚧 v0.2.0 | 撤销/重做、自动保存、预览模式 | 待定 |
| 📝 v0.3.0 | 变量系统、多语言支持、主题切换 | 待定 |
| 🎯 v1.0.0 | 素材商城、音效可视化、多平台导出 | 待定 |

---

## 🤝 参与贡献

本项目处于 MVP 阶段，欢迎提出 Issue 或 PR！

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

---

## 📄 许可证

MIT License - 详见 [LICENSE](./LICENSE) 文件

---

## 🙏 致谢

- [Ren'Py](https://www.renpy.org/) — 强大的视觉小说引擎
- [Electron](https://www.electronjs.org/) — 跨平台桌面应用框架
- [React](https://react.dev/) — 出色的 UI 库

---

<p align="center">
  ⭐ 如果这个项目对你有帮助，请给个 Star 支持一下！
  <br>
  <a href="https://github.com/xuange1016/renpy-ai-studio">GitHub 仓库</a>
</p>
