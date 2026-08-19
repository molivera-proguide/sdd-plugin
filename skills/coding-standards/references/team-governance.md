# Trabajo en equipo

Fuente obligatoria: la skill `sdd:governance`.

## Colisiones

Antes de tocar archivos, intersectar los `touches` de la entrada actual con los de
**toda otra entrada `OPEN` de otro owner** en `specs/_registry/features.yaml`, sea
`type: feature` o `type: fix`. Una entrada sin `type` cuenta como `feature`.

Los fixes entran en el cálculo: un hotfix sobre el mismo archivo que una feature
abierta es exactamente la colisión que hay que detectar.

Si hay intersección: reportar archivos, `id`, `type`, owner y sprint, y esperar una
decisión humana entre coordinar, secuenciar o dividir. Nunca pisar trabajo ajeno
en silencio.

## Registro

- Toda feature y todo fix queda indexado en `specs/_registry/features.yaml`.
- Los `touches` son rutas exactas relativas al proyecto, con `/` y **sin globs**:
  un glob no se puede intersectar de forma determinista.
- Una entrada `OPEN` sin `touches` no es auditable.
- `status` válidos: `OPEN`, `CLOSED`, `BLOCKED`. `BLOCKED` es el destino de un fix
  que escaló a feature.

## Decisiones

- Todo desvío del brief se registra con `/sdd:log`, con su ID `DNNN` sincronizado
  en el campo `decisions` de la entrada.
- `/sdd:log` es trazabilidad, **no autorización**: no habilita saltar ningún gate.
- Ningún secreto entra a un artefacto versionado. Se referencia por variable de entorno.

## Cierre

Una feature no se cierra sin un último `## Review` con `resultado: APROBADO` y
consistencia entre `feature.status.md` y su entrada del registro.
