/**
 * Build a readable Dependencias graph from GitHub Relationships
 * (`blockedBy` / `blocks`) — not Project fields, not `-D`.
 */

import type { GeneralTask, ProjectDocument, ProjectItem } from "@/lib/types";
import { contentIdLookup } from "@/lib/issueRelations";

export type DependencyNodeRef = {
  id: string;
  number?: number | null;
  title: string;
  url?: string | null;
};

export type DependencyBlockerGroup = {
  /** Issue that others wait on (appears in their `blockedBy`). */
  blocker: DependencyNodeRef;
  /** Issues blocked by this blocker (depend on it). */
  dependents: DependencyNodeRef[];
};

export type DependencyGraph = {
  /** Groups keyed by blocker → tasks that depend on it. */
  byBlocker: DependencyBlockerGroup[];
  /** Count of directed blockedBy edges on the board. */
  edgeCount: number;
};

type BoardNode = {
  id: string;
  number?: number | null;
  title: string;
  url?: string | null;
  blockedBy: string[];
  blocks: string[];
};

function boardNodes(doc: ProjectDocument): BoardNode[] {
  const out: BoardNode[] = [];
  const seen = new Set<string>();

  const push = (
    id: string | null | undefined,
    number: number | null | undefined,
    title: string,
    url: string | null | undefined,
    blockedBy: string[] | undefined,
    blocks: string[] | undefined,
  ) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push({
      id,
      number: number ?? null,
      title: title.trim() || id,
      url: url ?? null,
      blockedBy: blockedBy?.length ? [...blockedBy] : [],
      blocks: blocks?.length ? [...blocks] : [],
    });
  };

  for (const t of doc.generalTasks) {
    push(
      t.githubContentNodeId,
      t.issueNumber,
      t.title,
      t.url,
      t.blockedBy,
      t.blocks,
    );
  }
  for (const item of doc.items) {
    push(
      item.contentNodeId,
      item.number,
      item.title || `Item ${item.nodeId}`,
      item.url,
      item.blockedBy,
      item.blocks,
    );
  }
  return out;
}

function refFrom(
  id: string,
  lookup: Map<string, { number?: number | null; title?: string | null }>,
  urls: Map<string, string | null>,
): DependencyNodeRef {
  const hit = lookup.get(id);
  return {
    id,
    number: hit?.number ?? null,
    title: hit?.title?.trim() || id,
    url: urls.get(id) ?? null,
  };
}

/**
 * Invert `blockedBy` edges: for each blocker, list board issues that depend on it.
 * Also folds explicit `blocks` arrays when present.
 */
export function buildDependencyGraph(doc: ProjectDocument): DependencyGraph {
  const nodes = boardNodes(doc);
  const lookup = contentIdLookup(doc.items, doc.generalTasks);
  const urls = new Map<string, string | null>();
  for (const n of nodes) urls.set(n.id, n.url);

  // blockerId → set of dependent ids
  const dependents = new Map<string, Set<string>>();
  let edgeCount = 0;

  const addEdge = (blockerId: string, dependentId: string) => {
    if (!blockerId || !dependentId || blockerId === dependentId) return;
    let set = dependents.get(blockerId);
    if (!set) {
      set = new Set();
      dependents.set(blockerId, set);
    }
    if (!set.has(dependentId)) {
      set.add(dependentId);
      edgeCount += 1;
    }
  };

  for (const n of nodes) {
    for (const blockerId of n.blockedBy) {
      addEdge(blockerId, n.id);
    }
    for (const blockedId of n.blocks) {
      addEdge(n.id, blockedId);
    }
  }

  // Also walk project.links if present (aggregate map from Traer)
  const linkBlockedBy = doc.links?.blockedBy ?? {};
  for (const [dependentId, blockers] of Object.entries(linkBlockedBy)) {
    for (const blockerId of blockers ?? []) {
      addEdge(blockerId, dependentId);
    }
  }
  const linkBlocks = doc.links?.blocks ?? {};
  for (const [blockerId, blocked] of Object.entries(linkBlocks)) {
    for (const dependentId of blocked ?? []) {
      addEdge(blockerId, dependentId);
    }
  }

  const byBlocker: DependencyBlockerGroup[] = [];
  for (const [blockerId, deps] of dependents) {
    const dependentsList = [...deps]
      .map((id) => refFrom(id, lookup, urls))
      .sort((a, b) => {
        const an = a.number ?? Number.MAX_SAFE_INTEGER;
        const bn = b.number ?? Number.MAX_SAFE_INTEGER;
        if (an !== bn) return an - bn;
        return a.title.localeCompare(b.title);
      });
    byBlocker.push({
      blocker: refFrom(blockerId, lookup, urls),
      dependents: dependentsList,
    });
  }

  byBlocker.sort((a, b) => {
    const an = a.blocker.number ?? Number.MAX_SAFE_INTEGER;
    const bn = b.blocker.number ?? Number.MAX_SAFE_INTEGER;
    if (an !== bn) return an - bn;
    return a.blocker.title.localeCompare(b.blocker.title);
  });

  return { byBlocker, edgeCount };
}

/** Test helpers — expose board scan without UI. */
export function collectBlockedEdgesForTests(
  items: ProjectItem[],
  generalTasks: GeneralTask[],
): Array<{ blocker: string; dependent: string }> {
  const edges: Array<{ blocker: string; dependent: string }> = [];
  const seen = new Set<string>();
  const push = (blocker: string, dependent: string) => {
    const key = `${blocker}>${dependent}`;
    if (seen.has(key) || !blocker || !dependent) return;
    seen.add(key);
    edges.push({ blocker, dependent });
  };
  for (const t of generalTasks) {
    for (const b of t.blockedBy ?? []) {
      if (t.githubContentNodeId) push(b, t.githubContentNodeId);
    }
  }
  for (const it of items) {
    for (const b of it.blockedBy ?? []) {
      if (it.contentNodeId) push(b, it.contentNodeId);
    }
  }
  return edges;
}
