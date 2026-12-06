import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parents[1]
def literal(value):
    if value is None: return "NULL"
    if isinstance(value,int): return str(value)
    return "'" + str(value).replace("'","''") + "'"

with sqlite3.connect((root / "biblioteca.db").as_uri() + "?mode=ro", uri=True) as db:
    assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    columns = {r[1] for r in db.execute("PRAGMA table_info(Libros)")}
    genre = "COALESCE(l.genero_catalogo,g.nombre,'Sin clasificar')" if "genero_catalogo" in columns else "COALESCE(g.nombre,'Sin clasificar')"
    rows = db.execute(f"""SELECT l.id_libro,l.titulo,l.autor,{genre},
    CASE WHEN c.fila>=0 THEN c.fila END,CASE WHEN c.fila>=0 THEN c.columna END,
    CASE WHEN c.fila>=0 THEN l.posicion END
    FROM Libros l LEFT JOIN Cubiculos c ON l.id_cubiculo_fk=c.id_cubiculo
    LEFT JOIN Generos g ON c.id_genero_fk=g.id_genero ORDER BY l.id_libro""").fetchall()
    assert len(rows) == db.execute("SELECT COUNT(*) FROM Libros").fetchone()[0]
    assert rows
schema = (root / "schema.sql").read_text()
lines = [schema]
for row in rows:
    lines.append("INSERT OR IGNORE INTO libros(id_libro,titulo,autor,genero,fila,columna,posicion) SELECT " + ",".join(map(literal,row)) + " WHERE NOT EXISTS (SELECT 1 FROM importaciones WHERE nombre='sqlite-inicial-v1');")
lines.append("INSERT OR IGNORE INTO importaciones VALUES ('sqlite-inicial-v1');")
sql = "\n".join(lines)
out = root / "catalog-import.sql"
out.write_text(sql,encoding="utf-8")
with sqlite3.connect(":memory:") as test:
    test.executescript(sql)
    assert test.execute("SELECT * FROM libros ORDER BY id_libro").fetchall() == rows
    test.execute("DELETE FROM libros WHERE id_libro=?",(rows[0][0],))
    test.executescript(sql)
    assert test.execute("SELECT COUNT(*) FROM libros").fetchone()[0] == len(rows)-1
print(f"Exportación verificada: {len(rows)} libros")
