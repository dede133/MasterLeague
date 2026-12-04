# Entrega B00 — Investigación y preparación

Fecha: 2026-12-04. Estado: **para revisión, con validación de datos reales pendiente**. B01 no iniciado. No se han instalado dependencias, contratado servicios, configurado claves, creado infraestructura, publicado contenido ni realizado commits/pushes.

## 1. Páginas y funcionalidades

Se localizaron las tres portadas de división y, para cada una, calendario, resultados, clasificación y goleadores. Además: principal de fútbol, grupos y cruces de copa, enlace de destacados, reglamentos, comité, sanciones, contacto, instalaciones y ubicación. El [inventario completo](DATA_SOURCES.md#inventario-completo-de-páginas-relevantes-localizadas) registra rutas, formato, estado y redirecciones; la [matriz funcional](REQUIREMENTS.md) distingue evidencia de requisitos todavía no acreditados.

Destacados (`/copa3`) y porteros (`/zamora3`) terminan en `/home`. No se han contado como páginas funcionales verificadas. No se identificó un selector de temporadas históricas en los enlaces inspeccionados.

## 2. Fuentes y formatos

HTML público para navegación e información; referencias JPG para las cuatro tablas deportivas de cada división; cinco enlaces con extensión PDF; Google Sheets publicado e incrustado en cruces de copa; Google Maps en ubicación. Sin exportación deportiva autorizada localizada. Los [metadatos observados](research/source-inventory.json) incluyen las referencias exactas de los recursos.

Se inspeccionaron primero robots y las [condiciones del pie](https://www.estadiatletisme.cat/condicionsdus). Estas restringen la reutilización sin autorización, por lo que se eligió la alternativa sintética prevista en el encargo. No se descargaron imágenes deportivas, PDFs ni el contenido de Sheets. No se accedió a las rutas excluidas por robots.

## 3. Resultado de extracción

No se ha demostrado extracción real. Tesseract no se localizó en PATH y Pillow/pytesseract no están disponibles en el Python inspeccionado. Se generó un PNG propio y se cotejó visualmente su transcripción JSON: tres equipos, tres encuentros programados, dos resultados y tres filas de clasificación, con datos ficticios.

La combinación ensayada es visión/transcripción más auditoría determinista. OCR local más revisión visual es una propuesta para el ensayo futuro, no el ganador de una comparación de precisión ya realizada. No se configuraron servicios externos. La [evaluación de métodos](DATA_SOURCES.md#prueba-de-viabilidad-limitada) registra fiabilidad conocida, costes no medidos y procedimiento pendiente.

## 4. Volumen por división

Primera, segunda y tercera tienen cada una **5 referencias JPG de calendario, 9 de resultados, 1 de clasificación y 1 de goleadores**: 16 por división, 48 en esas páginas. No se verificaron los recursos binarios. No se pudo determinar el número de equipos, jugadores, jornadas, partidos ni temporadas cubiertas. Una imagen no equivale a una jornada.

## 5. Ejemplo estructurado

Extracto ilustrativo de la [muestra completa](research/second-division.synthetic.json), sin datos de Estadi:

```json
{
  "dataKind": "synthetic",
  "matchId": "m1",
  "round": 1,
  "home": "blue",
  "away": "green",
  "homeGoals": 2,
  "awayGoals": 1,
  "status": "finished",
  "source": "docs/research/synthetic-source.png",
  "sourceLocator": "RESULTADOS/J1"
}
```

El JSON completo incluye contexto ficticio, equipos, fechas originales y normalizadas, zona horaria, descansos, fuente, localizadores y pendientes. El [informe de validación](research/validation-report.json) conserva cálculos separados y el hash de la imagen examinada.

## 6. Inconsistencias

De navegación/documentación: errata funcional `resutlats2a`, dos enlaces deportivos que redirigen al inicio y referencias diferentes para cada reglamento. No se ha comprobado que los PDFs discrepen en contenido. Grupos de copa y sanciones individuales no quedaron acreditados con datos.

Deportivas reales: **ninguna verificada**; no significa que no existan. En el ensayo sintético, 15 comprobaciones se satisfacen y se registran dos hallazgos deliberados: GF de Azul publicado=3/calculado=2 y suma publicada GF=4/GC=3. No se corrigió la transcripción. El ensayo conserva un encuentro pendiente y tres descansos explícitos.

## 7. Arquitectura y modelo

Se mantiene Next.js, TypeScript estricto, Tailwind, PostgreSQL, Drizzle, Zod, Vitest y Playwright. [ARCHITECTURE](ARCHITECTURE.md) recoge versiones candidatas consultadas y compatibilidad aún no comprobada mediante instalación. Se propone Node 24 LTS y PostgreSQL 18 soportado; ningún cambio de stack.

Monolito modular con dominio independiente del adaptador Estadi. Modelo con organización, temporada, competición, división/fase, equipo/participación, campo, jornada/descanso, partido/resultado, tabla publicada y evidencias. Puntuación y desempates configurables. Clasificación calculada separada de la oficial. Jugadores, grupos/cruces detallados y documentos/sanciones se incorporarán en sus bloques, sin crear ahora un motor genérico de torneos.

## 8. Archivos

Todos son nuevos; no había archivos previos y no se sobrescribió contenido del usuario.

- `AGENTS.md`, `README.md`.
- `docs/PRODUCT.md`, `docs/REQUIREMENTS.md`, `docs/DATA_SOURCES.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/TASKS.md`.
- `docs/B00_REPORT.md` — esta entrega.
- `docs/research/source-inventory.json` — metadatos de fuentes, sin copias de datos deportivos.
- `docs/research/render-synthetic.ps1`, `docs/research/synthetic-source.png` — espécimen propio reproducible.
- `docs/research/second-division.synthetic.json` — transcripción con procedencia.
- `docs/research/verify-sample.py`, `docs/research/validation-report.json` — auditoría y resultado.

Validación local: apertura e inspección del PNG; ejecución del verificador; lectura válida de los JSON; comprobación de enlaces relativos Markdown y referencias locales; revisión de la documentación frente al inventario. No hay aplicación que compilar ni pruebas E2E ejecutadas.

## 9. Limitaciones y decisiones pendientes

La autorización de reutilización, la extracción real, los formatos de fechas, alias, reglas, temporada, volumen e histórico siguen pendientes. También la relación entre PDFs, los datos completos de copa, sanciones y destacados. No se midió precisión/tiempo real de OCR ni coste de operación. No se ejecutó el sitio en navegador ni se inspeccionaron llamadas dinámicas; no se puede certificar un inventario de contenido oculto o restringido.

Decisiones para revisión: aceptar la arquitectura modular y las versiones candidatas sujetas a instalación, permitir que B01 avance con fixtures propios y resolver por separado cómo obtener datos reales autorizados. [TASKS](TASKS.md) mantiene cada pendiente sin marcarlo como completado.

## 10. Propuesta de B01

Preparar el esqueleto mínimo y persistencia local, fijar versiones, crear migraciones del núcleo y contratos Zod, cargar dos organizaciones y dos temporadas sintéticas con puntuaciones distintas, y verificar integridad/aislamiento en PostgreSQL. Entregar esquema, fixtures, pruebas y documentación de ejecución. No implementar importadores ni pantallas de los siguientes bloques. Los [criterios de aceptación](ROADMAP.md) y las [tareas de B01](TASKS.md#b01-implementado-y-verificado) permiten revisar ese trabajo por separado.

El trabajo se detiene aquí a la espera de la revisión de B00.
