(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-protect");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); updateRunState(); });
  }

  function validate(password){
    const rules = {
      len: password.length >= 8,
      alnum: /[0-9]/.test(password) && /[a-zA-Z]/.test(password),
      upper: /[A-Z]/.test(password),
      special: /[@#$&*]/.test(password),
    };
    document.querySelectorAll("#pw-rules li").forEach(li=>{
      li.classList.toggle("ok", !!rules[li.dataset.rule]);
    });
    return Object.values(rules).every(Boolean);
  }

  function updateRunState(){
    const pw = document.getElementById("protect-password").value;
    document.getElementById("run-protect").disabled = !file || !validate(pw);
  }

  setupDropzone("dz-protect", "input-protect", (files)=>{
    file = files[0];
    setChip(); updateRunState();
    setStatus("status-protect","");
  });

  document.getElementById("protect-password").addEventListener("input", updateRunState);

  document.getElementById("run-protect").addEventListener("click", async ()=>{
    const password = document.getElementById("protect-password").value;
    if(!file || !validate(password)) return;
    setStatus("status-protect", "Rendering pages…", "busy");
    try{
      const bytes = await readAsArrayBuffer(file);
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const pages = [];
      for(let i=1;i<=pdf.numPages;i++){
        setStatus("status-protect", `Rendering page ${i} of ${pdf.numPages}…`, "busy");
        const page = await pdf.getPage(i);
        const ptViewport = page.getViewport({ scale: 1 });
        const canvas = await renderPdfPageToCanvas(page, 2.0);
        const jpegBytes = await canvasToJpegBytes(canvas, 0.9);
        pages.push({
          jpegBytes,
          pixelWidth: canvas.width,
          pixelHeight: canvas.height,
          widthPt: ptViewport.width,
          heightPt: ptViewport.height,
        });
      }
      setStatus("status-protect", "Encrypting…", "busy");
      const outBytes = PDFCrypt.buildProtectedPdfBytes(pages, password);
      const blob = new Blob([outBytes], { type:"application/pdf" });
      setStatus("status-protect", "Done — PDF protected with your password.", "ok");
      downloadLink("status-protect", blob, `${baseName(file.name)}_protected.pdf`);
    }catch(e){
      setStatus("status-protect", "Error: " + e.message, "err");
    }
  });
})();
