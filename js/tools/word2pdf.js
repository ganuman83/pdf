(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-word2pdf");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); document.getElementById("run-word2pdf").disabled = true; });
  }

  setupDropzone("dz-word2pdf", "input-word2pdf", (files)=>{
    file = files[0];
    setChip();
    document.getElementById("run-word2pdf").disabled = false;
    setStatus("status-word2pdf","");
  });

  document.getElementById("run-word2pdf").addEventListener("click", async ()=>{
    if(!file) return;
    setStatus("status-word2pdf", "Reading document…", "busy");
    try{
      const arrayBuffer = await readAsArrayBuffer(file);
      const result = await mammoth.convertToHtml({ arrayBuffer });
      const container = document.getElementById("word2pdf-render");
      container.innerHTML = `<div style="font-family: Georgia, 'Times New Roman', serif; font-size:12pt; line-height:1.5; color:#111;">${result.value}</div>`;

      setStatus("status-word2pdf", "Rendering to PDF…", "busy");
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit:"pt", format:"a4" });

      await new Promise((resolve, reject)=>{
        try{
          doc.html(container, {
            callback: ()=>resolve(),
            x: 40, y: 40,
            width: 515,
            windowWidth: 750,
            autoPaging: "text",
          });
        }catch(err){ reject(err); }
      });

      container.innerHTML = "";
      const blob = doc.output("blob");
      setStatus("status-word2pdf", "Done — document converted to PDF.", "ok");
      downloadLink("status-word2pdf", blob, `${baseName(file.name)}.pdf`);
    }catch(e){
      setStatus("status-word2pdf", "Error: " + e.message, "err");
    }
  });
})();
