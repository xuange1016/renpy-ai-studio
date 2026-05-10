export type AssetType = "background" | "sprite" | "audio" | "other";
export type NodeType = "dialogue" | "choice";
export type AnimationType =
  | "none"
  | "fade"
  | "dissolve"
  | "moveinleft"
  | "moveinright"
  | "moveintop"
  | "moveinbottom"
  | "moveoutleft"
  | "moveoutright"
  | "moveouttop"
  | "moveoutbottom"
  | "wipeleft"
  | "wiperight"
  | "wipeup"
  | "wipedown"
  | "blinds"
  | "squares"
  | "pixellate"
  | "zoomin"
  | "zoomout"
  | "shake"
  | "pop"
  | "vpunch"
  | "hpunch"
  | "ease";

export interface Character {
  id: string;
  name: string;
  displayName: string;
  textColor: string;
  defaultSpriteAssetId?: string;
}

export interface Asset {
  id: string;
  type: AssetType;
  name: string;
  sourcePath: string;
  projectPath: string;
}

export interface Placement {
  characterId: string;
  assetId: string;
  x: number;
  y: number;
  scale: number;
  layer: number;
  animation: AnimationType;
}

export interface DialogueNode {
  id: string;
  type: "dialogue";
  speakerCharacterId?: string;
  text: string;
  placements: Placement[];
  transition: AnimationType;
  nextNodeId?: string;
}

export interface ChoiceOption {
  label: string;
  nextNodeId?: string;
}

export interface ChoiceNode {
  id: string;
  type: "choice";
  prompt: string;
  options: ChoiceOption[];
}

export type StoryNode = DialogueNode | ChoiceNode;

export interface Scene {
  id: string;
  name: string;
  backgroundAssetId?: string;
  nodes: StoryNode[];
}

export interface ProjectMeta {
  title: string;
  slug: string;
  author: string;
  resolution: {
    width: number;
    height: number;
  };
}

export interface RenpyProject {
  schemaVersion: 1;
  meta: ProjectMeta;
  characters: Character[];
  assets: Asset[];
  scenes: Scene[];
  activeSceneId: string;
}

export interface AISettings {
  provider: "openai-compatible";
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface StudioSettings {
  renpySdkPath: string;
  defaultExportDir: string;
  recentProjects: string[];
  ai: AISettings;
}

export interface ExportResult {
  ok: boolean;
  projectDir: string;
  scriptPath: string;
  copiedAssets: number;
  warnings: string[];
}

export interface BuildResult {
  ok: boolean;
  error?: string;
  output?: string;
  projectDir?: string;
}

export interface ValidationIssue {
  path: string;
  message: string;
}
