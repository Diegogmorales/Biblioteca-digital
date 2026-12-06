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
