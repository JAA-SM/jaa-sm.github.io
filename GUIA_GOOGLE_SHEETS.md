# Guía para Montar Maderas Amiano con Base de Datos en Google Sheets

Este sistema incluye el backend completo listo para Google Sheets en [`google-apps-script/Code.gs`](./google-apps-script/Code.gs), sin necesidad de pagar servidores ni bases de datos externas.

---

## Paso 1: Crear la Planilla y Pegar el Backend (2 minutos)

1. Entrá a [Google Sheets](https://sheets.google.com) y creá una planilla nueva llamada **`Maderas Amiano - Base de Datos`**.
2. En el menú superior, hacé clic en **Extensiones → Apps Script**.
3. Borrá el código que aparece por defecto y pegá el contenido completo de **`google-apps-script/Code.gs`**.
4. *(Opcional)* Si querés una capa extra de seguridad, escribí una clave cualquiera en `var API_TOKEN = 'tu_clave_secreta';` en la línea 20.
5. Guardá con **Ctrl + S**.

## Paso 2: Publicar el Script como Aplicación Web

1. Arriba a la derecha en Apps Script, hacé clic en **Implementar → Nueva implementación**.
2. En el ícono del engranaje elegí **Aplicación web**.
3. Configurá exactamente:
   - **Descripción:** `Maderas Amiano API v1`
   - **Ejecutar como:** `Yo (tu correo)`
   - **Quién tiene acceso:** `Cualquier persona` *(necesario para que la app web pueda leer y escribir desde las PCs de las sucursales)*
4. Hacé clic en **Implementar** y aceptá los permisos de Google (*Configuración avanzada → Ir a proyecto*).
5. **Copiá la URL de la aplicación web** (termina en `/exec`).

> Al primer guardado o al recargar la planilla (menú **Maderas Amiano → Inicializar pestañas del sistema**), se crearán automáticamente estas **8 pestañas ordenadas y legibles**:
> `PROD_SELCO` · `PROD_JADE` · `PROD_VERTICAL` · `PROD_CONFIG` · `REMITOS` · `REMITOS_ITEMS` · `INVENTARIO` · `METADATA`

---

## Paso 3: Conectar la App Localmente

Editá tu archivo **`.env`** en la raíz del proyecto y agregá:

```env
VITE_DATA_PROVIDER=sheets
VITE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/TU_ID_AQUI/exec
VITE_SHEETS_API_TOKEN=
```

*(También podés pegarla directo en la app haciendo clic en **Sheets / Supabase** en la barra superior y usando el botón **Probar conexión**).*

---

## Paso 4: Publicar Online para Todas las Sucursales (Gratis en Vercel)

Para que **JCR, JAR, BV, SJ y MAA** entren desde cualquier PC o celular con un link propio:

1. Subí esta carpeta a un repositorio privado en **GitHub**.
2. Entrá a [vercel.com](https://vercel.com), conectá tu GitHub e importá el proyecto (detecta **Vite** automáticamente).
3. En **Environment Variables** de Vercel, cargá las mismas variables de tu `.env`:
   - `VITE_APP_USER`
   - `VITE_APP_PASS`
   - `VITE_GEMINI_API_KEY`
   - `VITE_DATA_PROVIDER` = `sheets`
   - `VITE_SHEETS_WEBHOOK_URL` = `https://script.google.com/macros/s/.../exec`
   - `VITE_SHEETS_API_TOKEN` *(si lo configuraste)*
4. Tocá **Deploy** y en menos de 1 minuto tenés la URL productiva compartiendo la misma base de datos de Google Sheets en tiempo real entre todas las sucursales.
