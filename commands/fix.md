---
description: Ruta corta gobernada para bugs y hotfixes que no justifican el ciclo completo
argument-hint: "[descripción del bug]"
allowed-tools: Read, Glob, Grep, Write, Edit, Skill, AskUserQuestion
---

# Fix

Cargá `sdd:governance` antes de empezar.

Ruta liviana para cambios chicos que no justifican `refine → generate → validate → implement → review`. Mantiene la gobernanza mínima —registro, colisiones, test reproductor y trazabilidad— sin el ciclo completo.

Si `$ARGUMENTS` está vacío, pedí la descripción del bug y PARÁ. No se puede evaluar elegibilidad sin saber qué se va a arreglar.

## 1. Gate de elegibilidad

Evaluá el pedido contra estos cuatro límites. Si **cualquiera** se supera, indicá `Esto excede un fix — corresponde el ciclo completo. Empezá por /sdd:refine.` y PARÁ.

- Toca 3 archivos de producción o menos.
- No agrega entidades, rutas ni dependencias nuevas.
- No cambia contratos públicos: APIs, tipos exportados, esquemas de storage.
- No contradice el `constitution.md` de ninguna feature ni `existing-arch.md`.

Para el cuarto punto, leé `existing-arch.md` si existe, y el `constitution.md` de toda feature cuyos `touches` intersecten los archivos que este fix va a tocar. No leas los cuatro artefactos de todas las features: solo las constituciones de las que comparten archivos.

## 2. Identificar el alcance

Si existe `graph/domain.yaml`, identificá el dominio afectado y limitá la lectura a los archivos de su lista `files`.

Si no existe, preguntale al humano qué archivos hay que tocar y trabajá sobre esa lista. **Nunca escanees el codebase completo** para encontrar el bug: pedí la ruta o el síntoma reproducible.

Normalizá la lista como rutas relativas al proyecto, con `/` y sin globs. Esa lista es el `touches` del fix.

## 3. Gate de colisiones

Leé `specs/_registry/features.yaml`. Intersectá el `touches` del fix con el de **toda otra entrada `OPEN` de otro owner**, sea `type: feature` o `type: fix`. Una entrada sin `type` cuenta como `feature`.

Si hay intersección:

```text
⚠️ COLISIÓN: este fix toca [archivos], también en curso en [id]
(type: [feature o fix], owner: [nombre], sprint: [sprint]).
```

Preguntá si coordinó con ese owner y esperá una decisión explícita entre coordinar, secuenciar o dividir. No toques ningún archivo sin respuesta. Nunca pises trabajo ajeno en silencio.

Si el registro no existe todavía y no hay ninguna feature en `specs/`, seguí: no hay con qué colisionar. Si el registro falta pero hay carpetas en `specs/`, PARÁ: no se puede verificar colisiones ni crear un registro parcial que omita trabajo existente.

## 4. De dónde salen los comandos

Un fix no tiene `plan.md` propio, así que el contrato de comandos sale de las features:

1. Si hay una sola feature con `## Comandos del proyecto`, usá sus comandos de `test`, `lint` y `build`.
2. Si varias declaran comandos distintos, mostralos y preguntá cuál aplica a este fix.
3. Si no hay ninguna feature con esa sección, pedile al humano el comando de test exacto.

**Sin comando de test no hay fix** y PARÁ: el test reproductor es obligatorio y sin forma de correrlo no se puede verificar. No asumas ecosistema ni gestor de paquetes.

## 5. Registrar antes de tocar código

Calculá el siguiente `fix-NNN` libre a partir de los IDs del registro. El `slug` es corto y derivado del síntoma.

Agregá la entrada a `specs/_registry/features.yaml`, conservando las demás:

```yaml
- id: fix-[NNN]-[slug]
  type: fix
  status: OPEN
  domain: [del grafo, o el que confirme el humano]
  owner: [preguntá si no es deducible]
  sprint: [sprint activo o null]
  created: [fecha ISO 8601]
  closed: null
  touches: [la lista del paso 2]
  decisions: []
```

Si el registro no existe y no hay features, crealo desde `${CLAUDE_PLUGIN_ROOT}/templates/features.template.yaml` con esta primera entrada.

Las entradas `type: fix` no tienen carpeta en `specs/`: no generan artefactos.

## 6. Test primero, fix después

1. **Red:** escribí un test que reproduzca el bug y comprobá que falla por la razón correcta. Si no logras que falle, el bug no está caracterizado: reportalo y PARÁ.
2. **Green:** aplicá el fix mínimo que lo haga pasar.
3. **Regresión:** corré la suite completa del dominio afectado con el comando declarado, no solo el test nuevo.

Si el fix requiere tocar un archivo que no está en el `touches` registrado, PARÁ antes de tocarlo. Proponé la actualización, recalculá colisiones con la lista nueva y volvé a evaluar el gate de elegibilidad: un archivo más puede hacer que el fix deje de ser un fix.

## 7. Escalada

Si a mitad de camino el fix supera cualquier límite del paso 1:

1. PARÁ. No sigas tocando código.
2. Actualizá la entrada del registro a `status: BLOCKED` y agregá el motivo, para no dejar un fix `OPEN` huérfano que ninguna auditoría pueda interpretar.
3. Indicá `Este fix creció y excede la ruta corta — corresponde promoverlo a feature con /sdd:refine.`

Nunca uses esta ruta para una feature encubierta.

## 8. Cierre

Cuando el test reproductor pase y la regresión esté verde:

1. Actualizá la entrada del registro a `status: CLOSED` y agregá `closed: [fecha ISO 8601]`.
2. Escribí `metrics/fix-[NNN]-[slug]-metrics.md` con:

   ```markdown
   ## Fix — [timestamp ISO 8601]
   - command_origin: sdd-fix
   - fix_id: fix-[NNN]-[slug]
   - archivos_tocados: [lista]
   - test_reproductor: [ruta del test]
   - tests: PASS
   - colisiones_detectadas: [entero]
   ```

3. Si el fix reveló un problema de spec —la spec decía otra cosa, o no decía nada—, indicá `Este fix desvía o completa la spec de [feature] — corré /sdd:log para registrarlo.`
4. Si el fix tocó archivos que ningún dominio de `graph/domain.yaml` cubre, avisá que el grafo quedó desactualizado y sugerí `/sdd:scan`.
