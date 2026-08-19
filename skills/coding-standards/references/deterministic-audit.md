# Auditoría determinista

Fuente principal: `scripts/sdd-audit.mjs` del plugin y la plantilla de CI en
`templates/sdd-audit.yml`.

## Principio

Todo lo determinista se valida por script, no por opinión del LLM.

## Qué verifica el auditor

Consistencia registro ↔ specs · colisiones entre entradas `OPEN` de owners distintos
· gates y su evidencia, leyendo el último bloque físico de cada tipo · esquema de
artefactos —`## Fuera de scope`, US y `touches` por task, los cinco comandos del
proyecto— · sprints vencidos · grafo contra el filesystem · drift de
`existing-arch.md` · límites de tamaño · globs en `touches` · invariantes de los
bloques `## Task` y `## Task Override`.

## Contrato

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/sdd-audit.mjs" [ruta-del-proyecto]
```

Exit 0 si no hay FAIL —puede haber WARN—; exit 1 con al menos un FAIL.

- Lo que el script ya verificó, **no lo recalcules**: incorporá su salida.
- Si el auditor falla, corregir el estado del repositorio antes de seguir.
- En CI, es la autoridad de cumplimiento para el merge.
- Sin Node disponible, `/sdd:health` cae a análisis manual y **lo avisa**: el
  reporte pasa a tener falsos negativos posibles.

## Qué NO hacer

- Inventar checks alternativos que contradigan al script.
- Declarar "aprobado" sin evidencia verificable.
- Usar el auditor para decidir el estado del ciclo: eso es de `/sdd:status`.
