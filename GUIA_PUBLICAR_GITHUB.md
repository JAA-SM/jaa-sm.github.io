# Guía para Alojar Maderas Amiano Online en GitHub Pages

El proyecto ya está configurado con rutas relativas (`base: './'`, `catalogo.json` y `logo-amiano.png` compatibles con subrutas) y con un flujo automático de publicación en **`.github/workflows/deploy.yml`**.

> **Nota importante sobre privacidad:**
> - En cuentas gratuitas de GitHub, **GitHub Pages** requiere que el repositorio sea **Público** (tu archivo `.env` **NO** se sube porque está en `.gitignore`; las claves van en *GitHub Secrets*).
> - Si preferís mantener el código en un repositorio **Privado**, podés subirlo igual a GitHub como Privado y publicarlo gratis en **Vercel** en 1 minuto conectando ese mismo repo.

---

## Paso 1: Crear el Repositorio en GitHub

1. Entrá a [github.com/new](https://github.com/new).
2. Nombre sugerido: **`maderas-amiano-gestion`**.
3. Elegí **Public** (si vas a usar GitHub Pages gratis).
4. **No** tildes *Add a README*, *.gitignore* ni *License* (dejalo vacío).
5. Hacé clic en **Create repository** y copiá la URL HTTPS (ej. `https://github.com/TU_USUARIO/maderas-amiano-gestion.git`).

---

## Paso 2: Cargar las Variables Secretas en GitHub (para no subir `.env`)

En tu repositorio recién creado:
1. Andá a **Settings → Secrets and variables → Actions**.
2. Tocá **New repository secret** y creá estas variables (con los mismos valores de tu `.env` local):
   - `VITE_APP_USER` → tu usuario de login
   - `VITE_APP_PASS` → tu contraseña de login
   - `VITE_GEMINI_API_KEY` → tu API Key para el lector de órdenes y remitos
   - `VITE_DATA_PROVIDER` → `sheets`
   - `VITE_SHEETS_WEBHOOK_URL` → tu URL de Google Apps Script terminada en `/exec`
   - `VITE_SHEETS_API_TOKEN` → *(opcional, solo si pusiste `API_TOKEN` en `Code.gs`)*

---

## Paso 3: Activar GitHub Pages (Modo GitHub Actions)

1. En tu repositorio, andá a **Settings → Pages**.
2. En **Build and deployment → Source**, elegí **`GitHub Actions`** (no *Deploy from a branch*).

---

## Paso 4: Subir el Proyecto desde tu PC

Abrí una terminal en `c:\Users\julia\Desktop\Totalnew` y ejecutá:

```powershell
git init
git branch -M main
git add .
git commit -m "Versión inicial Sistema Integral Maderas Amiano"
git remote add origin https://github.com/TU_USUARIO/maderas-amiano-gestion.git
git push -u origin main
```

*(Si es tu primera vez usando Git en esta PC, configurá primero tu nombre y mail:)*
```powershell
git config --global user.name "Tu Nombre"
git config --global user.email "tu@email.com"
```

---

## Paso 5: Ver tu Web Online

1. Andá a la pestaña **Actions** de tu repositorio en GitHub.
2. En ~1 minuto el flujo **Publicar en GitHub Pages** terminará en verde y te mostrará el link final:
   **`https://TU_USUARIO.github.io/maderas-amiano-gestion/`**
3. Cada vez que hagas cambios en el futuro y ejecutes `git add .` → `git commit -m "Mejora"` → `git push`, la web online se actualizará sola automáticamente.
