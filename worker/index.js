const json = (value, status=200) => Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
const authorized = (request,env) => Boolean(env.APP_SECRET_KEY && request.headers.get("X-API-KEY") === env.APP_SECRET_KEY);
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      // Serve bundled catalogue records as HTML, without client JS.
      // Bundles preserve the generated pages while keeping the deployment
      // within the existing static-file allowance as the catalog grows.
      const darwin = url.pathname.match(/^\/pensadores\/darwin\/libros\/(DAR-(?:DO-[a-f0-9]{16}(?:-[2-9]\d*)?|BHL-\d+))(?:\/|\/index\.html)?$/);
      const russell = url.pathname.match(/^\/pensadores\/russell\/libros\/(RUS-\d+-R(\d{4,}))(?:\/|\/index\.html)?$/);
      const hawking = url.pathname.match(/^\/pensadores\/hawking\/libros\/(HAW-co(\d+))(?:\/|\/index\.html)?$/);
      const popper = url.pathname.match(/^\/pensadores\/popper\/libros\/(POP-AC(\d{8}))(?:\/|\/index\.html)?$/);
      const bundled = darwin || russell || hawking || popper;
      if (bundled && (request.method === "GET" || request.method === "HEAD")) {
        const ident = bundled[1];
        const collection = darwin ? "darwin" : russell ? "russell" : hawking ? "hawking" : "popper";
        const canonical = `/pensadores/${collection}/libros/${ident}/`;
        if (url.pathname !== canonical) {
          url.pathname = canonical;
          return new Response(null,{status:301,headers:{Location:url.href}});
        }
        let bucket;
        if (popper) bucket = (Number(popper[2]) % 128).toString(16).padStart(2,"0");
        else if (darwin) bucket = ident.startsWith("DAR-DO-") ? ident.slice(7,9) : "bhl";
        else if (russell) bucket = String(Math.floor((Number(russell[2])-2)/100)+1).padStart(4,"0");
        else bucket = (Number(hawking[2])%16).toString(16);
        const bundleUrl = new URL(`/static/pensadores/${collection}-fichas/${bucket}.json`,url.origin);
        const bundle = await env.ASSETS.fetch(new Request(bundleUrl));
        if (bundle.ok) {
          const pages = await bundle.json();
          if (Object.hasOwn(pages,ident)) {
            return new Response(request.method === "HEAD" ? null : pages[ident],{
              headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=300"}
            });
          }
        }
        return env.ASSETS.fetch(request);
      }
      // Reverse links from Blogger use the existing catalog association, never an external redirect.
      if (url.pathname === "/desde-blog" && request.method === "GET") {
        const target = new URL(url.searchParams.get("vista")==="3d" ? "/3d" : "/",url.origin);
        let source;
        try { source = new URL(url.searchParams.get("entrada") || ""); } catch {}
        if (source && ["http:","https:"].includes(source.protocol) && source.hostname==="unrincondeluni.blogspot.com" && /^\/\d{4}\/\d{2}\/[^/]+\.html$/.test(source.pathname)) {
          const canonical="https://unrincondeluni.blogspot.com"+source.pathname;
          const {results}=await env.DB.prepare("SELECT id_libro FROM libro_metadata WHERE anotacion_url=? ORDER BY id_libro LIMIT 2").bind(canonical).all();
          if(results.length===1)target.searchParams.set("libro",String(results[0].id_libro));
        }
        return new Response(null,{status:302,headers:{Location:target.href,"Cache-Control":"no-store"}});
      }
      if (url.pathname === "/api/admin" && request.method==="POST") {
        if (!env.APP_SECRET_KEY) return json({error:"Administración aún no configurada"},503);
        return authorized(request,env)?json({ok:true}):json({error:"Contraseña incorrecta"},401);
      }
      if (url.pathname === "/api/portadas" && request.method==="GET") {
        if (!authorized(request,env)) return json({error:"No autorizado"},401);
        const titulo=(url.searchParams.get("titulo")||"").trim().slice(0,250), autor=(url.searchParams.get("autor")||"").trim().slice(0,150);
        if(!titulo)return json({error:"Falta el título"},400);
        const query=new URL("https://openlibrary.org/search.json");
        query.searchParams.set("title",titulo);if(autor)query.searchParams.set("author",autor);
        query.searchParams.set("limit","12");query.searchParams.set("fields","key,title,author_name,first_publish_year,cover_i,edition_key");
        try{
          const response=await fetch(query,{signal:AbortSignal.timeout(10000),headers:{"Accept":"application/json"}});
          if(!response.ok)return json({error:"Open Library no está disponible ahora"},502);
          const data=await response.json();
          return json({resultados:(data.docs||[]).filter(d=>Number.isSafeInteger(d.cover_i)&&d.cover_i>0).map(d=>({titulo:d.title,autor:(d.author_name||[]).join(", "),anio:d.first_publish_year??null,portada:"https://covers.openlibrary.org/b/id/"+d.cover_i+"-M.jpg?default=false",fuente:typeof d.key==="string"&&/^\/works\/OL\d+W$/.test(d.key)?"https://openlibrary.org"+d.key:null}))});
        }catch{return json({error:"No se pudo consultar Open Library"},502);}
      }
      // Bulk corrections intentionally touch only bibliographic fields.
      if (url.pathname === "/api/catalogo/importar" && request.method === "POST") {
        if (!authorized(request,env)) return json({error:"No autorizado"},401);
        let data;try{data=await request.json();}catch{return json({error:"JSON inválido"},400);}
        if (!data || !Array.isArray(data.filas) || data.filas.length>5000 || !["preview","apply"].includes(data.modo)) return json({error:"Importación inválida"},400);
        const {results}=await env.DB.prepare("SELECT id_libro,titulo,autor,genero FROM libros").all();
        const existing=new Map(results.map(b=>[b.id_libro,b])),seen=new Set(),changes=[],errors=[];
        const fields=["titulo","autor","genero"];
        for(const [i,row] of data.filas.entries()){
          if(!row || !Number.isSafeInteger(row.id) || row.id<1 || seen.has(row.id) || !existing.has(row.id)){errors.push("Fila "+(i+2)+": ID desconocido, inválido o repetido");continue;}
          seen.add(row.id);
          const old=existing.get(row.id),after={},before={};
          for(const k of fields){
            if(!Object.hasOwn(row,k))continue;
            if(typeof row[k]!=="string" || row[k].length>(k==="genero"?200:1000) || (k!=="autor"&&!row[k].trim())){errors.push("ID "+row.id+": "+k+" inválido");continue;}
            const value=row[k].trim();
            if(value!==String(old[k]??"")){after[k]=value;before[k]=old[k];}
          }
          if(Object.keys(after).length)changes.push({id:row.id,antes:before,despues:after});
        }
        if(errors.length)return json({error:"Corregí los errores antes de importar",errores:errors},400);
        const fingerprint=JSON.stringify(changes);
        if(data.modo==="preview")return json({cambios:changes,total:data.filas.length,confirmacion:fingerprint});
        if(data.confirmacion!==fingerprint)return json({error:"El catálogo cambió desde la vista previa. Volvé a previsualizar."},409);
        if(changes.length){
          // A single transactional batch; only explicitly changed columns are written.
          const statements=changes.map(c=>{const keys=Object.keys(c.despues);return env.DB.prepare("UPDATE libros SET "+keys.map(k=>k+"=?").join(",")+" WHERE id_libro=?").bind(...keys.map(k=>c.despues[k]),c.id);});
          await env.DB.batch(statements);
        }
        return json({actualizados:changes.length});
      }
      if (url.pathname === "/api/catalogo") {
        if (request.method === "GET") {
          const {results} = await env.DB.prepare("SELECT l.id_libro,l.titulo,l.autor,l.genero,l.fila,l.columna,l.posicion,COALESCE(m.estado,'sin_registrar') AS estado,m.anotacion_url,m.portada_url,COALESCE(m.etiquetas,'[]') AS etiquetas FROM libros l LEFT JOIN libro_metadata m ON l.id_libro=m.id_libro ORDER BY l.genero COLLATE NOCASE,l.autor COLLATE NOCASE,l.titulo COLLATE NOCASE,l.id_libro").all();
          return json({libros:results.map(({fila,columna,posicion,...b})=>({...b,etiquetas:JSON.parse(b.etiquetas),ubicacion_historica:fila===null?null:{fila,columna,posicion}}))});
        }
        if (request.method === "POST") {
          if (!authorized(request,env)) return json({error:"No autorizado"},401);
          let data; try { data=await request.json(); } catch { return json({error:"JSON inválido"},400); }
          if (!data || typeof data!=="object" || Array.isArray(data) || ["titulo","autor","genero"].some(k=>data[k]!==undefined && typeof data[k]!=="string")) return json({error:"Campos inválidos"},400);
          const titulo=(data.titulo||"").trim(), autor=(data.autor||"").trim(), genero=(data.genero||"").trim()||"Sin clasificar";
          if (!titulo || titulo.length>1000 || autor.length>1000 || genero.length>200) return json({error:"Campos inválidos"},400);
          const result=await env.DB.prepare("INSERT INTO libros(titulo,autor,genero) VALUES(?,?,?)").bind(titulo,autor,genero).run();
          return json({id_libro:result.meta.last_row_id,mensaje:"Libro añadido"},201);
        }
        return json({error:"Método no permitido"},405);
      }
      const match=url.pathname.match(/^\/api\/libros\/(\d+)$/);
      if (match && request.method==="PATCH") {
        if (!authorized(request,env)) return json({error:"No autorizado"},401);
        const id=Number(match[1]);
        const book=await env.DB.prepare("SELECT id_libro,titulo,autor,genero FROM libros WHERE id_libro=?").bind(id).first();
        if (!book) return json({error:"Libro no encontrado"},404);
        let data;try{data=await request.json();}catch{return json({error:"JSON inválido"},400);}
        if(!data || typeof data!=="object" || Array.isArray(data))return json({error:"Campos inválidos"},400);
        if (["titulo","autor","genero"].some(k=>Object.hasOwn(data,k)&&typeof data[k]!=="string"))return json({error:"Campos inválidos"},400);
        const titulo=(data.titulo??book.titulo).trim(), autor=(data.autor??book.autor??"").trim(), genero=(data.genero??book.genero).trim()||"Sin clasificar";
        if(!titulo||titulo.length>1000||autor.length>1000||genero.length>200)return json({error:"Campos inválidos"},400);
        const previous=await env.DB.prepare("SELECT * FROM libro_metadata WHERE id_libro=?").bind(id).first();
        const estado=data.estado??previous?.estado??"sin_registrar";
        if(!["sin_registrar","pendiente","leyendo","leido"].includes(estado))return json({error:"Estado inválido"},400);
        const tags=data.etiquetas??JSON.parse(previous?.etiquetas??"[]");
        if(!Array.isArray(tags)||tags.length>30||tags.some(t=>typeof t!=="string"||t.length>100))return json({error:"Etiquetas inválidas"},400);
        const urls={};
        for(const k of ["anotacion_url","portada_url"]){
          const value=Object.hasOwn(data,k)?data[k]:previous?.[k]??null;
          if(value===null||value===""){urls[k]=null;continue;}
          if(typeof value!=="string"||value.length>2000)return json({error:"URL inválida"},400);
          try{const u=new URL(value);if(u.protocol!=="https:"||(k==="anotacion_url"&&u.hostname!=="unrincondeluni.blogspot.com"))throw Error();urls[k]=u.href;}catch{return json({error:"URL inválida"},400);}
        }
        await env.DB.batch([env.DB.prepare("UPDATE libros SET titulo=?,autor=?,genero=? WHERE id_libro=?").bind(titulo,autor,genero,id),env.DB.prepare("INSERT INTO libro_metadata(id_libro,estado,anotacion_url,portada_url,etiquetas) VALUES(?,?,?,?,?) ON CONFLICT(id_libro) DO UPDATE SET estado=excluded.estado,anotacion_url=excluded.anotacion_url,portada_url=excluded.portada_url,etiquetas=excluded.etiquetas").bind(id,estado,urls.anotacion_url,urls.portada_url,JSON.stringify([...new Set(tags.map(t=>t.trim()).filter(Boolean))]))]);
        return json({mensaje:"Ficha actualizada"});
      }
      if (match && request.method==="DELETE") {
        if (!authorized(request,env)) return json({error:"No autorizado"},401);
        const result=await env.DB.prepare("DELETE FROM libros WHERE id_libro=?").bind(Number(match[1])).run();
        return result.meta.changes?json({mensaje:"Libro borrado"}):json({error:"Libro no encontrado"},404);
      }
      if (url.pathname.startsWith("/api/")) return json({error:"Ruta no encontrada"},404);
      // /salas is served directly by Cloudflare from salas.html, without rewriting.
      if (url.pathname==="/3d" || url.pathname==="/3d/") { url.pathname="/biblioteca_3d"; return env.ASSETS.fetch(new Request(url,request)); }
      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error(error);
      return json({error:"Error interno"},500);
    }
  }
};
