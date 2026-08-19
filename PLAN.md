# Plan — Plugin SDD para Claude Code

> **Este documento describe la v1.0 y se conserva como registro de diseño.**
> La v1.1 lleva el modelo completo al plugin —20 comandos, dos skills, auditor
> determinista, kanban y hook— y está diseñada en [PLAN-port.md](PLAN-port.md).
> Cuatro decisiones de §3 quedaron revertidas ahí: "markdown puro sin scripts",
> "sin `DECISIONS.md`", "el grafo no se genera" y el alcance de §2.
>
> Estado: v1 implementada y validada por la CLI de Claude Code; smoke funcional pendiente.
> Última actualización: 2026-08-08

---

## 1. Propósito

Empaquetar el núcleo del modelo SDD como plugin instalable de Claude Code, para que
incorporarlo a un proyecto nuevo sea `plugin install` en lugar de copiar archivos a mano.

**El valor central para el dev:** corre `/sdd:status` y sabe en qué parte del workflow está y qué
sigue. Vuelve al proyecto después de dos días, no se acuerda si ya validó, corre `/sdd:status` y el
plugin le dice "el refine y el generate están hechos, sigue validate, ¿lo corro?".

**El valor para el TL:** una línea de instalación por proyecto, versionado semver, y
actualizaciones con `plugin update` en lugar de sincronizar carpetas.

---

## 2. Alcance

### Entra (7 comandos + 1 skill)

| Pieza | Rol |
|---|---|
| `/sdd:status` | Dispatcher: detecta estado y propone el siguiente paso |
| `/sdd:refine` | `drafts/` → `input.md` |
| `/sdd:generate` | `input.md` → 4 artefactos + registro |
| `/sdd:validate` | Verifica cobertura del brief; habilita implement |
| `/sdd:implement` | Código + tests con loop TDD |
| `/sdd:review` | Gate final; cierra la feature |
| `/sdd:metrics` | Reporte de calidad de la spec |
| Skill de gobernanza | Las reglas que hoy viven en `CLAUDE.md` |

### No entra

Los otros 18 comandos del modelo: `/sdd-log`, `/sdd-scan`, `/sdd-task`, `/sdd-fix`,
`/sdd-e2e`, `/sdd-checklist`, `/sdd-health`, `/sdd-metrics-summary`, `/sdd-handoff`,
`/sdd-compact-guide`, `/sdd-context-budget`, `/sdd-test`, `/sdd-explain`, `/sdd-setup`,
los tres `/sdd-jira-*`, y el script `sdd-audit.mjs`.

Tampoco entra ninguna herramienta de terceros: Cursor, Jira/Atlassian, ProGuide, MCPs,
`ccusage`, gestores de paquetes, ni el servidor de kanban.

### Principio que define el límite

> Los artefactos, los gates y la máquina de estados **son el modelo**.
> Todo lo que nombra una herramienta de terceros **es adaptador** y no viaja.

Claude Code sí se asume: es el harness, no una dependencia. Está bien usar slash commands,
frontmatter, `allowed-tools`, skills y `AskUserQuestion`.

---

## 3. Decisiones de diseño

| Decisión | Por qué | Consecuencia asumida |
|---|---|---|
| Solo los 5 del ciclo + metrics + dispatcher | Son los que tienen gates duros entre sí | Los satélites se quedan en `sdd-model-v1.1` |
| ~~`/sdd-log` afuera~~ | El equipo no va a registrar decisiones formalmente | Sin `DECISIONS.md` · **revertida en v1.1**, con la mitad del alcance: registra desvíos, no autoriza saltos de gate — eso vive en los bloques `## * Override` |
| Gobernanza como skill | Un plugin no puede escribir `CLAUDE.md` en el proyecto del dev | Las reglas viajan con la instalación |
| Nombres canónicos namespaced | Claude Code usa el namespace del plugin para evitar colisiones | Los siete se publican como `/sdd:status`, `/sdd:refine`, etc. El dispatcher se llama `status` para no repetir la palabra y para decir qué hace |
| ~~Markdown puro, sin scripts~~ | Portabilidad a cualquier stack, sin Node ni rutas de plugin en runtime | El dispatcher detecta estado leyendo archivos, no ejecutando un `.mjs` · **revertida en v1.1**: el auditor y el kanban viajan sin dependencias npm, y `/sdd:health` cae a prosa si no hay Node |
| Sin gestor de paquetes | Un plugin para proyectos nuevos no puede asumir ecosistema | `plan.md` declara los comandos del proyecto |
| ~~El grafo no se genera~~ | En el plugin nadie lo lee: los que lo usaban para routing (`/sdd-task`, `/sdd-fix`) están afuera | Se reactiva si esos comandos entran · **revertida en v1.1**: entraron los dos, y `/sdd:scan` lo genera |
| Cursor afuera | Acoplamiento a una suscripción que puede desaparecer | La delegación puede pasar igual: `cursor-pluguins-cc` ya es invocable por el modelo, sin que SDD la orqueste |
| Subagentes a v1.1 | Primero medir cuánto contexto consume implement de verdad | Hoy implement corre inline, que es la garantía más fuerte de TDD |

### Nota sobre el ahorro de contexto

Fue la motivación original del proyecto. Al quitar Cursor y postergar subagentes, el plugin
v1 **no** provee ahorro de contexto por sí mismo — pasa a ser algo que el harness hace o no.
Está aceptado a cambio de cero acoplamiento. Ver §10 para el roadmap.

---

## 4. Estado actual

La v1 está empaquetada con manifest, marketplace, siete comandos, skill de gobernanza,
README y licencia. Los comandos tienen frontmatter, resolución uniforme de feature y contratos
productor/consumidor explícitos para `Validate`, `Implement` y `Review`.

La referencia opcional a `/sdd-e2e` se conserva deliberadamente; no se ejecuta ni se distribuye.
No hay dependencias de runtime, scripts ni suposiciones de gestor de paquetes. Todo el contenido
del plugin usa Markdown y line endings LF.

La CLI Claude Code 2.1.224 validó ambos manifests en modo estricto y una instalación aislada
detectó el plugin `sdd@1.0.0`, sus siete comandos y la skill `governance`.

---

## 5. Diseño de `/sdd:status` (dispatcher)

La única pieza nueva del plugin. Todo lo demás es el modelo existente, limpiado.

### 5.1 Principios

- **Determinista.** Lee archivos y compara valores. No infiere ni opina.
- **Propone uno.** Un solo siguiente paso, con confirmación. No encadena comandos.
- **No modifica nada.** Es solo lectura.
- **Lee valores, no presencia.** El error clásico sería chequear "¿existe el bloque
  `## Validate`?" y avanzar. Los dos estados más frecuentes —validate con gaps y review
  rechazado— tienen el bloque presente con un valor que **prohíbe** avanzar.

### 5.2 Paso 1 — Resolver la feature

1. Si existe el registro, validar primero que cada entrada `OPEN` tenga carpeta/status
   coincidente y que ninguna carpeta local `OPEN` esté omitida.
2. Filtrar `status: OPEN` solo después de validar.
   - Exactamente una → usarla sin preguntar.
   - Más de una → listar (`id`, `owner`, `sprint`) y preguntar cuál.
   - Ninguna → ordenar las cerradas por `closed` ISO 8601. Si el `input.md` raíz difiere del
     snapshot de la última cerrada, tratarlo como un brief nuevo; si no, reportar cierre.
3. Solo si no existe el registro, operar sobre `feature.status.md` y avisar que falta.
4. Sin feature, `input.md` ni archivos en `drafts/` → **estado cero**. Con drafts → refine;
   con `input.md` → generate.

### 5.3 Paso 2 — Relevar hechos

Sobre la feature resuelta, y **solo** estos archivos:

| Hecho | Dónde se lee |
|---|---|
| F1 · ¿existe el brief? | antes de registrar, `input.md` raíz; con feature, `specs/[id]/input.md` |
| F2 · ¿están los 4 artefactos? | `specs/[id]/{constitution,spec,plan,tasks}.md` |
| F3 · ¿corrió validate y con qué resultado? | último `## Validate` → `gaps_encontrados` + gaps accionables VNNN |
| F4 · ¿cuántas tasks completas? | conteo de `[x]` sobre el total en `tasks.md` |
| F5 · ¿hay evidencia de implementación? | último `## Implement` válido posterior al Validate/F3O vigente |
| F6 · ¿corrió review y con qué resultado? | último `## Review` posterior a F5 → resultado + hallazgos RNNN |
| F7 · status declarado | `feature.status.md` y `features.yaml` |
| F3O · ¿hubo override humano? | `## Gate Override` posterior al último Validate y `authorized: true` |

Los bloques F3, F3O, F5 y F6 viven todos en `metrics/[id]-metrics.md`: una sola lectura.

### 5.4 Paso 3 — Mapear a estado y siguiente paso

Se evalúa **de abajo hacia arriba**: gana el estado más avanzado que cumpla.

| # | Condición | Estado | Siguiente paso |
|---|---|---|---|
| 1 | `F6 = APROBADO` y `F7 = CLOSED` | Feature cerrada | Arrancar la próxima: borradores en `drafts/` → `/sdd:refine` |
| 2 | `F6 = PENDIENTE` | Review rechazó | Resolver los gaps del reporte y volver a `/sdd:review` |
| 3 | `F3` con gaps `> 0` y sin F3O vigente | Validate encontró gaps | Ajustar los artefactos indicados y volver a `/sdd:validate` |
| 4 | `F5` presente y sin `F6` | Implementado, sin review | `/sdd:review` |
| 5 | `F4` parcial (`n` de `m`) y (`F3 = 0` o F3O vigente) | Implementación a medias | Seguir `/sdd:implement` — mostrar `n/m` |
| 6 | `F3` con `gaps_encontrados = 0` | Validado | `/sdd:implement` |
| 7 | `F2` presente, sin `F3` | Artefactos generados, sin validar | `/sdd:validate` |
| 8 | `F1` presente, sin `F2` | Brief listo | `/sdd:generate` |
| 9 | `drafts/` con contenido, sin `F1` | Borradores sin pulir | `/sdd:refine` |
| 10 | nada de lo anterior | Estado cero | Crear `drafts/` y poner notas, wireframes, restricciones |

### 5.5 Formato de salida

Una sola pantalla:

```
Feature: 003-panel-alertas (OPEN · owner: mario · sprint: 2026-Q3)

  ✅ refine      input.md
  ✅ generate    4 artefactos + registro
  ✅ validate    0 gaps
  🔄 implement   2 de 5 tasks
  ⬜ review

Siguiente: seguir /sdd:implement — quedan T003, T004, T005.

¿Lo corro?
```

Reglas del reporte: los pasos que no corrieron van en `⬜`, no se omiten. Si un gate
está rechazado, el ícono es `⚠️` y el motivo va en la línea. La pregunta final es una sola.

### 5.6 Bordes

| Borde | Comportamiento |
|---|---|
| Varias features `OPEN` | Listar y preguntar; nunca elegir por el dev |
| Feature `OPEN` sin carpeta en `specs/` | Reportar la inconsistencia y parar |
| Artefactos presentes sin archivo de métricas | Estado 7: validate no corrió |
| `tasks.md` sin ninguna task | Reportar que `generate` produjo un `tasks.md` vacío |
| `input.md` que parece borrador crudo | Avisar, y sugerir `/sdd:refine` igual |
| Registro ausente pero `specs/` con contenido | Operar sobre `feature.status.md` y avisar |

### 5.7 Fuera de alcance de `/sdd:status`

No ejecuta el comando que propone sin confirmación. No corrige inconsistencias. No escribe
en ningún artefacto. No sugiere instalar nada.

---

## 6. Diseño de la skill de gobernanza

`skills/governance/SKILL.md`. Existe porque un plugin no puede escribir un `CLAUDE.md`
en el proyecto del dev: sin ella, estas reglas no viajan y los comandos corren sin marco.

### Contenido

- **Los gates son no negociables.** Cada comando verifica que el paso anterior ocurrió.
  En v1 solo Validate → Implement admite override, con confirmación humana persistida en F3O.
  Review y cierre nunca se fuerzan.
- **Colisiones.** Antes de tocar archivos, intersectar los `touches` de la feature actual
  contra toda otra feature `OPEN` de otro owner en `features.yaml`. Si hay intersección,
  reportarla y esperar decisión humana. Nunca pisar trabajo ajeno en silencio.
- **Sin suposiciones de stack.** Usar los comandos que declara la sección
  `## Comandos del proyecto` de `plan.md`. Nunca asumir gestor de paquetes ni ecosistema.
  En brownfield, lo que declare `existing-arch.md` tiene prioridad.
- **Límites de tamaño.** `constitution.md` ≤ 60 líneas, `spec.md` ≤ 80, `plan.md` ≤ 50,
  `tasks.md` ≤ 40 activas. Los artefactos que crecen se vuelven contexto muerto.
- **Routing de contexto.** Si existe `graph/domain.yaml`, leer solo los archivos del dominio
  afectado en vez de escanear el codebase. Si no existe, no pasa nada.
- **TDD.** Los tests van antes de la implementación. El refactor por task revisa duplicación,
  nombres y abstracción prematura, sin agregar comportamiento.
- **No inventar arquitectura** que no esté en `plan.md`.
- **Contrato negativo.** Nada listado en `## Fuera de scope (v1)` de `spec.md` puede
  implementarse, aunque aparezca en `drafts/`, en comentarios del código o en la conversación.
- **Precedencia.** Ante conflicto entre una sugerencia y el modelo, manda el modelo.

### Forma

Progressive disclosure: la skill enruta, no duplica. Si crece, se parte en
`references/` por área (gobernanza, implementación, review) y el `SKILL.md` solo indica
qué referencia leer según la tarea.

---

## 7. Manifest y distribución

### `.claude-plugin/plugin.json`

```json
{
  "$schema": "https://json.schemastore.org/claude-code-plugin-manifest.json",
  "name": "sdd",
  "version": "1.0.0",
  "description": "Spec-Driven Development: ciclo refine → generate → validate → implement → review con gates verificables.",
  "author": { "name": "Leo Oliver" },
  "homepage": "https://github.com/molivera-proguide/sdd-plugin",
  "repository": "https://github.com/molivera-proguide/sdd-plugin",
  "license": "MIT",
  "keywords": ["sdd", "spec-driven", "workflow", "governance"]
}
```

### `.claude-plugin/marketplace.json`

```json
{
  "$schema": "https://json.schemastore.org/claude-code-marketplace.json",
  "name": "sdd-model",
  "description": "Marketplace del modelo SDD.",
  "owner": { "name": "Leo Oliver" },
  "plugins": [
    {
      "name": "sdd",
      "source": "./",
      "description": "Ciclo SDD con gates verificables."
    }
  ]
}
```

### Instalación (lo que corre el TL)

```bash
claude plugin marketplace add molivera-proguide/sdd-plugin --scope user
claude plugin install sdd@sdd-model --scope user
```

`--scope user` lo deja disponible en todos los proyectos del dev. La instalación ya lo habilita;
si una sesión abierta todavía no lo ve, ejecutar `/reload-plugins`.

---

## 8. Estructura final del repo

```
sdd-plugin/
├── .claude-plugin/
│   ├── plugin.json
│   └── marketplace.json
├── commands/
│   ├── status.md
│   ├── refine.md
│   ├── generate.md
│   ├── validate.md
│   ├── implement.md
│   ├── review.md
│   └── metrics.md
├── skills/
│   └── governance/
│       └── SKILL.md
├── PLAN.md
├── README.md
└── LICENSE
```

---

## 9. Contrato entre comandos (referencia)

Lo que hace que la cadena sea verificable. El dispatcher se apoya en esto.

```
drafts/ ──/sdd:refine──▶ input.md
                            │
                            ▼
                     /sdd:generate ──▶ snapshot input.md · constitution.md · spec.md
                                       plan.md · tasks.md · feature.status.md (OPEN)
                                       features.yaml
                            │
                            ▼
                     /sdd:validate ──▶ bloque ## Validate (gaps_encontrados)
                            │              ▲
                            │              └── gate de implement
                            ▼
                    /sdd:implement ──▶ código + tests + bloque ## Implement
                            │              ▲
                            │              └── gate de review
                            ▼
                       /sdd:review ──▶ bloque ## Review (resultado: APROBADO)
                                       feature.status.md → CLOSED
```

**Todo el estado de gates vive en `metrics/[feature_id]-metrics.md`.** Ese archivo es el
cuaderno de bitácora de la feature, no un archivo de telemetría: borrarlo desarma Validate,
Implement, Review y cualquier override vigente.

**Nuevo requisito de `plan.md`:** una sección `## Comandos del proyecto` con los comandos
exactos de scaffold, instalación, test, lint y build. `/sdd:implement` y `/sdd:review` la leen para
saber qué ejecutar. Sin esa sección no tienen qué correr.

---

## 10. Deuda conocida y aceptada

| Ítem | Impacto | Decisión | Estado en v1.1 |
|---|---|---|---|
| Sin `DECISIONS.md` | Los desvíos del brief no quedan asentados. El campo `decisions` de `features.yaml` queda vacío | Aceptado. La referencia en review quedó condicional a que el archivo exista | **Resuelto** — `/sdd:log` con IDs `DNNN` |
| Sin auditoría determinista | Nada verifica el registro con el tiempo (era `sdd-audit.mjs` + `/sdd-health`) | Aceptado en v1 | **Resuelto** — `scripts/sdd-audit.mjs` sin dependencias, consumido por `/sdd:health` |
| Sin brownfield | Las ramas `existing-arch.md` de los 5 comandos quedan inertes sin `/sdd-scan` | Irrelevante para proyectos nuevos; las ramas se dejan por si entra | **Resuelto** — `/sdd:scan` las activa |
| Sin ahorro de contexto | El plugin no lo provee; depende del harness | Ver v1.1 | Sigue abierto. `/sdd:context-budget` ahora lo mide; los subagentes pasan a v1.2 |
| `/sdd-e2e` mencionado en review | Una línea, anotada como no incluida | Deliberado: si el equipo tiene el modelo completo, el bloque `## E2E` se aprovecha | Sin cambio, por decisión |

---

## 11. Verificar antes de publicar

1. ✅ **Namespacing de comandos.** Verificado: el nombre canónico incluye el plugin. Los siete
   son `/sdd:status`, `/sdd:refine`, `/sdd:generate`, `/sdd:validate`, `/sdd:implement`,
   `/sdd:review` y `/sdd:metrics`. El dispatcher se llama `status` para evitar `/sdd:sdd`.
2. ✅ **Disponibilidad en la misma sesión.** La instalación queda habilitada; una sesión que
   no recargó todavía puede ejecutar `/reload-plugins` o iniciar una sesión nueva.
3. ⬜ **Smoke test del ciclo completo** sobre un fixture: `drafts/` con un borrador simple →
   los 5 comandos → verificar que `/sdd:status` reporta bien el estado en cada transición,
   incluidos los dos bordes rechazados (gaps > 0 y review PENDIENTE).
4. ✅ **Manifests y permisos estáticos.** `claude plugin validate --strict` pasa para manifest
   y marketplace; el dispatcher preautoriza lectura y bloquea Write/Edit/NotebookEdit,
   Bash/PowerShell y delegación mediante Agent/Monitor.

---

## 12. Roadmap

### v1.1 — Ahorro de contexto

Subagentes para `/sdd:implement`, con regla mecánica y no criterio libre del modelo:

- 1 task → inline, el overhead de despachar no se paga
- 2 o más → un subagente secuencial por task
- `constitution.md` puede prohibirlo con un principio explícito

Secuenciales y sin worktrees: las tasks son tracer bullets y las posteriores asumen el código
de las anteriores. El paso Refactor y la regresión completa quedan en el padre. Cada subagente
reporta sus propias autocorrecciones, lo que además mejora `DX_MET_001` respecto del
autoreporte actual.

Antes de construirlo: medir con `/sdd:metrics` cuánto contexto consume implement de verdad en
los proyectos del equipo. Hoy sería optimizar sobre una intuición.

### v1.2 — Candidatos

- `/sdd-task` y `/sdd-fix` (y con ellos, volver a generar `graph/domain.yaml`)
- `/sdd-log`, si el equipo decide que va a registrar decisiones
- Auditoría determinista embebida

---

## Apéndice A — Cambios aplicados a cada comando

Registro histórico de la limpieza inicial, reproducible desde
`sdd-model-v1.1/.claude/commands/`. Los nombres `sdd-*.md` de este apéndice son los archivos
de origen; los nombres publicados vigentes están en §8.

### `sdd-refine.md`
1. `/sdd-log` → *"decidir un refactor explícito"* en el conflicto brownfield.

### `sdd-generate.md`
1. `pnpm install` → *"el comando de instalación declarado en `existing-arch.md`"*.
2. La spec de `plan.md` ahora exige la sección `## Comandos del proyecto`.
3. Scaffold de Vite → *"el comando de scaffold que corresponda al stack declarado en `input.md`"*.
4. Eliminada la línea *"Usá pnpm como instalador de paquetes"*.
5. Eliminado el bloque **Actualización del grafo de dominio** (arrastraba `domain.template.yaml`).
   Se conserva el bloque de routing, que ya era condicional.
6. Eliminado el bloque **Kanban de estado** (dependía de `scripts/kanban-server.mjs`).
7. Eliminado el **Paso 5 — Sincronización con Jira** completo (67 líneas).
8. `/sdd-log` fuera del chequeo de colisiones.

### `sdd-validate.md`
1. Eliminado el bloque **Kanban de estado**.
2. Contradicción brownfield: `/sdd-log` → *"tiene que quedar explícita en el artefacto que la introduce"*.
3. Eliminada la línea que mandaba a correr `/sdd-log` al cerrar gaps.

### `sdd-implement.md`
1. *"(puede no ser pnpm)"* → *"el declarado en `existing-arch.md`"*.
2. *"Usá pnpm…"* → *"Usá los comandos que declara la sección `## Comandos del proyecto` de `plan.md`"*.
3. La referencia al reporte de métricas apunta a `/sdd-metrics`, que ahora viaja.
4. `/sdd-log` fuera del salto de gate.

### `sdd-review.md`
1. `pnpm test` → *"el comando de test que declara `plan.md`"*.
2. Contrato de `resultado: APROBADO`: de `pnpm audit:sdd` al dispatcher.
3. Gate de prerequisitos sin la alternativa `/sdd-task`.
4. Título de Parte 1b: *(ProGuide)* → *(opcional)*.
5. Procedencia del bloque `## E2E`: aclarado que `/sdd-e2e` no viene en el plugin.
6. Eliminado el párrafo que exigía correr `/sdd-e2e`.
7. `### 🧪 Hallazgos E2E (ProGuide)` → `### 🧪 Hallazgos E2E`.
8. Eliminada la línea que mandaba a correr `/sdd-log` al cerrar gaps.
9. Eliminado el enum de fuentes que mencionaba `jira`.
10. Aviso de grafo desactualizado sin `/sdd-scan`.
11. El campo `decisions` quedó condicional a que exista `DECISIONS.md`.

### `sdd-metrics.md`
1. Eliminado el **Paso 0.5 — Detección de entorno** (existía solo para elegir variante).
2. `DX_MET_006` sin variantes: queda la estimación por peso de artefactos.
3. Eliminada la **Variante A** completa (dependía de `ccusage` vía `npx` y de un hook de sesión).
4. Rework Ratio sin el término de `DECISIONS.md`: `DX_MET_001_acumulado ÷ tareas_totales`.
5. Corregido el `iteration_number`: cuenta bloques dentro del único archivo de métricas, no
   archivos. La cuenta anterior daba siempre 1.
