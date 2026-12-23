# Reglas de diseño: Espacio Marea

Aplicá estas reglas a TODA pantalla nueva o modificada. Si una regla choca con algo existente, seguí la regla y avisá.

## Identidad
- Gimnasio de barrio, cercano y amable. Nada corporativo ni "dashboard de banco".
- Logo: ola dentro de un círculo turquesa. Va en el inicio del alumno y en el header del panel.
- Idioma de toda la interfaz: español rioplatense, tuteo con voseo ("Anotate", "Elegí tus horarios"). Sin tecnicismos.

## Colores (definir como variables CSS / tokens de Tailwind, nunca hardcodear)
- `--turquesa: #1DA88F` (primario: botones principales, links, estados activos)
- `--turquesa-claro: #E6F6F3` (fondos de tarjetas, filas alternas)
- `--coral: #F29496` (acento: avisos, "completo", alertas suaves)
- `--coral-claro: #FDEEEE`
- `--tinta: #25353A` (texto principal), `--gris: #6B7B80` (texto secundario)
- Fondo de página: blanco.
- Estados de pago: pagó = turquesa, parcial = amarillo suave, debe = coral, vencido = coral fuerte con texto oscuro. Nunca comunicar estado solo con color: sumar texto o ícono.
- Contraste mínimo AA. Texto blanco solo sobre turquesa oscuro o botones grandes en negrita; si no cumple, usar texto `--tinta`.

## Formas y espacio
- Bordes redondeados: tarjetas 16px, botones y inputs 12px, chips 999px.
- Sombras muy suaves (`0 1px 3px rgba(0,0,0,.08)`) o directamente borde de 1px en turquesa claro. Sin sombras pesadas.
- Escala de espaciado de 4px (4, 8, 12, 16, 24, 32). Padding de tarjetas: 16 a 20px.
- Mucho aire: una idea por tarjeta, una acción principal por pantalla.

## Tipografía
- Una sola familia sans-serif redondeada y legible (Nunito o Poppins). Cargarla una sola vez.
- Títulos 24/20/18px en negrita; texto 16px mínimo en móvil (evita el zoom en iOS); texto secundario 14px.

## Móvil primero
- Se diseña primero para celular (360px de ancho) y después se amplía.
- Lado alumno: una columna, botones de ancho completo, objetivos táctiles de al menos 44x44px.
- Lado dueña: en celular las tablas se vuelven listas de tarjetas; en escritorio, tablas con encabezado turquesa y filas alternas.
- Navegación de la dueña: barra inferior en celular (Ocupación, Alumnos, Pagos, Horarios, Config), barra lateral en escritorio.

## Componentes
- **Botón primario:** fondo turquesa, texto blanco, redondeado. Máximo uno por vista. **Secundario:** borde turquesa, fondo blanco. **Destructivo:** coral, siempre con confirmación.
- **Inputs:** etiqueta visible arriba (no solo placeholder), borde gris claro, foco con anillo turquesa, mensaje de error en coral debajo del campo.
- **Chips de horario:** elegido = relleno turquesa; disponible = borde turquesa; completo = gris tachado con etiqueta "Completo" en coral, deshabilitado.
- **Mapa de calor de ocupación:** escala de un solo tono (blanco a turquesa). Franjas con 3 alumnos o menos resaltadas con borde coral y la leyenda "¿Rinde?".
- **Vacíos, carga y errores:** siempre diseñarlos. Mensaje corto y amable ("Todavía no hay pagos este mes"), skeleton o spinner turquesa al cargar, y error con qué pasó y qué hacer.
- **Confirmaciones:** mensaje claro tras guardar ("¡Listo! Tus horarios quedaron guardados").

## Movimiento
- Transiciones de 150 a 200ms, solo opacidad y transformación. Respetar `prefers-reduced-motion`.

## Accesibilidad
- HTML semántico, `label` en todo input, foco visible, navegación con teclado, `aria-label` en botones de solo ícono.
- No depender solo del color. Alt en el logo.

## Datos y privacidad en la UI
- El alumno solo ve su nombre de pila y su propia elección. Nunca mostrar pagos ni datos de otros en el lado alumno.
- Formato argentino: moneda `$ 12.500`, fechas `dd/mm/aaaa`, semana empezando el lunes.

## Prohibido
- Colores fuera de la paleta, gradientes llamativos, emojis decorativos en exceso, más de una tipografía, textos en inglés, modales encadenados, tablas que se desbordan en celular.

## Cómo trabajar con estas reglas
- Guardar este archivo en la raíz del repo como `.cursor/rules/diseno.mdc` (con `alwaysApply: true` en el encabezado) o como `DESIGN.md` y mencionarlo en el prompt ("seguí DESIGN.md").
- Antes de dar por terminada una pantalla, revisar: ¿se ve bien a 360px? ¿hay estados vacío, carga y error? ¿cumple la paleta?
