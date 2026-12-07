import json, re, sqlite3, unicodedata
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def norm(s):
    s=unicodedata.normalize("NFKD",s or "").encode("ascii","ignore").decode().lower()
    return " ".join(re.findall(r"[a-z0-9]+",s))
with sqlite3.connect((root/"biblioteca.db").as_uri()+"?mode=ro",uri=True) as db:
    books=db.execute("SELECT id_libro,titulo,autor FROM Libros").fetchall()
entries=json.loads((root/"data/blog_entries.json").read_text())
report=[]
for e in entries:
    title=norm(e["title"]); author=norm(e["author"])
    candidates=[b for b in books if norm(b[1])==title or norm(b[1]).startswith(title+" ") or title.startswith(norm(b[1])+" ") and len(norm(b[1]))>=12]
    strong=[b for b in candidates if author and (" "+author+" ") in (" "+norm(b[2])+" ") and (norm(b[1])==title or norm(b[1]).startswith(title+" "))]
    report.append({"entry":e,"match":strong[0] if len(strong)==1 else None,"candidates":candidates})
counts={}
for row in report:
    if row["match"]:counts[row["match"][0]]=counts.get(row["match"][0],0)+1
def lit(s):return "'"+s.replace("'","''")+"'"
sql=["CREATE TABLE IF NOT EXISTS importaciones (nombre TEXT PRIMARY KEY);"]
for row in report:
    b=row["match"]; e=row["entry"]; url=lit(e["url"])
    marker=lit("blog-v2:"+e["url"])
    guard=f"NOT EXISTS (SELECT 1 FROM importaciones WHERE nombre={marker})"
    if b and counts[b[0]]==1:
        condition=f"id_libro={b[0]} AND titulo={lit(b[1])} AND COALESCE(autor,'')={lit(b[2] or '')}"
    elif e.get("new_book") and not row["candidates"]:
        new=e["new_book"]; title=lit(new["titulo"]); author=lit(new["autor"]); genre=lit(new["genero"])
        # Do not add another copy if an exact title is already in the live catalog.
        sql.append(f"INSERT INTO libros(titulo,autor,genero) SELECT {title},{author},{genre} WHERE {guard} AND NOT EXISTS (SELECT 1 FROM libros WHERE lower(trim(titulo))=lower(trim({title})));")
        condition=f"lower(trim(titulo))=lower(trim({title})) AND lower(trim(COALESCE(autor,'')))=lower(trim({author})) AND (SELECT COUNT(*) FROM libros WHERE lower(trim(titulo))=lower(trim({title})))=1"
        row["addition"]=new
    else:
        row["match"]=None
        continue
    sql.append(f"INSERT INTO libro_metadata(id_libro,estado,anotacion_url) SELECT id_libro,'leido',{url} FROM libros WHERE {condition} AND {guard} ON CONFLICT(id_libro) DO UPDATE SET anotacion_url=COALESCE(libro_metadata.anotacion_url,excluded.anotacion_url),estado=CASE WHEN libro_metadata.estado='sin_registrar' THEN 'leido' ELSE libro_metadata.estado END;")
    sql.append(f"INSERT OR IGNORE INTO importaciones SELECT {marker} WHERE EXISTS (SELECT 1 FROM libros JOIN libro_metadata USING(id_libro) WHERE {condition.replace('id_libro=', 'libros.id_libro=',1) if b else condition} AND anotacion_url={url});")
(root/"blog-import.sql").write_text("\n".join(sql),encoding="utf-8")
(root/"blog-review.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
for row in report:
    print(("MATCH "+str(row["match"]) if row["match"] else "ADD "+str(row["addition"]) if row.get("addition") else "REVIEW "+str(row["candidates"]))+" | "+row["entry"]["title"])
print("Coincidencias:",sum(bool(r["match"]) for r in report),"de",len(report))
print("Altas:",sum(bool(r.get("addition")) for r in report))
# Verify the complete initial migration and idempotency on a disposable DB.
with sqlite3.connect(":memory:") as test:
    test.executescript((root/"catalog-import.sql").read_text())
    test.executescript("\n".join(sql))
    expected=sum(bool(r["match"] or r.get("addition")) for r in report)
    assert expected==len(entries)==51, "Unresolved blog associations"
    assert test.execute("SELECT COUNT(*) FROM libro_metadata WHERE anotacion_url IS NOT NULL AND estado='leido'").fetchone()[0]==51
    assert test.execute("SELECT COUNT(*) FROM libros").fetchone()[0]==len(books)+5
    before=test.execute("SELECT * FROM libro_metadata ORDER BY id_libro").fetchall()
    test.executescript("\n".join(sql))
    assert test.execute("SELECT * FROM libro_metadata ORDER BY id_libro").fetchall()==before
    assert test.execute("SELECT COUNT(*) FROM libros").fetchone()[0]==len(books)+5
    print("Validado: 51 anotaciones, 5 altas, sin duplicados al repetir.")
