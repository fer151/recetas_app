import { useMemo, useState } from "react";
import { useRecetas } from "../hooks/useRecetas";
import { useFavoritos } from "../hooks/useFavoritos";
import { leerAlacenaNormalizada, useListaCompras } from "../hooks/useListaCompras";
import { normalizar } from "../utils/texto";
import "./PaginasExtra.css";

export default function ListaCompras() {
  const {
    items,
    agregarItem,
    agregarVarios,
    alternarComprado,
    quitarItem,
    limpiarComprados,
    limpiarTodo,
  } = useListaCompras();
  const { recetas } = useRecetas();
  const { esFavorita } = useFavoritos();

  const [nombre, setNombre] = useState("");
  const [cantidad, setCantidad] = useState("");

  const faltantesDeFavoritas = useMemo(() => {
    const alacena = leerAlacenaNormalizada();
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
  }, [recetas, esFavorita, items]);

  function manejarEnvio(evento) {
    evento.preventDefault();
    if (!nombre.trim()) return;
    agregarItem(nombre, cantidad);
    setNombre("");
    setCantidad("");
  }

  const totalComprados = items.filter((item) => item.comprado).length;

  return (
    <section>
      <h1 className="titulo-vista">Lista de compras</h1>
      <p className="subtitulo">
        Anota lo que te falta para tus recetas y márcalo conforme lo compres.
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
                  onClick={() => agregarItem(ing.nombre, ing.cantidad)}
                >
                  + {ing.nombre}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="boton-celeste"
              onClick={() => agregarVarios(faltantesDeFavoritas)}
            >
              Agregar todos los faltantes ({faltantesDeFavoritas.length})
            </button>
          </div>
        )}
      </div>

      <div className="caja">
        {items.length === 0 ? (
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
                      onChange={() => alternarComprado(item.id)}
                    />
                    <span>{item.nombre}</span>
                    {item.cantidad && (
                      <span className="compras-item-cantidad">{item.cantidad}</span>
                    )}
                  </label>
                  <button
                    type="button"
                    className="compras-quitar"
                    onClick={() => quitarItem(item.id)}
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
                onClick={limpiarComprados}
                disabled={totalComprados === 0}
              >
                Quitar comprados ({totalComprados})
              </button>
              <button
                type="button"
                className="boton-dorado"
                onClick={limpiarTodo}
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
