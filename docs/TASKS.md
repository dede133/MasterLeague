# Tareas y estado

Actualizado: 2026-12-05. **B00–B07 aceptados funcionalmente. B08/B08.1 implementados para revisión. B08.2 en curso; expansión amplia de datos reales pendiente de permiso/exportación suficiente.**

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

Sin extracción deportiva real autorizada, IA externa, cron, cola, sincronización programada, interfaz administrativa, autenticación, permisos multiusuario ni despliegue. B07 incorpora adquisición autorizada acotada y OCR local sujeto a revisión; no rastreo masivo. B06 incorpora documentos y sanciones publicadas; sin expedientes internos.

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

## B04 implementado y aceptado

- [x] Calendario y resultados diferenciados con componentes compartidos, jornadas anterior/siguiente/directa, límites, filtro de equipo y temporada completa agrupada.
- [x] Parámetros de URL validados dentro del contexto; recarga, atrás/adelante, enlaces de resumen, pestañas y accesos móviles conectados.
- [x] Fecha/hora/campo desconocidos, estados, aplazados en su jornada original, 0–0 y descansos explícitos con evidencia.
- [x] Clasificación completa publicada por defecto, cálculo B01 separado y vigente según resultados, puntos/reglas/ajustes configurados, posiciones compartidas y provisionalidad.
- [x] Comparación B01, diferencias originales consultables, corte y fecha/cobertura contextualizados; sin tablas de liga en eliminatorias.
- [x] Tabla con desplazamiento interno y columnas esenciales fijas en móvil/tablet; ajustes menores de navegación y concordancia sin rediseño.
- [x] Pruebas unitarias, PostgreSQL y navegador ampliadas; E2E usa una base efímera propia e incluye estados vacíos y temporada sin disputar sin alterar A/B/C de trabajo.
- [x] Capturas y comprobaciones individuales en [B04_REPORT](B04_REPORT.md) y [revisión B04](validation/b04/README.md).
- [x] 56 unitarias, 51 PostgreSQL y 21 Playwright; typecheck, lint, formato y build correctos. Revisión visual independiente «ship» en los cuatro tamaños y navegación de comprobación sobre el build local.
- [x] Revisión y aceptación funcional del usuario de B04; autorización de B05.

## B05 aceptado funcionalmente

- [x] Ranking completo disponible por competición/fase/grupo, publicado y ordenado por goles como vistas separadas, sin sobrescribir posiciones originales.
- [x] Filtro por equipo, búsqueda por nombre sin distinguir mayúsculas/acentos, URL compartible y posiciones conservadas al filtrar.
- [x] Homónimos y filas con clave de jugador compartida no se fusionan; equipo desconocido y posiciones no informadas explícitos.
- [x] Pestaña activa visible en móvil y resumen de tres filas solo cuando existen datos, manteniendo partidos y tabla como prioridades.
- [x] Misma lógica para las tres divisiones, grupos y temporadas; clasificación de liga omitida en la navegación de fases eliminatorias.
- [x] Demostración determinista de 552 registros mediante B02, con homónimos, nombre largo, posición desconocida y publicación parcial de tercera; partidos y tablas deportivas conservados.
- [x] Pruebas y revisión de capturas: [B05_REPORT](B05_REPORT.md). Ningún commit, push ni publicación de B05.
- [x] 64 unitarias, 54 PostgreSQL y 31 Playwright; typecheck, lint, formato y build correctos. Único ajuste material del revisor resuelto y build local comprobado en las tres divisiones.
- [x] Comprobación previa de B05 realizada; nueva petición del usuario autoriza continuar B06 tras verificar su implementación. No se atribuye aceptación visual adicional.

## B06 aceptado funcionalmente

- [x] Copa reutiliza competiciones/fases/grupos/partidos; tablas publicadas/calculadas B04 por grupo e información de acceso publicada opcional.
- [x] Rondas/cruces configurables, varios encuentros, estados, plazas pendientes, penaltis y clasificado publicado sin inferencia automática.
- [x] Rankings/reconocimientos genéricos condicionales, reglamentos/documentos, comité, sanciones/filtros y contacto opcional por organización.
- [x] Migración nueva, integridad/aislamiento y contrato v1 ampliado con parches e identidades estables. Las sanciones no generan ajustes de puntos.
- [x] Parque: 598 registros sintéticos; A/B incorporan ejemplos informativos propios sin sustituir sus datos deportivos.
- [x] Navegación B06 activada según datos/formato, sin placeholders de funcionalidades completadas.
- [x] 68 unitarias, 64 PostgreSQL y 37 Playwright sobre producción correctas; typecheck, lint, formato y build. Doce capturas funcionales inspeccionadas: resultados en [B06_REPORT](B06_REPORT.md).
- [x] Usuario acepta B05/B06 funcionalmente basándose en informes y autoriza B07; no implica autorización de reutilización de datos reales.

## B07 aceptado funcionalmente

- [x] Inventario B00 reutilizado; condiciones/robots revisados sin descargar material deportivo real. Permiso real aún pendiente.
- [x] CLI y etapas locales: descubrimiento sin seguimiento, obtención permitida, caché/hash/validadores, extracción, normalización, revisión, preview y apply B02.
- [x] CSV/HTML/JSON deterministas, errores de estructura explícitos y adaptador Estadi aislado/bloqueado por defecto.
- [x] Tesseract local Windows y ocho imágenes originales; precisión medida, sin promoción automática de OCR.
- [x] Revisión por fingerprint/fila, correcciones explícitas, evidencia original conservada y cuatro niveles de hallazgos.
- [x] Tres publicaciones en PostgreSQL temporal, IDs estables, repetición sin duplicados, fallos atómicos y aislamiento A/B/Parque.
- [x] Compensación del último lote limitado a actualizaciones verificables; último import aceptado visible por organización.
- [x] Operación, costes y límites en [EXTRACTION](EXTRACTION.md) y [B07_REPORT](B07_REPORT.md); evidencias en [validación](validation/b07/README.md).
- [x] 84 unitarias, 72 PostgreSQL y 38 Playwright correctas; typecheck, lint y build correctos. Revisión móvil/escritorio funcional sin cambios estéticos; formato final registrado en el informe.
- [x] Usuario acepta B07 como infraestructura validada sintéticamente; extracción real/OCR de Estadi pendientes.

## B08 implementado para revisión

- [x] Cuarta organización sintética incorporada por contrato v1/importador B02, con liga de ocho, 2 temporadas, puntos 4/2/0, sin Copa y color configurado.
- [x] Resultados parciales, aplazado, tabla publicada, sin goleadores, documento/contacto parcial; actualización posterior idempotente y aislada.
- [x] Eliminada asociación slug→color de la configuración visual compartida; la marca viene del registro de organización. Fixture A/B conserva sus colores como datos de prueba.
- [x] Guía de incorporación, auditoría de dependencias y matriz B00–B07 en [ONBOARDING_LEAGUE](ONBOARDING_LEAGUE.md), [B08_REPORT](B08_REPORT.md).
- [x] Typecheck, lint, formato y build correctos; 85 unitarias, 73 PostgreSQL y 39 Playwright correctas tras corregir la expectativa de B08.

## B08.1 implementado para revisión — muestra real puntual

- [x] Consultadas condiciones y art. 134 BOE; navegación ordinaria de `/2a` a una sola imagen de resultados, sin rutas excluidas ni extracción periódica. No se afirma licencia expresa del titular.
- [x] Original temporal borrado; datos y capturas reales solo en `.local/estadiatletisme-jornada1/`, ignorado por Git.
- [x] Tesseract local tabla/celdas evaluado; revisión visual de cinco filas; importados cuatro resultados confirmados. Fila sin marcador/`Jug: No` excluida por estado ambiguo.
- [x] JSON v1: validación, preview sin hallazgos y apply B02, 33 registros; organización independiente local.
- [x] Ajuste genérico para puntuación desconocida: migración 0005, no inferir clasificación; verificación de la página en escritorio/móvil con capturas locales.
- [x] Informe y fuentes: [B08_1_REPORT](B08_1_REPORT.md), [DATA_SOURCES](DATA_SOURCES.md); prueba acotada, no valida temporada completa ni otras fuentes.
- [x] Typecheck, lint, formato, 86 unitarias, 16 de extracción, 73 PostgreSQL, build y 39 Playwright de producción correctos; la página de muestra también se revisó en escritorio/móvil.
- [ ] Revisión del usuario antes de ampliar a más jornadas o divisiones.

## B08.2 — Demo privada de Estadi Atletisme

- [x] Reutilizado el inventario B00 y revisadas las condiciones vigentes y páginas de navegación de segunda división.
- [x] Conservada la importación real puntual B08.1: cuatro partidos finalizados, ocho equipos únicos, una jornada; disponible en la ruta local existente y con capturas en `.local/`.
- [x] Revaluado el alcance: una temporada completa de calendarios/resultados/clasificaciones puede constituir parte sustancial; B08.1 no cubre esa ampliación.
- [ ] Recibir autorización escrita del titular de la base/derechos pertinente para extraer y reutilizar el corte acordado, o exportación estructurada suministrada por los organizadores junto con permiso de uso en la demo local.
- [ ] Incorporar segunda división completa y, después, primera, tercera y Copa conforme al alcance autorizado; validar datos y publicar discrepancias.

Detalle y solicitud concreta de datos/autorización en [B08_2_REPORT](B08_2_REPORT.md). No hacer extracción repetida/sistemática ni importar datos personales mientras siga pendiente ese insumo.

## B09 propuesto, sin iniciar

Revisión funcional y visual final con permisos reales aún pendientes. No comenzar hasta revisión/aceptación de B08. Sin commits, pushes, publicaciones o despliegues.
