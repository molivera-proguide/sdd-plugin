---
description: Audita la salud del modelo SDD en todo el proyecto y reporta inconsistencias
allowed-tools: Read, Glob, Grep, Bash, Write, Edit, Skill, AskUserQuestion
disallowed-tools: NotebookEdit, Agent, Monitor
---

# Health

Cargá `sdd:governance` antes de empezar.

`/sdd:status` resuelve **una** feature y propone **un** paso. Este comando audita **todo el proyecto** y no propone ejecutar nada del ciclo. No determines el estado del ciclo ni sugieras el siguiente comando: eso es de `status`, y un solo comando decide el estado.

## 1. Auditoría determinista

Corré primero el auditor:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/sdd-audit.mjs"
```

Verifica sin IA la consistencia registro ↔ specs, las colisiones entre entradas `OPEN` de owners distintos, los gates y su evidencia, el esquema de artefactos, los sprints vencidos, el grafo, el drift de `existing-arch.md` y los límites de tamaño. Sale con 0 si no hay FAIL y con 1 si hay al menos uno.

**Incorporá su salida textual al reporte y no recalcules nada de lo que ya verificó.** Lo determinista se valida por script, no por juicio del LLM. Dedicate a lo que requiere juicio: los pasos 2 a 5.

Si no hay Node, el script no existe o falla por entorno, avisalo con esta línea exacta —`⚠️ La verificación determinista no corrió: [motivo]. El reporte de abajo es análisis manual y puede tener falsos negativos.`— y hacé los checks a mano leyendo `specs/_registry/features.yaml`, cada `specs/*/feature.status.md`, los artefactos y `metrics/*-metrics.md`.

## 2. Artefactos desactualizados

Requiere leer contenido y compararlo, no contar líneas:

- Principios de algún `constitution.md` que contradicen una entrada `accepted` de `DECISIONS.md`.
- User stories de `spec.md` cuyo código ya no existe o fue reemplazado en el `source_root`.
- Tasks marcadas `[ ]` cuyo comportamiento ya está implementado, o `[x]` cuyo código no aparece.
- Requisitos del snapshot `input.md` que ningún criterio de `spec.md` cubre en una feature ya cerrada.

## 3. Índice de `DECISIONS.md`

Si el archivo existe, verificá —sin regenerar nada, eso es de `/sdd:log`—:

- Toda entrada del cuerpo aparece en la tabla del encabezado, y viceversa.
- Las fechas de la tabla coinciden con las de las entradas.
- Cada `superseded by DNNN` apunta a una entrada que existe.
- Ninguna entrada `accepted` contradice a otra `accepted` del mismo alcance.
- Ningún secreto quedó copiado en el cuerpo de una entrada.

Reportá entradas en la tabla, entradas en el cuerpo y si está sincronizado. Si está desincronizado, indicá qué filas faltan; no las escribas.

## 4. Contradicciones semánticas

- Entre `constitution.md` de features distintas que tocan el mismo dominio.
- Entre `plan.md` y `existing-arch.md`: stack, `source_root` o gestor de paquetes divergentes.
- Entre `## Comandos del proyecto` de features distintas: si dos declaran comandos de test distintos para el mismo proyecto, uno está mal.
- Entre `## Fuera de scope (v1)` de una feature y lo que otra implementa.

## 5. Cobertura de métricas

No dupliques la tabla: `/sdd:metrics-summary` es dueño de ese reporte. Acá solo señalá:

- Features `CLOSED` sin cuaderno de métricas.
- Features `CLOSED` cuyo último `## Implement` tiene `gate_override: true`: se cerraron sobre un Validate con gaps.
- Features con más de tres bloques `## Validate`: la spec necesitó muchas pasadas.

## 6. Reporte

```markdown
## SDD Health Report — [fecha ISO 8601]

### 🔍 Verificación determinista
[salida textual del auditor, o el aviso de que no corrió]

### 🗓️ Artefactos desactualizados
[hallazgos o "Sin observaciones"]

### 📋 Índice de DECISIONS.md
- Entradas en la tabla: [N] · en el cuerpo: [N] · sincronización: [OK o DESINCRONIZADO]
- [hallazgos]

### 🧭 Contradicciones semánticas
[hallazgos o "Sin observaciones"]

### 📊 Cobertura de métricas
[señales, y "corré /sdd:metrics-summary para la tabla completa"]

### 🧹 Contenido archivable
[features CLOSED con tasks completadas que se pueden archivar, o "nada"]

### ✅ Estado general
[SALUDABLE · REQUIERE ATENCIÓN · CRÍTICO]
[Dos líneas: qué resolver antes del próximo sprint]
```

`CRÍTICO` si el auditor devolvió algún FAIL. `REQUIERE ATENCIÓN` si solo hay WARN o hallazgos de juicio. `SALUDABLE` si no hay ninguno de los dos.

## 7. Las dos únicas escrituras

Health audita. Puede actuar sobre sus propios hallazgos, con confirmación explícita, y en nada más.

### Plantillas de CI y secretos

Si faltan `.github/workflows/sdd-audit.yml` o `.gitleaks.toml`, reportalo y ofrecé copiarlos desde `${CLAUDE_PLUGIN_ROOT}/templates/`. Sin un sí explícito, dejá solo el reporte con la ruta de la plantilla.

### Archivar tasks completadas — solo en features `CLOSED`

Ofrecelo únicamente para una feature cuya entrada del registro y `feature.status.md` estén ambas en `CLOSED`.

**Negate si la feature está `OPEN`, incluso si el humano insiste**, y explicá por qué: los gates leen el conteo de tasks canónicas de `tasks.md`. Si se archivan, el último `## Implement` queda afirmando `N/N` contra un archivo que ahora tiene cero tasks, y eso rompe el gate 3 de `/sdd:review` y hace que `/sdd:status` reporte inconsistencia. Es contrato, no preferencia.

Al archivar en una feature `CLOSED`: mové las líneas a una sección `## Archivadas` del mismo `tasks.md`, conservando el texto exacto de cada task, y sugerí registrar el movimiento con `/sdd:log`.

## Lo que health nunca hace

- Crear carpetas, artefactos, registro ni cuaderno de métricas: cada uno tiene su dueño en el ciclo.
- Corregir una inconsistencia que reportó. El humano decide cómo resolverla.
- Escribir en el cuaderno de métricas de una feature.
- Determinar el estado del ciclo ni proponer el siguiente comando.
- Auditar directorios fuera del proyecto, incluida la memoria del usuario.
