# Cocina Fácil (React + Vite + Vercel + Turso)

Esta aplicación utiliza **exclusivamente** una base de datos **Turso** en la nube a través de las funciones serverless de Vercel (`/api/*`). No utiliza base de datos local.

## Configurar Vercel + Turso

1. En Turso, obtén la URL (`libsql://...turso.io`) y genera un **Auth Token** con permisos de lectura y escritura.
2. En **Vercel → Project Settings → Environment Variables**, agrega para **Production** y **Preview**:
   - `TURSO_DATABASE_URL`: `libsql://tu-base-de-datos.turso.io`
   - `TURSO_AUTH_TOKEN`: tu token de Turso
3. Asegúrate de **no** tener `VITE_API_URL` apuntando a `localhost`. Si la API vive en el mismo proyecto de Vercel, deja `VITE_API_URL` sin definir (usa `/api` automáticamente).
4. Sube tus cambios a GitHub y realiza un **Redeploy** en Vercel.
5. Verifica la conexión abriendo `https://tu-proyecto.vercel.app/api/salud` → debe responder `{"ok":true,"database":"Turso"}`.

Al recibir la primera petición, la API crea automáticamente las tablas faltantes en Turso.

## Desarrollo local conectado a Turso en la nube

1. Copia `.env.example` como `.env` y coloca tu `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`. No subas `.env` al repositorio.
2. Instala dependencias con `npm install`.
3. Inicia la API con `npm run server` y el frontend con `npm run dev`.
