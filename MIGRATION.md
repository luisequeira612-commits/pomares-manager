# Migración gradual a TypeScript — Pomares Manager

## Estado general

- Fase actual: **0 — Diagnóstico**.
- Estado: diagnóstico completado; sin cambios de código ni de comportamiento.
- Rama base inspeccionada: `main`.
- Commit base inspeccionado: `7c624ff261c083b434fa796cef6d1f88be7700af`.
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
- No existe actualmente `package.json`, `tsconfig.json` ni `MIGRATION.md`.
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
