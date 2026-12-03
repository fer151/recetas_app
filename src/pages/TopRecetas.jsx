import { Link } from "react-router-dom";
import FotoReceta from "../components/FotoReceta";
import { useRecetas } from "../hooks/useRecetas";
import { useFavoritos } from "../hooks/useFavoritos";
import { useCalificaciones } from "../hooks/useCalificaciones";
import { useAuth } from "../hooks/useAuth";
import "./PaginasExtra.css";

function TarjetaTop({ receta, resumen, esGuardada, onAlternar }) {
  const estrellasLlenas = resumen?.promedio ? Math.round(resumen.promedio) : 0;

  return (
    <article className="top-tarjeta">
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
            {resumen?.promedio ? (
              <p className="top-calificacion">
                <span className="estrellas" aria-label={`${resumen.promedio} de 5`}>
                  {"★".repeat(estrellasLlenas)}
                  {"☆".repeat(5 - estrellasLlenas)}
                </span>{" "}
                <small>
                  {resumen.promedio} ({resumen.total})
                </small>
              </p>
            ) : (
              <p className="top-meta">Sin calificaciones de usuarios</p>
            )}
          </div>
        </div>
        {receta.descripcion && (
          <p className="top-descripcion">{receta.descripcion}</p>
        )}
      </div>

      <div className="top-pie">
        <Link
          to={`/recetas/${receta.categoria || "sorprendeme"}`}
          state={{ recetaNombre: receta.nombre }}
          className="boton-celeste top-enlace"
        >
          Ver receta
        </Link>
        <button
          type="button"
          className={esGuardada ? "boton-dorado" : "boton-celeste"}
          onClick={() => onAlternar(receta)}
        >
          {esGuardada ? "★ Guardada" : "☆ Guardar"}
        </button>
      </div>
    </article>
  );
}

export default function TopRecetas() {
  const { recetas, cargando, error } = useRecetas();
  const { esFavorita, alternarFavorita } = useFavoritos();
  const { obtenerResumen } = useCalificaciones();
  const { usuario } = useAuth();

  const guardadas = recetas.filter((receta) => esFavorita(receta));
  const mejorCalificadas = recetas
    .map((receta) => ({
      receta,
      resumen: obtenerResumen(receta, usuario?.id_usuario),
    }))
    .filter((item) => (item.resumen.promedio || 0) >= 3.5)
    .sort((a, b) => (b.resumen.promedio || 0) - (a.resumen.promedio || 0));

  return (
    <section>
      <h1 className="titulo-vista">Mis top recetas</h1>
      <p className="subtitulo">
        Tus recetas guardadas y las mejor calificadas por los usuarios.
      </p>

      {cargando && <p className="aviso-recetas">Cargando recetas…</p>}
      {error && (
        <p className="aviso-recetas" role="alert">
          {error}
        </p>
      )}

      <div className="top-seccion">
        <h2 className="top-seccion-titulo">
          Recetas guardadas ({guardadas.length})
        </h2>

        {!usuario ? (
          <div className="caja">
            <p className="subtitulo" style={{ marginBottom: "14px" }}>
              Inicia sesión para ver y guardar tus recetas favoritas en la nube.
            </p>
            <Link to="/sesion" className="boton-dorado top-enlace">
              Ir a iniciar sesión
            </Link>
          </div>
        ) : guardadas.length === 0 ? (
          <div className="caja">
            <p className="subtitulo" style={{ marginBottom: "14px" }}>
              Todavía no tienes recetas guardadas. Entra a una categoría y presiona
              {" "}<strong>Guardar receta</strong> para tenerlas siempre a la mano.
            </p>
            <Link to="/" className="boton-dorado top-enlace">
              Explorar categorías
            </Link>
          </div>
        ) : (
          <div className="top-cuadricula">
            {guardadas.map((receta) => (
              <TarjetaTop
                key={receta.id}
                receta={receta}
                resumen={obtenerResumen(receta, usuario?.id_usuario)}
                esGuardada
                onAlternar={alternarFavorita}
              />
            ))}
          </div>
        )}
      </div>

      <div className="top-seccion">
        <h2 className="top-seccion-titulo">Mejor calificadas por usuarios</h2>
        {mejorCalificadas.length === 0 ? (
          <div className="caja">
            <p className="subtitulo" style={{ marginBottom: 0 }}>
              Aún no hay recetas calificadas con 3.5 estrellas o más. Abre cualquier
              receta y deja tu calificación con estrellas.
            </p>
          </div>
        ) : (
          <div className="top-cuadricula">
            {mejorCalificadas.map(({ receta, resumen }) => (
              <TarjetaTop
                key={receta.id}
                receta={receta}
                resumen={resumen}
                esGuardada={esFavorita(receta)}
                onAlternar={alternarFavorita}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
