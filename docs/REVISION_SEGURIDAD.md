# Revisión de seguridad — AutoPro
Fecha: 2026-12-15 · Alcance: app (Vercel `autopro-teal`), proyecto Supabase y repositorio `MarioMolona/autopro` · Acceso: caja blanca (código + API con cuentas de prueba, solo lectura en producción) · Basada en `CHECKLIST_REVISION_SEGURIDAD_GENERICA.md`

## Veredicto
**PASA CON AVISOS** (actualizado el 2026-12-16). Sin hallazgos CRÍTICOS ni ALTOS abiertos: la migración 008 (almacenamiento) y las cabeceras ya están aplicadas y verificadas en vivo.

## Superficie
- Frontend estático en Vercel (React/Vite). Sin servidor propio, sin SSH, sin puertos: la sección 2 de la lista (máquina/red) es N/A; la gestionan Vercel y Supabase.
- Backend: Supabase (Auth, PostgREST con RLS, Storage, Edge Functions). La llave del navegador es la *publishable*; la `service_role` no está en el repo, el bundle ni el historial de git.
- Roles: admin, editor (`user`), lector (`viewer`) y anónimo. Cuentas sin perfil o suspendidas: sin acceso (migración 005).

## Hallazgos
- **[ALTO → CERRADO] Bucket `attachments` abierto a cualquier cuenta.** Políticas `Authenticated Insert/Update/Delete` sin filtrar por rol; sin límite de tamaño ni de tipos. — Evidencia: consulta a `storage.buckets` y `pg_policies` (2026-12-15). — Arreglo: **migración 008** (probada en Postgres local, 12 pruebas). **CERRADO** (008 aplicada y verificada).
- **[ALTO → CERRADO] RLS permisivo.** Antes un usuario normal podía crear perfiles admin y cambiarse el rol; cualquier cuenta leía todo. — Arreglo: migraciones 003 y 005 (aplicadas). Evidencia: 31 + 20 pruebas locales y pruebas de lectura en vivo (anónimo: 0 filas en 12 tablas; usuario no lee notificaciones ni suscripciones push ajenas; JWT `alg:none` → 401).
- **[MEDIO → CERRADO] Contraseña mínima:** servidor y app exigen 10 caracteres.
- **[MEDIO → CERRADO] 2FA en la app:** pantalla de activación (perfil), código al iniciar sesión y, para quien lo active, la base rechaza sesiones de solo contraseña (migración 010, verificado en vivo). Falta que cada administrador lo active (hay un aviso en pantalla).
- **[MEDIO → PARCIAL] Monitoreo:** registro de auditoría y alertas (también push) por cambios sensibles: nuevo admin, cambio de rol, suspensión, borrado e invitación de admin. Siguen sin alertas por picos de 401/403/500: la API de registros de Supabase no lo permite de forma confiable por ahora.
- **[MEDIO] Sesión en `localStorage`** (comportamiento de supabase-js en una SPA). Mitigado: sin sinks de XSS (`dangerouslySetInnerHTML`/`eval`: 0 usos), URLs de adjuntos y avatares filtradas con `safeUrl()`, y CSP estricta.
- **[MEDIO] Sin captcha** en registro/login; límites de Supabase por defecto.
- **[MEDIO] Backups:** `npm run backup` exporta los datos a un archivo local; falta un restore probado y el plan de Supabase no incluye respaldos automáticos.
- **[BAJO] Bucket público.** Los archivos se leen por URL. Mitigado: nombres con UUID aleatorio.
- **[BAJO] `http://localhost:5173` en las URLs de redirección permitidas** de Auth (útil solo en desarrollo).
- **[BAJO → CERRADO] `security.txt`:** publicado en `/.well-known/security.txt`.
- **[BAJO → CERRADO] Dependencias:** `npm audit` pasó de 11 avisos (9 altos) a 0.
- **[CERRADO] Cabeceras:** se agregó `vercel.json` (CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS). Probado en local con login real: 0 violaciones de CSP. Verificado también en la URL pública (2026-12-16).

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
14. **Backups:** ⚠️ hay exportación manual (`npm run backup`); falta restore probado.
15. **Monitoreo:** ⚠️ auditoría y alertas de cambios sensibles; sin alertas por picos de errores.

## Ataques avanzados
- **JWT:** `alg:none` rechazado (401).
- **RLS A↔B:** usuario normal no lee datos de otro (lectura en vivo). Las pruebas de escritura se hicieron en Postgres local, por tratarse de datos reales.
- **Password reset:** lo gestiona Supabase (token de un solo uso); redirección limitada a la lista de URLs permitidas.
- **Invitaciones (006):** código de 256 bits, de un solo uso, vencimiento, solo se guarda el hash (probado local).
- **Open redirect, GraphQL, WebSocket, SAML, XXE, SSTI:** N/A.

## Pendientes y decisión
1. Cada administrador activa su 2FA. 2. Captcha en registro/login (requiere cuenta gratuita de Cloudflare Turnstile). 3. Restore probado de un respaldo y respaldos automáticos (plan de pago de Supabase). 4. Alertas por picos de errores.
