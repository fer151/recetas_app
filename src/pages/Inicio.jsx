import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CATEGORIAS } from "../data/recetasMock";
import { useRecetas } from "../hooks/useRecetas";
import { normalizar } from "../utils/texto";
import "./Inicio.css";

export default function Inicio() {
  const navigate = useNavigate();
  const { recetas, cargando, error } = useRecetas();

  // Texto que la persona escribe en el buscador
  const [busqueda, setBusqueda] = useState("");
  const consulta = normalizar(busqueda);

  const recetasCoincidentes = consulta
    ? recetas.filter((receta) => {
        const ingredientesTexto = (receta.ingredientes || [])
          .map((ing) => ing.nombre)
          .join(" ");
        return normalizar(
          `${receta.nombre} ${receta.categoriaNombre} ${receta.categoriaOriginal} ${receta.descripcion || ""} ${ingredientesTexto}`
        ).includes(consulta);
      })
    : [];

  const visibles = CATEGORIAS.filter(
    (categoria) =>
      !consulta ||
      normalizar(categoria.nombre).includes(consulta) ||
      recetasCoincidentes.some((receta) => receta.categoria === categoria.slug)
  );

  // Al presionar una categoría, se abre su panel de recetas
  const abrir = (categoria) => navigate(`/recetas/${categoria.slug}`);

  return (
    <section>
      <h1 className="titulo-principal">COCINA FÁCIL</h1>

      <div className="barra-busqueda">
        <input
          type="text"
          placeholder="Busca por receta, ingrediente o categoría"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          aria-label="Buscar recetas por nombre, ingrediente o categoría"
        />
        <button
          type="button"
          className="boton-dorado"
          onClick={() => setBusqueda("")}
          aria-label={busqueda ? "Limpiar búsqueda" : "Buscar"}
        >
          {busqueda ? "✕ Limpiar" : "🔍 Buscar"}
        </button>
      </div>

      {cargando && <p className="estado-recetas">Cargando recetas guardadas…</p>}
      {error && (
        <p className="aviso-recetas" role="alert">
          {error} Se muestran las recetas de ejemplo disponibles.
        </p>
      )}

      <div className="cuadricula-categorias">
        {visibles.map((cat, i) => (
          <article
            key={cat.slug}
            className={cat.ancha ? "tarjeta-categoria tarjeta-ancha" : "tarjeta-categoria"}
            style={{ "--i": i }}
            role="button"
            tabIndex={0}
            onClick={() => abrir(cat)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && abrir(cat)}
          >
            <img src={cat.imagen} alt={cat.nombre} className="imagen-categoria" />
            <h2>{cat.nombre.toUpperCase()}</h2>
          </article>
        ))}

        {visibles.length === 0 && recetasCoincidentes.length === 0 && (
          <p className="sin-resultados">
            No encontramos "{busqueda}". Prueba con otra receta, ingrediente o categoría 🍽️
          </p>
        )}
      </div>

      {consulta && recetasCoincidentes.length > 0 && (
        <div className="resultados-busqueda">
          <h2>Recetas encontradas ({recetasCoincidentes.length})</h2>
          <div className="resultados-recetas-lista">
            {recetasCoincidentes.map((receta) => (
              <button
                type="button"
                key={receta.id}
                className="resultado-receta"
                onClick={() =>
                  navigate(`/recetas/${receta.categoria || "sorprendeme"}`, {
                    state: { recetaNombre: receta.nombre },
                  })
                }
              >
                <span>
                  {receta.emoji || "🍽️"} {receta.nombre}
                  {receta.certificada ? " 🏅" : ""}
                </span>
                <small>
                  {receta.categoriaNombre}
                  {receta.tiempo ? ` · ${receta.tiempo} min` : ""}
                  {receta.certificada ? " · Certificada por Chef" : ""}
                </small>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
