import type { ProjectDocument } from "@/lib/types";

/**
 * Flag de visor solo lectura (branch frontend / PoC viewer).
 * Client + server: `NEXT_PUBLIC_VIEW_ONLY=true`.
 *
 * Bloquea mutaciones a GitHub Projects / items / fields. Los sprints y el
 * quarter actual sí pueden persistirse en JSON local (planificación offline);
 * publicar milestones / Project fields sigue requiriendo token + rutas dedicadas.
 */
export function isViewOnly(): boolean {
  return process.env.NEXT_PUBLIC_VIEW_ONLY === "true";
}

export const VIEWER_READONLY_MESSAGE =
  "Modo visor: solo lectura. No se permiten mutaciones.";

/** Respuesta JSON estándar para rutas de mutación en modo viewer. */
export function viewerReadonlyPayload() {
  return {
    error: VIEWER_READONLY_MESSAGE,
    viewOnly: true,
  };
}

/**
 * En VIEW_ONLY, mergeá solo sprints + currentQuarter (+ dirty) sobre el doc
 * existente. Cualquier otro campo del body se ignora.
 */
export function mergeViewerLocalSprintWrite(
  existing: ProjectDocument,
  body: ProjectDocument,
): ProjectDocument {
  return {
    ...existing,
    sprints: body.sprints ?? existing.sprints ?? [],
    currentQuarter: body.currentQuarter ?? existing.currentQuarter,
    dirty: true,
  };
}
