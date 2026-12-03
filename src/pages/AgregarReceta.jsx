import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./AgregarReceta.css";
import {
  INGREDIENTES_INICIALES,
  INGREDIENTES_SUGERIDOS,
} from "../data/ingredientes";
import { CATEGORIAS } from "../data/recetasMock";
import { useAuth } from "../hooks/useAuth";
import {
  crearReceta,
  obtenerCategorias,
  obtenerIngredientes,
} from "../services/api";
import {
  UNIDADES_INGREDIENTE,
  formatearCantidadIngrediente,
  obtenerUnidad,
} from "../utils/ingredientesFormato";
import { normalizar } from "../utils/texto";

<<<<<<< HEAD
const API_URL = import.meta.env.DEV
  ? "http://localhost:3000/api"
  : "/api";
=======
>>>>>>> origin/Karla
const INGREDIENTE_PERSONALIZADO = "__ingrediente_personalizado__";

const CATEGORIAS_RESPALDO = CATEGORIAS
  .filter((cat) => cat.slug !== "sorprendeme")
  .map((cat, idx) => ({
    id_categoria: idx + 1,
    nombre_categoria: cat.nombre,
  }));

const nuevoIngrediente = () => ({
  nombre_ingrediente: "",
  nombre_personalizado: "",
  cantidad_numero: "1",
  unidad: "pieza",
});

function leerAlacenaNombres() {
  try {
    const guardados = localStorage.getItem("alacena");
    if (!guardados) return [];
    const alacena = JSON.parse(guardados);
    if (!Array.isArray(alacena)) return [];
    return alacena
      .map((item) => (typeof item?.nombre === "string" ? item.nombre.trim() : ""))
      .filter(Boolean);
  } catch {
    return [];
  }
}

function deduplicarIngredientes(lista) {
  const vistos = new Map();
  for (const item of lista) {
    const limpio = item.trim();
    if (!limpio) continue;
    const clave = normalizar(limpio);
    if (!vistos.has(clave)) {
      vistos.set(clave, limpio);
    }
  }
  return [...vistos.values()].sort((a, b) => a.localeCompare(b, "es"));
}

const ESTADO_INICIAL = {
  nombre_receta: "",
  descripcion: "",
  instrucciones: "",
  tiempo_preparacion: "",
  porciones: "",
  imagen_url: "",
  video_url: "",
  id_categoria: "",
};

export default function AgregarReceta() {
  const { usuario, esChef } = useAuth();
  const [categorias, setCategorias] = useState([]);
  const [ingredientesDisponibles, setIngredientesDisponibles] = useState([]);
  const [cargandoOpciones, setCargandoOpciones] = useState(true);
  const [sinServidor, setSinServidor] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [datos, setDatos] = useState(ESTADO_INICIAL);
  const [ingredientes, setIngredientes] = useState([nuevoIngrediente()]);

  useEffect(() => {
    let activa = true;

    async function cargarOpciones() {
      const listaAlacena = leerAlacenaNombres();
      const [resCategorias, resIngredientes] = await Promise.allSettled([
        obtenerCategorias(),
        obtenerIngredientes(),
      ]);

      if (!activa) return;

      const categoriasBD =
        resCategorias.status === "fulfilled" && resCategorias.value.length > 0
          ? resCategorias.value
          : CATEGORIAS_RESPALDO;

      const ingredientesBD =
        resIngredientes.status === "fulfilled"
          ? resIngredientes.value.map((i) => i.nombre_ingrediente).filter(Boolean)
          : [];

      const servidorCaido = resCategorias.status === "rejected";
      setSinServidor(servidorCaido);
      if (servidorCaido) {
        setError(
          "No se pudo conectar con la base de datos. Inicia el servidor (npm run server) para guardar nuevas recetas."
        );
      }

      setCategorias(categoriasBD);
      setIngredientesDisponibles(
        deduplicarIngredientes([
          ...INGREDIENTES_INICIALES,
          ...INGREDIENTES_SUGERIDOS,
          ...listaAlacena,
          ...ingredientesBD,
        ])
      );
      setCargandoOpciones(false);
    }

    cargarOpciones();
    return () => {
      activa = false;
    };
  }, []);

  function actualizarDato(evento) {
    const { name, value } = evento.target;
    setDatos((actuales) => ({ ...actuales, [name]: value }));
  }

  function actualizarIngrediente(indice, campo, valor) {
    setIngredientes((actuales) =>
      actuales.map((ingrediente, i) =>
        i === indice ? { ...ingrediente, [campo]: valor } : ingrediente
      )
    );
  }

  async function enviarFormulario(evento) {
    evento.preventDefault();
    setError("");
    setMensaje("");

    if (!usuario) {
      setError("Debes iniciar sesión como Chef o Personal antes de agregar una receta.");
      return;
    }

    const nombreReceta = datos.nombre_receta.trim();
    const instrucciones = datos.instrucciones.trim();
    if (!nombreReceta || !instrucciones) {
      setError("Escribe el nombre y las instrucciones de la receta.");
      return;
    }

    const ingredientesParaGuardar = ingredientes.map((ingrediente) => ({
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
      setError(
        "Selecciona cada ingrediente, indica una cantidad mayor a 0 y su unidad (piezas, gramos, kilos, etc.)."
      );
      return;
    }

    setGuardando(true);

    try {
      const resultado = await crearReceta({
        nombre_receta: nombreReceta,
        descripcion: datos.descripcion.trim(),
        instrucciones,
        tiempo_preparacion: datos.tiempo_preparacion
          ? Number(datos.tiempo_preparacion)
          : null,
        porciones: datos.porciones ? Number(datos.porciones) : null,
        imagen_url: datos.imagen_url.trim() || null,
        video_url: datos.video_url.trim() || null,
        id_categoria: datos.id_categoria ? Number(datos.id_categoria) : null,
        id_usuario: usuario.id_usuario,
        ingredientes: ingredientesParaGuardar,
      });

      setMensaje(
        resultado.certificada
          ? `¡Receta certificada guardada con sello de Chef! Número: ${resultado.id_receta}`
          : `¡Receta personal guardada! Número: ${resultado.id_receta}`
      );
      setSinServidor(false);
      setDatos(ESTADO_INICIAL);
      setIngredientes([nuevoIngrediente()]);
      setIngredientesDisponibles((actuales) =>
        deduplicarIngredientes([
          ...actuales,
          ...ingredientesParaGuardar.map((i) => i.nombre_ingrediente),
        ])
      );
    } catch (guardadoError) {
      setError(
        guardadoError instanceof Error
          ? guardadoError.message
          : "Ocurrió un error al guardar la receta."
      );
    } finally {
      setGuardando(false);
    }
  }

  if (!usuario) {
    return (
      <section>
        <h1 className="titulo-vista">Agregar receta</h1>
        <p className="subtitulo">
          Inicia sesión para publicar recetas en el recetario.
        </p>

        <div className="caja">
          <p style={{ marginBottom: "14px" }}>
            Contamos con dos tipos de cuenta:
          </p>
          <ul style={{ marginBottom: "18px", paddingLeft: "20px" }}>
            <li>
              <strong>🏅 Chef:</strong> tus recetas se publican con un{" "}
              <strong>sello de certificación</strong>.
            </li>
            <li>
              <strong>👤 Personal:</strong> puedes publicar tus recetas personales sin sello.
            </li>
          </ul>
          <Link to="/sesion" className="boton-dorado" style={{ textDecoration: "none", display: "inline-block" }}>
            Ir a iniciar sesión
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section>
      <h1 className="titulo-vista">Agregar receta</h1>
      <p className="subtitulo">
        Completa los datos para guardar una nueva receta. Las calificaciones las pondrá cada usuario.
      </p>

      <div className={esChef ? "banner-autor chef" : "banner-autor personal"}>
        <span>
          {esChef
            ? `🏅 Publicando como ${usuario.nombre} (Chef) · Se agregará con Sello de Certificación`
            : `👤 Publicando como ${usuario.nombre} (Personal) · Receta estándar sin sello`}
        </span>
        <Link to="/sesion">Cambiar cuenta</Link>
      </div>

      <form className="caja formulario-receta" onSubmit={enviarFormulario}>
        <label className="campo-receta">
          Nombre de la receta
          <input
            className="campo-texto"
            name="nombre_receta"
            value={datos.nombre_receta}
            onChange={actualizarDato}
            required
          />
        </label>

        <label className="campo-receta">
          Descripción
          <textarea
            className="campo-area-receta"
            name="descripcion"
            value={datos.descripcion}
            onChange={actualizarDato}
            rows="3"
          />
        </label>

        <label className="campo-receta">
          Instrucciones
          <textarea
            className="campo-area-receta"
            name="instrucciones"
            value={datos.instrucciones}
            onChange={actualizarDato}
            placeholder="Ejemplo: 1. Picar los ingredientes. 2. Cocinar 10 minutos."
            rows="5"
            required
          />
        </label>

        <div className="campos-receta-dos">
          <label className="campo-receta">
            Categoría
            <select
              className="campo-select-receta"
              name="id_categoria"
              value={datos.id_categoria}
              onChange={actualizarDato}
              disabled={cargandoOpciones}
              required
            >
              <option value="">Selecciona una categoría</option>
              {categorias.map((categoria) => (
                <option key={categoria.id_categoria} value={categoria.id_categoria}>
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
              value={datos.tiempo_preparacion}
              onChange={actualizarDato}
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
              value={datos.porciones}
              onChange={actualizarDato}
            />
          </label>

          <label className="campo-receta">
            Enlace de video (opcional)
            <input
              className="campo-texto"
              name="video_url"
              type="url"
              placeholder="https://youtube.com/..."
              value={datos.video_url}
              onChange={actualizarDato}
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
            value={datos.imagen_url}
            onChange={actualizarDato}
          />
        </label>

        <fieldset className="ingredientes-form-receta">
          <legend>Ingredientes y cantidades</legend>
          {ingredientes.map((ingrediente, indice) => {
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
                      onChange={(evento) =>
                        actualizarIngrediente(indice, "nombre_ingrediente", evento.target.value)
                      }
                      disabled={cargandoOpciones}
                      aria-label={`Ingrediente ${indice + 1}`}
                    >
                      <option value="">Selecciona un ingrediente</option>
                      {ingredientesDisponibles.map((nombre) => (
                        <option key={nombre} value={nombre}>
                          {nombre}
                        </option>
                      ))}
                      <option value={INGREDIENTE_PERSONALIZADO}>Otro (escribir ingrediente)</option>
                    </select>
                    {ingrediente.nombre_ingrediente === INGREDIENTE_PERSONALIZADO && (
                      <input
                        className="campo-texto"
                        value={ingrediente.nombre_personalizado}
                        onChange={(evento) =>
                          actualizarIngrediente(indice, "nombre_personalizado", evento.target.value)
                        }
                        placeholder="Escribe el ingrediente"
                        aria-label={`Nombre personalizado del ingrediente ${indice + 1}`}
                      />
                    )}
                  </div>

                  <div className="cantidad-ingrediente-receta">
                    <input
                      className="campo-texto campo-numero-cantidad"
                      type="number"
                      min="0.1"
                      step="any"
                      disabled={Boolean(unidadInfo.sinNumero)}
                      value={unidadInfo.sinNumero ? "" : ingrediente.cantidad_numero}
                      onChange={(evento) =>
                        actualizarIngrediente(indice, "cantidad_numero", evento.target.value)
                      }
                      placeholder={unidadInfo.sinNumero ? "—" : "Ej. 1 o 250"}
                      aria-label={`Cantidad numérica del ingrediente ${indice + 1}`}
                    />
                    <select
                      className="campo-select-receta"
                      value={ingrediente.unidad}
                      onChange={(evento) =>
                        actualizarIngrediente(indice, "unidad", evento.target.value)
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
                    disabled={ingredientes.length <= 1}
                    onClick={() =>
                      setIngredientes((actuales) =>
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
                      {nombreMostrado ? ` de ${nombreMostrado.toLowerCase()}` : ""}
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
              setIngredientes((actuales) => [...actuales, nuevoIngrediente()])
            }
          >
            + Añadir ingrediente
          </button>
        </fieldset>

        {cargandoOpciones && (
          <p role="status">Cargando categorías e ingredientes…</p>
        )}
        {error && <p className="mensaje-form-receta error" role="alert">{error}</p>}
        {mensaje && <p className="mensaje-form-receta exito" role="status">{mensaje}</p>}

        <button
          type="submit"
          className="boton-dorado"
          disabled={guardando || cargandoOpciones || sinServidor}
        >
          {guardando
            ? "Guardando…"
            : esChef
              ? "🏅 Guardar receta certificada"
              : "Guardar receta"}
        </button>
      </form>
    </section>
  );
}
