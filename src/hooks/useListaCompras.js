import { useCallback, useEffect, useState } from "react";
import {
  actualizarCompraApi,
  agregarComprasApi,
  eliminarCompraApi,
  limpiarComprasApi,
  obtenerComprasApi,
} from "../services/api";
import { INGREDIENTES_INICIALES } from "../data/ingredientes";
import { normalizar } from "../utils/texto";
import { useAuth } from "./useAuth";

const EVENTO_COMPRAS = "lista-compras-actualizada";

function claveStorageUsuario(idUsuario) {
  return idUsuario ? `compras_u_${idUsuario}` : "compras_invitado";
}

function leerComprasLocal(idUsuario) {
  try {
    const guardado = localStorage.getItem(claveStorageUsuario(idUsuario));
    const lista = guardado ? JSON.parse(guardado) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function guardarComprasLocal(idUsuario, lista) {
  try {
    localStorage.setItem(claveStorageUsuario(idUsuario), JSON.stringify(lista));
    window.dispatchEvent(new Event(EVENTO_COMPRAS));
  } catch {
    // sin almacenamiento disponible
  }
}

function crearItemLocal(nombre, cantidad = "") {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    nombre: nombre.trim(),
    cantidad: cantidad.trim(),
    comprado: false,
  };
}

// Devuelve un Set con los nombres (normalizados) de lo que hay en la alacena
// de la persona actual. Usa las mismas claves que useAlacena.
export function leerAlacenaNormalizada() {
  try {
    const sesion = JSON.parse(localStorage.getItem("sesion_usuario") || "null");
    const idUsuario = sesion?.id_usuario || null;
    const clave = idUsuario ? `alacena_u_${idUsuario}` : "alacena_invitado";
    const guardado = localStorage.getItem(clave);
    const lista = guardado ? JSON.parse(guardado) : null;

    const nombres = Array.isArray(lista)
      ? lista.map((item) => item?.nombre)
      : idUsuario
        ? []
        : INGREDIENTES_INICIALES;

    return new Set(nombres.filter(Boolean).map((n) => normalizar(n)));
  } catch {
    return new Set();
  }
}

export function useListaCompras() {
  const { usuario } = useAuth();
  const idUsuario = usuario?.id_usuario || null;
  const [items, setItems] = useState(() => leerComprasLocal(idUsuario));

  useEffect(() => {
    let activa = true;
    const sincronizarLocal = () => setItems(leerComprasLocal(idUsuario));

    sincronizarLocal();

    async function cargarRemoto() {
      if (!idUsuario) return;
      try {
        const remotos = await obtenerComprasApi(idUsuario);
        if (activa) {
          setItems(remotos);
          guardarComprasLocal(idUsuario, remotos);
        }
      } catch {
        // si no hay servidor, se mantiene la copia local del usuario
      }
    }

    cargarRemoto();
    window.addEventListener(EVENTO_COMPRAS, sincronizarLocal);
    window.addEventListener("storage", sincronizarLocal);
    return () => {
      activa = false;
      window.removeEventListener(EVENTO_COMPRAS, sincronizarLocal);
      window.removeEventListener("storage", sincronizarLocal);
    };
  }, [idUsuario]);

  const agregarVarios = useCallback(
    async (nuevos) => {
      const actual = leerComprasLocal(idUsuario);
      const existentes = new Set(actual.map((item) => normalizar(item.nombre)));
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

      if (idUsuario) {
        try {
          const respuesta = await agregarComprasApi({
            id_usuario: idUsuario,
            items: filtrados,
          });
          if (Array.isArray(respuesta?.items)) {
            guardarComprasLocal(idUsuario, respuesta.items);
            setItems(respuesta.items);
            return respuesta.agregados ?? filtrados.length;
          }
        } catch {
          // continúa con almacenamiento local de este usuario
        }
      }

      const lista = [
        ...actual,
        ...filtrados.map((item) => crearItemLocal(item.nombre, item.cantidad)),
      ];
      guardarComprasLocal(idUsuario, lista);
      setItems(lista);
      return filtrados.length;
    },
    [idUsuario]
  );

  const agregarItem = useCallback(
    async (nombre, cantidad = "") => (await agregarVarios([{ nombre, cantidad }])) > 0,
    [agregarVarios]
  );

  const alternarComprado = useCallback(
    async (id) => {
      const actual = leerComprasLocal(idUsuario);
      let nuevoEstado = false;
      const siguiente = actual.map((item) => {
        if (item.id === id) {
          nuevoEstado = !item.comprado;
          return { ...item, comprado: nuevoEstado };
        }
        return item;
      });
      guardarComprasLocal(idUsuario, siguiente);
      setItems(siguiente);

      if (idUsuario && typeof id === "number") {
        try {
          await actualizarCompraApi(id, {
            id_usuario: idUsuario,
            comprado: nuevoEstado,
          });
        } catch {
          // conserva el cambio local
        }
      }
    },
    [idUsuario]
  );

  const quitarItem = useCallback(
    async (id) => {
      const actual = leerComprasLocal(idUsuario);
      const siguiente = actual.filter((item) => item.id !== id);
      guardarComprasLocal(idUsuario, siguiente);
      setItems(siguiente);

      if (idUsuario && typeof id === "number") {
        try {
          await eliminarCompraApi(id, idUsuario);
        } catch {
          // conserva el cambio local
        }
      }
    },
    [idUsuario]
  );

  const limpiarComprados = useCallback(async () => {
    const actual = leerComprasLocal(idUsuario);
    const siguiente = actual.filter((item) => !item.comprado);
    guardarComprasLocal(idUsuario, siguiente);
    setItems(siguiente);

    if (idUsuario) {
      try {
        await limpiarComprasApi(idUsuario, true);
      } catch {
        // conserva el cambio local
      }
    }
  }, [idUsuario]);

  const limpiarTodo = useCallback(async () => {
    guardarComprasLocal(idUsuario, []);
    setItems([]);

    if (idUsuario) {
      try {
        await limpiarComprasApi(idUsuario, false);
      } catch {
        // conserva el cambio local
      }
    }
  }, [idUsuario]);

  return {
    items,
    agregarItem,
    agregarVarios,
    alternarComprado,
    quitarItem,
    limpiarComprados,
    limpiarTodo,
  };
}