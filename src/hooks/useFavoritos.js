import { useCallback, useEffect, useState } from "react";
import { alternarFavoritoApi, obtenerFavoritosApi } from "../services/api";
import { normalizar } from "../utils/texto";
import { useAuth } from "./useAuth";

export function claveReceta(receta) {
  return normalizar(receta?.nombre || receta?.id || "");
}

function extraerIdRecetaBD(id) {
  if (typeof id !== "string" || !id.startsWith("bd-")) return null;
  const numero = Number(id.slice(3));
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

export function useFavoritos() {
  const { usuario } = useAuth();
  const idUsuario = usuario?.id_usuario || null;
  const [favoritos, setFavoritos] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let activa = true;

    async function cargarRemoto() {
      if (!idUsuario) {
        if (activa) {
          setFavoritos([]);
          setError("");
        }
        return;
      }

      try {
        setError("");
        const remotos = await obtenerFavoritosApi(idUsuario);
        if (activa) {
          setFavoritos(remotos);
        }
      } catch (err) {
        if (activa) {
          setFavoritos([]);
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar tus favoritos desde Turso."
          );
        }
      }
    }

    cargarRemoto();
    return () => {
      activa = false;
    };
  }, [idUsuario]);

  const esFavorita = useCallback(
    (receta) => {
      const clave = claveReceta(receta);
      return Boolean(clave) && favoritos.includes(clave);
    },
    [favoritos]
  );

  const alternarFavorita = useCallback(
    async (receta) => {
      if (!idUsuario) {
        return { ok: false, motivo: "sesion" };
      }

      const clave = claveReceta(receta);
      if (!clave) return { ok: false, motivo: "invalida" };

      try {
        setError("");
        const respuesta = await alternarFavoritoApi({
          id_usuario: idUsuario,
          id_receta: extraerIdRecetaBD(receta?.id),
          receta_clave: clave,
        });
        if (Array.isArray(respuesta?.favoritos)) {
          setFavoritos(respuesta.favoritos);
        }
        return { ok: true };
      } catch (err) {
        const mensaje =
          err instanceof Error
            ? err.message
            : "No se pudieron actualizar tus favoritos en Turso.";
        setError(mensaje);
        return { ok: false, motivo: "error", mensaje };
      }
    },
    [idUsuario]
  );

  const quitarFavorita = useCallback(
    async (receta) => {
      if (!esFavorita(receta)) return { ok: true };
      return alternarFavorita(receta);
    },
    [esFavorita, alternarFavorita]
  );

  return { favoritos, error, esFavorita, alternarFavorita, quitarFavorita };
}
