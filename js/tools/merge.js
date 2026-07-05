(() => {
  let files = [];

  function render(){
    const list = document.getElementById("list-merge");
    list.innerHTML = files.map((f,i)=>`
      <li data-i="${i}">
        <span><span class="drag-handle">::</span>${i+1}. ${f.name} <em>(${fmtSize(f.size)})</em></span>
        <span class="rm" data-i="${i}">remove</span>
      </li>`).join("");
    list.querySelectorAll(".rm").forEach(el=>{
      el.addEventListener("click", ()=>{ files.splice(+el.dataset.i,1); render(); });
    });
    document.getElementById("run-merge").disabled = files.length < 2;
  }

  setupDropzone("dz-merge", "input-merge", (newFiles)=>{
    files = files.concat(newFiles.filter(f=>f.type==="application/pdf" || f.name.toLowerCase().endsWith(".pdf")));
    render();
    setStatus("status-merge","");
  });

  document.getElementById("run-merge").addEventListener("click", async ()=>{
    setStatus("status-merge", "Merging " + files.length + " PDFs…", "busy");
    try{
      const { PDFDocument } = PDFLib;
      const merged = await PDFDocument.create();
      for(const file of files){
        const bytes = await readAsArrayBuffer(file);
        const src = await PDFDocument.load(bytes, { ignoreEncryption:true });
        const pages = await merged.copyPages(src, src.getPageIndices());
        pages.forEach(p=>merged.addPage(p));
      }
      const outBytes = await merged.save();
      const blob = new Blob([outBytes], { type:"application/pdf" });
      setStatus("status-merge", "Done — " + files.length + " files merged into one PDF.", "ok");
      downloadLink("status-merge", blob, "merged.pdf");
    }catch(e){
      setStatus("status-merge", "Error merging PDFs: " + e.message, "err");
    }
  });
})();
