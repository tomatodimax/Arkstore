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
    const auth = request.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return reply({ error: "Inicia sesión." }, 401);
    const url = Deno.env.get("SUPABASE_URL")!;
    const serverKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const caller = createClient(url, serverKey, { global: { headers: { Authorization: auth } } });
    const { data: identity, error: identityError } = await caller.auth.getUser(auth.slice(7));
    if (identityError || !identity.user) return reply({ error: "Inicia sesión." }, 401);
    const { error: denied } = await caller.rpc("ark_admin", { action: "staff" });
    if (denied) return reply({ error: "No tienes permiso para crear usuarios." }, 403);
    const { email, password } = await request.json();
    if (typeof email !== "string" || email.length > 254 || typeof password !== "string" || password.length < 12 || password.length > 72) {
      return reply({ error: "Indica un correo y una contraseña de 12 a 72 caracteres." }, 400);
    }
    const server = createClient(url, serverKey);
    const { data, error } = await server.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) return reply({ error: error?.message ?? "No se pudo crear la cuenta." }, 400);
    const { error: membershipError } = await server.rpc("ark_enroll_staff", { user_id: data.user.id });
    if (membershipError) {
      await server.auth.admin.deleteUser(data.user.id);
      return reply({ error: "No se pudo habilitar la cuenta." }, 500);
    }
    return reply({ id: data.user.id });
  } catch {
    return reply({ error: "No se pudo crear la cuenta." }, 400);
  }
});
