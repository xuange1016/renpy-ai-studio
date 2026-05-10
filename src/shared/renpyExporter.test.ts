import { describe, expect, it } from "vitest";
import { generateRenpyScript } from "./renpyExporter";
import type { RenpyProject } from "./types";

const project: RenpyProject = {
  schemaVersion: 1,
  meta: {
    title: "雨夜重逢",
    slug: "rain-reunion",
    author: "Tester",
    resolution: { width: 1280, height: 720 }
  },
  characters: [
    {
      id: "char_a",
      name: "lin",
      displayName: "林",
      textColor: "#336699"
    }
  ],
  assets: [
    {
      id: "bg_school",
      type: "background",
      name: "school-night.png",
      sourcePath: "C:/assets/school-night.png",
      projectPath: "game/backgrounds/school-night.png"
    },
    {
      id: "sprite_lin",
      type: "sprite",
      name: "lin-normal.png",
      sourcePath: "C:/assets/lin-normal.png",
      projectPath: "game/sprites/lin-normal.png"
    }
  ],
  scenes: [
    {
      id: "scene_intro",
      name: "开场",
      backgroundAssetId: "bg_school",
      nodes: [
        {
          id: "node_1",
          type: "dialogue",
          speakerCharacterId: "char_a",
          text: "你终于来了。",
          placements: [
            {
              characterId: "char_a",
              assetId: "sprite_lin",
              x: 640,
              y: 700,
              scale: 1,
              layer: 10,
              animation: "dissolve"
            }
          ],
          transition: "dissolve"
        },
        {
          id: "choice_1",
          type: "choice",
          prompt: "要怎么回答？",
          options: [{ label: "道歉" }, { label: "沉默" }]
        }
      ]
    }
  ],
  activeSceneId: "scene_intro"
};

describe("generateRenpyScript", () => {
  it("renders characters, assets, dialogue, placement transforms, and choices", () => {
    const script = generateRenpyScript(project);

    expect(script).toContain('define lin = Character("林", color="#336699")');
    expect(script).toContain('image school_night = "backgrounds/school-night.png"');
    expect(script).toContain("transform pos_640_700_100_10:");
    expect(script).toContain("scene school_night with dissolve");
    expect(script).toContain("label node_1:");
    expect(script).toContain("show lin_normal at pos_640_700_100_10 zorder 10 with dissolve");
    expect(script).toContain('lin "你终于来了。"');
    expect(script).toContain("menu:");
    expect(script).toContain('"道歉":');
  });
});
