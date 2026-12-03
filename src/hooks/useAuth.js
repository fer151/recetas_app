import { useCallback, useEffect, useState } from "react";
import { iniciarSesionApi, registrarUsuarioApi } from "../services/api";

const CLAVE_SESION = "sesion_usuario";
const CLAVE_USUARIOS_LOCAL = "usuarios_locales";
const EVENTO_SESION = "sesion-actualizada";

const USUARIOS_DEMO = [
  {
    id_usuario: 1,
    nombre: "Luis Personal",
    correo: "luis@cocinafacil.com",
    contrasena: "123456",
    tipo_usuario: "personal",
  },
  {
    id_usuario: 2,
    nombre: "Chef Sofía",
    correo: "chef@cocinafacil.com",
    contrasena: "123456",
    tipo_usuario: "chef",
  },
];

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

function leerUsuariosLocales() {
  try {
    const guardado = localStorage.getItem(CLAVE_USUARIOS_LOCAL);
    const extras = guardado ? JSON.parse(guardado) : [];
    return [...USUARIOS_DEMO, ...(Array.isArray(extras) ? extras : [])];
  } catch {
    return [...USUARIOS_DEMO];
  }
}

function guardarUsuarioLocal(usuario) {
  try {
    const guardado = localStorage.getItem(CLAVE_USUARIOS_LOCAL);
    const extras = guardado ? JSON.parse(guardado) : [];
    const lista = Array.isArray(extras) ? extras : [];
    localStorage.setItem(CLAVE_USUARIOS_LOCAL, JSON.stringify([...lista, usuario]));
  } catch {
    // sin almacenamiento disponible
  }
}

function esFalloDeConexion(error) {
  return !error?.estado || error.estado >= 500;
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
    try {
      const respuesta = await iniciarSesionApi({ correo: correoLimpio, contrasena });
      guardarSesion(respuesta.usuario);
      setUsuario(respuesta.usuario);
      return { usuario: respuesta.usuario, modoLocal: false };
    } catch (error) {
      if (!esFalloDeConexion(error)) {
        throw error;
      }

      const local = leerUsuariosLocales().find(
        (u) => u.correo.toLowerCase() === correoLimpio && u.contrasena === contrasena
      );
      if (!local) {
        throw new Error(
          "No se pudo conectar al servidor y las credenciales no coinciden con cuentas locales."
        );
      }

      const sesion = {
        id_usuario: local.id_usuario,
        nombre: local.nombre,
        correo: local.correo,
        tipo_usuario: local.tipo_usuario,
      };
      guardarSesion(sesion);
      setUsuario(sesion);
      return { usuario: sesion, modoLocal: true };
    }
  }, []);

  const registrar = useCallback(async ({ nombre, correo, contrasena, tipo_usuario }) => {
    const correoLimpio = correo.trim().toLowerCase();
    try {
      const respuesta = await registrarUsuarioApi({
        nombre: nombre.trim(),
        correo: correoLimpio,
        contrasena,
        tipo_usuario,
      });
      guardarSesion(respuesta.usuario);
      setUsuario(respuesta.usuario);
      return { usuario: respuesta.usuario, modoLocal: false };
    } catch (error) {
      if (!esFalloDeConexion(error)) {
        throw error;
      }

      const existentes = leerUsuariosLocales();
      if (existentes.some((u) => u.correo.toLowerCase() === correoLimpio)) {
        throw new Error("Ya existe una cuenta registrada con ese correo.");
      }

      const nuevo = {
        id_usuario: Date.now(),
        nombre: nombre.trim(),
        correo: correoLimpio,
        contrasena,
        tipo_usuario: tipo_usuario === "chef" ? "chef" : "personal",
      };
      guardarUsuarioLocal(nuevo);
      const sesion = {
        id_usuario: nuevo.id_usuario,
        nombre: nuevo.nombre,
        correo: nuevo.correo,
        tipo_usuario: nuevo.tipo_usuario,
      };
      guardarSesion(sesion);
      setUsuario(sesion);
      return { usuario: sesion, modoLocal: true };
    }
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
