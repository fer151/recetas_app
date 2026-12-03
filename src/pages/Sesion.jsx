import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import "./PaginasExtra.css";

export default function Sesion() {
  const { usuario, esChef, iniciarSesion, registrar, cerrarSesion } = useAuth();
  const [modo, setModo] = useState("login");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [tipoUsuario, setTipoUsuario] = useState("personal");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");

  async function manejarEnvio(evento) {
    evento.preventDefault();
    setError("");
    setAviso("");
    setEnviando(true);

    try {
      const resultado =
        modo === "login"
          ? await iniciarSesion({ correo, contrasena })
          : await registrar({
              nombre,
              correo,
              contrasena,
              tipo_usuario: tipoUsuario,
            });

      setAviso(
        resultado.modoLocal
          ? "Sesión iniciada en modo local (el servidor de base de datos no está activo)."
          : "¡Sesión iniciada correctamente!"
      );
      setNombre("");
      setContrasena("");
    } catch (authError) {
      setError(
        authError instanceof Error
          ? authError.message
          : "No se pudo completar la operación."
      );
    } finally {
      setEnviando(false);
    }
  }

  async function entrarDemo(correoDemo) {
    setError("");
    setAviso("");
    setEnviando(true);
    try {
      const resultado = await iniciarSesion({ correo: correoDemo, contrasena: "123456" });
      setAviso(
        resultado.modoLocal
          ? "Sesión demo iniciada en modo local."
          : "¡Sesión iniciada correctamente!"
      );
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Error al iniciar sesión.");
    } finally {
      setEnviando(false);
    }
  }

  if (usuario) {
    return (
      <section>
        <h1 className="titulo-vista">Mi sesión</h1>
        <p className="subtitulo">
          Administra tu cuenta y consulta tus permisos para publicar y calificar recetas.
        </p>

        <div className="caja sesion-perfil">
          <div className="sesion-perfil-cabecera">
            <span className="sesion-avatar">{esChef ? "👩‍🍳" : "👤"}</span>
            <div>
              <h2 className="sesion-nombre">{usuario.nombre}</h2>
              <p className="top-meta">{usuario.correo}</p>
            </div>
            <span className={esChef ? "sello-chef" : "etiqueta-personal"}>
              {esChef ? "🏅 Chef Certificado" : "👤 Cuenta Personal"}
            </span>
          </div>

          <p className="sesion-permisos">
            {esChef
              ? "Como usuario Chef, todas las recetas que publiques incluirán automáticamente tu sello de certificación y puedes calificar cualquier receta."
              : "Como usuario Personal, puedes agregar tus propias recetas (sin sello de certificación) y calificar todas las recetas del recetario."}
          </p>

          {aviso && <p className="mensaje-form-receta exito" role="status">{aviso}</p>}

          <div className="botones-accion">
            <Link to="/agregar-receta" className="boton-dorado top-enlace">
              ➕ Agregar receta
            </Link>
            <Link to="/" className="boton-celeste top-enlace">
              🍽️ Explorar recetas
            </Link>
            <button
              type="button"
              className="boton-contorno"
              onClick={cerrarSesion}
            >
              Cerrar sesión
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <h1 className="titulo-vista">Iniciar sesión</h1>
      <p className="subtitulo">
        Elige o crea tu cuenta como <strong>Chef</strong> (recetas con sello de certificación)
        o <strong>Personal</strong> (recetas personales) para publicar y calificar.
      </p>

      <div className="caja sesion-caja">
        <div className="sesion-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={modo === "login"}
            className={modo === "login" ? "boton-dorado" : "boton-celeste"}
            onClick={() => { setModo("login"); setError(""); }}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modo === "registro"}
            className={modo === "registro" ? "boton-dorado" : "boton-celeste"}
            onClick={() => { setModo("registro"); setError(""); }}
          >
            Crear cuenta
          </button>
        </div>

        <form className="formulario-receta" onSubmit={manejarEnvio}>
          {modo === "registro" && (
            <>
              <label className="campo-receta">
                Nombre completo
                <input
                  type="text"
                  className="campo-texto"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Chef Mateo o Ana López"
                  required
                />
              </label>

              <fieldset className="sesion-tipos">
                <legend>Tipo de usuario</legend>
                <label className={tipoUsuario === "personal" ? "sesion-tipo activo" : "sesion-tipo"}>
                  <input
                    type="radio"
                    name="tipo_usuario"
                    value="personal"
                    checked={tipoUsuario === "personal"}
                    onChange={(e) => setTipoUsuario(e.target.value)}
                  />
                  <div>
                    <strong>👤 Personal</strong>
                    <small>Agrega recetas personales y califica recetas.</small>
                  </div>
                </label>

                <label className={tipoUsuario === "chef" ? "sesion-tipo activo" : "sesion-tipo"}>
                  <input
                    type="radio"
                    name="tipo_usuario"
                    value="chef"
                    checked={tipoUsuario === "chef"}
                    onChange={(e) => setTipoUsuario(e.target.value)}
                  />
                  <div>
                    <strong>🏅 Chef</strong>
                    <small>Agrega recetas con sello de certificación y califica recetas.</small>
                  </div>
                </label>
              </fieldset>
            </>
          )}

          <label className="campo-receta">
            Correo electrónico
            <input
              type="email"
              className="campo-texto"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="correo@ejemplo.com"
              required
            />
          </label>

          <label className="campo-receta">
            Contraseña
            <input
              type="password"
              className="campo-texto"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              placeholder="Mínimo 4 caracteres"
              minLength={4}
              required
            />
          </label>

          {error && <p className="mensaje-form-receta error" role="alert">{error}</p>}

          <button type="submit" className="boton-dorado" disabled={enviando}>
            {enviando
              ? "Procesando…"
              : modo === "login"
                ? "Entrar a mi cuenta"
                : "Registrarme"}
          </button>
        </form>

        <div className="sesion-demos">
          <p className="sugerencias-titulo">Acceso rápido de prueba (contraseña: 123456):</p>
          <div className="botones-accion" style={{ marginTop: "10px" }}>
            <button
              type="button"
              className="boton-celeste"
              disabled={enviando}
              onClick={() => entrarDemo("chef@cocinafacil.com")}
            >
              🏅 Entrar como Chef Sofía
            </button>
            <button
              type="button"
              className="boton-celeste"
              disabled={enviando}
              onClick={() => entrarDemo("luis@cocinafacil.com")}
            >
              👤 Entrar como Luis (Personal)
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
