# Capturas reales — B03

Generadas con Playwright/Chromium sobre la aplicación local y PostgreSQL con seed B01, sin sustitución de consultas por arrays. Cada archivo es una captura completa desde el principio de la página, sin animaciones. La barra móvil fija aparece a la altura de su viewport original dentro de la captura completa; no es una sección repetida o un fallo de contenido.

| Selección                            | Móvil 390 × 844             | Tablet 768 × 1024            | Escritorio 1440 × 1000            |
| ------------------------------------ | --------------------------- | ---------------------------- | --------------------------------- |
| A · inicio, temporada a-2099         | [Móvil](a-home-390.png)     | [Tablet](a-home-768.png)     | [Escritorio](a-home-1440.png)     |
| A · División Roble                   | [Móvil](a-roble-390.png)    | [Tablet](a-roble-768.png)    | [Escritorio](a-roble-1440.png)    |
| A · División Olmo                    | [Móvil](a-olmo-390.png)     | [Tablet](a-olmo-768.png)     | [Escritorio](a-olmo-1440.png)     |
| B · inicio, temporada b-2098         | [Móvil](b-home-390.png)     | [Tablet](b-home-768.png)     | [Escritorio](b-home-1440.png)     |
| B · fase de grupos                   | [Móvil](b-groups-390.png)   | [Tablet](b-groups-768.png)   | [Escritorio](b-groups-1440.png)   |
| B · eliminatorias, plazas pendientes | [Móvil](b-knockout-390.png) | [Tablet](b-knockout-768.png) | [Escritorio](b-knockout-1440.png) |
| B · liga de segunda temporada b-2099 | [Móvil](b-season2-390.png)  | [Tablet](b-season2-768.png)  | [Escritorio](b-season2-1440.png)  |

[Estrés de nombres a 360 × 800](long-names-stress-360.png): modifica únicamente los textos del DOM después de una navegación cliente, sin persistir ni presentar esos nombres como registros deportivos. Comprueba overflow y alineación de los centros de equipo y marcador dentro de 1 px, además de ausencia de errores de página. Los 21 archivos anteriores conservan los nombres leídos de PostgreSQL.

Reproducción: `npm run db:up`, `npm run db:migrate`, `npm run db:seed`, `npm run test:e2e`. El servidor de pruebas usa 127.0.0.1:3107 y se cierra al terminar; la aplicación de revisión se puede arrancar con `npm run dev`. Detalles, límites y resultados en [B03_REPORT](../../B03_REPORT.md).
