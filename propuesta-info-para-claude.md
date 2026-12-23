# Información para armar el PDF de propuesta y presupuesto - Espacio Marea

## Instrucciones para quien arme el PDF
- Cliente: dueña de "Espacio Marea", gimnasio de barrio en un pueblo, a cargo de la preparación física, con 2 profes.
- Tono: cercano, claro, sin tecnicismos, en español rioplatense. La clienta no es técnica.
- Estilo visual: colores del logo, turquesa (#1DA88F) y coral (#F29496), fondo blanco, formas redondeadas. Incluir el logo (ola dentro de un círculo).
- Estructura sugerida: 1) El problema, 2) La solución, 3) Cómo funciona (flujo), 4) Qué incluye la base, 5) Extras opcionales con precio, 6) Qué NO incluye, 7) Presupuesto y forma de pago, 8) Próximos pasos.
- Los precios en pesos los define el desarrollador. Dejar los montos como campos a completar (`$____`) en la base, en cada extra y en el abono mensual.
- Objetivo comercial: propuesta accesible, sin extenderse demasiado. Que la clienta pueda elegir un paquete base barato y sumar extras.

## 1. El problema de la clienta
- Los pagos de las mensualidades están en un Excel que no se mantiene al día; lo demás lo lleva de memoria.
- El cronograma de quién viene a qué hora es un Excel aproximado.
- No sabe en qué horarios hay más o menos gente, así que no puede saber si le conviene pagar a un profe en una franja (ejemplo: lunes y miércoles a la tarde con 3 personas).
- Las rutinas están impresas en papel, y no quiere que los alumnos usen el celular dentro del gimnasio.

## 2. La solución
Una app web (se abre desde el navegador del celular o la compu, y se puede agregar a la pantalla de inicio como una app) con dos lados:
- **Lado alumno:** se anota en qué días y horarios va a venir, desde su casa. No usa la app dentro del gimnasio.
- **Lado dueña:** panel privado con contraseña para ver ocupación, registrar pagos y administrar alumnos y horarios.

Las rutinas siguen en papel; no forman parte de la app.

## 3. Flujo de uso

### Configuración inicial (una sola vez, la hacemos juntos)
1. Se cargan los profes con su costo por hora.
2. Se cargan los planes (por ejemplo "2 veces por semana", "3 veces", "libre") con su precio mensual.
3. Se cargan las franjas horarias (día, hora de inicio y fin, profe, cupo máximo opcional).
4. Se importan los alumnos pegando las filas desde el Excel actual (nombre, DNI, teléfono, plan).

### Cada mes
1. La dueña elige el mes que queda abierto para anotarse (pantalla Config).
2. Comparte el link o un QR con los alumnos (por WhatsApp, o impreso en el gimnasio).
3. Cada alumno entra, escribe su DNI y tilda los días y horarios en los que va a ir, y guarda. Puede volver a entrar y cambiar su elección mientras el mes esté abierto.
4. Si una franja tiene cupo y se llena, aparece como "completo" y no se puede elegir.
5. La dueña mira el panel de ocupación y decide si una franja rinde.
6. Cuando un alumno paga, la dueña registra el pago (monto, método, fecha, nota). Ve quién pagó, quién pagó parcial y quién está vencido (después del día 10).
7. Si quiere, exporta los pagos del mes a un archivo CSV que abre en Excel.

### Seguridad y privacidad
- El alumno solo se puede anotar si su DNI está cargado por la dueña, y solo ve su propio nombre de pila.
- Hay límite de intentos para evitar que alguien pruebe DNIs.
- El panel de administración tiene contraseña. Los alumnos nunca acceden a los datos de pagos ni de otros alumnos.

## 4. Qué tiene la app hoy (ya desarrollado y funcionando en una demo con datos de ejemplo)

**Lado alumno**
- Pantalla de inicio con logo y campo de DNI.
- Elección de franjas por día, con cupo máximo opcional y aviso de "completo".
- Confirmación al guardar y posibilidad de modificar mientras el mes esté abierto.

**Lado dueña**
- Login con contraseña.
- Ocupación: mapa de calor de alumnos por día y hora; tabla "¿rinde cada franja?" con alumnos, costo mensual estimado del profe y costo por alumno (se resaltan las franjas con 3 alumnos o menos); tendencia de alumnos anotados por mes.
- Alumnos: alta, baja y reactivación, borrado, con plan asignado.
- Pagos: registro manual (transferencia o efectivo), estado por mes (pagó, parcial, debe, vencido), totales de ingresos separados por método, borrado de pagos cargados por error, exportación a CSV.
- Horarios: alta y baja de franjas con profe y cupo.
- Config: profes con costo por hora, planes con precio, mes abierto.
- Importar: carga masiva de alumnos pegando desde Excel.

**Aclaraciones honestas sobre el estado actual**
- Hoy corre como demo con datos de ejemplo guardados en memoria. Para uso real falta conectar la base de datos (Supabase) y publicar la app (Vercel). Ambos tienen plan gratuito suficiente para un gimnasio chico.
- Se puede instalar en el celular desde el navegador, pero no funciona sin internet.
- El costo del profe en el panel es una estimación (costo por hora x duración x 4,33 semanas por mes).
- No hay perfiles para los profes ni avisos automáticos.

## 5. Opciones que se pueden SUMAR (cada una con su precio, a definir)

| # | Extra | Qué hace | Esfuerzo estimado |
|---|-------|----------|-------------------|
| A | Recordatorio de cuota por WhatsApp | Botón que abre WhatsApp con un mensaje ya escrito para cada alumno vencido; la dueña solo toca enviar | Bajo |
| B | Módulo de gastos | Registrar gastos del gimnasio (alquiler, luz, sueldos, mantenimiento) y ver ganancia real del mes = ingresos menos gastos | Medio |
| C | Vista para profes | Cada profe entra con su clave y ve solo sus franjas y la lista de alumnos de cada una, sin acceso a pagos | Medio |
| D | Asistencia real | Que el profe marque quién vino realmente en cada clase, para comparar anotados contra asistentes | Medio |
| E | Cobro online con Mercado Pago | El alumno paga la cuota desde el link y el pago se registra solo | Alto (más comisión de Mercado Pago) |
| F | Reportes mensuales en PDF | Resumen del mes listo para imprimir: ingresos, morosos, ocupación | Medio |
| G | Dominio propio | Dirección tipo espaciomarea.com.ar en lugar de un link de Vercel (el costo del dominio es aparte, anual) | Bajo |
| H | Recordatorios automáticos | Avisos de cuota o apertura de mes sin intervención de la dueña (por WhatsApp o email) | Alto, requiere servicio externo con costo |
| I | Lista de espera | Si una franja se llena, el alumno queda en espera y se le avisa cuando se libera un lugar | Medio |
| J | Cambios de turno puntuales | Que un alumno avise "esta semana vengo a otra hora" sin modificar todo su mes | Medio |
| K | Capacitación y soporte | Una charla corta para la dueña y respaldo de datos periódico | Bajo |
| L | Abono mensual de mantenimiento | Soporte, cambios menores y responder dudas todos los meses | Mensual |

## 6. Opciones que se pueden QUITAR para bajar el precio
- Mapa de calor y tendencia mensual: dejar solo una tabla simple de cantidad de alumnos por franja.
- Cálculo de costo por alumno y de rentabilidad por profe (lo que la dueña pidió expresamente, así que conviene mantenerlo si es posible).
- Exportación a CSV.
- Importación masiva de alumnos (cargarlos uno por uno a mano).
- Cupo máximo por franja.
- Estado "vencido" y "parcial" en pagos (dejar solo pagó o debe).
- Diseño personalizado con la identidad de la marca (usar uno estándar).
- Instalación como app en el celular.

## 7. Paquetes sugeridos (a modo de guía, los precios los define el desarrollador)
- **Base ("Turnos y pagos"):** todo lo descrito en la sección 4, más puesta en línea y carga inicial de datos.
- **Base + Gastos + WhatsApp:** suma los extras A y B, que resuelven el desorden del Excel original.
- **Completo:** suma C, D y F para tener control total y reportes.
- Siempre opcional: abono de mantenimiento mensual (L) y dominio propio (G).

## 8. Qué NO incluye (para evitar confusiones)
- Las rutinas de entrenamiento: siguen en papel.
- Que los alumnos usen el celular dentro del gimnasio.
- Facturación electrónica (ARCA/AFIP).
- App en Play Store o App Store: es una web instalable desde el navegador.
- Costos de terceros (dominio, mensajes por WhatsApp automáticos, comisiones de Mercado Pago, o los planes pagos de Supabase/Vercel si el uso creciera).

## 9. Tiempos y próximos pasos
- Base lista para usar una vez conectada la base de datos y cargados los datos reales: pocos días de trabajo.
- Se puede mostrar el demo en vivo antes de que ella decida.
- Próximos pasos: 1) elegir paquete y extras, 2) pasarme la lista de alumnos, profes, horarios y planes, 3) puesta en línea y capacitación.
