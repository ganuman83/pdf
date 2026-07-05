(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-pdf2ppt");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); document.getElementById("run-pdf2ppt").disabled = true; });
  }

  setupDropzone("dz-pdf2ppt", "input-pdf2ppt", (files)=>{
    file = files[0];
    setChip();
    document.getElementById("run-pdf2ppt").disabled = false;
    setStatus("status-pdf2ppt","");
  });

  document.getElementById("run-pdf2ppt").addEventListener("click", async ()=>{
    if(!file) return;
    setStatus("status-pdf2ppt", "Rendering pages…", "busy");
    try{
      const bytes = await readAsArrayBuffer(file);
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;

      const firstPage = await pdf.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 1 });
      const widthIn = firstViewport.width / 72;
      const heightIn = firstViewport.height / 72;

      const pptx = new PptxGenJS();
      pptx.defineLayout({ name:"PDFPAGE", width: widthIn, height: heightIn });
      pptx.layout = "PDFPAGE";

      for(let i=1;i<=pdf.numPages;i++){
        setStatus("status-pdf2ppt", `Rendering page ${i} of ${pdf.numPages}…`, "busy");
        const page = await pdf.getPage(i);
        const canvas = await renderPdfPageToCanvas(page, 2.0);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
        const slide = pptx.addSlide();
        slide.addImage({ data: dataUrl, x:0, y:0, w:widthIn, h:heightIn });
      }

      setStatus("status-pdf2ppt", "Assembling presentation…", "busy");
      const blob = await pptx.write({ outputType: "blob" });
      setStatus("status-pdf2ppt", `Done — ${pdf.numPages} slide(s) created.`, "ok");
      downloadLink("status-pdf2ppt", blob, `${baseName(file.name)}.pptx`);
    }catch(e){
      setStatus("status-pdf2ppt", "Error: " + e.message, "err");
    }
  });
})();
