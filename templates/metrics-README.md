# Métricas SDD — guía para empezar

> Si llegás acá por primera vez: esta carpeta es el **libro de gates** del modelo,
> no un archivo de telemetría.

---

## La idea en una línea

Los comandos SDD no se acuerdan de nada entre sesiones. Cada gate que pasás queda escrito acá, y eso es lo que permite retomar una feature tres días después sin recordar en qué parte estabas.

**Borrar un archivo de esta carpeta desarma los gates de esa feature.** Validate, Implement, Review y cualquier override vigente desaparecen, y la feature vuelve a parecer recién generada. Commitealos junto con los artefactos.

---

## Dónde se guardan los datos

Un archivo por feature, y uno por fix:

```text
metrics/
├── 001-login-metrics.md
├── 002-dashboard-metrics.md
├── fix-001-timezone-metrics.md
├── sessions.jsonl          ← lo escribe el hook de sesión
└── README.md               ← este archivo
```

No tenés que crear ni editar ninguno. Los comandos los escriben solos.

---

## Qué anota cada comando

| Comando | Bloque que escribe | Para qué sirve |
|---|---|---|
| `/sdd:validate` | `## Validate` | Habilita implement si `gaps_encontrados` es 0 |
| `/sdd:implement` | `## Gate Override` (si se fuerza) | Autoriza implementar sobre un Validate con gaps |
| `/sdd:implement` | `## Implement` | Habilita review |
| `/sdd:task` | `## Task Override` (si se adelanta) | Autoriza una task fuera de orden |
| `/sdd:task` | `## Task` | Historia por task; no habilita nada |
| `/sdd:task` | `## Implement` | Igual que implement, al cerrar la última task |
| `/sdd:review` | `## Review` | Cierra la feature si es `APROBADO` |
| `/sdd:fix` | `## Fix` | Traza del fix; no habilita nada |
| `/sdd:metrics` | `### 📊 Reporte de Esfuerzo SDD` | Telemetría de esfuerzo; **no** habilita ningún gate |

---

## La regla que hay que entender

Hay **dos clases de bloque** y no se leen igual.

**Deciden gates, y solo cuenta el último:** `## Validate`, `## Gate Override`, `## Implement`, `## Review`.

Si corrés validate tres veces, hay tres bloques `## Validate` y **solo el último decide**. Los anteriores son historia: sirven para ver cuánto costó, no para habilitar nada. Por eso el modelo aguanta iteraciones sin ensuciarse.

**Son historia acumulativa y no deciden nada:** `## Task`, `## Task Override`, `## Fix`, y el `## E2E` externo si tu equipo lo genera.

---

## Cómo se ve un archivo

```markdown
## Validate — 2026-06-08T11:00:00Z
- command_origin: sdd-validate
- gaps_encontrados: 0
- cobertura_inicial: 92
- iteration_number: 2

### Gaps accionables
- ninguno

### 📊 Reporte de Esfuerzo SDD
...

## Implement — 2026-06-08T14:20:00Z
- command_origin: sdd-implement
- tasks_completadas: 5/5
- tests: PASS
- lint: PASS
- build: N/A
- gate_override: false

## Review — 2026-06-08T15:00:00Z
- command_origin: sdd-review
- resultado: APROBADO
- criterios_sin_test: 0
- criterios_sin_implementar: 0
- gaps_ui: 0
- hallazgos_e2e: 0
- checklist_pendientes: N/A
- structural_issues: 0

### Hallazgos accionables
- ninguno
```

---

## Cómo consultar

| Querés saber | Comando |
|---|---|
| En qué parte del ciclo estoy | `/sdd:status` |
| Qué costó **esta** feature | `/sdd:metrics` |
| Cómo va **el proyecto** | `/sdd:metrics-summary` |
| Si hay inconsistencias en todo el repo | `/sdd:health` |
| Cuánto contexto va a leer el próximo comando | `/sdd:context-budget` |

---

## Las alertas de `/sdd:metrics-summary`

| Alerta | Qué significa | Qué hacer |
|---|---|---|
| 🔴 Cerrada con Validate forzado | Se implementó sobre gaps, con un `## Gate Override` | Revisar si esos gaps quedaron resueltos de hecho |
| 🔴 Rework Ratio > 0.3 | Más del 30% del trabajo fue corrección | La spec no estaba clara antes de implementar |
| 🟡 Cobertura inicial < 80% | El brief llegó incompleto a generate | Dedicarle más tiempo a `/sdd:refine` |
| 🟡 Más de 2 iteraciones | Retrabajo, o alcance que creció | Cruzar con `DECISIONS.md` para distinguir |

**Rework Ratio** = (autocorrecciones + entradas de `DECISIONS.md`) ÷ tareas totales de la feature.

- `0.0` — la spec estaba bien
- `0.1`–`0.2` — normal
- `> 0.3` — algo falló antes de implementar, no durante

---

## Preguntas frecuentes

**¿Tengo que activar algo?** No. Los comandos escriben solos.

**¿Se sobrescriben los datos si corro el mismo comando dos veces?** No. Cada ejecución agrega un bloque nuevo. El historial queda completo y el último decide.

**¿Van al repo?** Sí, siempre. Son parte de la trazabilidad y del contrato de gates.

**¿Puedo ignorarlas?** Podés no leerlas. No podés borrarlas: los gates viven ahí.

**¿Qué es `sessions.jsonl`?** Lo escribe el hook de sesión del plugin en cada arranque. Es el ancla que usa `/sdd:metrics` para atribuir consumo a una feature. Si lo borrás, la estimación de tokens pierde precisión pero ningún gate se rompe.

**Este archivo crece y nadie lo poda.** Es cierto, y es el único archivo del modelo sin límite de tamaño. `/sdd:context-budget` lo mide y avisa si empezó a dominar el presupuesto de contexto.
