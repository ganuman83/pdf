(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-pdf2word");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); document.getElementById("run-pdf2word").disabled = true; });
  }

  setupDropzone("dz-pdf2word", "input-pdf2word", (files)=>{
    file = files[0];
    setChip();
    document.getElementById("run-pdf2word").disabled = false;
    setStatus("status-pdf2word","");
  });

  document.getElementById("run-pdf2word").addEventListener("click", async ()=>{
    if(!file) return;
    setStatus("status-pdf2word", "Extracting text…", "busy");
    try{
      const bytes = await readAsArrayBuffer(file);
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const paragraphs = [];
      for(let i=1;i<=pdf.numPages;i++){
        setStatus("status-pdf2word", `Reading page ${i} of ${pdf.numPages}…`, "busy");
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const lines = groupTextIntoLines(textContent);
        if(i>1) paragraphs.push("\f");
        if(lines.length === 0) paragraphs.push("(No extractable text on this page — it may be a scanned image.)");
        lines.forEach(l=>paragraphs.push(l));
      }
      const blob = await buildMinimalDocx(paragraphs);
      setStatus("status-pdf2word", `Done — text from ${pdf.numPages} page(s) extracted.`, "ok");
      downloadLink("status-pdf2word", blob, `${baseName(file.name)}.docx`);
    }catch(e){
      setStatus("status-pdf2word", "Error: " + e.message, "err");
    }
  });
})();
