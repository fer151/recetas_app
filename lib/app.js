import express from "express";
import cors from "cors";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { getTursoClient } from "./turso.js";

const ESQUEMA_SQL = `
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    correo TEXT UNIQUE NOT NULL,
    contrasena TEXT NOT NULL,
    tipo_usuario TEXT NOT NULL DEFAULT 'personal' CHECK (tipo_usuario IN ('chef', 'personal'))
);

CREATE TABLE IF NOT EXISTS categorias (
    id_categoria INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_categoria TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS recetas (
    id_receta INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_receta TEXT NOT NULL,
    descripcion TEXT,
    instrucciones TEXT NOT NULL,
    tiempo_preparacion INTEGER,
    porciones INTEGER,
    calificacion INTEGER CHECK (calificacion IS NULL OR (calificacion BETWEEN 1 AND 5)),
    imagen_url TEXT,
    video_url TEXT,
    id_categoria INTEGER,
    id_usuario INTEGER,
    certificada INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria) ON DELETE SET NULL,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS ingredientes (
    id_ingrediente INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_ingrediente TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS receta_ingredientes (
    id_receta_ingrediente INTEGER PRIMARY KEY AUTOINCREMENT,
    id_receta INTEGER NOT NULL,
    id_ingrediente INTEGER NOT NULL,
    cantidad TEXT NOT NULL,
    FOREIGN KEY (id_receta) REFERENCES recetas(id_receta) ON DELETE CASCADE,
    FOREIGN KEY (id_ingrediente) REFERENCES ingredientes(id_ingrediente) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS favoritos (
    id_favorito INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER NOT NULL,
    id_receta INTEGER NOT NULL,
    UNIQUE (id_usuario, id_receta),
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
`;

const origenesPermitidos = new Set(
  (process.env.CORS_ORIGIN || "")
    .split(",")
    .map((origen) => origen.trim())
    .filter(Boolean)
);

const esOrigenLocal = (origen) => {
  if (!origen) return true;
  try {
    const { hostname } = new URL(origen);
    return hostname === "localhost" || hostname === "127.0.0.1";
  } catch {
    return false;
  }
};

const esOrigenVercel = (origen) => {
  if (!origen) return false;
  try {
    const { hostname } = new URL(origen);
    return hostname.endsWith(".vercel.app");
  } catch {
    return false;
  }
};

function preparar(sql) {
  return {
    all: async (...args) => (await getTursoClient().execute({ sql, args })).rows,
    get: async (...args) => (await getTursoClient().execute({ sql, args })).rows[0],
    run: async (...args) => {
      const resultado = await getTursoClient().execute({ sql, args });
      return {
        changes: Number(resultado.rowsAffected),
        lastInsertRowid: Number(resultado.lastInsertRowid),
      };
    },
  };
}

const db = {
  execute: (...args) => getTursoClient().execute(...args),
  executeMultiple: (...args) => getTursoClient().executeMultiple(...args),
  transaction: (...args) => getTursoClient().transaction(...args),
  prepare: preparar,
};

const ejecutarEn = (transaccion, sql, args = []) =>
  transaccion.execute({ sql, args });

const normalizarTexto = (texto = "") =>
  String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const EMOJIS_INGREDIENTE = {
  huevo: "🥚", tomate: "🍅", queso: "🧀", leche: "🥛", pan: "🍞", arroz: "🍚",
  frijol: "🫘", pollo: "🍗", carne: "🥩", res: "🥩", cerdo: "🥓", tocino: "🥓",
  jamon: "🥓", salchicha: "🌭", pescado: "🐟", atun: "🐟", camaron: "🍤",
  papa: "🥔", cebolla: "🧅", ajo: "🧄", zanahoria: "🥕", lechuga: "🥬",
  espinaca: "🥬", brocoli: "🥦", pepino: "🥒", elote: "🌽", maiz: "🌽",
  chile: "🌶️", pimiento: "🫑", aguacate: "🥑", champinon: "🍄", hongo: "🍄",
  berenjena: "🍆", limon: "🍋", naranja: "🍊", manzana: "🍎", platano: "🍌",
  banana: "🍌", fresa: "🍓", uva: "🍇", pina: "🍍", sandia: "🍉", mango: "🥭",
  pera: "🍐", durazno: "🍑", cereza: "🍒", coco: "🥥", kiwi: "🥝",
  pasta: "🍝", espagueti: "🍝", fideo: "🍜", tortilla: "🫓", harina: "🌾",
  avena: "🌾", azucar: "🍬", sal: "🧂", pimienta: "🧂", aceite: "🫒",
  aceituna: "🫒", mantequilla: "🧈", chocolate: "🍫", galleta: "🍪",
  miel: "🍯", mermelada: "🍯", cafe: "☕", te: "🍵", jugo: "🧃", agua: "💧",
  vino: "🍷", cerveza: "🍺", nuez: "🥜", cacahuate: "🥜", almendra: "🌰",
  pizza: "🍕", hamburguesa: "🍔", taco: "🌮", helado: "🍨", pastel: "🍰",
  crema: "🥛", yogur: "🥛", yogurt: "🥛",
};

function emojiDeIngrediente(nombre) {
  for (const palabra of normalizarTexto(nombre).split(/\s+/)) {
    const candidatos = [palabra];
    if (palabra.endsWith("es")) candidatos.push(palabra.slice(0, -2));
    if (palabra.endsWith("s")) candidatos.push(palabra.slice(0, -1));
    for (const c of candidatos) {
      if (EMOJIS_INGREDIENTE[c]) return EMOJIS_INGREDIENTE[c];
    }
  }
  return "🥫";
}

function formatearNombreIngrediente(nombreCrudo = "") {
  const limpio = String(nombreCrudo).trim();
  if (!limpio) return "";
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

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
    id_usuario: Number(usuario.id_usuario),
    nombre: String(usuario.nombre),
    correo: String(usuario.correo),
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

async function validarUsuario(idUsuarioRaw) {
  const idUsuario = enteroOpcional(idUsuarioRaw, 1);
  if (!idUsuario || Number.isNaN(idUsuario)) return null;
  const fila = await preparar(
    "SELECT id_usuario, nombre, correo, tipo_usuario FROM usuarios WHERE id_usuario = ?"
  ).get(idUsuario);
  return sanitizarUsuario(fila);
}

let promesaEsquema = null;

async function ejecutarAsegurarEsquema() {
  const tablasAntes = new Set(
    (await preparar("SELECT name FROM sqlite_master WHERE type = 'table'").all())
      .map((tabla) => tabla.name)
  );

  await db.executeMultiple(ESQUEMA_SQL);

  const columnasRecetas = new Set(
    (await preparar("PRAGMA table_info(recetas)").all()).map((columna) => columna.name)
  );

  if (!columnasRecetas.has("porciones")) {
    await db.execute("ALTER TABLE recetas ADD COLUMN porciones INTEGER");
  }
  if (!columnasRecetas.has("calificacion")) {
    await db.execute("ALTER TABLE recetas ADD COLUMN calificacion INTEGER");
  }
  if (!columnasRecetas.has("video_url")) {
    await db.execute("ALTER TABLE recetas ADD COLUMN video_url TEXT");
  }
  if (!columnasRecetas.has("id_usuario")) {
    await db.execute(
      "ALTER TABLE recetas ADD COLUMN id_usuario INTEGER REFERENCES usuarios(id_usuario) ON DELETE SET NULL"
    );
  }
  if (!columnasRecetas.has("certificada")) {
    await db.execute("ALTER TABLE recetas ADD COLUMN certificada INTEGER NOT NULL DEFAULT 0");
  }

  const columnasUsuarios = new Set(
    (await preparar("PRAGMA table_info(usuarios)").all()).map((columna) => columna.name)
  );
  if (!columnasUsuarios.has("tipo_usuario")) {
    await db.execute("ALTER TABLE usuarios ADD COLUMN tipo_usuario TEXT NOT NULL DEFAULT 'personal'");
  }

  await preparar(`
    INSERT OR IGNORE INTO usuarios (nombre, correo, contrasena, tipo_usuario)
    VALUES (?, ?, ?, ?)
  `).run("Luis Personal", "luis@cocinafacil.com", "123456", "personal");

  await preparar(`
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
  const insertarCategoria = preparar(
    "INSERT OR IGNORE INTO categorias (nombre_categoria) VALUES (?)"
  );
  for (const nombre of categoriasBase) {
    await insertarCategoria.run(nombre);
  }

  if (!tablasAntes.has("favoritos_usuario")) {
    const legados = await preparar(`
      SELECT f.id_usuario, f.id_receta, r.nombre_receta
      FROM favoritos f
      JOIN recetas r ON r.id_receta = f.id_receta
    `).all();
    const insertarFav = preparar(`
      INSERT OR IGNORE INTO favoritos_usuario (id_usuario, id_receta, receta_clave)
      VALUES (?, ?, ?)
    `);
    for (const fila of legados) {
      await insertarFav.run(
        Number(fila.id_usuario),
        Number(fila.id_receta),
        normalizarTexto(fila.nombre_receta)
      );
    }
  }

  if (!tablasAntes.has("alacena_usuario")) {
    const luis = await preparar("SELECT id_usuario FROM usuarios WHERE lower(correo) = ?").get(
      "luis@cocinafacil.com"
    );
    const sofia = await preparar("SELECT id_usuario FROM usuarios WHERE lower(correo) = ?").get(
      "chef@cocinafacil.com"
    );
    const insertarAlacena = preparar(`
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
        await insertarAlacena.run(Number(luis.id_usuario), nombre, normalizarTexto(nombre), emoji);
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
        await insertarAlacena.run(Number(sofia.id_usuario), nombre, normalizarTexto(nombre), emoji);
      }
    }
  }
}

export function asegurarEsquema() {
  if (!promesaEsquema) {
    promesaEsquema = ejecutarAsegurarEsquema().catch((error) => {
      promesaEsquema = null;
      throw error;
    });
  }
  return promesaEsquema;
}

function construirResumenCalificaciones(filas) {
  const mapa = {};
  for (const fila of filas) {
    const clave = String(fila.receta_clave);
    const puntuacion = Number(fila.puntuacion);
    const idUsuario = Number(fila.id_usuario);
    if (!mapa[clave]) {
      mapa[clave] = {
        suma: 0,
        total: 0,
        promedio: null,
        porUsuario: {},
      };
    }
    const entrada = mapa[clave];
    entrada.suma += puntuacion;
    entrada.total += 1;
    entrada.porUsuario[idUsuario] = puntuacion;
  }

  for (const clave of Object.keys(mapa)) {
    const entrada = mapa[clave];
    entrada.promedio = Number((entrada.suma / entrada.total).toFixed(1));
    delete entrada.suma;
  }

  return mapa;
}

async function insertarIngredientesEnTransaccion(transaccion, idReceta, ingredientes) {
  for (const ingrediente of ingredientes) {
    let idIngrediente = ingrediente.id_ingrediente;
    const nombreLimpio =
      typeof ingrediente.nombre_ingrediente === "string"
        ? ingrediente.nombre_ingrediente.trim()
        : "";
    const cantidadLimpia =
      typeof ingrediente.cantidad === "string" ? ingrediente.cantidad.trim() : "";

    if (!idIngrediente && nombreLimpio) {
      const existente = (
        await ejecutarEn(
          transaccion,
          `
          SELECT id_ingrediente
          FROM ingredientes
          WHERE nombre_ingrediente = ? COLLATE NOCASE
        `,
          [nombreLimpio]
        )
      ).rows[0];
      idIngrediente = existente
        ? Number(existente.id_ingrediente)
        : Number(
            (
              await ejecutarEn(
                transaccion,
                "INSERT INTO ingredientes (nombre_ingrediente) VALUES (?)",
                [nombreLimpio]
              )
            ).lastInsertRowid
          );
    }

    if (!idIngrediente || !cantidadLimpia) {
      throw new Error("Cada ingrediente debe tener un nombre o ID y una cantidad válida.");
    }

    await ejecutarEn(
      transaccion,
      `
      INSERT INTO receta_ingredientes (id_receta, id_ingrediente, cantidad)
      VALUES (?, ?, ?)
    `,
      [idReceta, Number(idIngrediente), cantidadLimpia]
    );
  }
}

async function guardarReceta(receta) {
  const transaccion = await db.transaction("write");
  try {
    const resultado = await ejecutarEn(
      transaccion,
      `
      INSERT INTO recetas
        (nombre_receta, descripcion, instrucciones, tiempo_preparacion, porciones, imagen_url, video_url, id_categoria, id_usuario, certificada)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      [
        receta.nombre_receta,
        receta.descripcion,
        receta.instrucciones,
        receta.tiempo_preparacion,
        receta.porciones,
        receta.imagen_url,
        receta.video_url,
        receta.id_categoria,
        receta.id_usuario,
        receta.certificada ? 1 : 0,
      ]
    );

    const idReceta = Number(resultado.lastInsertRowid);
    await insertarIngredientesEnTransaccion(transaccion, idReceta, receta.ingredientes);

    await transaccion.commit();
    return idReceta;
  } catch (error) {
    try {
      await transaccion.rollback();
    } catch (errorRollback) {
      console.error("Error revirtiendo la transacción de receta:", errorRollback);
    }
    throw error;
  }
}

async function actualizarRecetaEnBD(idReceta, receta, nombreAnterior) {
  const transaccion = await db.transaction("write");
  try {
    await ejecutarEn(
      transaccion,
      `
      UPDATE recetas
      SET
        nombre_receta = ?,
        descripcion = ?,
        instrucciones = ?,
        tiempo_preparacion = ?,
        porciones = ?,
        imagen_url = ?,
        video_url = ?,
        id_categoria = ?,
        certificada = ?
      WHERE id_receta = ? AND id_usuario = ?
    `,
      [
        receta.nombre_receta,
        receta.descripcion,
        receta.instrucciones,
        receta.tiempo_preparacion,
        receta.porciones,
        receta.imagen_url,
        receta.video_url,
        receta.id_categoria,
        receta.certificada ? 1 : 0,
        idReceta,
        receta.id_usuario,
      ]
    );

    await ejecutarEn(transaccion, "DELETE FROM receta_ingredientes WHERE id_receta = ?", [
      idReceta,
    ]);
    await insertarIngredientesEnTransaccion(transaccion, idReceta, receta.ingredientes);

    const claveAnterior = normalizarTexto(nombreAnterior);
    const claveNueva = normalizarTexto(receta.nombre_receta);
    if (claveNueva && claveAnterior && claveAnterior !== claveNueva) {
      await ejecutarEn(
        transaccion,
        "UPDATE OR IGNORE favoritos_usuario SET receta_clave = ? WHERE id_receta = ?",
        [claveNueva, idReceta]
      );
      await ejecutarEn(
        transaccion,
        "UPDATE OR IGNORE calificaciones SET receta_clave = ? WHERE id_receta = ?",
        [claveNueva, idReceta]
      );
    }

    await transaccion.commit();
  } catch (error) {
    try {
      await transaccion.rollback();
    } catch (errorRollback) {
      console.error("Error revirtiendo la actualización de receta:", errorRollback);
    }
    throw error;
  }
}

export const app = express();

app.use(
  cors({
    origin(origen, callback) {
      callback(
        null,
        esOrigenLocal(origen) || esOrigenVercel(origen) || origenesPermitidos.has(origen)
      );
    },
  })
);
app.use(express.json());
app.use((req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// ---- SALUD DE CONEXIÓN A TURSO ----
app.get("/api/salud", async (req, res) => {
  try {
    await getTursoClient().execute("SELECT 1");
    res.json({ ok: true, database: "Turso" });
  } catch (error) {
    console.error("Error comprobando la conexión con Turso:", error);
    res.status(503).json({
      ok: false,
      error:
        "No se pudo conectar con Turso. Revisa TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en Vercel.",
    });
  }
});

// Garantiza que las tablas existan en Turso antes de procesar el resto de rutas
app.use("/api", async (req, res, next) => {
  try {
    await asegurarEsquema();
    next();
  } catch (error) {
    next(error);
  }
});

// ---- AUTENTICACIÓN ----
app.post("/api/auth/login", async (req, res) => {
  const correo = typeof req.body?.correo === "string" ? req.body.correo.trim().toLowerCase() : "";
  const contrasena = typeof req.body?.contrasena === "string" ? req.body.contrasena : "";

  if (!correo || !contrasena) {
    return res.status(400).json({ error: "Ingresa tu correo y contraseña." });
  }

  const usuario = await db
    .prepare("SELECT * FROM usuarios WHERE lower(correo) = ?")
    .get(correo);

  if (!usuario || !verificarContrasena(contrasena, usuario.contrasena)) {
    return res.status(401).json({ error: "Correo o contraseña incorrectos." });
  }

  res.json({ usuario: sanitizarUsuario(usuario) });
});

app.post("/api/auth/registro", async (req, res) => {
  const nombre = typeof req.body?.nombre === "string" ? req.body.nombre.trim() : "";
  const correo = typeof req.body?.correo === "string" ? req.body.correo.trim().toLowerCase() : "";
  const contrasena = typeof req.body?.contrasena === "string" ? req.body.contrasena : "";
  const tipoUsuario = req.body?.tipo_usuario === "chef" ? "chef" : "personal";

  if (!nombre || !correo || contrasena.length < 4) {
    return res.status(400).json({
      error: "Completa nombre, correo y una contraseña de al menos 4 caracteres.",
    });
  }

  const existente = await db
    .prepare("SELECT id_usuario FROM usuarios WHERE lower(correo) = ?")
    .get(correo);
  if (existente) {
    return res.status(409).json({ error: "Ya existe una cuenta registrada con ese correo." });
  }

  const hash = hashearContrasena(contrasena);
  const resultado = await db
    .prepare(
      `
    INSERT INTO usuarios (nombre, correo, contrasena, tipo_usuario)
    VALUES (?, ?, ?, ?)
  `
    )
    .run(nombre, correo, hash, tipoUsuario);

  const nuevoUsuario = await db
    .prepare("SELECT * FROM usuarios WHERE id_usuario = ?")
    .get(Number(resultado.lastInsertRowid));

  res.status(201).json({ usuario: sanitizarUsuario(nuevoUsuario) });
});

// ---- ALACENA POR USUARIO ----
app.get("/api/alacena", async (req, res) => {
  const usuario = await validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const items = await db
    .prepare(
      `
    SELECT id_alacena AS id, nombre, emoji
    FROM alacena_usuario
    WHERE id_usuario = ?
    ORDER BY id_alacena ASC
  `
    )
    .all(usuario.id_usuario);

  res.json(
    items.map((item) => ({
      id: Number(item.id),
      nombre: String(item.nombre),
      emoji: String(item.emoji),
    }))
  );
});

app.post("/api/alacena", async (req, res) => {
  const usuario = await validarUsuario(req.body?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Debes iniciar sesión para modificar tu alacena." });
  }

  const nombre = typeof req.body?.nombre === "string" ? req.body.nombre.trim() : "";
  const emoji =
    typeof req.body?.emoji === "string" && req.body.emoji.trim() ? req.body.emoji.trim() : "🥫";
  const clave = normalizarTexto(nombre);

  if (!nombre || !clave) {
    return res.status(400).json({ error: "Nombre de ingrediente inválido." });
  }

  const existente = await db
    .prepare(
      `
    SELECT id_alacena AS id, nombre, emoji
    FROM alacena_usuario
    WHERE id_usuario = ? AND clave = ?
  `
    )
    .get(usuario.id_usuario, clave);

  if (existente) {
    return res.status(409).json({
      error: "El ingrediente ya está en tu alacena.",
      item: {
        id: Number(existente.id),
        nombre: String(existente.nombre),
        emoji: String(existente.emoji),
      },
    });
  }

  const resultado = await db
    .prepare(
      `
    INSERT INTO alacena_usuario (id_usuario, nombre, clave, emoji)
    VALUES (?, ?, ?, ?)
  `
    )
    .run(usuario.id_usuario, nombre, clave, emoji);

  res.status(201).json({
    id: Number(resultado.lastInsertRowid),
    nombre,
    emoji,
  });
});

app.delete("/api/alacena/:id", async (req, res) => {
  const usuario = await validarUsuario(req.query?.id_usuario);
  const idAlacena = enteroOpcional(req.params.id, 1);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }
  if (!idAlacena || Number.isNaN(idAlacena)) {
    return res.status(400).json({ error: "ID de ingrediente inválido." });
  }

  await db
    .prepare("DELETE FROM alacena_usuario WHERE id_alacena = ? AND id_usuario = ?")
    .run(idAlacena, usuario.id_usuario);

  res.json({ ok: true });
});

// ---- FAVORITOS POR USUARIO ----
app.get("/api/favoritos", async (req, res) => {
  const usuario = await validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const filas = await db
    .prepare(
      `
    SELECT receta_clave
    FROM favoritos_usuario
    WHERE id_usuario = ?
    ORDER BY id_favorito ASC
  `
    )
    .all(usuario.id_usuario);

  res.json(filas.map((f) => String(f.receta_clave)));
});

app.post("/api/favoritos/toggle", async (req, res) => {
  const usuario = await validarUsuario(req.body?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const recetaClave =
    typeof req.body?.receta_clave === "string" ? normalizarTexto(req.body.receta_clave) : "";
  const idReceta = enteroOpcional(req.body?.id_receta, 1);

  if (!recetaClave) {
    return res.status(400).json({ error: "Clave de receta obligatoria." });
  }

  const existente = await db
    .prepare(
      `
    SELECT id_favorito
    FROM favoritos_usuario
    WHERE id_usuario = ? AND receta_clave = ?
  `
    )
    .get(usuario.id_usuario, recetaClave);

  if (existente) {
    await db
      .prepare("DELETE FROM favoritos_usuario WHERE id_favorito = ?")
      .run(Number(existente.id_favorito));
  } else {
    let idRecetaValido = null;
    if (idReceta && !Number.isNaN(idReceta)) {
      const rec = await db
        .prepare("SELECT id_receta FROM recetas WHERE id_receta = ?")
        .get(idReceta);
      if (rec) idRecetaValido = idReceta;
    }
    await db
      .prepare(
        `
      INSERT INTO favoritos_usuario (id_usuario, id_receta, receta_clave)
      VALUES (?, ?, ?)
    `
      )
      .run(usuario.id_usuario, idRecetaValido, recetaClave);
  }

  const filas = await db
    .prepare(
      `
    SELECT receta_clave
    FROM favoritos_usuario
    WHERE id_usuario = ?
    ORDER BY id_favorito ASC
  `
    )
    .all(usuario.id_usuario);

  res.json({ favoritos: filas.map((f) => String(f.receta_clave)) });
});

// ---- LISTA DE COMPRAS POR USUARIO ----
app.get("/api/compras", async (req, res) => {
  const usuario = await validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const filas = await db
    .prepare(
      `
    SELECT id_compra AS id, nombre, cantidad, comprado
    FROM compras_usuario
    WHERE id_usuario = ?
    ORDER BY id_compra ASC
  `
    )
    .all(usuario.id_usuario);

  res.json(
    filas.map((f) => ({
      id: Number(f.id),
      nombre: String(f.nombre),
      cantidad: String(f.cantidad || ""),
      comprado: Boolean(f.comprado),
    }))
  );
});

app.post("/api/compras", async (req, res) => {
  const usuario = await validarUsuario(req.body?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  const listaEntrada = Array.isArray(req.body?.items)
    ? req.body.items
    : [{ nombre: req.body?.nombre, cantidad: req.body?.cantidad }];

  let agregados = 0;
  const transaccion = await db.transaction("write");
  try {
    for (const entrada of listaEntrada) {
      const nombre = typeof entrada?.nombre === "string" ? entrada.nombre.trim() : "";
      const cantidad = typeof entrada?.cantidad === "string" ? entrada.cantidad.trim() : "";
      const clave = normalizarTexto(nombre);
      if (!nombre || !clave) continue;
      const info = await ejecutarEn(
        transaccion,
        `
        INSERT OR IGNORE INTO compras_usuario (id_usuario, nombre, clave, cantidad, comprado)
        VALUES (?, ?, ?, ?, 0)
      `,
        [usuario.id_usuario, nombre, clave, cantidad]
      );
      if (Number(info.rowsAffected) > 0) agregados += 1;
    }
    await transaccion.commit();
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }

  const filas = await db
    .prepare(
      `
    SELECT id_compra AS id, nombre, cantidad, comprado
    FROM compras_usuario
    WHERE id_usuario = ?
    ORDER BY id_compra ASC
  `
    )
    .all(usuario.id_usuario);

  res.status(201).json({
    agregados,
    items: filas.map((f) => ({
      id: Number(f.id),
      nombre: String(f.nombre),
      cantidad: String(f.cantidad || ""),
      comprado: Boolean(f.comprado),
    })),
  });
});

app.patch("/api/compras/:id", async (req, res) => {
  const usuario = await validarUsuario(req.body?.id_usuario);
  const idCompra = enteroOpcional(req.params.id, 1);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }
  if (!idCompra || Number.isNaN(idCompra)) {
    return res.status(400).json({ error: "ID de producto inválido." });
  }

  const producto = await db
    .prepare(
      `
    SELECT id_compra, nombre, clave
    FROM compras_usuario
    WHERE id_compra = ? AND id_usuario = ?
  `
    )
    .get(idCompra, usuario.id_usuario);

  if (!producto) {
    return res.status(404).json({ error: "Producto no encontrado en tu lista de compras." });
  }

  const comprado = req.body?.comprado ? 1 : 0;
  let agregadoAlacena = false;

  const transaccion = await db.transaction("write");
  try {
    await ejecutarEn(
      transaccion,
      `
      UPDATE compras_usuario
      SET comprado = ?
      WHERE id_compra = ? AND id_usuario = ?
    `,
      [comprado, idCompra, usuario.id_usuario]
    );

    if (comprado === 1) {
      const nombreAlacena = formatearNombreIngrediente(producto.nombre);
      const claveAlacena = normalizarTexto(nombreAlacena);
      if (nombreAlacena && claveAlacena) {
        const insertado = await ejecutarEn(
          transaccion,
          `
          INSERT OR IGNORE INTO alacena_usuario (id_usuario, nombre, clave, emoji)
          VALUES (?, ?, ?, ?)
        `,
          [
            usuario.id_usuario,
            nombreAlacena,
            claveAlacena,
            emojiDeIngrediente(nombreAlacena),
          ]
        );
        agregadoAlacena = Number(insertado.rowsAffected) > 0;
      }
    }

    await transaccion.commit();
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }

  res.json({ ok: true, agregadoAlacena });
});

app.delete("/api/compras/:id", async (req, res) => {
  const usuario = await validarUsuario(req.query?.id_usuario);
  const idCompra = enteroOpcional(req.params.id, 1);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }
  if (!idCompra || Number.isNaN(idCompra)) {
    return res.status(400).json({ error: "ID de producto inválido." });
  }

  const producto = await db
    .prepare(
      `
    SELECT nombre, comprado
    FROM compras_usuario
    WHERE id_compra = ? AND id_usuario = ?
  `
    )
    .get(idCompra, usuario.id_usuario);

  let agregadoAlacena = false;
  const transaccion = await db.transaction("write");
  try {
    if (producto && Boolean(producto.comprado)) {
      const nombreAlacena = formatearNombreIngrediente(producto.nombre);
      const claveAlacena = normalizarTexto(nombreAlacena);
      if (nombreAlacena && claveAlacena) {
        const insertado = await ejecutarEn(
          transaccion,
          `
          INSERT OR IGNORE INTO alacena_usuario (id_usuario, nombre, clave, emoji)
          VALUES (?, ?, ?, ?)
        `,
          [
            usuario.id_usuario,
            nombreAlacena,
            claveAlacena,
            emojiDeIngrediente(nombreAlacena),
          ]
        );
        agregadoAlacena = Number(insertado.rowsAffected) > 0;
      }
    }

    await ejecutarEn(
      transaccion,
      "DELETE FROM compras_usuario WHERE id_compra = ? AND id_usuario = ?",
      [idCompra, usuario.id_usuario]
    );

    await transaccion.commit();
  } catch (error) {
    await transaccion.rollback();
    throw error;
  }

  res.json({ ok: true, agregadoAlacena });
});

app.delete("/api/compras", async (req, res) => {
  const usuario = await validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Usuario no válido." });
  }

  if (req.query?.solo_comprados === "1") {
    let agregadosAlacena = 0;
    let eliminados = 0;
    const transaccion = await db.transaction("write");
    try {
      const comprados = (
        await ejecutarEn(
          transaccion,
          `
        SELECT nombre
        FROM compras_usuario
        WHERE id_usuario = ? AND comprado = 1
      `,
          [usuario.id_usuario]
        )
      ).rows;

      for (const fila of comprados) {
        const nombreAlacena = formatearNombreIngrediente(fila.nombre);
        const claveAlacena = normalizarTexto(nombreAlacena);
        if (!nombreAlacena || !claveAlacena) continue;
        const insertado = await ejecutarEn(
          transaccion,
          `
          INSERT OR IGNORE INTO alacena_usuario (id_usuario, nombre, clave, emoji)
          VALUES (?, ?, ?, ?)
        `,
          [
            usuario.id_usuario,
            nombreAlacena,
            claveAlacena,
            emojiDeIngrediente(nombreAlacena),
          ]
        );
        if (Number(insertado.rowsAffected) > 0) agregadosAlacena += 1;
      }

      const borrados = await ejecutarEn(
        transaccion,
        "DELETE FROM compras_usuario WHERE id_usuario = ? AND comprado = 1",
        [usuario.id_usuario]
      );
      eliminados = Number(borrados.rowsAffected);

      await transaccion.commit();
    } catch (error) {
      await transaccion.rollback();
      throw error;
    }

    return res.json({ ok: true, eliminados, agregadosAlacena });
  }

  await db
    .prepare("DELETE FROM compras_usuario WHERE id_usuario = ?")
    .run(usuario.id_usuario);

  res.json({ ok: true });
});

// ---- CATEGORÍAS, INGREDIENTES, CALIFICACIONES Y RECETAS ----
app.get("/api/categorias", async (req, res) => {
  const categorias = await db
    .prepare("SELECT id_categoria, nombre_categoria FROM categorias ORDER BY nombre_categoria")
    .all();

  res.json(
    categorias.map((c) => ({
      id_categoria: Number(c.id_categoria),
      nombre_categoria: String(c.nombre_categoria),
    }))
  );
});

app.get("/api/ingredientes", async (req, res) => {
  const ingredientes = await db
    .prepare("SELECT id_ingrediente, nombre_ingrediente FROM ingredientes ORDER BY nombre_ingrediente")
    .all();

  res.json(
    ingredientes.map((i) => ({
      id_ingrediente: Number(i.id_ingrediente),
      nombre_ingrediente: String(i.nombre_ingrediente),
    }))
  );
});

app.get("/api/calificaciones", async (req, res) => {
  const filas = await db
    .prepare("SELECT id_usuario, receta_clave, puntuacion FROM calificaciones")
    .all();

  res.json(construirResumenCalificaciones(filas));
});

app.post("/api/calificaciones", async (req, res) => {
  const cuerpo = req.body || {};
  const usuario = await validarUsuario(cuerpo.id_usuario);
  const idReceta = enteroOpcional(cuerpo.id_receta, 1);
  const recetaClave =
    typeof cuerpo.receta_clave === "string" ? normalizarTexto(cuerpo.receta_clave) : "";
  const puntuacion = enteroOpcional(cuerpo.puntuacion, 1, 5);

  if (!usuario) {
    return res.status(401).json({ error: "Debes iniciar sesión para calificar recetas." });
  }

  if (!recetaClave || !puntuacion || Number.isNaN(puntuacion)) {
    return res.status(400).json({ error: "Receta y calificación (1 a 5) son obligatorias." });
  }

  let idRecetaValido = null;
  if (idReceta && !Number.isNaN(idReceta)) {
    const recetaExiste = await db
      .prepare("SELECT id_receta FROM recetas WHERE id_receta = ?")
      .get(idReceta);
    if (recetaExiste) idRecetaValido = idReceta;
  }

  await db
    .prepare(
      `
    INSERT INTO calificaciones (id_usuario, id_receta, receta_clave, puntuacion)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id_usuario, receta_clave) DO UPDATE SET
      puntuacion = excluded.puntuacion,
      id_receta = COALESCE(excluded.id_receta, calificaciones.id_receta),
      fecha_actualizacion = CURRENT_TIMESTAMP
  `
    )
    .run(usuario.id_usuario, idRecetaValido, recetaClave, puntuacion);

  const filasReceta = await db
    .prepare("SELECT id_usuario, receta_clave, puntuacion FROM calificaciones WHERE receta_clave = ?")
    .all(recetaClave);

  const resumen = construirResumenCalificaciones(filasReceta)[recetaClave] || {
    promedio: puntuacion,
    total: 1,
    porUsuario: { [usuario.id_usuario]: puntuacion },
  };

  res.json({ receta_clave: recetaClave, resumen });
});

app.get("/api/recetas", async (req, res) => {
  let filtroUsuario = null;
  if (req.query?.id_usuario !== undefined && req.query?.id_usuario !== "") {
    const usuario = await validarUsuario(req.query.id_usuario);
    if (!usuario) {
      return res.status(401).json({ error: "Debes iniciar sesión para ver tus recetas." });
    }
    filtroUsuario = usuario.id_usuario;
  }

  const sqlBase = `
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
    ${filtroUsuario !== null ? "WHERE r.id_usuario = ?" : ""}
    ORDER BY r.id_receta DESC, ri.id_receta_ingrediente ASC
  `;

  const filas =
    filtroUsuario !== null
      ? await db.prepare(sqlBase).all(filtroUsuario)
      : await db.prepare(sqlBase).all();

  const recetas = new Map();
  for (const fila of filas) {
    const id = Number(fila.id_receta);
    if (!recetas.has(id)) {
      recetas.set(id, {
        id_receta: id,
        nombre_receta: String(fila.nombre_receta),
        descripcion: fila.descripcion ? String(fila.descripcion) : "",
        instrucciones: String(fila.instrucciones),
        tiempo_preparacion:
          fila.tiempo_preparacion === null ? null : Number(fila.tiempo_preparacion),
        porciones: fila.porciones === null ? null : Number(fila.porciones),
        calificacion: fila.calificacion === null ? null : Number(fila.calificacion),
        imagen_url: fila.imagen_url ? String(fila.imagen_url) : "",
        video_url: fila.video_url ? String(fila.video_url) : null,
        id_categoria: fila.id_categoria === null ? null : Number(fila.id_categoria),
        categoria_nombre: fila.nombre_categoria ? String(fila.nombre_categoria) : null,
        id_usuario: fila.id_usuario === null ? null : Number(fila.id_usuario),
        autor_nombre: fila.autor_nombre ? String(fila.autor_nombre) : null,
        autor_tipo: fila.autor_tipo ? String(fila.autor_tipo) : null,
        certificada: Boolean(fila.certificada),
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

  res.json([...recetas.values()]);
});

app.post("/api/recetas", async (req, res) => {
  const cuerpo = req.body || {};
  const usuario = await validarUsuario(cuerpo.id_usuario);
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

  if (
    !nombreReceta ||
    !instrucciones ||
    !Array.isArray(cuerpo.ingredientes) ||
    cuerpo.ingredientes.length === 0
  ) {
    return res.status(400).json({ error: "Faltan datos obligatorios de la receta o ingredientes." });
  }

  if ([tiempo, porciones, idCategoria].some(Number.isNaN)) {
    return res.status(400).json({ error: "Tiempo, porciones o categoría no son válidos." });
  }

  try {
    const certificada = usuario.tipo_usuario === "chef";
    const id = await guardarReceta({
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
    console.error("Error guardando receta en Turso:", error);
    res
      .status(400)
      .json({ error: "No se pudo guardar la receta. Revisa categoría e ingredientes." });
  }
});

app.put("/api/recetas/:id", async (req, res) => {
  const idReceta = enteroOpcional(req.params.id, 1);
  if (!idReceta || Number.isNaN(idReceta)) {
    return res.status(400).json({ error: "ID de receta inválido." });
  }

  const cuerpo = req.body || {};
  const usuario = await validarUsuario(cuerpo.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Debes iniciar sesión para editar tus recetas." });
  }

  const recetaActual = await db
    .prepare("SELECT id_receta, id_usuario, nombre_receta FROM recetas WHERE id_receta = ?")
    .get(idReceta);

  if (!recetaActual) {
    return res.status(404).json({ error: "La receta no existe." });
  }

  if (Number(recetaActual.id_usuario) !== usuario.id_usuario) {
    return res.status(403).json({ error: "Solo puedes editar las recetas que tú subiste." });
  }

  const nombreReceta = typeof cuerpo.nombre_receta === "string" ? cuerpo.nombre_receta.trim() : "";
  const instrucciones = typeof cuerpo.instrucciones === "string" ? cuerpo.instrucciones.trim() : "";
  const descripcion = typeof cuerpo.descripcion === "string" ? cuerpo.descripcion.trim() : "";
  const imagenUrl = typeof cuerpo.imagen_url === "string" ? cuerpo.imagen_url.trim() || null : null;
  const videoUrl = typeof cuerpo.video_url === "string" ? cuerpo.video_url.trim() || null : null;
  const tiempo = enteroOpcional(cuerpo.tiempo_preparacion, 1);
  const porciones = enteroOpcional(cuerpo.porciones, 1);
  const idCategoria = enteroOpcional(cuerpo.id_categoria, 1);

  if (
    !nombreReceta ||
    !instrucciones ||
    !Array.isArray(cuerpo.ingredientes) ||
    cuerpo.ingredientes.length === 0
  ) {
    return res.status(400).json({ error: "Faltan datos obligatorios de la receta o ingredientes." });
  }

  if ([tiempo, porciones, idCategoria].some(Number.isNaN)) {
    return res.status(400).json({ error: "Tiempo, porciones o categoría no son válidos." });
  }

  try {
    const certificada = usuario.tipo_usuario === "chef";
    await actualizarRecetaEnBD(
      idReceta,
      {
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
      },
      String(recetaActual.nombre_receta)
    );

    res.json({ ok: true, id_receta: idReceta, certificada });
  } catch (error) {
    console.error("Error actualizando receta en Turso:", error);
    res
      .status(400)
      .json({ error: "No se pudo actualizar la receta. Revisa categoría e ingredientes." });
  }
});

app.delete("/api/recetas/:id", async (req, res) => {
  const idReceta = enteroOpcional(req.params.id, 1);
  if (!idReceta || Number.isNaN(idReceta)) {
    return res.status(400).json({ error: "ID de receta inválido." });
  }

  const usuario = await validarUsuario(req.query?.id_usuario);
  if (!usuario) {
    return res.status(401).json({ error: "Debes iniciar sesión para borrar tus recetas." });
  }

  const recetaActual = await db
    .prepare("SELECT id_receta, id_usuario, nombre_receta FROM recetas WHERE id_receta = ?")
    .get(idReceta);

  if (!recetaActual) {
    return res.status(404).json({ error: "La receta no existe." });
  }

  if (Number(recetaActual.id_usuario) !== usuario.id_usuario) {
    return res.status(403).json({ error: "Solo puedes borrar las recetas que tú subiste." });
  }

  const claveReceta = normalizarTexto(String(recetaActual.nombre_receta));
  const transaccion = await db.transaction("write");
  try {
    await ejecutarEn(transaccion, "DELETE FROM receta_ingredientes WHERE id_receta = ?", [
      idReceta,
    ]);
    await ejecutarEn(transaccion, "DELETE FROM favoritos WHERE id_receta = ?", [idReceta]);
    await ejecutarEn(
      transaccion,
      "DELETE FROM favoritos_usuario WHERE id_receta = ? OR receta_clave = ?",
      [idReceta, claveReceta]
    );
    await ejecutarEn(
      transaccion,
      "DELETE FROM calificaciones WHERE id_receta = ? OR receta_clave = ?",
      [idReceta, claveReceta]
    );
    await ejecutarEn(
      transaccion,
      "DELETE FROM recetas WHERE id_receta = ? AND id_usuario = ?",
      [idReceta, usuario.id_usuario]
    );
    await transaccion.commit();
  } catch (error) {
    try {
      await transaccion.rollback();
    } catch (errorRollback) {
      console.error("Error revirtiendo borrado de receta:", errorRollback);
    }
    throw error;
  }

  res.json({ ok: true });
});

app.use("/api", (req, res) => {
  res.status(404).json({ error: "Ruta de API no encontrada." });
});

app.use((error, req, res, _next) => {
  console.error("Error en la API de Turso:", error);
  res.status(503).json({
    error: "No se pudo comunicar con la base de datos en Turso. Revisa la configuración en Vercel.",
  });
});
