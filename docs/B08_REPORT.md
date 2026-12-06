# B08 — Reutilización, cuarta organización y cobertura

Fecha: 2026-12-05. B07 aceptado funcionalmente sobre sintéticos; autorización y OCR real de Estadi siguen pendientes. B08 implementado para revisión. No iniciar B09. Sin commits/push/publicación.

## 1. Auditoría de reutilización

Inspeccionados los módulos, adaptadores, configuración, lectores, contrato y pruebas. Fuera de tests/adaptadores/fixtures, el núcleo no contiene slugs, equipos, temporadas, cifras de jornadas/participantes, reglas deportivas ni formato impuesto por organización. Las consultas y las relaciones incluyen organización; selección de fase/competición/contexto valida el ámbito. Los tamaños 50 recursos, límites de archivo, valores de paginación y algoritmos son límites técnicos, no supuestos deportivos.

Se encontró `src/config/branding.ts` con colores de `demo-a`/`demo-b` por slug, además del color configurado en la base. Se eliminó esa rama y la portada ahora recibe el color desde datos de organización. La lista de organizaciones devuelve su branding. Los colores A/B viven en fixtures B01 y el púrpura de la cuarta liga en su importación. El contrato B02 valida el color como hexadecimal. Prueba unitaria cubre color permitido/rechazado y E2E mantiene comprobación de marca A/B.

Dependencias observadas que sí pertenecen a fixtures: A/B en `src/db/fixtures.ts`, escenarios Parque en `representative-synthetic.ts`, B06 demo, corpus y endpoints Estadi en adaptadores separados. La identidad sintética “Demo” depende del campo `dataKind`, no del nombre. No hay requisito de que existan Copa/rankings/documentos/sanciones; se filtran por datos. IDs específicos permanecen en fuentes sintéticas y no en lógica deportiva.

## 2. Dependencias específicas encontradas

La aplicación compartida no depende de organizaciones, números de divisiones/jornadas/participantes, 3/1/0, Copa ni identidad. Navegación, formato de cruces y tablas se calculan desde el modelo. Se mantienen los casos particulares confinados a generadores de prueba, `src/adapters/estadi-atletisme.ts` y manifiestos. No se encontró uso de credenciales en fuentes B08 ni URLs externas añadidas. El enlace de documento usa archivo propio ya versionado.

El importador original valida parámetros con Zod/UUID y scope, aplica límites y recorta la salida de errores CLI. Links públicos de documentos validan protocolos conforme al contrato B06. Next renderiza en servidor. La consulta de organizaciones es una lectura de catálogo; lecturas deportivas están acotadas por organización/fase. No se detectaron paquetes duplicados/no usados en el alcance revisado ni enlaces rotos reproducibles. Sin refactor general.

## 3. Cuarta organización sintética

`src/adapters/league-validation-synthetic.ts` genera JSON v1 por mecanismos ya existentes y se aplica con el motor B02. Datos: **Liga Laboratorio Norte**, ID `league-validation`, fútbol 8, dos temporadas (primavera/otoño de 2027), una competición/división de ocho equipos, puntos 4/2/0, desempates configurados, una instalación/pista, cuatro jornadas parciales y ocho encuentros con dos finalizados, uno aplazado y cinco pendientes. Incluye clasificación publicada de cuatro filas, sin goleadores, un documento propio y contacto ficticio parcial. Sin Copa, comité, sanciones o reconocimientos. Color `#8437b1` por configuración.

Inicio local: `http://127.0.0.1:3000/o/league-validation/spring-2027` (el puerto puede variar si Next lo encuentra ocupado). Vistas: `/o/league-validation/spring-2027/football-eight/calendario`, `/resultados`, `/clasificacion`, `/goleadores`; `/documentos` e `/informacion`. La portada `/` obtiene su acceso desde PostgreSQL.

La prueba PG aplica creación y actualización de un partido con el mismo external ID, repite el update (`unchanged`), verifica vistas y comprueba que las tres organizaciones previas conservan todas sus filas. No cambia esquema. E2E prepara la organización por B02; no hay fixture runtime especial en componentes.

## 4. Procedimiento reproducible

Ver [ONBOARDING_LEAGUE](ONBOARDING_LEAGUE.md), referencia breve para organización/marca, temporadas, reglas, participantes, importación inicial, parche posterior y rutas. Comandos base: `npm run db:up`, `npm run db:migrate`, `npm run db:seed`; después usar `scripts/import.ts validate`, `preview` y `apply` sobre JSON v1. El generador de la liga sintética sirve como ejemplo y test de integración. Una fuente real debe configurar permisos/procedencia según [DATA_SOURCES](DATA_SOURCES.md) y [EXTRACTION](EXTRACTION.md).

La app ya lista organizaciones por DB. Rutas dependen de slugs externos configurados, no hay archivo de rutas por liga. Las temporadas se cambian por el selector existente. No se añadieron asistentes ni tablas.

## 5. Matriz de cobertura del inventario B00

Estados calificados para **producto implementado** y evidencia sintética; no declaran validez del contenido Estadi. Evidencia por bloque: informes y suites citadas al final.

| Funcionalidad original       | Página/fuente B00                  | Equivalente y ruta/componente                       | Estado                    | Límite y evidencia                                                  |
| ---------------------------- | ---------------------------------- | --------------------------------------------------- | ------------------------- | ------------------------------------------------------------------- |
| Fútbol principal             | `/f7`                              | Inicio org `/o/:slug/:temporada`, `Portal`          | Implementada y verificada | Datos sintéticos; B04/B08 E2E                                       |
| Navegación divisiones        | `/1a`, `/2a`, `/3a`                | Navegación dinámica `Portal`                        | Implementada y verificada | No demuestra tres divisiones reales; B05                            |
| Calendarios                  | páginas por división, JPG          | `/calendario`, `SportsPage`                         | Implementada y verificada | Imágenes reales sin procesar; B04/B08                               |
| Resultados/estados           | páginas por división, JPG          | `/resultados`, `SportsPage`                         | Implementada y verificada | No concilia fuente real; B04/B07/B08                                |
| Clasificación                | páginas por división, JPG          | `/clasificacion`, cálculo B01/comparación publicada | Implementada y verificada | Reglas reales pendientes; PostgreSQL/E2E                            |
| Goleadores                   | páginas por división, JPG          | `/goleadores`, `ScorersPage`                        | Implementada y verificada | Datos disponibles solo sintéticos; B05                              |
| Divisiones iniciales         | navegación y mismas páginas        | fases del modelo y componentes compartidos          | Implementada y verificada | Equivalencia funcional, no datos reales; B05                        |
| Copa por grupos              | `/copa`                            | fases groups, participantes, calendario/tabla       | Pendiente de datos reales | Fixture B06; B00 no acreditó contenido                              |
| Cruces                       | `/copa2`, Sheets incrustado        | `/cruces`, `KnockoutPage`                           | Pendiente de autorización | La hoja original no se abrió; B06 y B07                             |
| Destacados/MVP               | `/copa3`, redirigía inicio         | `/destacados`, reconocimientos condicionales        | Pendiente de datos reales | Capacidad genérica B06, sin dato real autorizado                    |
| Porteros                     | `/zamora3`, redirigía inicio       | ranking genérico si se publica                      | No aplicable              | B00 no acreditó página funcional/categoría separada                 |
| Reglamento competición       | enlaces PDF                        | `/documentos`, PublicationsPage                     | Pendiente de autorización | Docs sintéticos; referencia/vigencia real pendiente                 |
| Reglamento disciplinario     | enlaces PDF                        | `/documentos` categoría                             | Pendiente de autorización | No PDF real ni parser de PDF                                        |
| Comité                       | `/comite`, PDF                     | `/comite`, comunicados/resoluciones                 | Pendiente de datos reales | Capacidad B06; fuente/documentos no autorizados                     |
| Sanciones                    | `/sancions`, enlace normativo      | `/sanciones`                                        | Pendiente de datos reales | B00 no acreditó sanciones individuales; fixture informativo B06     |
| Información/contacto         | `/contacte2`, `/lestadi`           | `/informacion`, enlaces opcionales                  | Implementada parcialmente | Sin formulario externo/mapa; contacto real no autorizado            |
| Instalaciones/ubicación      | `/campsfutbol7`, `/ubicacio`, Maps | `/informacion`, instalaciones y enlaces             | Implementada parcialmente | No mapa interactivo; dirección real no incorporada                  |
| Temporadas históricas        | no selector identificado           | selector DB por organización                        | Pendiente de datos reales | B08 añade dos temporadas sintéticas; histórico Estadi no acreditado |
| Importación desde fuente     | JPG/HTML/Sheets/PDF                | CLI B02 + extracción B07                            | Pendiente de autorización | JSON manual plenamente funcional; real Estadi bloqueado             |
| Actualización                | frecuencia desconocida             | check/preview/apply e idempotencia B07              | Pendiente de autorización | Ciclo sintético probado, sin ejecución programada                   |
| Condiciones de reutilización | `/condicionsdus`                   | proceso documentado                                 | Pendiente de autorización | Sigue requiriéndose permiso de uso suficiente                       |

La capacidad genérica disponible frente a contenido real no debe confundirse: una tabla/prueba sintética no llena una función con registros oficiales. No se identificó omisión accidental pequeña en las capacidades aprobadas; formularios externos, mapa interactivo y lectura PDF no son necesarios para cubrir el flujo mínimo B06 y no se amplían.

## 6. Correcciones realizadas

El color por slug era una dependencia de demostración en UI compartida. Se quitó, se pasó el color desde datos en la lista/cabecera y se movió la expectativa de A/B a datos sintéticos. Se endureció el campo importado de color a `#RRGGBB`. No se cambió dominio deportivo ni esquema. Otras fallas durante preparación fueron expectativas E2E ambiguas/incorrectas sobre ruta por defecto de temporada y texto de ausencia; se alinearon a la salida real (`autumn-2027` primero, ranking vacío con tabla sin filas). No se relajaron requisitos de integridad.

## 7. Comprobaciones

Entorno Windows, Node 22.16, PostgreSQL local temporal, Chromium. Resultados finales:

| Comprobación                  | Resultado                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| `npm run typecheck`           | Correcto                                                                                  |
| `npm run lint`                | Correcto, 0 warnings                                                                      |
| `npm run format:check`        | Correcto                                                                                  |
| `npm run build`               | Correcto tras el cambio de marca/configuración                                            |
| `npm run test`                | 85/85 correctas                                                                           |
| `npm run test:db`             | 73/73 correctas; incluye cuarta organización, actualización, repetición e aislamiento     |
| `npm run test:e2e:production` | 39/39 correctas en la suite completa tras el arreglo                                      |
| Responsive de la cuarta liga  | Resultados verificados a 390 y 1440 px, contenido visible y sin desbordamiento horizontal |
| Movil/escritorio              | Suite anterior cubre 390/768/1440/1920; cuarta liga comprobada en Chromium                |
| Migración/esquema             | Sin cambio B08                                                                            |

Typecheck, lint, formato, build, 85 pruebas unitarias, 73 pruebas PostgreSQL y 39 Playwright pasan. Una primera ejecución completa expuso una aserción ambigua sobre varios marcadores visibles; se corrigió para inspeccionar el primero y la repetición completa terminó 39/39.

## 8. Limitaciones

Liga Laboratorio Norte es una organización sintética, no una prueba de mercado ni validación de reglas externas. La jornada y temporada de ejemplo son datos propios. El contacto usa `.example`. Una clasificación publicada con cuatro de ocho participantes muestra deliberadamente cobertura parcial. El producto no administra creación por UI. Las rutas inexistentes no muestran secciones en navegación, aunque la ruta dinámica puede resolver al resumen de contexto.

No se han analizado patrones de carga masiva, navegadores/dispositivos físicos, seguridad ofensiva ni WCAG exhaustiva; esto corresponde a revisión posterior. Las lecturas siguen en memoria para el ámbito conocido y no tienen benchmark de escala.

## 9. Incorporar datos reales de Estadi cuando haya permiso

1. Acreditar autorización escrita suficiente para obtención, procesamiento, almacenamiento y uso; guardar referencia aprobada. Releer condiciones/robots y respetar sus exclusiones.
2. Autorizar recursos exactos: páginas de calendario/resultados/clasificación/goleadores y, si aplica, hoja publicada, documentos/comité/sanciones/contacto. B00 inventarió 27 rutas y 48 referencias JPG potenciales. No asumir accesibilidad ni licencia actual.
3. Confirmar formatos/temporada/cortes: JPG por división, estructura de Copa/Sheets, enlaces PDF, fechas, zonas y reglas aún sin verificar. No descargar una hoja o archivo hasta incluirlo expresamente en alcance autorizado.
4. Completar manifiesto de `estadi-atletisme.ts` con URLs exactas, allowlist, hash de términos/robots revisados, ámbito/IDs/alias, columnas o rejilla OCR calibrada. Habilitar red solo para ese manifiesto revisado.
5. Hacer extracción inicial de alcance pequeño, conservar originales/localizadores/hash. OCR queda asistido: cotejar el 100% de filas/celdas y no promover resultados dudosos.
6. Resolver alias manualmente por competición/equipo, sin fuzzy match. Acordar identidades estables de jornadas/partidos y cortes de rankings.
7. Validar calendario contra resultados, estados, duplicados, equipos/jornadas, tabla publicada frente al cálculo configurado, goleadores y coherencia documental. Toda discrepancia queda explicada, no corregida en silencio.
8. Revisar JSON B02/preview, aplicar explícitamente y verificar las rutas públicas/aislamiento en PostgreSQL.
9. En actualizaciones, check, cambios por hash/ETag, extraer solo lo cambiado, comparar, revisar humanos y preview; aplicar solo el lote válido. Una desaparición no elimina históricos. Programación sigue siendo manual.

## 10. Preparación V1

La plataforma es funcionalmente reutilizable en varios modelos sintéticos y tiene un mecanismo reproducible de importación/actualización. La cobertura de presentación principal de Estadi está representada sintéticamente. **No está lista para producción con Estadi**: permiso de reutilización, extracción/precisión real, conciliación de datos, vigencia de PDFs y validación deportiva permanecen pendientes. Las pruebas no cierran esas dependencias. B09 continúa sin iniciar.
