# Sistema visual y navegación — B04

## Dirección y continuidad

Refinamiento del portal B03 para jugadores y aficionados: el deporte aparece antes que los controles. Se conservan rutas, componentes deportivos, contexto, persistencia e importador. La composición anterior y sus pruebas están documentadas en [B03_REPORT](B03_REPORT.md); la comparación de esta iteración está en [B03_1_REPORT](B03_1_REPORT.md).

Referencia principal: [FotMob](https://www.fotmob.com/) por densidad y estructura de consulta; [Sofascore](https://www.sofascore.com/), [OneFootball](https://onefootball.com/) y [Premier League](https://www.premierleague.com/) como referencias aportadas de producto deportivo. Consulta puntual de robots/condiciones y portadas públicas disponibles, sin datos ni assets reutilizados. OneFootball siguió sin acceso mediante la herramienta; no se sorteó. Sin consultas a Estadi, fuentes externas de datos ni imágenes generadas.

## Composición y navegación

- Cabecera blanca compacta: marca en color configurable, nombre de organización dentro de un disclosure nativo, indicación Demo y temporada discreta. El cambio de organización se abre bajo demanda; el selector se cierra al navegar. No hay filas permanentes de formularios antes del contenido.
- Competiciones y divisiones como enlaces de base de datos. En escritorio, rail lateral de 196 px; por debajo de 1200 px, fila horizontal con scroll propio. Si hay muchas divisiones, sigue desplazándose sin desbordar la página. Las fases sin división tienen enlaces propios dentro de la competición; los grupos conservan su subcontexto.
- Título deportivo corto y subtítulo de competición solo cuando ayuda a situar una fase. Sin titular comercial, breadcrumbs repetidos ni repetición de temporada en el cuerpo.
- Resumen, Calendario, Resultados y Clasificación son operativos. Goleadores muestra Pendiente, con `aria-disabled` y sin enlace ficticio. Las pestañas conservan scroll horizontal propio, foco y marca activa; los enlaces de división conservan el apartado y reinician filtros incompatibles.
- Navegación móvil de cuatro accesos con iconos SVG de trazo 1.7 y texto: Inicio, Ligas, Resultados y Tabla (o Info cuando falta tabla). Todos conducen a una ruta o ancla implementada. Footer con reserva de espacio y `scroll-padding` para la barra fija.

## Componentes y densidad deportiva

`Portal` mantiene la composición y el contexto. `ContextSelect` conserva el selector nativo etiquetado y su transición. `MatchList` mantiene las filas de dos equipos, ahora agrupadas por fase/jornada/fecha. `StandingsSummary`, `SectionHeading` y `EmptyState` continúan compartidos. `TeamIdentity` se separa como componente cliente para reaccionar a un escudo que no cargue; `Icon` centraliza los pocos símbolos necesarios. No hay una librería nueva ni variantes especulativas.

Las filas muestran equipos, escudo, marcador y hora/estado. Jornada y fecha se muestran una vez por agrupación; la división se omite si ya es el contexto seleccionado. Hora sin dato: Sin hora; fecha sin dato: Fecha pendiente. Campo, fecha/hora originales, zona horaria y procedencia de programación/resultado siguen en detalles accesibles por grupo. Europe/Madrid no se repite en el listado visible; no se han convertido ni inferido horas.

Marcador final de 21–22 px, peso 800, numerales tabulares y fondo neutro propio por cifra. Pendiente/aplazado/cancelado usan guiones; un 0–0 sigue siendo resultado. Fin es la etiqueta compacta, con Finalizado accesible. Aplazado/cancelado conservan texto explícito y color semántico. Equipos y goles comparten filas de grid, incluido un nombre que ocupa varias líneas.

La tabla alinea posición y columnas numéricas, mantiene escudo/nombre completo y destaca puntos. Hasta 12 filas de snapshot en el resumen; la página completa conserva todos los equipos y columnas. Si hay varias tablas en el inicio, las restantes están disponibles en Más clasificaciones. No se borran sus valores ni se sustituyen publicaciones por cálculos. No hay zonas de ascenso/descenso inventadas.

## Identidad y escudos

`organizations.branding.primaryColor` tiene prioridad. El fallback visual de A/B y la protección de contraste continúan en `src/config/branding.ts`; Liga del Parque importa su color a PostgreSQL mediante B02, sin condición nueva por nombre en la UI. `TeamIdentity` acepta color, URL local autorizada y fallback de iniciales. Un error de imagen vuelve al fallback.

En organizaciones sintéticas, nombre e iniciales producen determinísticamente un SVG original de escudo: seis colores oscuros y tres motivos geométricos discretos. Es presentación compartida, sin datos deportivos embebidos, escudos reales descargados o copia de marcas. Tamaños principales 26×28 px, móvil 24×26 y tabla 22×24; el recurso real opcional se contiene en la misma caja. Los equipos del modelo no tienen una columna de escudo: no se añade una migración para la demostración.

## Tokens y tipografía

Fuente ejecutable: `src/app/globals.css`; índice de integración para herramientas: [DESIGN](../DESIGN.md). Tipografía de sistema Segoe UI/Helvetica Neue/sans-serif, sin descarga externa. Jerarquía: h1 de 27px escritorio/23px móvil, secciones 18px/16px, equipos 15px/14px, tabla 13px, marcador 22px/21px; secundarios 10–12px. La distinción está en peso, tamaño y ritmo, no en una fuente decorativa.

| Rol                  | Valor inicial                                       |
| -------------------- | --------------------------------------------------- |
| Fondo                | `#f2f4f3`                                           |
| Superficie / suave   | `#ffffff` / `#edf1ef`                               |
| Texto / secundario   | `#17231d` / `#59665f`                               |
| Línea                | `#e1e6e3`                                           |
| Acento inicial       | `#166348` (configurable)                            |
| Sobre acento         | Negro o blanco según luminancia                     |
| Tinta de acento      | Color de marca o fallback oscuro para marcas claras |
| V / E / D            | `#176443` / `#59665f` / `#a33136`                   |
| Aplazado / cancelado | `#825519` / `#8e3542`                               |

Bordes de 1px y radios 3–5px. Sin sombras, degradados ni vidrio. Separaciones de 8/12/16px dentro de grupos y 20/22/28px entre áreas. V/E/D no generan una racha ni datos que no existen. Foco visible de 3px, hover discreto y transiciones de 120ms solo sin preferencia de movimiento reducido.

## Responsive y accesibilidad

Máximo 1720px con padding 28px: se aprovecha escritorio ancho sin extender una tabla a toda la pantalla. A partir de 1200px, rail lateral y área deportiva; el contenido combina listados y tabla cuando existe. Sin tabla, los encuentros se reparten en dos columnas y el vacío no ocupa un gran lateral. Tablet conserva el rail horizontal y dos columnas; a 700px o menos, una columna, padding 12px y navegación inferior fija.

Validación en 390×844,768×1024,1440×900 y1920×1080; regresiones A/B y estrés de nombres a 360px. Primer partido de segunda antes de 400px en móvil. Títulos, nombres y cifras no dependen de la anchura de un texto corto. Los raíles horizontales conservan el scroll dentro de su región.

HTML semántico, enlace de salto con foco en main, disclosure y selects nativos, captions y encabezados de tabla, etiquetas completas accesibles y guiones con estado escrito. Se conservan vacíos, carga SSR, transición, error recuperable y selección inválida. Los detalles no ocultan la existencia de un estado aplazado/cancelado. Esto no sustituye una auditoría WCAG completa ni pruebas de lector de pantalla/otros motores.

## Rutas y alcance

`/` y `/o/:organization/:season/:competition/:stageId/:groupId`, con segmentos opcionales desde temporada. B04 añade sufijos `calendario`, `resultados` y `clasificacion` después del ámbito de competición, fase o grupo. Slugs existentes y UUID de fase/grupo porque el modelo no tiene slug para ellos. La división se obtiene desde su fase; todas las relaciones y filtros se validan.

Cambiar organización/temporada reinicia el ámbito dependiente. No hay flag de temporada activa: se muestra la seleccionada. No se asume Copa ni un número fijo de divisiones. Información, reglamentos, comité y sanciones siguen como pendientes dentro de un disclosure; goleadores y cuadros completos de Copa esperan sus bloques. Datos y reproducción de la organización de referencia: [DEMO_DATA](DEMO_DATA.md).

Los avisos de calidad de tabla se derivan de filas y ámbito/corte: diferencia aritmética dentro de una fila publicada o partidos pendientes/aplazados dentro del corte conocido. Son siempre visibles cuando existen; los detalles explican la aritmética y conservan la evidencia. No recalculan posiciones ni deciden qué valor publicado corregir.

## Extensión funcional B04

Se conserva el sistema B03.1. La temporada pasa a disclosure compacto que muestra su nombre completo, con selector nativo bajo demanda. Calendario y resultados comparten toolbar de equipo, navegación de jornada y fila deportiva completa: hora/estado a la izquierda, dos equipos, marcador a la derecha y campo secundario debajo. La zona horaria se indica una vez por página; los desconocidos conservan etiquetas explícitas. Descansos se presentan fuera del listado de partidos. La temporada completa se organiza en disclosures por jornada, abiertos al filtrar un equipo.

La clasificación añade PJ/V/E/D/GF/GC/DG/Pts y selector Publicada/Calculada. La publicada tiene prioridad; si falta, se identifica el cálculo. Aviso de provisionalidad y diferencias/cobertura con detalle desplegable, sin afirmar incoherencia deportiva si faltan fecha, corte o resultados. Publicación y cálculo conservan sus cortes independientes. Las reglas y ajustes con evidencia están disponibles bajo demanda.

Por debajo de 1100px la tabla desplaza solo su región enfocable, con indicación textual. Posición, equipo, PJ y puntos permanecen visibles; el resto se consulta con scroll táctil o teclado. Bordes separados evitan defectos de pintura de celdas sticky. Nombres completos envuelven dentro de la celda. La página completa no hereda el límite de filas del resumen. Evidencias y límites en [B04_REPORT](B04_REPORT.md).
