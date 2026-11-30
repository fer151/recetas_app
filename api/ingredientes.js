import { getTursoClient } from "../lib/turso.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método no permitido." });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    const resultado = await getTursoClient().execute(
      "SELECT id_ingrediente, nombre_ingrediente FROM ingredientes ORDER BY nombre_ingrediente"
    );

    return res.status(200).json(
      resultado.rows.map((fila) => ({
        id_ingrediente: Number(fila.id_ingrediente),
        nombre_ingrediente: String(fila.nombre_ingrediente),
      }))
    );
  } catch (error) {
    console.error("Error consultando ingredientes en Turso:", error);
    return res.status(500).json({ error: "No se pudieron cargar los ingredientes." });
  }
}
