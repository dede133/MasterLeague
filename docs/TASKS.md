# Tareas y estado

Actualizado: 2026-12-04. **B00, B01, B02 y B03.1 aceptados; B03 revisado. B04 implementado para revisión. B05 no iniciado.**

## B00

- [x] Investigación, inventario, muestra sintética y documentación entregados y aceptados.
- [ ] Autorización de reutilización de datos, imágenes, documentos y marcas.
- [ ] Extracción real y comparación OCR/visión/transcripción sobre material autorizado.
- [ ] Validación de datos deportivos, formatos de fechas, alias, reglas, temporada, histórico y volúmenes.
- [ ] Contenido/vigencia de PDFs y relación entre referencias, copa, destacados y sanciones individuales.

El detalle histórico permanece en [B00_REPORT](B00_REPORT.md) y [DATA_SOURCES](DATA_SOURCES.md). Ningún ensayo sintético resuelve los pendientes reales.

## B01 implementado y verificado

- [x] Aplicación mínima, dominio determinista, PostgreSQL/Drizzle, restricciones e índices.
- [x] Fixtures y seed repetible de dos organizaciones, múltiples estructuras y temporadas.
- [x] Catálogo provisional, pruebas y documentación entregados.
- [x] Usuario acepta B01 y autoriza B02.

Evidencia histórica: [B01_REPORT](B01_REPORT.md). Se mantienen sin sustituir sus fixtures, funciones de dominio o pruebas.

## B02 implementado y verificado

- [x] Contrato JSON v1 estricto y limitado, validado con Zod; creaciones y parches parciales.
- [x] Omisión, desconocido y clear diferenciados sin ceros o eliminaciones implícitas.
- [x] Identidades de fuente y alias explícitos con ámbitos de organización/competición.
- [x] Nombres normalizados sin fuzzy matching; ambigüedades bloqueantes.
- [x] Plan sobre estado combinado, claves naturales e integridad deportiva B01.
- [x] Preview READ ONLY sin escrituras, incluidos metadatos.
- [x] Apply revalida en SERIALIZABLE; UUID de partido estable al corregir hora o marcador.
- [x] Atomicidad verificada con un fallo SQL deliberado después de una escritura anterior.
- [x] Repetición exacta sin cambios en ninguna fila ni otro lote; hash conocido no evita revalidación.
- [x] Procedencia por registro, antes/después, contrato original y consulta del resultado.
- [x] Migración 0003: dos tablas auxiliares y ampliación de fuentes/lotes existentes.
- [x] Adaptador local que reutiliza B01 y 16 ejemplos JSON sintéticos.
- [x] CLI validate/preview/apply/show verificada en PostgreSQL temporal propio.
- [x] Pruebas unitarias e integración B01/B02 ejecutadas; detalle en [B02_REPORT](B02_REPORT.md).
- [x] Typecheck, lint, formato, build y Playwright finalizados; resultados y límites registrados en el informe.
- [x] Usuario acepta B02 y autoriza B03, con prioridad en el producto visible.

## Límites deliberados

Sin scraper, OCR/IA externa, extracción real, cron, cola, sincronización periódica, interfaz administrativa, autenticación, permisos multiusuario ni despliegue. B03 incorpora el sistema visual inicial y vistas deportivas resumidas. Los documentos y sanciones individuales siguen reservados para B06.

Carga en memoria por organización, sin benchmark a gran escala; no se renombra una organización/fuente ni se reubican jerarquías estables mediante este importador. Los errores sin organización/fuente previa se devuelven sin crear padres para conservar un informe. Una autorización declarada en JSON no es verificación jurídica.

## B03 implementado para revisión

- [x] Dirección compacta y legible confirmada por el usuario; sistema y componentes en [DESIGN_SYSTEM](DESIGN_SYSTEM.md).
- [x] Inicio de organización, resumen de competición, división/fase y grupo, partidos y tabla publicada resumida desde PostgreSQL.
- [x] Rutas dinámicas, selectores de organización/temporada/competición/fase/grupo y estados no disponibles sin sustitución silenciosa.
- [x] Dos marcas configurables; mismos componentes, ninguna condición deportiva por organización o división.
- [x] Navegación móvil, foco, salto al contenido y pruebas de aislamiento, estados, nulos y nombres largos.
- [x] Capturas reales de 390/768/1440 y estrés a 360 en [validación B03](validation/b03/README.md).
- [x] Comprobaciones y revisión visual detalladas en [B03_REPORT](B03_REPORT.md).
- [x] Revisión funcional/visual de B03; el usuario pide B03.1 antes de B04.

## B03.1 implementado y aceptado

- [x] Organización en menú de cabecera, temporada discreta y enlaces directos de divisiones/competiciones desde PostgreSQL.
- [x] Grupos/fases, navegación horizontal con scroll, rail lateral y barra móvil con iconos y destinos reales.
- [x] Filas deportivas densas, agrupación por fecha/jornada, marcadores destacados, escudos SVG originales y procedencia secundaria accesible.
- [x] Tablas compactas con hasta 12 filas y avisos visibles derivados del ámbito/corte y de incoherencias aritméticas publicadas.
- [x] Liga del Parque mediante contrato/motor B02, generación determinista y lectura real: segunda 11 equipos, 22 jornadas, 110 partidos, 22 descansos, 42 resultados, 3 aplazados y 65 pendientes.
- [x] Primera/tercera, Copa mínima, dos campos, tablas coherentes y goleadores ficticios; A/B sin cambios destructivos.
- [x] 47 unitarias,48 PostgreSQL y12 Playwright; typecheck, lint, formato y build. Detalle y límites en [B03_1_REPORT](B03_1_REPORT.md).
- [x] Capturas reales en 390/768/1440/1920, comparativas con B03 y revisión independiente: [evidencias](validation/b03-1/README.md).
- [x] Revisión y aceptación visual del usuario de B03.1; autorización de B04.

## B04 implementado para revisión

- [x] Calendario y resultados diferenciados con componentes compartidos, jornadas anterior/siguiente/directa, límites, filtro de equipo y temporada completa agrupada.
- [x] Parámetros de URL validados dentro del contexto; recarga, atrás/adelante, enlaces de resumen, pestañas y accesos móviles conectados.
- [x] Fecha/hora/campo desconocidos, estados, aplazados en su jornada original, 0–0 y descansos explícitos con evidencia.
- [x] Clasificación completa publicada por defecto, cálculo B01 separado y vigente según resultados, puntos/reglas/ajustes configurados, posiciones compartidas y provisionalidad.
- [x] Comparación B01, diferencias originales consultables, corte y fecha/cobertura contextualizados; sin tablas de liga en eliminatorias.
- [x] Tabla con desplazamiento interno y columnas esenciales fijas en móvil/tablet; ajustes menores de navegación y concordancia sin rediseño.
- [x] Pruebas unitarias, PostgreSQL y navegador ampliadas; E2E usa una base efímera propia e incluye estados vacíos y temporada sin disputar sin alterar A/B/C de trabajo.
- [x] Capturas y comprobaciones individuales en [B04_REPORT](B04_REPORT.md) y [revisión B04](validation/b04/README.md).
- [x] 56 unitarias, 51 PostgreSQL y 21 Playwright; typecheck, lint, formato y build correctos. Revisión visual independiente «ship» en los cuatro tamaños y navegación de comprobación sobre el build local.
- [ ] Revisión y aceptación del usuario de B04 antes de B05.

## Siguiente bloque propuesto, sin iniciar

B05: goleadores completos por ámbito y temporada, empates, ausencias y procedencia, reutilizando la navegación deportiva para todas las divisiones. Mantener por separado publicada y calculada donde exista evidencia para ambas; no inferir goleadores desde marcadores. Los permisos y la validación con datos reales continúan pendientes.
