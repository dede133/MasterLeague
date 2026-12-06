# Demostración representativa — Liga del Parque

Datos propios y ficticios. Referencia visual de B03.1 y siguientes bloques, sin validez deportiva oficial ni relación con datos de Estadi. Generador: `src/adapters/representative-synthetic.ts`; salida versionada: `fixtures/imports/representative.json` (contrato B02 v1).

La salida actual añade la extensión `src/adapters/b06-synthetic.ts`: **598 registros**. Las secciones B03.1/B05 de abajo conservan sus cantidades históricas. `npm run demo:generate` genera el escenario completo actual, y `npm run demo:b06` importa Parque y los ejemplos informativos A/B tras migraciones y seed.

## Reproducir

Tras levantar PostgreSQL y ejecutar migraciones y seed original:

```powershell
npm run demo:generate
node --import tsx scripts/import.ts validate fixtures/imports/representative.json
node --import tsx scripts/import.ts preview fixtures/imports/representative.json
npm run demo:import
node --env-file=.env --import tsx scripts/verify-representative.ts
node --env-file=.env --import tsx scripts/verify-scorers.ts
node --env-file=.env --import tsx scripts/verify-b06.ts
```

Generate solo escribe la salida propia. Preview no escribe en BD. Import usa el mismo motor transaccional B02 y sus identidades externas; repetir el mismo contrato es idempotente. El seed A/B y sus archivos no cambian. Verify es una lectura de PostgreSQL, no una comparación entre arrays de UI.

## Contenido

Temporada 2026/27, competición Liga de fútbol 7 con Primera (8 equipos), Segunda (11) y Tercera (8), y Copa del Parque con dos grupos de 4 y semifinales con plazas sin resolver. Los equipos de Copa reutilizan ocho identidades de segunda. Dos campos ficticios: Olivar y Ribera. 27 equipos distintos, sin etiquetas demo en sus nombres.

La generación es determinista: método de rotación con plaza nula para número impar, segunda vuelta invirtiendo local/visitante y fechas/horas/resultados derivados de índices estables. El estado de consulta de demostración se fija tras jornada 9; no depende del reloj del servidor. Algunos partidos conservan fecha/hora/campo desconocidos explícitos. Las fechas posteriores a ese corte son programación ficticia, no eventos reales.

| Segunda División                                  | Cantidad    |
| ------------------------------------------------- | ----------- |
| Equipos / jornadas                                | 11 / 22     |
| Partidos / descansos                              | 110 / 22    |
| Finalizados / aplazados / pendientes              | 42 / 3 / 65 |
| Enfrentamientos por equipo / descansos por equipo | 20 / 2      |
| Fechas / horas / campos desconocidos              | 4 / 16 / 13 |
| Goles confirmados / filas de goleadores           | 191 / 33    |

Primera y Tercera tienen 14 jornadas y 56 partidos cada una, con 36 resultados y programación futura. La Copa añade 12 partidos de grupo y dos emparejamientos de semifinal, sin cuadro completo ni avance automático. Total del contrato: 539 registros, cinco fases y dos grupos.

## Coherencia y procedencia

Para cada división se genera una clasificación publicada sintética usando `calculateStandings` de B01 hasta jornada 9. Se verifica PJ/V/E/D, GF/GC/DG y puntos. Cada pareja de segunda se enfrenta exactamente una vez por sentido; cada jornada tiene 5 partidos y un descanso, con los 11 participantes cubiertos una sola vez. No hay duplicados dirigidos ni un rival ficticio para representar un descanso.

Los goleadores son nombres expresamente ficticios y acumulados: en las publicaciones originales sus goles por equipo suman los GF de resultados confirmados. No prueban alineaciones, eventos de gol ni identidad global de jugadores. La segunda queda provisional por los tres aplazados dentro del corte; no se rellenan resultados para cerrar la tabla.

La fuente es `fixture:src/adapters/representative-synthetic.ts#v1`, observación sintética fija 2026-11-30T12:00:00Z; B02 conserva evidencia y localizador por registro. Esta fecha representa el escenario propio y no una consulta a un portal. Publicada sintética y cálculo sobre sintéticos siguen siendo conceptos diferentes aunque coincidan sus valores en esta muestra. A conserva su discrepancia publicada deliberada.

Pruebas: unitarias del generador, integración real que importa dos veces y compara todas las filas de A/B antes/después, auditoría de la base local en [data-integrity.json](validation/b03-1/data-integrity.json). Esta última vuelve a calcular desde filas leídas de PostgreSQL, verifica todos los campos de la tabla y los totales de goleadores.

## Extensión B05 del adaptador, versión 2

El mismo contrato v1 y fuente conservan identidades deportivas y calendario; el adaptador pasa a versión 2 y genera **552 registros**, frente a los 539 de B03.1/B04. Se añaden 13 registros (una publicación y doce filas) y se actualizan ocho valores de ranking/nombres/fecha en una base con la demostración anterior. B02 conserva antes/después y evidencia. Los 531 registros restantes, incluidos partidos y tablas, no cambian; A/B permanecen fuera del lote.

Primera tiene 24 filas disponibles, segunda 33 y tercera una publicación reciente parcial de 12 filas entre seis equipos. Se conserva la publicación anterior de tercera con 24 filas, situada a las 11:00 del mismo día sintético para distinguirla de la selección de las 12:00. No se suman ambas publicaciones. La selección conserva posiciones originales, incluidas lagunas, y atribuye solo parte de los goles conocidos. Los dos equipos sin filas no reciben ceros ficticios.

Las tres divisiones incluyen dos jugadores distintos llamados Álex Cerezo con identidades propias y equipos diferentes, más Alejandro de la Fuente del Olivar como nombre largo. Segunda contiene una posición no informada. Se mantienen los goles de las filas originales, empates y totales colectivos. La Copa y B siguen sin estadísticas individuales. El esquema no acredita cobertura exhaustiva: la interfaz lo explica incluso cuando la demostración cubre todos los goles conocidos.

`verify-scorers.ts` lee PostgreSQL y comprueba totales atribuidos por equipo no superiores a los GF del mismo corte publicado y posiciones conservadas al filtrar; [evidencia B05](validation/b05/data-integrity.json). No consulta fuentes externas ni deriva autores de los resultados colectivos en la aplicación.

## Extensión B06, versión 3

Mantiene la fuente y las 552 identidades de B05; añade 46 registros y actualiza 16. Conserva los 222 partidos de liga, sus resultados y rankings. La observación del escenario ampliado es 2026-12-05T10:00:00Z. Las fechas son ficticias, sin consultas a Estadi.

Copa conserva sus dos grupos de cuatro y doce encuentros, ahora finalizados con fechas de noviembre. Publica una tabla por grupo, contrastada con B01. Ocho participantes reutilizan sus inscripciones en fase eliminatoria. La información configurada permite a los cuatro de cada grupo pasar a cuartos en este escenario; no se ejecuta esa regla automáticamente.

Cuartos, semifinales y final contienen siete cruces y ocho encuentros: una eliminatoria de ida/vuelta (incluye 0–0), otra decidida por penaltis, un aplazado, un pendiente, dos semifinales con plazas sin resolver y final sin participantes/fecha/hora/campo. Hay dos clasificados publicados y cinco sin confirmar. Ningún marcador asigna un clasificado automáticamente. No se infiere que las estructuras reales de Copa coincidan con esta muestra.

Se añaden dos reconocimientos sintéticos (MVP sin posición/valor y porteros con posición/valor/unidad), cuatro documentos HTML propios, tres publicaciones del comité (información, comunicado y resolución), tres sanciones ficticias (Copa con jornada/equipo, liga con jugador ficticio, general sin destinatario/estado) y un contacto ficticio con todos los campos. Ninguna sanción genera puntos. El dominio `.example`, el teléfono y la dirección se identifican como ficticios; no son canales operativos.

`createB06OrganizationExample` añade a A únicamente una normativa disciplinaria general, sin inventar sanciones individuales, y a B otra normativa y contacto con campos opcionales omitidos. Sus datos deportivos, puntos, temporadas e IDs originales permanecen. La base E2E y las pruebas PostgreSQL cargan esos ejemplos mediante B02, sin ramas por organización en los lectores o componentes.

Los cinco archivos `public/examples/*.html` prueban la apertura de documentos y enlaces informativos. No son copias de reglamentos, imágenes o documentos de Estadi. [B06_REPORT](B06_REPORT.md) registra las rutas, comprobaciones y límites.
