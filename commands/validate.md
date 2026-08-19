---
description: Valida que los artefactos SDD cubran el brief antes de implementar
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Validate

Cargá `sdd:governance` antes de empezar.

## Resolver la feature

Usá `$ARGUMENTS` si contiene un único `feature_id` válido y su carpeta existe. Sin argumento:

1. Usá la única entrada `OPEN` de `specs/_registry/features.yaml` cuyo `type` sea `feature` o esté ausente. Ignorá las entradas `type: fix`: no tienen carpeta ni artefactos que validar.
2. Si hay varias, listá `id`, `owner` y `sprint`, preguntá cuál validar y PARÁ.
3. Si el registro no existe, aplicá el mismo criterio sobre `specs/*/feature.status.md` y avisá que falta el registro.
4. Si el registro y `feature.status.md` no coinciden, o la feature no está `OPEN`, reportá la inconsistencia y PARÁ.

## Gate de prerequisitos

Verificá que existan el snapshot `specs/[feature_id]/input.md` y los cuatro archivos `constitution.md`, `spec.md`, `plan.md` y `tasks.md` en esa misma carpeta.

- Si falta el snapshot: indicá que la feature no conserva su brief confirmado y PARÁ. No uses el `input.md` global como sustituto.
- Si falta algún artefacto: listalo, indicá `Faltan artefactos — corré /sdd:generate primero.` y PARÁ.
- Si `tasks.md` no tiene al menos una línea `- [ ] TNNN` o `- [x] TNNN`: reportá que generate produjo un archivo sin tasks canónicas y PARÁ.
- Si `plan.md` no contiene `## Comandos del proyecto` con valores concretos para `scaffold`, `install`, `test`, `lint` y `build` —cada uno un comando exacto o `N/A — razón`—: reportá el contrato faltante y PARÁ.

## Validar cobertura

Leé en orden `specs/[feature_id]/input.md`, `constitution.md`, `spec.md`, `plan.md` y `tasks.md`. Si existe `existing-arch.md`, leélo también.

Para cada requisito verificable del snapshot `input.md`, comprobá:

1. Hay al menos una user story o criterio Given/When/Then en `spec.md` que lo cubre.
2. Hay al menos una task en `tasks.md` que lo implementa.
3. Hay un principio en `constitution.md` que lo protege cuando es una restricción.
4. Ninguna task implementa algo de `## Fuera de scope (v1)`.
5. Cada task declara al menos un `touches`; su unión coincide exactamente con `touches` de la entrada del registro.
6. La unión recalculada no colisiona con ninguna otra entrada `OPEN` de otro owner del registro, sea `type: feature` o `type: fix`; una entrada sin `type` cuenta como `feature`. Si colisiona, reportá los archivos, el `id`, el `type` y el owner, y esperá una decisión humana.

Si falta el registro o sus `touches` están desactualizados, contalo como gap bloqueante y mostrale al humano la unión esperada; no actualices el registro silenciosamente.

En brownfield verificá además:

1. `plan.md` usa el `source_root` y stack de `existing-arch.md`.
2. `constitution.md` no contradice patrones inquebrantables.
3. `tasks.md` distingue archivos existentes a modificar de archivos a crear.

Cualquier contradicción con `existing-arch.md` es un gap. Si el humano decide aceptarla, debe quedar explícita en el artefacto que la introduce.

## Reportar

Mostrá:

```markdown
## Validación de artefactos

### ✅ Cubierto
- [requisitos con cobertura completa]

### ⚠️ Cobertura parcial
- [requisitos mencionados sin criterio o task suficiente]

### ❌ Sin cobertura
- [requisitos ausentes de los artefactos]

### Recomendación
[archivos y cambios necesarios]
```

Contá cada requisito parcial o sin cobertura una sola vez. Si hay alguno, indicá exactamente qué artefactos debe ajustar el humano y no los edites. Si no hay ninguno, informá `Brief cubierto al 100%. Listo para implementar.`

## Registrar el gate

Agregá al final de `metrics/[feature_id]-metrics.md` un único bloque por ejecución. Si el archivo no existe, crealo; y si la carpeta `metrics/` tampoco existe, creala junto con su `README.md` copiado desde `${CLAUDE_PLUGIN_ROOT}/templates/metrics-README.md`. Este comando es el primero del ciclo que escribe ahí, así que es el dueño de ese andamiaje. Nunca sobrescribas un README existente.

```markdown
## Validate — [timestamp ISO 8601]
- command_origin: sdd-validate
- gaps_encontrados: [entero: cantidad de ⚠️ + cantidad de ❌]
- cobertura_inicial: [porcentaje entero de requisitos cubiertos sobre el total]
- iteration_number: [cantidad de bloques Validate anteriores + 1]

### Gaps accionables
- V001 | [parcial o sin-cobertura] | [artefacto a corregir] | [descripción concreta]
```

`gaps_encontrados` debe ser un entero mayor o igual que cero y coincidir con la cantidad de líneas `VNNN`. No uses texto, emojis ni sinónimos como valor. Con cero gaps, escribí `- ninguno` bajo `### Gaps accionables`. Cuando haya varias ejecuciones, el último bloque es el resultado vigente.
