# Revisión de seguridad — AutoPro
Fecha: 2026-12-15 · Alcance: app (Vercel `autopro-teal`), proyecto Supabase y repositorio `MarioMolona/autopro` · Acceso: caja blanca (código + API con cuentas de prueba, solo lectura en producción) · Basada en `CHECKLIST_REVISION_SEGURIDAD_GENERICA.md`

## Veredicto
**BLOQUEADO hasta aplicar la migración 008** (almacenamiento). Con la 008 aplicada y las cabeceras verificadas en vivo: **PASA CON AVISOS**.

## Superficie
- Frontend estático en Vercel (React/Vite). Sin servidor propio, sin SSH, sin puertos: la sección 2 de la lista (máquina/red) es N/A; la gestionan Vercel y Supabase.
- Backend: Supabase (Auth, PostgREST con RLS, Storage, Edge Functions). La llave del navegador es la *publishable*; la `service_role` no está en el repo, el bundle ni el historial de git.
- Roles: admin, editor (`user`), lector (`viewer`) y anónimo. Cuentas sin perfil o suspendidas: sin acceso (migración 005).

## Hallazgos
- **[ALTO] Bucket `attachments` abierto a cualquier cuenta.** Políticas `Authenticated Insert/Update/Delete` sin filtrar por rol; sin límite de tamaño ni de tipos. — Evidencia: consulta a `storage.buckets` y `pg_policies` (2026-12-15). — Arreglo: **migración 008** (probada en Postgres local, 12 pruebas). *Abierto hasta que se ejecute.*
- **[ALTO → CERRADO] RLS permisivo.** Antes un usuario normal podía crear perfiles admin y cambiarse el rol; cualquier cuenta leía todo. — Arreglo: migraciones 003 y 005 (aplicadas). Evidencia: 31 + 20 pruebas locales y pruebas de lectura en vivo (anónimo: 0 filas en 12 tablas; usuario no lee notificaciones ni suscripciones push ajenas; JWT `alg:none` → 401).
- **[MEDIO] Contraseña mínima de 6 en el servidor.** La app ya exige 10; el servidor se sube a 10 (ver Pendientes).
- **[MEDIO] Sin 2FA para admin dentro de la app.** Supabase MFA (TOTP) está habilitado en el proyecto pero la app no tiene pantalla para activarlo.
- **[MEDIO] Sin monitoreo ni alertas** de picos de 401/403/500. Los logs existen en Supabase pero nadie los mira.
- **[MEDIO] Sesión en `localStorage`** (comportamiento de supabase-js en una SPA). Mitigado: sin sinks de XSS (`dangerouslySetInnerHTML`/`eval`: 0 usos), URLs de adjuntos y avatares filtradas con `safeUrl()`, y CSP estricta.
- **[MEDIO] Sin captcha** en registro/login; límites de Supabase por defecto.
- **[MEDIO] Backups:** no hay restore probado.
- **[BAJO] Bucket público.** Los archivos se leen por URL. Mitigado: nombres con UUID aleatorio.
- **[BAJO] `http://localhost:5173` en las URLs de redirección permitidas** de Auth (útil solo en desarrollo).
- **[BAJO] Sin `/.well-known/security.txt`:** falta un correo/URL de contacto para publicarlo.
- **[BAJO → CERRADO] Dependencias:** `npm audit` pasó de 11 avisos (9 altos) a 0.
- **[CERRADO] Cabeceras:** se agregó `vercel.json` (CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS). Probado en local con login real: 0 violaciones de CSP. Falta comprobarlo en la URL pública tras el despliegue.

## Preguntas de código (1–15)
1. **IDOR:** OK. Las políticas RLS filtran por el usuario de la sesión (comentarios a su nombre, notificaciones propias, suscripciones push propias). Pruebas locales + lectura en vivo.
2. **Escalada en registro:** OK. El rol no viene del registro: sale de la tabla `users`, que solo escribe el admin o `accept_invitation()` con una invitación válida.
3. **Sesión:** ⚠️ `localStorage` (ver hallazgo MEDIO). No se loguea en texto claro.
4. **Código fuente público:** OK. Sin rutas ocultas ni credenciales; el bundle solo lleva URL y llave publishable.
5. **Secretos en git:** OK. Solo hay comentarios que mencionan `service_role`; ninguna llave real. `.env` está ignorado.
6. **Precio del cliente / 7. Webhooks de pago / 8. Cupones:** N/A (no hay pagos).
9. **OTP de 6 dígitos:** N/A en la app; el OTP de Supabase tiene límite por hora.
10. **Prompt injection:** N/A en la app. Hermes verifica *quién* dio la orden con datos no falsificables (ver `docs/HERMES.md`).
11. **XSS:** OK. React escapa; 0 sinks peligrosos; `safeUrl()` bloquea `javascript:`.
12. **Subida de archivos:** ⚠️ La app valida extensión y tamaño; el servidor lo impondrá con la 008 (tipos MIME y 25 MB). La validación por firma binaria no está.
13. **SQLi:** OK. Todo pasa por PostgREST/RPC parametrizado; las funciones SQL no concatenan entradas.
14. **Backups:** ❌ sin restore probado.
15. **Monitoreo:** ❌ sin alertas.

## Ataques avanzados
- **JWT:** `alg:none` rechazado (401).
- **RLS A↔B:** usuario normal no lee datos de otro (lectura en vivo). Las pruebas de escritura se hicieron en Postgres local, por tratarse de datos reales.
- **Password reset:** lo gestiona Supabase (token de un solo uso); redirección limitada a la lista de URLs permitidas.
- **Invitaciones (006):** código de 256 bits, de un solo uso, vencimiento, solo se guarda el hash (probado local).
- **Open redirect, GraphQL, WebSocket, SAML, XXE, SSTI:** N/A.

## Pendientes y decisión
1. Ejecutar **008** (ALTO). 2. Subir la contraseña mínima del servidor a 10. 3. Verificar cabeceras en la URL pública. 4. Decidir 2FA de admin en la app, captcha y monitoreo. 5. Aportar un contacto para `security.txt`.
