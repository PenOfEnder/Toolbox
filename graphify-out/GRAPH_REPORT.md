# Graph Report - Toolbox  (2026-10-23)

## Corpus Check
- Corpus is ~14,225 words - fits in a single context window. You may not need a graph.

## Summary
- 192 nodes · 376 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 520 output

## Community Hubs (Navigation)
- PDF & OCR Engine
- React App Shell
- Vite Build Config
- File Utilities
- Data Format Tools
- Image Processing
- Runtime Dependencies
- Tool Runner UI
- FFmpeg Media Conversion
- Privacy & App Identity
- Favicon Branding

## God Nodes (most connected - your core abstractions)
1. `Icon()` - 14 edges
2. `ToolRunner()` - 11 edges
3. `pdfLib()` - 10 edges
4. `App()` - 9 edges
5. `blobOf()` - 9 edges
6. `imagesToPdf()` - 8 edges
7. `baseName()` - 7 edges
8. `ocrPdf()` - 7 edges
9. `pdfjs()` - 7 edges
10. `catOf()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `ToolPage()` --calls--> `ToolRunner()`  [EXTRACTED]
  src/App.jsx → src/components/ToolRunner.jsx
- `ToolRunner()` --calls--> `Icon()`  [EXTRACTED]
  src/components/ToolRunner.jsx → src/components/Icon.jsx
- `inName()` --calls--> `extOf()`  [EXTRACTED]
  src/tools/media.js → src/lib/files.js
- `mimeOf()` --calls--> `extOf()`  [EXTRACTED]
  src/tools/zip.js → src/lib/files.js
- `Home()` --calls--> `Hero()`  [EXTRACTED]
  src/App.jsx → src/components/Hero.jsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Client-Side App Foundation (HTML shell + React mount + fonts)** — index_app_shell, index_raccoon_toolbox, index_geist_font_bundle, index_privacy_first_conversion [INFERRED 0.75]

## Communities (11 total, 1 thin omitted)

### Community 0 - "PDF & OCR Engine"
Cohesion: 0.14
Nodes (25): pdf-lib, tesseract.js, blobOf(), collectWords(), ocrPdf(), wordsFromTsv(), blobOf(), comparePdfs() (+17 more)

### Community 1 - "React App Shell"
Cohesion: 0.18
Nodes (22): react, App(), Home(), ToolPage(), useHash(), CommandPalette(), Footer(), Hero() (+14 more)

### Community 2 - "Vite Build Config"
Cohesion: 0.08
Nodes (23): devDependencies, tailwindcss, @tailwindcss/vite, vite, @vitejs/plugin-react, name, private, scripts (+15 more)

### Community 3 - "File Utilities"
Cohesion: 0.11
Nodes (13): fflate, baseName(), extOf(), AUDIO_FORMATS, audioTools, BITRATE, BITRATES, inName() (+5 more)

### Community 4 - "Data Format Tools"
Cohesion: 0.17
Nodes (17): js-yaml, papaparse, base64ToBytes(), cell(), delimitedToJson(), fileToBase64(), hashBytes(), jsonToCsv() (+9 more)

### Community 5 - "Image Processing"
Cohesion: 0.18
Nodes (12): EXT, loadImage(), MIME, newCanvas(), rasterizeSVG(), svgSize(), toBlob(), drawTo() (+4 more)

### Community 6 - "Runtime Dependencies"
Cohesion: 0.15
Nodes (13): dependencies, fflate, @ffmpeg/core, @ffmpeg/ffmpeg, @imgly/background-removal, js-yaml, onnxruntime-web, papaparse (+5 more)

### Community 7 - "Tool Runner UI"
Cohesion: 0.33
Nodes (8): acceptMatch(), OptionField(), ToolRunner(), downloadAll(), onPick(), download(), formatBytes(), defaults()

### Community 8 - "FFmpeg Media Conversion"
Cohesion: 0.33
Nodes (6): @ffmpeg/ffmpeg, ffConvert(), getFFmpeg(), localUrl(), MIMES, reporter()

### Community 9 - "Privacy & App Identity"
Cohesion: 0.50
Nodes (5): Raccoon Toolbox HTML App Shell, Geist / Geist Mono Font Bundle, Privacy-First Client-Side Conversion, Raccoon Toolbox (free file converter), Supported Conversion Formats (image, video, audio, PDF, SVG, data)

## Knowledge Gaps
- **7 isolated node(s):** `@ffmpeg/core`, `@imgly/background-removal`, `onnxruntime-web`, `tailwindcss`, `Geist / Geist Mono Font Bundle` (+2 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 66 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `Runtime Dependencies` to `Vite Build Config`?**
  _High betweenness centrality (0.117) - this node is a cross-community bridge._
- **What connects `@ffmpeg/core`, `@imgly/background-removal`, `onnxruntime-web` to the rest of the system?**
  _7 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `PDF & OCR Engine` be split into smaller, more focused modules?**
  _Cohesion score 0.14393939393939395 - nodes in this community are weakly interconnected._
- **Why does `react` connect `React App Shell` to `Vite Build Config`, `Tool Runner UI`?**
  _High betweenness centrality (0.110) - this node is a cross-community bridge._
- **Should `Vite Build Config` be split into smaller, more focused modules?**
  _Cohesion score 0.07977207977207977 - nodes in this community are weakly interconnected._
- **Why does `pdf-lib` connect `PDF & OCR Engine` to `Vite Build Config`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `File Utilities` be split into smaller, more focused modules?**
  _Cohesion score 0.11067193675889328 - nodes in this community are weakly interconnected._