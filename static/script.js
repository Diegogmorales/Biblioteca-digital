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
        lista.sort((a,b) => (a.autor || '').localeCompare(b.autor || '', 'es') || a.titulo.localeCompare(b.titulo, 'es'));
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
    const estados={sin_registrar:'Sin registrar',pendiente:'Pendiente',leyendo:'Leyendo',leido:'Leído'};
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
    let visible=[];
    estadoFiltro.addEventListener('change',render);notesFilter.addEventListener('change',render);
    document.getElementById('randomBook').onclick=()=>{if(visible.length){const b=visible[Math.floor(Math.random()*visible.length)];grid.querySelector('[data-id-libro="'+b.id_libro+'"]')?.click();}};
    function render(){
        const term = normalizar(campoBusqueda.value.trim());
        const filtered=libros.filter(b=>(filtroGenero.value==='todos'||b.genero===filtroGenero.value)&&normalizar(b.titulo+' '+(b.autor||'')+' '+(b.etiquetas||[]).join(' ')).includes(term)&&(!estadoFiltro.value||(b.estado||'sin_registrar')===estadoFiltro.value)&&(!notesFilter.checked||b.anotacion_url));
        visible=filtered;
        const compare=(a,b)=>orden.value==='reciente'?b.id_libro-a.id_libro:(orden.value==='titulo'?a.titulo.localeCompare(b.titulo,'es'):(a.autor||'').localeCompare(b.autor||'','es'))||a.titulo.localeCompare(b.titulo,'es');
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
        if(esAdmin){esAdmin=false;claveSecreta=null;btnOpenAdd.style.display='none';adminLoginBtn.textContent='Admin';modalDetails.style.display='none';return;}
        const pass=prompt("Contraseña de administrador:");
        if(!pass)return;
        try{const res=await fetch('/api/admin',{method:'POST',headers:{'X-API-KEY':pass}});const data=await res.json();if(!res.ok)throw Error(data.error);claveSecreta=pass;esAdmin=true;btnOpenAdd.style.display='inline-block';adminLoginBtn.textContent='Cerrar sesión';}
        catch(err){alert(err.message);}
    });

    // LÓGICA DE BÚSQUEDA Y FILTRO
    campoBusqueda.addEventListener('input',render);
    btnBuscar.addEventListener('click',render);
    btnLimpiar.addEventListener('click',()=>{campoBusqueda.value='';filtroGenero.value='todos';estadoFiltro.value='';notesFilter.checked=false;render();});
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
    const requested = new URLSearchParams(location.search).get('libro');
    if(requested && /^\d+$/.test(requested)) {
        const target = grid.querySelector('[data-id-libro="'+requested+'"]');
        if(target) { target.scrollIntoView({block:'center'}); target.click(); }
    }

}
