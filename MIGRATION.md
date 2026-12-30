# Migración gradual a TypeScript — Pomares Manager

## Estado general

- Fase actual: **6 — Descomposición gradual de engine.js**.
- Estado: fases 0–5 fusionadas; fase 6 en ejecución en una rama independiente.
- Rama base inspeccionada: `main`.
- Commit base inspeccionado para fase 6: `f8f2a81ddf7b7289d5e777107916761be74aa6db`.
- Arquitectura objetivo: TypeScript compilado a JavaScript clásico, sin módulos ES ni bundler.
- Regla de trabajo: una fase por PR; nunca commits directos a `main`; detenerse al abrir cada PR hasta revisión/merge.

## Diagnóstico de la base actual

### Estructura y ejecución

- Aplicación JavaScript vanilla, PWA estática publicada en GitHub Pages.
- `index.html` carga scripts clásicos con `defer` y orden explícito.
- Los principales scripts encapsulan implementación en IIFE y publican APIs en `window`.
- Interfaces globales verificadas: `PM_CONFIG`, `PM_DATA`, `PM_STATS`, `PM_ATTENDANCE`, `PM_ENGINE`; hay otros globales de configuración, plantillas y subsistemas.
- `js/engine.js`: 3.257 líneas (aprox. 296.5 KB de texto en la inspección); concentra simulación, economía, mercado, managers, calendario, desarrollo, Gamecast y persistencia.
- `js/ui.js`: 815 líneas (aprox. 125 KB); contiene interfaz, interacción y flujo de importación/exportación.
- `js/engine/attendance.js` ya está separado y expone `PM_ATTENDANCE`.
- `js/stats.js` ya está separado y expone `PM_STATS`.
- La fase 1 añadió `package.json`, `tsconfig.json`, TypeScript 6.0.3 y verificación de JS generado en CI.
- La carpeta `tests/` contiene 12 archivos de pruebas Node, incluyendo una suite extensa de motor y pruebas de navegador.

### Orden de carga comprobado

`config.js` → `data.js` → `facilities-config.js` → `roster-surname-banks.js` → `rosters.js` → `stats.js` → `engine/attendance.js` → `engine.js` → subsistemas de staff/U23/mercado/noticias/managers → `ui.js` → navegación y UI complementaria.

Este orden es contrato de ejecución. La migración no debe introducir imports/exports ES, cambiar el orden de carga ni eliminar las APIs globales.

### Persistencia y compatibilidad

- Clave principal: `pomares-manager-v1`.
- Formato de guardado: `version: 2`.
- Guardado en localStorage mediante `PM_ENGINE.save`; lectura mediante `PM_ENGINE.load`.
- La validación previa se expone mediante `saveStatus`.
- Exportación: JSON del estado completo.
- Importación: valida versión, temporada, 20 equipos, IDs de jugadores, calendario, enfrentamientos, localías y sesiones Gamecast; realiza respaldo previo en `pomares-manager-import-backup-v1`.
- Existe saneamiento de sesiones y recuperación ante cuota de almacenamiento agotada.
- No cambiar la clave, el formato 2 ni la semántica de carga/importación durante la migración. Cualquier futura evolución del formato requiere una migración de datos explícita y pruebas específicas.

### Aleatoriedad

La inspección de `engine.js` encontró 41 llamadas a `Math.random()`. La centralización debe ser una fase independiente, con comparación determinista y sin alterar el comportamiento predeterminado ni las probabilidades.

### PWA y despliegue

- `sw.js` mantiene una lista explícita `CORE_ASSETS` y un `CACHE_NAME`.
- `index.html` declara el orden de scripts publicados.
- El workflow de Pages copia `index.html`, `manifest.json`, `sw.js`, `css/`, `js/` y `assets/` a `_site`.
- Cada cambio que afecte archivos publicados debe revisar tanto la lista del service worker como la versión de caché y las referencias/carga en `index.html`.

## Estado de pruebas de referencia

En el commit base `7c624ff261c083b434fa796cef6d1f88be7700af`, GitHub Actions informa como exitosos:

- Engine tests and ratings report: ejecuta `node --test` en main.
- Validate Gamecast save handling.
- Gamecast browser regression.
- Deploy playable preview.

El workflow de motor usa Node.js 22. En PR ejecuta una suite enfocada que excluye dos casos largos de simulación de diez temporadas; en main y ejecución manual ejecuta la suite completa.

Limitación de esta fase: no se ejecutó `node --test` dentro de un checkout local de esta sesión. La referencia de pruebas se obtuvo de los resultados de CI asociados exactamente al commit base indicado. Antes de cambios de código, se debe volver a comprobar el estado de CI del HEAD vigente.

## Plan de migración

Cada fase se implementará en un PR independiente. No avanzar a la siguiente fase hasta que la anterior esté revisada y aceptada.

1. **Infraestructura TypeScript:** añadir `package.json`, `tsconfig.json`, TypeScript fijado como dependencia de desarrollo y CI para compilar y verificar que el JavaScript generado está sincronizado. Configuración inicial con `allowJs`, `checkJs: false`, `strict`, salida a `js/` y fuentes en `src/`. Sin bundler y sin módulos ES.
2. **Tipos del dominio:** definir tipos a partir de las estructuras reales para Player, Team, SaveState, GameSession, Manager, Schedule, Staff, Academy, Facilities y Finance. Activar comprobación gradual en archivos pequeños con `// @ts-check`; evitar `any` y no usar `@ts-ignore` como solución general.
3. **Protección del guardado:** modelar el formato version 2 y cubrir load/import con pruebas de JSON dañado, estructuras parciales, sesiones inválidas, datos antiguos válidos y rollback/backup. Mantener compatibilidad con partidas existentes.
4. **Primeros archivos TypeScript:** migrar `js/engine/attendance.js` y `js/stats.js` a `src/` y generar sus equivalentes en `js/`; conservar APIs globales y equivalencia funcional.
5. **Generador aleatorio:** centralizar las llamadas aleatorias detrás de un generador que admita semilla. El modo normal debe conservar la fuente y distribución actuales; las pruebas podrán inyectar semillas.
6. **Descomposición de engine.js:** extraer responsabilidades por PR y sin cambiar reglas: finanzas, mercado, managers, calendario, desarrollo y simulación. Cada extracción preserva orden y globales clásicos.
7. **Resto de módulos e interfaz:** migrar staff, managers y U23; dejar `ui.js` para el final, después de estabilizar los contratos de dominio y motor.
8. **Evaluación Rust + WASM (solo documentación):** medir simulación de partidos y temporadas, identificar cuellos de botella, decidir si Rust aporta una mejora medible, proponer límites de extracción y el contrato de comunicación con TypeScript. No introducir WASM sin evidencia.

## Riesgos y controles

- **Riesgo principal:** las estructuras globales son dinámicas y están acopladas por orden de carga. Mitigación: declaraciones globales explícitas y pruebas de integración.
- **Guardados históricos:** los saves reales pueden contener campos opcionales/antiguos. Mitigación: tipos tolerantes donde corresponda, normalización explícita y fixtures reales.
- **Generación:** compilar TS no debe cambiar semántica, orden, compatibilidad de navegador ni formato de scripts.
- **Service worker:** archivos JS generados desactualizados o no cacheados pueden romper despliegue/offline. Mitigación: CI de generación y revisión de `CORE_ASSETS`/caché.
- **Migración del motor:** evitar refactors de reglas y tipado en el mismo PR que una extracción.
- **Pruebas:** distinguir suite completa de pruebas enfocadas de PR; no declarar pruebas locales ejecutadas si solo hay resultados de CI.
- **Rust/WASM:** posponer la decisión hasta tener mediciones reproducibles y una interfaz estable.

## Cómo validar manualmente después de fases con cambios

1. Abrir la PWA online y comprobar que inicia sin errores.
2. Crear una partida nueva, jugar y simular jornadas.
3. Guardar, recargar y verificar que temporada, jornada, equipos, plantillas, estadísticas y Gamecast continúan.
4. Exportar JSON, importar el archivo y comprobar que se conserva el progreso y se crea el respaldo.
5. Repetir en modo offline después de instalar/actualizar la PWA.
6. Probar datos dañados/compatibilidad usando fixtures automatizados; no manipular el único guardado del usuario.

## Registro de avance

### Fase 0 — completada como diagnóstico

- Confirmados los tamaños y rutas reales de los archivos principales.
- Confirmado el orden de carga y las APIs globales relevantes.
- Confirmados clave y versión del guardado, y flujo de importación/exportación.
- Revisados workflows, suite de pruebas y resultados de CI del commit base.
- No se modificó lógica, configuración, diseño ni datos del juego.
- Siguiente paso, tras revisión de este PR: **Fase 1 — infraestructura TypeScript**.


## Fase 1 — plan de ejecución (registrado al inicio)

**Rama:** `migration/phase-1-typescript-infrastructure`  
**Base:** `696319660d6ed158e1f211ae0f8e546685fdedbc` (merge de la fase 0).  
**Alcance:** infraestructura y verificación; no migrar código de juego en esta fase.

### Cambios previstos

1. Añadir `package.json` con scripts explícitos para compilar/verificar TypeScript y una versión exacta de TypeScript como dependencia de desarrollo.
2. Añadir `tsconfig.json` con `allowJs: true`, `checkJs: false`, `strict: true`, `rootDir: src` y `outDir: js`. Incluir solo fuentes TypeScript bajo `src/`; el JavaScript legado seguirá fuera del chequeo estricto hasta fases posteriores.
3. Crear el esqueleto mínimo de `src/` con declaraciones de tipos sin salida JavaScript ni cambios en los scripts publicados.
4. Integrar la compilación TypeScript en el workflow de pruebas existente, manteniendo Node.js 22 y la suite actual. La compilación debe generar los JS futuros en `js/` y CI debe fallar si la generación deja diferencias sin confirmar.
5. No introducir bundler, imports/exports de módulos ES, ni alterar `index.html`, `sw.js`, reglas, probabilidades, balance, UI o persistencia.

### Validación prevista

- Comprobar el estado de CI del commit base antes de modificar workflows.
- Ejecutar la verificación TypeScript y la suite de pruebas existente antes y después cuando el entorno lo permita; distinguir resultados locales de resultados de GitHub Actions.
- En el PR, comprobar todos los workflows y verificar que el código generado está sincronizado.
- Si el CI de referencia revela una falla preexistente, documentarla sin corregirla dentro de esta fase.

### Criterio de cierre

Un PR independiente contra `main`, con solo configuración, infraestructura de tipos y CI. No fusionar ni iniciar la fase 2 automáticamente; detenerse para revisión.

### Registro de ejecución

- Plan registrado antes de modificar la configuración de TypeScript.
- Estado de ejecución y resultados de pruebas: pendiente.


## Fase 1 — cierre

- PR #342 fusionado mediante squash en `main`.
- Commit de fusión: `d0d52393e8c5e66caf6e964a4d7f33eb5fcee49f`.
- Los workflows del PR finalizaron correctamente, incluida la compilación TypeScript y la comprobación del JS generado.
- Se mantiene la arquitectura de scripts clásicos, sin bundler ni módulos ES.

## Fase 2 — plan de ejecución (registrado antes de los cambios de código)

**Rama:** `migration/phase-2-domain-types`  
**Base:** rama `main` después de fusionar la fase 1.  
**Alcance:** contratos de tipos del dominio basados en las estructuras observadas en los generadores y normalizadores existentes, más comprobación gradual de dos archivos pequeños. No migrar lógica del motor ni modificar comportamiento.

### Cambios previstos

1. Ampliar las declaraciones de tipos con los contratos observados para `Player`, `Team`, `SaveState`, `GameSession`, `Manager`, `Schedule`, `Staff`, `Academy`, `Facilities` y `Finance`.
2. Representar como opcionales los campos que se incorporan mediante normalización, migraciones de guardado o subsistemas cargados después; no asumir que todos los saves históricos contienen todos los campos.
3. Añadir un proyecto de chequeo JavaScript sin emisión (`tsconfig.checkjs.json`) y activar `// @ts-check` únicamente en `js/data.js` y `js/config.js`, que son fuentes pequeñas y con contratos estables.
4. Integrar el chequeo gradual en los scripts npm y CI, sin cambiar los archivos publicados ni el orden de carga.
5. No introducir `any`, `@ts-ignore`, cambios de reglas, balance, probabilidades, guardados, importación ni UI. Si el chequeo descubre una incompatibilidad de código, documentarla y no corregir lógica fuera del alcance de esta fase.

### Validación prevista

- Confirmar que los workflows del commit base terminan correctamente antes de cerrar la fase.
- Ejecutar `npm run typecheck`, el nuevo chequeo de JavaScript, `npm run check:generated` y la suite de pruebas por CI.
- Distinguir las pruebas enfocadas del PR de la suite completa en `main`; no declarar pruebas locales ejecutadas si no hubo checkout local.
- Verificar que no hay cambios en `js/`, `index.html` ni `sw.js` salvo las directivas de chequeo solicitadas en los dos archivos pequeños (que no alteran su salida funcional).

### Criterio de cierre

Un PR independiente contra `main` que contenga solo tipos, configuración de chequeo y documentación. No fusionar ni comenzar fase 3 automáticamente; detenerse para revisión.

### Registro de ejecución

- Plan de fase 2 registrado antes de modificar código.
- Añadido `src/types/domain.d.ts` con contratos observados para Player, Team, SaveState, GameSession, Manager, Schedule, Staff, Academy, Facilities y Finance.
- Los campos de subsistemas y datos normalizados se marcan opcionales cuando pueden faltar en saves antiguos; se evita forzar un estado moderno completo sobre el formato version 2.
- Añadido `tsconfig.checkjs.json` como proyecto sin emisión para comprobar JavaScript legado de forma gradual.
- Activado `// @ts-check` únicamente en `js/data.js` y `js/config.js`; no se han alterado sus expresiones ni su comportamiento.
- Añadidos los scripts `typecheck:legacy` y `typecheck:all`, y un paso de CI para ejecutar el chequeo gradual.
- No se modificaron `engine.js`, Gamecast, guardados/importación, `index.html`, `sw.js`, CSS ni probabilidades. No se generó JS nuevo desde las declaraciones.
- Primera ejecución del chequeo gradual detectó parámetros implícitamente `any` en callbacks de configuración y una inferencia demasiado amplia de la tupla de equipos; se añadieron anotaciones JSDoc/tupla explícitas, sin cambiar expresiones ni resultados. Una segunda ejecución señaló que la anotación de la tupla debía envolver el arreglo de entrada y no el resultado del `.map()`; se ajustó su ubicación.
- No se ejecutaron pruebas localmente en esta sesión; la validación se delega a los workflows del PR. Resultado pendiente.


## Fase 2 — cierre

- PR #343 fusionado mediante squash en `main`.
- Commit de fusión: `a794d3306d6b50d6555dbb15dbdd01cb9864d57c`.
- CI del PR: compilación y verificación de JS generado, chequeo estricto gradual, pruebas enfocadas, validación de guardados Gamecast y regresión de navegador aprobados.
- La fase 2 no modificó reglas del juego, persistencia ni archivos publicados.

## Fase 3 — plan de ejecución (registrado antes de los cambios de código)

**Rama:** `migration/phase-3-save-protection`  
**Base:** `a794d3306d6b50d6555dbb15dbdd01cb9864d57c` (`main` después de fusionar la fase 2).  
**Alcance:** endurecer contratos y pruebas de persistencia/importación sin cambiar el formato version 2 ni el comportamiento de partidas válidas.

### Diagnóstico específico

- `PM_ENGINE.saveStatus()` clasifica ausencia, JSON corrupto, estructura inválida y almacenamiento ilegible.
- `PM_ENGINE.load()` valida parcialmente el contenedor y normaliza/migra datos; captura excepciones y devuelve `null`.
- `PM_ENGINE.sanitizeGameSessions()` descarta sesiones Gamecast inválidas; `validateGameSessions()` verifica su estructura.
- La UI contiene un validador de importación independiente y realiza backup bajo `pomares-manager-import-backup-v1` antes de reemplazar el estado.
- Ya existen pruebas para JSON corrupto, estructura inválida, bloqueo de guardado automático, importación y respaldo, además de regresiones de sesiones Gamecast. La fase ampliará los casos de datos parciales/históricos y fallos de almacenamiento, evitando duplicar pruebas de forma superficial.

### Cambios previstos

1. Añadir tipos de frontera para el JSON externo y el estado de guardado version 2: datos desconocidos al entrar, estado validado después de comprobar estructura; no confiar en casts ni usar `any`.
2. Alinear el contrato de `saveStatus`, `load`, saneamiento de sesiones y validación de importación con los resultados reales, manteniendo la API global clásica.
3. Añadir fixtures de guardados válidos antiguos (incluido calendario legado de 76 jornadas y campos opcionales ausentes), estados parciales, sesiones Gamecast inválidas y estructuras corruptas.
4. Cubrir fallos de lectura/escritura, JSON corrupto y rollback/backup ante importación fallida; comprobar que los datos originales no se sobrescriben ni se pierde el progreso.
5. Verificar explícitamente que la clave `pomares-manager-v1`, `version: 2`, el backup `pomares-manager-import-backup-v1` y la semántica de migración se mantienen.
6. Si el validador de importación requiere ajustes para hacer cumplir estas garantías, limitar los cambios a la frontera de persistencia; no modificar reglas de juego, simulación ni UI visual.
7. Actualizar CI para ejecutar los tests nuevos en el conjunto enfocado y mantener la suite completa en main.

### Límites

- No cambiar la forma del save ni introducir una versión nueva.
- No reescribir ni reestructurar `load()` completo salvo necesidad demostrada por una prueba reproducible.
- No alterar normalizadores de juego, reglas, probabilidades, estadísticas, orden de scripts, `index.html` ni `sw.js`.
- No modificar ni borrar guardados reales del usuario; las pruebas usarán almacenamiento simulado y fixtures aislados.
- Cualquier defecto preexistente que no sea necesario para proteger la frontera se documentará en lugar de ampliarse el alcance.

### Validación prevista

- Confirmar CI completo del commit base antes de tocar código.
- Ejecutar pruebas focalizadas y suite completa en GitHub Actions; distinguir resultados de PR y main.
- Comprobar `npm run typecheck:all`, `npm run check:generated`, sintaxis de PWA y regresiones de Gamecast.
- Revisar el diff para asegurar que no se cambió la clave, el formato ni el comportamiento de partidas válidas.
- No afirmar pruebas locales ejecutadas si no hubo checkout local.

### Criterio de cierre

Un PR independiente contra `main`, con documentación, contratos y pruebas/cambios mínimos de persistencia. No fusionar ni iniciar fase 4 automáticamente; detenerse para revisión.

### Registro de ejecución

- Plan registrado antes de modificar contratos o pruebas. Implementación y validación completadas; PR #344 abierto para revisión.

- Registrado el plan de fase 3 en `MIGRATION.md` antes de modificar contratos o pruebas.
- Añadida la unión discriminada `SaveStatus`, el contrato `SaveBackupEnvelope` y el alias `UntrustedSaveData = unknown`; no se usan `any` ni casts para representar JSON externo.
- Ampliada la suite de `tests/engine.test.cjs` con siete casos: partida histórica de 76 jornadas y campos opcionales ausentes, descarte de Gamecast dañado sin perder la liga, almacenamiento ilegible sin escrituras, importación de calendario antiguo/rechazo de plantilla parcial, orden de backup/rollback, ciclo de guardado con clave/version estables y fallo de escritura sin sobrescritura.
- Los nuevos tests usan almacenamiento simulado; no acceden a datos reales del usuario.
- No se modificó lógica de simulación, formato de guardado, clave localStorage, backup, UI, `index.html` ni `sw.js`.
- La suite completa del commit base `a794d3306d6b50d6555dbb15dbdd01cb9864d57c` terminó correctamente en GitHub Actions (run #3569); también aprobaron los workflows de Gamecast y despliegue.
- No se ejecutaron pruebas localmente; los resultados se informarán desde GitHub Actions.

- PR #344: `https://github.com/luisequeira612-commits/pomares-manager/pull/344`, head final validado: `a8a3144862028efca4596a7f23c7abc9d45acc88`.
- `Engine tests and ratings report` run #3573: éxito; compilación/verificación TypeScript, chequeo estricto legado, sintaxis y **547/547 pruebas enfocadas aprobadas**.
- `Gamecast browser regression` run #1076: éxito.
- `Validate Gamecast save handling` run #69: éxito.
- Cloudflare Pages preview: éxito.
- Base `main` commit `a794d3306d6b50d6555dbb15dbdd01cb9864d57c`: suite completa run #3569 y workflows Gamecast/despliegue aprobados.
- Una ejecución inicial del PR falló por el test preexistente de partido administrado (subtest 176, acceso a `id` de un corredor nulo); una reejecución posterior y la ejecución final del head actual aprobaron. No se cambió esa lógica ajena a la fase.
- No se ejecutaron pruebas localmente; todos los resultados anteriores corresponden a GitHub Actions.


## Fase 4 — plan de ejecución (registrado antes de los cambios de código)

**Rama:** `migration/phase-4-attendance-stats-typescript`  
**Base:** `dfb4cce79245c60e024a13c33389fddda167df3e` (`main` después de fusionar la fase 3).  
**Alcance:** migrar únicamente los dos scripts pequeños ya aislados, preservando sus APIs globales y el orden clásico de carga.

### Diagnóstico y referencia

- `js/engine/attendance.js` publica `PM_ATTENDANCE` mediante una IIFE y contiene tres factores puros: capacidad, precio y popularidad.
- `js/stats.js` publica `PM_STATS` y contiene agregación de estadísticas, elegibilidad/clasificación y actualización de récords.
- `index.html` carga `js/stats.js` antes de `js/engine/attendance.js`; `sw.js` incluye ambos recursos. Las rutas y el orden deberán permanecer idénticos.
- La base exacta de esta fase es `dfb4cce79245c60e024a13c33389fddda167df3e`. GitHub Actions completó correctamente los workflows de motor (run #3575), validación de guardados Gamecast (#71) y regresión de navegador (#1078).

### Cambios previstos

1. Mover el código fuente de ambos scripts a `src/` como `src/stats.ts` y `src/engine/attendance.ts`; compilar los equivalentes a las rutas actuales `js/stats.js` y `js/engine/attendance.js`.
2. Mantener envolturas IIFE, `window.PM_STATS`, `window.PM_ATTENDANCE`, el alias `globalThis.PM_ATTENDANCE` existente, y el mismo conjunto de métodos/constantes expuestos.
3. Tipar parámetros, filas, métricas, agregaciones y contratos globales a partir del uso real y de los fixtures de pruebas. Mantener estricta la compilación sin `any`, `@ts-ignore` ni conversiones opacas como atajos.
4. Añadir las declaraciones globales mínimas necesarias en `src/types`; evitar endurecer los modelos de dominio más allá de lo que estos dos módulos necesitan.
5. Mantener sin cambios los cálculos, criterios de elegibilidad, ordenamientos, textos de récords, manejo de valores ausentes y resultados numéricos. Si el tipado descubre una ambigüedad, modelarla sin modificar el comportamiento.
6. Ampliar o reutilizar pruebas Node para factores de asistencia y estadísticas; comparar los resultados públicos antes/después con los casos existentes.
7. Como la salida JS conserva exactamente los nombres y rutas ya publicadas, no se prevé modificar `index.html` ni `sw.js`; confirmar esta condición en el diff. Añadir chequeo de sintaxis y compilación generada en CI si hace falta.

### Límites

- No modificar `engine.js`, reglas del juego, probabilidades, balance, persistencia, UI ni el formato de guardado.
- No alterar el orden de carga, nombres de API globales, rutas publicadas ni caché PWA.
- No aprovechar la migración para corregir posibles defectos funcionales preexistentes; registrarlos por separado.
- No afirmar pruebas locales ejecutadas si la validación ocurre exclusivamente en GitHub Actions.

### Validación prevista

- Confirmar los tres workflows de referencia del commit base antes de implementar.
- Ejecutar `npm run typecheck`, `npm run check:generated`, `npm run typecheck:legacy`, sintaxis de ambos JS emitidos y la suite de tests en GitHub Actions.
- Verificar equivalencia de exports globales, ausencia de cambios en `index.html`/`sw.js` y ausencia de diferencias funcionales en tests de asistencia/estadísticas.
- Revisar el SHA exacto del head del PR y todos los workflows asociados antes de solicitar revisión.

### Criterio de cierre

Un PR independiente contra `main` con fuentes TypeScript, JS generado, tipos mínimos, pruebas y este registro documental. No fusionar ni iniciar fase 5 automáticamente; detenerse para revisión.

### Registro de ejecución

- El plan de fase 4 quedó registrado en `MIGRATION.md` en la rama de trabajo antes de modificar fuentes o pruebas.
- Implementación y validación: fuentes migradas y pruebas locales focalizadas aprobadas; pendiente la validación del CI con TypeScript 6.0.3.

- Migrados `js/engine/attendance.js` y `js/stats.js` a `src/engine/attendance.ts` y `src/stats.ts`; las salidas se mantienen en las rutas publicadas existentes.
- Añadidos contratos estrictos para los tres factores de `PM_ATTENDANCE` y la API `PM_STATS`, con tipos locales para equipos, jugadores, estadísticas, splits y récords. No se introdujeron `any` ni `@ts-ignore`.
- Se fijó `alwaysStrict: false` en el compilador para no añadir accidentalmente modo estricto al script clásico de estadísticas, que no lo tenía; el IIFE de asistencia conserva su propio `"use strict"` original.
- Añadidas dos pruebas de asistencia para límites, valores de referencia y entradas no numéricas. Las nueve pruebas estadísticas existentes se mantuvieron sin cambios.
- CI ahora comprueba la sintaxis de los dos JS emitidos. No fue necesario modificar `index.html` ni `sw.js`: rutas, caché y orden de carga permanecen intactos.
- Validación local: compilación con TypeScript 5.8.3 disponible en el entorno, `node --check` para ambos JS y 11/11 casos focalizados de asistencia/estadísticas aprobados. El entorno no permite ejecutar la versión fijada 6.0.3 ni la suite completa del repositorio; eso queda a cargo de GitHub Actions.
- No se modificaron `engine.js`, simulación, economía, persistencia, interfaz, reglas ni probabilidades.


## Fase 5 — plan de ejecución: generador aleatorio centralizado

**Rama:** `migration/phase-5-seeded-rng`  
**Base:** `a96775f9427cb42c55e01dabcc03fb0289dc6195` (`main` después de fusionar la fase 4).  
**Alcance:** centralizar las 41 llamadas a `Math.random()` de `js/engine.js` sin cambiar la semántica de simulación ni la distribución aleatoria normal.

### Diagnóstico

- `js/engine.js` contiene 41 invocaciones a `Math.random()` en generación de jugadores, academia, decisiones de partido, lesiones, lanzamientos, desempates y Derby.
- Las pruebas existentes sustituyen directamente `Math.random`; la ruta predeterminada debe continuar consultando `Math.random()` dinámicamente para preservar esa compatibilidad.
- El motor se carga como script clásico con `defer`, publica `window.PM_ENGINE` y no usa módulos ES.
- La app usa una caché PWA versionada; cualquier nuevo script requiere orden de carga y caché explícitos.
- La suite completa de referencia del commit base registró 548/549 pruebas aprobadas. La única falla fue el test preexistente de partido administrado con corredor en primera (subtest 178, lectura de `id` nulo). Se solicitó repetir el job fallido antes de validar la base como estable. Este defecto queda fuera del alcance.

### Cambios previstos

1. Añadir un script clásico pequeño `js/random.js` y su fuente TypeScript `src/random.ts`, que publique `window.PM_RANDOM` (y el alias global necesario), sin introducir módulos ni dependencias.
2. Proporcionar una función `next()` cuya ruta predeterminada invoque `Math.random()` en cada llamada; no capturar una referencia al cargar el script, para que los tests actuales sigan pudiendo sustituirla.
3. Añadir una API de semilla explícita y reversible para pruebas: PRNG determinista, validación de semillas y restauración del modo predeterminado. Definir claramente el comportamiento para semilla cero, valores no enteros y entradas inválidas.
4. Sustituir exactamente las 41 invocaciones del motor por `PM_RANDOM.next()`, conservando el orden y el número de consumos, incluidos los valores por defecto de parámetros y ramas condicionales.
5. Añadir tipos estrictos, compilar JS a `js/random.js` y mantener `check:generated`; sin `any`, `@ts-ignore` ni casts opacos.
6. Cargar `js/random.js` antes de `js/engine.js` en `index.html`, incorporarlo a `CORE_ASSETS` y cambiar `CACHE_NAME` en `sw.js`.
7. Añadir pruebas de secuencia reproducible para la misma semilla, secuencias distintas para semillas distintas, rango `[0,1)`, restauración tras excepciones, compatibilidad con sustituciones de `Math.random` y cobertura de todas las invocaciones del motor.
8. No guardar la semilla ni el estado del PRNG en partidas, no cambiar la clave `pomares-manager-v1` ni el formato `version: 2`, y no introducir controles de usuario ni modificar probabilidades.

### Límites

- No cambiar reglas, fórmulas, umbrales, pesos, balance, probabilidades, calendario, guardados, interfaz ni economía.
- No persistir semillas ni cambiar la secuencia normal del navegador respecto a la fuente actual `Math.random()`.
- No convertir el motor a módulos ES ni alterar otros scripts clásicos.
- No corregir la falla preexistente del test 178 dentro de esta fase; documentarla y separar su seguimiento.
- No afirmar pruebas locales ejecutadas si la validación se hace únicamente en GitHub Actions.

### Validación prevista

- Confirmar el resultado de la repetición de la suite completa del commit base; si la falla 178 persiste, conservar evidencia y separar la validación focalizada de la suite completa.
- Ejecutar `npm run typecheck:all`, `npm run check:generated`, sintaxis de scripts, suite enfocada y regresiones Gamecast.
- Comprobar que el número de invocaciones originales (41) queda en cero dentro de `engine.js` y que todas las llamadas migradas conservan el contexto y orden.
- Verificar diff de `index.html` y `sw.js`, formato de guardado y ausencia de cambios funcionales.
- Validar todos los workflows en el SHA exacto del PR.

### Criterio de cierre

Un PR independiente contra `main` con la API RNG, fuente TS, JS generado, integración PWA, pruebas y este registro. No fusionar sin autorización explícita del usuario ni iniciar fase 6 automáticamente.


## Fase 5 — implementación en curso

**Rama:** `migration/phase-5-seeded-rng`  
**Base:** `a96775f9427cb42c55e01dabcc03fb0289dc6195`  
**Plan registrado antes del código:** commit `91d8ce1f96fbac7d43b2d51d78ad04316b62771b`.

### Implementación realizada

- Añadido `src/random.ts` y su salida clásica `js/random.js`, exponiendo `window.PM_RANDOM`.
- El modo normal delega en `Math.random()` en cada llamada; no captura la función al cargar el script.
- Añadido `withSeed(seed, callback)` para secuencias reproducibles y ámbitos anidados/restaurables. La semilla debe ser un entero uint32; la semilla cero usa un estado interno no nulo. Los callbacks son síncronos.
- Las 41 llamadas de `js/engine.js` se redirigieron a `window.PM_RANDOM.next()`; se mantuvieron el orden y los puntos de consumo.
- Añadida la carga de `js/random.js` antes de `js/engine.js` y su inclusión en `CORE_ASSETS`; caché PWA incrementada de v6 a v7.
- Añadida declaración global de tipos y pruebas específicas para modo normal, determinismo, semillas diferentes/cero, rango, anidamiento, restauración ante excepción y validación.
- El harness de la suite del motor carga el generador antes del motor.
- La primera ejecución de CI detectó una diferencia de formato en el JS generado; se ajustó `js/random.js` al formato emitido por TypeScript 6.0.3 y se volverá a comprobar en el HEAD actualizado.

### Referencia de CI de la base

- Run `51628632737`, intento 2, del commit base: en la última consulta seguía `in_progress`, detenido en la ejecución de la suite completa. Las comprobaciones previas de TypeScript, JS generado, sintaxis y manifest habían terminado correctamente.
- El primer intento había informado 548/549 pruebas correctas y un fallo aislado en la prueba preexistente de corredor en primera (`tests/engine.test.cjs:2559`). No se modificará esa prueba como parte de esta fase.
- La suite de referencia debe terminar y la nueva rama debe ejecutar sus propias comprobaciones antes de cerrar la fase.

### Pendiente antes de abrir PR

1. Confirmar el resultado final de la suite base y registrar si persiste el fallo preexistente.
2. Verificar que `js/random.js` coincide byte a byte con la salida de TypeScript.
3. Ejecutar `npm run typecheck:all`, `npm run check:generated`, sintaxis, pruebas de RNG y suite enfocada/completa disponible.
4. Confirmar regresiones de Gamecast y PWA en el HEAD final.
5. Revisar que el diff contiene exclusivamente centralización de aleatoriedad, pruebas, carga/caché y documentación; abrir PR y esperar aprobación. No fusionar sin autorización explícita.


## Fase 6 — plan de ejecución: extracción del núcleo de estadios y finanzas base

**Rama:** `migration/phase-6-finance-core`  
**Base:** `f8f2a81ddf7b7289d5e777107916761be74aa6db` (`main` después de fusionar la fase 5).  
**Alcance de esta entrega:** extraer únicamente el catálogo compartido de estadios y sus helpers de inicialización/normalización financiera a un módulo clásico independiente. Esta es la primera extracción pequeña de la descomposición de `engine.js`; no pretende separar toda la economía en un solo PR.

### Diagnóstico

- `js/engine.js` contiene el catálogo `STADIUM_CATALOG`, el mapa `TEAM_STADIUM_IDS` y los helpers `stadiumForTeam`, `freshClubFinance`, `clubFinanceReady`, `stadiumUpgradeCost` y `syncStadiumFinance`.
- Esos helpers forman un bloque cohesivo usado por creación de clubes, normalización de finanzas, cotización de mejoras y liquidación económica.
- El motor se ejecuta como script clásico/IIFE y consume estos nombres léxicos en múltiples funciones; la extracción debe inyectar solo las dependencias necesarias (`APP_CONFIG` y `clamp`) y devolver las mismas funciones, sin alterar sus contratos ni orden de ejecución.
- La fase 5 ya introdujo `js/random.js` antes de `js/engine.js`; el nuevo módulo se cargará después de attendance y antes del motor.
- CI de referencia de `main`: run `51718059149` (`Engine tests and ratings report`) estaba en ejecución al registrar este plan. Guardado Gamecast, regresión de navegador y despliegue de preview ya habían terminado correctamente. No se modificará código hasta confirmar el resultado del run base.

### Cambios previstos

1. Añadir `src/engine/finance-core.ts` y generar `js/engine/finance-core.js` como IIFE clásico, sin imports/exports ES ni dependencias nuevas.
2. Mover sin cambios funcionales el catálogo de estadios, el mapa de asignaciones y los seis helpers enumerados arriba; exponer una fábrica pequeña en `window.PM_ENGINE_FINANCE_CORE` que reciba `APP_CONFIG` y `clamp` y devuelva las mismas referencias.
3. En `js/engine.js`, inicializar el módulo y conservar los nombres léxicos que usan las funciones existentes. No cambiar fórmulas, límites de aforo, costos, normalización, defaults ni mutaciones.
4. Cargar el JS generado antes de `js/engine.js`, añadirlo a `CORE_ASSETS` y aumentar la versión de caché PWA.
5. Actualizar el harness de pruebas para cargar el nuevo script en el orden real; añadir pruebas focalizadas para catálogo/estadio compartido, aforo máximo, defaults financieros, normalización de valores y sincronización de estadio.
6. Mantener `MIGRATION.md` como registro de la fase; documentar pruebas exclusivamente a partir de resultados reales de CI.

### Límites

- No extraer ni modificar cotizaciones, compras, scouting, contratos, mercado de jugadores, ingresos por partidos, nóminas, mantenimiento ni cierres de temporada en esta entrega.
- No cambiar economía, precios, probabilidades, reglas deportivas, persistencia, formato de guardado, clave `pomares-manager-v1`, interfaz ni experiencia de juego.
- No cambiar las APIs públicas de `window.PM_ENGINE` ni el orden de carga existente salvo insertar el módulo nuevo inmediatamente antes del motor.
- No convertir scripts clásicos a módulos ES, no añadir bundler y no introducir dependencias.
- No corregir defectos funcionales ajenos descubiertos durante la extracción; registrarlos para una fase separada.

### Validación prevista

- Confirmar que CI completo de la base exacta `f8f2a81ddf7b7289d5e777107916761be74aa6db` termina correctamente antes de modificar código.
- Ejecutar `npm run typecheck:all`, `npm run check:generated`, sintaxis de JS, pruebas focalizadas y suite del motor mediante GitHub Actions.
- Verificar que el diff solo mueve definiciones y agrega cableado de carga/cache/tests; comparar las funciones extraídas y comprobar que las APIs y resultados públicos permanecen idénticos.
- Verificar guardado Gamecast, regresión de navegador y despliegue preview en el SHA exacto del PR.
- No afirmar pruebas locales ejecutadas si la validación se realiza en GitHub Actions.

### Criterio de cierre

Un PR independiente contra `main`, con el módulo clásico, fuente TS, salida JS generada, carga/caché, harness y pruebas. Detenerse al abrir el PR y esperar revisión/merge; no iniciar otra extracción hasta que esta fase esté fusionada.

### Registro de ejecución

- Plan registrado antes de modificar código. La suite completa de referencia de `main` terminó correctamente en el run `51718059149` (commit `f8f2a81ddf7b7289d5e777107916761be74aa6db`). Se inicia la implementación de la extracción acotada.


- La suite de referencia de `main` terminó correctamente: run [51718059149](https://github.com/luisequeira612-commits/pomares-manager/actions/runs/51718059149), resultado `success`.
- La implementación extrae el catálogo y helpers de estadios/finanzas base a `src/engine/finance-core.ts` y su JS clásico generado; se mantiene el orden de carga y se actualiza la caché PWA a v8.
- Se agregan pruebas aisladas del catálogo, estadios compartidos, límite de aforo, defaults, normalización y sincronización. La validación final queda pendiente del CI del PR.


## Fase 7 — plan de ejecución: extracción del núcleo de calendario

**Rama:** `migration/phase-7-schedule-core`  
**Base:** `60bfa94c6c0d1e88d4f35420a88222ccf47b960a` (`main` después de fusionar la fase 6).  
**Alcance:** mover únicamente la construcción de fechas de temporada y el generador de calendario round-robin a un módulo TypeScript clásico independiente.

### Diagnóstico

- `js/engine.js` contiene `seasonStartDate` y `schedule`, dos funciones cohesivas que calculan el calendario regular de 152 jornadas.
- El calendario actual crea 20 clubes por jornada, 10 partidos por fecha, 8 enfrentamientos por pareja, 76 localías y 76 visitas por club, con fechas martes-viernes y la pausa de mitad de temporada.
- Las pruebas de motor ya verifican fechas de 2027–2029, distribución local/visitante, enfrentamientos y la estructura completa de las jornadas.
- El motor es un script clásico/IIFE. La extracción debe conservar los nombres léxicos locales y el contrato de `window.PM_ENGINE`, sin cambiar la estructura de guardado ni la API pública.
- La fase 6 ya está fusionada en `main`; esta fase se basa en su commit de integración exacto.

### Cambios previstos

1. Añadir `src/engine/schedule-core.ts` y su salida `js/engine/schedule-core.js`, como script clásico sin imports/exports ES.
2. Mover literalmente la lógica de `seasonStartDate` y `schedule` a una fábrica pequeña que reciba solo `APP_CONFIG` y el proveedor de temporada predeterminada.
3. En `js/engine.js`, inicializar la fábrica y conservar los nombres locales `seasonStartDate` y `schedule` para no alterar a sus consumidores.
4. Cargar el JS generado inmediatamente antes de `js/engine.js`, incorporarlo a `CORE_ASSETS` y subir la versión de caché PWA.
5. Actualizar los harnesses que cargan el motor para respetar el orden real de scripts.
6. Añadir pruebas focalizadas de la API extraída para fechas, número de jornadas, partidos por jornada, clubes participantes, localías/visitas y calendario de años bisiestos.
7. Mantener intactas las pruebas de integración existentes que comprueban calendario, Gamecast y transición de temporada.

### Límites

- No cambiar fechas, horas, rotación de rivales, localías, orden de partidos, pausa de mitad de temporada ni total de 152 jornadas.
- No alterar el calendario U23, la progresión diaria, simulaciones, resultados, persistencia, formato de guardado ni economía.
- No cambiar las APIs públicas de `window.PM_ENGINE`; no convertir el motor a módulos ES ni introducir dependencias.
- No modificar reglas deportivas, probabilidades, estadísticas, UI ni comportamiento de Gamecast.
- No ejecutar simulaciones económicas: esta extracción no toca economía.
- No corregir defectos ajenos que puedan aparecer en CI; documentarlos y mantener el alcance acotado.

### Validación prevista

- Ejecutar `npm run typecheck:all` y `npm run check:generated`.
- Ejecutar pruebas focalizadas del calendario, suite del motor, validación de guardados Gamecast y regresión de navegador.
- Comparar el calendario generado antes/después para 2027, 2028 y 2029; verificar los 152 días, 10 partidos por jornada, 76 localías y 76 visitas por club.
- Verificar que solo se movió la lógica de las dos funciones y se añadió el cableado necesario.
- Validar todos los workflows en el SHA exacto del PR; no declarar pruebas aprobadas antes de ver sus resultados.

### Criterio de cierre

Un PR independiente contra `main`, con fuente TypeScript, salida JS generada, carga/caché, harnesses, pruebas y este registro. Detenerse al abrir el PR y esperar revisión/merge; no iniciar la fase 8 hasta que esta fase esté fusionada.

### Registro de ejecución

- Plan registrado en un commit independiente antes de modificar código.

- Implementación en la rama de fase 7: se extrajeron `seasonStartDate` y `schedule` a `src/engine/schedule-core.ts` y `js/engine/schedule-core.js`; el motor conserva los nombres locales y la llamada pública existente.
- Se añadió el módulo al orden de carga de la aplicación y al precache PWA; la caché pasó de v8 a v9.
- Se actualizó el harness del motor y se añadieron pruebas focalizadas de fechas, 152 jornadas, 10 partidos por jornada, 190 parejas, ocho juegos por pareja, 76 localías/visitas, años bisiestos y entradas inválidas.
- Se añadió comprobación de sintaxis del nuevo script al workflow del motor. La validación de TypeScript, JS generado y pruebas queda pendiente de CI del PR.
