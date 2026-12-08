export const UNIDADES_INGREDIENTE = [
  { id: "pieza", singular: "pieza", plural: "piezas", etiqueta: "Pieza(s) (ej. huevos)" },
  { id: "gramo", singular: "gramo", plural: "gramos", etiqueta: "Gramos (g)" },
  { id: "kilo", singular: "kilo", plural: "kilos", etiqueta: "Kilos (kg)" },
  { id: "taza", singular: "taza", plural: "tazas", etiqueta: "Taza(s)" },
  { id: "cucharada", singular: "cucharada", plural: "cucharadas", etiqueta: "Cucharada(s)" },
  { id: "cucharadita", singular: "cucharadita", plural: "cucharaditas", etiqueta: "Cucharadita(s)" },
  { id: "mililitro", singular: "mililitro", plural: "mililitros", etiqueta: "Mililitros (ml)" },
  { id: "litro", singular: "litro", plural: "litros", etiqueta: "Litros (L)" },
  { id: "pizca", singular: "pizca", plural: "pizcas", etiqueta: "Pizca(s)" },
  { id: "rebanada", singular: "rebanada", plural: "rebanadas", etiqueta: "Rebanada(s)" },
  { id: "diente", singular: "diente", plural: "dientes", etiqueta: "Diente(s)" },
  { id: "sobre", singular: "sobre", plural: "sobres", etiqueta: "Sobre(s)" },
  { id: "al_gusto", singular: "al gusto", plural: "al gusto", etiqueta: "Al gusto", sinNumero: true },
];

const FRACCIONES_UNICODE = {
  "½": "1/2",
  "¼": "1/4",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅛": "1/8",
};

export function obtenerUnidad(id) {
  return UNIDADES_INGREDIENTE.find((u) => u.id === id) || UNIDADES_INGREDIENTE[0];
}

export function interpretarCantidad(entradaCruda) {
  if (entradaCruda === null || entradaCruda === undefined) return null;

  let limpio = String(entradaCruda).trim();
  if (!limpio) return null;

  for (const [simbolo, equivalente] of Object.entries(FRACCIONES_UNICODE)) {
    limpio = limpio.replaceAll(simbolo, ` ${equivalente}`);
  }
  limpio = limpio.replace(/,/g, ".").replace(/\s+/g, " ").trim();

  // Fracción mixta: "1 1/2"
  const mixta = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(limpio);
  if (mixta) {
    const entero = Number(mixta[1]);
    const num = Number(mixta[2]);
    const den = Number(mixta[3]);
    if (den <= 0 || num <= 0) return null;
    const valor = entero + num / den;
    if (valor <= 0) return null;
    return {
      texto: entero === 0 ? `${num}/${den}` : `${entero} ${num}/${den}`,
      valor,
      esFraccion: true,
    };
  }

  // Fracción simple: "1/2", "3/4"
  const fraccion = /^(\d+)\s*\/\s*(\d+)$/.exec(limpio);
  if (fraccion) {
    const num = Number(fraccion[1]);
    const den = Number(fraccion[2]);
    if (den <= 0 || num <= 0) return null;
    return {
      texto: `${num}/${den}`,
      valor: num / den,
      esFraccion: true,
    };
  }

  // Entero o decimal: "1", "250", "0.5"
  if (/^\d+(\.\d+)?$/.test(limpio)) {
    const numero = Number(limpio);
    if (Number.isNaN(numero) || numero <= 0) return null;
    return {
      texto: String(numero),
      valor: numero,
      esFraccion: false,
    };
  }

  return null;
}

export function formatearCantidadIngrediente(numeroTexto, unidadId) {
  const unidad = obtenerUnidad(unidadId);
  if (unidad.sinNumero) {
    return "Al gusto";
  }

  const interpretada = interpretarCantidad(numeroTexto);
  if (!interpretada) {
    return "";
  }

  const usarSingular = interpretada.esFraccion
    ? interpretada.valor <= 1
    : interpretada.valor === 1;
  const textoUnidad = usarSingular ? unidad.singular : unidad.plural;

  return `${interpretada.texto} ${textoUnidad}`;
}

export function desglosarCantidadGuardada(cantidadTexto) {
  const limpio = String(cantidadTexto || "").trim();
  if (!limpio) {
    return { cantidad_numero: "1", unidad: "pieza" };
  }

  if (limpio.toLowerCase() === "al gusto") {
    return { cantidad_numero: "1", unidad: "al_gusto" };
  }

  const coincidencia =
    /^(\d+\s+\d+\s*\/\s*\d+|\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?)\s+(?:de\s+)?(.+)$/i.exec(
      limpio
    );

  if (coincidencia) {
    const cantidadRaw = coincidencia[1].replace(/\s*\/\s*/g, "/").replace(/\s+/g, " ").trim();
    const unidadRaw = coincidencia[2].trim().toLowerCase();
    const unidadEncontrada = UNIDADES_INGREDIENTE.find(
      (u) =>
        !u.sinNumero &&
        (u.singular.toLowerCase() === unidadRaw || u.plural.toLowerCase() === unidadRaw)
    );
    if (unidadEncontrada) {
      return {
        cantidad_numero: cantidadRaw,
        unidad: unidadEncontrada.id,
      };
    }
    return {
      cantidad_numero: cantidadRaw,
      unidad: "pieza",
    };
  }

  const soloCantidad = interpretarCantidad(limpio);
  if (soloCantidad) {
    return { cantidad_numero: soloCantidad.texto, unidad: "pieza" };
  }

  return { cantidad_numero: "1", unidad: "pieza" };
}
