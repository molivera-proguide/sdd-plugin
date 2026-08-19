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
- Tratar los gates como no negociables. Permitir un salto solo cuando el consumidor define un override durable y persistido. Los únicos permitidos son Validate → Implement mediante un `## Gate Override` confirmado, y el orden de tasks mediante un `## Task Override`. Review y cierre no admiten override de ninguna forma.
- Leer siempre el último bloque físico de `## Validate`, `## Gate Override`, `## Implement` y `## Review`: son los cuatro que deciden. Los bloques `## Task`, `## Task Override`, `## Fix` y `## E2E` son historia acumulativa y no habilitan transiciones.
- La evidencia de implementación admite `command_origin: sdd-implement` o `sdd-task`, con el resto del contrato idéntico.
- Un override es un bloque escrito, nunca una confirmación conversacional. Nada que solo exista en el chat puede habilitar un paso.

## Evitar colisiones

Antes de tocar archivos, intersectar los `touches` de la entrada actual con los de **toda otra entrada `OPEN` de otro owner** en `specs/_registry/features.yaml`, sea `type: feature` o `type: fix`. Una entrada sin `type` cuenta como `feature`.

Los fixes entran en el cálculo: un hotfix en curso sobre el mismo archivo que una feature abierta es exactamente la colisión que hay que detectar.

Si hay intersección, reportar los archivos, el `id`, el `type`, el owner y el sprint afectados; esperar una decisión humana entre coordinar, secuenciar o dividir. Nunca pisar trabajo ajeno en silencio.

Normalizar cada `touches` como ruta de archivo relativa al proyecto con `/`, sin globs. Si durante implement aparece una ruta no declarada, detenerse y actualizar task/registro con confirmación antes de recalcular colisiones y tocarla.

Durante `refine` todavía no existen feature ni `touches`: permitir escribir el `input.md` de trabajo. Aplicar el gate en `generate`, después de derivar todos los `touches` en memoria y antes de persistir la feature. En `fix`, aplicarlo después de determinar los archivos y antes de registrar la entrada.

## Usar el contexto declarado

- Ejecutar únicamente los comandos exactos de `## Comandos del proyecto` en `plan.md`.
- No asumir stack, ecosistema ni gestor de paquetes.
- En brownfield, dar prioridad a `existing-arch.md`, incluido su `source_root`, stack y patrones inquebrantables. Lo genera `/sdd:scan`, con un límite de 120 líneas; el grafo, 80 por dominio. Nunca regenerarlo en silencio: cinco comandos lo tratan como contrato fijo.
- Si existe `graph/domain.yaml`, usarlo para limitar la exploración inicial. Leer siempre las rutas canónicas declaradas en `tasks.md`/`touches` y los tests o configuración necesarios; un grafo desactualizado nunca puede ocultarlas. Si no existe, continuar sin exigirlo.

## Mantener artefactos pequeños

- `constitution.md`: máximo 60 líneas.
- `spec.md`: máximo 80 líneas.
- `plan.md`: máximo 50 líneas.
- `tasks.md`: máximo 40 tareas activas.
- `existing-arch.md`: máximo 120 líneas.
- `graph/domain.yaml`: máximo 80 líneas por dominio.

## Registrar los desvíos, no negociarlos

- Todo desvío o ampliación respecto del brief confirmado se registra con `/sdd:log` en `DECISIONS.md`, con su ID `DNNN` y el ID sincronizado en el campo `decisions` de la entrada del registro.
- `/sdd:log` es trazabilidad, no autorización: **no habilita saltar ningún gate.** Los saltos viven como bloques `## Gate Override` o `## Task Override` en el cuaderno de métricas, donde son verificables. Prosa no es gate.
- Ningún secreto entra a `DECISIONS.md`, a `input.md` ni a ningún otro artefacto: se referencia como variable de entorno.
- Si un desvío modificó `constitution.md`, `spec.md`, `plan.md` o `tasks.md` de una feature con Validate ya escrito, exigir una nueva `/sdd:validate`: el gate vigente se calculó contra los artefactos anteriores.

## Respetar quién escribe qué

- Los comandos de solo lectura no escriben nunca: `status`, `metrics-summary`, `explain`, `context-budget` y `compact-guide`.
- `health` audita todo el proyecto y puede actuar sobre sus propios hallazgos con confirmación explícita, pero no determina el estado del ciclo ni propone el siguiente comando: eso es de `status`, y solo un comando decide el estado.
- `health` nunca archiva tasks de una feature `OPEN`: los gates leen el conteo de tasks canónicas y archivarlas rompería el `N/N` del último `## Implement`.
- El comando que crea una carpeta del modelo escribe también su README desde `templates/`, una sola vez, y nunca lo sobrescribe. `refine` es dueño de `drafts/`, `validate` de `metrics/`, `generate` de `specs/_registry/`.
- Un artefacto que completa el humano —`checklist.md`— no se sobrescribe ni se marca por el agente. Regenerarlo destruye verificación ya hecha.

## Implementar sin ampliar el contrato

- Aplicar TDD por tarea, tanto en `implement` como en `task` y en `fix`: Red, Green y Refactor. En `fix`, el test reproductor es obligatorio y sin comando de test declarado no hay fix.
- Después de cada task, correr la regresión completa con el comando declarado, no solo los tests nuevos.
- En Refactor, revisar duplicación, nombres y abstracción prematura sin agregar comportamiento.
- No inventar arquitectura que no figure en `plan.md`.
- No implementar nada listado en `## Fuera de scope (v1)` de `spec.md`, aunque aparezca en drafts, comentarios o conversación.

Ante cualquier conflicto entre una sugerencia y estas reglas, aplicar estas reglas y el modelo SDD.
