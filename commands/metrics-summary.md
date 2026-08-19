---
description: Agrega las métricas de todas las features en un reporte de proyecto
allowed-tools: Read, Glob, Grep, Skill(sdd:governance)
disallowed-tools: Write, Edit, NotebookEdit, Bash, PowerShell, Agent, Monitor
---

# Metrics Summary

Cargá `sdd:governance` y actuá en modo solo lectura. No escribas ni corrijas ningún archivo: este comando reporta en pantalla y nada más.

`/sdd:metrics` mide **una** feature. Este comando mide **el proyecto**.

## 1. Reunir los archivos

Buscá con Glob `metrics/*-metrics.md`. Si la carpeta no existe o no hay ningún archivo, informá `No hay métricas registradas todavía. Corré al menos /sdd:validate sobre una feature para generar el cuaderno.` y terminá.

Separá los archivos en dos grupos:

- Features: `metrics/[feature_id]-metrics.md`.
- Fixes: `metrics/fix-*-metrics.md`.

Leé también `specs/_registry/features.yaml` si existe, para cruzar `owner`, `sprint` y `status`.

## 2. Extraer los valores vigentes

Un bloque empieza en un heading de nivel 2 (`## Validate —`, `## Gate Override —`, `## Implement —`, `## Review —`, `## Task —`, `## Fix —`) o en el heading de nivel 3 `### 📊 Reporte de Esfuerzo SDD`, y termina antes del siguiente heading del mismo nivel.

Para cada feature, tomá:

| Dato | De dónde |
|---|---|
| `iteraciones` | Cantidad de bloques `### 📊 Reporte de Esfuerzo SDD` en el archivo |
| `cobertura_inicial` | Campo del **último** bloque `## Validate` |
| `gaps` | `gaps_encontrados` del **último** bloque `## Validate` |
| `gate_override` | Campo del **último** bloque `## Implement`; `—` si no hay Implement |
| `resultado` | `resultado` del **último** bloque `## Review`; `—` si no hay Review |
| `autocorrecciones` | Suma de `DX_MET_001` de **todos** los reportes de esfuerzo |
| `consultas` | Suma de `DX_MET_002` de **todos** los reportes de esfuerzo |
| `tokens_estimados` | `TOTAL INPUT estimado` del **último** reporte de esfuerzo |
| `rework_ratio` | `Rework Ratio estimado` del **último** reporte de esfuerzo |
| `tasks_con_evidencia` | Cantidad de bloques `## Task` |

La distinción importa: para los campos de gate se lee **solo el último bloque físico** de su tipo, porque es el que decide. Para los acumulados de esfuerzo se suman **todos** los bloques, porque miden trabajo total. No mezcles los dos criterios.

Si un campo está ausente o mal formado, usá `—` en la tabla y anotalo al pie. No infieras el valor.

## 3. Reportar

Mostrá en pantalla, sin escribir archivos:

```markdown
## Resumen de métricas SDD — [fecha ISO 8601]

### Por feature

| feature_id | Status | Iteraciones | Cobertura | Gaps | Override | Review | Autocorr. | Consultas | Tokens est. | Rework |
|---|---|---:|---:|---:|:-:|:-:|---:|---:|---:|---:|
| [id] | [OPEN/CLOSED] | [N] | [%] | [N] | [sí/no] | [APROBADO/PENDIENTE/—] | [N] | [N] | [N] | [ratio] |

### Fixes

| fix_id | Archivos | Test reproductor | Colisiones |
|---|---:|---|---:|
| [id] | [N] | [ruta] | [N] |

### Totales del proyecto

| Métrica | Valor |
|---|---|
| Features medidas | [N] |
| Fixes registrados | [N] |
| Tokens estimados totales | [suma] |
| Autocorrecciones totales | [suma DX_MET_001] |
| Consultas de clarificación totales | [suma DX_MET_002] |
| Rework Ratio promedio | [promedio] |
| Cobertura inicial promedio | [promedio %] |

### Señales de alerta

- 🔴 Cerradas con Validate forzado: [features CLOSED con gate_override true, o "ninguna"]
- 🔴 Rework Ratio > 0.3: [lista o "ninguna"]
- 🟡 Cobertura inicial < 80%: [lista o "ninguna"]
- 🟡 Más de 2 iteraciones de esfuerzo: [lista o "ninguna"]
- 🟡 Sin bloque Validate: [lista o "ninguna"]

### Recomendación

[Una o dos líneas: qué corregir en el próximo ciclo, derivado de los datos de arriba]
```

Omití la sección de fixes si no hay ninguno. No inventes filas para features sin archivo de métricas: si una entrada del registro no tiene cuaderno, mencionalo al pie como feature sin medir.

## 4. Interpretar las alertas

- **Cerrada con Validate forzado** es la señal más fuerte del plugin y no existe en el reporte por feature: significa que la feature se implementó sobre un Validate con gaps, autorizado por un `## Gate Override`. Nombrá la iteración de Validate que se forzó.
- **Rework Ratio > 0.3** apunta a que la spec no estaba clara antes de implementar, no a que el dev trabajó mal.
- **Cobertura inicial < 80%** apunta a `/sdd:refine`: el brief llegó incompleto a `/sdd:generate`.
- **Más de 2 iteraciones** puede ser retrabajo o alcance que creció; distinguilo cruzando con `DECISIONS.md` si existe.

Aclarale al usuario que los tokens son un mínimo estimado por peso de artefactos y que el costo real puede ser mayor por contexto acumulado.

## Frontera con los otros comandos

- `/sdd:metrics` escribe el reporte de una feature. Este comando no escribe.
- `/sdd:status` decide el estado del ciclo y propone un paso. Este comando no propone comandos.
- `/sdd:health` audita consistencia de artefactos y registro, y delega esta tabla acá en vez de duplicarla.
