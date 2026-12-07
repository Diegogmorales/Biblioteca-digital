-- One-time migration: preserve explicit reading states and all other metadata.
INSERT INTO libro_metadata(id_libro,estado)
SELECT id_libro,'pendiente' FROM libros
WHERE NOT EXISTS (SELECT 1 FROM importaciones WHERE nombre='lectura-no-leidos-v1')
ON CONFLICT(id_libro) DO UPDATE SET estado='pendiente' WHERE libro_metadata.estado='sin_registrar';
INSERT OR IGNORE INTO importaciones(nombre) VALUES ('lectura-no-leidos-v1');
