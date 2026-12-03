import { useCallback, useEffect, useState } from "react";
import { guardarCalificacionApi, obtenerCalificacionesApi } from "../services/api";
import { normalizar } from "../utils/texto";

const CLAVE_LOCAL = "calificaciones_locales";
const EVENTO_CALIFICACIONES = "calificaciones-actualizadas";

function leerCalificacionesLocales() {
  try {
    const guardado = localStorage.getItem(CLAVE_LOCAL);
    const datos = guardado ? JSON.parse(guardado) : {};
    return datos && typeof datos === "object" ? datos : {};
  } catch {
    return {};
  }
}

function guardarCalificacionesLocales(mapa) {
  try {
    localStorage.setItem(CLAVE_LOCAL, JSON.stringify(mapa));
    window.dispatchEvent(new Event(EVENTO_CALIFICACIONES));
  } catch {
    // sin almacenamiento disponible
  }
}

function combinarMapas(base, extra) {
  const resultado = {};
  const todasClaves = new Set([...Object.keys(base || {}), ...Object.keys(extra || {})]);

  for (const clave of todasClaves) {
    const porUsuario = {
      ...(base?.[clave]?.porUsuario || {}),
      ...(extra?.[clave]?.porUsuario || {}),
    };
    const valores = Object.values(porUsuario).filter(
      (n) => typeof n === "number" && n >= 1 && n <= 5
    );
    if (valores.length === 0) continue;
    const suma = valores.reduce((acc, n) => acc + n, 0);
    resultado[clave] = {
      promedio: Number((suma / valores.length).toFixed(1)),
      total: valores.length,
      porUsuario,
    };
  }

  return resultado;
}

function extraerIdRecetaBD(id) {
  if (typeof id !== "string" || !id.startsWith("bd-")) return null;
  const numero = Number(id.slice(3));
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

export function useCalificaciones() {
  const [mapa, setMapa] = useState(leerCalificacionesLocales);

  useEffect(() => {
    let activa = true;

    async function cargar() {
      const locales = leerCalificacionesLocales();
      try {
        const remotas = await obtenerCalificacionesApi();
        if (activa) {
          setMapa(combinarMapas(locales, remotas));
        }
      } catch {
        if (activa) {
          setMapa(locales);
        }
      }
    }

    const sincronizar = () => {
      setMapa((actual) => combinarMapas(actual, leerCalificacionesLocales()));
    };

    cargar();
    window.addEventListener(EVENTO_CALIFICACIONES, sincronizar);
    window.addEventListener("storage", sincronizar);
    return () => {
      activa = false;
      window.removeEventListener(EVENTO_CALIFICACIONES, sincronizar);
      window.removeEventListener("storage", sincronizar);
    };
  }, []);

  const obtenerResumen = useCallback(
    (receta, idUsuario) => {
      const clave = normalizar(receta?.nombre || "");
      const entrada = clave ? mapa[clave] : null;
      if (!entrada) {
        return { promedio: null, total: 0, miPuntuacion: null };
      }

      const miPuntuacion =
        idUsuario && entrada.porUsuario?.[idUsuario]
          ? entrada.porUsuario[idUsuario]
          : null;

      return {
        promedio: entrada.promedio,
        total: entrada.total,
        miPuntuacion,
      };
    },
    [mapa]
  );

  const calificarReceta = useCallback(async (receta, puntuacion, usuario) => {
    if (!usuario?.id_usuario) {
      throw new Error("Inicia sesión para calificar esta receta.");
    }

    const clave = normalizar(receta?.nombre || "");
    if (!clave) return;

    const payload = {
      id_usuario: usuario.id_usuario,
      id_receta: extraerIdRecetaBD(receta?.id),
      receta_clave: clave,
      puntuacion,
    };

    try {
      const respuesta = await guardarCalificacionApi(payload);
      setMapa((prev) => {
        const siguiente = { ...prev, [clave]: respuesta.resumen };
        guardarCalificacionesLocales(siguiente);
        return siguiente;
      });
    } catch (error) {
      if (error?.estado && error.estado < 500) {
        throw error;
      }

      setMapa((prev) => {
        const actual = prev[clave]?.porUsuario || {};
        const siguiente = combinarMapas(prev, {
          [clave]: {
            porUsuario: {
              ...actual,
              [usuario.id_usuario]: puntuacion,
            },
          },
        });
        guardarCalificacionesLocales(siguiente);
        return siguiente;
      });
    }
  }, []);

  return { obtenerResumen, calificarReceta };
}
