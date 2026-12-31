// Lo usa wrangler.jsonc cuando Cloudflare publica desde GitHub. Sin estos datos públicos,
// el panel quedaría sin inicio de sesión: es mejor detenerse aquí que publicar algo dañado.
const missing = ["NEXT_PUBLIC_INSFORGE_URL", "NEXT_PUBLIC_INSFORGE_ANON_KEY"].filter((name) => !process.env[name]);
if (process.env.CI && missing.length) {
  console.error(`Falta en Cloudflare (Settings > Build > Variables): ${missing.join(", ")}. No se publicó nada.`);
  process.exit(1);
}
process.argv = [...process.argv.slice(0, 2), "build"];
await import("./run-framework.mjs");
