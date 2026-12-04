# Entrega B03 — Sistema visual, navegación y primeras vistas deportivas

Fecha: 2026-12-04. **Implementado para revisión del usuario; B04 no iniciado.** B00, B01 y B02 aceptados. Solo datos propios sintéticos. Sin commits, pushes, publicación ni despliegue. Los permisos, extracción real y validación deportiva de Estadi siguen pendientes.

## 1. Dirección visual adoptada

Portal deportivo compacto y legible, confirmado por el usuario durante el trabajo. Superficies neutras, texto oscuro, cabecera de acento configurable, numerales tabulares y bordes discretos. Sin degradados, vidrio, sombras, fotografías decorativas ni imágenes generadas. No se han incorporado assets o datos de las referencias. Detalle y limitaciones de consulta de referencias en [DESIGN_SYSTEM](DESIGN_SYSTEM.md).

El seed mantiene sus nombres sintéticos y branding nulo. La configuración visual de demostración aporta verde para A y azul para B; branding de PostgreSQL tiene prioridad. Las reglas deportivas no conocen esta configuración.

## 2. Pantallas implementadas

- Selector de organización `/`, con accesos a las dos organizaciones existentes.
- Inicio de organización/temporada: identidad, temporada seleccionada, competiciones y enlaces a fases/divisiones, próximos partidos, resultados y tablas publicadas disponibles.
- Resumen de competición, división/fase y grupo: contexto, selectores, pestaña Resumen, encuentros pendientes, resultados finalizados, aplazados/cancelados, resumen de clasificación publicada cuando existe y reglas de puntuación persistidas.
- Estados vacíos específicos, transición de selección, carga SSR, error recuperable de consulta y selección no disponible.

Datos deportivos desde consultas reales a PostgreSQL, no importación de fixtures en los componentes ni arrays de resultados. La clasificación publicada sintética de Roble conserva sus valores. No se ejecuta un cálculo nuevo ni se completa la discrepancia conocida de GF en esta vista resumida.

Acceso local: arrancar `npm run dev` y abrir `/o/demo-a/a-2099` o `/o/demo-b/b-2098`. No hay flag de temporada activa en el modelo; se muestra la seleccionada, y por defecto la primera del catálogo, sin inferir actividad.

Al cerrar la entrega queda arrancada la compilación local en `http://127.0.0.1:3001` (3000 estaba ocupado y no se intervino sobre ese proceso). Ambas organizaciones respondieron desde el servidor de producción local sobre PostgreSQL. Es una ejecución local, no un despliegue.

## 3. Sistema de componentes

Cabecera, navegación principal y móvil, selectores nativos de contexto, pestañas de competición, identidad con escudo local opcional/fallback, filas de partido, clasificación compacta, encabezado de sección y estados vacío/carga/error. `src/components/` contiene solo lo necesario para estas vistas.

La tabla usa semántica HTML, caption y encabezados; los partidos conservan estado escrito, guiones para goles desconocidos y el 0–0 real. Fecha, hora, campo y plazas desconocidas no se inventan. Procedencia desplegable para programación y resultado por separado, con fuente, fecha de consulta y localizador; tabla con su evidencia de snapshot. Resúmenes limitados a cuatro encuentros por estado y cinco filas por ámbito.

La definición de tokens, V/E/D, estados de partido, espacios, breakpoints, foco y marca pertenece a [DESIGN_SYSTEM](DESIGN_SYSTEM.md). El sistema ejecutable vive en CSS y configuración visual, sin dependencias añadidas.

## 4. Estructura de rutas

`/o/:organization/:season/:competition/:stageId/:groupId`, con segmentos opcionales desde temporada y validación de la jerarquía completa. Slugs existentes para organización, temporada y competición; UUID para fase y grupo porque no tienen slug en el modelo. La división se obtiene desde la fase, sin rutas ni componentes de primera/segunda/tercera. No se ha modificado el esquema para añadir navegación.

Cambiar organización o temporada vuelve al inicio de su contexto y descarta las selecciones dependientes; cambiar fase descarta grupo. Las URL cruzadas, inexistentes o con segmentos sobrantes muestran no disponible sin fallback silencioso. Competiciones y Temporadas acceden al índice y selector; no hay enlaces a páginas completas aún no implementadas.

## 5. Evidencias de reutilización entre organizaciones

Los mismos `Portal`, selectores y componentes deportivos sirven a A y B. A ofrece liga con dos divisiones; B, una temporada con grupos y eliminatorias y otra con liga. El cambio de marca procede exclusivamente de configuración. No se presupone una Copa ni un número fijo de divisiones.

Playwright recorre A → Liga A → Roble → Olmo → B → Torneo B → grupos → Norte → eliminatorias → segunda temporada → Liga B → A. Verifica selección, desaparición de datos del ámbito anterior y marca. Se prueban rutas cruzadas entre organización, temporada, competición, fase y grupo. Una nueva prueba PostgreSQL consulta el lector de resúmenes con ámbitos incompatibles y verifica que no devuelve filas deportivas ajenas.

Se conservan `src/modules/competitions`, `src/modules/standings`, el importador, los fixtures y el esquema/migraciones existentes. Solo se añade un lector de presentación y un resolvedor de contexto. Las pruebas B01/B02 permanecen; los dos ensayos del catálogo provisional se actualizan para la interfaz que lo sustituye, conservando su intención de navegación y selección inválida.

## 6. Capturas de móvil y escritorio

[Índice de 21 capturas reales](validation/b03/README.md): siete selecciones en 390, 768 y 1440 px, más estrés de nombres en 360 px. Entre ellas:

- A: [inicio escritorio](validation/b03/a-home-1440.png), [Roble móvil](validation/b03/a-roble-390.png), [Olmo tablet](validation/b03/a-olmo-768.png).
- B: [inicio escritorio](validation/b03/b-home-1440.png), [grupos móvil](validation/b03/b-groups-390.png), [eliminatorias tablet](validation/b03/b-knockout-768.png), [otra temporada móvil](validation/b03/b-season2-390.png).
- [Nombres largos a 360 px](validation/b03/long-names-stress-360.png), ensayo de DOM expresamente identificado y no persistido.

Revisión visual con apertura de imágenes reales y revisor independiente sobre los 21 archivos y el estrés. No se declara terminada la interfaz solo por compilar. Evidencia interna de revisión en `.impeccable/review/b03-review.md`.

## 7. Problemas detectados y corregidos

- Los selectores inicialmente tenían una asociación de etiqueta ambigua para la prueba; ahora incluyen nombre accesible explícito y la transición no altera ese nombre.
- En móvil, los selectores verticales retrasaban demasiado la consulta: se compactan en dos columnas; un tercer selector de grupo ocupa la fila siguiente.
- Las vistas sin tabla dejaban una columna casi vacía: los partidos se reparten en dos columnas en escritorio/tablet y vuelven a una en móvil.
- El foco sobre la cabecera de marca podía perder contraste: utiliza el color de texto de la superficie; las marcas claras tienen una tinta de acento alternativa.
- La elección de texto oscuro para marcas de luminancia media se ajustó a negro puro para mantener 4.5:1 en el umbral. Se comprobaron siete colores, incluidos `#767676` (4.62:1), `#777777` (4.69:1), blanco, negro y amarillo. Las dos marcas capturadas conservan exactamente sus colores y texto blanco.
- El estrés de nombres largos descubrió que equipos y goles tenían rejillas independientes: ahora comparten las mismas filas. La prueba comprueba sus centros con tolerancia de 1 px.
- El revisor detectó referencias internas B04/B06 en textos públicos: sustituidas por disponibilidad comprensible para visitantes, conservando los pendientes.
- Un ensayo de estrés alteraba el DOM antes de terminar la hidratación: se sincroniza mediante navegación cliente real y verifica ausencia de errores. Era un defecto del ensayo, no una transformación persistida del producto.

## 8. Resultado individual de comprobaciones

| Comprobación           | Resultado                                                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL local       | Arrancado con Docker Compose, migraciones y seed existentes ejecutados sin cambios deportivos                                                     |
| `npm run typecheck`    | Superado; rutas Next y TypeScript estricto                                                                                                        |
| `npm run lint`         | Superado, cero warnings                                                                                                                           |
| `npm run format:check` | Superado en cierre                                                                                                                                |
| `npm run build`        | Superado; `/` y ruta de organización dinámicas SSR                                                                                                |
| `npm run test`         | 41 pruebas superadas: dominio e importador                                                                                                        |
| `npm run test:imports` | 8 pruebas del importador superadas, incluidas en las 41 anteriores                                                                                |
| `npm run test:db`      | 47 pruebas PostgreSQL superadas; 46 existentes y una lectura B03 con aislamiento/procedencia                                                      |
| `npm run test:e2e`     | 8 pruebas Chromium superadas; navegación, selección inválida, estados, teclado/foco, estrés y matriz responsive                                   |
| Responsive             | Sin overflow horizontal de página en las siete selecciones a 390/768/1440 y estrés a 360                                                          |
| Detector de diseño     | Ejecutado una vez sobre las superficies cambiadas: `[]`                                                                                           |
| Revisión independiente | `ship` en pase de veredicto: los dos problemas materiales puntuados quedaron resueltos; no se presenta ese pase como una nueva auditoría completa |

La primera pasada de navegador detectó expectativas incorrectas sobre qué estados pertenecían a cada fase; se corrigieron usando el seed existente, sin cambiarlo. Una repetición dentro del sandbox falló por junctions de Turbopack en Windows, como ya ocurría en B01/B02; las pasadas finales de Playwright y el último build se ejecutaron fuera del sandbox con autorización. Docker también necesitó acceso autorizado al motor. Build y E2E no se ejecutan simultáneamente. Un intento de filtrar una prueba mediante argumentos npm no encontró pruebas por el paso de parámetros de PowerShell; se repitió la suite completa, sin omitir comprobaciones.

## 9. Limitaciones y apartados pendientes

- Esta entrega no completa V1 ni valida datos reales de Estadi. Sin nueva extracción, API externa, contacto con terceros o publicación.
- Calendario, resultados y clasificación completos, filtros por jornada, descansos explícitos y comparación publicada/calculada siguen en B04. La discrepancia sintética se conserva; el resumen solo muestra PJ/DG/puntos y advierte que no recalcula.
- Goleadores completos en B05; Copa/cuadros completos, documentos, comité, sanciones e información/contacto en B06. Los pendientes públicos no enlazan a rutas inexistentes.
- Con fechas ausentes no se acredita un orden cronológico completo; los encuentros sin fecha conservan ese desconocido y usan un orden de presentación por jornada. La selección de snapshots sin fecha no demuestra cuál es vigente; el tratamiento detallado queda para B04.
- Carga y fallo de base tienen componentes implementados; no se ha provocado una caída real durante la revisión visual. No hay auditoría WCAG completa, lector de pantalla, Firefox/WebKit ni prueba de carga. El escudo opcional no se ha probado con un asset real autorizado.
- Consultas de resumen en memoria con ámbito de organización/fases; no se introduce paginación o infraestructura adicional por hipótesis de volumen.
- La carpeta no contiene metadatos Git, por lo que no se pudo obtener diff/status. Se inspeccionaron los archivos existentes antes de sustituir la portada provisional y se conservó el núcleo. No se inicializó Git ni se hicieron commits.

## 10. Propuesta para B04

Tras revisar y aceptar B03: implementar páginas completas de calendario, resultados y clasificación dentro de la misma jerarquía; selector de jornada, descansos acreditados, estados deportivos y fechas incompletas; presentar publicación y cálculo separados, con corte comparable, ajustes, reglas desconocidas y diferencias explicadas. Reutilizar los componentes de esta entrega y las funciones de dominio B01; mantener la CLI B02. Usar sintéticos hasta disponer de autorización suficiente para datos reales. **Trabajo detenido en B03 para revisar la interfaz con el usuario.**
