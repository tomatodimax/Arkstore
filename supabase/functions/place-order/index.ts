import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { headers, status });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { headers });
  if (request.method !== "POST") return reply({ error: "Método no disponible." }, 405);
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: "Faltan los datos del pedido." }, 400);
    const decoder = new TextDecoder();
    let body = "";
    let size = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 15000) {
        await reader.cancel();
        return reply({ error: "El pedido es demasiado extenso." }, 413);
      }
      body += decoder.decode(value, { stream: true });
    }
    const payload = JSON.parse(body + decoder.decode());
    const server = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data, error } = await server.rpc("ark_place_order", { payload });
    if (error) return reply({ error: error.code === "P0001" ? error.message : "Revisa los datos del pedido." }, 400);
    return reply(data);
  } catch {
    return reply({ error: "No se pudo procesar el pedido." }, 400);
  }
});
