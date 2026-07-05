# PDF Utilities

A static, client-side PDF toolkit — twelve tools, no server, no uploads.
Everything runs in the visitor's browser using JavaScript libraries loaded
from public CDNs. Nothing about the files you process ever leaves your
device.

## Deploying to GitHub Pages

1. Create a new GitHub repository (or use an existing one).
2. Copy all of these files into the repository root, keeping the folder
   structure (`index.html`, `css/`, `js/`).
3. Commit and push.
4. In the repo's **Settings → Pages**, set the source to the branch you
   pushed (e.g. `main`) and the root folder (`/`).
5. GitHub will give you a URL like `https://<username>.github.io/<repo>/` —
   that's it, the whole toolkit is live.

No build step, no `npm install`, no server config required.

## Tools included

| Tool | What it does |
|---|---|
| Merge PDF | Combine several PDFs into one, reorderable before merging |
| Split PDF | Split every page apart, extract a range, or pull a single page |
| JPG to PDF | Fit images onto A4 pages, individually or merged |
| PDF to JPG | Render every page as a JPG |
| Word to PDF | Convert a `.docx` into a PDF (via Mammoth.js + jsPDF) |
| PDF to Word | Extract PDF text into an editable `.docx` |
| PowerPoint to PDF | Turn each slide's text into a PDF page |
| PDF to PowerPoint | Each PDF page becomes a full-fidelity slide image |
| Excel to PDF | Render each worksheet as a table in a PDF |
| PDF to Excel | Pull PDF text into a spreadsheet, one sheet per page |
| Rotate PDF | Rotate every page left, right, or 180° |
| Protect PDF | Lock a PDF with a password (40-bit RC4, PDF Standard Security Handler) |

## How it works under the hood

- **pdf-lib** — merging, splitting, rotating, and building PDFs from images.
- **pdf.js** — rendering PDF pages to canvas (for PDF → JPG / PPTX, and for
  reading text out of PDFs).
- **Mammoth.js** + **jsPDF** — Word → PDF, by converting the `.docx` to HTML
  and printing that to a PDF.
- **SheetJS (xlsx)** + **jsPDF-AutoTable** — Excel ⇄ PDF.
- **PptxGenJS** — PDF → PowerPoint, placing a rendered image of each page
  onto its own slide.
- **JSZip** — reading `.pptx`/zip-based files, building the minimal `.docx`
  output, and zipping up multi-file results (e.g. "split every page").
- **A small hand-written MD5 + RC4 implementation** (`js/crypto.js`) —
  implements the PDF 1.4 "Standard Security Handler" (40-bit RC4,
  revision 2) directly, since no mainstream browser PDF library supports
  writing encrypted PDFs. To keep this implementation small and reliable,
  Protect PDF re-renders each page as a high-resolution image before
  locking it — so the protected file's pages are images (not selectable
  text).

## Known limitations (by design, to keep everything client-side)

- **Word to PDF** and **PowerPoint to PDF** simplify complex layouts
  (multi-column text, text boxes, embedded objects, custom slide themes).
  They're built for straightforward letters, notes, reports, and text-heavy
  slides.
- **PDF to Excel** groups text by row position — it works best on
  ruled/columnar documents (statements, ledgers) rather than free-flowing
  paragraphs.
- **Protect PDF** produces image-based pages (see above) — great for
  sharing a locked copy, not ideal if the recipient needs to select or
  search the text.
- Everything depends on the CDN libraries loading, so an internet
  connection is required even though no file data is transmitted anywhere.

## Editing / extending

Every tool is a small, independent script in `js/tools/`, wired up to its
panel in `index.html` via a handful of shared helpers in `js/main.js`
(dropzone handling, status messages, download links). To add a 13th tool:
add a card to the `TOOLS` array in `js/main.js`, a `<section class="tool-panel">`
in `index.html`, and a new script in `js/tools/`.
