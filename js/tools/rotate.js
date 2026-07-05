(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-rotate");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); });
  }

  setupDropzone("dz-rotate", "input-rotate", (files)=>{
    file = files[0];
    setChip();
    setStatus("status-rotate","");
  });

  document.querySelectorAll(".rotate-opt").forEach(btn=>{
    btn.addEventListener("click", async ()=>{
      if(!file){ setStatus("status-rotate", "Choose a PDF first.", "err"); return; }
      const degrees = parseInt(btn.dataset.deg,10);
      const label = { "-90":"rotated_left", "90":"rotated_right", "180":"rotated_180" }[String(degrees)];
      setStatus("status-rotate", "Rotating…", "busy");
      try{
        const { PDFDocument, degrees: pdfDegrees } = PDFLib;
        const bytes = await readAsArrayBuffer(file);
        const doc = await PDFDocument.load(bytes, { ignoreEncryption:true });
        doc.getPages().forEach(page=>{
          const current = page.getRotation().angle;
          page.setRotation(pdfDegrees(((current + degrees) % 360 + 360) % 360));
        });
        const blob = new Blob([await doc.save()], { type:"application/pdf" });
        setStatus("status-rotate", "Done — PDF rotated.", "ok");
        downloadLink("status-rotate", blob, `${baseName(file.name)}_${label}.pdf`);
      }catch(e){
        setStatus("status-rotate", "Error: " + e.message, "err");
      }
    });
  });
})();
