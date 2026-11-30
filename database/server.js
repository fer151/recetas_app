import express from "express";
import cors from "cors";
import Database from "better-sqlite3";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const origenesPermitidos = new Set([
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
]);
app.use(cors({
  origin(origen, callback) {
    callback(null, !origen || origenesPermitidos.has(origen));
  },
}));
app.use(express.json());

const carpeta = dirname(fileURLToPath(import.meta.url));
const db = new Database(join(carpeta, "cocina_facil.db"));
db.pragma("foreign_keys = ON");

app.get("/api/categorias", (req, res) => {
  const categorias = db
    .prepare("SELECT id_categoria, nombre_categoria FROM categorias ORDER BY nombre_categoria")
    .all();

  res.json(categorias);
});

app.get("/api/ingredientes", (req, res) => {
  const ingredientes = db
    .prepare("SELECT id_ingrediente, nombre_ingrediente FROM ingredientes ORDER BY nombre_ingrediente")
    .all();

  res.json(ingredientes);
});

app.get("/api/recetas", (req, res) => {
  const filas = db.prepare(`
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
  `).all();

  const recetas = new Map();
  for (const fila of filas) {
    if (!recetas.has(fila.id_receta)) {
      recetas.set(fila.id_receta, {
        id_receta: fila.id_receta,
        nombre_receta: fila.nombre_receta,
        descripcion: fila.descripcion,
        instrucciones: fila.instrucciones,
        tiempo_preparacion: fila.tiempo_preparacion,
        imagen_url: fila.imagen_url,
        id_categoria: fila.id_categoria,
        categoria_nombre: fila.nombre_categoria,
        ingredientes: [],
      });
    }

    if (fila.id_ingrediente !== null) {
      recetas.get(fila.id_receta).ingredientes.push({
        nombre_ingrediente: fila.nombre_ingrediente,
        cantidad: fila.cantidad,
      });
    }
  }

  res.json([...recetas.values()]);
});

const guardarReceta = db.transaction((receta) => {
  const resultado = db.prepare(`
    INSERT INTO recetas
      (nombre_receta, descripcion, instrucciones, tiempo_preparacion, imagen_url, id_categoria)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    receta.nombre_receta,
    receta.descripcion || "",
    receta.instrucciones,
    receta.tiempo_preparacion || null,
    receta.imagen_url || null,
    receta.id_categoria || null
  );

  const idReceta = Number(resultado.lastInsertRowid);
  const agregarIngrediente = db.prepare(`
    INSERT INTO receta_ingredientes (id_receta, id_ingrediente, cantidad)
    VALUES (?, ?, ?)
  `);
  const buscarIngrediente = db.prepare(`
    SELECT id_ingrediente
    FROM ingredientes
    WHERE nombre_ingrediente = ? COLLATE NOCASE
  `);
  const crearIngrediente = db.prepare(`
    INSERT INTO ingredientes (nombre_ingrediente)
    VALUES (?)
  `);

  for (const ingrediente of receta.ingredientes) {
    let idIngrediente = ingrediente.id_ingrediente;

    if (!idIngrediente && ingrediente.nombre_ingrediente) {
      const existente = buscarIngrediente.get(ingrediente.nombre_ingrediente);
      idIngrediente = existente
        ? existente.id_ingrediente
        : Number(crearIngrediente.run(ingrediente.nombre_ingrediente).lastInsertRowid);
    }

    if (!idIngrediente) {
      throw new Error("Cada ingrediente debe tener un ID o nombre válido.");
    }

    agregarIngrediente.run(idReceta, idIngrediente, ingrediente.cantidad);
  }

  return idReceta;
});

app.post("/api/recetas", (req, res) => {
  const receta = req.body;

  if (
    !receta.nombre_receta ||
    !receta.instrucciones ||
    !Array.isArray(receta.ingredientes)
  ) {
    return res.status(400).json({ error: "Faltan datos de la receta." });
  }

  try {
    const id = guardarReceta(receta);
    res.status(201).json({ id_receta: id });
  } catch (error) {
    console.error("Error guardando receta:", error);
    res.status(400).json({ error: "No se pudo guardar la receta. Revisa categoría e ingredientes." });
  }
});

const puerto = Number(process.env.PORT) || 3000;
app.listen(puerto, () => {
  console.log(`API disponible en http://localhost:${puerto}`);
});