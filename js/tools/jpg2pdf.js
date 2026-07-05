(() => {
  let files = [];
  let mode = "single";
  const DPI = 150;
  const A4_W = Math.round(8.27 * DPI);
  const A4_H = Math.round(11.69 * DPI);

  function render(){
    const list = document.getElementById("list-jpg2pdf");
    list.innerHTML = files.map((f,i)=>`
      <li data-i="${i}"><span>${i+1}. ${f.name} <em>(${fmtSize(f.size)})</em></span><span class="rm" data-i="${i}">remove</span></li>`).join("");
    list.querySelectorAll(".rm").forEach(el=>el.addEventListener("click", ()=>{ files.splice(+el.dataset.i,1); render(); }));
    document.getElementById("run-jpg2pdf").disabled = files.length === 0;
  }

  setupDropzone("dz-jpg2pdf", "input-jpg2pdf", (newFiles)=>{
    files = files.concat(newFiles);
    render();
    setStatus("status-jpg2pdf","");
  });

  document.querySelectorAll("#jpg2pdf-mode .opt").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      document.querySelectorAll("#jpg2pdf-mode .opt").forEach(b=>b.classList.remove("active"));
      btn.classList.add("active");
      mode = btn.dataset.mode;
    });
  });

  function loadImage(file){
    return new Promise((resolve,reject)=>{
      const img = new Image();
      img.onload = ()=>resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  // Draws image centered/fit onto an A4 canvas, returns {bytes, width, height} as PNG (so pdf-lib can embed either).
  async function toA4Canvas(file){
    const img = await loadImage(file);
    const canvas = document.createElement("canvas");
    canvas.width = A4_W; canvas.height = A4_H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0,0,A4_W,A4_H);
    const scale = Math.min(A4_W/img.width, A4_H/img.height);
    const w = img.width*scale, h = img.height*scale;
    const x = (A4_W-w)/2, y = (A4_H-h)/2;
    ctx.drawImage(img, x, y, w, h);
    return canvas;
  }

  document.getElementById("run-jpg2pdf").addEventListener("click", async ()=>{
    setStatus("status-jpg2pdf", "Converting…", "busy");
    try{
      const { PDFDocument } = PDFLib;
      if(mode === "merged"){
        const doc = await PDFDocument.create();
        for(const file of files){
          const canvas = await toA4Canvas(file);
          const jpegBytes = await canvasToJpegBytes(canvas, 0.9);
          const img = await doc.embedJpg(jpegBytes);
          const page = doc.addPage([595.28, 841.89]); // A4 in points
          page.drawImage(img, { x:0, y:0, width:595.28, height:841.89 });
        }
        const blob = new Blob([await doc.save()], { type:"application/pdf" });
        setStatus("status-jpg2pdf", `Done — ${files.length} image(s) merged into one PDF.`, "ok");
        downloadLink("status-jpg2pdf", blob, "images_merged.pdf");
      } else {
        const zip = new JSZip();
        for(const file of files){
          const doc = await PDFDocument.create();
          const canvas = await toA4Canvas(file);
          const jpegBytes = await canvasToJpegBytes(canvas, 0.9);
          const img = await doc.embedJpg(jpegBytes);
          const page = doc.addPage([595.28, 841.89]);
          page.drawImage(img, { x:0, y:0, width:595.28, height:841.89 });
          zip.file(baseName(file.name) + ".pdf", await doc.save());
        }
        if(files.length === 1){
          const only = Object.values(zip.files)[0];
          const blob = new Blob([await only.async("uint8array")], { type:"application/pdf" });
          setStatus("status-jpg2pdf", "Done — 1 PDF created.", "ok");
          downloadLink("status-jpg2pdf", blob, only.name);
        } else {
          const blob = await zip.generateAsync({ type:"blob" });
          setStatus("status-jpg2pdf", `Done — ${files.length} individual PDFs created.`, "ok");
          downloadLink("status-jpg2pdf", blob, "images_as_pdfs.zip");
        }
      }
    }catch(e){
      setStatus("status-jpg2pdf", "Error: " + e.message, "err");
    }
  });
})();
