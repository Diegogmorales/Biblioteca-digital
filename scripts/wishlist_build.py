"""Render the public wishlist without requiring JavaScript or a database."""
import html
import json
from pathlib import Path
from urllib.parse import urlencode


def build(root: Path, dist: Path):
    data = json.loads((root / "static/wishlist/libros.json").read_text())
    books = data["books"]
    assert len({b["id"] for b in books}) == len(books)
    assert all(b["category"] in data["categories"] for b in books)
    esc = html.escape
    sections = []
    options = []
    for index, category in enumerate(data["categories"]):
        selected = [b for b in books if b["category"] == category]
        options.append(f'<option value="{esc(category)}">{esc(category)} ({len(selected)})</option>')
        cards = []
        for b in selected:
            url = "https://www.buscalibre.com.ar/libros/search?" + urlencode({
                "q": b["search_query"], "afiliado": "d121bda5246c64620456"})
            preference = (f'<p class="preference">{esc(b["edition_preference"])}</p>'
                          if b.get("edition_preference") else "")
            cards.append(f'''<article class="book" id="{esc(b['id'])}" data-title="{esc(b['title'])}" data-author="{esc(b['author'])}" data-category="{esc(category)}">
<div class="book-top"><span class="book-mark" aria-hidden="true">{index + 1:02}</span><a class="permalink" href="#{esc(b['id'])}" aria-label="Enlace a {esc(b['title'])}">{esc(b['id'])} ↗</a></div>
<h3>{esc(b['title'])}</h3><p class="author">{esc(b['author'])}</p>{preference}
<div class="book-actions"><a class="buy" href="{esc(url)}" target="_blank" rel="sponsored noopener">Buscar en BuscaLibre <span aria-hidden="true">↗</span></a><button class="share-book" type="button" data-share="{esc(b['id'])}" hidden>Compartir libro</button></div>
</article>''')
        label = "libro" if len(selected) == 1 else "libros"
        sections.append(f'<section class="category" data-category="{esc(category)}" aria-labelledby="tema-{index}"><div class="category-heading"><h2 id="tema-{index}">{esc(category)}</h2><span class="category-count">{len(selected)} {label}</span></div><div class="books">' + "\n".join(cards) + '</div></section>')
    template = (root / "templates/wishlist/index.html").read_text()
    page = template.replace("<!-- WISHLIST_OPTIONS -->", "\n".join(options)).replace("<!-- WISHLIST_CATALOG -->", "\n".join(sections)).replace("{{TOTAL}}", str(len(books)))
    target = dist / "wishlist/index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(page)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    build(root, root / "dist")
