import { afterEach, describe, expect, it } from "vitest";
import type { ProjectDocument } from "./types";
import {
  isViewOnly,
  mergeViewerLocalSprintWrite,
  VIEWER_READONLY_MESSAGE,
  viewerReadonlyPayload,
} from "./viewOnly";

function stubProject(over: Partial<ProjectDocument> = {}): ProjectDocument {
  return {
    projectId: "PVT_test",
    number: 1,
    title: "Test",
    owner: "ulisesMonte",
    url: "",
    pulledAt: null,
    fields: [],
    items: [{ nodeId: "keep-me" } as ProjectDocument["items"][number]],
    generalTasks: [],
    dirty: false,
    sprints: [{ id: "sp-1", name: "S1", quarter: "Q1", year: 2026, status: "planned" }],
    currentQuarter: { quarter: "Q1", year: 2026 },
    ...over,
  } as ProjectDocument;
}

describe("viewOnly", () => {
  const prev = process.env.NEXT_PUBLIC_VIEW_ONLY;

  afterEach(() => {
    if (prev === undefined) delete process.env.NEXT_PUBLIC_VIEW_ONLY;
    else process.env.NEXT_PUBLIC_VIEW_ONLY = prev;
  });

  it("is false when unset", () => {
    delete process.env.NEXT_PUBLIC_VIEW_ONLY;
    expect(isViewOnly()).toBe(false);
  });

  it("is true only for literal true", () => {
    process.env.NEXT_PUBLIC_VIEW_ONLY = "true";
    expect(isViewOnly()).toBe(true);
    process.env.NEXT_PUBLIC_VIEW_ONLY = "1";
    expect(isViewOnly()).toBe(false);
    process.env.NEXT_PUBLIC_VIEW_ONLY = "false";
    expect(isViewOnly()).toBe(false);
  });

  it("exposes a stable viewer message payload", () => {
    expect(VIEWER_READONLY_MESSAGE).toMatch(/visor/i);
    expect(viewerReadonlyPayload()).toEqual({
      error: VIEWER_READONLY_MESSAGE,
      viewOnly: true,
    });
  });

  it("mergeViewerLocalSprintWrite keeps items and applies sprints", () => {
    const existing = stubProject();
    const body = stubProject({
      sprints: [
        {
          id: "sp-2",
          name: "Nuevo",
          quarter: "Q2",
          year: 2026,
          status: "planned",
        },
      ],
      currentQuarter: { quarter: "Q2", year: 2026 },
      items: [],
      title: "HACKED",
    });
    const merged = mergeViewerLocalSprintWrite(existing, body);
    expect(merged.sprints).toHaveLength(1);
    expect(merged.sprints?.[0].name).toBe("Nuevo");
    expect(merged.currentQuarter?.quarter).toBe("Q2");
    expect(merged.items).toHaveLength(1);
    expect(merged.title).toBe("Test");
    expect(merged.dirty).toBe(true);
  });
});
