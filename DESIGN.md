---
name: Football League
description: Portal público de fútbol amateur compacto y configurable.
colors:
  canvas: '#f2f4f3'
  surface: '#ffffff'
  surface-muted: '#edf1ef'
  text: '#17231d'
  muted: '#59665f'
  line: '#e1e6e3'
  accent: '#166348'
  on-accent: '#ffffff'
  win: '#176443'
  draw: '#59665f'
  loss: '#a33136'
  warning: '#825519'
  cancelled: '#8e3542'
typography:
  headline:
    fontFamily: 'Segoe UI, Helvetica Neue, sans-serif'
    fontSize: '27px'
    fontWeight: 780
    lineHeight: 1.15
    letterSpacing: '-0.025em'
  title:
    fontFamily: 'Segoe UI, Helvetica Neue, sans-serif'
    fontSize: '18px'
    fontWeight: 750
    lineHeight: 1.35
  body:
    fontFamily: 'Segoe UI, Helvetica Neue, sans-serif'
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.5
  score:
    fontFamily: 'Segoe UI, Helvetica Neue, sans-serif'
    fontSize: '22px'
    fontWeight: 800
    lineHeight: '28px'
rounded:
  label: '3px'
  control: '4px'
  panel: '5px'
spacing:
  close: '8px'
  small: '12px'
  medium: '16px'
  panel: '20px'
  section: '24px'
  columns: '22px'
  frame: '28px'
components:
  button-primary:
    backgroundColor: '{colors.accent}'
    textColor: '{colors.on-accent}'
    rounded: '{rounded.control}'
    padding: '10px 18px'
  context-select:
    backgroundColor: '{colors.surface}'
    textColor: '{colors.text}'
    rounded: '{rounded.control}'
    padding: '10px 26px 10px 10px'
  data-label:
    textColor: '#435d4d'
    rounded: '{rounded.label}'
    backgroundColor: '#eaf0ec'
    padding: '2px 6px'
  panel:
    backgroundColor: '{colors.surface}'
    rounded: '{rounded.panel}'
---

# Design System: Football League

## Overview

**Creative North Star: "Portal deportivo compacto"**

Índice de integración del sistema B03.1, extendido en B04 y B05 para herramientas. [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) es propietario de las decisiones visuales, componentes, accesibilidad y navegación; este archivo expone sus tokens observados. La fuente ejecutable es [globals.css](src/app/globals.css), con marca resuelta por [branding.ts](src/config/branding.ts). La dirección vigente está en la [extensión B05 del portal](.impeccable/surfaces/portal.md#b05--goleadores-y-consolidación-extensión-de-b031b04-aceptados).

**Key Characteristics:**

- Consulta deportiva densa con contexto explícito.
- Superficies neutras y acento configurable.
- Equipos y marcadores alineados; nombres completos.

## Colors

El acento inicial verde y los neutros están extraídos de CSS. Los valores de frontmatter son defaults, no una identidad fija: cada organización puede sustituir acento, tinta interactiva y texto sobre acento mediante la configuración de marca. Los estados deportivos conservan texto explícito. Véase [identidad y escudos](docs/DESIGN_SYSTEM.md#identidad-y-escudos).

## Typography

Sistema Segoe UI con alternativas locales. Los roles del frontmatter reflejan títulos, cuerpo y marcador de escritorio. En móvil el título pasa a 23 px y el marcador a 21 px/26 px; por debajo de 1200 px, los títulos de sección son de 16 px. Equipos: 15 px, 14 px en móvil; tabla: 13 px. Los números de marcadores y tablas son tabulares. Véase [tokens y tipografía](docs/DESIGN_SYSTEM.md#tokens-y-tipografía).

## Layout

Contenido centrado con máximo de 1720 px incluyendo padding de 28 px. Desde 1200 px, navegación lateral de 196 px; por debajo, rail horizontal y padding de 24 px. A 700 px o menos, padding de 12 px, una columna y navegación inferior de cuatro destinos con iconos y texto. Listados y tabla comparten el área deportiva; sin tabla, los encuentros usan dos columnas antes del salto móvil. Véase [responsive y accesibilidad](docs/DESIGN_SYSTEM.md#responsive-y-accesibilidad).

## Elevation & Depth

Sin sombras ni degradados: superficie, borde fino y separación establecen la jerarquía.

## Shapes

Controles y paneles usan los radios de frontmatter y bordes de 1 px. Los escudos sintéticos son SVG originales deterministas según el nombre; la identidad admite imagen local opcional y fallback de iniciales. Cajas de escudo: 26×28 px, 24×26 px en móvil y 22×24 px en tabla.

## Components

Cabecera blanca con organización en disclosure y temporada discreta. Navegación de divisiones desde los datos; partidos agrupados por jornada y fecha, con equipos y cifras en las mismas filas. Tabla resumida de hasta 12 filas, con avisos visibles cuando el ámbito publicado contiene inconsistencias o partidos sin finalizar; procedencia y detalle permanecen desplegables. Véase [componentes y densidad deportiva](docs/DESIGN_SYSTEM.md#componentes-y-densidad-deportiva).

B04 conserva esas filas y añade selectores nativos etiquetados de equipo/jornada, anterior/siguiente y temporada completa agrupada en disclosures. Hora/estado y campo son secundarios; los descansos quedan fuera de partidos y los desconocidos tienen texto explícito. La tabla completa distingue Publicada/Calculada, conserva todos los equipos y sus diez columnas, y presenta comparación, reglas y procedencia bajo demanda. A 1100 px o menos, el scroll queda dentro de una región enfocable: posición, equipo, PJ y puntos permanecen visibles. La temporada en cabecera abre su selector bajo demanda. Véase [extensión funcional B04](docs/DESIGN_SYSTEM.md#extensión-funcional-b04).

B05 extiende la misma tabla deportiva a posición, jugador, equipo y goles; a 700 px o menos el equipo con escudo queda bajo el nombre completo. Equipo y búsqueda etiquetada mediante GET conservan el estado en URL. Las posiciones publicadas se distinguen del cálculo por goles entre las filas disponibles; los filtros mantienen los puestos, los empates y los homónimos conservan sus filas y la cobertura parcial se explica visiblemente. Fuente y alcance permanecen accesibles bajo demanda. El resumen muestra hasta tres filas bajo la clasificación solo si hay datos. Las pestañas revelan horizontalmente el enlace activo al entrar o cambiar anchura sin desplazar el documento. Se reutilizan tokens, escudos, controles y numerales, sin fotos de jugadores ni recursos raster nuevos. Véase [extensión funcional B05](docs/DESIGN_SYSTEM.md#extensión-funcional-b05).

La extensión [.impeccable/design.json](.impeccable/design.json) conserva muestras aisladas para la herramienta y rampas generadas de previsualización, ajenas a los tokens del producto.

## Do's and Don'ts

- **Do** conservar nombres completos, contexto y procedencia visibles.
- **Do** consultar el documento propietario antes de extender una vista.
- **Don't** fijar la identidad de una organización en componentes compartidos.
- **Don't** presentar datos ausentes como cero ni apartados pendientes como enlaces disponibles.
- **Don't** añadir sombras, degradados, fotografías ni bitmaps generados a esta dirección visual.
