# AWS Face Liveness

## Variables de entorno

El backend carga la configuración desde `.env` mediante `dotenv`. Para conectarse a PostgreSQL utiliza estas variables individuales:

- `DB_HOST`: host del servidor PostgreSQL de AWS.
- `DB_PORT`: puerto de PostgreSQL, normalmente `5432`.
- `DB_USER`: usuario de la base de datos.
- `DB_PASSWORD`: contraseña de ese usuario.
- `DB_NAME`: nombre de la base de datos; en AWS es `appweb_db`.

La integración de Face Liveness también requiere `FACE_LIVENESS_CREATE_URL` con la Function URL de `FaceLivenessCreateSession`, `FACE_LIVENESS_RESULTS_URL` con la Function URL de `getSessionResults` y `AWS_REGION=us-east-1`. Las Function URLs tienen Auth type NONE, por lo que no se requieren claves de acceso de AWS. Mantén las URL y credenciales en el entorno, no en el código.

## Persistencia

La migración debe ejecutarse contra la base PostgreSQL de AWS llamada `appweb_db`. El backend lee las variables `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME` desde `.env`; `psql` no carga automáticamente ese archivo. Al ejecutar la migración desde PowerShell, configura las variables correspondientes en el entorno de la terminal y usa `-W` para que `psql` solicite la contraseña sin incluirla en el comando:

```powershell
psql -h $env:DB_HOST -p $env:DB_PORT -U $env:DB_USER -d appweb_db -W -v ON_ERROR_STOP=1 -f database/migrations/005_create_face_liveness_verifications.sql
```

## API

Ambas rutas requieren `Authorization: Bearer <token>` obtenido mediante el login existente. La identidad del usuario se toma del JWT validado por `authenticateToken`; Android no envía el ID del usuario. Cada sesión queda asociada al usuario autenticado y solo ese usuario puede consultar su resultado.

`POST /api/liveness/session` no acepta cuerpo ni un ID de usuario. Respuesta `201`:

```json
{ "success": true, "sessionId": "...", "region": "us-east-1" }
```

`POST /api/liveness/result` recibe `{ "sessionId": "..." }`. Respuesta `200`:

```json
{
  "success": true,
  "status": "SUCCEEDED",
  "confidence": 99.5,
  "verified": true,
  "referenceImageReceived": true,
  "region": "us-east-1"
}
```

`verified` solo es `true` para `SUCCEEDED`. `referenceImageBase64` se recibe desde Lambda, pero no se almacena, devuelve ni registra. La API informa si llegó; falta definir destino de almacenamiento cifrado, controles de acceso, retención y eliminación antes de conservarla para comparación facial.

Los errores usan `success: false` y mensajes genéricos: `400` por entrada inválida, `401` por falta de autenticación, `404` si la sesión no pertenece al usuario y `502` por error al comunicarse o procesar la respuesta Lambda.
