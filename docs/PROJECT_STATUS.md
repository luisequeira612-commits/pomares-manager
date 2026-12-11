# Estado del proyecto — Pomares Manager

Última actualización: 2026-12-11

## Objetivo
Construir un juego de simulación y gestión del Campeonato Germán Pomares de Nicaragua, usable desde navegador móvil.

## Fase actual: 1 — motor de béisbol y validación

### Implementado en la rama `feat/playable-foundation`
- Interfaz web adaptable a pantallas pequeñas.
- Selección de club y guardado local de partida.
- Calendario provisional round-robin de 20 equipos, 19 jornadas y 190 partidos.
- Simulación por medias entradas, con tres outs, corredores, hits, dobles, triples, jonrones y bases por bolas.
- Entradas extras y finalización por ventaja local / walk-off.
- Clasificación, balance de victorias/derrotas y carreras anotadas/permitidas.
- Pruebas automáticas Node.js ejecutadas mediante GitHub Actions.

### Validación automatizada
- 19 jornadas con 10 partidos cada una.
- Cada equipo juega una vez por jornada.
- No se repiten enfrentamientos en la vuelta.
- Temporada completa: 19 partidos por equipo, 190 victorias y 190 derrotas contabilizadas en conjunto.
- La suma de carreras del marcador por entradas coincide con el resultado final.
- El total de carreras anotadas por todos los clubes coincide con el total de carreras permitidas.

## Limitaciones conocidas
- Los clubes, nombres, ratings y temporada 2027 son datos provisionales; no deben presentarse como registro oficial.
- El motor aún no reproduce todas las reglas del béisbol federado ni modela estadísticas completas de bateadores y lanzadores.
- No hay plantillas reales, alineaciones, rotaciones, lesiones, desarrollo de jugadores ni playoffs.
- Falta prueba manual de la interfaz en navegador Android y calibración estadística con datos históricos.
- El calendario de 19 jornadas es una estructura técnica inicial, no el calendario oficial del campeonato.

## Fases siguientes
1. Completar y probar las reglas del motor, estadísticas de equipo e individuales.
2. Verificar clubes, formato y calendario del Germán Pomares con fuentes fiables.
3. Implementar plantillas, alineaciones, rotaciones y gestión deportiva.
4. Añadir playoffs, persistencia robusta, pruebas móviles y balance final.

## Política de integración
La PR #1 permanece abierta como borrador hasta completar revisión funcional y aclarar los datos oficiales. No fusionar solo porque las pruebas automatizadas pasen.
