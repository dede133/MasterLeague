# Extracción y actualización local B07

Este documento es la referencia operativa. [IMPORTS](IMPORTS.md) sigue siendo propietario del contrato JSON v1 y del motor transaccional. [DATA_SOURCES](DATA_SOURCES.md) conserva permisos e inventario; [B07_REPORT](B07_REPORT.md) registra resultados medidos y límites.

El flujo funciona sin servicios de pago, claves ni conexión externa para los fixtures. B08.1 probó una sola imagen pública de resultados por navegación ordinaria bajo una evaluación documentada del art. 134.1–3 para hechos objetivos no sustanciales; no hay licencia expresa del titular. El manifiesto de red de Estadi continúa bloqueado por `permission: pending` y `network: false`: esta prueba puntual no habilita el recolector HTTP ni extracciones posteriores.

## Etapas y archivos

`src/modules/extraction/` separa adquisición, parsers estructurados, OCR, normalización, orquestación y recuperación. `src/adapters/estadi-atletisme.ts` contiene únicamente inventario/configuración y controles específicos de esa fuente. El dominio y B02 no importan adaptadores.

1. Un manifiesto enumera recursos e identidades conocidas; no descubre automáticamente temporadas, reglas o equipos.
2. `check` verifica permisos, obtiene solo recursos permitidos y guarda contenido por SHA-256. Registra URL, tipo, comprobación/cambio, ETag, Last-Modified, estado y errores en `state.json`.
3. `discover` enumera enlaces/imágenes/iframes del HTML ya permitido. No sigue enlaces, concede permisos ni deduce endpoints de exportación.
4. `extract` produce filas originales con recurso, fila y región cuando existe. Conserva texto/TSV OCR y reutiliza extracción si contenido y configuración coinciden.
5. `normalize` aplica correspondencias explícitas, valida y genera `candidate.json` B02, `normalization.json` y plantilla de revisión.
6. `preview` reutiliza B02 READ ONLY en PostgreSQL y combina sus hallazgos con los de extracción. Guarda un informe local; READ ONLY se refiere a la base, no al directorio de trabajo.
7. `apply` exige identidad explícita del revisor, ausencia de errores/revisiones pendientes y candidato idéntico al recalculado. B02 revalida y aplica en su transacción.

`history/` conserva manifiestos, extracciones, revisiones y normalizaciones por hash. `reports/` conserva resultados de aplicación. Los datos originales no se editan para corregir OCR. La trazabilidad importada incluye hash del recurso, fila/región y hash de revisión. La retención y copia de estos archivos locales corresponde al operador; no hay servicio de backup.

## Ejecutar una publicación sintética

Con dependencias instaladas, PostgreSQL local y migraciones aplicadas:

```powershell
npm run extract:fixtures
npm run extract -- check fixtures/extraction/scenario/v1/manifest.json .local/b07-demo
npm run extract -- extract fixtures/extraction/scenario/v1/manifest.json .local/b07-demo
npm run extract -- normalize fixtures/extraction/scenario/v1/manifest.json .local/b07-demo
npm run extract -- inspect .local/b07-demo
npm run extract -- preview fixtures/extraction/scenario/v1/manifest.json .local/b07-demo
npm run extract -- apply fixtures/extraction/scenario/v1/manifest.json .local/b07-demo --by operador-local
```

Solo el último comando modifica la base. Preview/apply leen `DATABASE_URL` del entorno o `.env`, sin imprimirla. El fixture crea `extraccion-demo`, independiente de A/B y Liga del Parque. No usarlo para fusionar una organización ya creada por otro seed.

Para las publicaciones 2 y 3, repetir check → extract → normalize → inspect → preview → apply sustituyendo `v1` por `v2` y después `v3`, **con el mismo directorio de trabajo**. La identidad externa de cada partido permanece estable. Consultar `/o/extraccion-demo/2026-27/torneo/resultados`, `/calendario`, `/clasificacion` y `/goleadores`. La aplicación debe estar arrancada contra esa misma base; las pruebas usan bases temporales que desaparecen al terminar.

Repetir exactamente una publicación produce `unchanged` en B02 y reutiliza la extracción. Una corrección modifica campos informados; no borra el historial. Para una nueva publicación de ranking debe configurarse una nueva identidad de snapshot y su corte; una corrección de ese mismo snapshot puede reutilizarla. No derivar IDs de posición, nombre, URL o marcador.

## Comandos

| Comando                                                                     | Resultado                                                    |
| --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `npm run extract -- inventory`                                              | Inventario de rutas B00 de Estadi, sin peticiones            |
| `npm run extract -- init-estadi .local/estadi.json`                         | Manifiesto preparado, bloqueado por defecto                  |
| `npm run extract -- discover MANIFEST WORKDIR`                              | Enlaces del HTML obtenido por check, sin seguirlos           |
| `npm run extract -- check MANIFEST WORKDIR`                                 | Comprobación local o HTTP autorizada, condicional            |
| `npm run extract -- check MANIFEST WORKDIR --full`                          | Descarga permitida sin validadores HTTP para auditar cambios |
| `npm run extract -- extract MANIFEST WORKDIR`                               | Filas originales, caché y plantilla de revisión              |
| `npm run extract -- normalize MANIFEST WORKDIR [--review REVIEW]`           | Validación y JSON B02 revisable                              |
| `npm run extract -- inspect WORKDIR`                                        | Estado y advertencias/errores persistidos                    |
| `npm run extract -- preview MANIFEST WORKDIR [--review REVIEW]`             | Plan B02 sin escritura en PostgreSQL                         |
| `npm run extract -- apply MANIFEST WORKDIR --by NOMBRE [--review REVIEW]`   | Aplicación explícita transaccional                           |
| `npm run extract -- rollback-plan MANIFEST WORKDIR --run UUID [--out FILE]` | Propuesta de compensación acotada                            |
| `npm run extract -- rollback-apply MANIFEST WORKDIR --run UUID --by NOMBRE` | Revalida y aplica compensación                               |

Salida JSON; para evitar cabeceras npm usar `node --import tsx scripts/extract.ts ...`. Códigos: 0 operación correcta, 2 hallazgos bloqueantes/revisión o informe B02 bloqueado, 1 excepción/configuración/archivo. Inspeccionar también `status` y hallazgos: no confundir un `check` correcto con una importación aplicada. Los códigos de la CLI B02 original se mantienen distintos, descritos en IMPORTS.

## Configuración mínima y normalización

`src/modules/extraction/contracts.ts` es el esquema estricto. Los manifiestos de `fixtures/extraction/scenario/` son ejemplos completos reproducibles. Admiten:

- Organización/fuente B02, autorización, registros bootstrap para jerarquía y correspondencias estables.
- Recursos `csv`, `html-table`, `records-json` o `image`; tipo calendario/resultados/clasificación/goleadores o registros genéricos B02. El tipo de entidad, columnas y conversiones se declaran, no se infieren.
- CSV con delimitador configurado, comillas y saltos; UTF-8 o Windows-1252 explícitos. Las celdas vacías conservan ausencia/desconocido según campo; `~` indica clear explícito únicamente en el staging tabular. No es una ampliación del JSON B02.
- HTML identificado por conjunto de cabeceras, tolerando envoltorios, orden y espacios. Dos tablas candidatas, cabeceras ausentes/duplicadas, celdas combinadas o anchos inconsistentes causan error. No hay ejecución JavaScript ni selectores por posición del DOM.
- Registros JSON nativos del contrato B02 para documentos, comité, sanciones, contacto, reconocimientos y resto de entidades; CSV/HTML genérico con `recordType`, `defaults`, `fieldTypes`, referencias y mapas literales. Esto no acredita una estructura HTML real de Estadi.
- Ámbito explícito de competición/fase/grupo, equipos/alias, jornadas/campos y partidos conocidos. Fechas ISO o día/mes/año completo según configuración; no se completa el año. Marcadores enteros, 0 distinto de vacío. Nombres originales conservados; solo alias exactos normalizados, sin fuzzy matching.

Una fuente Google Sheets puede alimentar CSV o HTML **si se autoriza el recurso exacto y se configura su formato**. No se generan variantes de exportación, se enumeran gid ni se accede a API privada. Los documentos se representan por referencia autorizada: no existe extractor de texto PDF ni descarga/redistribución documental automática.

## Revisión local

Hallazgos: `information` (contexto), `warning` (discrepancia conservada), `error` (bloqueo) y `review` (dato pendiente de revisión). Se detectan referencias desconocidas/ambiguas, calendarios incompatibles, duplicados, fechas/marcadores inválidos, recursos incompletos y errores del contrato/dominio. Las cifras publicadas no se reemplazan por las calculadas. Una suma de goles individuales superior a los GF colectivos bloquea únicamente cuando existen ámbito y corte explícitamente comparables.

**Todo OCR, toda fuente oficial y todo recurso marcado `requireReview` requieren decisión por fila**, cualquiera que sea su confianza. Una cifra errónea pero plausible puede superar las reglas: la validación no certifica que el marcador coincida con los píxeles.

Copiar `review-template.json` a un archivo propio, identificar al revisor y fecha y cotejar cada fila con el original. Mantener el `fingerprint` exacto. Decisiones: `confirm`, `correct` con celdas literales y motivo, o `exclude` con motivo. Excluir no borra registros previamente importados. Una revisión no puede introducir columnas desconocidas, decisiones repetidas ni arreglar referencias mediante aproximación.

```json
{
  "version": 1,
  "fingerprint": "COPIAR_EL_DE_LA_PLANTILLA",
  "reviewer": "operador-local",
  "reviewedAt": "2026-12-05T12:00:00Z",
  "decisions": [
    {
      "resource": "results",
      "row": "1",
      "action": "correct",
      "cells": { "homeGoals": "2" },
      "reason": "Cotejo visual con la celda original"
    }
  ]
}
```

Es un fragmento ilustrativo: cada fila requerida debe tener decisión y los identificadores deben coincidir con la plantilla concreta. Ejecutar normalize, preview y apply con el mismo `--review`. Si cambia contenido/configuración, regenerar y revisar el nuevo fingerprint. Editar el candidato o la extracción original invalida la promoción.

## OCR local y evaluación

Un solo motor: Tesseract mediante `tesseract.js` 7, modelo inglés local `@tesseract.js-data/eng` 1.0.0 y preprocesado Sharp. Funciona en Windows/Node sin ejecutable nativo ni Python. El paquete de idioma se instala con npm; no se descargan modelos durante extracción ni se usan APIs externas. No se han evaluado modelos catalán/español.

El operador calibra filas/columnas y regiones en el manifiesto. Se admite recorte, escalado, grises y umbral opcional. Se conservan confianza y región; no se corrigen nombres o números por probabilidad. El modo por celdas mejora el baseline de tabla completa, pero no alcanza precisión suficiente para aplicación desatendida. Alternativa práctica: obtener un CSV autorizado o transcribir/revisar localmente la tabla; conservar referencias al original y usar las mismas validaciones.

```powershell
npm run extract:fixtures
npm run extract:benchmark -- --table
npm run extract:benchmark
node --import tsx scripts/extraction-structured-benchmark.ts
npm run test:extract
npm run test:update
```

El generador produce ocho imágenes propias (cuatro tablas, resolución normal y JPEG degradado), valores esperados y tres publicaciones estructuradas. Métricas exactas y tiempos de esta máquina en [evidencias](validation/b07/README.md). No equivalen a precisión sobre Estadi ni a una medición de tiempo humano.

## Permisos, cambios y fallos

Para usar el recolector HTTP real se exige permiso declarado de fuente y referencia de base legal/licencia, red explícita, lista exacta de URLs y revisión de condiciones/robots con URL y hash. El operador debe evaluar que esa base cubre obtención, procesamiento y persistencia; declararla no acredita licencia ni crea derechos. La muestra B08.1 se adquirió puntualmente fuera del recolector, mediante una URL enlazada, y no habilita los manifiestos bloqueados. Cambiar hashes para eludir un cambio legal no es una revisión válida.

El código comprueba de nuevo los textos de condiciones y robots, respeta exclusiones por agente/ruta y rechaza redirecciones, credenciales en URL y HTTP remoto. El adaptador Estadi limita hosts/rutas y excluye también rutas codificadas prohibidas. Los fixtures solo pueden declararse sintéticos con URI local o loopback, no mediante una etiqueta sobre una URL real.

Límites: 50 recursos explícitos, 8 MiB por recurso, 15 segundos HTTP, intervalo remoto de 1,5 segundos por origen, 20 millones de píxeles, 30 segundos por imagen, 200 filas/20 columnas por rejilla y límite B02 de 2 MiB/5.000 registros para el JSON. No hay rastreo recursivo, carga masiva ni cola. Se aceptan PNG/JPEG/WebP; no SVG/PDF como imagen OCR.

La misma URL puede cambiar; se comparan hashes tras obtenerla. Una URL distinta con bytes idénticos reutiliza extracción. ETag/Last-Modified permiten evitar transferencia; 304 sin caché provoca reintento sin condición. Los validadores son declaraciones del servidor: usar `--full` para auditar un ETag incorrectamente inmutable. Un 404 marca retirado; 500/timeouts marcan inaccesible; errores y último hash quedan conservados. Ninguno elimina datos deportivos ni permite promover silenciosamente una versión antigua tras fallo de un recurso requerido. Reparar disponibilidad/configuración, repetir check/extract y revisar.

Cada directorio tiene bloqueo exclusivo; ante cierre abrupto, comprobar que no queda proceso activo antes de retirar manualmente su lock. No borrar cachés/historial para resolver una discrepancia sin inspeccionarla.

B02 garantiza atomicidad de PostgreSQL, no una transacción conjunta entre base y filesystem. Si el proceso cae después del commit y antes del informe local, consultar el lote con B02 `show`/preview y repetir la misma aplicación: B02 revalida e impide duplicados. PostgreSQL y su historial aceptado son la autoridad; `lastApplied` local puede quedar retrasado. La interfaz muestra la última importación aceptada de la organización, **no** fecha de publicación de la fuente ni comprobación de red.

## Recuperación y futura programación

La recuperación compensa solo el último lote aceptado de organización/fuente cuando contiene actualizaciones y los valores actuales coinciden con sus after-images. Rechaza creaciones, nuevas vinculaciones/alias, cambios de metadatos o modificaciones posteriores. Reutiliza el registro de entidades y B02 dentro de transacción/bloqueo por organización. No borra filas ni historia y no revierte altas de nuevos snapshots/documentos. Revisar rollback-plan antes del comando explícito rollback-apply. Para otros casos elaborar un parche correctivo nuevo con B02, sin eliminar históricos.

Posteriormente el Programador de tareas de Windows podría ejecutar check/extract/normalize semanalmente, con directorio fijo, Node instalado, permisos de archivo limitados y salida JSON guardada. Un código distinto de 0 exigiría inspección local. Preview/revisión/apply continuarían siendo pasos explícitos del operador. B07 no instala tareas, cron, servicios cloud, notificaciones ni ejecución automática de apply.
