# Pomares Manager — estado de continuidad

Actualizado: 2026-12-12

## Repositorio y prueba
- Repositorio: https://github.com/luisequeira612-commits/pomares-manager
- Aplicación publicada: https://luisequeira612-commits.github.io/pomares-manager/
- Proyecto pensado para navegador móvil/Android; el usuario trabaja desde Android y no dispone de PC.
- No afirmar que la interfaz se ha probado visualmente en el dispositivo: esa validación depende de la prueba manual del usuario.

## Integración reciente
- PR #1–#10 están integradas en `main`, según el estado de trabajo confirmado en la sesión.
- PR #11, **Stabilize live Gamecast layout and runner data**, fusionada mediante squash.
- Commit de integración de PR #11: `842509562fc1ff1253ce50d095ef47d05e2f0ab8`.
- GitHub Actions posterior a la fusión: Engine tests run `48942927937` terminó en `success`; Deploy playable preview run `48942927933` terminó en `success`.
- URL de prueba para Android: https://luisequeira612-commits.github.io/pomares-manager/

## Gamecast actual
- Experiencia de partido a pantalla completa, compacta y responsive.
- Marcador por entradas, carreras/hits/errores, diamante, bateador/lanzador, cuenta y controles inferiores.
- No reintroducir el panel Play-by-Play: fue eliminado deliberadamente y sustituido por un flash breve de jugada sobre el diamante.
- Velocidad normal ajustada a 2.8 s por avance; lenta 4.2 s y rápida 1.2 s.
- Corredores: la interfaz resuelve nombres desde objetos o identificadores de jugador y evita mostrar el texto genérico «Corredor».
- Otros partidos: la franja de resultados usa `state.roundSessions` y permite desplazamiento horizontal.
- PR #11 corrigió recortes del linescore y del panel de otros partidos, nombres de corredores y duración/espacio del flash.
- La automatización valida sintaxis y pruebas del repositorio; todavía falta revisión visual real en Android de nombres completos, ocupación simultánea de bases, marcador y los nueve encuentros restantes.

## Próximo paso obligatorio
Solicitar al usuario que abra la URL publicada en Android y revise el Gamecast con una partida en curso. Si detecta un defecto, pedir captura y corregirlo en una PR pequeña. No declarar el Gamecast visualmente terminado antes de esa comprobación.

## Reglas y decisiones de producto
- Liga de 20 equipos en dos grupos, con calendario y playoffs definidos en `docs/WORK_STATE.md`.
- La liga empieza desde cero: jugadores activos y managers sin palmarés; sin premios, títulos, récords ni Salón de la Fama precargados. El Salón de la Fama comienza vacío; solo retirados pueden ingresar por méritos logrados durante la partida.
- Características aprobadas: estrategias, rotación, alineaciones/orden al bate, lesiones, premios, asistencia/popularidad, ingresos adicionales, mejoras del estadio, expectativas de directiva, rivalidades, récords dinámicos, prensa/noticias, Juego de Estrellas y museo del equipo.
- Descartadas: retiro de números, scouting avanzado, roles/especialidades extra, personalidades, mentoría y equipos de desarrollo/reserva.
- Bóer y Dantos comparten Estadio Nacional Soberanía; no deben jugar como locales el mismo día.
- Mantener los datos de plantillas y ratings como ficticios/propuestas del juego, nunca como datos oficiales.

## Criterios de trabajo
- Hacer cambios pequeños y verificables en ramas/PR separadas.
- Ejecutar y esperar CI antes de fusionar; verificar despliegue antes de afirmar que está publicado.
- No modificar reglas del motor al corregir únicamente la presentación del Gamecast.
- Preservar compatibilidad de partidas guardadas y añadir pruebas de regresión para cambios del motor.
- No afirmar pruebas manuales que no se hayan realizado.
