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
- Temporada provisional de prueba: 19 partidos por equipo, 190 victorias y 190 derrotas contabilizadas en conjunto.
- La suma de carreras del marcador por entradas coincide con el resultado final.
- El total de carreras anotadas por todos los clubes coincide con el total de carreras permitidas.
- La suite ampliada del workflow 48757034106 terminó correctamente (Node.js `node --test`).

## Formato de campeonato acordado para la siguiente iteración

Este es el formato objetivo aprobado para el diseño; todavía no está implementado en el motor:

- 20 equipos divididos en dos grupos de 10.
- Temporada regular de 76 partidos por equipo.
- Cada equipo juega una serie de cuatro partidos contra cada uno de los otros 19 equipos: 19 series x 4 juegos = 76.
- Los dos grupos organizan la clasificación, pero el calendario es intergrupal: todos se enfrentan a todos.
- Clasifican seis equipos: los tres primeros de cada grupo.
- Wild Card: segundo contra tercero de cada grupo, al mejor de tres.
- Semifinales: primer lugar de cada grupo contra el ganador de su Wild Card, al mejor de cinco.
- Gran Final: campeones de grupo, al mejor de siete.

### Restricciones para formar los grupos
Los siguientes clubes deben quedar separados:
- Bóer y Dantos (ambos de Managua).
- Costa Caribe Sur y Costa Caribe Norte.
- Las Minas y Zelaya Central.

Distribución inicial sugerida por el usuario:
- Grupo A: Bóer, Costa Caribe Sur, Las Minas.
- Grupo B: Dantos, Costa Caribe Norte, Zelaya Central.

Los otros 14 clubes deberán distribuirse después de confirmar la lista oficial de participantes y buscando equilibrio competitivo. Los nombres actuales en el código son provisionales y no equivalen todavía a esta composición.

## Representación de Las Minas
Las Minas representa el Triángulo Minero de la Costa Caribe. Al crear su plantilla ficticia, debe incluir diversidad cultural y apellidos plausibles de comunidades miskitas, creoles y otras comunidades de la región. Evitar asignar una identidad étnica automáticamente a una persona solo por su apellido, y evitar caricaturas: los nombres deben ser respetuosos y variados. La plantilla final debe distinguirse de la de otros clubes y no usar una lista repetitiva de estereotipos.

## Limitaciones conocidas
- Los clubes, nombres, ratings y temporada 2027 son datos provisionales; no deben presentarse como registro oficial.
- El calendario de 19 jornadas sigue siendo únicamente la estructura técnica inicial y deberá sustituirse por el formato objetivo de 76 partidos.
- El motor aún no reproduce todas las reglas del béisbol federado ni modela estadísticas completas de bateadores y lanzadores.
- No hay plantillas reales, alineaciones, rotaciones, lesiones, desarrollo de jugadores ni playoffs.
- Falta prueba manual de la interfaz en navegador Android y calibración estadística con datos históricos.
- La lista oficial de clubes, la distribución de grupos y el formato oficial de la temporada deben validarse antes de etiquetar datos como oficiales.

## Fases siguientes
1. Completar y probar las reglas del motor, estadísticas de equipo e individuales.
2. Verificar clubes y datos oficiales; reemplazar el calendario provisional por 76 partidos en 19 series de cuatro.
3. Definir los dos grupos respetando las separaciones solicitadas y completar la composición de diez clubes por grupo.
4. Implementar plantillas, alineaciones, rotaciones y gestión deportiva; crear una plantilla culturalmente diversa y respetuosa para Las Minas.
5. Añadir playoffs, persistencia robusta, pruebas móviles y balance final.

## Política de integración
La PR #1 permanece abierta como borrador hasta completar revisión funcional y aclarar los datos oficiales. No fusionar solo porque las pruebas automatizadas pasen.
