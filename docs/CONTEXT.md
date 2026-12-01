# Contexto del proyecto — Rakkau Ops Platform

Documento de referencia para desarrollo, revisiones y pruebas E2E. La UI está en **español**; el código y commits en inglés están bien.

## Qué es

PoC de planilla operativa Rakkau sobre **GitHub Projects v2**, sin base de datos:

- Fuente de verdad remota: **Project v2 + issues** en GitHub.
- Copia local: JSON en `data/projects/<projectId>.json`.
- Flujo operativo (edición): **Traer de GitHub** → editar en UI → **Publicar en GitHub**.
- Flujo **viewer** (branch `frontend`): **list + Traer** → árbol solo lectura (ojo). Sin push ni ediciones.

Jerarquía: **tarea general** (raíz sin `Issue.parent`) → **subtareas N-nivel** vía `parentIssueContentId` (GitHub `Issue.parent` / `subIssues`). Los padres intermedios quedan como `items` (no se aplanan a generalTasks).

## Modo viewer (`NEXT_PUBLIC_VIEW_ONLY`)

Flag client+server en `lib/viewOnly.ts`. Con `NEXT_PUBLIC_VIEW_ONLY=true` (default en `.env.example` / branch frontend):

| Área | Comportamiento |
|------|----------------|
| UI | Pill «Solo lectura»; botón **Traer** (listado o URL/owner/nº/PVT_); ojo en filas; sin lápiz/basura/`+`/agregar/Publicar Project; sin pestaña Objetivos Q; repo de issues solo como dato si existe. Tabla de progreso fija: **Título · Tipo · Labels · Status · Estado op. · Responsable · Dependencias · Avance% · Asignados · Vence · Jira** (Dependencias = Relationships `blockedBy`/`blocking`; semáforos + barras). **Sprints**: crear/editar/borrar sí (JSON local); «Publicar milestone» es mutación explícita por repo de las issues del sprint. |
| API | GET list/project + POST pull OK. Push, fields POST, delete ítem → **405** + mensaje viewer. PUT project: en viewer solo mergea `sprints` + `currentQuarter` al JSON; otros campos del body se ignoran (405 si el body no trae sprints/quarter). |
| Pull | Misma pipeline de map items + rebuild hierarchy + normalize; **sin** `ensureAllUiFieldsOnGitHub` / `createField` / push. Solo define/actualiza JSON local. Conserva `sprints` / `currentQuarter` locales al traer. Trae Relationships + milestones. Si la API falla (p. ej. token 401), responde conservando el JSON local — no bloquea editar sprints. |
| Scopes | Con `read:project` (+ `repo` si privado) alcanza para listar y traer. |

Checklist manual: elegir Project → Traer → árbol con Status/Dependencias/asignados/Due/Sprint/Responsable/EstadoOperativo/% avance → ojo abre detalle → Crear sprint local → Publicar milestone (multi-repo).

## Arranque y entorno

```bash
npm install
cp .env.example .env.local   # GH_TOKEN; NEXT_PUBLIC_VIEW_ONLY; GH_ISSUE_REPOSITORY opcional
npm run dev                  # http://localhost:3000
npm test                     # vitest unitario
```

| Variable | Uso |
|----------|-----|
| `GH_TOKEN` | PAT classic. Visor: `read:project` (+ `repo` si issues privados). Edición/push: `project` write. Publicar sprint→milestone: `repo`. **Solo servidor**, nunca en JSON ni client. |
| `NEXT_PUBLIC_VIEW_ONLY` | `true` = visor solo lectura (UI + API). Traer no muta Projects. **Excepción:** `POST …/sprints/:id/publish` (milestones) es mutación explícita y está permitida. |
| `GH_ISSUE_REPOSITORY` | Fallback opcional `owner/repo`. En edición, **la UI «Repo de issues»** (persistida en el JSON del project / index) tiene prioridad al publicar. |
| `JIRA_BASE_URL` / `NEXT_PUBLIC_JIRA_BASE_URL` | Base para links `…/browse/KEY`. Sin esto la columna Jira muestra solo el key. |

### Repo de issues (dinámico)

- Al **listar / traer** Projects se descubren repos vinculados al Project v2 (y, si hace falta, URLs de ítems / owner).
- Quedan en `ProjectDocument.availableRepositories` y alimentan un **`<select>` de GitHub** («Repo de issues»): solo opciones traídas de GitHub, no texto libre.
- La elección del usuario vive en `issueRepository` (también espejada en `index.json`).
- Al **publicar**, `resolveIssueRepositoryId` usa: UI → env fallback → discovery.

Sin token: UI offline con fixtures (`PVT_kwDODEMO_*` no hace push real).

## Lab E2E (GitHub real)

| Item | Valor |
|------|--------|
| Project | CIAM Ops Hybrid Test — `PVT_kwHOB_sFhs4BpSjO` |
| URL | https://github.com/users/ulisesMonte/projects/3 |
| JSON local | `data/projects/PVT_kwHOB_sFhs4BpSjO.json` |
| Repo issues | `ulisesMonte/ciam-ops-hybrid-test` |

Prueba E2E: baseline en GitHub → pull → editar campos → push → pull verificación. Plantilla de evidencias: [`e2e-github-sync-evidence.md`](./e2e-github-sync-evidence.md). Snapshots opcionales: `test-fixtures/e2e-runs/<fecha>/`.

## Modelo de datos (resumen)

### `ProjectDocument`

- `fields[]` — catálogo de columnas del Project (GitHub + `pendingCreate` local).
- `macroTasks[]` — **macros / objetivos de Q** con `stages[]` (objetivo + dueDate + done); local-first, se conservan en pull.
- `generalTasks[]` — tareas generales (planificación + refs GitHub); opcional `parentMacroId`.
- `items[]` — subtareas / filas hijas (`fieldValues`, `parentTaskId`, `parentIssueContentId`).
- `dirty` — cambios locales no publicados; pull sin `force` falla si `dirty: true`.
- `fieldsSchemaVersion` / `tasksSchemaVersion` — migraciones de esquema.

Jerarquía: **Macro (Objetivos Q)** → tareas generales → subtareas.

### Campos canónicos Rakkau → columna GitHub

| Negocio | Nombre columna | Dónde en local (tarea general) |
|---------|----------------|--------------------------------|
| ID iniciativa | `Task` | `GeneralTask.id` + column Task |
| Dependencia (legacy) | `HasDependency`, `DependsOn`, título `-D` | **Deprecado** como fuente de verdad; se conserva en sync |
| Blocked by / Blocking | GitHub Issue Relationships | `blockedBy[]` / `blocks[]` + `links` (content node IDs). Filtro «Bloqueada» / wash cyan |
| Planificación | `Sprint`, `Quarter`, `DueDate` | props `GeneralTask` |
| Sprints → Milestones | publish explícito | `POST /api/projects/:id/sprints/:sprintId/publish` crea/actualiza milestone por repo y asigna issues con field Sprint = nombre |
| Responsable | `Responsable` | props `GeneralTask` (`rakkau` \| `cliente`); `cliente` → wash sky en fila |
| Estado operativo | `EstadoOperativo` | props `GeneralTask` (`a tiempo` \| `impactado` \| `pausado`) — distinto del Status nativo GH |
| Avance % | (derivado) | subtareas cerradas / total (`lib/taskProgress.ts`) |
| Bloqueo (Status) | Status «Bloqueado» (+ `BlockedReason` opcional) | Semáforo; distinto de Relationships |
| Jira | parseado del `body`/descripción | `jiraKey` (+ link si `JIRA_BASE_URL`); columna + filtro en visor |
| Custom (ej.) | `Track / Journey` | `GeneralTask.githubFieldValues["Track / Journey"]` |

Subtareas: todo en `ProjectItem.fieldValues` keyed por **nombre de columna**.

Detalle: [`project-fields-schema.md`](./project-fields-schema.md), [`project-tasks-schema.md`](./project-tasks-schema.md).

## Mapa de código

| Área | Archivos |
|------|----------|
| Tipos | `lib/types.ts` (`CANONICAL_FIELDS`, `GeneralTask`, `ProjectItem`) |
| Pull / push GraphQL | `lib/github/graphql.ts` |
| Columnas ↔ GitHub | `lib/github/projectFieldsSchema.ts`, `fieldProvisioning.ts` |
| Ítems ↔ board | `lib/github/projectTasksSchema.ts` (`mapGitHubProjectItems`, `mergeTasksAfterPush`) |
| Jerarquía padre/hijo + repo issues | `lib/github/issueHierarchy.ts` (`discoverIssueRepositories`, `resolveIssueRepositoryId`) |
| Sync campos padre | `lib/github/generalTaskFields.ts` |
| Invariantes | `lib/github/projectInvariants.ts` |
| UI tabla + panel | `components/HierarchyTable.tsx`, `OpsDashboard.tsx` |
| Columnas UI | `lib/githubTableColumns.ts` |
| Persistencia | `lib/fs/store.ts`, `app/api/projects/[projectId]/*` |

### Pipeline pull (orden)

1. `mapGitHubProjectFields` → `fields[]`
2. `ensureAllUiFieldsOnGitHub` (provision columnas) — **omitido en viewer**
3. `mapGitHubProjectItems` → `items[]`
4. `rebuildProjectHierarchyFromGitHub` → `generalTasks[]` + subtareas
5. `normalizeProjectHierarchy`

### Pipeline push (orden)

1. Provision fields pendientes
2. Sync drafts/issues, sub-issues, field values por fila
3. `pullProject` + **`mergeTasksAfterPush`** (no vaciar `generalTasks`)
4. Escribir JSON `dirty: false` si OK

## API local

| Método | Ruta | Notas |
|--------|------|--------|
| GET/PUT | `/api/projects/:id` | Lee/guarda JSON; PUT coalesce ~40ms desde UI. **Viewer: PUT → 405** |
| POST | `/api/projects/:id/pull` | `force: true` sobrescribe local; viewer sin provision |
| POST | `/api/projects/:id/push` | Rechaza DEMO ids; 401 sin token; **viewer → 405** |
| POST | `/api/projects/:id/sprints/:sprintId/publish` | Sprint → milestones + assign issues. **Permitido en VIEW_ONLY** (mutación explícita). |
| POST | `/api/projects/:id/fields` | createField; **viewer → 405** |
| DELETE | `/api/projects/:id/items/:itemId` | **viewer → 405** |

## Convenciones al cambiar código

1. **Minimizar alcance** — no mezclar refactors con fixes de sync.
2. **Tarea general** — canónicos en props; custom en `githubFieldValues`; push vía `projectItemFromGeneralTask` en `graphql.ts`.
3. **Post-push** — siempre enriquecer con `mergeTasksAfterPush`, no reemplazar `generalTasks` solo desde subtareas.
4. **Panel editar** — canónicos arriba; «Campos del proyecto» = `githubEditPanelCustomColumns` (sin duplicar canónicos).
5. **Tests** — añadir casos en `lib/github/*.test.ts`; E2E live solo con `GH_TOKEN` (ver script cuando exista).

## Documentación relacionada (repo)

- [`README.md`](../README.md) — arranque rápido
- [`project-fields-schema.md`](./project-fields-schema.md)
- [`project-tasks-schema.md`](./project-tasks-schema.md)
- [`e2e-github-sync-evidence.md`](./e2e-github-sync-evidence.md) — evidencias E2E

Contrato de fields ampliado (store PM): documento `contrato-fields-rakkau-ops.md` en el Agent Store del proyecto CIAM.

## Cursor / agentes

Reglas persistentes: [`.cursor/rules/rakkau-ops-platform.mdc`](../.cursor/rules/rakkau-ops-platform.mdc). Leer este `CONTEXT.md` antes de tocar sync GitHub o jerarquía.
