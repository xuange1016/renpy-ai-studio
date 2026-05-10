# Ren'Py AI Studio

面向零编程基础用户的本地视觉小说制作工具 MVP。它提供可视化项目编辑、素材导入、人物和对话管理、画布拖拽摆放、AI 剧情草稿，以及导出 Ren'Py 项目和调用本机 Ren'Py SDK 打包发行版的能力。

## 运行

```bash
npm install
npm run dev
```

## 验证

```bash
npm run typecheck
npm test
npm run build
```

## 首版工作流

1. 在左侧设置项目标题、角色和场景。
2. 在素材库导入背景图或角色立绘。
3. 点击背景素材设置当前场景背景，点击立绘素材添加到当前对话节点。
4. 在画布中拖动立绘，或在右侧属性面板调整缩放、动画、说话角色、对话文本和分支跳转。
5. 在 AI 辅助区填写 OpenAI 兼容接口配置后生成剧情草稿；草稿不会自动覆盖项目内容。
6. 配置 Ren'Py SDK 路径后点击“一键发行”，或先点击“导出项目”生成 Ren'Py 工程。

## Ren'Py SDK

首版不会内置 Ren'Py。请先从 Ren'Py 官网安装 SDK，然后在右侧“发行设置”选择 SDK 根目录。Windows 下工具优先调用 SDK 中的 `lib/py3-windows-x86_64/python.exe renpy.py launcher distribute <project> --package pc`，并在必要时回退到 `renpy.exe launcher distribute <project> --package pc`。

## 项目数据

项目保存为 JSON，核心对象包括：

- `Character`: 角色名称、显示名、文字颜色、默认立绘。
- `Asset`: 背景、立绘、音频和其他素材路径。
- `Scene`: 场景背景和节点列表。
- `DialogueNode`: 对话、角色摆放、转场和下一节点。
- `ChoiceNode`: 分支提示和选项跳转。

## MVP 边界

当前版本聚焦视觉小说，不包含复杂养成数值、战斗系统、云端同步、账号系统、内置素材商城或跨平台发行链路。
