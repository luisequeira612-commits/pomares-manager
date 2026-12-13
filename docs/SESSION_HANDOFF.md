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


## Continuidad actualizada — 2026-12-13
- Última integración confirmada: PR #46 fusionada en `main`, commit `94c6123adcbecb67fc599642e0fa35d0826ca06c`. Corrige cotización y sincronización de mejoras de estadio/finanzas; CI 3/3 success. No cambia el formato ni la versión de `localStorage`.
- La mejora de entrenamiento individual está integrada en `main` mediante PR #47, commit `9cd5e6dbd76abd2abf1da5a397db1520ae9ff3d7`. Permite asignar a cada jugador un atributo de desarrollo prioritario. Bateadores: contacto, poder, velocidad, defensa. Lanzadores: velocidad de lanzamiento, control, movimiento, resistencia. El atributo recibe progreso adicional al cierre de temporada, sin costo extra y sin superar el potencial. Se añade selector a la tabla de plantilla y pruebas de motor. No se modifica la versión del guardado; las partidas antiguas simplemente carecen de `developmentFocus`.
- El enfoque no se puede cambiar durante una jornada en curso. Se persiste en la partida y se mantiene hasta que el usuario lo cambie.
- PR #36 (`feat/postseason-player-statistics`) y PR #37 (`feat/postseason-gamecast-engine-improvements`) continúan abiertos, pero sus bases están obsoletas y actualmente no son mergeables. No fusionar ninguno a ciegas; revisar diffs y rescatar solo lo que falte en `main`. PR #37 agrupa muchos cambios en un solo paquete; parte de su alcance ya está cubierto por cambios posteriores en main.
- Mejoras aprobadas por el usuario para desarrollar/auditar: estrategias, rotación, alineaciones/orden al bate, lesiones, premios, asistencia y popularidad, ingresos adicionales, mejoras del estadio, expectativas de directiva, rivalidades históricas, récords históricos dinámicos, prensa/noticias, Juego de Estrellas, retiro de números, museo del equipo y scouting avanzado. Antes de programar cada una, verificar si ya existe y evitar duplicados.
- Decisiones descartadas: no añadir roles/especialidades extra ni sistemas ajenos a las propuestas aceptadas.
- Criterios obligatorios: ramas pequeñas y PRs separados; pruebas automatizadas y CI verde antes de fusionar; preservar partidas guardadas; no declarar prueba visual Android si el usuario no la ha hecho; el usuario trabaja desde Android sin PC.
- URL del juego: https://luisequeira612-commits.github.io/pomares-manager/


## Próxima fase — estadísticas individuales de playoffs — 2026-12-13
- Rama actual: `feature/postseason-player-statistics-port`.
- Port limpio del alcance útil del PR #36: guardar deltas de cada partido de playoffs en `player.postseasonStats`, sin alterar `team.playerStats` de temporada regular; archivar `postseasonHistory` al comenzar una nueva temporada; mostrar totales y líneas por temporada en la ficha individual.
- Al simular un juego de playoffs, `play(temp, ...)` con `trackStats:true` ya actualiza el récord del manager a través de referencias compartidas. No llamar otra vez a `recordManagerGame(s,...)`, para evitar contar dos veces el mismo juego.
- Mantener fatiga/recuperación, rotación y lesiones que ya existen en `main`; no sustituir esa lógica por el código antiguo del PR #36.
- Pruebas: aislamiento de estadísticas regulares, deltas de playoffs, archivo entre temporadas y un solo juego acreditado al récord de cada manager.
- PR #36 y #37 originales siguen abiertos y divergentes (base antigua); no fusionarlos directamente.


## Integración de estadísticas de playoffs y nueva fase — 2026-12-13
- PR #48 se fusionó en `main` con commit `59091ead243c7bc9dc938e9ebdf4f5d889cc9327`. CI 3/3 success; el job principal pasó 262 pruebas. Estadísticas de playoffs ahora se guardan separadas de las regulares, se archivan por temporada y aparecen en fichas de jugadores.
- PR #36 original se cerró como obsoleto/sustituido por el port limpio de PR #48.
- Nueva rama: `feature/fan-popularity-attendance`. Implementa popularidad del club (0–100), visible en la tarjeta de organización y aplicada al cálculo de asistencia. La popularidad cambia al pasar de temporada según resultados, posición y campeonato/subcampeonato; esto afecta taquilla y merchandising por medio de la asistencia.
- Las partidas antiguas reciben una puntuación estable desde la fuerza del club; el campo nuevo no requiere cambiar versión de `localStorage`.
- PR #37 sigue abierto y divergente; revisar sus cambios por separado, no fusionar directamente.


## Popularidad integrada y retiro de dorsales — 2026-12-13
- PR #49 se fusionó en `main` con commit `663b29bc5a9e38e3bf80535cf1cc9a35306afa10`. CI 3/3 success; 265 pruebas pasaron en el job principal. Popularidad de afición de 0–100 ya afecta asistencia, taquilla y merchandising y evoluciona según resultados/posición/títulos.
- Nueva rama: `feature/retired-player-numbers`. Dorsales únicos 1–99 por equipo; los números de jugadores retirados se reservan y pueden retirarse oficialmente desde la ficha del jugador. La lista de dorsales retirados se muestra en el panel de organización.
- Las partidas antiguas deben migrar números para jugadores activos y reservar números para los retirados históricos sin cambiar la versión de `localStorage`.
- PR #37 sigue abierto y divergente; no fusionar directamente.


## Dorsales integrados y museo — 2026-12-13
- PR #50 se fusionó en `main` con commit `2a5c4d2ca1d46b120750973da30e5ec1d26d40d4`. CI 3/3 success; el job principal aprobó 269 pruebas. Dorsales únicos 1–99, reservas para jugadores retirados y acción de retiro oficial desde su ficha.
- Nueva rama: `feature/club-museum`. Panel histórico del club que muestra campeonatos, subcampeonatos, dorsales retirados, leyendas, récords del equipo, managers históricos y MVPs del Juego de Estrellas. Se deriva de los historiales ya persistidos, sin cambiar versión del guardado.
- PR #37 sigue abierto y divergente; no fusionar directamente.


## Museo integrado y expectativas de la directiva — 2026-12-13
- PR #51 se fusionó en `main` con commit `15a3016d706f4fad33c187c1171c0a6b3bcb7ba3`. CI 3/3 success; 270 pruebas pasaron. El museo del club presenta campeonatos, subcampeonatos, dorsales retirados, leyendas, récords, managers históricos y MVPs del Juego de Estrellas.
- Nueva rama: `feature/board-expectations`. Panel de directiva con meta de posición, posición actual, confianza de 0–100 e historial. La confianza se evalúa al pasar de temporada; una confianza crítica junto a resultados muy por debajo del objetivo puede provocar sustitución del manager.
- Reutiliza `manager.objective.targetRank`; no duplicar objetivos existentes.
- PR #37 sigue abierto y divergente; revisar sus cambios por bloques, no fusionar directamente.


## Expectativas de directiva integradas y rivalidades — 2026-12-13
- PR #52 se fusionó en `main` con commit `620ff13eb9f2f144f30a07a848cb93004be877db`. CI 3/3 success; 273 pruebas pasaron. La directiva tiene objetivo de posición, confianza e historial; confianza crítica y mala posición pueden causar sustitución de manager.
- Nueva rama: `feature/historical-rivalries`. Registro de enfrentamientos directos por pareja de equipos, con balance, carreras, juegos de playoffs, resultados recientes e intensidad. Se actualiza en simulación de jornada, Gamecast y playoffs, evitando duplicados por clave de juego.
- Historial persistente con últimos 12 marcadores y últimas 50 claves por rivalidad para evitar crecimiento excesivo.
- PR #37 sigue abierto y divergente; no fusionar directamente.


## Rivalidades integradas y scouting avanzado — 2026-12-13
- PR #53 se fusionó en `main` con commit `5d65de2fcecf164b85a4f89055353e6c7f1595b0`. CI 3/3 success; 276 pruebas pasaron. Rivalidades head-to-head registran temporada regular, Gamecast y playoffs con idempotencia y marcadores recientes.
- Nueva rama: `feature/advanced-player-scouting`. Informes de scouting para jugadores de otras plantillas y agentes libres. Muestran rango de potencial, confianza, fortalezas/debilidades y encaje; se cobra C$ 25,000 + C$ 250 por punto de OVR, una vez por jugador y temporada.
- Para que scouting tenga valor, potencial y atributos de jugadores externos quedan ocultos hasta explorarlos; jugadores propios y retirados mantienen sus datos. Los informes expiran tras dos temporadas y se limitan a 30 por club.
- PR #37 sigue abierto y divergente; no fusionar directamente.


## Estado consolidado — 2026-12-13
- PR #54 se fusionó en `main` con commit `201dcf49bf2afec7d4046d46cefc8cc04389e7e6`. CI 3/3 success; 278 pruebas pasaron. Scouting avanzado: informes de potencial estimado, confianza, fortalezas/debilidades y encaje, con coste visible, persistencia por club y expiración tras dos temporadas.
- El entrenamiento individual no requiere otra implementación: PR #47 ya añade el selector por atributo en la plantilla y el motor aplica una bonificación en el desarrollo de fin de temporada.
- PR #37 continúa abierto y no mergeable (base `71975ebd03aff5cfc9c53e5cd2924ab182a7a263`, head `8a15ee8136c13d90d20818847b2078a910da4f59`, 10 commits/6 archivos). Sus funciones de exportar/importar guardado, advertencia de guardado, navegación y actualización de récords tienen equivalentes en `main`; no fusionar entero. Auditar únicamente diferencias únicas si aparece una necesidad concreta.
- Esta rama añade `node --check js/ui.js` al workflow para detectar sintaxis rota en interfaz antes de tests.
- Los sistemas propuestos principales están implementados o ya existían. Prioridad siguiente: playtest real del usuario y corrección de bugs encontrados, sin duplicar funcionalidades.


## Corrección de sustituciones en vivo — 2026-12-13
- Rama `fix/live-substitution-bench-availability`: corrige selectores vacíos de bateadores emergentes y defensores cuando `team.bench` está vacío/desactualizado durante una sesión activa.
- La banca se deriva de jugadores de posición fuera de la alineación, excluyendo `removedPlayers` y lesionados; UI y motor comparten esa fuente. Se preserva la regla de no reingreso y no se cambia `localStorage`.
- Añadida prueba de regresión que vacía `bench` en una sesión activa, verifica reconstrucción, cambio correcto y rechazo del jugador saliente.
- Pendiente: CI verde y prueba manual del usuario en Android.


### Seguimiento CI — 2026-12-13
- La primera ejecución detectó un único fallo de regresión: al excluir jugadores lesionados de la lista de banca, la validación devolvía el error genérico de banca antes que el error específico de lesión.
- Se corrigió el orden de validación en `changeGameBatter` y `changeGameDefender`: primero se informa si el jugador está lesionado y después se comprueba su pertenencia a la banca disponible.
- Commit correctivo: `ccc1d00d444c7d036d8f23448e5bc6ee3abdd6d8`. CI debe repetirse antes de fusionar PR #56.


### Seguimiento 2026-12-13 — listas de cambios en vivo
- Se corrigió una llamada de la interfaz que enviaba el estado y el ID a `availableGameBench` en lugar del equipo, dejando vacía la lista de bateadores emergentes.
- El helper ahora admite tanto el objeto equipo como la firma compatible `(state, teamId)` para evitar que una llamada equivalente vuelva a vaciar la banca.
- Se amplió la prueba de regresión para comprobar ambas formas de invocación. La versión anterior sí se había desplegado; el workflow de GitHub Pages terminó correctamente, así que este seguimiento corrige un defecto real de la implementación y no solo un problema de caché.


## Continuidad — actualización tras PR #74 — 2026-12-13
- PR #74 integrado en `main` (merge commit `5c6ba711411e82a0be442fc0d1d263a30d02db8e`); los cuatro checks del último HEAD terminaron en success.
- La fase de traspasos conserva estadísticas en el club de origen, suma la línea individual entre clubes y archiva splits/partidos por plantilla. Se añadió cobertura para Gamecast y partidas antiguas.
- PR #37 se cerró sin fusionar: rama antigua divergente, con funciones ya implementadas en cambios posteriores. No usar su head como base.
- Rama documental actual: `docs/phase-3-integration-handoff`; mantener el trabajo de producto en PRs pequeños y separados.
- Próximo bloque de auditoría: finanzas/taquilla, estadísticas de temporada y playoffs, guardados/migraciones y Gamecast E2E. El usuario trabaja desde Android y no dispone de PC.


## Continuidad tras PR #77 — 2026-12-13
- PR #77 `fix: track postseason finances separately` está fusionado en `main`; merge SHA `3f813b4f87daad144bc5bc3c0b9ab77fb4521392`. Los cuatro checks del HEAD fueron success (incluido browser regression).
- El ledger de postemporada ahora se mantiene separado de temporada regular, registra caja/ingresos/gastos y se archiva al coronar al campeón sin duplicar movimientos. Prueba automatizada de regresión añadida.
- No asumir que la auditoría financiera está completa: falta inspeccionar la UI de finanzas para confirmar que muestra el ledger de playoffs activo y archivado, y probar persistencia/migración de saves antiguos y conciliación de temporada completa.
- Próximo paso: auditoría de UI financiera + guardado/carga y migraciones; mantener cambios pequeños en ramas y exigir CI completo antes de fusionar.


## Continuidad — Fase 4 de auditoría integral — 2026-12-13
- Fases técnicas 1, 2 y 3 integradas: PR #70–#74, con ampliaciones posteriores #81–#85. Última integración: PR #85, squash commit 820c41ce6c05f308dd4c7a2b8c71d27b72f818c0; checks finales de test, browser, build y deploy: success.
- PR #86 cerrada sin merge: no limitar seasonTeamGames a session.appeared; el campo mide partidos del club durante la pertenencia del jugador y alimenta elegibilidad AVG/ERA, no apariciones personales.
- No hay PRs abiertas en el repositorio al actualizar esta nota.
- Fase actual: **Fase 4 — auditoría integral y consolidación**. Pendientes: apelaciones/tag-up, decisiones W/L/SV, ER/UER, pruebas estadísticas a gran escala, guardados/migraciones, validación manual Android, escenarios límite de playoffs/desempates, calendario fechado, decisión de acumulación regular+playoffs, modos interactivo/simulado de eventos de mitad de temporada y conciliación financiera.
- Consultar docs/WORK_STATE.md, sección «Reconciliación de fases y auditoría final», para el inventario detallado y criterios de cierre.
- Mantener PRs pequeñas, CI verde en el HEAD exacto y validación Android sin afirmar pruebas manuales que el usuario no haya realizado.
