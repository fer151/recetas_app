import { useEffect, useState } from "react";
import { CATEGORIAS } from "../data/categorias";
import { obtenerRecetas } from "../services/api";
import { normalizar } from "../utils/texto";

const SLUGS_CATEGORIA_BD = {
  desayunos: "desayunos",
  comidas: "comida",
  comida: "comida",
  cenas: "cena",
  cena: "cena",
  postres: "postres",
  rapidas: "rapidas",
  bebidas: "bebidas",
  almuerzo: "almuerzo",
  snack: "snack",
};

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

export function useRecetas() {
  const [recetas, setRecetas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let activa = true;

    async function cargarRecetas() {
      try {
        const recetasBD = await obtenerRecetas();
        if (activa) {
          setRecetas(recetasBD.map(adaptarRecetaBD));
          setError("");
        }
      } catch (errorCarga) {
        if (activa) {
          setRecetas([]);
          setError(
            errorCarga instanceof Error
              ? errorCarga.message
              : "No se pudieron cargar las recetas desde Turso."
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
