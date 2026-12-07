const json = (value, status=200) => Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
const authorized = (request,env) => Boolean(env.APP_SECRET_KEY && request.headers.get("X-API-KEY") === env.APP_SECRET_KEY);
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/admin" && request.method==="POST") {
        if (!env.APP_SECRET_KEY) return json({error:"Administración aún no configurada"},503);
        return authorized(request,env)?json({ok:true}):json({error:"Contraseña incorrecta"},401);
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
      if (url.pathname==="/3d" || url.pathname==="/3d/") { url.pathname="/biblioteca_3d.html"; return env.ASSETS.fetch(new Request(url,request)); }
      return env.ASSETS.fetch(request);
    } catch (error) {
      console.error(error);
      return json({error:"Error interno"},500);
    }
  }
};
