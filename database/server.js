import express from "express";
import cors from "cors";
import Database from "better-sqlite3";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const esOrigenLocal = (origen) => {
  if (!origen) return true;
  try {
    const { hostname } = new URL(origen);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
};

app.use(cors({
  origin(origen, callback) {
    callback(null, esOrigenLocal(origen));
  },
}));
app.use(express.json());

const carpeta = dirname(fileURLToPath(import.meta.url));
const db = new Database(join(carpeta, "cocina_facil.db"));
db.pragma("foreign_keys = ON");

const normalizarTexto = (texto = "") =>
  String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

function hashearContrasena(contrasena) {
  const sal = randomBytes(16).toString("hex");
  const hash = scryptSync(contrasena, sal, 64).toString("hex");
  return `scrypt:${sal}:${hash}`;
}

function verificarContrasena(contrasena, guardada) {
  if (typeof guardada !== "string") return false;
  if (guardada.startsWith("scrypt:")) {
    const [, sal, hashHex] = guardada.split(":");
    if (!sal || !hashHex) return false;
    const hashCalculado = scryptSync(contrasena, sal, 64);
    const hashEsperado = Buffer.from(hashHex, "hex");
    return (
      hashCalculado.length === hashEsperado.length &&
      timingSafeEqual(hashCalculado, hashEsperado)
    );
  }
  return contrasena === guardada;
}

function sanitizarUsuario(usuario) {
  if (!usuario) return null;
  return {
    id_usuario: usuario.id_usuario,
    nombre: usuario.nombre,
    correo: usuario.correo,
    tipo_usuario: usuario.tipo_usuario === "chef" ? "chef" : "personal",
  };
}

function enteroOpcional(valor, minimo, maximo) {
  if (valor === null || valor === undefined || valor === "") return null;
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < minimo || (maximo !== undefined && numero > maximo)) {
    return NaN;
  }
  return numero;
}

function validarUsuario(idUsuarioRaw) {
  const idUsuario = enteroOpcional(idUsuarioRaw, 1);
  if (!idUsuario || Number.isNaN(idUsuario)) return null;
  return db
    .prepare("SELECT id_usuario, nombre, correo, tipo_usuario FROM usuarios WHERE id_usuario = ?")
    .get(idUsuario) || null;
}

function asegurarEsquema() {
  const existeTabla = (nombre) =>
    Boolean(
      db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name = ?").get(nombre)
    );

  const alacenaExistia = existeTabla("alacena_usuario");
  const favoritosUsuarioExistia = existeTabla("favoritos_usuario");

  const columnasRecetas = new Set(
    db.prepare("PRAGMA table_info(recetas)").all().map((col) => col.name)
  );

  if (!columnasRecetas.has("porciones")) {
    db.exec("ALTER TABLE recetas ADD COLUMN porciones INTEGER");
  }
  if (!columnasRecetas.has("calificacion")) {
    db.exec("ALTER TABLE recetas ADD COLUMN calificacion INTEGER");
  }
  if (!columnasRecetas.has("video_url")) {
    db.exec("ALTER TABLE recetas ADD COLUMN video_url TEXT");
  }
  if (!columnasRecetas.has("id_usuario")) {
    db.exec("ALTER TABLE recetas ADD COLUMN id_usuario INTEGER REFERENCES usuarios(id_usuario) ON DELETE SET NULL");
  }
  if (!columnasRecetas.has("certificada")) {
    db.exec("ALTER TABLE recetas ADD COLUMN certificada INTEGER NOT NULL DEFAULT 0");
  }

  const columnasUsuarios = new Set(
    db.prepare("PRAGMA table_info(usuarios)").all().map((col) => col.name)
  );
  if (!columnasUsuarios.has("tipo_usuario")) {
    db.exec("ALTER TABLE usuarios ADD COLUMN tipo_usuario TEXT NOT NULL DEFAULT 'personal'");
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS calificaciones (
      id_calificacion INTEGER PRIMARY KEY AUTOINCREMENT,
      id_usuario INTEGER NOT NULL,
      id_receta INTEGER,
      receta_clave TEXT NOT NULL,
      puntuacion INTEGER NOT NULL CHECK (puntuacion BETWEEN 1 AND 5),
      fecha_actualizacion TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (id_usuario, receta_clave),
      FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
      FOREIGN KEY (id_receta) REFERENCES recetas(id_receta) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favoritos_usuario (
      id_favorito INTEGER PRIMARY KEY AUTOINCREMENT,
      id_usuario INTEGER NOT NULL,
      id_receta INTEGER,
      receta_clave TEXT NOT NULL,
      UNIQUE (id_usuario, receta_clave),
      FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
      FOREIGN KEY (id_receta) REFERENCES recetas(id_receta) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS alacena_usuario (
      id_alacena INTEGER PRIMARY KEY AUTOINCREMENT,
      id_usuario INTEGER NOT NULL,
      nombre TEXT NOT NULL,
      clave TEXT NOT NULL,
      emoji TEXT NOT NULL DEFAULT '🥫',
      UNIQUE (id_usuario, clave),
      FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS compras_usuario (
      id_compra INTEGER PRIMARY KEY AUTOINCREMENT,
      id_usuario INTEGER NOT NULL,
      nombre TEXT NOT NULL,
      clave TEXT NOT NULL,
      cantidad TEXT NOT NULL DEFAULT '',
      comprado INTEGER NOT NULL DEFAULT 0,
      UNIQUE (id_usuario, clave),
      FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
    );
  `);

  db.prepare(`
    INSERT OR IGNORE INTO usuarios (nombre, correo, contrasena, tipo_usuario)
    VALUES (?, ?, ?, ?)
  `).run("Chef Sofía", "chef@cocinafacil.com", "123456", "chef");

  const categoriasBase = [
    "Desayunos",
    "Comidas",
    "Cenas",
    "Postres",
    "Rápidas",
    "Bebidas",
    "Almuerzo",
    "Snack",
  ];
  const insertarCategoria = db.prepare(
    "INSERT OR IGNORE INTO categorias (nombre_categoria) VALUES (?)"
  );
  for (const nombre of categoriasBase) {
    insertarCategoria.run(nombre);
  }

  // Migración única de favoritos existentes y alacenas de prueba distintas para cada usuario demo
  if (!favoritosUsuarioExistia) {
    const legados = db.prepare(`
      SELECT f.id_usuario, f.id_receta, r.nombre_receta
      FROM favoritos f
      JOIN recetas r ON r.id_receta = f.id_receta
    `).all();
    const insertarFav = db.prepare(`
      INSERT OR IGNORE INTO favoritos_usuario (id_usuario, id_receta, receta_clave)
      VALUES (?, ?, ?)
    `);
    for (const fila of legados) {
      insertarFav.run(fila.id_usuario, fila.id_receta, normalizarTexto(fila.nombre_receta));
    }
  }

  if (!alacenaExistia) {
    const luis = db.prepare("SELECT id_usuario FROM usuarios WHERE lower(correo) = ?").get("luis@cocinafacil.com");
    const sofia = db.prepare("SELECT id_usuario FROM usuarios WHERE lower(correo) = ?").get("chef@cocinafacil.com");
    const insertarAlacena = db.prepare(`
      INSERT OR IGNORE INTO alacena_usuario (id_usuario, nombre, clave, emoji)
      VALUES (?, ?, ?, ?)
    `);

    if (luis) {
      for (const [nombre, emoji] of [
        ["Huevo", "🥚"],
        ["Tomate", "🍅"],
        ["Queso", "🧀"],
        ["Leche", "🥛"],
      ]) {
        insertarAlacena.run(luis.id_usuario, nombre, normalizarTexto(nombre), emoji);
      }
    }

    if (sofia) {
      for (const [nombre, emoji] of [
        ["Huevo", "🥚"],
        ["Tomate", "🍅"],
        ["Cebolla", "🧅"],
        ["Sal", "🧂"],
        ["Aceite", "🫒"],
        ["Tortilla de maíz", "🫓"],
        ["Queso Oaxaca", "🧀"],
      ]) {
        insertarAlacena.run(sofia.id_usuario, nombre, normalizarTexto(nombre), emoji);
      }
    }
  }
}

asegurarEsquema();

function construirResumenCalificaciones(filas) {
  const mapa = {};
  for (const fila of filas) {
    if (!mapa[fila.receta_clave]) {
      mapa[fila.receta_clave] = {
        suma: 0,
        total: 0,
        promedio: null,
        porUsuario: {},
      };
    }
    const entrada = mapa[fila.receta_clave];
    entrada.suma += fila.puntuacion;
    entrada.total += 1;
    entrada.porUsuario[fila.id_usuario] = fila.puntuacion;
  }

  for (const clave of Object.keys(mapa)) {
    const entrada = mapa[clave];
    entrada.promedio = Number((entrada.suma / entrada.total).toFixed(1));
    delete entrada.suma;
  }

  return mapa;
}

app.get("/api/salud", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/login", (req, res) => {
  const correo = typeof req.body?.correo === "string" ? req.body.correo.trim().toLowerCase() : "";
  const contrasena = typeof req.body?.contrasena === "string" ? req.body.contrasena : "";

  if (!correo || !contrasena) {
    return res.status(400).json({ error: "Ingresa tu correo y contraseña." });
  }

  const usuario = db
    .prepare("SELECT * FROM usuarios WHERE lower(correo) = ?")
    .get(correo);

  if (!usuario || !verificarContrasena(contrasena, usuario.contrasena)) {
    return res.status(401).json({ error: "Correo o contraseña incorrectos." });
  }

  res.json({ usuario: sanitizarUsuario(usuario) });
});

app.post("/api/auth/registro", (req, res) => {
  const nombre = typeof req.body?.nombre === "string" ? req.body.nombre.trim() : "";
  const correo = typeof req.body?.correo === "string" ? req.body.correo.trim().toLowerCase() : "";
  const contrasena = typeof req.body?.contrasena === "string" ? req.body.contrasena : "";
  const tipoUsuario = req.body?.tipo_usuario === "chef" ? "chef" : "personal";

  if (!nombre || !correo || contrasena.length < 4) {
    return res.status(400).json({
      error: "Completa nombre, correo y una contraseña de al menos 4 caracteres.",
    });
  }

  const existente = db
    .prepare("SELECT id_usuario FROM usuarios WHERE lower(correo) = ?")
    .get(correo);
  if (existente) {
    return res.status(409).json({ error: "Ya existe una cuenta registrada con ese correo." });
  }

  const hash = hashearContrasena(contrasena);
  const resultado = db.prepare(`
    INSERT INTO usuarios (nombre, correo, contrasena, tipo_usuario)
    VALUES (?, ?, ?, ?)
  `).run(nombre, correo, hash, tipoUsuario);

  const nuevoUsuario = db
    .prepare("SELECT * FROM usuarios WHERE id_usuario = ?")
    .get(Number(resultado.lastInsertRowid));

  res.status(201).json({ usuario: sanitizarUsuario(nuevoUsuario) });
});

// ---- ALACENA POR USUARIO ----
app.get("/api/alacena", (req, res) => {
  const usuario = validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const items = db.prepare(`
    SELECT id_alacena AS id, nombre, emoji
    FROM alacena_usuario
    WHERE id_usuario = ?
    ORDER BY id_alacena ASC
  `).all(usuario.id_usuario);

  res.json(items);
});

app.post("/api/alacena", (req, res) => {
  const usuario = validarUsuario(req.body?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Debes iniciar sesión para modificar tu alacena." });
  }

  const nombre = typeof req.body?.nombre === "string" ? req.body.nombre.trim() : "";
  const emoji = typeof req.body?.emoji === "string" && req.body.emoji.trim() ? req.body.emoji.trim() : "🥫";
  const clave = normalizarTexto(nombre);

  if (!nombre || !clave) {
    return res.status(400).json({ error: "Nombre de ingrediente inválido." });
  }

  const existente = db.prepare(`
    SELECT id_alacena AS id, nombre, emoji
    FROM alacena_usuario
    WHERE id_usuario = ? AND clave = ?
  `).get(usuario.id_usuario, clave);

  if (existente) {
    return res.status(409).json({ error: "El ingrediente ya está en tu alacena.", item: existente });
  }

  const resultado = db.prepare(`
    INSERT INTO alacena_usuario (id_usuario, nombre, clave, emoji)
    VALUES (?, ?, ?, ?)
  `).run(usuario.id_usuario, nombre, clave, emoji);

  res.status(201).json({
    id: Number(resultado.lastInsertRowid),
    nombre,
    emoji,
  });
});

app.delete("/api/alacena/:id", (req, res) => {
  const usuario = validarUsuario(req.query?.id_usuario);
  const idAlacena = enteroOpcional(req.params.id, 1);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }
  if (!idAlacena || Number.isNaN(idAlacena)) {
    return res.status(400).json({ error: "ID de ingrediente inválido." });
  }

  db.prepare("DELETE FROM alacena_usuario WHERE id_alacena = ? AND id_usuario = ?")
    .run(idAlacena, usuario.id_usuario);

  res.json({ ok: true });
});

// ---- FAVORITOS POR USUARIO ----
app.get("/api/favoritos", (req, res) => {
  const usuario = validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const filas = db.prepare(`
    SELECT receta_clave
    FROM favoritos_usuario
    WHERE id_usuario = ?
    ORDER BY id_favorito ASC
  `).all(usuario.id_usuario);

  res.json(filas.map((f) => f.receta_clave));
});

app.post("/api/favoritos/toggle", (req, res) => {
  const usuario = validarUsuario(req.body?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const recetaClave = typeof req.body?.receta_clave === "string"
    ? normalizarTexto(req.body.receta_clave)
    : "";
  const idReceta = enteroOpcional(req.body?.id_receta, 1);

  if (!recetaClave) {
    return res.status(400).json({ error: "Clave de receta obligatoria." });
  }

  const existente = db.prepare(`
    SELECT id_favorito
    FROM favoritos_usuario
    WHERE id_usuario = ? AND receta_clave = ?
  `).get(usuario.id_usuario, recetaClave);

  if (existente) {
    db.prepare("DELETE FROM favoritos_usuario WHERE id_favorito = ?").run(existente.id_favorito);
  } else {
    let idRecetaValido = null;
    if (idReceta && !Number.isNaN(idReceta)) {
      const rec = db.prepare("SELECT id_receta FROM recetas WHERE id_receta = ?").get(idReceta);
      if (rec) idRecetaValido = idReceta;
    }
    db.prepare(`
      INSERT INTO favoritos_usuario (id_usuario, id_receta, receta_clave)
      VALUES (?, ?, ?)
    `).run(usuario.id_usuario, idRecetaValido, recetaClave);
  }

  const filas = db.prepare(`
    SELECT receta_clave
    FROM favoritos_usuario
    WHERE id_usuario = ?
    ORDER BY id_favorito ASC
  `).all(usuario.id_usuario);

  res.json({ favoritos: filas.map((f) => f.receta_clave) });
});

// ---- LISTA DE COMPRAS POR USUARIO ----
app.get("/api/compras", (req, res) => {
  const usuario = validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const filas = db.prepare(`
    SELECT id_compra AS id, nombre, cantidad, comprado
    FROM compras_usuario
    WHERE id_usuario = ?
    ORDER BY id_compra ASC
  `).all(usuario.id_usuario);

  res.json(filas.map((f) => ({ ...f, comprado: Boolean(f.comprado) })));
});

app.post("/api/compras", (req, res) => {
  const usuario = validarUsuario(req.body?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const listaEntrada = Array.isArray(req.body?.items)
    ? req.body.items
    : [{ nombre: req.body?.nombre, cantidad: req.body?.cantidad }];

  const insertar = db.prepare(`
    INSERT OR IGNORE INTO compras_usuario (id_usuario, nombre, clave, cantidad, comprado)
    VALUES (?, ?, ?, ?, 0)
  `);

  let agregados = 0;
  const transaccion = db.transaction(() => {
    for (const entrada of listaEntrada) {
      const nombre = typeof entrada?.nombre === "string" ? entrada.nombre.trim() : "";
      const cantidad = typeof entrada?.cantidad === "string" ? entrada.cantidad.trim() : "";
      const clave = normalizarTexto(nombre);
      if (!nombre || !clave) continue;
      const info = insertar.run(usuario.id_usuario, nombre, clave, cantidad);
      if (info.changes > 0) agregados += 1;
    }
  });
  transaccion();

  const filas = db.prepare(`
    SELECT id_compra AS id, nombre, cantidad, comprado
    FROM compras_usuario
    WHERE id_usuario = ?
    ORDER BY id_compra ASC
  `).all(usuario.id_usuario);

  res.status(201).json({
    agregados,
    items: filas.map((f) => ({ ...f, comprado: Boolean(f.comprado) })),
  });
});

app.patch("/api/compras/:id", (req, res) => {
  const usuario = validarUsuario(req.body?.id_usuario);
  const idCompra = enteroOpcional(req.params.id, 1);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }
  if (!idCompra || Number.isNaN(idCompra)) {
    return res.status(400).json({ error: "ID de producto inválido." });
  }

  const comprado = req.body?.comprado ? 1 : 0;
  db.prepare(`
    UPDATE compras_usuario
    SET comprado = ?
    WHERE id_compra = ? AND id_usuario = ?
  `).run(comprado, idCompra, usuario.id_usuario);

  res.json({ ok: true });
});

app.delete("/api/compras/:id", (req, res) => {
  const usuario = validarUsuario(req.query?.id_usuario);
  const idCompra = enteroOpcional(req.params.id, 1);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }
  if (!idCompra || Number.isNaN(idCompra)) {
    return res.status(400).json({ error: "ID de producto inválido." });
  }

  db.prepare("DELETE FROM compras_usuario WHERE id_compra = ? AND id_usuario = ?")
    .run(idCompra, usuario.id_usuario);

  res.json({ ok: true });
});

app.delete("/api/compras", (req, res) => {
  const usuario = validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  if (req.query?.solo_comprados === "1") {
    db.prepare("DELETE FROM compras_usuario WHERE id_usuario = ? AND comprado = 1")
      .run(usuario.id_usuario);
  } else {
    db.prepare("DELETE FROM compras_usuario WHERE id_usuario = ?")
      .run(usuario.id_usuario);
  }

  res.json({ ok: true });
});

// ---- CATEGORÍAS, INGREDIENTES, CALIFICACIONES Y RECETAS ----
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

app.get("/api/calificaciones", (req, res) => {
  const filas = db
    .prepare("SELECT id_usuario, receta_clave, puntuacion FROM calificaciones")
    .all();

  res.json(construirResumenCalificaciones(filas));
});

app.post("/api/calificaciones", (req, res) => {
  const cuerpo = req.body || {};
  const usuario = validarUsuario(cuerpo.id_usuario);
  const idReceta = enteroOpcional(cuerpo.id_receta, 1);
  const recetaClave = typeof cuerpo.receta_clave === "string"
    ? normalizarTexto(cuerpo.receta_clave)
    : "";
  const puntuacion = enteroOpcional(cuerpo.puntuacion, 1, 5);

  if (!usuario) {
    return res.status(401).json({ error: "Debes iniciar sesión para calificar recetas." });
  }

  if (!recetaClave || !puntuacion || Number.isNaN(puntuacion)) {
    return res.status(400).json({ error: "Receta y calificación (1 a 5) son obligatorias." });
  }

  let idRecetaValido = null;
  if (idReceta && !Number.isNaN(idReceta)) {
    const recetaExiste = db
      .prepare("SELECT id_receta FROM recetas WHERE id_receta = ?")
      .get(idReceta);
    if (recetaExiste) idRecetaValido = idReceta;
  }

  db.prepare(`
    INSERT INTO calificaciones (id_usuario, id_receta, receta_clave, puntuacion)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id_usuario, receta_clave) DO UPDATE SET
      puntuacion = excluded.puntuacion,
      id_receta = COALESCE(excluded.id_receta, calificaciones.id_receta),
      fecha_actualizacion = CURRENT_TIMESTAMP
  `).run(usuario.id_usuario, idRecetaValido, recetaClave, puntuacion);

  const filasReceta = db
    .prepare("SELECT id_usuario, receta_clave, puntuacion FROM calificaciones WHERE receta_clave = ?")
    .all(recetaClave);

  const resumen = construirResumenCalificaciones(filasReceta)[recetaClave] || {
    promedio: puntuacion,
    total: 1,
    porUsuario: { [usuario.id_usuario]: puntuacion },
  };

  res.json({ receta_clave: recetaClave, resumen });
});

app.get("/api/recetas", (req, res) => {
  const filas = db.prepare(`
    SELECT
      r.id_receta,
      r.nombre_receta,
      r.descripcion,
      r.instrucciones,
      r.tiempo_preparacion,
      r.porciones,
      r.calificacion,
      r.imagen_url,
      r.video_url,
      r.id_categoria,
      r.id_usuario,
      r.certificada,
      c.nombre_categoria,
      u.nombre AS autor_nombre,
      u.tipo_usuario AS autor_tipo,
      ri.id_ingrediente,
      i.nombre_ingrediente,
      ri.cantidad
    FROM recetas r
    LEFT JOIN categorias c ON c.id_categoria = r.id_categoria
    LEFT JOIN usuarios u ON u.id_usuario = r.id_usuario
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
        porciones: fila.porciones,
        calificacion: fila.calificacion,
        imagen_url: fila.imagen_url,
        video_url: fila.video_url,
        id_categoria: fila.id_categoria,
        categoria_nombre: fila.nombre_categoria,
        id_usuario: fila.id_usuario,
        autor_nombre: fila.autor_nombre || null,
        autor_tipo: fila.autor_tipo || null,
        certificada: Boolean(fila.certificada),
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
      (nombre_receta, descripcion, instrucciones, tiempo_preparacion, porciones, imagen_url, video_url, id_categoria, id_usuario, certificada)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    receta.nombre_receta,
    receta.descripcion,
    receta.instrucciones,
    receta.tiempo_preparacion,
    receta.porciones,
    receta.imagen_url,
    receta.video_url,
    receta.id_categoria,
    receta.id_usuario,
    receta.certificada ? 1 : 0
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
    const nombreLimpio = typeof ingrediente.nombre_ingrediente === "string"
      ? ingrediente.nombre_ingrediente.trim()
      : "";
    const cantidadLimpia = typeof ingrediente.cantidad === "string"
      ? ingrediente.cantidad.trim()
      : "";

    if (!idIngrediente && nombreLimpio) {
      const existente = buscarIngrediente.get(nombreLimpio);
      idIngrediente = existente
        ? existente.id_ingrediente
        : Number(crearIngrediente.run(nombreLimpio).lastInsertRowid);
    }

    if (!idIngrediente || !cantidadLimpia) {
      throw new Error("Cada ingrediente debe tener un nombre o ID y una cantidad válida.");
    }

    agregarIngrediente.run(idReceta, idIngrediente, cantidadLimpia);
  }

  return idReceta;
});

app.post("/api/recetas", (req, res) => {
  const cuerpo = req.body || {};
  const usuario = validarUsuario(cuerpo.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Debes iniciar sesión para agregar recetas." });
  }

  const nombreReceta = typeof cuerpo.nombre_receta === "string" ? cuerpo.nombre_receta.trim() : "";
  const instrucciones = typeof cuerpo.instrucciones === "string" ? cuerpo.instrucciones.trim() : "";
  const descripcion = typeof cuerpo.descripcion === "string" ? cuerpo.descripcion.trim() : "";
  const imagenUrl = typeof cuerpo.imagen_url === "string" ? cuerpo.imagen_url.trim() || null : null;
  const videoUrl = typeof cuerpo.video_url === "string" ? cuerpo.video_url.trim() || null : null;
  const tiempo = enteroOpcional(cuerpo.tiempo_preparacion, 1);
  const porciones = enteroOpcional(cuerpo.porciones, 1);
  const idCategoria = enteroOpcional(cuerpo.id_categoria, 1);

  if (!nombreReceta || !instrucciones || !Array.isArray(cuerpo.ingredientes) || cuerpo.ingredientes.length === 0) {
    return res.status(400).json({ error: "Faltan datos obligatorios de la receta o ingredientes." });
  }

  if ([tiempo, porciones, idCategoria].some(Number.isNaN)) {
    return res.status(400).json({ error: "Tiempo, porciones o categoría no son válidos." });
  }

  try {
    const certificada = usuario.tipo_usuario === "chef";
    const id = guardarReceta({
      nombre_receta: nombreReceta,
      descripcion,
      instrucciones,
      tiempo_preparacion: tiempo,
      porciones,
      imagen_url: imagenUrl,
      video_url: videoUrl,
      id_categoria: idCategoria,
      id_usuario: usuario.id_usuario,
      certificada,
      ingredientes: cuerpo.ingredientes,
    });
    res.status(201).json({ id_receta: id, certificada });
  } catch (error) {
    console.error("Error guardando receta:", error);
    res.status(400).json({ error: "No se pudo guardar la receta. Revisa categoría e ingredientes." });
  }
});

const puerto = Number(process.env.PORT) || 3000;
app.listen(puerto, () => {
  console.log(`API disponible en http://localhost:${puerto}`);
});
