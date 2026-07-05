(() => {
  let file = null;
  let mode = "all";

  function setChip(){
    const chip = document.getElementById("chip-split");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); updateRunState(); });
  }

  function updateRunState(){
    document.getElementById("run-split").disabled = !file;
  }

  setupDropzone("dz-split", "input-split", (files)=>{
    file = files[0];
    setChip(); updateRunState();
    setStatus("status-split","");
  });

  document.querySelectorAll("#split-mode .opt").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      document.querySelectorAll("#split-mode .opt").forEach(b=>b.classList.remove("active"));
      btn.classList.add("active");
      mode = btn.dataset.mode;
      document.getElementById("split-range-fields").hidden = (mode !== "range");
      document.getElementById("split-single-fields").hidden = (mode !== "single");
    });
  });

  document.getElementById("run-split").addEventListener("click", async ()=>{
    if(!file) return;
    setStatus("status-split", "Splitting…", "busy");
    try{
      const { PDFDocument } = PDFLib;
      const bytes = await readAsArrayBuffer(file);
      const src = await PDFDocument.load(bytes, { ignoreEncryption:true });
      const total = src.getPageCount();
      const name = baseName(file.name);

      if(mode === "all"){
        const zip = new JSZip();
        for(let i=0;i<total;i++){
          const doc = await PDFDocument.create();
          const [p] = await doc.copyPages(src, [i]);
          doc.addPage(p);
          zip.file(`${name}_page_${i+1}.pdf`, await doc.save());
        }
        const blob = await zip.generateAsync({ type:"blob" });
        setStatus("status-split", `Done — ${total} pages split.`, "ok");
        downloadLink("status-split", blob, `${name}_split.zip`);

      } else if(mode === "range"){
        const from = parseInt(document.getElementById("split-from").value,10);
        const to = parseInt(document.getElementById("split-to").value,10);
        if(!(from>=1 && to>=from && to<=total)) throw new Error(`Enter a valid range between 1 and ${total}.`);
        const doc = await PDFDocument.create();
        const idxs = []; for(let i=from-1;i<to;i++) idxs.push(i);
        const pages = await doc.copyPages(src, idxs);
        pages.forEach(p=>doc.addPage(p));
        const blob = new Blob([await doc.save()], { type:"application/pdf" });
        setStatus("status-split", `Done — pages ${from}–${to} extracted.`, "ok");
        downloadLink("status-split", blob, `${name}_pages_${from}_to_${to}.pdf`);

      } else {
        const page = parseInt(document.getElementById("split-page").value,10);
        if(!(page>=1 && page<=total)) throw new Error(`Enter a valid page number between 1 and ${total}.`);
        const doc = await PDFDocument.create();
        const [p] = await doc.copyPages(src, [page-1]);
        doc.addPage(p);
        const blob = new Blob([await doc.save()], { type:"application/pdf" });
        setStatus("status-split", `Done — page ${page} extracted.`, "ok");
        downloadLink("status-split", blob, `${name}_page_${page}.pdf`);
      }
    }catch(e){
      setStatus("status-split", "Error: " + e.message, "err");
    }
  });
})();
