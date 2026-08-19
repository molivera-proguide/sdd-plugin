---
description: Agrega un reporte de esfuerzo y calidad al cuaderno de métricas de una feature SDD
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Metrics

Cargá `sdd:governance` antes de empezar.

## Resolver feature e iteración

1. Usá `$ARGUMENTS` si contiene un único `feature_id` válido y existe `specs/[feature_id]/`.
2. Sin argumento, usá la única feature `OPEN` del registro. Si hay varias, preguntá cuál medir. Si no hay ninguna, pedí un `feature_id` explícito.
3. Si falta el registro, resolvé por `feature.status.md` y avisá. Nunca inventes el ID a partir de `input.md`.
4. Contá los bloques `### 📊 Reporte de Esfuerzo SDD` que ya existen en `metrics/[feature_id]-metrics.md`; el total más uno es `iteration_number`.
5. Usá `command_origin: sdd-implement` cuando este reporte fue disparado por `/sdd:implement`; en una invocación directa usá `manual`.

## Agregar el reporte

Agregá un bloque al único archivo `metrics/[feature_id]-metrics.md`; crealo si todavía no existe:

```markdown
### 📊 Reporte de Esfuerzo SDD

**Contexto de ejecución**
- **feature_id**: [feature_id]
- **command_origin**: [sdd-implement o manual]
- **iteration_number**: [entero]
- **timestamp**: [fecha y hora ISO 8601]

**Eficiencia de la IA (DX)**
- [ ] DX_MET_001 **Ciclos de Autocorrección**: [entero]
- [ ] DX_MET_002 **Consultas de Clarificación**: [entero]
- [ ] DX_MET_003 **Interacciones Totales**: [entero]

**Análisis de Retrabajo**
- [ ] DX_MET_004 **Causa Raíz**: [causa técnica, ambigüedad de spec o ninguna]
- [ ] DX_MET_005 **Resiliencia**: [rate-limit/token-limit alcanzado o no]

- [ ] DX_MET_006 **Token Budget** — peso estimado del contexto leído:

  | Artefacto | Bytes | Tokens estimados |
  |---|---:|---:|
  | `existing-arch.md` | — | — |
  | `specs/[feature_id]/input.md` | — | — |
  | `constitution.md` | — | — |
  | `spec.md` | — | — |
  | `plan.md` | — | — |
  | `tasks.md` | — | — |
  | archivos de código leídos | — | — |
  | **TOTAL INPUT estimado** | — | — |

**Rework Ratio (calculado)**
- **Tareas totales en tasks.md**: [N]
- **DX_MET_001 acumulado**: [suma de todos los bloques de esta feature]
- **Entradas de DECISIONS.md de esta feature**: [cantidad de IDs en su campo `decisions`, o 0]
- **Rework Ratio estimado**: [(DX_MET_001 acumulado + entradas de DECISIONS.md) ÷ N, o N/A si N = 0]
```

El término de `DECISIONS.md` cuenta porque un desvío registrado es retrabajo igual que una autocorrección: significa que el brief no alcanzaba. Si `DECISIONS.md` no existe, ese término es 0 y la fórmula se reduce a las autocorrecciones.

Reemplazá todos los valores entre corchetes por datos reales. Para DX_MET_006, medí los bytes de cada artefacto realmente leído, estimá tokens como `bytes ÷ 4` y sumá el total. Aclarale al usuario que es un mínimo estimado y que el costo real puede ser mayor por contexto acumulado.

Si existe `metrics/sessions.jsonl` —lo escribe el hook de sesión del plugin—, usá sus entradas para acotar el reporte a las sesiones posteriores al último bloque de esta feature, y mencioná cuántas sesiones abarca. Es lo que convierte la estimación en una medición anclada. Si el archivo no existe, seguí con la estimación por peso de artefactos y no lo menciones.

Contá autocorrecciones, consultas e interacciones de la sesión actual sin inventar datos. Si un valor no puede observarse, escribí `no observable` y explicá por qué en vez de fabricar un número.

Este reporte es telemetría: nunca reemplaza el gate `## Implement` ni habilita review por sí solo.
