import { useCallback, useEffect, useState } from "react";
import {
  actualizarCompraApi,
  agregarComprasApi,
  eliminarCompraApi,
  limpiarComprasApi,
  obtenerComprasApi,
} from "../services/api";
import { normalizar } from "../utils/texto";
import { useAuth } from "./useAuth";

export function useListaCompras() {
  const { usuario } = useAuth();
  const idUsuario = usuario?.id_usuario || null;
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(Boolean(idUsuario));
  const [error, setError] = useState("");

  useEffect(() => {
    let activa = true;

    async function cargarRemoto() {
      if (!idUsuario) {
        if (activa) {
          setItems([]);
          setError("");
          setCargando(false);
        }
        return;
      }

      setCargando(true);
      setError("");
      try {
        const remotos = await obtenerComprasApi(idUsuario);
        if (activa) {
          setItems(remotos);
        }
      } catch (err) {
        if (activa) {
          setItems([]);
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar tu lista de compras desde Turso."
          );
        }
      } finally {
        if (activa) setCargando(false);
      }
    }

    cargarRemoto();
    return () => {
      activa = false;
    };
  }, [idUsuario]);

  const agregarVarios = useCallback(
    async (nuevos) => {
      if (!idUsuario) {
        throw new Error("Inicia sesión para guardar tu lista de compras en la nube.");
      }

      const existentes = new Set(items.map((item) => normalizar(item.nombre)));
      const filtrados = [];

      for (const entrada of nuevos) {
        const nombreLimpio = (entrada?.nombre || "").trim();
        if (!nombreLimpio) continue;
        const clave = normalizar(nombreLimpio);
        if (existentes.has(clave)) continue;
        existentes.add(clave);
        filtrados.push({
          nombre: nombreLimpio,
          cantidad: (entrada?.cantidad || "").trim(),
        });
      }

      if (filtrados.length === 0) return 0;

      setError("");
      try {
        const respuesta = await agregarComprasApi({
          id_usuario: idUsuario,
          items: filtrados,
        });
        if (Array.isArray(respuesta?.items)) {
          setItems(respuesta.items);
        }
        return respuesta?.agregados ?? filtrados.length;
      } catch (err) {
        const mensaje =
          err instanceof Error
            ? err.message
            : "No se pudo agregar a tu lista de compras en Turso.";
        setError(mensaje);
        throw err;
      }
    },
    [idUsuario, items]
  );

  const agregarItem = useCallback(
    async (nombre, cantidad = "") => (await agregarVarios([{ nombre, cantidad }])) > 0,
    [agregarVarios]
  );

  const alternarComprado = useCallback(
    async (id) => {
      if (!idUsuario) return;
      const objetivo = items.find((item) => item.id === id);
      if (!objetivo) return;
      const nuevoEstado = !objetivo.comprado;

      setError("");
      try {
        await actualizarCompraApi(id, {
          id_usuario: idUsuario,
          comprado: nuevoEstado,
        });
        setItems((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, comprado: nuevoEstado } : item
          )
        );
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo actualizar el producto en Turso."
        );
      }
    },
    [idUsuario, items]
  );

  const quitarItem = useCallback(
    async (id) => {
      if (!idUsuario) return;

      setError("");
      try {
        await eliminarCompraApi(id, idUsuario);
        setItems((prev) => prev.filter((item) => item.id !== id));
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo quitar el producto en Turso."
        );
      }
    },
    [idUsuario]
  );

  const limpiarComprados = useCallback(async () => {
    if (!idUsuario) return;

    setError("");
    try {
      await limpiarComprasApi(idUsuario, true);
      setItems((prev) => prev.filter((item) => !item.comprado));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo limpiar los productos comprados en Turso."
      );
    }
  }, [idUsuario]);

  const limpiarTodo = useCallback(async () => {
    if (!idUsuario) return;

    setError("");
    try {
      await limpiarComprasApi(idUsuario, false);
      setItems([]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo vaciar la lista de compras en Turso."
      );
    }
  }, [idUsuario]);

  return {
    items,
    cargando,
    error,
    agregarItem,
    agregarVarios,
    alternarComprado,
    quitarItem,
    limpiarComprados,
    limpiarTodo,
  };
}
