import type { Asset, AssetType, Character, DialogueNode, RenpyProject, Scene, StoryNode } from "./types";

export function createId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function slugify(value: string): string {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || "renpy-ai-game";
}

export function createEmptyProject(): RenpyProject {
  const sceneId = createId("scene");
  const nodeId = createId("node");
  return {
    schemaVersion: 1,
    meta: {
      title: "我的视觉小说",
      slug: "my-visual-novel",
      author: "",
      resolution: { width: 1280, height: 720 }
    },
    characters: [
      {
        id: createId("char"),
        name: "hero",
        displayName: "主角",
        textColor: "#2f5f73"
      }
    ],
    assets: [],
    scenes: [
      {
        id: sceneId,
        name: "第一幕",
        nodes: [
          {
            id: nodeId,
            type: "dialogue",
            speakerCharacterId: undefined,
            text: "这里开始你的故事。",
            placements: [],
            transition: "dissolve"
          }
        ]
      }
    ],
    activeSceneId: sceneId
  };
}

export function createAsset(type: AssetType, sourcePath: string): Asset {
  const name = sourcePath.split(/[\\/]/).pop() || "asset";
  const folder = type === "background" ? "backgrounds" : type === "sprite" ? "sprites" : type === "audio" ? "audio" : "assets";
  return {
    id: createId("asset"),
    type,
    name,
    sourcePath,
    projectPath: `game/${folder}/${name}`
  };
}

export function createCharacter(index: number): Character {
  return {
    id: createId("char"),
    name: `character_${index}`,
    displayName: `角色 ${index}`,
    textColor: "#7f3f5f"
  };
}

export function createScene(index: number): Scene {
  const nodeId = createId("node");
  return {
    id: createId("scene"),
    name: `场景 ${index}`,
    nodes: [
      {
        id: nodeId,
        type: "dialogue",
        text: "新的场景开始了。",
        placements: [],
        transition: "dissolve"
      }
    ]
  };
}

export function createDialogueNode(): DialogueNode {
  return {
    id: createId("node"),
    type: "dialogue",
    text: "新的对话。",
    placements: [],
    transition: "none"
  };
}

export function createChoiceNode(): StoryNode {
  return {
    id: createId("choice"),
    type: "choice",
    prompt: "你要怎么选择？",
    options: [
      { label: "继续前进" },
      { label: "再观察一下" }
    ]
  };
}
