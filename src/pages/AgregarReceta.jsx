import { useEffect, useState } from "react";
import "./AgregarReceta.css";
import {
  INGREDIENTES_INICIALES,
  INGREDIENTES_SUGERIDOS,
} from "../data/ingredientes";

const API_URL = import.meta.env.DEV
  ? "http://localhost:3000/api"
  : "/api";
const INGREDIENTE_PERSONALIZADO = "__ingrediente_personalizado__";

const nuevoIngrediente = () => ({
  nombre_ingrediente: "",
  nombre_personalizado: "",
  cantidad: "",
});

export default function AgregarReceta() {
  const [categorias, setCategorias] = useState([]);
  const [ingredientesDisponibles, setIngredientesDisponibles] = useState([]);
  const [cargandoOpciones, setCargandoOpciones] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [datos, setDatos] = useState({
    nombre_receta: "",
    descripcion: "",
    instrucciones: "",
    tiempo_preparacion: "",
    imagen_url: "",
    id_categoria: "",
  });
  const [ingredientes, setIngredientes] = useState([nuevoIngrediente()]);

  useEffect(() => {
    async function cargarOpciones() {
      try {
        const respuestaCategorias = await fetch(`${API_URL}/categorias`);

        if (!respuestaCategorias.ok) {
          throw new Error("No se pudieron cargar las categorías.");
        }

        const listaCategorias = await respuestaCategorias.json();
        const ingredientesGuardados = localStorage.getItem("alacena");
        const alacena = ingredientesGuardados === null
          ? []
          : JSON.parse(ingredientesGuardados);
        if (!Array.isArray(alacena)) {
          throw new Error("No se pudo leer la lista de Mis ingredientes.");
        }
        const listaAlacena = alacena
          .map((ingrediente) =>
            typeof ingrediente?.nombre === "string" ? ingrediente.nombre.trim() : ""
          )
          .filter(Boolean);
        const listaIngredientes = [
          ...INGREDIENTES_INICIALES,
          ...INGREDIENTES_SUGERIDOS,
          ...listaAlacena,
        ];

        setCategorias(listaCategorias);
        setIngredientesDisponibles(
          [...new Set(listaIngredientes)].sort((a, b) => a.localeCompare(b, "es"))
        );
      } catch (cargaError) {
        setError(
          cargaError instanceof Error
            ? cargaError.message
            : "No se pudieron cargar las opciones."
        );
      } finally {
        setCargandoOpciones(false);
      }
    }

    cargarOpciones();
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

    const ingredientesParaGuardar = ingredientes.map((ingrediente) => ({
      nombre_ingrediente:
        ingrediente.nombre_ingrediente === INGREDIENTE_PERSONALIZADO
          ? ingrediente.nombre_personalizado.trim()
          : ingrediente.nombre_ingrediente,
      cantidad: ingrediente.cantidad.trim(),
    }));

    if (
      ingredientesParaGuardar.length === 0 ||
      ingredientesParaGuardar.some(
        (ingrediente) => !ingrediente.nombre_ingrediente || !ingrediente.cantidad
      )
    ) {
      setError("Selecciona un ingrediente y escribe su cantidad en cada fila.");
      return;
    }

    setGuardando(true);

    try {
      const respuesta = await fetch(`${API_URL}/recetas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...datos,
          tiempo_preparacion: datos.tiempo_preparacion
            ? Number(datos.tiempo_preparacion)
            : null,
          id_categoria: datos.id_categoria ? Number(datos.id_categoria) : null,
          ingredientes: ingredientesParaGuardar,
        }),
      });

      const resultado = await respuesta.json();
      if (!respuesta.ok) {
        throw new Error(resultado.error || "No se pudo guardar la receta.");
      }

      setMensaje(`¡Receta guardada! Número: ${resultado.id_receta}`);
      setDatos({
        nombre_receta: "",
        descripcion: "",
        instrucciones: "",
        tiempo_preparacion: "",
        imagen_url: "",
        id_categoria: "",
      });
      setIngredientes([nuevoIngrediente()]);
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

  return (
    <section>
      <h1 className="titulo-vista">Agregar receta</h1>
      <p className="subtitulo">
        Completa los datos para guardar una nueva receta en la base de datos.
      </p>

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

        <label className="campo-receta">
          URL de imagen (opcional)
          <input
            className="campo-texto"
            name="imagen_url"
            type="url"
            value={datos.imagen_url}
            onChange={actualizarDato}
          />
        </label>

        <fieldset className="ingredientes-form-receta">
          <legend>Ingredientes</legend>
          {ingredientes.map((ingrediente, indice) => (
            <div className="fila-ingrediente-receta" key={indice}>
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
              <input
                className="campo-texto"
                value={ingrediente.cantidad}
                onChange={(evento) =>
                  actualizarIngrediente(indice, "cantidad", evento.target.value)
                }
                placeholder="Cantidad (ej. 2 piezas)"
                aria-label={`Cantidad del ingrediente ${indice + 1}`}
              />
              <button
                type="button"
                className="boton-quitar-ingrediente"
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
          ))}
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
          disabled={guardando || cargandoOpciones}
        >
          {guardando ? "Guardando…" : "Guardar receta"}
        </button>
      </form>
    </section>
  );
}
