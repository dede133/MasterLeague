# Evidencias visuales — B03.1

Capturas Playwright/Chromium de la aplicación con PostgreSQL real y datos propios. Se conservan las capturas B03 originales para comparar. Las imágenes terminadas en `-viewport` muestran exactamente el área de dispositivo solicitada; las demás muestran la página completa o el componente indicado. La barra móvil fija aparece a la altura de su viewport en las capturas completas, no como una sección intercalada del documento.

## Comparación directa con la misma división A

- [Antes/después móvil](comparison-mobile.png): dos vistas de 390×844, sin cambiar sus datos.
- [Antes/después escritorio](comparison-desktop.png): dos vistas de 1440×900, recortando únicamente el alto de la captura B03 anterior para igualar el viewport.
- Se regeneran con `powershell -NoProfile -File scripts/compare-b03.ps1`. Son composiciones de capturas propias, no imágenes generadas.

## Primer viewport — referencia principal

| Pantalla                         | 390×844                                | 768×1024                                | 1440×900                                     | 1920×1080                                |
| -------------------------------- | -------------------------------------- | --------------------------------------- | -------------------------------------------- | ---------------------------------------- |
| Inicio Liga del Parque           | [Móvil](home-390-viewport.png)         | [Tablet](home-768-viewport.png)         | [Escritorio](home-1440-viewport.png)         | [Amplio](home-1920-viewport.png)         |
| Segunda División                 | [Móvil](second-390-viewport.png)       | [Tablet](second-768-viewport.png)       | [Escritorio](second-1440-viewport.png)       | [Amplio](second-1920-viewport.png)       |
| Menú de organización y temporada | [Móvil](context-menu-390-viewport.png) | [Tablet](context-menu-768-viewport.png) | [Escritorio](context-menu-1440-viewport.png) | [Amplio](context-menu-1920-viewport.png) |
| Roble de A: reutilización        | [Móvil](original-a-390-viewport.png)   | [Tablet](original-a-768-viewport.png)   | [Escritorio](original-a-1440-viewport.png)   | [Amplio](original-a-1920-viewport.png)   |

## Componentes y navegación

| Evidencia                                  | 390px                                 | 768px                                  | 1440px                                      | 1920px                                  |
| ------------------------------------------ | ------------------------------------- | -------------------------------------- | ------------------------------------------- | --------------------------------------- |
| Próximos partidos                          | [Móvil](upcoming-390.png)             | [Tablet](upcoming-768.png)             | [Escritorio](upcoming-1440.png)             | [Amplio](upcoming-1920.png)             |
| Últimos resultados                         | [Móvil](results-390.png)              | [Tablet](results-768.png)              | [Escritorio](results-1440.png)              | [Amplio](results-1920.png)              |
| Clasificación de segunda y aviso de corte  | [Móvil](standings-390.png)            | [Tablet](standings-768.png)            | [Escritorio](standings-1440.png)            | [Amplio](standings-1920.png)            |
| Navegación a primera                       | [Móvil](division-navigation-390.png)  | [Tablet](division-navigation-768.png)  | [Escritorio](division-navigation-1440.png)  | [Amplio](division-navigation-1920.png)  |
| Tabla original A y discrepancia conservada | [Móvil](original-a-standings-390.png) | [Tablet](original-a-standings-768.png) | [Escritorio](original-a-standings-1440.png) | [Amplio](original-a-standings-1920.png) |

Páginas completas: `home-{ancho}.png`, `second-{ancho}.png`, `context-menu-{ancho}.png`, `original-a-{ancho}.png`, para los mismos cuatro anchos. Por ejemplo [segunda completa móvil](second-390.png) y [segunda completa escritorio](second-1440.png).

El directorio `regression/` conserva la cobertura de las siete selecciones anteriores A/B a 390,768 y1440px, sin sobrescribir B03. Incluye [nombres muy largos a 360px](regression/long-names-stress-360.png): ensayo del DOM posterior a navegación real, sin persistir sus textos. Comprueba alineación equipo/marcador dentro de 1px y ausencia de overflow. La navegación de prueba también recorre tercera, Copa, grupos y eliminatorias.

[data-integrity.json](data-integrity.json) procede de la lectura auditada de PostgreSQL. Reproducción de datos en [DEMO_DATA](../../DEMO_DATA.md) y resultados en [B03_1_REPORT](../../B03_1_REPORT.md).
