## Validación selectiva de sesiones Gamecast en guardados — 2026-12-22

- PR #329 (`fix/validate-gamecast-sessions`) integrada en `main` mediante squash (`5d4dc753018643e1d3bc51de729449f304bc9139`). La carga local y la importación JSON sanean sesiones malformadas sin invalidar el resto del guardado.
- Se descartan por separado sesiones de liga, Juego de Estrellas y playoffs; los equipos temporales de exhibición/postemporada se validan contra sus plantillas correspondientes.
- Se comprueban identificadores de equipos y jugadores usados por la sesión, snapshots de alineación, estado de pitcheo, corredores y estado básico del partido (entrada, mitad, marcador, líneas y turno pendiente).
- La interfaz muestra un aviso cuando descarta sesiones; equipos, plantillas, calendario, resultados, economía y demás progreso permanecen disponibles.
- Se conserva `version: 2`, la clave `pomares-manager-v1` y el formato general del guardado. No se cambian reglas de simulación.
- Se añadieron regresiones para save sano, sesión de liga inválida, All-Star inválido, playoffs inválidos, estado imposible e importación saneada.
- GitHub Actions #50998463806: sintaxis de `js/engine.js` y `js/ui.js`, más pruebas enfocadas de sesiones Gamecast, completadas correctamente.
- Pendiente: realizar prueba manual de carga/importación en navegador y Android. No se afirma validación visual en el dispositivo.

> Nota de vigencia: las especificaciones antiguas de 76 partidos por equipo que aparecen en el historial de diciembre son registros de diseño/migración ya sustituidos. El formato actual es 152 partidos por equipo y 152 jornadas de calendario; 76 es el punto de pausa de mitad de temporada y el tamaño de los guardados antiguos que se migran.

## IA CPU: táctica por serie, postemporada y mercado — 2026-12-17

- El bullpen conserva por lanzador una ventana móvil de tres partidos con lanzamientos y apariciones; la selección penaliza el uso reciente y permite levantar parte de esa penalización en leverage extremo. La comparación de relevistas también incorpora ventaja de mano frente al bateador próximo.
- La IA de alineación añade una señal pequeña de rendimiento de la última temporada a los slots ofensivos, manteniendo la defensa, el platoon y el orden manual del usuario fuera de alcance.
- La postemporada reduce el umbral de pinch-hit, aumenta moderadamente la presión de robo al final de juegos cerrados y reconoce partidos de eliminación en los flujos simulado e interactivo.
- El mercado eleva la prioridad cuando falta un cerrador funcional, la rotación está corta/débil o el lineup tiene un déficit general. La reconstrucción puede reinvertir en academia y training sin bajar la caja de reserva; la inversión de estadio existente sigue separada.
- Las estadísticas individuales de playoffs se suman a team.playerStats una sola vez. postseasonStats se conserva como desglose histórico compatible y se integra en guardados antiguos mediante postseasonStatsIntegrated; W-L regular de clubes no recibe resultados de playoffs. El uso reciente del bullpen también se copia de vuelta al estado de los clubes después de cada juego de playoffs, para que la carga de la serie no se reinicie entre simulaciones.
- En el mercado, cualquier hueco claro eleva la probabilidad de intento a un rango de 78–95%; sin huecos se mantiene la actividad probabilística moderada. Un club que necesita bullpen puede comparar relevistas CP/RP y un contendiente recibe prioridad adicional si falta un cerrador usable.
- En playoffs no eliminatorios se añade una penalización de descanso para CP/RP con apariciones recientes; en juegos eliminatorios se retira esa penalización adicional para permitir el uso del mejor brazo.
- Las decisiones de bullpen dejan lastDecision.reason en el estado de pitcheo; pinch-hit, pinch-runner y cambios defensivos devuelven razones en sus logs de partido existentes. Los eventos breves se integran en las noticias ya disponibles, sin crear un subsistema nuevo ni una pantalla adicional.
- No se implementan niveles de dificultad, no se modifica el lineup/manual del usuario y no se cambia la clave de guardado pomares-manager-v1.

### Prueba manual (3 pasos)
1. Jugar tres partidos consecutivos de una misma serie y revisar que la CPU rote relevistas frescos; en el Gamecast, comprobar el contexto de mano y la razón guardada del cambio.
2. Iniciar una serie de playoffs y avanzar un partido normal y uno eliminatorio; observar pinch-hitters más oportunos y presión de corrido al final con marcador cerrado.
3. Comparar estadísticas de un jugador antes y después de un juego de playoffs y verificar que suben en la misma línea de temporada, mientras la clasificación regular conserva W-L.

## IA CPU: salida de veteranos con renovación rechazada — 2026-12-17

- La auditoría detectó que `aiRenewContract` podía devolver `declined` para un veterano de bajo rendimiento en un club en reconstrucción, pero `newSeason` ignoraba el resultado y mantenía al jugador activo con contrato vencido.
- La pretemporada ahora retira al jugador de la plantilla, lo registra como agente libre y conserva su identidad, estadísticas e historial de carrera.
- El jugador pasa por el flujo normal de agentes libres; no se fuerza un fichaje ni se altera la plantilla del club controlado por el usuario.
- Se añade una prueba de transición de temporada que verifica la salida de la plantilla, el estado de agente libre, el contrato vencido y el historial archivado.
- No se modifican salarios de otros jugadores, presupuestos, criterios de rendimiento, reglas deportivas ni estructura de localStorage.

## IA CPU: normalización competitiva por grupo — 2026-12-17

- La auditoría de la PR #263 detectó que la clasificación pasada a mercado, presupuestos y popularidad se calculaba sobre los 20 clubes juntos, aunque la competencia y los objetivos de manager se organizan por grupos A y B.
- Esto daba a los equipos del Grupo B rangos artificialmente inferiores y podía reducir su actividad de mercado y su capacidad relativa de inversión.
- Se añadió `aiCompetitiveRankIndices(state)`: calcula la posición dentro de cada grupo y la normaliza a la escala histórica 0–19 que ya utilizan las fórmulas económicas y de popularidad. Así se corrige el sesgo sin romper sus umbrales ni los guardados.
- La pretemporada utiliza ahora esos rangos normalizados para popularidad y mercado. La evaluación de contend/rebuild y la inversión de estadio ya utilizaban la posición interna del grupo.
- Se agregó una prueba que exige que ambos grupos compartan exactamente la misma escala: líder = 0, último = 19 y posiciones intermedias proporcionales.
- No se añadieron niveles de dificultad ni se modificaron reglas deportivas, contratos manuales, alineación del usuario o estructura de localStorage.

## Corrección del acceso al Gamecast del Festival y del Juego de Estrellas — 2026-12-15

- Se detectó que `renderMidseason()` generaba el botón `#derby-watch-gamecast`, pero el listener delegado de `#midseason-event` no atendía ese ID. El clic no cambiaba `state.gamecastEvent`, no abría la pantalla ni iniciaba la simulación.
- La interfaz ahora valida que el Festival siga activo, establece el modo `derby`, persiste el estado, renderiza el panel del evento y arranca la reproducción automática en Gamecast. Al volver a entrar, se reanuda desde el estado persistido.
- Se añade una prueba E2E de navegador que prepara la pausa de mitad de temporada, pulsa el botón y verifica la apertura del Gamecast y el inicio del autoplay.
- También se corrige el acceso del Juego de Estrellas: el botón inicia el Gamecast normal, conserva el control del grupo del equipo del usuario y activa el autoplay. Se añade una prueba E2E específica para el Grupo B.
- Las pruebas de ambos eventos bloquean los listeners `pagehide` y `visibilitychange` durante la preparación del fixture, para impedir que la recarga sobrescriba el estado de prueba con el estado inicial de la interfaz.
- Alcance: `js/ui.js`, `tests/gamecast-browser.e2e.cjs` y este documento. No se cambian las reglas del Derby, el motor de swings, el bracket ni las estadísticas.
- CI de la PR #180: `Engine tests`, `Engine tests and ratings report` y `Gamecast browser regression` completados correctamente. La suite enfocada pasó en la repetición; el fallo inicial aislado de carreras limpias no se reprodujo. PR #180 integrada en `main` mediante squash (`d41edaabdffa61b9f172596829aed698af137240`).

## Sensibilidad de demanda de estadios — resultados del diagnóstico

- PR #151 y PR #152 fusionados. La simulación reproducible cubrió 7,600 partidos (20 clubes, 19 estadios compartidos cuando corresponde) durante 2027–2036.
- Demanda base: ocupación proyectada descendió de 24.91% en 2027 a 20.01% en 2036. No hubo partidos al 90% de aforo, llenos ni demanda base superior a la capacidad.
- La fórmula vigente parte de 900 espectadores, suma 35 por victoria y un ajuste por diferencia de fuerza; luego aplica variación determinista, precio y popularidad.
- Sensibilidad sobre los mismos partidos (sin repetir las diez temporadas por escenario): x1.25 = 27.96% de ocupación; x1.5 = 33.55%; x1.75 = 39.14% (5 llenos); x2 = 44.70% (60 llenos). La demanda proyectada no atendida fue 0, 0, 796 y 15,736 respectivamente.
- En el escenario x1.5 se estiman 6,345,673 asistentes adicionales y C$822,399,221 incrementales en taquilla + merchandising durante diez temporadas. Es una extrapolación matemática, no ingreso real ni pronóstico.
- Conclusión: incluso duplicar la demanda deja la ocupación media por debajo del 45%; no hay evidencia para ampliar aforos ni reducir capacidad. La prioridad es revisar la calibración de la fórmula de demanda y su relación con popularidad, victorias y precio.
- Siguiente paso: diseñar y comparar variantes acotadas de la fórmula con los mismos calendarios/semillas, observando ocupación por club y temporada, sensibilidad a popularidad y precio, y frecuencia de llenos. No cambiar `js/engine.js` ni guardados hasta justificar una variante con resultados. Los escenarios no son recomendaciones automáticas.
- Ingreso incremental x1.5 supone precio actual y +8% de merchandising; no resta costos ni modela cambios de precio, comportamiento de compra o efectos secundarios.

## Actualización de elegibilidad de cambios al abrir el panel — 2026-12-13

- La elegibilidad de relevo, defensor y bateador emergente se calcula al renderizar la interfaz. Durante la simulación automática el estado del partido avanza sin ejecutar el render general en cada lanzamiento.
- El botón de cambios ahora refresca la interfaz después de pausar la simulación y antes de mostrar el panel, evitando que el selector/botón de bateador emergente conserve un estado desactualizado.
- La prueba E2E abre el panel, comprueba la elegibilidad actual y lo cierra para dejar avanzar el juego si todavía batea el rival.
- El cambio no altera las reglas de sustitución ni el formato de guardado/localStorage.

## Cobertura E2E del bateador emergente en Gamecast — 2026-12-13

- La regresión de navegador ahora comprueba también el flujo real de bateador emergente, además del relevo y la sustitución defensiva.
- La prueba espera a que el equipo del usuario esté bateando, pausa el Gamecast, abre el panel, realiza el cambio y verifica que el partido reanuda automáticamente.
- La espera usa el estado persistido de la partida y no modifica ni migra el formato de guardado.
- No se modifican js/engine.js, js/ui.js ni la estructura de localStorage; es una ampliación exclusiva de cobertura automatizada.

## Implementación de modos de eventos de mitad de temporada — 2026-12-12

Rama de trabajo: `feat/play-or-simulate-midseason-events`.

- Festival de Cuadrangulares: se conserva el control manual swing/take y se añade simulación automática de todo el bracket; el motor resuelve cada duelo, desempates, rondas y campeón usando el mismo sistema.
- Juego de Estrellas: se añade una sesión de exhibición independiente con dos equipos temporales formados por las convocatorias de Grupo A y B. Puede jugarse lanzamiento a lanzamiento o simularse automáticamente desde el punto guardado.
- El estado de la sesión interactiva queda dentro de `midseasonBreak.allStar` y se persiste con el guardado normal de la carrera.
- Las sesiones de exhibición no registran estadísticas oficiales de bateo/pitcheo, victorias/derrotas, rachas, récords ni ingresos de clubes. Los jugadores reales reciben únicamente la convocatoria y, al finalizar, el premio MVP correspondiente.
- La finalización de los eventos archiva noticias e historiales una sola vez; el avance de temporada sigue bloqueado hasta completar ambos.
- Se agregan pruebas para simulación automática del Derby, avance interactivo del All-Star, persistencia/reanudación y aislamiento de estadísticas oficiales.
- Pendiente: validar toda la suite en GitHub Actions y corregir cualquier fallo antes de fusionar.

## Eventos de mitad de temporada: experiencia interactiva o simulación — 2026-12-12

Decisión funcional confirmada por el usuario:
- El Juego de Estrellas y el Festival de Cuadrangulares deben poder jugarse en modo interactivo o resolverse mediante simulación automática.
- La elección es independiente para cada evento: el usuario puede jugar uno y simular el otro.
- En modo interactivo, el Juego de Estrellas se presenta como un Gamecast de béisbol: avance jugada a jugada y entrada por entrada, con marcador por entrada, cuenta/outs, corredores, bateador, lanzador, acciones y estadísticas del evento. No debe resolverse el marcador completo al pulsar «Disputar».
- En modo simulado, el motor completa el evento sin requerir acciones del usuario y presenta resultado, líneas por entrada, estadísticas y MVP.
- El Festival de Cuadrangulares debe permitir seguir cada turno y cada swing en vivo, con opción de simular automáticamente el evento completo o cada duelo. La experiencia debe mostrar el bracket, participante activo, cuadrangulares y outs; conservar desempates y resultados de cada ronda.
- Ambos eventos deben poder pausarse/continuarse tras guardar y cargar la partida, sin duplicar estadísticas, premios, noticias ni campeones.
- Las exhibiciones no alteran las estadísticas oficiales de temporada regular ni el récord de victorias/derrotas de los clubes.
- La pausa de mitad de temporada no se levanta hasta que ambos eventos estén completados, independientemente del modo elegido.
- No se deben volver a insertar paneles de estos eventos en la vista Liga compacta; su acceso corresponde al flujo de temporada/centro de eventos.
Estado técnico observado en main: el Festival ya tiene acciones manuales de swing/take, pero carece de una ruta de simulación automática y el Juego de Estrellas se resuelve íntegramente con `simulateAllStarGame()`. La implementación debe reutilizar la lógica de sesión/Gamecast existente cuando sea posible, sin contabilizar las exhibiciones como partidos de liga.

## Registro histórico: calendario inicial de 76 partidos — decisión de diseño 2026-12-12 (sustituido por el formato de 152 partidos)

### Calendario propuesto
- La temporada 2027 inicia el **2 de febrero**.
- La temporada regular contiene exactamente **76 partidos por equipo**, organizados en **19 series de cuatro juegos** contra los otros 19 clubes; cada serie conserva dos juegos en casa y dos fuera.
- Ritmo recomendado: una serie de cuatro juegos de martes a viernes por semana. Las 19 series ocupan 19 semanas de juego, con descanso/viaje sábado-lunes entre series.
- La pausa de mitad de temporada se ubica después de la décima serie (40 partidos por club): series 1–10 van del 2 de febrero al 9 de abril; la semana del 13 al 19 de abril queda reservada para Juego de Estrellas y Festival de Cuadrangulares. Ambos eventos mantienen la decisión individual de jugarse o simularse.
- Con inicio el martes 2 de febrero de 2027, la serie 11 empieza el 20 de abril y la serie 19 va del **15 al 18 de junio de 2027**. Por tanto, el cierre regular calculado es el **18 de junio de 2027**; la fecha exacta de cada jornada debe salir del calendario generado, no de un texto fijo.
- Playoffs: seis clasificados; Wild Card al mejor de 3, semifinales al mejor de 5 y Gran Final al mejor de 7. Se reserva julio y agosto para la postemporada, descansos y posibles juegos adicionales; objetivo de cierre: **31 de agosto**. No forzar la final a 10 de noviembre: 76 partidos con cuatro juegos por semana no justifican extender la competición hasta entonces.
- Septiembre a diciembre quedan para descanso, contratos, movimientos de plantilla, premios/cierre de temporada y preparación de la siguiente campaña; enero es la pretemporada inmediata. El calendario debe distinguir fases y fechas reales de partidos, no inventar juegos en días de descanso.
- Cada juego debe mostrar fecha, hora local del juego y estadio en la previa y Gamecast. La fecha debe derivarse de su registro del calendario y persistir en el guardado.
- El motor debe conservar la estructura de 76 jornadas actuales (10 juegos por jornada, un juego por club y jornada), pero asignar fechas a las jornadas y vincular las 19 series de cuatro jornadas. No confundir 76 jornadas con 76 partidos totales de la liga.

### Estadísticas regulares + playoffs: una sola línea de temporada
- La estadística de cada jugador para una temporada combina temporada regular y playoffs; no crear una tabla alternativa de estadísticas de playoffs.
- Los eventos de partido de postemporada deben actualizar los mismos acumuladores team.playerStats[playerId] que usa la temporada regular. Actualmente simulatePostseasonGame ejecuta play con trackStats:false, por lo que no registra estadísticas individuales de playoffs: corregirlo sin duplicar conteos.
- AVG, OBP/SLG si existen, ERA, IP y otros porcentajes se recalculan desde sus numeradores/denominadores acumulados; nunca sumar promedios ni ERA.
- Los líderes, fichas de jugadores, récords de temporada, estadísticas colectivas y archivo de temporada deben consultar ese acumulado combinado.
- Las victorias/derrotas de clubes de la clasificación regular deben permanecer como resultado de temporada regular para decidir posiciones y clasificados. Los resultados de cada serie de playoffs se conservan en su cuadro/serie; no sumar victorias de postemporada a la clasificación regular. Las decisiones W/L/SV de lanzadores y las estadísticas individuales de actuación sí se acumulan en la línea única de temporada.
- Al iniciar una nueva temporada, archivar una sola línea combinada por jugador y temporada; no guardar ni mostrar duplicados por fase.
- Persistencia/migración: partidas existentes deben conservar sus datos; no reconstruir estadísticas de playoffs antiguas que el motor nunca registró ni contarlas dos veces. Añadir pruebas que demuestren que un partido de playoffs suma a los acumuladores existentes una sola vez, que no altera la clasificación regular y que el archivo de temporada conserva el total combinado.

### Estado
- Especificación documentada; todavía no implementada en el motor ni en la interfaz. Implementar en PRs pequeñas: primero fechas/calendario y pruebas; después acumulación estadística de postemporada y migración/archivo.

## Inicio de temporada 2027 y nueva partida — 2026-12-12
- La temporada inicial de toda partida nueva es 2027 (`PM_DATA.season=2027` y `PM_ENGINE.newState()` hereda ese valor).
- La carga automática conserva el guardado existente y su año; no se debe reescribir una partida guardada de 2028 a 2027 porque alteraría su continuidad e historial.
- Se añade el control «Nueva partida». Solo tras confirmación reinicia el estado local con `PM_ENGINE.newState()`, guarda la partida nueva y comienza en 2027 con estadísticas, récords, premios, noticias y palmarés vacíos. «Nueva temporada» sigue avanzando un año y conserva el historial.
- Se advierte claramente que reiniciar elimina el guardado actual de ese navegador. Pruebas cubren el año inicial, el historial vacío y el control de reinicio.

## Identidad de plantillas caribeñas — 2026-12-12
- Los equipos Costa Caribe Norte, Costa Caribe Sur, Las Minas y Zelaya Central comparten un generador regional exclusivamente masculino; el juego representa béisbol masculino y no genera nombres femeninos.
- Los nombres de pila son masculinos y de uso anglófono/creole/local. Los apellidos combinan familias caribeñas documentadas, apellidos miskitos/locales, alemanes, irlandeses, un banco pequeño neerlandés/flamenco y apellidos chinos documentados en genealogía nicaragüense.
- Los apellidos chinos solo aparecen como apellidos; nunca se generan nombres de pila chinos. No se asignan etiquetas étnicas ni se deduce la identidad individual a partir del nombre.
- Los pesos son una decisión de diseño para dar diversidad verosímil a las plantillas, no porcentajes censales. La evidencia disponible para apellidos neerlandeses asentados en la Costa Caribe es limitada, por lo que ese banco es reducido.
- Fuentes consultadas: Eddy Kühl, Primeros Inmigrantes a Nicaragua por Origen (Revista Temas Nicaragüenses No. 77, 2014); Academia de Genealogía de la Diáspora Nicaragüense, Los Chinos en Nicaragua; Baron Pineda, Nicaragua’s Two Coasts (Rutgers University Press, 2006); Matthew L. Fahrenbruch, Chinese Migration to Latin America and the Caribbean.
## Integración y publicación inicial — 2026-12-12
- PR #2 (rediseño responsive) fusionada en `feat/playable-foundation` mediante squash: `81fdec8eb7bc97ada13cf5e1e6fca80a7cd1b654`.
- La PR #1 tenía conflictos porque `main` había avanzado con cinco commits sobre versiones iniciales de archivos también ampliados en la rama. Se compararon esos cambios; la rama de la fundación ya contenía las correcciones equivalentes y pruebas más completas. Se creó un merge commit de reconciliación conservando el árbol validado y uniendo ambas historias.
- PR #1 fusionada en `main` mediante squash: `4e12125091b65f550d32a9a0216001732eddeab4`.
- Validación del head previo a la fusión: GitHub Actions **213/213 pruebas aprobadas, 0 fallos**, y sintaxis de navegación aprobada.
- Después de fusionar, GitHub Actions en `main`: Engine tests y Deploy playable preview finalizaron con éxito.
- URL publicada: https://luisequeira612-commits.github.io/pomares-manager/
- Pendiente: prueba manual del usuario en Android de navegación, alineación, fichajes, finanzas, simulación y guardado/carga. La automatización de motor no sustituye esa prueba real.
- Ninguna PR queda abierta para esta primera entrega; PR #1 y PR #2 están cerradas como fusionadas.

## Segunda fase del rediseño UX/UI — 2026-12-12
- Plantilla: el orden al bate se presenta como nueve tarjetas compactas con turno, selector de jugador, posición y OVR. Se mejora la lectura de rotación, bullpen y banca. Los selectores conservan la clase `.lineup-choice`, el atributo `data-slot` y el listener existente del motor.
- Finanzas: presupuesto arriba; taquilla/instalaciones y balance económico se agrupan en desplegables; contratos quedan separados.
- Mercado: vista independiente visualmente. El listado se conserva dentro de `#club-finances` y dentro del contenedor con el listener delegado original, para preservar las acciones de compra y actualización económica. La sección financiera se mueve entre vistas sin recrear el nodo que tiene los listeners.
- Validación GitHub Actions run #48930844081: sintaxis JavaScript aprobada y **213/213 pruebas, 0 fallos**.
- Sigue pendiente la prueba funcional real en navegador móvil, especialmente cambiar titular, renovar contrato, mejorar estadio, comprar jugador, simular jornada y guardar/cargar. CI de motor y sintaxis no demuestra esas interacciones DOM.
- PR #2 sigue en borrador, basada en `feat/playable-foundation`; no fusionada.

## Validación CI del rediseño UX/UI — 2026-12-12
- GitHub Actions run #1178: éxito. `node --check js/manager-navigation.js` pasó y la suite completa pasó **213/213 pruebas, 0 fallos**.
- La revisión confirma que el diff del rediseño no modifica `js/engine.js`, `js/stats.js`, plantillas, reglas de liga ni persistencia.
- PR #2 sigue abierta como borrador y depende de PR #1. La validación en navegador Android sigue pendiente; CI no sustituye la prueba visual ni la comprobación de interacciones reales.

## Rediseño UX/UI modular — 2026-12-12
- Se abrió la rama independiente `feat/manager-ui-redesign`, basada en `feat/playable-foundation`; no modifica ni fusiona la PR #1.
- Se añadió una capa de presentación en `css/manager-ui.css` y un organizador de pantallas en `js/manager-navigation.js`. El script reorganiza los nodos existentes después de que `js/ui.js` inicializa el juego, conservando sus IDs, listeners y lógica de simulación.
- Navegación propuesta: Inicio, Plantilla y alineación, Finanzas e instalaciones, Mercado de jugadores, Liga y Noticias. En escritorio se usa barra lateral; en móvil, navegación inferior y menú lateral desplegable.
- El Dashboard prioriza el estado del club, próximo partido, finanzas resumidas, plantilla, noticias recientes y progreso de temporada.
- Plantilla conserva los bloques actuales de alineación, rotación, bullpen y roster; Liga conserva playoffs, tabla, estadísticas, premios, palmarés y registros históricos; Noticias conserva filtros y feed. Los filtros de noticias se pliegan bajo un control desplegable.
- El Mercado se presenta como una vista independiente reutilizando el listado que ya genera el sistema financiero y manteniendo sus acciones dentro del contenedor que ya escucha los eventos de compra.
- Se mantienen los IDs existentes y no se modifican `js/engine.js`, `js/stats.js`, datos, reglas ni persistencia.
- Estado: implementación inicial pendiente de validación automatizada de CI y prueba visual/funcional en Android. No declarar el rediseño terminado hasta comprobar navegación, compra de mercado, noticias, simulación y guardado/carga.
- La URL publicada continúa apuntando a la versión anterior hasta que estos cambios se integren y desplieguen.

# Registro histórico de estado de trabajo — Pomares Manager (snapshot 2026-12-11; sustituido)

Última actualización: 2026-12-11

## Proyecto
Simulador y juego de gestión del Campeonato Germán Pomares de Nicaragua, pensado primero para navegador móvil y Android.

## Reglas de liga acordadas
- 20 franquicias, dos grupos de diez.
- Bóer separado de Dantos; Caribe Sur separado de Caribe Norte; Las Minas separado de Zelaya Central.
- Grupo A: Boaco, Bóer, Caribe Sur, Chontales, Estelí, Granada, Jinotega, Las Minas, Masaya y Rivas.
- Grupo B: Carazo, Caribe Norte, Chinandega, Dantos, León, Madriz, Matagalpa, Nueva Segovia, Río San Juan y Zelaya Central.
- Temporada de diseño: 76 partidos por club, 19 series de cuatro contra cada rival, dos en casa y dos fuera.
- Playoffs: seis clasificados; Wild Card al mejor de 3, semifinales al mejor de 5 y final al mejor de 7.
- Las Minas debe reflejar la diversidad onomástica del Triángulo Minero (incluyendo apellidos miskitos, creoles y de otras comunidades) con respeto y sin asignar identidad étnica por apellido.

## Estado técnico en PR #1
Rama: `feat/playable-foundation`. PR #1 abierta como borrador; no fusionar hasta completar revisión funcional y móvil.

- Interfaz responsive en español.
- 20 clubes y 500 jugadores ficticios; 25 por club.
- Alineación de nueve editable desde la pantalla móvil; selección manual del abridor para la próxima apertura dentro de la rotación; los cambios pueden sustituir titulares por jugadores de banca o intercambiar el orden de dos titulares. Banca de cinco, rotación de cinco abridores y bullpen de seis.
- Calendario, tabla, playoffs y guardado local.
- Simulación de partidos con entradas extras y walk-off.
- Estadísticas individuales y colectivas: AVG, hits, dobles, triples, HR, robos, RBI, carreras, BB, SO, TB, IP, ERA, carreras limpias/no limpias (ER/UER), errores defensivos, hits permitidos, HR permitidos, BB permitidos, ponches de lanzador, W/L y SV.
- Líderes de liga, estadísticas por club y libro de récords históricos.
- Estadísticas de postemporada aisladas de temporada regular.

## Avance más reciente
- Corrección del relevo manual: la IA ya no reemplaza automáticamente al relevista que el usuario eligió (por ejemplo, no fuerza al cerrador al iniciar la novena si se seleccionó otro relevista). Se añadió prueba específica; CI #162 aprobó 33/33.
- Validación defensiva adicional: el motor rechaza jugadores de posición usados como lanzadores y evita asignar un suplente que ya figura en otra posición defensiva. Se añadió cobertura automatizada para ambos casos.
- Se añadió selector de abridor: permite escoger cualquiera de los cinco integrantes de la rotación para la próxima apertura, intercambiándolo con el turno que correspondía. No permite seleccionar relevistas como abridores.
- El partido administrado ahora avanza jugada a jugada: cada avance resuelve como máximo una aparición al plato, mantiene outs, corredores y corredores no limpios entre eventos, y actualiza el marcador por carrera sin duplicar las líneas de anotación. Los outs pueden generar dobles plays; también se simulan fly de sacrificio con tag-up: el corredor de tercera puede anotar y el de segunda puede avanzar a tercera, conservando al corredor de primera; y toque de sacrificio con corredores en primera, segunda y/o tercera, avanzando cada corredor una base y anotando desde tercera. En los dobles se limpian correctamente las bases antes de recolocar corredores; el corredor de primera puede intentar anotar y ser puesto out en home. El out queda acreditado al lanzador y, si es el tercero, cierra la media entrada sin sumar la carrera. Al llegar a tres outs se reinicia el estado de bases.
- GitHub Actions #171 aprobó 36/36 pruebas tras la transición a jugada a jugada; #174 y #175 aprobaron 39/39 pruebas después de añadir escenarios deterministas de robo exitoso, caught stealing como tercer out y walk-off por base por bolas con bases llenas. #178 aprobó 42/42 pruebas al cubrir avance múltiple, doble play y boleto con bases llenas. #183 aprobó 44/44 pruebas tras incorporar fly de sacrificio y toque de sacrificio. #185 aprobó el arreglo del avance en dobles; la ejecución #186 valida los dos nuevos escenarios de corredores y tercer out.
- La pantalla muestra outs, ocupación y nombres de corredores, marcador y lanzador activo. El control principal ahora dice «Siguiente jugada».
- Los cambios de lanzador y sustituciones defensivas pueden realizarse entre apariciones al plato; las elecciones manuales de relevista conservan prioridad sobre la automatización.
- Entre medias entradas se puede introducir manualmente un relevista del bullpen del equipo controlado por el usuario; solo se permite cuando ese equipo está defendiendo y el relevista no ha participado.
- Se pueden hacer sustituciones defensivas en C, 1B, 2B, 3B, SS y los tres jardines usando jugadores elegibles de la banca. El sustituto ocupa el mismo puesto al bate; el jugador retirado no puede reingresar.
- La alineación y el equipo controlado quedan bloqueados mientras hay un partido administrado en curso; las partidas guardadas antiguas reciben una alineación defensiva inicial al cargar/iniciar partido.
- Al terminar el partido administrado, se simulan los otros nueve juegos de la fecha para mantener sincronizado el calendario de 10 encuentros.
- Se añadió editor del orden al bate directamente en la tabla de alineación: elegir un suplente sustituye al titular y lo envía a la banca; elegir a otro titular intercambia sus puestos. Se valida que no haya duplicados ni lanzadores en la alineación.
- Prueba automatizada para sustitución, intercambio, tamaño de banca y validación de rol.
- Se conectó selección de relevistas a partir de entradas avanzadas y carga estimada de pitcheos; la simulación estima 3–6 pitcheos por aparición al plato y usa umbrales de 85 para abridores y 30 para relevistas largos.
- El cerrador puede entrar en novena con ventaja de tres carreras o menos.
- Se registran apariciones de relevistas y aperturas. Las decisiones W/L ahora siguen el último cambio de ventaja: el lanzador del equipo ganador en ese momento puede recibir la victoria, y el lanzador que permitió la carrera de ventaja recibe la derrota. Si el abridor ganador no completó 15 outs, se asigna la victoria al primer relevista que registró outs.
- Si el equipo pierde la ventaja y queda empatado, se invalida el candidato a salvamento. El cerrador introducido manualmente en novena con ventaja de una a tres carreras también queda registrado como candidato; la igualdad posterior invalida ese salvamento.
- Se añadieron pruebas para verificar la selección de relevista/cerrador y el umbral de fatiga del abridor.
- Se incorporaron errores defensivos: una jugada puede permitir que el bateador llegue a primera sin hit; se acredita E al defensor, no H al bateador.
- Las carreras anotadas directamente por el error y las anotadas posteriormente por un corredor que llegó por error se registran como no limpias (UER), separadas de ER para calcular la ERA.
- La tabla colectiva muestra errores y el libro de récords conserva la marca de más errores defensivos por equipo.
- Se añadieron pruebas para confirmar errores durante una temporada y que UER no infla la ERA.
- Commits recientes de esta mejora: `05bc8b4`, `042899d`, `059e52a`.

- GitHub Actions #194 aprobó 48/48 pruebas al añadir tag-up desde segunda a tercera en fly de sacrificio con corredores en primera y tercera; se conserva correctamente al corredor de primera.
- GitHub Actions #198 aprobó 49/49 pruebas. Se añadió un primer escenario de apelación por salida anticipada en fly de sacrificio: con dos outs tras el out del bateador, la apelación constituye el tercer out y la carrera no se contabiliza. Esta es una primera aproximación probabilística (5 %), no una implementación completa de las reglas de apelación ni de la jugada de tiempo.
- GitHub Actions #203 aprobó 50/50 pruebas. Se añadieron los dos resultados complementarios con dos outs: sin apelación, el corredor de tercera anota en el fly; con apelación por salida anticipada como tercer out, la carrera queda anulada y los dos outs se acreditan al lanzador. La secuencia aleatoria de la prueba se fijó para forzar realmente un out (la ejecución #202 había detectado que el escenario estaba generando una base por bolas, no un fallo del motor).
- GitHub Actions #205 validó la primera ampliación del modelo de apelación. Si el corredor cruza home antes de la apelación, la carrera se conserva; si la apelación por salida anticipada ocurre antes del cruce, el tercer out la anula. GitHub Actions #207 aprobó 51/51 pruebas, incluyendo ambos órdenes temporales y la acreditación de los outs al lanzador. La secuencia #206 falló inicialmente porque la prueba usó el valor aleatorio contrario al esperado; se corrigió y #207 pasó. Sigue siendo una simulación probabilística, no una secuencia animada de acciones ni una implementación completa de todas las apelaciones del reglamento.

## Pendientes prioritarios
1. Completar el modelo de apelaciones: distinguir apelación antes/después de que el corredor cruce home, tercer out por apelación de fuerza frente a jugada de tiempo y retocar bases; ampliar escenarios de tag-up y validar visualmente en Android.
2. Ampliar escenarios de decisiones W/L/SV y validar el candidato a salvamento en múltiples cambios de ventaja.
3. Refinar la atribución oficial de carreras limpias/no limpias: la versión actual usa una aproximación explícita para carreras relacionadas con errores, no reconstruye todavía si la entrada habría terminado sin el error.
4. Afinar probabilidades de errores, hits, outs y dobles plays con muestras grandes y pruebas reproducibles.

5. Persistencia/migración robusta de partidas guardadas al cambiar el esquema de estadísticas.
6. Validar el flujo visual en Android; CI de motor e interfaz superada en el HEAD `435495c7a0fe083b8d19dceac0d3a39882586b1f` (31/31 pruebas; ejecución #158). La ejecución #158 incluye las validaciones defensivas adicionales.
7. Revisar desempates y playoffs con escenarios límite.

## Criterio de calidad
No presentar estadísticas como definitivas si no derivan de eventos del partido. No etiquetar la distribución, ratings ni plantillas ficticias como datos oficiales. Mantener la PR en borrador hasta que las pruebas y la experiencia móvil estén revisadas.


- GitHub Actions #213: **53/53 pruebas aprobadas**. Se amplió la apelación probabilística por salida anticipada en fly de sacrificio: puede producir un segundo o tercer out; la carrera se conserva únicamente si el corredor ya cruzó home antes de la apelación. Se añadieron dos pruebas deterministas para ambos órdenes temporales cuando la apelación no es el tercer out. La lógica sigue limitada al corredor de tercera en fly de sacrificio: aún no modela el retocado real de bases, las apelaciones por base omitida ni todas las reglas de tercer out.


- GitHub Actions #216: **53/53 pruebas aprobadas**. Se corrigió el avance del corredor de segunda en el fly de sacrificio: su tag-up ya no queda bloqueado automáticamente por una apelación al corredor de tercera. La prueba adicional #217 falló porque no forzaba el fly y la apelación en el orden previsto; se corrigió la secuencia determinista. GitHub Actions #218: **54/54 pruebas aprobadas**, incluida la verificación de que segunda avanza a tercera mientras la apelación elimina al corredor de tercera antes de home. El modelo sigue siendo probabilístico y no constituye aún un sistema general de apelaciones ni de retocado de bases.

- Corrección de apelación por salida anticipada en fly: cuando la apelación es el tercer out, la carrera se anula incluso si el corredor ya cruzó home; cuando la apelación es el segundo out, se conserva la regla temporal (cuenta si cruzó antes). La regla está respaldada por las Reglas Oficiales de Béisbol 5.08(a) y 5.09(c)(1). Se añadió cobertura determinista para el tercer out posterior al cruce de home. Las primeras ejecuciones #220 y #221 detectaron una prueba anterior que describía incorrectamente ese caso como carrera válida; se corrigió el escenario y se mantiene como pendiente modelar el retocado real y las apelaciones por base omitida.

- Registro estructurado de apelaciones en la sesión: cuando ocurre una apelación por salida anticipada, `lastPlay` conserva tipo, corredor, si fue tercer out, orden del cruce de home, entrada y mitad. Se añadió una prueba determinista que verifica el evento y su persistencia en la sesión. GitHub Actions #224 validó el motor (54/54); #225 detectó una comparación de objetos entre contextos de ejecución en la prueba, corregida en #226, que aprobó 54/54. Esto registra el evento, pero todavía no simula el retocado real ni las apelaciones por base omitida.

- Interfaz de partido: `game-session-status` muestra la última apelación por salida anticipada registrada en `session.lastPlay`, identifica al corredor y explica si fue tercer out, si cruzó home antes o si la apelación ocurrió primero. Se limita al tipo de evento actualmente modelado; no se presenta como sistema general de apelaciones. Pendiente: CI de este cambio y luego diseñar seguimiento real de bases tocadas antes de implementar apelaciones por base omitida.

- Registro de jugada por aparición al plato: la sesión conserva bateador, resultado, ocupación de bases antes/después, outs antes/después y carreras anotadas en esa aparición. El marcador interactivo muestra un resumen de la última jugada. Las apelaciones por salida anticipada conservan además sus datos específicos. Importante: son instantáneas de ocupación, no un historial de cada base físicamente tocada; no habilitan todavía apelaciones por base omitida. Se añadió una prueba de persistencia y estructura de la traza.

- Traza ampliada de corredores: cada aparición al plato conserva `scoredRunnerIds` y `runnerEvents`, con corredor, base inicial/final observada y clasificación `scored`, `removed`, `reached`, `advanced`, `retreated` o `held`. Los IDs de corredores anotados se contrastan con el resumen de carreras en pruebas. Límite deliberado: `removed` no identifica todavía la causa de eliminación ni demuestra qué bases tocó el corredor; las apelaciones por base omitida requieren instrumentar las rutas y decisiones de cada corredor, no inferirlas de estas instantáneas.
- El marcador interactivo presenta también un resumen legible de esos movimientos, con nombre del corredor y base de destino cuando se conoce. Para estados `removed` usa una descripción neutral: dejó de ocupar una base, sin atribuir una causa que el motor aún no registra.


- Registro inicial de causas de out: las jugadas ahora conservan eventos identificados para ponche, out del bateador, corredor atrapado robando, corredor eliminado en doble play y corredor eliminado por apelación de salida anticipada. Cada evento de corredor incluye su ID y causa; la interfaz presenta el nombre y una explicación legible. La atribución es deliberadamente parcial: los outs en jugadas de toque/fly de sacrificio y otros contactos no se atribuyen todavía a un defensor o mecanismo específico, y el caught stealing que constituye el tercer out antes de la aparición al plato aún requiere una traza independiente de jugada sin bateador. No inferir causa cuando no se registra.

- El caught stealing que constituye el tercer out antes de la aparición al plato ahora genera `lastPlay` independiente: `batterId:null`, resultado `CS`, bases/outs antes y después, corredor eliminado y causa `caught_stealing`. La interfaz lo etiqueta como jugada sin aparición al plato. La prueba determinista confirma que el cursor de bateo no avanza y que el out se acredita al lanzador.

- El corredor de primera eliminado en home al intentar anotar en un doble ahora queda registrado como evento `out_at_home`, con su ID y causa; la interfaz lo identifica como eliminado en home. La prueba del tercer out verifica que no se anote carrera y que el lanzador reciba el out. Esto mejora la trazabilidad, sin modelar todavía asistencias defensivas ni decisión del anotador.

- La traza de outs distingue el out del bateador en fly de sacrificio (`sacrifice_fly`) y toque de sacrificio (`sacrifice_bunt`), en lugar de etiquetarlos como outs genéricos. La interfaz los explica y hay pruebas deterministas para ambos casos. No cambia el conteo de outs ni las estadísticas del lanzador.

- Cada evento de out ahora conserva el ordinal dentro de la entrada (`outNumber`) y el lanzador responsable (`pitcherId`), además del corredor, causa y condición de out del bateador. El resumen de jugada muestra el número del out; las pruebas verifican el orden 1–2 de un doble play y el tercer out por caught stealing con su lanzador.


### Trazabilidad defensiva de errores
- Las jugadas de error (`ERR`) conservan un evento defensivo con ID del fildeador, posición asignada y causa `error`, además de incrementar su estadística `E`.
- La pantalla de partido muestra el nombre y la posición del defensor al que se acredita el error. Esto evita atribuir errores de forma anónima y deja la base preparada para ampliar las estadísticas defensivas.


### Estadísticas defensivas básicas
- El registro individual de cada jugador incorpora PO (outs completados) y A (asistencias), además de E (errores).
- Los eventos de out guardan las acciones defensivas acreditadas. Los ponches, atrapados robando y outs en home acreditan el out al catcher; el modelo actual acredita los outs restantes al primera base por defecto. En el doble play se añade una asistencia al campocorto o segunda base y el out del corredor al primera base.
- La interfaz muestra los outs defensivos y las asistencias en el resumen de la jugada. Esta atribución es una primera aproximación del simulador: todavía no modela trayectorias de batazos ni decisiones detalladas de fildeo.


### Estadísticas colectivas y líderes ampliados
- Se amplió el módulo de estadísticas derivadas: los totales por club incluyen ahora PO, A, CS, porcentaje de victorias, carreras anotadas/permitidas y diferencial de carreras, además de AVG, ERA y producción ofensiva.
- La tabla colectiva muestra esos campos y el panel individual incluye líderes de atrapados robando, outs defensivos, asistencias y errores, además de hits, extrabases, robos, ponches, ERA y decisiones de lanzadores.
- Criterios de clasificación vigentes: AVG exige al menos 3.1 apariciones al plato por partido del equipo y un AB; ERA exige al menos un out registrado por cada partido disputado por el equipo (equivalente a una entrada por juego). Los líderes de conteo requieren al menos un registro en la categoría.
- Los cálculos siguen derivándose de estadísticas acumuladas del motor. No se inventan cifras para equipos o jugadores sin eventos registrados. Se añadieron pruebas aisladas para AVG, ERA, tercios de entrada, agregados colectivos, elegibilidad, líderes y conservación de récords.


### Carrera histórica y renovación de plantillas — 2026-12-11
- Cada jugador activo mantiene un ID permanente, estadísticas acumuladas de por vida y un historial temporada por temporada. AVG y ERA de carrera se calculan desde AB/H e IPouts/ER acumulados, nunca promediando promedios anuales.
- La ficha individual se abre tocando el nombre del jugador en el roster. Presenta totales de carrera, estado activo/retirado y línea por temporada.
- Al iniciar nueva temporada se archiva una sola vez la campaña anterior, se reinician únicamente las estadísticas de temporada y se conserva el historial. Los jugadores envejecen y reciben una progresión/degradación moderada de atributos.
- Edad de retiro variable entre 36 y 39 años. Cada retiro se conserva en el archivo histórico y genera un novato de 18–22 años en el mismo rol/posición; el club mantiene 25 jugadores. La edad exacta evita que todos se retiren al mismo tiempo.
- La renovación de plantilla no se ejecuta dos veces sobre la misma temporada. Se mantiene el historial de los retirados para que sus fichas sigan consultables.

- GitHub Actions #298: **63/63 pruebas aprobadas** en `3e1e28d24df9a982036746c972bdee0f8ec5136c`. Incluye pruebas de archivo de temporadas, acumulación de carrera, ERA histórica, retiro/regeneración y continuidad de identidad; también valida sintaxis de la interfaz.


### Salón de la Fama y archivo de retirados — 2026-12-11
- Nueva sección permanente de historia de liga: archivo consultable de todos los jugadores retirados, búsqueda por nombre/último club y acceso a la ficha individual completa.
- Clasificaciones históricas de carrera: hits, HR, robos, RBI, victorias de lanzador, ponches y salvamentos; AVG con mínimo de 1,000 AB y ERA con mínimo de 300 IP. Se incluyen jugadores activos y retirados, sumando la temporada actual a las campañas archivadas.
- El archivo usa `retiredPlayers` y las estadísticas de carrera de cada ID; no se eliminan leyendas al regenerar plantillas ni al comenzar nuevas temporadas.

- CI posterior al Salón de la Fama: GitHub Actions #301, **63/63 pruebas aprobadas**; sintaxis de la interfaz y controles HTML validados. PR #1 continúa en borrador y sin fusionar.

### Desarrollo individual por potencial y edad — 2026-12-11
- Se sustituye el incremento uniforme de atributos por progresión individual basada en edad, potencial y tasa de desarrollo estable por jugador (0.7–1.3).
- Desarrollo más activo entre 18–23 años, más lento hasta 26; etapa de máximo rendimiento/mantenimiento entre 27–30; declive gradual desde 31 y más marcado desde 35. Cada atributo cambia de forma independiente y acotada.
- El potencial limita el crecimiento durante la juventud; la valoración global se recalcula tras los cambios. Los jugadores veteranos pueden conservar parte de sus atributos temporada a temporada, evitando una caída idéntica y automática.
- La tasa individual se inicializa también al cargar jugadores antiguos, sin exigir reiniciar partidas guardadas.
- Se añadieron pruebas para desarrollo de jóvenes, declive veterano, límites de atributos y persistencia de la tasa individual. CI pendiente para esta revisión.

### Premios propios de Pomares Manager — 2026-12-11
- Se establece identidad propia de premios, sin importar nombres de galardones de MLB: Jugador Más Valioso, Mejor Lanzador, Novato del Año, Campeón de Bateo, Líder de Jonrones y Guante de Oro por posición (C, 1B, 2B, 3B, SS y OF).
- Los premios se calculan con estadísticas de la temporada: umbrales mínimos de participación para MVP, novato, lanzador, bateo y defensa; el Guante de Oro combina outs/asistencias y penaliza errores.
- Cada ganador recibe un registro permanente en su ficha (player.awards); state.awardsHistory conserva el palmarés por temporada para consulta histórica, incluso después del retiro.
- Se agregó una sección visual de premios de temporada y el listado de reconocimientos en el perfil individual. No se usa el nombre Cy Young ni otros premios de MLB.
- Pruebas añadidas para selección de ganadores y persistencia del palmarés; CI pendiente de esta revisión.


### Palmarés individual ampliado — 2026-12-11
- La ficha del jugador muestra el recuento acumulado de cada premio, incluidos los Guantes de Oro ganados en cualquier posición, y conserva el historial anual.
- Se preparan contadores para convocatorias/MVP del Juego de Estrellas y títulos del Festival de Cuadrangulares.
- Se añadió una función del motor para resumir el palmarés y una prueba de conteo.


### Pausa de mitad de temporada: Festival y Juego de Estrellas — reglas aprobadas por el usuario (2026-12-11)
- El Festival de Cuadrangulares tendrá 8 participantes: los ocho bateadores que lideren la liga en HR cuando se alcance la pausa de mitad de temporada. La clasificación se calcula exclusivamente con estadísticas oficiales acumuladas hasta ese momento; no se eligen por OVR ni por fama.
- Formato: cuartos de final, semifinales y final. Cada bateador dispone de 10 outs por turno; puede dejar pasar lanzamientos sin penalización. Un swing que no termina en cuadrangular suma un out; un cuadrangular no consume outs. Al llegar a 10 outs termina el turno. Avanza quien conecte más HR; los empates se resuelven con ronda extra bajo las mismas reglas. Las estadísticas del festival se guardan separadas de las estadísticas oficiales.
- Calendario de eventos consecutivos: día 1, Festival de Cuadrangulares; día 2, Juego de Estrellas; después se reanuda el calendario regular desde el siguiente partido pendiente.
- La pausa se ubicará tras 36 partidos de temporada por equipo (nueve series completas de cuatro partidos), en lugar de partir una serie en dos. Es el punto medio operativo más cercano que respeta el formato de series de cuatro: 36 de 76 juegos.
- El Juego de Estrellas mantiene dos selecciones (Grupo A y Grupo B), partido de nueve entradas, selección de 25 jugadores por equipo y MVP del encuentro. La selección propuesta sigue ponderando rendimiento (70%) y voto de aficionados (30%).
- El historial individual contará convocatorias al Juego de Estrellas, MVP de ese partido y títulos del Festival, además de los premios anuales.
- Implementación pendiente: pausa/reanudación de calendario y flujo de eventos, selección de líderes de HR al checkpoint, mecánica de 10 outs, persistencia histórica y pruebas de empate/desempate. No marcar como implementado hasta completar UI, motor y CI.


### Primera implementación de la pausa y Festival de Cuadrangulares — 2026-12-11
- El calendario se detiene automáticamente después de 36 fechas (36 partidos por club) y bloquea la simulación de la siguiente fecha.
- Los ocho participantes se congelan según HR oficiales acumulados; los desempates se ordenan por AB y nombre.
- Se implementó el flujo de cuartos, semifinales y final, turnos alternos de 10 outs, lanzamientos dejados pasar sin penalización y swings sin HR que suman un out. Los empates reinician una ronda adicional de 10 outs por bateador.
- La pantalla del festival muestra marcador y turno actual; los eventos siguen separados de las estadísticas oficiales.
- Pendiente en esta etapa: completar el Juego de Estrellas del segundo día y reanudar el calendario solo después de ese partido. Las pruebas de motor verifican convocatoria, pausa, toma de lanzamiento y límite de outs.


### Juego de Estrellas — primera implementación — 2026-12-11
- Se generan dos selecciones de 25 jugadores, una por grupo: 14 jugadores de posición y 11 lanzadores.
- La selección combina 70% de rendimiento estadístico y 30% de apoyo de afición simulado de forma reproducible con valoración del jugador y rendimiento del equipo.
- El partido se simula a nueve entradas, con entradas extras si hay empate. Se archivan resultado y MVP, y se actualizan convocatorias y MVP de Juego de Estrellas en el palmarés individual.
- El evento se guarda separado de estadísticas oficiales; al completarlo se libera el calendario regular desde la fecha 37.
- La interfaz y validación automatizada de este flujo quedan pendientes de completar.


- GitHub Actions #348: **73/73 pruebas aprobadas** para la pausa tras 36 fechas, selección de ocho líderes de HR, festival de 10 outs, Juego de Estrellas y reanudación de la temporada. La validación visual en Android continúa pendiente.


## Gestión económica, mercado e instalaciones — 2026-12-11
- Cada partida nueva comienza con 2,500,000 monedas, aforo inicial de 3,000 espectadores y entradas de 120 monedas.
- Los partidos en casa del club del usuario calculan asistencia según aforo, rendimiento y fuerza relativa; se registran taquilla, nómina operativa y mantenimiento. El balance neto se refleja en el presupuesto y en los totales históricos de ingresos/gastos.
- El estadio admite cinco niveles y aumenta el aforo en 1,200 localidades por nivel; también incrementa el mantenimiento. La ampliación se paga con el presupuesto del club.
- La academia admite cinco niveles. Al generar un regen para el club del usuario, mejora potencial y tasa individual de desarrollo; además, desde el nivel 1 genera entre uno y cinco prospectos jóvenes adicionales por temporada en el mercado de agentes libres, con potencial reforzado. No garantiza prospectos élite.
- El campo de entrenamiento admite cinco niveles y aumenta la velocidad de desarrollo de los jugadores jóvenes del club del usuario, respetando el potencial individual.
- El mercado muestra hasta diez jugadores de reserva disponibles en otros clubes y prospectos de academia/agentes libres. El fichaje tiene un costo calculado por valoración, potencial y edad; se completa mediante intercambio por un suplente del mismo rol para mantener plantillas de 25 jugadores. Se conserva el historial estadístico de ambos jugadores.
- Las mejoras y los fichajes descuentan el presupuesto y se guardan en la partida. Los costos de mejora aumentan por nivel y cada instalación tiene máximo nivel 5.
- Interfaz: panel de finanzas, niveles, aforo, acumulados y acciones de mejora/traspaso; panel histórico de campeones del Festival y resultados/MVP del Juego de Estrellas. La llave economy se inicializa también al cargar partidas v2 anteriores.
- Validación automatizada añadida para ingresos de taquilla, límites/costos de instalaciones, potencial de regens, desarrollo acelerado, intercambios y preservación de estadísticas.
- Pendiente: balance económico tras temporadas completas, salarios individuales negociables, patrocinio/merchandising y mercado de agentes libres; revisión visual real en Android.


### Economía de club y simulación financiera — 2026-12-11
- La nómina del club controlado se carga en cada uno de sus 76 partidos, tanto de local como visitante; mantenimiento de instalaciones también se descuenta por partido. Se evita que el club juegue fuera sin pagar salarios.
- Los ingresos por partido se desglosan en taquilla (solo local), merchandising (proporcional a asistencia) y patrocinio (distribuido a lo largo de la temporada). El patrocinio base es 600,000 monedas por temporada y recibe incrementos modestos por instalaciones y victorias.
- El precio de entrada es configurable entre 60 y 250 monedas. El motor aplica elasticidad de asistencia: precios mayores reducen asistencia; no se supone que subir el precio aumente ingresos automáticamente.
- Los salarios se inicializan individualmente según valoración y rol. La nómina se calcula con los contratos de cada jugador, no como cifra fija del equipo.
- La sección de finanzas permite ajustar contratos de 1 a 5 temporadas y salario anual dentro de un rango vinculado a la valoración. Al expirar un contrato, el modelo renueva automáticamente por dos temporadas con ajuste moderado, evitando que desaparezcan jugadores por un sistema de agencia libre aún no implementado.
- El panel financiero muestra presupuesto, precio de entrada, desglose de ingresos y gastos de la temporada, acumulados históricos, mercado y contratos individuales. El informe anual archiva taquilla, merchandising, patrocinio, nómina, mantenimiento y beneficio; conserva hasta 20 temporadas.
- Se añadió simulación automatizada de una temporada completa y tres temporadas consecutivas para verificar que se registran 38 partidos de local y 38 de visitante, que ingresos y gastos cuadran y que el presupuesto permanece numérico. Se comprueba también el efecto de precios y contratos.
- Pendiente: ejecutar un barrido de escenarios con distintos precios, niveles de instalaciones y contratos, y ajustar las cifras con la experiencia real de juego. No considerar el balance como definitivo hasta revisar esos escenarios y la interfaz en Android.

- GitHub Actions #375 y #377 validaron la economía revisada; #377 aprobó **87/87 pruebas**, incluyendo dos temporadas completas con el club solvente, desglose financiero anual, 38 juegos locales + 38 visitantes, elasticidad de precios y renovación de contratos. El último informe anual queda visible después de cerrar la temporada.

- Ampliación de la prueba de solvencia: ahora simula **tres temporadas completas consecutivas** y verifica 76 partidos financieros por temporada, tres informes anuales archivados, saldo positivo y continuidad de contratos. GitHub Actions #379: **87/87 pruebas aprobadas**.


### Moneda oficial: córdoba nicaragüense — 2026-12-11
- La economía del juego se presenta en córdobas nicaragüenses mediante el símbolo «C$» y separadores de miles en formato es-NI (por ejemplo, C$ 2,500,000).
- Se aplica el formato a presupuesto, taquilla, contratos/salarios, mercado, fichajes, mejoras, ingresos, gastos, balances y mensajes de confirmación/error; los valores numéricos internos se mantienen sin cambios para no alterar las partidas guardadas ni los cálculos.
- El precio de entrada se identifica también como C$ 60–250. La moneda no se guarda como texto: el motor conserva números y solo formatea su presentación.
- Prueba añadida para cantidades pequeñas, grandes y negativas. Pendiente CI y revisión visual en Android.


## Palmarés de campeonatos
- La partida inicia con un palmarés propio vacío: no se atribuyen títulos históricos reales a franquicias ficticias ni se inventan campeones previos.
- Al concluir la Gran Final se archivan temporada, campeón, subcampeón y resultado de la serie (victorias por club). El archivo evita duplicados y sobrevive al cambio de temporada y a la carga de partidas antiguas.
- La interfaz muestra cantidad de campeonatos disputados, ranking de títulos por club y tabla de campeones por temporada.
- Investigación de referencia real: el primer torneo Pomares documentado se jugó en 1980 y Frente Sur-Rivas ganó la final ante León; la etapa reanudada desde 2009 cuenta con campeones documentados año por año hasta 2026. La cronología anterior a 2009 presenta etapas y formatos distintos, por lo que no se mezcla automáticamente con el palmarés ficticio de una partida.

### Criterio definitivo del palmarés: comenzar desde cero
- No se importan campeonatos históricos reales al modo carrera. Todas las franquicias del juego comienzan con cero títulos y el palmarés se construye únicamente con las temporadas simuladas desde el inicio de esa partida.
- No se asignan títulos de antiguas denominaciones o selecciones regionales a los clubes actuales. En particular, el antiguo equipo denominado Costa Caribe no se equipara automáticamente con Costa Caribe Sur ni con Costa Caribe Norte: la composición y representación regional de aquella etapa no corresponde necesariamente a las franquicias actuales.
- El historial real queda fuera del registro jugable para evitar mezclar etapas, equipos y estructuras distintas.

- GitHub Actions #48856010430: **89/89 pruebas aprobadas**, incluida la prueba de archivo de campeón, subcampeón, marcador, protección contra duplicados y conservación entre temporadas.


### Barrido de escenarios económicos — 2026-12-11
- Se añadió una matriz automatizada de cinco temporadas simuladas independientes: entradas a C$ 60, C$ 120 y C$ 250; organización con estadio, academia y campo de entrenamiento en nivel 5; y escenario de nómina elevada al 160% de la base.
- Cada escenario comprueba los 38 partidos de local y 38 de visitante, la conciliación de ingresos (taquilla + merchandising + patrocinio), la conciliación de gastos (nómina + mantenimiento) y la validez numérica del saldo final.
- Las comparaciones verifican que las instalaciones desarrolladas aumentan el mantenimiento, que la nómina elevada incrementa el gasto salarial y reduce el beneficio frente al escenario estándar, y que el estadio ampliado no reduce la taquilla bajo las mismas condiciones de asistencia.
- Esta matriz valida coherencia interna y sensibilidad del modelo; no demuestra todavía que los importes sean realistas para la economía del béisbol nicaragüense. El balance definitivo requiere probar partidas reales y ajustar precios, asistencia, patrocinios y costos según la experiencia de juego.
- CI pendiente para la nueva matriz.


### Trazabilidad de recorrido y bases tocadas — 2026-12-11
- Cada evento de aparición al plato conserva ahora `runnerPathEvents`: ID del corredor, base de origen, secuencia de bases tocadas, base final (si no anotó) y si anotó.
- Se registra el recorrido para fly de sacrificio, toque de sacrificio, sencillo, doble, triple y cuadrangular. Los recorridos distinguen, por ejemplo, al corredor de primera que avanza a tercera de quien completa el trayecto hasta home.
- La traza complementa las instantáneas `basesBefore/basesAfter`; no las reemplaza y no modifica AVG, carreras, outs ni decisiones de pitcheo.
- Se amplió la prueba de trazabilidad para validar IDs, secuencias de bases válidas (1.ª a home), coherencia entre llegada a home y carrera anotada, y base final de corredores que permanecen en circulación.
- Alcance pendiente: todavía no se modela una apelación por base omitida ni la espera en la base de origen antes de avanzar tras un elevado. La nueva traza proporciona la base de datos de jugada necesaria para implementar esas reglas sin inferirlas de las posiciones finales.
- CI pendiente para esta revisión; no declarar aprobada la ampliación hasta que GitHub Actions ejecute la suite.

- Ampliación posterior: los robos exitosos también registran la base alcanzada (primera a segunda o segunda a tercera); un intento fallido no inventa una base tocada. Se añadió una aserción determinista para el robo de primera a segunda.


### Avance después de atrapar un elevado y apelaciones — 2026-12-11
- El fly de sacrificio registra explícitamente en `tagUpEvents` qué corredor esperó en su base de origen hasta que atraparon el elevado y a qué base avanzó. El registro se integra al evento de jugada junto con la ruta de bases.
- Se eliminó la antigua apelación aleatoria: el motor no debe inventar una apelación defensiva ni decidir al azar si el corredor salió antes de tiempo. El comportamiento actual asume un retocado correcto en el fly de sacrificio.
- La apelación real por salida anticipada o base omitida todavía no está disponible como decisión/jugada defensiva. Requiere una acción explícita y resolver el tercer out y las carreras anuladas conforme al orden de las acciones; no se simula hasta contar con ese flujo.
- Prueba determinista: el fly de sacrificio registra el retocado de tercera a home, anota la carrera y no genera un out de apelación ficticio.


### Visualización del avance tras atrapar un elevado — 2026-12-11
- El panel de partido en curso muestra en el resumen de la última jugada qué corredores esperaron en su base hasta la atrapada y hacia dónde avanzaron.
- La información proviene directamente de `lastPlay.tagUpEvents`; no se infiere a partir de las bases finales ni altera las estadísticas.


### Preparación de apelaciones por base omitida — 2026-12-11
- Cada recorrido de corredor distingue ahora `expectedBases` (bases que debía tocar), `basesTouched` (bases registradas como tocadas) y `missedBases` (omisiones verificadas). El esquema se aplica también a robos exitosos.
- En las jugadas actuales, `missedBases` permanece vacío porque el simulador todavía no genera omisiones; no se ofrecen apelaciones ficticias ni se altera el marcador.
- La prueba de recorrido comprueba que las bases esperadas están dentro de las tocadas y que no se inventan omisiones. Este es el contrato de datos previo a habilitar una apelación defensiva válida.
- Pendiente: incorporar la decisión defensiva explícita, validar ventana y corredor/base elegibles, y resolver el tercer out, carreras y estadísticas en una sola transacción comprobable.


### Validador puro de apelación por base omitida — 2026-12-11
- Se añadió `validateBaseAppeal(play, runnerId, base, outs)` como contrato de validación sin efectos secundarios.
- Solo acepta una base obligatoria registrada como omitida en `missedBases`; rechaza corredores ajenos a la jugada, bases no requeridas, bases ya tocadas y conteos de outs inválidos.
- Devuelve si una apelación válida sería el tercer out cuando ya hay dos outs.
- No modifica outs, marcador, carreras, estadísticas ni estado de bases. La acción defensiva y la resolución reglamentaria siguen pendientes; el motor actual no genera omisiones verificadas.


### Detección de oportunidades de apelación — 2026-12-11
- Se añadió `getBaseAppealCandidates(play, outs)`, que reúne únicamente bases omitidas explícitamente registradas y aceptadas por el validador.
- Omite registros incompletos, bases no obligatorias, bases ya tocadas, omisiones duplicadas y conteos de outs inválidos.
- La función es de solo lectura: no ejecuta una apelación ni modifica el partido. Como el simulador aún registra `missedBases: []`, la lista permanece vacía en partidas normales.


### Validación estricta de rutas para apelaciones — 2026-12-11
- Se endureció `validateBaseAppeal`: además de exigir una omisión verificada, comprueba que las bases esperadas, tocadas y omitidas sean números válidos, no estén duplicadas y no se contradigan entre sí.
- Una base tocada no puede figurar simultáneamente como omitida; las bases tocadas u omitidas deben pertenecer al recorrido esperado. Si un ID de corredor aparece en más de una ruta, la apelación se rechaza por ambigua.
- `getBaseAppealCandidates` hereda estos controles y no expone candidatos procedentes de rutas malformadas. No se genera ninguna omisión nueva ni se modifica el estado del partido.
- Se añadieron pruebas para duplicados, bases fuera de rango, contradicciones y rutas ambiguas. Ejecución local/CI pendiente; no declarar las pruebas aprobadas hasta obtener un resultado.

### Robustez de entradas para candidatos de apelación — 2026-12-11
- `getBaseAppealCandidates` ahora exige que la colección de recorridos sea un arreglo y descarta elementos nulos o de tipo inesperado sin lanzar excepciones.
- Se añadió una prueba con jugadas ausentes, colecciones no iterables y elementos malformados; ninguno debe producir candidatos ni interrumpir el motor.
- La protección no crea omisiones ni habilita apelaciones: `missedBases` debe seguir conteniendo una omisión verificada para que el validador acepte una acción.
- Commits: `9dff18c` (motor), `02e49dc` (pruebas). CI pendiente de esta revisión.

### Separación de bases y cruce de home en las rutas — 2026-12-11
- Se corrigió `tracePath`: `expectedBases` y `basesTouched` representan únicamente primera, segunda y tercera; cruzar home se conserva por separado mediante `scored` y `toBase`.
- Las rutas de corredores que anotan ya no registran home como una cuarta base apelable. Esto permite que el validador estricto procese recorridos normales sin confundir el plato con una almohadilla.
- Se actualizaron pruebas de rutas anotadoras y de robo. El cambio no altera carreras, outs ni estadísticas; solo normaliza la traza. CI pendiente.


### Corrección de prueba cross-realm para robo exitoso — 2026-12-11
- CI del commit `03c2bd4` ejecutó 94 pruebas: 93 pasaron y una falló porque el test comparaba directamente un objeto creado dentro del contexto VM con un objeto del contexto Node.
- Se cambió esa aserción a comparación JSON, siguiendo el patrón usado en otras pruebas cross-realm. No se modificó la lógica del robo ni del recorrido.
- Commit de la prueba: `5b3008a`. La ejecución #456 terminó correctamente: las 94 pruebas pasaron.


### CI aprobada y límite actual del sistema de apelaciones — 2026-12-11
- La ejecución #456, sobre el commit `5b3008a`, terminó con éxito: 94 pruebas aprobadas, 0 fallidas.
- La corrección fue únicamente de la aserción cross-realm del test de robo exitoso; no alteró el comportamiento del motor.
- El sistema de apelaciones sigue siendo deliberadamente de solo validación: consulta rutas con `missedBases` ya verificadas, pero el simulador todavía inicializa esa lista vacía y no detecta omisiones reales.
- Próxima tarea segura: diseñar y registrar una acción defensiva verificable (quién reclama, corredor, base, jugada y momento), sin cambiar marcador, carreras ni outs hasta implementar y probar la resolución reglamentaria completa.
- No habilitar botones de apelación mientras no exista una omisión real registrada.


### Segunda corrección de comparación cross-realm — 2026-12-11
- La ejecución #460 detectó una aserción adicional con `assert.deepEqual` sobre `missedBases`, un arreglo procedente del contexto VM. El resultado real era `[]`, pero la comparación estricta de realms distintos falló.
- Se normalizó esa comprobación mediante `JSON.stringify` en el test, sin cambiar el motor ni el contrato de las rutas.
- Commit de prueba: `0e703fb`. La nueva ejecución de CI queda pendiente; no se considera validada hasta que termine.


### CI #461 aprobada y diseño de apelación defensiva — 2026-12-11
- La ejecución #461 sobre el cambio de prueba `0e703fb` terminó con éxito. La corrección de `missedBases` elimina el falso negativo cross-realm; no se modificó el motor.
- Inspección del flujo: `fieldingEvents` registra putouts, asistencias y errores, pero no registra una acción posterior y deliberada de reclamar una base omitida. La interfaz solo presenta el resumen de la última jugada; no hay control de apelación real.
- No es correcto inferir una apelación por el mero hecho de que un defensor haya participado en un out. La siguiente etapa debe registrar una acción explícita del defensor sobre la base omitida, asociada al corredor y a la jugada, y comprobar que el defensor pertenece al equipo que está a la defensiva.
- La posesión/transferencia de la pelota y el momento de la reclamación aún no están modelados. No habilitar la acción ni resolver outs/carreras hasta modelar esos requisitos y sus consecuencias reglamentarias.


### Validador de acción defensiva para apelación — 2026-12-11
- Se añadió `validateBaseAppealAction(play, action, defensivePlayerIds, outs)` al motor y se expuso en `PM_ENGINE`.
- Solo reconoce acciones explícitas de tipo `touch_missed_base`; exige que `fielderId` pertenezca a la lista de defensores, que la pelota esté controlada y que la base haya sido tocada.
- Después delega en `validateBaseAppeal`, por lo que la ruta debe demostrar que ese corredor omitió esa base requerida.
- Devuelve la identidad del defensor, corredor y base, además de `thirdOut` cuando corresponde. Es una validación pura: no registra la acción, no consume la pelota y no modifica outs, bases, carreras ni estadísticas.
- Tests añadidos para defensor ajeno, pelota no controlada, base no tocada, tipo de acción incorrecto, base tocada/no requerida y tercer out. La CI de estos commits aún debe ejecutarse.
- Limitación deliberada: aún no se conecta a la interfaz ni al flujo de partido. La pelota/ventana de apelación y la resolución reglamentaria siguen pendientes.


### Evidencia temporal de la acción defensiva — 2026-12-11
- Se endureció `validateBaseAppealAction`: ya no acepta booleanos genéricos `ballControlled` y `baseTouched`.
- Ahora requiere dos registros explícitos: `ballControl` y `baseTouch`, cada uno con `fielderId` y `sequence`; el toque debe corresponder al mismo defensor y ocurrir en una secuencia igual o posterior al control de la pelota.
- La base reclamada se toma del registro `baseTouch` y se valida contra `missedBases` del corredor.
- Pruebas cubren orden temporal invertido, defensores distintos, secuencias inválidas y evidencia ausente.
- CI #467 (pruebas) y #468 (documentación anterior) pasaron. CI para este endurecimiento aún pendiente.
- Importante: las secuencias todavía son evidencia suministrada a la función; el motor no produce aún un registro cronológico de posesión/toque ni delimita la ventana legal de apelación. Por tanto, la función sigue siendo un validador puro y no habilita acciones de juego ni altera el resultado.


### Corrección de pruebas de apelación — 2026-12-11
- La CI #470 detectó una prueba antigua que aún enviaba los booleanos `ballControlled`/`baseTouched` después de que el validador pasó a exigir registros ordenados `ballControl`/`baseTouch`.
- La prueba del tercer out se actualizó al nuevo contrato; no se relajó la validación del motor.
- CI #470 queda registrada como fallida por incompatibilidad del fixture de prueba. CI #471 valida el contrato nuevo, pero la prueba de tercer out requiere este ajuste y se ejecutará otra vez.


### CI #474 y revisión del registro defensivo — 2026-12-11
- CI #474 terminó correctamente: las 97 pruebas pasan después de actualizar el fixture del tercer out al contrato de evidencia ordenada.
- Se revisó de nuevo `halfInning`: `fieldingEvents` registra créditos de anotación (`putout`, `assist`, `error`), no acciones físicas con posesión de pelota y toque de base.
- Esos créditos no deben reutilizarse ni renombrarse como `ball_control` o `base_touch`: no prueban que el defensor controló la pelota antes de tocar la base.
- No se añadió un registro cronológico artificial. El siguiente requisito de motor es modelar la secuencia física de fildeo/captura y contactos con bases en las jugadas donde realmente ocurran; solo entonces podrá evaluarse una apelación a partir de eventos propios del motor.

### Protección contra apelaciones inferidas — 2026-12-11
- Se añadió una prueba de regresión que combina créditos de putout/asistencia/error y un evento de tag-up, pero sin una omisión explícita en `missedBases`.
- El motor debe seguir devolviendo cero candidatos y rechazar la reclamación: esos eventos describen otras acciones y no demuestran que un corredor omitió una base.
- La prueba nueva queda pendiente de CI; no se cambió la simulación ni se habilitaron apelaciones en pantalla.

### Corrección del fixture de regresión de apelaciones — 2026-12-11
- CI #479 encontró que la nueva prueba marcaba la base 2 como `basesTouched` y al mismo tiempo esperaba el rechazo por falta de omisión verificada. El validador respondió correctamente `base_was_touched`; el fixture era contradictorio.
- Se corrigió el fixture para representar una base no tocada y sin omisión registrada (`missedBases: []`). No se relajó el validador ni se modificó la lógica de juego.
- Corrección de prueba en commit `a087458`; CI de confirmación pendiente.

### Contrato explícito para acciones físicas defensivas — 2026-12-11
- Cada `playEvent` de la simulación paso a paso ahora incluye `defensiveActionEvents: []`, también los eventos de robo que terminan el medio inning.
- La colección permanece vacía deliberadamente: el simulador aún no calcula capturas, control de pelota ni contactos físicos con bases. No se deriva evidencia de `fieldingEvents`, `outEvents` ni `tagUpEvents`.
- Se añadió una prueba que exige que el registro exista y permanezca vacío mientras esas acciones no estén simuladas. No habilita apelaciones ni cambia marcador o estadísticas.

### Primera acción defensiva registrada — 2026-12-11
- En una jugada `ERR`, el simulador ya elige un defensor real de los jardineros/cuadro activos y registra `defensiveActionEvents` con `type: fielding_error`, `fielderId`, `position` y `sequence`.
- El evento físico simulado se registra incluso si `trackStats` está desactivado; los créditos estadísticos `E` y `fieldingEvents` siguen dependiendo de `trackStats`.
- Esto documenta únicamente el error de fildeo. No afirma control de pelota ni contacto con base y no genera omisiones apelables. La secuencia se limita al registro de la jugada actual.
- Nueva prueba de regresión: con `trackStats=false`, una jugada `ERR` conserva `defensiveActionEvents` y el defensor elegido, mientras `fieldingEvents` queda vacío y no se incrementa `E`.
- El resultado `OUT` ahora clasifica la pelota bateada como `fly` o `ground` en `playEvent.battedBall`. Las jugadas no terminadas en out llevan `null`. La clasificación distingue elevados de rodados y condiciona a ella las ramas ya existentes de fly de sacrificio, toque y doble play; todavía no atribuye capturas ni modifica créditos defensivos.
- Las jugadas `OUT` clasificadas como `fly` ahora registran una acción `fly_ball_caught` con defensor, posición y secuencia. Se prioriza un jardinero (`LF`, `CF`, `RF`); si no hay uno válido, se usa un defensor disponible. El mismo defensor recibe el crédito de `putout` cuando las estadísticas están activas. Los rodados no generan esta acción. Esto representa una captura asumida por el modelo de elevado, no una simulación física detallada de trayectoria.
- La primera CI de clasificación (`#497`) falló en cinco pruebas antiguas que dependían de la secuencia de aleatoriedad. Se corrigió para derivar tipo de pelota y jardinero de forma determinista del valor de la jugada, sin consumir llamadas aleatorias adicionales ni desplazar las decisiones posteriores del simulador.
- CI #507 detectó fixtures heredados que fijaban el mismo valor aleatorio para escenarios ahora diferenciados (fly y ground), además de una aserción obsoleta que exigía cero acciones defensivas. Se actualizaron las semillas para solicitar explícitamente elevados o rodados y la prueba general ahora valida la estructura de las acciones sin prohibir capturas legítimas.
- En la segunda ejecución (`#508`), los logs mostraron que una sustitución de semillas había afectado al fixture del fly en vez del del toque. Se corrigieron por nombre de prueba: fly de sacrificio usa un valor de elevado; doble play y toque usan un valor de rodado y una probabilidad de resolución que activa la jugada.
- Se ajustó también el fixture de toque con bases llenas: al ser rodado, la rama de fly ya no consume una llamada aleatoria; la semilla ahora activa directamente la probabilidad de toque.


### Ajuste de rangos aleatorios para rodados — 2026-12-11
- La CI #516 mostró que los fixtures de doble play y toque todavía elegían valores dentro del rango de hit, por lo que el motor no registraba outs. El cambio previo a `.7` no garantizaba un rodado: el límite de sencillos depende de atributos y ajuste de fuerza.
- Se desplazó el valor de resultado a `.85`, fuera del rango de hit para estos rosters, y se separaron las llamadas posteriores: el doble play evita primero el toque y luego activa la eliminación del corredor; los fixtures de toque activan directamente esa rama.
- No se modificó el motor ni se consumieron llamadas aleatorias nuevas. La nueva ejecución de CI queda pendiente.


### CI #520: clasificación de elevado/rodado en fixtures — 2026-12-11
- CI #520 ejecutó 100 pruebas: 97 aprobadas y 3 fallidas (doble play y dos toques de sacrificio). El análisis del orden de llamadas confirmó que el primer valor aleatorio corresponde al conteo de lanzamientos, el segundo a `x` (resultado del turno), y los siguientes a las probabilidades de toque/doble play.
- Los fixtures usaban `x=0.85`, valor que clasificaba el batazo como elevado; por eso no se ejecutaban las ramas de rodado, toque y doble play. Se corrigieron a `x=0.75`, conservando los valores posteriores para que cada rama se active de forma determinista.
- No se cambió el motor. La validación de la nueva secuencia queda pendiente.


### Matriz económica determinista — 2026-12-11
- El reintento de CI #523 terminó correctamente: el job `test` y `node --test` concluyeron `success`; el fallo previo de la comparación de nómina no se reprodujo.
- Para evitar que la comparación entre nómina estándar y exigente dependa de temporadas con resultados deportivos distintos, la prueba de matriz ahora simula cada escenario con la misma secuencia pseudoaleatoria reiniciada. Así los resultados de los partidos y los ingresos variables quedan comparables, mientras que la nómina sigue siendo el factor modificado.
- El helper de prueba restaura `Math.random` en un bloque `finally`; no cambia el motor ni el comportamiento del juego. La validación CI de este ajuste está pendiente.


### Registro de rodados fildeados — 2026-12-11
- Las jugadas que terminan en out por rodado ahora registran `ground_ball_fielded` en `defensiveActionEvents`, con fildeador, posición y secuencia local de la jugada. Se priorizan posiciones del cuadro (C, 1B, 2B, 3B, SS y P); si no hay un defensor elegible, se usa un defensor disponible.
- La selección reutiliza el valor aleatorio ya empleado para determinar el resultado del bateador; no consume aleatoriedad adicional ni desplaza decisiones posteriores.
- El evento documenta que un defensor fildeó el rodado, pero no pretende simular trayectoria, transferencia, tiro ni atribuciones completas de asistencia/putout. No habilita apelaciones.
- Se amplió la prueba de clasificación de batazos para exigir un evento de rodado fildeado en outs por ground. Validación CI pendiente.


### Coherencia entre rodado fildeado y putout — 2026-12-11
- El mismo defensor que figura en `ground_ball_fielded` ahora se pasa a `recordOut` como `fielderId` y `position`, por lo que el registro estadístico de `putout` coincide con la acción defensiva registrada.
- La prueba de clasificación de batazos ahora comprueba esa coincidencia para rodados, igual que ya lo hacía para elevados.
- No se agregan asistencias ficticias ni se altera el número de outs. Validación CI pendiente.

- Ajuste de la prueba de doble play: ahora suma los créditos `PO` de los dos outs, sin exigir que ambos correspondan al mismo defensor. Con el fildeador del rodado registrado explícitamente, los dos outs pueden acreditarse a defensores distintos; la prueba sigue exigiendo dos putouts y una asistencia.
- La primera CI de este ajuste detectó esa expectativa antigua (99/100 pruebas); no fue un fallo del simulador sino una aserción que asumía un único fildeador para ambos outs. Corrección y validación CI pendientes.


### Referencia del fildeo de rodados al out del bateador — 2026-12-11
- `ground_ball_fielded` ahora incluye `batterId` y `outNumber`, enlazando el fildeo registrado con el out del bateador de esa misma jugada.
- La prueba comprueba que el ID del bateador coincide con `lastPlay.batterId` y que `outNumber` coincide con el out marcado como `isBatter`.
- El evento sigue describiendo únicamente que un defensor fildeó el rodado. No registra transferencia, tiro, recepción en otra base ni asistencia adicional; el segundo out del doble play permanece como resultado separado del motor.
- CI de motor, pruebas y documentación pendiente.


### Enlace del segundo out del doble play con el rodado — 2026-12-11
- Cuando un rodado termina en doble play, el evento `ground_ball_fielded` conserva `additionalOut` con el ID del corredor eliminado y el ordinal del segundo out.
- La prueba determinista comprueba que ese segundo out corresponde al corredor de primera y al out número 2.
- Es una relación entre el fildeo registrado y el resultado de la jugada; no afirma qué defensor recibió un pase ni quién lanzó a una base. No añade transferencias, tiros ni asistencias ficticias.
- Validación CI pendiente.


### Integridad del enlace del doble play — 2026-12-11
- La prueba de clasificación de rodados comprueba que `additionalOut` solo exista cuando `outEvents` contiene un out real por `double_play`.
- Cuando existe, corredor y ordinal deben coincidir exactamente con ese segundo out; en un rodado sin doble play no se añade un enlace vacío o ficticio.
- Esta validación no simula pases ni tiros defensivos y no cambia outs, marcador ni estadísticas.
- CI de prueba y documentación pendiente.


### Integridad de la numeración de outs — 2026-12-11
- La prueba de rodados exige que cada `outEvent` tenga `outNumber` entero entre 1 y 3 y que no se repita dentro de la jugada.
- Se comprueba además que `ground_ball_fielded.outNumber` corresponda al evento del bateador (`isBatter`).
- Esto valida la secuencia de outs ya producida por el motor; no inventa acciones defensivas ni modifica el marcador o las estadísticas.
- CI de prueba y documentación pendiente.


### Escala de atributos y valoración global 0–100 — 2026-12-11
- Los atributos de bateadores y lanzadores, el `overall` y el potencial se generan y mantienen en escala 0–100.
- El desarrollo por edad respeta el mínimo 0 y el máximo 100; el potencial nunca queda por debajo del OVR ni supera 100.
- Se actualizaron las pruebas de plantillas y progresión, incluyendo escenarios en los extremos 0 y 100.
- La escala no convierte el OVR en sustituto de los atributos: el motor continúa consultando habilidades específicas como velocidad, contacto, poder, control y defensa.
- CI pendiente; no se afirma validación local.


### Hoja de ruta: atributos adicionales de jugadores — 2026-12-11
- Se reservan para una fase posterior tres atributos nuevos, también en escala 0–100: `stealing` (habilidad específica para robar bases), `plateDiscipline` (disciplina/criterio en el plato) y `arm` (fuerza y eficacia del brazo defensivo).
- `stealing` debe complementar `speed`, no duplicarla: velocidad representa capacidad física; robo debe influir en lectura del lanzador, salida, decisión y éxito al intentar avanzar.
- `plateDiscipline` debe influir en decisiones de swing, boletos y ponches, sin garantizar resultados automáticos.
- `arm` debe influir en tiros defensivos y control del avance de corredores, con aplicación según posición y tipo de jugada.
- Por ahora es una decisión de diseño/documentación: no añadir estos campos a plantillas ni fórmulas hasta implementar y probar sus efectos en el motor.


### Ficha del jugador: atributos visibles — 2026-12-11
- La ficha individual muestra los cuatro atributos actuales del rol en escala 0–100, junto al OVR expresado sobre 100.
- Bateadores: contacto, poder, velocidad y defensa. Lanzadores: velocidad de lanzamiento, control, movimiento y resistencia.
- La presentación usa los valores guardados del jugador y no calcula ratings alternativos. Se añadió una prueba estática de sintaxis y etiquetas de la ficha.
- Los atributos futuros (robo, disciplina en el plato y brazo) siguen planificados; no aparecen hasta que existan en las plantillas y tengan efectos reales.


### Academia juvenil: desarrollo, talento y ascensos — 2026-12-11
- La academia genera tantos prospectos por temporada como su nivel (1–5). Los prospectos ordinarios nacen con OVR de 20–39, por debajo de 40; sus atributos individuales se ajustan a ese OVR y su potencial queda por encima.
- La posibilidad de un talento excepcional aumenta con el nivel de la academia. En nivel 5 existe una probabilidad del 4.6 % por prospecto de generar un jugador con OVR aleatorio de 60–65; no es una recompensa garantizada y los demás prospectos siguen siendo de bajo OVR.
- Los prospectos que no ascienden permanecen disponibles, envejecen y pueden desarrollarse entre temporadas.
- Al iniciar la siguiente temporada, si se retira un jugador del club controlado, el sistema busca primero un prospecto de academia del mismo rol, prioriza la misma posición y elige el de mayor OVR (desempate por potencial). Si no hay uno compatible, se genera el regen habitual. El ascenso mantiene el roster en 25 jugadores.
- Los prospectos de academia siguen apareciendo en el mercado de jugadores; si son fichados antes de un retiro, dejan de estar disponibles para ascender automáticamente.
- Se añadieron pruebas deterministas para el rango juvenil, el talento excepcional del nivel máximo, el ascenso del mejor candidato compatible y el desarrollo de los prospectos que esperan. GitHub Actions #570 aprobó **104/104 pruebas**.


### Potencial individual de los prospectos de academia — 2026-12-11
- Cada prospecto recibe un potencial independiente de su OVR inicial, siempre igual o superior al OVR y nunca mayor que 100.
- La generación ordinaria puede producir potenciales de 50–70; también puede generar prospectos prometedores de 75–89 y, con menor probabilidad, talentos de 90–100.
- El nivel de academia aumenta las probabilidades de los dos grupos superiores. El potencial alto no garantiza que el jugador alcance esa valoración: el desarrollo sigue dependiendo de edad, potencial y tasa individual.
- El potencial se conserva al permanecer en la academia y se utiliza como criterio de desempate cuando dos candidatos tienen el mismo OVR para un ascenso.
- Se actualizaron pruebas deterministas para los rangos de potencial y para el talento excepcional. CI pendiente de esta revisión.


### Distribución revisada del potencial juvenil — 2026-12-11
- La mayoría de prospectos se genera con potencial 60–70; 80–89 es menos común; 90–98 es raro; y 99–100 es extraordinariamente raro.
- Probabilidades por prospecto según nivel de academia: potencial 80–89 = 10–18 %; 90–98 = 1.5–5.5 %; 99–100 = 0.076–0.30 %. El resto cae en 60–70. En nivel máximo, alrededor del 76.2 % permanece en el rango común.
- Un potencial 99–100 representa un candidato excepcional a leyenda, Salón de la Fama y récords históricos, pero no garantiza que alcance esa valoración.
- Se añadieron pruebas deterministas para los cuatro rangos. CI pendiente.


### Validación de potencial juvenil y corrección de colisión — 2026-12-11
- La CI #581 detectó y permitió corregir una colisión de nombres: `eliteChance` ya estaba declarado en el mismo ámbito del motor. Se renombró la variable del tramo de potencial a `elitePotentialChance`, conservando intactas las probabilidades acordadas.
- GitHub Actions #581 aprobó **108/108 pruebas** después de la corrección, incluida la cobertura determinista de potencial 60–70, 80–89, 90–98 y 99–100.
- La distribución definitiva descrita en «Distribución revisada del potencial juvenil» prevalece sobre la descripción anterior de rangos 50–70 y 75–89; esta última quedó obsoleta.


### Potencial como techo de crecimiento — 2026-12-11
- Se corrigió la fórmula de progresión: el potencial actúa como techo para las mejoras de atributos en cualquier edad, en lugar de permitir que jugadores jóvenes superen su potencial en ocho puntos o que jugadores de otras edades sigan creciendo sin límite de potencial.
- Un atributo que ya estaba por encima del potencial se conserva; el límite impide nuevas mejoras por encima de él y evita degradar de golpe habilidades existentes.
- El entrenamiento y la tasa individual siguen influyendo en la probabilidad/ritmo de mejora, pero no pueden saltarse el techo. Un potencial 99–100 sigue siendo una posibilidad extraordinaria, no una garantía de alcanzarlo.
- Se añadieron pruebas para el techo exacto y para confirmar que el campo de entrenamiento no lo excede.
- CI pendiente.


### Validación de progresión a largo plazo — 2026-12-11
- Se añadió una prueba de diez temporadas consecutivas para un jugador joven con potencial 70 y tasa individual alta.
- La prueba comprueba en cada temporada que el OVR y ningún atributo superen el potencial, y que todos los ratings sigan dentro de 0–100.
- Esta validación complementa las pruebas de techo exacto, entrenamiento y tasa individual estable. CI pendiente.


### Efecto acumulado del entrenamiento — 2026-12-11
- Se añadió una prueba comparativa de seis temporadas con dos copias equivalentes del mismo jugador joven: una sin mejora de instalaciones y otra con campo de entrenamiento nivel 5.
- La prueba exige una ventaja acumulada del jugador entrenado y confirma que el OVR y los atributos no superan el potencial 99.
- La prueba complementa la comprobación de una sola temporada; no cambia la fórmula del motor ni garantiza progresión a cualquier jugador. CI pendiente.


### Aislamiento del entrenamiento por franquicia — 2026-12-11
- Se añadió una prueba de seis temporadas que compara dos partidas equivalentes: solo una recibe entrenamiento nivel 5.
- La prueba exige una media de OVR superior en el club controlado y confirma que las otras 19 franquicias conservan la misma media de OVR que en la partida sin mejora.
- Para aislar el efecto, los jugadores iniciales reciben edad, potencial, tasa de desarrollo y atributos iguales, y se evita el retiro durante el periodo. CI pendiente.


### Progresión por nivel de entrenamiento — 2026-12-11
- La prueba compara el promedio del roster completo del club controlado con los seis niveles de campo de entrenamiento (0–5) durante seis temporadas consecutivas. La primera versión, basada en un único jugador, no produjo una diferencia observable entre nivel 0 y nivel 5 y falló correctamente; se amplió la muestra al roster completo para evitar que una sola secuencia oculte el efecto.
- Verifica que ningún nivel superior reduzca el progreso promedio respecto al anterior, que el nivel 5 supere al nivel 0 y que ningún jugador exceda su potencial.
- No modifica la fórmula de desarrollo; valida el escalado existente. CI pendiente.


### Probabilidades de desarrollo con entrenamiento máximo — 2026-12-11
- Se limitaron las probabilidades acumuladas de mejora juvenil: la posibilidad de +2 por atributo no supera 35 % y la de obtener alguna mejora no supera 95 % por temporada.
- Esto evita que una tasa individual alta combinada con entrenamiento máximo convierta la mejora de todos los atributos en algo prácticamente automático. El entrenamiento conserva su ventaja relativa dentro de esos límites.
- Se añadió una prueba determinista que comprueba que, incluso con nivel 5 y tasa individual 1.3, no todos los atributos de un jugador joven mejoran necesariamente en la misma temporada.
- Pendiente validar la CI del motor y ambas actualizaciones documentales.


### Corrección de fixture de prueba de desarrollo — 2026-12-11
- La primera prueba de variación falló porque utilizaba el primer jugador del roster, que podía ser lanzador, y la secuencia determinista elegida no garantizaba una habilidad sin mejora.
- Se corrigió el fixture para usar un bateador y atributos explícitos (contacto, poder, velocidad y defensa), con ID estable que produce al menos un atributo sin incremento en esa temporada.
- El motor pasó su CI inicial (#606); las pruebas y documentación requieren revalidación tras corregir el fixture.


### Ajuste final de identidad determinista — 2026-12-11
- La primera corrección de fixture seguía fallando porque el ID estable elegido generaba mejoras para los cuatro atributos en la temporada 2028 con el entrenamiento máximo.
- Se sustituyó por el ID de prueba `growth-3`, cuya secuencia determinista deja contacto sin incremento y permite comprobar el límite probabilístico sin depender de azar externo.
- El fallo pertenecía al supuesto determinista de la prueba, no a la lógica del motor; el motor mantiene límites de 35 % para +2 y 95 % para cualquier mejora individual.
- Revalidación CI pendiente.


### Curva de desarrollo por edad — 2026-12-11
- Se añadió una comparación determinista de cinco temporadas para tres carreras equivalentes que comienzan a los 18, 25 y 30 años.
- La prueba comprueba que el joven progrese más que el jugador en etapa de plenitud y que este termine por encima del veterano que entra en declive.
- En las tres carreras se verifica que OVR y atributos permanezcan dentro del potencial y del rango 0–100.
- Esta prueba valida la dirección general de la curva actual; no pretende fijar un OVR universal para cada edad ni garantiza que cada jugador siga una trayectoria idéntica.
- CI pendiente.


### Escalado de probabilidades por nivel de academia — 2026-12-11
- Se añadió una prueba determinista que compara nivel 1 con nivel 5 usando las mismas tiradas de potencial.
- Comprueba que una tirada de 0.02 produce potencial 80–89 en nivel 1 y 90–98 en nivel 5; una tirada de 0.0025 produce 90–98 en nivel 1 y 99–100 en nivel 5.
- La prueba valida que la mejora de academia eleva las probabilidades de los rangos excepcionales y legendarios, sin hacerlos garantizados en el uso normal.
- No se modificaron las probabilidades de generación. CI pendiente.


### Potencial legendario y progresión real — 2026-12-11
- Se añadió una prueba de diez temporadas para un joven con OVR inicial 60, potencial 99, tasa individual alta y entrenamiento de nivel 5.
- La prueba exige que ningún atributo ni el OVR superen 99 y que el jugador no alcance automáticamente 99 de OVR en ese periodo.
- Refuerza la distinción entre potencial (techo posible) y rendimiento actual; un potencial legendario no equivale a una estrella inmediata ni garantiza llegar al techo.
- No modifica la fórmula de desarrollo. CI pendiente.


### Compatibilidad del potencial con partidas antiguas — 2026-12-11
- Nueva prueba de normalización al iniciar una temporada: jugadores sin potencial reciben su OVR como techo; potenciales inferiores al OVR se elevan al OVR; valores superiores a 100 se limitan a 100.
- Se comprueba también el caso límite de un jugador con OVR 100.
- Protege la compatibilidad de partidas guardadas anteriores a la introducción del potencial individual. No cambia la fórmula de generación ni el desarrollo.
- CI pendiente.


### Producción sostenida de la academia — 2026-12-11
- Nueva prueba de cuatro temporadas consecutivas con academia nivel 2.
- Comprueba que cada temporada incorpora exactamente dos prospectos nuevos, conserva los anteriores disponibles y permite que envejezcan sin superar los límites de edad esperados.
- Verifica que todos mantienen potencial válido, igual o superior al OVR y nunca mayor de 100.
- Es una prueba de producción acumulada; no altera las probabilidades de talento ni el motor.
- CI pendiente.


### Retención de identidad de prospectos entre temporadas — 2026-12-11
- Se reforzó la prueba de producción sostenida: además del cupo por temporada, ahora verifica que cada prospecto tenga un ID único y que todos los prospectos de temporadas anteriores sigan disponibles en las siguientes.
- Esto detecta reemplazos accidentales, colisiones de identidad o pérdida de prospectos mientras la academia continúa generando nuevas promociones.
- La validación base de producción sostenida pasó en CI #628–#630; la nueva comprobación de identidad requiere su propia ejecución de CI.


### Prioridad de posición en ascensos de academia — 2026-12-11
- Se añadió una prueba de retiro que enfrenta dos prospectos del mismo rol: uno de la misma posición del jugador retirado con OVR menor y otro de distinta posición con OVR y potencial mayores.
- La prueba exige que ascienda el prospecto de la misma posición, que el otro permanezca disponible y que el roster conserve 25 jugadores.
- Valida la prioridad posicional ya implementada; no modifica el criterio de selección ni el motor. CI pendiente.

- Corrección del fixture: las plantillas usan `role: "position"` para bateadores de campo, no `"batter"`. La primera ejecución falló porque el test buscaba un rol inexistente; se corrigió el dato de prueba sin cambiar el motor. Nueva CI pendiente.

- Fichajes con reemplazo obligatorio por posición exacta: `buyPlayer` prioriza un suplente de la misma posición y rol; si no existe, busca un jugador de esa posición en el roster. El desplazado pasa a la agencia libre cuando el fichaje viene de agentes libres, o al club vendedor en un traspaso. Se mantiene el tamaño de 25 y se conserva el registro de estadísticas asociado al jugador entrante/saliente. Tests ampliados para traspasos y fichajes de academia; CI pendiente.

- Ajuste de prueba posterior: la primera aserción comparaba el suplente concreto esperado con el elegido, aunque la prioridad entre suplentes de la misma posición puede depender del estado de la plantilla tras recalcular la alineación. Se dejó la comprobación centrada en la regla requerida: misma posición, salida a agentes libres y cantidad estable de jugadores disponibles. La lógica del motor no cambió. CI de esta corrección pendiente.

## Sistema de managers — reglas acordadas (2026-12-11, criterio de despidos refinado)
- Los despidos deben ser raros. No se despedirá a un manager por una derrota aislada ni por una mala racha breve.
- **Evaluación principal en pretemporada:** al cerrar la campaña y antes de iniciar la siguiente, la directiva evalúa si el manager cumplió los objetivos definidos para el club. El incumplimiento puede provocar el despido antes de la nueva temporada.
- **Despido excepcional durante la temporada:** solo se contempla cuando el equipo atraviesa una campaña desastrosa y presenta un récord extremadamente negativo. La evaluación debe considerar el balance de victorias/derrotas, el porcentaje de victorias, las expectativas/objetivos del club y el avance de temporada. No basta un récord apenas inferior a .500 ni una racha corta.
- La evaluación debe incorporar umbrales conservadores y una probabilidad baja de despido incluso cuando se cumplan las condiciones, para que la sustitución no sea automática ni común. Los umbrales concretos se calibrarán con pruebas multitemporada antes de activarse.
- Cuando se produce un despido, el club puede contratar un sustituto inmediatamente, incluso durante la temporada. Esto es una contratación de manager, no una operación del mercado de jugadores.
- **Cambio voluntario de club:** sigue limitado al final de temporada/pretemporada mediante ofertas de otros equipos. No confundirlo con un despido: el manager despedido queda disponible para futuras ofertas, mientras que el manager que acepta otro puesto se marcha por decisión propia.
- **Estadísticas vitalicias del manager:** partidos dirigidos, victorias, derrotas, porcentaje de victorias y campeonatos nacionales ganados. Se actualizarán al cerrar cada partido oficial, incluidos playoffs; los eventos de exhibición no contarán como partidos de liga. El título se acredita al manager que dirige al campeón cuando se gana la Gran Final.
- **Archivo y Salón de la Fama de managers:** conservar todos los managers, activos, despedidos y retirados. El libro de récords tendrá al menos más victorias, más derrotas y más campeonatos; los empates deben mostrarse y los datos se derivarán de los historiales vitalicios, no de cifras inventadas.
- **Retiro:** cada manager tendrá edad de retiro individual dentro de un rango variable de 65–70 años. Al alcanzar su edad, se retira al cierre de la temporada y el club recibe un manager regen con identidad nueva. No se borran las estadísticas ni los títulos del manager retirado.
- **Hall of Fame:** los managers retirados que alcancen méritos sobresalientes podrán ser inducidos; los criterios deben ser transparentes y basados en victorias/títulos, no solo en edad. Los registros de la partida empiezan en cero y crecen únicamente con temporadas simuladas.
- **Prioridad de implementación:** modelo persistente y migración; registro exacto de W/L y campeonatos; evaluación infrecuente de despidos y reemplazos; retiro/regens; líderes históricos y Salón de la Fama; interfaz y pruebas multitemporada.
- El sistema de managers es independiente del mercado de jugadores: despedir o contratar un manager no abre ni amplía la ventana de fichajes de jugadores.

## Propuestas adicionales: alcance actualizado por decisión del usuario — 2026-12-11

**Aprobadas para completar o ampliar (sin duplicar lo que ya funciona):**
1. Estrategias de juego: enfoques agresivo, equilibrado y conservador con efectos verificables en las decisiones de partido.
2. Rotación de lanzadores: completar la gestión de abridores, relevistas, cerrador y descanso/fatiga; conservar la selección y gestión que ya existe.
3. Alineaciones y orden al bate: ampliar la personalización y validación sobre el editor y las alineaciones existentes.
4. Lesiones: gravedad, riesgo, rehabilitación y recuperación.
5. Asistencia y popularidad: afluencia vinculada a resultados, rivalidades, estrellas, capacidad y precios.
6. Ingresos adicionales: camisetas, comida, publicidad, patrocinios y acuerdos comerciales, en córdobas.
7. Mejoras del estadio: ampliar el sistema de nivel/instalaciones ya existente con iluminación, marcador, graderías y comodidad, con costos y beneficios.
8. Expectativas de la directiva: objetivos por club y consecuencias deportivas/económicas de cumplirlos o incumplirlos.
9. Rivalidades históricas: enfrentamientos y estadísticas acumuladas entre clubes.
10. Récords históricos dinámicos: ampliar las marcas de temporada y carrera para jugadores, equipos y managers a partir de eventos reales del simulador.
11. Prensa y noticias: ampliar las noticias generadas únicamente a partir de acontecimientos registrados en la partida.
12. Museo del equipo: archivo de leyendas, títulos, managers y temporadas memorables.

**Ya implementados; no reconstruir desde cero:**
- Premios individuales: el motor ya calcula y conserva premios individuales; auditar cobertura y presentación, y completar solo las carencias verificadas.
- Juego de Estrellas: ya existen selección/evento e historial; auditar el flujo de temporada y estadísticas separadas, y completar solo lo que falte.

**Retiradas por decisión expresa del usuario; no desarrollar ni reintroducir:**
- Retiro de números.
- Scouting avanzado.

**También descartadas anteriormente:**
- Roles y especialidades adicionales para jugadores.
- Personalidad de jugadores con efectos en el vestuario.
- Mentoría entre jugadores.
- Equipos de desarrollo o reserva separados.

**Sin decidir:** ninguna.

**Regla de alcance:** el usuario autoriza completar/ampliar las propuestas aprobadas de esta lista. Antes de programar cada sistema, auditar el código existente para distinguir lo ya implementado de lo parcial y lo pendiente; no duplicar funciones. Los sistemas ya implementados (premios y Juego de Estrellas) requieren auditoría y mejoras solo si se detectan carencias concretas. Desarrollar por etapas pequeñas, con pruebas y documentación. No implementar las dos propuestas retiradas ni las cuatro descartadas salvo que el usuario cambie expresamente su decisión.


## Auditoría de propuestas aprobadas — 2026-12-11

La auditoría del código actual de `feat/playable-foundation` evita duplicar sistemas ya presentes. Esta clasificación describe la implementación existente en `js/engine.js`, `js/ui.js`, `index.html` y `tests/engine.test.cjs`; no equivale a declarar completa toda la propuesta de diseño.

**Ya implementado en buena medida; conservar y solo ampliar si se identifica una carencia concreta:**
- Premios individuales: `calculateSeasonAwards` calcula MVP, Mejor Lanzador, Novato del Año, Campeón de Bateo, Líder de Jonrones y Guantes de Oro por posición; los resultados se archivan por temporada y se reflejan en las fichas. Hay pruebas de categorías y archivo. No crear otro sistema de premios.
- Juego de Estrellas y Festival de Cuadrangulares: pausa tras 36 fechas, convocatoria de 25 por grupo (14 jugadores de posición y 11 lanzadores), partido de nueve entradas, MVP, archivo de convocatorias/resultados y separación de estadísticas oficiales. Hay pruebas para convocatoria, partido, MVP y no contaminación de estadísticas.
- Alineación y orden al bate: nueve puestos editables con suplentes, validación de elegibilidad y prevención de reingreso; UI para cambiar el orden. Rotación de cinco abridores, bullpen y selector manual del próximo abridor ya existen. La propuesta original está implementada en su base funcional; cualquier mejora debe ser concreta, no rehacerla.
- Economía base avanzada: asistencia estimada por resultados/fuerza rival/precio, taquilla, merchandising, patrocinio, nómina, mantenimiento, ingresos/gastos y archivo financiero por temporada. Precio de entrada configurable entre C$60 y C$250.
- Instalaciones: estadio, academia juvenil y campo de entrenamiento con cinco niveles, costos y efectos ya implementados. El estadio amplía aforo. No crear un segundo sistema de mejoras; solo evaluar nuevas instalaciones/efectos si se aprueban como ampliación concreta.
- Récords/estadísticas: estadísticas de carrera, líderes de liga, récords de jugadores y equipos, y libro de marcas dinámico están presentes. La ampliación debe centrarse en huecos demostrables (por ejemplo, marcas de managers o categorías no registradas), sin duplicar agregados.
- Prensa/noticias básica: existe una bitácora de eventos para resultados, playoffs, fichajes, contratos, mejoras y eventos de mitad de temporada. Falta convertirla en un sistema periodístico más rico, con noticias contextualizadas y generadas solo desde hechos registrados.

**Parcial; ampliar sobre la base existente:**
- Rotación de lanzadores: la rotación, bullpen, abridor manual y decisiones de relevo están presentes. Se añadió fatiga acumulada por pitcheos y recuperación entre fechas; falta calibrar los coeficientes con temporadas simuladas y comprobar el equilibrio entre abridores y relevistas.
- Asistencia y popularidad: la asistencia y sus efectos financieros ya existen, pero la popularidad del club/afición no aparece como atributo persistente y evolutivo independiente. Ampliar solo esa capa si se necesita.
- Mejoras del estadio: aforo y niveles de estadio ya existen; iluminación, marcador, graderías y comodidad no aparecen como módulos diferenciados. Priorizar ampliaciones con beneficios jugables claros, no cosméticos redundantes.
- Récords históricos dinámicos: ya existe libro de marcas para jugadores/equipos y estadísticas de carrera; revisar faltantes tras completar el archivo de managers y las categorías de récords específicas.

**Pendiente de implementar:**
- Lesiones, recuperación y rehabilitación.
- Expectativas de la directiva por club y evaluación de objetivos, coordinadas con la política de despido de managers ya acordada.
- Rivalidades históricas y estadísticas acumuladas de enfrentamientos entre clubes.
- Museo del equipo como interfaz/archivo histórico que reúna leyendas, títulos, managers y temporadas; reutilizar los archivos existentes.
- Prensa ampliada, más allá de la bitácora actual.

**Orden técnico recomendado:** 1) terminar la auditoría de managers y sus récords; 2) calibrar estrategias y fatiga/rotación con simulaciones; 3) lesiones; 5) expectativas de directiva; 6) rivalidades; 7) popularidad y ampliaciones económicas/estadio; 8) prensa ampliada y museo. Premios, Juego de Estrellas, alineaciones, base financiera y mejoras actuales se consideran reutilizables.

**Restricciones vigentes:** no implementar retiro de números ni scouting avanzado; tampoco roles/especialidades, personalidades, mentoría o equipos de desarrollo. No añadir sistemas aprobados que ya funcionan sin identificar primero el hueco concreto. Mantener cambios pequeños, pruebas automatizadas y documentación.


## Implementación inicial de estrategias de juego — 2026-12-11

Se incorporó una primera versión funcional de estrategias por equipo, conservada en el estado de la partida:
- **Agresiva:** eleva la frecuencia de intentos de robo, aumenta la probabilidad de avanzar de primera a home en un doble y reduce los toques de sacrificio espontáneos.
- **Equilibrada:** conserva los parámetros estándar del motor anterior.
- **Conservadora:** reduce los intentos de robo, limita la toma de bases extra y aumenta la frecuencia de toques de sacrificio.

La estrategia se selecciona desde la sección de alineación del club y se aplica tanto a partidos simulados como a partidos jugados por medias entradas. Se bloquea el cambio mientras hay un partido en curso. Los equipos nuevos comienzan en equilibrada y las partidas antiguas usan equilibrada como valor predeterminado. Se añadieron pruebas para perfiles, valor inicial y validación de selección.

Esta es una primera capa táctica: no altera atributos, ratings ni resultados por una bonificación global arbitraria; modifica decisiones concretas del juego. Pendiente: comprobar calibración con simulaciones y ampliar más adelante a decisiones defensivas y de bullpen, sin sobrecargar esta primera versión.


## Fatiga acumulada de lanzadores — 2026-12-11

- Cada aparición al plato estima entre 3 y 6 pitcheos; el motor conserva el conteo separado por lanzador, incluso después de un relevo. Es una estimación de simulación, no un conteo lanzamiento por lanzamiento.
- Al terminar el partido, la carga se convierte en fatiga persistente individual (0–100). La fatiga reduce gradualmente control, velocidad y movimiento efectivos; no modifica permanentemente los atributos base ni el OVR.
- Al comenzar una nueva fecha, los lanzadores recuperan 8 puntos de fatiga. La preparación de la fecha queda marcada para evitar aplicar la recuperación varias veces cuando se simulan los diez partidos o se administra uno y se simulan los otros nueve.
- Un abridor con fatiga de 70/100 o más puede ser sustituido automáticamente por un relevista disponible si el manager no ha fijado manualmente el lanzador.
- La interfaz del partido muestra la fatiga del lanzador activo. Los guardados antiguos reciben fatiga 0 y conservan compatibilidad.
- Se añadieron pruebas de acumulación individual, límite máximo y recuperación idempotente por fecha. La implementación de fatiga quedó cubierta por GitHub Actions #691, que aprobó **127/127 pruebas** en el conjunto completo. Pendiente: calibrar el ritmo de recuperación/carga con simulaciones de temporadas completas.

## Simulación automática tipo Football Manager Mobile — 2026-12-11

- Se eliminó el control manual «Siguiente jugada». Al iniciar el partido del usuario, la jornada completa avanza automáticamente mediante un temporizador ligero; cada ciclo resuelve una aparición al plato en cada encuentro que siga activo.
- Los diez partidos conservan sesiones independientes, marcadores, entradas, bases, outs, líneas por entrada y estado de lanzadores. Los encuentros terminados quedan congelados y visibles como FINAL.
- El partido del usuario genera un relato en directo con el nombre del bateador y el resultado de la aparición (base por bolas, ponche, sencillo, doble, triple, jonrón, error, out o robo). También se narran los cambios de entrada y el resultado final. Los otros nueve partidos aparecen en el marcador simultáneo.
- La simulación se detiene brevemente únicamente al ejecutar un cambio manual de lanzador o bateador emergente; tras aplicar el cambio, continúa automáticamente. Las sustituciones defensivas disponibles no detienen el reloj. No existe un botón para avanzar jugadas ni es necesario tocar la pantalla para que el partido progrese.
- La narración ampliada identifica al bateador, el resultado, los movimientos de corredores, los outs, los errores defensivos y las carreras anotadas cuando esos eventos están presentes en la traza; no inventa acciones que el motor no haya registrado.
- Se añadió changeGameBatter para sustituir al próximo bateador de la alineación, reemplazándolo también en su posición defensiva y evitando reingresos.
- La partida se guarda tras cada ciclo automático y reanuda la simulación al volver a abrir la app si la jornada sigue incompleta.
- La jornada solo incrementa el contador de fechas cuando los diez partidos tienen resultado final; simular una fecha completa también deja sus diez marcadores visibles.
- Pruebas nuevas verifican la sustitución del bateador emergente y la interfaz de simulación automática. GitHub Actions #708 aprobó **128/128 pruebas**, sin fallos.
- Ritmo inicial: 1.5 segundos por ciclo automático (cada ciclo equivale a una aparición al plato en cada partido activo); se podrá calibrar tras probarlo en Android.


## Simulación automática y panel de partido (diciembre 2026)
- Se añade selector de velocidad de simulación lenta, normal y rápida; cambia el intervalo de avance automático sin requerir interacción jugada a jugada.
- Cada sesión conserva la asistencia estimada del estadio local del usuario al iniciar la jornada; el resultado financiero utiliza esa misma cifra al cerrar el encuentro.
- Cada sesión registra por bateador AB, H, HR, BB y SO del partido, además de las estadísticas acumuladas de temporada.
- El panel muestra la asistencia del estadio cuando el club del usuario es local, AVG de temporada, línea H-AB del partido y ERA del lanzador activo.
- Pruebas añadidas para asistencia local y líneas individuales de bateo por partido. Pendiente ejecutar CI para el último head.
- Pendiente principal solicitado: refactorizar la resolución del turno para que el motor procese y narre cada lanzamiento (bola, strike, foul, contacto y resultado) en lugar de resolver directamente una aparición al plato por ciclo. No se debe presentar todavía el modo actual como lanzamiento por lanzamiento: actualmente el avance del motor sigue resolviendo una aparición al plato cada vez.


## Estadios por franquicia y simulación lanzamiento por lanzamiento — 2026-12-11

- Cada uno de los 20 clubes tiene un estadio asociado, con nombre persistente y capacidad inicial uniforme de **5,000 espectadores**. Las franquicias Bóer y Dantos comparten el Estadio Nacional Soberanía; por eso hay 19 nombres de recinto para 20 clubes.
- La capacidad del estadio del club del usuario aumenta con las mejoras ya existentes: 5,000 plazas iniciales y +1,000 por nivel, hasta 10,000 en nivel 5. Las partidas antiguas reciben una migración de estadio y capacidad; el resto de los clubes conserva 5,000.
- Cada sesión calcula la asistencia del estadio local, incluso cuando el club del usuario juega como visitante. El panel en directo muestra nombre del estadio, equipo anfitrión, asistentes y capacidad. La asistencia se conserva en el resultado del encuentro; taquilla y merchandising siguen correspondiendo exclusivamente al club local.
- El modo administrado ahora conserva un turno al bate pendiente con bateador, lanzador, resultado subyacente, secuencia de pitcheos y cuenta de bolas/strikes. Cada ciclo automático procesa un solo lanzamiento en cada partido activo. Se muestran bola, strike, foul o contacto y la cuenta actual.
- Cuatro bolas producen BB; tres strikes producen ponche; un foul con dos strikes mantiene la cuenta en dos. El resultado ofensivo/defensivo y las estadísticas de la aparición se aplican una sola vez al terminar el turno.
- Los pitcheos se acumulan individualmente por lanzador y alimentan la fatiga al finalizar el partido; se evita sumar además la antigua estimación de 3–6 lanzamientos por aparición en sesiones lanzamiento por lanzamiento.
- La secuencia pendiente se guarda dentro de la sesión, por lo que puede persistir con el guardado de la partida. Los partidos completos simulados mantienen su resolución anterior.
- Se añadieron pruebas para estadios, asistencia visitante, cuatro bolas, foul con dos strikes y resolución de hit al contacto. GitHub Actions #743, en el commit `6ec1c83fc83261c10869ebd3d5cb774ff230aeb1`, aprobó **133/133 pruebas**. Todavía no se ha hecho una prueba visual en Android ni una calibración estadística multitemporada.

- La narración en directo también registra cada pitcheo con el nombre del bateador, el tipo de lanzamiento y la cuenta; el resultado completo de la aparición se narra al concluirla.
- La interfaz usa explícitamente el modo de un lanzamiento por ciclo. Se conserva el modo anterior de una aparición por llamada para compatibilidad con los demás consumidores del motor y las pruebas históricas.


## Catálogo de estadios del Campeonato Germán Pomares — 2026-12-11

- Se reemplazó la asignación genérica anterior por un catálogo canónico de **19 estadios** con las 19 denominaciones y capacidades de referencia proporcionadas por el usuario. Son datos de referencia del juego, no aforos oficiales certificados; no se sustituyen por cifras externas.
- Los **20 equipos existentes** conservan sus IDs y plantillas. Cada club tiene un `stadiumId`; Bóer y Dantos comparten exactamente `stadium-nacional-soberania` y la misma referencia de estadio en memoria. No se crea ni elimina ningún equipo.
- Capacidades base: Boaco 5,000; Bóer/Dantos 15,000; Carazo 12,000; Caribe Norte 5,000; Caribe Sur 5,000; Chinandega 8,000; Chontales 5,000; Estelí 5,000; Granada 6,000; Jinotega 5,000; Las Minas 5,000; León 8,000; Madriz 5,000; Masaya 6,000; Matagalpa 5,000; Nueva Segovia 5,000; Río San Juan 5,000; Rivas 6,000; Zelaya Central 5,000.
- Las ampliaciones existentes suman 1,000 plazas por nivel sobre la capacidad base del estadio del club del usuario, respetando el mínimo de 5,000 y el máximo de cinco niveles. En el caso de Bóer/Dantos, el estadio compartido refleja el aforo ampliado en ambos clubes.
- Las partidas v2 existentes se migran al catálogo canónico al cargarse; se conserva el nivel de ampliación y se reconstruye la referencia compartida de Bóer/Dantos.
- La interfaz de finanzas muestra nombre y capacidad del estadio del club, con separador de miles y la unidad «espectadores». El panel del partido muestra lo mismo para el estadio anfitrión, también si el usuario juega de visitante.
- El catálogo contiene únicamente los 19 recintos solicitados. No se altera el calendario ni la estructura de equipos.
- Pruebas añadidas: asociación exacta de los 20 clubes, 19 IDs únicos, aforos exactos, referencia compartida Bóer/Dantos, ampliación sobre base de 15,000, migración de partidas antiguas y ausencia de Jaguar Stadium. GitHub Actions **#756** aprobó **135/135 pruebas y 0 fallos** en el commit de implementación `dec506b4d193f1b55f785386448c54100a0ae72a`; la actualización posterior de documentación no cambia el código probado.


## Economía por franquicia, premios deportivos y límite de estadios — 2026-12-11

- Cada una de las 20 franquicias dispone ahora de un presupuesto independiente, historial financiero, ingresos, gastos y niveles de instalaciones. Las partidas anteriores migran conservando la economía del club controlado; los demás clubes reciben un presupuesto inicial compatible.
- Los ingresos/gastos de nómina, mantenimiento y patrocinio se calculan para ambos clubes en cada encuentro; taquilla y merchandising corresponden únicamente al equipo local. La economía del usuario sigue disponible mediante el objeto de compatibilidad `state.economy`.
- Al cerrar una temporada, los veinte clubes reciben un incentivo económico escalonado por su posición final. El campeón nacional recibe un bono adicional y el subcampeón un bono menor. El registro de temporada impide entregar dos veces los premios.
- La IA puede invertir en su estadio durante el cierre de temporada, según recursos disponibles, posición deportiva, capacidad pendiente y prioridad probabilística estable. Solo se permite una ampliación por estadio y temporada; los clubes no están obligados a invertir todos los años.
- El límite de capacidad de cualquier estadio es **50,000 espectadores**. Cada ampliación añade 1,000 plazas, con costos crecientes. Bóer y Dantos comparten capacidad, nivel de ampliación y fecha de última mejora, sin poder duplicar inversiones en el mismo recinto durante una temporada.
- El calendario de 76 fechas alterna las localías de Bóer y Dantos para que nunca jueguen ambos como locales el mismo día; cada uno conserva 38 partidos de local y 38 de visitante.
- Pruebas añadidas para el máximo de 50,000, premios, presupuestos separados, estadio compartido y equilibrio de localías. La validación de CI queda pendiente.

- GitHub Actions #765: **139/139 pruebas aprobadas**, incluido el calendario de localías, el límite de 50,000, premios por posición, economías independientes y migración de mejoras de estadios. Commit probado: `da4f83a9276d2472adafefb3b17b63584a167085`.

- Ajuste de control: la inversión automática de la IA excluye el estadio del club controlado por el usuario y cualquier recinto compartido con él; las ampliaciones del equipo del usuario siguen siendo decisión manual. GitHub Actions #769: **140/140 pruebas aprobadas**, commit `b98044ba5c4a8a8b9962a00a5785a61018f04975`.


## Mercado de jugadores controlado por la IA — 2026-12-11

- En el cierre de temporada, los clubes rivales pueden negociar traspasos entre sus jugadores de reserva, con una probabilidad moderada ponderada por su posición final.
- La IA solo considera jugadores jóvenes de academia que mejoren claramente a un jugador de reserva de la misma función y posición. No desplaza titulares para realizar estos fichajes.
- Cada club puede hacer como máximo un fichaje de esta capa por temporada; debe poder pagar el traspaso y conservar una reserva económica equivalente al menos al 50% del precio.
- Los traspasos descuentan el presupuesto del comprador, compensan al vendedor, intercambian jugadores de la misma función y posición, actualizan estadísticas/listas de gestión y registran historial financiero/noticia.
- El club del usuario queda excluido de las decisiones automáticas; sus fichajes siguen bajo control manual. Pendiente validar la nueva batería de pruebas en CI.

- GitHub Actions #783: **142/142 pruebas aprobadas**, cero fallos. Se validan los traspasos de reservas entre clubes, compensación económica al vendedor, protección del equipo del usuario y límite de una operación por franquicia participante. Commit probado: `613091682a4a6144842ad3f9dfe9800c1256aaba`.


## Renovaciones de contratos de la IA — 2026-12-11

- Al vencer un contrato, los clubes rivales ahora ajustan la renovación según edad, potencial, función y salario previo.
- Los jóvenes con potencial claramente superior al nivel actual pueden recibir contratos de tres temporadas; los jugadores veteranos reciben renovaciones cortas de una temporada; el resto normalmente firma por dos.
- Los salarios se actualizan con aumentos moderados y cada franquicia registra su propio historial de renovaciones. El equipo del usuario conserva su comportamiento actual y el control de sus contratos.
- Pruebas añadidas para duración, evolución salarial y separación de historiales. CI pendiente.


## Protección de jugadores y valoración de traspasos de IA — 2026-12-11

- Las franquicias rivales ya no ponen a la venta automáticamente cualquier reserva: la IA protege jugadores franquicia con OVR 85+ y prospectos de hasta 23 años con OVR 70+ y potencial 88+.
- Los jugadores disponibles reciben un precio de salida calculado por nivel actual, potencial, edad y duración contractual. Potencial alto y contratos largos elevan la exigencia económica.
- Los clubes compradores deben poder cubrir el precio de venta y mantener una reserva presupuestaria del 50%. Las pruebas verifican protección y valoración; CI pendiente.

- Corrección adicional: el mercado que ve el usuario también oculta jugadores protegidos de clubes rivales y muestra el mismo precio de salida calculado para los traspasos de IA. Se añadió una prueba específica; CI pendiente.

- Rechazo de ofertas por importancia deportiva: los clubes rivales pueden exigir un 22% adicional sobre el precio de salida por jugadores no protegidos pero importantes (OVR 78+, prospectos jóvenes de potencial alto o contratos largos). La decisión se calcula en el motor y permite aceptar una oferta que alcance el mínimo. Prueba específica añadida; CI #799 pendiente.

- Profundidad de plantilla en negociaciones: si un club rival tiene como máximo una reserva disponible de la misma función/posición, exige un 15% adicional sobre el precio de salida. Esta prima se acumula con la exigencia por jugador importante; con dos o más reservas comparables se mantiene el precio normal. Se añadieron pruebas de plantilla corta y profunda; CI pendiente.

- Presupuesto de fichajes de IA según rendimiento: clubes mejor clasificados pueden invertir dejando una reserva mínima equivalente a 1.25 veces el precio; clubes peor clasificados deben conservar hasta 1.8 veces el precio. El umbral se calcula por posición final y se aplica antes de considerar un traspaso. Prueba específica añadida; CI pendiente.

- Necesidades deportivas en el mercado IA: cada posible refuerzo se valora frente al nivel medio de los titulares de su misma posición y rol. Se priorizan primero las posiciones con mayor diferencia entre titular y reserva; si no existe titular en esa posición, recibe prioridad alta. Después se comparan la mejora de OVR, potencial y precio. Prueba unitaria añadida; CI pendiente.

- Retención económica de prospectos: jugadores de hasta 24 años con potencial 80+ reciben una prima adicional en el precio de salida, desde 5% hasta 20% según potencial. No cambia la protección absoluta ya existente para estrellas y prospectos excepcionales; eleva el coste de convencer a un club de vender jóvenes con futuro. Prueba unitaria añadida; CI pendiente.

- Renovaciones IA sensibles al rendimiento: la última temporada registrada aporta una puntuación deportiva (0–100) basada en AVG/HR/BB para bateadores o ERA/ponches para lanzadores, ponderada por volumen de participación. La puntuación ajusta el aumento salarial entre -2 y +2.5 puntos porcentuales; sin datos suficientes se conserva el cálculo anterior. Se guarda la puntuación en el historial contractual. Prueba añadida; CI pendiente.

- Planificación de sucesión en fichajes IA: la necesidad de una posición ya no depende solo de la diferencia de OVR entre titular y reserva. Añade hasta 18 puntos de urgencia cuando el titular tiene 31 años o más y poco margen de potencial, favoreciendo que los clubes preparen reemplazos antes de que el rendimiento caiga. Se conserva la prioridad por brecha inmediata y se añadió prueba específica. CI pendiente.

- Duración de renovaciones IA según rendimiento: además del potencial y edad, una temporada excelente (puntuación >=75) puede asegurar 3 años a jugadores de hasta 30 años; un rendimiento muy bajo (<35) reduce a 1 año la renovación de jugadores desde 26 años. Se mantienen las reglas especiales para veteranos y jóvenes de alto potencial. Prueba actualizada; CI pendiente.

- Renovaciones IA según solvencia: el aumento salarial ahora considera el efectivo disponible frente a la nómina anual estimada. Con liquidez inferior al 15% de nómina se reduce 1.5 puntos porcentuales; entre 15% y 35%, 0.75 puntos; con efectivo superior a 1.5 nóminas se añade 0.5 puntos. El ajuste se limita a 0–12% total y queda registrado en el historial contractual. Prueba añadida; CI pendiente.


## Primera base del sistema de lesiones — 2026-12-11

- Se incorporó un estado de lesión persistente por jugador, con tres niveles: leve (2 fechas), moderada (6) y grave (14). La lesión conserva motivo y duración restante sin modificar atributos, OVR ni estadísticas.
- Se añadieron funciones de disponibilidad, aplicación y recuperación. La recuperación avanza una sola vez por fecha preparada, respetando el bloqueo `roundPrepared` para no descontar dos veces en la misma jornada.
- Las lesiones más leves no reducen la duración de una lesión previa más grave. Se añadieron pruebas para gravedad, duración, recuperación, disponibilidad y validación de entradas.
- Esta es la infraestructura inicial: todavía falta generar lesiones a partir de eventos de juego y retirar automáticamente a los lesionados de alineaciones/rotaciones antes de considerar el sistema completo.
- CI pendiente.

- Segunda etapa del sistema de lesiones: el motor evita seleccionar como abridores, relevistas o bateadores a jugadores lesionados; si el lanzador previsto no está disponible, busca un pitcher sano. El turno al bate salta jugadores lesionados y continúa con el siguiente disponible. Se bloquea introducir lesionados mediante cambios manuales, alineación o selección de abridor. Pruebas añadidas; CI pendiente.

- Tercera etapa de lesiones: la selección de abridores y relevistas descarta lesionados; si el pitcher activo deja de estar disponible, el motor busca un relevista sano. `batterAt` recorre la alineación y omite lesionados, recurriendo a banca sana si hace falta. Las sesiones pitch-by-pitch también validan al lanzador y bateador pendientes, sustituyendo un turno pendiente si el jugador queda lesionado. La resolución de una jugada ya no acepta como pitcher forzado a un jugador lesionado. Se añadieron pruebas específicas; CI pendiente.

- Cuarta etapa de lesiones: el roster del club muestra estado disponible o lesionado con gravedad y fechas restantes; los selectores de alineación y abridor deshabilitan lesionados, y bullpen/rotación/banca muestran su disponibilidad. El motor bloquea también la selección manual de un abridor lesionado. La prueba de sesión utiliza `startGameSession` con un encuentro real del calendario; CI en curso.

- Quinta etapa de lesiones: el motor puede generar lesiones poco frecuentes en sesiones de jornada por colisiones en bases, molestias al correr, jugadas defensivas con error y sobrecarga de lanzadores muy fatigados. Gravedad ponderada: leves 86%, moderadas 12%, graves 2%; las duraciones siguen siendo 2/6/14 fechas. Cada evento se guarda en la sesión, se publica en noticias y aparece en el estado del partido. No cambia OVR, atributos ni estadísticas acumuladas. La UI define indicadores de disponibilidad para el roster. Pruebas de generación aleatoria con entrada controlada añadidas; CI pendiente.

- Sexta etapa de lesiones: si un bateador se lesiona al correr y queda en base, el motor busca un suplente sano de posición con mayor velocidad para sustituirlo como corredor emergente. Si no hay suplente disponible, retira al corredor lesionado de las bases. El reemplazo queda registrado en el evento de lesión y sale de la banca. Prueba automatizada añadida; CI detectó que el lanzamiento de reemplazo puede ser bola o strike; la aserción se ajustó para validar el conteo total y el pitcher registrado. Nueva CI pendiente.

- Séptima etapa de lesiones: cuando se lesiona un defensor durante una jugada con error, el motor busca un suplente sano de la misma posición (o jardinero para LF/CF/RF), prioriza el mejor atributo defensivo, lo incorpora al campo y conserva el puesto de bateo del lesionado. El suplente sale de la banca y el lesionado queda marcado como sustituido. Si no hay suplente compatible, se retira al jugador de la asignación defensiva. Prueba automatizada añadida; CI pendiente.

- Octava etapa de lesiones: si el lanzador que tiene un turno pendiente se lesiona, el siguiente lanzamiento lo realiza un relevista sano. El motor actualiza el pitcher del turno, vuelve a calcular la secuencia de lanzamientos conservando bolas y strikes, y evita acreditar lanzamientos al pitcher lesionado. Prueba automatizada añadida; CI pendiente.

- Novena etapa de lesiones: prueba de integración para guardar y reanudar una jornada con un lanzador lesionado y un turno pendiente. Verifica persistencia de lesión, reconexión de `gameSession` con su objeto dentro de `roundSessions`, relevo sano tras cargar y continuidad del conteo. CI pendiente.

- Décima etapa de lesiones: prueba de integración sobre las diez sesiones simultáneas. Se lesiona el lanzador de un partido distinto al del usuario, se guarda y carga la jornada completa y se comprueba que el relevo ocurra solo en la sesión afectada, sin perder las otras nueve ni duplicar enfrentamientos. CI pendiente.

- Ajuste de frecuencia de lesiones por petición del usuario: se redujeron las probabilidades de colisión de 0.8% a 0.2%, carrera de 0.15% a 0.05%, error defensivo de 0.1% a 0.05%; sobrecarga del pitcher pasa de 0.2% a 0.05% y solo se evalúa desde fatiga 95/100 (antes 85). Se conserva la distribución de gravedad y recuperación. El objetivo es que las lesiones sean eventos poco frecuentes y no una carga constante para las plantillas. CI pendiente.

- Prueba de calibración de frecuencia: se comprueba que una colisión con tirada 0.2% no produce lesión, una tirada inferior al umbral sí puede producirla y la sobrecarga del pitcher solo se evalúa desde 95/100 de fatiga. Las lesiones permanecen raras y no alteran atributos ni estadísticas. CI pendiente.

- Prueba de recuperación por jornada: confirma que las lesiones descuentan una sola fecha aunque se preparen los diez partidos, que el contador no se descuenta otra vez al guardar/cargar una jornada activa y que vuelve a avanzar al comenzar la fecha siguiente. CI pendiente.

- Prueba de duración y plantilla: se verifica que lesiones leves, moderadas y graves duren exactamente 2, 6 y 14 fechas; que los jugadores sigan en el roster, sin cambios de OVR ni estadísticas, y que vuelvan a estar disponibles al completar su recuperación. Cada jornada simula diez preparaciones para detectar descuentos múltiples. CI pendiente.

- Prueba de distribución de gravedad: verifica los límites de 86% leve, 12% moderada y 2% grave, junto con sus duraciones respectivas (2, 6 y 14 fechas). Se mantiene la rareza de las lesiones y la gravedad severa no se vuelve frecuente. CI pendiente.

- Sustitución defensiva sin reserva: si no existe suplente compatible, el motor conserva provisionalmente la asignación de la posición en vez de borrar la plaza del campo. El jugador queda lesionado/no disponible y el evento registra que no había reemplazo; así se evita una defensa con huecos. Prueba automatizada añadida; CI pendiente.

- Sustitución de emergencia: si no hay reserva natural para la posición lesionada, el motor intenta cubrirla con el jugador de posición sano disponible con mejor defensa, marcándolo como reemplazo de emergencia. Solo mantiene al lesionado asignado si no queda ningún jugador de posición sano en la banca. Prueba automatizada añadida; CI pendiente.

- Exclusión de lanzadores en sustituciones defensivas: una nueva prueba garantiza que el sistema nunca use un pitcher como reemplazo de posición, incluso cuando la banca disponible solo contiene lanzadores. En ese caso mantiene la asignación temporal del lesionado. CI pendiente.

- Corrección de prueba de emergencia: el selector del caso de prueba ahora exige que no exista ningún suplente compatible, pero sí al menos un jugador de posición sano de otra posición. La primera ejecución detectó una selección incorrecta del escenario de prueba, no un fallo del motor; la prueba fue corregida para representar el caso previsto. Nueva CI pendiente.

- Noticias de lesiones más claras: la bitácora ahora indica si el jugador fue sustituido normalmente, cubierto por un reemplazo de emergencia o si el equipo tuvo que mantener provisionalmente la asignación por falta de reservas. Se añaden aserciones para los dos últimos casos. CI pendiente.

- Ajuste de aserciones de noticias: el caso de sustitución defensiva natural comprueba «Fue sustituido por», mientras que el escenario de suplente no natural comprueba «cubierto de emergencia por». La implementación generaba correctamente ambos mensajes; una aserción había quedado asociada al escenario equivocado. CI de corrección pendiente.

- Integridad estadística en sustitución defensiva: la prueba de lesión de un defensor ahora conserva y compara OVR, estadísticas individuales y presencia del jugador en el roster antes/después de la sustitución. La lesión y el cambio de posición no deben borrar ni modificar su historial. CI pendiente.

- Sustituciones defensivas encadenadas: se añade una prueba que provoca dos lesiones defensivas consecutivas en una misma franquicia y verifica que cada baja recibe un suplente distinto, ambos salen de la banca, los dos lesionados conservan sus lesiones y no se duplican asignaciones en el campo. CI pendiente.

- Agotamiento de banca defensiva: prueba recorre las posiciones titulares y provoca lesiones sucesivas hasta agotar los suplentes. Comprueba que cada reemplazo se usa una sola vez, que no se asignan lanzadores, que los jugadores lesionados siguen indisponibles y que las posiciones sin reserva conservan su asignación provisional sin duplicar jugadores en el campo. GitHub Actions #928, #929 y #930 aprobaron; #930 validó el estado completo de esta etapa.


- Cierre de la validación de sustituciones por lesiones: GitHub Actions #925–#930 aprobaron. Se cubren dos bajas consecutivas, agotamiento de la banca, uso único de cada suplente, exclusión de lanzadores, conservación provisional de posiciones sin reservas y mantenimiento de jugadores lesionados fuera de disponibilidad. PR #1 continúa abierto como borrador; no fusionado.


## Sistema de managers — fase 1: identidad persistente
- Cada una de las 20 franquicias recibe un manager activo con ID único, nombre visible provisional, edad, edad individual de retiro entre 65 y 70 años, temporada de nombramiento y estadísticas vitalicias inicializadas en cero (partidos, victorias, derrotas y campeonatos).
- Se añade `managerArchive` para conservar managers que sean reemplazados en fases posteriores.
- `load()` migra partidas guardadas antiguas sin manager y conserva los datos de la franquicia; la creación de identidades es determinista por club y temporada.
- Esta fase no registra todavía resultados, no despide ni contrata managers, no ejecuta retiros y no activa el Salón de la Fama. Esas funciones se implementarán y probarán por separado.
- Pruebas añadidas para 20 identidades únicas y migración de partidas anteriores. CI pendiente.


## Sistema de managers — fase 2: estadísticas oficiales
- Cada partido oficial de temporada regular registra un juego dirigido para ambos managers y una victoria/derrota según el resultado.
- Los partidos de playoffs también suman a la trayectoria del manager de cada franquicia; el motor mantiene separados los datos estadísticos de jugadores de temporada regular.
- Los juegos con `trackStats=false` (exhibiciones/no oficiales) no alteran la trayectoria de managers.
- Al proclamarse el campeón de la Gran Final, su manager recibe un campeonato en su historial. La condición de serie concluida y el archivo único de campeones evitan contar el título más de una vez.
- Pruebas añadidas para temporada regular, exclusión de exhibiciones, partidos de playoffs y título nacional. CI pendiente.


## Sistema de managers — fase 3: objetivos y cambios poco frecuentes
- Cada manager recibe un objetivo de posición en su grupo, derivado de la fortaleza inicial de la franquicia; partidas antiguas reciben un objetivo normalizado al cargarse.
- Evaluación de pretemporada: solo se despide si el club queda al menos cuatro puestos por debajo del objetivo, termina entre los últimos puestos y registra un porcentaje de victorias bajo (máximo .430), con al menos 60 partidos.
- Evaluación durante la temporada: solo después de 48 fechas y 45 partidos disputados, si el equipo tiene porcentaje de victorias de .250 o inferior y está entre los dos últimos de su grupo.
- Cada club solo puede cambiar de manager una vez por temporada. El manager saliente se conserva en `managerArchive` con motivo, temporada y récord final; el nuevo recibe identidad e historial propios.
- El panel de la franquicia muestra manager actual, récord vitalicio y objetivo. Se añadieron pruebas para despidos excepcionales, permanencia con rendimiento razonable y prevención de duplicados. CI pendiente.

- La edad del manager avanza al cambiar de temporada. Al alcanzar su edad individual de retiro (65–70), pasa al archivo como retirado y la franquicia nombra un reemplazo con identidad e historial nuevos. El objetivo del nuevo ciclo se recalcula para la temporada siguiente. La noticia del retiro se conserva en la prensa de inicio de temporada.
- La primera ejecución de las pruebas detectó comparaciones de arrays entre contextos VM, no un fallo del motor; se corrigieron las aserciones para comprobar el resultado. La validación de esta ampliación está en curso.


## Managers — fase 4: archivo histórico y Salón de la Fama
- `managerCareerHistory(state)` reúne managers activos y archivados, evita IDs duplicados y normaliza sus totales de carrera.
- `managerCareerLeaders(state)` ofrece los diez managers con más victorias, con porcentaje y partidos como criterios secundarios.
- `managerHallOfFame(state)` reconoce a quienes ganen al menos tres campeonatos, o acumulen al menos 600 partidos, 350 victorias y porcentaje de .550 o superior. Son criterios exigentes para que el ingreso sea excepcional.
- Los managers despedidos y retirados conservan ID, nombre, franquicia, temporadas, motivo de salida y estadísticas vitalicias. El panel histórico muestra miembros del Salón de la Fama y tabla de máximos ganadores.
- Pruebas cubren ambos caminos de ingreso, exclusión por méritos insuficientes, managers activos/archivados y ausencia de duplicados. CI pendiente.

- Se añadió una prueba de ida y vuelta de guardado/carga para comprobar que se conservan récords del manager activo, archivo de managers, franquicia y elegibilidad del Salón de la Fama.


## Managers — fase 5: atributos y efecto deportivo
- Cada manager recibe tres atributos persistentes, deterministas y de escala 35–95: gestión del bullpen, estrategia ofensiva y desarrollo de jugadores. Los managers antiguos reciben valores al migrarse, sin perder su carrera.
- Gestión del bullpen ajusta moderadamente el umbral de fatiga para iniciar relevos automáticos (rango 64–76 frente al valor neutral 70). Las decisiones manuales del usuario mantienen prioridad.
- Estrategia ofensiva modifica ligeramente la ejecución de robos, avances de corredores y toques, sin cambiar la táctica seleccionada ni la frecuencia base de intentos de robo.
- Desarrollo de jugadores aplica un ajuste pequeño a la progresión anual de la plantilla; se suma al efecto de las instalaciones de entrenamiento.
- El panel del club muestra los tres atributos del manager actual. Tests cubren generación, migración/lectura, límites e impacto relativo. CI pendiente.

## Managers — fase 6: contratación según necesidades de la franquicia
- Los despidos y retiros ya no generan un reemplazo con habilidades aleatorias sin contexto: el club evalúa sus necesidades ofensivas, de bullpen y de desarrollo de jóvenes.
- Se construye un grupo determinista de nueve candidatos y se contrata al que mejor combina sus tres atributos con las necesidades del roster. Las habilidades siguen en escala 35–95 y la identidad/temporada del manager se conserva.
- La contratación solo se ejecuta cuando ya corresponde un despido excepcional o un retiro por edad; no aumenta la frecuencia de cambios. El manager saliente mantiene su archivo y carrera.
- Se añadieron pruebas de necesidades de plantilla, selección reproducible, límites de atributos y contratación tras reemplazo. Validación CI pendiente.

## Managers — fase 7: perfiles y especialidades
- Cada manager obtiene un perfil calculado desde sus tres habilidades: especialista en bullpen, estratega ofensivo, formador de talento o manager equilibrado cuando no existe una ventaja clara.
- El nivel de especialidad se expresa como En desarrollo, Competente, Avanzado o Élite según su habilidad principal. No añade nuevas bonificaciones ni altera la simulación: describe de forma legible las habilidades ya existentes.
- Los perfiles se normalizan también en partidas guardadas antiguas y se conservan en el archivo cuando el manager sale del club.
- La ficha del club muestra especialidad y nivel junto a récord y habilidades. Pruebas de perfiles, equilibrio, migración y archivo añadidas. GitHub Actions #983: 195/195 pruebas aprobadas.


## Trayectoria ampliada de managers
- La carrera registra las temporadas en las que el manager dirigió al menos un partido oficial; varios juegos en la misma temporada cuentan una sola vez.
- Se conserva el año de cada campeonato nacional ganado. El título se acredita una sola vez por temporada.
- El historial deriva hitos verificables: primera victoria, 100/250/500 victorias, primer campeonato, tres campeonatos y diez temporadas dirigidas.
- La ficha del Salón de la Fama muestra temporadas dirigidas e hitos, además de victorias, partidos, porcentaje y títulos.
- Los datos nuevos se normalizan en partidas antiguas sin inventar temporadas ni títulos pasados.

## Historia ficticia anterior a la creación de Pomares Manager
- Cada partida inicia la nueva liga sin campeonatos, subcampeonatos, récords oficiales ni miembros del Salón de la Fama.
- Los 500 jugadores actuales pueden tener antecedentes ficticios de circuitos y torneos anteriores: temporadas, partidos y estadísticas previas, más marcas personales de temporada según su rol. Los jóvenes pueden comenzar sin temporadas previas.
- Los antecedentes de jugadores se guardan en `priorCareer` y sus marcas en `priorCareer.records`; no se suman a `careerStats`, `seasonHistory`, líderes, premios ni récords oficiales de Pomares Manager.
- Los managers reciben nombre propio y trayectoria ficticia externa (temporadas, partidos, victorias, derrotas y títulos previos). Esa trayectoria se conserva en `priorCareer`, separada de `career`, por lo que no concede títulos ni elegibilidad para el Salón de la Fama de la nueva liga.
- Las fichas distinguen expresamente antecedentes anteriores y estadísticas oficiales de Pomares Manager. La experiencia externa no modifica las habilidades deportivas ni los resultados de los equipos.
- El Salón de la Fama oficial y el palmarés de la partida permanecen vacíos al iniciar; solo se llenan con logros obtenidos dentro de esa partida.
- Pruebas añadidas para los 500 jugadores, separación de estadísticas oficiales y antecedentes de managers; CI pendiente.

- La pantalla de récords incluye una tabla separada de marcas ficticias de circuitos anteriores (top 3 por categoría de bateo/lanzamiento); nunca se incorpora al libro de récords oficiales ni al palmarés.

- Añadida clasificación de reputación histórica para jugadores: leyenda, destacado, veterano, experiencia en otros circuitos o sin trayectoria previa destacada. Se calcula solo con antecedentes externos, por rol y umbrales de temporadas/participación/rendimiento; no afecta OVR, habilidades ni estadísticas oficiales.
- La ficha individual muestra esa reputación como contexto narrativo, sin conceder premios ni elegibilidad al Salón de la Fama de Pomares Manager.
- Pruebas específicas cubren los cuatro niveles y el caso sin historial. CI de esta ampliación pendiente.

- Añadida clasificación de prestigio histórico para managers basada exclusivamente en temporadas, partidos, porcentaje de victorias y títulos de circuitos anteriores. Las categorías distinguen figuras históricas regionales, managers campeones, ganadores reconocidos y trayectorias con experiencia.
- El resumen del manager actual muestra ese prestigio externo junto a sus antecedentes; no altera habilidades, objetivos, resultados ni carrera oficial de Pomares Manager.
- Pruebas deterministas cubren los niveles y el caso sin trayectoria previa. CI pendiente.

- Ajustada la distribución de títulos externos de managers: la mayoría no tendrá campeonatos previos; uno o más títulos serán progresivamente menos frecuentes. Esto evita que la mayoría de los managers parezcan campeones o leyendas antes de iniciar la partida.

- Auditoría de realismo: las marcas de temporada de jugadores ahora quedan limitadas por sus totales de carrera (hits, jonrones, RBI, victorias y ponches). Se evita que un récord individual de una temporada supere lo acumulado en toda su trayectoria previa.
- Añadidas pruebas de coherencia para los 500 jugadores y managers iniciales: relaciones entre juegos, turnos, hits, jonrones, victorias, derrotas y marcas de temporada; también límites de temporadas y títulos externos.
- Se mantiene la separación entre antecedentes ficticios y estadísticas oficiales de la partida. CI de esta revisión pendiente.
- Auditoría de reputación previa: el umbral de jonrones de una temporada para clasificar a un bateador como destacado se ajustó de 14 a 5, porque el generador produce temporadas previas de 18–36 partidos y el umbral anterior era prácticamente inalcanzable. Se añadió una prueba de distribución para impedir que las leyendas/destacados dominen las plantillas y para confirmar que cambiar OVR o potencial no altera la reputación. La ejecución de CI de esta revisión está pendiente.


## Regla definitiva de historia al iniciar una partida — 2026-12-12
- La liga de cada partida nueva comienza desde cero: palmarés, premios, estadísticas oficiales y récords de Pomares Manager vacíos.
- Los 500 jugadores activos de las 20 plantillas iniciales no tienen antecedentes previos de ningún tipo: cero temporadas/juegos/estadísticas de carrera anteriores, cero Guantes de Oro, MVP, selecciones, títulos, récords o reconocimientos regionales. Tampoco se les asigna reputación deportiva por una trayectoria ficticia.
- Los managers que comienzan dirigiendo los clubes tampoco reciben una carrera ficticia previa ni títulos previos; su carrera oficial empieza en Pomares Manager.
- Las únicas personas que pueden tener estadísticas o palmarés antes de la primera temporada son figuras históricas ya retiradas: jugadores del Salón de la Fama, managers del Salón de la Fama y jugadores retirados que posean récords históricos. Sus datos deben estar en un archivo histórico separado, no mezclados con las plantillas activas.
- Los premios, récords, Salón de la Fama y carreras de los jugadores/managers activos se construyen únicamente con lo ocurrido dentro de Pomares Manager.
- Esta regla sustituye cualquier diseño anterior de generar `priorCareer`, `priorAchievements`, reputación o marcas de circuitos anteriores para jugadores/managers activos. La implementación debe retirar esos antecedentes generados y separar las figuras históricas retiradas.


## Implementación del inicio desde cero — 2026-12-12
- Las plantillas iniciales ya no generan ni almacenan `priorCareer` o `priorAchievements`: los 500 jugadores comienzan sin estadísticas, premios, Guantes de Oro, selecciones ni reputación de circuitos anteriores.
- Los managers iniciales tampoco reciben una carrera previa ficticia; su balance, títulos y trayectoria comienzan en cero dentro de Pomares Manager.
- Las fichas de jugadores ya no muestran antecedentes ni marcas de circuitos externos. El Libro de Récords deja de listar marcas previas de jugadores activos y muestra que la liga comienza sin récords.
- La carga de partidas guardadas elimina esos campos antiguos de jugadores y managers activos, para evitar que partidas creadas con versiones anteriores conserven los antecedentes ficticios.
- Las estadísticas oficiales, premios, récords y Salón de la Fama se mantienen como historia generada dentro de Pomares Manager. La futura incorporación de leyendas preexistentes deberá hacerse mediante un archivo histórico independiente de retirados, no dentro de las plantillas activas.
- Prueba añadida para verificar los 500 jugadores y 20 managers sin historia previa y la migración de partidas guardadas. Validación CI de esta fase pendiente al momento de esta actualización.

## Inicio limpio y presentación histórica — validación
- Confirmado en la implementación: `js/rosters.js` ya no genera antecedentes previos para los 500 jugadores; `createManager` inicia carreras sin trayectoria previa; `managerReady` elimina cualquier `priorCareer` heredado.
- `load` limpia `priorCareer`, `priorAchievements` y `priorReputation` de los jugadores activos y elimina antecedentes previos de managers en partidas guardadas antiguas.
- Las pruebas de inicio limpio comprueban 500 jugadores sin estadísticas/premios previos, 20 managers con carrera en cero, récords y campeones vacíos, y migración de partidas antiguas.
- GitHub Actions #1045 y #1046: `success`. Se retiró de `index.html` la tabla y el texto de «marcas de circuitos anteriores», y se corrigió la explicación del Salón de la Fama para no mencionar antecedentes ficticios.
- Pendiente: CI del último ajuste de interfaz; revisión de la separación del archivo de jugadores retirados y de los criterios de récords/Hall of Fame. No se han precargado leyendas inventadas: el Salón de la Fama comienza vacío.

## Archivo histórico: solo figuras retiradas — 2026-12-12
- El Salón de la Fama de jugadores ahora se calcula exclusivamente con `state.retiredPlayers`; los jugadores activos no aparecen en los rankings históricos aunque acumulen estadísticas durante temporadas en curso.
- El Salón de la Fama de managers ahora exige tanto los méritos estadísticos como `status === "retired"`; un manager activo no entra antes de retirarse.
- Se añadió una prueba que confirma que un manager activo con cifras de Salón de la Fama queda fuera y que un manager retirado que cumple los méritos sí ingresa.
- GitHub Actions #1047, #1048 y #1049: `success`. Los ajustes nuevos de esta fase (#1050–#1052) están pendientes de terminar CI.
- Esto no impide que los jugadores activos acumulen estadísticas oficiales de la partida, ni que se registren récords conseguidos en ella; impide presentar a jugadores o managers activos como figuras históricas retiradas.

## Preparación para primera prueba jugable — 2026-12-12
- La aplicación es un juego web estático: `index.html` carga `css/styles.css` y los módulos `js/data.js`, `js/rosters.js`, `js/stats.js`, `js/engine.js` y `js/ui.js` sin dependencias de instalación en el navegador.
- Existe suite automatizada con Node.js (`node --test`) para motor y estadísticas. El workflow actual ejecuta esas pruebas en Node 20.
- Para probarlo en Android falta disponer de una URL servida por HTTPS (por ejemplo, GitHub Pages) o abrir el proyecto desde un servidor de vista previa. El repositorio no contiene actualmente un workflow de publicación ni evidencia de que GitHub Pages esté habilitado.
- No se considera completada la prueba real en móvil hasta abrir el juego en Android y revisar el flujo visual y funcional. No afirmar que se ha probado en dispositivo.
- Estado actual: PR #1 sigue en borrador y sin fusionar; Actions #1050–#1054 pendientes al momento de esta nota. Próximos pasos: cerrar CI, hacer una revisión funcional de los flujos principales, preparar una vista previa publicable y entonces iniciar la prueba Android.


## Sala de prensa y noticias — primera implementación
- Se incorpora una sección propia «Prensa y noticias» en la columna principal, separada de la antigua bitácora lateral.
- Presenta primero los registros recientes y permite filtrar por resultados, mercado/contratos, lesiones, managers, liga/eventos y actividad del club; también permite buscar términos y nombres.
- La clasificación es de presentación y se deriva del texto del evento registrado. No crea resultados, rumores, fechas ni acontecimientos nuevos.
- La fuente sigue siendo state.news: el feed refleja únicamente hechos que el motor ya publica. No se inventan fechas exactas; cada entrada muestra su posición en el registro y la temporada.
- Pendiente: convertir textos en eventos estructurados con tipo, temporada, jornada y participantes; generar titulares y contexto desde esos datos; ampliar la retención y añadir pruebas de clasificación, orden y persistencia. Esta es una primera sala de prensa funcional, no todavía un periódico narrativo completo.


## Archivo de noticias entre temporadas
- La sección conserva hasta 40 registros recientes en lugar de perder la bitácora al cambiar de temporada.
- El inicio de una nueva campaña agrega su noticia al principio del archivo y mantiene las entradas anteriores; los eventos nuevos siguen insertándose cronológicamente.
- Se normalizan tildes al clasificar y buscar categorías para que «lesión», «fichó» y «récord» coincidan con sus filtros.
- Prueba automatizada añadida para comprobar que una noticia de la campaña anterior permanece tras iniciar la siguiente temporada. CI de estos cambios pendiente.


## Portada dinámica de prensa
- La sala de prensa ahora genera una portada breve a partir del estado real de los 20 equipos: mejor porcentaje de victorias, balance de la franquicia del usuario y último acontecimiento registrado.
- La portada se recalcula al renderizar la partida; no almacena ni inventa resultados, rachas, titulares o rumores.
- Se mejoró la clasificación para separar postemporada, resultados y noticias de liga, y se retiró la etiqueta de temporada en cada noticia antigua porque el formato legado de texto no conserva la temporada individual de cada registro.
- La sección sigue limitada al archivo actual de 40 textos; el siguiente paso de arquitectura será migrar los registros a eventos estructurados con temporada/jornada y referencias a equipos/jugadores.


## Criterio de ingreso al Salón de la Fama de managers
- Solo managers retirados pueden ingresar al Salón de la Fama; los managers activos y los despedidos que continúan disponibles para dirigir no se consideran retirados.
- Las pruebas de méritos de campeonato y carrera histórica marcan explícitamente a los candidatos como retirados. Las pruebas de archivo no confunden un despido con un retiro.


## Validación CI — 2026-12-12
- GitHub Actions #1078 (`Engine tests`) terminó con `success`; el job `test` y el paso `node --test` finalizaron correctamente tras corregir la prueba del Salón de la Fama de managers.
- El resultado valida la suite automatizada en GitHub Actions; no equivale a una prueba visual o funcional en Android.
- PR #1 permanece abierto, en borrador y sin fusionar. La siguiente tarea de arquitectura de prensa sigue siendo convertir `state.news` de textos libres a eventos estructurados con migración compatible de partidas guardadas.


## Prensa: eventos estructurados y migración compatible
- `state.news` pasa de una lista de textos a eventos con `id`, `type`, `category`, `season`, `round`, `stage`, `teamIds`, `playerIds`, `message`, `createdOrder` y marca `legacy`.
- El motor centraliza las nuevas noticias en `addNews`; se registran resultados, lesiones, movimientos de mercado, contratos, cambios/retiradas de managers, mejoras de instalaciones, premios, eventos de mitad de temporada y postemporada.
- La migración de partidas existentes conserva el texto y el orden reciente. Los registros antiguos cuyo año/jornada no puede demostrarse quedan con `season: null` y `round: null`; no se asignan fechas ni temporadas supuestas.
- El archivo conserva los 40 eventos más recientes, con orden de creación y referencias de equipos/jugadores cuando se pueden identificar. No se usa timestamp ficticio.
- La sala de prensa filtra y busca por `message` y `category`, y muestra temporada/jornada/etapa solo cuando están disponibles.
- Se añadieron pruebas para migración, metadatos, referencias, límite de 40 y conservación entre temporadas. Se adaptaron las pruebas de lesiones a la nueva forma de evento.
- Validación pendiente: GitHub Actions #1086 está ejecutando `node --test`; no declarar la suite verde hasta que termine.


## Validación de eventos de prensa — 2026-12-12
- GitHub Actions #1086 (`Engine tests`) terminó en `success`: `node --test` ejecutó 204 pruebas, con 204 aprobadas y 0 fallidas.
- Quedaron verificadas la migración de textos antiguos sin temporada inventada, la categoría/tipo y referencias de eventos nuevos, el orden y el límite de 40 noticias, y la persistencia al cambiar de temporada.
- Las actualizaciones documentales posteriores (#1087 y #1088) también finalizaron en `success`.


## Confirmación final de prensa estructurada — 2026-12-12
- Las ejecuciones #1091, #1092 y #1093, que incluyen el ajuste de contexto de jornada y las actualizaciones de interfaz/pruebas, terminaron en `success`.
- La suite `node --test` quedó aprobada en los tres jobs. La última validación funcional del conjunto fue #1086: 204 pruebas aprobadas, 0 fallidas.
- PR #1 sigue abierto, en borrador y sin fusionar. No se ha realizado todavía una prueba visual en Android.

 
## Rachas de equipos basadas en resultados — 2026-12-12
- El motor calcula la racha actual de cada franquicia recorriendo los resultados guardados en orden de jornada y contrastándolos con el calendario oficial de esa partida.
- Solo cuenta jornadas completas cuyos diez resultados están alineados con los diez partidos programados. Una jornada parcial no altera la racha ni permite deducir un resultado por el orden en que se terminaron los partidos interactivos.
- La portada de prensa destaca la racha más larga vigente y la racha del equipo del usuario cuando alcanza al menos dos resultados consecutivos. No genera titulares si no hay evidencia suficiente.
- La función devuelve tipo, longitud, últimos cinco resultados y cantidad de partidos procesados; no depende de textos de noticias ni de estadísticas acumuladas que no conservan el orden de los juegos.
- Se añadieron pruebas para secuencias victoria-victoria-derrota y para excluir jornadas incompletas.
- Validación CI pendiente para este cambio. PR #1 continúa abierto, en borrador y sin fusionar; la prueba Android sigue pendiente.


## Prensa contextual y continuidad estricta de rachas — 2026-12-12
- La sala de prensa muestra, debajo del acontecimiento, los nombres de los equipos y jugadores vinculados mediante los identificadores estructurados del evento. Solo se presentan referencias que siguen resolviendo contra las plantillas, el archivo de retirados y el registro de clubes; no se deducen participantes a partir de texto ambiguo.
- El cálculo de rachas ahora exige una secuencia continua desde la primera jornada: diez partidos programados, diez resultados válidos y marcadores no empatados. Se detiene ante una jornada ausente, parcial o con resultados inválidos, en lugar de unir resultados separados como si fueran consecutivos.
- Se añadió una prueba que coloca una jornada ausente y luego una jornada parcial entre resultados; ambas deben cortar la secuencia. Validación GitHub Actions pendiente; no se ha realizado prueba visual en Android.


## Filtros de prensa por equipo y jugador — 2026-12-12
- La sala de prensa incorpora selectores independientes para filtrar por equipo y por jugador, combinables con sección y búsqueda de texto.
- Las opciones de jugadores se limitan a personas que aparecen referenciadas en los eventos recientes y que se pueden resolver en plantillas actuales o archivo de retirados. Los filtros usan teamIds/playerIds; no dependen de coincidencias aproximadas en el texto.
- CI detectó que una prueba anterior de rachas generaba empates artificiales en partidos no relacionados. Se corrigió el fixture para producir marcadores válidos en los diez juegos de la jornada; la validación estricta del motor se mantiene.
- La última ejecución de CI para el commit previo falló en una sola prueba por ese fixture; esta corrección y los filtros se enviaron en commits posteriores. Nueva ejecución pendiente. No se ha probado visualmente en Android.


## Archivo histórico de prensa por temporadas — 2026-12-12
- Se separan las 40 noticias recientes de un archivo histórico persistente (hasta 500 acontecimientos relevantes).
- Al salir del bloque reciente, se conservan en el archivo únicamente eventos de alto valor histórico: campeonatos y finales, playoffs, premios, récords, retiros, cambios de manager y eventos destacados de liga. Las noticias ordinarias no llenan el archivo.
- La sala de prensa combina noticias recientes e históricas, permite filtrar por temporada y mantiene los filtros por categoría, equipo, jugador y texto.
- La normalización migra registros antiguos sin inventar temporada ni participantes; mantiene secuencia e identificadores para evitar duplicados.
- Se añadieron pruebas de retención, descarte de noticias ordinarias y persistencia de metadatos al normalizar. CI pendiente; no se ha realizado prueba visual en Android.


## Premios enlazados con la prensa y las fichas — 2026-12-12
- Al cerrar la temporada, cada premio individual se publica como noticia estructurada con jugador, equipo, temporada y etapa.
- La ficha de cada jugador reúne noticias recientes e históricas donde aparece como participante, junto con premios y estadísticas de carrera.
- Se corrigió la migración de noticias antiguas para conservar el orden cronológico original (la más reciente primero).
- Prueba añadida para comprobar que un premio genera una noticia vinculada al jugador correcto.
- Validación GitHub Actions pendiente para el commit actual; no se ha probado visualmente en Android.


## Récords históricos vinculados con prensa y jugadores — 2026-12-12
- El libro de récords conserva el identificador del equipo del poseedor individual.
- Cuando una marca individual mejora o establece el récord histórico, la sala de prensa publica un evento con jugador, equipo, temporada y valor registrado.
- El evento usa el archivo de prensa y queda disponible desde la ficha del jugador, sin duplicarse en cada renderizado mientras la marca no cambie.
- Corregida una aserción de prueba que comparaba arrays creados en contextos VM distintos; ahora compara longitud y valor.
- GitHub Actions anterior falló únicamente por esa aserción de referencia entre contextos; la corrección y el nuevo bloque de récords esperan una nueva ejecución.


## Récords colectivos enlazados con prensa — 2026-12-12
- Las marcas históricas colectivas ahora generan noticias propias al establecerse o superarse, identificando al equipo, la temporada, la categoría y el valor.
- Estos eventos se vinculan solo al equipo; no atribuyen la marca a un jugador.
- Se amplió la prueba del libro de récords para comprobar que el poseedor colectivo conserva su ID, nombre y temporada.
- La ejecución CI del commit anterior terminó correctamente: 211 pruebas, 210 pasaron y una aserción falló; esa aserción quedó corregida y CI posterior #1133 terminó con éxito.
- El nuevo bloque colectivo está pendiente de CI.


## Persistencia de récords entre temporadas — 2026-12-12
- Verificado mediante prueba automatizada que los récords individuales y colectivos conservan poseedor, equipo, valor y temporada al cerrar campaña e iniciar la siguiente.
- La misma prueba comprueba que las noticias históricas de ambos tipos sobreviven al límite de noticias recientes, al cambio de temporada y al ciclo de guardar/cargar.
- newSeason() no reinicializa el libro state.records; el cambio de campaña reinicia calendario y estadísticas de temporada, no el registro histórico.


## Noticias de récord sin duplicados — 2026-12-12
- La comparación de marcas se centralizó en `PM_STATS.recordChanged`, usada por la interfaz para récords individuales y colectivos.
- Una marca sin cambios no genera otra noticia al volver a renderizar; cambios de poseedor, temporada o valor sí se detectan.
- La normalización de acentos de `isHistoricNews` permite archivar titulares reales con «récord» y otras tildes.
- GitHub Actions #1142 aprobó las 212 pruebas, incluida la persistencia entre temporadas y guardado/carga.

## Vista previa HTTPS para Android — 2026-12-12
- Se añadió `.github/workflows/deploy-pages.yml` para publicar la app estática con GitHub Pages desde `feat/playable-foundation` y `main`, sin necesitar Node ni PC en el dispositivo de prueba.
- El flujo publica únicamente `index.html`, `css/` y `js/`; requiere que GitHub Pages esté habilitado en la configuración del repositorio con origen **GitHub Actions** y que la cuenta tenga permisos para desplegar.
- La vista previa puede desplegarse desde la rama de trabajo antes de fusionar el PR. La URL final debe confirmarse en el resultado del despliegue; no se presupone una dirección.
- Pendiente: habilitar/verificar Pages en la configuración del repositorio, ejecutar el despliegue, abrir la URL en Android y completar la prueba funcional. El PR #1 no se fusiona automáticamente.


## Registro histórico: implementación inicial del calendario de 76 jornadas — 2026-12-12 (sustituido por 152 jornadas)
- Cada una de las 76 jornadas de temporada regular ahora incluye una fecha ISO persistente y hora local programada (18:00). La fecha se guarda dentro de cada juego del calendario y se copia a la sesión de partido para mantenerla disponible durante el Gamecast y al guardar/cargar.
- Las 19 series se programan de martes a viernes, cuatro juegos por semana. La serie 1 inicia el 2 de febrero de 2027; las primeras diez series concluyen el 9 de abril.
- La pausa de mitad de temporada queda situada después de 40 partidos por equipo: del 13 al 19 de abril. La serie 11 vuelve el 20 de abril y la serie 19 finaliza el 18 de junio.
- Se alineó el motor con la pausa después de 40 partidos (antes se activaba tras 36), y se actualizó el ayudante de simulación de temporada de las pruebas para completar los eventos en el nuevo punto.
- La previa muestra fecha y hora del partido siguiente; el estado del partido en curso conserva y muestra los mismos datos. No se asignan fechas a jornadas de playoffs en esta fase.
- Se añadieron pruebas para las 76 jornadas, los diez partidos/20 clubes por fecha, inicio, pausa, cierre regular y persistencia de fecha/hora en la sesión.
- Esta fase implementa calendario de temporada regular y presentación de fecha/hora. La suma estadística de playoffs se realizará en una fase separada; no se debe marcar como completada todavía.


## Nueva carrera desde cualquier equipo — 2026-12-12
- Se elimina de la barra principal la opción «Nueva temporada». La experiencia principal ofrece «Nueva partida» para comenzar otra carrera desde cero, sin avanzar una temporada ni conservar la carrera anterior.
- El usuario selecciona primero el equipo en el selector «Tu equipo» y después pulsa «Nueva partida». El diálogo de confirmación identifica el club seleccionado y advierte que el guardado actual, resultados, plantillas, estadísticas, premios, noticias y progreso serán reemplazados.
- El motor acepta un ID de equipo opcional en newState(userTeamId); si el ID es válido, ese club pasa a ser el equipo controlado. Si no se especifica, conserva el comportamiento predeterminado anterior.
- Se agregan pruebas para elegir uno de los 20 clubes y para verificar que el botón Nueva temporada desapareció de la interfaz.


- Gamecast: se amplían los intervalos entre avances automáticos para facilitar seguir cada jugada y consultar las estadísticas en pantalla. Velocidad lenta: 7 s; normal: 5,5 s; rápida: 3,5 s. El selector muestra los intervalos y el cambio se aplica también durante una simulación en curso.


## Entrenamiento individual de jugadores — 2026-12-13
- Nueva mejora en desarrollo: cada jugador de la plantilla del usuario puede tener un atributo prioritario (bateadores: contacto, poder, velocidad o defensa; lanzadores: velocidad de lanzamiento, control, movimiento o resistencia).
- El enfoque se aplica en el desarrollo automático al cerrar la temporada, añade progreso al atributo elegido y sigue respetando el potencial del jugador. No tiene costo adicional ni cambia el nivel de academia/campo.
- El enfoque se guarda como propiedad aditiva del jugador; las partidas anteriores que no tengan este campo siguen siendo válidas. No se cambia la versión del guardado.
- La interfaz lo presenta como selector en la tabla de plantilla; no se permite modificarlo durante una jornada en curso.
- Rama de trabajo: `feature/individual-player-training`; PR #47 abierta. Los tres procesos de CI del commit `3f51a3d` terminaron en `success` (260 pruebas en el job principal); fusión pendiente.
- PR antiguos #36 (estadísticas individuales de playoffs) y #37 (paquete de mejoras de motor/Gamecast/guardado) siguen abiertos y desactualizados respecto de `main`; ambos reportan conflictos/no mergeables. No fusionarlos directamente: revisar y rescatar solo los cambios aún ausentes, sin duplicar lo que ya está integrado.
- Prioridad posterior: revisar la lista aprobada de mejoras y auditar funciones existentes antes de añadirlas. Aprobadas: estrategias, rotación, alineaciones/orden al bate, lesiones, premios, asistencia/popularidad, ingresos adicionales, mejoras del estadio, expectativas de directiva, rivalidades, récords dinámicos, prensa/noticias, Juego de Estrellas, retiro de números, museo del equipo y scouting avanzado. No duplicar lo que ya exista.
- Mantener cambios pequeños, pruebas de regresión, CI verde antes de fusionar y compatibilidad con `localStorage`. El usuario trabaja desde Android y no tiene PC; no afirmar pruebas visuales manuales.


## Integración del entrenamiento individual y siguiente fase — 2026-12-13
- PR #47, **Add individual player development focus**, fusionada en `main` mediante squash: `9cd5e6dbd76abd2abf1da5a397db1520ae9ff3d7`.
- CI del PR #47: 3/3 procesos `success`; el job principal aprobó 260 pruebas. La mejora permite asignar a cada jugador un atributo prioritario y lo aplica al desarrollo de fin de temporada sin costo extra ni superar el potencial.
- El enfoque se guarda en el jugador como propiedad aditiva; no se cambió la versión ni el formato base de `localStorage`.
- Siguiente fase en la rama `feature/postseason-player-statistics-port`: portar de forma limpia la estadística individual de playoffs del PR antiguo #36. Debe mantener separadas las estadísticas regulares y de postemporada, archivar las líneas al cambiar de temporada y mostrarlas en la ficha individual. Se añade prueba para evitar doble conteo del récord del manager.
- PR #36 y #37 originales siguen obsoletos/divergentes; no fusionar directamente. El port de #36 se hace sobre `main` actual; revisar PR #37 por bloques, ya que varios cambios están implementados en main y otros requieren validación independiente.
- Auditoría consolidada de mejoras aprobadas: en `main` existen estrategias, rotación y fatiga, lesiones, entrenamiento individual por atributo (PR #47), estadísticas de postemporada (PR #48), popularidad/asistencia (PR #49), retiro de dorsales (PR #50), museo del club (PR #51), expectativas de directiva (PR #52), rivalidades históricas (PR #53) y scouting avanzado (PR #54). También existen premios, taquilla, merchandising, patrocinio, instalaciones, prensa/noticias, récords, Juego de Estrellas y Salón de la Fama de managers. Evitar duplicar estos sistemas; priorizar pruebas de juego real y correcciones reportadas por el usuario.


## Popularidad de la afición — 2026-12-13
- PR #48, **Track player statistics separately in the playoffs**, fusionada en `main`: `59091ead243c7bc9dc938e9ebdf4f5d889cc9327`. CI 3/3 success; 262 pruebas aprobadas. PR #36 antiguo cerrado como reemplazado por el port limpio.
- Nueva fase: `feature/fan-popularity-attendance`. Popularidad de club (0–100) influye directamente en la asistencia y por tanto en taquilla/merchandising. El nivel se actualiza gradualmente al comenzar la siguiente temporada según porcentaje de victorias, posición y título/subcampeonato.
- Compatibilidad: valor aditivo por club; partidas anteriores reciben una puntuación inicial estable derivada de la fuerza del equipo. No cambia la versión del guardado.
- UI: indicador de popularidad en la tarjeta de organización.
- PR #37 sigue abierto y divergente; no fusionar directamente.


## Retiro de dorsales — 2026-12-13
- PR #49, **Add club popularity and attendance impact**, fusionada en `main`: `663b29bc5a9e38e3bf80535cf1cc9a35306afa10`. CI 3/3 success; el job principal pasó 265 pruebas.
- Nueva fase: `feature/retired-player-numbers`. Se asignan dorsales únicos 1–99 por club, se muestran en la plantilla y ficha individual, y los dorsales de jugadores retirados quedan reservados para evitar reutilización accidental.
- El usuario puede retirar oficialmente el dorsal desde la ficha de un jugador retirado. El historial se guarda en el club y se muestra en el panel de organización.
- Compatibilidad: migración aditiva para partidas antiguas, sin cambiar versión de `localStorage`.


## Museo del club — 2026-12-13
- PR #50, **Add player jersey numbers and retire club numbers**, fusionada en `main`: `2a5c4d2ca1d46b120750973da30e5ec1d26d40d4`. CI 3/3 success; 269 pruebas aprobadas en el job principal.
- Nueva fase: `feature/club-museum`. Museo histórico derivado de los datos ya guardados: campeonatos y subcampeonatos, dorsales retirados, leyendas (jugadores retirados), récords del club, managers históricos y MVP del Juego de Estrellas.
- El museo no duplica ni reescribe el historial; consulta `championsHistory`, `retiredNumbers`, `retiredPlayers`, `records`, `managerArchive` y `allStarHistory`.
- No requiere migración ni cambios de versión de `localStorage`.


## Expectativas de la directiva — 2026-12-13
- PR #51, **Add a historical museum for each club**, fusionada en `main`: `15a3016d706f4fad33c187c1171c0a6b3bcb7ba3`. CI 3/3 success; 270 pruebas aprobadas.
- Nueva fase: `feature/board-expectations`. Hace visible la meta de la directiva, la posición actual, la confianza (0–100) y el historial de evaluaciones.
- La confianza cambia al cerrar la temporada según posición frente al objetivo y campeonato/subcampeonato. Si cae a un nivel crítico y el equipo queda lejos de la meta, la directiva puede despedir al manager. Reutiliza el objetivo de manager existente, no crea un sistema duplicado.
- Compatibilidad: campos aditivos en cada club; no cambia versión de `localStorage`.


## Rivalidades históricas — 2026-12-13
- PR #52, **Add board expectations and confidence tracking**, fusionada en `main`: `620ff13eb9f2f144f30a07a848cb93004be877db`. CI 3/3 success; 273 pruebas aprobadas en el job principal.
- Nueva fase: `feature/historical-rivalries`. Registra enfrentamientos directos entre pares de clubes a través de temporadas, separando temporada regular y playoffs, con balance W-L, carreras, últimos resultados e intensidad calculada.
- Los historiales guardan totales y un número limitado de resultados recientes para contener el tamaño del guardado. No cambia versión de `localStorage`.


## Scouting avanzado — 2026-12-13
- PR #53, **Track historical rivalries between clubs**, fusionada en `main`: `5d65de2fcecf164b85a4f89055353e6c7f1595b0`. CI 3/3 success; 276 pruebas aprobadas.
- Nueva fase: `feature/advanced-player-scouting`. Informes de jugadores rivales y agentes libres con rango estimado de potencial, nivel de confianza, fortalezas/debilidades y encaje en la plantilla.
- El potencial y los atributos de jugadores externos se ocultan hasta solicitar scouting; la plantilla propia y jugadores retirados conservan sus datos completos. Un informe cuesta C$ 25,000 + C$ 250 por punto de OVR; no se cobra dos veces por jugador en la misma temporada.
- Los informes expiran después de dos temporadas y se limita el historial a 30 por club. No cambia versión de `localStorage`.


## Estado consolidado y auditoría del PR antiguo — 2026-12-13
- PR #54, **Add advanced scouting reports for external players**, fusionada en `main`: `201dcf49bf2afec7d4046d46cefc8cc04389e7e6`. CI 3/3 success; 278 pruebas aprobadas.
- El entrenamiento individual ya está implementado desde PR #47: selector de enfoque por jugador en la plantilla y bonificación al atributo elegido durante el desarrollo de fin de temporada. No crear un sistema duplicado.
- Auditoría del PR #37 (`Implement postseason, live Gamecast, engine and save improvements`): permanece abierto, con base antigua `71975ebd03aff5cfc9c53e5cd2924ab182a7a263`, head `8a15ee8136c13d90d20818847b2078a910da4f59`, 10 commits y 6 archivos; GitHub lo marca no mergeable. Los bloques de exportación/importación de partidas, advertencia de guardado, navegación y actualización de récords ya tienen equivalentes en `main`. No fusionar el PR completo; revisar solo hunks únicos si se necesita recuperar algo.
- Mejora de CI en esta rama: añade `node --check js/ui.js` para detectar errores de sintaxis de interfaz antes de ejecutar la suite.
- Próximo paso recomendado: prueba del usuario sobre las funciones recién integradas y corrección de incidencias reales; las propuestas principales aprobadas ya tienen implementación o equivalente existente.


## Corrección de disponibilidad de sustitutos durante partidos — 2026-12-13
- Se detectó que la interfaz consultaba directamente `team.bench` para poblar los selectores de defensores y bateadores emergentes. Si el arreglo estaba vacío o desactualizado en un guardado con partido activo, los controles aparecían sin jugadores aunque hubiera suplentes reales.
- Se centraliza la reconstrucción de la banca desde los jugadores de posición que no están en la alineación ni figuran como sustituidos durante el partido. Se excluyen lesionados y se mantiene la lista sincronizada antes de aceptar el cambio.
- La validación del motor usa la misma reconstrucción, evitando que la UI muestre un jugador que luego el motor rechace. Se conserva `removedPlayers` para impedir reingresos.
- Se añade regresión con una sesión activa y `bench=[]`, comprobando que los jugadores vuelven a aparecer y que el sustituido no puede reingresar. Sin cambios al formato/versionado de `localStorage`.
- Rama: `fix/live-substitution-bench-availability`; pendiente CI y revisión antes de integrar.


### Seguimiento CI — 2026-12-13
- La primera ejecución detectó un único fallo de regresión: al excluir jugadores lesionados de la lista de banca, la validación devolvía el error genérico de banca antes que el error específico de lesión.
- Se corrigió el orden de validación en `changeGameBatter` y `changeGameDefender`: primero se informa si el jugador está lesionado y después se comprueba su pertenencia a la banca disponible.
- Commit correctivo: `ccc1d00d444c7d036d8f23448e5bc6ee3abdd6d8`. CI debe repetirse antes de fusionar PR #56.


### Seguimiento 2026-12-13 — listas de cambios en vivo
- Se corrigió una llamada de la interfaz que enviaba el estado y el ID a `availableGameBench` en lugar del equipo, dejando vacía la lista de bateadores emergentes.
- El helper ahora admite tanto el objeto equipo como la firma compatible `(state, teamId)` para evitar que una llamada equivalente vuelva a vaciar la banca.
- Se amplió la prueba de regresión para comprobar ambas formas de invocación. La versión anterior sí se había desplegado; el workflow de GitHub Pages terminó correctamente, así que este seguimiento corrige un defecto real de la implementación y no solo un problema de caché.


## Corrección del flujo de controles de sustitución en vivo — 2026-12-13
- Incidencia reportada tras desplegar PR #57: las listas ya muestran jugadores, pero al intentar ejecutar una sustitución el Gamecast queda bloqueado y dejan de responder Reanudar, Mi turno, Al final y los tres botones de cambios.
- Se centraliza la ejecución de los tres cambios en `applyLiveGameChange`: detiene y limpia el temporizador de autoplay antes de mutar el partido, guarda el estado, cierra el diálogo de cambios, vuelve a renderizar y reanuda únicamente si la simulación estaba activa antes de abrir el diálogo.
- El cambio defensivo también pausa la simulación antes de modificar alineación/defensa, igual que los otros dos controles.
- Se evita una doble reanudación: el cierre programático del diálogo ya no puede disparar una segunda llamada a `startAutoplay`; el cierre manual conserva la reanudación de una simulación que estaba activa.
- En caso de error de validación, el diálogo permanece disponible y la simulación queda pausada para corregir la selección; al cerrar el diálogo se reanuda si corresponde.
- No se modifica el motor de resultados ni el esquema/versionado de `localStorage`. Rama `fix/live-substitution-controls-flow`, commit inicial `33eb8ba`; pendiente validación CI y despliegue.


## Recuperación robusta de las listas de sustitución — 2026-12-13
- Se refuerza la recuperación de guardados donde falten los roles de los jugadores o los arreglos `bench` y `bullpen` estén vacíos/desactualizados.
- Los roles ausentes o no reconocidos se infieren desde la posición: SP/RP/CP son lanzadores; el resto, jugadores de posición.
- La banca y el bullpen se reconstruyen desde la plantilla real; los cambios respetan alineación, jugadores ya sustituidos, relevistas usados y lesiones.
- La interfaz de relevistas consulta la misma lista reconstruida que valida el motor. La carga y el inicio de partido reparan los arreglos antiguos sin cambiar versión ni formato de `localStorage`.
- Se añade una prueba de regresión que elimina deliberadamente roles, banca y bullpen y verifica que vuelven a funcionar los tres tipos de sustitución.
- Rama: `fix/live-substitution-roster-recovery`; pendiente CI y revisión antes de integrar.


## Segunda corrección del bloqueo de Gamecast tras sustituciones — 2026-12-13
- Incidencia reportada tras PR #59: las tres listas muestran jugadores, pero después de confirmar una sustitución el partido se pausa y los controles Reanudar, Mi turno y Al final parecen no responder.
- Se elimina la dependencia de la reanudación del estado previo del autoplay después de confirmar una sustitución: el diálogo se cierra, se guarda y renderiza el estado y la simulación activa se reanuda en el siguiente ciclo del navegador.
- Los avances manuales Mi turno y Al final pasan a ejecutarse en bloques pequeños con cesión del hilo al navegador entre bloques. Esto evita que una simulación extensa monopolice el hilo principal y bloquee la interacción táctil.
- La finalización del resto de la jornada también se procesa por bloques y conserva guardado periódico y límite de seguridad.
- No se cambia el motor de resultados ni el esquema de guardado localStorage. Validación de CI pendiente.


## Tercera corrección de las listas de sustitución — 2026-12-13
- El usuario reportó que los jugadores disponibles volvieron a desaparecer de los selectores de cambios, impidiendo realizar sustituciones.
- Diagnóstico en el motor: `normalizeRosterRoles` conservaba roles existentes si eran valores válidos (`position` o `pitcher`), aunque fueran incompatibles con la posición real del jugador. En guardados con esos roles desactualizados, `availableGameBench` y `availableGameBullpen` podían devolver listas vacías o incompletas.
- Corrección: la posición del jugador (`SP/RP/CP` frente a posiciones de campo) pasa a ser la fuente de verdad al normalizar roles. No se cambia el esquema ni se reinician partidas de `localStorage`.
- Se añade una prueba de regresión con roles válidos pero invertidos, verificando que se recuperen cinco suplentes y seis relevistas.
- Rama: `fix/recover-live-substitution-roster`; pendiente CI y revisión antes de integrar.


## Estabilización: calendario de temporadas futuras — 2026-12-13

- Rama: `fix/future-season-calendar-dates`.
- Diagnóstico: `schedule()` calculaba fechas usando siempre `PM_DATA.season` (2027), incluso al generar temporadas siguientes.
- Corrección propuesta: aceptar el año de temporada como argumento y generar el calendario nuevo con `nextSeason`.
- Prueba de regresión: completar dos transiciones de temporada y comprobar fechas de 2028 y 2029.
- Compatibilidad: no cambia la estructura ni la versión de partidas guardadas; solo corrige las fechas al crear calendarios nuevos.
- Estado: implementación en revisión y pendiente de CI.


## Estabilización: finalización automática sin bloqueo — 2026-12-13

- Rama: `fix/non-blocking-auto-round-completion-v2` (reaplicada sobre main tras integrar el arreglo del calendario).
- Diagnóstico: al finalizar el partido principal, `autoAdvance()` llamaba a una función síncrona que podía ejecutar hasta 5.000 avances y bloquear la interfaz.
- Corrección: el flujo automático utiliza lotes de 12 avances, guarda el estado y cede el hilo al navegador entre lotes. Respeta la pausa de autoplay y conserva el progreso parcial.
- Compatibilidad: no modifica el motor ni el esquema de partidas guardadas.
- Estado: pendiente de CI y revisión.


## Protección de importaciones de partidas — 2026-12-13

- Rama: `fix/validate-imported-saves`.
- Las importaciones de versión 2 ahora validan los 20 equipos, identificadores únicos, plantillas no vacías, jugadores completos y únicos, equipo controlado y las 76 jornadas con 10 partidos válidos cada una.
- Antes de sustituir el progreso actual, se guarda una copia JSON en localStorage bajo `pomares-manager-import-backup-v1`.
- Si falla el guardado de la importación, se restaura el estado anterior en memoria y se informa del error.
- No cambia la versión ni el formato de las partidas existentes; no se modifica el proceso de carga automática.
- Estado: pendiente de CI y revisión.


## Protección de partidas locales dañadas — 2026-12-13

- Rama: `fix/protect-corrupted-local-saves`.
- El motor expone `saveStatus()` para distinguir almacenamiento vacío, partida válida, JSON corrupto, estructura inválida y error de lectura.
- La interfaz bloquea los guardados automáticos cuando existe un guardado local ilegible o inválido; no lo sustituye por el estado de una carrera nueva creada en memoria.
- Se muestra una advertencia con dos salidas explícitas: importar una copia válida o iniciar una nueva partida aceptando el reemplazo.
- Una importación solo desbloquea el guardado después de validar y escribir correctamente; si falla, se conserva el estado previo en memoria.
- Se mantiene `version: 2`, la clave local existente y la compatibilidad de carga.
- Estado: pendiente de CI y revisión.


## Protección de guardados locales dañados integrada — 2026-12-13
- PR #66 (Protect corrupted local saves from silent overwrite) se fusionó en main.
- La última revisión de la PR pasó Engine tests y Tests and facilities simulation; tras la fusión también pasaron ambos workflows en el SHA 86d83aeda2642203e380c7a9216603c2d21b9ce1.
- El workflow Deploy playable preview terminó correctamente para ese mismo commit.
- Se conserva version: 2 y no se modifica la compatibilidad de las partidas existentes.

## Pruebas de interacción del Gamecast — en curso — 2026-12-13
- Rama test/gamecast-substitution-interactions, basada en el main posterior a PR #66.
- Se añaden pruebas de ejecución del flujo real applyLiveGameChange extraído de js/ui.js, con dependencias simuladas: relevo, bateador emergente y defensor deben guardar, cerrar el diálogo, renderizar y programar la reanudación sin bloquear el hilo.
- También se prueba el camino de error y el caso de partido ya finalizado para impedir reanudaciones incorrectas.
- Estas pruebas complementan las pruebas existentes del motor; no sustituyen una prueba E2E en navegador. No se cambia engine.js, la estructura de guardado ni los datos de partidas.


## Prueba E2E de Gamecast en navegador — 2026-12-13
- Rama `test/gamecast-browser-e2e`, basada en main tras PR #67.
- Se añade un workflow Playwright/Chromium separado para ejecutar el juego real servido localmente, con perfil limpio y sin tocar partidas de usuarios.
- El flujo crea una carrera, inicia un partido, ejecuta un relevo y un cambio defensivo desde el diálogo real, comprueba que se repueblan las listas y que el autoplay responde; luego pulsa Reanudar/Pausar, Mi turno y Al final hasta mostrar el panel final.
- Captura errores JavaScript del navegador y falla si aparecen.
- La automatización de navegador se mantiene separada de las pruebas de motor; no requiere cambios en engine.js ni en partidas guardadas de usuarios.


## Estabilización del panel de sustituciones y cobertura E2E del bateador emergente — 2026-12-13
- PR #69, **test: cover pinch hitter flow in Gamecast browser regression**, fusionada en `main` mediante squash: `8f018222c25ae747972d60bb6ff8c11200cc8530`.
- Diagnóstico: al abrir el panel durante autoplay, la elegibilidad de sustituciones podía quedar desactualizada porque el avance automático no ejecuta el render general en cada tick.
- Corrección en `js/ui.js`: al abrir el panel se detiene temporalmente el autoplay, se ejecuta `render()` para refrescar elegibilidad y luego se abre el diálogo.
- La prueba Playwright/Chromium ahora cubre también el flujo real de bateador emergente, además de relevo y cambio defensivo, y verifica controles de Gamecast y ausencia de errores JavaScript.
- CI del HEAD de la PR: Gamecast browser regression, Engine tests y Tests and facilities simulation pasaron. Tras integrar, los cuatro workflows de `main` también pasaron: Engine tests, Tests and facilities simulation, Gamecast browser regression y Deploy playable preview.
- Despliegue de GitHub Pages completado correctamente. No se modificó `engine.js`, la versión ni el formato de `localStorage`.
- Próxima prioridad: prueba manual del usuario y auditoría de estabilidad del flujo completo de cambios (relevo, defensor y bateador emergente), pausa/reanudación, Mi turno y Al final. No iniciar funciones nuevas hasta confirmar que los controles siguen respondiendo tras varias sustituciones.


## Integridad estadística del motor — Fase 1 iniciada — 2026-12-13
- Rama `fix/phase-1-statistical-integrity`, basada en el HEAD de `main` `e884cada`.
- Correcciones incluidas en PR: defensor elegido con una muestra aleatoria independiente del resultado ofensivo; fly de sacrificio y toque de sacrificio ya no cuentan como turnos oficiales al bate y se registran como SF/SH tanto en estadísticas de temporada como en Gamecast; el campeón de bateo usa exactamente el criterio común de elegibilidad de la tabla de líderes.
- Se amplían pruebas de regresión para PA/AB/SF/SH en fly y toque de sacrificio. Pendiente CI y revisión.
- Las correcciones de asistencias/outs defensivos, novato del año, MVP del Juego de Estrellas, traspasos y contabilidad anual permanecen en la cola de esta fase y no se consideran resueltas.


### Ajuste de pruebas — selección defensiva independiente
- CI inicial de PR #70 detectó siete regresiones en pruebas deterministas del Gamecast. El motivo fue consumir un número aleatorio adicional también en el modo paso a paso, donde el resultado ya está preseleccionado y `x` no está condicionado por el resultado.
- Ajuste: el Gamecast paso a paso conserva `x` para la selección del defensor; la simulación batch utiliza una muestra independiente. Así se elimina el sesgo real sin alterar la secuencia aleatoria ni los controles del Gamecast.
- Se repiten Engine tests, simulación de instalaciones y E2E antes de integrar.


### Compatibilidad de simulación sin módulo de estadísticas global
- La simulación de instalaciones carga el motor sin `PM_STATS`; CI encontró que el cálculo de premios no debía depender de una variable global externa.
- El premio de bateo ahora aplica directamente la misma regla compartida por contrato (3.1 PA por partido de equipo y al menos un AB), sin acoplar el motor al módulo UI/estadísticas.


## Novato del Año y MVP del Juego de Estrellas — Fase 1
- Rama `fix/phase-1-rookie-and-allstar-stats`, basada en `main` tras integrar PR #70.
- Se registra debut profesional: plantillas originales ya tienen trayectoria previa, prospectos ascendidos y regenerados reciben temporada de debut, y los prospectos de academia fichados reciben su temporada de debut al firmar. El premio de Novato del Año deja de confundir plantillas iniciales con novatos.
- El Juego de Estrellas acumula estadísticas de pitcheo de exhibición separadas de las estadísticas oficiales (K, outs, hits, boletos y carreras limpias). Se elimina el desempate aleatorio artificial tras 16 entradas; los partidos empatados continúan en entradas extras.
- Se amplían pruebas de premios y de estadísticas de pitcheo de exhibición. Pendiente CI.

- Ajuste adicional: las entradas extras del Juego de Estrellas usan corredor automático en segunda desde la décima entrada, que además se marca como no ganado. Esto evita prolongaciones artificiales sin anotaciones y sustituye el desempate aleatorio por una regla de béisbol reconocible.

- Para que las simulaciones con rachas de outs deterministas no queden atrapadas en entradas extras indefinidas, el Juego de Estrellas permite empate tras completar 12 entradas. Se conserva el corredor automático desde la décima y se registra `T` como empate, nunca un ganador aleatorio.


## Créditos defensivos PO/A — Fase 1
- Rama `fix/phase-1-defensive-credit`, basada en `main` tras PR #71.
- Los groundouts ahora acreditan el putout a primera base y la asistencia al fildeador que inició la jugada. En doble play se reasigna el primer putout al pivote que cubre segunda y se registran las dos asistencias del giro.
- Se amplían pruebas para groundout simple y doble play, evitando que los Guantes de Oro dependan de PO/A incompletos.

- La prueba general de clasificación de rodados ahora valida el crédito correcto: asistencia para el fildeador que lanza a primera y putout para primera base, con la excepción de doble play que añade el giro completo.


## Profundidad de temporada y academia — Fase 2 iniciada
- Rama `feat/phase-2-season-depth`, basada en `main` tras PR #72.
- La clasificación ahora desempata por porcentaje de enfrentamientos directos entre equipos igualados, luego diferencial, carreras anotadas/permitidas y un orden final estable. Se registran enfrentamientos directos en temporada regular y se reinician al iniciar campaña.
- Los prospectos de academia solo reemplazan a retirados de la misma posición; si no existe candidato exacto, se genera un reemplazo compatible. El scouting de pitchers calcula encaje por posición (SP/RP/CP), no por el total de lanzadores.
- Se limita la academia a 12 prospectos activos por club y edad máxima 25; los liberados quedan archivados para historial, sin acumular agentes libres indefinidamente.
- Pendiente CI.


## Integridad estadística en traspasos — Fase 3
- Rama `fix/phase-3-transfer-stats-finance`, basada en `main` tras PR #73.
- Las estadísticas de temporada ya no viajan con el jugador al nuevo club: cada club conserva las estadísticas que produjo, mientras que los líderes, premios, perfiles y el historial individual agregan las líneas de todos los equipos.
- Se guardan splits por club en el historial de temporada y se cuenta el número real de partidos que cada jugador estuvo en cada plantilla, para no falsear la elegibilidad de AVG/ERA tras traspasos.
- Incluye cobertura de traspaso manual, totales por club, total individual y archivo de splits. Pendiente CI.

- La elegibilidad de AVG/ERA usa `seasonTeamGames`, que aumenta por partido mientras el jugador pertenece a cada plantilla. Así, un traspaso a mitad de campaña no cuenta partidos de un club en el que el jugador aún no estaba.
- El contador de partidos de plantilla se actualiza tanto en jornadas simuladas como al cerrar cada partido del Gamecast; las exhibiciones y la postemporada quedan excluidas.
- En partidas antiguas sin el contador por equipo, la elegibilidad y el archivo usan como aproximación los juegos disputados por el club en el que el jugador dejó estadísticas; al avanzar, los nuevos juegos se registran con precisión.


## Reconciliación de fases — 2026-12-13
- Fase 1: PR #70 (integridad de PA/AB y fly/ground), PR #71 (créditos PO/A) y PR #72 (Novato del Año y MVP del Juego de Estrellas) integrados en `main`; verificar cada alcance en el historial de PR antes de ampliar esta fase.
- Fase 2: PR #73 integrado en `main`; clasificación/desempates, academia y scouting posicional incluidos.
- Fase 3: PR #74 integrado en `main` mediante merge commit `5c6ba711411e82a0be442fc0d1d263a30d02db8e`. Cuatro checks del HEAD pasaron: tests, browser/Gamecast y validaciones de simulación. Incluye estadísticas por club tras traspasos, agregados individuales, elegibilidad por juegos de plantilla, compatibilidad de partidas antiguas y regresión del Gamecast.
- PR #37 se cerró sin fusionar por estar divergente (10 commits por delante y 37 por detrás de `main`) y porque su alcance está cubierto en cambios posteriores. No rescatar ni fusionar su rama completa; cualquier diferencia futura debe portarse de forma aislada y con pruebas.
- Próxima prioridad: auditoría de finanzas/taquilla, integridad de estadísticas regulares y postemporada, persistencia/migración de guardados y flujos completos de Gamecast. No declarar terminado un área sin pruebas de motor y navegador pertinentes.


## Auditoría financiera — postemporada — 2026-12-13
- PR #77 integrado en `main` mediante squash: `3f813b4f87daad144bc5bc3c0b9ab77fb4521392`. Los cuatro checks del HEAD pasaron, incluida regresión browser/Gamecast.
- `js/engine.js` separa el ledger de playoffs (`currentPostseason`) del libro de temporada regular (`currentSeason`), conserva ingresos/gastos por partido y archiva el resumen al coronar al campeón en `postseasonHistory` y en el informe financiero regular correspondiente.
- La caja real se actualiza una sola vez; la prueba verifica asistencia, taquilla, archivo y consistencia `totalExpenses = totalRevenue - totalProfit`.
- Siguiente prioridad de auditoría: comprobar presentación UI del ledger activo/archivado, persistencia y migración de partidas antiguas, y conciliación financiera a través de una temporada completa. No ampliar sistemas nuevos antes de cerrar estas pruebas.


## Reconciliación de fases y auditoría final — 2026-12-13

### Estado de las fases técnicas
- **Fase 1 — integridad estadística básica:** PR #70, #71 y #72 integradas. Incluye PA/AB y sacrificios, créditos defensivos PO/A, premio de Novato del Año y estadísticas de exhibición del Juego de Estrellas.
- **Fase 2 — profundidad de temporada y academia:** PR #73 integrada. Incluye desempates, límites y reemplazos de academia y scouting posicional.
- **Fase 3 — traspasos e historial estadístico:** PR #74 integrada; PR #81–#85 completan elegibilidad, estadísticas por club, líderes, perfiles, récords y atribución de premios para jugadores traspasados. PR #85 integrada en main mediante squash, commit 820c41ce6c05f308dd4c7a2b8c71d27b72f818c0; sus checks finales de test, browser, build y deploy terminaron en success.
- **Fase 4 — auditoría integral y consolidación:** en curso. No declarar terminado el juego hasta cerrar los bloques de auditoría, pruebas E2E y validación móvil descritos abajo.

### Revisión de partidos disputados y elegibilidad
- PR #86 se cerró sin merge. Su propuesta de incrementar seasonTeamGames solo para jugadores presentes en session.appeared era incorrecta: ese contador representa los partidos del club durante los cuales el jugador perteneció a su plantilla y se usa como denominador de elegibilidad AVG/ERA. No equivale a apariciones personales.
- Se conserva la lógica de main. Las estadísticas personales de participación deben permanecer separadas del contador de partidos de plantilla.

### Inventario de trabajo pendiente de Fase 4
1. Completar reglas de apelación: fuerza frente a jugada de tiempo, retocado de bases, base omitida y escenarios de tercer out; validar tag-up.
2. Ampliar decisiones oficiales W/L/SV: PR #108 cubre cambios repetidos de ventaja y PR #109 mejora la elección del relevista ganador; quedan pendientes otros escenarios límite y validación integral de reglas.
3. Refinar carreras limpias/no limpias para reconstruir si la entrada habría terminado sin el error; la aproximación actual no es una reconstrucción completa.
4. Ejecutar pruebas reproducibles a gran escala para probabilidades de errores, hits, outs y dobles plays.
5. Auditar persistencia, importación, guardado/carga y migraciones de partidas antiguas, incluyendo estadísticas y ledger financiero.
6. Completar validación visual real en Android del Gamecast y de los flujos de sustituciones, pausa/reanudación y navegación; automatización de navegador no sustituye esta prueba manual.
7. Probar escenarios límite de desempates, clasificación y series de playoffs.
8. Completar la especificación pendiente de fechas del calendario 2027 y comprobar que cada juego usa su fecha/estadio persistidos.
9. Resolver la decisión de diseño de estadísticas combinadas de temporada regular + playoffs: actualmente los playoffs se archivan por separado; la propuesta de una sola línea combinada sigue sin implementarse y requiere pruebas de no duplicación y compatibilidad.
10. Validar el flujo interactivo/simulado del Juego de Estrellas y Festival de Cuadrangulares, persistencia/reanudación y aislamiento de estadísticas oficiales; el último registro de implementación aún requería CI.
11. [Resuelto en PR #106] Conciliar la presentación de finanzas de postemporada activa/archivada y mostrar el desglose del ledger; la conciliación de caja a lo largo de una temporada completa sigue pendiente.

### Criterio de cierre
- Agrupar estos puntos en PRs pequeñas por dominio; no convertirlos en una única rama grande.
- Verificar CI del HEAD exacto y despliegue después de cada integración.
- No fusionar propuestas que cambien el significado de seasonTeamGames ni reconstruir estadísticas antiguas que nunca se registraron.
- La auditoría se considera cerrada solo cuando los puntos aplicables tengan pruebas automatizadas y la experiencia móvil crítica haya sido comprobada en Android.


### Clasificación de carreras en apelaciones de tercer out — 2026-12-14
- Se añadió `evaluateAppealThirdOut` como regla pura: un tercer out por fuerza anula todas las carreras; un tercer out de tiempo conserva solo las carreras con secuencia anterior a la apelación.
- La función exige evidencia explícita de `forceOut` y secuencia de apelación, y rechaza eventos de anotación malformados. No infiere el tipo de jugada a partir de créditos de fildeo.
- Esta mejora no cambia aún el marcador de Gamecast: el simulador todavía no produce secuencias físicas completas de anotación y apelación. La integración queda pendiente hasta registrar esa evidencia real.
- Pruebas añadidas para tercer out por fuerza, tercer out de tiempo, evidencia incompleta, eventos inválidos y apelación que no es tercer out.


### Apelaciones del plato — 2026-12-14
- El recorrido de un corredor que anota incluye ahora el plato como base 4 en `expectedBases`; el registro de bases tocadas conserva también el valor 4.
- Los validadores de apelación aceptan bases 1–4 y siguen rechazando valores fuera del diamante, rutas contradictorias y bases ya tocadas.
- Se agregaron pruebas de apelación al plato, rechazo cuando el corredor sí lo tocó y acción defensiva válida sobre la cuarta base.
- Esto completa el modelo de datos para una apelación al plato; no crea por sí solo un evento físico de omisión en una jugada simulada ni cambia carreras.


### Verificación del recorrido al plato en Gamecast — 2026-12-14
- Se amplió la prueba de fly de sacrificio para verificar el evento real generado por el simulador: el recorrido del corredor desde tercera espera la base 4, registra el plato como tocado y no presenta bases omitidas.
- Esto verifica la salida real de `tracePath`, además de las pruebas unitarias que construyen escenarios de apelación manualmente.


### Construcción de evidencia de bases omitidas — 2026-12-14
- Se extrajo `buildRunnerPathEvent` para construir recorridos con bases esperadas, bases documentadas como tocadas y bases omitidas derivadas como diferencia.
- La función rechaza rutas inválidas y evita declarar una base omitida fuera del recorrido esperado.
- `tracePath` ahora utiliza el constructor común, por lo que el mismo formato se aplica a elevados, hits y avances.
- Límite deliberado: el simulador sigue suministrando las bases tocadas según su resolución abstracta; esta refactorización no introduce omisiones aleatorias ni una apelación automática. Para eso falta modelar la acción física y el orden de eventos.


### Secuencia de eventos de Gamecast — 2026-12-14
- Las jugadas ahora exponen `scoringEvents` con secuencia, y cada recorrido de corredor y acción defensiva comparte un contador de secuencia por jugada.
- Esto permite comparar el momento de cruce del plato con una eventual apelación posterior, y evita comparar contadores aislados de subsistemas.
- Se añadió una regresión de jonrón que comprueba eventos únicos, orden de anotación antes del cierre del recorrido y secuencia máxima coherente.
- Todavía no se genera la apelación en automático; el siguiente bloque podrá usar estos eventos ordenados sin inferir el orden a partir de estadísticas finales.


## Apelación automática por omisión de primera base — 2026-12-13

- Se añade un evento infrecuente y aislado: el bateador conecta sencillo con las bases vacías, no toca primera y la defensa puede apelar tocando la almohadilla con la pelota bajo control.
- La apelación solo se produce después de validar corredor, base omitida, defensor y orden de las acciones; el Gamecast recibe eventos de control, toque y apelación con secuencias únicas.
- Si prospera, el bateador queda out, se elimina el hit y la base alcanzada, se conserva el turno al bate (AB), se revierte el hit del lanzador y se acredita el out defensivo.
- La secuencia está restringida a un corredor y a primera base con las bases vacías para evitar anular carreras de otros corredores sin resolver todavía todas las consecuencias de apelaciones de tiempo/fuerza.
- Se incorpora un interruptor de prueba en la sesión para forzar el escenario de forma determinista; no se activa en partidas normales.
- Pendiente: mostrar una narración específica en la interfaz, ampliar apelaciones a segunda/tercera/home y resolver carreras cruzadas antes de introducir apelaciones de tercer out en jugadas con varios corredores.


## Narración visual de apelación por omisión de primera base — 2026-12-13

- El flash del Gamecast identifica la jugada como «OUT POR APELACIÓN · PRIMERA BASE» en lugar de mostrar un out genérico.
- El relato del partido explica que el bateador omitió la almohadilla, el defensor controló la pelota y tocó primera para apelar, y el árbitro declaró el out.
- La narración utiliza el nombre del defensor registrado en el evento; mantiene un texto alternativo si el jugador no está disponible.
- No cambia el motor, las estadísticas, la secuencia de eventos ni el guardado. La regresión del navegador existente valida que los controles del Gamecast sigan funcionando.

### Presentación y prueba E2E del ledger de postemporada — 2026-12-14
- La vista Finanzas distingue los juegos locales y visitantes del club y muestra el gasto total usando `totalExpenses`; los guardados históricos sin ese campo conservan el cálculo compatible a partir de nómina y operación.
- Se añade una prueba E2E con una partida controlada que verifica tanto el libro activo como el historial archivado, incluido el desglose de taquilla, nómina y operación.
- El cambio es de presentación y cobertura: no altera la caja, los cálculos del motor ni el formato de guardado.


### Salvamento automático con ventaja ampliada — 2026-12-14
- La selección automática de relevistas ahora utiliza la misma regla de situación de salvamento que los cambios manuales: con ventaja superior a tres carreras, evalúa si la carrera del empate está en base, al bate o en espera.
- El motor transmite el número real de corredores en base al seleccionar el lanzador, tanto en la simulación por entradas como en el Gamecast por lanzamiento.
- Se añaden regresiones para ventaja de cuatro carreras con dos corredores (candidato elegible) y con un corredor (sin candidato).
- El ajuste solo determina la elegibilidad inicial del candidato; la adjudicación final sigue comprobando que el relevista cierre el partido y cumpla las reglas restantes.


### Decisiones W/L con cambios repetidos de ventaja — 2026-12-14
- Se amplía la regresión de decisiones de pitcheo para recorrer varios cambios de ventaja y empates en una misma partida.
- La prueba verifica que el lanzador ganador se actualiza con el último cambio definitivo de ventaja, que el perdedor corresponde al lanzador responsable de la carrera que produjo ese cambio y que los candidatos a salvamento se invalidan al empatar.
- La prueba no sustituye la auditoría pendiente del criterio de relevista más efectivo cuando el abridor no alcanza cinco entradas.


### Criterio de relevista más efectivo para la decisión de victoria — 2026-12-14
- Cuando el abridor no alcanza 15 outs, el motor deja de adjudicar automáticamente la victoria al primer relevista utilizado y evalúa las actuaciones de los relevistas que registraron outs.
- La evaluación utiliza estadísticas del partido: outs, carreras limpias y sucias, hits, bases por bolas y carreras de corredores heredados que anotan durante la actuación del relevista.
- Se descuenta una aparición muy breve e ineficaz cuando existe otro relevista con una actuación de al menos tres outs. Los empates conservan el orden de aparición como desempate estable.
- El índice es una aproximación de simulación, no una reproducción literal del juicio del anotador oficial. Si un guardado antiguo o una llamada de compatibilidad no aporta líneas estadísticas del partido, se conserva el fallback anterior.
- La simulación por entradas y Gamecast mantienen líneas de pitcheo aisladas por lanzador y por partido. Se registran outs, hits, bases por bolas, ponches, carreras limpias/sucias y carreras heredadas permitidas; la decisión W utiliza el registro correspondiente al modo de partido.
- Se agregan pruebas para distinguir un relevista ineficaz de otro más efectivo y para penalizar carreras de corredores heredados.


### Persistencia de líneas de pitcheo al reanudar Gamecast — 2026-12-14
- Se añade una regresión que crea una carrera con corredor heredado, comprueba la atribución al lanzador responsable y la métrica de carreras heredadas permitidas al relevista activo, guarda la partida y la vuelve a cargar.
- La prueba verifica ambas representaciones persistidas: el agregado de pitcheo del partido en la sesión y las líneas de pitcheo por lanzador dentro de pitchingState.
- Es una prueba de compatibilidad del guardado actual; no afirma que todos los formatos históricos o todos los estados intermedios estén ya cubiertos.


### Alineación semanal del calendario multitemporada — 2026-12-14
- Hallazgo: mantener el 2 de febrero como inicio fijo desplazaba el día de la semana en temporadas posteriores (por ejemplo, el 2 de febrero de 2028 cae miércoles), contradiciendo el calendario martes-viernes.
- Corrección propuesta: cada temporada comienza el primer martes a partir del 2 de febrero; los cuatro juegos de cada serie permanecen de martes a viernes. La temporada 2027 no cambia; 2028 comienza el 8 de febrero y 2029 el 6 de febrero.
- Se amplían pruebas de fechas y días de semana para temporadas 2028 y 2029. Pendiente CI antes de integrar.


### Integración de escudos auténticos Pomares 2026 — 2026-12-14
- Se aprobó la vista previa de los 20 escudos recibidos en el ZIP del usuario.
- Se prepara un atlas local WebP de 4 × 5 celdas para conservar los 20 escudos dentro del repositorio con un único recurso liviano; cada celda corresponde al índice explícito del equipo en `js/data.js`.
- La interfaz muestra el escudo junto al equipo en las tablas de clasificación y en la ficha emergente de plantilla.
- No se modifica el motor de simulación, las valoraciones, los identificadores, la distribución de grupos ni el estado guardado; los equipos de partidas existentes resuelven su escudo mediante el catálogo base.
- Pendiente: CI del PR y comprobación visual en GitHub Pages antes de fusionar.


## Fase 1 — Integridad de guardados y calendario — 2026-12-14
- Rama `audit/phase-1-save-integrity`, basada en `main` al iniciar esta intervención.
- Hallazgo corregido: la migración de partidas sin fecha calculaba desde el 2 de febrero, aunque el calendario vigente inicia el primer martes a partir de esa fecha. La recuperación ahora reutiliza la misma función de inicio de temporada que la generación del calendario.
- Se amplía la regresión de migración a 2028 para comprobar el primer martes, el descanso de mitad de temporada y que todas las jornadas queden de martes a viernes.
- La importación ahora rechaza jornadas con equipos repetidos/ausentes, enfrentamientos duplicados, objetos de partido mal formados, fechas/horarios con formato inválido y números de jornada fuera de rango.
- Se preserva compatibilidad: fechas, horarios y número de jornada ausentes en archivos históricos no se rechazan solo por no existir.
- Pendiente: ejecutar CI completa y añadir pruebas de navegador para importaciones válidas e inválidas; revisar además límites de tamaño/recuperación de almacenamiento y migraciones de versiones anteriores.


## Fase 1 — Integridad de partidas — completada — 2026-12-14
- PR #123 integrada en `main` mediante squash: `2b7da8b0a73910680710b5837603c3b2ea87b407`.
- CI del commit final: motor 346/346, Gamecast navegador 3/3 y simulación de instalaciones/economía aprobadas.
- Se corrigió la reconstrucción de fechas de guardados antiguos y se reforzó la validación de importaciones. La fase queda integrada; la cobertura de navegador de importación y límites de almacenamiento se conserva como mejora secundaria para una ronda posterior.

## Fase 2 — Auditoría del motor de béisbol — en curso — 2026-12-14
- Hallazgo confirmado: los recorridos de jonrón y triple registraban las carreras en orden de primera a tercera, contrario al orden real de anotación (tercera, segunda, primera; en HR, después el bateador). Esto alteraba la secuencia de anotación y podía afectar decisiones de pitcheo en jugadas con corredores heredados.
- Corrección en curso: recorrer los corredores desde tercera hacia primera en HR y triple, conservando el orden de eventos y atribuciones.
- Se añaden pruebas deterministas para validar orden de carreras y recorridos en jonrón con bases llenas y triple con bases llenas.
- Hallazgo pendiente: las apelaciones están implementadas solo para una omisión simulada y muy rara del bateador-corredor en primera con bases vacías; la evaluación de apelaciones de tiempo está probada como función pura, pero no está integrada en una acción real de Gamecast. Requiere diseño y pruebas de flujo antes de implementarse.
- Pendiente de revisar: secuencia de carreras en walk-off, atribución de decisiones W/L/SV, líneas de pitcheo y calibración de probabilidades con muestras reproducibles.


## Fase 2 — Motor de béisbol — completada — 2026-12-14
- PR #124 integrada en `main`: `c3cccccf514d09fdd0ccae8470f4a7fc5a1eaacc`.
- Correcciones: orden cronológico de anotación en jonrones/triples y finalización del walk-off al cruzar la carrera decisiva, con excepción de jonrón para acreditar todas las carreras.
- CI final: 350/350 pruebas de motor, 3/3 pruebas de Gamecast y simulación de instalaciones/economía aprobada.

## Fase 3 — Campeonato, calendario y estadísticas — en curso — 2026-12-14
- Revisión inicial: el calendario usa rotación round-robin de 20 equipos, 76 fechas y 4 juegos por pareja. Se añade una prueba de invariantes que verifica 190 parejas, cuatro partidos por pareja y 38 localías/38 visitas por club.
- La clasificación ya aplica récord, enfrentamientos directos, diferencial de carreras y criterios deterministas; existen pruebas para empate triple y desempate por diferencial.
- El cuadro actual usa Wild Card al mejor de 3, semifinales al mejor de 5 y Gran Final al mejor de 7. La localía de la Gran Final asigna por defecto al campeón del grupo A como high seed; no hay una regla de diseño documentada que aclare si esto es intencional o si debe decidirse por mejor récord regular. No cambiar sin confirmar la regla deportiva.
- Pendiente: comprobar consistencia entre resultados de temporada, clasificación, calendario y estadísticas acumuladas; revisar integridad del cuadro de playoffs en importaciones y archivado de estadísticas/records al iniciar temporada.


## Fase 3 — Campeonato y calendario — completada — 2026-12-14
- PR #125 integrada en `main`: `db3a12bdeb3b5c9d1d9b1d9f283b82f72c3c063f`.
- Calendario validado automáticamente: 20 equipos, 76 jornadas, 10 partidos por jornada, 190 parejas, cuatro juegos por pareja y reparto 2/2 de localía/visita; 38 juegos de local y 38 de visita por club.
- CI: Engine tests, instalaciones/economía y Gamecast browser regression aprobados.

## Fase 4 — Gestión deportiva y economía — en curso — 2026-12-15
- PR #126 integrada en `main`: alternativa de relevista (RP) cuando el cerrador (CP) está lesionado o ya fue utilizado; conserva la prioridad del cerrador disponible, los cambios manuales y la protección contra reingresos.
- CI de PR #126: Engine tests, Gamecast browser regression y Tests and facilities simulation aprobados.
- Hallazgo económico: al fichar desde otro club, el presupuesto comprador se debitaba pero el vendedor no recibía el importe ni se registraban los movimientos financieros.
- PR #127 integrada en `main` (commit `1485a83bb4c67745aa3118efe81b8b70db603de1`): acredita al vendedor, actualiza ingresos acumulados y registra compra/venta en historiales limitados a 30 movimientos; mantiene el flujo de agentes libres.
- CI de PR #127: Engine tests, Gamecast browser regression y Tests and facilities simulation aprobados.
- PR #129 integrada en `main`: el scouting en playoffs registra el gasto y el beneficio en el libro financiero de postemporada; la interfaz incluye scouting en el desglose del balance. CI: Engine tests, Gamecast browser regression y Tests and facilities simulation aprobados.
- PR #130 integrada en `main` (commit `bc2e077c84fe9d442129bb4697a10e808a48bc69`): normaliza `contractHistory` también en partidas antiguas y registra renovaciones manuales y automáticas del equipo del usuario, incluyendo salario/duración anteriores y nuevos. Historial limitado a 50 entradas. CI completo aprobado.
- Revisiones de contratos: existen límites de salario y duración, renovaciones de IA según edad/rendimiento/potencial y pruebas de persistencia durante tres temporadas. No se cambió el modelo de nómina.
- La Fase 4 sigue abierta: falta completar la auditoría de ingresos y gastos de temporada regular/postemporada, equilibrio financiero de los otros 19 clubes, y revisar instalaciones, presupuestos y scouting con simulaciones longitudinales.


### Reproducibilidad de la simulación financiera — 2026-12-15
- PR #133 integrada en `main` (`da9b1cf0f0f34545361444a0eba3723d602da47c`): simulación de diez temporadas completas de liga regular para los 20 clubes; CI completo aprobado.
- Primera corrida: al cierre de 2036, ocho clubes terminaron con caja negativa y seis fueron rentables en esa temporada. Madriz cerró en −C$12.070.120; Boaco en C$31.660.870 y Dantos en C$33.199.667. Es una señal de desequilibrio a investigar, no una justificación para modificar premios o gastos todavía.
- Revisión posterior detectó que el generador de semilla cubría los partidos, pero no la creación inicial de la partida ni `newSeason()`, que también usa aleatoriedad. Se prepara una corrección para fijar ambas etapas antes de tomar decisiones económicas basadas en cifras longitudinales.
- La simulación excluye playoffs y los saldos de salida se interpretan al final de la temporada regular, antes del siguiente premio de temporada.


### Resultados reproducibles de la auditoría financiera — 2026-12-15
- PR #134 integrada: la simulación controla la aleatoriedad de la creación inicial del estado y de cada transición newSeason(), además de los partidos. Los resultados longitudinales se consideran reproducibles con la semilla del script.
- PR #135 integrada: el informe de diez temporadas ahora desglosa por club taquilla, merchandising, patrocinios, nómina, mantenimiento, beneficio operativo y caja final. No modifica el motor ni las reglas económicas.
- CI del commit de PR #135: 346/346 pruebas de motor aprobadas; Gamecast browser regression aprobada; Tests and facilities simulation aprobada, incluida la ejecución de diez temporadas.
- Simulación 2027–2036, temporada regular solamente y sin playoffs: en 2036, 10 clubes tenían caja negativa y 7 fueron rentables durante esa temporada. El promedio de beneficio operativo de los 20 clubes en 2036 fue −C$632.088.
- Saldos finales 2036: Estelí −C$16.097.353; Chontales −C$8.486.506; Nueva Segovia −C$9.310.215; Madriz −C$9.110.882; Río San Juan −C$10.224.549. Dantos cerró en C$35.243.097 y Boaco en C$30.999.704.
- El desglose acumulado muestra una diferencia importante en ingresos de taquilla: Dantos C$104.076.000 frente a Estelí C$60.974.400. Los gastos de mantenimiento acumulados también son elevados en todos los clubes (por ejemplo, Granada C$88.540.000; Dantos C$80.256.000; Boaco C$23.560.000).
- Precaución: el beneficio operativo suma los registros históricos del libro regular y no equivale necesariamente al cambio total de caja; la caja también puede reflejar premios, transferencias, inversiones y otras operaciones. No atribuir el déficit exclusivamente a mantenimiento o nómina sin auditar esos flujos.
- Próximo trabajo: ampliar la instrumentación para separar premios, transferencias, inversiones de estadio/instalaciones, scouting y cualquier otro movimiento de caja; comprobar la consistencia entre caja inicial, movimientos y caja final por club. Solo después proponer ajustes de balance.


### Conciliación de caja en pretemporada — 2026-12-15
- PR #137 integrada en `main` mediante squash: `aa6c06ab4e73a53fb65500b959f3d94da3ded222`.
- Se amplió `scripts/league-finance-simulation.cjs` para conciliar, por club y temporada, la variación de caja regular con el beneficio operativo archivado y para desglosar los movimientos de pretemporada en premios, transferencias de compra/venta y otros gastos.
- La simulación comprueba diferencias no explicadas y falla si una conciliación no cuadra. El script mantiene semillas reproducibles.
- CI del HEAD revisado antes de fusionar: Engine tests (push y pull_request), Gamecast browser regression y Tests and facilities simulation, incluida la simulación financiera de diez temporadas: todo aprobado.
- La PR solo modifica el script de auditoría; no cambia el motor económico, las reglas, los datos ni el formato de guardado.
- Próximo paso de Fase 4: auditar por separado los movimientos de caja de los 20 clubes y localizar el origen de los déficits antes de proponer cualquier cambio de balance. No ajustar premios, nómina, taquilla, mantenimiento ni transferencias sin evidencia.


### Corrección del mantenimiento del estadio en partidos de visitante — 2026-12-15
- Decisión de diseño confirmada por el usuario: el club solo paga mantenimiento físico del estadio cuando juega como local.
- En partidos de visitante se elimina el coste base del estadio y el suplemento por nivel de estadio. Se conservan, por ahora, los costes de academia y entrenamiento en los 76 partidos de temporada regular.
- No se modifican los niveles iniciales de instalaciones de los clubes controlados por IA ni las ventajas deportivas asociadas.
- El cambio no modifica el formato de guardado: el campo histórico `upkeep` sigue representando el total de gastos de mantenimiento e instalaciones del partido.
- PR #140 fusionada: el contrafactual de diez temporadas estima un ahorro acumulado de C$164.502.000 y reduce el resultado operativo agregado desde -C$48.286.706 a +C$116.215.294. Siete clubes siguen con resultado operativo acumulado negativo; se requiere continuar el diagnóstico de ingresos y costes estructurales.
- Se añade una prueba que verifica el coste local completo y que en visita solo se cobra academia/entrenamiento.

### Simulación comparativa del Centro de Marketing y Comercialización — 2026-12-15
- Se añade una simulación diagnóstica independiente de diez temporadas para comparar A (sin instalación), B (niveles 5–7 IA / nivel 1 usuario, mantenimiento fijo de C$100,000 por club-temporada) y C (mismos niveles, sin mantenimiento).
- El modelo aplica los efectos propuestos por nivel: +2% de patrocinios, +1% de demanda de asistencia y +2% de merchandising; la asistencia adicional se aplica antes del límite de capacidad del estadio.
- Los tres escenarios parten de la misma semilla y ejecutan temporadas completas con la lógica actual del juego. Se comparan ingresos por categoría, gastos, beneficio operativo, caja final y clubes deficitarios.
- La instalación es solo una variable de simulación: no se añade al motor de producción ni al guardado, y no se aplican costes de construcción. Los resultados sirven para decidir el balance antes de implementar.
- Se actualiza el control del simulador financiero existente para reconocer el mantenimiento físico del estadio solo en 38 localías y el mantenimiento de academia/entrenamiento en los 76 partidos, conforme a PR #141.


### Diagnóstico por club de la instalación comercial — 2026-12-15
- Se amplía la simulación A/B/C para desglosar por club taquilla, merchandising, patrocinios, nómina, mantenimiento, beneficio operativo y caja final.
- Se incluyen fuerza, popularidad inicial/final, precio de entrada, nivel/capacidad del estadio y niveles de academia/entrenamiento para relacionar resultados con las características deportivas y comerciales de cada club.
- El objetivo inmediato es explicar por qué Estelí sigue con caja negativa en B y C, y comprobar si hay otros clubes con beneficio acumulado negativo, antes de fijar porcentajes definitivos o implementar la instalación.
- Cambio exclusivamente diagnóstico: no altera reglas del motor, partidas guardadas ni economía de producción.

- Ampliación deportiva del diagnóstico: promedios OVR de alineación, rotación, bullpen y banca; jugadores de 80+ en titulares/rotación; balance W-L y diferencial de carreras; lesiones y abridores disponibles; promedio de bateo, HR, ERA y WHIP. Estos indicadores permiten separar una plantilla inferior de problemas de pitcheo, ofensiva, lesiones o variación de resultados.


### Sensibilidad del mantenimiento de academia y entrenamiento — 2026-12-15
- Tras la simulación comercial de diez temporadas, el escenario C deja solo a Estelí con caja y beneficio operativo acumulado negativos; su mantenimiento acumulado es C$72.466.000 y su resultado operativo acumulado es -C$6.164.340.
- Se abre una prueba de sensibilidad diagnóstica, sin tocar el motor de producción: compara el escenario C con reducciones del 5%, 10% y 15% exclusivamente en el coste de academia/entrenamiento.
- El mantenimiento físico del estadio permanece intacto y se sigue cobrando solo en localía. No se cambian niveles de instalaciones de la IA, nóminas, premios, ingresos, precios ni guardados.
- La finalidad es hallar el menor ajuste que estabilice caja y beneficio de todos los clubes durante diez temporadas, evitando una sobrecorrección que genere excedentes excesivos.
- Escenarios D/E/F son contrafactuales instrumentados en el script de simulación; no representan cambios aprobados para el juego real.


### Ajuste económico del mantenimiento de academia y entrenamiento — 2026-12-15
- La sensibilidad A/B/C/D/E/F de diez temporadas identificó el escenario E como el menor ajuste que deja a los 20 clubes con caja positiva y beneficio operativo acumulado positivo: reducción del 10% del coste de academia y entrenamiento.
- Se prepara el cambio de producción para multiplicar exclusivamente el coste conjunto de academia/entrenamiento por 0.90. El mantenimiento físico del estadio no cambia y sigue cobrándose solo en localía.
- No se modifican los niveles iniciales de instalaciones de IA ni del jugador, salarios, ingresos, patrocinios, precios, premios ni inversiones.
- El campo histórico `upkeep` mantiene su significado y estructura; no se cambia el formato de las partidas guardadas.
- La implementación queda sujeta a pruebas automáticas y simulación financiera antes de fusionarse.

- La primera ejecución de CI detectó que `scripts/league-finance-simulation.cjs` todavía esperaba el coste anterior de academia/entrenamiento. Se actualizó su modelo de conciliación al nuevo factor 0.90; el fallo era del diagnóstico desactualizado, no de las 346 pruebas automáticas ni de la regresión de Gamecast, que pasaron.


### Corrección de ubicación del aviso de jugadas en Gamecast — 2026-12-14
- Hallazgo: `#gc-play-flash` estaba fuera de `.gc-diamond` y su posicionamiento absoluto tomaba como referencia todo `.gc-field-panel`; por eso el mensaje podía aparecer sobre el espacio de los controles y no dentro del terreno.
- Corrección: el aviso pasa a ser hijo directo de `.gc-diamond`, que ya es el contenedor posicionado del campo SVG. Se centra sobre el diamante con límites de ancho y tipografía adaptables a móvil.
- El destello de jonrón y la generación del texto siguen usando el mismo ID y la misma lógica JavaScript. No se toca la simulación, los corredores, el marcador, los controles ni el formato de guardado.
- Validar CI de Gamecast y revisión visual en móvil antes de integrar.


## Separación de CI rápida y simulaciones económicas — 2026-12-15
- Hallazgo: el workflow `.github/workflows/tests.yml` ejecutaba tres simulaciones de diez temporadas en cada PR, incluso si el cambio solo afectaba CSS, Gamecast o documentación. Esto retrasaba cambios sin aportar cobertura relevante.
- Se conserva en el flujo habitual la suite automatizada del motor y el informe de valoraciones; las regresiones de navegador de Gamecast siguen en su workflow específico.
- Las simulaciones de instalaciones, finanzas y escenarios comerciales pasan a `.github/workflows/economy-simulations.yml`, activado en PR/push solo cuando cambian `js/engine.js`, `js/data.js` o alguno de los tres scripts de simulación. También queda disponible ejecución manual (`workflow_dispatch`).
- El workflow económico tiene un límite de 30 minutos para evitar ejecuciones atascadas indefinidamente.
- Los cambios visuales, de Gamecast, documentación y otras áreas que no afectan al modelo económico ya no esperan las simulaciones longitudinales. Los cambios de motor/datos económicos sí conservan esa validación.
- El workflow general de pruebas del motor deja de ejecutarse en cada push de ramas de trabajo; se ejecuta en PR y al actualizar `main`, evitando duplicar el mismo conjunto de pruebas por cada commit de una rama.
- Esta separación modifica únicamente CI y documentación; no cambia el juego, la economía ni los guardados.
- Validación completada en PR #148: los tres checks rápidos pasaron y una PR limitada a CI/documentación no activó las simulaciones económicas. PR #148 integrada en `main` (`ac11de08c377d509bf208c43cfe3aad8e6c01e1f`).


### Comparación del límite de ampliación automática de estadios — 2026-12-15
- Se ejecutó correctamente `scripts/stadium-expansion-simulation.cjs`: tres escenarios de diez temporadas, misma semilla y 20 clubes; el script modifica el comportamiento solo en memoria.
- A (máximo 1,000 plazas por decisión): 27 ampliaciones, 27,000 plazas añadidas, inversión acumulada C$56,025,000 y un club con caja negativa.
- B (máximo 3,000 plazas por decisión): 21 ampliaciones, 43,000 plazas añadidas, inversión C$101,250,000 y un club con caja negativa.
- C (máximo 5,000 plazas por decisión): 20 ampliaciones, 47,000 plazas añadidas, inversión C$131,625,000 y un club con caja negativa.
- Ingresos acumulados de taquilla: A C$1,537,460,520; B y C C$1,537,668,120. Beneficio operativo acumulado: A C$215,475,825; B C$196,035,452; C C$192,402,027.
- Estelí es el único club que termina con caja negativa en los tres escenarios. La ampliación por sí sola no resuelve su déficit.
- Lectura: subir el límite a 3,000 o 5,000 aumenta mucho la inversión, pero apenas cambia la taquilla; 5,000 añade solo 4,000 plazas más que 3,000 a cambio de C$30,375,000 adicionales. No se debe elevar el límite de forma aislada ni fusionar un cambio de producción con esta evidencia.
- Próximo paso: instrumentar la ocupación real por estadio (asistencia/capacidad, partidos cercanos al lleno y demanda no atendida) y probar una política de inversión condicionada a demanda, caja y recuperación estimada. Mantener por ahora el límite de producción actual de 1,000 plazas por temporada hasta tener ese contrafactual.


### Diagnóstico de demanda de estadios — PR #150 integrada — 2026-12-15
- PR #150 integrada en `main` tras pasar las cuatro verificaciones del commit: pruebas del motor, informe de ratings, regresión de Gamecast y simulaciones económicas.
- La simulación de 2027–2036 cubrió 7,600 partidos y 19 estadios. La ocupación media anual descendió de 24.91% a 20.01%; no hubo partidos con ocupación ≥90%, llenos ni demanda proyectada por encima del aforo.
- La ampliación hipotética de 1,000 plazas generó C$0 de ingresos adicionales estimados. No hay evidencia para aumentar el límite de ampliación automática.
- La demanda de público es una proyección de la fórmula actual del motor, no asistencia observada ni ventas perdidas reales.
- Siguiente diagnóstico: desglosar por temporada y club la demanda base, victorias, popularidad y factores de precio/popularidad para explicar la baja ocupación y su descenso. No cambiar todavía la fórmula de asistencia ni la economía de producción.


### Estadísticas combinadas de jugadores — actualización 2026-12-15
- Se reconstruye el cambio de PR #113 sobre `main` actualizado; la rama original estaba divergida y 60 commits detrás, por lo que no se reutiliza ni se fusiona a ciegas.
- `playerSeasonStats` sigue siendo exclusivamente de temporada regular para premios, récords y clasificación. `playerCombinedSeasonStats` suma regular + playoffs para perfiles y acumulados de carrera.
- El historial por temporada guarda `stats` combinadas y conserva `regularStats` / `postseasonStats` como desglose verificable. El acumulado de carrera incorpora la postemporada una sola vez al archivar.
- El perfil deja de mostrar una segunda tabla de playoffs que podía inducir a interpretar dos líneas separadas; la línea principal y el historial presentan totales combinados.
- Pruebas de suma exacta, desglose, archivo y no doble conteo; pendiente CI de la rama reconstruida.


## Formato de playoffs de ocho equipos — decisión aprobada 2026-12-15

- Clasifican los cuatro primeros de cada grupo (A y B): ocho equipos en total.
- Cuartos de final dentro de cada grupo, al mejor de cinco: A1 vs A4, A2 vs A3, B1 vs B4 y B2 vs B3.
- Semifinales dentro de cada grupo, al mejor de cinco: los ganadores de los dos cruces de ese grupo se enfrentan.
- Gran Final al mejor de siete: campeón del Grupo A contra campeón del Grupo B, garantizando representación de ambos grupos.
- La llave superior de cada grupo conserva el lado de bracket para que A1/A4 enfrente al ganador A2/A3 (y equivalente en B); la serie final coloca al campeón A como highSeed y al campeón B como lowSeed.
- Las partidas con una postemporada antigua en fase "Wild Card" conservan la transición anterior para permitir completar una carrera ya iniciada. Las nuevas postemporadas usan `format: "eight-team-cross-group"`.
- Tests cubren clasificación y cruces correctos, pertenencia de los equipos a su grupo, 4/2/1 series, longitudes 5/5/7 y final A contra B.


## Temporada regular de 152 partidos — implementación en revisión — 2026-12-15

- Decisión aprobada por el usuario: 20 clubes, 19 rivales, ocho partidos contra cada rival (cuatro en casa y cuatro de visita), 152 jornadas por club.
- El calendario conserva la primera vuelta de 19 series y añade una segunda vuelta en orden inverso. Cada serie contiene cuatro partidos; cada club disputa 76 localías y 76 visitas.
- La pausa central ocurre después de la jornada 76. El Festival de Cuadrangulares y el Juego de Estrellas conservan sus flujos de juego/simulación; los playoffs comienzan únicamente al completar la jornada 152.
- Nómina y patrocinios se distribuyen sobre 152 partidos sin duplicar el presupuesto anual. El archivo financiero cierra tras el juego 152.
- Compatibilidad: los guardados antiguos de 76 jornadas se amplían a 152 conservando resultados, progreso, fechas históricas, plantillas y estado del evento. Si el evento antiguo de la jornada 40 ya terminó, se archiva en `midseasonBreakHistory` cuando se crea la nueva pausa de la jornada 76; si sigue activo, debe completarse antes de continuar.
- La importación JSON acepta ambos tamaños de calendario y migra los antiguos antes de guardarlos.
- Pendiente: completar la actualización de todas las pruebas de temporada, ejecutar CI (motor, Gamecast y simulaciones económicas), corregir regresiones y revisar la interfaz de calendario/progreso para que indique 152 jornadas. No fusionar hasta que los checks estén verdes.

- Auditorías económicas longitudinales: los scripts de finanzas, instalaciones comerciales y ampliación de estadios también se adaptan a 152 partidos, 76 localías y 76 visitas; el mantenimiento de estadio se modela en 76 partidos locales y academia/entrenamiento en 152 juegos.
- CI: Engine tests se habilita en pull requests y el workflow económico se activa cuando la PR toca motor, configuración, datos o scripts de simulación. Ambos siguen pendientes de ejecución/verificación en esta rama.

### Validación de la temporada de 152 partidos — 2026-12-15

- Suite completa `node --test tests/engine.test.cjs`: 367/367 aprobadas, 0 fallidas en la repetición completa. Una primera ejecución tuvo un fallo aleatorio aislado en una prueba de carreras limpias; la prueba pasó al ejecutarse sola y la suite completa pasó en la repetición.
- `scripts/league-finance-simulation.cjs`: diez temporadas de temporada regular, 20 clubes por temporada; 0 clubes con caja negativa y 20/20 clubes con beneficio operativo positivo en cada temporada. La conciliación de caja no reportó errores.
- `scripts/commercial-facility-simulation.cjs`: ejecución de validación excedió el límite del entorno aislado; resultado pendiente. La regresión E2E de Gamecast y los checks oficiales de GitHub Actions también siguen pendientes de confirmación; no fusionar todavía.

- Actualización de CI: el workflow oficial de Engine tests and ratings report terminó correctamente; la suite automatizada y el informe de ratings pasaron. La regresión E2E de Gamecast también terminó correctamente. El workflow adicional de Engine tests/focused tests y el workflow económico siguen ejecutándose en el commit de validación previo a los últimos cambios de etiquetas de temporada de los scripts (sin cambios en el motor desde esa validación).

- Repetición de la suite completa sobre la rama más reciente, incluyendo la migración de temporadas antiguas con playoffs ya concluidos: **368/368 pruebas aprobadas, 0 fallidas**. Se estabilizó además una prueba preexistente de carreras limpias fijando la aleatoriedad del jonrón de prueba.


### Mejora de IA de la CPU — 2026-12-17
- Se reconstruye el lineup de cada club CPU al crear cada sesión de partido, con selección por posición, utilidad penalizada, prioridad defensiva en CF y orden al bate por velocidad/contacto/poder. La selección considera ventaja de mano contra el abridor rival y evita cambiar alineaciones del club humano.
- El bullpen pondera calidad, fatiga acumulada, lanzamientos recientes de la sesión, leverage y habilidades de bullpen del manager. Los cerradores se reservan para ventajas cortas; los relevistas con resistencia reciben preferencia en relevos largos.
- Los perfiles de robo y toque ajustan urgencia en entradas finales según marcador, y el manager ofensivo modula agresividad. El bateador emergente considera el coste defensivo de retirar receptores, SS y CF en partidos tempranos; el boleto intencional compara amenaza ofensiva contra el bateador en turno y el siguiente.
- El mercado y las renovaciones distinguen contendientes, clubes medios y reconstrucciones; la reconstrucción prioriza prospectos y desarrollo, mientras los contendientes protegen piezas clave. La inversión automática de estadio se reserva para contendientes y la academia/entrenamiento se asigna por ventana deportiva.
- No se añade selector ni niveles de dificultad, no se cambia el motor de resultados de swings y no se modifica el esquema de guardado.
- Prueba manual: simular varias jornadas contra distintos rivales y comprobar alineaciones/abridores; revisar relevos en ventajas cortas y marcadores adversos; completar una transición de temporada y revisar renovaciones, mercado e instalaciones.


### Validación de IA de CPU — seguimiento
- La primera suite completa sobre la rama de IA ejecutó 486 pruebas: 480 aprobadas y 6 fallidas. Una correspondía a la nueva prueba de platoon que comparaba objetos de distinto contexto JavaScript; se ajustó la comparación sin cambiar el comportamiento del juego.
- Cinco fallos restantes eran pruebas obsoletas de dorsales retirados y campos del museo que ya no forman parte de la funcionalidad vigente. Se actualizaron las pruebas para conservar la cobertura de numeración única y del museo sin reintroducir dorsales retirados.
- La prueba E2E de Gamecast también fallaba en main por intentar pulsar «Nueva partida» cuando el control quedaba fuera del viewport en el layout compacto. Se estabilizó el clic de la prueba sin modificar la interfaz ni el motor.
- La suite y los workflows deben volver a ejecutarse sobre el commit actualizado antes de considerar la PR lista para fusionar. No se declara CI verde hasta confirmar esos resultados.


### Balance salarial del cuerpo técnico — 2026-12-17
- Hallazgo: la fórmula anterior generaba salarios anuales de aproximadamente C$180,000 a más de C$1,000,000 por empleado, con un coste nominal desproporcionado para un cuerpo técnico de nueve personas.
- Se establece una escala por cargo, reputación y habilidad principal: mánager de campo/director deportivo reciben una base superior; entrenadores U23 y técnicos auxiliares una base menor. Se reduce el peso de reputación y habilidad y el salario anual queda limitado a C$250,000 por empleado, con un rango habitual aproximado de C$90,000–C$230,000.
- Los guardados existentes normalizan los salarios al inicializar el cuerpo técnico, sin reemplazar empleados, habilidades, contratos, delegaciones ni historial.
- Se añade prueba de rango salarial y migración de un salario antiguo de C$1,000,000.
- El salario anual del staff se muestra en su ficha; la nómina financiera existente sigue contabilizando jugadores. Este cambio no introduce un nuevo cargo de staff en la economía del club.


## Auditoría IA CPU — compensación bilateral en intercambios (diciembre 2026)
- La IA calcula el efectivo de un intercambio como la diferencia positiva entre la compensación mínima que exige el vendedor y el valor de mercado del jugador que recibe a cambio.
- El jugador entregado por el comprador reduce el pago en efectivo y evita compensaciones duplicadas.
- La comprobación de presupuesto usa el efectivo neto y el historial de ambos clubes conserva el importe real transferido.
- Se añadió cobertura para jugador entregado de menor valor, valor suficiente y compensación mínima cero. No cambia el mercado de agentes libres ni el formato de las partidas guardadas.


## IA CPU — compatibilidad defensiva de corredores emergentes (diciembre 2026)
- La CPU solo puede usar un corredor emergente que pueda ocupar legalmente la posición defensiva del jugador sustituido en la siguiente mitad de entrada.
- Para LF/CF/RF se aceptan jugadores OF; para las posiciones del cuadro y receptor se exige la posición correspondiente.
- Si no hay un suplente compatible, conserva al corredor original en vez de crear una asignación defensiva fuera de posición.
- Se agregan pruebas para elegir el suplente compatible más rápido y para no hacer el cambio cuando solo hay opciones incompatibles.


## IA CPU — selección situacional de corredores emergentes (diciembre 2026)
- La CPU pondera la base ocupada, outs y situación del marcador al elegir al corredor emergente.
- La mejora mínima de velocidad se mantiene; los suplentes deben encajar en la posición defensiva del corredor sustituido.
- Se conserva el límite de una sustitución por equipo y partido y el registro de cambios existente.
- Se añadió una prueba de regresión para una situación de dos outs con corredor en tercera.


## IA CPU — riesgo situacional al robar tercera (diciembre 2026)
- La CPU distingue entre intentar robar segunda y tercera: la tercera recibe un umbral de intento más exigente y una probabilidad de éxito menor.
- En situaciones tardías de remontada, empatado o perdiendo por poco y con menos de dos outs, el castigo se modera para permitir decisiones agresivas justificadas.
- Se conservan las reglas existentes de velocidad, marcador, outs, estrategia y defensa del receptor.
- Se añadieron pruebas comparativas para robo de segunda, tercera y urgencia de remontada.


## Cierre de IA CPU y demanda de estadios (18 de diciembre de 2026)

### 1. Demanda de estadios y taquilla

Se corrigió el diagnóstico de asistencia para que compare la demanda calculada por el motor real, incluyendo precio, popularidad, fuerza del rival, rivalidad, victorias y variación determinista. La medición antigua de 20–25% no reproducía todos esos factores.

La muestra controlada utiliza cinco temporadas (2027–2031), 7.600 partidos y semillas reproducibles. Se compararon tres ajustes sublineales de capacidad contra la fórmula sin bonificación:

| Variante | Ocupación media | Partidos llenos | Casi llenos (90%+) | Ingreso taquilla + merchandising |
|---|---:|---:|---:|---:|
| Sin factor de capacidad | 58,63% | 20,61% | 28,84% | C$3.944.473.200 |
| Capacidad ^0,20 | 61,76% | 21,45% | 30,09% | C$4.154.576.573 |
| Capacidad ^0,25 | 62,62% | 21,84% | 30,39% | C$4.212.503.885 |
| **Capacidad ^0,30 (elegida)** | **63,51%** | **22,21%** | **30,72%** | **C$4.272.584.890** |

La variante elegida añade 2.531.726 asistencias acumuladas y C$328.111.690 de taquilla + merchandising en cinco temporadas (+8,32%). El factor medio aplicado es 1,079; no es un multiplicador global de asistencia.

La fórmula de capacidad es sublineal: `clamp((capacidad / 5.000) ^ 0,30, 1, 1,45)`. Como referencia, produce aproximadamente ×1,15 en 8.000 asientos, ×1,30 en 12.000 y ×1,39 en 15.000; los estadios de 5.000 no reciben bonificación. En la muestra, Soberanía (15.000) pasa de 31,1% a aproximadamente 43,2%; Dantos, de 32,0% a 44,4%; Bóer, de 30,3% a 42,1%; Pedro Selva (12.000), de 33,0% a 42,9%. No se amplió ningún aforo.

Se conservaron los factores existentes de precio, popularidad y rivalidad; las victorias alimentan la demanda y el ranking ya influye en la evolución de popularidad. `applyHomeGameFinance` mantiene taquilla real por asistencia y merchandising al 8% de taquilla. No se duplicaron ingresos ni se añadió un pago al visitante.

### 2. Forma reciente de lineup CPU

- Se registra una ventana de hasta cinco partidos por jugador a partir de deltas de estadísticas reales, tanto en simulación normal como en Gamecast.
- La señal usa volumen de muestra y se suaviza; se suma a `aiPlayerSeasonPerformance` en vez de reemplazar la forma de temporada.
- Tiene peso moderado en los puestos centrales y menor peso en los extremos. No modifica el OVR ni las estadísticas.
- La ventana se reinicia al comenzar una nueva temporada y también se conserva al integrar partidos de playoffs.
- El lineup manual del usuario no se reordena.

### 3. Rotación de abridores

- La CPU puede saltar al abridor previsto por fatiga alta, exceso de lanzamientos/apariciones recientes o indisponibilidad.
- Cuando salta el turno, selecciona el SP disponible con menor carga dentro de la rotación y conserva el índice correcto para el siguiente turno.
- En playoffs los umbrales de fatiga/uso son más exigentes y una salida puede acortarse antes en un partido cerrado; en juegos de eliminación la decisión puede llegar desde la quinta entrada.
- Se mantiene la disponibilidad por lesión. La rotación del equipo del usuario conserva su orden manual.
- La decisión y el motivo quedan disponibles para el relato del partido.

### 4. Decisiones CPU visibles

Se reutiliza el relato existente de Gamecast mediante eventos de sesión de una línea en español para:
- salto del abridor;
- cambio a cerrador, setup o relevo largo;
- bateador emergente;
- corredor emergente;
- sustitución defensiva.

Las noticias de partidos simulados publican como máximo una decisión relevante por encuentro. No se creó otra pantalla ni un feed de jugadas duplicado. No se añadió una nueva lógica de base intencional; el helper táctico existente permanece sin reescritura.

### 5. Mercado e instalaciones

- Se identifican huecos premium de C y SS cuando falta un titular disponible o su OVR es inferior a 56; el gap aumenta moderadamente la prioridad de fichajes de esa posición.
- Un contendiente no ofrece ni vende su CP si `closerGap` está activo, ni un SP si `rotationGap` está activo. La misma protección se aplica al evaluar jugadores del club vendedor.
- Se mantiene `usedClubs` y el flujo de una sola oportunidad por club; no se añadió un bucle de ofertas fallidas.
- La reconstrucción ya apunta a academia/entrenamiento de nivel superior y conserva la reserva de C$5.000.000 antes de invertir. Se mantuvo ese mecanismo, sin subir el presupuesto de forma indiscriminada.

### 6. Postseason y calendario

- Se conserva la integración de estadísticas de playoffs una sola vez mediante el marcador `postseasonStatsIntegrated`; las pruebas existentes cubren la acumulación combinada.
- Las victorias/derrotas de playoffs no se suman al W-L de temporada regular.
- La fecha y hora que ya contiene el calendario llegan a la sesión Gamecast y se muestran en la previa/encabezado.
- La forma reciente también se propaga al equipo original al cerrar un Gamecast de playoffs.

### 7. Prueba manual (cinco pasos)

1. Iniciar una temporada, configurar un lineup manual propio y jugar una serie regular de tres partidos. Confirmar que el orden manual no cambia y que la CPU sí puede ajustar su orden según forma reciente.
2. En esa serie, revisar una rotación CPU con un abridor fatigado o muy utilizado. Confirmar el salto al SP más fresco y leer el motivo en Gamecast.
3. Jugar un playoff cerrado y observar si la CPU acorta la salida del abridor y utiliza setup/cerrador según el marcador.
4. Avanzar a la pretemporada y revisar el mercado: comprobar prioridad de C/SS, protección de CP/SP en contendientes y reserva de C$5.000.000 en reconstrucción.
5. Revisar taquilla en estadios de 5.000, 8.000, 12.000 y 15.000 asientos, variar el precio y observar una rivalidad. Confirmar que hay llenos puntuales, no llenos permanentes, y que el ingreso de visitante no aparece.

### 8. Alcance que no se tocó

- No se añadieron niveles ni menú de dificultad.
- No se reescribió el motor de resultados de cada swing.
- No se implementó un sistema completo de apelaciones/tag-up.
- No se alteró el lineup manual del usuario.
- No se cambió la clave de guardado `pomares-manager-v1`; los nuevos campos de forma y sesión son compatibles con saves anteriores.
