import os
import shutil
import sqlite3
import tempfile
import unittest
from pathlib import Path
import app as module

class CatalogTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.original = module.DB_PATH
        module.DB_PATH = str(Path(self.temp.name) / "test.db")
        shutil.copy2(self.original, module.DB_PATH)
        self.client = module.app.test_client()
        self.headers = {"X-API-KEY": module.SECRET_KEY}
    def tearDown(self):
        module.DB_PATH = self.original
        self.temp.cleanup()
    def test_migration_preserves_books(self):
        with sqlite3.connect(module.DB_PATH) as conn:
            before = conn.execute("SELECT id_libro,titulo,autor,id_cubiculo_fk,posicion FROM Libros ORDER BY id_libro").fetchall()
        self.assertGreater(len(before),0)
        response = self.client.get("/api/catalogo")
        self.assertEqual(response.status_code,200)
        books = response.json["libros"]
        self.assertEqual(len(books),len(before))
        self.assertEqual({b["id_libro"] for b in books},{b[0] for b in before})
        self.assertEqual(self.client.get("/api/catalogo").json,response.json)
        with sqlite3.connect(module.DB_PATH) as conn:
            self.assertEqual(before,conn.execute("SELECT id_libro,titulo,autor,id_cubiculo_fk,posicion FROM Libros ORDER BY id_libro").fetchall())
            self.assertEqual(conn.execute("PRAGMA integrity_check").fetchone()[0],"ok")
        print("Libros originales conservados:",len(before))
    def test_add_delete_and_auth(self):
        data = {"titulo":"Libro de prueba","autor":"Autor","genero":"Categoría de prueba"}
        self.assertEqual(self.client.post("/api/catalogo",json=data).status_code,401)
        self.assertEqual(self.client.post("/api/catalogo",json={"titulo":" "},headers=self.headers).status_code,400)
        response = self.client.post("/api/catalogo",json=data,headers=self.headers)
        self.assertEqual(response.status_code,201)
        book_id = response.json["id_libro"]
        book = next(b for b in self.client.get("/api/catalogo").json["libros"] if b["id_libro"]==book_id)
        self.assertIsNone(book["ubicacion_historica"])
        self.assertEqual(book["genero"],data["genero"])
        self.assertEqual(self.client.delete(f"/api/libros/{book_id}").status_code,401)
        self.assertEqual(self.client.delete(f"/api/libros/{book_id}",headers=self.headers).status_code,200)
        self.assertNotIn(book_id,[b["id_libro"] for b in self.client.get("/api/catalogo").json["libros"]])
    def test_templates(self):
        for route, markers in [("/",["modoVista","generoInput","bibliotecaGrid"]),("/3d",["genre-filter","next-page","scene-container"])]:
            res=self.client.get(route)
            self.assertEqual(res.status_code,200)
            for marker in markers:
                self.assertIn(marker,res.get_data(as_text=True))

if __name__ == "__main__":
    unittest.main()
