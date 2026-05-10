import type { AISettings, BuildResult, ExportResult, RenpyProject, StudioSettings } from "../shared/types";

interface RenpyStudioApi {
  openProject: () => Promise<RenpyProject | null>;
  saveProject: (project: RenpyProject) => Promise<string | null>;
  saveProjectAs: (project: RenpyProject) => Promise<string | null>;
  importAssets: (type: string) => Promise<string[]>;
  loadSettings: () => Promise<StudioSettings>;
  saveSettings: (settings: StudioSettings) => Promise<StudioSettings>;
  chooseRenpySdk: () => Promise<string | null>;
  exportProject: (project: RenpyProject, outputDir?: string) => Promise<ExportResult>;
  buildDistribution: (project: RenpyProject, sdkPath?: string, outputDir?: string) => Promise<BuildResult>;
  draftWithAI: (settings: AISettings, prompt: string) => Promise<string>;
}

declare global {
  interface Window {
    renpyStudio?: RenpyStudioApi;
  }
}

export {};
