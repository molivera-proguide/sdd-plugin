# SDD para Claude Code

Plugin instalable de Spec-Driven Development. Convierte un brief en artefactos pequeños y verificables, implementa con TDD y cierra la feature solo cuando los gates de validación y review están aprobados.

## Instalación

```bash
claude plugin marketplace add molivera-proguide/sdd-pluguin --scope user
claude plugin install sdd@sdd-model --scope user
```

Los plugins se instalan habilitados. Si ya hay una sesión de Claude Code abierta y el plugin no aparece, ejecutá `/reload-plugins`; una sesión nueva lo carga automáticamente.

## Uso

Poné notas, restricciones, wireframes o HTML en `drafts/` y ejecutá el dispatcher:

```text
/sdd:status
```

Los siete comandos usan el namespace del plugin:

| Comando | Resultado |
|---|---|
| `/sdd:status` | Detecta el estado y propone un único siguiente paso |
| `/sdd:refine` | Convierte `drafts/` en `input.md` confirmado |
| `/sdd:generate` | Congela el brief y genera constitution, spec, plan, tasks y registro |
| `/sdd:validate` | Verifica la cobertura del brief |
| `/sdd:implement` | Implementa las tasks con Red → Green → Refactor |
| `/sdd:review` | Verifica criterios, tests, UI y calidad estructural |
| `/sdd:metrics` | Agrega telemetría de esfuerzo al cuaderno de la feature |

Claude Code puede ofrecer nombres sin namespace cuando no hay colisiones, pero los nombres `/sdd:*` son el contrato estable del plugin.

## Flujo y gates

```text
drafts/ → refine → input.md raíz → generate → snapshot + 4 artefactos
                                                ↓
                                             validate
                                                ↓  gaps = 0
                                             implement
                                                ↓  tests pasan
                                               review
                                                ↓  APROBADO
                                              CLOSED
```

El estado verificable vive en:

- `specs/[feature_id]/feature.status.md`
- `specs/[feature_id]/input.md` (snapshot inmutable del brief confirmado)
- `specs/_registry/features.yaml`
- `metrics/[feature_id]-metrics.md`
- los checkboxes canónicos de `specs/[feature_id]/tasks.md`

El último bloque físico de `Validate`, `Gate Override`, `Implement` o `Review` reemplaza al anterior del mismo tipo para decidir el gate. La telemetría no habilita transiciones: solo un `## Implement` válido prueba que la implementación terminó.

## Reglas del modelo

- Solo Validate → Implement admite override, con confirmación humana persistida; Review y cierre nunca se fuerzan.
- Se detectan colisiones de archivos entre features abiertas de distintos owners.
- El stack y los comandos salen de `plan.md`; en brownfield, `existing-arch.md` tiene prioridad.
- Ningún ítem de `## Fuera de scope (v1)` se implementa.
- Los tests se escriben antes que el código de cada task.

El plugin no incluye integraciones con Jira, gestores de paquetes, servidores, MCPs ni herramientas de terceros.

## Desarrollo local

```bash
claude plugin validate . --strict
claude --plugin-dir .
```

Dentro de la sesión local, usá `/help` para comprobar el inventario y ejecutá el ciclo sobre un proyecto de prueba. Para actualizar una instalación publicada:

```bash
claude plugin update sdd@sdd-model
```

## Licencia

[MIT](LICENSE)
