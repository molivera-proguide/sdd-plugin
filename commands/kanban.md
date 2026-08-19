---
description: Genera o sirve el tablero kanban de las features registradas
argument-hint: "[serve]"
allowed-tools: Read, Glob, Grep, Bash, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Agent, Monitor
---

# Kanban

Cargá `sdd:governance` antes de empezar.

Visualiza el estado de todas las entradas de `specs/_registry/features.yaml` en un tablero. Es visualización, no gobernanza: no lee gates, no decide estados y no modifica nada del modelo.

## Gate de prerequisitos

Verificá que exista `specs/_registry/features.yaml` con al menos una entrada. Si no existe o está vacío, indicá `Sin features registradas — corré /sdd:generate para crear la primera.` y PARÁ.

## Modo estático

Sin argumento, generá el HTML:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/gen-kanban.mjs"
```

Deja `kanban.html` en la raíz del proyecto. Informá la ruta y sugerí agregarlo al `.gitignore`: es un archivo derivado que se regenera, no un artefacto del modelo.

## Modo servidor

Con `serve` en `$ARGUMENTS`, levantá el servidor local:

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/kanban-server.mjs"
```

Escucha solo en `127.0.0.1` y no expone la red local. El puerto se muestra en consola. El HTML se regenera en cada recarga, así que los cambios en el registro se ven sin reiniciar.

Informale al usuario la URL y cómo detenerlo. **No lo dejes corriendo en segundo plano sin avisar** que quedó un proceso abierto.

## Si Node no está disponible

Indicá que el tablero requiere Node y ofrecé la alternativa sin script: leé el registro y mostrá las entradas agrupadas por `status` en una tabla de texto, con `id`, `type`, `owner` y `sprint`. Es la misma información, sin el tablero.

## Frontera

Este comando no reemplaza a `/sdd:status` ni a `/sdd:health`. Muestra lo que declara el registro; si el registro está desalineado con `specs/`, el tablero va a mostrar el desalineamiento sin detectarlo. Para verificar consistencia, `/sdd:health`.
