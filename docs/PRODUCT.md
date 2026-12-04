# Producto

## Propósito

Facilitar la consulta de competiciones de fútbol amateur desde una web accesible y adaptable a distintas organizaciones. La primera referencia funcional es el [portal de fútbol de Estadi Atletisme](https://www.estadiatletisme.cat/f7); la [segunda división](https://www.estadiatletisme.cat/2a) será el primer caso de validación.

## Usuarios y utilidad

- Participantes y seguidores: encontrar competición, jornada, próximos partidos, resultados y tablas.
- Organizaciones: ofrecer información vigente y trazable con su identidad visual.
- Un único desarrollador u operador: mantener fuentes, revisar importaciones y actualizar datos sin un panel complejo.

V1 cubrirá las funciones del portal identificadas en [REQUIREMENTS](REQUIREMENTS.md). La navegación y la presentación se diseñarán de nuevo; no se copiará el aspecto visual del sitio original.

## Principios

La organización, su marca y su adaptador son configuraciones del producto. Incorporar otra liga debe requerir datos y, si cambia la fuente, un adaptador; no cambios en la lógica compartida. La reutilización se demostrará con un segundo caso en B08.

Mostrar siempre el contexto de temporada y competición y la procedencia de la información. Los datos no disponibles deben ser reconocibles. La clasificación publicada y la calculada pueden diferir y deben poder explicarse.

La calidad y la trazabilidad priman sobre la automatización total. Una transcripción revisada es aceptable al comienzo; una cifra inferida sin evidencia no lo es. Los permisos de las fuentes condicionan qué datos pueden incorporarse.

## Exclusiones de V1

Fantasy, quinielas, estadísticas avanzadas, redes sociales, generación de carteles, gestión de plantillas, pagos, aplicaciones móviles nativas y paneles complejos de administración. La presencia de login, tienda o enlaces sociales en el sitio de referencia no los incorpora al alcance.

## Resultado esperado

Un portal moderno que permita consultar la información autorizada de liga y copa, también de temporadas anteriores disponibles, y actualizarla mediante un proceso pequeño, revisable y repetible. No se presupone que la fuente conserve un archivo histórico ni que ofrezca todas las funciones con datos actuales.
