"use client";

import { useMemo } from "react";
import type { ProjectDocument } from "@/lib/types";
import {
  buildDependencyGraph,
  type DependencyNodeRef,
} from "@/lib/dependencyGraph";

function NodeLabel({
  node,
  strong = false,
}: {
  node: DependencyNodeRef;
  strong?: boolean;
}) {
  const titleClass = strong
    ? "rk-deps-node-title rk-deps-node-title-strong"
    : "rk-deps-node-title";
  const label =
    node.number != null ? (
      <>
        <span className="rk-sub-issue">#{node.number}</span>{" "}
        <span className={titleClass}>{node.title}</span>
      </>
    ) : (
      <span className={titleClass}>{node.title}</span>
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
 * Vista Bloqueantes: una tarjeta por tarea que bloquea,
 * con las tareas bloqueadas listadas debajo.
 * Fuente: GitHub Relationships (`blockedBy` / `blocking`).
 */
export function DependenciasSection({
  project,
}: {
  project: ProjectDocument;
}) {
  const graph = useMemo(() => buildDependencyGraph(project), [project]);

  return (
    <section className="rk-deps-section" aria-label="Bloqueantes">
      {graph.byBlocker.length === 0 ? (
        <p className="rk-deps-empty">Sin relaciones todavía.</p>
      ) : (
        <ul className="rk-deps-groups">
          {graph.byBlocker.map((group) => (
            <li key={group.blocker.id} className="rk-deps-group">
              <div className="rk-deps-blocker">
                <NodeLabel node={group.blocker} strong />
              </div>
              <ul className="rk-deps-dependents" aria-label="Tareas bloqueadas">
                {group.dependents.map((dep) => (
                  <li key={dep.id} className="rk-deps-dependent">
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
