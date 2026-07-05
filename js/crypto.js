/* =========================================================================
   PDFCrypt — a small, self-contained implementation of the PDF "Standard
   Security Handler" (40-bit RC4, revision 2), used by the Protect PDF tool.
   No PDF content ever leaves the browser; this only implements the public,
   documented PDF encryption algorithm (ISO 32000 / PDF 1.4 spec) so a
   password-locked PDF can be produced without a server.
   ========================================================================= */

const PDFCrypt = (() => {

  const PAD = new Uint8Array([
    0x28,0xBF,0x4E,0x5E,0x4E,0x75,0x8A,0x41,0x64,0x00,0x4E,0x56,0xFF,0xFA,0x01,0x08,
    0x2E,0x2E,0x00,0xB6,0xD0,0x68,0x3E,0x80,0x2F,0x0C,0xA9,0xFE,0x64,0x53,0x69,0x7A
  ]);

  // ---------------- MD5 (RFC 1321) ----------------
  function md5(bytes){
    const msgLenBits = bytes.length * 8;
    let padLen = (bytes.length % 64 < 56) ? (56 - bytes.length % 64) : (120 - bytes.length % 64);
    const total = bytes.length + padLen + 8;
    const buf = new Uint8Array(total);
    buf.set(bytes, 0);
    buf[bytes.length] = 0x80;
    // 64-bit little-endian bit length (we only fill the low 32 bits; messages here are small)
    const lenLo = msgLenBits >>> 0;
    const lenHi = Math.floor(msgLenBits / 0x100000000) >>> 0;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, lenLo, true);
    dv.setUint32(total - 4, lenHi, true);

    const S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
               5, 9,14,20,5, 9,14,20,5, 9,14,20,5, 9,14,20,
               4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
               6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
    const K = new Array(64);
    for(let i=0;i<64;i++) K[i] = Math.floor(Math.abs(Math.sin(i+1)) * 4294967296) >>> 0;

    let a0=0x67452301, b0=0xefcdab89, c0=0x98badcfe, d0=0x10325476;

    for(let chunk=0; chunk<total; chunk+=64){
      const M = new Array(16);
      for(let j=0;j<16;j++) M[j] = dv.getUint32(chunk + j*4, true);

      let A=a0,B=b0,C=c0,D=d0;
      for(let i=0;i<64;i++){
        let F, g;
        if(i<16){ F=(B & C) | (~B & D); g=i; }
        else if(i<32){ F=(D & B) | (~D & C); g=(5*i+1)%16; }
        else if(i<48){ F=B ^ C ^ D; g=(3*i+5)%16; }
        else{ F=C ^ (B | (~D)); g=(7*i)%16; }
        F = (F + A + K[i] + M[g]) >>> 0;
        A = D; D = C; C = B;
        const rot = i, shift = S[i];
        B = (B + ((F << shift) | (F >>> (32-shift)))) >>> 0;
      }
      a0=(a0+A)>>>0; b0=(b0+B)>>>0; c0=(c0+C)>>>0; d0=(d0+D)>>>0;
    }

    const out = new Uint8Array(16);
    const odv = new DataView(out.buffer);
    odv.setUint32(0, a0, true);
    odv.setUint32(4, b0, true);
    odv.setUint32(8, c0, true);
    odv.setUint32(12, d0, true);
    return out;
  }

  // ---------------- RC4 ----------------
  function rc4(key, data){
    const Sbox = new Uint8Array(256);
    for(let i=0;i<256;i++) Sbox[i]=i;
    let j=0;
    for(let i=0;i<256;i++){
      j = (j + Sbox[i] + key[i % key.length]) & 0xff;
      const t=Sbox[i]; Sbox[i]=Sbox[j]; Sbox[j]=t;
    }
    const out = new Uint8Array(data.length);
    let i=0; j=0;
    for(let k=0;k<data.length;k++){
      i=(i+1)&0xff;
      j=(j+Sbox[i])&0xff;
      const t=Sbox[i]; Sbox[i]=Sbox[j]; Sbox[j]=t;
      out[k] = data[k] ^ Sbox[(Sbox[i]+Sbox[j])&0xff];
    }
    return out;
  }

  function concat(arrays){
    let len=0; arrays.forEach(a=>len+=a.length);
    const out = new Uint8Array(len);
    let pos=0; arrays.forEach(a=>{ out.set(a,pos); pos+=a.length; });
    return out;
  }

  function padPassword(pwd){
    const bytes = new TextEncoder().encode(pwd || "").slice(0,32);
    const out = new Uint8Array(32);
    out.set(bytes,0);
    out.set(PAD.slice(0, 32-bytes.length), bytes.length);
    return out;
  }

  function int32LE(n){
    const u = n >>> 0;
    return new Uint8Array([u&0xff,(u>>>8)&0xff,(u>>>16)&0xff,(u>>>24)&0xff]);
  }

  // Algorithm 3.3 — compute /O value (owner password == user password here)
  function computeO(ownerPwd, userPwd){
    const ownerPad = padPassword(ownerPwd || userPwd);
    const key = md5(ownerPad).slice(0,5);
    return rc4(key, padPassword(userPwd));
  }

  // Algorithm 3.2 — compute the file encryption key (revision 2, 40-bit)
  function computeEncKey(userPwd, O, P, fileId){
    const input = concat([padPassword(userPwd), O, int32LE(P), fileId]);
    return md5(input).slice(0,5);
  }

  // Algorithm 3.4 — compute /U value (revision 2)
  function computeU(encKey){
    return rc4(encKey, PAD.slice());
  }

  // Algorithm 3.1 — per-object encryption key
  function computeObjectKey(encKey, objNum, genNum){
    const extra = new Uint8Array([
      objNum & 0xff, (objNum>>>8)&0xff, (objNum>>>16)&0xff,
      genNum & 0xff, (genNum>>>8)&0xff
    ]);
    const digest = md5(concat([encKey, extra]));
    return digest.slice(0, Math.min(encKey.length+5, 16));
  }

  function toHex(bytes){
    return Array.from(bytes).map(b=>b.toString(16).padStart(2,"0")).join("");
  }

  /**
   * Builds a password-protected PDF from a list of full-page JPEG images.
   * pages: [{ jpegBytes: Uint8Array, pixelWidth, pixelHeight, widthPt, heightPt }]
   */
  function buildProtectedPdfBytes(pages, password){
    const enc = new TextEncoder();
    const chunks = [];
    let offset = 0;
    const offsets = {};
    function w(strOrBytes){
      const bytes = (typeof strOrBytes === "string") ? enc.encode(strOrBytes) : strOrBytes;
      chunks.push(bytes);
      offset += bytes.length;
    }
    function beginObj(num){ offsets[num]=offset; w(num + " 0 obj\n"); }
    function endObj(){ w("endobj\n"); }

    const catalogNum = 1, pagesNum = 2;
    let nextNum = 3;
    const pageObjs = pages.map(()=> ({ page: nextNum++, img: nextNum++, content: nextNum++ }));
    const encryptNum = nextNum++;
    const maxNum = nextNum - 1;

    const fileId = crypto.getRandomValues(new Uint8Array(16));
    const P = -4;
    const O = computeO(password, password);
    const encKey = computeEncKey(password, O, P, fileId);
    const U = computeU(encKey);

    w("%PDF-1.4\n");

    beginObj(catalogNum);
    w(`<< /Type /Catalog /Pages ${pagesNum} 0 R >>\n`);
    endObj();

    beginObj(pagesNum);
    w(`<< /Type /Pages /Kids [${pageObjs.map(p=>p.page+" 0 R").join(" ")}] /Count ${pages.length} >>\n`);
    endObj();

    pages.forEach((pg, idx)=>{
      const { page, img, content } = pageObjs[idx];

      beginObj(page);
      w(`<< /Type /Page /Parent ${pagesNum} 0 R /MediaBox [0 0 ${pg.widthPt.toFixed(2)} ${pg.heightPt.toFixed(2)}] /Resources << /XObject << /Im0 ${img} 0 R >> >> /Contents ${content} 0 R >>\n`);
      endObj();

      const imgKey = computeObjectKey(encKey, img, 0);
      const encJpeg = rc4(imgKey, pg.jpegBytes);
      beginObj(img);
      w(`<< /Type /XObject /Subtype /Image /Width ${pg.pixelWidth} /Height ${pg.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${encJpeg.length} >>\nstream\n`);
      w(encJpeg);
      w("\nendstream\n");
      endObj();

      const contentKey = computeObjectKey(encKey, content, 0);
      const contentBytes = enc.encode(`q ${pg.widthPt.toFixed(2)} 0 0 ${pg.heightPt.toFixed(2)} 0 0 cm /Im0 Do Q`);
      const encContent = rc4(contentKey, contentBytes);
      beginObj(content);
      w(`<< /Length ${encContent.length} >>\nstream\n`);
      w(encContent);
      w("\nendstream\n");
      endObj();
    });

    beginObj(encryptNum);
    w(`<< /Filter /Standard /V 1 /R 2 /O <${toHex(O)}> /U <${toHex(U)}> /P ${P} >>\n`);
    endObj();

    const xrefOffset = offset;
    w(`xref\n0 ${maxNum+1}\n`);
    w("0000000000 65535 f \n");
    for(let n=1;n<=maxNum;n++){
      w(String(offsets[n]).padStart(10,"0") + " 00000 n \n");
    }
    w(`trailer\n<< /Size ${maxNum+1} /Root ${catalogNum} 0 R /Encrypt ${encryptNum} 0 R /ID [<${toHex(fileId)}> <${toHex(fileId)}>] >>\nstartxref\n${xrefOffset}\n%%EOF`);

    let total=0; chunks.forEach(c=>total+=c.length);
    const out = new Uint8Array(total);
    let pos=0; chunks.forEach(c=>{ out.set(c,pos); pos+=c.length; });
    return out;
  }

  return { md5, rc4, computeO, computeEncKey, computeU, computeObjectKey, buildProtectedPdfBytes, toHex };
})();
