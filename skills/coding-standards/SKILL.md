---
name: coding-standards
description: Convenciones del modelo SDD para trabajo que no pasa por un comando /sdd:*. Usar al implementar o refactorizar código, revisar un PR, resolver una colisión entre features, o ante dudas sobre gates, registro y cierre. Carga referencias por área para no inflar el contexto.
---

# coding-standards

Enruta hacia la regla correcta sin duplicar el modelo. No reemplaza los comandos `/sdd:*` ni los checks deterministas del auditor.

## Cuándo aplica

- Implementación o refactor de código fuera de un `/sdd:implement` o `/sdd:task`.
- Revisión de un PR o code review.
- Dudas sobre convenciones del repo.
- Decisiones de proceso: gates, colisiones, cierre de feature.

Si el trabajo **sí** pasa por un comando `/sdd:*`, ese comando ya carga `sdd:governance`, que es la fuente obligatoria. Esta skill es para el resto.

## Reglas de oro

1. Si una regla la verifica el auditor determinista, no la recalcules con juicio del LLM: leé su salida.
2. Ante conflicto entre una sugerencia y el modelo, manda el modelo.
3. No introduzcas procesos nuevos sin registrarlos en un artefacto versionado.
4. Un gate se decide por el **valor** del último bloque, no por que el bloque exista.

## Progressive disclosure

Leé solo la referencia que aplique:

| Área | Referencia |
|---|---|
| Fases, comandos y qué habilita qué | `references/sdd-lifecycle.md` |
| Registro, colisiones y trabajo en equipo | `references/team-governance.md` |
| Implementación, TDD y review | `references/implementation-review.md` |
| Auditor determinista y CI | `references/deterministic-audit.md` |

Si la tarea cruza varias áreas, cargá las que hagan falta y ninguna más.
