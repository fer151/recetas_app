import { createClient } from "@libsql/client";

let cliente;
let claveActual = "";

function validarConfiguracionTurso(url, authToken) {
  if (!url || !authToken) {
    throw new Error(
      "Configura TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en las variables de entorno para conectar con Turso en la nube."
    );
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(
      "TURSO_DATABASE_URL no es una URL válida. Debe ser una URL de Turso en la nube (libsql://... o https://...)."
    );
  }

  const protocoloPermitido = parsed.protocol === "libsql:" || parsed.protocol === "https:";
  const esHostLocal =
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "::1";

  if (!protocoloPermitido || esHostLocal) {
    throw new Error(
      "Solo se permite conexión a la base de datos de Turso en la nube (libsql:// o https://). No se permiten bases de datos locales."
    );
  }
}

export function getTursoClient() {
  const url = (process.env.TURSO_DATABASE_URL || "").trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || "").trim();

  validarConfiguracionTurso(url, authToken);

  const clave = `${url}|${authToken}`;
  if (!cliente || claveActual !== clave) {
    cliente = createClient({ url, authToken });
    claveActual = clave;
  }

  return cliente;
}
