import { contextBridge, ipcRenderer } from "electron";
import type { AISettings, BuildResult, ExportResult, RenpyProject, StudioSettings } from "../src/shared/types";

const api = {
  openProject: () => ipcRenderer.invoke("project:open") as Promise<RenpyProject | null>,
  saveProject: (project: RenpyProject) => ipcRenderer.invoke("project:save", project) as Promise<string | null>,
  saveProjectAs: (project: RenpyProject) => ipcRenderer.invoke("project:saveAs", project) as Promise<string | null>,
  importAssets: (type: string) => ipcRenderer.invoke("assets:import", type) as Promise<string[]>,
  loadSettings: () => ipcRenderer.invoke("settings:load") as Promise<StudioSettings>,
  saveSettings: (settings: StudioSettings) => ipcRenderer.invoke("settings:save", settings) as Promise<StudioSettings>,
  chooseRenpySdk: () => ipcRenderer.invoke("settings:chooseRenpySdk") as Promise<string | null>,
  exportProject: (project: RenpyProject, outputDir?: string) =>
    ipcRenderer.invoke("renpy:export", project, outputDir) as Promise<ExportResult>,
  buildDistribution: (project: RenpyProject, sdkPath?: string, outputDir?: string) =>
    ipcRenderer.invoke("renpy:build", project, sdkPath, outputDir) as Promise<BuildResult>,
  draftWithAI: (settings: AISettings, prompt: string) =>
    ipcRenderer.invoke("ai:draft", settings, prompt) as Promise<string>
};

contextBridge.exposeInMainWorld("renpyStudio", api);

export type RenpyStudioApi = typeof api;
