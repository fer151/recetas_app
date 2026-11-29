import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CATEGORIAS } from "../data/recetasMock";

// Quita acentos y mayúsculas para que "sorprendeme" encuentre "Sorpréndeme"
const normalizar = (texto) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function Inicio() {
  const navigate = useNavigate();

  // Texto que la persona escribe en el buscador
  const [busqueda, setBusqueda] = useState("");

  // Mostramos solo las categorías que coinciden con lo escrito
  const visibles = CATEGORIAS.filter((cat) =>
    normalizar(cat.nombre).includes(normalizar(busqueda.trim()))
  );

  // Al presionar una categoría, se abre su panel de recetas
  const abrir = (cat) => navigate(`/recetas/${cat.slug}`);

  return (
    <section>
      <h1 className="titulo-principal">COCINA FÁCIL</h1>

      <div className="barra-busqueda">
        <input
          type="text"
          placeholder="Busca tus recetas favoritas"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
        <button className="boton-dorado" onClick={() => setBusqueda("")}>
          {busqueda ? "✕ Limpiar" : "🔍 Buscar"}
        </button>
      </div>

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

        {visibles.length === 0 && (
          <p className="sin-resultados">
            No encontramos "{busqueda}". Prueba con otra categoría 🍽️
          </p>
        )}
      </div>
    </section>
  );
}