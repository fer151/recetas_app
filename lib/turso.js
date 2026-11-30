import { createClient } from "@libsql/client";

let cliente;

export function getTursoClient() {
  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url || !authToken) {
    throw new Error("Faltan las variables de entorno de conexión a Turso.");
  }

  if (!cliente) {
    cliente = createClient({ url, authToken });
  }

  return cliente;
}
