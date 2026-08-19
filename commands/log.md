---
description: Registra en DECISIONS.md un desvío o ampliación respecto del brief confirmado
argument-hint: "[feature_id]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Log

Cargá `sdd:governance` antes de empezar.

Este comando registra decisiones humanas que desvían o amplían lo que establecía el brief confirmado. Es trazabilidad, no autorización.

## Lo que este comando NO hace

`/sdd:log` **no habilita saltar ningún gate.** La prosa no es un gate: no se puede verificar por máquina.

- Salto de Validate → Implement: bloque `## Gate Override` en `metrics/[feature_id]-metrics.md`, que escribe `/sdd:implement`.
- Task implementada fuera de orden: bloque `## Task Override`, que escribe `/sdd:task`.
- Review y cierre de feature: no admiten override de ninguna forma.

Si el humano pide usar este comando para avanzar sobre un gate rechazado, explicá la diferencia, indicá cuál es el mecanismo correcto y PARÁ. Registrar la intención en `DECISIONS.md` no cambia lo que leen `/sdd:status`, `/sdd:implement` ni `/sdd:review`.

## Resolver el alcance

1. Si `$ARGUMENTS` contiene un `feature_id` válido con carpeta en `specs/`, usalo.
2. Si contiene un `fix-NNN-slug` presente en el registro, usalo.
3. Si contiene `global`, la decisión no pertenece a ninguna feature.
4. Sin argumento, usá la única entrada `OPEN` del registro. Si hay varias, listá `id`, `type` y `owner`, preguntá cuál y PARÁ. Si no hay ninguna, preguntá si la decisión es `global`.

Nunca inventes el alcance a partir del contenido de la conversación.

## Grilling

Hacé estas seis preguntas **una por vez**, esperando la respuesta antes de pasar a la siguiente. No las agrupes.

1. ¿Qué cambió? Describí el gap encontrado o la decisión que tomaste.
2. ¿Qué alternativas consideraste antes de decidirte? Listá al menos una; si no había alternativas reales, decí `ninguna evaluada`.
3. ¿Por qué descartaste cada alternativa? Una razón por alternativa.
4. ¿Por qué tomaste esa decisión? Contexto de negocio, restricción técnica, plazo.
5. ¿Qué artefactos modificaste? `constitution.md`, `spec.md`, `plan.md`, `tasks.md`, o ninguno.
6. ¿Quién tomó la decisión? Nombre o rol.

Si una respuesta es vaga, reformulá la pregunta con un ejemplo concreto y volvé a preguntar. Una entrada que no explica el porqué no sirve para nada dentro de seis meses.

**Ningún secreto entra a `DECISIONS.md`.** Si una respuesta trae una API key, un token, un password o una connection string, no la copies: referenciala como variable de entorno y avisá que hay que rotarla.

## Asignar el ID

Leé `DECISIONS.md` si existe y contá las entradas. El ID de la nueva es `D` más el siguiente número libre con tres dígitos: `D001`, `D002`, `D003`.

Los IDs no se reutilizan ni se renumeran, ni siquiera cuando una entrada queda `deprecated`.

## Escribir la entrada

Si `DECISIONS.md` no existe, crealo con este encabezado antes de la primera entrada:

```markdown
# Registro de decisiones — SDD

Este archivo registra cada decisión humana que desvía o amplía lo establecido en el
brief confirmado. Es la trazabilidad entre lo que se pidió y lo que se implementó.

Los saltos de gate NO se registran acá: viven como bloques `## Gate Override` o
`## Task Override` en `metrics/[feature_id]-metrics.md`, donde son verificables.

| ID | Título | Status | Fecha | Alcance |
|---|---|---|---|---|

---
```

Agregá la entrada al final del archivo con este formato exacto:

```markdown
## D001 · [fecha ISO 8601] · [título breve]

- **alcance:** [feature_id, fix-NNN-slug o global]
- **command_origin:** [comando desde el que se detectó el desvío]
- **status:** accepted
- **Gap o motivo:** [respuesta 1]
- **Alternativas consideradas:** [respuesta 2]
- **Por qué se descartaron:** [respuesta 3]
- **Decisión tomada:** [resumen concreto de qué se cambió]
- **Motivo:** [respuesta 4]
- **Artefactos modificados:** [respuesta 5]
- **Decidido por:** [respuesta 6]
```

Después, agregá la fila correspondiente a la tabla índice del encabezado. La tabla se mantiene en cada escritura: `/sdd:health` la verifica, no la regenera.

## Sincronizar el registro

Si el alcance es una feature o un fix, agregá el ID nuevo al campo `decisions` de su entrada en `specs/_registry/features.yaml`, conservando los IDs que ya estuvieran:

```yaml
decisions: [D001, D004]
```

Si el registro no existe o la entrada no está, reportalo y PARÁ antes de escribir en `DECISIONS.md`: una decisión sin alcance verificable no es trazabilidad.

## Reglas de status

El campo `status` arranca en `accepted`. Valores válidos:

- **accepted** — decisión vigente y aplicada.
- **proposed** — en discusión, todavía no implementada.
- **deprecated** — ya no aplica: la feature se removió o el contexto quedó obsoleto.
- **superseded by DNNN** — una decisión posterior la invalidó.

Cuando una decisión reemplaza a otra: editá **solo** el campo `status` de la vieja a `superseded by [ID nuevo]`, agregá la entrada nueva con `status: accepted`, y actualizá las dos filas de la tabla índice. Nunca borres ni reescribas el cuerpo de una entrada vieja.

## Cerrar

Confirmale al usuario el ID asignado y la ruta del archivo. Recordale que `DECISIONS.md` debe quedar bajo control de versiones: es el único registro de por qué la implementación difiere del brief.

Si la decisión modificó `spec.md`, `plan.md`, `tasks.md` o `constitution.md` de una feature con un `## Validate` ya escrito, avisá que hay que volver a correr `/sdd:validate [feature_id]`: el gate vigente se calculó contra los artefactos anteriores.
