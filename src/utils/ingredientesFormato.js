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

export function obtenerUnidad(id) {
  return UNIDADES_INGREDIENTE.find((u) => u.id === id) || UNIDADES_INGREDIENTE[0];
}

export function formatearCantidadIngrediente(numeroTexto, unidadId) {
  const unidad = obtenerUnidad(unidadId);
  if (unidad.sinNumero) {
    return "Al gusto";
  }

  const numero = Number(numeroTexto);
  if (!numeroTexto || Number.isNaN(numero) || numero <= 0) {
    return "";
  }

  const textoUnidad = numero === 1 ? unidad.singular : unidad.plural;
  return `${numero} ${textoUnidad}`;
}
