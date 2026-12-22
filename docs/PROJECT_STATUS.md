## Publicación inicial — 2026-12-12
- PR #2 y PR #1 fusionadas; la fundación jugable y el rediseño responsive ya están en `main`.
- GitHub Actions: **213/213 pruebas aprobadas** antes de integrar y validación de motor posterior a la fusión exitosa.
- GitHub Pages: compilación y despliegue posterior a la fusión completados correctamente.
- URL pública: https://luisequeira612-commits.github.io/pomares-manager/
- La interfaz aún requiere prueba manual en Android; no se afirma validación visual ni funcional en el dispositivo del usuario.

## Segunda fase del rediseño UX/UI — 2026-12-12
- Plantilla reorganizada en tarjetas visuales para el orden al bate; rotación y bullpen con jerarquía mejorada.
- Finanzas agrupadas en apartados desplegables y Mercado con vista propia, conservando el listener delegado original de compra.
- GitHub Actions #48930844081: **213/213 pruebas aprobadas**, 0 fallos; comprobación sintáctica del script aprobada.
- Validación visual y funcional en Android todavía pendiente. PR #2 abierta como borrador, no fusionada.

## Validación CI del rediseño — 2026-12-12
- GitHub Actions #1178: **213/213 pruebas aprobadas**, 0 fallos.
- La comprobación sintáctica `node --check js/manager-navigation.js` también pasó.
- La prueba manual en Android y la revisión visual de todas las vistas siguen pendientes. PR #2 continúa como borrador, sin fusionar.

## Rediseño UX/UI — 2026-12-12
- Rama de trabajo: `feat/manager-ui-redesign`, separada de la PR #1.
- Se añadió navegación responsive con sidebar en escritorio, menú inferior en móvil y menú lateral móvil.
- Se separaron las vistas de inicio, plantilla, finanzas, mercado, liga y noticias reutilizando los nodos e IDs existentes.
- Dashboard prioriza franquicia, próximo partido, presupuesto resumido, estado de plantilla y noticias recientes.
- La capa de rediseño no modifica el motor de partidos ni el esquema de guardado.
- CI y validación real en Android pendientes. La publicación principal no se cambia hasta revisión y aprobación.

# Estado vigente del proyecto — 20 de diciembre de 2026

Este resumen prevalece sobre las descripciones históricas que aparecen más abajo. Las secciones fechadas documentan decisiones y estados anteriores; no deben interpretarse como especificación vigente si contradicen este apartado o `docs/WORK_STATE.md`.

## Formato vigente de la liga
- 20 franquicias, distribuidas en dos grupos de diez.
- Temporada regular de 152 partidos por equipo, con 76 como local y 76 como visitante.
- Cada rival se enfrenta en dos series de cuatro juegos: una en cada estadio.
- Pausa de mitad de temporada después de la jornada 76 para el Festival de Cuadrangulares y el Juego de Estrellas.
- Clasifican a playoffs los cuatro mejores equipos de cada grupo; la final enfrenta a los campeones de ambos grupos.
- La temporada inicial del modo carrera es 2027.
- Bóer y Dantos no deben jugar como locales el mismo día.

## Criterios técnicos vigentes
- Aplicación JavaScript vanilla, sin framework, npm ni proceso de compilación.
- Se conserva la clave localStorage `pomares-manager-v1` y la compatibilidad/migración de partidas anteriores.
- Los cambios se entregan en PR pequeñas, con pruebas de regresión y CI antes de fusionar.
- No implementar funciones nuevas sin aprobación expresa.
- La prueba automatizada no sustituye la comprobación manual en Android.

## Estado de la auditoría
- PR #315: separación de vistas y corrección de navegación/finanzas/mercado, integrada.
- PR #316: corrección del selector de franquicia para iniciar otra carrera, integrada.
- PR #317: bancos de nombres disponibles en caché offline, integrada.
- PR #318: recuperación del estado tras fallar la escritura de una importación, integrada.
- PR #319: validación del equilibrio de calendarios importados de 76 y 152 jornadas, integrada.
- PR #320: detección de guardados con equipos, jugadores o calendarios malformados, integrada.
- PR #321: validación de la franquicia seleccionada en guardados, integrada en `main` tras completar CI.
- PR #329 (`fix/validate-gamecast-sessions`): saneamiento selectivo de sesiones Gamecast en carga local e importación JSON. Se descartan sesiones malformadas de liga, All-Star o playoffs (incluidos equipos temporales), sin invalidar equipos, plantillas, calendario ni progreso de la franquicia. La clave `pomares-manager-v1` y `version: 2` se mantienen.
- CI de PR #329: GitHub Actions #50998463806 completó correctamente `node --check js/engine.js`, `node --check js/ui.js` y las regresiones enfocadas de guardados Gamecast. PR #329 integrada en `main` mediante squash (`5d4dc753018643e1d3bc51de729449f304bc9139`). La prueba manual de carga/importación en navegador y Android sigue pendiente; no se afirma validación en el dispositivo.
- Aviso de carga/importación: la interfaz informa qué sesión se descartó y confirma que el resto de la partida se conservó.

---

# Registro histórico del estado del proyecto — Pomares Manager (snapshot 2026-12-11; sustituido)

Última actualización: 2026-12-11

## Objetivo
Juego de simulación y gestión del Campeonato Germán Pomares de Nicaragua, pensado para navegador móvil y Android.

## Formato de liga inicial (histórico; sustituido por 152 partidos por equipo el 2026-12-20)
- 20 franquicias en dos grupos de diez.
- Grupo A: Boaco, Bóer, Caribe Sur, Chontales, Estelí, Granada, Jinotega, Las Minas, Masaya y Rivas.
- Grupo B: Carazo, Caribe Norte, Chinandega, Dantos, León, Madriz, Matagalpa, Nueva Segovia, Río San Juan y Zelaya Central.
- Bóer/Dantos, Caribe Sur/Caribe Norte y Las Minas/Zelaya Central deben permanecer en grupos distintos.
- Temporada de diseño de 76 partidos por equipo: 19 series de cuatro contra cada rival, dos en casa y dos fuera.
- Playoffs de seis clubes: Wild Card al mejor de 3, semifinales al mejor de 5 y final al mejor de 7.

## Implementado en la PR #1
- Interfaz responsive en español.
- 20 clubes y 500 jugadores ficticios (25 por club).
- Alineación de nueve, banca de cinco, rotación de cinco abridores y bullpen de seis.
- Simulación por medias entradas, entradas extras y walk-off.
- Tabla general y por grupos; playoffs.
- Estadísticas individuales y colectivas, AVG y ERA, líderes de liga y récords históricos.
- Las estadísticas de postemporada no contaminan las de temporada regular.
- Uso inicial de relevistas y cerrador, con registro de apariciones, aperturas, decisiones W/L y salvamentos.
- Pruebas de selección de relevista/cerrador y elegibilidad de AVG.

## Datos y representación
Los clubes se basan en participantes del Pomares 2026. Grupos, calendario, ratings y plantillas son propuestas ficticias del modo carrera, no datos oficiales. Las Minas debe representar la diversidad onomástica del Triángulo Minero, incluyendo nombres plausibles miskitos, creoles y de otras comunidades, sin asignar identidad étnica individual por apellido.

## Validación y estado de integración
- PR #1: abierta y en borrador en `feat/playable-foundation`.
- GitHub Actions #287: **59/59 pruebas aprobadas** en el commit `fef87d1e695fb9d5e90f3eb1cce3e9f2e08cb8b7`, incluyendo cuatro pruebas nuevas de estadísticas y récords.
- La PR sigue abierta en borrador y sin fusionar; falta validación visual y funcional en Android.
- No fusionar hasta completar pruebas, revisión del motor y validación móvil.

## Pendientes prioritarios
1. Reglas más precisas para decisiones de pitcher y salvamentos, especialmente cuando se pierde y recupera la ventaja.
2. Errores defensivos y separación correcta de carreras limpias/no limpias.
3. Afinar probabilidades y equilibrio estadístico con pruebas reproducibles.
4. Hacer editable el orden al bate y permitir cambios entre titulares y banca.
5. Persistencia y migración robusta de partidas guardadas.
6. Revisar desempates y escenarios límite de playoffs.
7. Prueba visual y funcional en Android.

## Criterio de calidad
No presentar estadísticas como definitivas si no derivan de eventos del partido. No etiquetar la distribución, ratings ni plantillas ficticias como datos oficiales. Mantener la PR en borrador hasta completar pruebas y experiencia móvil.


## Actualización estadística — 2026-12-11
- El panel de líderes individuales incluye AVG, hits, HR, dobles, triples, robos, atrapados robando, ponches de bateador/lanzador, ERA, victorias, salvamentos, errores, PO y asistencias.
- Las estadísticas colectivas agregan AVG, H, extrabases, SB, CS, carreras, RBI, SO, E, PO, A, récord, PCT, carreras a favor/en contra y ERA.
- La elegibilidad de AVG usa 3.1 PA por juego de equipo y al menos un AB; ERA exige una entrada lanzada por juego de equipo.
- Los agregados se derivan de estadísticas individuales y del marcador del club. Las pruebas nuevas verifican cálculos, elegibilidad, roles y que los récords históricos no se degraden.
- CI #287: 59/59 aprobadas. La validación móvil sigue pendiente.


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


### Trazabilidad de bases tocadas — 2026-12-11
- Los eventos ofensivos guardan el recorrido de los corredores y la secuencia de bases tocadas en sencillos, dobles, triples, cuadrangulares y jugadas de sacrificio.
- La información permite explicar el avance real de cada corredor y prepara la implementación de apelaciones por base omitida y retocado tras elevado.
- No se considera todavía implementado el sistema completo de apelaciones; requiere lógica reglamentaria y pruebas deterministas adicionales.
- La nueva cobertura automatizada está pendiente de CI.


### Avance después de atrapar un elevado y apelaciones — 2026-12-11
- Los elevados que producen fly de sacrificio dejan una traza explícita del espera en la base de origen hasta la atrapada y avance posterior.
- Se retiró la apelación aleatoria por salida anticipada, que no representaba una decisión defensiva real ni verificaba la secuencia de acciones. El motor asume que el corredor espera correctamente en su base hasta la atrapada antes de avanzar.
- Las apelaciones por salida anticipada y por base omitida quedan pendientes hasta implementar una acción defensiva explícita, su ventana reglamentaria y el tratamiento correcto del tercer out/carreras.


### Resumen visual del avance tras la atrapada — 2026-12-11
- La pantalla de partido en curso explica que el corredor esperó en su base hasta que atraparon el elevado y muestra su destino.
- La interfaz consume los eventos estructurados del motor y conserva compatibilidad con el resto del resumen de corredores, outs y fildeo.


### Esquema de bases esperadas para apelaciones — 2026-12-11
- Las rutas de corredores incluyen `expectedBases`, `basesTouched` y `missedBases` para separar obligación, registro físico y omisiones verificadas.
- El motor aún no genera bases omitidas ni permite apelarlas; todas las omisiones actuales son vacías. El cambio prepara validación futura sin alterar resultados.


### Contrato inicial del validador de apelaciones — 2026-12-11
- El motor expone un validador puro para comprobar corredor, base requerida, omisión verificada y conteo de outs.
- El resultado identifica si la apelación válida sería el tercer out, sin alterar el estado del partido.
- No hay todavía una acción defensiva jugable ni generación de omisiones reales; por tanto, no se anuncian apelaciones por base omitida como funcionalidad terminada.


### Detección de oportunidades de apelación — 2026-12-11
- Se expone una consulta de solo lectura que devuelve las oportunidades de apelación verificadas, incluyendo si constituirían el tercer out.
- No se muestran acciones en la interfaz ni se altera el marcador mientras el motor no produzca omisiones reales y no exista una resolución reglamentaria completa.


### Validación estricta de recorridos de apelación — 2026-12-11
- El validador rechaza rutas con bases inválidas o duplicadas, bases tocadas/omitidas contradictorias y referencias a bases que no forman parte del recorrido esperado.
- También rechaza IDs de corredor duplicados en varias rutas, evitando elegir arbitrariamente una trayectoria.
- La consulta de candidatos aplica las mismas reglas. El cambio es preventivo y de solo lectura: aún no hay acción defensiva jugable ni omisiones generadas por el simulador.

### Entradas malformadas en el buscador de apelaciones — 2026-12-11
- El buscador de candidatos rechaza colecciones de recorridos ausentes, no iterables o con elementos de tipo incorrecto sin provocar una excepción.
- Se añadió cobertura automatizada para entradas malformadas. No cambia el resultado de los partidos ni genera omisiones ficticias.
- La acción defensiva y las omisiones reales continúan pendientes; GitHub Actions **#756** aprobó **135/135 pruebas y 0 fallos** en el commit de implementación `dec506b4d193f1b55f785386448c54100a0ae72a`; la actualización posterior de documentación no cambia el código probado.

### Normalización de recorrido para apelaciones — 2026-12-11
- La traza de recorrido separa las bases apelables (1.ª, 2.ª y 3.ª) del cruce de home. El estado `scored` conserva si el corredor anotó.
- Se ajustaron las pruebas de corredores que anotan y las rutas de robo para usar el mismo contrato de datos.
- No se generan omisiones ni se habilitan apelaciones todavía; CI pendiente de esta revisión.


### Estado de CI — 2026-12-11
- La ejecución #455 (commit `03c2bd4`) terminó con 93/94 pruebas aprobadas. El único fallo era una comparación estricta entre objetos de distintos contextos VM en el test de robo exitoso, no un fallo de la simulación.
- La aserción se normalizó mediante JSON en el commit `5b3008a`; se espera una nueva ejecución de CI antes de considerar validada esta etapa.


### Validación más reciente — 2026-12-11
- GitHub Actions #456: éxito sobre `5b3008a`; 94/94 pruebas aprobadas.
- La PR #1 permanece abierta como borrador. No se ha fusionado.
- Las apelaciones aún no pueden ejecutarse en partidos: el motor no detecta omisiones reales de bases, por lo que la interfaz no debe ofrecer una apelación ficticia.


### Corrección de prueba cross-realm — 2026-12-11
- CI #460 llegó a 93/94: falló una comparación estricta de `missedBases` entre el contexto VM y Node, aunque ambos mostraban `[]`.
- El test se ajustó a comparación JSON en el commit `0e703fb`; no se modificó el motor. CI de esta corrección pendiente.
- Las apelaciones siguen sin estar habilitadas: el simulador aún no produce omisiones reales verificadas.


### CI #461 y revisión del flujo de apelaciones — 2026-12-11
- CI #461 terminó correctamente después de normalizar la aserción cross-realm: las pruebas del motor pasan.
- El registro actual de fildeo no demuestra por sí solo una reclamación defensiva de base omitida. No se añadirá una apelación automática basada en putouts, asistencias o errores.
- Pendiente: modelar una acción defensiva explícita, con defensor del equipo a la defensiva, corredor/base y momento de la acción. La posesión de pelota y el efecto reglamentario deben verificarse antes de modificar outs o carreras.
- La PR #1 sigue abierta como borrador y no se ha fusionado.


### Primer validador de reclamación defensiva — 2026-12-11
- El motor incorpora `validateBaseAppealAction`, que exige una acción explícita de tocar la base omitida con pelota controlada y un defensor perteneciente al equipo defensivo.
- La validación reutiliza la ruta verificada del corredor y distingue el tercer out, pero no aplica el out ni altera el estado del partido.
- Se añadieron pruebas para las condiciones de la acción y para garantizar que la función no modifica la jugada. CI pendiente.
- No hay botón ni apelaciones automáticas en el juego todavía; falta modelar posesión de pelota, ventana temporal y resolución reglamentaria.


### Evidencia ordenada en apelaciones defensivas — 2026-12-11
- `validateBaseAppealAction` ahora exige eventos `ballControl` y `baseTouch` con secuencias enteras no negativas, ambos atribuidos al mismo defensor del equipo defensivo.
- Rechaza la acción si el control ocurre después del toque, si los defensores difieren o si falta evidencia. Luego verifica que la base figure como omitida en la ruta del corredor.
- Pruebas anteriores de la acción defensiva (CI #467) y documentación (CI #468) pasaron. Los nuevos commits están pendientes de CI.
- Aún falta que el motor genere esos eventos y establezca la ventana reglamentaria. No se conecta a la UI ni se aplican outs/carreras.


### Ajuste de pruebas tras endurecer el validador — 2026-12-11
- CI #470 falló porque un test de tercer out conservaba el formato antiguo de evidencia booleana. Se actualizó el fixture para usar control y toque con secuencia y defensor.
- No se modificó el motor para aceptar el formato obsoleto. Nueva CI pendiente.


### Verificación de apelaciones — 2026-12-11
- CI #474: éxito; 97 pruebas pasan.
- La revisión de `halfInning` confirma que los eventos defensivos actuales son créditos estadísticos de putout/asistencia/error, no evidencia de control de pelota ni de toque de base.
- Se mantiene bloqueada la integración de apelaciones en el partido y en la interfaz hasta que el simulador modele esas acciones físicas con orden verificable. No se inferirán a partir de créditos estadísticos.

### Protección contra falsas apelaciones — 2026-12-11
- Se agregó cobertura para garantizar que eventos estadísticos de fildeo y acciones de tag-up no se conviertan en candidatos de apelación sin una omisión explícita y verificada en la ruta del corredor.
- La nueva prueba está pendiente de CI. El sistema continúa sin aplicar apelaciones al marcador ni mostrar controles de reclamación.

### Corrección de prueba de regresión — 2026-12-11
- CI #479 detectó un fixture contradictorio: declaraba la base como tocada y esperaba el motivo de rechazo por falta de omisión. La respuesta del motor (`base_was_touched`) fue correcta.
- Se corrigió el fixture para que la base no aparezca entre las tocadas. El validador permanece estricto; nueva CI pendiente.

### Registro de acciones defensivas — 2026-12-11
- `playEvent.defensiveActionEvents` existe como colección explícita en todos los tipos de jugada paso a paso, pero permanece vacía hasta que el motor simule acciones físicas verificables.
- Se evita convertir créditos de fildeo, outs o tag-up en evidencia ficticia. Prueba de contrato añadida; CI pendiente.

### Primera acción defensiva en el registro de jugada — 2026-12-11
- Las jugadas con resultado `ERR` ahora registran una acción `fielding_error` con defensor, posición y orden de secuencia.
- La acción se conserva aunque las estadísticas estén desactivadas; no se confunde con control de pelota, toque de base ni una apelación. Prueba de regresión añadida; CI pendiente.
- Prueba adicional confirma que el registro de acciones defensivas es independiente de `trackStats`; los créditos estadísticos no se generan cuando la opción está desactivada.
- Se incorporó `playEvent.battedBall` (`fly`, `ground` o `null`) para distinguir outs de elevado y rodado. Fly de sacrificio solo puede derivar de elevado; toque y doble play quedan limitados a rodados. Las capturas defensivas reales siguen pendientes.
- Capturas de elevados: los outs `fly` generan `defensiveActionEvents` tipo `fly_ball_caught` con `fielderId`, `position` y `sequence`; el mismo defensor recibe el `putout` estadístico si `trackStats` está activo. Los outs `ground` no crean capturas. La asignación es una abstracción del motor, aún no una trayectoria/recepción física detallada.
- La clasificación de elevado/rodado y la selección del jardinero son deterministas a partir del valor aleatorio ya usado para resolver el resultado. No consumen números aleatorios extra, preservando la secuencia de simulación y las pruebas de jugadas existentes.
- Los tests de partido se ajustaron a la clasificación determinista: los fixtures de doble play y toque de sacrificio fuerzan un rodado; los fixtures de fly conservan el valor de elevado. La prueba general acepta acciones defensivas auténticas y verifica que tengan tipo, defensor y secuencia.
- Los fixtures aleatorios se corrigieron individualmente por escenario después de revisar los logs de CI #508: el elevado de sacrificio queda en el rango `fly`, mientras que el doble play y el toque quedan en el rango `ground`; también se fijan las llamadas posteriores que activan cada jugada.
- El fixture del toque con bases llenas se alineó con el nuevo flujo de control: al clasificar primero como rodado, la semilla activa directamente la resolución del toque, sin una llamada aleatoria de fly previa.


### Fixtures de rodados — 2026-12-11
- CI #516 registró tres fallos porque los valores `.7` de los fixtures todavía podían caer en el rango de hit según los atributos de los jugadores. Se actualizaron los escenarios para usar `.85` como resultado de rodado y secuencias separadas para toque y doble play.
- En doble play, la prueba evita primero la probabilidad de toque y después activa el out del corredor de primera. En los toques de sacrificio se activa directamente la probabilidad de toque.
- Cambio limitado a pruebas deterministas; la lógica del motor permanece intacta. Pendiente de nueva ejecución de CI.


### CI #520: corrección de fixtures de rodados — 2026-12-11
- CI #520 terminó con 97/100 pruebas aprobadas. Las tres fallidas se debían a que `x=0.85` clasificaba los batazos como elevados, no como rodados; por ello no se ejecutaban las ramas de toque de sacrificio ni doble play.
- Se ajustó `x` a `0.75` en los escenarios deterministas y se conservaron las llamadas posteriores para activar la rama específica de cada jugada. Sin cambios al motor; pendiente de CI.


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
- La prueba ahora verifica que `ground_ball_fielded.additionalOut` solo se incluya cuando la jugada registra un out `double_play` real.
- El corredor y número de out enlazados deben coincidir con el evento de eliminación; los rodados sin doble play no reciben ese campo.
- No se infieren pases, tiros ni defensores adicionales. Sin cambios en marcador, outs o estadísticas.
- CI pendiente.


### Integridad de la numeración de outs — 2026-12-11
- Las pruebas de rodados verifican que los `outEvents` tengan ordinal entero válido (1–3), sin números duplicados en una misma jugada.
- El ordinal de `ground_ball_fielded` debe coincidir con el out marcado como `isBatter`.
- Se valida el resultado registrado sin simular pases o tiros ni alterar estadísticas o marcador. CI pendiente.


### Escala de jugadores 0–100 — 2026-12-11
- Ratings individuales, OVR y potencial utilizan una escala de 0 a 100, tanto al generar plantillas como durante progresión, declive y desarrollo de juveniles/regens.
- El potencial se mantiene entre el OVR y 100. Las pruebas cubren límites inferiores y superiores.
- El OVR resume atributos, pero no los reemplaza: el motor sigue usando atributos concretos para resolver acciones.
- Validación CI pendiente.


### Próxima ampliación prevista de atributos — 2026-12-11
Se planifican tres atributos adicionales en escala 0–100, para una fase posterior: `stealing` (habilidad de robo de bases, diferenciada de la velocidad física), `plateDiscipline` (criterio en el plato, con efectos en swings, boletos y ponches) y `arm` (brazo defensivo, con efectos en tiros y control del avance de corredores). Todavía no forman parte de las plantillas ni del motor; se incorporarán junto con fórmulas y pruebas específicas, evitando atributos decorativos sin impacto real.


### Ficha individual y atributos — 2026-12-11
La ficha del jugador ahora presenta sus atributos específicos en escala 0–100 y el OVR sobre 100. Se muestran contacto, poder, velocidad y defensa para bateadores; velocidad de lanzamiento, control, movimiento y resistencia para lanzadores. Los futuros atributos de robo, disciplina y brazo siguen pendientes de implementación funcional.


### Academia juvenil y ascensos al primer equipo — 2026-12-11
La academia genera de 1 a 5 prospectos por temporada según su nivel. Los prospectos ordinarios tienen OVR 20–39; la probabilidad de generar un talento de 60–65 aumenta con el nivel y alcanza 4.6 % por prospecto en el nivel máximo, sin garantía. Los mejores prospectos compatibles ascienden cuando hay una vacante por retiro en el club del usuario, priorizando rol, posición, OVR y potencial. Los demás permanecen en el mercado, envejecen y se desarrollan. Se añadieron pruebas deterministas para generación y ascensos. GitHub Actions #570 aprobó **104/104 pruebas**.


### Potencial de los prospectos de academia — 2026-12-11
Cada joven recibe un potencial propio, separado del OVR inicial. La distribución incluye prospectos normales (50–70), prometedores (75–89) y talentos excepcionales (90–100); los niveles superiores de academia aumentan las probabilidades de encontrar potencial alto. El potencial limita el desarrollo, pero no garantiza alcanzarlo. Se añadieron pruebas para comprobar que nunca queda por debajo del OVR ni supera 100. CI pendiente.


### Distribución definitiva del potencial de academia — 2026-12-11
La mayoría de prospectos tiene potencial 60–70. El rango 80–89 es menos común (10–18 % según nivel), 90–98 es raro (1.5–5.5 %) y 99–100 extremadamente raro (0.076–0.30 %). En el nivel máximo, aproximadamente 76.2 % de los jóvenes permanece en el rango común. Un potencial 99–100 identifica a un posible futuro miembro del Salón de la Fama y aspirante a récords, sin garantizar que alcance su techo. Se añadieron pruebas deterministas para los cuatro rangos; CI pendiente.


### Validación de potencial juvenil — 2026-12-11
La primera ejecución de las pruebas detectó una colisión de identificador en la variable de probabilidad del potencial; se renombró a `elitePotentialChance` sin cambiar la distribución de talento. GitHub Actions #581 confirmó **108/108 pruebas aprobadas**. La distribución vigente es 60–70 como rango común, 80–89 menos común, 90–98 raro y 99–100 extraordinariamente raro; la descripción anterior de rangos 50–70 y 75–89 queda reemplazada.


### Potencial como techo de progresión — 2026-12-11
El motor ahora trata el potencial como límite de crecimiento de los atributos en todas las edades. Se eliminó el margen anterior de ocho puntos para jóvenes y se evita que jugadores de otras edades progresen por encima de su potencial. Los atributos que ya superaban ese valor se conservan, sin recortes retroactivos. El campo de entrenamiento y la tasa individual aceleran el progreso dentro del límite, pero no lo sobrepasan. Se añadieron pruebas para el techo y el efecto del entrenamiento. CI pendiente.


### Prueba multitemporada del potencial — 2026-12-11
Se añadió una prueba de diez temporadas consecutivas para comprobar que un jugador joven con potencial 70 no supera ese límite en su OVR ni en ninguno de sus atributos, incluso con una tasa de desarrollo alta. Se comprueba también que los ratings permanezcan dentro de 0–100. CI pendiente.


### Entrenamiento a lo largo de varias temporadas — 2026-12-11
Se incorporó una prueba comparativa de seis temporadas para verificar que el campo de entrenamiento nivel 5 genere una ventaja acumulada frente al nivel 0 en jugadores equivalentes, sin permitir que OVR o atributos superen el potencial. No se modificó el balance de progresión; se valida el efecto ya existente. CI pendiente.


### Aislamiento del entrenamiento entre franquicias — 2026-12-11
Se añadió una prueba multitemporada para comprobar que el bonus de entrenamiento solo beneficia al club controlado: tras seis temporadas, su media de OVR debe superar la del escenario sin mejora, mientras las otras 19 franquicias mantienen la misma media. CI pendiente.


### Escalado de los niveles de entrenamiento — 2026-12-11
Se añadió una prueba para los seis niveles de campo de entrenamiento. En un escenario determinista, el progreso debe ser no decreciente al subir de nivel y el nivel 5 debe superar al nivel 0. No se cambió el balance del motor. CI pendiente.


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


### Identidad persistente de prospectos de academia — 2026-12-11
Se reforzó la prueba de producción multitemporada para exigir IDs únicos y confirmar que todos los prospectos anteriores continúen disponibles tras cada nueva temporada. La prueba original de producción sostenida pasó en CI #628–#630; esta ampliación queda pendiente de CI.


### Prioridad posicional al ascender prospectos — 2026-12-11
Se añadió una prueba para confirmar que, ante el retiro de un jugador, la academia elige primero un prospecto de la misma posición aunque otro jugador del mismo rol tenga mejor OVR y potencial. El prospecto no elegido permanece disponible y el roster conserva 25 jugadores. CI pendiente.

La primera ejecución detectó un error en el fixture: las plantillas identifican a los jugadores de posición con `role: "position"`, no `"batter"`. Se corrigió el test; el motor no necesitó cambios. Nueva CI pendiente.

### Fichajes: reemplazo de la misma posición
Cada fichaje exige un reemplazo de la misma posición y rol. Se prioriza un suplente; si no existe, se permite sustituir a otro jugador de esa posición dentro del roster. En fichajes desde agentes libres, el desplazado pasa a la lista de agentes libres; en traspasos entre clubes, pasa al club vendedor. El roster del equipo comprador conserva sus 25 jugadores. Se añadieron aserciones de posición exacta y continuidad de la lista de agentes libres; CI pendiente.

La prueba de fichaje de academia se ajustó para comprobar la condición funcional (mismo rol y posición, suplente desplazado a agentes libres y tamaño estable de la lista), sin imponer un ID concreto de suplente cuando hay varios candidatos válidos. No se modificó el motor. CI pendiente.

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
- La simulación se detiene brevemente al ejecutar un cambio manual de lanzador, bateador emergente o sustitución defensiva; tras aplicar el cambio, continúa automáticamente. No existe un botón para avanzar jugadas ni es necesario tocar la pantalla para que el partido progrese.
- Se añadió changeGameBatter para sustituir al próximo bateador de la alineación, reemplazándolo también en su posición defensiva y evitando reingresos.
- La partida se guarda tras cada ciclo automático y reanuda la simulación al volver a abrir la app si la jornada sigue incompleta.
- La jornada solo incrementa el contador de fechas cuando los diez partidos tienen resultado final; simular una fecha completa también deja sus diez marcadores visibles.
- Pruebas nuevas verifican la sustitución del bateador emergente y la interfaz de simulación automática. GitHub Actions #708 aprobó **128/128 pruebas**, sin fallos.
- Ritmo inicial: 1.5 segundos por ciclo automático (cada ciclo equivale a una aparición al plato en cada partido activo); se podrá calibrar tras probarlo en Android.


## Partido automático: velocidad y estadísticas en vivo
- Selector de velocidad lenta/normal/rápida para la simulación automática.
- Asistencia del estadio local del usuario fijada al inicio de la jornada y conservada en el resultado/finanzas.
- Línea de bateo por partido por jugador (AB, H, HR, BB, SO), AVG de temporada y ERA del lanzador activo en el panel del encuentro.
- La simulación todavía resuelve una aparición al plato por ciclo; el procesamiento individual de bolas, strikes, fouls y contacto queda como siguiente refactor del motor. No declarar lanzamiento por lanzamiento hasta implementarlo y probarlo.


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
- Pruebas añadidas: asociación exacta de los 20 clubes, 19 IDs únicos, aforos exactos, referencia compartida Bóer/Dantos, ampliación sobre base de 15,000, migración de partidas antiguas y ausencia de Jaguar Stadium. CI de esta revisión pendiente.


## Economía por franquicia y calendario de localías — 2026-12-11

- Se amplió la economía existente a los veinte clubes con presupuestos independientes, flujos financieros por partido y premios escalonados por posición final, con bonos de campeón y subcampeón.
- La IA rival puede decidir invertir en estadio en función de su presupuesto, rendimiento y necesidad de aforo; las inversiones son probabilísticas, limitadas a una por recinto y temporada y no obligatorias.
- Capacidad máxima absoluta de todos los estadios: **50,000 espectadores**. El Estadio Nacional Soberanía sigue siendo un recinto compartido por Bóer y Dantos.
- Calendario: Bóer y Dantos alternan sus días de localía y nunca juegan ambos en casa en una misma fecha; se conserva el balance de 38 juegos locales y 38 visitantes por club.
- Se añadieron pruebas automatizadas de calendario, economía y límite de aforo. Pendiente confirmar CI y revisar cualquier ajuste de balance que indiquen las simulaciones.

- GitHub Actions #765 aprobó **139/139 pruebas** en `da4f83a9276d2472adafefb3b17b63584a167085`. Se validan también las migraciones de estadios ampliados y el mantenimiento del objeto financiero del club controlado.

- La IA no amplía automáticamente el estadio del equipo controlado por el usuario ni un estadio compartido con ese equipo. La revisión final de esta capa obtuvo **140/140 pruebas aprobadas** en GitHub Actions #769 (`b98044ba5c4a8a8b9962a00a5785a61018f04975`).


## Mercado de fichajes de IA — 2026-12-11

- Añadida una fase de mercado al cierre de temporada: las franquicias rivales pueden negociar traspasos de jugadores de reserva según recursos, rendimiento, probabilidad y mejora deportiva.
- Se limita a un fichaje por club y temporada, sin desplazar titulares ni comprometer el presupuesto por debajo de una reserva del 50% del costo. El equipo del usuario no participa en esta automatización.
- Se actualizan ambas plantillas, estadísticas, economía, historial de traspasos y noticias. Pruebas añadidas; CI pendiente.

- GitHub Actions #783 validó la capa de mercado entre clubes: **142/142 pruebas aprobadas**, cero fallos, en `613091682a4a6144842ad3f9dfe9800c1256aaba`.


## Renovación de contratos de IA — 2026-12-11

- Implementada la renovación automática de contratos vencidos en franquicias rivales: duración diferenciada por edad y potencial, ajuste salarial moderado e historial por equipo.
- El equipo del usuario conserva el sistema actual de contratos. Pruebas nuevas añadidas; CI pendiente.


## Protección y valoración de jugadores en el mercado IA — 2026-12-11

- Se añadieron criterios de protección para figuras y prospectos de potencial excepcional; la IA no los ofrece automáticamente en traspasos.
- Los precios de salida consideran OVR, potencial, edad y años restantes de contrato. Se añadieron pruebas de protección y valoración; CI pendiente.

- Corrección adicional: el mercado que ve el usuario también oculta jugadores protegidos de clubes rivales y muestra el mismo precio de salida calculado para los traspasos de IA. Se añadió una prueba específica; CI pendiente.

- La IA vendedora ahora puede rechazar una oferta estándar por un jugador no protegido pero deportivamente importante. El mínimo exigido sube un 22% sobre el precio de salida en los casos definidos por OVR, potencial/edad o duración contractual; los jugadores ordinarios mantienen el precio base. Prueba añadida; CI #799 pendiente.

- La disposición a vender también considera la profundidad de plantilla: una franquicia con una sola reserva comparable exige un 15% adicional. La prima se suma a la de importancia deportiva cuando corresponda; las plantillas con profundidad suficiente mantienen el umbral base. Prueba automatizada añadida; CI pendiente.

- La capacidad de inversión de la IA ahora depende también del rendimiento deportivo: el primer clasificado puede fichar con una reserva mínima de 1.25× el precio, mientras el último debe conservar 1.8×. La regla limita el gasto de clubes en reconstrucción y permite mayor agresividad a contendientes; prueba automatizada añadida, CI pendiente.

- El mercado de IA prioriza refuerzos para posiciones débiles: compara cada reserva candidata con los titulares de su misma posición y rol, favoreciendo brechas mayores y posiciones sin titular. Solo después desempata por mejora de OVR, potencial y precio. Incluye prueba unitaria; validación CI pendiente.

- Los clubes vendedores valoran más a sus prospectos jóvenes: edad máxima 24 y potencial mínimo 80 activa una prima de 5% a 20% sobre el precio de salida, escalada por potencial. Se conserva sin cambios la protección absoluta de jugadores franquicia y prospectos excepcionales. Prueba automatizada añadida; CI pendiente.

- Las renovaciones de contratos de IA ahora consideran el rendimiento de la última temporada: bateadores por promedio, jonrones y boletos; lanzadores por ERA y ponches, con ajuste por volumen de juego. Esto modula el aumento salarial (hasta -2 o +2.5 puntos porcentuales) sin alterar contratos cuando faltan estadísticas fiables. Se registra la puntuación en el historial y se añadió prueba automatizada; CI pendiente.

- La IA considera también la sucesión generacional al priorizar fichajes: una posición con titular de 31+ años y poco potencial disponible recibe hasta 18 puntos extra de necesidad, además de la brecha de nivel con la reserva. Así puede preparar reemplazos sin esperar al declive del titular. Prueba automatizada añadida; CI pendiente.

- La duración de contratos de IA también refleja el rendimiento: jugadores de hasta 30 años con campaña excelente (>=75/100) pueden recibir 3 años, mientras jugadores desde 26 años con rendimiento muy bajo (<35/100) reciben 1 año. Se mantienen las reglas por edad y potencial ya existentes. Prueba automatizada añadida; CI pendiente.

- La IA adapta los aumentos salariales a la solvencia de cada franquicia: reduce el incremento si el efectivo es inferior al 35% de la nómina anual estimada y concede un pequeño margen adicional a clubes con efectivo superior a 1.5 nóminas. El aumento total queda limitado entre 0% y 12%, y se registra la relación efectivo/nómina y el ajuste financiero. Prueba automatizada añadida; CI pendiente.


- Infraestructura inicial de lesiones añadida al motor: estado por jugador, tres duraciones, consulta de disponibilidad y recuperación por fecha. Atributos y estadísticas permanecen intactos. Pendiente conectar eventos de juego y sustituciones automáticas; no se considera terminado el sistema de lesiones. CI pendiente.

- Lesiones: añadida exclusión automática de jugadores lesionados en selección de lanzadores y bateadores, más validaciones para impedir alineaciones/cambios manuales con lesionados. CI pendiente.

- Lesiones: selección de pitcher, bateador y turno pendiente ahora filtra jugadores lesionados; sustitución automática por otro jugador sano cuando corresponde. Pruebas nuevas agregadas, CI pendiente.

- UI de lesiones: columna Estado en roster, gravedad y fechas restantes, filtros visuales para no elegir lesionados como abridores/suplentes; motor bloquea abridor lesionado. CI pendiente.

- Lesiones automáticas: eventos de riesgo pueden producir lesiones infrecuentes durante las sesiones de los diez partidos; se registran en noticias y marcador del partido. Se muestran en roster y sesión. Sin cambios a atributos ni estadísticas históricas. CI pendiente.

- Sustitución automática: un corredor que se lesiona al llegar a base es reemplazado por un suplente sano de la banca cuando existe; si no hay, se retira de las bases. Prueba añadida, CI pendiente.

- Sustituciones defensivas por lesión: cambio automático a un suplente compatible con mejor defensa disponible, conservando el turno de bateo; sin suplente, el jugador lesionado se retira de la asignación. Prueba añadida; se corrigió una expectativa demasiado específica sobre si el lanzamiento de relevo sería bola o strike. Nueva CI pendiente.

- Relevo automático por lesión: los turnos pendientes cambian a un lanzador sano y mantienen el conteo de bolas/strikes; no se cargan lanzamientos al pitcher lesionado. Prueba añadida; CI pendiente.

- Persistencia de lesiones durante partidos: prueba añadida para guardar/cargar el turno pendiente y comprobar que un lanzador lesionado sea sustituido correctamente al reanudar. CI pendiente.

- Integración de lesiones con marcador simultáneo: prueba añadida para verificar persistencia de las diez sesiones y sustitución del lanzador lesionado en el partido correspondiente, sin contaminar las demás sesiones. CI pendiente.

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

- Agotamiento de banca defensiva: prueba recorre las posiciones titulares y provoca lesiones sucesivas hasta agotar los suplentes. Comprueba que cada reemplazo se usa una sola vez, que no se asignan lanzadores, que los jugadores lesionados siguen indisponibles y que las posiciones sin reserva conservan su asignación provisional sin duplicar jugadores en el campo. GitHub Actions #928–#930 aprobaron.


- Validación de sustituciones por lesiones completada: CI #925–#930 aprobada, incluida la prueba de agotamiento de banca defensiva. PR #1 permanece abierto como borrador y no se ha fusionado.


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
- Añadidos temporadas dirigidas únicas, temporadas de campeonato e hitos derivados de estadísticas reales de carrera.
- La acreditación de un campeonato queda protegida contra duplicados por temporada.
- La interfaz histórica muestra el número de temporadas y los logros acumulados.
- Compatibilidad: las partidas antiguas inicializan los nuevos campos sin inventar temporadas ni títulos pasados.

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
