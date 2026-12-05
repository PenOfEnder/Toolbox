# Raccoon Toolbox

Herramientas gratuitas para convertir y manipular archivos, directamente en el navegador. Sin cuenta, sin límites artificiales y sin subir tus archivos a un servidor de conversión.

**Prueba la app:** [toolbox-seven-pi.vercel.app](https://toolbox-seven-pi.vercel.app)

## ¿Qué puedes hacer?

- **Archivos:** crear y abrir archivos ZIP.
- **Imágenes:** convertir formatos, comprimir, cambiar tamaño, rotar, recortar, combinar, añadir marcas de agua, quitar fondos, vectorizar, convertir HEIC y generar códigos QR o PDF a partir de imágenes.
- **SVG:** convertir a imagen o PDF, optimizar y generar o decodificar data URI.
- **Vídeo:** convertir y comprimir, recortar, silenciar, unir clips, extraer audio y crear GIF.
- **Audio:** convertir y recortar pistas.
- **PDF:** unir o dividir documentos, convertir páginas a imágenes, ordenar, extraer, eliminar, rotar o recortar páginas; añadir texto, imágenes, marcas de agua y numeración; comparar, comprimir, aplanar, extraer imágenes, hacer OCR o convertir a Markdown.
- **Datos:** convertir JSON, YAML, CSV, TSV y XML; codificar o decodificar Base64 y calcular hashes SHA.

## Privacidad

Las conversiones se ejecutan en tu navegador; los archivos que seleccionas no se envían a un servidor de conversión. Algunas funciones descargan recursos necesarios para procesar localmente —por ejemplo, el motor FFmpeg para audio y vídeo o el modelo de IA para quitar fondos—, especialmente la primera vez. La app también carga tipografías desde Google Fonts. Las funciones de cámara y captura de pantalla solicitan permiso al navegador cuando las utilizas.

## Ejecutar en local

Necesitas Node.js compatible con Vite 8 (20.19+ o 22.12+) y npm.

```bash
git clone https://github.com/PenOfEnder/Toolbox.git
cd Toolbox
npm install
npm run dev
```

Vite mostrará la dirección local en la terminal. Para generar y previsualizar la versión de producción:

```bash
npm run build
npm run preview
```

El contenido compilado queda en `dist/` y puede publicarse en un alojamiento estático compatible.

## Tecnología

- React 19 y Vite 8
- Tailwind CSS 4
- FFmpeg.wasm para procesamiento de audio y vídeo
- Bibliotecas del navegador para imágenes, PDF, datos y archivos ZIP

## Estructura

```text
src/
├── components/   # Interfaz y componentes compartidos
├── lib/          # Funciones de procesamiento
└── tools/        # Definición de las herramientas disponibles
```

## Uso

Abre una herramienta, selecciona o arrastra los archivos, configura las opciones y pulsa **Convertir**. Descarga el resultado desde la propia página. Para encontrar una herramienta rápidamente, usa la búsqueda de la app; también puedes abrirla con `Ctrl+K` o `⌘K`.
