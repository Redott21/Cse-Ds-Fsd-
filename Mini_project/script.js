// /* ---------- Tabs ---------- */
// document.querySelectorAll('.tab').forEach(t => {
//   t.onclick = () => {
//     document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
//     document.querySelectorAll('.panel').forEach(x => x.classList.remove('active'));
//     t.classList.add('active');
//     document.getElementById(t.dataset.tab).classList.add('active');
//   };
// });

// /* ---------- Helpers ---------- */
// const DELIM = '###END###'; // message terminator

// function loadImage(file) {
//   return new Promise((res, rej) => {
//     const img = new Image();
//     img.onload = () => res(img);
//     img.onerror = rej;
//     img.src = URL.createObjectURL(file);
//   });
// }

// function imageToData(img) {
//   const c = document.createElement('canvas');
//   c.width = img.naturalWidth; 
//   c.height = img.naturalHeight;
//   const ctx = c.getContext('2d');
//   ctx.drawImage(img, 0, 0);
//   return { canvas: c, data: ctx.getImageData(0, 0, c.width, c.height) };
// }

// function strToBytes(str) {
//   return new TextEncoder().encode(str);
// }

// function bytesToStr(bytes) {
//   return new TextDecoder().decode(bytes);
// }

// /* Encode message into LSB of RGB channels */
// function encodeMessage(imgData, msg) {
//   const payload = strToBytes(msg + DELIM);
//   // Build bit array
//   const bits = [];
//   for (const b of payload) {
//     for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1);
//   }
//   const capacity = imgData.data.length; // 1 bit per channel sample
//   if (bits.length > capacity) throw new Error('Message too long for this image.');

//   const d = imgData.data;
//   for (let i = 0; i < bits.length; i++) {
//     d[i] = (d[i] & 0xFE) | bits[i];
//   }
//   return imgData;
// }

// /* Decode LSB into message */
// function decodeMessage(imgData) {
//   const d = imgData.data;
//   const delimBits = [];
//   for (const b of strToBytes(DELIM)) {
//     for (let i = 7; i >= 0; i--) delimBits.push((b >> i) & 1);
//   }

//   const out = [];
//   let buf = 0, bufLen = 0;
//   const recent = [];

//   for (let i = 0; i < d.length; i++) {
//     const bit = d[i] & 1;
//     buf = (buf << 1) | bit;
//     bufLen++;
//     recent.push(bit);

//     if (bufLen === 8) {
//       out.push(buf);
//       buf = 0; bufLen = 0;
//       // check delimiter
//       if (recent.length >= delimBits.length) {
//         const tail = recent.slice(-delimBits.length);
//         if (tail.every((v, idx) => v === delimBits[idx])) {
//           // remove delimiter bytes
//           const delimBytes = strToBytes(DELIM).length;
//           const msgBytes = new Uint8Array(out.slice(0, out.length - delimBytes));
//           return bytesToStr(msgBytes);
//         }
//       }
//     }
//   }
//   throw new Error('No hidden message found in this image.');
// }

// /* ---------- Encode UI ---------- */
// let coverImgEl = null;
// const coverInput = document.getElementById('coverImg');
// const coverPreview = document.getElementById('coverPreview');
// const capInfo = document.getElementById('capacityInfo');
// const encodeBtn = document.getElementById('encodeBtn');
// const encodeStatus = document.getElementById('encodeStatus');

// coverInput.onchange = async (e) => {
//   const f = e.target.files[0]; if (!f) return;
//   coverImgEl = await loadImage(f);
//   coverPreview.src = coverImgEl.src;
//   coverPreview.style.display = 'block';
//   const maxBytes = Math.floor((coverImgEl.naturalWidth * coverImgEl.naturalHeight * 3) / 8);
//   capInfo.textContent = `Image: ${coverImgEl.naturalWidth}×${coverImgEl.naturalHeight} — max ~${(maxBytes/1024).toFixed(1)} KB`;
//   encodeBtn.disabled = false;
// };

// encodeBtn.onclick = () => {
//   encodeStatus.className = 'status';
//   try {
//     if (!coverImgEl) throw new Error('Load an image first.');
//     const msg = document.getElementById('secretMsg').value;
//     if (!msg) throw new Error('Message is empty.');
//     const { canvas, data } = imageToData(coverImgEl);
//     const encoded = encodeMessage(data, msg);
//     canvas.getContext('2d').putImageData(encoded, 0, 0);
//     canvas.toBlob(blob => {
//       const a = document.createElement('a');
//       a.href = URL.createObjectURL(blob);
//       a.download = 'stego_output.png';
//       a.click();
//       encodeStatus.className = 'status ok';
//       encodeStatus.textContent = '✅ Message hidden! PNG downloaded.';
//     }, 'image/png');
//   } catch (err) {
//     encodeStatus.className = 'status err';
//     encodeStatus.textContent = '❌ ' + err.message;
//   }
// };

// /* ---------- Decode UI ---------- */
// let stegoImgEl = null;
// const stegoInput = document.getElementById('stegoImg');
// const stegoPreview = document.getElementById('stegoPreview');
// const decodeBtn = document.getElementById('decodeBtn');
// const decodeStatus = document.getElementById('decodeStatus');

// stegoInput.onchange = async (e) => {
//   const f = e.target.files[0]; if (!f) return;
//   stegoImgEl = await loadImage(f);
//   stegoPreview.src = stegoImgEl.src;
//   stegoPreview.style.display = 'block';
//   decodeBtn.disabled = false;
// };

// decodeBtn.onclick = () => {
//   decodeStatus.className = 'status';
//   try {
//     if (!stegoImgEl) throw new Error('Load an image first.');
//     const { data } = imageToData(stegoImgEl);
//     const msg = decodeMessage(data);
//     decodeStatus.className = 'status ok';
//     decodeStatus.innerHTML = '✅ <b>Hidden message:</b><br><pre style="white-space:pre-wrap;margin:8px 0 0;">' +
//       msg.replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])) + '</pre>';
//   } catch (err) {
//     decodeStatus.className = 'status err';
//     decodeStatus.textContent = '❌ ' + err.message;
//   }
// };