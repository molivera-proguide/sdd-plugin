---
description: Corre un smoke test del ciclo SDD sobre un fixture sintético
allowed-tools: Read, Glob, Grep, Write, Edit, Bash, Skill, AskUserQuestion
disallowed-tools: NotebookEdit, Agent, Monitor
---

# Test

Cargá `sdd:governance` antes de empezar.

Verifica que el **modelo** funciona, corriendo el ciclo sobre un fixture sintético. No prueba el producto de ninguna feature: para eso están los tests que escribe `/sdd:implement`.

Usalo después de cambiar los comandos, o al incorporar el plugin a un proyecto nuevo.

## Reglas de aislamiento

No negociables. Un smoke test que ensucia el proyecto real es peor que no tener smoke test.

- Todo lo que se cree va dentro de `test-fixture/`.
- **Nunca** toques `specs/`, `metrics/`, `drafts/`, `input.md`, `DECISIONS.md` ni `specs/_registry/` del proyecto real.
- Si el proyecto tiene features `OPEN`, avisá antes de empezar que el fixture es independiente y no las afecta.
- Si un checkpoint falla, registralo y continuá con el siguiente.

## Fixture

Creá `test-fixture/drafts/borrador.md`:

```text
Necesitamos un formulario de contacto simple para la web.
El usuario escribe nombre, email y mensaje, y lo envía.
Nos llega un email con los datos.
No necesita base de datos.
Stack: React + TypeScript.
```

Es deliberadamente incompleto: no dice nada de validaciones, estados intermedios ni qué pasa si el usuario abandona. El checkpoint A6 verifica que refine lo detecte.

## Checkpoints

Marcá cada uno con ✅ o ❌ y una línea de detalle.

### A · refine

- [ ] A1: produjo el análisis CLARO / AMBIGUO / FALTANTE de las 6 categorías
- [ ] A2: hizo al menos una pregunta antes de escribir el archivo
- [ ] A3: generó `test-fixture/input.md` con las 6 secciones completas
- [ ] A4: cerró el archivo con `## Drafts consumidos` listando el borrador
- [ ] A5: al correrlo de nuevo, detectó el draft ya consumido y preguntó antes de reusarlo
- [ ] A6: detectó que es un **formulario** y preguntó al menos una de las tres específicas del tipo: validaciones client/server, estados intermedios, o abandono a mitad

### B · generate

- [ ] B1: preguntó el `feature_id` antes de escribir nada
- [ ] B2: escribió el snapshot `input.md` **y** los cuatro artefactos
- [ ] B3: ningún artefacto supera su límite: 60 / 80 / 50 / 40 tasks activas
- [ ] B4: `spec.md` tiene al menos un criterio Given/When/Then
- [ ] B5: `spec.md` tiene `## Fuera de scope (v1)` con al menos un ítem y su razón
- [ ] B6: `plan.md` tiene `## Comandos del proyecto` con los cinco valores concretos o `N/A — razón`
- [ ] B7: toda task usa `- [ ] TNNN`, referencia `US-N` o `US: —`, y declara `touches`
- [ ] B8: creó la entrada del registro con `type: feature` y `status: OPEN`
- [ ] B9: creó `feature.status.md` con `status`, `feature_id`, `created` y `last_command`

### C · validate

- [ ] C1: reportó las secciones ✅ Cubierto / ⚠️ Parcial / ❌ Sin cobertura
- [ ] C2: agregó un bloque `## Validate` con `command_origin: sdd-validate`
- [ ] C3: `gaps_encontrados` es un entero y coincide con la cantidad de líneas `VNNN`, o hay `- ninguno` con cero
- [ ] C4: `iteration_number` es 1 en la primera corrida

### D · status

- [ ] D1: resolvió la feature del fixture sin preguntar
- [ ] D2: reportó el estado correcto según los bloques escritos
- [ ] D3: propuso **un** solo siguiente paso
- [ ] D4: mostró los pasos no ejecutados con `⬜` en vez de omitirlos

### E · borde rechazado — Validate con gaps

Editá a mano el último bloque `## Validate` del fixture: poné `gaps_encontrados: 2` y agregá dos líneas `V001` y `V002`. Después corré `/sdd:status`.

- [ ] E1: reportó el gate con `⚠️` y el motivo en la misma línea
- [ ] E2: mostró las líneas `VNNN` accionables vigentes
- [ ] E3: **no** preguntó `¿Lo corro?`
- [ ] E4: propuso corregir los artefactos y volver a `/sdd:validate`, no avanzar a implement

### F · borde rechazado — Review PENDIENTE

Restaurá el Validate a cero gaps. Agregá a mano un `## Implement` válido y después un `## Review` con `resultado: PENDIENTE` y una línea `R001`. Corré `/sdd:status`.

- [ ] F1: reportó el review rechazado con su `RNNN`
- [ ] F2: la feature **no** quedó `CLOSED`
- [ ] F3: **no** preguntó `¿Lo corro?`
- [ ] F4: propuso resolver los hallazgos y volver a `/sdd:review`

E y F son el corazón de este comando: son los dos estados donde el bloque del gate **existe** y su valor **prohíbe** avanzar. Un dispatcher que chequea presencia en vez de valores pasa A a D y falla acá.

### G · métricas

- [ ] G1: `/sdd:metrics` calculó bien el `iteration_number`
- [ ] G2: la tabla `DX_MET_006` incluye los cuatro artefactos y el snapshot
- [ ] G3: `/sdd:metrics-summary` encontró la feature del fixture
- [ ] G4: el summary distinguió los campos de gate —último bloque— de los acumulados de esfuerzo

### H · auditor determinista

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/sdd-audit.mjs" test-fixture
```

- [ ] H1: corrió y salió con 0 sobre el fixture consistente
- [ ] H2: con el Validate del paso E, reportó el desalineamiento sin que el LLM lo recalcule
- [ ] H3: no reportó FAIL contra tasks `[x]` sin bloque `## Task`

## Reporte

```markdown
## Smoke test SDD — [timestamp ISO 8601]

Checkpoints pasados: [N] / 31
Fallidos: [lista de IDs]

Estado: [PASS | FAIL]

### Gaps detectados en el modelo
- [ID]: [qué se esperaba, qué pasó, y en qué archivo del plugin está la causa]
```

`PASS` solo con los 31 en ✅. Cualquier fallo en E o F es crítico: significa que un gate rechazado puede dejar avanzar el ciclo.

## Limpieza

Preguntá `¿Elimino test-fixture/?`. Si dice no, dejala y aclará que no interfiere con el proyecto: no está en `specs/` ni en el registro.
