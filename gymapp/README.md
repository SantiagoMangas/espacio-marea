# Espacio Marea - turnos y pagos

App Next.js + Supabase para un gimnasio de barrio.

## Puesta en marcha
1. Crear proyecto en Supabase y ejecutar `supabase/schema.sql` en el SQL Editor.
2. Copiar `.env.example` a `.env.local` y completar (usar la service role key, nunca exponerla al cliente).
3. `npm install` y `npm run dev`.
4. Entrar a `/login`, cargar en Config profes y planes, en Horarios las franjas, y en Importar los alumnos.
5. Los alumnos se anotan en `/` con su DNI (compartir link o QR).

## Deploy
Vercel: cargar las 4 variables de entorno del `.env.example`.

## Notas
- El acceso de la dueña usa contraseña (`ADMIN_PASSWORD`) y cookie firmada.
- Los alumnos nunca tocan la base: todo pasa por acciones del servidor con limitación de intentos.
- Agregar a la pantalla de inicio del celular para usarla como app (PWA).
