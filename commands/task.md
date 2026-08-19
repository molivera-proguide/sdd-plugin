---
description: Implementa una task puntual de una feature SDD con el mismo loop TDD
argument-hint: "[feature_id] [task_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Task

Cargá `sdd:governance` antes de empezar.

`/sdd:implement` es el camino por defecto para implementar una feature completa. Este comando existe para iteración incremental: avanzar de a una task, retomar una bloqueada, o repartir las tasks de una feature entre varios devs.

Ambos argumentos son obligatorios. Si falta alguno, pedilo y PARÁ. `task_id` acepta `T003` o `3`; normalizalo a `T00N`.

**Fuera de alcance:** rangos de tasks, varias tasks en una invocación.

## Gates de prerequisitos

Verificá en orden, antes de tocar código. Los primeros siete son idénticos a `/sdd:implement` y no se relajan.

1. La feature figura `OPEN` tanto en `feature.status.md` como en su entrada del registro, y la entrada no es `type: fix`. Si falta una declaración o difieren, reportá y PARÁ.
2. Existen el snapshot `input.md`, `constitution.md`, `spec.md`, `plan.md` y `tasks.md` en `specs/[feature_id]/`. Si falta alguno: indicá `Falta el brief o faltan artefactos — corré /sdd:generate primero.` y PARÁ. Nunca sustituyas el snapshot por el `input.md` global.
3. `tasks.md` contiene al menos una task canónica con formato `- [ ] TNNN` o `- [x] TNNN`.
4. `plan.md` contiene `## Comandos del proyecto` con `scaffold`, `install`, `test`, `lint` y `build` exactos o `N/A — razón`.
5. Cada task declara `touches` y su unión coincide exactamente con la entrada de la feature en el registro. Si difiere, reportá ambos conjuntos y PARÁ.
6. Existe al menos un bloque `## Validate` en `metrics/[feature_id]-metrics.md`. Leé solo el último y exigí `command_origin: sdd-validate`, `iteration_number` entero positivo, `gaps_encontrados` entero no negativo y correspondencia exacta con sus líneas `VNNN` o `- ninguno`.
   - Sin bloque: indicá `No hay evidencia de validación — corré /sdd:validate primero.` y PARÁ.
   - Cualquier campo o lista mal formado: reportá el contrato inválido y PARÁ.
   - Valor mayor que cero: buscá un `## Gate Override` posterior, con `gate: Validate`, `authorized: true` y `validate_iteration` coincidente. Si es válido, continuá sin repreguntar. Si no existe, listá el gate rechazado y PARÁ, salvo que el humano confirme explícitamente que quiere forzarlo.

   Con esa confirmación, escribí este bloque **antes** de tocar código, físicamente después del Validate que autoriza:

   ```markdown
   ## Gate Override — [timestamp ISO 8601]
   - gate: Validate
   - authorized: true
   - validate_iteration: [iteration_number del último Validate]
   - gaps_encontrados: [valor del último Validate]
   ```

   Es el mismo bloque que escribe `/sdd:implement`, sin campo de origen: el override es sobre el gate, no sobre quién lo forzó. Recordá el override para declararlo en `gate_override: true` si esta invocación termina cerrando la feature.
7. Intersectá la unión recalculada de `touches` con los de toda otra entrada `OPEN` de otro owner, sea feature o fix. Si hay colisión, reportala y esperá una decisión humana antes de tocar archivos.

Y dos propios de este comando:

8. La task `[task_id]` existe en `tasks.md` con formato canónico. Si no existe, listá las tasks disponibles con su estado y PARÁ.
9. La task no está ya marcada `[x]`. Si lo está, indicá `[task_id] ya está completada.` y PARÁ.

## Gate de dependencias

Verificá que todas las tasks anteriores a `[task_id]` estén marcadas `[x]`.

Si alguna anterior está pendiente:

```text
⚠️ DEPENDENCIAS PENDIENTES: [lista] no están completadas.
Las tasks son tracer bullets verticales: implementar [task_id] fuera de orden
puede asumir código que todavía no existe.

¿Confirmás que querés adelantarla?
```

- Sin confirmación explícita, PARÁ.
- Con confirmación, escribí este bloque en `metrics/[feature_id]-metrics.md` **antes** de tocar código:

  ```markdown
  ## Task Override — [timestamp ISO 8601]
  - command_origin: sdd-task
  - authorized: true
  - task: [TNNN]
  - tasks_pendientes_anteriores: [lista]
  ```

Este bloque es la evidencia del salto. La confirmación conversacional no alcanza: `/sdd:review` tiene que poder ver por qué el orden se rompió.

## Leer el contrato

Leé en orden, completo. El contexto de principios es obligatorio aunque implementes una sola task:

1. `specs/[feature_id]/input.md`.
2. `constitution.md`.
3. `spec.md`, especialmente `## Fuera de scope (v1)`.
4. `plan.md`.
5. `tasks.md` — la task objetivo y su user story asociada.
6. `existing-arch.md`, si existe.

No implementes ningún ítem fuera de scope. Si la task lo contradice, reportá el conflicto y exigí corregir `spec.md`/`tasks.md` y volver a validar. Una confirmación conversacional no puede sobreescribir el contrato negativo.

En brownfield, trabajá dentro del `source_root` declarado, usá sus comandos y patrones con prioridad, y modificá un archivo con responsabilidad equivalente en vez de duplicarlo.

Si existe `graph/domain.yaml`, limitá la lectura inicial a los archivos del dominio afectado. Para UI, usá exclusivamente los valores efectivos consolidados en el snapshot `input.md`; no releas `drafts/`, porque puede pertenecer a otra feature.

## Loop TDD

1. **Red:** escribí un test del comportamiento esperado y comprobá que falla por la razón correcta.
2. **Green:** implementá el mínimo código para que pase.
3. **Refactor:** revisá duplicación contra las tasks ya implementadas, nombres que no reflejan el comportamiento, y abstracción prematura que la spec no pide. Corregí sin agregar comportamiento. Si requiere tocar más de tres archivos o cambiar contratos, avisá antes.
4. **Regresión:** corré **todos** los tests del proyecto con el comando declarado, no solo los de esta task. Si rompe un test de una task o feature anterior, arreglalo antes de seguir.
5. Solo si todo pasa, cambiá esa línea de `- [ ] TNNN` a `- [x] TNNN` en `tasks.md`.

Usá únicamente los comandos exactos de `## Comandos del proyecto`; en brownfield, `existing-arch.md` tiene prioridad. No sustituyas un comando por otro para evitar una aprobación de permisos.

Si descubrís que la task necesita tocar una ruta no declarada, PARÁ antes de tocarla. Proponé actualizar el `touches` de la task y del registro; después de confirmación humana, sincronizalos, recalculá colisiones y exigí una nueva `/sdd:validate [feature_id]` antes de reanudar.

Si la ejecución se interrumpe o un test no queda verde, dejá la task pendiente y no escribas evidencia.

## Registrar la task

Con la task marcada `[x]`, agregá a `metrics/[feature_id]-metrics.md`:

```markdown
## Task — [timestamp ISO 8601]
- command_origin: sdd-task
- task: [TNNN]
- us_ref: [US-N o —]
- tests: PASS
- archivos_tocados: [subconjunto de los touches declarados]
- fuera_de_orden: [true|false]
```

Los bloques `## Task` son **acumulativos**: hay uno por task y todos valen como historia. No deciden ningún gate — a diferencia de `## Validate`, `## Gate Override`, `## Implement` y `## Review`, donde solo el último bloque físico de cada tipo decide.

## Cerrar la feature

Solo si después de marcar esta task **todas** las tasks canónicas de `tasks.md` quedaron `[x]`:

1. Ejecutá los comandos declarados de test, lint y build; respetá los `N/A — razón`.
2. Si algún comando aplicable falla, reportalo y no escribas `## Implement`.
3. Generá el reporte de `/sdd:metrics [feature_id]` con `command_origin: sdd-task`.
4. Agregá después este bloque:

   ```markdown
   ## Implement — [timestamp ISO 8601]
   - command_origin: sdd-task
   - tasks_completadas: [m]/[m]
   - tests: PASS
   - lint: [PASS o N/A]
   - build: [PASS o N/A]
   - gate_override: [true si el humano forzó Validate; false en caso contrario]
   ```

Es el mismo bloque que escribe `/sdd:implement`, con el origen real. `/sdd:status` y `/sdd:review` aceptan `command_origin: sdd-implement` o `sdd-task` indistintamente; el resto de los campos se exige igual.

No cambies el `status` de la feature: eso lo hace `/sdd:review` al aprobar el gate final.

Si quedan tasks pendientes, no escribas `## Implement`. Informá cuántas faltan y cuáles, y ofrecé seguir con `/sdd:task [feature_id] [siguiente]` o pasar a `/sdd:implement [feature_id]` para terminar de corrido.
