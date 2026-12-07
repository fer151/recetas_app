export const normalizar = (texto = "") =>
  String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
