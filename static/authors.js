// Shared catalog author rules: preserve display names; sort by surname.
// Explicit exceptions are based on the audited catalog. Unknown future names use last word.
(function(root){
 const collator=new Intl.Collator('es',{sensitivity:'base',numeric:true});
 const exceptions={
 'Adolfo Bioy Casares':'Bioy Casares','Alberto Benegas Lynch (h)':'Benegas Lynch','Alberto Casas González':'Casas González','Alberto Tomás Pérez Izquierdo':'Pérez Izquierdo','Antonio J. Durán Guardeño':'Durán Guardeño','Antxon Alberdi Odriozola':'Alberdi Odriozola','Cristian Rodrigo Iturralde':'Iturralde','David Blanco Laserna':'Blanco Laserna','Eduardo Arroyo Pérez':'Arroyo Pérez','El Gato y la Caja':'El Gato y la Caja','Erasmo de Róterdam':'Erasmo de Róterdam','Esteban Gorostiaga Ayestarán':'Gorostiaga Ayestarán','Irene de Caso':'de Caso','Jaime Mora Cuadrado':'Mora Cuadrado','Jesús Huerta de Soto':'Huerta de Soto','Jesús Navarro Faus':'Navarro Faus','José Luis Díaz Gómez':'Díaz Gómez','José Manuel Sánchez Ron':'Sánchez Ron','José Ortega y Gasset':'Ortega y Gasset','Juan José González Badillo':'González Badillo','Juan Ribas Serna':'Ribas Serna','Juan Luis Álvarez-Gayou Jurgenson':'Álvarez-Gayou Jurgenson','Marco Aurelio':'Marco Aurelio','Marcos Jaén Sánchez':'Jaén Sánchez','Mario Vargas Llosa':'Vargas Llosa','Miguel Ángel Martínez-González':'Martínez-González','New Scientist':'New Scientist','Nicolás Martín Olszevicki':'Martín Olszevicki','San Agustín':'Agustín','Santiago Ramón y Cajal':'Ramón y Cajal','Santo Tomás de Aquino':'Tomás de Aquino','Diógenes Laercio':'Diógenes Laercio','Ludwig von Mises':'Mises','Eugen von Böhm-Bawerk':'Böhm-Bawerk','Alexis de Tocqueville':'Tocqueville','Simone de Beauvoir':'Beauvoir','Miguel de Cervantes':'Cervantes'
 };
 function authors(value){return [...new Set(String(value||'').replace(/\s+et al\.$/i,'').split(/\s+&\s+|,\s+/).map(v=>v.trim()).filter(Boolean))];}
 function key(name){name=String(name||'').trim();return exceptions[name]||name.split(/\s+/).pop()||'';}
 function compareNames(a,b){return collator.compare(key(a),key(b))||collator.compare(a,b);}
 function compareBooks(a,b){return compareNames(authors(a.autor)[0]||'',authors(b.autor)[0]||'')||collator.compare(a.titulo,b.titulo)||a.id_libro-b.id_libro;}
 root.LibraryAuthors={authors,key,compareNames,compareBooks};
})(globalThis);
