import { useCallback, useEffect, useState } from "react";
import { INGREDIENTES_INICIALES } from "../data/ingredientes";
import {
  agregarAlacenaApi,
  eliminarAlacenaApi,
  obtenerAlacenaApi,
} from "../services/api";
import { emojiDe } from "../utils/emojisIngrediente";
import { normalizar } from "../utils/texto";
import { useAuth } from "./useAuth";

const EVENTO_ALACENA = "alacena-actualizada";

function claveStorageUsuario(idUsuario) {
  return idUsuario ? `alacena_u_${idUsuario}` : "alacena_invitado";
}

function crearIngredienteLocal(nombre) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nombre,
    emoji: emojiDe(nombre),
  };
}

function leerAlacenaLocal(idUsuario) {
  const clave = claveStorageUsuario(idUsuario);
  try {
    const guardado = localStorage.getItem(clave);
    if (guardado) {
      const parsed = JSON.parse(guardado);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // sin almacenamiento válido
  }
  return idUsuario ? [] : INGREDIENTES_INICIALES.map(crearIngredienteLocal);
}

function guardarAlacenaLocal(idUsuario, lista) {
  try {
    localStorage.setItem(claveStorageUsuario(idUsuario), JSON.stringify(lista));
    window.dispatchEvent(new Event(EVENTO_ALACENA));
  } catch {
    // sin almacenamiento disponible
  }
}

export function useAlacena() {
  const { usuario } = useAuth();
  const idUsuario = usuario?.id_usuario || null;
  const [ingredientes, setIngredientes] = useState(() => leerAlacenaLocal(idUsuario));
  const [cargando, setCargando] = useState(Boolean(idUsuario));

  useEffect(() => {
    let activa = true;
    const sincronizarLocal = () => setIngredientes(leerAlacenaLocal(idUsuario));

    sincronizarLocal();

    async function cargarRemoto() {
      if (!idUsuario) {
        if (activa) setCargando(false);
        return;
      }
      setCargando(true);
      try {
        const remotos = await obtenerAlacenaApi(idUsuario);
        if (activa) {
          setIngredientes(remotos);
          guardarAlacenaLocal(idUsuario, remotos);
        }
      } catch {
        // si no hay servidor, se mantiene la copia local individual de este usuario
      } finally {
        if (activa) setCargando(false);
      }
    }

    cargarRemoto();
    window.addEventListener(EVENTO_ALACENA, sincronizarLocal);
    window.addEventListener("storage", sincronizarLocal);
    return () => {
      activa = false;
      window.removeEventListener(EVENTO_ALACENA, sincronizarLocal);
      window.removeEventListener("storage", sincronizarLocal);
    };
  }, [idUsuario]);

  const agregarIngrediente = useCallback(
    async (nombreCrudo) => {
      const limpio = nombreCrudo.trim();
      if (!limpio) return { ok: false, motivo: "vacio" };
      const nombre = limpio.charAt(0).toUpperCase() + limpio.slice(1);

      const actual = leerAlacenaLocal(idUsuario);
      const existente = actual.find((i) => normalizar(i.nombre) === normalizar(nombre));
      if (existente) {
        return { ok: false, motivo: "repetido", id: existente.id };
      }

      const emoji = emojiDe(nombre);

      if (idUsuario) {
        try {
          const creado = await agregarAlacenaApi({
            id_usuario: idUsuario,
            nombre,
            emoji,
          });
          const siguiente = [...actual, creado];
          guardarAlacenaLocal(idUsuario, siguiente);
          setIngredientes(siguiente);
          return { ok: true, item: creado };
        } catch (error) {
          if (error?.estado === 409) {
            return { ok: false, motivo: "repetido", id: existente?.id };
          }
          if (error?.estado && error.estado < 500) {
            return { ok: false, motivo: "error" };
          }
        }
      }

      const nuevo = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        nombre,
        emoji,
      };
      const siguiente = [...actual, nuevo];
      guardarAlacenaLocal(idUsuario, siguiente);
      setIngredientes(siguiente);
      return { ok: true, item: nuevo };
    },
    [idUsuario]
  );

  const quitarIngrediente = useCallback(
    async (id) => {
      const actual = leerAlacenaLocal(idUsuario);
      const siguiente = actual.filter((i) => i.id !== id);
      guardarAlacenaLocal(idUsuario, siguiente);
      setIngredientes(siguiente);

      if (idUsuario && typeof id === "number") {
        try {
          await eliminarAlacenaApi(id, idUsuario);
        } catch {
          // si falla red, ya se reflejó localmente para este usuario
        }
      }
    },
    [idUsuario]
  );

  return {
    ingredientes,
    cargando,
    agregarIngrediente,
    quitarIngrediente,
  };
}
