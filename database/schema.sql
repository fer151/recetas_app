-- Habilitar el soporte de llaves foráneas en SQLite
PRAGMA foreign_keys = ON;

-- 1. Tabla de Usuarios
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    correo TEXT UNIQUE NOT NULL,
    contrasena TEXT NOT NULL,
    tipo_usuario TEXT NOT NULL DEFAULT 'personal' CHECK (tipo_usuario IN ('chef', 'personal'))
);

-- 2. Tabla de Categorías
CREATE TABLE IF NOT EXISTS categorias (
    id_categoria INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_categoria TEXT NOT NULL UNIQUE
);

-- 3. Tabla de Recetas
CREATE TABLE IF NOT EXISTS recetas (
    id_receta INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_receta TEXT NOT NULL,
    descripcion TEXT,
    instrucciones TEXT NOT NULL,
    tiempo_preparacion INTEGER,
    porciones INTEGER,
    calificacion INTEGER CHECK (calificacion IS NULL OR (calificacion BETWEEN 1 AND 5)),
    imagen_url TEXT,
    video_url TEXT,
    id_categoria INTEGER,
    id_usuario INTEGER,
    certificada INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (id_categoria) REFERENCES categorias(id_categoria) ON DELETE SET NULL,
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE SET NULL
);

-- 4. Tabla de Ingredientes
CREATE TABLE IF NOT EXISTS ingredientes (
    id_ingrediente INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_ingrediente TEXT NOT NULL UNIQUE
);

-- 5. Tabla Intermedia: Receta_Ingredientes
CREATE TABLE IF NOT EXISTS receta_ingredientes (
    id_receta_ingrediente INTEGER PRIMARY KEY AUTOINCREMENT,
    id_receta INTEGER NOT NULL,
    id_ingrediente INTEGER NOT NULL,
    cantidad TEXT NOT NULL,
    FOREIGN KEY (id_receta) REFERENCES recetas(id_receta) ON DELETE CASCADE,
    FOREIGN KEY (id_ingrediente) REFERENCES ingredientes(id_ingrediente) ON DELETE CASCADE
);

-- 6. Tabla de Favoritos (legado por id_receta)
CREATE TABLE IF NOT EXISTS favoritos (
    id_favorito INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER NOT NULL,
    id_receta INTEGER NOT NULL,
    UNIQUE (id_usuario, id_receta),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    FOREIGN KEY (id_receta) REFERENCES recetas(id_receta) ON DELETE CASCADE
);

-- 7. Favoritos individuales por usuario (soporta recetas locales y de BD)
CREATE TABLE IF NOT EXISTS favoritos_usuario (
    id_favorito INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER NOT NULL,
    id_receta INTEGER,
    receta_clave TEXT NOT NULL,
    UNIQUE (id_usuario, receta_clave),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    FOREIGN KEY (id_receta) REFERENCES recetas(id_receta) ON DELETE CASCADE
);

-- 8. Alacena individual por usuario
CREATE TABLE IF NOT EXISTS alacena_usuario (
    id_alacena INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    clave TEXT NOT NULL,
    emoji TEXT NOT NULL DEFAULT '🥫',
    UNIQUE (id_usuario, clave),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
);

-- 9. Lista de compras individual por usuario
CREATE TABLE IF NOT EXISTS compras_usuario (
    id_compra INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    clave TEXT NOT NULL,
    cantidad TEXT NOT NULL DEFAULT '',
    comprado INTEGER NOT NULL DEFAULT 0,
    UNIQUE (id_usuario, clave),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE
);

-- 10. Tabla de Calificaciones por Usuario
CREATE TABLE IF NOT EXISTS calificaciones (
    id_calificacion INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER NOT NULL,
    id_receta INTEGER,
    receta_clave TEXT NOT NULL,
    puntuacion INTEGER NOT NULL CHECK (puntuacion BETWEEN 1 AND 5),
    fecha_actualizacion TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (id_usuario, receta_clave),
    FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
    FOREIGN KEY (id_receta) REFERENCES recetas(id_receta) ON DELETE CASCADE
);

-- ==========================================
-- DATOS INICIALES DE PRUEBA
-- ==========================================

-- Usuarios de prueba (personal y chef)
INSERT OR IGNORE INTO usuarios (nombre, correo, contrasena, tipo_usuario) VALUES 
('Luis Personal', 'luis@cocinafacil.com', '123456', 'personal'),
('Chef Sofía', 'chef@cocinafacil.com', '123456', 'chef');

-- Categorías
INSERT OR IGNORE INTO categorias (nombre_categoria) VALUES 
('Desayunos'),
('Comidas'),
('Cenas'),
('Postres'),
('Rápidas'),
('Bebidas'),
('Almuerzo'),
('Snack');

-- Ingredientes base
INSERT OR IGNORE INTO ingredientes (nombre_ingrediente) VALUES 
('Huevo'),
('Tomate'),
('Cebolla'),
('Tortilla de maíz'),
('Queso Oaxaca'),
('Pechuga de pollo'),
('Arroz'),
('Ajo'),
('Sal'),
('Aceite');

-- Recetas de ejemplo
INSERT INTO recetas (nombre_receta, descripcion, instrucciones, tiempo_preparacion, imagen_url, id_categoria, id_usuario, certificada) VALUES 
('Huevos a la Mexicana', 'Desayuno tradicional mexicano rápido y nutritivo.', '1. Picar tomate y cebolla. 2. Sofreír en aceite. 3. Agregar los huevos batidos con sal y revolver hasta cocer.', 15, '/imagenes/huevos_mexicana.jpg', 1, 2, 1),
('Sincronizadas de Queso', 'Opción rápida y sencilla para cenar en pocos minutos.', '1. Colocar queso entre dos tortillas. 2. Calentar en el comal por ambos lados hasta que el queso se derrita.', 10, '/imagenes/sincronizadas.jpg', 5, 1, 0),
('Arroz con Pollo', 'Platillo completo ideal para la hora de la comida.', '1. Dorar el arroz con ajo y cebolla. 2. Agregar el pollo en trozos y agua con sal. 3. Cocinar a fuego lento por 25 minutos.', 35, '/imagenes/arroz_pollo.jpg', 2, 2, 1);

-- Relación Recetas <-> Ingredientes
INSERT INTO receta_ingredientes (id_receta, id_ingrediente, cantidad) VALUES 
(1, 1, '3 piezas'),
(1, 2, '1 pieza'),
(1, 3, '1/4 de pieza'),
(1, 9, '1 pizca'),
(1, 10, '1 cucharada'),
(2, 4, '2 piezas'),
(2, 5, '100 gramos'),
(3, 6, '250 gramos'),
(3, 7, '1 taza'),
(3, 3, '1/4 de pieza'),
(3, 8, '1 diente'),
(3, 9, '1 cucharadita'),
(3, 10, '1 cucharada');

-- Favoritos de prueba
INSERT OR IGNORE INTO favoritos (id_usuario, id_receta) VALUES 
(1, 1),
(1, 3);
