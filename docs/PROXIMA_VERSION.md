# Notas para una próxima versión (pendiente, no ejecutar todavía)

- ~~Versión webapp móvil~~ — HECHO (v1.5.0 / 1.5.1).
- **Pie de página:** mostrar la versión vigente de la webapp y el ícono de copyright "MarioMacont".
  (La versión ya existe como `APP_VERSION` en `src/data/changelog.js`.)
- **Chat interno:** evaluar si es necesario.

## Pendientes por revisar (acordados 16 dic 2026)
- **Cuenta propia "Claude" (agente de IA)** como admin de la plataforma: asignar tareas a pedido de Mario, historial separado. Pasar a ella los respaldos nocturnos y luego borrar a Prueba Admin.
- **Conectar Google Drive** (desde claude.ai → Conectores) para que Claude administre archivos; idealmente solo una carpeta/cuenta de trabajo y enlaces en las tarjetas.
- Usar Claude desde la app del celular (funciona; las acciones sensibles piden aprobación en el celular).
- Hermes (agente en Google Cloud), captcha (Turnstile), 2FA de Supabase, aprobaciones: siguen pendientes.
