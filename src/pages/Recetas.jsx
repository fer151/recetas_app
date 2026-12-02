import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import "./Recetas.css";
import { CATEGORIAS } from "../data/recetasMock";
import { useRecetas } from "../hooks/useRecetas";
import { useEsMovil } from "../hooks/useEsMovil";

// "1. Picar. 2. Sofreír." -> ["Picar.", "Sofreír."]
const separarPasos = (texto) => texto.split(/\d+\.\s+/).filter(Boolean);

// Imagen de la receta; si no existe o falla, se muestra el emoji de respaldo
function Foto({ receta, clase }) {
  const [falla, setFalla] = useState(false);
  return (
    <div className={`foto-receta ${clase || ""}`}>
      {!falla && receta.imagen ? (
        <img src={receta.imagen} alt={receta.nombre} onError={() => setFalla(true)} />
      ) : (
        <span className="foto-emoji">{receta.emoji || "🍽️"}</span>
      )}
    </div>
  );
}

function PanelRecetas({ categoria, recetas, cargando, error }) {
  const esSorpresa = categoria.slug === "sorprendeme";

  // "Sorpréndeme" muestra todas las recetas; las demás, solo las de su categoría
  const lista = esSorpresa
    ? recetas
    : recetas.filter((receta) => receta.categoria === categoria.slug);

  // Receta seleccionada (en Sorpréndeme empieza una al azar)
  const [nombreSeleccionado, setNombreSeleccionado] = useState(() =>
    esSorpresa ? lista[Math.floor(Math.random() * lista.length)]?.nombre : lista[0]?.nombre
  );
  const seleccionada =
    lista.find((receta) => receta.nombre === nombreSeleccionado) || lista[0];
  const [guardadas, setGuardadas] = useState([]);

  const guardada = seleccionada && guardadas.includes(seleccionada.id);
  const esMovil = useEsMovil();
  const [detalleAbierto, setDetalleAbierto] = useState(esSorpresa);
  const verLista = !esMovil || !detalleAbierto;
  const verDetalle = !esMovil || detalleAbierto;

  function abrirReceta(nombre) {
    setNombreSeleccionado(nombre);
    if (esMovil) { setDetalleAbierto(true); window.scrollTo({ top: 0 }); }
  }
  function volverALista() {
    setDetalleAbierto(false);
    window.scrollTo({ top: 0 });
  }

  function alternarGuardada() {
    setGuardadas((prev) =>
      prev.includes(seleccionada.id)
        ? prev.filter((id) => id !== seleccionada.id)
        : [...prev, seleccionada.id]
    );
  }

  return (
    <section>
      <header className="recetas-encabezado">
        <Link to="/" className="recetas-volver" aria-label="Volver al inicio">← Inicio</Link>
        <h1 className="titulo-principal recetas-titulo">{categoria.titulo}</h1>

        <div className="recetas-acciones">
          <button
            type="button"
            className={guardada ? "boton-dorado" : "boton-contorno"}
            onClick={alternarGuardada}
            disabled={!seleccionada}
          >
            {guardada ? "★ Guardada" : "Guardar receta"}
          </button>
          <button
            type="button"
            className="boton-contorno"
            disabled={!seleccionada || !seleccionada.video}
            title={seleccionada && !seleccionada.video ? "Esta receta aún no tiene video" : ""}
            onClick={() => window.open(seleccionada.video, "_blank", "noopener")}
          >
            Ver video ▶
          </button>
        </div>
      </header>

      {cargando && <p className="aviso-recetas">Cargando recetas guardadas…</p>}
      {error && (
        <p className="aviso-recetas" role="alert">
          {error} Se muestran las recetas de ejemplo disponibles.
        </p>
      )}

      {lista.length === 0 ? (
        <p className="sin-resultados">Aún no hay recetas en esta categoría 🍽️</p>
      ) : (
        <div className="recetas-vista">
          {/* LISTA DE RECETAS */}
          <ul className="recetas-lista">
            {lista.map((r, n) => (
              <li key={r.id} style={{ "--i": n }}>
                <button
                  type="button"
                  className={seleccionada?.id === r.id ? "receta-fila activa" : "receta-fila"}
                  onClick={() => setNombreSeleccionado(r.nombre)}
                >
                  <Foto receta={r} clase="foto-mini" />
                  <span className="receta-fila-nombre">{r.nombre}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className="recetas-divisor" />

          {/* DETALLE DE LA RECETA SELECCIONADA (key = se anima al cambiar) */}
          {seleccionada && (
            <article className="receta-panel" key={seleccionada.id}>
              <Foto receta={seleccionada} clase="foto-grande" />

              <div className="receta-datos">
                <h2>{seleccionada.nombre}</h2>
                <p className="receta-resumen">{seleccionada.descripcion}</p>

                <p>
                  <strong>Ingredientes:</strong>{" "}
                  {seleccionada.ingredientes.map((i) => `${i.cantidad} de ${i.nombre.toLowerCase()}`).join(", ")}.
                </p>
                {seleccionada.porciones && (
                  <p><strong>Porciones:</strong> {seleccionada.porciones}</p>
                )}
                <p><strong>Tiempo de preparación:</strong> {seleccionada.tiempo} min</p>
                {seleccionada.calificacion && (
                  <p>
                    <strong>Calificación:</strong>{" "}
                    <span className="estrellas" aria-label={`${seleccionada.calificacion} de 5`}>
                      {"★".repeat(seleccionada.calificacion)}
                      <span className="estrellas-vacias">
                        {"★".repeat(5 - seleccionada.calificacion)}
                      </span>
                    </span>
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
  const categoria = CATEGORIAS.find((c) => c.slug === slug);
  const { recetas, cargando, error } = useRecetas();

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
      key={categoria.slug}
      categoria={categoria}
      recetas={recetas}
      cargando={cargando}
      error={error}
    />
  );
}