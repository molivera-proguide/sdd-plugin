# Ciclo SDD

Fuente obligatoria: la skill `sdd:governance` y los comandos del plugin.

## Flujo

```text
/sdd:scan (solo brownfield, una vez)
    → /sdd:refine → /sdd:generate → /sdd:validate
    → /sdd:implement o /sdd:task → /sdd:checklist → /sdd:review
```

`/sdd:status` es el punto de entrada: resuelve la feature, lee los hechos y propone
un único siguiente paso. Nunca decidas la fase por tu cuenta si podés correrlo.

## Transversales

- `/sdd:task` — una task puntual, con los mismos gates que implement
- `/sdd:fix` — bugs de ≤3 archivos; no bypasea gates ni colisiones
- `/sdd:log` — registra desvíos del brief en `DECISIONS.md`
- `/sdd:handoff` — snapshot de sesión para continuar en otro agente

## Auditoría y contexto

`/sdd:health` · `/sdd:metrics` · `/sdd:metrics-summary` · `/sdd:context-budget`
· `/sdd:compact-guide` · `/sdd:explain` · `/sdd:test` · `/sdd:kanban`

## Dónde vive el estado

Todo el estado de gates está en `metrics/[feature_id]-metrics.md`. No es telemetría:
es el libro de gates. Borrarlo desarma Validate, Implement, Review y cualquier override.

De `## Validate`, `## Gate Override`, `## Implement` y `## Review` **solo el último
bloque físico decide**. `## Task`, `## Task Override`, `## Fix` y `## E2E` son
acumulativos y no habilitan transiciones.

## Política

- No saltar fases sin un override persistido. El único es Validate → Implement;
  el orden de tasks admite `## Task Override`. Review y cierre no se fuerzan.
- Para cambios chicos urgentes, `/sdd:fix`. Si crece más allá de sus límites,
  se promueve a feature con `/sdd:refine`.
- El modelo privilegia trazabilidad y decisiones explícitas sobre velocidad ciega.
