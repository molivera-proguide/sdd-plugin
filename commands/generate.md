---
description: Genera los cuatro artefactos SDD y registra una feature a partir de input.md
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Generate

Cargá `sdd:governance` antes de empezar.

## Gate de prerequisitos

Leé `input.md`. Debe existir, tener secciones claras y reflejar una confirmación humana posterior al grilling de `/sdd:refine`.

- Si no existe: informá `Falta input.md — corré /sdd:refine primero.` y PARÁ.
- Si parece un borrador crudo, no tiene secciones o su confirmación es dudosa: preguntá antes de seguir.

## 1. Confirmar feature_id

1. Si `$ARGUMENTS` contiene un único `feature_id`, validá que use el formato `NNN-nombre-corto` y que no pertenezca a otra feature.
2. Sin argumento, calculá el siguiente número libre a partir de las carpetas directas de `specs/` y de los IDs de `specs/_registry/features.yaml`; agregá un nombre corto derivado de `input.md`.
3. Nunca reutilices una carpeta solo porque exista. Una feature existente solo puede retomarse cuando el usuario pasó su ID explícitamente, está `OPEN`, no tiene ningún bloque Validate/Implement/Review y no tiene tasks completas. Si ya hay evidencia downstream, PARÁ: hay que editar artefactos y revalidar, no regenerar.
4. Al retomar, mostrá qué snapshot/artefactos existentes se reemplazarían, pedí confirmación explícita y conservá el valor original de `created`.
5. Mostrá el valor y preguntá una sola línea: `¿El feature_id [valor] es correcto?`

No escribas archivos antes de la confirmación.

## 2. Reunir contexto

Leé, si existen:

- `existing-arch.md` para modo brownfield.
- `graph/domain.yaml` para identificar el dominio y limitar cualquier lectura de código a su lista `files`.
- `specs/_registry/features.yaml` y el sprint activo bajo `specs/_registry/sprints/`.
- Para una reanudación explícita, `metrics/[feature_id]-metrics.md`, el status y los artefactos ya presentes.

Determiná `owner`; preguntalo si no es deducible. Determiná `sprint` o usá `null`. Si el dominio no existe en el grafo, proponé uno y avisá, sin exigir que el grafo exista.

Antes de preparar una feature nueva, verificá que cada carpeta local `OPEN` tenga una entrada `OPEN` en el registro y viceversa. Si el registro falta pero ya hay carpetas de features, PARÁ: no crees un registro parcial que omita trabajo existente. Si todavía no hay ninguna feature, crealo con la primera entrada en el Paso 5.

En brownfield, tratá como input fijo el stack, `source_root` y los patrones inquebrantables de `existing-arch.md`. No scaffoldees un proyecto nuevo ni crees un `source_root` alternativo.

## 3. Preparar artefactos en memoria

Prepará, sin escribir todavía, un snapshot exacto del `input.md` confirmado y estos archivos para `specs/[feature_id]/`:

1. `constitution.md`: principios `MUST` y `PROHIBITED` del proyecto. En brownfield, complementá y nunca contradigas `existing-arch.md`.
2. `spec.md`: user stories numeradas con criterios Given/When/Then; una sección obligatoria `## Fuera de scope (v1)` que copie cada ítem `OUT OF SCOPE` de `input.md` y su razón; y `## Measurable Process Outcomes (DX)` con:
   - `DX-001`: completar con menos de `[X]` ciclos de autocorrección, usando el valor acordado en el brief.
   - `DX-002`: densidad de ambigüedad igual a 0.
3. `plan.md`: stack, `source_root`, estructura, componentes y esta sección obligatoria con valores concretos:

   ```markdown
   ## Comandos del proyecto
   - scaffold: `comando exacto` o `N/A — razón`
   - install: `comando exacto` o `N/A — razón`
   - test: `comando exacto` o `N/A — razón`
   - lint: `comando exacto` o `N/A — razón`
   - build: `comando exacto` o `N/A — razón`
   ```

   En greenfield, `scaffold` debe contener el comando exacto apropiado para el stack declarado en `input.md`. En brownfield debe ser `N/A — proyecto existente`. No asumas ecosistema ni gestor de paquetes.
4. `tasks.md`: hasta 40 tasks activas, una por tracer bullet vertical, con este formato canónico:

   ```markdown
   - [ ] T001 · US: — · Validar o crear el entorno mínimo
     - touches: `ruta/uno`, `ruta/dos`
   - [ ] T002 · US-1 · Entregar comportamiento observable de punta a punta
     - touches: `ruta/tres`, `ruta/cuatro`
   ```

   Cada task debe atravesar las capas necesarias, evitar nombres de funciones/métodos/variables y referenciar una user story o `US: —`. Declarar `touches` es obligatorio en greenfield y brownfield: rutas de archivo relativas al proyecto, normalizadas con `/` y sin globs. En brownfield, T001 valida el entorno existente; en greenfield, T001 hace el scaffold.

Límites obligatorios: `constitution.md` ≤ 60 líneas, `spec.md` ≤ 80, `plan.md` ≤ 50 y `tasks.md` ≤ 40 tasks activas. No uses placeholders. Si falta una decisión necesaria para completar un valor, preguntá en lugar de inventarla.

## 4. Chequear colisiones antes de escribir

Calculá la unión de todos los `touches` de `tasks.md` e intersectala con cada entrada `OPEN` de otro owner en el registro, sea `type: feature` o `type: fix`. Una entrada sin `type` cuenta como `feature`.

Si hay intersección, mostrala así y esperá decisión humana:

```text
⚠️ COLISIÓN: esta feature toca [archivos], también en curso en [id]
(type: [feature o fix], owner: [nombre], sprint: [sprint]).
```

No escribas ningún artefacto, status ni entrada de registro hasta que la colisión se resuelva mediante coordinar, secuenciar o dividir.

## 5. Persistir la feature

Cuando el gate de colisiones esté libre:

1. Copiá el brief confirmado, sin reinterpretarlo, a `specs/[feature_id]/input.md`. Conservá íntegra su sección `## Drafts consumidos`: es la traza que usa refine para no volver a consumir esos borradores en la feature siguiente. Si el brief no la trae, seguí sin exigirla. Este snapshot queda ligado a la feature; ejecuciones posteriores de refine pueden reemplazar el `input.md` de la raíz sin cambiar features abiertas.
2. Escribí los cuatro artefactos en `specs/[feature_id]/`.
3. Creá `specs/[feature_id]/feature.status.md` exactamente con:

   ```yaml
   status: OPEN
   feature_id: [valor]
   created: [fecha ISO 8601; conservar la original al retomar]
   last_command: sdd-generate
   ```

4. Creá o actualizá `specs/_registry/features.yaml` conservando las demás entradas y esta estructura raíz:

   ```yaml
   features:
     - id: [feature_id]
       type: feature
       status: OPEN
       domain: [dominio]
       owner: [owner]
       sprint: [sprint o null]
       created: [fecha ISO 8601]
       closed: null
       touches: [lista de rutas]
       decisions: []
   ```

   `type: feature` va explícito. Una entrada sin `type` se interpreta como `feature` por retrocompatibilidad, pero las nuevas lo declaran: `/sdd:fix` escribe `type: fix` y los consumidores necesitan distinguirlas. Si el registro no existe todavía, creá su encabezado desde `${CLAUDE_PLUGIN_ROOT}/templates/features.template.yaml`.

5. Verificá de nuevo el snapshot —incluida su sección `## Drafts consumidos` cuando el brief la traiga—, los límites, la existencia de los cuatro artefactos y que toda task use el checkbox canónico.
