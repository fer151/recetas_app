import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import FotoReceta from "../components/FotoReceta";
import { CATEGORIAS } from "../data/categorias";
import { INGREDIENTES_SUGERIDOS } from "../data/ingredientes";
import { useAuth } from "../hooks/useAuth";
import {
  actualizarRecetaApi,
  eliminarRecetaApi,
  obtenerCategorias,
  obtenerIngredientes,
  obtenerMisRecetasApi,
} from "../services/api";
import {
  UNIDADES_INGREDIENTE,
  desglosarCantidadGuardada,
  formatearCantidadIngrediente,
  obtenerUnidad,
} from "../utils/ingredientesFormato";
import { normalizar } from "../utils/texto";
import "./AgregarReceta.css";
import "./PaginasExtra.css";

const INGREDIENTE_PERSONALIZADO = "__ingrediente_personalizado__";

const SLUGS_CATEGORIA_BD = {
  desayunos: "desayunos",
  comidas: "comida",
  comida: "comida",
  cenas: "cena",
  cena: "cena",
  postres: "postres",
  rapidas: "rapidas",
  bebidas: "bebidas",
  almuerzo: "almuerzo",
  snack: "snack",
};

function obtenerSlugCategoria(nombreCategoria = "") {
  const clave = normalizar(nombreCategoria);
  return (
    SLUGS_CATEGORIA_BD[clave] ||
    CATEGORIAS.find((item) => normalizar(item.nombre) === clave)?.slug ||
    "sorprendeme"
  );
}

function deduplicarIngredientes(lista) {
  const vistos = new Map();
  for (const item of lista) {
    const limpio = String(item || "").trim();
    if (!limpio) continue;
    const clave = normalizar(limpio);
    if (!vistos.has(clave)) {
      vistos.set(clave, limpio);
    }
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, "es"));
}

const nuevoIngrediente = () => ({
  nombre_ingrediente: "",
  nombre_personalizado: "",
  cantidad_numero: "1",
  unidad: "pieza",
});

function PanelMisRecetas({ usuario, esChef }) {
  const [misRecetas, setMisRecetas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [ingredientesDisponibles, setIngredientesDisponibles] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState("");
  const [mensajeAccion, setMensajeAccion] = useState("");
  const [errorAccion, setErrorAccion] = useState("");

  const [confirmandoBorrarId, setConfirmandoBorrarId] = useState(null);
  const [borrandoId, setBorrandoId] = useState(null);

  const [editandoId, setEditandoId] = useState(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [formDatos, setFormDatos] = useState({
    nombre_receta: "",
    descripcion: "",
    instrucciones: "",
    tiempo_preparacion: "",
    porciones: "",
    imagen_url: "",
    video_url: "",
    id_categoria: "",
  });
  const [formIngredientes, setFormIngredientes] = useState([nuevoIngrediente()]);

  const obtenerDatosMisRecetas = useCallback(async () => {
    const [recetasUsuario, resCategorias, resIngredientes] = await Promise.all([
      obtenerMisRecetasApi(usuario.id_usuario),
      obtenerCategorias().catch(() => []),
      obtenerIngredientes().catch(() => []),
    ]);

    const propias = recetasUsuario.filter(
      (r) => Number(r.id_usuario) === Number(usuario.id_usuario)
    );

    return {
      propias,
      categorias: resCategorias,
      ingredientes: deduplicarIngredientes([
        ...INGREDIENTES_SUGERIDOS,
        ...resIngredientes.map((i) => i.nombre_ingrediente),
        ...propias.flatMap((r) => (r.ingredientes || []).map((ing) => ing.nombre_ingrediente)),
      ]),
    };
  }, [usuario.id_usuario]);

  const recargarMisRecetas = useCallback(async () => {
    setErrorCarga("");
    try {
      const datos = await obtenerDatosMisRecetas();
      setMisRecetas(datos.propias);
      setCategorias(datos.categorias);
      setIngredientesDisponibles(datos.ingredientes);
    } catch (err) {
      setErrorCarga(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las recetas que subiste."
      );
    }
  }, [obtenerDatosMisRecetas]);

  useEffect(() => {
    let activa = true;

    async function cargarInicial() {
      try {
        const datos = await obtenerDatosMisRecetas();
        if (activa) {
          setMisRecetas(datos.propias);
          setCategorias(datos.categorias);
          setIngredientesDisponibles(datos.ingredientes);
          setErrorCarga("");
        }
      } catch (err) {
        if (activa) {
          setErrorCarga(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar las recetas que subiste."
          );
        }
      } finally {
        if (activa) setCargando(false);
      }
    }

    cargarInicial();
    return () => {
      activa = false;
    };
  }, [obtenerDatosMisRecetas]);

  function iniciarEdicion(receta) {
    setMensajeAccion("");
    setErrorAccion("");
    setConfirmandoBorrarId(null);
    setEditandoId(receta.id_receta);

    setFormDatos({
      nombre_receta: receta.nombre_receta || "",
      descripcion: receta.descripcion || "",
      instrucciones: receta.instrucciones || "",
      tiempo_preparacion:
        receta.tiempo_preparacion !== null && receta.tiempo_preparacion !== undefined
          ? String(receta.tiempo_preparacion)
          : "",
      porciones:
        receta.porciones !== null && receta.porciones !== undefined
          ? String(receta.porciones)
          : "",
      imagen_url: receta.imagen_url || "",
      video_url: receta.video_url || "",
      id_categoria:
        receta.id_categoria !== null && receta.id_categoria !== undefined
          ? String(receta.id_categoria)
          : "",
    });

    const listaIng = Array.isArray(receta.ingredientes) && receta.ingredientes.length > 0
      ? receta.ingredientes.map((ing) => {
          const desglose = desglosarCantidadGuardada(ing.cantidad);
          const coincidencia = ingredientesDisponibles.find(
            (disp) => normalizar(disp) === normalizar(ing.nombre_ingrediente)
          );
          return {
            nombre_ingrediente: coincidencia || INGREDIENTE_PERSONALIZADO,
            nombre_personalizado: coincidencia ? "" : ing.nombre_ingrediente,
            cantidad_numero: desglose.cantidad_numero,
            unidad: desglose.unidad,
          };
        })
      : [nuevoIngrediente()];

    setFormIngredientes(listaIng);
  }

  function cancelarEdicion() {
    setEditandoId(null);
    setErrorAccion("");
  }

  function actualizarCampoForm(evento) {
    const { name, value } = evento.target;
    setFormDatos((prev) => ({ ...prev, [name]: value }));
  }

  function actualizarIngredienteForm(indice, campo, valor) {
    setFormIngredientes((actuales) =>
      actuales.map((ingrediente, i) =>
        i === indice ? { ...ingrediente, [campo]: valor } : ingrediente
      )
    );
  }

  async function guardarEdicion(evento) {
    evento.preventDefault();
    if (!editandoId) return;
    setErrorAccion("");
    setMensajeAccion("");

    const nombreReceta = formDatos.nombre_receta.trim();
    const instrucciones = formDatos.instrucciones.trim();
    if (!nombreReceta || !instrucciones) {
      setErrorAccion("Escribe el nombre y las instrucciones de la receta.");
      return;
    }

    const ingredientesParaGuardar = formIngredientes.map((ingrediente) => ({
      nombre_ingrediente:
        ingrediente.nombre_ingrediente === INGREDIENTE_PERSONALIZADO
          ? ingrediente.nombre_personalizado.trim()
          : ingrediente.nombre_ingrediente.trim(),
      cantidad: formatearCantidadIngrediente(
        ingrediente.cantidad_numero,
        ingrediente.unidad
      ),
    }));

    if (
      ingredientesParaGuardar.length === 0 ||
      ingredientesParaGuardar.some(
        (ingrediente) => !ingrediente.nombre_ingrediente || !ingrediente.cantidad
      )
    ) {
      setErrorAccion(
        "Selecciona cada ingrediente, indica una cantidad válida mayor a 0 (ej. 1, 1/2, 1 1/2 o 250) y su unidad."
      );
      return;
    }

    setGuardandoEdicion(true);
    try {
      await actualizarRecetaApi(editandoId, {
        nombre_receta: nombreReceta,
        descripcion: formDatos.descripcion.trim(),
        instrucciones,
        tiempo_preparacion: formDatos.tiempo_preparacion
          ? Number(formDatos.tiempo_preparacion)
          : null,
        porciones: formDatos.porciones ? Number(formDatos.porciones) : null,
        imagen_url: formDatos.imagen_url.trim() || null,
        video_url: formDatos.video_url.trim() || null,
        id_categoria: formDatos.id_categoria ? Number(formDatos.id_categoria) : null,
        id_usuario: usuario.id_usuario,
        ingredientes: ingredientesParaGuardar,
      });

      setEditandoId(null);
      setMensajeAccion(`✅ Se actualizaron los datos de «${nombreReceta}».`);
      await recargarMisRecetas();
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : "No se pudo actualizar la receta."
      );
    } finally {
      setGuardandoEdicion(false);
    }
  }

  async function confirmarBorrado(receta) {
    setErrorAccion("");
    setMensajeAccion("");
    setBorrandoId(receta.id_receta);
    try {
      await eliminarRecetaApi(receta.id_receta, usuario.id_usuario);
      setMisRecetas((prev) => prev.filter((r) => r.id_receta !== receta.id_receta));
      setConfirmandoBorrarId(null);
      if (editandoId === receta.id_receta) {
        setEditandoId(null);
      }
      setMensajeAccion(`🗑️ La receta «${receta.nombre_receta}» fue eliminada correctamente.`);
    } catch (err) {
      setErrorAccion(
        err instanceof Error ? err.message : "No se pudo borrar la receta."
      );
    } finally {
      setBorrandoId(null);
    }
  }

  return (
    <div className="top-seccion" style={{ marginTop: "30px" }}>
      <h2 className="top-seccion-titulo">
        Mis recetas subidas ({misRecetas.length})
      </h2>

      {mensajeAccion && (
        <p className="compras-aviso-alacena" role="status" style={{ marginBottom: "16px" }}>
          {mensajeAccion}
        </p>
      )}
      {errorAccion && !editandoId && (
        <p className="mensaje-form-receta error" role="alert" style={{ marginBottom: "16px" }}>
          {errorAccion}
        </p>
      )}

      {cargando ? (
        <div className="caja">
          <p className="subtitulo" style={{ marginBottom: 0 }}>
            Cargando tus recetas subidas…
          </p>
        </div>
      ) : errorCarga ? (
        <div className="caja">
          <p className="mensaje-form-receta error" role="alert">
            {errorCarga}
          </p>
        </div>
      ) : misRecetas.length === 0 ? (
        <div className="caja">
          <p className="subtitulo" style={{ marginBottom: "14px" }}>
            Aún no has subido ninguna receta con tu cuenta ({usuario.nombre}). Cuando publiques una receta, aparecerá únicamente aquí para que puedas editarla o borrarla.
          </p>
          <Link to="/agregar-receta" className="boton-dorado top-enlace">
            ➕ Subir mi primera receta
          </Link>
        </div>
      ) : (
        <div className="mis-recetas-lista">
          {misRecetas.map((receta) => {
            const estaEditando = editandoId === receta.id_receta;
            const slugCat = obtenerSlugCategoria(receta.categoria_nombre || "");

            return (
              <article className="caja mis-recetas-item" key={receta.id_receta}>
                {!estaEditando ? (
                  <>
                    <div className="mis-recetas-cabecera">
                      <div className="top-cabecera">
                        <FotoReceta
                          receta={{
                            nombre: receta.nombre_receta,
                            imagen: receta.imagen_url,
                            emoji: "🍽️",
                          }}
                          clase="top-foto"
                        />
                        <div className="top-info">
                          <h3>{receta.nombre_receta}</h3>
                          <p className="top-meta">
                            {receta.categoria_nombre || "Sin categoría"}
                            {receta.tiempo_preparacion
                              ? ` · ${receta.tiempo_preparacion} min`
                              : ""}
                            {receta.porciones ? ` · ${receta.porciones} porciones` : ""}
                          </p>
                          {receta.certificada && (
                            <span className="sello-chef sello-chico">
                              🏅 Certificada por Chef
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mis-recetas-botones">
                        <Link
                          to={`/recetas/${slugCat}`}
                          state={{ recetaNombre: receta.nombre_receta }}
                          className="boton-celeste top-enlace"
                        >
                          👁️ Ver
                        </Link>
                        <button
                          type="button"
                          className="boton-dorado"
                          onClick={() => iniciarEdicion(receta)}
                        >
                          ✏️ Editar
                        </button>
                        <button
                          type="button"
                          className="boton-borrar-receta"
                          onClick={() => setConfirmandoBorrarId(receta.id_receta)}
                        >
                          🗑️ Borrar
                        </button>
                      </div>
                    </div>

                    {receta.descripcion && (
                      <p className="top-descripcion" style={{ marginTop: "10px" }}>
                        {receta.descripcion}
                      </p>
                    )}

                    {Array.isArray(receta.ingredientes) && receta.ingredientes.length > 0 && (
                      <p className="top-meta" style={{ marginTop: "8px" }}>
                        <strong>Ingredientes:</strong>{" "}
                        {receta.ingredientes
                          .map((i) => `${i.cantidad} de ${i.nombre_ingrediente.toLowerCase()}`)
                          .join(", ")}
                        .
                      </p>
                    )}

                    {confirmandoBorrarId === receta.id_receta && (
                      <div className="mis-recetas-confirmar" role="alert">
                        <span>
                          ¿Seguro que quieres borrar permanentemente{" "}
                          <strong>«{receta.nombre_receta}»</strong>?
                        </span>
                        <div className="mis-recetas-confirmar-acciones">
                          <button
                            type="button"
                            className="boton-confirmar-peligro"
                            disabled={borrandoId === receta.id_receta}
                            onClick={() => confirmarBorrado(receta)}
                          >
                            {borrandoId === receta.id_receta ? "Borrando…" : "Sí, borrar receta"}
                          </button>
                          <button
                            type="button"
                            className="boton-celeste"
                            disabled={borrandoId === receta.id_receta}
                            onClick={() => setConfirmandoBorrarId(null)}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <form className="formulario-receta" onSubmit={guardarEdicion}>
                    <div className="mis-recetas-edicion-titulo">
                      <h3>✏️ Editando: {receta.nombre_receta}</h3>
                      <button
                        type="button"
                        className="boton-celeste"
                        onClick={cancelarEdicion}
                        disabled={guardandoEdicion}
                      >
                        Cancelar
                      </button>
                    </div>

                    <label className="campo-receta">
                      Nombre de la receta
                      <input
                        className="campo-texto"
                        name="nombre_receta"
                        value={formDatos.nombre_receta}
                        onChange={actualizarCampoForm}
                        required
                      />
                    </label>

                    <label className="campo-receta">
                      Descripción
                      <textarea
                        className="campo-area-receta"
                        name="descripcion"
                        value={formDatos.descripcion}
                        onChange={actualizarCampoForm}
                        rows="2"
                      />
                    </label>

                    <label className="campo-receta">
                      Instrucciones
                      <textarea
                        className="campo-area-receta"
                        name="instrucciones"
                        value={formDatos.instrucciones}
                        onChange={actualizarCampoForm}
                        rows="4"
                        required
                      />
                    </label>

                    <div className="campos-receta-dos">
                      <label className="campo-receta">
                        Categoría
                        <select
                          className="campo-select-receta"
                          name="id_categoria"
                          value={formDatos.id_categoria}
                          onChange={actualizarCampoForm}
                          required
                        >
                          <option value="">Selecciona una categoría</option>
                          {categorias.map((categoria) => (
                            <option
                              key={categoria.id_categoria}
                              value={categoria.id_categoria}
                            >
                              {categoria.nombre_categoria}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="campo-receta">
                        Tiempo de preparación (minutos)
                        <input
                          className="campo-texto"
                          name="tiempo_preparacion"
                          type="number"
                          min="1"
                          value={formDatos.tiempo_preparacion}
                          onChange={actualizarCampoForm}
                        />
                      </label>
                    </div>

                    <div className="campos-receta-dos">
                      <label className="campo-receta">
                        Porciones (opcional)
                        <input
                          className="campo-texto"
                          name="porciones"
                          type="number"
                          min="1"
                          value={formDatos.porciones}
                          onChange={actualizarCampoForm}
                        />
                      </label>

                      <label className="campo-receta">
                        Enlace de video (opcional)
                        <input
                          className="campo-texto"
                          name="video_url"
                          type="url"
                          placeholder="https://youtube.com/..."
                          value={formDatos.video_url}
                          onChange={actualizarCampoForm}
                        />
                      </label>
                    </div>

                    <label className="campo-receta">
                      URL o ruta de imagen (opcional)
                      <input
                        className="campo-texto"
                        name="imagen_url"
                        type="text"
                        placeholder="https://... o /imagenes/mi-receta.jpg"
                        value={formDatos.imagen_url}
                        onChange={actualizarCampoForm}
                      />
                    </label>

                    <fieldset className="ingredientes-form-receta">
                      <legend>Ingredientes y cantidades</legend>
                      {formIngredientes.map((ingrediente, indice) => {
                        const unidadInfo = obtenerUnidad(ingrediente.unidad);
                        const resumenCantidad = formatearCantidadIngrediente(
                          ingrediente.cantidad_numero,
                          ingrediente.unidad
                        );
                        const nombreMostrado =
                          ingrediente.nombre_ingrediente === INGREDIENTE_PERSONALIZADO
                            ? ingrediente.nombre_personalizado.trim()
                            : ingrediente.nombre_ingrediente;

                        return (
                          <div className="bloque-ingrediente-receta" key={indice}>
                            <div className="fila-ingrediente-receta">
                              <div className="selector-ingrediente-receta">
                                <select
                                  className="campo-select-receta"
                                  value={ingrediente.nombre_ingrediente}
                                  onChange={(e) =>
                                    actualizarIngredienteForm(
                                      indice,
                                      "nombre_ingrediente",
                                      e.target.value
                                    )
                                  }
                                  aria-label={`Ingrediente ${indice + 1}`}
                                >
                                  <option value="">Selecciona un ingrediente</option>
                                  {ingredientesDisponibles.map((nom) => (
                                    <option key={nom} value={nom}>
                                      {nom}
                                    </option>
                                  ))}
                                  <option value={INGREDIENTE_PERSONALIZADO}>
                                    Otro (escribir ingrediente)
                                  </option>
                                </select>
                                {ingrediente.nombre_ingrediente ===
                                  INGREDIENTE_PERSONALIZADO && (
                                  <input
                                    className="campo-texto"
                                    value={ingrediente.nombre_personalizado}
                                    onChange={(e) =>
                                      actualizarIngredienteForm(
                                        indice,
                                        "nombre_personalizado",
                                        e.target.value
                                      )
                                    }
                                    placeholder="Escribe el ingrediente"
                                    aria-label={`Nombre personalizado del ingrediente ${indice + 1}`}
                                  />
                                )}
                              </div>

                              <div className="cantidad-ingrediente-receta">
                                <input
                                  className="campo-texto campo-numero-cantidad"
                                  type="text"
                                  inputMode="text"
                                  disabled={Boolean(unidadInfo.sinNumero)}
                                  value={
                                    unidadInfo.sinNumero ? "" : ingrediente.cantidad_numero
                                  }
                                  onChange={(e) =>
                                    actualizarIngredienteForm(
                                      indice,
                                      "cantidad_numero",
                                      e.target.value
                                    )
                                  }
                                  placeholder={
                                    unidadInfo.sinNumero ? "—" : "Ej. 1, 1/2 o 250"
                                  }
                                  aria-label={`Cantidad del ingrediente ${indice + 1}`}
                                />
                                <select
                                  className="campo-select-receta"
                                  value={ingrediente.unidad}
                                  onChange={(e) =>
                                    actualizarIngredienteForm(
                                      indice,
                                      "unidad",
                                      e.target.value
                                    )
                                  }
                                  aria-label={`Unidad de medida del ingrediente ${indice + 1}`}
                                >
                                  {UNIDADES_INGREDIENTE.map((unidad) => (
                                    <option key={unidad.id} value={unidad.id}>
                                      {unidad.etiqueta}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <button
                                type="button"
                                className="boton-quitar-ingrediente"
                                disabled={formIngredientes.length <= 1}
                                onClick={() =>
                                  setFormIngredientes((actuales) =>
                                    actuales.filter((_, i) => i !== indice)
                                  )
                                }
                                aria-label={`Quitar ingrediente ${indice + 1}`}
                              >
                                Quitar
                              </button>
                            </div>

                            {(nombreMostrado || resumenCantidad) && (
                              <small className="vista-previa-ingrediente">
                                Se guardará como:{" "}
                                <strong>
                                  {resumenCantidad || "Cantidad pendiente"}
                                  {nombreMostrado
                                    ? ` de ${nombreMostrado.toLowerCase()}`
                                    : ""}
                                </strong>
                              </small>
                            )}
                          </div>
                        );
                      })}
                      <button
                        type="button"
                        className="boton-celeste"
                        onClick={() =>
                          setFormIngredientes((actuales) => [
                            ...actuales,
                            nuevoIngrediente(),
                          ])
                        }
                      >
                        + Añadir ingrediente
                      </button>
                    </fieldset>

                    {errorAccion && (
                      <p className="mensaje-form-receta error" role="alert">
                        {errorAccion}
                      </p>
                    )}

                    <div className="botones-accion" style={{ marginTop: "6px" }}>
                      <button
                        type="submit"
                        className="boton-dorado"
                        disabled={guardandoEdicion}
                      >
                        {guardandoEdicion
                          ? "Guardando cambios…"
                          : esChef
                            ? "💾 Guardar cambios (Certificada)"
                            : "💾 Guardar cambios"}
                      </button>
                      <button
                        type="button"
                        className="boton-celeste"
                        onClick={cancelarEdicion}
                        disabled={guardandoEdicion}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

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
      if (modo === "login") {
        await iniciarSesion({ correo, contrasena });
      } else {
        await registrar({
          nombre,
          correo,
          contrasena,
          tipo_usuario: tipoUsuario,
        });
      }

      setAviso("¡Sesión iniciada correctamente!");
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
      await iniciarSesion({ correo: correoDemo, contrasena: "123456" });
      setAviso("¡Sesión iniciada correctamente!");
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
          Administra tu cuenta y gestiona las recetas que tú has publicado.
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

        <PanelMisRecetas
          key={usuario.id_usuario}
          usuario={usuario}
          esChef={esChef}
        />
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
