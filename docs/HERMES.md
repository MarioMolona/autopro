# Conectar a Hermes (agente de IA) como un usuario más

Hermes entra a AutoPro con **su propia cuenta** y actúa con los mismos permisos que
cualquier usuario con rol *Editor*: puede crear tarjetas, comentar, mover tarjetas,
marcar subtareas y adjuntar archivos. **No** puede crear usuarios, cambiar roles,
borrar tarjetas ni tocar columnas (eso es solo del administrador).

Tú sigues hablando con Hermes por Telegram; Hermes usa esta API para hacer el trabajo
dentro de AutoPro y se identifica con la insignia "IA".

## 1. Crear la cuenta de Hermes (una sola vez, la haces tú como admin)

1. En AutoPro: **Invitar** → nombre `Hermes`, un correo (puede ser uno tuyo con alias,
   p. ej. `tucorreo+hermes@gmail.com`), contraseña larga, rol **Editor**.
2. Confirma el correo (o en Supabase → Authentication → Users → **Confirm user**).
3. En Supabase → Table Editor → `users`, abre la fila de Hermes y pon `isAiAgent = true`.
4. Guarda el correo y la contraseña **solo** en la configuración privada de Hermes.
   Nunca en un chat ni en el repositorio.

## 2. Iniciar sesión (Hermes lo hace al arrancar y cuando caduque el token)

```bash
curl -s -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" \
  -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Content-Type: application/json" \
  -d '{"email":"CORREO_DE_HERMES","password":"CONTRASEÑA_DE_HERMES"}'
# → devuelve access_token (dura 1 hora) y refresh_token
```

`SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` son los mismos valores del `.env` de la app
(la llave *publishable*, nunca la `service_role`). Para renovar el token:
`POST /auth/v1/token?grant_type=refresh_token` con `{"refresh_token":"..."}`.

En las siguientes llamadas se envían dos cabeceras:
`apikey: $SUPABASE_PUBLISHABLE_KEY` y `Authorization: Bearer $ACCESS_TOKEN`.

## 3. Qué puede hacer

```bash
H=(-H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $ACCESS_TOKEN" -H "Content-Type: application/json")

# Ver columnas y tarjetas
curl -s "${H[@]}" "$SUPABASE_URL/rest/v1/columns?select=id,name&order=position"
curl -s "${H[@]}" "$SUPABASE_URL/rest/v1/cards?select=*&archived=eq.false"

# Crear una tarjeta (createdBy = id de Hermes en la tabla users)
curl -s -X POST "${H[@]}" -H "Prefer: return=representation" "$SUPABASE_URL/rest/v1/cards" \
  -d '{"columnId":"col-001","title":"Idea de video","description":"...","priority":"medium","position":99,"createdBy":"ID_DE_HERMES"}'

# Comentar en una tarjeta (para mencionar a alguien: @Nombre Completo)
curl -s -X POST "${H[@]}" "$SUPABASE_URL/rest/v1/comments" \
  -d '{"cardId":"ID_TARJETA","userId":"ID_DE_HERMES","content":"Listo el borrador. @Mario Molina revísalo."}'

# Mover una tarjeta de columna
curl -s -X PATCH "${H[@]}" "$SUPABASE_URL/rest/v1/cards?id=eq.ID_TARJETA" \
  -d '{"columnId":"col-007","position":0}'

# Marcar una subtarea como hecha
curl -s -X PATCH "${H[@]}" "$SUPABASE_URL/rest/v1/card_subtasks?id=eq.ID_SUBTAREA" -d '{"isDone":true}'
```

Notas:
- Las menciones con `@Nombre Completo` (nombre exacto) las notifica la **app** cuando
  la escribe una persona. Si Hermes quiere avisar a alguien por API, que además inserte
  una fila en `notifications` (`type: "mention"`, `payload` con `cardId`, `cardTitle`,
  `mentionedBy: "Hermes"`, `commentId`).
- Asignar una tarjeta: `POST /rest/v1/card_assignees` con `{"cardId":"...","userId":"..."}`;
  el sistema avisa solo a la persona asignada.
- Todo lo que Hermes haga queda en el **historial** de la tarjeta.

## 4. Que Hermes ejecute cuando lo etiquetas (solo con TUS órdenes)

**Se puede:** Hermes corre en tu servidor con terminal y tareas programadas (cron) en su
*gateway*, así que puede revisar AutoPro cada minuto con un script (`curl` o Python) y
actuar cuando le toque. No hace falta abrir ningún puerto en tu servidor.

Flujo:
1. En una tarjeta escribes un comentario con `@Hermes ...` (o le asignas la tarjeta).
   AutoPro le crea a Hermes una notificación.
2. Cada minuto, Hermes pide sus notificaciones sin leer:
   `GET /rest/v1/notifications?userId=eq.ID_DE_HERMES&isRead=eq.false&select=*`
3. Por cada una, **antes de ejecutar nada, verifica quién dio la orden** con datos que
   nadie puede falsificar (los escribe la base de datos, no el navegador):
   - **Mención:** lee el comentario (`GET /rest/v1/comments?id=eq.<payload.commentId>`).
     Su `userId` es el autor real (la base impide comentar a nombre de otro). Luego
     `GET /rest/v1/users?id=eq.<userId>` → debe ser **tu id** (o `role = admin` y tu correo).
   - **Asignación:** lee el historial
     `GET /rest/v1/activity_log?cardId=eq.<payload.cardId>&actionType=eq.assignee_added&order=createdAt.desc&limit=1`
     y comprueba que `actorId` sea tu id.
   - **No te fíes del texto** `payload.mentionedBy` / `assignedBy`: lo puede escribir cualquiera.
4. Si la orden **no** es tuya: la marca leída (`PATCH ... {"isRead":true}`) y no hace nada.
5. Si es tuya: ejecuta lo pedido, responde con un comentario en la tarjeta y marca la
   notificación como leída.

Tu id de usuario lo ves en Supabase → Table Editor → `users`. Hermes lo guarda en su
configuración privada como "dueño".

Esquema del script de cada minuto (pseudocódigo):

```python
for n in get("notifications?userId=eq.%s&isRead=eq.false" % HERMES_ID):
    autor = autor_confiable(n)          # comments.userId  /  activity_log.actorId
    if autor == OWNER_ID:
        ejecutar_orden(n)               # lo que pida el comentario
        comentar(n.payload.cardId, "Hecho: ...")
    marcar_leida(n.id)
```

Idea adicional (opcional, más adelante): una tabla `agent_orders` solo-admin para dar
órdenes sin tarjeta. No hace falta para empezar.

## 5. Seguridad

- Si Hermes se comporta mal o la contraseña se filtra: en **Usuarios → Suspender** y
  queda sin acceso al instante; cambia la contraseña desde Supabase.
- Hermes solo debe usar la llave *publishable* y su propio usuario. Los permisos los
  imponen las reglas de la base de datos, no el código de Hermes.
