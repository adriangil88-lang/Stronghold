# Publicar en GitHub Pages (con actualización automática)
1. Sube el contenido de esta carpeta (index.html, sw.js, manifest.webmanifest, iconos, docs/, hq/) a la raíz del repositorio y activa Settings → Pages.
2. Cada vez que cambies la app, ejecuta `python3 build.py out/index.html` (genera un `sw.js` con versión nueva) y sube también `sw.js`. Sin cambio en sw.js el navegador no detecta versión.
3. Instala la app (iPhone/iPad: Compartir → Añadir a pantalla de inicio; escritorio: icono de instalar en Chrome/Edge). La primera vez muestra «Descargando para jugar sin conexión…» hasta «Instalación completa».
4. Al abrir o volver a la app comprueba si hay versión nueva y muestra «Hay una versión nueva · Actualizar». La partida se guarda sola antes de recargar.
