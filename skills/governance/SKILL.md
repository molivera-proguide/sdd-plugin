---
name: governance
description: Reglas obligatorias de gobernanza para ejecutar, continuar o revisar cualquier flujo /sdd:* y para trabajar con artefactos SDD, gates, tasks o features registradas.
user-invocable: false
allowed-tools: Read, Glob, Grep
---

# Gobernanza SDD

Aplicar estas reglas antes de actuar y mantenerlas durante todo el comando que cargó la skill.

## Respetar los gates

- Verificar el resultado del paso anterior, no solo la presencia de su archivo o bloque.
- Tratar los gates como no negociables. Permitir un salto solo cuando el consumidor define un override durable. En v1, el único override permitido es Validate → Implement mediante un F3O confirmado; Review y cierre no admiten override.
- Leer siempre el último bloque `## Validate` o `## Review` cuando haya varias iteraciones.

## Evitar colisiones

Antes de tocar archivos, intersectar los `touches` de la feature actual con los de todas las demás features `OPEN` de otro owner en `specs/_registry/features.yaml`.

Si hay intersección, reportar los archivos, la feature, el owner y el sprint afectados; esperar una decisión humana entre coordinar, secuenciar o dividir. Nunca pisar trabajo ajeno en silencio.

Normalizar cada `touches` como ruta de archivo relativa al proyecto con `/`, sin globs. Si durante implement aparece una ruta no declarada, detenerse y actualizar task/registro con confirmación antes de recalcular colisiones y tocarla.

Durante `refine` todavía no existen feature ni `touches`: permitir escribir el `input.md` de trabajo. Aplicar el gate en `generate`, después de derivar todos los `touches` en memoria y antes de persistir la feature.

## Usar el contexto declarado

- Ejecutar únicamente los comandos exactos de `## Comandos del proyecto` en `plan.md`.
- No asumir stack, ecosistema ni gestor de paquetes.
- En brownfield, dar prioridad a `existing-arch.md`, incluido su `source_root`, stack y patrones inquebrantables.
- Si existe `graph/domain.yaml`, usarlo para limitar la exploración inicial. Leer siempre las rutas canónicas declaradas en `tasks.md`/`touches` y los tests o configuración necesarios; un grafo desactualizado nunca puede ocultarlas. Si no existe, continuar sin exigirlo.

## Mantener artefactos pequeños

- `constitution.md`: máximo 60 líneas.
- `spec.md`: máximo 80 líneas.
- `plan.md`: máximo 50 líneas.
- `tasks.md`: máximo 40 tareas activas.

## Implementar sin ampliar el contrato

- Aplicar TDD por tarea: Red, Green y Refactor.
- En Refactor, revisar duplicación, nombres y abstracción prematura sin agregar comportamiento.
- No inventar arquitectura que no figure en `plan.md`.
- No implementar nada listado en `## Fuera de scope (v1)` de `spec.md`, aunque aparezca en drafts, comentarios o conversación.

Ante cualquier conflicto entre una sugerencia y estas reglas, aplicar estas reglas y el modelo SDD.
