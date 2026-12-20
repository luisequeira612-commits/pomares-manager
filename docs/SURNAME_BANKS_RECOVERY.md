# Bancos de apellidos — registro de recuperación

> Documento de trabajo para preservar el estado entre sesiones. **No es todavía el paquete final de 20 bancos y no debe fusionarse como implementación de rosters.** Solo se marcará un banco como completo cuando se pueda respaldar su lista exacta y su aprobación.

## Reglas acordadas
- 20 clubes: 16 no caribeños y 4 caribeños.
- Objetivo de 75 apellidos para los equipos no caribeños; los cuatro bancos caribeños conservan sus tamaños aprobados (65/75/65/55).
- Se permiten coincidencias entre equipos. No hacer nuevas sustituciones para forzar exclusividad global.
- No inventar apellidos para completar cupos ni cambiar grafías o listas aprobadas.
- Los cuatro bancos caribeños implementados en `js/caribbean-roster-names.js` (PR #312) deben permanecer intactos.
- Este trabajo documental no cambia código, rosters ni partidas guardadas.

## Estado por equipo

| Equipo | Estado de recuperación | Nota |
|---|---|---|
| Bóer | Incompleto en la transcripción disponible | Banco aprobado de 75; se conservan 74 entradas recuperadas. Falta recuperar la entrada 75 literal. No insertar “Urbina” sin evidencia. |
| Dantos | Parcial | Banco aprobado de 75 y nueve sustituciones posteriores aprobadas; falta cotejar la lista final exacta y posibles duplicados internos. |
| León | Parcial | Aprobación de 75 recordada; transcripción disponible contiene 68. No completar por inferencia. |
| Chinandega | Parcial | Aprobación recordada; transcripción disponible no permite verificar 75 entradas tras correcciones. |
| Rivas | Lista recuperada (75) | Corrección aprobada: Parodi → Crovetto. Usar la versión con Crovetto, no añadir ambos sin confirmación. |
| Granada | Lista recuperada (75) | Banco aprobado. Duplicado López corregido por Vallecillo. |
| Masaya | Lista recuperada (75) | Banco aprobado. Duplicado Abaunza corregido por Vega. Grafía Salomon (sin tilde). |
| Carazo | Pendiente de cotejo | Existe una transcripción posterior de 75, pero no se dispone aquí de evidencia primaria suficiente para certificarla como lista final aprobada. |
| Boaco | Propuesta recuperada; aprobación final pendiente | Se recuerda propuesta de 75 y cambio López → Cáceres; no certificar como aprobada sin confirmación. |
| Chontales | Lista recuperada (75) | Banco aprobado. No añadir Borge. |
| Río San Juan | Lista recuperada (75) | Banco aprobado. |
| Matagalpa | Parcial | Faltan cuatro apellidos del tramo regional; Praslin es la grafía aprobada. Castro reemplazó Amador. |
| Jinotega | Parcial | Tramo autóctono recuperado solo parcialmente; faltan cuatro entradas. |
| Estelí | Lista recuperada (75) | Banco aprobado. Grafías Asher y Hüpper; no reintroducir apellidos irlandeses eliminados. |
| Nueva Segovia | Parcial | Banco aprobado recordado; cambios aprobados Herrera → Aguirre y Espinoza → Cabrera. Falta la lista literal completa. |
| Madriz | Lista recuperada (75) | Banco aprobado. |
| Caribe Norte | Implementado | Lista fuente: `js/caribbean-roster-names.js`, clave `club-caribe-norte`; 65 apellidos. No duplicar ni modificar aquí. |
| Caribe Sur | Implementado | Lista fuente: `js/caribbean-roster-names.js`, clave `club-caribe-sur`; 75 apellidos. No duplicar ni modificar aquí. |
| Las Minas | Implementado | Lista fuente: `js/caribbean-roster-names.js`, clave `club-las-minas`; 65 apellidos. No duplicar ni modificar aquí. |
| Zelaya Central | Implementado | Lista fuente: `js/caribbean-roster-names.js`, clave `club-zelaya-central`; 55 apellidos. No duplicar ni modificar aquí. |

## Sustituciones y grafías aprobadas que deben preservarse
- Bóer/Dantos: nombres propios Managua aprobados se mantienen sin cambios.
- Dantos: Ruiz → Torres; Vargas → Hernández; Medina → Dávila; Rojas → Castillo; Jiménez → Cruz; Mena → Ramírez; Orozco → Silva; Pineda → Rivera; Amador → Jarquín.
- Rivas: Parodi → Crovetto.
- Granada: duplicado López → Vallecillo.
- Masaya: duplicado Abaunza → Vega; Salomon sin tilde.
- Matagalpa: Amador → Castro; Praslin (no “Choiseul-Praslin”).
- Nueva Segovia: Herrera → Aguirre; Espinoza → Cabrera.
- Chinandega: eliminar duplicación interna de Gasteazoro/Venerio según la versión aprobada; verificar el listado final antes de cerrar.
- Boaco: propuesta de cambio López → Cáceres, pendiente de confirmación inequívoca.

## Próximos pasos de recuperación
1. Recuperar las listas literales faltantes: Bóer, Dantos, León, Chinandega, Carazo, Boaco, Matagalpa, Jinotega y Nueva Segovia.
2. Cotejar cada lista con su aprobación y contar entradas sin deduplicar silenciosamente.
3. Cuando los 20 bancos estén completos y verificados, ampliar este documento con las listas exactas de los 20 equipos y abrir un PR final claramente separado de este registro de recuperación.

## Referencias del repositorio
- PR #312: bancos caribeños implementados en `js/caribbean-roster-names.js`.
- PR #313: investigación regional; contiene candidatos y fuentes, no sustituye la aprobación de los bancos.


## Corrección de auditoría (2026-12-20)
- **Carazo NO está confirmado como banco aprobado.** Una lista de 75 que apareció en una respuesta conversacional no tiene respaldo suficiente de aprobación literal. No usarla como fuente ni copiarla al banco definitivo. Estado correcto: investigación/depuración; lista aprobada no recuperada.
- **León y Chinandega NO estaban cerrados como bancos definitivos** en el historial revisado: seguían en depuración. Las cifras de 75 mencionadas en resúmenes no sustituyen la aprobación del listado literal.
- **Matagalpa, Jinotega y Nueva Segovia** seguían en investigación/propuesta respecto de los apellidos extranjeros y no tenían banco definitivo verificable en el historial consultado. Mantener sus correcciones puntuales aprobadas, pero no marcar el banco entero como cerrado.
- La transcripción anterior de este documento que marcaba como “banco aprobado” Carazo, León o Chinandega debe interpretarse corregida por esta auditoría. No reutilizar listas reconstruidas.

## Bancos cuyo listado completo sí está recuperado en el registro de trabajo
Los siguientes listados de 75 se conservan en el resumen de trabajo como bancos aprobados. Se debe trasladar su contenido literal al documento final sin cambiar grafías ni orden:
- Rivas (con Crovetto en lugar de Parodi).
- Granada (con Vallecillo como sustitución del López duplicado).
- Masaya (con Vega como sustitución del Abaunza duplicado; “Salomon” sin tilde).
- Chontales (sin Borge).
- Río San Juan.
- Estelí (con Asher y Hüpper; sin los apellidos irlandeses descartados).
- Madriz.

## Regla de estado
No marcar un equipo como “aprobado completo” basándose solo en una cantidad declarada, un resumen automático o una lista reconstruida. Se requiere el listado literal completo y evidencia de aprobación del usuario.
