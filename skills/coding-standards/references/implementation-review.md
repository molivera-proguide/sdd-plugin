# Implementación y review

Fuentes obligatorias: `/sdd:implement`, `/sdd:task`, `/sdd:review` y la skill
`sdd:governance`.

## Implementación

- TDD por task: Red, Green, Refactor. El test va antes del código, siempre.
- En Refactor: duplicación, nombres que contradicen el comportamiento, abstracción
  prematura que la spec no pide. Sin agregar comportamiento.
- Regresión completa después de cada task, con el comando declarado en
  `## Comandos del proyecto` de `plan.md`. Nunca asumir gestor de paquetes.
- Cambios mínimos y trazables. Si ya existe un archivo con responsabilidad
  equivalente, modificarlo en vez de duplicarlo.
- No inventar arquitectura que no esté en `plan.md`.
- **Contrato negativo:** nada listado en `## Fuera de scope (v1)` de `spec.md` se
  implementa, aunque aparezca en `drafts/`, en un comentario o en la conversación.
  Una confirmación conversacional no lo sobreescribe.
- Si aparece una ruta no declarada en `touches`: parar, proponer la actualización,
  recalcular colisiones y revalidar antes de tocarla.

## Review

- Verificar por evidencia: criterio, archivo, resultado. Nunca por impresión.
- Cuatro pasadas: criterios de aceptación con test, UI contra los valores efectivos
  del snapshot `input.md`, calidad estructural, y las capas opcionales —evidencia
  `## E2E` y `checklist.md`— si existen.
- No agregar ni corregir tests o código durante el review. El dev decide cómo
  resolver o aceptar explícitamente cada hallazgo.
- Si hay gaps, reportarlos y no cerrar en falso.
- Un artefacto que completa el humano —`checklist.md`— no se marca ni se sobrescribe.

## UI

Usar los valores efectivos consolidados en el snapshot `input.md`: hex resueltos,
px, font, spacing, estados. Nunca nombres de clase, nunca releer `drafts/` — puede
pertenecer a otra feature.
