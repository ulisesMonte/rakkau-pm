"use client";

import { useMemo } from "react";
import type { ProjectDocument } from "@/lib/types";
import {
  buildDependencyGraph,
  type DependencyNodeRef,
} from "@/lib/dependencyGraph";

function NodeLabel({ node }: { node: DependencyNodeRef }) {
  const label =
    node.number != null ? (
      <>
        <span className="rk-sub-issue">#{node.number}</span>{" "}
        <span className="rk-deps-node-title">{node.title}</span>
      </>
    ) : (
      <span className="rk-deps-node-title">{node.title}</span>
    );

  if (node.url) {
    return (
      <a
        className="rk-deps-node-link"
        href={node.url}
        target="_blank"
        rel="noreferrer"
        title={node.title}
      >
        {label}
      </a>
    );
  }
  return <span title={node.title}>{label}</span>;
}

/**
 * Dedicated Dependencias block for the Tareas tab.
 * Source of truth: GitHub Relationships (`blockedBy` / `blocking`).
 */
export function DependenciasSection({
  project,
}: {
  project: ProjectDocument;
}) {
  const graph = useMemo(() => buildDependencyGraph(project), [project]);

  return (
    <section className="rk-deps-section" aria-label="Dependencias">
      <div className="rk-section-head">
        <h2 className="rk-section-title">Dependencias</h2>
      </div>

      {graph.byBlocker.length === 0 ? (
        <p className="rk-deps-empty">Sin relaciones todavía.</p>
      ) : (
        <ul className="rk-deps-groups">
          {graph.byBlocker.map((group) => (
            <li key={group.blocker.id} className="rk-deps-group">
              <div className="rk-deps-group-head">
                <NodeLabel node={group.blocker} />
              </div>
              <ul className="rk-deps-dependents">
                {group.dependents.map((dep) => (
                  <li key={dep.id} className="rk-deps-dependent">
                    <span className="rk-deps-arrow" aria-hidden>
                      ←
                    </span>
                    <NodeLabel node={dep} />
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
