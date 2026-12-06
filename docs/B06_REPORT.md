# B06 — Copa e información de competición

2026-12-05. **B06 implementado y validado para revisión**, sobre datos propios y sintéticos. Se conserva el sistema visual B03.1/B04/B05; la revisión profunda de UX/UI corresponde a B09. Sin commits, pushes, publicación ni despliegue. B07 no iniciado.

## 1. Estado de B05 comprobado

Se revisaron AGENTS, README, requisitos, TASKS, ROADMAP, DATA_SOURCES, inventario B00 e informes B00–B05, junto al estado local y sus cambios sin commit. [B05_REPORT](B05_REPORT.md) registra 64 unitarias, 54 PostgreSQL y 31 Playwright, typecheck/lint/formato/build correctos. Se comprobaron los componentes, lectores, contrato y pruebas implementados. No había alcance funcional B05 pendiente de implementación; faltaba la revisión del usuario. La nueva petición autoriza expresamente continuar tras esta comprobación, sin atribuir una aceptación visual adicional no expresada.

Los cambios locales B05 se conservaron. Sus tests permanecen; la única expectativa deportiva histórica de Copa se actualiza de una plaza de grupo a «Ganador cuartos A», acorde al nuevo escenario. La prueba de teclado espera al contenido SSR antes de pulsar Tab, conservando las aserciones de orden/foco. Las 31 regresiones anteriores y las seis pruebas B06 pasan juntas sobre producción local.

## 2. Funcionalidades implementadas

- Composición de liga, grupos, eliminatorias o combinación mediante competiciones/fases existentes. Navegación de fases, grupos y apartados según formato/datos; no existe un subsistema de Copa.
- Grupos con participantes, calendario/resultados y tablas publicadas/calculadas B04 por grupo, manteniendo reglas y procedencia. Información de acceso a fases posteriores solo si está configurada.
- Cruces por rondas configurables, número variable de participantes y encuentros, ida/vuelta, plazas pendientes, fecha/hora/campo desconocidos, estados y penaltis. Clasificado publicado opcional; sin inferencia desde goles, penaltis, orden ni posición.
- Rankings/reconocimientos publicados con nombre, jugador, equipo, puesto, valor/unidad y ámbito/procedencia. Sin votos, perfiles globales ni valoraciones calculadas. Navegación oculta si no hay publicaciones adicionales.
- Documentación de competición, disciplina, normativa específica y otros documentos: título, descripción, ámbito, fecha, versión/enlace y procedencia. Apertura funcional de HTML propio; no se presupone PDF ni vigencia por nombre.
- Comité con información, comunicados y resoluciones, fechas y documentos/enlaces asociados. Sin flujos internos.
- Sanciones estructuradas con campos opcionales, filtros conjuntos GET por competición/equipo/jornada, URL persistente y limpieza. También funciona una organización con documentos disciplinarios sin sanciones estructuradas. No se crean ajustes de puntos.
- Información y contacto configurable: descripción, contacto, email/teléfono enlazados, dirección, web, horario y enlaces cuando consten; instalaciones desde el modelo existente. Sin formulario de contacto externo.

## 3. Modelo y justificación

Migración nueva `0004_safe_unicorn.sql`, sin editar migraciones anteriores. Se añaden seis tablas, cada una necesaria para una publicación o relación solicitada:

| Tabla/cambio                            | Responsabilidad                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `ties`                                  | Agrupar partidos de una fase/ronda, etiqueta/orden, encuentros previstos y clasificado publicado |
| `matches.tie_id/leg`                    | Relacionar los encuentros existentes sin duplicarlos; número único por cruce                     |
| `matches.home_penalties/away_penalties` | Mantener penaltis separados del marcador ordinario                                               |
| `stages.qualification`                  | Texto publicado opcional sobre acceso a fases posteriores                                        |
| `documents`                             | Referencias autorizadas, categoría, descripción, ámbito, fecha, versión y evidencia              |
| `bulletins`                             | Información y publicaciones del comité, texto y referencias asociadas                            |
| `sanctions`                             | Información disciplinaria publicada; destinatarios/jornada/estado/documento opcionales           |
| `recognitions`                          | Rankings o reconocimientos genéricos, sin forzar goles ni datos numéricos                        |
| `organization_info`                     | Una ficha opcional de contacto por organización, con evidencia                                   |

Las nuevas tablas usan FK compuestas de organización; cruces/partidos mantienen fase/ronda/participación. CHECK, unicidades y triggers diferidos verifican cantidades, fase eliminatoria, miembros del cruce, clasificado y compatibilidad temporal/competitiva de documentos y sanciones. Las claves de fuente incorporan los tipos nuevos. El dominio acepta encuentros diferenciados por cruce/número y conserva el rechazo de duplicados ordinarios B01. Se mantienen los ajustes de puntos originales e independientes. [ARCHITECTURE](ARCHITECTURE.md#extensión-b06) es propietario del diseño técnico.

## 4. Contrato de importación

Extensión aditiva del contrato JSON v1: seis tipos nuevos y campos opcionales, sin nuevas dependencias. Se conservan archivos B02 anteriores, omisión/null/clear, identidad estable, alias, previa de solo lectura y apply transaccional. Las publicaciones admiten ámbito temporal/competitivo opcional; los contactos son de organización. No hay descarga, carga de archivos ni sincronización.

La validación opera sobre el estado combinado, también al corregir un encuentro de un cruce ya publicado. Se rechazan clasificados ajenos al cruce, penaltis incompletos, encuentros repetidos/excesivos, documentos ajenos o jornadas incompatibles. [IMPORTS](IMPORTS.md#extensión-compatible-b06) contiene campos, reglas y semántica de parches.

## 5. Datos sintéticos

[DEMO_DATA](DEMO_DATA.md#extensión-b06-versión-3) es la referencia: Parque pasa de 552 a 598 registros, 46 nuevos/16 actualizados/536 conservados en la base local. Mantiene partidos y tablas de las divisiones. Copa: dos grupos de cuatro, doce resultados, dos tablas; siete cruces en tres rondas, ocho encuentros eliminatorios, dos clasificados explícitos y cinco pendientes. Incluye ida/vuelta, 0–0, penaltis, aplazado y plazas desconocidas.

Cuatro documentos, tres publicaciones del comité, tres sanciones ficticias, dos reconocimientos y contacto ficticio. A añade un documento disciplinario, sin inventar resoluciones individuales. B añade otro documento y una ficha con email, dejando otros campos ausentes. Los datos deportivos originales A/B y su ajuste de puntos permanecen.

Reproducción después de migrar y ejecutar seed: `npm run demo:generate`, preview B02 del fixture y `npm run demo:b06`. Solo datos propios; ninguna nueva consulta a Estadi ni copia de sus recursos.

## 6. Rutas funcionales

Base general: `/o/:organizacion/:temporada`. Las fases/grupos conservan sus UUID leídos desde PostgreSQL; no se fijan en componentes.

| Ruta                                                                                                                                        | Función                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `/o/liga-del-parque/2026-27/copa`                                                                                                           | Acceso a fases y apartados de Copa                                           |
| `…/copa/:faseId/:grupoId`                                                                                                                   | Resumen y equipos del grupo                                                  |
| `…/copa/:faseId/:grupoId/calendario`                                                                                                        | Jornadas/calendario del grupo                                                |
| `…/copa/:faseId/:grupoId/resultados`                                                                                                        | Resultados/estados del grupo                                                 |
| `…/copa/:faseId/:grupoId/clasificacion?tabla=calculada`                                                                                     | Tabla B04 por grupo                                                          |
| `…/copa/cruces` o `…/copa/:faseId/cruces`                                                                                                   | Rondas y eliminatorias                                                       |
| `…/copa/destacados`                                                                                                                         | Reconocimientos publicados                                                   |
| `/o/liga-del-parque/2026-27/documentos`                                                                                                     | Reglamentos y documentos                                                     |
| `/o/liga-del-parque/2026-27/comite`                                                                                                         | Información y publicaciones del comité                                       |
| `/o/liga-del-parque/2026-27/sanciones`                                                                                                      | Información disciplinaria, con parámetros `competicion`, `equipo`, `jornada` |
| `/o/liga-del-parque/2026-27/informacion`                                                                                                    | Información y contacto                                                       |
| `/o/demo-a/a-2099/sanciones`                                                                                                                | Caso de documentos disciplinarios sin sanciones estructuradas                |
| `/o/demo-b/b-2098/informacion`                                                                                                              | Contacto con campos opcionales                                               |
| `/examples/competicion.html`, `/examples/disciplina.html`, `/examples/copa.html`, `/examples/resolucion.html`, `/examples/informacion.html` | Archivos propios enlazados                                                   |

Los sufijos informativos también funcionan con base de organización, competición, fase o grupo: la documentación depende de su organización/temporada/competición; no se le atribuye un ámbito de grupo inexistente. Los sufijos son segmentos reservados de navegación. La disponibilidad de sanciones incluye normativa disciplinaria, sin equipararla a una lista de expedientes. Se han retirado los placeholders B06.

## 7. Resultado individual de pruebas

| Comprobación          | Resultado                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------ |
| Typecheck             | Correcto: Next typegen y TypeScript estricto                                               |
| Lint                  | Correcto, cero warnings                                                                    |
| Formato               | Correcto: Prettier                                                                         |
| Build                 | Correcto: Next 16.5.0, rutas SSR dinámicas                                                 |
| Unitarias             | 68 correctas; incluye las 64 anteriores                                                    |
| PostgreSQL            | 64 correctas; incluye las 54 anteriores y diez B06                                         |
| Playwright            | 37 correctas sobre build de producción; 31 anteriores y seis B06                           |
| Migración local       | Aplicada correctamente                                                                     |
| Importación local     | Parque 46 creados/16 actualizados/536 sin cambios, cero errores; A +1 y B +2, cero errores |
| Repetición local      | Parque 598 sin cambios; A 1 y B 2 sin cambios; cero errores o nuevos registros             |
| Esquema/migración     | Desde vacío probado; generación posterior sin cambios de esquema pendientes                |
| Integridad local      | Dos grupos sin diferencias con B01, siete cruces y ajuste −1 original de A conservado      |
| HTTP producción local | Nueve rutas con respuesta 200 y organización correcta                                      |

La suite PostgreSQL verifica migraciones desde vacío, extensión sobre B05, repetición sin modificar evidencia/lotes, grupos publicados frente a B01, datos opcionales, procedencia, aislamiento, corrección parcial y restricciones SQL. La suite de navegador cubre los nuevos flujos, enlaces de documentos, filtros/reload, vacíos A/B, plazas/penaltis y regresiones anteriores. [Capturas funcionales B06](validation/b06/README.md).

Primera ejecución de navegador: detectó codificación incorrecta de textos nuevos y una carrera entre filtros independientes. Se corrigieron los textos y se agruparon los filtros en un envío GET. Se actualizaron aserciones nuevas que leían una URL antes de la navegación o buscaban el estado en la fila en lugar del indicador; no se relajaron expectativas deportivas. Otra ejecución quedó bloqueada por junctions de Turbopack dentro del sandbox Windows; se ejecutaron navegador/build fuera del sandbox como en B04/B05, sin cambiar permisos globales.

En desarrollo se observó una interrupción de streaming de Next durante la edición. La pasada final usa `npm run test:e2e:production`: mismas pruebas y base efímera propia, dos workers y `next start`. En ese modo se corrigió la espera de la prueba de teclado a que aparezca el contenido SSR, antes de pulsar Tab. **37/37 en la ejecución completa final**, sin reintentos configurados, pruebas omitidas o filtrado de errores JS. Los intentos fallidos anteriores no se cuentan como superados.

[Integridad de PostgreSQL local](validation/b06/data-integrity.json), generada por `node --env-file=.env --import tsx scripts/verify-b06.ts`; [HTTP del build local](validation/b06/production-smoke.json), generado con el servidor en 3001 y `node scripts/verify-b06-http.mjs`. Las capturas B06 de la ejecución final muestran las seis pantallas a 390 y 1440, con regresiones anteriores a 768/1920 y estrés a 360. Se inspeccionaron las doce capturas funcionales, sin abrir una iteración estética. El detector de diseño se ejecutó una vez: avisos orientativos de CSS/tokens, sin bloqueantes; no se amplió el alcance para refinar estilos.

## 8. Limitaciones y deuda técnica

La autorización, extracción real y validación deportiva de Estadi siguen pendientes. No se abrieron hojas de Google, imágenes o PDF restringidos; ni se resolvió la vigencia de los dos pares de reglamentos distintos identificados en B00. Cobertura funcional sintética no equivale a paridad de contenido real.

El cuadro usa columnas de rondas y listado vertical móvil, sin conectores gráficos, agregados automáticos ni motor de avance. Las etiquetas de plazas son texto publicado, no relaciones que propaguen ganadores. Se admite clasificado publicado con base en decisión de organización; no se sustituye por un cálculo. No se implementan bye automáticos de Copa, reglas de goles visitantes, votaciones, valoraciones o estadísticas avanzadas.

Una publicación es un registro público trazable y corregible, sin CMS ni selector histórico de todas sus revisiones. La evidencia/lotes B02 conservan antes/después. La vigencia documental no está modelada como decisión automática; se muestra como no acreditada. Contactos, direcciones y dominio `.example` del fixture son ficticios, no canales operativos. Las referencias de archivos autorizados se incorporan manualmente; no hay upload.

Lecturas en memoria por organización, sin paginación o benchmark masivo; triggers diferidos revisan los registros relacionados de la organización. La muestra sirve para funcionalidad, no acredita escalabilidad. Chromium y tamaños simulados; sin auditoría WCAG exhaustiva, lectores de pantalla físicos, Safari/Firefox ni dispositivos físicos. No se realiza una auditoría estética B09.

## 9. Inventario comparativo con Estadi

Estado de **capacidad de la plataforma**, comprobada con sintéticos. Evidencia del portal original en [DATA_SOURCES](DATA_SOURCES.md) y [source-inventory.json](research/source-inventory.json), sin atribuirle contenido deportivo no leído.

| ID / función original                            | Estado                              | Implementación / límite                                                                               |
| ------------------------------------------------ | ----------------------------------- | ----------------------------------------------------------------------------------------------------- |
| F01 Principal `/f7`                              | Implementada                        | Inicio de organización, competiciones y enlaces dinámicos                                             |
| F02 Navegación divisiones                        | Implementada                        | Misma navegación configurable, temporadas y ámbitos                                                   |
| F03 Calendarios de tres divisiones               | Implementada                        | B04, jornadas, equipo, desconocidos, descansos                                                        |
| F04 Resultados de tres divisiones                | Implementada                        | B04, estados y marcadores, sin ceros inventados                                                       |
| F05 Clasificaciones                              | Implementada                        | Publicada/calculada separadas, corte, evidencia y discrepancias                                       |
| F06 Goleadores                                   | Implementada                        | B05, posiciones publicadas/por goles, filtros, búsqueda y procedencia                                 |
| F07 Tres divisiones                              | Implementada                        | Misma lógica para las tres, A/B y otras dimensiones                                                   |
| F08 Copa `/copa`, grupos                         | Implementada                        | Grupos, equipos, tablas y encuentros; datos reales no acreditados en B00                              |
| F09 Cruces `/copa2`, hoja incrustada             | Implementada                        | Rondas/varios encuentros/penaltis/plazas/clasificados publicados; sin leer la hoja restringida        |
| F10 Destacados `/copa3`                          | Implementada                        | Ranking/reconocimiento genérico condicional; el enlace original redirigía al inicio                   |
| F11 Reglamento competición                       | Implementada                        | Documentos/enlaces con versión, ámbito y evidencia; diferencia entre referencias 33/34 real pendiente |
| F12 Reglamento disciplinario                     | Implementada                        | Misma capacidad; diferencia entre referencias 39/36 real pendiente                                    |
| F13 Comité `/comite`                             | Implementada                        | Información, comunicados/resoluciones y documentos; PDF original no descargado                        |
| F14 Sanciones `/sancions`                        | Implementada                        | Documentos y registros opcionales; B00 solo acreditó normativa, no expedientes individuales           |
| F15 Información/contacto/instalaciones/ubicación | Implementada                        | Campos y enlaces opcionales; sin formulario ni mapa embebido obligatorio                              |
| F16 Temporadas                                   | Implementada                        | A/B, varias temporadas, aislamiento; histórico original no acreditado                                 |
| F17 Importación                                  | Parcial                             | JSON local, contratos y trazabilidad implementados; adaptador/extracción real pendiente de permiso    |
| F18 Actualización                                | Parcial                             | Parches e idempotencia B02; automatización, recuperación y reversión B07 pendientes                   |
| Ruta porteros `/zamora3`                         | No aplicable como estadística nueva | Redirigía al inicio; mecanismo genérico disponible si se publica un ranking permitido                 |
| Formulario original de contacto                  | No aplicable                        | V1 usa canales/enlaces; no se integra un servicio externo ni se envían formularios                    |
| Cuenta, compra, actividades y redes del recinto  | No aplicable                        | Fuera del portal deportivo V1                                                                         |
| Reutilización y conciliación deportiva real      | Pendiente                           | Requiere autorización suficiente y ensayo real revisado; ninguna muestra sintética lo resuelve        |

## 10. Propuesta concreta para B07 — sin iniciar

Tras revisión y nueva autorización: preparar actualización recuperable sobre los contratos existentes. Primero definir fuentes/formatos permitidos y alcance de autorización; si faltan, probar con archivos propios. Incorporar detección de cambio por contenido/hash, registro de intentos y última aplicación correcta, conservación del último lote válido ante error de lectura/red/OCR, revisión de diferencias y reversión acotada del último lote sin duplicar identidades ni efectos disciplinarios. Verificar dos ejecuciones iguales, una corrección, un error recuperable y reversión en base temporal.

La extracción automática de Estadi requiere permiso y respeto de las exclusiones B00; no se deben enumerar endpoints, acceder a API privadas o asumir autorización de una hoja publicada. No se inicia scraping, programación periódica, panel completo ni B07 en esta entrega.
