document.addEventListener('DOMContentLoaded', iniciarApp);

// --- VARIABLES GLOBALES PARA ESTADO DE ADMINISTRADOR ---
let esAdmin = false;
let claveSecreta = null;

// --- FUNCIÓN PRINCIPAL ---
async function iniciarApp() {
    console.log("Iniciando aplicación...");
    try {
        const urlApi = '/api/catalogo?timestamp=' + new Date().getTime();
        const response = await fetch(urlApi);
        if (!response.ok) throw new Error(`Error de red: ${response.status}`);
        
        const {libros} = await response.json();
        const datosCubiculos = agruparLibros(libros);
        console.log("Datos recibidos del backend.");
        
        construirVista(datosCubiculos);

    } catch (error) {
        console.error("Fallo al obtener datos de la biblioteca:", error);
        document.getElementById('bibliotecaGrid').innerHTML = '<p style="color: red;">Error al cargar la biblioteca.</p>';
    }
}

function agruparLibros(libros) {
    const grupos = new Map();
    for (const libro of libros) {
        const genero = libro.genero || 'Sin clasificar';
        if (!grupos.has(genero)) grupos.set(genero, []);
        grupos.get(genero).push(libro);
    }
    const resultado = {};
    let i = 0;
    for (const [genero, lista] of [...grupos].sort(([a], [b]) => a.localeCompare(b, 'es'))) {
        lista.sort(globalThis.LibraryAuthors.compareBooks);
        for (let j = 0; j < lista.length; j += 12) {
            resultado[String(i++)] = {genero, libros: lista.slice(j,j+12)};
        }
    }
    return resultado;
}

// --- CONSTRUCCIÓN DE LA VISTA Y LÓGICA DE EVENTOS ---
function construirVista(datosCubiculos) {
    // Referencias a elementos del DOM
    const grid = document.getElementById('bibliotecaGrid');
    const tooltip = document.getElementById('globalTooltip');
    const tooltipTitulo = tooltip.querySelector('.tooltip-titulo');
    const tooltipAutor = tooltip.querySelector('.tooltip-autor');
    const campoBusqueda = document.getElementById('campoBusqueda');
    const btnBuscar = document.getElementById('botonBuscar');
    const btnLimpiar = document.getElementById('botonLimpiarBusqueda');
    const filtroGenero = document.getElementById('filtroGenero');
    const btnOpenAdd = document.getElementById('abrirModalBtn');
    const adminLoginBtn = document.getElementById('adminLoginBtn');
    const modalAdd = document.getElementById('addBookModal');
    const btnCloseAdd = document.getElementById('cerrarModalBtn');
    const generoInput = document.getElementById('generoInput');
    const formAdd = document.getElementById('addBookForm');
    const modalDetails = document.getElementById('detailsModal');
    const btnCloseDetails = document.getElementById('cerrarDetailsModalBtn');
    const modalTitulo = document.getElementById('modalTituloLibro');
    const modalAutor = document.getElementById('modalAutorLibro');
    const btnBuscaLibre = document.getElementById('btnBuscaLibre');
    const btnBorrar = document.getElementById('btnBorrarLibro');

    const libros = Object.values(datosCubiculos).flatMap(g => g.libros);
    const generos = new Set(libros.map(b => b.genero || 'Sin clasificar'));
    const modoVista = document.getElementById('modoVista');
    const orden = document.getElementById('ordenLibros');
    const cantidad = document.getElementById('cantidadLibros');
    const normalizar = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const colores = ['#35594f','#77483c','#4b586c','#77633e','#62536b','#426c70'];
    filtroGenero.replaceChildren(new Option('Todas las categorías','todos'));
    for(const g of [...generos].sort((a,b)=>a.localeCompare(b,'es'))) filtroGenero.add(new Option(g,g));
    const estadoFiltro=document.getElementById('estadoFiltro'), notesFilter=document.getElementById('notesFilter');
    const estados={sin_registrar:'Sin registrar',pendiente:'No leído',leyendo:'Leyendo',leido:'Leído'};
    const byId=new Map(libros.map(b=>[String(b.id_libro),b]));
    const stats=document.getElementById('libraryStats');
    for(const [value,label] of [[libros.length,'Libros'],[generos.size,'Categorías'],[libros.filter(b=>b.estado==='leido').length,'Lecturas registradas'],[libros.filter(b=>b.anotacion_url).length,'Con anotaciones']]){
        const item=document.createElement('div'), n=document.createElement('strong'), l=document.createElement('span');n.textContent=value;l.textContent=label;item.append(n,l);stats.append(item);
    }
    const categoryList=document.getElementById('generosDisponibles');
    for(const g of generos)categoryList.append(new Option(g,g));
    document.getElementById('exportCatalog').onclick=()=>{
        const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"';
        const rows=[['id','titulo','autor','categoria','estado','anotaciones','portada','etiquetas'],...libros.map(b=>[b.id_libro,b.titulo,b.autor,b.genero,b.estado,b.anotacion_url,b.portada_url,(b.etiquetas||[]).join('; ')])];
        const blob=new Blob(['\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
        const url=URL.createObjectURL(blob), a=document.createElement('a');a.href=url;a.download='mi-biblioteca.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    };

    // CSV parser supports Excel comma/semicolon separators, quoted fields and embedded newlines.
    const bulkDialog=document.getElementById('bulkDialog'),bulkFile=document.getElementById('bulkFile'),bulkStatus=document.getElementById('bulkStatus'),bulkPreview=document.getElementById('bulkPreview'),bulkApply=document.getElementById('bulkApply'),bulkCheck=document.getElementById('bulkCheck'),bulkOpen=document.getElementById('importCatalog');
    let bulkPending=null,bulkBusy=false;
    function resetBulk(){bulkPending=null;bulkApply.disabled=true;bulkPreview.replaceChildren();bulkStatus.textContent='';}
    function parseCsv(input){
        const text=input.replace(/^\uFEFF/,'');let first=text.split(/\r?\n/,1)[0],sep=',',quoted=false,commas=0,semis=0;
        for(let i=0;i<first.length;i++){if(first[i]==='"'){if(quoted&&first[i+1]==='"'){i++;continue;}quoted=!quoted;}else if(!quoted){if(first[i]===',')commas++;if(first[i]===';')semis++;}}
        if(semis>commas)sep=';';
        let rows=[],row=[],field='',inside=false,closed=false;
        function endField(){row.push(field);field='';closed=false;}
        function endRow(){endField();if(row.some(x=>x.trim()!==''))rows.push(row);row=[];}
        for(let i=0;i<text.length;i++){
            const c=text[i];
            if(inside){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{inside=false;closed=true;}}else field+=c;continue;}
            if(c===sep){endField();continue;}
            if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;endRow();continue;}
            if(closed)throw Error('CSV inválido: caracteres después de una comilla de cierre.');
            if(c==='"'){if(field)throw Error('CSV inválido: comillas dentro de un campo sin escapar.');inside=true;}else field+=c;
        }
        if(inside)throw Error('CSV inválido: comillas sin cerrar.');
        if(field||row.length||closed)endRow();
        if(rows.length<2)throw Error('El CSV no contiene libros.');
        const header=rows.shift().map(x=>x.trim().toLowerCase());
        if(new Set(header).size!==header.length)throw Error('Hay encabezados repetidos.');
        const idIndex=header.indexOf('id')>=0?header.indexOf('id'):header.indexOf('id_libro');
        const columns=[['titulo','titulo'],['autor','autor'],['categoria','genero'],['genero','genero']].filter(([col])=>header.includes(col));
        if(idIndex<0||!columns.length)throw Error('El CSV debe incluir ID y al menos una columna: titulo, autor o categoria.');
        if(header.includes('categoria')&&header.includes('genero'))throw Error('Usá una sola columna de categoría.');
        const seen=new Set();
        return rows.map((row,i)=>{
            if(row.length!==header.length)throw Error('Fila '+(i+2)+': cantidad de columnas incorrecta.');
            const rawId=row[idIndex].trim(),id=Number(rawId);
            if(!/^\d+$/.test(rawId)||!Number.isSafeInteger(id)||id<1||seen.has(id))throw Error('Fila '+(i+2)+': ID inválido o repetido.');
            seen.add(id);const item={id};
            for(const [col,k] of columns){let value=row[header.indexOf(col)];const original=byId.get(String(id));const old=String(original?.[k]??'');const escaped=old.replace(/^[\s]*[=+@-]/,m=>"'"+m);if(value===escaped)value=old;item[k]=value;}
            return item;
        });
    }
    function setBulkBusy(value){bulkBusy=value;bulkFile.disabled=value;bulkCheck.disabled=value;bulkApply.disabled=value||!bulkPending;document.getElementById('bulkClose').disabled=value;}
    async function bulkRequest(payload){
        const res=await fetch('/api/catalogo/importar',{method:'POST',headers:{'Content-Type':'application/json','X-API-KEY':claveSecreta},body:JSON.stringify(payload)});
        const data=await res.json();if(!res.ok)throw Error([data.error,...(data.errores||[])].join('\n'));return data;
    }
    bulkOpen.onclick=()=>{if(!esAdmin)return;resetBulk();bulkFile.value='';bulkDialog.showModal();};
    bulkFile.onchange=resetBulk;
    bulkDialog.addEventListener('cancel',e=>{if(bulkBusy)e.preventDefault();});
    document.getElementById('bulkClose').onclick=()=>{if(!bulkBusy)bulkDialog.close();};
    bulkCheck.onclick=async()=>{
        if(!esAdmin||bulkBusy)return;resetBulk();setBulkBusy(true);bulkStatus.textContent='Validando archivo…';
        try{
            const file=bulkFile.files[0];if(!file)throw Error('Seleccioná un archivo CSV.');if(file.size>5*1024*1024)throw Error('El archivo supera 5 MB.');
            const filas=parseCsv(await file.text());const data=await bulkRequest({modo:'preview',filas});
            bulkStatus.textContent=data.total+' filas revisadas · '+data.cambios.length+' libros cambiarían · 0 altas · 0 bajas.';
            if(!data.cambios.length)return;
            const table=document.createElement('table'),head=table.createTHead().insertRow();for(const label of ['ID','Campo','Actual','Propuesto']){const th=document.createElement('th');th.textContent=label;head.append(th);}
            const body=table.createTBody(),labels={titulo:'Título',autor:'Autor',genero:'Categoría'};
            for(const change of data.cambios)for(const [key,value] of Object.entries(change.despues)){const tr=body.insertRow();for(const val of [change.id,labels[key]])tr.insertCell().textContent=val;const before=document.createElement('del'),after=document.createElement('ins');before.textContent=change.antes[key]??'(vacío)';after.textContent=value||'(vacío)';tr.insertCell().append(before);tr.insertCell().append(after);}
            bulkPreview.append(table);bulkPending={filas,confirmacion:data.confirmacion,cantidad:data.cambios.length};
        }catch(e){bulkStatus.textContent=e.message;}finally{setBulkBusy(false);}
    };
    bulkApply.onclick=async()=>{
        if(!esAdmin||bulkBusy||!bulkPending)return;
        const pending=bulkPending;if(!confirm('¿Actualizar '+pending.cantidad+' libros? No se crearán ni eliminarán registros.'))return;
        setBulkBusy(true);
        try{const data=await bulkRequest({modo:'apply',filas:pending.filas,confirmacion:pending.confirmacion});alert(data.actualizados+' libros actualizados.');location.reload();}
        catch(e){resetBulk();bulkStatus.textContent=e.message;setBulkBusy(false);}
    };

    const authorApi=globalThis.LibraryAuthors, authorIndex=new Map();
    for(const book of libros)for(const author of authorApi.authors(book.autor)){if(!authorIndex.has(author))authorIndex.set(author,[]);authorIndex.get(author).push(book);}
    let selectedAuthor='';
    const directory=document.getElementById('authorDirectory'), toggleAuthors=document.getElementById('toggleAuthors'), authorSearch=document.getElementById('authorSearch'), authorList=document.getElementById('authorList');
    function showAuthors(){
        const term=normalizar(authorSearch.value.trim());const names=[...authorIndex.keys()].filter(a=>normalizar(a).includes(term)).sort(authorApi.compareNames);
        authorList.replaceChildren();document.getElementById('authorCount').textContent=names.length+' autores de '+authorIndex.size;
        let letter='';
        for(const name of names){const initial=authorApi.key(name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').charAt(0).toUpperCase();if(initial!==letter){letter=initial;const heading=document.createElement('h3');heading.textContent=letter;authorList.append(heading);}const btn=document.createElement('button');btn.type='button';btn.textContent=name+' · '+authorIndex.get(name).length;btn.onclick=()=>{selectedAuthor=name;campoBusqueda.value='';filtroGenero.value='todos';estadoFiltro.value='';notesFilter.checked=false;directory.hidden=true;toggleAuthors.setAttribute('aria-expanded','false');render();};authorList.append(btn);}
    }
    toggleAuthors.onclick=()=>{directory.hidden=!directory.hidden;toggleAuthors.setAttribute('aria-expanded',String(!directory.hidden));if(!directory.hidden)showAuthors();};
    authorSearch.oninput=showAuthors;
    document.getElementById('clearAuthor').onclick=()=>{selectedAuthor='';render();directory.hidden=false;toggleAuthors.setAttribute('aria-expanded','true');showAuthors();};
    let visible=[];
    estadoFiltro.addEventListener('change',render);notesFilter.addEventListener('change',render);
    document.getElementById('randomBook').onclick=()=>{if(visible.length){const b=visible[Math.floor(Math.random()*visible.length)];grid.querySelector('[data-id-libro="'+b.id_libro+'"]')?.click();}};
    function render(){
        const term = normalizar(campoBusqueda.value.trim());
        document.getElementById('authorActive').hidden=!selectedAuthor;document.getElementById('authorActiveName').textContent=selectedAuthor;const filtered=libros.filter(b=>(!selectedAuthor||authorApi.authors(b.autor).includes(selectedAuthor))&&(filtroGenero.value==='todos'||b.genero===filtroGenero.value)&&normalizar(b.titulo+' '+(b.autor||'')+' '+(b.etiquetas||[]).join(' ')).includes(term)&&(!estadoFiltro.value||(b.estado||'sin_registrar')===estadoFiltro.value)&&(!notesFilter.checked||b.anotacion_url));
        visible=filtered;
        const compare=(a,b)=>orden.value==='reciente'?b.id_libro-a.id_libro:(orden.value==='titulo'?a.titulo.localeCompare(b.titulo,'es'):authorApi.compareBooks(a,b))||a.titulo.localeCompare(b.titulo,'es');
        const groups=new Map();
        for(const book of filtered){const g=book.genero||'Sin clasificar';if(!groups.has(g))groups.set(g,[]);groups.get(g).push(book);}
        grid.replaceChildren();
        grid.className='biblioteca-grid '+(modoVista.value==='estanterias'?'modo-estantes':modoVista.value==='portadas'?'modo-portadas':'modo-catalogo');
        cantidad.textContent=filtered.length+' de '+libros.length+' libros';
        for(const [genre,items] of [...groups].sort(([a],[b])=>a.localeCompare(b,'es'))){
            const section=document.createElement('section');section.className='category-section';
            const heading=document.createElement('h2');heading.textContent=genre+' · '+items.length;section.append(heading);
            const shelf=document.createElement('div');shelf.className='category-books';section.append(shelf);
            for(const b of items.sort(compare)){
                const card=document.createElement('button');card.type='button';card.className='libro-lomo';
                card.style.setProperty('--book-color',colores[b.id_libro%colores.length]);
                card.dataset.idLibro=b.id_libro;card.dataset.titulo=b.titulo;card.dataset.autor=b.autor||'Autor no registrado';card.dataset.genero=genre;
                card.setAttribute('aria-label',b.titulo+' — '+card.dataset.autor);
                const title=document.createElement('span');title.className='texto-lomo';title.textContent=b.titulo;
                const author=document.createElement('span');author.className='book-author';author.textContent=card.dataset.autor;
                if(modoVista.value==='portadas'){
                    const cover=document.createElement('div');cover.className='cover-preview';
                    const fallback=document.createElement('span');fallback.textContent=b.titulo;cover.append(fallback);
                    if(b.portada_url){const img=document.createElement('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onload=()=>fallback.hidden=true;img.onerror=()=>img.remove();img.src=b.portada_url;cover.append(img);}
                    card.append(cover);
                }
                card.append(title,author);if(b.anotacion_url){const note=document.createElement('span');note.className='note-indicator';note.textContent='Con anotaciones';card.append(note);}shelf.append(card);
            }
            grid.append(section);
        }
        if(!filtered.length){const msg=document.createElement('p');msg.className='empty-state';msg.textContent='No encontramos libros con esos criterios.';grid.append(msg);}
    }
    btnOpenAdd.style.display='none';
    modoVista.addEventListener('change',render);orden.addEventListener('change',render);
    render();

    // LÓGICA DE LOGIN ADMIN
    adminLoginBtn.addEventListener('click', async () => {
        if(esAdmin){esAdmin=false;claveSecreta=null;bulkOpen.hidden=true;btnOpenAdd.style.display='none';adminLoginBtn.textContent='Admin';modalDetails.style.display='none';return;}
        const pass=prompt("Contraseña de administrador:");
        if(!pass)return;
        try{const res=await fetch('/api/admin',{method:'POST',headers:{'X-API-KEY':pass}});const data=await res.json();if(!res.ok)throw Error(data.error);claveSecreta=pass;esAdmin=true;bulkOpen.hidden=false;btnOpenAdd.style.display='inline-block';adminLoginBtn.textContent='Cerrar sesión';}
        catch(err){alert(err.message);}
    });

    // LÓGICA DE BÚSQUEDA Y FILTRO
    campoBusqueda.addEventListener('input',render);
    btnBuscar.addEventListener('click',render);
    btnLimpiar.addEventListener('click',()=>{selectedAuthor='';campoBusqueda.value='';filtroGenero.value='todos';estadoFiltro.value='';notesFilter.checked=false;render();});
    filtroGenero.addEventListener('change',render);

    // LÓGICA DE TOOLTIP (SOLO PARA NO-TÁCTILES)
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (!isTouchDevice) {
        let currentLomoHover = null;
        grid.addEventListener('mouseover', e => {
            const lomo = e.target.closest('.libro-lomo');
            if (lomo && !lomo.parentElement.classList.contains('atenuado') && modalDetails.style.display !== 'block') {
                currentLomoHover = lomo;
                tooltipTitulo.textContent = lomo.dataset.titulo;
                tooltipAutor.textContent = lomo.dataset.autor;
                const lomoRect = lomo.getBoundingClientRect();
                tooltip.style.display = 'block';
                const tipRect = tooltip.getBoundingClientRect();
                let top = lomoRect.top - tipRect.height - 5;
                if (top < 5) top = lomoRect.bottom + 5;
                let left = lomoRect.left + (lomoRect.width / 2) - (tipRect.width / 2);
                if (left < 5) left = 5;
                if (left + tipRect.width > window.innerWidth) left = window.innerWidth - tipRect.width - 5;
                tooltip.style.left = `${left}px`;
                tooltip.style.top = `${top}px`;
            }
        });
        grid.addEventListener('mouseout', e => {
            if (e.target.closest('.libro-lomo') === currentLomoHover) {
                tooltip.style.display = 'none';
            }
        });
    }

    // LÓGICA MODAL AÑADIR LIBRO
    btnOpenAdd.onclick = () => {
        const lista = document.getElementById('generosDisponibles');
        lista.replaceChildren();
        for (const genero of generos) {
            const opt = document.createElement('option'); opt.value = genero; lista.appendChild(opt);
        }
        modalAdd.style.display = 'block';
    };
    btnCloseAdd.onclick = () => { modalAdd.style.display = "none"; };
    modalAdd.onclick = (e) => { if (e.target == modalAdd) modalAdd.style.display = "none"; };
    formAdd.addEventListener('submit', async function(e) {
        e.preventDefault();
        const nuevoLibro = { 
            titulo: document.getElementById('tituloInput').value, 
            autor: document.getElementById('autorInput').value, 
            genero: generoInput.value 
        };
        try {
            const response = await fetch('/api/catalogo', {
                method: 'POST',
                headers: {'Content-Type': 'application/json', 'X-API-KEY': claveSecreta },
                body: JSON.stringify(nuevoLibro)
            });
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `Error: ${response.status}`);
            }
            alert("¡Libro añadido con éxito!");
            location.reload();
        } catch (error) {
            alert(`No se pudo añadir el libro: ${error.message}`);
        }
    });

    // LÓGICA MODAL DETALLES Y BORRAR LIBRO
    btnCloseDetails.onclick = () => { modalDetails.style.display = "none"; };
    modalDetails.onclick = (e) => { if (e.target == modalDetails) modalDetails.style.display = "none"; };
    grid.addEventListener('click', e => {
        const lomo = e.target.closest('.libro-lomo');
        if (lomo && !lomo.parentElement.classList.contains('atenuado')) {
            const idLibro = lomo.dataset.idLibro;
            const titulo = lomo.dataset.titulo;
            modalTitulo.textContent = titulo;
            modalAutor.textContent = lomo.dataset.autor;
            document.getElementById('modalGeneroLibro').textContent = lomo.dataset.genero;
            
            const b=byId.get(idLibro);
            document.getElementById('modalEstado').textContent=estados[b.estado||'sin_registrar'];
            document.getElementById('modalEtiquetas').textContent=(b.etiquetas||[]).join(' · ');
            const note=document.getElementById('modalNotas');note.hidden=!b.anotacion_url;if(b.anotacion_url)note.href=b.anotacion_url;else note.removeAttribute('href');
            const cover=document.getElementById('modalPortada');cover.hidden=!b.portada_url;cover.onerror=()=>{cover.hidden=true;};if(b.portada_url)cover.src=b.portada_url;else cover.removeAttribute('src');
            const mf=document.getElementById('metadataForm');mf.hidden=!esAdmin;
            document.getElementById('btnVer3D').href='/3d?libro='+encodeURIComponent(idLibro);
            document.getElementById('editTitulo').value=b.titulo;
            document.getElementById('editAutor').value=b.autor||'';
            document.getElementById('editGenero').value=b.genero;
            document.getElementById('editEstado').value=b.estado||'sin_registrar';
            document.getElementById('editNotas').value=b.anotacion_url||'';
            document.getElementById('editPortada').value=b.portada_url||'';
            const results=document.getElementById('coverResults'), status=document.getElementById('coverSearchStatus'), find=document.getElementById('findCover');
            results.replaceChildren();status.textContent='';find.disabled=false;
            find.onclick=async()=>{
                const query=new URLSearchParams({titulo:document.getElementById('editTitulo').value,autor:document.getElementById('editAutor').value});
                find.disabled=true;results.replaceChildren();status.textContent='Buscando posibles portadas…';
                const current=Symbol();find.searchToken=current;
                try{
                    const res=await fetch('/api/portadas?'+query,{headers:{'X-API-KEY':claveSecreta}});
                    const data=await res.json();if(find.searchToken!==current)return;if(!res.ok)throw Error(data.error);
                    status.textContent=data.resultados.length?'Seleccioná una portada solo si corresponde a tu edición. El año indicado corresponde a la obra.':'No se encontraron portadas. Probá otro título o autor.';
                    for(const candidate of data.resultados){
                        const item=document.createElement('div'), img=document.createElement('img'), title=document.createElement('span'), choose=document.createElement('button');
                        img.src=candidate.portada;img.alt='Posible portada de '+candidate.titulo;img.loading='lazy';img.referrerPolicy='no-referrer';
                        title.textContent=[candidate.titulo,candidate.autor,candidate.anio].filter(Boolean).join(' · ');
                        choose.type='button';choose.textContent='Elegir';choose.onclick=()=>{document.getElementById('editPortada').value=candidate.portada;status.textContent='Portada seleccionada. Guardá la ficha para confirmar.';};
                        img.onerror=()=>{choose.disabled=true;img.hidden=true;};
                        item.append(img,title,choose);if(candidate.fuente){const a=document.createElement('a');a.href=candidate.fuente;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Ver obra';item.append(a);}results.append(item);
                    }
                }catch(err){if(find.searchToken===current)status.textContent=err.message;}finally{if(find.searchToken===current)find.disabled=false;}
            };
            find.searchToken=null;
            document.getElementById('editEtiquetas').value=(b.etiquetas||[]).join(', ');
            mf.onsubmit=async e=>{e.preventDefault();try{const res=await fetch('/api/libros/'+idLibro,{method:'PATCH',headers:{'Content-Type':'application/json','X-API-KEY':claveSecreta},body:JSON.stringify({titulo:document.getElementById('editTitulo').value,autor:document.getElementById('editAutor').value,genero:document.getElementById('editGenero').value,estado:document.getElementById('editEstado').value,anotacion_url:document.getElementById('editNotas').value,portada_url:document.getElementById('editPortada').value,etiquetas:document.getElementById('editEtiquetas').value.split(',').map(t=>t.trim()).filter(Boolean)})});if(!res.ok)throw Error((await res.json()).error);location.href='/?libro='+idLibro;}catch(err){alert(err.message);}};
            btnBorrar.style.display = esAdmin ? 'inline-block' : 'none';

            const termino = encodeURIComponent(titulo);
            btnBuscaLibre.href = `https://www.buscalibre.com.ar/libros/search?q=${termino}&afiliado=d121bda5246c64620456`;
            
            btnBorrar.onclick = async () => {
                if (confirm(`¿Estás seguro de que quieres borrar "${titulo}"?`)) {
                    try {
                        const response = await fetch(`/api/libros/${idLibro}`, { 
                            method: 'DELETE',
                            headers: { 'X-API-KEY': claveSecreta }
                        });
                        if (!response.ok) {
                            const errorData = await response.json();
                            throw new Error(errorData.error || `Error: ${response.status}`);
                        }
                        alert("¡Libro borrado con éxito!");
                        location.reload();
                    } catch (error) {
                        alert(`No se pudo borrar el libro: ${error.message}`);
                    }
                }
            };
            modalDetails.style.display = "block";
        }
    });
    const initialParams=new URLSearchParams(location.search);
    const initialGenre=initialParams.get('genero'),initialAuthor=initialParams.get('autor'),initialState=initialParams.get('estado');
    if(initialGenre&&generos.has(initialGenre))filtroGenero.value=initialGenre;
    if(initialAuthor&&authorIndex.has(initialAuthor))selectedAuthor=initialAuthor;
    if(initialState&&Object.hasOwn(estados,initialState))estadoFiltro.value=initialState;
    if(initialParams.get('notas')==='1')notesFilter.checked=true;
    if(initialGenre||initialAuthor||initialState||initialParams.get('notas'))render();
    const requested = new URLSearchParams(location.search).get('libro');
    if(requested && /^\d+$/.test(requested)) {
        const target = grid.querySelector('[data-id-libro="'+requested+'"]');
        if(target) { target.scrollIntoView({block:'center'}); target.click(); }
    }

}
