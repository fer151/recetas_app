import { useEffect, useState } from "react";
import { CATEGORIAS, RECETAS } from "../data/recetasMock";

const API_URL = "http://localhost:3000/api/recetas";

const normalizar = (texto = "") =>
  String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const SLUGS_CATEGORIA_BD = {
  desayunos: "desayunos",
  comidas: "comida",
  cenas: "cena",
  postres: "postres",
  rapidas: "rapidas",
  bebidas: "bebidas",
  almuerzo: "almuerzo",
  snack: "snack",
};

function adaptarRecetaLocal(receta) {
  const categoria = CATEGORIAS.find((item) => item.slug === receta.categoria);
  return {
    ...receta,
    id: `local-${receta.id}`,
    categoriaNombre: categoria?.nombre || "Sin categoría",
    categoriaOriginal: categoria?.nombre || "",
    certificada: Boolean(receta.certificada),
    autorNombre: receta.autorNombre || null,
    autorTipo: receta.autorTipo || null,
  };
}

function adaptarRecetaBD(receta) {
  const nombreCategoria = receta.categoria_nombre || "";
  const slugCategoria =
    SLUGS_CATEGORIA_BD[normalizar(nombreCategoria)] ||
    CATEGORIAS.find((item) => normalizar(item.nombre) === normalizar(nombreCategoria))?.slug ||
    "";
  const categoria = CATEGORIAS.find((item) => item.slug === slugCategoria);

  return {
    id: `bd-${receta.id_receta}`,
    categoria: slugCategoria,
    categoriaNombre: categoria?.nombre || nombreCategoria || "Sin categoría",
    categoriaOriginal: nombreCategoria,
    nombre: receta.nombre_receta,
    descripcion: receta.descripcion || "",
    instrucciones: receta.instrucciones || "",
    tiempo: receta.tiempo_preparacion || 0,
    porciones: receta.porciones ?? null,
    calificacion: receta.calificacion ?? null,
    video: receta.video_url || null,
    imagen: receta.imagen_url || "",
    emoji: "🍽️",
    certificada: Boolean(receta.certificada),
    autorId: receta.id_usuario ?? null,
    autorNombre: receta.autor_nombre || null,
    autorTipo: receta.autor_tipo || null,
    ingredientes: Array.isArray(receta.ingredientes)
      ? receta.ingredientes.map((ingrediente) => ({
          nombre: ingrediente.nombre_ingrediente,
          cantidad: ingrediente.cantidad,
        }))
      : [],
  };
}

function combinarRecetas(recetasBD) {
  const combinadas = new Map(
    RECETAS.map((receta) => {
      const local = adaptarRecetaLocal(receta);
      return [normalizar(local.nombre), local];
    })
  );

  for (const recetaBD of recetasBD) {
    const receta = adaptarRecetaBD(recetaBD);
    const clave = normalizar(receta.nombre);
    const local = combinadas.get(clave);

    combinadas.set(
      clave,
      local
        ? {
            ...local,
            ...receta,
            imagen: receta.imagen || local.imagen,
            emoji: local.emoji || receta.emoji,
            porciones: receta.porciones ?? local.porciones,
            calificacion: receta.calificacion ?? local.calificacion,
            video: receta.video || local.video,
            ingredientes: receta.ingredientes.length
              ? receta.ingredientes
              : local.ingredientes,
          }
        : receta
    );
  }

  return [...combinadas.values()];
}

export function useRecetas() {
  const [recetas, setRecetas] = useState(() => RECETAS.map(adaptarRecetaLocal));
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let activa = true;

    async function cargarRecetas() {
      try {
        const recetasBD = await obtenerRecetas();
        if (activa) {
          setRecetas(combinarRecetas(recetasBD));
          setError("");
        }
      } catch (errorCarga) {
        if (activa) {
          setError(
            errorCarga instanceof Error
              ? errorCarga.message
              : "No se pudieron cargar las recetas guardadas."
          );
        }
      } finally {
        if (activa) setCargando(false);
      }
    }

    cargarRecetas();
    return () => {
      activa = false;
    };
  }, []);

  return { recetas, cargando, error };
}
