(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-pdf2excel");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); document.getElementById("run-pdf2excel").disabled = true; });
  }

  setupDropzone("dz-pdf2excel", "input-pdf2excel", (files)=>{
    file = files[0];
    setChip();
    document.getElementById("run-pdf2excel").disabled = false;
    setStatus("status-pdf2excel","");
  });

  document.getElementById("run-pdf2excel").addEventListener("click", async ()=>{
    if(!file) return;
    setStatus("status-pdf2excel", "Extracting…", "busy");
    try{
      const bytes = await readAsArrayBuffer(file);
      const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
      const wb = XLSX.utils.book_new();

      for(let i=1;i<=pdf.numPages;i++){
        setStatus("status-pdf2excel", `Reading page ${i} of ${pdf.numPages}…`, "busy");
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();

        const items = textContent.items.map(it=>({ str:it.str, x:it.transform[4], y:it.transform[5] }));
        const yGroups = [];
        items.forEach(it=>{
          let g = yGroups.find(g=>Math.abs(g.y-it.y)<3);
          if(!g){ g = { y: it.y }; yGroups.push(g); }
        });
        yGroups.sort((a,b)=> b.y - a.y);

        const rows = yGroups.map(g => splitLineIntoCells(textContent, g.y, 12)).filter(r=>r.length);
        const sheet = XLSX.utils.aoa_to_sheet(rows.length ? rows : [["(no extractable text)"]]);
        XLSX.utils.book_append_sheet(wb, sheet, `Page${i}`.slice(0,31));
      }

      const wbout = XLSX.write(wb, { bookType:"xlsx", type:"array" });
      const blob = new Blob([wbout], { type:"application/octet-stream" });
      setStatus("status-pdf2excel", `Done — ${pdf.numPages} page(s) converted.`, "ok");
      downloadLink("status-pdf2excel", blob, `${baseName(file.name)}.xlsx`);
    }catch(e){
      setStatus("status-pdf2excel", "Error: " + e.message, "err");
    }
  });
})();
