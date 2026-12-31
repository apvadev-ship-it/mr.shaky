# Guía técnica

Web con pedidos hecha con React, TypeScript, Tailwind CSS y Vinext (Vite). Corre en Cloudflare Workers y guarda los datos en InsForge.

## Empezar

Necesitas [Node.js](https://nodejs.org) 22.13 o posterior.

```sh
npm install
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | Abre la web en tu computador |
| `npm run build` | Construye la versión de producción |
| `npm run lint` | Revisa el código |
| `npx tsc --noEmit` | Revisa los tipos |

Copia `.env.example` como `.env.local` y pon tus valores. Ese archivo no se sube: contiene claves del servidor.

## Qué incluye

| Parte | Qué hace |
|---|---|
| Menú | Busca, filtra por objetivo, macros y precio, y compara hasta tres productos |
| Arma tu bowl | Proteína, acompañantes y vinagreta, con el resumen al lado |
| Calculadora y quiz | Estiman macros y recomiendan un plato |
| Pedidos | Fecha y hora de recogida, con pago al recoger o en línea con Wompi |
| Panel (`/admin`) | Pedidos, disponibilidad del menú, clientes y boletín |
| Avisos | Correo, Telegram y notificaciones del navegador, si sus claves están puestas |

## Estructura

```text
├── app/                     Páginas y estilos
│   └── api/                 Pedidos, pagos, panel, boletín y avisos
├── components/              Piezas de la web y del panel
├── lib/demo-data.ts         Productos, precios, macros y sede
├── lib/pickup-time.ts       Anticipación mínima, en hora de Colombia
├── lib/payments/            Wompi
├── migrations/              Tablas y permisos de la base de datos
├── public/                  Imágenes y archivos públicos
└── docs/                    Guía e imágenes del README
```

## Publicar

Desde tu computador: `npm run build` y luego `npx wrangler deploy`.

Para que cada `push` a `main` publique solo, pon en Cloudflare (Settings > Build > Variables) `NEXT_PUBLIC_INSFORGE_URL` y `NEXT_PUBLIC_INSFORGE_ANON_KEY`, con los valores de `.env.local`. Si faltan, la construcción se detiene y no publica nada. No borres `wrangler.jsonc`: sin él, la publicación se cuelga.

## Reglas que conviene mantener

- El servidor recalcula precios y descuentos: nunca usa los que manda el navegador.
- Un pago solo cuenta cuando Wompi lo confirma y la firma es válida.
- Las tablas de pedidos y pagos solo se escriben desde el servidor.
- El panel exige sesión y un correo autorizado en `MR_SHAKY_ADMIN_EMAILS`.

## Nutrición

La calculadora usa Mifflin–St Jeor y da una estimación para adultos sanos. No reemplaza a un profesional.

- https://pubmed.ncbi.nlm.nih.gov/2305711/
- https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/

## Créditos

Fotos de respaldo: Unsplash (abdelkader1001, OlHZpma28eU) y Pexels (31303466, 12464909, 3028139).
