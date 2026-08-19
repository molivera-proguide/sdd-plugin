---
description: Reporta el peso en tokens del contexto que consume el ciclo SDD en este proyecto
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
---

# Context Budget

Cargá `sdd:governance` y actuá en modo solo lectura.

Mide **lo que el agente lee en cada comando del ciclo**, que es lo que el dev controla y lo que los límites de gobernanza existen para proteger. No mide el peso del plugin: ese es fijo y no se puede tunear.

`/sdd:metrics` mide lo que costó **una sesión**. Este comando mide lo que va a costar **la próxima**.

## Resolver la feature

Usá `$ARGUMENTS` si trae un `feature_id` válido. Sin argumento, usá la única entrada `OPEN` de `type: feature`; si hay varias, listalas y preguntá. Si no hay ninguna, medí solo los buckets globales y aclaralo.

## Medir

Para cada archivo, contá los bytes reales y estimá `tokens = ceil(bytes / 4)`. Es la misma heurística que `DX_MET_006`, y es un **mínimo**: el costo real es mayor por contexto acumulado entre turnos.

| Bucket | Archivos | Quién lo lee |
|---|---|---|
| Contrato de la feature | snapshot `input.md`, `constitution.md`, `spec.md`, `plan.md`, `tasks.md`, `existing-arch.md` | Casi todos los comandos, completo, en cada invocación |
| Cuaderno de gates | `metrics/[feature_id]-metrics.md` | `status`, `validate`, `implement`, `task`, `review` |
| Código enrutado | los archivos de `touches`, acotados al dominio de `graph/domain.yaml` si existe | `implement`, `task`, `review` |
| Opcional | `checklist.md`, `DECISIONS.md`, `drafts/` | `checklist`, `log`, `refine` |

## Reportar

```markdown
## Context budget — [feature_id o proyecto] · [fecha ISO 8601]

### Contrato de la feature
| Archivo | Líneas | Límite | Bytes | Tokens est. |
|---|---:|---:|---:|---:|
| `constitution.md` | [N] | 60 | [N] | [N] |
| `spec.md` | [N] | 80 | [N] | [N] |
| `plan.md` | [N] | 50 | [N] | [N] |
| `tasks.md` | [N activas] | 40 | [N] | [N] |
| snapshot `input.md` | [N] | — | [N] | [N] |
| `existing-arch.md` | [N] | 120 | [N] | [N] |
| **Subtotal** | | | [N] | [N] |

### Cuaderno de gates
| Archivo | Bloques | Bytes | Tokens est. |
|---|---:|---:|---:|
| `metrics/[feature_id]-metrics.md` | [N] | [N] | [N] |

### Código enrutado
| Ruta | Bytes | Tokens est. |
|---|---:|---:|
| [cada touches] | [N] | [N] |
| **Subtotal** | [N] | [N] |

### Opcional
| Archivo | Bytes | Tokens est. |
|---|---:|---:|

### Total
- Contrato, que se lee siempre: [N] tokens
- Con el cuaderno de gates: [N] tokens
- Con el código enrutado: [N] tokens
- Peor caso, todo junto: [N] tokens

### Recomendaciones
[una línea por hallazgo real, o "sin observaciones"]
```

Marcá `no presente` y excluí del subtotal cualquier archivo que no exista.

## Recomendar contra los límites reales

No inventes umbrales. Los límites son los de gobernanza y cada exceso es un hallazgo concreto:

- Un artefacto sobre su límite: nombralo con el exceso en líneas. Es contexto muerto que se relee en cada comando.
- **El cuaderno de gates crece de forma monótona y nadie lo poda.** Es el único archivo del modelo sin límite declarado: acumula un bloque por cada Validate, Implement, Review, Task y reporte de esfuerzo. Si ya pesa más que los cuatro artefactos juntos, decilo: es el candidato más probable a dominar el presupuesto en una feature larga.
- Sin `graph/domain.yaml`, el bucket de código enrutado es todo lo que declaran los `touches`. Si eso supera al contrato, mencioná que `/sdd:scan` puede generar el grafo para acotar la lectura.
- `DECISIONS.md` sobre 5000 tokens: sugerí archivar las entradas `deprecated` y `superseded`.

## Overhead del plugin

Si `${CLAUDE_PLUGIN_ROOT}` resuelve, agregá al final una línea con el peso de `commands/` y `skills/` como dato de referencia, aclarando que es fijo y no lo controla el proyecto. Si no resuelve, omitila sin avisar: el reporte no depende de eso.
