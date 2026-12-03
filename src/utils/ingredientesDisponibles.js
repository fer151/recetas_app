import { normalizar } from "./texto.js";

const CONECTORES = new Set(["de", "del", "la", "las", "el", "los", "con", "en", "a", "y", "para"]);

function singularizarPalabra(palabra) {
  if (palabra.length > 4 && palabra.endsWith("es")) {
    return palabra.slice(0, -2);
  }
  if (palabra.length > 3 && palabra.endsWith("s")) {
    return palabra.slice(0, -1);
  }
  return palabra;
}

function tokensSignificativos(texto) {
  return normalizar(texto)
    .split(/\s+/)
    .filter((p) => p && !CONECTORES.has(p))
    .map(singularizarPalabra);
}

export function leerAlacenaLista() {
  try {
    const guardado = localStorage.getItem("alacena");
    if (!guardado) return [];
    const lista = JSON.parse(guardado);
    if (!Array.isArray(lista)) return [];
    return lista
      .map((item) => (typeof item?.nombre === "string" ? item.nombre.trim() : ""))
      .filter(Boolean);
  } catch {
    return [];
  }
}

export function ingredienteDisponible(nombreIngrediente, alacenaNombres) {
  const tokensIngrediente = tokensSignificativos(nombreIngrediente);
  if (tokensIngrediente.length === 0) return false;
  const setIngrediente = new Set(tokensIngrediente);

  return alacenaNombres.some((enAlacena) => {
    const tokensAlacena = tokensSignificativos(enAlacena);
    if (tokensAlacena.length === 0) return false;
    return (
      tokensAlacena.every((token) => setIngrediente.has(token)) ||
      tokensIngrediente.every((token) => tokensAlacena.includes(token))
    );
  });
}

export function evaluarDisponibilidadReceta(receta, alacenaNombres) {
  const ingredientes = Array.isArray(receta?.ingredientes) ? receta.ingredientes : [];
  if (ingredientes.length === 0) {
    return {
      disponible: false,
      disponiblesCount: 0,
      totalCount: 0,
      faltantes: [],
    };
  }

  const faltantes = ingredientes.filter(
    (ing) => !ingredienteDisponible(ing.nombre, alacenaNombres)
  );

  return {
    disponible: faltantes.length === 0,
    disponiblesCount: ingredientes.length - faltantes.length,
    totalCount: ingredientes.length,
    faltantes,
  };
}
