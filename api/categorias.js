import { getTursoClient } from "../lib/turso.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método no permitido." });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    const resultado = await getTursoClient().execute(
      "SELECT id_categoria, nombre_categoria FROM categorias ORDER BY nombre_categoria"
    );

    return res.status(200).json(
      resultado.rows.map((fila) => ({
        id_categoria: Number(fila.id_categoria),
        nombre_categoria: String(fila.nombre_categoria),
      }))
    );
  } catch (error) {
    console.error("Error consultando categorías en Turso:", error);
    return res.status(500).json({ error: "No se pudieron cargar las categorías." });
  }
}
