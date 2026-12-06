# B08.1 — Ensayo de extracción real e integración privada

**Estado: muestra puntual completada para revisión.** Se trabajó con el alcance personal, privado, local y no comercial indicado por el usuario. No se afirma licencia expresa del titular. El tratamiento de esta muestra se basó en una evaluación operativa limitada del art. 134.1–3 del RDL 1/1996; esta no es una opinión jurídica general. No se inició B09. No hubo commits ni pushes.

## Recursos procesados

Se navegó por la página pública [`/2a`](https://www.estadiatletisme.cat/2a), se siguió su enlace a [`/resutlats2a`](https://www.estadiatletisme.cat/resutlats2a) y se abrió únicamente la imagen enlazada a **Jornada 1**: `/img/album/element_332_cat_5161.jpg`. No se consultaron calendario, clasificación ni otras jornadas. El selector de resultados muestra jornadas 1–10.

La imagen JPEG medía 78.950 bytes; SHA-256 `69fca8965155b895ccd4b2ff5a93c4dfdce7b22ed98af5e1eeb21ae6c3c35a43`. Se necesitó descargar una copia temporal para verla porque el visor web solo identificó el enlace y la interfaz de navegador de esta sesión no estaba disponible. El original y el recorte temporal se borraron después del cotejo. No están en el repositorio ni en el JSON de importación. La única evidencia visual retenida es la captura de la aplicación con los datos importados, dentro de `.local`, excluida por Git.

## Alcance legal operativo

La página de [condiciones del sitio](https://www.estadiatletisme.cat/condicionsdus) reserva derechos sobre contenido y menciona usos propios/no comerciales, además de usos legalmente permitidos. El art. 134.1 del [texto consolidado del BOE](https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930&lang=es&p=20220330&tn=0) contempla partes no sustanciales para el usuario legítimo con independencia del fin; el apartado 2 mantiene la obligación de no perjudicar la explotación normal ni intereses legítimos, y el 3 invalida pactos contrarios. No se utilizó esa regla para copiar la obra gráfica: solo se retuvieron hechos deportivos objetivos de cuatro filas para una prueba local. Los derechos que pudieran existir sobre la imagen o el resto de contenidos no se evalúan aquí. No se afirma autorización expresa del titular ni se generaliza este alcance a otras jornadas o recursos.

Se reutilizó el inventario B00 y el chequeo de `robots.txt` de B07 del mismo día, registrado con hash en `docs/validation/b07/source-review.json`. Ninguna URL excluida se solicitó y no se eludieron controles. La propiedad B02 `permission: authorized` registra en este único lote la base legal autoevaluada por el operador en `authorizationReference`; no representa una licencia del titular ni verificación legal automática.

## Método y precisión

Se ejecutó el OCR local Tesseract.js 7 de B07, con el modelo inglés ya instalado. Se probaron segmentación de tabla completa y segmentación por celdas con una rejilla calibrada manualmente. El resultado fue un borrador, no una importación automática:

| Campo comprobado                    |                                 Tabla completa |                   Celdas |                                                      Corrección humana final |
| ----------------------------------- | ---------------------------------------------: | -----------------------: | ---------------------------------------------------------------------------: |
| Nombres exactos (10 en las 5 filas) |                                           6/10 |                     6/10 |                8/8 exactos en los partidos importados, cotejados visualmente |
| Fechas                              | 5/5 tokens; asociación de filas débil al final |                      5/5 |                                   Las 4 fechas importadas quedaron cotejadas |
| Horarios                            |         5/5 tokens, ordenados de forma ambigua |              0/5 exactos |                           Los 4 horarios importados se cotejaron visualmente |
| Indicador jugado/no jugado          |                                     5/5 tokens | 2/5 exactos tras recorte |                             Se importaron solo los cuatro que indican jugado |
| Marcadores finalizados              |               3/4 exactos; `1-3` se leyó `1=3` |              0/4 exactos |                                                    4/4 cotejados visualmente |
| Campos                              |      Tokens leídos con artefactos de controles |               1/5 exacto | Visibles en la fuente; no importados por faltar la instalación de referencia |

Los cuatro partidos importados se contrastaron fila por fila con la imagen abierta y se corrigieron nombres/acentos, emparejamientos, horarios y el marcador confundido por OCR. La revisión de una persona frente a la misma fuente no constituye un ground truth independiente ni permite extrapolar precisión a otras imágenes. Tiempo local aproximado: menos de un minuto para la revisión manual, sin incluir integración y validación B02.

La quinta fila muestra `Jug: No` y no tiene marcador. Se excluyó porque la fuente no permite distinguir con seguridad entre pendiente y aplazado; no se le asignó un estado por inferencia. Las etiquetas `Pista 1/2` sí se leen, pero no se importaron: el modelo requiere asociarlas a una instalación concreta que esa tabla no identifica. La zona horaria `Europe/Madrid` se configuró por la localización del sitio, no porque la imagen la publique. La etiqueta de temporada local dice expresamente que la temporada original no está verificada.

## Contrato e importación

El JSON B02 v1 está en `.local/estadiatletisme-jornada1/import.json` (ignorado por Git para no versionar los datos reales). Se validó, se ejecutó preview y se revisaron las diferencias antes de apply:

- Preview: 33 registros propuestos, 0 errores, 0 advertencias y 0 discrepancias.
- Apply: 33 registros creados; organización y fuente independientes `estadi-atletisme-2a-sample`; sin alias automáticos.
- Incluye una temporada envolvente de muestra, competición/división/fase, una jornada, ocho equipos/participaciones y cuatro partidos finalizados. No incluye jugadores, fila ambigua, campos, clasificación, reglamentos ni otras jornadas.
- Las reglas de puntuación y desempate se dejaron desconocidas. No se atribuye el sistema 3/1/0 ni se genera una clasificación inferida.

Para representar reglas ausentes sin inventarlas, se añadió la migración `0005_right_clint_barton.sql`: los tres valores de puntos pueden quedar nulos, y solo se admite que los tres sean conocidos o los tres desconocidos. Con reglas desconocidas la aplicación no calcula ni muestra una tabla. Los resultados siguen disponibles. Esto es un cambio genérico de dominio/importación justificado por la fuente real, no una bifurcación de Estadi.

## Visualización y capturas

La muestra está en PostgreSQL local y se visualiza en:

`http://127.0.0.1:3000/o/estadi-atletisme-2a-sample/sample-dates-2026-j1/lliga-2a-sample-j1/resultados`

Clasificación: mismo contexto y `/clasificacion`; muestra que no hay reglas para calcularla y no presenta filas calculadas. Las cuatro tarjetas de resultado muestran la procedencia; el campo queda como “Campo pendiente”. Una comprobación Playwright local recorrió los cuatro partidos, confirmó sus marcadores, confirmó la ausencia de tabla calculada y verificó que el ancho de documento no excede 390 px.

Capturas locales (ignoradas por Git):

- `.local/estadiatletisme-jornada1/results-desktop.png`
- `.local/estadiatletisme-jornada1/results-mobile.png`

No se retuvieron capturas de la web de origen ni imágenes originales.

## Viabilidad y límites

Esta prueba demuestra que la inspección visual asistida puede rescatar una muestra que el OCR local no normaliza con fiabilidad suficiente. La revisión humana fue breve en cinco filas, pero los resultados por celda requieren cotejo; el OCR por sí solo no es adecuado para promoción automática. No se verificaron clasificación, regla de puntos, temporada formal, volumen de liga, otros datos de Copa ni correspondencia con el calendario. Tampoco se verificó independientemente cada valor con otra publicación.

Una actualización semanal no se evaluó ni se autoriza por esta muestra. Cada ampliación requeriría delimitar recursos y proporción; no se hará extracción repetida/sistemática sin revisión separada de alcance y de sus efectos sobre la explotación normal. La base legal aplicada aquí se circunscribe a esta prueba puntual; no cubre automáticamente temporada completa, otras divisiones, clasificación, Copa, documentos, rankings ni datos personales.

## Siguiente incorporación

Para completar la liga:

1. Verificar con una muestra adicional, tratada como un ensayo separado, si las imágenes de resultados mantienen el formato y si la revisión manual sigue siendo manejable.
2. Obtener por separado calendario y clasificación únicamente dentro del alcance proporcional y revisado. Resolver manualmente reglas de puntos, temporada, instalación/canchas y cualquier diferencia entre jornadas.
3. Importar las jornadas mediante B02 con claves estables, conservar `dateRaw` y procedencia por fila, y excluir estados ambiguos hasta confirmarlos.
4. Antes de extraer una división completa, Copa o programar recurrencia, volver a evaluar el alcance legal y técnico; esta prueba puntual no las incluye.

## Resultado individual de comprobaciones

| Comprobación                            | Resultado                                                                                                                                |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| OCR local sobre una imagen real puntual | Ejecutado; resultados por campo resumidos arriba; requiere revisión humana                                                               |
| Importación B02 validate                | Correcto, contrato v1 válido, 33 registros                                                                                               |
| Importación B02 preview                 | Correcto, 33 creaciones, sin errores, advertencias ni discrepancias                                                                      |
| Importación B02 apply                   | Correcto, 33 registros creados en organización independiente                                                                             |
| Typecheck                               | Correcto (`npm run typecheck`)                                                                                                           |
| Lint                                    | Correcto (`npm run lint`, cero advertencias)                                                                                             |
| Formato                                 | Correcto tras aplicar Prettier al informe y al contrato de dominio; `npm run format:check`                                               |
| Unitarias                               | 86/86 correctas (`npm run test`)                                                                                                         |
| Unitarias de extracción                 | 16/16 correctas (`npm run test:extract`)                                                                                                 |
| PostgreSQL / actualización              | 73/73 correctas (`npm run test:db`); incluyen integración e importaciones existentes                                                     |
| Build                                   | Correcto (`npm run build`)                                                                                                               |
| Playwright                              | 39/39 correctas (`npm run test:e2e:production`), Chromium, 2 workers; incluye rutas, aislamiento, móvil/escritorio y regresiones B04–B07 |
| Capturas local y responsive             | Generadas y revisadas; archivos ignorados por Git                                                                                        |

La extracción no se realizó con el recolector HTTP de B07; se reutilizó su OCR local y el contrato B02. Las pruebas automatizadas no requieren la web externa. El chequeo final confirma que `import.json` y ambas capturas locales están ignorados por Git.
