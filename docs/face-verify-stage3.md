# FaceVerify: Face Liveness y comparación

## Flujo y API del backend

Las rutas requieren `Authorization: Bearer <JWT>`.

1. `GET /api/personas` lista solo personas cuyo `created_by` es el usuario autenticado. La imagen BYTEA no se devuelve.
2. `POST /api/liveness/session` recibe `{ "personId": "55" }`. El backend verifica propiedad, llama la Function URL 1 y registra la sesión con esa persona.
3. El plugin nativo `FaceLiveness` abre Amplify `FaceLivenessDetector` en Android con `sessionId` y `region`. Android transmite el vídeo mediante el SDK; Angular no recibe credenciales AWS ni imagen de referencia.
4. Tras completar la pantalla nativa, Ionic consulta `POST /api/liveness/result` con `{ "sessionId": "…" }`. El backend consulta la Function URL 2. Si `status` es `SUCCEEDED`, obtiene la foto de la persona usando simultáneamente `person_id` y `user_id`, valida la referencia de Liveness y llama a la Function URL 3.
5. El resultado facial se guarda aparte en `face_comparison_results`. `verified` solo es `true` cuando Liveness terminó en `SUCCEEDED` y CompareFaces respondió con `matched: true`.

La respuesta de `/api/liveness/result` distingue ambas decisiones:

```json
{
  "success": true,
  "status": "SUCCEEDED",
  "confidence": 98.4,
  "livenessVerified": true,
  "comparison": {
    "status": "SUCCEEDED",
    "matched": true,
    "similarity": 96.8,
    "threshold": 90
  },
  "verified": true,
  "region": "us-east-1"
}
```

`FAILED` y `EXPIRED` nunca disparan CompareFaces. Si falta una imagen válida o falla la Lambda 3, `comparison.status` es `FAILED`, `matched` y `similarity` son `null`, y `verified` es `false`. Una falta de coincidencias es distinta: `comparison.status` es `SUCCEEDED`, `matched` es `false` y la similitud se compara con el umbral.

## Variables de entorno

Añadir al `.env` del backend, sin guardar valores en Angular:

```dotenv
FACE_LIVENESS_CREATE_URL=<Function URL 1 existente>
FACE_LIVENESS_RESULTS_URL=<Function URL 2 existente>
FACE_LIVENESS_URL_AUTH_TYPE=NONE
FACE_COMPARISON_URL=<Function URL 3 desplegada>
FACE_COMPARISON_URL_AUTH_TYPE=AWS_IAM
FACE_COMPARISON_THRESHOLD=90
AWS_REGION=us-east-1
```

Las URLs 1 y 2 están configuradas fuera de este checkout y este repositorio no contiene sus valores ni su código fuente. En la configuración documentada actualmente ambas usan `AuthType=NONE`; eso significa que cualquiera que conozca esas URLs puede invocarlas. Para producción, cambia sus Function URLs a `AWS_IAM`, configura `FACE_LIVENESS_URL_AUTH_TYPE=AWS_IAM` y concede al rol del backend `lambda:InvokeFunctionUrl` y `lambda:InvokeFunction` para esas funciones. El cliente del backend ya firma requests AWS Signature V4 cuando el auth type es `AWS_IAM`.

La Function URL 3 que crea la plantilla siguiente está protegida con `AWS_IAM`. El backend necesita esas mismas dos acciones IAM para invocarla. La app móvil solo conserva el JWT del backend; no contiene claves AWS ni credenciales temporales.

## Las tres Function URLs

### 1. Crear sesión Face Liveness

- **URL:** valor de `FACE_LIVENESS_CREATE_URL`; existente, el valor no está en el repositorio.
- **Método:** `POST`; sin cuerpo.
- **Autenticación actual documentada:** `NONE`. Recomendación: `AWS_IAM` y firma SigV4 desde el backend.
- **Request:** sin parámetros.
- **Respuesta normalizada:** `{"sessionId":"…"}` o la forma AWS `{"SessionId":"…"}`.
- **Prueba actual con Auth NONE:**

```bash
curl -X POST "$FACE_LIVENESS_CREATE_URL"
```

### 2. Obtener el resultado y la imagen de referencia

- **URL:** valor de `FACE_LIVENESS_RESULTS_URL`; existente, el valor no está en el repositorio.
- **Método:** `POST`.
- **Autenticación actual documentada:** `NONE`. Recomendación: `AWS_IAM` y firma SigV4 desde el backend.
- **Cuerpo:** `sessionId` devuelto por Lambda 1.
- **Respuesta que el backend acepta:** `status`/`Status`, `confidence`/`Confidence` y una imagen Base64 en `referenceImageBase64`, `ReferenceImage.Bytes` o equivalente.
- **Prueba actual con Auth NONE:**

```powershell
curl -X POST "$FACE_LIVENESS_RESULTS_URL" `
  -H "Content-Type: application/json" `
  -d '{"sessionId":"<SESSION_ID>"}'
```

La imagen Base64 solo pasa entre Lambda 2 y el backend en memoria; nunca se devuelve al cliente, se persiste ni se escribe en logs.

### 3. CompareFaces

- **URL:** salida `CompareFacesFunctionUrl` del stack SAM de `lambdas/CompareFaces`; se crea al desplegar.
- **Método:** `POST`.
- **Autenticación:** `AWS_IAM` obligatoria; firma SigV4. El cliente móvil no debe invocarla.
- **Cuerpo:** las dos imágenes JPEG codificadas como Base64 y `threshold` de 0 a 100. El backend redimensiona y comprime copias de comparación a como máximo 1.85 MB cada una para permanecer bajo el límite de request de la Function URL; PostgreSQL conserva la foto original.
- **Respuesta:** `{ "success": true, "matched": true, "similarity": 96.8, "threshold": 90 }`.
- **Ejemplo para Postman:** método POST a la URL de Lambda 3, Body → raw → JSON con el ejemplo siguiente, y Authorization → AWS Signature con región `us-east-1` y servicio `lambda`. Usa credenciales de un perfil de desarrollo permitido; nunca las pongas en el JSON ni en la aplicación.

```json
{
  "sourceImageBase64": "<BASE64_JPEG_DE_FOTO_REGISTRADA>",
  "targetImageBase64": "<BASE64_JPEG_DE_REFERENCIA_LIVENESS>",
  "threshold": 90
}
```

Las dos imágenes deben ser archivos JPEG o PNG válidos. El request directo de prueba no debe copiar imágenes reales a tickets, colecciones compartidas o logs.

## Despliegue de Lambda 3

Desde `Backend/lambdas/CompareFaces` instala las dependencias del paquete y despliega `template.yaml` con AWS SAM. La plantilla crea una Function URL `AWS_IAM` y da a su rol únicamente `rekognition:CompareFaces` (con el alcance de recurso que soporta esa acción). La URL real aparecerá como salida `CompareFacesFunctionUrl`; coloca ese valor en `FACE_COMPARISON_URL` del backend.

El rol Cognito no autenticado que usa Amplify Android necesita únicamente `rekognition:StartFaceLivenessSession`. Confirma esa política en la Identity Pool ya configurada; el JSON de Amplify incluido en el nuevo proyecto reutiliza la Identity Pool del Android existente. El rol del backend necesita las acciones IAM de invocación URL para las funciones que configures con `AWS_IAM`. Las Lambdas 1 y 2 mantienen sus propios roles para `CreateFaceLivenessSession` y `GetFaceLivenessSessionResults`.

Ejecuta las migraciones en este orden sobre la base existente: `006_create_verified_persons.sql` si aún no se aplicó, `005_create_face_liveness_verifications.sql` si aún no se aplicó y después `007_add_person_face_comparison.sql`. La 007 añade el vínculo `person_id`, el estado `EXPIRED` y la tabla independiente de comparación; no almacena la foto de Liveness.

## Evidencia de pruebas

`npm test` en el paquete Lambda verifica éxito, no coincidencia, formato/tamaño inválido y errores de Rekognition con un cliente simulado. `npm test` en el backend incluye un flujo local con Function URL stand-ins para crear sesión, devolver resultado, normalizar imágenes y responder CompareFaces; también cubre expiración, fallo de Liveness, falta de referencia y propietario de la foto. Estas pruebas no llaman AWS ni PostgreSQL.

Para una prueba real, configura las Function URLs, despliega la Lambda 3, aplica migraciones, configura Cognito/IAM y backend, inicia sesión en la app y ejecuta el flujo en un dispositivo Android con cámara. No hay evidencia de invocación real a las Lambdas o de ejecución de Amplify en dispositivo en esta etapa local.
