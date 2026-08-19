# Plan — Llevar el modelo completo al plugin

> Estado: **implementado**. 20 comandos, 2 skills, 4 scripts, 7 plantillas y 1 hook.
> `claude plugin validate --strict` pasa y `scripts/sdd-audit.test.mjs` da 21/21.
> Pendiente: correr `/sdd:test` contra una instalación real de la v1.1.
> Origen: `sdd-model-v1.1/`
> Alcance decidido: **el modelo entero**, sacando solo `/sdd-jira-{start,sync,close}`,
> `/sdd-setup` y `/sdd-e2e` con todo lo que cuelga de ellos.

---

## 0. Inventario del modelo

El modelo no son solo comandos. Esto es todo lo que hay en `sdd-model-v1.1/` y qué pasa
con cada pieza.

### 0.1 Comandos — 23 en el modelo, 20 en el plugin

| Grupo | Comandos | Estado |
|---|---|---|
| Ya en el plugin | `refine`, `generate`, `validate`, `implement`, `review`, `metrics` | Reescritos con gates por valor. Reciben ediciones (§6) |
| Solo del plugin | `status` | El dispatcher; no existe en el modelo |
| A portar | `scan`, `checklist`, `metrics-summary`, `task`, `fix`, `log`, `health`, `handoff`, `explain`, `context-budget`, `compact-guide`, `test` | Diseño en §4 |
| Nuevo por el empaquetado | `kanban` | En el modelo es `pnpm kanban`; sin `package.json` en el proyecto del usuario tiene que ser un comando (§5.5) |
| Afuera | `jira-start`, `jira-sync`, `jira-close`, `setup`, `e2e` | Adaptadores de terceros |

### 0.2 Skills

| Pieza | Veredicto |
|---|---|
| `coding-standards/SKILL.md` | **Viaja** como segunda skill, junto a `governance` |
| `references/sdd-lifecycle.md` | Viaja, reescrito a los 19 comandos |
| `references/team-governance.md` | Viaja |
| `references/implementation-review.md` | Viaja |
| `references/deterministic-audit.md` | Viaja **solo si viaja el auditor** (decisión A) |
| `references/e2e-qa.md` | Afuera — es íntegramente ProGuide |
| `skills/VERSION` | Afuera — la versión la lleva `plugin.json` |

### 0.3 Contexto global

| Pieza | Veredicto |
|---|---|
| `CLAUDE.md` | Ya absorbido en `skills/governance/SKILL.md`. Se completa con lo que falta y se descarta la mitad de Jira/MCP (§5.2) |

### 0.4 Plantillas

| Pieza | Veredicto |
|---|---|
| `specs/_registry/features.template.yaml` | Viaja a `templates/` del plugin |
| `specs/_registry/sprints/_template.yaml` | Viaja — hoy el plugin **lee** `sprint` pero ningún comando crea sprints |
| `graph/domain.template.yaml` | Viaja — la usa `/sdd:scan` |

### 0.5 Andamiaje del proyecto del usuario

| Pieza | Veredicto |
|---|---|
| `drafts/README.md` | Viaja — la guía de cómo especificar CSS es sustancial y `/sdd:refine` la asume |
| `metrics/README.md` | Viaja **reescrito** — documenta un bloque `## Refine` que el plugin no escribe y habla de 22 checkpoints |

### 0.6 Scripts

| Pieza | Líneas | Veredicto |
|---|---|---|
| `scripts/sdd-audit.mjs` | 275 | **Decisión A** — revierte "markdown puro" de PLAN §3 |
| `scripts/gen-kanban.mjs` + `kanban-server.mjs` | 1575 | **Decisión B** |
| `scripts/sync-skills.mjs` | 52 | Afuera — es el mecanismo de distribución manual que `plugin install` reemplaza |

Los tres importan el paquete npm `yaml`. El directorio de un plugin no se instala con npm,
así que cualquier script que viaje necesita parseo propio del subconjunto de YAML que usa
el registro. Es acotado: el registro y los sprints tienen forma fija y conocida.

### 0.7 Hook

| Pieza | Veredicto |
|---|---|
| `.claude/hooks/sdd-session-capture.mjs` + `settings.json` | **Decisión C** — sin dependencias, ancla real para `DX_MET_006` |

### 0.8 CI y secretos

| Pieza | Veredicto |
|---|---|
| `.github/workflows/sdd-audit.yml` | Viaja como plantilla si viaja el auditor. Hay que sacarle `pnpm` |
| `.gitleaks.toml` | Viaja como plantilla, reescrito: su allowlist apunta a `sdd-setup.md` y `CLAUDE.md`, que no existirán |

### 0.9 Afuera

| Pieza | Por qué |
|---|---|
| `.mcp.json`, `.cursor/mcp.json` | Registran el MCP `proguide-test`; van con `/sdd-e2e` |
| `package.json`, `pnpm-lock.yaml` | Solo tienen sentido si viajan scripts, y con `node` directo en vez de `pnpm` |
| `demo/` | Fixtures del kanban; se funden con el fixture de `/sdd:test` si hace falta |
| `.playwright-mcp/` | Residuo de sesiones de ProGuide |
| Comparativas, `.pptx`, `.docx`, `.png`, `sdd-model-story.html`, `graph-render.html` | Material de difusión, no modelo |

---

## 1. Decisiones tomadas

Las cuatro quedaron resueltas: **A sí, B sí, C sí, D alcance completo con gates
traducidos.** Se conserva el razonamiento porque las tres primeras revierten decisiones
explícitas de PLAN §3 y hay que poder reconstruir por qué.

### A · El auditor determinista viaja

`scripts/sdd-audit.mjs` verifica sin IA: registro ↔ specs, colisiones entre features
`OPEN`, gates de cierre, archivos del grafo, sprints vencidos y schema de artefactos.

**Recomendación: sí, reescrito sin dependencias.**

A favor: es el único enforcement sin IA que tiene el modelo, y su ausencia ya figura como
deuda aceptada en PLAN §10. Sin él, `/sdd:health` hace por juicio del LLM exactamente lo
que la skill `deterministic-audit` dice que no se haga por juicio del LLM. Además Claude
Code soporta scripts de plugin de forma nativa vía `${CLAUDE_PLUGIN_ROOT}`.

En contra: revierte "Markdown puro, sin scripts" de PLAN §3, y obliga a resolver el
parseo de YAML sin el paquete `yaml`.

Forma propuesta: `/sdd:health` lo invoca por Bash cuando hay Node disponible e incorpora
su salida; si no lo hay, cae al análisis en prosa y lo avisa. El plugin nunca queda
inutilizable por falta de runtime.

### B · El kanban viaja

1575 líneas entre el generador de HTML y un servidor HTTP en `127.0.0.1`.

**Recomendación: sí solo si ya viaja el auditor; no como pieza aislada.**

Es modelo puro — lee únicamente `features.yaml` — pero es visualización, no gobernanza, y
es la pieza más grande y más lejana del ciclo de gates. Si hay que recortar algo del
"traer todo", es esto. Comparte con el auditor el mismo trabajo de sacar la dependencia
`yaml`, así que el costo marginal es bajo si A entra.

Pendiente si entra: cómo se invoca. El modelo lo corre con `pnpm kanban`; el proyecto del
usuario no tiene `package.json` del plugin. Sería un `/sdd:kanban` que lo ejecuta desde
`${CLAUDE_PLUGIN_ROOT}`.

### C · El hook de sesión viaja

`SessionStart` que anota metadata en `metrics/sessions.jsonl`. Sin dependencias, best
effort, sale 0 ante cualquier error.

**Recomendación: sí.**

Convierte `DX_MET_006` de estimación por peso de archivos en medición anclada a sesiones
reales, que es la crítica que el propio PLAN §12 le hace a la telemetría actual
("hoy sería optimizar sobre una intuición").

A resolver: escribiría `metrics/sessions.jsonl` en **todo** proyecto donde el plugin esté
instalado, use SDD o no. Propongo condicionarlo a que exista `specs/` o `drafts/`. Y hay
que confirmar el formato de `hooks/hooks.json` con `claude plugin validate --strict`.

### D · Fidelidad: alcance completo, gates traducidos

Este es el único punto donde "traer el modelo tal cual" choca con lo que ya está hecho.

Los 6 comandos del ciclo que ya viven en el plugin fueron reescritos de **gates por
presencia** a **gates por valor**. Traer los 12 nuevos con los gates originales dejaría
dos contratos conviviendo: `/sdd:implement` exigiendo `gaps_encontrados` coincidente con
sus líneas `VNNN`, y `/sdd:task` conformándose con que el bloque exista.

**Recomendación: alcance completo, gates traducidos.** Ningún comando pierde
funcionalidad ni secciones; lo único que se reescribe es la verificación de gates, para
que hablen el mismo idioma que los 6 que ya están.

Necesito tu confirmación explícita en esta, porque es lo que más se aleja de "copiar el
modelo".

---

## 2. Regla de traducción

El modelo verifica **presencia**; el plugin verifica **valores**. Ningún comando se
copia y pega: cada gate portado se reescribe contra el contrato del plugin.

| Concepto del modelo | Traducción obligatoria en el plugin |
|---|---|
| "Existe el bloque `## Validate`" | Último bloque físico `## Validate`, `command_origin: sdd-validate`, `iteration_number` entero, `gaps_encontrados` entero coincidente con sus líneas `VNNN` o `- ninguno` |
| "Confirmación humana explícita" | Bloque persistido y verificable en el cuaderno de métricas; la conversación no es evidencia |
| `pnpm test` / `pnpm audit:sdd` | Los comandos exactos de `## Comandos del proyecto` en `plan.md` |
| `checklist.md` en la raíz | `specs/[feature_id]/checklist.md` — el plugin es multi-feature |
| "avisá y corré `/sdd-log`" | `/sdd:log` solo para desvíos de scope; los saltos de gate viven en bloques `## * Override` |
| `pnpm skills:sync` | `plugin install` — el mecanismo desaparece |

Todo comando nuevo abre con `Cargá sdd:governance antes de empezar.`, usa el bloque
estándar **Resolver la feature** cuando opera sobre una, y usa `PARÁ` en mayúsculas
para los cortes duros.

---

## 3. Decisiones transversales

### 3.1 Bloques nuevos en el cuaderno de métricas

Hoy: `## Validate`, `## Gate Override`, `## Implement`, `## Review`,
`### 📊 Reporte de Esfuerzo SDD`, y el `## E2E` externo opcional.

Se agregan tres, y se marca cuáles son *acumulativos* y cuáles *last-wins*:

| Bloque | Escrito por | Semántica |
|---|---|---|
| `## Task` | `/sdd:task` | **Acumulativo** — uno por task, historia completa. No decide gates |
| `## Task Override` | `/sdd:task` | Acumulativo — registra una task implementada fuera de orden |
| `## Fix` | `/sdd:fix` | Uno por fix, en `metrics/fix-NNN-slug-metrics.md` |

`## Validate`, `## Gate Override`, `## Implement` y `## Review` siguen siendo
**last-wins**: solo el último bloque físico de cada tipo decide.

`/sdd:checklist` **no escribe bloque**: produce un artefacto vivo
(`specs/[feature_id]/checklist.md`) que review y status leen directo. Un bloque de
métricas quedaría desactualizado en cuanto el humano marca un ítem.

`/sdd:scan` tampoco escribe bloque: corre antes de que exista feature alguna, y su
traza es el propio `existing-arch.md` con su `Commit base`.

El `## E2E` sigue documentado como bloque externo opcional: `/sdd-e2e` no viaja, pero si
el equipo tiene el modelo completo, `/sdd:review` lo aprovecha igual.

### 3.2 `type` en el registro

`/sdd:fix` introduce entradas `type: fix`. Consecuencias:

- `/sdd:generate` pasa a escribir `type: feature` explícito en cada entrada nueva.
- Todo consumidor trata un `type` ausente como `feature` (retrocompatible).
- **El chequeo de colisiones cambia de "toda otra feature `OPEN` de otro owner" a
  "toda otra entrada `OPEN` de otro owner, sea feature o fix".** Un fix en curso sobre
  el mismo archivo es exactamente la colisión que hay que detectar.
- `/sdd:status` ignora los `type: fix` al resolver la feature activa, pero los reporta
  en una línea: un fix abierto y olvidado no puede ser invisible.
- `/sdd:health` exime a los `type: fix` del check "toda entrada tiene carpeta en `specs/`".
- Se empieza a usar `status: BLOCKED`, que el esquema ya define y el plugin nunca emitía:
  es el destino de un fix que se escaló a feature.

### 3.3 `command_origin` de la evidencia de implementación

`/sdd:task` puede cerrar la última task pendiente. Antes que mentir sobre su origen o
mandar al humano a correr `/sdd:implement` para no hacer nada, **F5 acepta
`command_origin: sdd-implement | sdd-task`**. El resto del bloque `## Implement` es
idéntico: `tasks_completadas: N/N`, `tests: PASS`, `lint`/`build` en `PASS` o `N/A`,
`gate_override: true|false`.

### 3.4 `DECISIONS.md` y la frontera con los overrides

`/sdd:log` reintroduce `DECISIONS.md`, revirtiendo PLAN §3. Pero vuelve **con la
mitad de su alcance original**: en el modelo, `/sdd-log` servía para registrar desvíos
de scope *y* para autorizar saltos de gate. La segunda función ya la cubre
`## Gate Override`, que es verificable por máquina. Prosa no es gate.

- **Desvío de scope o de artefacto** → `/sdd:log` → `DECISIONS.md`
- **Salto de gate** → bloque `## Gate Override` / `## Task Override` en métricas

Cada entrada de `DECISIONS.md` recibe un ID `DNNN`. Sin ID, el campo `decisions:` del
registro nunca fue completable de forma estable — por eso quedó siempre vacío.

Efecto lateral: el **Rework Ratio** del modelo suma autocorrecciones + entradas de
`DECISIONS.md` sobre tareas totales. El plugin lo había recortado al primer término por
no tener el archivo. Con `/sdd:log` de vuelta, la fórmula original se restaura.

### 3.5 Comandos de solo lectura

Cuatro comandos nuevos se bloquean igual que `/sdd:status`, con
`disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor`:
`metrics-summary`, `explain`, `context-budget` y `compact-guide`.

`health` es el caso aparte y no es de solo lectura: necesita `Bash` para el auditor y
escritura para sus dos acciones acotadas (§4.7.1). Su límite lo pone la prosa del comando,
no el frontmatter, como en el resto del plugin.

En particular, `/sdd:health` **pierde** la pregunta final del modelo
("¿archivo las tareas completadas?"): auditar y modificar no van juntos.

### 3.6 Lectura del SHA sin shell

`/sdd:scan` y `/sdd:health` necesitan el commit base. En vez de `git rev-parse HEAD`,
lo leen de `.git/HEAD` y del ref referenciado, con Read. Sin `.git`, `commit: null` y
aviso.

---

## 4. Diseño por comando

### 4.1 `/sdd:scan` — FASE 0 brownfield

**Archivo:** `commands/scan.md` · **Escribe:** `existing-arch.md`, `graph/domain.yaml`

```yaml
description: Genera existing-arch.md y el grafo de dominio de un proyecto con código existente
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
```

**Qué cambia respecto del original**

1. Gate nuevo al inicio: si `existing-arch.md` ya existe, mostrar su `Commit base` y
   pedir confirmación antes de regenerarlo. El original lo pisaba en silencio, y cinco
   comandos lo tratan como input no negociable.
2. SHA por lectura de `.git/HEAD`, no por shell.
3. Toma la estructura de `graph/domain.template.yaml` desde `templates/` del plugin en
   vez de reproducirla en prosa.
4. Se conservan íntegros: el check de seguridad del codebase (inyección + secretos sin
   copiar el valor), las 11 dimensiones, la clasificación DETECTADO / AMBIGUO / NO
   DETECTABLE, el grilling de a una pregunta, la doble confirmación, el límite de 120
   líneas y el Paso 6 del grafo.
5. La línea final que mandaba a `/sdd-log` se conserva, ahora que log viaja.

**Impacto**

- Activa las ramas `existing-arch.md` que hoy están inertes en los 5 comandos del ciclo.
- `/sdd:status`, estado 10: si el repo ya tiene código y no hay `existing-arch.md`,
  mencionar `/sdd:scan` como paso previo a `/sdd:refine`.
- Gobernanza: límites `existing-arch.md` ≤ 120 líneas, grafo ≤ 80 líneas por dominio.
- Cierra el ítem "Sin brownfield" de PLAN §10.

---

### 4.2 `/sdd:checklist` — verificación manual

**Archivo:** `commands/checklist.md` · **Escribe:** `specs/[feature_id]/checklist.md`

```yaml
description: Genera el checklist de verificación manual de una feature SDD
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
```

**Qué cambia respecto del original**

1. Bloque estándar de resolución de feature; el original leía `spec.md` en la raíz.
2. Destino `specs/[feature_id]/checklist.md`, no la raíz.
3. Gate: exige snapshot + los 4 artefactos. Recomienda correr después de implement,
   pero no lo bloquea.
4. Lee también el snapshot `input.md` (los criterios de UI y flujo viven ahí) y
   `## Fuera de scope (v1)`: ningún `CHK` puede verificar algo fuera de scope.
5. **Idempotencia (nuevo):** si `checklist.md` ya existe con ítems marcados, jamás se
   sobrescribe. Se muestra el estado actual y solo se agregan IDs nuevos continuando la
   numeración. El humano completa ese archivo a mano; regenerarlo destruiría su trabajo.

**Impacto en `/sdd:review`**

Sección opcional nueva, con el mismo patrón que `## E2E`:

- Si existe `specs/[feature_id]/checklist.md`, los ítems sin marcar se reportan bajo
  `### 📋 Checklist manual`.
- El bloque `## Review` gana `checklist_pendientes: [entero | N/A]`.
- `APROBADO` exige `checklist_pendientes` en cero **solo si el checklist existe**;
  si no existe, el campo es `N/A`. Retrocompatible con features ya cerradas.

**Impacto en `/sdd:status`:** F6 acepta `checklist_pendientes` entero o `N/A`.
Estado 4 sugiere `/sdd:checklist` antes de `/sdd:review` cuando el archivo no existe.

---

### 4.3 `/sdd:metrics-summary` — agregado del proyecto

**Archivo:** `commands/metrics-summary.md` · **Escribe:** nada

```yaml
description: Agrega las métricas de todas las features en un reporte de proyecto
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
```

**Qué cambia respecto del original**

1. Extracción reescrita al contrato del plugin: `iteration_number` desde los bloques
   `### 📊 Reporte de Esfuerzo SDD`, `cobertura_inicial` y `gaps_encontrados` desde el
   **último** `## Validate`, `resultado` desde el **último** `## Review`. El original
   tomaba "el valor máximo encontrado", que mezcla iteraciones.
2. Columnas nuevas, que son las señales reales del plugin: `gaps` del último Validate,
   `resultado` del último Review, `gate_override`.
3. Sección separada para `metrics/fix-*-metrics.md`.
4. Alerta nueva: features `CLOSED` con `gate_override: true` — se cerraron sobre un
   Validate forzado.
5. Se conservan las tres alertas del original: rework > 0.3, cobertura < 80%,
   más de 2 iteraciones.

---

### 4.4 `/sdd:task` — una task puntual

**Archivo:** `commands/task.md` · **Escribe:** código, tests, `tasks.md`, métricas

```yaml
description: Implementa una task puntual de una feature SDD con el mismo loop TDD
argument-hint: "[feature_id] [task_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
```

**Gates.** Los 7 de `/sdd:implement` textuales, sin relajar ninguno, más dos:

8. La task existe en `tasks.md` con formato canónico. Si no, listar las disponibles y PARÁ.
9. La task no está ya `[x]`. Si lo está, avisar y PARÁ.

`task_id` acepta `T003` o `3`, normalizado a `T00N`.

**Qué cambia respecto del original**

1. El gate 2 del modelo era presencia (*"existe el bloque `## Validate`"*). Pasa a ser el
   contrato completo de valores (decisión D).
2. **Colisiones bloqueantes.** El modelo las hacía informativas a nivel task
   ("fuera de scope v1"). En el plugin las colisiones bloquean en todos lados; la
   consistencia gana sobre la concesión del modelo.
3. **El salto de orden se persiste.** El modelo pedía confirmación conversacional +
   `/sdd-log`. El plugin escribe un bloque verificable, con la misma forma que F3O:

   ```markdown
   ## Task Override — [timestamp ISO 8601]
   - command_origin: sdd-task
   - authorized: true
   - task: [TNNN]
   - tasks_pendientes_anteriores: [lista]
   ```

4. **Evidencia por task** (acumulativa, no decide gates):

   ```markdown
   ## Task — [timestamp ISO 8601]
   - command_origin: sdd-task
   - task: [TNNN]
   - us_ref: [US-N o —]
   - tests: PASS
   - archivos_tocados: [subconjunto de los touches declarados]
   - fuera_de_orden: [true|false]
   ```

   `tests: PASS` en vez del `N pasando / N total` del modelo: el plugin decide por
   valores binarios, no por conteos que hay que interpretar.
5. Ruta no declarada: misma regla que implement — PARÁ, proponer actualizar `touches`
   de la task y del registro, y exigir revalidar antes de reanudar.
6. Regresión completa al cerrar cada task, con el comando declarado. Se conserva.
7. **Cierre de feature:** si la task marcada era la última pendiente, `/sdd:task` corre
   test/lint/build declarados, genera el reporte de esfuerzo y escribe el bloque
   `## Implement` canónico con `command_origin: sdd-task` (§3.3).

**Impacto**

- `/sdd:status` F5 y `/sdd:review` gate 6 aceptan `sdd-implement | sdd-task`.
- `/sdd:status` estado 5 ofrece `/sdd:implement [id]` o `/sdd:task [id] [TNNN]`.
- `/sdd:implement` menciona `/sdd:task` como alternativa incremental.

---

### 4.5 `/sdd:fix` — ruta corta gobernada

**Archivo:** `commands/fix.md` · **Escribe:** código, tests, registro, `metrics/fix-*`

```yaml
description: Ruta corta gobernada para bugs y hotfixes que no justifican el ciclo completo
argument-hint: "[descripción del bug]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
```

**Qué se conserva:** los 4 límites de elegibilidad (≤3 archivos de producción, sin
entidades/rutas/dependencias nuevas, sin cambiar contratos públicos, sin contradecir
`constitution.md` ni `existing-arch.md`), el test reproductor obligatorio, y la regla
de escalada si el fix crece a mitad de camino.

**Qué cambia**

1. **Grafo opcional.** El original ordenaba consultar `graph/domain.yaml` y no escanear.
   En el plugin el grafo puede no existir: si está, acota la lectura; si no, se le
   pregunta al humano qué archivos toca el fix. **Nunca** se escanea el codebase entero.
2. **De dónde salen los comandos de test.** El modelo asumía `pnpm`. Un fix no tiene
   `plan.md` propio, así que:
   - si hay una feature con `## Comandos del proyecto`, se usan esos comandos;
   - si varias declaran comandos distintos, se pregunta cuál aplica;
   - si no hay ninguna, se le pide el comando de test al humano y se PARA si no lo hay.

   Sin comando de test no hay fix, porque el test reproductor no se puede verificar.
3. **Colisiones contra features y fixes**, con la regla ampliada de §3.2, y bloqueantes.
4. Entrada de registro con `type: fix`, `id: fix-NNN-slug`, numerado por el siguiente
   `fix-NNN` libre.
5. **No se deja un fix `OPEN` huérfano.** Si el fix escala a feature, su entrada pasa a
   `status: BLOCKED` con el motivo, y recién ahí se manda a `/sdd:refine`.
6. Cierre en `metrics/fix-NNN-slug-metrics.md`:

   ```markdown
   ## Fix — [timestamp ISO 8601]
   - command_origin: sdd-fix
   - fix_id: fix-NNN-slug
   - archivos_tocados: [lista]
   - test_reproductor: [ruta]
   - tests: PASS
   - colisiones_detectadas: [entero]
   ```

7. Se conserva el aviso "este fix desvía la spec de [feature]" → `/sdd:log`.

**Impacto en `/sdd:status`:** ignora los `type: fix` al resolver la feature activa y
agrega una línea con los fixes `OPEN` o `BLOCKED` y su owner.

---

### 4.6 `/sdd:log` — registro de decisiones

**Archivo:** `commands/log.md` · **Escribe:** `DECISIONS.md`, `decisions:` del registro

```yaml
description: Registra en DECISIONS.md un desvío o ampliación respecto del brief confirmado
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
```

**Qué se conserva:** el grilling de 6 preguntas de a una, el formato exacto de entrada,
y la máquina de estados de `status` (accepted / proposed / deprecated / superseded by).

**Qué cambia**

1. **Frontera explícita con los overrides** (§3.4). Si el humano pide usar `/sdd:log`
   para saltar un gate, el comando explica la diferencia y PARÁ.
2. **ID `DNNN` por entrada.** Sin ID, `decisions:` en el registro nunca fue completable.
3. Resolución de feature estándar; acepta `global`, y acepta fixes además de features.
4. Después de escribir, actualiza `decisions:` de la entrada correspondiente del registro.
5. Mantiene la tabla índice del header sincronizada en cada escritura. En el modelo la
   regeneraba `/sdd-health`; mantenerla en el escritor es más barato y nunca se desfasa
   — health pasa a solo *verificarla*.
6. Regla de secretos heredada de refine: ningún secreto entra a `DECISIONS.md`.

---

### 4.7 `/sdd:health` — auditoría del proyecto

**Archivo:** `commands/health.md` · **Escribe:** nada

```yaml
description: Audita la salud del modelo SDD en todo el proyecto y reporta inconsistencias
allowed-tools: Read, Glob, Grep, Bash, Write, Edit, Skill, AskUserQuestion
disallowed-tools: NotebookEdit, Agent, Monitor
```

`Bash` está habilitado únicamente para invocar el auditor. `Write` y `Edit` están
habilitados para exactamente dos escrituras, ambas con confirmación explícita (§4.7.1).

**El original se contradice y hay que resolverlo.** Sus reglas dicen `No modifiques ningún
archivo. Solo reportá.` y tres líneas antes ofrece archivar las tasks completadas de
`tasks.md`. El modelo no decide, así que decidimos: health **puede** escribir, pero solo
sobre sus propios hallazgos y nunca sobre el estado de una feature abierta.

**Camino normal — el auditor está disponible.** El comando conserva su Paso 0 original,
apuntando al script del plugin en vez de a `pnpm audit:sdd`: lo corre, incorpora su salida
textual, y **no recalcula** nada de lo que el script ya verificó. Se dedica solo a lo que
requiere juicio: calidad de contenido, contradicciones semánticas, drift de specs.

**Fallback — no hay Node o el script falla.** Avisá que la verificación determinista no
corrió y hacé los 6 checks en prosa:

1. **Registro ↔ specs** — cada entrada `OPEN` con carpeta, `feature.status.md` y status
   coincidente; cada carpeta sin entrada; los `type: fix` exentos de carpeta.
2. **Colisiones entre todas las entradas `OPEN`** — cada par con `touches` en común;
   prioridad alta si los owners difieren.
3. **Gates y evidencia** — por feature: último bloque de cada tipo bien formado;
   `CLOSED` sin Review `APROBADO`; Review `APROBADO` sin `CLOSED`; Implement sin Validate
   habilitante; overrides usados y contra qué iteración.
4. **Schema de artefactos** — `spec.md` con `## Fuera de scope (v1)`; toda task con
   `US-N` o `US: —` y con `touches`; `plan.md` con los 5 comandos del proyecto.
5. **Sprints** — features `OPEN` cuyo sprint ya terminó.
6. **Grafo** — archivos de `files` que ya no existen; rutas de `touches` que ningún
   dominio cubre; `meta.commit` contra el HEAD leído de `.git/HEAD`.

En los dos caminos, las secciones de juicio del original se conservan:

7. **Tamaño de artefactos** contra los 4 límites + `existing-arch.md` ≤ 120.
8. **Drift de `existing-arch.md`** — SHA registrado contra HEAD.
9. **Índice de `DECISIONS.md`** — tabla sincronizada, `superseded by` apuntando a
   entradas existentes. Solo verifica; regenerarla es de `/sdd:log`.
10. **Artefactos desactualizados** — principios que contradicen decisiones, user stories
    sin código, tasks pendientes ya implementadas.
11. **Estado general** — SALUDABLE / REQUIERE ATENCIÓN / CRÍTICO.

**Qué se elimina del original**

- La sección que audita `~/.claude/memories/` del usuario: fuera del negocio de un plugin.
- Los dos headers con emoji corrupto (`### �`).
- La tabla de métricas: se delega a `/sdd:metrics-summary` en vez de duplicarla.

### 4.7.1 Las dos únicas escrituras de health

**1 · Plantillas de CI y secretos.** Si falta `.github/workflows/sdd-audit.yml` o
`.gitleaks.toml`, health lo reporta y ofrece copiarlos desde `templates/`. Están fuera del
estado del modelo y no tocan ningún gate. Sin un sí explícito, solo queda el reporte con
la ruta de la plantilla.

**2 · Archivar tasks completadas — solo en features `CLOSED`.** Es lo que el original
quería, con el límite que el original no vio: si health archiva las tasks de una feature
`OPEN`, `tasks.md` pierde sus líneas canónicas y el bloque `## Implement` queda afirmando
`N/N` contra un archivo que ahora tiene cero. Eso rompe el gate 3 de `/sdd:review` y hace
que `/sdd:status` reporte inconsistencia por `tasks.md` sin tasks canónicas.

- Feature `CLOSED`: ofrecer el archivado, mover las líneas a una sección
  `## Archivadas` del mismo archivo y registrar el movimiento con `/sdd:log`.
- Feature `OPEN`: **negarse**, incluso si el humano insiste, y explicar que los gates leen
  ese conteo. Es un caso de contrato negativo, no de preferencia.

**Nada más.** Health no crea carpetas, no escribe artefactos, no toca el registro ni el
cuaderno de métricas.

### 4.7.2 Fronteras que hay que escribir en los tres archivos

| Comando | Qué le corresponde | Qué no |
|---|---|---|
| `/sdd:status` | Resolver **una** feature y proponer **un** paso | Escribir, corregir, auditar el proyecto entero |
| `/sdd:health` | Auditar **todo** y actuar sobre sus hallazgos con confirmación | Determinar el estado del ciclo, proponer el siguiente comando, bootstrapear el proyecto |
| `/sdd:refine` · `validate` · `generate` · `scan` | Crear la carpeta y el andamiaje que cada uno necesita | — |

La primera fila existe porque `/sdd-setup` traía una máquina de estados de 4 ramas en su
resumen final (§5.2.1). El estado del ciclo lo determina un solo comando.

---

### 4.8 `/sdd:handoff` — snapshot de sesión

**Archivo:** `commands/handoff.md` · **Escribe:** `handoffs/...`

```yaml
description: Genera un snapshot de sesión para continuar el trabajo en otra sesión o agente
argument-hint: "[propósito]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
```

**Qué se conserva:** el argumento obligatorio, el tipado OPERATIVO / GATE, la sección
**Caminos descartados** como obligatoria (es el conocimiento negativo que nadie más
guarda), la redacción de secretos y la confirmación antes de guardar.

**Qué cambia**

1. **El gate de trazabilidad se vuelve condicional al hallazgo, no al archivo.** El
   original bloqueaba contra `DECISIONS.md`. Ahora: si se detectan desvíos sin registrar,
   PARÁ y mandá a `/sdd:log`; si no hay desvíos detectables, seguí aunque `DECISIONS.md`
   no exista.
2. **La detección de fase no se reimplementa.** El original tenía su propia heurística de
   archivos, que hoy divergiría de la máquina de estados. Pasa a resolver la feature y los
   hechos con la misma lógica de `/sdd:status` y a poner ese estado en el header. Dos
   máquinas de estado divergentes es el riesgo principal de este comando.
3. **Destinos sin shell:** GATE a `handoffs/[YYYYMMDD]-[fase]-[slug].md` (versionado);
   OPERATIVO a `handoffs/_tmp/` con el aviso de agregarlo a `.gitignore`. El original
   mandaba los operativos al temp del OS, que sin Bash no es resoluble.

---

### 4.9 `/sdd:explain` — onboarding

**Archivo:** `commands/explain.md` · **Escribe:** nada

```yaml
description: Explica el modelo SDD y el estado del ciclo a alguien que recién llega al proyecto
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
```

**Es una reescritura completa.** El original leía `AGENT-HANDOFF.md`, `WORKFLOW.md`,
`CLAUDE.md` y `README.md` — ninguno existe en un proyecto que instala el plugin.

**Fuentes nuevas:** la skill de gobernanza, los artefactos reales del proyecto si los
hay, y `existing-arch.md` si existe.

**Estructura**, conservando las 8 secciones del original:

1. El problema que resuelve.
2. La idea central, en una frase.
3. Las fases y cómo se encadenan, con la cadena real `/sdd:refine → … → /sdd:review`.
4. Los artefactos y sus relaciones — **incluyendo el cuaderno de métricas como libro de
   gates**, que es el concepto propio del plugin y que el original no tenía.
5. Gobernanza: qué gate hay en cada paso, cuál admite override y cuál no.
6. Los límites de tamaño y por qué importan; conectar con `/sdd:health`.
7. Cómo empezar: greenfield (`drafts/` → `/sdd:status`) vs brownfield (`/sdd:scan` primero).
8. El mapa de los 19 comandos, agrupados en ciclo / transversales / auditoría.

**Agregado propio:** si el proyecto ya tiene features, aterrizar la explicación en ellas
("acá hay 3 features, 2 cerradas, la abierta está en implement con 2 de 5 tasks"). Eso lo
convierte en onboarding real y no en una clase teórica.

---

### 4.10 `/sdd:context-budget` — peso del contexto

**Archivo:** `commands/context-budget.md` · **Escribe:** nada

```yaml
description: Reporta el peso en tokens del contexto que consume el ciclo SDD en este proyecto
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
```

**Cambio de enfoque.** El original medía el overhead del framework (`CLAUDE.md`,
`WORKFLOW.md`, `.claude/commands/*`). En un plugin, ese overhead es fijo y el dev no
puede tocarlo. Lo que sí controla, y lo que los límites de gobernanza existen para
proteger, es **lo que el agente lee en cada comando del ciclo**.

**Buckets nuevos**

| Bucket | Qué incluye |
|---|---|
| Contrato de la feature | snapshot `input.md`, los 4 artefactos, `existing-arch.md` |
| Cuaderno de gates | `metrics/[feature_id]-metrics.md` — **crece de forma monótona y nadie lo poda** |
| Código enrutado | los archivos de `touches`, acotados por el dominio del grafo si existe |
| Opcional | `checklist.md`, `DECISIONS.md`, `drafts/` |

**Se conserva:** la heurística `tokens = ceil(bytes / 4)`, la misma que usa
`DX_MET_006`, y la aclaración de que es un mínimo estimado.

**Recomendaciones atadas a los límites reales** (constitution ≤ 60, spec ≤ 80, plan ≤ 50,
tasks ≤ 40 activas, existing-arch ≤ 120) en vez de los umbrales arbitrarios del original
(3000 / 500 / 5000 tokens).

Si `${CLAUDE_PLUGIN_ROOT}` resuelve, se agrega una línea con el overhead del plugin,
marcada como opcional para que el comando nunca falle por eso.

---

### 4.11 `/sdd:compact-guide` — cuándo compactar

**Archivo:** `commands/compact-guide.md` · **Escribe:** nada

```yaml
description: Indica en qué transiciones del ciclo SDD conviene compactar el contexto
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
```

**El principio que faltaba.** El original era una tabla memorizada. En el plugin la tabla
se deriva de una sola regla:

> Compactar es seguro exactamente cuando el estado ya quedó persistido en el cuaderno
> de métricas. Después de cualquier compactación, `/sdd:status` reconstruye el estado
> desde disco.

**Tabla reescrita** contra las transiciones reales del plugin:

| Transición | Compactar | Razón |
|---|---|---|
| Post `/sdd:refine` → `/sdd:generate` | Sí | El grilling cerró en `input.md` |
| Post `/sdd:generate` → `/sdd:validate` | No | Validate compara los 4 artefactos contra el snapshot |
| `/sdd:validate` con gaps → ajuste | No | Los `VNNN` accionables están en pantalla |
| Post `/sdd:validate` 0 gaps → `/sdd:implement` | Sí | El gate quedó escrito; implement relee el contrato |
| Mid `/sdd:implement` | No | Se pierden paths parciales y decisiones intermedias |
| Entre tasks con `/sdd:task` | Sí | Cada invocación relee su contrato desde cero |
| Post `/sdd:implement` → `/sdd:review` | Sí | La evidencia está en `## Implement` |
| `/sdd:review` PENDIENTE → corrección | No | Los `RNNN` están en pantalla |
| Post cierre `CLOSED` | Sí | El próximo trabajo arranca limpio |

La detección de fase se delega a `/sdd:status`; no se reimplementa.

---

### 4.12 `/sdd:test` — smoke test del modelo

**Archivo:** `commands/test.md` · **Escribe:** solo dentro de `test-fixture/`

```yaml
description: Corre un smoke test del ciclo SDD sobre un fixture sintético
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
```

**Los checkpoints se reescriben enteros.** Los del modelo prueban un contrato que ya no
existe (bloque `## Refine`, `feature_id` en el encabezado de `tasks.md`, gates por
presencia). Set nuevo:

- **A · refine** — análisis de las 6 categorías; al menos una pregunta antes de escribir;
  `input.md` con las 6 secciones y con `## Drafts consumidos`; no reconsume un draft ya
  consumido; detecta que es un formulario y pregunta lo específico del tipo.
- **B · generate** — pregunta el `feature_id`; escribe snapshot + los 4 artefactos;
  respeta los 4 límites; `## Fuera de scope (v1)` con al menos un ítem; `## Comandos del
  proyecto` con los 5 valores concretos; tasks `- [ ] TNNN` con `touches` y referencia a
  US; entrada `OPEN` en el registro con `type: feature`; `feature.status.md`.
- **C · validate** — reporte ✅ / ⚠️ / ❌; bloque `## Validate` con `command_origin`,
  `iteration_number` y `gaps_encontrados` coincidente con sus líneas `VNNN`.
- **D · status** — resuelve la feature, reporta el estado correcto, propone un solo paso.
- **E · borde rechazado 1** — introducir un gap a mano, revalidar, y verificar que
  `/sdd:status` muestra ⚠️, lista los `VNNN` vigentes y **no** pregunta "¿lo corro?".
- **F · borde rechazado 2** — escribir un `## Review` `PENDIENTE` a mano y verificar que
  status reporta el rechazo con sus `RNNN` y que la feature no queda `CLOSED`.
- **G · métricas** — `iteration_number` correcto, tabla `DX_MET_006` completa, y
  `/sdd:metrics-summary` encuentra la feature del fixture.
- **H · auditor** — corre sobre el fixture y reporta cero FAIL.

**E y F son el motivo de portarlo:** son exactamente los dos bordes que PLAN §11
ítem 3 exige verificar y que el smoke test del modelo nunca cubría.

**Reglas:** todo dentro de `test-fixture/`; nunca tocar `specs/`, `metrics/` ni el
registro del proyecto real; si un checkpoint falla se registra y se continúa; pregunta de
limpieza al final.

---

## 5. Piezas que no son comandos

### 5.1 Skills

El plugin queda con **dos** skills, reproduciendo la división que el modelo tenía entre
`CLAUDE.md` (siempre cargado, las reglas) y `coding-standards` (bajo demanda, el steering):

| Skill | Rol | `user-invocable` |
|---|---|---|
| `governance` | Heredera de `CLAUDE.md`. La cargan los 19 comandos | `false` |
| `coding-standards` | Steering para trabajo fuera de los comandos: implementar, revisar un PR, dudas de convención | `true` |

Ambas apuntan a un `references/` compartido, que es exactamente la partición por
progressive disclosure que PLAN §6 anticipaba ("si crece, se parte en `references/`"):

```
skills/
  governance/SKILL.md
  coding-standards/
    SKILL.md
    references/
      sdd-lifecycle.md          ← reescrito a los 19 comandos
      team-governance.md        ← + fixes en colisiones
      implementation-review.md  ← + /sdd:task y /sdd:checklist
      deterministic-audit.md    ← solo si entra la decisión A
```

`references/e2e-qa.md` y `skills/VERSION` no viajan.

### 5.2 Qué queda de `CLAUDE.md`

| Sección | Destino |
|---|---|
| Ciclo de trabajo | Ya en `governance` + `README.md` del plugin |
| Tabla de triggers por keyword | No viaja: el `description` del frontmatter de cada comando cumple esa función de forma nativa |
| Reglas generales | Ya en `governance`, menos "usá `pnpm`" |
| Gobernanza y routing de contexto | Ya en `governance` |
| Reglas de trabajo en equipo | Ya en `governance`; se amplía con fixes |
| Regla de Observabilidad (Metrics Mandatory) | Ya en `/sdd:implement`; se explicita en `governance` |
| QA E2E · MCPs · Jira · Fallback MCP→REST · Troubleshooting Atlassian | Afuera |

### 5.2.1 Nota de procedencia: qué se llevó `/sdd:status`

`/sdd-setup` no viaja, pero su resumen final traía una máquina de estados de 4 ramas
—sin specs → refine, `input.md` sin `spec.md` → generate, `spec.md` sin validar →
validate, todo al día → implement—. Es la versión cruda de lo que `/sdd:status` resuelve
con 10 estados y verificación por valores. Queda registrado acá para que nadie la vuelva
a agregar en otro comando: **el estado del ciclo lo determina un solo comando.**

El checklist de estado de setup, en cambio, no se solapa con nada: inspecciona el archivo
de config MCP, `.claude/settings.json`, `.env` y si `mcp-proguide` está compilado. Cuatro
artefactos de MCP y Jira, cero artefactos SDD.

### 5.3 Plantillas

Las tres viajan a `templates/` dentro del plugin, y los comandos las copian desde
`${CLAUDE_PLUGIN_ROOT}/templates/` en vez de reproducir el YAML en prosa. Hoy
`/sdd:generate` lleva la forma del registro embebida en su texto, que es donde más fácil
se produce drift.

| Plantilla | La usa |
|---|---|
| `features.template.yaml` | `/sdd:generate` al crear el registro por primera vez |
| `sprints/_template.yaml` | El humano. **Hoy el plugin lee `sprint` pero ningún comando crea sprints**; sin la plantilla, el campo nunca se llena |
| `domain.template.yaml` | `/sdd:scan` en su Paso 6 |

### 5.4 Andamiaje del proyecto del usuario

`drafts/README.md` y `metrics/README.md` van al proyecto del usuario, no al plugin. Sin el
"cloná el repo" del modelo, hacen falta disparadores.

**Regla, en gobernanza y no repetida en cada comando:** el comando que crea una carpeta del
modelo escribe también su README desde `templates/`, una sola vez, y nunca lo sobrescribe.

Por si queda duda de quién es cada uno:

| Carpeta | La crea | No la crea |
|---|---|---|
| `drafts/` | `/sdd:refine` | — |
| `metrics/` | `/sdd:validate`, que es el primer comando que escribe un bloque ahí | `/sdd:metrics`, que llega después |
| `specs/_registry/` | `/sdd:generate` | — |

`drafts/README.md` viaja casi tal cual: su guía de cómo especificar CSS (opciones A/B/C,
qué evitar, cómo saber que la spec visual está bien) es sustancial y `/sdd:refine` la
asume.

`metrics/README.md` se reescribe: documenta un bloque `## Refine` que el plugin no
escribe, habla de 22 checkpoints, y su tabla de "qué anota cada comando" no incluye
`## Gate Override`, `## Task` ni `## Fix`. La fórmula del Rework Ratio con entradas de
`DECISIONS.md` vuelve a ser correcta gracias a `/sdd:log` (§3.4).

### 5.5 Scripts

Van a `scripts/` dentro del plugin, se invocan con `node` desde `${CLAUDE_PLUGIN_ROOT}` y
**sin la dependencia `yaml`**: el registro, los sprints y el grafo tienen forma fija y
conocida, alcanza con un parseo propio de ese subconjunto.

El kanban se invoca con un `/sdd:kanban` que corre `gen-kanban.mjs` desde el plugin, ya
que el proyecto del usuario no tiene el `package.json` con los scripts del modelo. El
servidor local queda detrás del mismo comando con un argumento, escuchando solo en
`127.0.0.1` como en el original.

`sync-skills.mjs` no viaja en ningún escenario: es el mecanismo de distribución manual
que `plugin install` reemplaza, y mantener los dos sería tener dos fuentes de verdad
sobre qué versión de las skills corre cada dev.

### 5.6 Hook

`hooks/hooks.json` en el plugin, apuntando a `${CLAUDE_PLUGIN_ROOT}/hooks/sdd-session-capture.mjs`.
Sin dependencias, best effort, exit 0 ante cualquier error. Condicionado a que exista
`specs/` o `drafts/` para no ensuciar proyectos que no usan SDD.

### 5.7 CI y secretos

Ambos archivos viajan como plantillas en `templates/`:

- `sdd-audit.yml` reescrito sin `pnpm`: `actions/setup-node` + `node` directo al script
  del plugin. Solo tiene sentido si entra la decisión A.
- `.gitleaks.toml` con la allowlist reescrita: hoy exime `sdd-setup.md` y `CLAUDE.md`,
  que no van a existir, y los placeholders de Atlassian. Pasa a eximir los placeholders
  que sí quedan en los comandos del plugin.

`/sdd:health` reporta que faltan y ofrece copiarlas, con confirmación explícita (§4.7.1).
Son el único huérfano del andamiaje: las carpetas, los READMEs y el registro ya tienen
dueño en el flujo natural (§5.4), así que no hace falta un comando de bootstrap.

**Por qué no hay `/sdd:init`.** Se evaluó, porque el andamiaje es un problema que el
plugin crea y el modelo no tenía —el modelo se clonaba—. Pero al repartir cada carpeta a
quien la necesita, lo que quedaba sin dueño eran estas dos plantillas de CI. Un comando
entero para eso no se paga, y health ya inventariaba su ausencia.

---

## 6. Ediciones a los archivos existentes

| Archivo | Cambio |
|---|---|
| `commands/status.md` | F5 acepta `sdd-implement \| sdd-task` · F6 gana `checklist_pendientes` (entero o `N/A`) · ignora `type: fix` al resolver pero reporta fixes abiertos · estado 4 sugiere checklist · estado 5 ofrece `/sdd:task` · estado 10 menciona `/sdd:scan` en brownfield |
| `commands/generate.md` | Escribe `type: feature` explícito · toma la forma del registro de `templates/` |
| `commands/validate.md` | Colisiones contra toda entrada `OPEN` de otro owner, feature o fix · crea `metrics/` con su README desde `templates/` la primera vez, por ser el primer comando que escribe ahí |
| `commands/implement.md` | Ídem colisiones · menciona `/sdd:task` como alternativa incremental |
| `commands/review.md` | Gate 6 acepta `sdd-implement \| sdd-task` · sección `### 📋 Checklist manual` · `checklist_pendientes` en el bloque `## Review` · `decisions` con IDs `DNNN` · ídem colisiones |
| `commands/metrics.md` | Rework Ratio recupera el término de `DECISIONS.md` · usa `sessions.jsonl` del hook |
| `commands/refine.md` | Crea `drafts/` con su README desde `templates/` la primera vez |
| `skills/governance/SKILL.md` | Colisiones incluyen fixes · brownfield generable con sus límites · desvíos a `/sdd:log` y overrides fuera de `DECISIONS.md` · los comandos de solo lectura nunca escriben · TDD aplica a `/sdd:task` y `/sdd:fix` |
| `.claude-plugin/plugin.json` | `1.0.0` → `1.1.0` |
| `README.md` | Tabla de 7 → 19 comandos · dos skills · plantillas · scripts y hook si entran |
| `PLAN.md` | §2 alcance · §3 revierte "markdown puro", "sin DECISIONS.md" y "el grafo no se genera" · §10 deja de listar brownfield y auditoría como deuda · §12 roadmap |

**Colisión de nombres de versión:** PLAN §12 ya reservó "v1.1" para subagentes y ahorro
de contexto. Este port es aditivo y no toca implement inline, así que puede ser `1.1.0` y
el roadmap de subagentes correrse a `1.2`. Hay que decidirlo antes de tocar el manifest.

---

## 7. Orden de implementación propuesto

| Tanda | Qué | Por qué en este orden |
|---|---|---|
| 1 | `scan`, `checklist`, `metrics-summary` + las 3 plantillas | No tocan el contrato de gates. `scan` primero porque activa las ramas brownfield inertes y porque necesita la plantilla del grafo |
| 2 | `log`, `fix`, `task` + ediciones a status/review/gobernanza | Introducen `DECISIONS.md`, `type: fix` y `## Task`. Es la tanda que cambia el contrato |
| 3 | Skills (`coding-standards` + `references/`), andamiaje (`drafts/`, `metrics/` README) | Documentan el contrato que quedó fijo en la tanda 2 |
| 4 | `health`, `context-budget`, `compact-guide`, `kanban` + auditor, kanban y plantillas de CI | Auditoría e infraestructura; necesitan el contrato final |
| 5 | `handoff`, `explain`, `test` + hook | Dependen de todo lo anterior: handoff usa log, explain describe el inventario completo, test verifica el contrato |

La tanda 2 es la única que puede romper features ya cerradas si se hace mal: todo cambio
de contrato ahí tiene que ser retrocompatible con un `type` ausente y un
`checklist_pendientes` en `N/A`.

---

## 8. Verificación

`scripts/sdd-audit.test.mjs` construye un fixture SDD completo, le aplica una mutación
por caso y verifica la salida del auditor. 21 casos, 6 de ellos del tipo **no debe
fallar**, que son los que cubren los cambios de contrato de esta versión:

| Caso | Por qué importa |
|---|---|
| tasks `[x]` sin bloques `## Task` | `/sdd:implement` no los escribe; exigirlos rompería toda feature implementada de corrido |
| `checklist_pendientes: N/A` | Las features cerradas antes del checklist no traen el campo |
| `## Task Override` antes del `## Task` adelantado | El salto de orden autorizado es legítimo |
| `## Implement` con `command_origin: sdd-task` | `/sdd:task` cierra la feature con el mismo bloque |
| entrada `type: fix` sin carpeta en `specs/` | Los fixes no generan artefactos |
| bloque `## E2E` externo | No viaja, pero si el equipo lo genera no puede romper el parseo |

El arnés encontró un bug real: `metricBlocks()` usaba un cuantificador lazy seguido de
grupos opcionales, así que capturaba un solo carácter y el tipo de bloque salía `"V"` en
vez de `"Validate"`. **Ningún gate se estaba leyendo.** El fixture limpio lo expuso en el
primer caso.
