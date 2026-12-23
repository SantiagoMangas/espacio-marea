# Supabase real: puesta en marcha, diferencias con el demo y pruebas

## 1. Dónde sacar cada variable
1. Crear cuenta y proyecto en supabase.com (región cercana, anotar la contraseña de la base).
2. `SUPABASE_URL`: Project Settings > API > Project URL.
3. `SUPABASE_SERVICE_ROLE_KEY`: Project Settings > API Keys. Usar la clave `service_role` (pestaña "Legacy API keys") o la "secret key" (`sb_secret_...`). Nunca la `anon`/publishable.
4. `ADMIN_PASSWORD`: la elegís vos; es la contraseña de `/login`.
5. `ADMIN_SECRET`: ejecutar `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` y pegar el resultado.
6. SQL Editor > New query > pegar todo `supabase/schema.sql` > Run. Se puede volver a ejecutar sin romper nada.
7. Completar `.env.local`, borrar la línea `DEMO_MODE`, reiniciar `npm run dev`. En Vercel cargar las mismas 4 variables (Settings > Environment Variables).

Sin `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` y sin `DEMO_MODE=true`, la app falla con un mensaje claro (ya no cae en silencio al demo).

## 2. Llamadas que imita el demo y diferencias con Supabase real

| Llamada | Dónde se usa | Diferencia posible | Estado |
|---|---|---|---|
| `select` + `eq` / `neq` | todas las pantallas | Igual | OK |
| `order` (varias columnas) | listados | Igual (se aplica en el orden dado) | OK |
| `maybeSingle` | buscar alumno por DNI, `open_period` | Real da error si hay más de 1 fila; DNI es único, no ocurre | OK |
| Límite de 1000 filas | `enrollments` | Real corta en 1000; el demo no. Con muchos alumnos se hubieran perdido datos en silencio | CORREGIDO: `selectAll()` pagina con `range` |
| `insert` | alta de profes, planes, alumnos, pagos, franjas | Real rechaza duplicados y checks (DNI repetido, monto 0, fin antes que inicio). El demo no controlaba duplicados | CORREGIDO: el demo ahora rechaza `students.dni` y `enrollments` duplicados |
| `upsert` con `onConflict: "dni"` | importar alumnos | Real falla si el mismo DNI viene dos veces en el mismo lote ("cannot affect row a second time") | CORREGIDO: se deduplica el lote; el demo ahora emula el error |
| `upsert` clave primaria (`settings`) | mes abierto | Igual | OK |
| `upsert` con `onConflict` compuesto | guardar turnos del alumno | El demo solo soportaba una columna | CORREGIDO: soporta columnas separadas por coma |
| Borrar y reinsertar turnos | guardar turnos | No era atómico: si el insert fallaba, el alumno perdía todo el mes | CORREGIDO: se guardan las elegidas con upsert y se borran solo las quitadas (`delete ... in`) |
| `update` + `eq` | baja/reactivar alumno | Igual | OK |
| `delete` + `eq` | borrados | Cascadas: el demo solo cubría alumno y franja. Faltaba `on delete set null` | CORREGIDO: demo cubre cascadas (alumno y franja) y set null (profe en franjas, plan en alumnos) |
| `in`, `range` | nuevos | No existían en el demo | AGREGADO al demo |
| Tipos | `numeric`, `time` | Real devuelve `numeric` como número y `time` como `08:00:00`; el demo ya usaba ese formato | OK |
| Atomicidad de sentencias | insert/upsert por lote | Real revierte todo el lote ante un error; el demo ahora también | CORREGIDO |

**Limitaciones que siguen (no son del demo, son del diseño):**
- Cupo con dos alumnos guardando al mismo instante: se lee la ocupación y después se escribe, así que en teoría podrían pasar los dos por el último lugar. Es raro en un gimnasio chico; arreglarlo del todo requiere una función en la base.
- El límite de intentos (`rateLimited`) es en memoria y se reinicia en Vercel; no es estricto.
- Errores de acciones del admin (por ejemplo DNI repetido) muestran la página de error de Next en vez de un mensaje amigable.

## 3. La service role key y el navegador
- Solo aparece en `lib/db.ts`, que empieza con `import "server-only"`: si algún componente de cliente lo importara, el build fallaría.
- No hay ningún `"use client"` en `app/` ni en `lib/`; todas las pantallas son componentes de servidor y las acciones están en `lib/actions.ts` (`"use server"`).
- Ninguna variable usa el prefijo `NEXT_PUBLIC_`, así que Next no las incluye en el código del navegador.
- Verificado tras `npm run build`: la búsqueda de `SERVICE_ROLE`, `supabase` y `service_role` dentro de `.next/static` (lo que se envía al navegador) da cero resultados.
- Las tablas tienen RLS activo sin políticas y se revocaron permisos a `anon`/`authenticated`, así que aunque alguien consiguiera la URL y la clave pública, no podría leer nada.
- Recordatorio: `.env.local` está en `.gitignore` (viene así con Next). No lo subas ni lo pegues en chats.

## 4. Checklist de pruebas manuales con Supabase real
Antes de empezar: schema ejecutado, `.env.local` completo sin `DEMO_MODE`, `npm run dev`. Después de cada acción, mirá también la pestaña Table Editor de Supabase.

**Acceso**
- [ ] `/admin` sin sesión redirige a `/login`.
- [ ] Contraseña incorrecta muestra error; la correcta entra.
- [ ] Después de 5 intentos fallidos seguidos, aparece el aviso de demasiados intentos.

**Config, profes, planes**
- [ ] Config: agregar 2 profes con costo por hora; aparecen en Table Editor `staff`.
- [ ] Agregar 3 planes con precio; aparecen en `plans`.
- [ ] Borrar un plan sin alumnos; borrar un profe sin franjas.
- [ ] Poner el mes abierto en el mes actual (`AAAA-MM`); se guarda en `settings` (fila `open_period`).

**Franjas**
- [ ] Horarios: crear franjas de lunes a viernes con profe y cupo 2 en una de ellas.
- [ ] Crear una con fin igual o anterior al inicio: debe fallar (no se guarda).
- [ ] Borrar una franja que ya tiene alumnos anotados: desaparecen también sus inscripciones.
- [ ] Borrar un profe con franjas: las franjas quedan "Sin profe".

**Alumnos e importación**
- [ ] Alta manual de un alumno con DNI; en `students`.
- [ ] Alta con el mismo DNI: debe fallar.
- [ ] Importar 5 filas pegadas de Excel (nombre, DNI, teléfono, plan); aparecen con su plan.
- [ ] Importar de nuevo con un DNI repetido dentro del mismo texto y otro ya existente: no da error; el existente se actualiza, no se duplica.
- [ ] Dar de baja un alumno: ya no puede anotarse (el DNI muestra "No encontramos ese DNI"). Reactivar: vuelve a poder.

**Anotarse como alumno** (abrir `/` en una ventana privada)
- [ ] DNI inexistente: mensaje de error.
- [ ] DNI válido: saluda por el nombre de pila y muestra el mes correcto.
- [ ] Tildar 3 franjas, Guardar: mensaje "Guardado"; en `enrollments` hay 3 filas con el período.
- [ ] Volver a entrar: las 3 aparecen tildadas.

**Cupo completo**
- [ ] Con la franja de cupo 2, anotar 2 alumnos distintos: para un tercero aparece "(completo)" y deshabilitada.
- [ ] Los dos que ya estaban pueden seguir viendo su franja tildada y guardar sin error.
- [ ] Forzar un tercero (abrir dos pestañas con la franja libre y guardar en ambas): la segunda muestra "Alguna franja se llenó".

**Modificar horarios del mes**
- [ ] Un alumno con 3 franjas destilda 1 y tilda otra distinta; Guardar: en `enrollments` quedan 3 filas con las correctas y sin duplicados.
- [ ] Destildar todas y guardar: quedan 0 filas para ese alumno en el período.
- [ ] Cambiar el mes abierto en Config: el alumno ve el mes nuevo vacío; el mes anterior sigue guardado.

**Cambios de turno puntuales** (volver a ejecutar `schema.sql` para crear `slot_changes`)
- [ ] Alumno anotado: en "Cambiar una clase puntual" elige una clase con fecha, "Ver opciones", elige otra franja de ese día y confirma. En `slot_changes` hay 1 fila y en `enrollments` no cambió nada.
- [ ] "No voy esa semana" guarda una fila con `new_slot_id` vacío.
- [ ] El mismo aviso otra vez (o la misma clase y fecha): no se puede, aparece en "Tus avisos" y no en la lista de clases.
- [ ] Deshacer un aviso futuro: la fila se borra y la clase vuelve a la lista. Un aviso de una clase que ya pasó muestra "Ya pasó" sin botón.
- [ ] Cupo: franja con cupo 2 y 2 anotados; un tercero que quiera pasarse ese día la ve "Completo". Si uno de los dos avisó que no va ese día, el tercero sí puede pasarse; otro día sigue completa.
- [ ] Desanotarse del mes de esa franja (formulario principal): el aviso viejo deja de contar en el cupo y en el panel.
- [ ] Panel de la dueña: "Cambios de la semana" lista los avisos con nombre, y los botones de semana anterior y siguiente cambian el rango. El mapa de calor no cambia.

**Panel de ocupación**
- [ ] El mapa de calor y la tabla "¿rinde?" coinciden con lo que hay en `enrollments`.
- [ ] El costo del profe coincide con costo/hora x duración x 4,33.
- [ ] Cambiar el selector de mes muestra los datos de ese mes.

**Pagos**
- [ ] Registrar pago completo (igual al precio del plan): estado "Pagó".
- [ ] Registrar pago menor al plan: "Parcial". Sumar otro pago hasta completar: pasa a "Pagó".
- [ ] Alumno sin pago, mes pasado (o día 11 o más del mes actual): "Vencido". Antes del día 11: "Debe".
- [ ] Los totales (ingresos, transferencia, efectivo) coinciden con la suma de la tabla `payments`.
- [ ] Registrar un pago con monto 0: debe fallar.

**Exportar CSV**
- [ ] "Exportar CSV" descarga `pagos-AAAA-MM.csv`; abrirlo en Excel: tildes bien, columnas correctas, una fila por pago.
- [ ] Abrir la URL de exportación en una ventana privada sin sesión: responde 401.

**Borrado de pagos**
- [ ] Borrar un pago cargado por error: desaparece de la lista, cambian estado y totales, y la fila se va de `payments`.
- [ ] Borrar un alumno con pagos e inscripciones: se van también sus pagos e inscripciones.

**Seguridad**
- [ ] Con la clave `anon` (o sin clave) consultar `https://TU-PROYECTO.supabase.co/rest/v1/students` devuelve vacío o error de permisos, nunca datos.
- [ ] En el navegador, "Ver código fuente" y buscar la service role key: no aparece.
