---
description: Indica en qué transiciones del ciclo SDD conviene compactar el contexto
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
---

# Compact Guide

Cargá `sdd:governance` y actuá en modo solo lectura. **No ejecutes `/compact`:** la decisión es del operador.

## El principio

Toda la tabla se deriva de una sola regla:

> Compactar es seguro exactamente cuando el estado ya quedó persistido en el cuaderno de métricas. Es peligroso cuando lo único que sostiene la próxima acción está en pantalla.

Y el seguro que lo hace barato:

> Después de cualquier compactación, `/sdd:status` reconstruye el estado leyendo disco. Nunca hace falta recordar en qué parte del ciclo estabas.

## Tabla de decisión

| Transición | Compactar | Razón |
|---|:-:|---|
| Post `/sdd:refine` → `/sdd:generate` | Sí | El grilling cerró en `input.md`. El chat de clarificación es desechable |
| Post `/sdd:generate` → `/sdd:validate` | No | Validate compara los cuatro artefactos frescos contra el snapshot |
| `/sdd:validate` con gaps → ajuste de artefactos | No | Los `VNNN` accionables están en pantalla hasta que se corrigen |
| Post `/sdd:validate` con 0 gaps → `/sdd:implement` | Sí | El gate quedó escrito en el cuaderno; implement relee el contrato desde disco |
| Mid `/sdd:implement` | No | Se pierden paths parciales, nombres y decisiones intermedias del loop TDD |
| Entre tasks con `/sdd:task` | Sí | Cada invocación relee su contrato desde cero: es el punto de corte natural |
| Post `/sdd:implement` → `/sdd:checklist` o `/sdd:review` | Sí | La evidencia está en `## Implement`; review relee todo |
| `/sdd:review` `PENDIENTE` → corrección | No | Los `RNNN` están en pantalla hasta resolverse |
| Mid `/sdd:scan`, antes de guardar | No | El grilling de dimensiones no está persistido en ningún lado todavía |
| Antes de `/sdd:log` | No | La decisión a registrar vive solo en la conversación |
| Post cierre `CLOSED` | Sí | El próximo trabajo arranca con contexto limpio |

El patrón: **No** aparece siempre que hay información viva que ningún archivo guarda todavía —gaps, hallazgos, grilling a medias, una decisión sin registrar—. **Sí** aparece siempre que el paso anterior dejó su bloque escrito.

## Recomendar sobre el estado real

1. Mostrá la tabla completa.
2. Identificá en qué transición está el proyecto. **No reimplementes la detección:** aplicá la misma lógica de `/sdd:status` —resolver la feature, leer los hechos, tomar el último bloque físico de cada tipo— y decí en qué fila de la tabla cae.
3. Recomendá Sí o No con una línea justificada contra ese estado, no contra la fila genérica.
4. Si hay algo vivo sin persistir —gaps sin corregir, un review `PENDIENTE`, una decisión sin loggear—, nombralo: es la razón concreta de un No.
5. Recordá que la decisión final es del operador.

Si el estado no es determinable, pedile al usuario que lo confirme en vez de adivinar.

## Lo que este comando no hace

- No ejecuta `/compact`.
- No modifica ningún archivo.
- No propone comandos del ciclo: para eso está `/sdd:status`.
