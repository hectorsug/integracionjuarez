# Integración Los Juárez · Netlify

Dos páginas que comparten los mismos datos:

| Página | Para quién | Qué hace |
|---|---|---|
| `/` (index.html) | Todo el equipo | Cada persona busca su nombre, elige su opción y su trago, y ve cuántas bebidas lleva pedidas. |
| `/admin.html#k=CLAVE` | Solo líderes | Back office: marcar bebidas pedidas, comida, pagos, asistencia y resumen de montos. |

Solo quien tenga el link con la clave puede usar el back office: el servidor rechaza cualquier cambio de pagos, pedidos o comida sin la clave.
Los datos se guardan en Netlify Blobs y la primera carga usa los datos de `netlify/functions/seed.mjs`.

## Publicar (5 minutos)

> Ojo: arrastrar la carpeta a Netlify Drop **no** sirve, porque no instala la función del servidor. Usa una de estas dos formas.

### Opción 1 · Con GitHub (recomendada)
1. Crea un repositorio en GitHub y sube esta carpeta tal cual.
2. En Netlify: **Add new site → Import an existing project → GitHub** y elige el repositorio. No cambies nada de la configuración de build.
3. Listo. La clave del back office ya viene puesta: `juarez`.
   (Opcional) Para cambiarla sin tocar el código: **Site configuration → Environment variables → ADMIN_KEY**, y luego **Deploys → Trigger deploy**.

### Opción 2 · Con la terminal (Netlify CLI)
```bash
cd netlify-integracion
npm install
npx netlify-cli login
npx netlify-cli init            # crea el sitio
npx netlify-cli deploy --prod
```

## Links
- Equipo: `https://TU-SITIO.netlify.app/`
- Líderes: `https://TU-SITIO.netlify.app/admin.html#k=juarez`

El link de líderes guarda la clave en el celular la primera vez y la quita de la barra de direcciones. No lo compartas en el grupo del equipo.

## Cambiar algo
- Precios, tragos o cuotas: arriba de `public/app.js` y la lista de tragos en `netlify/functions/api.mjs`.
- Si quieres empezar de cero con los datos: en Netlify, **Blobs → integracion → state**, bórralo; la siguiente carga vuelve a usar `seed.mjs`.
