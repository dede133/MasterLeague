# Importación estructurada — contrato v1

Referencia ejecutable: `src/modules/imports/contract.ts`. Solo JSON local UTF-8 (BOM opcional), archivo regular de hasta 2 MiB, máximo 5000 registros y 1000 alias. No se consultan URL ni se descargan imágenes. La validación no coerciona cadenas numéricas ni ignora campos desconocidos.

## Cabecera y ámbito

Cada archivo pertenece a una organización y una fuente:

```json
{
  "version": 1,
  "organization": { "slug": "demo-a" },
  "source": {
    "key": "synthetic-fixtures-v1",
    "name": "Fixtures propios — NO OFICIALES",
    "adapter": "local-synthetic-fixtures",
    "adapterVersion": "1",
    "uri": "fixture:src/db/fixtures.ts#v1",
    "dataKind": "synthetic",
    "permission": "synthetic"
  },
  "observedAt": "2099-01-02T00:00:00Z",
  "records": [],
  "aliases": []
}
```

La fecha del ejemplo es una observación ficticia, no una fecha de importación real. `import_runs.applied_at` guarda la fecha real de aplicación.

`source.adapterVersion` permite reproducir la transformación concreta y se guarda en el lote. Si falta, se registra `unspecified`; no se confunde con `version`, que identifica el contrato JSON.

Para crear una organización se requiere `organization.data` con `name`, `timezone`, `locale` y `dataKind`; `branding` es opcional. Para actualizarla se envían solo los campos deseados. El slug es una clave estable de plataforma; no se renombra desde este motor. `organization.targetId` permite comprobar una correspondencia interna conocida y debe coincidir con el slug.

`source.key` es estable dentro de la organización; nombre, URI y adaptador son metadatos modificables. `source.targetId` sirve para vincular explícitamente una fuente previa sin clave, como la del seed B01. No se identifica una fuente automáticamente por una URL mutable. Una clave ya vinculada no se reasigna a otra fuente.

La fuente y organización deben conservar la misma clase de datos. No se permite relabelar datos sintéticos como oficiales. Una declaración oficial exige `permission: "authorized"` y `authorizationReference` no vacío. Esto comprueba la declaración del operador, **no acredita jurídicamente una licencia**. La autorización y extracción real de Estadi siguen pendientes; los ejemplos de este proyecto son sintéticos.

## Registros y referencias

Cada registro tiene `type`, `locator`, `data` y una identidad:

- `externalId`: clave estable del origen o clave local asignada y conservada por el operador.
- `targetId`: correspondencia explícita con una entidad interna existente; permite incorporar datos previos sin recrearlos.
- Solo para equipos: `lookupName`, con contexto `competition`, resuelve un nombre exacto normalizado o alias ya conocido. No crea equipos nuevos si no encuentra correspondencia.

Si se incluyen `externalId` y `targetId`, deben ser compatibles con la correspondencia persistida. El motor genera UUID nuevos independientes de las claves externas. No se deriva la identidad de un partido de su fecha, hora, marcador o rivales. Si la fuente no tiene una clave de partido estable, el adaptador/operador debe conservar una clave local o aportar un target explícito; no se adivina.

Las referencias son `{ "externalId": "clave" }` o `{ "internalId": "uuid" }`. Los campos que apuntan a equipos admiten también `{ "name": "texto" }`. Las referencias deben existir en el estado persistido o en el mismo lote. Los registros pueden aparecer desordenados: el motor los resuelve por dependencia de tipo. No hay referencias arbitrarias o cíclicas.

Los tipos de organización general usan claves por fuente/organización. Los tipos competitivos requieren `competition` y sus claves se aíslan por fuente/organización/competición:

| type        | Ámbito de clave | Campos de data principales                                                                                         |
| ----------- | --------------- | ------------------------------------------------------------------------------------------------------------------ |
| season      | Organización    | slug, label, startsOn, endsOn                                                                                      |
| competition | Organización    | season (ref), slug, name, winPoints, drawPoints, lossPoints, tieBreakers                                           |
| team        | Organización    | slug, name                                                                                                         |
| facility    | Organización    | name                                                                                                               |
| pitch       | Organización    | facility (ref), name                                                                                               |
| division    | Competición     | slug, name, order                                                                                                  |
| stage       | Competición     | division (ref opcional), name, order, kind: round_robin/groups/knockout                                            |
| group       | Competición     | stage (ref), name, order                                                                                           |
| entry       | Competición     | team (ref o nombre), inscripción del equipo                                                                        |
| participant | Competición     | stage, entry, group opcional (refs), participación en fase                                                         |
| round       | Competición     | stage (ref), label, order positivo                                                                                 |
| match       | Competición     | stage/group/round/home/away/pitch (refs), homeSlot/awaySlot, scheduledDate/Time, timezone, dateRaw, status, result |
| bye         | Competición     | stage/group/round/participant (refs); descanso explícito                                                           |
| adjustment  | Competición     | stage/participant (refs), points firmado, reason, effectiveRoundOrder                                              |
| ranking     | Competición     | stage/group (refs), kind: standings/scorers, throughRoundOrder, publishedAt                                        |
| standing    | Competición     | stage/snapshot/participant (refs), rank, played/won/drawn/lost, goalsFor/Against/Difference, points                |
| scorer      | Competición     | stage/snapshot/participant opcional (refs), displayName, sourcePlayerKey, rank, goals acumulados                   |

Los campos se envían con los nombres del contrato, no los nombres SQL. Por ejemplo, `result` es una pareja atómica `{ "homeGoals": 0, "awayGoals": 0 }`; no se aceptan `homeGoals` o `awayGoals` sueltos en `data`. Los campos exigidos al crear un registro corresponden al modelo B01. No se rellenan nombres, puntos, estados o zonas horarias ausentes: una creación incompleta queda bloqueada en preview/apply. `timezone` debe ser una zona reconocida; fechas `YYYY-MM-DD`, horas `HH:mm` o `HH:mm:ss`, timestamps ISO con zona. No se convierte una fecha/hora local incompleta a un instante.

## Actualización parcial: omitido, desconocido y borrado

Todos los `data` son parches. La validez deportiva se evalúa después de combinarlos con PostgreSQL:

| Entrada              | Significado                                     | Persistencia y auditoría                                  |
| -------------------- | ----------------------------------------------- | --------------------------------------------------------- |
| Campo omitido        | No modificar el valor existente                 | Se conserva; en una creación un campo opcional queda NULL |
| `null`               | El origen declara el valor desconocido          | NULL, intención `unknown`                                 |
| `{ "$clear": true }` | Retirar expresamente un valor opcional anterior | NULL, intención `clear`                                   |
| Valor                | Establecerlo explícitamente                     | Intención `set`, con antes/después si cambia              |

La diferencia de intención se conserva en el contrato guardado del lote y en los cambios efectivos, aunque desconocido y retirado compartan NULL en las tablas deportivas. No se permiten nulos o clear en campos obligatorios. Un campo ausente en una actualización no equivale a NULL. Una entidad ausente no se borra.

Corrección de resultado, suponiendo que las claves ya fueron importadas:

```json
{
  "type": "match",
  "externalId": "partido-17",
  "competition": { "externalId": "liga-2099" },
  "locator": "resultados/jornada-3/fila-2",
  "data": { "status": "finished", "result": { "homeGoals": 0, "awayGoals": 0 } }
}
```

Ese objeto va dentro de `records` de una cabecera como la anterior. No hay que reenviar equipos, jornadas o toda la competición. Un cambio de horario puede enviar solo `scheduledTime`. Para retirar un resultado confirmado hay que aportar un estado coherente, por ejemplo `data: { "status": "pending", "result": { "$clear": true } }`. No se cambia el estado automáticamente al retirar el marcador.

Los ejemplos completos están en [fixtures/imports](../fixtures/imports/initial-a.json): inicial A/B, vinculación del seed, jornada parcial, corrección, horario, alias, ambigüedad, aplazado, 0-0, desconocido, clear, tabla discrepante, referencia desconocida y versión inválida.

No se implementa borrado de entidades. Cambios de jerarquía que redefinirían identidades (inscripción de otro equipo, fase/grupo de una participación, ámbito/tipo de ranking poblado, etc.) se bloquean; requieren una corrección explícita fuera de este flujo, no una fusión o reasignación silenciosa. Los horarios, marcadores y jornadas de un partido dentro de la misma fase sí se pueden corregir conservando su ID.

## Alias y ambigüedad

```json
{
  "competition": { "externalId": "liga-2099" },
  "name": "Los Azules F7",
  "team": { "externalId": "equipo-azul" },
  "locator": "correspondencias/equipo-azul"
}
```

Los alias se declaran en `aliases`. Normalización: NFKC, espacios consecutivos y mayúsculas/minúsculas. Se conserva el texto original. No se eliminan acentos o puntuación ni se usan distancias aproximadas.

La búsqueda por nombre combina alias de esta fuente/competición y nombres canónicos de equipos inscritos en esa competición. Cero coincidencias es error; más de una es ambigüedad. Debe proporcionarse una referencia externa vinculada o un ID interno explícito. Nunca se elige el primer candidato ni se fusionan equipos. Un mismo texto de alias puede tener significados distintos en competiciones diferentes. Declaraciones repetidas/conflictivas dentro de un lote se bloquean.

## Flujo y garantías

1. Lectura limitada y Zod (estructura y versión).
2. Carga consistente del estado de la organización; resolución de claves, targets y alias.
3. Combinación de parches, claves naturales y restricciones de jerarquía; auditoría deportiva B01.
4. Plan de creaciones, modificaciones, sin cambios, bindings, alias, metadatos, advertencias, errores y diferencias publicadas/calculadas.
5. Apply reconstruye ese plan en PostgreSQL SERIALIZABLE con bloqueo de importadores por organización; no ejecuta un plan de preview recibido del cliente.
6. Escrituras, evidencias, claves externas, alias y lote aceptado en una transacción.

Preview utiliza REPEATABLE READ y READ ONLY: no escribe entidades, fuentes, evidencias ni informes. Los IDs de creaciones son provisionales y pueden cambiar al reconstruir el plan; se trabaja por claves externas hasta aplicar.

Errores de identidad, duplicados, referencias, restricciones o estado deportivo bloquean el lote. Las diferencias entre tablas publicadas y cálculo son advertencias: conservan ambos valores, el corte, campos desconocidos y razones de provisionalidad. No se corrige una tabla publicada ni se completan estadísticas individuales desde un ranking.

Una repetición exacta sin cambios reutiliza el lote aceptado y no modifica ninguna fila. Un hash conocido no evita revalidar el estado actual. Una observación distinta sin cambios deportivos puede guardar un nuevo informe, sin tocar las filas deportivas.

Un fallo SQL revierte toda la transacción. Si organización y fuente ya existían, se puede guardar después únicamente un informe fallido en `import_runs`; ninguna escritura deportiva o evidencia parcial sobrevive. Si esos padres no existían, el informe completo se devuelve por CLI sin crear padres para registrarlo (`runId: null`). Los archivos inválidos tampoco generan registros. No hay reintento automático de errores de serialización: se revisa el resultado y se vuelve a aplicar.

## CLI

```powershell
npm run import:validate -- fixtures/imports/initial-a.json
npm run import:preview -- fixtures/imports/bootstrap-a.json
npm run import:apply -- fixtures/imports/bootstrap-a.json
npm run import:show -- demo-a UUID_DEL_LOTE
```

Validate es independiente de PostgreSQL y comprueba solo el contrato; referencias e integridad contextual se comprueban en preview/apply. Los tres comandos de base de datos usan `DATABASE_URL` del entorno o `.env`, sin mostrarla. Show exige organización e ID del lote; no permite consultar un lote de otra organización por conocer su UUID.

En una instalación con seed B01, usa `bootstrap-a.json` y `bootstrap-b.json` para vincular explícitamente IDs existentes. En una base vacía, usa `initial-a.json` y `initial-b.json`. No uses iniciales sobre el seed esperando una fusión automática de nombres o slugs. Revisa siempre preview antes de apply.

Códigos: 0 operación correcta (incluida consulta de un lote fallido), 2 contrato/JSON inválido o lote no encontrado, 3 importación bloqueada, 4 fallo de archivo/configuración/BD o transacción revertida. Apply con advertencias deportivas puede terminar con 0 y conservarlas en el informe. Para salida JSON sin los encabezados de npm, ejecuta directamente `node --import tsx scripts/import.ts ...`.

`import:fixtures` regenera únicamente los ejemplos sintéticos propios desde B01. `test:imports` ejecuta sus pruebas unitarias; `test:db` incluye las pruebas de integración B01 y B02 en bases temporales propias.

## Adaptadores y límites

`src/adapters/local-synthetic.ts` transforma los fixtures B01 y no escribe PostgreSQL. El motor no lo importa. El futuro adaptador de Estadi vivirá en `src/adapters/estadi-atletisme/`, producirá este contrato y no escribirá directamente tablas deportivas. Ese directorio no se crea hasta disponer de trabajo autorizado que lo necesite.

No hay scraper, OCR, IA externa, CSV genérico, cron, cola, sincronización periódica, UI administrativa o resolución de cuadros. Se carga en memoria el estado de una organización: suficiente para V1 amateur, sin prueba de carga a gran escala. Las referencias polimórficas del mapa de identidades se validan en el motor; sus padres organización/fuente/competición/evidencia tienen FK. Un editor SQL privilegiado sigue pudiendo dañar manualmente un mapa y será detectado al resolverlo. No se implementa autorización multiusuario.
