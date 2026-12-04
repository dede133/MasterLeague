# Plataforma de competiciones de fútbol amateur

Plataforma web reutilizable cuyo primer caso de validación será la segunda división de Estadi Atletisme. Se busca equivalencia funcional del portal de fútbol, con datos estructurados e interfaz nueva.

**Estado: B04 implementado para revisión; B03.1 aceptado visualmente.** Portal deportivo con identidad configurable, navegación dinámica, calendario y resultados completos por jornada/equipo, clasificación publicada/calculada y comparación desde PostgreSQL sintético. Se conservan el dominio y el importador. Siguen pendientes la autorización de reutilización, extracción real y validación deportiva de Estadi. B05 no iniciado. No hay despliegue ni commits.

## Ejecutar localmente

Requisitos: Node 22.13+ de la rama 22 o Node 24 LTS (ver `.nvmrc` para el entorno probado: 22.16.0), npm y Docker Compose v2 con el motor iniciado. Versiones exactas en `package.json` y `package-lock.json`.

```powershell
npm ci
npm run env:local
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev
```

Abre la dirección local que imprima Next.js (normalmente `http://127.0.0.1:3000`). Si ese puerto está ocupado, Next elegirá otro. En `/` elige organización. Tras importar la demostración representativa, comienza por `/o/liga-del-parque/2026-27`. A y B siguen en `/o/demo-a/a-2099` y `/o/demo-b/b-2098`. Cambia organización y temporada en los menús de cabecera y divisiones/fases mediante enlaces directos. Desde el resumen accede a Calendario, Resultados y Clasificación; jornadas, equipo y fuente de tabla se conservan en URL. La selección por defecto es la primera temporada del catálogo, sin afirmar que esté activa (el modelo no registra ese estado). [B04_REPORT](docs/B04_REPORT.md) incluye enlaces locales directos a segunda división.

`env:local` genera una contraseña local aleatoria sin mostrarla y no sobrescribe `.env`. `.env.example` contiene solo marcadores; si configuras `.env` manualmente, mantén coherentes `POSTGRES_PASSWORD`, `DATABASE_URL` y `TEST_DATABASE_URL`. No se necesitan APIs o claves externas.

PostgreSQL escucha únicamente en `127.0.0.1:55432`; cambia puerto y URL juntos si está ocupado. Docker conserva los datos en el volumen del proyecto. `npm run db:stop` detiene PostgreSQL sin borrar datos. Cambiar la contraseña de `.env` no cambia la de un volumen ya inicializado; no borres el volumen para resolver un desacuerdo de configuración.

El seed es sintético, transaccional y repetible: inserta IDs estables sin duplicar ni actualizar registros existentes. No es un importador ni una herramienta de sincronización. No lo ejecutes sobre una base de producción.

## Colaborar desde un clon

El repositorio conserva código, tests, scripts, migraciones SQL y metadatos de Drizzle, fixtures propios, `package-lock.json`, documentación y configuración visual compartida. Sigue los comandos de «Ejecutar localmente» y después importa la demostración B02 indicada abajo. Cada persona genera su `.env` con `npm run env:local`; no se comparte la base de datos ni las credenciales de otro entorno. Usa `npm ci` para instalar las versiones fijadas.

`.gitignore` excluye dependencias, builds, archivos de entorno salvo `.env.example`, resultados de pruebas, capturas generadas, sesiones locales de diseño y archivos de editor. Se mantienen los índices e informes de revisión; sus imágenes pueden no estar presentes en un clon. Las capturas B04 se regeneran con `npm run test:e2e`; las anteriores documentan entregas históricas y no se regeneran necesariamente con la interfaz actual. La imagen de investigación B00 se genera con los comandos al final de este README. Ignorar estos archivos no los borra del equipo.

Antes de enviar cambios, revisa `AGENTS.md`, `docs/TASKS.md` y ejecuta las comprobaciones indicadas abajo. Los fixtures son de demostración; no añadas datos deportivos restringidos ni credenciales al repositorio.

## Importación local B02

La referencia visual B03.1 es Liga del Parque, un tercer caso propio y ficticio. Tras migrar y ejecutar el seed A/B:

```powershell
npm run demo:generate
node --import tsx scripts/import.ts preview fixtures/imports/representative.json
npm run demo:import
node --env-file=.env --import tsx scripts/verify-representative.ts
```

La generación no consulta fuentes ni la base. Preview permite revisar el contrato antes de apply; la repetición idéntica no duplica registros. [DEMO_DATA](docs/DEMO_DATA.md) documenta dimensiones, coherencia, cortes y límites. Antes de ejecutar la suite Playwright, incorpora también esta demostración local. A/B se conservan; las pruebas PostgreSQL crean sus propias bases temporales.

Después de migrar una instalación con seed B01, revisa y vincula los datos existentes:

```powershell
npm run import:validate -- fixtures/imports/bootstrap-a.json
npm run import:preview -- fixtures/imports/bootstrap-a.json
npm run import:apply -- fixtures/imports/bootstrap-a.json
npm run import:preview -- fixtures/imports/bootstrap-b.json
npm run import:apply -- fixtures/imports/bootstrap-b.json
npm run import:show -- demo-a UUID_DEL_LOTE
```

En una base vacía, los archivos `initial-a.json` e `initial-b.json` crean las dos organizaciones sintéticas con IDs internos nuevos. Los archivos `bootstrap-*` requieren los IDs del seed y no reemplazan sus datos deportivos. Tras vincularlos, puedes previsualizar ejemplos como `schedule-change.json` o `score-correction.json`; apply modifica esos datos sintéticos, por lo que debe ejecutarse después de revisar el plan.

La referencia del [contrato y CLI](docs/IMPORTS.md) explica actualizaciones parciales, valores desconocidos, clear, alias, códigos de salida e informes. Preview no escribe; apply revalida PostgreSQL y opera en una transacción. Ningún comando descarga fuentes externas. El [informe B02](docs/B02_REPORT.md) detalla las verificaciones y los límites.

## Comprobaciones y herramientas

```powershell
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run test:imports
npm run test:db
npm run build
npm run test:e2e:install
npm run test:e2e
```

`test` ejecuta dominio y contrato/planificación sin necesitar base de datos; `test:imports` selecciona las unitarias de importación. `test:db` exige `TEST_DATABASE_URL` local y permiso `CREATEDB` (disponible en el usuario del Compose): crea bases temporales propias para B01/B02, prueba migraciones, seed e importaciones y elimina únicamente esas bases al terminar. No altera la base configurada ni omite pruebas silenciosamente.

Playwright instala Chromium en la caché del proyecto dentro de `node_modules`, salvo `PLAYWRIGHT_BROWSERS_PATH` explícito. Exige `TEST_DATABASE_URL` local con `CREATEDB`: crea una base efímera propia, migra, carga A/B/C y casos propios vacíos/sin disputar, y elimina únicamente esa base al terminar. Arranca y detiene su propio servidor en `127.0.0.1:3107` con esa conexión, sin reutilizar servidores ajenos ni alterar los datos de trabajo; no ejecutes build y E2E simultáneamente. En este sandbox Windows Turbopack necesitó ejecución fuera del sandbox para crear junctions; no es necesario alterar la configuración del sistema ni habilitar permisos globales.

`npm run db:generate` genera migraciones a partir del esquema Drizzle; `db:migrate` aplica archivos versionados, sin `push`. Las reglas entre tablas se mantienen además en migraciones SQL explícitas. No editar migraciones ya aplicadas. `format` formatea código y documentación activa; excluye los artefactos históricos de B00. Para ejecutar el build: `npm run start`.

## Documentación

| Documento                                         | Responsabilidad                                                      |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| [AGENTS.md](AGENTS.md)                            | Reglas para trabajar en este proyecto                                |
| [PRODUCT](docs/PRODUCT.md)                        | Objetivo, usuarios y límites del producto                            |
| [REQUIREMENTS](docs/REQUIREMENTS.md)              | Inventario funcional y criterios transversales                       |
| [DATA_SOURCES](docs/DATA_SOURCES.md)              | Páginas, formatos, permisos y extracción                             |
| [ARCHITECTURE](docs/ARCHITECTURE.md)              | Stack propuesto, módulos y modelo conceptual                         |
| [ROADMAP](docs/ROADMAP.md)                        | Bloques y criterios de aceptación                                    |
| [TASKS](docs/TASKS.md)                            | Estado verificable, pendientes y siguiente trabajo                   |
| [Informe B00](docs/B00_REPORT.md)                 | Entrega de investigación y propuesta de B01                          |
| [Informe B01](docs/B01_REPORT.md)                 | Modelo implementado, pruebas, límites y propuesta de B02             |
| [Informe B02](docs/B02_REPORT.md)                 | Importador implementado, evidencias y límites                        |
| [DESIGN_SYSTEM](docs/DESIGN_SYSTEM.md)            | Sistema visual, componentes y rutas de B03                           |
| [Informe B03](docs/B03_REPORT.md)                 | Interfaz implementada, validaciones y propuesta de B04               |
| [Informe B03.1](docs/B03_1_REPORT.md)             | Refinamiento visual, comparativas y validación de la demostración    |
| [Informe B04](docs/B04_REPORT.md)                 | Calendario, resultados y clasificación completos; pruebas y límites  |
| [Capturas B04](docs/validation/b04/README.md)     | Revisión de páginas completas, tablas y casos especiales             |
| [DEMO_DATA](docs/DEMO_DATA.md)                    | Generación, importación y coherencia de Liga del Parque              |
| [Capturas B03.1](docs/validation/b03-1/README.md) | Evidencias visuales, tamaños y comparaciones antes/después           |
| [Capturas B03](docs/validation/b03/README.md)     | Índice de evidencias visuales reales y estrés de nombres             |
| [DESIGN](DESIGN.md)                               | Índice de integración del sistema visual para herramientas de diseño |

## Reproducir la prueba local de B00

No consulta la web ni necesita claves o paquetes Python. En Windows, con PowerShell, .NET System.Drawing y Python 3:

```powershell
powershell -NoProfile -File docs/research/render-synthetic.ps1
python docs/research/verify-sample.py
```

El primer comando regenera una imagen propia. El segundo comprueba la transcripción JSON y escribe `validation-report.json`. La salida incluye **dos discrepancias sintéticas deliberadas**; no son errores reales del portal. El hash permite identificar el PNG examinado; puede cambiar al renderizar con otras fuentes o entorno.

La transcripción visual requiere abrir y comparar la imagen con el JSON. Ejecutar el script por sí solo no verifica la lectura de píxeles. La prueba real de OCR y la conciliación de datos oficiales siguen pendientes por las limitaciones de acceso y reutilización documentadas.
