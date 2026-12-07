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
    strong=[b for b in candidates if author and author in norm(b[2]).split() and (norm(b[1])==title or norm(b[1]).startswith(title+" "))]
    report.append({"entry":e,"match":strong[0] if len(strong)==1 else None,"candidates":candidates})
counts={}
for row in report:
    if row["match"]:counts[row["match"][0]]=counts.get(row["match"][0],0)+1
def lit(s):return "'"+s.replace("'","''")+"'"
sql=["CREATE TABLE IF NOT EXISTS importaciones (nombre TEXT PRIMARY KEY);"]
for row in report:
    b=row["match"]
    if b and counts[b[0]]==1:
        url=lit(row["entry"]["url"])
        sql.append(f"INSERT INTO libro_metadata(id_libro,estado,anotacion_url) SELECT id_libro,'leido',{url} FROM libros WHERE id_libro={b[0]} AND NOT EXISTS (SELECT 1 FROM importaciones WHERE nombre='blog-inicial-v1') ON CONFLICT(id_libro) DO UPDATE SET anotacion_url=COALESCE(libro_metadata.anotacion_url,excluded.anotacion_url),estado=CASE WHEN libro_metadata.estado='sin_registrar' THEN 'leido' ELSE libro_metadata.estado END;")
    else:row["match"]=None
sql.append("INSERT OR IGNORE INTO importaciones VALUES ('blog-inicial-v1');")
(root/"blog-import.sql").write_text("\n".join(sql),encoding="utf-8")
(root/"blog-review.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
for row in report:
    print(("MATCH "+str(row["match"]) if row["match"] else "REVIEW "+str(row["candidates"]))+" | "+row["entry"]["title"])
print("Coincidencias:",sum(bool(r["match"]) for r in report),"de",len(report))
