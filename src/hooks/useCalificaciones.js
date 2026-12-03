import { useCallback, useEffect, useState } from "react";
import { guardarCalificacionApi, obtenerCalificacionesApi } from "../services/api";
import { normalizar } from "../utils/texto";

function extraerIdRecetaBD(id) {
  if (typeof id !== "string" || !id.startsWith("bd-")) return null;
  const numero = Number(id.slice(3));
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

export function useCalificaciones() {
  const [mapa, setMapa] = useState({});

  useEffect(() => {
    let activa = true;

    async function cargar() {
      try {
        const remotas = await obtenerCalificacionesApi();
        if (activa) {
          setMapa(remotas);
        }
      } catch {
        if (activa) {
          setMapa({});
        }
      }
    }

    cargar();
    return () => {
      activa = false;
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

    const respuesta = await guardarCalificacionApi(payload);
    setMapa((prev) => ({ ...prev, [clave]: respuesta.resumen }));
  }, []);

  return { obtenerResumen, calificarReceta };
}
