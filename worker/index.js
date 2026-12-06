const json = (value, status=200) => Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
const authorized = (request,env) => Boolean(env.APP_SECRET_KEY && request.headers.get("X-API-KEY") === env.APP_SECRET_KEY);
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/catalogo") {
        if (request.method === "GET") {
          const {results} = await env.DB.prepare("SELECT id_libro,titulo,autor,genero,fila,columna,posicion FROM libros ORDER BY genero COLLATE NOCASE,autor COLLATE NOCASE,titulo COLLATE NOCASE,id_libro").all();
          return json({libros:results.map(({fila,columna,posicion,...b})=>({...b,ubicacion_historica:fila===null?null:{fila,columna,posicion}}))});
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
