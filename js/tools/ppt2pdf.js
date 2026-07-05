(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-ppt2pdf");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); document.getElementById("run-ppt2pdf").disabled = true; });
  }

  setupDropzone("dz-ppt2pdf", "input-ppt2pdf", (files)=>{
    file = files[0];
    setChip();
    document.getElementById("run-ppt2pdf").disabled = false;
    setStatus("status-ppt2pdf","");
  });

  function extractSlideParagraphs(xmlText){
    const xml = new DOMParser().parseFromString(xmlText, "application/xml");
    const paragraphs = Array.from(xml.getElementsByTagName("a:p"));
    return paragraphs
      .map(p => Array.from(p.getElementsByTagName("a:t")).map(t=>t.textContent).join(""))
      .map(s => s.trim())
      .filter(s => s.length > 0);
  }

  document.getElementById("run-ppt2pdf").addEventListener("click", async ()=>{
    if(!file) return;
    setStatus("status-ppt2pdf", "Reading slides…", "busy");
    try{
      const bytes = await readAsArrayBuffer(file);
      const zip = await JSZip.loadAsync(bytes);
      const slideFiles = Object.keys(zip.files)
        .filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p))
        .sort((a,b)=>{
          const na = parseInt(a.match(/slide(\d+)\.xml/)[1],10);
          const nb = parseInt(b.match(/slide(\d+)\.xml/)[1],10);
          return na - nb;
        });
      if(slideFiles.length === 0) throw new Error("No slides found in this file.");

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit:"pt", format:[720,540] }); // 10x7.5in slide proportions

      for(let i=0;i<slideFiles.length;i++){
        setStatus("status-ppt2pdf", `Reading slide ${i+1} of ${slideFiles.length}…`, "busy");
        const xmlText = await zip.files[slideFiles[i]].async("text");
        const lines = extractSlideParagraphs(xmlText);
        if(i>0) doc.addPage([720,540]);

        doc.setFillColor(14,79,82);
        doc.rect(0,0,720,54,"F");
        doc.setTextColor(255,255,255);
        doc.setFontSize(11);
        doc.text(`Slide ${i+1}`, 30, 34);

        doc.setTextColor(30,30,30);
        let y = 90;
        lines.forEach((line, idx)=>{
          const size = idx === 0 ? 20 : 13;
          doc.setFontSize(size);
          const wrapped = doc.splitTextToSize(line, 660);
          wrapped.forEach(w=>{
            if(y > 500){ doc.addPage([720,540]); y = 50; }
            doc.text(w, 30, y);
            y += size * 1.4;
          });
          y += 6;
        });
        if(lines.length === 0){
          doc.setFontSize(12);
          doc.text("(No text content on this slide.)", 30, 90);
        }
      }

      const blob = doc.output("blob");
      setStatus("status-ppt2pdf", `Done — ${slideFiles.length} slide(s) converted.`, "ok");
      downloadLink("status-ppt2pdf", blob, `${baseName(file.name)}.pdf`);
    }catch(e){
      setStatus("status-ppt2pdf", "Error: " + e.message, "err");
    }
  });
})();
