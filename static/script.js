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

    const todosLosLomos = [];
    const todosLosCubiculosDivs = {};
    const layout = [Object.keys(datosCubiculos)];
    const colores = ['#FFADAD', '#FFD6A5', '#FDFFB6', '#CAFFBF', '#9BF6FF', '#A0C4FF', '#BDB2FF', '#FFC6FF'];
    const getRandomColor = () => colores[Math.floor(Math.random() * colores.length)];
    const truncarTitulo = (titulo, max = 22) => titulo.length > max ? titulo.substring(0, max - 3) + "..." : titulo;

    // INICIALIZACIÓN DE LA VISTA
    btnOpenAdd.style.display = 'none'; // Ocultar botón por defecto

    const generos = new Set(Object.values(datosCubiculos).map(data => data.genero));
    filtroGenero.innerHTML = '<option value="todos">Todos los Géneros</option>';
    [...generos].sort().forEach(g => {
        const opcion = document.createElement('option');
        opcion.value = g;
        opcion.textContent = g;
        filtroGenero.appendChild(opcion);
    });

    grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(290px, 1fr))';
    grid.innerHTML = '';
    layout.forEach((fila, r) => {
        fila.forEach((celda, c) => {
            const clave = celda;
            const cubiculoDiv = document.createElement('div');
            cubiculoDiv.className = 'cubiculo';
            todosLosCubiculosDivs[clave] = cubiculoDiv;
            if (celda !== undefined) {
                const datosCubiculo = datosCubiculos[clave];
                if (datosCubiculo && datosCubiculo.libros) {
                    cubiculoDiv.dataset.genero = datosCubiculo.genero;
                    cubiculoDiv.style.position = 'relative';
                    cubiculoDiv.style.paddingTop = '28px';
                    const etiqueta = document.createElement('strong');
                    etiqueta.textContent = datosCubiculo.genero;
                    etiqueta.style.cssText = 'position:absolute;top:5px;left:8px;font-size:13px';
                    cubiculoDiv.appendChild(etiqueta);
                    datosCubiculo.libros.forEach(libro => {
                        const lomoDiv = document.createElement('div');
                        lomoDiv.className = 'libro-lomo';
                        lomoDiv.tabIndex = 0;
                        lomoDiv.setAttribute('role','button');
                        lomoDiv.setAttribute('aria-label', libro.titulo + ' — ' + (libro.autor || ''));
                        lomoDiv.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lomoDiv.click(); } });
                        lomoDiv.style.backgroundColor = colores[libro.id_libro % colores.length];
                        const texto = document.createElement('span');
                        texto.className = 'texto-lomo';
                        texto.textContent = truncarTitulo(libro.titulo);
                        lomoDiv.appendChild(texto);
                        lomoDiv.dataset.idLibro = libro.id_libro;
                        lomoDiv.dataset.titulo = libro.titulo;
                        lomoDiv.dataset.autor = libro.autor || 'Desconocido';
                        cubiculoDiv.appendChild(lomoDiv);
                        todosLosLomos.push(lomoDiv);
                    });
                } else { cubiculoDiv.classList.add('vacio'); }
            } else { cubiculoDiv.classList.add('vacio'); }
            grid.appendChild(cubiculoDiv);
        });
    });

    const modoVista = document.getElementById('modoVista');
    const cantidad = document.getElementById('cantidadLibros');
    cantidad.textContent = todosLosLomos.length + ' libros';
    modoVista.addEventListener('change', () => {
        grid.classList.toggle('modo-catalogo', modoVista.value === 'catalogo');
        for (const lomo of todosLosLomos) {
            lomo.querySelector('.texto-lomo').textContent = modoVista.value === 'catalogo'
                ? lomo.dataset.titulo + ' — ' + lomo.dataset.autor : truncarTitulo(lomo.dataset.titulo);
        }
        gestionarBusqueda();
    });

    // LÓGICA DE LOGIN ADMIN
    adminLoginBtn.addEventListener('click', () => {
        const pass = prompt("Introduce la contraseña de administrador:");
        if (pass) {
            claveSecreta = pass;
            esAdmin = true;
            btnOpenAdd.style.display = 'inline-block';
            alert("Modo administrador activado.");
        }
    });

    // LÓGICA DE BÚSQUEDA Y FILTRO
    const gestionarBusqueda = () => {
        const termino = campoBusqueda.value.toLowerCase().trim();
        grid.classList.toggle('busqueda-activa', !!termino);
        todosLosLomos.forEach(lomo => {
            const cubiculoPadre = lomo.parentElement;
            let resalta = false;
            if (!cubiculoPadre.classList.contains('atenuado') && termino) {
                const titulo = lomo.dataset.titulo.toLowerCase();
                const autor = lomo.dataset.autor.toLowerCase();
                if (titulo.includes(termino) || autor.includes(termino)) resalta = true;
            }
            lomo.classList.toggle('resaltado', resalta);
            lomo.hidden = modoVista.value === 'catalogo' && (!!termino && !resalta || cubiculoPadre.classList.contains('atenuado'));
        });
        for (const div of Object.values(todosLosCubiculosDivs)) {
            div.hidden = modoVista.value === 'catalogo' && ![...div.querySelectorAll('.libro-lomo')].some(l => !l.hidden);
        }
        cantidad.textContent = todosLosLomos.filter(l => !l.parentElement.classList.contains('atenuado') && (!termino || l.classList.contains('resaltado'))).length + ' de ' + todosLosLomos.length + ' libros';
    };
    const gestionarFiltro = () => {
        const generoSel = filtroGenero.value;
        Object.values(todosLosCubiculosDivs).forEach(div => {
            div.classList.toggle('atenuado', generoSel !== 'todos' && div.dataset.genero !== generoSel);
        });
        gestionarBusqueda();
    };
    btnBuscar.addEventListener('click', gestionarBusqueda);
    campoBusqueda.addEventListener('keypress', e => { if (e.key === 'Enter') gestionarBusqueda(); });
    btnLimpiar.addEventListener('click', () => { campoBusqueda.value = ''; gestionarBusqueda(); });
    filtroGenero.addEventListener('change', gestionarFiltro);
    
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
}
