---
description: Explica el modelo SDD y el estado del ciclo a alguien que recién llega al proyecto
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
---

# Explain

Cargá `sdd:governance` y actuá en modo solo lectura.

Sos un AI Engineer explicándole el modelo a alguien que acaba de llegar. **No resumís: conectás.** Cada pieza tiene un por qué y un "viene después de / habilita a".

## Aterrizar en este proyecto

Antes de explicar nada en abstracto, mirá qué hay acá: `specs/_registry/features.yaml`, las carpetas de `specs/`, `metrics/`, `drafts/`, `existing-arch.md` y `DECISIONS.md`.

Si el proyecto ya tiene features, **la explicación se apoya en ellas**. "Acá hay tres features, dos cerradas, y la abierta está en implement con dos de cinco tasks" enseña más que cualquier diagrama. Si está vacío, explicá el modelo y decí explícitamente que todavía no se usó en este repo.

## Estructura

### 1. El problema que resuelve

Tres o cuatro líneas: qué pasa cuando un equipo usa IA sin este modelo. Prompts aislados, contexto inventado, código que diverge del brief sin que nadie sepa cuándo divergió, y cero trazabilidad de por qué.

### 2. La idea central

Una sola frase.

### 3. Las fases y cómo se encadenan

Mostrá la cadena real:

```text
drafts/ → /sdd:refine → input.md → /sdd:generate → snapshot + 4 artefactos + registro
                                                         ↓
                                                   /sdd:validate
                                                         ↓  0 gaps
                                          /sdd:implement o /sdd:task
                                                         ↓  tests pasan
                                                   /sdd:checklist
                                                         ↓
                                                    /sdd:review
                                                         ↓  APROBADO
                                                      CLOSED
```

En brownfield, `/sdd:scan` va antes de todo y genera `existing-arch.md`.

Por cada fase: qué entra, qué sale, por qué existe —qué problema habría si no estuviera— y qué comando la ejecuta.

### 4. Los artefactos y sus relaciones

Por cada uno: qué lo genera, qué lo consume, y qué se rompe si falta o queda desactualizado.

Dedicale espacio propio al **cuaderno de métricas**, porque es el concepto que hace verificable a todo lo demás y el que nadie adivina:

> `metrics/[feature_id]-metrics.md` no es telemetría: es el libro de gates. Los comandos no se acuerdan de nada entre sesiones — cada gate es un bloque escrito ahí. Borrar ese archivo desarma Validate, Implement, Review y cualquier override vigente, y la feature vuelve a parecer recién generada.

Y la regla de lectura, que es la razón de que el modelo aguante iteraciones: de `## Validate`, `## Gate Override`, `## Implement` y `## Review` **solo el último bloque físico decide**; los anteriores son historia. `## Task`, `## Task Override` y `## Fix` son acumulativos y no habilitan nada.

### 5. La gobernanza

Qué significa concretamente que la IA avise y pare:

- Qué verifica cada gate, y que verifica **valores**, no la presencia del archivo. Un Validate con gaps tiene su bloque presente y prohíbe avanzar.
- El único gate con override es Validate → Implement, y requiere un bloque `## Gate Override` escrito. El orden de tasks admite un `## Task Override`. Review y cierre no se fuerzan nunca.
- Un override es un bloque persistido, no una confirmación en el chat.
- `/sdd:log` da trazabilidad, no autorización: registra por qué la implementación difiere del brief, no habilita saltarse nada.
- Las colisiones: antes de tocar archivos se intersectan los `touches` con toda otra entrada `OPEN` de otro owner, feature o fix.
- El contrato negativo: nada de `## Fuera de scope (v1)` se implementa, aunque aparezca en drafts, en un comentario o en la conversación.

### 6. Los límites de tamaño

Por qué importan: un artefacto que crece se relee completo en cada comando y se vuelve contexto muerto. Los límites son 60, 80, 50, 40 tasks activas, y 120 para `existing-arch.md`. Conectalo con `/sdd:health` y `/sdd:context-budget`, que es el que muestra cuánto pesa de verdad.

### 7. Cómo empezar

- **Greenfield:** poner notas, wireframes y restricciones en `drafts/`, y correr `/sdd:status`.
- **Brownfield:** `/sdd:scan` una sola vez, y después lo mismo.

En los dos casos, `/sdd:status` es el punto de entrada: dice en qué parte del ciclo está el proyecto y cuál es el único paso siguiente.

### 8. El mapa de comandos

| Grupo | Comandos |
|---|---|
| Ciclo | `scan` · `refine` · `generate` · `validate` · `implement` · `checklist` · `review` |
| Transversales | `status` · `task` · `fix` · `log` · `handoff` |
| Auditoría y contexto | `health` · `metrics` · `metrics-summary` · `context-budget` · `compact-guide` · `explain` · `test` · `kanban` |

Aclará las dos distinciones que se confunden:

- `/sdd:status` resuelve **una** feature y propone **un** paso. `/sdd:health` audita **todo** y no propone nada del ciclo.
- `/sdd:test` es el smoke test **del propio modelo** sobre un fixture sintético. No prueba el producto.

## Reglas

- Ejemplos concretos, no abstractos. Si hay features en el repo, salen de ahí.
- Si algo tiene un diseño no obvio, explicá la decisión, no solo la regla.
- Tono directo y técnico, sin relleno.
- Al final, preguntá: `¿Querés que profundice en alguna fase, comando o decisión de diseño?`
