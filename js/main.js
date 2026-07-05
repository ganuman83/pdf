/* ===================== PDF Utilities — core / shared helpers ===================== */

const TOOLS = [
  { id:"merge",     title:"Merge PDF",         desc:"Combine multiple PDFs into one.",        stamp:"ORGANIZE" },
  { id:"split",     title:"Split PDF",         desc:"Separate pages or extract a range.",     stamp:"ORGANIZE" },
  { id:"jpg2pdf",   title:"JPG to PDF",        desc:"Turn images into A4 PDF pages.",         stamp:"CONVERT" },
  { id:"pdf2jpg",   title:"PDF to JPG",        desc:"Export every page as a JPG image.",      stamp:"CONVERT" },
  { id:"word2pdf",  title:"Word to PDF",       desc:"Convert a .docx into a PDF.",             stamp:"CONVERT" },
  { id:"pdf2word",  title:"PDF to Word",       desc:"Extract PDF text into a .docx.",          stamp:"CONVERT" },
  { id:"ppt2pdf",   title:"PowerPoint to PDF", desc:"Turn slide text into PDF pages.",         stamp:"CONVERT" },
  { id:"pdf2ppt",   title:"PDF to PowerPoint", desc:"Each page becomes a slide image.",        stamp:"CONVERT" },
  { id:"excel2pdf", title:"Excel to PDF",      desc:"Render workbook sheets as PDF tables.",   stamp:"CONVERT" },
  { id:"pdf2excel", title:"PDF to Excel",      desc:"Pull PDF text into a spreadsheet.",       stamp:"CONVERT" },
  { id:"rotate",    title:"Rotate PDF",        desc:"Turn every page left, right or 180°.",    stamp:"ORGANIZE" },
  { id:"protect",   title:"Protect PDF",       desc:"Lock a PDF with a password.",             stamp:"SECURE" },
];

function renderToolGrid(){
  const grid = document.getElementById("tool-grid");
  grid.innerHTML = TOOLS.map((t,i)=>`
    <button class="tool-card" data-tool="${t.id}">
      <span class="stamp ${t.stamp}">${t.stamp}</span>
      <span class="num">${String(i+1).padStart(2,"0")}</span>
      <h3>${t.title}</h3>
      <p>${t.desc}</p>
    </button>
  `).join("");
  grid.querySelectorAll(".tool-card").forEach(card=>{
    card.addEventListener("click", ()=> openPanel(card.dataset.tool));
  });
}

function openPanel(id){
  document.body.classList.add("panel-open");
  document.querySelectorAll(".tool-panel").forEach(p=>p.classList.remove("active"));
  const panel = document.getElementById("panel-"+id);
  if(panel){ panel.classList.add("active"); window.scrollTo({top:0, behavior:"smooth"}); }
}

function closePanel(){
  document.body.classList.remove("panel-open");
  document.querySelectorAll(".tool-panel").forEach(p=>p.classList.remove("active"));
  window.scrollTo({top:0, behavior:"smooth"});
}

document.addEventListener("DOMContentLoaded", ()=>{
  renderToolGrid();
  document.querySelectorAll(".back-btn").forEach(b=>b.addEventListener("click", closePanel));
});

/* ---------- Shared utilities used by every tool script ---------- */

function fmtSize(bytes){
  if(bytes < 1024) return bytes + " B";
  if(bytes < 1024*1024) return (bytes/1024).toFixed(1) + " KB";
  return (bytes/(1024*1024)).toFixed(2) + " MB";
}

function baseName(filename){
  return filename.replace(/\.[^/.]+$/, "");
}

function setStatus(elId, message, kind){
  const el = document.getElementById(elId);
  if(!el) return;
  el.className = "status" + (kind ? " "+kind : "");
  el.innerHTML = message;
}

function downloadLink(statusElId, blob, filename, label){
  const el = document.getElementById(statusElId);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.className = "dl";
  a.textContent = label || ("Download " + filename);
  el.appendChild(document.createElement("br"));
  el.appendChild(a);
  // Also trigger automatically
  a.click();
}

/**
 * Wires a dropzone + hidden file input to a callback receiving a FileList/array.
 */
function setupDropzone(dzId, inputId, onFiles){
  const dz = document.getElementById(dzId);
  const input = document.getElementById(inputId);
  if(!dz || !input) return;

  dz.addEventListener("click", ()=> input.click());
  input.addEventListener("change", ()=>{
    if(input.files.length) onFiles(Array.from(input.files));
    input.value = "";
  });
  ["dragenter","dragover"].forEach(evt=>{
    dz.addEventListener(evt, e=>{ e.preventDefault(); dz.classList.add("drag"); });
  });
  ["dragleave","drop"].forEach(evt=>{
    dz.addEventListener(evt, e=>{ e.preventDefault(); dz.classList.remove("drag"); });
  });
  dz.addEventListener("drop", e=>{
    const files = Array.from(e.dataTransfer.files || []);
    if(files.length) onFiles(files);
  });
}

function readAsArrayBuffer(file){
  return new Promise((resolve,reject)=>{
    const r = new FileReader();
    r.onload = ()=>resolve(r.result);
    r.onerror = reject;
    r.readAsArrayBuffer(file);
  });
}

/** Renders a single PDF page (via pdf.js) to a canvas at the given scale. Returns the canvas. */
async function renderPdfPageToCanvas(pdfPageProxy, scale){
  const viewport = pdfPageProxy.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");
  await pdfPageProxy.render({ canvasContext: ctx, viewport }).promise;
  return canvas;
}

function canvasToJpegBytes(canvas, quality){
  return new Promise(resolve=>{
    canvas.toBlob(blob=>{
      blob.arrayBuffer().then(buf=>resolve(new Uint8Array(buf)));
    }, "image/jpeg", quality || 0.92);
  });
}

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

/** Groups a pdf.js textContent's items into visual lines (top-to-bottom, left-to-right). */
function groupTextIntoLines(textContent){
  const items = textContent.items.map(it=>({ str: it.str, x: it.transform[4], y: it.transform[5] }));
  const lines = [];
  items.forEach(it=>{
    let line = lines.find(l => Math.abs(l.y - it.y) < 3);
    if(!line){ line = { y: it.y, items: [] }; lines.push(line); }
    line.items.push(it);
  });
  lines.sort((a,b)=> b.y - a.y);
  return lines
    .map(l => l.items.sort((a,b)=>a.x-b.x).map(i=>i.str).join(" ").replace(/\s+/g," ").trim())
    .filter(s => s.length > 0);
}

/** Splits a line into column-ish cells by gaps in x-position (used for PDF → Excel). */
function splitLineIntoCells(textContent, targetY, gapThreshold){
  const items = textContent.items
    .filter(it => Math.abs(it.transform[5] - targetY) < 3)
    .sort((a,b)=> a.transform[4]-b.transform[4]);
  const cells = [];
  let current = "", lastEnd = null;
  items.forEach(it=>{
    const x = it.transform[4];
    if(lastEnd !== null && (x - lastEnd) > gapThreshold){
      cells.push(current.trim());
      current = "";
    }
    current += it.str;
    lastEnd = x + (it.width || it.str.length * 5);
  });
  if(current.trim()) cells.push(current.trim());
  return cells;
}

function xmlEscape(str){
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

/** Builds a minimal but valid .docx file from an array of paragraph strings.
 *  Insert the literal marker "\f" as its own paragraph entry to force a page break. */
async function buildMinimalDocx(paragraphs){
  const zip = new JSZip();
  zip.file("[Content_Types].xml",
`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);
  zip.folder("_rels").file(".rels",
`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);

  const bodyXml = paragraphs.map(p=>{
    if(p === "\f") return `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`;
    return `<w:p><w:r><w:t xml:space="preserve">${xmlEscape(p)}</w:t></w:r></w:p>`;
  }).join("\n");

  zip.folder("word").file("document.xml",
`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
${bodyXml}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417"/></w:sectPr>
</w:body>
</w:document>`);

  return zip.generateAsync({ type:"blob", mimeType:"application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}
