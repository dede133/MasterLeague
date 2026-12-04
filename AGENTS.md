# Instrucciones del proyecto

## Estado y límites

Proyecto de plataforma reutilizable para fútbol amateur. Estadi Atletisme es una organización y un adaptador de datos, no el dominio del producto. Consultar [README](README.md), [requisitos](docs/REQUIREMENTS.md) y [tareas](docs/TASKS.md) antes de trabajar.

El usuario aceptó B00, B01, B02 y B03.1 tras revisar B03, y autorizó B04: calendario, resultados y clasificación completos conservando la dirección visual aceptada. Conservar dominio, persistencia, importador, A/B y sus pruebas; Liga del Parque es la referencia visual principal. Detenerse al terminar B04 para revisión; no comenzar B05 ni bloques posteriores sin aceptación y nueva autorización. La autorización de reutilización, extracción real y validación deportiva de Estadi sigue pendiente. No hacer commits, pushes, publicaciones o despliegues sin autorización.

## Criterios de trabajo

- Monolito modular, TypeScript estricto y dependencias mínimas. Stack y decisiones: [arquitectura](docs/ARCHITECTURE.md).
- No fijar en la lógica organizaciones, temporadas, divisiones, equipos, jugadores, jornadas, campos, puntuaciones, formatos ni identidad visual.
- Aislar Estadi Atletisme en su adaptador. El dominio no importa código de adaptadores ni conoce sus URL o nombres.
- No implementar funciones excluidas de V1 ni abstracciones para necesidades hipotéticas.
- Inspeccionar archivos existentes y cambios locales antes de editar. Justificar sustituciones y no borrar trabajo ajeno.
- Verificar cada cambio con comprobaciones pertinentes; registrar lo no verificado como pendiente. No presentar una propuesta o una prueba sintética como funcionalidad implementada.

## Fuentes y calidad

- Revisar condiciones y robots antes de acceder a fuentes. Respetar exclusiones y controles de acceso. No enumerar endpoints, descargar masivamente ni usar API privadas.
- La fuente inicial restringe la reutilización: ver [fuentes](docs/DATA_SOURCES.md). Hasta contar con autorización suficiente, trabajar con metadatos de investigación y ejemplos propios claramente sintéticos; no copiar imágenes, documentos ni datos deportivos reales al proyecto.
- Identificar por separado datos oficiales, cálculos y datos sintéticos, incluyendo cálculos sobre muestras sintéticas. Mantener URL, fecha de consulta y localizador de cada dato cuando esté permitido.
- Conservar valores originales, alias explícitos y discrepancias. No fusionar equipos por parecido ni reemplazar una clasificación oficial por un cálculo sin explicación.
- Ausencia no equivale a cero, descanso, aplazamiento ni eliminación. No inventar temporada, fecha, resultado o regla de desempate.
- No incluir credenciales, domicilios privados, teléfonos o datos personales innecesarios. No enviar formularios ni contactar con terceros sin instrucción expresa.

## Documentación

Cada documento tiene una responsabilidad indicada en README. Actualizar el documento propietario de la información y enlazarlo desde los demás. Evidencias y scripts de B00 viven en `docs/research/`; no constituyen una API ni el esquema definitivo del producto.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
