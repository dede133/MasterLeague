# Capturas de revisión B05

Chromium real con Next.js y PostgreSQL. `npm run test:e2e` prepara una base efímera propia con A/B y la demostración determinista de 552 registros mediante B02, y genera las capturas. No requiere modificar la base de trabajo. Los PNG se excluyen de Git por la preparación de colaboración; se conservan localmente y se regeneran con esa suite. Los informes e índices sí se versionan.

Cada escena incluye `nombre-ANCHO.png` completa y `nombre-ANCHO-viewport.png` del primer viewport. Matriz: 390×844, 768×1024, 1440×900, 1920×1080. El contenido debe estar visible, con transiciones terminadas y documento arriba. Se mantiene el caret nativo durante la captura para evitar mutaciones del input antes de su hidratación. La barra fija de móvil aparece a la altura de su viewport en las capturas largas; el documento conserva espacio final para consultarlo todo.

| Escena                                     | Móvil                           | Tablet                          | Escritorio                        | Amplio                            |
| ------------------------------------------ | ------------------------------- | ------------------------------- | --------------------------------- | --------------------------------- |
| Primera: ranking de 24 filas               | [390](first-390.png)            | [768](first-768.png)            | [1440](first-1440.png)            | [1920](first-1920.png)            |
| Segunda: ranking de 33 filas               | [390](second-390.png)           | [768](second-768.png)           | [1440](second-1440.png)           | [1920](second-1920.png)           |
| Tercera: selección parcial de 12 filas     | [390](third-partial-390.png)    | [768](third-partial-768.png)    | [1440](third-partial-1440.png)    | [1920](third-partial-1920.png)    |
| Filtro por equipo, posiciones conservadas  | [390](team-390.png)             | [768](team-768.png)             | [1440](team-1440.png)             | [1920](team-1920.png)             |
| Búsqueda de dos homónimos distintos        | [390](search-homonyms-390.png)  | [768](search-homonyms-768.png)  | [1440](search-homonyms-1440.png)  | [1920](search-homonyms-1920.png)  |
| Posiciones por goles, cálculo diferenciado | [390](goals-order-390.png)      | [768](goals-order-768.png)      | [1440](goals-order-1440.png)      | [1920](goals-order-1920.png)      |
| Resumen con goleadores bajo clasificación  | [390](division-summary-390.png) | [768](division-summary-768.png) | [1440](division-summary-1440.png) | [1920](division-summary-1920.png) |
| Copa sin estadísticas individuales         | [390](no-ranking-390.png)       | [768](no-ranking-768.png)       | [1440](no-ranking-1440.png)       | [1920](no-ranking-1920.png)       |

`regression/` recibe las capturas nuevas de las pruebas anteriores, incluyendo calendario, resultados, clasificación publicada/calculada/discrepante, vacíos y organizaciones originales. Los archivos históricos B04 no se sobrescriben. Comparación de continuidad: [resumen B04 móvil](../b04/regression/second-390.png), [resumen B05 móvil](division-summary-390.png), [resumen B04 escritorio](../b04/regression/second-1440.png), [resumen B05 escritorio](division-summary-1440.png).

Contactos reproducibles: `powershell -NoProfile -File scripts/b04-contact.ps1 -Block b05`, archivos `contact-full-ANCHO.jpg` y `contact-viewport-ANCHO.jpg`. Los PNG originales permiten evaluar la legibilidad. [B05_REPORT](../../B05_REPORT.md) recoge pruebas, problemas corregidos y límites; [integridad real de datos](data-integrity.json).
