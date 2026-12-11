# Estado del proyecto — Pomares Manager

Última actualización: 2026-12-11

## Objetivo
Juego de simulación y gestión del Campeonato Germán Pomares de Nicaragua, pensado para navegador móvil y Android.

## Formato de liga acordado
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
- La última CI confirmada en el historial corresponde a 17/17 pruebas en el commit `659bc9038a2082fdd3709d136ea0bf839de50a20`.
- Los commits más recientes todavía no tienen un resultado de GitHub Actions visible; no se consideran validados.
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
