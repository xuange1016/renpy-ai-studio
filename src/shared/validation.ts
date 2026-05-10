import type { RenpyProject, ValidationIssue } from "./types";

export function validateProject(project: RenpyProject): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (!project.meta.title.trim()) issues.push({ path: "meta.title", message: "项目标题不能为空。" });
  if (!project.scenes.length) issues.push({ path: "scenes", message: "至少需要一个场景。" });

  const characterIds = new Set(project.characters.map((character) => character.id));
  const assetIds = new Set(project.assets.map((asset) => asset.id));

  project.scenes.forEach((scene, sceneIndex) => {
    const nodeIds = new Set(scene.nodes.map((node) => node.id));
    if (scene.backgroundAssetId && !assetIds.has(scene.backgroundAssetId)) {
      issues.push({ path: `scenes.${sceneIndex}.backgroundAssetId`, message: "背景素材不存在。" });
    }
    if (!scene.nodes.length) issues.push({ path: `scenes.${sceneIndex}.nodes`, message: "场景至少需要一个节点。" });
    scene.nodes.forEach((node, nodeIndex) => {
      if (node.type === "dialogue") {
        if (node.speakerCharacterId && !characterIds.has(node.speakerCharacterId)) {
          issues.push({ path: `scenes.${sceneIndex}.nodes.${nodeIndex}.speakerCharacterId`, message: "说话角色不存在。" });
        }
        if (node.nextNodeId && !nodeIds.has(node.nextNodeId)) {
          issues.push({ path: `scenes.${sceneIndex}.nodes.${nodeIndex}.nextNodeId`, message: "下一节点不存在。" });
        }
        node.placements.forEach((placement, placementIndex) => {
          if (!characterIds.has(placement.characterId)) {
            issues.push({ path: `placements.${placementIndex}.characterId`, message: "画面角色不存在。" });
          }
          if (!assetIds.has(placement.assetId)) {
            issues.push({ path: `placements.${placementIndex}.assetId`, message: "立绘素材不存在。" });
          }
        });
      }
      if (node.type === "choice" && node.options.length < 2) {
        issues.push({ path: `scenes.${sceneIndex}.nodes.${nodeIndex}.options`, message: "选项节点至少需要两个选项。" });
      }
      if (node.type === "choice") {
        node.options.forEach((option, optionIndex) => {
          if (option.nextNodeId && !nodeIds.has(option.nextNodeId)) {
            issues.push({ path: `scenes.${sceneIndex}.nodes.${nodeIndex}.options.${optionIndex}`, message: "选项跳转节点不存在。" });
          }
        });
      }
    });
  });

  return issues;
}
