import { useCallback, useEffect, useState } from "react";
import { alternarFavoritoApi, obtenerFavoritosApi } from "../services/api";
import { normalizar } from "../utils/texto";
import { useAuth } from "./useAuth";

const EVENTO_FAVORITOS = "favoritos-actualizados";

export function claveReceta(receta) {
  return normalizar(receta?.nombre || receta?.id || "");
}

function claveStorageUsuario(idUsuario) {
  return idUsuario ? `favoritos_u_${idUsuario}` : "favoritos_invitado";
}

function leerFavoritosLocal(idUsuario) {
  try {
    const guardado = localStorage.getItem(claveStorageUsuario(idUsuario));
    const lista = guardado ? JSON.parse(guardado) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function guardarFavoritosLocal(idUsuario, lista) {
  try {
    localStorage.setItem(claveStorageUsuario(idUsuario), JSON.stringify(lista));
    window.dispatchEvent(new Event(EVENTO_FAVORITOS));
  } catch {
    // sin almacenamiento disponible
  }
}

function extraerIdRecetaBD(id) {
  if (typeof id !== "string" || !id.startsWith("bd-")) return null;
  const numero = Number(id.slice(3));
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

export function useFavoritos() {
  const { usuario } = useAuth();
  const idUsuario = usuario?.id_usuario || null;
  const [favoritos, setFavoritos] = useState(() => leerFavoritosLocal(idUsuario));

  useEffect(() => {
    let activa = true;
    const sincronizarLocal = () => setFavoritos(leerFavoritosLocal(idUsuario));

    sincronizarLocal();

    async function cargarRemoto() {
      if (!idUsuario) return;
      try {
        const remotos = await obtenerFavoritosApi(idUsuario);
        if (activa) {
          setFavoritos(remotos);
          guardarFavoritosLocal(idUsuario, remotos);
        }
      } catch {
        // si no hay servidor, se mantiene la copia local de este usuario
      }
    }

    cargarRemoto();
    window.addEventListener(EVENTO_FAVORITOS, sincronizarLocal);
    window.addEventListener("storage", sincronizarLocal);
    return () => {
      activa = false;
      window.removeEventListener(EVENTO_FAVORITOS, sincronizarLocal);
      window.removeEventListener("storage", sincronizarLocal);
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
      const clave = claveReceta(receta);
      if (!clave) return;

      const actual = leerFavoritosLocal(idUsuario);
      const optimista = actual.includes(clave)
        ? actual.filter((item) => item !== clave)
        : [...actual, clave];
      guardarFavoritosLocal(idUsuario, optimista);
      setFavoritos(optimista);

      if (idUsuario) {
        try {
          const respuesta = await alternarFavoritoApi({
            id_usuario: idUsuario,
            id_receta: extraerIdRecetaBD(receta?.id),
            receta_clave: clave,
          });
          if (Array.isArray(respuesta?.favoritos)) {
            guardarFavoritosLocal(idUsuario, respuesta.favoritos);
            setFavoritos(respuesta.favoritos);
          }
        } catch {
          // conserva el cambio local individual
        }
      }
    },
    [idUsuario]
  );

  const quitarFavorita = useCallback(
    async (receta) => {
      if (!esFavorita(receta)) return;
      await alternarFavorita(receta);
    },
    [esFavorita, alternarFavorita]
  );

  return { favoritos, esFavorita, alternarFavorita, quitarFavorita };
}
