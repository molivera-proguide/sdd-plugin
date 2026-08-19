# SDD para Claude Code

Plugin instalable de Spec-Driven Development. Convierte un brief en artefactos pequeños y verificables, implementa con TDD y cierra la feature solo cuando los gates de validación y review están aprobados.

## Instalación

```bash
claude plugin marketplace add molivera-proguide/sdd-plugin --scope user
claude plugin install sdd@sdd-model --scope user
```

Los plugins se instalan habilitados. Si ya hay una sesión de Claude Code abierta y el plugin no aparece, ejecutá `/reload-plugins`; una sesión nueva lo carga automáticamente.

## Uso

Poné notas, restricciones, wireframes o HTML en `drafts/` y ejecutá el dispatcher:

```text
/sdd:status
```

En un proyecto que ya tiene código, corré `/sdd:scan` una sola vez antes de empezar.

## Comandos

### Ciclo

| Comando | Resultado |
|---|---|
| `/sdd:scan` | Solo brownfield, una vez: genera `existing-arch.md` y el grafo de dominio |
| `/sdd:refine` | Convierte `drafts/` en `input.md` confirmado |
| `/sdd:generate` | Congela el brief y genera constitution, spec, plan, tasks y registro |
| `/sdd:validate` | Verifica la cobertura del brief |
| `/sdd:implement` | Implementa las tasks con Red → Green → Refactor |
| `/sdd:checklist` | Genera los criterios manuales que ningún test cubre |
| `/sdd:review` | Verifica criterios, tests, UI y calidad estructural, y cierra la feature |

### Transversales

| Comando | Resultado |
|---|---|
| `/sdd:status` | Detecta el estado y propone un único siguiente paso |
| `/sdd:task` | Implementa una task puntual con los mismos gates |
| `/sdd:fix` | Ruta corta para bugs de hasta 3 archivos, con test reproductor |
| `/sdd:log` | Registra un desvío del brief en `DECISIONS.md` |
| `/sdd:handoff` | Snapshot de sesión para continuar en otro agente |

### Auditoría y contexto

| Comando | Resultado |
|---|---|
| `/sdd:health` | Audita todo el proyecto e incorpora la salida del auditor determinista |
| `/sdd:metrics` | Reporte de esfuerzo de una feature |
| `/sdd:metrics-summary` | Tabla agregada del proyecto con señales de alerta |
| `/sdd:context-budget` | Cuánto contexto va a leer el próximo comando del ciclo |
| `/sdd:compact-guide` | En qué transiciones conviene compactar |
| `/sdd:explain` | Explica el modelo aterrizado en las features de este repo |
| `/sdd:kanban` | Tablero de las features registradas |
| `/sdd:test` | Smoke test del propio modelo sobre un fixture sintético |

Claude Code puede ofrecer nombres sin namespace cuando no hay colisiones, pero los nombres `/sdd:*` son el contrato estable del plugin.

## Flujo y gates

```text
drafts/ → refine → input.md → generate → snapshot + 4 artefactos + registro
                                              ↓
                                          validate
                                              ↓  gaps = 0
                                    implement o task
                                              ↓  tests pasan
                                          checklist
                                              ↓
                                           review
                                              ↓  APROBADO
                                            CLOSED
```

El estado verificable vive en:

- `specs/[feature_id]/feature.status.md`
- `specs/[feature_id]/input.md`, snapshot inmutable del brief confirmado
- `specs/[feature_id]/checklist.md`, que completa el humano
- `specs/_registry/features.yaml`
- `metrics/[feature_id]-metrics.md`
- los checkboxes canónicos de `specs/[feature_id]/tasks.md`

**El cuaderno de métricas es el libro de gates, no telemetría.** De `Validate`, `Gate Override`, `Implement` y `Review` solo el último bloque físico decide; `Task`, `Task Override` y `Fix` son historia acumulativa y no habilitan transiciones. Borrarlo desarma los gates de la feature.

## Reglas del modelo

- Los gates se deciden por el valor del último bloque, no por su presencia.
- Solo Validate → Implement admite override, con un bloque persistido. El orden de tasks admite `## Task Override`. Review y cierre nunca se fuerzan.
- `/sdd:log` da trazabilidad, no autorización: no habilita saltar ningún gate.
- Se detectan colisiones de archivos entre toda entrada `OPEN` de otro owner, feature o fix.
- El stack y los comandos salen de `plan.md`; en brownfield, `existing-arch.md` tiene prioridad.
- Ningún ítem de `## Fuera de scope (v1)` se implementa.
- Los tests se escriben antes que el código de cada task.

## Qué más trae

- **Dos skills.** `governance` la cargan los 20 comandos; `coding-standards` orienta el trabajo que no pasa por un comando, con `references/` por área.
- **Auditor determinista.** `scripts/sdd-audit.mjs`, sin dependencias: verifica registro, colisiones, gates, esquema, sprints y grafo sin IA. Lo consume `/sdd:health`.
- **Plantillas** de registro, sprint, grafo, CI y `.gitleaks.toml`, más los README de `drafts/` y `metrics/`.
- **Hook de sesión** que ancla la telemetría en `metrics/sessions.jsonl`, solo en proyectos que usan SDD.

El plugin no incluye integraciones con Jira, MCPs ni herramientas de terceros.

## Desarrollo local

```bash
claude plugin validate . --strict
```

Para probar el ciclo completo sobre un fixture sin tocar el proyecto real, `/sdd:test`. Para actualizar una instalación publicada:

```bash
claude plugin update sdd@sdd-model
```

## Licencia

[MIT](LICENSE)
