import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, NavLink, Link } from "react-router-dom";
import Inicio from "./pages/Inicio";
import Ingredientes from "./pages/Ingredientes";
import Recetas from "./pages/Recetas";
import TopRecetas from "./pages/TopRecetas";
import ListaCompras from "./pages/ListaCompras";
import AgregarReceta from "./pages/AgregarReceta";
import Sesion from "./pages/Sesion";
import { useAuth } from "./hooks/useAuth";
import "./movil.css";

function NoEncontrada() {
  return (
    <section>
      <h1 className="titulo-vista">Página no encontrada</h1>
      <p className="subtitulo">
        La ruta que buscas no existe. <Link to="/">Volver al inicio</Link>
      </p>
    </section>
  );
}

// Opciones del menú lateral. Cada una tiene una ruta, un texto y un ícono.
const menu = [
  { ruta: "/", texto: "INICIO", imagen: "/imagenes/inicio.jpg" },
  { ruta: "/ingredientes", texto: "MIS INGREDIENTES", imagen: "/imagenes/ingredientes.jpg" },
  { ruta: "/top", texto: "MIS TOP RECETAS", imagen: "/imagenes/mi top.jpg" },
  { ruta: "/compras", texto: "LISTA DE COMPRAS", imagen: "/imagenes/mis compras.png" },
  { ruta: "/agregar-receta", texto: "AGREGAR RECETA", emoji: "➕" },
];

export default function App() {
  // Controla si la barra lateral está contraída o expandida
  const [cerrada, setCerrada] = useState(false);
  const [abierta, setAbierta] = useState(false);
  const { usuario, esChef } = useAuth();

  useEffect(() => {
    if (!abierta) return;
    const alTeclear = (e) => e.key === "Escape" && setAbierta(false);
    document.addEventListener("keydown", alTeclear);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = "";
    };
  }, [abierta]);

  return (
    <BrowserRouter>
      <div className="aplicacion">
        <header className="barra-movil">
          <button
            type="button"
            className="boton-menu-movil"
            onClick={() => setAbierta(!abierta)}
            aria-label={abierta ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={abierta}
            aria-controls="menu-principal"
          >
            {abierta ? "✕" : "☰"}
          </button>
          <span className="barra-movil-titulo">COCINA FÁCIL</span>
        </header>

        <div
          className={abierta ? "velo visible" : "velo"}
          onClick={() => setAbierta(false)}
          aria-hidden="true"
        />

        <aside
          id="menu-principal"
          className={
            "barra-lateral" + (cerrada ? " cerrada" : "") + (abierta ? " abierta" : "")
          }
        >
          <button
            type="button"
            className="boton-hamburguesa"
            onClick={() => setCerrada(!cerrada)}
            aria-label="Abrir o cerrar menú"
            aria-expanded={!cerrada}
          >
            ☰
          </button>

          <nav className="menu-vertical">
            {menu.map((opcion) => (
              <NavLink
                onClick={() => setAbierta(false)}
                key={opcion.ruta}
                to={opcion.ruta}
                end={opcion.ruta === "/"}
                className={({ isActive }) =>
                  isActive ? "opcion-menu activo" : "opcion-menu"
                }
              >
                <span className="icono-menu">
                  {opcion.imagen ? (
                    <img
                      src={opcion.imagen}
                      alt={opcion.texto}
                      style={{ width: "24px", height: "24px", objectFit: "contain" }}
                    />
                  ) : (
                    opcion.emoji
                  )}
                </span>
                <span className="texto-menu">{opcion.texto}</span>
              </NavLink>
            ))}

            <NavLink
              onClick={() => setAbierta(false)}
              to="/sesion"
              className={({ isActive }) =>
                isActive ? "opcion-menu activo" : "opcion-menu"
              }
            >
              <span className="icono-menu">
                {usuario ? (esChef ? "👩‍🍳" : "👤") : "🔑"}
              </span>
              <span className="texto-menu">
                {usuario
                  ? `${usuario.nombre.toUpperCase()} (${esChef ? "CHEF" : "PERSONAL"})`
                  : "INICIAR SESIÓN"}
              </span>
            </NavLink>
          </nav>
        </aside>

        <main className="contenido">
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/recetas/:categoria" element={<Recetas />} />
            <Route path="/ingredientes" element={<Ingredientes />} />
            <Route path="/top" element={<TopRecetas />} />
            <Route path="/compras" element={<ListaCompras />} />
            <Route path="/agregar-receta" element={<AgregarReceta />} />
            <Route path="/sesion" element={<Sesion />} />
            <Route path="*" element={<NoEncontrada />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
