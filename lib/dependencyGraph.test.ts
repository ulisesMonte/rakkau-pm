import { describe, expect, it } from "vitest";
import type { ProjectDocument } from "@/lib/types";
import {
  buildDependencyGraph,
  collectBlockedEdgesForTests,
} from "@/lib/dependencyGraph";

function stubDoc(over: Partial<ProjectDocument> = {}): ProjectDocument {
  return {
    projectId: "PVT_test",
    number: 1,
    title: "Test",
    owner: "u",
    pulledAt: null,
    dirty: false,
    fields: [],
    generalTasks: [
      {
        id: "T1",
        title: "Auth",
        githubContentNodeId: "I_auth",
        issueNumber: 10,
        blocks: ["I_feat"],
      },
    ],
    items: [
      {
        nodeId: "PVTI_1",
        contentNodeId: "I_feat",
        number: 20,
        title: "Feature login",
        state: "OPEN",
        url: null,
        contentType: "Issue",
        fieldValues: {},
        parentTaskId: null,
        assignees: [],
        blockedBy: ["I_auth"],
      },
      {
        nodeId: "PVTI_2",
        contentNodeId: "I_ui",
        number: 21,
        title: "UI polish",
        state: "OPEN",
        url: null,
        contentType: "Issue",
        fieldValues: {},
        parentTaskId: null,
        assignees: [],
        blockedBy: ["I_auth"],
      },
    ],
    links: { blockedBy: {}, blocks: {} },
    ...over,
  } as ProjectDocument;
}

describe("dependencyGraph", () => {
  it("collects blockedBy edges", () => {
    const doc = stubDoc();
    expect(collectBlockedEdgesForTests(doc.items, doc.generalTasks)).toEqual([
      { blocker: "I_auth", dependent: "I_feat" },
      { blocker: "I_auth", dependent: "I_ui" },
    ]);
  });

  it("groups dependents under each blocker", () => {
    const graph = buildDependencyGraph(stubDoc());
    expect(graph.edgeCount).toBeGreaterThanOrEqual(2);
    expect(graph.byBlocker).toHaveLength(1);
    expect(graph.byBlocker[0].blocker.number).toBe(10);
    expect(graph.byBlocker[0].blocker.title).toBe("Auth");
    expect(
      graph.byBlocker[0].dependents.map((d) => d.number).sort(),
    ).toEqual([20, 21]);
  });

  it("returns empty when no relationships", () => {
    const graph = buildDependencyGraph(
      stubDoc({
        generalTasks: [{ id: "T1", title: "Solo" }],
        items: [],
        links: { blockedBy: {}, blocks: {} },
      }),
    );
    expect(graph.byBlocker).toEqual([]);
    expect(graph.edgeCount).toBe(0);
  });
});
