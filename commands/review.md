---
description: Ejecuta el gate final de una feature SDD y la cierra solo si queda aprobada
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Review

Cargá `sdd:governance` antes de empezar.

## Resolver la feature

Usá `$ARGUMENTS` si contiene un único `feature_id` válido y su carpeta existe. Sin argumento:

1. Usá la única entrada `OPEN` de `specs/_registry/features.yaml` cuyo `type` sea `feature` o esté ausente. Ignorá las entradas `type: fix`: se cierran en `/sdd:fix`, no pasan por este gate.
2. Si hay varias, listá `id`, `owner` y `sprint`, preguntá cuál revisar y PARÁ.
3. Si el registro no existe, reportá que review no puede cerrar la feature y PARÁ.
4. Exigí que `feature.status.md` y la entrada del registro existan, estén `OPEN` y coincidan. Si no, reportá la inconsistencia y PARÁ.

## Gates de prerequisitos

Antes de revisar código:

1. Exigí `specs/[feature_id]/input.md`, `constitution.md`, `spec.md`, `plan.md` y `tasks.md`. Si falta algo, listalo y PARÁ. No uses el `input.md` global como reemplazo.
2. Exigí `## Comandos del proyecto` con `scaffold`, `install`, `test`, `lint` y `build` exactos o `N/A — razón`.
3. Exigí que todas las tasks canónicas estén `[x]` y que haya al menos una.
4. Recalculá la unión de `touches` de las tasks y exigí que coincida con la entrada del registro.
5. Validá el último `## Validate` y el eventual `## Gate Override`: origin/iteración/lista de gaps deben ser válidos; un override debe ser posterior y referenciar esa iteración.
   - Si hay bloques `## Task` con `fuera_de_orden: true`, exigí para cada uno un `## Task Override` físicamente anterior que referencie el mismo `TNNN`. Una task adelantada sin ese bloque es un salto de gate sin autorizar: reportalo y PARÁ. Con el override presente, el salto es legítimo; mencionalo en el reporte para que quede a la vista de quien lea el cierre.
   - Una task `[x]` sin bloque `## Task` no es un hallazgo: `/sdd:implement` no escribe esos bloques.
6. Exigí que el último bloque `## Implement` sea físicamente posterior al Validate/F3O habilitante y tenga `command_origin: sdd-implement` o `command_origin: sdd-task`, `tasks_completadas: N/N` coincidente con `tasks.md`, `tests: PASS`, `lint`/`build` en `PASS` o `N/A`, y `gate_override: true|false`. Los dos orígenes valen igual: `/sdd:task` escribe este bloque cuando completa la última task pendiente. Cualquier otro valor de `command_origin` es inválido. Si `gate_override: true`, debe existir F3O vigente; si es `false`, el Validate debe tener cero gaps. Si falta o está mal formado: indicá `No hay evidencia válida de implementación — corré /sdd:implement primero.` y PARÁ.
7. Determiná `source_root` desde `plan.md`; si existe `existing-arch.md`, su valor tiene prioridad. Si el directorio o el código esperado no existe, reportá la inconsistencia y PARÁ. Nunca asumas `app/`.

## Leer evidencia

Leé en orden el snapshot `input.md`, `constitution.md`, `spec.md`, `plan.md`, `tasks.md`, el archivo de métricas y cada ruta declarada en los `touches` canónicos de la feature. Leé también `existing-arch.md` cuando exista. El grafo puede acotar exploración adicional, pero nunca excluir un `touches` actual.

Ejecutá únicamente los comandos de test, lint y build declarados. Los comandos dinámicos de shell deben seguir el flujo normal de permisos de Claude Code.

### 1. Criterios de aceptación

Para cada Given/When/Then de `spec.md`, verificá:

1. Existe un test que lo cubre explícitamente.
2. El test pasa.
3. El comportamiento está implementado.

### 2. Evidencia E2E opcional

Si existe un bloque `## E2E` en métricas —puede provenir de `/sdd-e2e`, que no forma parte de este plugin— incorporalo así:

- Un caso `passed` cubre funcionalmente los `requisitos_cubiertos`.
- Un caso `failed` es bloqueante y cuenta como hallazgo real.
- Un caso `needs_calibration` no es bug ni cobertura; queda pendiente de calibración.

### 2b. Checklist manual opcional

Si existe `specs/[feature_id]/checklist.md` —lo genera `/sdd:checklist`—, leélo e incorporalo:

- Contá los ítems `- [ ] CHKNNN` sin marcar: son verificaciones humanas pendientes.
- Un ítem marcado `- [x]` cuenta como verificado por el humano; no lo revalides por tu cuenta ni lo desmarques.
- **No marques ningún ítem vos**, ni siquiera cuando puedas comprobar el comportamiento leyendo el código. Ese archivo es evidencia de juicio humano; si el agente lo completa, deja de medir lo que existe para medir.

Si el archivo no existe, la feature no tiene capa manual y el campo correspondiente del bloque final va en `N/A`. No lo trates como gap: generar el checklist es opcional.

### 3. UI y flujo

Para cada requisito visual o de flujo del snapshot `input.md`, verificá que tenga criterio en `spec.md` y código en `source_root`. Compará los valores efectivos consolidados por refine —variables CSS resueltas, herencia, especificidad, font, spacing y estados interactivos— sin releer `drafts/`, porque puede pertenecer a otra feature.

### 4. Calidad estructural

Sobre cada archivo tocado, buscá:

1. Lógica duplicada.
2. Nombres que contradicen el comportamiento.
3. Abstracción prematura para casos ausentes de `spec.md`.
4. Comportamiento listado en `## Fuera de scope (v1)`.

No agregues ni corrijas tests o código durante review. El dev decide cómo resolver o aceptar explícitamente cada hallazgo.

## Emitir resultado

Mostrá:

```markdown
## Review de implementación

### ✅ Criterios cubiertos con test
- [criterio y test]

### ⚠️ Implementado pero sin test
- [criterios]

### ❌ Sin implementar
- [criterios]

### 🧪 Hallazgos E2E
- [failed bloqueantes]
- [needs_calibration no bloqueantes]

### 📋 Checklist manual
- [ítems CHKNNN sin marcar, o "sin checklist" o "completo"]

### 🎨 Gaps de UI
- [requisitos no cubiertos]

### 🏗️ Calidad estructural
- [hallazgos o "Sin observaciones"]

### Resultado
[APROBADO o PENDIENTE — resumen]
```

El resultado solo puede ser `APROBADO` cuando test/lint/build aplicables pasan y hay cero criterios sin test, criterios sin implementar, gaps de UI, casos E2E `failed`, implementaciones fuera de scope y hallazgos estructurales sin resolver o aceptar explícitamente.

Además, si existe `specs/[feature_id]/checklist.md`, exigí cero ítems `CHK` sin marcar. Si no existe, esta condición no aplica: un checklist ausente nunca bloquea.

En cualquier otro caso el resultado debe ser `PENDIENTE` y no se modifica el status.

## Registrar review

Si el resultado será `APROBADO`, hacé un preflight inmediatamente antes de escribir: volvé a comprobar que `feature.status.md` y la entrada del registro existen, siguen `OPEN`, corresponden al mismo ID y conservan `created`. Si algo cambió durante review, reportalo y no agregues un bloque aprobado.

Agregá al final de `metrics/[feature_id]-metrics.md`:

```markdown
## Review — [timestamp ISO 8601]
- command_origin: sdd-review
- resultado: [APROBADO o PENDIENTE]
- criterios_sin_test: [entero]
- criterios_sin_implementar: [entero]
- gaps_ui: [entero]
- hallazgos_e2e: [entero de casos failed]
- checklist_pendientes: [entero, o N/A si no existe checklist.md]
- structural_issues: [entero]

### Hallazgos accionables
- R001 | [tipo] | [criterio, artefacto o archivo] | [descripción concreta]
```

El valor de `resultado` debe ser exactamente `APROBADO` o `PENDIENTE`. Si es `PENDIENTE`, persistí cada bloqueo como una línea `RNNN`; si es `APROBADO`, escribí `- ninguno`. El dispatcher lee solo el último bloque `## Review`; nunca uses expresiones como `NO APROBADO`.

`checklist_pendientes` es el único campo que admite `N/A`, y solo cuando `specs/[feature_id]/checklist.md` no existe. Los demás contadores son enteros siempre.

## Cerrar la feature

Inmediatamente después de registrar un resultado `APROBADO`:

1. Reutilizá el `created` verificado en el preflight; no reconstruyas archivos ausentes.
2. Conservá `created` y actualizá el archivo a:

   ```yaml
   status: CLOSED
   feature_id: [valor]
   created: [fecha original]
   closed: [fecha ISO 8601]
   last_command: sdd-review
   ```

3. En `specs/_registry/features.yaml`, actualizá la misma entrada a `status: CLOSED` y agregá `closed`. Si existe `DECISIONS.md`, verificá que `decisions` liste los IDs `DNNN` de toda entrada cuyo `alcance` sea esta feature; agregá los que falten sin quitar ninguno. `/sdd:log` los sincroniza al escribir, así que acá solo se completa lo que haya quedado suelto.
4. Si la feature tocó rutas ausentes de `graph/domain.yaml`, avisá que el grafo quedó desactualizado.
