// Auditoría de la biofábrica en formato CSV, para leerla desde una hoja de Google con IMPORTDATA.
// Uso: https://<proyecto>.supabase.co/functions/v1/auditoria-csv[?desde=AAAA-MM-DD]
// La función lee con la llave pública del proyecto (la misma que usa la app), así que la base aplica
// las mismas reglas de lectura. La hoja no necesita llevar ninguna llave en la fórmula.
// Solo lee: no cambia nada en la base.

const COLS = [
  ["n", "N.º"], ["creado", "Fecha y hora"], ["dia", "Día"], ["registrado_por", "Registró"],
  ["modulo", "Módulo"], ["movimiento", "Movimiento"], ["clon", "Clon"], ["lote_vivero", "Lote de vivero"],
  ["lugar_campo", "Lugar en campo"], ["etapa", "Etapa"], ["recipiente", "Recipiente"],
  ["cantidad", "Cantidad"], ["fecha_registro", "Fecha del registro"], ["detalle", "Detalle"],
];

const celda = (v: unknown) => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
// 14/12/2026 -> 2026-12-14, para que la hoja lo lea como fecha en cualquier configuración
const isoDeDMY = (s: string) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s || "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : (s || "");
};
const horaLocal = (iso: string) =>
  new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Bogota" });

Deno.serve(async (req: Request) => {
  if (req.method !== "GET") return new Response("Solo lectura", { status: 405 });
  const u = new URL(req.url);
  const k = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const desde = u.searchParams.get("desde") || "";
  if (!k) return new Response("La función no tiene la llave pública del proyecto", { status: 500 });
  if (desde && !/^\d{4}-\d{2}-\d{2}$/.test(desde)) return new Response("Fecha 'desde' no válida", { status: 400 });

  const base = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  const sel = COLS.filter(([c]) => c !== "n").map(([c]) => c).concat(["id"]).join(",");
  const filas: Record<string, unknown>[] = [];
  const T = 1000;
  for (let i = 0; i < 200; i++) {
    const q = `${base}/rest/v1/auditoria?select=${sel}&order=id.asc` + (desde ? `&dia=gte.${desde}` : "");
    const r = await fetch(q, {
      headers: {
        apikey: k, Authorization: `Bearer ${k}`, "x-app-ver": "v4",
        Range: `${i * T}-${i * T + T - 1}`, "Range-Unit": "items",
      },
    });
    if (!r.ok) return new Response("No se pudo leer la auditoría", { status: r.status === 401 ? 401 : 502 });
    const d = await r.json();
    filas.push(...d);
    if (d.length < T) break;
  }
  const lineas = [COLS.map(([, t]) => celda(t)).join(",")];
  filas.forEach((f, i) => {
    lineas.push(COLS.map(([c]) => {
      if (c === "n") return String(i + 1);
      if (c === "creado") return celda(horaLocal(String(f.creado)));
      if (c === "fecha_registro") return celda(isoDeDMY(String(f.fecha_registro || "")));
      return celda(f[c]);
    }).join(","));
  });
  return new Response(lineas.join("\n") + "\n", {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store" },
  });
});
