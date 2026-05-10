import { describe, expect, it } from "vitest";
import { createEmptyProject } from "./projectFactory";
import { validateProject } from "./validation";

describe("validateProject", () => {
  it("accepts the default project", () => {
    expect(validateProject(createEmptyProject())).toEqual([]);
  });

  it("reports invalid references", () => {
    const project = createEmptyProject();
    project.scenes[0].backgroundAssetId = "missing";
    expect(validateProject(project)).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: "scenes.0.backgroundAssetId" })])
    );
  });
});
