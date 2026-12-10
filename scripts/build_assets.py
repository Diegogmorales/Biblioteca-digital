from pathlib import Path
import shutil
root = Path(__file__).resolve().parents[1]
dist = root / "dist"
if dist.exists(): shutil.rmtree(dist)
dist.mkdir()
for name in ("index.html","biblioteca_3d.html","salas.html","estadisticas.html"):
    shutil.copy2(root / "templates" / name, dist / name)
shutil.copytree(root / "static", dist / "static")
shutil.copytree(root / "templates" / "pensadores", dist / "pensadores")
print("Interfaces preparadas")
