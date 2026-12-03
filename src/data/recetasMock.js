// =========================================================
// DATOS DE EJEMPLO (temporal, mientras no hay conexión a la BD)
//
// Cuando exista la API, solo hay que reemplazar CATEGORIAS y RECETAS
// por lo que devuelva el backend, con esta misma forma. El diseño no cambia.
//
// CATEGORIA  -> tabla categorias
//   slug      : texto para la URL (/recetas/almuerzo)
//   nombre    : categorias.nombre_categoria
//   titulo    : encabezado de la pantalla
//   imagen    : foto de la tarjeta en Inicio
//
// RECETA     -> tablas recetas + receta_ingredientes + ingredientes
//   nombre        : recetas.nombre_receta
//   descripcion   : recetas.descripcion
//   instrucciones : recetas.instrucciones  ("1. ... 2. ...")
//   tiempo        : recetas.tiempo_preparacion (minutos)
//   imagen        : recetas.imagen_url
//   categoria     : slug de la categoría (recetas.id_categoria)
//   ingredientes  : [{ nombre, cantidad }]
//   porciones, calificacion, video : CAMPOS NUEVOS que el diseño pide
//                   y que hoy NO existen en schema.sql (ver nota al final)
// =========================================================

export const CATEGORIAS = [
  { slug: "desayunos",  nombre: "Desayunos",  titulo: "DESAYUNOS", imagen: "/imagenes/almuerzo.jpg" },
  { slug: "postres",     nombre: "Postres",     titulo: "POSTRES",   imagen: "/imagenes/postres.webp" },
  { slug: "bebidas",     nombre: "Bebidas",     titulo: "BEBIDAS",   imagen: "/imagenes/bebidas.webp" },
  { slug: "comida",      nombre: "Comida",      titulo: "COMIDAS",   imagen: "/imagenes/comida.webp" },
  { slug: "cena",        nombre: "Cena",        titulo: "CENAS",     imagen: "/imagenes/cenas.jpg" },
  { slug: "rapidas",     nombre: "Rápidas",     titulo: "RÁPIDAS",   imagen: "/imagenes/snack.jpg" },
  { slug: "almuerzo",    nombre: "Almuerzo",    titulo: "ALMUERZOS", imagen: "/imagenes/almuerzo.jpg" },
  { slug: "snack",       nombre: "Snack",       titulo: "SNACKS",    imagen: "/imagenes/snack.jpg" },
  { slug: "sorprendeme", nombre: "Sorpréndeme", titulo: "SORPRÉNDEME", imagen: "/imagenes/sorprendeme.jpg", ancha: true },
];

export const RECETAS = [
  // ---------- ALMUERZO ----------
  {
    id: 1, categoria: "almuerzo", nombre: "Huevos a la Mexicana",
    descripcion: "Desayuno tradicional mexicano rápido y nutritivo.",
    instrucciones: "1. Picar tomate y cebolla. 2. Sofreír en aceite. 3. Agregar los huevos batidos con sal y revolver hasta cocer.",
    tiempo: 15, porciones: 2, calificacion: 5, video: null,
    imagen: "/imagenes/huevos_mexicana.jpg", emoji: "🍳",
    ingredientes: [
      { nombre: "Huevo", cantidad: "3 piezas" }, { nombre: "Tomate", cantidad: "1 pieza" },
      { nombre: "Cebolla", cantidad: "1/4 de pieza" }, { nombre: "Sal", cantidad: "1 pizca" },
      { nombre: "Aceite", cantidad: "1 cucharada" },
    ],
  },
  {
    id: 2, categoria: "almuerzo", nombre: "Salmón con Ensalada",
    descripcion: "Salmón a la plancha sobre cama de verduras frescas y aguacate.",
    instrucciones: "1. Sazonar el salmón con sal y pimienta. 2. Cocinar en sartén 4 minutos por lado. 3. Servir sobre lechuga, tomate y aguacate en rebanadas.",
    tiempo: 20, porciones: 2, calificacion: 5, video: null,
    imagen: "/imagenes/salmon.jpg", emoji: "🐟",
    ingredientes: [
      { nombre: "Filete de salmón", cantidad: "2 piezas" }, { nombre: "Lechuga", cantidad: "2 tazas" },
      { nombre: "Tomate cherry", cantidad: "8 piezas" }, { nombre: "Aguacate", cantidad: "1 pieza" },
      { nombre: "Aceite de oliva", cantidad: "1 cucharada" },
    ],
  },
  {
    id: 3, categoria: "almuerzo", nombre: "Pollo Salteado",
    descripcion: "Trozos de pollo con verduras, listo en una sola sartén.",
    instrucciones: "1. Cortar el pollo en cubos. 2. Dorar en sartén con aceite. 3. Agregar pimiento y cebolla. 4. Sazonar y cocinar 10 minutos más.",
    tiempo: 25, porciones: 3, calificacion: 4, video: null,
    imagen: "/imagenes/pollo_salteado.jpg", emoji: "🍗",
    ingredientes: [
      { nombre: "Pechuga de pollo", cantidad: "300 gramos" }, { nombre: "Pimiento", cantidad: "1 pieza" },
      { nombre: "Cebolla", cantidad: "1/2 pieza" }, { nombre: "Aceite", cantidad: "1 cucharada" },
    ],
  },
  {
    id: 4, categoria: "almuerzo", nombre: "Sándwich Club",
    descripcion: "Triple sándwich con jamón, queso y verduras.",
    instrucciones: "1. Tostar el pan. 2. Armar capas de jamón, queso, lechuga y tomate. 3. Cortar en triángulos y servir.",
    tiempo: 10, porciones: 1, calificacion: 4, video: null,
    imagen: "/imagenes/sandwich.jpg", emoji: "🥪",
    ingredientes: [
      { nombre: "Pan", cantidad: "3 rebanadas" }, { nombre: "Jamón", cantidad: "3 rebanadas" },
      { nombre: "Queso", cantidad: "2 rebanadas" }, { nombre: "Lechuga", cantidad: "2 hojas" },
      { nombre: "Tomate", cantidad: "1/2 pieza" },
    ],
  },

  // ---------- COMIDA ----------
  {
    id: 5, categoria: "comida", nombre: "Arroz con Pollo",
    descripcion: "Platillo completo ideal para la hora de la comida.",
    instrucciones: "1. Dorar el arroz con ajo y cebolla. 2. Agregar el pollo en trozos y agua con sal. 3. Cocinar a fuego lento por 25 minutos.",
    tiempo: 35, porciones: 4, calificacion: 5, video: null,
    imagen: "/imagenes/arroz_pollo.jpg", emoji: "🍚",
    ingredientes: [
      { nombre: "Pechuga de pollo", cantidad: "250 gramos" }, { nombre: "Arroz", cantidad: "1 taza" },
      { nombre: "Cebolla", cantidad: "1/4 de pieza" }, { nombre: "Ajo", cantidad: "1 diente" },
      { nombre: "Sal", cantidad: "1 cucharadita" }, { nombre: "Aceite", cantidad: "1 cucharada" },
    ],
  },
  {
    id: 6, categoria: "comida", nombre: "Espagueti a la Boloñesa",
    descripcion: "Pasta con salsa de carne y tomate.",
    instrucciones: "1. Cocer la pasta. 2. Sofreír carne molida con cebolla. 3. Agregar salsa de tomate y cocinar 15 minutos. 4. Mezclar con la pasta.",
    tiempo: 40, porciones: 4, calificacion: 4, video: null,
    imagen: "/imagenes/espagueti.jpg", emoji: "🍝",
    ingredientes: [
      { nombre: "Espagueti", cantidad: "250 gramos" }, { nombre: "Carne molida", cantidad: "300 gramos" },
      { nombre: "Salsa de tomate", cantidad: "2 tazas" }, { nombre: "Cebolla", cantidad: "1/2 pieza" },
    ],
  },

  // ---------- CENA ----------
  {
    id: 7, categoria: "cena", nombre: "Sincronizadas de Queso",
    descripcion: "Opción rápida y sencilla para cenar en pocos minutos.",
    instrucciones: "1. Colocar queso entre dos tortillas. 2. Calentar en el comal por ambos lados hasta que el queso se derrita.",
    tiempo: 10, porciones: 2, calificacion: 4, video: null,
    imagen: "/imagenes/sincronizadas.jpg", emoji: "🧀",
    ingredientes: [
      { nombre: "Tortilla de maíz", cantidad: "2 piezas" }, { nombre: "Queso Oaxaca", cantidad: "100 gramos" },
    ],
  },
  {
    id: 8, categoria: "cena", nombre: "Sopa de Verduras",
    descripcion: "Ligera, calientita y llena de vegetales.",
    instrucciones: "1. Picar zanahoria, papa y calabaza. 2. Hervir en caldo 20 minutos. 3. Sazonar con sal y servir caliente.",
    tiempo: 30, porciones: 3, calificacion: 4, video: null,
    imagen: "/imagenes/sopa.jpg", emoji: "🍲",
    ingredientes: [
      { nombre: "Zanahoria", cantidad: "2 piezas" }, { nombre: "Papa", cantidad: "2 piezas" },
      { nombre: "Calabaza", cantidad: "1 pieza" }, { nombre: "Caldo de pollo", cantidad: "1 litro" },
    ],
  },

  // ---------- POSTRES ----------
  {
    id: 9, categoria: "postres", nombre: "Pastel de Chocolate",
    descripcion: "Un clásico suave y húmedo para cualquier celebración.",
    instrucciones: "1. Mezclar harina, azúcar y cacao. 2. Agregar huevos, leche y mantequilla derretida. 3. Hornear a 180 °C por 35 minutos.",
    tiempo: 50, porciones: 8, calificacion: 5, video: null,
    imagen: "/imagenes/pastel_chocolate.jpg", emoji: "🍰",
    ingredientes: [
      { nombre: "Harina", cantidad: "2 tazas" }, { nombre: "Azúcar", cantidad: "1 taza" },
      { nombre: "Chocolate", cantidad: "100 gramos" }, { nombre: "Huevo", cantidad: "2 piezas" },
      { nombre: "Leche", cantidad: "1 taza" }, { nombre: "Mantequilla", cantidad: "100 gramos" },
    ],
  },
  {
    id: 10, categoria: "postres", nombre: "Gelatina de Fresa",
    descripcion: "Postre fresco y fácil, ideal para el calor.",
    instrucciones: "1. Disolver la gelatina en agua caliente. 2. Agregar agua fría y fresas picadas. 3. Refrigerar 4 horas.",
    tiempo: 20, porciones: 6, calificacion: 3, video: null,
    imagen: "/imagenes/gelatina.jpg", emoji: "🍓",
    ingredientes: [
      { nombre: "Gelatina de fresa", cantidad: "1 sobre" }, { nombre: "Fresa", cantidad: "1 taza" },
      { nombre: "Agua", cantidad: "2 tazas" },
    ],
  },

  // ---------- BEBIDAS ----------
  {
    id: 11, categoria: "bebidas", nombre: "Limonada Natural",
    descripcion: "Fresca, ácida y lista en cinco minutos.",
    instrucciones: "1. Exprimir los limones. 2. Mezclar con agua y azúcar. 3. Servir con hielo.",
    tiempo: 5, porciones: 4, calificacion: 4, video: null,
    imagen: "/imagenes/limonada.jpg", emoji: "🍋",
    ingredientes: [
      { nombre: "Limón", cantidad: "4 piezas" }, { nombre: "Agua", cantidad: "1 litro" },
      { nombre: "Azúcar", cantidad: "3 cucharadas" },
    ],
  },
  {
    id: 12, categoria: "bebidas", nombre: "Licuado de Plátano",
    descripcion: "Cremoso y energético para empezar el día.",
    instrucciones: "1. Licuar el plátano con leche y miel. 2. Servir frío.",
    tiempo: 5, porciones: 1, calificacion: 5, video: null,
    imagen: "/imagenes/licuado.jpg", emoji: "🍌",
    ingredientes: [
      { nombre: "Plátano", cantidad: "1 pieza" }, { nombre: "Leche", cantidad: "1 taza" },
      { nombre: "Miel", cantidad: "1 cucharada" },
    ],
  },

  // ---------- SNACK ----------
  {
    id: 13, categoria: "snack", nombre: "Guacamole con Totopos",
    descripcion: "El snack perfecto para compartir.",
    instrucciones: "1. Machacar el aguacate. 2. Agregar tomate, cebolla y limón picados. 3. Sazonar con sal y servir con totopos.",
    tiempo: 10, porciones: 4, calificacion: 5, video: null,
    imagen: "/imagenes/guacamole.jpg", emoji: "🥑",
    ingredientes: [
      { nombre: "Aguacate", cantidad: "2 piezas" }, { nombre: "Tomate", cantidad: "1 pieza" },
      { nombre: "Cebolla", cantidad: "1/4 de pieza" }, { nombre: "Limón", cantidad: "1 pieza" },
      { nombre: "Sal", cantidad: "1 pizca" },
    ],
  },
  {
    id: 14, categoria: "snack", nombre: "Palomitas con Mantequilla",
    descripcion: "Clásicas, calientes y crujientes.",
    instrucciones: "1. Calentar aceite en una olla. 2. Agregar los granos y tapar. 3. Mezclar con mantequilla derretida y sal.",
    tiempo: 8, porciones: 2, calificacion: 4, video: null,
    imagen: "/imagenes/palomitas.jpg", emoji: "🍿",
    ingredientes: [
      { nombre: "Maíz palomero", cantidad: "1/2 taza" }, { nombre: "Mantequilla", cantidad: "2 cucharadas" },
      { nombre: "Sal", cantidad: "1 pizca" },
    ],
  },
];

// NOTA PARA EL EQUIPO DE BACKEND:
// El diseño muestra porciones, calificación (1 a 5) y un enlace de video.
// Esos datos no están en schema.sql. Habría que agregar a la tabla recetas,
// por ejemplo: porciones INTEGER, calificacion INTEGER, video_url TEXT.