# Estado del proyecto — Pomares Manager

Última actualización: 2026-12-11

## Objetivo
Juego de simulación y gestión del Campeonato Germán Pomares de Nicaragua, diseñado para navegador móvil.

## Fase actual: 4 — estructura de gestión deportiva y alineaciones

### Implementado en `feat/playable-foundation`
- Plantillas ficticias de 25 jugadores para cada uno de los 20 clubes (500 jugadores).
- Composición por club: 14 jugadores de posición y 11 lanzadores (5 abridores, 5 relevistas y 1 cerrador).
- Cada jugador incluye posición, edad, mano de bateo/lanzamiento, overall, potencial y cuatro atributos específicos de su rol.
- Panel de plantilla en la interfaz con jugador, posición, edad, valoración y potencial.
- Las Minas usa una mezcla de nombres plausibles de la región y del Caribe nicaragüense; los personajes son ficticios y no se asignan identidades étnicas individuales.

### Implementado previamente
- Interfaz web adaptable a pantallas pequeñas.
- 20 franquicias basadas en la lista de participantes del Pomares 2026.
- Dos grupos de diez, con Bóer/Dantos, Caribe Sur/Caribe Norte y Las Minas/Zelaya Central separados.
- Calendario round-robin intergrupal: 19 series de cuatro juegos, 76 partidos por equipo.
- Cada serie tiene dos juegos como local y dos como visitante.
- Cada fecha tiene diez partidos; los veinte equipos juegan una vez.
- Simulación por medias entradas, tres outs, corredores, hits, extrabases, bases por bolas, entradas extras y walk-off.
- Tabla general y posición del equipo dentro de su grupo.
- Guardado local con versión de estado 2.

### Distribución propuesta de grupos (modo carrera)
Grupo A: Boaco, Bóer, Caribe Sur, Chontales, Estelí, Granada, Jinotega, Las Minas, Masaya y Rivas.

Grupo B: Carazo, Caribe Norte, Chinandega, Dantos, León, Madriz, Matagalpa, Nueva Segovia, Río San Juan y Zelaya Central.

Esta distribución respeta las tres separaciones solicitadas. Es una propuesta del juego; no se presenta como la distribución oficial de la CNBS.

### Validación automatizada
La suite ahora comprueba:
- 20 equipos y dos grupos de diez.
- Separación de las tres parejas designadas.
- 76 fechas de diez partidos.
- 19 series de cuatro contra cada rival (190 emparejamientos únicos, cuatro juegos por emparejamiento).
- Dos juegos de local y dos de visitante por serie.
- 76 partidos por club y balance global de victorias/derrotas.
- Consistencia de carreras por entrada y balance de carreras anotadas/permitidas.

## Referencias de equipos participantes
- Lista de franquicias Pomares 2026: https://srpsports.com/pomares/equipos
- Convocatoria oficial Pomares 2026 y distribución regional histórica: https://beisbolgpo.net/convocatoria-oficial-campeonato-german-pomares-2026/

## Playoffs implementados
- Al terminar los 76 partidos, clasifican los tres primeros de cada grupo (seis clubes).
- Wild Card: segundo contra tercero de cada grupo, al mejor de tres.
- Semifinales: primero de cada grupo contra ganador de su Wild Card, al mejor de cinco.
- Gran Final: campeones de grupo, al mejor de siete.
- La interfaz permite iniciar la postemporada y simular cada serie completa; el motor registra ganadores y avanza las rondas.
- La postemporada aún requiere validación automatizada y prueba manual en Android.

## Formato de postemporada acordado
- Clasifican seis equipos: los tres primeros de cada grupo.
- Wild Card: segundo contra tercero de cada grupo, al mejor de tres.
- Semifinales: primer lugar de cada grupo contra el ganador de su Wild Card, al mejor de cinco.
- Gran Final: campeones de grupo, al mejor de siete.

## Representación de Las Minas
La futura plantilla ficticia de Las Minas debe reflejar de manera respetuosa la diversidad del Triángulo Minero, incluyendo nombres y apellidos plausibles de comunidades miskitas, creoles y otras comunidades de la región. No se debe inferir automáticamente la identidad de una persona por su apellido ni recurrir a estereotipos.

## Limitaciones
- Los nombres de franquicias están basados en los participantes de 2026; la lista y denominaciones para una temporada futura deben verificarse antes de etiquetarlas como oficiales.
- La distribución A/B es una propuesta para el modo carrera, no la división oficial.
- Los ratings son valores ficticios de balance.
- El motor aún no modela estadísticas individuales, rosters, alineaciones, rotaciones ni todas las reglas del béisbol.
- Los playoffs, gestión deportiva y prueba manual en navegador Android siguen pendientes.
- El formato de 76 partidos es una regla de diseño del juego, no una afirmación sobre el formato oficial del campeonato real.

## Fases siguientes
1. Completar el motor y las pruebas de simulación.
2. Implementar clasificación por grupo y desempates explícitos.
3. Validar playoffs de seis equipos con series 3/5/7 y probar el flujo completo.
4. Añadir rosters y gestión deportiva, incluida la plantilla culturalmente diversa de Las Minas.
5. Probar en Android, calibrar ratings y rendimiento, y revisar persistencia.

## Política de integración
Mantener la PR #1 abierta como borrador hasta completar pruebas funcionales, playoffs y revisión de datos. No fusionar solo porque CI pase.


## Fase 3 — plantillas
- La generación de 500 jugadores se realiza en `js/rosters.js`, separada del motor de partidos.
- Los ratings y nombres son datos ficticios de modo carrera, no estadísticas ni plantillas oficiales.
- La suite valida tamaño, distribución por rol, posiciones, edades, ratings, potencial e identificadores únicos.

## Próximos pasos
1. Integrar alineación titular, banca y orden al bate con la simulación.
2. Crear rotación de abridores y bullpen, con fatiga y disponibilidad.
3. Registrar estadísticas individuales de bateo y pitcheo por partido.
4. Revisar equilibrio de ratings y hacer prueba funcional en navegador Android.


## Fase 4 — estructura de gestión deportiva (primera entrega)
- Cada club recibe una alineación titular de nueve puestos con orden al bate inicial.
- Cinco jugadores de posición quedan como banca.
- Se genera una rotación de cinco abridores y un bullpen de seis (cinco relevistas y un cerrador).
- Se inicializa una ficha estadística individual para cada jugador.
- La interfaz muestra alineación, banca, rotación y bullpen.
- Las partidas guardadas se migran al cargar si no tienen esta estructura.
- Importante: esta entrega establece la configuración y visualización; el motor de partidos todavía no consume el orden al bate ni acredita estadísticas individuales. Eso queda para la siguiente integración, junto con fatiga y disponibilidad.

## Próximos pasos actualizados
1. Permitir editar el orden al bate y sustituir titulares desde la banca.
2. Hacer que cada aparición ofensiva use atributos del bateador y del lanzador.
3. Aplicar rotación, fatiga y uso de bullpen en el motor.
4. Registrar estadísticas reales de cada simulación individualmente.
5. Pruebas de balance y prueba funcional en Android.


## Fase 5 — estadísticas, líderes y récords (en desarrollo)

### Requisitos definidos
- Average de bateo (AVG = hits / turnos oficiales al bate) y ERA de lanzadores (carreras limpias × 27 / outs lanzados). Los innings se almacenan como outs para representar correctamente tercios de entrada.
- Estadísticas individuales de bateo: AB, H, AVG, HR, 2B, 3B, SB, RBI, R, BB y SO.
- Estadísticas individuales de pitcheo: IP, ERA, ER, hits y HR permitidos, BB, ponches, victorias, derrotas y salvamentos.
- Líderes de temporada por categoría individual, con clasificación mínima para AVG (3.1 apariciones al plato por juego del equipo) y ERA (un inning lanzado por juego del equipo).
- Estadísticas colectivas por club: AVG, hits, HR, dobles, triples, robos, carreras, ERA y récord de victorias/derrotas.
- Récords históricos individuales y colectivos, conservando titular de la marca, club, temporada y valor. Los récords históricos no se reinician al comenzar una nueva temporada.
- Los líderes de temporada se calculan con las estadísticas de la campaña actual; los récords históricos comparan campañas y se actualizan solo cuando se supera la marca.

### Primera base técnica
- Nuevo módulo `js/stats.js` con cálculos AVG/ERA/innings, agregados colectivos, ordenamiento de líderes y actualización de libro de récords.
- La carga del módulo se añadió antes del motor en `index.html`.
- La suite incluye pruebas de cálculos, líderes, agregados de equipo y persistencia de récords.
- Esta primera base todavía no acredita eventos de los partidos: el siguiente paso es conectar cada aparición al plato y cada out de pitcheo con los jugadores correspondientes. No mostrar las estadísticas como resultados reales hasta completar esa conexión.

### Pendientes inmediatos de Fase 5
1. Conectar el turno al bate y el lanzador activo a la simulación.
2. Registrar hits, HR, dobles, triples, bases robadas, BB, SO, carreras y RBI por jugador.
3. Registrar outs lanzados, carreras limpias, hits permitidos, ponches y decisiones del pitcher.
4. Integrar los líderes y las estadísticas colectivas en la interfaz.
5. Guardar y comparar récords entre temporadas; añadir pruebas de regresión y validación móvil.


## Fase 5 — integración del motor estadístico (avance)

- Cada aparición al plato utiliza al bateador de turno y enfrenta sus atributos de contacto/poder contra control, velocidad y movimiento del lanzador abridor.
- Se generan boletos, ponches, outs, sencillos, dobles, triples y cuadrangulares; los corredores avanzan y se acreditan carreras, anotadas y RBI.
- Se registran PA, AB, H, AVG derivado, BB, SO, TB, 2B, 3B, HR, R y RBI por bateador.
- Los pitchers reciben outs lanzados, ERA derivado, ER, hits y HR permitidos, boletos permitidos, ponches, victorias y derrotas.
- El conteo de juegos jugados se limita a una vez por jugador y partido; la rotación avanza tras cada partido.
- La UI incorpora tablas de líderes, estadísticas colectivas de los 20 clubes y libro de récords.
- Los récords no aceptan categorías sin muestra estadística; ERA requiere innings válidos y AVG exige clasificación por apariciones al plato.
- Las estadísticas de playoffs se aíslan para no mezclarse con los totales de temporada regular.

### Limitaciones conocidas que siguen pendientes
- El motor es una primera aproximación probabilística: no modela todavía errores defensivos, carreras no limpias, dobles matanzas, sacrificios, wild pitches, balks ni sustituciones y relevistas.
- La decisión de victoria/derrota se asigna al abridor; faltan reglas completas de salvamentos y holds.
- Las bases robadas y atrapados robando ya se registran mediante intentos de robo durante la aparición ofensiva; falta ajustar su frecuencia y validar balance estadístico.
- Faltan auditoría de balance, pruebas de persistencia/migración y validación visual en Android.
