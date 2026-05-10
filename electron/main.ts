import { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } from "electron";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import type { AISettings, RenpyProject, StudioSettings } from "../src/shared/types";
import { exportRenpyProject } from "../src/shared/renpyExporter";

let mainWindow: BrowserWindow | null = null;
let currentProjectPath: string | null = null;
let assetProtocolReady = false;

const settingsPath = () => path.join(app.getPath("userData"), "settings.json");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "renpy-asset",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
]);

async function loadSettings(): Promise<StudioSettings> {
  try {
    const raw = await fs.readFile(settingsPath(), "utf-8");
    return JSON.parse(raw) as StudioSettings;
  } catch {
    return {
      renpySdkPath: "",
      defaultExportDir: path.join(app.getPath("documents"), "Renpy AI Studio Exports"),
      recentProjects: [],
      ai: {
        provider: "openai-compatible",
        baseUrl: "https://api.openai.com/v1",
        apiKey: "",
        model: "gpt-4.1-mini"
      }
    };
  }
}

async function saveSettings(settings: StudioSettings): Promise<StudioSettings> {
  await fs.mkdir(path.dirname(settingsPath()), { recursive: true });
  await fs.writeFile(settingsPath(), JSON.stringify(settings, null, 2), "utf-8");
  return settings;
}

function registerAssetProtocol() {
  if (assetProtocolReady) return;
  protocol.handle("renpy-asset", (request) => {
    const filePath = decodeURIComponent(new URL(request.url).pathname.slice(1));
    return net.fetch(pathToFileURL(filePath).toString());
  });
  assetProtocolReady = true;
}

async function createWindow() {
  registerAssetProtocol();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1180,
    minHeight: 760,
    title: "Ren'Py AI Studio",
    backgroundColor: "#f5f2ea",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    await mainWindow.loadFile(path.join(__dirname, "../../dist/index.html"));
  }
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) void createWindow();
});

ipcMain.handle("settings:load", loadSettings);
ipcMain.handle("settings:save", (_event, settings: StudioSettings) => saveSettings(settings));

ipcMain.handle("settings:chooseRenpySdk", async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    title: "选择 Ren'Py SDK 目录",
    properties: ["openDirectory"]
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle("project:open", async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    title: "打开项目 JSON",
    filters: [{ name: "Ren'Py AI Studio Project", extensions: ["json", "rnpaigame"] }],
    properties: ["openFile"]
  });
  if (result.canceled || !result.filePaths[0]) return null;
  currentProjectPath = result.filePaths[0];
  const project = JSON.parse(await fs.readFile(currentProjectPath, "utf-8")) as RenpyProject;
  const settings = await loadSettings();
  await saveSettings({
    ...settings,
    recentProjects: [currentProjectPath, ...settings.recentProjects.filter((item) => item !== currentProjectPath)].slice(0, 8)
  });
  return project;
});

ipcMain.handle("project:save", async (_event, project: RenpyProject) => {
  if (!currentProjectPath) {
    return saveProjectAs(project);
  }
  await fs.writeFile(currentProjectPath, JSON.stringify(project, null, 2), "utf-8");
  return currentProjectPath;
});

async function saveProjectAs(project: RenpyProject) {
  const result = await dialog.showSaveDialog(mainWindow!, {
    title: "保存项目",
    defaultPath: `${project.meta.slug || "renpy-project"}.json`,
    filters: [{ name: "Ren'Py AI Studio Project", extensions: ["json"] }]
  });
  if (result.canceled || !result.filePath) return null;
  currentProjectPath = result.filePath;
  await fs.writeFile(currentProjectPath, JSON.stringify(project, null, 2), "utf-8");
  return currentProjectPath;
}

ipcMain.handle("project:saveAs", async (_event, project: RenpyProject) => saveProjectAs(project));

ipcMain.handle("assets:import", async (_event, type: string) => {
  const filters =
    type === "audio"
      ? [
          { name: "Audio", extensions: ["ogg", "oga", "mp3", "wav", "flac", "opus"] },
          { name: "All Files", extensions: ["*"] }
        ]
      : [
          { name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "bmp", "gif", "svg", "avif"] },
          { name: "All Files", extensions: ["*"] }
        ];
  const result = await dialog.showOpenDialog(mainWindow!, {
    title: "导入素材",
    filters,
    properties: ["openFile", "multiSelections"]
  });
  return result.canceled ? [] : result.filePaths;
});

ipcMain.handle("renpy:export", async (_event, project: RenpyProject, outputDir?: string) => {
  const settings = await loadSettings();
  const root = outputDir || settings.defaultExportDir;
  const exported = await exportRenpyProject(project, root);
  await shell.openPath(exported.projectDir);
  return exported;
});

ipcMain.handle("renpy:build", async (_event, project: RenpyProject, sdkPath?: string, outputDir?: string) => {
  const settings = await loadSettings();
  const renpySdkPath = sdkPath || settings.renpySdkPath;
  if (!renpySdkPath) {
    return { ok: false, error: "请先配置 Ren'Py SDK 路径。" };
  }

  const exported = await exportRenpyProject(project, outputDir || settings.defaultExportDir);
  const windowsPython = path.join(renpySdkPath, "lib", "py3-windows-x86_64", "python.exe");
  const renpyPy = path.join(renpySdkPath, "renpy.py");
  const renpyExe = path.join(renpySdkPath, "renpy.exe");
  const hasWindowsPython = await pathExists(windowsPython);
  const launcher = hasWindowsPython ? windowsPython : renpyExe;
  const args = hasWindowsPython
    ? [renpyPy, "launcher", "distribute", exported.projectDir, "--package", "pc"]
    : ["launcher", "distribute", exported.projectDir, "--package", "pc"];

  return new Promise((resolve) => {
    const child = spawn(launcher, args, { cwd: renpySdkPath, windowsHide: true });
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk.toString()));
    child.stderr.on("data", (chunk) => (output += chunk.toString()));
    child.on("error", (error) => resolve({ ok: false, error: error.message, output, projectDir: exported.projectDir }));
    child.on("close", (code) => {
      resolve({
        ok: code === 0,
        error: code === 0 ? undefined : `Ren'Py 打包失败，退出码 ${code}`,
        output,
        projectDir: exported.projectDir
      });
    });
  });
});

async function pathExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

ipcMain.handle("ai:draft", async (_event, settings: AISettings, prompt: string) => {
  if (!settings.apiKey) throw new Error("请先填写 API Key。");
  const response = await fetch(`${settings.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${settings.apiKey}`
    },
    body: JSON.stringify({
      model: settings.model,
      messages: [
        {
          role: "system",
          content:
            "你是 Ren'Py 视觉小说编剧助手。输出中文。给出可直接改写进游戏的场景大纲、人物对话和 2-3 个分支选项，不要输出代码。"
        },
        { role: "user", content: prompt }
      ],
      temperature: 0.8
    })
  });
  if (!response.ok) throw new Error(`AI 请求失败：${response.status}`);
  const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content || "";
});
