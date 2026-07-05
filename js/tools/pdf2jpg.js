(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-pdf2jpg");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); document.getElementById("run-pdf2jpg").disabled = true; });
  }

  setupDropzone("dz-pdf2jpg", "input-pdf2jpg", (files)=>{
    file = files[0];
    setChip();
    document.getElementById("run-pdf2jpg").disabled = false;
    setStatus("status-pdf2jpg","");
  });

  document.getElementById("run-pdf2jpg").addEventListener("click", async ()=>{
    if(!file) return;
    setStatus("status-pdf2jpg", "Rendering pages…", "busy");
    try{
      const bytes = await readAsArrayBuffer(file);
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const name = baseName(file.name);
      const zip = new JSZip();
      for(let i=1;i<=pdf.numPages;i++){
        setStatus("status-pdf2jpg", `Rendering page ${i} of ${pdf.numPages}…`, "busy");
        const page = await pdf.getPage(i);
        const canvas = await renderPdfPageToCanvas(page, 2.0);
        const jpegBytes = await canvasToJpegBytes(canvas, 0.92);
        zip.file(`${name}_page_${i}.jpg`, jpegBytes);
      }
      if(pdf.numPages === 1){
        const only = Object.values(zip.files)[0];
        const blob = new Blob([await only.async("uint8array")], { type:"image/jpeg" });
        setStatus("status-pdf2jpg", "Done — 1 page converted.", "ok");
        downloadLink("status-pdf2jpg", blob, only.name);
      } else {
        const blob = await zip.generateAsync({ type:"blob" });
        setStatus("status-pdf2jpg", `Done — ${pdf.numPages} pages converted.`, "ok");
        downloadLink("status-pdf2jpg", blob, `${name}_jpgs.zip`);
      }
    }catch(e){
      setStatus("status-pdf2jpg", "Error: " + e.message, "err");
    }
  });
})();
