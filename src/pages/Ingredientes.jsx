import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import FotoReceta from "../components/FotoReceta";
import { CATEGORIAS } from "../data/categorias";
import { INGREDIENTES_SUGERIDOS } from "../data/ingredientes";
import { useAlacena } from "../hooks/useAlacena";
import { useAuth } from "../hooks/useAuth";
import { useRecetas } from "../hooks/useRecetas";
import { emojiDe } from "../utils/emojisIngrediente";
import { evaluarDisponibilidadReceta } from "../utils/ingredientesDisponibles";
import { normalizar } from "../utils/texto";
import "./PaginasExtra.css";

const POR_ESTANTE = 5;
const MIN_ESTANTES = 3;
const CATEGORIA_TODAS = "todas";

export default function Ingredientes() {
  const { usuario } = useAuth();
  const {
    ingredientes,
    cargando,
    error,
    agregarIngrediente,
    quitarIngrediente,
  } = useAlacena();
  const {
    recetas,
    cargando: cargandoRecetas,
    error: errorRecetas,
  } = useRecetas();

  const [texto, setTexto] = useState("");
  const [saliendo, setSaliendo] = useState([]);
  const [repetido, setRepetido] = useState(null);
  const [filtrarRecetas, setFiltrarRecetas] = useState(false);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(CATEGORIA_TODAS);
  const [soloCompletas, setSoloCompletas] = useState(false);
  const temporizadoresRef = useRef([]);

  useEffect(() => {
    const temporizadores = temporizadoresRef.current;
    return () => {
      temporizadores.forEach(clearTimeout);
    };
  }, []);

  const opcionesCategorias = useMemo(() => {
    const mapa = new Map();
    for (const cat of CATEGORIAS) {
      if (cat.slug !== "sorprendeme") {
        mapa.set(cat.slug, cat.nombre);
      }
    }
    for (const receta of recetas) {
      const clave = receta.categoria || normalizar(receta.categoriaNombre || "");
      if (clave && clave !== "sorprendeme" && !mapa.has(clave)) {
        mapa.set(clave, receta.categoriaNombre || clave);
      }
    }
    return [...mapa.entries()].map(([slug, nombre]) => ({ slug, nombre }));
  }, [recetas]);

  const nombresAlacena = useMemo(
    () => ingredientes.map((i) => i.nombre).filter(Boolean),
    [ingredientes]
  );

  const recetasConAlacena = useMemo(() => {
    if (!filtrarRecetas || nombresAlacena.length === 0) return [];

    return recetas
      .map((receta) => ({
        receta,
        evaluacion: evaluarDisponibilidadReceta(receta, nombresAlacena),
      }))
      .filter(({ receta, evaluacion }) => {
        const cumpleIngredientes = soloCompletas
          ? evaluacion.disponible
          : evaluacion.disponiblesCount > 0;
        if (!cumpleIngredientes) return false;

        if (categoriaSeleccionada === CATEGORIA_TODAS) return true;
        const claveReceta = receta.categoria || normalizar(receta.categoriaNombre || "");
        return claveReceta === categoriaSeleccionada;
      })
      .sort((a, b) => {
        if (a.evaluacion.disponible !== b.evaluacion.disponible) {
          return a.evaluacion.disponible ? -1 : 1;
        }
        const propA = a.evaluacion.totalCount
          ? a.evaluacion.disponiblesCount / a.evaluacion.totalCount
          : 0;
        const propB = b.evaluacion.totalCount
          ? b.evaluacion.disponiblesCount / b.evaluacion.totalCount
          : 0;
        if (propB !== propA) return propB - propA;
        return b.evaluacion.disponiblesCount - a.evaluacion.disponiblesCount;
      });
  }, [filtrarRecetas, nombresAlacena, recetas, categoriaSeleccionada, soloCompletas]);

  function programar(callback, ms) {
    const id = setTimeout(callback, ms);
    temporizadoresRef.current.push(id);
  }

  async function agregar(nombreCrudo) {
    const resultado = await agregarIngrediente(nombreCrudo);
    if (!resultado.ok && resultado.motivo === "repetido" && resultado.id) {
      setRepetido(resultado.id);
      programar(() => setRepetido(null), 600);
    }
  }

  async function enviar(e) {
    e.preventDefault();
    await agregar(texto);
    setTexto("");
  }

  function quitar(id) {
    if (saliendo.includes(id)) return;
    setSaliendo((prev) => [...prev, id]);
    programar(async () => {
      await quitarIngrediente(id);
      setSaliendo((prev) => prev.filter((x) => x !== id));
    }, 350);
  }

  if (!usuario) {
    return (
      <section className="seccion-con-fondo">
        <h1 className="titulo-vista">Mis ingredientes</h1>
        <p className="subtitulo">
          Inicia sesión para guardar y consultar tu alacena directamente en la base de datos en la nube.
        </p>
        <div className="caja">
          <p style={{ marginBottom: "14px" }}>
            Tus ingredientes se sincronizan con tu cuenta en Turso para que puedas verlos desde cualquier dispositivo.
          </p>
          <Link
            to="/sesion"
            className="boton-dorado"
            style={{ textDecoration: "none", display: "inline-block" }}
          >
            Ir a iniciar sesión
          </Link>
        </div>
      </section>
    );
  }

  const totalEstantes = Math.max(MIN_ESTANTES, Math.ceil(ingredientes.length / POR_ESTANTE));
  const estantes = Array.from({ length: totalEstantes }, (_, n) =>
    ingredientes.slice(n * POR_ESTANTE, (n + 1) * POR_ESTANTE)
  );

  const nombresActuales = ingredientes.map((i) => normalizar(i.nombre));
  const sugeridas = INGREDIENTES_SUGERIDOS
    .filter((s) => !nombresActuales.includes(normalizar(s)))
    .slice(0, 6);

  return (
    <section className="seccion-con-fondo">
      <h1 className="titulo-vista">Mis ingredientes</h1>
      <p className="subtitulo">Guarda en tu alacena lo que tienes. Toca un ingrediente para sacarlo.</p>

      <div className="caja">
        <form className="fila-formulario" onSubmit={enviar}>
          <input
            type="text"
            className="campo-texto"
            placeholder="Escribe un ingrediente (ej. huevo)"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            aria-label="Nombre del ingrediente"
          />
          <button type="submit" className="boton-dorado">Agregar</button>
        </form>

        {sugeridas.length > 0 && (
          <div className="sugerencias">
            <span className="sugerencias-titulo">Sugerencias:</span>
            {sugeridas.map((s) => (
              <button key={s} type="button" className="chip chip-boton" onClick={() => agregar(s)}>
                {emojiDe(s)} {s}
              </button>
            ))}
          </div>
        )}

        {error && (
          <p className="mensaje-form-receta error" role="alert" style={{ marginTop: "12px" }}>
            {error}
          </p>
        )}
      </div>

      {/* FILTRO DE RECETAS POR INGREDIENTES DE LA ALACENA Y CATEGORÍA */}
      <div className="caja alacena-filtro-caja">
        <div className="alacena-filtro-barra">
          <button
            type="button"
            className={filtrarRecetas ? "boton-celeste" : "boton-dorado"}
            onClick={() => setFiltrarRecetas((prev) => !prev)}
          >
            {filtrarRecetas
              ? "✕ Ocultar recetas filtradas"
              : "🍳 Filtrar recetas con mi alacena"}
          </button>

          <label className="alacena-filtro-categoria">
            <span>Categoría:</span>
            <select
              className="alacena-select-categoria"
              value={categoriaSeleccionada}
              onChange={(e) => {
                setCategoriaSeleccionada(e.target.value);
                if (!filtrarRecetas) setFiltrarRecetas(true);
              }}
              aria-label="Filtrar recetas por categoría"
            >
              <option value={CATEGORIA_TODAS}>Todas las categorías</option>
              {opcionesCategorias.map((cat) => (
                <option key={cat.slug} value={cat.slug}>
                  {cat.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>

        {filtrarRecetas && (
          <div className="alacena-filtro-resultados">
            <label className="alacena-check-completas">
              <input
                type="checkbox"
                checked={soloCompletas}
                onChange={(e) => setSoloCompletas(e.target.checked)}
              />
              <span>Mostrar solo recetas donde tengo todos los ingredientes</span>
            </label>

            {cargandoRecetas ? (
              <p className="alacena-filtro-mensaje">Cargando recetas desde Turso…</p>
            ) : errorRecetas ? (
              <p className="mensaje-form-receta error" role="alert">
                {errorRecetas}
              </p>
            ) : nombresAlacena.length === 0 ? (
              <p className="alacena-filtro-mensaje">
                Tu alacena está vacía. Agrega ingredientes arriba para encontrar recetas compatibles.
              </p>
            ) : recetasConAlacena.length === 0 ? (
              <p className="alacena-filtro-mensaje">
                No se encontraron recetas{" "}
                {categoriaSeleccionada !== CATEGORIA_TODAS ? "en esta categoría " : ""}
                {soloCompletas
                  ? "que puedas preparar al 100% con tu alacena actual."
                  : "que incluyan los ingredientes actuales de tu alacena."}
              </p>
            ) : (
              <>
                <p className="compras-resumen" style={{ marginBottom: "14px" }}>
                  Se encontraron <strong>{recetasConAlacena.length}</strong>{" "}
                  {recetasConAlacena.length === 1 ? "receta" : "recetas"} con los ingredientes de tu alacena.
                </p>

                <div className="top-cuadricula">
                  {recetasConAlacena.map(({ receta, evaluacion }) => (
                    <article className="top-tarjeta" key={receta.id}>
                      <div>
                        <div className="top-cabecera">
                          <FotoReceta receta={receta} clase="top-foto" />
                          <div className="top-info">
                            <h3>{receta.nombre}</h3>
                            <p className="top-meta">
                              {receta.categoriaNombre}
                              {receta.tiempo ? ` · ${receta.tiempo} min` : ""}
                            </p>
                            {receta.certificada && (
                              <span className="sello-chef sello-chico">
                                🏅 Certificada por Chef
                              </span>
                            )}
                          </div>
                        </div>

                        <p
                          className={
                            evaluacion.disponible
                              ? "alacena-coincidencia completa"
                              : "alacena-coincidencia parcial"
                          }
                        >
                          {evaluacion.disponible
                            ? `✅ Tienes todos los ingredientes (${evaluacion.totalCount}/${evaluacion.totalCount})`
                            : `🧂 Tienes ${evaluacion.disponiblesCount} de ${evaluacion.totalCount} ingredientes`}
                        </p>

                        {receta.descripcion && (
                          <p className="top-descripcion">{receta.descripcion}</p>
                        )}
                      </div>

                      <div className="top-pie">
                        <Link
                          to={`/recetas/${receta.categoria || "sorprendeme"}`}
                          state={{ recetaNombre: receta.nombre }}
                          className="boton-dorado top-enlace"
                        >
                          Ver receta
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* LA ALACENA */}
      <div className="alacena">
        <div className="alacena-letrero">
          ALACENA · {ingredientes.length} {ingredientes.length === 1 ? "producto" : "productos"}
        </div>

        <div className="alacena-interior">
          {cargando && (
            <p className="alacena-vacia">Cargando tu alacena desde la nube…</p>
          )}

          {!cargando && ingredientes.length === 0 && (
            <p className="alacena-vacia">Tu alacena está vacía. ¡Agrega tu primer ingrediente! 🍽️</p>
          )}

          {estantes.map((fila, n) => (
            <div className="estante" key={n}>
              <div className="estante-objetos">
                {fila.map((ing) => {
                  const clases = ["ingrediente-estante"];
                  if (saliendo.includes(ing.id)) clases.push("saliendo");
                  if (repetido === ing.id) clases.push("repetido");
                  return (
                    <button
                      key={ing.id}
                      type="button"
                      className={clases.join(" ")}
                      onClick={() => quitar(ing.id)}
                      title={`Quitar ${ing.nombre}`}
                    >
                      <span className="ingrediente-dibujo">{ing.emoji}</span>
                      <span className="ingrediente-nombre">{ing.nombre}</span>
                      <span className="ingrediente-quitar">✕</span>
                    </button>
                  );
                })}
              </div>
              <div className="estante-tabla" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
