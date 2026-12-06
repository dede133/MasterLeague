# Fuentes, permisos y prueba de extracción

## Ensayo B08.1 — muestra objetiva y puntual (2026-12-05)

El usuario delimitó un uso exclusivamente personal/local, no comercial, y autorizó una prueba de una sola jornada. Se consultó el [art. 134 consolidado del RDL 1/1996 en BOE](https://www.boe.es/buscar/act.php?id=BOE-A-1996-8930&lang=es&p=20220330&tn=0): el apartado 1 regula la extracción/reutilización de partes no sustanciales por un usuario legítimo; el apartado 2 prohíbe perjudicar la explotación normal o intereses legítimos, y el apartado 3 declara nulo cualquier pacto contrario a esa disposición. El apartado 4 mantiene a salvo derechos sobre el contenido de la base. El artículo no se trata como licencia general ni como permiso para obras de terceros.

La lectura de [condicionsdus](https://www.estadiatletisme.cat/condicionsdus) conserva una cláusula de uso para necesidades propias/no comerciales y restringe los actos no autorizados salvo que estén legalmente permitidos; el texto mezcla referencias a `cemvallirana.cat` y Estadi. No se obtuvo licencia expresa del titular. La prueba se realizó bajo una evaluación operativa limitada de los apartados 134.1–3 para hechos objetivos no sustanciales, sin copiar ni almacenar diseño, código, contenido gráfico o datos personales. No es asesoramiento ni conclusión jurídica general sobre otros usos.

Se navegó desde [segunda división](https://www.estadiatletisme.cat/2a) a [resultados](https://www.estadiatletisme.cat/resutlats2a), se seleccionó solo la imagen enlazada a Jornada 1 y se cotejaron cinco filas. La imagen se obtuvo una vez a una ubicación temporal únicamente porque la vista web y el navegador de esta sesión no podían mostrar sus píxeles. Se borraron el original y el recorte después de la inspección; permanecen el hash, el JSON de importación, las correcciones y capturas de la aplicación en `.local/estadiatletisme-jornada1/`, excluido por Git. No se solicitaron calendario, clasificación ni otras jornadas, ni se consultaron rutas excluidas. Robots reutiliza el chequeo B07 del mismo día; su hash está en `docs/validation/b07/source-review.json`.

No se invoca esta evaluación para extracción masiva, repetida/sistemática, actualización programada, otras competiciones, documentos, imágenes como contenido importado, ni datos personales. Detalle de método, resultados y límites: [B08.1](B08_1_REPORT.md).

Registro histórico del estado tras B02: B00 y B01 aceptados por el usuario. En ese momento no se habían repetido consultas a las fuentes ni incorporado datos deportivos reales. La prueba B08.1 no concede licencia expresa ni cambia los límites de extracción futura. Los fixtures de `src/db/fixtures.ts` y las muestras JSON de `fixtures/imports/` son propios y sintéticos, distintos del espécimen histórico de esta investigación. El adaptador local B02 transforma esos fixtures sin descargar contenido.

## Alcance de la inspección

Consulta del 2026-12-04. Directorio inicial vacío. Primero se solicitó `robots.txt` y se abrió el portal para localizar las condiciones del pie; se leyeron esas condiciones antes de continuar con las páginas deportivas. La herramienta web falló con algunas URL; la lectura HTTP pública con la biblioteca estándar de Python devolvió las respuestas indicadas abajo. Un fallo de la herramienta no se ha tratado como un 404 del sitio.

Se leyeron páginas públicas individualmente, con pausas de 1,5 segundos en los recorridos y sin concurrencia de peticiones al origen. Solo se conservaron metadatos de investigación: rutas, referencias a recursos, tablas e incrustados. No se descargaron imágenes deportivas, PDFs ni el contenido de Google Sheets. No hubo login, envío de formularios, exploración de endpoints ni acceso a rutas excluidas.

[Inventario JSON](research/source-inventory.json): evidencia de las respuestas observadas y referencias concretas de imagen. No es una copia del sitio ni garantiza su estado futuro. Se omiten recursos decorativos comunes y enlaces ajenos al fútbol. La inspección está limitada al HTML servido y al sitemap; no se ejecutó el sitio ni se inspeccionaron llamadas dinámicas prohibidas.

## Acceso y reutilización

- [robots.txt](https://www.estadiatletisme.cat/robots.txt) respondió 200, `text/plain`. Excluye `/ajax.php`, `/backup.php`, `/pasarella.php`, `/api/`, `/ckcm/`, `/doc/personals/`, `/ical/` y `/lib/`. No se consultaron esas rutas. Robots no acredita licencia de uso.
- Las [condiciones enlazadas desde el pie](https://www.estadiatletisme.cat/condicionsdus) reservan derechos y restringen reproducción, transformación y explotación sin autorización. **Decisión conservadora del proyecto:** no incorporar contenido deportivo real ni documentos hasta acreditar autorización suficiente. No es una conclusión sobre qué derechos amparan cada hecho deportivo.
- El [sitemap](https://www.estadiatletisme.cat/sitemap.xml) respondió 200, `application/xml`. Robots anuncia la variante HTTP sin `www`; se consultó su equivalente HTTPS. Permitió descubrir rutas relevantes sin recorrer las páginas internas o de gestión que también anuncia.
- `/avislegal` y `/condicions`, presentes en el sitemap, respondieron 200; se inventariaron sus metadatos. Su contenido detallado y la relación entre avisos quedan pendientes. No se ha deducido de ellos un permiso adicional.
- No se ha localizado una licencia abierta, exportación deportiva autorizada o API pública reutilizable. `/api/` y `/ajax.php` no son candidatos que se puedan probar: están excluidos por robots.

Para trabajar con datos reales: obtener autorización sobre extracción, conservación, transformación y publicación, alcance temporal, documentos, marcas y datos de jugadores; preferir un CSV/XLSX facilitado por la organización. No se ha contactado con terceros.

## Inventario completo de páginas relevantes localizadas

Base de las rutas relativas: `https://www.estadiatletisme.cat`. «200» indica respuesta final HTML, no validez del contenido deportivo. Las imágenes se contaron como referencias `<img>` de `/img/album/`; no se verificó su descarga, dimensiones o contenido.

| Ruta | Respuesta/destino | Función y formato observado |
| --- | --- | --- |
| [/f7](https://www.estadiatletisme.cat/f7) | 200, misma ruta | Principal, información HTML, enlaces a divisiones/copa/destacados y dos PDF |
| `/1a` | 200, misma ruta | Portada de primera, navegación por iconos y enlaces |
| `/calendari1a` | 200, misma ruta | Calendario, 5 referencias JPG |
| `/resultats1a` | 200, misma ruta | Resultados, 9 referencias JPG |
| `/classificacio1a` | 200, misma ruta | Clasificación, 1 referencia JPG |
| `/golejadors1` | 200, misma ruta | Goleadores, 1 referencia JPG |
| [/2a](https://www.estadiatletisme.cat/2a) | 200, misma ruta | Portada de segunda, navegación por iconos y enlaces |
| [/calendari2a](https://www.estadiatletisme.cat/calendari2a) | 200, misma ruta | Calendario, 5 referencias JPG |
| [/resutlats2a](https://www.estadiatletisme.cat/resutlats2a) | 200, misma ruta | Resultados, 9 referencias JPG; se conserva la errata real de la URL |
| [/classificacio2a](https://www.estadiatletisme.cat/classificacio2a) | 200, misma ruta | Clasificación, 1 referencia JPG |
| `/golejadors2` | 200, misma ruta | Goleadores, 1 referencia JPG |
| `/3a` | 200, misma ruta | Portada de tercera, navegación por iconos y enlaces |
| `/calendari3a` | 200, misma ruta | Calendario, 5 referencias JPG |
| `/resultats3a` | 200, misma ruta | Resultados, 9 referencias JPG |
| `/classificacio3a` | 200, misma ruta | Clasificación, 1 referencia JPG |
| `/golejadors3` | 200, misma ruta | Goleadores, 1 referencia JPG |
| [/copa](https://www.estadiatletisme.cat/copa) | 200, misma ruta | Fase de grupos anunciada en portal; sin imágenes de álbum, tablas o iframe en el HTML inspeccionado; contenido competitivo no acreditado |
| [/copa2](https://www.estadiatletisme.cat/copa2) | 200, misma ruta | Cruces, iframe de Google Sheets publicado; URL exacta en inventario |
| `/copa3` | Final 200 en `/home` | Enlace de jugadores destacados; no entrega la página esperada |
| `/reglament` | 200, misma ruta | Referencia a PDF de competición diferente del enlazado desde `/f7` |
| [/comite](https://www.estadiatletisme.cat/comite) | 200, misma ruta | Referencia a PDF del comité |
| `/sancions` | 200, misma ruta | Referencia a reglamento disciplinario; no acreditadas resoluciones individuales |
| `/zamora3` | Final 200 en `/home` | Ruta del sitemap; no entrega tabla de porteros |
| `/contacte2` | 200, misma ruta | Contacto HTML y formulario POST; no enviado |
| `/lestadi` | 200, misma ruta | Información general del recinto |
| `/campsfutbol7` | 200, misma ruta | Información de campos y referencia fotográfica JPG |
| `/ubicacio` | 200, misma ruta | Ubicación HTML con iframe de Google Maps; no solicitado |
| `/home` | Observado como destino | Inicio general del recinto, no sustituye destacados ni porteros |
| `/condicionsdus` | 200 | Condiciones examinadas |
| `/avislegal`, `/condicions` | 200 cada una | Otras páginas legales del sitemap; análisis detallado pendiente |
| `/robots.txt`, `/sitemap.xml` | 200 cada una | Restricciones de rastreo y descubrimiento de rutas |

También se localizaron enlaces globales de cookies, privacidad, instalaciones, noticias, acceso, alta, cesta, actividades y redes sociales. No son funciones deportivas añadidas a V1. `/ensmovem` y `/espais2` son enlaces informativos auxiliares, no inspeccionados; no se siguieron rutas de cuenta, compra, administración o recuperación de contraseña. El formulario de contacto apunta a `/contacte2/enviarContacte`; no se consultó ese destino.

### Documentos localizados, no descargados

| Página de origen | Referencia exacta | Observación |
| --- | --- | --- |
| `/f7` | `/doc/pagines/33_Reglament-de-competicio-vigent.pdf` | Enlace rotulado como vigente |
| `/f7` | `/doc/pagines/39_Reglament-disciplinari-vigent.pdf` | Enlace rotulado como vigente |
| `/reglament` | `/doc/pagines/34_REGLAMENT-DE-COMPETICIO.pdf` | No asumir equivalencia con el 33 |
| `/comite` | `/doc/pagines/35_COMITE-DE-COMPETICIO.pdf` | Disponibilidad y contenido del PDF pendientes |
| `/sancions` | `/doc/pagines/36_REGLAMENT-DISCIPLINARI.pdf` | No asumir equivalencia con el 39 ni lista de sanciones |

La extensión sugiere PDF, pero no se ha comprobado MIME, accesibilidad, contenido textual/escaneado, fecha ni vigencia de los cinco recursos.

## Datos disponibles y volumen

| División | Calendario | Resultados | Clasificación | Goleadores | Equipos, jugadores, jornadas y partidos |
| --- | --- | --- | --- | --- | --- |
| Primera | 5 JPG referenciados | 9 JPG referenciados | 1 JPG referenciado | 1 JPG referenciado | No determinados |
| Segunda | 5 JPG referenciados | 9 JPG referenciados | 1 JPG referenciado | 1 JPG referenciado | No determinados |
| Tercera | 5 JPG referenciados | 9 JPG referenciados | 1 JPG referenciado | 1 JPG referenciado | No determinados |

Son 16 referencias por división en estas cuatro páginas, 48 en total. No representan 16 jornadas, 16 conjuntos independientes o una temporada completa. No se contaron las portadas ni los iconos en esta tabla. El HTML de estas páginas no contiene tablas deportivas ni iframes: el texto de navegación no permite recuperar las filas numéricas. El contenido de las imágenes sigue sin verificarse.

No se han verificado temporada deportiva activa, histórico, fechas de partidos, nombres/variantes de equipos, cifras de clasificación, descansos ni reglas deportivas. Los formatos reales de fecha/hora de las imágenes quedan pendientes; **no** se atribuye al origen el formato del ejemplo sintético. No hay un selector histórico identificado en los enlaces inspeccionados; eso no demuestra ausencia de temporadas anteriores.

En copa hay una fuente potencialmente estructurada: el iframe `docs.google.com/spreadsheets/d/e/.../pubhtml` con `gid=1463788845` en `/copa2`. Publicación web no equivale a licencia. No se abrió la hoja ni se probaron variantes CSV, otros `gid` o API. Su accesibilidad, temporada, estructura y volumen permanecen pendientes.

## Prueba de viabilidad limitada

Se aplicó la alternativa sintética prevista en B00 debido a las restricciones de reutilización. No se ejecutó extracción sobre imágenes reales de segunda división. Herramientas locales comprobadas: Python disponible; `tesseract` no localizado en PATH y módulos Pillow/`pytesseract` no disponibles en el Python inspeccionado. No se instalaron dependencias ni se configuraron servicios de pago o claves externas.

| Método | Evaluación realizada | Fiabilidad, repetibilidad y coste |
| --- | --- | --- |
| OCR local | Comprobación de disponibilidad; ejecutable no localizado en PATH | Candidato de bajo coste operativo y ejecución repetible; calidad real desconocida. No se ha medido precisión ni tiempo |
| Visión | Lectura directa por el agente de un PNG propio | Permitió leer la muestra sencilla; sin benchmark ni segunda lectura independiente. No demuestra calidad con JPG reales |
| Transcripción verificada | JSON cotejado visualmente con el PNG | Revisa todas las filas y cifras de la muestra; tiempo manual, escalabilidad no medida |
| Combinación | Transcripción asistida por visión más comprobaciones deterministas | Ensayada en datos sintéticos. Recomendación provisional: OCR local como borrador futuro, revisión visual obligatoria y conciliación antes de promover datos |

La imagen [synthetic-source.png](research/synthetic-source.png), creada con [render-synthetic.ps1](research/render-synthetic.ps1), contiene una segunda división **ficticia** con tres equipos, tres partidos programados, dos resultados y tres filas de clasificación. El agente abrió el PNG y comparó fechas, participantes, descansos y las 25 cifras deportivas de resultados/clasificación con [la transcripción JSON](research/second-division.synthetic.json). Es una sola revisión asistida por visión, no una doble validación humana. Fuente y localizadores de sección/fila acompañan cada registro; campos desconocidos son `null` o se enumeran como pendientes.

El [verificador sin red](research/verify-sample.py) produjo [validation-report.json](research/validation-report.json): 15 comprobaciones satisfechas sobre identidades, duplicados, correspondencia calendario/resultados, fechas, descansos y coherencia de estadísticas. Hay un partido sin resultado y tres descansos explícitos. PJ=V+E+D y las puntuaciones de la tabla transcrita cuadran con la regla ficticia 3/1/0. Los cálculos conservan su condición sintética.

El espécimen contiene dos hallazgos deliberados y relacionados: Azul publica GF=3 frente a GF calculado=2; la suma publicada GF=4 difiere de GC=3. El JSON conserva el 3 original y el informe calcula el 2 por separado. El script considera esperados estos hallazgos; su salida correcta no significa ausencia de discrepancias.

Para demostrar viabilidad real tras autorización: elegir una imagen de calendario, una de resultados y una de clasificación de un mismo corte de segunda; registrar hash/fecha/localizadores, medir tiempo y errores de OCR frente a transcripción independiente, revisar el 100% de equipos, fechas y cifras críticas y mantener dudas como pendientes. Si las imágenes no bastan o sus cortes temporales difieren, no forzar conciliación. No automatizar publicación hasta reproducir ese ensayo satisfactoriamente.

## Inconsistencias y límites observados

1. `/resutlats2a` tiene una errata pero funciona y está enlazada. No sustituirla por una URL deducida.
2. Destacados y la ruta de porteros redirigen al inicio; no basta con comprobar el estado final 200.
3. Dos pares de reglamentos tienen rutas diferentes. No se ha probado que sus contenidos o vigencias difieran.
4. Grupos de copa no aporta tablas/imágenes/iframe en el HTML inspeccionado; datos pendientes, sin afirmar que la competición no exista.
5. La página de sanciones enlaza una normativa, sin lista individual acreditada. No fabricar expedientes a partir del título.
6. Varias imágenes se referencian por HTTP desde páginas HTTPS. No se descargaron ni se comprobó su comportamiento en navegador.
7. El aviso legal contiene referencias a otro sitio, `cemvallirana.cat`; no se interpreta esa incoherencia editorial como permiso de uso.

No se ha podido comprobar ninguna discrepancia **deportiva real**: identidades y alias, duplicados, calendarios frente a resultados, jornadas pendientes, descansos, V/E/D, GF/GC y clasificación oficial frente a resultados quedan pendientes. Las comprobaciones sintéticas no cierran esas tareas.

## Revisión B07 — 2026-12-05

Se reutilizó el inventario B00 de 27 rutas, sin repetir la descarga de páginas deportivas. Se consultaron únicamente `/condicionsdus` y `/robots.txt`: las restricciones de reutilización permanecen; no consta autorización suficiente para transformar/persistir información deportiva, imágenes, documentos o la hoja incrustada. Accesibilidad pública y ausencia de bloqueo robots no equivalen a permiso.

[source-review.json](validation/b07/source-review.json) conserva fecha, estados, hashes y exclusiones, sin copiar contenido deportivo. `scripts/research-estadi-b07.ts` permite repetir esa comprobación manual limitada. No se abrió la hoja Google, se descargaron JPG/PDF deportivos ni se probaron endpoints o variantes de exportación en B07. Las redirecciones y formatos deportivos siguen siendo observaciones históricas B00, no comprobaciones actuales de contenido.

El adaptador preparado `src/adapters/estadi-atletisme.ts` se entrega con permiso pendiente y red desactivada. Inventaría HTML de navegación, referencias JPG, documentos y la hoja publicada, pero no declara fiables sus filas deportivas no examinadas. El motor común admite CSV/HTML tabular/JSON configurados y OCR local de regiones; se verificaron exclusivamente con fixtures propios. Documentos/comité/sanciones/contacto pueden entrar como exportación estructurada o transcripción revisada; no existe parser PDF ni un parser verificado de cada página real.

B07 sí mide OCR local sobre ocho imágenes originales y tres publicaciones estructuradas, ampliando la prueba sintética B00 sin resolver sus pendientes reales. Resultados, herramientas y límites en [B07_REPORT](B07_REPORT.md); operación y controles de permiso en [EXTRACTION](EXTRACTION.md). No extrapolar esas métricas a Estadi.

## Alcance B08.2 — demo privada (2026-12-05)

Se revisaron las condiciones vigentes, `/2a` y sus enlaces públicos de calendario, resultados y clasificación. La página de resultados muestra rótulos hasta Jornada 10; no se volvieron a abrir imágenes ni a transcribir datos en esta revisión. B00 ya registra múltiples imágenes de calendario/resultados y tablas de clasificación y goleadores por división. La cobertura de una temporada completa supondría una extracción mucho mayor y posiblemente sustancial del conjunto de datos; no se presume que la muestra B08.1 lo autorice. El artículo 134 LPI protege expresamente partes no sustanciales para usuarios legítimos y mantiene límites frente al perjuicio a la explotación normal. Esta documentación no decide si la base reúne los requisitos de protección ni si el usuario satisface todos los requisitos legales.

Para continuar con segunda división completa, y luego otras divisiones/Copa, queda pendiente autorización escrita que cubra obtención, transformación, almacenamiento local y exhibición en demo privada, o exportación estructurada entregada por los organizadores con ese permiso. Alcance y campos concretos en [B08.2](B08_2_REPORT.md). La prueba B08.1 sigue limitada a cuatro resultados de una jornada y no se amplía por esta nueva meta.
