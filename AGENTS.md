# Instrucciones del proyecto

## Estado y límites

Proyecto de plataforma reutilizable para fútbol amateur. Estadi Atletisme es una organización y un adaptador de datos, no el dominio del producto. Consultar [README](README.md), [requisitos](docs/REQUIREMENTS.md) y [tareas](docs/TASKS.md) antes de trabajar.

B00–B07 aceptados funcionalmente por el usuario. B08 y B08.1 autorizados y completados para revisión. B08.2 autorizado para preparar una demo local privada con hechos deportivos de Estadi Atletisme, sin cambios de producto. B08.1 solo sustenta la muestra puntual de una jornada y no se extiende automáticamente al conjunto de la temporada. Revisar condiciones y robots; acceso público no equivale a licencia. No extraer/reutilizar partes sustanciales ni recomponer la base mediante extracciones repetidas sin autorización escrita del titular pertinente o un archivo suministrado con permiso suficiente. No perjudicar la explotación normal ni copiar diseño, código, imágenes/documentos protegidos o datos personales. Si el alcance excede la base documentada, conservar la demo local ya validada y especificar qué autorización/exportación se necesita; no continuar la adquisición amplia. Mantener dominio/adaptadores separados, importador B02 y revisión humana; no calcular reglas desconocidas. Conservar A/B y sus pruebas. Sin rediseño ni funcionalidades nuevas. No iniciar B09. Sin commits, pushes, publicaciones ni despliegues.

## Criterios de trabajo

- Monolito modular, TypeScript estricto y dependencias mínimas. Stack y decisiones: [arquitectura](docs/ARCHITECTURE.md).
- No fijar en la lógica organizaciones, temporadas, divisiones, equipos, jugadores, jornadas, campos, puntuaciones, formatos ni identidad visual.
- Aislar Estadi Atletisme en su adaptador. El dominio no importa código de adaptadores ni conoce sus URL o nombres.
- No implementar funciones excluidas de V1 ni abstracciones para necesidades hipotéticas.
- Inspeccionar archivos existentes y cambios locales antes de editar. Justificar sustituciones y no borrar trabajo ajeno.
- Verificar cada cambio con comprobaciones pertinentes; registrar lo no verificado como pendiente. No presentar una propuesta o una prueba sintética como funcionalidad implementada.

## Fuentes y calidad

- Revisar condiciones y robots antes de acceder a fuentes. Respetar exclusiones y controles de acceso. No enumerar endpoints, descargar masivamente ni usar API privadas.
- La fuente inicial no ofrece una licencia general: ver [fuentes](docs/DATA_SOURCES.md). Para la muestra delimitada B08.1, el usuario autoriza una evaluación de extracción no sustancial de hechos objetivos bajo el art. 134, sujeta a acceso legítimo, no perjuicio, consulta ordinaria y revisión. No copiar imágenes, documentos, código, diseño o datos personales; no extender esta base a extracción repetida/sistemática ni a otras categorías.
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
