import { useCallback, useEffect, useState } from "react";
import { iniciarSesionApi, registrarUsuarioApi } from "../services/api";

const CLAVE_SESION = "sesion_usuario";
const EVENTO_SESION = "sesion-actualizada";

function leerSesion() {
  try {
    const guardado = localStorage.getItem(CLAVE_SESION);
    const usuario = guardado ? JSON.parse(guardado) : null;
    if (usuario && typeof usuario.id_usuario === "number" && usuario.nombre) {
      return usuario;
    }
  } catch {
    // sin sesión guardada
  }
  return null;
}

function guardarSesion(usuario) {
  try {
    if (usuario) {
      localStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
    } else {
      localStorage.removeItem(CLAVE_SESION);
    }
    window.dispatchEvent(new Event(EVENTO_SESION));
  } catch {
    // sin almacenamiento disponible
  }
}

export function useAuth() {
  const [usuario, setUsuario] = useState(leerSesion);

  useEffect(() => {
    const sincronizar = () => setUsuario(leerSesion());
    window.addEventListener(EVENTO_SESION, sincronizar);
    window.addEventListener("storage", sincronizar);
    return () => {
      window.removeEventListener(EVENTO_SESION, sincronizar);
      window.removeEventListener("storage", sincronizar);
    };
  }, []);

  const iniciarSesion = useCallback(async ({ correo, contrasena }) => {
    const correoLimpio = correo.trim().toLowerCase();
    const respuesta = await iniciarSesionApi({ correo: correoLimpio, contrasena });
    guardarSesion(respuesta.usuario);
    setUsuario(respuesta.usuario);
    return { usuario: respuesta.usuario };
  }, []);

  const registrar = useCallback(async ({ nombre, correo, contrasena, tipo_usuario }) => {
    const correoLimpio = correo.trim().toLowerCase();
    const respuesta = await registrarUsuarioApi({
      nombre: nombre.trim(),
      correo: correoLimpio,
      contrasena,
      tipo_usuario,
    });
    guardarSesion(respuesta.usuario);
    setUsuario(respuesta.usuario);
    return { usuario: respuesta.usuario };
  }, []);

  const cerrarSesion = useCallback(() => {
    guardarSesion(null);
    setUsuario(null);
  }, []);

  return {
    usuario,
    esChef: usuario?.tipo_usuario === "chef",
    iniciarSesion,
    registrar,
    cerrarSesion,
  };
}
