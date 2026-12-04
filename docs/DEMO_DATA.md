# Demostración representativa — Liga del Parque

Datos propios y ficticios. Referencia visual de B03.1 y siguientes bloques, sin validez deportiva oficial ni relación con datos de Estadi. Generador: `src/adapters/representative-synthetic.ts`; salida versionada: `fixtures/imports/representative.json` (contrato B02 v1).

## Reproducir

Tras levantar PostgreSQL y ejecutar migraciones y seed original:

```powershell
npm run demo:generate
node --import tsx scripts/import.ts validate fixtures/imports/representative.json
node --import tsx scripts/import.ts preview fixtures/imports/representative.json
npm run demo:import
node --env-file=.env --import tsx scripts/verify-representative.ts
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

Los goleadores son nombres expresamente ficticios y acumulados: sus goles por equipo suman los GF de resultados confirmados. No prueban alineaciones, eventos de gol ni identidad global de jugadores. La segunda queda provisional por los tres aplazados dentro del corte; no se rellenan resultados para cerrar la tabla.

La fuente es `fixture:src/adapters/representative-synthetic.ts#v1`, observación sintética fija 2026-11-30T12:00:00Z; B02 conserva evidencia y localizador por registro. Esta fecha representa el escenario propio y no una consulta a un portal. Publicada sintética y cálculo sobre sintéticos siguen siendo conceptos diferentes aunque coincidan sus valores en esta muestra. A conserva su discrepancia publicada deliberada.

Pruebas: unitarias del generador, integración real que importa dos veces y compara todas las filas de A/B antes/después, auditoría de la base local en [data-integrity.json](validation/b03-1/data-integrity.json). Esta última vuelve a calcular desde filas leídas de PostgreSQL, verifica todos los campos de la tabla y los totales de goleadores.
