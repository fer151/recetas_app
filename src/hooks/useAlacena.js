import { useCallback, useEffect, useState } from "react";
import {
  agregarAlacenaApi,
  eliminarAlacenaApi,
  obtenerAlacenaApi,
} from "../services/api";
import { emojiDe } from "../utils/emojisIngrediente";
import { normalizar } from "../utils/texto";
import { useAuth } from "./useAuth";

export const EVENTO_ALACENA_REMOTA = "alacena-remota-actualizada";

export function notificarCambioAlacena() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EVENTO_ALACENA_REMOTA));
  }
}

export function useAlacena() {
  const { usuario } = useAuth();
  const idUsuario = usuario?.id_usuario || null;
  const [ingredientes, setIngredientes] = useState([]);
  const [cargando, setCargando] = useState(Boolean(idUsuario));
  const [error, setError] = useState("");

  useEffect(() => {
    let activa = true;

    async function cargarRemoto(mostrarCarga = true) {
      if (!idUsuario) {
        if (activa) {
          setIngredientes([]);
          setError("");
          setCargando(false);
        }
        return;
      }

      if (mostrarCarga) setCargando(true);
      setError("");
      try {
        const remotos = await obtenerAlacenaApi(idUsuario);
        if (activa) {
          setIngredientes(remotos);
        }
      } catch (err) {
        if (activa) {
          setIngredientes([]);
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar tu alacena desde Turso."
          );
        }
      } finally {
        if (activa && mostrarCarga) setCargando(false);
      }
    }

    const alSincronizar = () => {
      cargarRemoto(false);
    };

    cargarRemoto(true);
    window.addEventListener(EVENTO_ALACENA_REMOTA, alSincronizar);
    return () => {
      activa = false;
      window.removeEventListener(EVENTO_ALACENA_REMOTA, alSincronizar);
    };
  }, [idUsuario]);

  const agregarIngrediente = useCallback(
    async (nombreCrudo) => {
      if (!idUsuario) {
        return { ok: false, motivo: "sesion" };
      }

      const limpio = nombreCrudo.trim();
      if (!limpio) return { ok: false, motivo: "vacio" };
      const nombre = limpio.charAt(0).toUpperCase() + limpio.slice(1);

      const existente = ingredientes.find(
        (i) => normalizar(i.nombre) === normalizar(nombre)
      );
      if (existente) {
        return { ok: false, motivo: "repetido", id: existente.id };
      }

      const emoji = emojiDe(nombre);

      try {
        setError("");
        const creado = await agregarAlacenaApi({
          id_usuario: idUsuario,
          nombre,
          emoji,
        });
        setIngredientes((prev) => [...prev, creado]);
        notificarCambioAlacena();
        return { ok: true, item: creado };
      } catch (err) {
        if (err?.estado === 409) {
          return { ok: false, motivo: "repetido", id: existente?.id };
        }
        const mensaje =
          err instanceof Error
            ? err.message
            : "No se pudo guardar el ingrediente en Turso.";
        setError(mensaje);
        return { ok: false, motivo: "error", mensaje };
      }
    },
    [idUsuario, ingredientes]
  );

  const quitarIngrediente = useCallback(
    async (id) => {
      if (!idUsuario) return false;

      try {
        setError("");
        await eliminarAlacenaApi(id, idUsuario);
        setIngredientes((prev) => prev.filter((i) => i.id !== id));
        notificarCambioAlacena();
        return true;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo quitar el ingrediente en Turso."
        );
        return false;
      }
    },
    [idUsuario]
  );

  return {
    ingredientes,
    cargando,
    error,
    agregarIngrediente,
    quitarIngrediente,
  };
}
