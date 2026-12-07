CREATE TABLE IF NOT EXISTS libros (
 id_libro INTEGER PRIMARY KEY AUTOINCREMENT,
 titulo TEXT NOT NULL,
 autor TEXT,
 genero TEXT NOT NULL DEFAULT 'Sin clasificar',
 fila INTEGER,
 columna INTEGER,
 posicion INTEGER
);
CREATE INDEX IF NOT EXISTS libros_genero_autor ON libros(genero,autor,titulo);
CREATE TABLE IF NOT EXISTS importaciones (nombre TEXT PRIMARY KEY);

CREATE TABLE IF NOT EXISTS libro_metadata (
 id_libro INTEGER PRIMARY KEY REFERENCES libros(id_libro) ON DELETE CASCADE,
 estado TEXT NOT NULL DEFAULT 'sin_registrar' CHECK(estado IN ('sin_registrar','pendiente','leyendo','leido')),
 anotacion_url TEXT,
 portada_url TEXT,
 etiquetas TEXT NOT NULL DEFAULT '[]'
);
