# Estado del proyecto — Pomares Manager

Última actualización: 2026-12-11

## Objetivo
Juego de simulación y gestión del Campeonato Germán Pomares de Nicaragua, diseñado para navegador móvil.

## Fase actual: 1 — motor de béisbol y calendario largo

### Implementado en `feat/playable-foundation`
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
