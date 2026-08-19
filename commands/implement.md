---
description: Implementa las tasks de una feature SDD con un loop TDD verificable
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Implement

Cargá `sdd:governance` antes de empezar.

## Resolver la feature

Usá `$ARGUMENTS` si contiene un único `feature_id` válido y su carpeta existe. Sin argumento:

1. Usá la única entrada `OPEN` de `specs/_registry/features.yaml` cuyo `type` sea `feature` o esté ausente. Ignorá las entradas `type: fix`: sus cambios van por `/sdd:fix`.
2. Si hay varias, listá `id`, `owner` y `sprint`, preguntá cuál implementar y PARÁ.
3. Si no existe el registro, reportá que no se puede verificar status ni colisiones y PARÁ. Implement no puede operar con fallback.

Para avanzar de a una task en vez de la feature completa —retomar una task bloqueada, o repartirlas entre devs— existe `/sdd:task [feature_id] [task_id]`, que aplica los mismos gates y el mismo loop TDD.

## Gates de prerequisitos

Verificá en orden, antes de tocar código:

1. La feature figura `OPEN` tanto en `feature.status.md` como en su entrada del registro. Si falta una declaración o difieren, reportá y PARÁ.
2. Existen el snapshot `input.md`, `constitution.md`, `spec.md`, `plan.md` y `tasks.md` en `specs/[feature_id]/`. Si falta alguno: indicá `Falta el brief o faltan artefactos — corré /sdd:generate primero.` y PARÁ. Nunca sustituyas el snapshot por el `input.md` global.
3. `tasks.md` contiene al menos una task canónica con formato `- [ ] TNNN` o `- [x] TNNN`.
4. `plan.md` contiene `## Comandos del proyecto` con `scaffold`, `install`, `test`, `lint` y `build` exactos o `N/A — razón`.
5. Cada task declara `touches` y su unión coincide exactamente con la entrada de la feature en el registro. Si difiere, reportá ambos conjuntos y PARÁ.
6. Existe al menos un bloque `## Validate` en `metrics/[feature_id]-metrics.md`. Leé solo el último y exigí `command_origin: sdd-validate`, `iteration_number` entero positivo, `gaps_encontrados` entero no negativo y correspondencia exacta con sus líneas `VNNN` o `- ninguno`.
   - Sin bloque: indicá `No hay evidencia de validación — corré /sdd:validate primero.` y PARÁ.
   - Cualquier campo o lista mal formado: reportá el contrato inválido y PARÁ.
   - Valor mayor que cero: buscá un `## Gate Override` posterior, con `gate: Validate`, `authorized: true` y `validate_iteration` coincidente. Si es válido, continuá sin repreguntar. Si no existe, listá el gate rechazado y PARÁ, salvo que el humano confirme explícitamente que quiere forzarlo.
7. Intersectá la unión recalculada de `touches` con los de toda otra entrada `OPEN` de otro owner, sea `type: feature` o `type: fix`; una entrada sin `type` cuenta como `feature`. Si hay colisión, reportá los archivos, el `id`, el `type` y el owner, y esperá una decisión humana antes de tocar archivos.

Si el humano confirmó un override y el gate de colisiones quedó libre, agregá antes de tocar código:

```markdown
## Gate Override — [timestamp ISO 8601]
- gate: Validate
- authorized: true
- validate_iteration: [iteration_number del último Validate]
- gaps_encontrados: [valor del último Validate]
```

Este bloque debe aparecer físicamente después del Validate que autoriza y su `validate_iteration` debe coincidir. Recordá el override para declararlo también en la evidencia final.

## Leer el contrato

Leé en orden:

1. `specs/[feature_id]/input.md`.
2. `constitution.md`.
3. `spec.md`, especialmente `## Fuera de scope (v1)`.
4. `plan.md`.
5. `tasks.md`.
6. `existing-arch.md`, si existe.

No implementes ningún ítem fuera de scope. Si una task lo contradice, reportá el conflicto y exigí corregir `spec.md`/`tasks.md` y volver a validar. Una confirmación conversacional no puede sobreescribir el contrato negativo.

En brownfield, trabajá dentro del `source_root` declarado, usá sus comandos y patrones con prioridad, y modificá un archivo con responsabilidad equivalente en vez de duplicarlo. No crees una carpeta `app/` por defecto.

Si existe `graph/domain.yaml`, limitá la lectura inicial a los archivos del dominio afectado. Para UI, usá exclusivamente los valores efectivos consolidados en el snapshot `input.md`; no releas `drafts/`, porque puede pertenecer a otra feature.

## Implementar cada task

Reanudá desde la primera task `- [ ]`; no rehagas las marcadas `[x]`. Para cada task pendiente, respetá este orden:

1. **Red:** escribí un test del comportamiento esperado y comprobá que falla por la razón correcta.
2. **Green:** implementá el mínimo código para que pase.
3. **Refactor:** revisá duplicación, nombres y abstracción prematura sin agregar comportamiento. Si requiere tocar más de tres archivos o cambiar contratos, avisá antes.
4. Corré los tests afectados otra vez.
5. Solo si pasan, cambiá esa línea de `- [ ] TNNN` a `- [x] TNNN` en `tasks.md`.

Usá únicamente los comandos exactos de `## Comandos del proyecto`; en brownfield, `existing-arch.md` tiene prioridad. Los permisos para ejecutar comandos de shell siguen el flujo normal de Claude Code: no sustituyas un comando por otro para evitar una aprobación.

Si descubrís que una task necesita tocar una ruta no declarada, PARÁ antes de tocarla. Proponé actualizar el `touches` de la task y del registro; después de confirmación humana, sincronizalos, recalculá colisiones y exigí una nueva `/sdd:validate [feature_id]` antes de reanudar implement.

Si la ejecución se interrumpe o un test no queda verde, conservá los checkboxes ya completados, dejá pendiente la task actual y no escribas evidencia de implementación completa.

## Cerrar implementación

Cuando todas las tasks estén `[x]`:

1. Ejecutá los comandos declarados de test, lint y build; respetá los `N/A — razón`.
2. Si algún comando aplicable falla, reportalo y no escribas `## Implement`.
3. Generá el reporte de `/sdd:metrics [feature_id]` con `command_origin: sdd-implement`.
4. Agregá después, en `metrics/[feature_id]-metrics.md`, este bloque:

```markdown
## Implement — [timestamp ISO 8601]
- command_origin: sdd-implement
- tasks_completadas: [m]/[m]
- tests: PASS
- lint: [PASS o N/A]
- build: [PASS o N/A]
- gate_override: [true si el humano forzó Validate; false en caso contrario]
```

Este bloque es la única evidencia que habilita `/sdd:review`. No lo escribas ante una implementación parcial, tasks vacías ni verificaciones fallidas.
