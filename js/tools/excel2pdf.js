(() => {
  let file = null;

  function setChip(){
    const chip = document.getElementById("chip-excel2pdf");
    if(!file){ chip.hidden = true; return; }
    chip.hidden = false;
    chip.innerHTML = `<span>${file.name} <em>(${fmtSize(file.size)})</em></span><span class="rm">remove</span>`;
    chip.querySelector(".rm").addEventListener("click", ()=>{ file=null; setChip(); document.getElementById("run-excel2pdf").disabled = true; });
  }

  setupDropzone("dz-excel2pdf", "input-excel2pdf", (files)=>{
    file = files[0];
    setChip();
    document.getElementById("run-excel2pdf").disabled = false;
    setStatus("status-excel2pdf","");
  });

  document.getElementById("run-excel2pdf").addEventListener("click", async ()=>{
    if(!file) return;
    setStatus("status-excel2pdf", "Reading workbook…", "busy");
    try{
      const bytes = await readAsArrayBuffer(file);
      const wb = XLSX.read(bytes, { type:"array" });
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit:"pt", format:"a4", orientation:"landscape" });
      let firstSheet = true;

      wb.SheetNames.forEach(sheetName=>{
        const sheet = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { header:1, raw:false, defval:"" });
        if(rows.length === 0) return;
        const head = [rows[0]];
        const body = rows.slice(1);
        if(!firstSheet) doc.addPage();
        firstSheet = false;
        doc.setFontSize(12);
        doc.text(sheetName, 30, 28);
        doc.autoTable({
          head, body,
          startY: 38,
          styles: { fontSize: 8, cellPadding: 3 },
          headStyles: { fillColor: [14,79,82] },
          margin: { left:30, right:30 },
        });
      });

      const blob = doc.output("blob");
      setStatus("status-excel2pdf", `Done — ${wb.SheetNames.length} sheet(s) converted.`, "ok");
      downloadLink("status-excel2pdf", blob, `${baseName(file.name)}.pdf`);
    }catch(e){
      setStatus("status-excel2pdf", "Error: " + e.message, "err");
    }
  });
})();
