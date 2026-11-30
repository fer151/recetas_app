import { getTursoClient } from "../lib/turso.js";

function serializarRecetas(filas) {
  const recetas = new Map();

  for (const fila of filas) {
    const id = Number(fila.id_receta);

    if (!recetas.has(id)) {
      recetas.set(id, {
        id_receta: id,
        nombre_receta: String(fila.nombre_receta),
        descripcion: fila.descripcion || "",
        instrucciones: String(fila.instrucciones),
        tiempo_preparacion: fila.tiempo_preparacion === null
          ? null
          : Number(fila.tiempo_preparacion),
        imagen_url: fila.imagen_url || "",
        id_categoria: fila.id_categoria === null ? null : Number(fila.id_categoria),
        categoria_nombre: fila.nombre_categoria || null,
        ingredientes: [],
      });
    }

    if (fila.id_ingrediente !== null) {
      recetas.get(id).ingredientes.push({
        nombre_ingrediente: String(fila.nombre_ingrediente),
        cantidad: String(fila.cantidad),
      });
    }
  }

  return [...recetas.values()];
}

async function listarRecetas(res, db) {
  const resultado = await db.execute(`
    SELECT
      r.id_receta,
      r.nombre_receta,
      r.descripcion,
      r.instrucciones,
      r.tiempo_preparacion,
      r.imagen_url,
      r.id_categoria,
      c.nombre_categoria,
      ri.id_ingrediente,
      i.nombre_ingrediente,
      ri.cantidad
    FROM recetas r
    LEFT JOIN categorias c ON c.id_categoria = r.id_categoria
    LEFT JOIN receta_ingredientes ri ON ri.id_receta = r.id_receta
    LEFT JOIN ingredientes i ON i.id_ingrediente = ri.id_ingrediente
    ORDER BY r.id_receta, ri.id_receta_ingrediente
  `);

  return res.status(200).json(serializarRecetas(resultado.rows));
}

function validarReceta(receta) {
  if (
    !receta ||
    typeof receta.nombre_receta !== "string" ||
    !receta.nombre_receta.trim() ||
    typeof receta.instrucciones !== "string" ||
    !receta.instrucciones.trim() ||
    !Array.isArray(receta.ingredientes) ||
    receta.ingredientes.length === 0
  ) {
    return "Completa el nombre, las instrucciones y al menos un ingrediente.";
  }

  const categoriaId = Number(receta.id_categoria);
  if (!Number.isInteger(categoriaId) || categoriaId < 1) {
    return "Selecciona una categoría válida.";
  }

  if (
    receta.ingredientes.some(
      (ingrediente) =>
        typeof ingrediente.nombre_ingrediente !== "string" ||
        !ingrediente.nombre_ingrediente.trim() ||
        typeof ingrediente.cantidad !== "string" ||
        !ingrediente.cantidad.trim()
    )
  ) {
    return "Cada ingrediente debe tener nombre y cantidad.";
  }

  return null;
}

async function crearReceta(req, res, db) {
  const receta = req.body;
  const errorValidacion = validarReceta(receta);

  if (errorValidacion) {
    return res.status(400).json({ error: errorValidacion });
  }

  const tiempo = receta.tiempo_preparacion
    ? Number(receta.tiempo_preparacion)
    : null;
  if (tiempo !== null && (!Number.isInteger(tiempo) || tiempo < 1)) {
    return res.status(400).json({ error: "El tiempo debe ser un número positivo." });
  }

  let transaccion;
  try {
    transaccion = await db.transaction("write");

    const categoria = await transaccion.execute({
      sql: "SELECT id_categoria FROM categorias WHERE id_categoria = ?",
      args: [Number(receta.id_categoria)],
    });
    if (categoria.rows.length === 0) {
      await transaccion.rollback();
      return res.status(400).json({ error: "La categoría seleccionada no existe." });
    }

    const insertada = await transaccion.execute({
      sql: `
        INSERT INTO recetas
          (nombre_receta, descripcion, instrucciones, tiempo_preparacion, imagen_url, id_categoria)
        VALUES (?, ?, ?, ?, ?, ?)
      `,
      args: [
        receta.nombre_receta.trim(),
        typeof receta.descripcion === "string" ? receta.descripcion.trim() : "",
        receta.instrucciones.trim(),
        tiempo,
        typeof receta.imagen_url === "string" ? receta.imagen_url.trim() : "",
        Number(receta.id_categoria),
      ],
    });

    const idReceta = Number(insertada.lastInsertRowid);

    for (const ingrediente of receta.ingredientes) {
      const nombre = ingrediente.nombre_ingrediente.trim();
      const existente = await transaccion.execute({
        sql: `
          SELECT id_ingrediente
          FROM ingredientes
          WHERE nombre_ingrediente = ? COLLATE NOCASE
          LIMIT 1
        `,
        args: [nombre],
      });

      const idIngrediente = existente.rows.length > 0
        ? Number(existente.rows[0].id_ingrediente)
        : Number((await transaccion.execute({
            sql: "INSERT INTO ingredientes (nombre_ingrediente) VALUES (?)",
            args: [nombre],
          })).lastInsertRowid);

      await transaccion.execute({
        sql: `
          INSERT INTO receta_ingredientes (id_receta, id_ingrediente, cantidad)
          VALUES (?, ?, ?)
        `,
        args: [idReceta, idIngrediente, ingrediente.cantidad.trim()],
      });
    }

    await transaccion.commit();
    return res.status(201).json({ id_receta: idReceta });
  } catch (error) {
    if (transaccion) {
      try {
        await transaccion.rollback();
      } catch (errorRollback) {
        console.error("Error revirtiendo la transacción de receta:", errorRollback);
      }
    }
    console.error("Error guardando receta en Turso:", error);
    return res.status(500).json({ error: "No se pudo guardar la receta." });
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Método no permitido." });
  }

  try {
    const db = getTursoClient();
    if (req.method === "GET") {
      return await listarRecetas(res, db);
    }
    return await crearReceta(req, res, db);
  } catch (error) {
    console.error("Error en el endpoint de recetas:", error);
    return res.status(500).json({ error: "No se pudieron procesar las recetas." });
  }
}
