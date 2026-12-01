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
 * Groups by blocker and lists every board task that depends on it.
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
        <div>
          <h2 className="rk-section-title">Dependencias</h2>
          <p className="rk-section-sub">
            Relaciones GitHub (Blocked by / Blocking). Cada bloqueante lista las
            tareas que dependen de ella.
          </p>
        </div>
        {graph.edgeCount > 0 ? (
          <span className="rk-pill">
            {graph.byBlocker.length} bloqueante
            {graph.byBlocker.length === 1 ? "" : "s"} · {graph.edgeCount} vínculo
            {graph.edgeCount === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      {graph.byBlocker.length === 0 ? (
        <p className="rk-deps-empty">
          No hay relaciones Blocked by en este project. Marcá dependencias en
          GitHub (Relationships) y usá Traer.
        </p>
      ) : (
        <ul className="rk-deps-groups">
          {graph.byBlocker.map((group) => (
            <li key={group.blocker.id} className="rk-deps-group">
              <div className="rk-deps-group-head">
                <span className="rk-badge rk-badge-general">Bloquea</span>
                <NodeLabel node={group.blocker} />
              </div>
              <p className="rk-deps-group-label">
                Dependen de esta ({group.dependents.length})
              </p>
              <ul className="rk-deps-dependents">
                {group.dependents.map((dep) => (
                  <li key={dep.id} className="rk-deps-dependent">
                    <span className="rk-deps-arrow" aria-hidden>
                      ←
                    </span>
                    <NodeLabel node={dep} />
                    <span className="rk-chip rk-chip-dep">blocked by</span>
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
