# B08.2 — Demo privada de Estadi Atletisme

**Estado: demo local funcional con muestra real verificada; ampliación de la temporada pendiente de autorización escrita suficiente o de una exportación facilitada por los organizadores.** No se modificó el dominio, el importador, los componentes ni la arquitectura. No hubo commits, pushes, publicación ni despliegue.

## Resultado efectivo

B08.2 conserva la importación independiente creada en B08.1. Contiene cuatro partidos finalizados de una jornada de segunda división y ocho equipos únicos. Esa es toda la información deportiva real nueva disponible en la aplicación. La importación se verificó con el contrato B02, preview, apply y revisión humana; véase [informe B08.1](B08_1_REPORT.md). La fila sin resultado se excluyó por estado ambiguo.

| Área                    | Datos incorporados a la demo                                                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Primera división        | Ninguno                                                                                                                                                                                                           |
| Segunda división        | 8 equipos únicos de los cuatro partidos importados; 1 jornada con 4 partidos, todos con resultado verificado                                                                                                      |
| Tercera división        | Ninguno                                                                                                                                                                                                           |
| Copa                    | Ninguno                                                                                                                                                                                                           |
| Calendario completo     | No; solo fecha y hora de los cuatro partidos importados                                                                                                                                                           |
| Clasificación publicada | Ninguna                                                                                                                                                                                                           |
| Clasificación calculada | Ninguna: las reglas de puntuación se desconocen                                                                                                                                                                   |
| Goleadores              | Ninguno                                                                                                                                                                                                           |
| Discrepancias           | OCR confundió caracteres/nombres y un marcador; se corrigieron mediante cotejo visual. Una quinta fila quedó excluida por estado ambiguo. No se comparó contra calendario ni clasificación, que no se extrajeron. |

No se amplió la extracción deportiva en este bloque. No se añadieron datos personales, documentos descargados ni imágenes de origen.

## Revisión de fuentes y alcance

Se reutilizó el inventario de B00 y se consultaron mediante navegación pública ordinaria la página de [segunda división](https://www.estadiatletisme.cat/2a), sus enlaces de calendario, resultados y clasificación, y las [condiciones de uso](https://www.estadiatletisme.cat/condicionsdus). No se repitió el recorrido de inspección de las imágenes ni se descargó contenido deportivo adicional.

La página de resultados presenta rótulos de Jornada 1 a Jornada 10; el inventario B00 documentó páginas de cada división con múltiples imágenes de calendario, resultados, clasificación y goleadores. Una temporada completa de calendarios, partidos, resultados y tablas reconstruiría una parte amplia y central de la información publicada. No es equivalente a la extracción puntual de cuatro resultados de B08.1.

Las condiciones vigentes reservan los derechos y no conceden una licencia general. Permiten usos legalmente permitidos y necesidades propias, y excluyen explotación comercial y usos perjudiciales. El art. 134.1 LPI protege la extracción de partes no sustanciales por usuarios legítimos, sujeto a las obligaciones del apartado 2. La ley contempla supuestos limitados para partes sustanciales; la excepción de uso privado citada en el art. 134.3(a) es para bases de datos no electrónicas. No determinamos aquí si la base concreta está protegida, si la extracción total sería sustancial en términos cualitativos o cuantitativos, ni si se cumplen todos los requisitos de usuario legítimo y explotación normal. Por ello no se utilizó el art. 134 para dar por autorizada la reconstrucción de la temporada. La sentencia [Directmedia, C‑304/07](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:62007CJ0304) confirma que la transferencia tras consulta en pantalla también puede ser extracción, según alcance y circunstancias.

En consecuencia, el límite concreto es el volumen y la finalidad de reconstruir datos de una temporada completa para una demo que se presentará a los responsables de la competición. La muestra anterior no cubre esa extracción. No se afirma que la consulta ordinaria de una página pública esté prohibida ni que haya permiso para copiar una temporada.

## Insumo exacto para continuar

Hace falta uno de estos dos elementos antes de ampliar sustancialmente la importación:

1. **Autorización escrita** de quien pueda autorizar el uso de los datos de competición y del titular pertinente de la base/publicación. Debe cubrir la obtención, transcripción, corrección, almacenamiento local y exhibición en una demo privada ante los responsables; identificar temporada/divisiones/Copa y fechas cubiertas; y aclarar si permite nombres de equipos, resultados, calendario, clasificación y goleadores. No se necesitan derechos sobre diseño, código o imágenes, que seguirán excluidos.
2. **Exportación estructurada facilitada por los organizadores** (CSV, XLSX o JSON de calendarios, resultados, tabla y Copa), acompañada de confirmación de que se puede cargar y mostrar localmente con ese fin. Si se facilitan documentos, deben proporcionarse enlaces/archivos autorizados y su ámbito de uso.

La autorización debe resolver también si la demo puede mostrarse a los responsables en una reunión y si los datos pueden conservarse después. No hace falta solicitar automatización semanal: queda fuera del objetivo actual. No contactaré con terceros ni enviaré formularios sin instrucción expresa.

## Demo local y evidencia

La organización independiente existente usa las mismas rutas y componentes que las demás organizaciones. No se creó una bifurcación especial de Estadi. La página responde localmente y sus capturas de escritorio/móvil se conservan bajo `.local/`, ignoradas por Git:

- Resultados: `http://127.0.0.1:3000/o/estadi-atletisme-2a-sample/sample-dates-2026-j1/lliga-2a-sample-j1/resultados`
- Clasificación: la ruta anterior con `/clasificacion`; muestra que no hay reglas para calcularla.
- Capturas: `.local/estadiatletisme-jornada1/results-desktop.png` y `results-mobile.png`.
- Contrato de importación local excluido de Git: `.local/estadiatletisme-jornada1/import.json`.

Verificación realizada en esta continuación: la ruta de resultados devolvió HTTP 200; el JSON y las dos capturas siguen excluidos por `.gitignore`. Se conserva la validación Playwright móvil/escritorio de B08.1. No hubo cambios de código en B08.2, por lo que no se repitieron typecheck, lint, build ni suites automatizadas.

## Próximos pasos tras recibir el insumo

1. Confirmar que el archivo/autorización cubre los campos y la presentación local descritos.
2. Importar primero segunda división con claves externas estables, procedencia por fila y valores desconocidos preservados; no inferir resultados, descansos, temporada ni reglas.
3. Contrastar calendario, partidos, tabla publicada y cálculo por separado; revisar alias y discrepancias antes de aplicar por B02.
4. Verificar la demo en la ruta compartida y luego repetir el mismo proceso para primera, tercera y Copa dentro del permiso confirmado.

No hay un número fiable de equipos, jornadas o partidos disponibles para las divisiones completas hasta recibir los datos autorizados y validar su contenido. No se anuncia la app como lista para producción.
