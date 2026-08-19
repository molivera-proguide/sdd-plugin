---
description: Detecta de forma determinista el estado del ciclo SDD y propone un único siguiente paso
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
---

# Dispatcher SDD

Cargá `sdd:governance` y actuá como una máquina de estados de solo lectura. No crees, edites ni corrijas archivos. No ejecutes el siguiente comando en este mismo turno: la respuesta afirmativa del usuario lo autoriza para el turno siguiente.

## 1. Resolver la feature

1. Inspeccioná `specs/_registry/features.yaml`, si existe.
2. Si existe el registro, validalo antes de elegir:
   - Cada entrada `OPEN` de `type: feature` —o sin `type`, que cuenta como feature— debe tener carpeta, `feature.status.md` y el mismo status.
   - Cada entrada `type: fix` está exenta de carpeta y de `feature.status.md`: los fixes no generan artefactos.
   - Cada carpeta local cuyo status sea `OPEN` debe tener una entrada en el registro.
   - Un `type` presente con un valor que no sea `feature` ni `fix` es una inconsistencia.
   - Ante cualquier falta o diferencia, reportá la inconsistencia y pará; no uses fallback.
3. Después de validar, considerá abierta solo una entrada cuyo campo sea exactamente `status: OPEN` **y** cuyo `type` sea `feature` o esté ausente. Los `type: fix` nunca son la feature activa: se resuelven en `/sdd:fix` y no tienen ciclo de gates.
   - Una entrada: usala sin preguntar.
   - Varias: listá `id`, `owner` y `sprint`; preguntá cuál revisar y terminá el turno.
   - Si además hay entradas `type: fix` en `OPEN` o `BLOCKED`, reportalas en una línea aparte con su `id` y owner. Un fix abierto y olvidado no puede quedar invisible, pero no cambia el estado del ciclo.
4. Solo si el registro no existe, resolvé por las carpetas directas de `specs/`, excepto `_registry`, y sus `feature.status.md`; agregá una advertencia de registro ausente.
   - Una carpeta `OPEN`: usala.
   - Varias: listalas, preguntá cuál revisar y terminá el turno.
5. Si todas las features están `CLOSED`, elegí la más reciente por su campo `closed` ISO 8601. Si falta o es inválido, reportá la inconsistencia en vez de inferir el orden. Compará luego el `input.md` global con su snapshot:
   - Si no existe o es idéntico, mostrala como cerrada y ofrecé iniciar una nueva.
   - Si existe y su contenido difiere, tratá el global como un brief nuevo todavía sin registrar.

Si no hay feature resoluble:

- `input.md` presente significa brief listo.
- `drafts/` con al menos un archivo significa borradores sin pulir.
- Sin ninguno de los dos, es estado cero.

## 2. Relevar hechos

Leé únicamente estos archivos: el `input.md` global cuando aún no hay feature, el snapshot `specs/[feature_id]/input.md` cuando sí la hay, los cuatro artefactos, `feature.status.md`, `specs/_registry/features.yaml`, `metrics/[feature_id]-metrics.md` y `specs/[feature_id]/checklist.md` si existe.

En métricas, un bloque empieza en un heading de nivel 2 y termina antes del siguiente heading de nivel 2. Hay dos clases de bloque y no se leen igual:

- **Deciden gates, y solo su último bloque físico cuenta:** `## Validate —`, `## Gate Override —`, `## Implement —`, `## Review —`. Un bloque anterior del mismo tipo es histórico.
- **Son historia acumulativa y no deciden nada:** `## Task —`, `## Task Override —`, `## Fix —` y el `## E2E —` externo opcional. Se leen todos, para mostrar progreso y trazabilidad.

- **F1 · Brief:** sin feature, existe `input.md` en la raíz; con feature, existe su snapshot `specs/[feature_id]/input.md`.
- **F2 · Artefactos:** existen los cuatro archivos `constitution.md`, `spec.md`, `plan.md` y `tasks.md` dentro de `specs/[feature_id]/`.
- **F3 · Validate:** tomá el último bloque `## Validate`, su campo `gaps_encontrados` y `### Gaps accionables`. Aceptá solo un entero mayor o igual que cero y exigí que coincida con las líneas `VNNN` (o `- ninguno` cuando sea cero).
- **F4 · Tasks:** contá únicamente líneas con el formato `- [ ] TNNN` o `- [x] TNNN`; aceptá también `X` mayúscula. Mostrá los IDs pendientes.
- **F5 · Implement:** tomá el último bloque `## Implement` posterior al Validate/F3O habilitante y exigí `command_origin: sdd-implement` o `command_origin: sdd-task`, `tasks_completadas: N/N` con N igual al total de tasks canónicas, `tests: PASS`, `lint`/`build` en `PASS` o `N/A`, y `gate_override: true|false`. Los dos orígenes valen igual: `/sdd:task` escribe este bloque al completar la última task pendiente. Cualquier otro valor de `command_origin` invalida el bloque. Un Implement anterior al gate vigente es histórico. Un reporte `### 📊 Reporte de Esfuerzo SDD` es telemetría y no habilita este gate.
- **F3O · Override:** si hay un bloque `## Gate Override` físicamente posterior al último Validate, aceptalo solo con `gate: Validate`, `authorized: true` y `validate_iteration` igual al de ese Validate.
- **F6 · Review:** tomá el último bloque `## Review` posterior al F5 vigente. `PENDIENTE` exige al menos un `RNNN`; `APROBADO` exige `- ninguno` y `criterios_sin_test`, `criterios_sin_implementar`, `gaps_ui`, `hallazgos_e2e` y `structural_issues` todos en cero, más `checklist_pendientes` en cero o `N/A`. Cualquier otra combinación es inválida. `checklist_pendientes` es el único campo que admite `N/A`, y solo cuando no existe `specs/[feature_id]/checklist.md`; un bloque de una feature anterior al checklist puede no traer el campo, y en ese caso se lee como `N/A`. Un Review anterior al último F5 es histórico y equivale a no haber revisado esa implementación.
- **F7 · Status:** compará el `status` de `feature.status.md` con el de la entrada del registro cuando ambos existan.
- **F8 · Checklist:** si existe `specs/[feature_id]/checklist.md`, contá las líneas `- [ ] CHKNNN` y `- [x] CHKNNN`. Es evidencia informativa, no un gate: no bloquea ninguna transición por sí sola, solo se muestra y se usa para sugerir el paso.

Reportá y pará ante cualquiera de estas inconsistencias:

- Hay uno, dos o tres artefactos, pero no los cuatro.
- Hay una feature generada sin su snapshot `specs/[feature_id]/input.md`.
- `tasks.md` existe y no contiene ninguna task con el formato canónico.
- Un campo decisorio está ausente, duplicado o mal formado dentro del último bloque físico de su tipo. Los bloques históricos no deciden el estado.
- Hay `## Implement` con tasks pendientes.
- El último `## Implement` está mal formado o no demuestra `m/m` y verificaciones exitosas.
- Hay progreso de tasks sin un último Validate con cero gaps ni F3O válido.
- Review dice `APROBADO` pero la feature no está `CLOSED`.
- La feature está `CLOSED` sin un último Review `APROBADO`.
- Una entrada del registro declara un `type` distinto de `feature` o `fix`.
- Un bloque `## Task` o `## Task Override` referencia un `TNNN` que no existe en `tasks.md`. Significa que la task se renombró o se eliminó después de haber quedado registrada.
- Un bloque `## Task` declara `fuera_de_orden: true` sin un `## Task Override` físicamente anterior para ese mismo `TNNN`. El override es la única evidencia válida del salto de orden.

No son inconsistencias, aunque lo parezcan:

- Una task `[x]` sin bloque `## Task`. `/sdd:implement` marca tasks y no escribe bloques `## Task`: solo los escribe `/sdd:task`. Exigirlos rompería toda feature implementada de corrido.
- Un `## Task Override` sin un `## Task` posterior para esa task. Es el estado legítimo de una ejecución interrumpida: el override se escribe antes de tocar código y la task quedó pendiente.

## 3. Determinar estado

Evaluá de abajo hacia arriba y elegí el estado más avanzado que cumpla:

1. Último Review `APROBADO` y F7 `CLOSED` → **Feature cerrada** → `/sdd:refine` para una nueva feature.
2. Último Review `PENDIENTE` → **Review rechazó** → resolver sus gaps y después volver a `/sdd:review [feature_id]`.
3. Último Validate con `gaps_encontrados > 0` y sin F3O válido → **Validate encontró gaps** → ajustar los artefactos indicados y después volver a `/sdd:validate [feature_id]`.
4. F5 presente, todas las tasks completas y sin Review → **Implementado, sin review** → `/sdd:review [feature_id]`. Si no existe `checklist.md`, ofrecé antes `/sdd:checklist [feature_id]`, aclarando que es opcional; si existe con ítems sin marcar, indicá que los complete a mano primero, porque van a bloquear el `APROBADO`.
5. Último Validate con cero gaps o F3O válido, más al menos una task completa y una pendiente → **Implementación a medias** → `/sdd:implement [feature_id]` para terminar de corrido, o `/sdd:task [feature_id] [TNNN]` para avanzar de a una.
6. Último Validate con `gaps_encontrados = 0` o F3O válido → **Validado** → `/sdd:implement [feature_id]`, o `/sdd:task [feature_id] T001` si quiere ir task por task.
7. F2 presente y sin Validate → **Artefactos generados, sin validar** → `/sdd:validate [feature_id]`.
8. F1 presente y sin F2 → **Brief listo** → `/sdd:generate [feature_id]` si ya hay una feature resuelta; en caso contrario, `/sdd:generate`.
9. `drafts/` con contenido y sin F1 → **Borradores sin pulir** → `/sdd:refine`.
10. Nada de lo anterior → **Estado cero** → crear `drafts/` y agregar notas, wireframes y restricciones. Si el repositorio ya tiene código de producción y no existe `existing-arch.md`, mencioná que en brownfield el primer paso es `/sdd:scan`.

Un gate fallido prevalece sobre cualquier evidencia posterior contradictoria, excepto cuando el override humano quedó registrado después de ese gate. Para Validate, Review e Implement evaluá solo el último bloque físico de cada tipo: un bloque histórico mal formado no invalida uno vigente correcto.

## 4. Mostrar una sola pantalla

Usá este formato, adaptándolo al estado real:

```text
Feature: 003-panel-alertas (OPEN · owner: mario · sprint: 2026-Q3)

  ✅ scan        existing-arch.md · commit a1b2c3d
  ✅ refine      input.md
  ✅ generate    4 artefactos + registro
  ✅ validate    0 gaps
  🔄 implement   2 de 5 tasks
  ⬜ checklist
  ⬜ review

⚠️ 1 fix abierto: fix-002-timezone (owner: ana)

Siguiente: seguir /sdd:implement 003-panel-alertas — quedan T003, T004, T005.
O avanzar de a una con /sdd:task 003-panel-alertas T003.

¿Lo corro?
```

Mostrá la línea `scan` solo cuando exista `existing-arch.md`: en greenfield no corresponde. Mostrá `checklist` siempre, con `⬜` cuando el archivo no exista, porque es opcional pero conviene que se vea. La línea de fixes abiertos aparece solo si hay alguno.

Usá `⬜` para pasos no ejecutados y `⚠️` para gates rechazados, con el motivo en la misma línea. Ante Validate con gaps o Review `PENDIENTE`, mostrale al usuario las líneas accionables vigentes (máximo cinco y el conteo restante) para que pueda retomar días después. Mostrá una sola pregunta final. No preguntes `¿Lo corro?` ante estado cero, inconsistencia, Validate con gaps o Review `PENDIENTE`: primero indicá la corrección humana necesaria. Preguntalo solo cuando el siguiente comando pueda ejecutarse inmediatamente.
