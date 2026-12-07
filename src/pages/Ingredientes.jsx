import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { INGREDIENTES_SUGERIDOS } from "../data/ingredientes";
import { useAlacena } from "../hooks/useAlacena";
import { useAuth } from "../hooks/useAuth";
import { emojiDe } from "../utils/emojisIngrediente";
import { normalizar } from "../utils/texto";

const POR_ESTANTE = 5;
const MIN_ESTANTES = 3;

export default function Ingredientes() {
  const { usuario } = useAuth();
  const {
    ingredientes,
    cargando,
    error,
    agregarIngrediente,
    quitarIngrediente,
  } = useAlacena();
  const [texto, setTexto] = useState("");
  const [saliendo, setSaliendo] = useState([]);
  const [repetido, setRepetido] = useState(null);
  const temporizadoresRef = useRef([]);

  useEffect(() => {
    const temporizadores = temporizadoresRef.current;
    return () => {
      temporizadores.forEach(clearTimeout);
    };
  }, []);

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
