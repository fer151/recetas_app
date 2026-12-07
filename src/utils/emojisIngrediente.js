import { normalizar } from "./texto.js";

const EMOJIS = {
  huevo: "🥚", tomate: "🍅", queso: "🧀", leche: "🥛", pan: "🍞", arroz: "🍚",
  frijol: "🫘", pollo: "🍗", carne: "🥩", res: "🥩", cerdo: "🥓", tocino: "🥓",
  jamon: "🥓", salchicha: "🌭", pescado: "🐟", atun: "🐟", camaron: "🍤",
  papa: "🥔", cebolla: "🧅", ajo: "🧄", zanahoria: "🥕", lechuga: "🥬",
  espinaca: "🥬", brocoli: "🥦", pepino: "🥒", elote: "🌽", maiz: "🌽",
  chile: "🌶️", pimiento: "🫑", aguacate: "🥑", champinon: "🍄", hongo: "🍄",
  berenjena: "🍆", limon: "🍋", naranja: "🍊", manzana: "🍎", platano: "🍌",
  banana: "🍌", fresa: "🍓", uva: "🍇", pina: "🍍", sandia: "🍉", mango: "🥭",
  pera: "🍐", durazno: "🍑", cereza: "🍒", coco: "🥥", kiwi: "🥝",
  pasta: "🍝", espagueti: "🍝", fideo: "🍜", tortilla: "🫓", harina: "🌾",
  avena: "🌾", azucar: "🍬", sal: "🧂", pimienta: "🧂", aceite: "🫒",
  aceituna: "🫒", mantequilla: "🧈", chocolate: "🍫", galleta: "🍪",
  miel: "🍯", mermelada: "🍯", cafe: "☕", te: "🍵", jugo: "🧃", agua: "💧",
  vino: "🍷", cerveza: "🍺", nuez: "🥜", cacahuate: "🥜", almendra: "🌰",
  pizza: "🍕", hamburguesa: "🍔", taco: "🌮", helado: "🍨", pastel: "🍰",
  crema: "🥛", yogur: "🥛", yogurt: "🥛",
};

// Busca el emoji de un ingrediente, probando también singular ("tomates" → "tomate")
export function emojiDe(nombre) {
  for (const palabra of normalizar(nombre).split(/\s+/)) {
    const candidatos = [palabra];
    if (palabra.endsWith("es")) candidatos.push(palabra.slice(0, -2));
    if (palabra.endsWith("s")) candidatos.push(palabra.slice(0, -1));
    for (const c of candidatos) {
      if (EMOJIS[c]) return EMOJIS[c];
    }
  }
  return "🥫";
}
