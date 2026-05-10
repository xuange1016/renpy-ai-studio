import fs from "node:fs/promises";
import path from "node:path";
import type { Asset, Character, DialogueNode, ExportResult, Placement, RenpyProject, Scene, StoryNode } from "./types";
import { validateProject } from "./validation";

function sanitizeIdentifier(value: string, fallback: string): string {
  const clean = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return /^[a-z_]/.test(clean) ? clean : fallback;
}

function escapeRenpyString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\{/g, "{{").replace(/\[/g, "[[");
}

function assetName(asset: Asset): string {
  return sanitizeIdentifier(asset.name.replace(/\.[^.]+$/, ""), `asset_${asset.id.replace(/-/g, "_")}`);
}

function assetPath(asset: Asset): string {
  return asset.projectPath.replace(/^game[\\/]/, "").replace(/\\/g, "/");
}

function characterVar(character: Character): string {
  return sanitizeIdentifier(character.name, `char_${character.id.replace(/-/g, "_")}`);
}

function placementBaseTransformName(placement: Placement): string {
  const x = Math.round(placement.x);
  const y = Math.round(placement.y);
  const scale = Math.round(placement.scale * 100);
  return `pos_${x}_${y}_${scale}_${placement.layer}`.replace(/-/g, "n");
}

function placementTransformName(placement: Placement): string {
  const base = placementBaseTransformName(placement);
  if (["zoomin", "zoomout", "shake", "pop"].includes(placement.animation)) {
    return `${base}_${placement.animation}`;
  }
  return base;
}

function transitionName(value: string): string {
  if (value === "none") return "";
  if (value === "fade") return "fade";
  if (value === "dissolve") return "dissolve";
  if (value === "moveinleft") return "moveinleft";
  if (value === "moveinright") return "moveinright";
  if (value === "moveintop") return "moveintop";
  if (value === "moveinbottom") return "moveinbottom";
  if (value === "moveoutleft") return "moveoutleft";
  if (value === "moveoutright") return "moveoutright";
  if (value === "moveouttop") return "moveouttop";
  if (value === "moveoutbottom") return "moveoutbottom";
  if (value === "wipeleft") return "wipeleft";
  if (value === "wiperight") return "wiperight";
  if (value === "wipeup") return "wipeup";
  if (value === "wipedown") return "wipedown";
  if (value === "blinds") return "blinds";
  if (value === "squares") return "squares";
  if (value === "pixellate") return "pixellate";
  if (value === "vpunch") return "vpunch";
  if (value === "hpunch") return "hpunch";
  if (value === "zoomin") return "dissolve";
  if (value === "zoomout") return "dissolve";
  if (value === "shake") return "vpunch";
  if (value === "pop") return "dissolve";
  if (value === "ease") return "dissolve";
  return "";
}

function renderPlacement(placement: Placement, assets: Map<string, Asset>): string[] {
  const asset = assets.get(placement.assetId);
  if (!asset) return [];
  const transform = placementTransformName(placement);
  const transition = transitionName(placement.animation);
  const line = `    show ${assetName(asset)} at ${transform} zorder ${placement.layer}${transition ? ` with ${transition}` : ""}`;
  return [line];
}

function renderDialogue(node: DialogueNode, characters: Map<string, Character>, assets: Map<string, Asset>): string[] {
  const lines: string[] = [];
  node.placements
    .slice()
    .sort((left, right) => left.layer - right.layer)
    .forEach((placement) => lines.push(...renderPlacement(placement, assets)));

  const speaker = node.speakerCharacterId ? characters.get(node.speakerCharacterId) : undefined;
  const text = escapeRenpyString(node.text || "...");
  lines.push(speaker ? `    ${characterVar(speaker)} "${text}"` : `    "${text}"`);
  const transition = transitionName(node.transition);
  if (transition) lines.push(`    with ${transition}`);
  return lines;
}

function renderChoice(node: Extract<StoryNode, { type: "choice" }>): string[] {
  const lines = [`    menu:`, `        "${escapeRenpyString(node.prompt)}"`];
  node.options.forEach((option) => {
    lines.push(`        "${escapeRenpyString(option.label)}":`);
    if (option.nextNodeId) {
      lines.push(`            jump ${sanitizeIdentifier(option.nextNodeId, "next_node")}`);
    } else {
      lines.push(`            pass`);
    }
  });
  return lines;
}

function collectTransforms(project: RenpyProject): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  project.scenes.forEach((scene) => {
    scene.nodes.forEach((node) => {
      if (node.type !== "dialogue") return;
      node.placements.forEach((placement) => {
        const name = placementBaseTransformName(placement);
        if (seen.has(name)) return;
        seen.add(name);
        lines.push(`transform ${name}:`);
        lines.push(`    xpos ${Math.round(placement.x)}`);
        lines.push(`    ypos ${Math.round(placement.y)}`);
        lines.push(`    xanchor 0.5`);
        lines.push(`    yanchor 1.0`);
        lines.push(`    zoom ${placement.scale.toFixed(2)}`);
        lines.push("");
      });
    });
  });
  project.scenes.forEach((scene) => {
    scene.nodes.forEach((node) => {
      if (node.type !== "dialogue") return;
      node.placements.forEach((placement) => {
        if (!["zoomin", "zoomout", "shake", "pop"].includes(placement.animation)) return;
        const name = placementTransformName(placement);
        if (seen.has(name)) return;
        seen.add(name);
        const x = Math.round(placement.x);
        const y = Math.round(placement.y);
        const scale = placement.scale.toFixed(2);
        lines.push(`transform ${name}:`);
        lines.push(`    xpos ${x}`);
        lines.push(`    ypos ${y}`);
        lines.push(`    xanchor 0.5`);
        lines.push(`    yanchor 1.0`);
        if (placement.animation === "zoomin") {
          lines.push(`    zoom ${(placement.scale * 0.82).toFixed(2)}`);
          lines.push(`    alpha 0.0`);
          lines.push(`    ease 0.35 zoom ${scale} alpha 1.0`);
        } else if (placement.animation === "zoomout") {
          lines.push(`    zoom ${(placement.scale * 1.18).toFixed(2)}`);
          lines.push(`    alpha 0.0`);
          lines.push(`    ease 0.35 zoom ${scale} alpha 1.0`);
        } else if (placement.animation === "shake") {
          lines.push(`    zoom ${scale}`);
          lines.push(`    xoffset -14`);
          lines.push(`    linear 0.05 xoffset 14`);
          lines.push(`    linear 0.05 xoffset -10`);
          lines.push(`    linear 0.05 xoffset 10`);
          lines.push(`    linear 0.05 xoffset 0`);
        } else if (placement.animation === "pop") {
          lines.push(`    zoom ${(placement.scale * 0.7).toFixed(2)}`);
          lines.push(`    alpha 0.0`);
          lines.push(`    ease 0.18 zoom ${(placement.scale * 1.08).toFixed(2)} alpha 1.0`);
          lines.push(`    ease 0.12 zoom ${scale}`);
        }
        lines.push("");
      });
    });
  });
  return lines;
}

function renderScene(scene: Scene, assets: Map<string, Asset>, characters: Map<string, Character>): string[] {
  const lines: string[] = [`label ${sanitizeIdentifier(scene.id, "scene")}:`];
  const background = scene.backgroundAssetId ? assets.get(scene.backgroundAssetId) : undefined;
  if (background) lines.push(`    scene ${assetName(background)} with dissolve`);
  scene.nodes.forEach((node) => {
    lines.push("");
    lines.push(`label ${sanitizeIdentifier(node.id, "node")}:`);
    if (node.type === "dialogue") lines.push(...renderDialogue(node, characters, assets));
    if (node.type === "choice") lines.push(...renderChoice(node));
    if (node.type === "dialogue" && node.nextNodeId) {
      lines.push(`    jump ${sanitizeIdentifier(node.nextNodeId, "next_node")}`);
    }
  });
  lines.push("");
  lines.push("    return");
  return lines;
}

export function generateRenpyScript(project: RenpyProject): string {
  const assets = new Map(project.assets.map((asset) => [asset.id, asset]));
  const characters = new Map(project.characters.map((character) => [character.id, character]));
  const lines: string[] = [
    "# This file was generated by Ren'Py AI Studio.",
    "# You can edit it in Ren'Py after export, but visual edits should be made in the studio project file.",
    "",
    "define config.window_title = " + `"${escapeRenpyString(project.meta.title)}"`,
    ""
  ];

  project.characters.forEach((character) => {
    lines.push(
      `define ${characterVar(character)} = Character("${escapeRenpyString(character.displayName)}", color="${character.textColor}")`
    );
  });

  lines.push("");
  project.assets
    .filter((asset) => asset.type === "background" || asset.type === "sprite")
    .forEach((asset) => {
      lines.push(`image ${assetName(asset)} = "${assetPath(asset)}"`);
    });

  lines.push("");
  lines.push(...collectTransforms(project));
  lines.push("label start:");
  lines.push(`    jump ${sanitizeIdentifier(project.activeSceneId, "scene")}`);
  lines.push("");
  project.scenes.forEach((scene) => {
    lines.push(...renderScene(scene, assets, characters));
    lines.push("");
  });
  return `${lines.join("\n")}\n`;
}

async function copyAsset(asset: Asset, gameDir: string): Promise<boolean> {
  if (!asset.sourcePath) return false;
  const destination = path.join(gameDir, asset.projectPath.replace(/^game[\\/]/, ""));
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(asset.sourcePath, destination);
  return true;
}

export async function exportRenpyProject(project: RenpyProject, outputRoot: string): Promise<ExportResult> {
  const issues = validateProject(project);
  const warnings = issues.map((issue) => `${issue.path}: ${issue.message}`);
  const projectDir = path.join(outputRoot, project.meta.slug || "renpy-ai-game");
  const gameDir = path.join(projectDir, "game");
  await fs.mkdir(gameDir, { recursive: true });

  const script = generateRenpyScript(project);
  const scriptPath = path.join(gameDir, "script.rpy");
  await fs.writeFile(scriptPath, script, "utf-8");
  await fs.writeFile(path.join(gameDir, "options.rpy"), renderOptions(project), "utf-8");

  let copiedAssets = 0;
  for (const asset of project.assets) {
    try {
      if (await copyAsset(asset, gameDir)) copiedAssets += 1;
    } catch (error) {
      warnings.push(`素材复制失败 ${asset.name}: ${(error as Error).message}`);
    }
  }

  return {
    ok: warnings.length === 0,
    projectDir,
    scriptPath,
    copiedAssets,
    warnings
  };
}

function renderOptions(project: RenpyProject): string {
  return [
    "# Generated project options.",
    `define config.name = "${escapeRenpyString(project.meta.title)}"`,
    `define config.screen_width = ${project.meta.resolution.width}`,
    `define config.screen_height = ${project.meta.resolution.height}`,
    "define build.name = " + `"${escapeRenpyString(project.meta.slug || "renpy_ai_game")}"`,
    ""
  ].join("\n");
}
