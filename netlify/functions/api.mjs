// API de la integración: guarda todo en Netlify Blobs (un solo documento "state").
// Rutas públicas:   GET  /api/state            → personas (sin comida)
//                   POST /api/choose           → la persona elige su opción o su bebida
// Rutas de admin (header x-admin-key = ADMIN_KEY):
//                   GET  /api/admin/check
//                   GET  /api/state            → todo, incluida la comida
//                   POST /api/admin/person     → { id, patch }
//                   POST /api/admin/add        → { name, role }
//                   POST /api/admin/food       → { id, ordered }
import { getStore } from "@netlify/blobs";
import seed from "./seed.mjs";

const KEY = "state";
const TRAGOS = ["Trago (por elegir)","Chilcano","Bloody Mary","Tamarindo Tónic","Paloma","Shot Don Julio","Carajillo","Sublime Colada","Cuba Libre","Moscow Mule","Batanga","Vodka Tónic","Vodka Soda","Screwdriver","Sevilla Tónic","Margarita clásica","Margarita al Pastor","Royal Rita","Jamaizcal","Dulce Frida","Paloma Punch","Whisky JW Black","Gintonic","Royal Tonic","Fernet con Coca Cola","Marg. Maracumango","Negroni DF","Mayinka","Paloma al Vermouth"];
const BEB = ["Corona","Agua","Gaseosa"];
const slotsFor = o => o === "A" ? [{k:"beb",t:"Corona",s:"pend"},{k:"trago",t:"Trago (por elegir)",s:"pend"}]
  : o === "B" ? [0,1,2].map(() => ({k:"beb",t:"Corona",s:"pend"}))
  : o === "C" ? [0,1,2].map(() => ({k:"beb",t:"Agua",s:"pend"})) : [];
const isDone = s => s.s === "pedido" || s.s === "entregado";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json", "cache-control": "no-store" }
});

// Clave del back office. Puedes cambiarla con la variable de entorno ADMIN_KEY en Netlify.
const DEFAULT_KEY = "juarez";
function adminKey() {
  try { return (globalThis.Netlify?.env?.get("ADMIN_KEY")) || process.env.ADMIN_KEY || DEFAULT_KEY; }
  catch { return process.env.ADMIN_KEY || DEFAULT_KEY; }
}
const isAdmin = req => { const k = adminKey(); return !!k && req.headers.get("x-admin-key") === k; };

async function load(store) {
  let r = await store.getWithMetadata(KEY, { type: "json" });
  if (!r) {
    await store.setJSON(KEY, seed, { onlyIfNew: true });
    r = await store.getWithMetadata(KEY, { type: "json" });
  }
  return r;
}

// Lee, aplica el cambio y guarda solo si nadie escribió en medio (si no, reintenta).
async function mutate(store, fn) {
  for (let i = 0; i < 8; i++) {
    const r = await load(store);
    const st = r.data;
    const err = fn(st);
    if (err) return json({ error: err }, 400);
    const w = await store.setJSON(KEY, st, { onlyIfMatch: r.etag });
    if (w.modified) return json({ ok: true });
    await new Promise(z => setTimeout(z, 40 + Math.random() * 160));
  }
  return json({ error: "Intenta de nuevo" }, 409);
}

function publicView(st) {
  const people = {};
  for (const [id, p] of Object.entries(st.people)) {
    people[id] = { name: p.name, role: p.role, group: p.group, option: p.option, paid: !!p.paid,
      attending: p.attending !== false, slots: p.slots || [], order: p.order };
  }
  return { people };
}

export default async (req) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/api\/?/, "");
  const store = getStore({ name: "integracion", consistency: "strong" });
  let body = {};
  if (req.method === "POST") { try { body = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); } }

  if (route === "state" && req.method === "GET") {
    const r = await load(store);
    return json(isAdmin(req) ? r.data : publicView(r.data));
  }

  if (route === "choose" && req.method === "POST") {
    return mutate(store, st => {
      const p = st.people[body.id];
      if (!p || p.attending === false) return "Persona no encontrada";
      if (body.option !== undefined) {
        if (!["A","B","C"].includes(body.option)) return "Opción inválida";
        if (p.option && (p.slots || []).some(isDone)) return "Ya tienes bebidas pedidas";
        p.option = body.option; p.slots = slotsFor(body.option); return;
      }
      const s = (p.slots || [])[body.slot];
      if (!s) return "Bebida no encontrada";
      if (isDone(s)) return "Esa bebida ya se pidió";
      if (!(s.k === "trago" ? TRAGOS : BEB).includes(body.t)) return "Bebida inválida";
      s.t = body.t;
    });
  }

  if (route.startsWith("admin/")) {
    if (!isAdmin(req)) return json({ error: "No autorizado" }, 401);
    const what = route.slice(6);
    if (what === "check") return json({ ok: true });

    if (what === "person" && req.method === "POST") {
      return mutate(store, st => {
        const p = st.people[body.id];
        if (!p) return "Persona no encontrada";
        const patch = body.patch || {};
        if ("paid" in patch) p.paid = !!patch.paid;
        if ("attending" in patch) p.attending = !!patch.attending;
        if ("option" in patch) {
          if (!["A","B","C",""].includes(patch.option)) return "Opción inválida";
          p.option = patch.option;
          p.slots = Array.isArray(patch.slots) ? patch.slots : slotsFor(patch.option);
        } else if (Array.isArray(patch.slots)) {
          for (const s of patch.slots) {
            if (!(s.k === "trago" ? TRAGOS : BEB).includes(s.t)) return "Bebida inválida";
            if (!["pend","pedido","entregado"].includes(s.s)) return "Estado inválido";
          }
          p.slots = patch.slots.map(s => ({ k: s.k, t: s.t, s: s.s }));
        }
      });
    }

    if (what === "add" && req.method === "POST") {
      const name = String(body.name || "").trim().slice(0, 40);
      const role = body.role === "lider" ? "lider" : "team";
      if (!name) return json({ error: "Falta el nombre" }, 400);
      const id = "x-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      return mutate(store, st => {
        st.people[id] = { name, role, group: role === "lider" ? 0 : 7, option: "", paid: false,
          attending: true, slots: [], order: role === "lider" ? 50 : 900 };
      });
    }

    if (what === "food" && req.method === "POST") {
      return mutate(store, st => {
        const f = st.food[body.id];
        if (!f) return "Plato no encontrado";
        const n = Math.round(Number(body.ordered));
        if (!(n >= 0 && n <= f.qty)) return "Cantidad inválida";
        f.ordered = n;
      });
    }
  }

  return json({ error: "Ruta no encontrada" }, 404);
};

export const config = { path: "/api/*" };
