(function (root) {
  'use strict';
  const AFFILIATE = 'd121bda5246c64620456';
  // These are work-level reading bridges, never assertions of stock or edition identity.
  const works = [
    {id:'meditaciones',title:'Meditaciones metafísicas',author:'René Descartes',records:['SPI-044','SPI-046'],atss:['Des1654','Des1670'],query:'Descartes Meditaciones metafísicas',topic:'Filosofía',note:'Una obra, dos entradas del inventario. Podés explorar ambas fichas.',source:'https://www.alianzaeditorial.es/libro/filosofia/meditaciones-metafisicas-rene-descartes-9788420653396/'},
    {id:'principe',title:'El príncipe',author:'Nicolás Maquiavelo',records:['SPI-087'],atss:['MachPri'],query:'Maquiavelo El príncipe',topic:'Política',note:'Buscamos la obra identificada como Princeps, en ediciones o traducciones actuales.',source:'https://www.cervantesvirtual.com/obra/el-principe--1/'},
    {id:'manual',title:'Manual',author:'Epicteto',records:['SPI-089'],atss:['EpiEnc'],query:'Epicteto Manual',topic:'Estoicismo',note:'También se publica como Manual de vida o Enquiridión; algunas ediciones lo reúnen con otras obras.',source:'https://alianzaeditorial.es/libro/clasicos-de-grecia-y-roma/el-arte-de-vivir-en-tiempos-dificiles--epicteto-9788411480970/'},
    {id:'novelas',title:'Novelas ejemplares',author:'Miguel de Cervantes',records:['SPI-097'],atss:['CervNov'],query:'Cervantes Novelas ejemplares',topic:'Literatura',note:'La grafía actual del título facilita la búsqueda de ediciones de la colección.',source:'https://www.cervantesvirtual.com/obra/novelas-ejemplares--1/'},
    {id:'cartas',title:'Cartas a Lucilio',author:'Séneca',records:['SPI-105','SPI-128'],atss:['SenBri','SenEp'],query:'Séneca Cartas a Lucilio',topic:'Estoicismo',note:'El inventario incluye cartas en neerlandés y en latín. Las ediciones actuales pueden ser completas o selecciones.',source:'https://www.catedra.com/libro/letras-universales/cartas-a-lucilio-seneca-9788437638669/'},
    {id:'utopia',title:'Utopía',author:'Tomás Moro',records:['SPI-060'],atss:['MorUto'],query:'Tomás Moro Utopía',topic:'Política',note:'Usamos el nombre habitual del autor en español para buscar la obra Utopia.',source:'https://www.alianzaeditorial.es/libro/ciencias-sociales/utopia-tomas-moro-9788420608600/'},
    {id:'guia',title:'Guía de perplejos',author:'Maimónides',records:['SPI-019'],atss:['MN'],query:'Maimónides Guía de perplejos',topic:'Filosofía',note:'El título histórico Moreh nevukim corresponde a la obra conocida en español como Guía de perplejos.',source:'https://www.trotta.es/libros/guia-de-perplejos/9788498795936/'},
    {id:'decive',title:'De Cive',author:'Thomas Hobbes',records:['SPI-129'],atss:['HobEPh'],query:'Thomas Hobbes De Cive',topic:'Política',note:'También se conoce como Del ciudadano o Elementos filosóficos sobre el ciudadano.',source:'https://www.alianzaeditorial.es/libro/filosofia/de-cive-thomas-hobbes-9788491043416/'},
    {id:'criticon',title:'El Criticón',author:'Baltasar Gracián',records:['SPI-115'],atss:['GracCrit3'],query:'Baltasar Gracián El Criticón',topic:'Literatura',note:'La identificación de ATSS indica la tercera parte. La búsqueda actual puede ofrecer las tres partes reunidas.',source:'https://www.catedra.com/libro/letras-hispanicas/el-criticon-baltasar-gracian-9788437602578/'},
    {id:'tragedias',title:'Tragedias',author:'Séneca',records:['SPI-137'],atss:['SenTrag'],query:'Séneca Tragedias',topic:'Teatro',note:'La composición de las recopilaciones puede variar. Revisá qué tragedias contiene cada edición.',source:'https://www.catedra.com/libro/letras-universales/tragedias-completas-lucio-anneo-seneca-9788437630038/'}
  ];
  const collections={spinoza:works,montaigne:[
    {id:'naturaleza',title:'De la naturaleza de las cosas',author:'Lucrecio',records:['MON-056'],query:'Lucrecio De la naturaleza de las cosas',topic:'Filosofía',source:'https://www.catedra.com/libro/letras-universales/de-la-naturaleza-de-las-cosas-lucrecio-9788437604138/',availability_source:'https://www.buscalibre.com.ar/libros/autor/lucrecio'},
    {id:'filosofos',title:'Vidas y opiniones de los filósofos ilustres',author:'Diógenes Laercio',records:['MON-027'],query:'Diógenes Laercio Vidas opiniones filósofos ilustres',topic:'Filosofía',source:'https://www.alianzaeditorial.es/libro/clasicos-de-grecia-y-roma/vidas-y-opiniones-de-los-filosofos-ilustres-diogenes-laercio-9788420676975/',availability_source:'https://www.buscalibre.com.ar/libros/autor/diogenes-laercio'},
    {id:'tragedias',title:'Tragedias',author:'Sófocles',records:['MON-087'],query:'Sófocles Tragedias',topic:'Teatro',source:'https://www.buscalibre.com.ar/libro-tragedias/9789875710627/p/1103412',availability_source:'https://www.buscalibre.com.ar/libro-tragedias/9789875710627/p/1103412'},
    {id:'eneida',title:'Eneida',author:'Virgilio',records:['MON-103'],query:'Virgilio Eneida',topic:'Poesía',note:'La Eneida forma parte del volumen histórico que también reúne Bucólicas y Geórgicas.',source:'https://www.buscalibre.com.ar/libro-la-eneida/9789871187287/p/1403783',availability_source:'https://www.buscalibre.com.ar/libro-la-eneida/9789871187287/p/1403783'},
    {id:'vidas',title:'Vidas paralelas',author:'Plutarco',records:['MON-106'],query:'Plutarco Vidas paralelas',topic:'Historia',source:'https://www.buscalibre.com/int-es/libro-vidas-paralelas/9788413372587/p/52881197',availability_source:'https://www.buscalibre.com.ar/libro-las-vidas-paralelas-de-plutarco-volume-3/9781021245328/p/63933399'}
  ],kant:[
  {
    "id": "naturaleza",
    "title": "De la naturaleza de las cosas",
    "author": "Lucrecio",
    "records": [
      "KAN-I-016"
    ],
    "query": "Lucrecio De la naturaleza de las cosas",
    "topic": "Filosofía",
    "source": "https://www.catedra.com/libro/letras-universales/de-la-naturaleza-de-las-cosas-lucrecio-9788437604138/",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/lucrecio"
  },
  {
    "id": "religion",
    "title": "Diálogos sobre la religión natural",
    "author": "David Hume",
    "records": [
      "KAN-X-057"
    ],
    "query": "David Hume Diálogos sobre la religión natural",
    "topic": "Filosofía",
    "source": "https://www.tecnos.es/libro/los-esenciales-de-la-filosofia/dialogos-sobre-la-religion-natural-david-hume-9788430941032/",
    "availability_source": "https://www.buscalibre.com.ar/libros/filosofia-religion/filosofia?fy%5B0%5D=2004"
  },
  {
    "id": "nathan",
    "title": "Natán el sabio",
    "author": "Gotthold Ephraim Lessing",
    "records": [
      "KAN-I-014"
    ],
    "query": "Lessing Natán el sabio",
    "topic": "Teatro",
    "source": "https://www.akal.com/libro/nathan-el-sabio_34201/",
    "availability_source": "https://www.buscalibre.com.ar/mex-summer-books-siglo-xxi_t.html?page=3"
  },
  {
    "id": "gusto",
    "title": "Ensayo sobre el gusto",
    "author": "Montesquieu",
    "records": [
      "KAN-X-086"
    ],
    "query": "Montesquieu Ensayo sobre el gusto",
    "topic": "Estética",
    "source": "https://www.siruela.com/catalogo.php?autor=montesquieu&completa=S&id_libro=4908&titulo=ensayo-sobre-el-gusto",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/charles-de-secondat-baron-de-montesquieu"
  },
  {
    "id": "fabulas",
    "title": "Fábulas",
    "author": "Esopo",
    "records": [
      "KAN-I-001"
    ],
    "query": "Esopo Fábulas",
    "topic": "Literatura",
    "source": "https://www.buscalibre.com.ar/libro-fabulas-completas/9788412078335/p/56141298",
    "availability_source": "https://www.buscalibre.com.ar/libro-fabulas-completas/9788412078335/p/56141298"
  }
],"adam-smith":[
  {
    "id": "comercio",
    "title": "Ensayo sobre la naturaleza del comercio en general",
    "author": "Richard Cantillon",
    "records": [
      "SMI-0323"
    ],
    "query": "Cantillon Ensayo sobre la naturaleza del comercio en general",
    "topic": "Economía",
    "source": "https://www.buscalibre.com.ar/libros/editorial/union-editorial?page=1",
    "availability_source": "https://www.buscalibre.com.ar/libros/editorial/union-editorial?page=1"
  },
  {
    "id": "naturaleza-humana",
    "title": "Tratado de la naturaleza humana",
    "author": "David Hume",
    "records": [
      "SMI-0860",
      "SMI-0859"
    ],
    "query": "David Hume Tratado de la naturaleza humana",
    "topic": "Filosofía",
    "source": "https://stage.buscalibre.com.ar/libro-tratado-de-la-naturaleza-humana/9788430942596/p/1515111",
    "availability_source": "https://stage.buscalibre.com.ar/libro-tratado-de-la-naturaleza-humana/9788430942596/p/1515111"
  },
  {
    "id": "leyes",
    "title": "Del espíritu de las leyes",
    "author": "Montesquieu",
    "records": [
      "SMI-1200"
    ],
    "query": "Montesquieu Del espíritu de las leyes",
    "topic": "Política",
    "source": "https://editoriallosada.com/libro/del-espiritu-de-las-leyes/",
    "availability_source": "https://www.buscalibre.com.ar/libro-del-espiritu-de-las-leyes-2-tomos/9789506142162/p/65168923"
  },
  {
    "id": "sociedad-civil",
    "title": "Ensayo sobre la historia de la sociedad civil",
    "author": "Adam Ferguson",
    "records": [
      "SMI-0624"
    ],
    "query": "Adam Ferguson Ensayo sobre la historia de la sociedad civil",
    "topic": "Historia",
    "source": "https://www.akal.com/libro/ensayo-sobre-la-historia-de-la-sociedad-civil_34537/",
    "availability_source": "https://www.buscalibre.com.ar/libro-ensayo-sobre-la-historia-de-la-sociedad-civil/9788446026938/p/3397079"
  },
  {
    "id": "delitos",
    "title": "De los delitos y de las penas",
    "author": "Cesare Beccaria",
    "records": [
      "SMI-0156"
    ],
    "query": "Cesare Beccaria De los delitos y de las penas",
    "topic": "Derecho",
    "source": "https://www.buscalibre.com.ar/libro-de-los-delitos-y-de-las-penas/9791388115028/p/65792563",
    "availability_source": "https://www.buscalibre.com.ar/libro-de-los-delitos-y-de-las-penas/9791388115028/p/65792563"
  }
],borges:[
  {
    "id": "naturaleza",
    "title": "De la naturaleza de las cosas",
    "author": "Lucrecio",
    "records": [
      "BOR-040-03"
    ],
    "query": "Lucrecio De la naturaleza de las cosas",
    "topic": "Filosofía",
    "source": "https://www.catedra.com/libro/letras-universales/de-la-naturaleza-de-las-cosas-lucrecio-9788437604138/",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/lucrecio"
  },
  {
    "id": "karamazov",
    "title": "Los hermanos Karamazov",
    "author": "Fiódor Dostoievski",
    "records": [
      "BOR-024-03"
    ],
    "query": "Dostoievski Los hermanos Karamazov",
    "topic": "Literatura",
    "source": "https://www.buscalibre.com.ar/libro-los-hermanos-karamazov/9788437606385/p/1774579",
    "availability_source": "https://www.buscalibre.com.ar/libro-los-hermanos-karamazov/9788437606385/p/1774579"
  },
  {
    "id": "hamlet",
    "title": "Hamlet",
    "author": "William Shakespeare",
    "records": [
      "BOR-026-04"
    ],
    "query": "William Shakespeare Hamlet",
    "topic": "Teatro",
    "source": "https://www.buscalibre.com.ar/libro-hamlet/9789872140250/p/1256135",
    "availability_source": "https://www.buscalibre.com.ar/libro-hamlet/9789872140250/p/1256135"
  },
  {
    "id": "moby-dick",
    "title": "Moby Dick",
    "author": "Herman Melville",
    "records": [
      "BOR-029-03"
    ],
    "query": "Herman Melville Moby Dick",
    "topic": "Literatura",
    "source": "https://www.buscalibre.com.ar/libro-moby-dick/9789507545320/p/47345841",
    "availability_source": "https://www.buscalibre.com.ar/libro-moby-dick/9789507545320/p/47345841"
  },
  {
    "id": "voluntad",
    "title": "El mundo como voluntad y representación",
    "author": "Arthur Schopenhauer",
    "records": [
      "BOR-042-03",
      "BOR-042-04",
      "BOR-042-05",
      "BOR-043-01"
    ],
    "query": "Arthur Schopenhauer El mundo como voluntad y representación",
    "topic": "Filosofía",
    "source": "https://www.buscalibre.com.ar/libros/autor/schopenhauer",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/schopenhauer"
  }
],nietzsche:[
  {
    "id": "naturaleza",
    "title": "De la naturaleza de las cosas",
    "author": "Lucrecio",
    "records": [
      "NIE-333725972"
    ],
    "query": "Lucrecio De la naturaleza de las cosas",
    "topic": "Filosofía",
    "source": "https://suche.klassik-stiftung.de/#/details?id=/resources/id/object/haab/333725972",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/lucrecio"
  },
  {
    "id": "poetica",
    "title": "Poética",
    "author": "Aristóteles",
    "records": [
      "NIE-211288209"
    ],
    "query": "Aristóteles Poética",
    "topic": "Poética",
    "source": "https://suche.klassik-stiftung.de/#/details?id=/resources/id/object/haab/211288209",
    "availability_source": "https://www.buscalibre.com.ar/libro-poetica/9789505630080/p/1238833"
  },
  {
    "id": "voluntad",
    "title": "El mundo como voluntad y representación",
    "author": "Arthur Schopenhauer",
    "records": [
      "NIE-30261799X",
      "NIE-302619151"
    ],
    "query": "Arthur Schopenhauer El mundo como voluntad y representación",
    "topic": "Filosofía",
    "source": "https://ausstellungen.deutsche-digitale-bibliothek.de/nietzsche-liest",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/schopenhauer"
  },
  {
    "id": "ensayos-emerson",
    "title": "Ensayos",
    "author": "Ralph Waldo Emerson",
    "records": [
      "NIE-236387502"
    ],
    "query": "Ralph Waldo Emerson Ensayos",
    "topic": "Ensayo",
    "source": "https://ausstellungen.deutsche-digitale-bibliothek.de/nietzsche-liest",
    "availability_source": "https://www.buscalibre.com.ar/libro-ensayos/9788437632841/p/43180169"
  },
  {
    "id": "ensayos-montaigne",
    "title": "Ensayos",
    "author": "Michel de Montaigne",
    "records": [
      "NIE-338071512"
    ],
    "query": "Michel de Montaigne Ensayos",
    "topic": "Filosofía",
    "source": "https://suche.klassik-stiftung.de/#/details?id=/resources/id/object/haab/338071512",
    "availability_source": "https://www.buscalibre.com.ar/libro-ensayos-edicion-integra-3-tomos/9789506141721/p/65168916"
  }
],hayek:[
  {
    "id": "planilandia",
    "title": "Planilandia",
    "author": "Edwin A. Abbott",
    "records": [
      "HAY-DF78375902"
    ],
    "query": "Edwin Abbott Planilandia",
    "topic": "Literatura",
    "source": "/pensadores/hayek/fuente/0003/#fila-256",
    "availability_source": "https://www.buscalibre.com.ar/libro-flatland-a-romance-of-many-dimensions/9781420954227/p/56496887",
    "availability_checked_at": "2026-12-11"
  },
  {
    "id": "accion-humana",
    "title": "La acción humana",
    "author": "Ludwig von Mises",
    "records": [
      "HAY-DA6678907"
    ],
    "query": "Ludwig von Mises La acción humana",
    "topic": "Economía",
    "source": "/pensadores/hayek/fuente/0064/#fila-6393",
    "availability_source": "https://stage.buscalibre.com.ar/libro-la-accion-humana-tratado-de-economia/9798885470650/p/64328815",
    "availability_checked_at": "2026-12-11"
  },
  {
    "id": "riqueza",
    "title": "La riqueza de las naciones",
    "author": "Adam Smith",
    "records": [
      "HAY-DF78513508",
      "HAY-DF78513600",
      "HAY-DF77251609",
      "HAY-DF77251701",
      "HAY-DF77251804"
    ],
    "query": "Adam Smith La riqueza de las naciones",
    "topic": "Economía",
    "source": "/pensadores/hayek/fuente/0058/#fila-5743",
    "availability_source": "https://www.buscalibre.com.ar/libro-la-riqueza-de-las-naciones/9788420650968/p/4142149",
    "availability_checked_at": "2026-12-11"
  },
  {
    "id": "origen",
    "title": "El origen de las especies",
    "author": "Charles Darwin",
    "records": [
      "HAY-DF80015404"
    ],
    "query": "Charles Darwin El origen de las especies",
    "topic": "Biología",
    "source": "/pensadores/hayek/fuente/0016/#fila-1535",
    "availability_source": "https://www.buscalibre.com.ar/libro-el-origen-de-las-especies/9788494821301/p/50219210",
    "availability_checked_at": "2026-12-11"
  },
  {
    "id": "etica",
    "title": "Ética",
    "author": "Baruch Spinoza",
    "records": [
      "HAY-DF77824609"
    ],
    "query": "Spinoza Ética",
    "topic": "Filosofía",
    "source": "/pensadores/hayek/fuente/0059/#fila-5851",
    "availability_source": "https://www.buscalibre.com.ar/libro-etica/9789871187386/p/1255197",
    "availability_checked_at": "2026-12-11"
  }
],mises:[
  {
    "id": "riqueza",
    "title": "La riqueza de las naciones",
    "author": "Adam Smith",
    "records": [
      "MIS-991001750089707081"
    ],
    "query": "Adam Smith La riqueza de las naciones",
    "topic": "Economía",
    "source": "/pensadores/mises/fuente/0021/#registro-alma991001750089707081",
    "availability_source": "https://www.buscalibre.com.ar/libro-la-riqueza-de-las-naciones/9788420650968/p/4142149",
    "availability_checked_at": "2026-12-11"
  },
  {
    "id": "principios",
    "title": "Principios de economía política",
    "author": "Carl Menger",
    "records": [
      "MIS-991001800239707081",
      "MIS-991001800279707081",
      "MIS-991001800289707081"
    ],
    "query": "Carl Menger Principios de economía política",
    "topic": "Economía",
    "source": "/pensadores/mises/fuente/0003/#registro-alma991001800239707081",
    "availability_source": "https://www.buscalibre.com.ar/libros/editorial/union-editorial?condition=new&page=2",
    "availability_checked_at": "2026-12-11"
  },
  {
    "id": "teoria-general",
    "title": "Teoría general de la ocupación, el interés y el dinero",
    "author": "John Maynard Keynes",
    "records": [
      "MIS-991001751999707081"
    ],
    "query": "John Maynard Keynes Teoría general de la ocupación, el interés y el dinero",
    "topic": "Economía",
    "source": "/pensadores/mises/fuente/0015/#registro-alma991001751999707081",
    "availability_source": "https://www.buscalibre.com.ar/libro-teoria-general-de-la-ocupacion-el-interes-y-el-dinero/9789681668419/p/1036910",
    "availability_checked_at": "2026-12-11"
  },
  {
    "id": "risa",
    "title": "La risa",
    "author": "Henri Bergson",
    "records": [
      "MIS-991002297579707081"
    ],
    "query": "Henri Bergson La risa",
    "topic": "Filosofía",
    "source": "/pensadores/mises/fuente/0004/#registro-alma991002297579707081",
    "availability_source": "https://www.buscalibre.com.ar/libro-la-risa/9788491043386/p/47335220",
    "availability_checked_at": "2026-12-11"
  },
  {
    "id": "bovary",
    "title": "Madame Bovary",
    "author": "Gustave Flaubert",
    "records": [
      "MIS-991002299179707081"
    ],
    "query": "Gustave Flaubert Madame Bovary",
    "topic": "Literatura",
    "source": "/pensadores/mises/fuente/0017/#registro-alma991002299179707081",
    "availability_source": "https://www.buscalibre.com.ar/libro-madame-bovary-spanish-edition/9788491055242/p/53700989",
    "availability_checked_at": "2026-12-11"
  }
],darwin:[
  {
    "id": "principios-geologia",
    "title": "Principles of Geology",
    "author": "Charles Lyell",
    "records": ["DAR-BHL-50199"],
    "query": "Charles Lyell Principles of Geology",
    "topic": "Geología",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/charles-lyell"
  },
  {
    "id": "principio-poblacion",
    "title": "Ensayo sobre el principio de la población",
    "author": "Thomas Robert Malthus",
    "records": ["DAR-BHL-49216"],
    "query": "Malthus Ensayo sobre el principio de población",
    "topic": "Demografía",
    "availability_source": "https://www.buscalibre.com.ar/libros/editorial/astria-ediciones"
  },
  {
    "id": "archipielago-malayo",
    "title": "The Malay Archipelago",
    "author": "Alfred Russel Wallace",
    "records": ["DAR-BHL-49461"],
    "query": "Wallace Malay Archipelago",
    "topic": "Biogeografía",
    "availability_source": "https://www.buscalibre.com.ar/libros/editorial/periplus-editions"
  },
  {
    "id": "filosofia-zoologica",
    "title": "Filosofía zoológica",
    "author": "Jean-Baptiste Lamarck",
    "records": ["DAR-BHL-50194"],
    "query": "Lamarck Filosofía zoológica",
    "topic": "Evolución",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/jean-baptiste"
  },
  {
    "id": "naturalista-amazonas",
    "title": "The Naturalist on the River Amazons",
    "author": "Henry Walter Bates",
    "records": ["DAR-BHL-21335"],
    "query": "Bates The Naturalist on the River Amazons",
    "topic": "Historia natural",
    "availability_source": "https://www.buscalibre.com.ar/libros/matematicas-ciencias/biologia/vida/ecologia-biosfera"
  }
],newton:[
  {
    "id": "elementos",
    "title": "Elementos",
    "author": "Euclides",
    "records": ["NEW-H581", "NEW-H580", "NEW-H583", "NEW-H584"],
    "query": "Euclides Elementos",
    "topic": "Matemáticas",
    "availability_source": "https://www.buscalibre.com.ar/libro-elementos-libros-i-iv/48902949/p/48902949"
  },
  {
    "id": "meditaciones",
    "title": "Meditaciones metafísicas",
    "author": "René Descartes",
    "records": ["NEW-H508"],
    "query": "Descartes Meditaciones metafísicas",
    "topic": "Filosofía",
    "availability_source": "https://www.buscalibre.com.ar/libro-meditaciones-metafisicas/9788420653396/p/6154339"
  },
  {
    "id": "naturaleza",
    "title": "De la naturaleza de las cosas",
    "author": "Lucrecio",
    "records": ["NEW-H990"],
    "query": "Lucrecio De la naturaleza de las cosas",
    "topic": "Poesía filosófica",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/lucrecio"
  },
  {
    "id": "entendimiento",
    "title": "Ensayo sobre el entendimiento humano",
    "author": "John Locke",
    "records": ["NEW-H967", "NEW-H968"],
    "query": "John Locke Ensayo sobre el entendimiento humano",
    "topic": "Filosofía",
    "availability_source": "https://www.buscalibre.com.ar/libro-ensayo-sobre-el-entendimiento-humano/9789681660420/p/2510020"
  },
  {
    "id": "republica",
    "title": "La República",
    "author": "Platón",
    "records": ["NEW-H1324"],
    "query": "Platón La República",
    "topic": "Filosofía",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/platon"
  }
],russell:[
  {
    "id": "etica",
    "title": "Ética",
    "author": "Baruch Spinoza",
    "records": [
      "RUS-991021757139707371-R1143"
    ],
    "query": "Baruch Spinoza Ética",
    "topic": "Filosofía",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/spinoza-baruch",
    "availability_checked_at": "2026-12-15"
  },
  {
    "id": "naturaleza-humana",
    "title": "Tratado de la naturaleza humana",
    "author": "David Hume",
    "records": [
      "RUS-991021755379707371-R1222"
    ],
    "query": "David Hume Tratado de la naturaleza humana",
    "topic": "Filosofía",
    "availability_source": "https://www.buscalibre.com.ar/libro-tratado-de-la-naturaleza-humana/9788430942596/p/1515111",
    "availability_checked_at": "2026-12-15"
  },
  {
    "id": "utilitarismo",
    "title": "El utilitarismo",
    "author": "John Stuart Mill",
    "records": [
      "RUS-991021754969707371-R1181"
    ],
    "query": "John Stuart Mill El utilitarismo",
    "topic": "Ética",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/mill-john-stuart",
    "availability_checked_at": "2026-12-15"
  },
  {
    "id": "pragmatismo",
    "title": "Pragmatismo",
    "author": "William James",
    "records": [
      "RUS-991021794249707371-R1647"
    ],
    "query": "William James Pragmatismo",
    "topic": "Filosofía",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/william-james",
    "availability_checked_at": "2026-12-15"
  },
  {
    "id": "origen-especies",
    "title": "El origen de las especies",
    "author": "Charles Darwin",
    "records": [
      "RUS-991021763999707371-R1747"
    ],
    "query": "Charles Darwin El origen de las especies",
    "topic": "Ciencia",
    "availability_source": "https://www.buscalibre.com.ar/libro-el-origen-de-las-especies/9788494821301/p/50219210",
    "availability_checked_at": "2026-12-15"
  }
],hawking:[
  {
    "id": "astrofisica",
    "title": "Astrofísica para gente con prisas",
    "author": "Neil deGrasse Tyson",
    "records": [
      "HAW-co8863409"
    ],
    "query": "Neil deGrasse Tyson Astrofísica para gente con prisas",
    "topic": "Cosmología",
    "availability_source": "https://www.buscalibre.com.ar/libros/autor/neil-degrasse-tyson",
    "availability_checked_at": "2026-12-15"
  },
  {
    "id": "vida",
    "title": "Vida 3.0",
    "author": "Max Tegmark",
    "records": [
      "HAW-co8863370"
    ],
    "query": "Max Tegmark Vida 3.0",
    "topic": "Inteligencia artificial",
    "availability_source": "https://www.buscalibre.com.ar/libro-vida-3-0/9788430619627/p/50180325",
    "availability_checked_at": "2026-12-15"
  },
  {
    "id": "quark",
    "title": "El quark y el jaguar",
    "author": "Murray Gell-Mann",
    "records": [
      "HAW-co8863511"
    ],
    "query": "Murray Gell-Mann El quark y el jaguar",
    "topic": "Complejidad",
    "availability_source": "https://www.buscalibre.com.ar/libro-el-quark-y-el-jaguar/9788472238442/p/1026445",
    "availability_checked_at": "2026-12-15"
  },
  {
    "id": "origenes",
    "title": "Los orígenes de la vida",
    "author": "Freeman Dyson",
    "records": [
      "HAW-co8863543"
    ],
    "query": "Freeman Dyson Los orígenes de la vida",
    "topic": "Biología",
    "availability_source": "https://www.buscalibre.com.ar/libros/matematicas-ciencias/biologia/vida/genetica?condition=new",
    "availability_checked_at": "2026-12-15"
  },
  {
    "id": "universo",
    "title": "Endless Universe",
    "author": "Paul J. Steinhardt y Neil Turok",
    "records": [
      "HAW-co8863398",
      "HAW-co8863681"
    ],
    "query": "Paul J. Steinhardt y Neil Turok Endless Universe",
    "topic": "Cosmología",
    "availability_source": "https://www.buscalibre.com.ar/libro-endless-universe/9780753824429/p/3617463",
    "availability_checked_at": "2026-12-15"
  }
],keats:[
  {
    "id": "paraiso",
    "title": "El paraíso perdido",
    "author": "John Milton",
    "records": [
      "KEA-E-001"
    ],
    "query": "Milton El paraíso perdido",
    "topic": "Poesía",
    "source": "https://cds.library.nd.edu/projects/project-keats-paradise-lost"
  },
  {
    "id": "metamorfosis",
    "title": "Metamorfosis",
    "author": "Ovidio",
    "records": [
      "KEA-C-027"
    ],
    "query": "Ovidio Metamorfosis",
    "topic": "Clásicos",
    "source": "https://www.gutenberg.org/files/36356/36356-h/36356-h.htm#page556"
  },
  {
    "id": "infierno",
    "title": "Infierno",
    "author": "Dante Alighieri",
    "records": [
      "KEA-C-008"
    ],
    "query": "Dante Alighieri Divina comedia Infierno",
    "topic": "Poesía",
    "source": "https://www.gutenberg.org/files/36356/36356-h/36356-h.htm#page556"
  },
  {
    "id": "melancolia",
    "title": "Anatomía de la melancolía",
    "author": "Robert Burton",
    "records": [
      "KEA-C-010"
    ],
    "query": "Robert Burton Anatomía de la melancolía",
    "topic": "Ensayo",
    "source": "https://www.gutenberg.org/files/36356/36356-h/36356-h.htm#page556"
  },
  {
    "id": "celestina",
    "title": "La Celestina",
    "author": "Fernando de Rojas",
    "records": [
      "KEA-H-001"
    ],
    "query": "Fernando de Rojas La Celestina",
    "topic": "Literatura",
    "source": "https://id.lib.harvard.edu/aleph/003682276/catalog"
  }
],"popper":[
  {
    "id": "ac07674686",
    "title": "Historia de Roma desde su fundación",
    "author": "Tito Livio",
    "records": [
      "POP-AC07674686"
    ],
    "query": "Tito Livio Historia de Roma desde su fundación",
    "topic": "Historia",
    "source": "https://permalink.obvsg.at/UKL/AC07674686"
  },
  {
    "id": "ac01734687",
    "title": "Tratado de la naturaleza humana",
    "author": "David Hume",
    "records": [
      "POP-AC01734687"
    ],
    "query": "David Hume Tratado de la naturaleza humana",
    "topic": "Filosofía",
    "source": "https://permalink.obvsg.at/UKL/AC01734687"
  },
  {
    "id": "ac02182109",
    "title": "Sobre la libertad",
    "author": "John Stuart Mill",
    "records": [
      "POP-AC02182109"
    ],
    "query": "John Stuart Mill Sobre la libertad",
    "topic": "Filosofía política",
    "source": "https://permalink.obvsg.at/UKL/AC02182109"
  },
  {
    "id": "ac01768710",
    "title": "La estructura de las revoluciones científicas",
    "author": "Thomas S. Kuhn",
    "records": [
      "POP-AC01768710"
    ],
    "query": "Thomas S. Kuhn La estructura de las revoluciones científicas",
    "topic": "Filosofía de la ciencia",
    "source": "https://permalink.obvsg.at/UKL/AC01768710"
  },
  {
    "id": "ac02088509",
    "title": "Bajo la red",
    "author": "Iris Murdoch",
    "records": [
      "POP-AC02088509"
    ],
    "query": "Iris Murdoch Bajo la red",
    "topic": "Literatura",
    "source": "https://permalink.obvsg.at/UKL/AC02088509"
  }
]};
  function searchUrl(query) {
    const url = new URL('https://www.buscalibre.com.ar/libros/search');
    url.searchParams.set('q', query);
    url.searchParams.set('afiliado', AFFILIATE);
    return url.href;
  }
  function workForRecord(recordId) { return works.find(w=>w.records.includes(recordId)) || null; }
  function node(tag,cls,text) {const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
  function externalLink(label,query) {const a=node('a','reading-search',label);a.href=searchUrl(query);a.target='_blank';a.rel='sponsored noopener';return a;}
  function recordLink(id,label,collection='spinoza') {const a=node('a','reading-record',label);a.href='/pensadores/'+collection+'/libros/'+encodeURIComponent(id)+'/';return a;}
  function renderSelection() {
    const grid=document.querySelector('[data-reading-selection]');if(!grid)return;
    const collection=grid.dataset.readingSelection||'spinoza';
    for(const [i,w] of (collections[collection]||[]).entries()){
      const card=node('article','reading-card');card.style.setProperty('--reading-cover',['#3d4e42','#665031','#334b55','#6b3c30','#5c3541'][i%5]);
      const cover=node('div','reading-cover');cover.append(node('span','reading-topic',w.topic),node('h3','',w.title),node('p','reading-author',w.author));
      card.append(cover);
      const links=node('div','reading-links');links.append(recordLink(w.records[0],'Ver ficha histórica',collection));
      card.append(links,externalLink('Buscar en BuscaLibre',w.query));grid.append(card);
    }
  }
  const api={works,collections,searchUrl,workForRecord,renderSelection};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.PensadoresLecturas=api;
  if(typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',renderSelection,{once:true});else renderSelection();
  }
})(typeof window!=='undefined'?window:globalThis);
