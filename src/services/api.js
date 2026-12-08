const BASE_API = import.meta.env.VITE_API_URL || "/api";

async function solicitarJson(ruta, opciones = {}, mensajeError = "Error al conectar con el servidor.") {
  const respuesta = await fetch(`${BASE_API}${ruta}`, opciones);
  let datos = null;

  try {
    datos = await respuesta.json();
  } catch {
    datos = null;
  }

  if (!respuesta.ok) {
    const error = new Error(datos?.error || mensajeError);
    error.estado = respuesta.status;
    throw error;
  }

  return datos;
}

export async function obtenerRecetas() {
  const recetas = await solicitarJson(
    "/recetas",
    {},
    "No se pudieron cargar las recetas de la base de datos."
  );
  if (!Array.isArray(recetas)) {
    throw new Error("La respuesta de recetas no tiene un formato válido.");
  }
  return recetas;
}

export async function obtenerCategorias() {
  const categorias = await solicitarJson(
    "/categorias",
    {},
    "No se pudieron cargar las categorías."
  );
  return Array.isArray(categorias) ? categorias : [];
}

export async function obtenerIngredientes() {
  const ingredientes = await solicitarJson(
    "/ingredientes",
    {},
    "No se pudieron cargar los ingredientes."
  );
  return Array.isArray(ingredientes) ? ingredientes : [];
}

export async function crearReceta(datos) {
  return solicitarJson(
    "/recetas",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    },
    "No se pudo guardar la receta."
  );
}

export async function obtenerMisRecetasApi(idUsuario) {
  const recetas = await solicitarJson(
    `/recetas?id_usuario=${encodeURIComponent(idUsuario)}`,
    {},
    "No se pudieron cargar tus recetas."
  );
  return Array.isArray(recetas) ? recetas : [];
}

export async function actualizarRecetaApi(idReceta, datos) {
  return solicitarJson(
    `/recetas/${encodeURIComponent(idReceta)}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    },
    "No se pudo actualizar la receta."
  );
}

export async function eliminarRecetaApi(idReceta, idUsuario) {
  return solicitarJson(
    `/recetas/${encodeURIComponent(idReceta)}?id_usuario=${encodeURIComponent(idUsuario)}`,
    { method: "DELETE" },
    "No se pudo borrar la receta."
  );
}

export async function iniciarSesionApi(credenciales) {
  return solicitarJson(
    "/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credenciales),
    },
    "No se pudo iniciar sesión."
  );
}

export async function registrarUsuarioApi(datos) {
  return solicitarJson(
    "/auth/registro",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    },
    "No se pudo crear la cuenta."
  );
}

export async function obtenerCalificacionesApi() {
  const datos = await solicitarJson(
    "/calificaciones",
    {},
    "No se pudieron cargar las calificaciones."
  );
  return datos && typeof datos === "object" ? datos : {};
}

export async function guardarCalificacionApi(payload) {
  return solicitarJson(
    "/calificaciones",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo guardar tu calificación."
  );
}

// ---- Alacena por usuario ----
export async function obtenerAlacenaApi(idUsuario) {
  const items = await solicitarJson(
    `/alacena?id_usuario=${encodeURIComponent(idUsuario)}`,
    {},
    "No se pudo cargar tu alacena."
  );
  return Array.isArray(items) ? items : [];
}

export async function agregarAlacenaApi(payload) {
  return solicitarJson(
    "/alacena",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo guardar el ingrediente en tu alacena."
  );
}

export async function eliminarAlacenaApi(idAlacena, idUsuario) {
  return solicitarJson(
    `/alacena/${encodeURIComponent(idAlacena)}?id_usuario=${encodeURIComponent(idUsuario)}`,
    { method: "DELETE" },
    "No se pudo quitar el ingrediente de tu alacena."
  );
}

// ---- Favoritos por usuario ----
export async function obtenerFavoritosApi(idUsuario) {
  const lista = await solicitarJson(
    `/favoritos?id_usuario=${encodeURIComponent(idUsuario)}`,
    {},
    "No se pudieron cargar tus recetas guardadas."
  );
  return Array.isArray(lista) ? lista : [];
}

export async function alternarFavoritoApi(payload) {
  return solicitarJson(
    "/favoritos/toggle",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo actualizar tus favoritos."
  );
}

// ---- Lista de compras por usuario ----
export async function obtenerComprasApi(idUsuario) {
  const lista = await solicitarJson(
    `/compras?id_usuario=${encodeURIComponent(idUsuario)}`,
    {},
    "No se pudo cargar tu lista de compras."
  );
  return Array.isArray(lista) ? lista : [];
}

export async function agregarComprasApi(payload) {
  return solicitarJson(
    "/compras",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo agregar a tu lista de compras."
  );
}

export async function actualizarCompraApi(idCompra, payload) {
  return solicitarJson(
    `/compras/${encodeURIComponent(idCompra)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    "No se pudo actualizar el producto."
  );
}

export async function eliminarCompraApi(idCompra, idUsuario) {
  return solicitarJson(
    `/compras/${encodeURIComponent(idCompra)}?id_usuario=${encodeURIComponent(idUsuario)}`,
    { method: "DELETE" },
    "No se pudo quitar el producto."
  );
}

export async function limpiarComprasApi(idUsuario, soloComprados = false) {
  const query = soloComprados ? "&solo_comprados=1" : "";
  return solicitarJson(
    `/compras?id_usuario=${encodeURIComponent(idUsuario)}${query}`,
    { method: "DELETE" },
    "No se pudo limpiar la lista de compras."
  );
}
