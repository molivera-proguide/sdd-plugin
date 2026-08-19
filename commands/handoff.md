---
description: Genera un snapshot de sesión para continuar el trabajo en otra sesión o agente
argument-hint: "[propósito]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Handoff

Cargá `sdd:governance` antes de empezar.

## Argumento

`$ARGUMENTS` es el propósito del handoff. Ejemplo: `/sdd:handoff "prototipo de pagos para validar antes de spec"`.

Sin argumento, preguntá `¿Cuál es el propósito de este handoff? Qué va a hacer la próxima sesión o agente.` y esperá la respuesta. No se puede escribir un handoff útil sin saber su foco.

## 1. Gate de trazabilidad

Antes de generar nada, buscá decisiones de esta sesión que hayan quedado sin registrar. Señales:

- Artefactos modificados en esta sesión sin una entrada correspondiente en `DECISIONS.md`.
- Desvíos del brief discutidos en el chat y no formalizados.
- Acuerdos que afectan `constitution.md`, `spec.md`, `plan.md` o `tasks.md`.

El gate depende del **hallazgo**, no de que exista el archivo:

- Si detectás desvíos sin registrar: PARÁ. Listalos e indicá `Corré /sdd:log para registrarlos antes del handoff.` Un handoff que omite por qué los artefactos cambiaron traslada el problema a la próxima sesión.
- Si no detectás ninguno, seguí, aunque `DECISIONS.md` no exista.

## 2. Estado del ciclo

**No reimplementes la detección de estado.** Aplicá la misma lógica de `/sdd:status`: resolvé la feature por el registro, relevá los hechos y tomá el último bloque físico de `## Validate`, `## Gate Override`, `## Implement` y `## Review`. Poné ese estado en el header del documento.

Dos máquinas de estado divergentes es el riesgo principal de este comando: si acá se infiere la fase por presencia de archivos, el handoff va a contradecir a `status` en cuanto haya un gate rechazado.

## 3. Tipo de handoff

**OPERATIVO** — sesión paralela, prototipo, tarea aislada que no cruza un gate formal.
Destino: `handoffs/_tmp/[YYYYMMDD]-[slug].md`. Avisá que conviene agregar `handoffs/_tmp/` al `.gitignore`: son desechables, no documentación del proyecto.

**GATE** — transición formal entre fases, o cierre de sprint.
Destino: `handoffs/[YYYYMMDD]-[fase]-[slug].md`. Son auditables y van bajo control de versiones.

Si el propósito no deja claro el tipo, preguntá antes de continuar.

## 4. Documento

```markdown
# Handoff — [propósito]

- **Fecha:** [YYYY-MM-DD]
- **Tipo:** [OPERATIVO | GATE]
- **Feature:** [feature_id (status · owner · sprint), o "sin feature resuelta"]
- **Estado del ciclo:** [el estado que devolvería /sdd:status]
- **Próximo comando sugerido:** [el que corresponda a ese estado]

## Contexto del proyecto
[2 o 3 líneas: qué se está construyendo y para qué. No duplicar constitution.md
ni el snapshot input.md — referenciarlos.]
→ Ver: [rutas de los artefactos relevantes]

## Estado al momento del handoff

✅ Completado:
- [ítem]

🔄 En curso:
- [ítem con su estado específico: qué task, qué archivo, qué falta]

🚧 Bloqueado o pendiente de decisión:
- [ítem y razón del bloqueo]

## Gates vigentes
- Último Validate: [gaps_encontrados, iteración]
- Override: [sí, contra qué iteración · o no]
- Último Implement: [tasks_completadas, origen · o no corrió]
- Último Review: [resultado · o no corrió]

## Caminos descartados
[Cada approach intentado en esta sesión que NO funcionó, con la razón concreta del
fallo. Sección OBLIGATORIA: si no hay ninguno, escribí "Ninguno." Nunca la omitas.]

- **[approach]** — falló porque: [razón o error específico]

## Foco de la próxima sesión
[Qué debe hacer exactamente, acotado al propósito declarado.]

## Decisiones relevantes
[Solo las que impactan el foco. No repetir DECISIONS.md — referenciar por ID.]
→ Ver: DECISIONS.md — [DNNN, DNNN]

## Decisiones a loggear al reintegrarse
[Solo para handoffs OPERATIVOS que vuelven al flujo principal. Si es GATE, eliminá
esta sección.]
- [decisión esperada]
(Correr /sdd:log antes de retomar el flujo principal.)

## Información redactada
[Qué se omitió por seguridad: API keys, tokens, credenciales, datos personales.
Si no hay nada, escribí "Ninguna."]
```

La sección **Caminos descartados** es la que justifica el comando: es el conocimiento negativo que ningún artefacto guarda y que la próxima sesión va a redescubrir pagando el mismo costo.

**Gates vigentes** existe para que el handoff no contradiga al cuaderno de métricas: son los valores leídos, no un resumen interpretado.

## 5. Guardar

Mostrá el documento completo antes de guardar y preguntá `¿Lo guardo en [destino]?`. Sin confirmación explícita, no escribas.

## Reglas estrictas

- Nunca generes el handoff con desvíos sin registrar.
- No dupliques contenido que ya vive en un artefacto: referencialo por ruta.
- Redactá toda API key, token, password o dato personal antes de guardar, y declaralo en la última sección.
- Un handoff no reemplaza a `DECISIONS.md`: es un snapshot de navegación, no el registro canónico.
- Si el propósito no está claro, no asumas: preguntá.
