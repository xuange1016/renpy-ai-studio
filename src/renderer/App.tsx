import { useEffect, useMemo, useState } from "react";
import type {
  AISettings,
  AnimationType,
  Asset,
  AssetType,
  Character,
  DialogueNode,
  Placement,
  RenpyProject,
  Scene,
  StoryNode,
  StudioSettings
} from "../shared/types";
import {
  createAsset,
  createCharacter,
  createChoiceNode,
  createDialogueNode,
  createEmptyProject,
  createScene,
  slugify
} from "../shared/projectFactory";
import { validateProject } from "../shared/validation";

const api = window.renpyStudio;

const assetTypeLabels: Record<AssetType, string> = {
  background: "背景",
  sprite: "立绘",
  audio: "音频",
  other: "其他"
};

const transitionOptions: Array<{ value: AnimationType; label: string }> = [
  { value: "none", label: "无" },
  { value: "dissolve", label: "柔和溶解" },
  { value: "fade", label: "淡入淡出" },
  { value: "moveinleft", label: "从左进入" },
  { value: "moveinright", label: "从右进入" },
  { value: "moveintop", label: "从上进入" },
  { value: "moveinbottom", label: "从下进入" },
  { value: "moveoutleft", label: "向左离开" },
  { value: "moveoutright", label: "向右离开" },
  { value: "moveouttop", label: "向上离开" },
  { value: "moveoutbottom", label: "向下离开" },
  { value: "wipeleft", label: "向左擦除" },
  { value: "wiperight", label: "向右擦除" },
  { value: "wipeup", label: "向上擦除" },
  { value: "wipedown", label: "向下擦除" },
  { value: "blinds", label: "百叶窗" },
  { value: "squares", label: "方块拼合" },
  { value: "pixellate", label: "像素化" },
  { value: "vpunch", label: "上下震动" },
  { value: "hpunch", label: "左右震动" },
  { value: "zoomin", label: "轻微推近" },
  { value: "zoomout", label: "轻微拉远" },
  { value: "shake", label: "短促抖动" },
  { value: "pop", label: "弹出" }
];

const imageExtensions = new Set(["png", "jpg", "jpeg", "webp", "bmp", "gif", "svg", "avif"]);
const preferredImageExtensions = new Set(["png", "jpg", "jpeg", "webp"]);
const audioExtensions = new Set(["ogg", "oga", "mp3", "wav", "flac", "opus"]);

type HelpTopic = "asset" | "scene" | "character" | "node" | "animation" | null;
type CharacterDraft = { mode: "create" | "edit"; character: Character } | null;

function assetUrl(asset?: Asset): string {
  if (!asset?.sourcePath) return "";
  return `renpy-asset://local/${encodeURIComponent(asset.sourcePath)}`;
}

function extensionOf(path: string): string {
  return path.split(".").pop()?.toLowerCase() || "";
}

function updateActiveScene(project: RenpyProject, updater: (scene: Scene) => Scene): RenpyProject {
  return {
    ...project,
    scenes: project.scenes.map((scene) => (scene.id === project.activeSceneId ? updater(scene) : scene))
  };
}

function updateNode(project: RenpyProject, nodeId: string, updater: (node: StoryNode) => StoryNode): RenpyProject {
  return {
    ...project,
    scenes: project.scenes.map((scene) => ({
      ...scene,
      nodes: scene.nodes.map((node) => (node.id === nodeId ? updater(node) : node))
    }))
  };
}

function clearNodeReference(node: StoryNode, removedNodeId: string): StoryNode {
  if (node.type === "dialogue") {
    return { ...node, nextNodeId: node.nextNodeId === removedNodeId ? undefined : node.nextNodeId };
  }
  return {
    ...node,
    options: node.options.map((option) => ({
      ...option,
      nextNodeId: option.nextNodeId === removedNodeId ? undefined : option.nextNodeId
    }))
  };
}

function selectedNode(project: RenpyProject, selectedNodeId: string): StoryNode | undefined {
  return project.scenes.flatMap((scene) => scene.nodes).find((node) => node.id === selectedNodeId);
}

function summarizeNode(node: StoryNode): string {
  const text = node.type === "choice" ? node.prompt : node.text;
  return text.trim() || (node.type === "choice" ? "未填写选项提示" : "未填写对话");
}

const defaultSettings: StudioSettings = {
  renpySdkPath: "",
  defaultExportDir: "",
  recentProjects: [],
  ai: {
    provider: "openai-compatible",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    model: "gpt-4.1-mini"
  }
};

export function App() {
  const [project, setProject] = useState<RenpyProject>(() => createEmptyProject());
  const [settings, setSettings] = useState<StudioSettings>(defaultSettings);
  const [selectedNodeId, setSelectedNodeId] = useState(project.scenes[0].nodes[0].id);
  const [selectedAssetType, setSelectedAssetType] = useState<AssetType>("background");
  const [status, setStatus] = useState("准备就绪");
  const [aiPrompt, setAiPrompt] = useState("写一个校园雨夜重逢的开场，包含两个角色和两个选择。");
  const [aiDraft, setAiDraft] = useState("");
  const [helpTopic, setHelpTopic] = useState<HelpTopic>(null);
  const [characterDraft, setCharacterDraft] = useState<CharacterDraft>(null);

  const activeScene = project.scenes.find((scene) => scene.id === project.activeSceneId) || project.scenes[0];
  const activeNode = selectedNode(project, selectedNodeId) || activeScene.nodes[0];
  const background = project.assets.find((asset) => asset.id === activeScene.backgroundAssetId);
  const issues = useMemo(() => validateProject(project), [project]);

  useEffect(() => {
    api?.loadSettings().then(setSettings).catch(() => setSettings(defaultSettings));
  }, []);

  useEffect(() => {
    if (!activeScene.nodes.some((node) => node.id === selectedNodeId)) {
      setSelectedNodeId(activeScene.nodes[0]?.id || "");
    }
  }, [activeScene.id, activeScene.nodes, selectedNodeId]);

  function mutate(updater: (draft: RenpyProject) => RenpyProject) {
    setProject((current) => updater(current));
  }

  async function importAssets(type: AssetType, replaceAssetId?: string) {
    if (!api) return;
    const paths = await api.importAssets(type);
    if (!paths.length) return;
    const imported = paths.map((sourcePath) => createAsset(type, sourcePath));
    const firstExtension = extensionOf(paths[0]);
    const compatible =
      type === "audio" ? audioExtensions.has(firstExtension) : type === "other" || imageExtensions.has(firstExtension);
    const preferred = type === "audio" || type === "other" || preferredImageExtensions.has(firstExtension);

    mutate((current) => {
      if (replaceAssetId) {
        const replacement = imported[0];
        return {
          ...current,
          assets: current.assets.map((asset) =>
            asset.id === replaceAssetId ? { ...replacement, id: asset.id, type: asset.type } : asset
          )
        };
      }
      return { ...current, assets: [...current.assets, ...imported] };
    });

    if (!compatible) {
      setStatus(`已导入，但 ${firstExtension || "未知格式"} 可能无法预览或被 Ren'Py 识别，建议转成 PNG/JPG/WEBP。`);
    } else if (!preferred) {
      setStatus(`已导入 ${paths.length} 个素材。${firstExtension.toUpperCase()} 可尝试使用，发行前建议测试一次。`);
    } else {
      setStatus(replaceAssetId ? "素材已替换，原有引用已保留" : `已导入 ${paths.length} 个素材`);
    }
  }

  async function openProject() {
    const opened = await api?.openProject();
    if (!opened) return;
    setProject(opened);
    setSelectedNodeId(opened.scenes[0]?.nodes[0]?.id || "");
    setStatus("项目已打开");
  }

  async function saveProject(saveAs = false) {
    const savedPath = saveAs ? await api?.saveProjectAs(project) : await api?.saveProject(project);
    if (savedPath) setStatus(`项目已保存：${savedPath}`);
  }

  async function exportProject(build = false) {
    if (!api) return;
    setStatus(build ? "正在调用 Ren'Py 打包..." : "正在导出 Ren'Py 项目...");
    const result = build
      ? await api.buildDistribution(project, settings.renpySdkPath || undefined, settings.defaultExportDir || undefined)
      : await api.exportProject(project, settings.defaultExportDir || undefined);
    if ("projectDir" in result && result.projectDir) {
      const error = "error" in result ? result.error : undefined;
      setStatus(result.ok ? `完成：${result.projectDir}` : `完成但有提示：${error || result.projectDir}`);
    } else {
      setStatus("导出未完成");
    }
  }

  async function chooseSdk() {
    const chosen = await api?.chooseRenpySdk();
    if (!chosen) return;
    const next = { ...settings, renpySdkPath: chosen };
    setSettings(next);
    await api?.saveSettings(next);
    setStatus("Ren'Py SDK 路径已更新");
  }

  async function saveSettings(next: StudioSettings) {
    setSettings(next);
    await api?.saveSettings(next);
  }

  async function draftWithAI() {
    setStatus("正在生成 AI 草稿...");
    try {
      const draft = await api?.draftWithAI(settings.ai, aiPrompt);
      setAiDraft(draft || "");
      setStatus("AI 草稿已生成，可手动整理进对话节点");
    } catch (error) {
      setStatus((error as Error).message);
    }
  }

  function openNewCharacterDialog() {
    setCharacterDraft({ mode: "create", character: createCharacter(project.characters.length + 1) });
  }

  function openEditCharacterDialog(character: Character) {
    setCharacterDraft({ mode: "edit", character: { ...character } });
  }

  function saveCharacter(character: Character, mode: "create" | "edit") {
    mutate((current) => ({
      ...current,
      characters:
        mode === "create"
          ? [...current.characters, character]
          : current.characters.map((item) => (item.id === character.id ? character : item))
    }));
    setCharacterDraft(null);
    setStatus(mode === "create" ? "角色已添加。" : "角色设定已更新。");
  }

  function deleteCharacter(characterId: string) {
    if (project.characters.length <= 1) {
      setStatus("至少保留一个角色。");
      return;
    }
    mutate((current) => ({
      ...current,
      characters: current.characters.filter((character) => character.id !== characterId),
      scenes: current.scenes.map((scene) => ({
        ...scene,
        nodes: scene.nodes.map((node) =>
          node.type === "dialogue"
            ? {
                ...node,
                speakerCharacterId: node.speakerCharacterId === characterId ? undefined : node.speakerCharacterId,
                placements: node.placements.filter((placement) => placement.characterId !== characterId)
              }
            : node
        )
      }))
    }));
    setStatus("角色已删除，关联的说话人和立绘摆放已清理。");
  }

  function addScene() {
    const scene = createScene(project.scenes.length + 1);
    mutate((current) => ({ ...current, scenes: [...current.scenes, scene], activeSceneId: scene.id }));
    setSelectedNodeId(scene.nodes[0].id);
  }

  function selectScene(sceneId: string) {
    const scene = project.scenes.find((item) => item.id === sceneId);
    if (!scene) return;
    mutate((current) => ({ ...current, activeSceneId: sceneId }));
    setSelectedNodeId(scene.nodes[0]?.id || "");
  }

  function updateScene(sceneId: string, patch: Partial<Scene>) {
    mutate((current) => ({
      ...current,
      scenes: current.scenes.map((scene) => (scene.id === sceneId ? { ...scene, ...patch } : scene))
    }));
  }

  function deleteScene(sceneId: string) {
    if (project.scenes.length <= 1) {
      setStatus("至少保留一个场景。");
      return;
    }
    const remaining = project.scenes.filter((scene) => scene.id !== sceneId);
    const nextActiveSceneId = project.activeSceneId === sceneId ? remaining[0].id : project.activeSceneId;
    const nextScene = remaining.find((scene) => scene.id === nextActiveSceneId) || remaining[0];
    mutate((current) => ({
      ...current,
      scenes: current.scenes.filter((scene) => scene.id !== sceneId),
      activeSceneId: nextActiveSceneId
    }));
    setSelectedNodeId(nextScene.nodes[0]?.id || "");
    setStatus("场景已删除。");
  }

  function addDialogue() {
    const node = createDialogueNode();
    mutate((current) => updateActiveScene(current, (scene) => ({ ...scene, nodes: [...scene.nodes, node] })));
    setSelectedNodeId(node.id);
  }

  function addChoice() {
    const node = createChoiceNode();
    mutate((current) => updateActiveScene(current, (scene) => ({ ...scene, nodes: [...scene.nodes, node] })));
    setSelectedNodeId(node.id);
  }

  function deleteNode(nodeId: string) {
    const nodeIndex = activeScene.nodes.findIndex((node) => node.id === nodeId);
    if (activeScene.nodes.length <= 1 || nodeIndex < 0) {
      setStatus("每个场景至少保留一个节点。");
      return;
    }
    const remaining = activeScene.nodes.filter((node) => node.id !== nodeId).map((node) => clearNodeReference(node, nodeId));
    const nextNode = remaining[Math.max(0, nodeIndex - 1)] || remaining[0];
    mutate((current) => updateActiveScene(current, (scene) => ({ ...scene, nodes: remaining })));
    setSelectedNodeId(nextNode.id);
    setStatus("节点已删除，相关跳转已自动改为顺序继续。");
  }

  function setBackground(assetId: string) {
    mutate((current) => updateActiveScene(current, (scene) => ({ ...scene, backgroundAssetId: assetId || undefined })));
  }

  function deleteAsset(assetId: string) {
    mutate((current) => ({
      ...current,
      assets: current.assets.filter((asset) => asset.id !== assetId),
      characters: current.characters.map((character) => ({
        ...character,
        defaultSpriteAssetId: character.defaultSpriteAssetId === assetId ? undefined : character.defaultSpriteAssetId
      })),
      scenes: current.scenes.map((scene) => ({
        ...scene,
        backgroundAssetId: scene.backgroundAssetId === assetId ? undefined : scene.backgroundAssetId,
        nodes: scene.nodes.map((node) =>
          node.type === "dialogue"
            ? { ...node, placements: node.placements.filter((placement) => placement.assetId !== assetId) }
            : node
        )
      }))
    }));
    setStatus("素材已删除，引用它的背景和立绘摆放已清理。");
  }

  function addSpriteToNode(asset: Asset) {
    const character =
      project.characters.find((item) => item.defaultSpriteAssetId === asset.id) ||
      project.characters[0];
    if (!character || !activeNode || activeNode.type !== "dialogue") {
      setStatus("请选择一个对话节点后再添加立绘。");
      return;
    }
    const placement: Placement = {
      characterId: character.id,
      assetId: asset.id,
      x: project.meta.resolution.width / 2,
      y: Math.round(project.meta.resolution.height * 0.97),
      scale: 1,
      layer: activeNode.placements.length + 10,
      animation: "dissolve"
    };
    mutate((current) =>
      updateNode(current, activeNode.id, (node) =>
        node.type === "dialogue" ? { ...node, placements: [...node.placements, placement] } : node
      )
    );
  }

  function updatePlacement(index: number, patch: Partial<Placement>) {
    if (!activeNode || activeNode.type !== "dialogue") return;
    mutate((current) =>
      updateNode(current, activeNode.id, (node) =>
        node.type === "dialogue"
          ? { ...node, placements: node.placements.map((placement, itemIndex) => (itemIndex === index ? { ...placement, ...patch } : placement)) }
          : node
      )
    );
  }

  function deletePlacement(index: number) {
    if (!activeNode || activeNode.type !== "dialogue") return;
    mutate((current) =>
      updateNode(current, activeNode.id, (node) =>
        node.type === "dialogue" ? { ...node, placements: node.placements.filter((_placement, itemIndex) => itemIndex !== index) } : node
      )
    );
  }

  function dragPlacement(index: number, event: React.PointerEvent<HTMLImageElement>) {
    if (!activeNode || activeNode.type !== "dialogue") return;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const rect = target.parentElement!.getBoundingClientRect();
    const move = (moveEvent: PointerEvent) => {
      const x = Math.round(((moveEvent.clientX - rect.left) / rect.width) * project.meta.resolution.width);
      const y = Math.round(((moveEvent.clientY - rect.top) / rect.height) * project.meta.resolution.height);
      updatePlacement(index, { x, y });
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <strong>Ren'Py AI Studio</strong>
          <span>{project.meta.title}</span>
        </div>
        <nav>
          <button onClick={openProject}>打开</button>
          <button onClick={() => void saveProject(false)}>保存</button>
          <button onClick={() => void saveProject(true)}>另存</button>
          <button onClick={() => void exportProject(false)}>导出项目</button>
          <button className="primary" onClick={() => void exportProject(true)}>
            一键发行
          </button>
        </nav>
      </header>

      <main className="workspace">
        <aside className="panel project-panel">
          <section>
            <h2>项目</h2>
            <label>
              标题
              <input
                value={project.meta.title}
                onChange={(event) =>
                  mutate((current) => ({
                    ...current,
                    meta: { ...current.meta, title: event.target.value, slug: slugify(event.target.value) }
                  }))
                }
              />
            </label>
            <label>
              作者
              <input
                value={project.meta.author}
                onChange={(event) => mutate((current) => ({ ...current, meta: { ...current.meta, author: event.target.value } }))}
              />
            </label>
          </section>

          <section>
            <div className="section-heading">
              <h2>场景</h2>
              <div className="button-cluster">
                <button onClick={addScene}>+</button>
                <HelpButton onClick={() => setHelpTopic("scene")} />
              </div>
            </div>
            <div className="scene-list">
              {project.scenes.map((scene) => (
                <div key={scene.id} className={scene.id === project.activeSceneId ? "scene-row selected" : "scene-row"}>
                  <button className="row-select" onClick={() => selectScene(scene.id)}>
                    进入
                  </button>
                  <input value={scene.name} onChange={(event) => updateScene(scene.id, { name: event.target.value })} />
                  <button onClick={() => deleteScene(scene.id)}>删</button>
                </div>
              ))}
            </div>
          </section>

          <section>
            <div className="section-heading">
              <h2>角色</h2>
              <div className="button-cluster">
                <button onClick={openNewCharacterDialog}>+</button>
                <HelpButton onClick={() => setHelpTopic("character")} />
              </div>
            </div>
            <div className="character-list">
              {project.characters.map((character) => (
                <CharacterSummary
                  key={character.id}
                  character={character}
                  project={project}
                  onEdit={() => openEditCharacterDialog(character)}
                  onDelete={() => deleteCharacter(character.id)}
                />
              ))}
            </div>
          </section>
        </aside>

        <aside className="panel asset-panel">
          <div className="section-heading">
            <h2>素材库</h2>
            <div className="button-cluster">
              <button onClick={() => void importAssets(selectedAssetType)}>导入</button>
              <HelpButton onClick={() => setHelpTopic("asset")} />
            </div>
          </div>
          <div className="segmented">
            {(["background", "sprite", "audio", "other"] as AssetType[]).map((type) => (
              <button key={type} className={selectedAssetType === type ? "selected" : ""} onClick={() => setSelectedAssetType(type)}>
                {assetTypeLabels[type]}
              </button>
            ))}
          </div>
          {selectedAssetType === "background" && (
            <button className="ghost-button" onClick={() => setBackground("")}>
              清除当前场景背景
            </button>
          )}
          <div className="asset-grid">
            {project.assets
              .filter((asset) => asset.type === selectedAssetType)
              .map((asset) => (
                <div key={asset.id} className="asset-tile">
                  <button
                    className="asset-preview"
                    onClick={() => (asset.type === "background" ? setBackground(asset.id) : asset.type === "sprite" ? addSpriteToNode(asset) : null)}
                  >
                    {asset.type === "audio" ? (
                      <span>Audio</span>
                    ) : asset.type === "other" ? (
                      <span>File</span>
                    ) : (
                      <img src={assetUrl(asset)} alt="" />
                    )}
                    <small>{asset.name}</small>
                  </button>
                  <div className="asset-actions">
                    <button onClick={() => void importAssets(asset.type, asset.id)}>替换</button>
                    <button onClick={() => deleteAsset(asset.id)}>删除</button>
                  </div>
                </div>
              ))}
          </div>
        </aside>

        <section className="stage-column">
          <div className="canvas-wrap">
            <div className="stage" style={{ aspectRatio: `${project.meta.resolution.width}/${project.meta.resolution.height}` }}>
              {background ? <img className="background" src={assetUrl(background)} alt="" /> : <div className="empty-stage">选择一个背景素材</div>}
              {activeNode?.type === "dialogue" &&
                activeNode.placements.map((placement, index) => {
                  const asset = project.assets.find((item) => item.id === placement.assetId);
                  return (
                    <img
                      key={`${placement.assetId}-${placement.characterId}-${index}`}
                      className="sprite"
                      src={assetUrl(asset)}
                      alt=""
                      onPointerDown={(event) => dragPlacement(index, event)}
                      style={{
                        left: `${(placement.x / project.meta.resolution.width) * 100}%`,
                        top: `${(placement.y / project.meta.resolution.height) * 100}%`,
                        transform: `translate(-50%, -100%) scale(${placement.scale})`,
                        zIndex: placement.layer
                      }}
                    />
                  );
                })}
            </div>
          </div>

          <div className="timeline panel">
            <div className="section-heading">
              <h2>节点树</h2>
              <div className="button-cluster">
                <button onClick={addDialogue}>对话</button>
                <button onClick={addChoice}>选项</button>
                <HelpButton onClick={() => setHelpTopic("node")} />
              </div>
            </div>
            <NodeTree
              nodes={activeScene.nodes}
              selectedNodeId={selectedNodeId}
              onSelect={setSelectedNodeId}
              onDelete={deleteNode}
            />
          </div>
        </section>

        <aside className="panel inspector">
          <h2>属性</h2>
          <NodeEditor
            node={activeNode}
            project={project}
            setProject={setProject}
            updatePlacement={updatePlacement}
            deletePlacement={deletePlacement}
            selectedNodeId={selectedNodeId}
            onDeleteNode={deleteNode}
            onOpenAnimationHelp={() => setHelpTopic("animation")}
          />

          <section>
            <h2>AI 辅助</h2>
            <label>
              API Base
              <input
                value={settings.ai.baseUrl}
                onChange={(event) => void saveSettings({ ...settings, ai: { ...settings.ai, baseUrl: event.target.value } })}
              />
            </label>
            <label>
              Model
              <input value={settings.ai.model} onChange={(event) => void saveSettings({ ...settings, ai: { ...settings.ai, model: event.target.value } })} />
            </label>
            <label>
              API Key
              <input
                type="password"
                value={settings.ai.apiKey}
                onChange={(event) => void saveSettings({ ...settings, ai: { ...settings.ai, apiKey: event.target.value } })}
              />
            </label>
            <textarea value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} rows={4} />
            <button onClick={() => void draftWithAI()}>生成草稿</button>
            {aiDraft && <textarea className="ai-draft" value={aiDraft} onChange={(event) => setAiDraft(event.target.value)} rows={10} />}
          </section>

          <section>
            <h2>发行设置</h2>
            <label>
              Ren'Py SDK
              <input value={settings.renpySdkPath} onChange={(event) => void saveSettings({ ...settings, renpySdkPath: event.target.value })} />
            </label>
            <button onClick={() => void chooseSdk()}>选择 SDK 目录</button>
            <label>
              导出目录
              <input
                value={settings.defaultExportDir}
                onChange={(event) => void saveSettings({ ...settings, defaultExportDir: event.target.value })}
              />
            </label>
          </section>

          <section className={issues.length ? "issues" : "issues ok"}>
            <h2>检查</h2>
            {issues.length ? issues.map((issue) => <p key={`${issue.path}-${issue.message}`}>{issue.message}</p>) : <p>项目结构正常</p>}
          </section>
        </aside>
      </main>

      <footer className="statusbar">{status}</footer>
      {helpTopic && <HelpDialog topic={helpTopic} onClose={() => setHelpTopic(null)} />}
      {characterDraft && (
        <CharacterDialog
          draft={characterDraft}
          project={project}
          onChange={(character) => setCharacterDraft({ ...characterDraft, character })}
          onCancel={() => setCharacterDraft(null)}
          onSave={() => saveCharacter(characterDraft.character, characterDraft.mode)}
        />
      )}
    </div>
  );
}

function HelpButton({ onClick }: { onClick: () => void }) {
  return (
    <button className="help-button" onClick={onClick} title="查看说明">
      ?
    </button>
  );
}

function CharacterSummary({
  character,
  project,
  onEdit,
  onDelete
}: {
  character: Character;
  project: RenpyProject;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const defaultSprite = project.assets.find((asset) => asset.id === character.defaultSpriteAssetId);

  return (
    <div className="character-summary">
      <span className="character-dot" style={{ backgroundColor: character.textColor }} />
      <button className="character-name" onClick={onEdit}>
        <strong>{character.displayName || "未命名角色"}</strong>
        <small>{defaultSprite ? defaultSprite.name : character.name}</small>
      </button>
      <button onClick={onEdit}>编辑</button>
      <button className="danger" onClick={onDelete}>删除角色</button>
    </div>
  );
}

function CharacterDialog({
  draft,
  project,
  onChange,
  onCancel,
  onSave
}: {
  draft: Exclude<CharacterDraft, null>;
  project: RenpyProject;
  onChange: (character: Character) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const spriteAssets = project.assets.filter((asset) => asset.type === "sprite");
  const character = draft.character;

  function patchCharacter(patch: Partial<Character>) {
    onChange({ ...character, ...patch });
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onCancel}>
      <div className="modal character-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="section-heading">
          <h2>{draft.mode === "create" ? "添加角色" : "编辑角色"}</h2>
          <button onClick={onCancel}>关闭</button>
        </div>
        <div className="character-dialog-grid">
          <div className="character-avatar-preview">
            <span style={{ backgroundColor: character.textColor }}>{(character.displayName || "角").slice(0, 1)}</span>
            <strong>{character.displayName || "未命名角色"}</strong>
            <small>{character.name}</small>
          </div>
          <div className="character-form">
            <label>
              显示名
              <input value={character.displayName} onChange={(event) => patchCharacter({ displayName: event.target.value })} />
            </label>
            <label>
              Ren'Py 变量名
              <input value={character.name} onChange={(event) => patchCharacter({ name: event.target.value })} />
            </label>
            <label>
              名字颜色
              <div className="color-row">
                <input type="color" value={character.textColor} onChange={(event) => patchCharacter({ textColor: event.target.value })} />
                <span>{character.textColor}</span>
              </div>
            </label>
            <p className="hint">名字颜色只影响对话框里角色名的文字颜色，不会改变立绘。</p>
            <label>
              默认立绘
              <select value={character.defaultSpriteAssetId || ""} onChange={(event) => patchCharacter({ defaultSpriteAssetId: event.target.value || undefined })}>
                <option value="">未指定</option>
                {spriteAssets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="modal-actions">
          <button onClick={onCancel}>取消</button>
          <button className="primary" onClick={onSave}>确认</button>
        </div>
      </div>
    </div>
  );
}

function NodeTree({
  nodes,
  selectedNodeId,
  onSelect,
  onDelete
}: {
  nodes: StoryNode[];
  selectedNodeId: string;
  onSelect: (nodeId: string) => void;
  onDelete: (nodeId: string) => void;
}) {
  const nodeIndexById = new Map(nodes.map((node, index) => [node.id, index + 1]));

  function nodeLabel(nodeId?: string) {
    if (!nodeId) return "顺序继续";
    const index = nodeIndexById.get(nodeId);
    return index ? `节点 ${index}` : "缺失节点";
  }

  return (
    <div className="node-tree">
      {nodes.map((node, index) => (
        <div key={node.id} className={node.id === selectedNodeId ? "tree-node selected" : "tree-node"}>
          <div className="tree-node-main">
            <button className="tree-select" onClick={() => onSelect(node.id)}>
              <b>{index + 1}</b>
              <span>{node.type === "choice" ? "选项" : "对话"}</span>
              <small>{summarizeNode(node)}</small>
            </button>
            <button onClick={() => onDelete(node.id)}>删除</button>
          </div>
          {node.type === "dialogue" ? (
            <button className="branch-line" onClick={() => node.nextNodeId && onSelect(node.nextNodeId)}>
              下一步 {"->"} {nodeLabel(node.nextNodeId)}
            </button>
          ) : (
            <div className="branch-list">
              {node.options.map((option, optionIndex) => (
                <button key={`${node.id}-${optionIndex}`} className="branch-line" onClick={() => option.nextNodeId && onSelect(option.nextNodeId)}>
                  {option.label || `选项 ${optionIndex + 1}`} {"->"} {nodeLabel(option.nextNodeId)}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function NodeEditor({
  node,
  project,
  setProject,
  updatePlacement,
  deletePlacement,
  selectedNodeId,
  onDeleteNode,
  onOpenAnimationHelp
}: {
  node?: StoryNode;
  project: RenpyProject;
  setProject: (project: RenpyProject) => void;
  updatePlacement: (index: number, patch: Partial<Placement>) => void;
  deletePlacement: (index: number) => void;
  selectedNodeId: string;
  onDeleteNode: (nodeId: string) => void;
  onOpenAnimationHelp: () => void;
}) {
  const activeScene = project.scenes.find((scene) => scene.id === project.activeSceneId);

  if (!node) return <p>请选择节点</p>;

  function patchNode(patch: Partial<StoryNode>) {
    setProject(updateNode(project, selectedNodeId, (current) => ({ ...current, ...patch }) as StoryNode));
  }

  function addOption() {
    if (node?.type !== "choice") return;
    patchNode({ options: [...node.options, { label: `新选项 ${node.options.length + 1}` }] } as Partial<StoryNode>);
  }

  function deleteOption(index: number) {
    if (node?.type !== "choice") return;
    patchNode({ options: node.options.filter((_option, optionIndex) => optionIndex !== index) } as Partial<StoryNode>);
  }

  const nodeOptions = activeScene?.nodes.filter((item) => item.id !== node.id) || [];

  if (node.type === "choice") {
    return (
      <section>
        <div className="section-heading">
          <h2>选项节点</h2>
          <div className="button-cluster">
            <button onClick={addOption}>加选项</button>
            <button onClick={() => onDeleteNode(node.id)}>删节点</button>
          </div>
        </div>
        <label>
          选项提示
          <textarea value={node.prompt} onChange={(event) => patchNode({ prompt: event.target.value } as Partial<StoryNode>)} rows={3} />
        </label>
        {node.options.map((option, index) => (
          <div className="placement-card" key={index}>
            <div className="section-heading">
              <h2>选项 {index + 1}</h2>
              <button onClick={() => deleteOption(index)}>删除</button>
            </div>
            <label>
              按钮文字
              <input
                value={option.label}
                onChange={(event) =>
                  patchNode({
                    options: node.options.map((item, itemIndex) => (itemIndex === index ? { ...item, label: event.target.value } : item))
                  } as Partial<StoryNode>)
                }
              />
            </label>
            <label>
              跳转到
              <select
                value={option.nextNodeId || ""}
                onChange={(event) =>
                  patchNode({
                    options: node.options.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, nextNodeId: event.target.value || undefined } : item
                    )
                  } as Partial<StoryNode>)
                }
              >
                <option value="">顺序继续</option>
                {nodeOptions.map((item, itemIndex) => (
                  <option key={item.id} value={item.id}>
                    节点 {itemIndex + 1} - {summarizeNode(item).slice(0, 18)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
      </section>
    );
  }

  return (
    <section>
      <div className="section-heading">
        <h2>对话节点</h2>
        <button onClick={() => onDeleteNode(node.id)}>删节点</button>
      </div>
      <label>
        说话角色
        <select value={node.speakerCharacterId || ""} onChange={(event) => patchNode({ speakerCharacterId: event.target.value || undefined } as Partial<StoryNode>)}>
          <option value="">旁白</option>
          {project.characters.map((character) => (
            <option key={character.id} value={character.id}>
              {character.displayName}
            </option>
          ))}
        </select>
      </label>
      <label>
        对话内容
        <textarea value={node.text} onChange={(event) => patchNode({ text: event.target.value } as Partial<StoryNode>)} rows={5} />
      </label>
      <label>
        节点转场
        <select value={node.transition} onChange={(event) => patchNode({ transition: event.target.value as AnimationType } as Partial<StoryNode>)}>
          {transitionOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        下一节点
        <select value={node.nextNodeId || ""} onChange={(event) => patchNode({ nextNodeId: event.target.value || undefined } as Partial<StoryNode>)}>
          <option value="">顺序继续</option>
          {nodeOptions.map((item, index) => (
            <option key={item.id} value={item.id}>
              节点 {index + 1} - {summarizeNode(item).slice(0, 18)}
            </option>
          ))}
        </select>
      </label>
      <div className="section-heading">
        <h2>立绘动作</h2>
        <HelpButton onClick={onOpenAnimationHelp} />
      </div>
      <div className="placement-list">
        {node.placements.map((placement, index) => (
          <div className="placement-card" key={`${placement.assetId}-${index}`}>
            <div className="section-heading">
              <h2>立绘 {index + 1}</h2>
              <button onClick={() => deletePlacement(index)}>删除</button>
            </div>
            <label>
              对应角色
              <select value={placement.characterId} onChange={(event) => updatePlacement(index, { characterId: event.target.value })}>
                {project.characters.map((character) => (
                  <option key={character.id} value={character.id}>
                    {character.displayName}
                  </option>
                ))}
              </select>
            </label>
            <label>
              立绘素材
              <select value={placement.assetId} onChange={(event) => updatePlacement(index, { assetId: event.target.value })}>
                {project.assets
                  .filter((asset) => asset.type === "sprite")
                  .map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="two-column">
              <label>
                X
                <input type="number" value={placement.x} onChange={(event) => updatePlacement(index, { x: Number(event.target.value) })} />
              </label>
              <label>
                Y
                <input type="number" value={placement.y} onChange={(event) => updatePlacement(index, { y: Number(event.target.value) })} />
              </label>
            </div>
            <label>
              缩放 {placement.scale.toFixed(2)}
              <input
                type="range"
                min="0.2"
                max="2.4"
                step="0.05"
                value={placement.scale}
                onChange={(event) => updatePlacement(index, { scale: Number(event.target.value) })}
              />
            </label>
            <label>
              图层
              <input type="number" value={placement.layer} onChange={(event) => updatePlacement(index, { layer: Number(event.target.value) })} />
            </label>
            <label>
              动作
              <select value={placement.animation} onChange={(event) => updatePlacement(index, { animation: event.target.value as Placement["animation"] })}>
                {transitionOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
        {!node.placements.length && <p className="hint">从素材库点击一个立绘，就会添加到当前对话节点。</p>}
      </div>
    </section>
  );
}

function HelpDialog({ topic, onClose }: { topic: Exclude<HelpTopic, null>; onClose: () => void }) {
  const titleMap: Record<Exclude<HelpTopic, null>, string> = {
    asset: "素材添加说明",
    scene: "场景说明",
    character: "角色说明",
    node: "节点与分支说明",
    animation: "动画效果说明"
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="section-heading">
          <h2>{titleMap[topic]}</h2>
          <button onClick={onClose}>关闭</button>
        </div>
        {topic === "asset" && (
          <div className="help-content">
            <p>背景推荐 1280x720 或 1920x1080，横图，PNG/JPG/WEBP 最稳。立绘推荐透明 PNG，人物高度约 900-1600 像素，画布不要留太多空白。</p>
            <p>现在图片可选择 PNG、JPG、JPEG、WEBP、BMP、GIF、SVG、AVIF，也可从“所有文件”里尝试其他格式。发行前最推荐 PNG/JPG/WEBP，因为 Ren'Py 和不同电脑的兼容性更稳。</p>
            <div className="sample-assets">
              <div className="sample-bg">背景样例 16:9</div>
              <div className="sample-sprite">透明立绘样例</div>
            </div>
            <p>如果导入后看不到，优先检查：文件是否被移动、路径是否含网络盘、图片是否过大、格式是否是手机 HEIC。手机照片建议先另存为 JPG 或 PNG。</p>
          </div>
        )}
        {topic === "scene" && (
          <div className="help-content">
            <p>场景可以理解为故事的一幕，例如“教室”“街道”“结局”。每个场景有自己的背景和节点树。</p>
            <p>删除场景会删除这一幕里的所有对话与选项。至少需要保留一个场景。</p>
          </div>
        )}
        {topic === "character" && (
          <div className="help-content">
            <p>显示名是玩家看到的名字；Ren'Py 变量名用于导出脚本，建议使用英文小写，比如 mei、teacher。</p>
            <p>名字颜色只控制对话框里“角色名”的颜色，不是立绘颜色。默认立绘用于点击素材库立绘时自动匹配角色。</p>
          </div>
        )}
        {topic === "node" && (
          <div className="help-content">
            <p>对话节点负责显示一句旁白或角色台词。选项节点负责显示分支按钮。</p>
            <p>节点树里的箭头会显示“下一步”或每个选项跳到哪里。没有指定跳转时，会按节点顺序继续。</p>
          </div>
        )}
        {topic === "animation" && (
          <div className="help-content">
            <p>节点转场影响整句对话之后的画面变化；立绘动作影响某个角色图出现时的变化。</p>
            <p>推近、拉远、抖动、弹出会导出为自定义 Ren'Py 动作；擦除、百叶窗、方块、震动等会使用 Ren'Py 内置转场。</p>
          </div>
        )}
      </div>
    </div>
  );
}
