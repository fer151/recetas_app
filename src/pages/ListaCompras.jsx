import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAlacena } from "../hooks/useAlacena";
import { useAuth } from "../hooks/useAuth";
import { useFavoritos } from "../hooks/useFavoritos";
import { useListaCompras } from "../hooks/useListaCompras";
import { useRecetas } from "../hooks/useRecetas";
import { normalizar } from "../utils/texto";
import "./PaginasExtra.css";

export default function ListaCompras() {
  const { usuario } = useAuth();
  const {
    items,
    cargando,
    error,
    agregarItem,
    agregarVarios,
    alternarComprado,
    quitarItem,
    limpiarComprados,
    limpiarTodo,
  } = useListaCompras();
  const { ingredientes: alacenaItems } = useAlacena();
  const { recetas } = useRecetas();
  const { esFavorita } = useFavoritos();

  const [nombre, setNombre] = useState("");
  const [cantidad, setCantidad] = useState("");
  const [avisoAlacena, setAvisoAlacena] = useState("");

  const faltantesDeFavoritas = useMemo(() => {
    const alacena = new Set(alacenaItems.map((item) => normalizar(item.nombre)));
    const enLista = new Set(items.map((item) => normalizar(item.nombre)));
    const sugeridos = new Map();

    for (const receta of recetas) {
      if (!esFavorita(receta)) continue;
      for (const ing of receta.ingredientes || []) {
        const clave = normalizar(ing.nombre);
        if (!clave || alacena.has(clave) || enLista.has(clave) || sugeridos.has(clave)) {
          continue;
        }
        sugeridos.set(clave, ing);
      }
    }

    return [...sugeridos.values()];
  }, [recetas, esFavorita, items, alacenaItems]);

  async function manejarEnvio(evento) {
    evento.preventDefault();
    if (!nombre.trim()) return;
    setAvisoAlacena("");
    try {
      await agregarItem(nombre, cantidad);
      setNombre("");
      setCantidad("");
    } catch {
      // el error queda reflejado en el estado `error` del hook
    }
  }

  async function manejarAlternarComprado(id) {
    const resultado = await alternarComprado(id);
    if (resultado?.comprado) {
      setAvisoAlacena(
        resultado.agregadoAlacena
          ? `✅ «${resultado.nombre}» se marcó como comprado y se agregó a tu alacena.`
          : `✅ «${resultado.nombre}» se marcó como comprado (ya se encontraba en tu alacena).`
      );
    } else {
      setAvisoAlacena("");
    }
  }

  async function manejarQuitarItem(id) {
    const resultado = await quitarItem(id);
    if (resultado?.eraComprado) {
      setAvisoAlacena(
        `✅ «${resultado.nombre}» se quitó de la lista y quedó guardado en tu alacena.`
      );
    }
  }

  async function manejarLimpiarComprados() {
    const resultado = await limpiarComprados();
    if (resultado && resultado.eliminados > 0) {
      setAvisoAlacena(
        `✅ Se quitaron ${resultado.eliminados} producto(s) comprado(s) y se guardaron en tu alacena.`
      );
    }
  }

  async function manejarLimpiarTodo() {
    setAvisoAlacena("");
    await limpiarTodo();
  }

  if (!usuario) {
    return (
      <section>
        <h1 className="titulo-vista">Lista de compras</h1>
        <p className="subtitulo">
          Inicia sesión para gestionar tu lista de compras en la base de datos en la nube.
        </p>
        <div className="caja">
          <p style={{ marginBottom: "14px" }}>
            Tu lista de compras se guarda directamente en Turso vinculada a tu cuenta.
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

  const totalComprados = items.filter((item) => item.comprado).length;

  return (
    <section>
      <h1 className="titulo-vista">Lista de compras</h1>
      <p className="subtitulo">
        Anota lo que te falta para tus recetas. Al marcar productos como comprados o quitarlos, se agregan automáticamente a tu alacena.
      </p>

      <div className="caja" style={{ marginBottom: "22px" }}>
        <form className="compras-form" onSubmit={manejarEnvio}>
          <input
            type="text"
            className="campo-texto"
            placeholder="Producto (ej. Tomate)"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            aria-label="Nombre del producto"
          />
          <input
            type="text"
            className="campo-texto compras-cantidad"
            placeholder="Cantidad (opcional)"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            aria-label="Cantidad del producto"
          />
          <button type="submit" className="boton-dorado">
            Agregar
          </button>
        </form>

        {error && (
          <p className="mensaje-form-receta error" role="alert" style={{ marginTop: "12px" }}>
            {error}
          </p>
        )}

        {avisoAlacena && (
          <p className="compras-aviso-alacena" role="status">
            <span>{avisoAlacena}</span>{" "}
            <Link to="/ingredientes">Ver en mi alacena →</Link>
          </p>
        )}

        {faltantesDeFavoritas.length > 0 && (
          <div className="compras-sugerencias">
            <div className="sugerencias" style={{ marginBottom: "10px" }}>
              <span className="sugerencias-titulo">
                Te faltan para tus recetas guardadas:
              </span>
              {faltantesDeFavoritas.map((ing) => (
                <button
                  key={ing.nombre}
                  type="button"
                  className="chip chip-boton"
                  onClick={() => agregarItem(ing.nombre, ing.cantidad).catch(() => {})}
                >
                  + {ing.nombre}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="boton-celeste"
              onClick={() => agregarVarios(faltantesDeFavoritas).catch(() => {})}
            >
              Agregar todos los faltantes ({faltantesDeFavoritas.length})
            </button>
          </div>
        )}
      </div>

      <div className="caja">
        {cargando ? (
          <p className="sin-resultados" style={{ border: "none", padding: "20px" }}>
            Cargando tu lista de compras…
          </p>
        ) : items.length === 0 ? (
          <p className="sin-resultados" style={{ border: "none", padding: "20px" }}>
            Tu lista de compras está vacía 🛒
          </p>
        ) : (
          <>
            <p className="compras-resumen">
              {totalComprados} de {items.length}{" "}
              {items.length === 1 ? "producto comprado" : "productos comprados"}
            </p>

            <ul className="lista">
              {items.map((item) => (
                <li key={item.id}>
                  <label className="compras-item-contenido">
                    <input
                      type="checkbox"
                      checked={item.comprado}
                      onChange={() => manejarAlternarComprado(item.id)}
                    />
                    <span>{item.nombre}</span>
                    {item.cantidad && (
                      <span className="compras-item-cantidad">{item.cantidad}</span>
                    )}
                  </label>
                  <button
                    type="button"
                    className="compras-quitar"
                    onClick={() => manejarQuitarItem(item.id)}
                    aria-label={`Quitar ${item.nombre}`}
                    title={`Quitar ${item.nombre}`}
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>

            <div className="botones-accion">
              <button
                type="button"
                className="boton-celeste"
                onClick={manejarLimpiarComprados}
                disabled={totalComprados === 0}
              >
                Quitar comprados ({totalComprados})
              </button>
              <button
                type="button"
                className="boton-dorado"
                onClick={manejarLimpiarTodo}
              >
                Vaciar lista
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
