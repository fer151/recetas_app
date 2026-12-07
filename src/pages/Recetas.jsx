import { useMemo, useState } from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import "./Recetas.css";
import { CATEGORIAS } from "../data/categorias";
import FotoReceta from "../components/FotoReceta";
import { useRecetas } from "../hooks/useRecetas";
import { useEsMovil } from "../hooks/useEsMovil";
import { useFavoritos } from "../hooks/useFavoritos";
import { useAuth } from "../hooks/useAuth";
import { useCalificaciones } from "../hooks/useCalificaciones";
import { useAlacena } from "../hooks/useAlacena";
import { useListaCompras } from "../hooks/useListaCompras";
import { evaluarDisponibilidadReceta } from "../utils/ingredientesDisponibles";
import { normalizar } from "../utils/texto";

// "1. Picar. 2. Sofreír." o líneas separadas -> ["Picar.", "Sofreír."]
function separarPasos(texto = "") {
  const limpio = texto.trim();
  if (!limpio) return [];

  if (/\d+\.\s+/.test(limpio)) {
    return limpio
      .split(/\s*\d+\.\s+/)
      .map((paso) => paso.trim())
      .filter(Boolean);
  }

  return limpio
    .split(/\r?\n+/)
    .map((paso) => paso.trim())
    .filter(Boolean);
}

function PanelRecetas({ categoria, recetas, cargando, error, recetaInicial }) {
  const esSorpresa = categoria.slug === "sorprendeme";
  const { esFavorita, alternarFavorita } = useFavoritos();
  const { agregarVarios } = useListaCompras();
  const { ingredientes: alacenaItems } = useAlacena();
  const { usuario } = useAuth();
  const { obtenerResumen, calificarReceta } = useCalificaciones();

  const alacenaNombres = useMemo(
    () => alacenaItems.map((item) => item.nombre).filter(Boolean),
    [alacenaItems]
  );

  // "Sorpréndeme" filtra únicamente las recetas que tienen todos sus ingredientes disponibles en la alacena
  const lista = useMemo(() => {
    if (!esSorpresa) {
      return recetas.filter((receta) => receta.categoria === categoria.slug);
    }
    return recetas.filter(
      (receta) => evaluarDisponibilidadReceta(receta, alacenaNombres).disponible
    );
  }, [esSorpresa, recetas, categoria.slug, alacenaNombres]);

  // Receta seleccionada (en Sorpréndeme empieza una al azar, salvo que venga una específica)
  const [nombreSeleccionado, setNombreSeleccionado] = useState(() => {
    if (recetaInicial) return recetaInicial;
    return esSorpresa
      ? lista[Math.floor(Math.random() * lista.length)]?.nombre
      : lista[0]?.nombre;
  });

  const seleccionada =
    lista.find((receta) => normalizar(receta.nombre) === normalizar(nombreSeleccionado)) ||
    lista[0];

  const guardada = seleccionada ? esFavorita(seleccionada) : false;
  const esMovil = useEsMovil();
  const [detalleAbierto, setDetalleAbierto] = useState(Boolean(esSorpresa || recetaInicial));
  const [avisoCompras, setAvisoCompras] = useState(null);
  const [avisoCalificacion, setAvisoCalificacion] = useState(null);
  const verLista = !esMovil || !detalleAbierto;
  const verDetalle = !esMovil || detalleAbierto;
  const textoAvisoCompras =
    avisoCompras && seleccionada && avisoCompras.recetaId === seleccionada.id
      ? avisoCompras.texto
      : "";
  const textoAvisoCalificacion =
    avisoCalificacion && seleccionada && avisoCalificacion.recetaId === seleccionada.id
      ? avisoCalificacion.texto
      : "";

  const resumenCalificacion = seleccionada
    ? obtenerResumen(seleccionada, usuario?.id_usuario)
    : { promedio: null, total: 0, miPuntuacion: null };

  function abrirReceta(nombre) {
    setNombreSeleccionado(nombre);
    if (esMovil) {
      setDetalleAbierto(true);
      window.scrollTo({ top: 0 });
    }
  }

  function volverALista() {
    setDetalleAbierto(false);
    window.scrollTo({ top: 0 });
  }

  function elegirOtraSorpresa() {
    if (lista.length <= 1) return;
    const candidatas = lista.filter((r) => r.id !== seleccionada?.id);
    const siguiente = candidatas[Math.floor(Math.random() * candidatas.length)];
    if (siguiente) {
      setNombreSeleccionado(siguiente.nombre);
    }
  }

  async function agregarFaltantesACompras() {
    if (!seleccionada?.ingredientes?.length) return;
    if (!usuario) {
      setAvisoCompras({
        recetaId: seleccionada.id,
        texto: "Inicia sesión para agregar ingredientes a tu lista de compras en la nube.",
        requiereSesion: true,
      });
      return;
    }

    const alacena = new Set(alacenaNombres.map((n) => normalizar(n)));
    const faltantes = seleccionada.ingredientes.filter(
      (ing) => !alacena.has(normalizar(ing.nombre))
    );
    const aAgregar = faltantes.length > 0 ? faltantes : seleccionada.ingredientes;

    try {
      const nuevos = await agregarVarios(aAgregar);
      if (nuevos > 0) {
        setAvisoCompras({
          recetaId: seleccionada.id,
          texto:
            faltantes.length > 0
              ? `Se agregaron ${nuevos} ingrediente(s) faltante(s) a tu lista de compras.`
              : `Se agregaron ${nuevos} ingrediente(s) a tu lista de compras.`,
        });
      } else {
        setAvisoCompras({
          recetaId: seleccionada.id,
          texto: "Esos ingredientes ya están en tu lista de compras.",
        });
      }
    } catch (err) {
      setAvisoCompras({
        recetaId: seleccionada.id,
        texto:
          err instanceof Error
            ? err.message
            : "No se pudieron guardar los ingredientes en Turso.",
      });
    }
  }

  async function manejarFavorita() {
    if (!seleccionada) return;
    if (!usuario) {
      setAvisoCompras({
        recetaId: seleccionada.id,
        texto: "Inicia sesión para guardar tus recetas favoritas en la nube.",
        requiereSesion: true,
      });
      return;
    }
    const resultado = await alternarFavorita(seleccionada);
    if (!resultado?.ok && resultado?.mensaje) {
      setAvisoCompras({
        recetaId: seleccionada.id,
        texto: resultado.mensaje,
      });
    }
  }

  async function manejarCalificacion(puntuacion) {
    if (!seleccionada) return;
    if (!usuario) {
      setAvisoCalificacion({
        recetaId: seleccionada.id,
        texto: "Inicia sesión para poder calificar esta receta.",
      });
      return;
    }

    try {
      await calificarReceta(seleccionada, puntuacion, usuario);
      setAvisoCalificacion({
        recetaId: seleccionada.id,
        texto: `Guardaste tu calificación de ${puntuacion} estrella${puntuacion === 1 ? "" : "s"}.`,
      });
    } catch (err) {
      setAvisoCalificacion({
        recetaId: seleccionada.id,
        texto: err instanceof Error ? err.message : "No se pudo guardar tu calificación.",
      });
    }
  }

  return (
    <section>
      <header className="recetas-encabezado">
        <Link to="/" className="recetas-volver" aria-label="Volver al inicio">
          ← Inicio
        </Link>
        <h1 className="titulo-principal recetas-titulo">{categoria.titulo}</h1>

        <div className="recetas-acciones">
          <button
            type="button"
            className={guardada ? "boton-dorado" : "boton-contorno"}
            onClick={manejarFavorita}
            disabled={!seleccionada}
          >
            {guardada ? "★ Guardada" : "Guardar receta"}
          </button>
          <button
            type="button"
            className="boton-contorno"
            disabled={!seleccionada || !seleccionada.video}
            title={seleccionada && !seleccionada.video ? "Esta receta aún no tiene video" : ""}
            onClick={() => window.open(seleccionada.video, "_blank", "noopener,noreferrer")}
          >
            Ver video ▶
          </button>
        </div>
      </header>

      {esSorpresa && (
        <div className="sorprendeme-banner">
          <div>
            <strong>🎲 Filtrado por tus ingredientes disponibles:</strong>{" "}
            {lista.length > 0
              ? `tienes los ingredientes para preparar ${lista.length} receta${lista.length === 1 ? "" : "s"} (${alacenaNombres.length} en tu alacena).`
              : `con tus ${alacenaNombres.length} ingredientes actuales en la alacena todavía no se completa ninguna receta.`}
          </div>
          <div className="sorprendeme-controles">
            {lista.length > 1 && (
              <button
                type="button"
                className="boton-dorado"
                onClick={elegirOtraSorpresa}
              >
                🎲 Otra sorpresa
              </button>
            )}
            <Link to="/ingredientes" className="boton-celeste sorprendeme-enlace">
              🧂 Ir a mi alacena
            </Link>
          </div>
        </div>
      )}

      {cargando && <p className="aviso-recetas">Cargando recetas guardadas…</p>}
      {error && (
        <p className="aviso-recetas" role="alert">
          {error}
        </p>
      )}

      {lista.length === 0 ? (
        !cargando && (
          <div className="sin-resultados">
            {esSorpresa ? (
              <>
                <p style={{ marginBottom: "14px" }}>
                  No hay recetas que coincidan al 100% con los ingredientes de tu alacena.
                  Agrega más ingredientes en <strong>Mis ingredientes</strong> para desbloquear sugerencias.
                </p>
                <Link to="/ingredientes" className="boton-dorado sorprendeme-enlace">
                  Agregar ingredientes a mi alacena
                </Link>
              </>
            ) : (
              "Aún no hay recetas en esta categoría 🍽️"
            )}
          </div>
        )
      ) : (
        <div className="recetas-vista">
          {/* LISTA DE RECETAS */}
          {verLista && (
            <ul className="recetas-lista">
              {lista.map((r, n) => (
                <li key={r.id} style={{ "--i": n }}>
                  <button
                    type="button"
                    className={seleccionada?.id === r.id ? "receta-fila activa" : "receta-fila"}
                    onClick={() => abrirReceta(r.nombre)}
                  >
                    <FotoReceta receta={r} clase="foto-receta foto-mini" />
                    <span className="receta-fila-texto">
                      <span className="receta-fila-nombre">{r.nombre}</span>
                      {r.certificada && (
                        <span className="sello-chef sello-mini">🏅 Certificada por Chef</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!esMovil && <div className="recetas-divisor" />}

          {/* DETALLE DE LA RECETA SELECCIONADA (key = se anima al cambiar) */}
          {verDetalle && seleccionada && (
            <article className="receta-panel" key={seleccionada.id}>
              {esMovil && (
                <button
                  type="button"
                  className="recetas-atras"
                  onClick={volverALista}
                >
                  ← Todas las recetas
                </button>
              )}

              <FotoReceta receta={seleccionada} clase="foto-receta foto-grande" />

              <div className="receta-datos">
                <div className="receta-titulo-fila">
                  <h2>{seleccionada.nombre}</h2>
                  {seleccionada.certificada && (
                    <span className="sello-chef">
                      🏅 Certificada por Chef
                      {seleccionada.autorNombre ? ` · ${seleccionada.autorNombre}` : ""}
                    </span>
                  )}
                </div>

                {!seleccionada.certificada && seleccionada.autorNombre && (
                  <p className="receta-autor-personal">
                    👤 Receta personal de {seleccionada.autorNombre}
                  </p>
                )}

                {seleccionada.descripcion && (
                  <p className="receta-resumen">{seleccionada.descripcion}</p>
                )}

                <p>
                  <strong>Ingredientes:</strong>{" "}
                  {seleccionada.ingredientes.length > 0
                    ? `${seleccionada.ingredientes
                        .map((i) => `${i.cantidad} de ${i.nombre.toLowerCase()}`)
                        .join(", ")}.`
                    : "Sin ingredientes registrados."}
                </p>

                {seleccionada.porciones && (
                  <p><strong>Porciones:</strong> {seleccionada.porciones}</p>
                )}
                <p>
                  <strong>Tiempo de preparación:</strong>{" "}
                  {seleccionada.tiempo ? `${seleccionada.tiempo} min` : "No especificado"}
                </p>

                <div className="calificacion-bloque">
                  <div className="calificacion-resumen">
                    <strong>Calificación de usuarios:</strong>{" "}
                    {resumenCalificacion.promedio ? (
                      <>
                        <span className="estrellas">
                          {"★".repeat(Math.round(resumenCalificacion.promedio))}
                          <span className="estrellas-vacias">
                            {"★".repeat(5 - Math.round(resumenCalificacion.promedio))}
                          </span>
                        </span>{" "}
                        <span>
                          {resumenCalificacion.promedio} / 5 ({resumenCalificacion.total}{" "}
                          {resumenCalificacion.total === 1 ? "voto" : "votos"})
                        </span>
                      </>
                    ) : (
                      <span className="receta-sin-votos">
                        Aún sin calificaciones. ¡Sé el primero en calificar!
                      </span>
                    )}
                  </div>

                  <div className="calificacion-interactiva">
                    <span>
                      {usuario
                        ? resumenCalificacion.miPuntuacion
                          ? `Tu calificación (${usuario.nombre}):`
                          : `Califica esta receta (${usuario.nombre}):`
                        : "Califica esta receta:"}
                    </span>
                    <div className="estrellas-grupo" role="group" aria-label="Calificar receta de 1 a 5 estrellas">
                      {[1, 2, 3, 4, 5].map((valor) => {
                        const activa = (resumenCalificacion.miPuntuacion || 0) >= valor;
                        return (
                          <button
                            key={valor}
                            type="button"
                            className={activa ? "estrella-boton activa" : "estrella-boton"}
                            onClick={() => manejarCalificacion(valor)}
                            aria-label={`Calificar con ${valor} estrella${valor === 1 ? "" : "s"}`}
                            title={`${valor} estrella${valor === 1 ? "" : "s"}`}
                          >
                            ★
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {textoAvisoCalificacion && (
                    <p className="receta-aviso-compras" role="status">
                      {textoAvisoCalificacion}{" "}
                      {!usuario && <Link to="/sesion">Ir a iniciar sesión</Link>}
                    </p>
                  )}
                </div>

                {seleccionada.ingredientes.length > 0 && (
                  <div className="botones-accion">
                    <button
                      type="button"
                      className="boton-celeste"
                      onClick={agregarFaltantesACompras}
                    >
                      🛒 Agregar faltantes a compras
                    </button>
                  </div>
                )}

                {textoAvisoCompras && (
                  <p className="receta-aviso-compras" role="status">
                    {textoAvisoCompras}{" "}
                    {avisoCompras?.requiereSesion ? (
                      <Link to="/sesion">Ir a iniciar sesión</Link>
                    ) : (
                      <Link to="/compras">Ver lista</Link>
                    )}
                  </p>
                )}

                <h3>Instrucciones de preparación:</h3>
                <ol className="receta-pasos">
                  {separarPasos(seleccionada.instrucciones).map((paso, i) => (
                    <li key={i}>{paso}</li>
                  ))}
                </ol>
              </div>
            </article>
          )}
        </div>
      )}
    </section>
  );
}

export default function Recetas() {
  // La URL trae la categoría: /recetas/almuerzo
  const { categoria: slug } = useParams();
  const location = useLocation();
  const categoria = CATEGORIAS.find((c) => c.slug === slug);
  const { recetas, cargando, error } = useRecetas();
  const recetaInicial = location.state?.recetaNombre || "";

  if (!categoria) {
    return (
      <section>
        <h1 className="titulo-vista">Categoría no encontrada</h1>
        <p className="subtitulo">
          Esa categoría no existe. <Link to="/">Volver al inicio</Link>
        </p>
      </section>
    );
  }

  // key: al cambiar de categoría, el panel se reinicia por completo
  return (
    <PanelRecetas
      key={`${categoria.slug}:${recetaInicial}`}
      categoria={categoria}
      recetas={recetas}
      cargando={cargando}
      error={error}
      recetaInicial={recetaInicial}
    />
  );
}
