
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));

    tab.classList.add('active');

    const panel = document.getElementById(tab.dataset.tab);
    if (panel) panel.classList.add('active');
  });
});

const DELIM = '###END###';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image.'));
      return;
    }

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unable to load image.'));
    };

    img.src = url;
  });
}

function imageToData(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;

  const ctx = canvas.getContext('2d');

  if (!ctx) throw new Error('Canvas is not supported.');

  ctx.drawImage(img, 0, 0);

  return {
    canvas,
    data: ctx.getImageData(0, 0, canvas.width, canvas.height)
  };
}

function strToBytes(str) {
  return new TextEncoder().encode(str);
}

function bytesToStr(bytes) {
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

function encodeMessage(imgData, message) {
  const payload = strToBytes(message + DELIM);
  const bits = [];

  for (const byte of payload) {
    for (let i = 7; i >= 0; i--) {
      bits.push((byte >> i) & 1);
    }
  }

  const pixels = imgData.data;
  const capacity = imgData.width * imgData.height * 3;

  if (bits.length > capacity) {
    throw new Error('Message too long for this image.');
  }

  let bitIndex = 0;

  // Use RGB channels only, skipping alpha.
  for (let i = 0; i < pixels.length && bitIndex < bits.length; i += 4) {
    for (let channel = 0; channel < 3 && bitIndex < bits.length; channel++) {
      pixels[i + channel] =
        (pixels[i + channel] & 0xFE) | bits[bitIndex];

      bitIndex++;
    }
  }

  return imgData;
}

function decodeMessage(imgData) {
  const pixels = imgData.data;
  const delimiter = strToBytes(DELIM);

  let buffer = 0;
  let bufferLength = 0;
  const output = [];

  for (let i = 0; i < pixels.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) {
      const bit = pixels[i + channel] & 1;

      buffer = (buffer << 1) | bit;
      bufferLength++;

      if (bufferLength === 8) {
        output.push(buffer);
        buffer = 0;
        bufferLength = 0;

        if (output.length >= delimiter.length) {
          const start = output.length - delimiter.length;

          let found = true;

          for (let j = 0; j < delimiter.length; j++) {
            if (output[start + j] !== delimiter[j]) {
              found = false;
              break;
            }
          }

          if (found) {
            return bytesToStr(
              new Uint8Array(output.slice(0, start))
            );
          }
        }
      }
    }
  }

  throw new Error('No hidden message found in this image.');
}

// ENCODING

let coverImgEl = null;

const coverInput = document.getElementById('coverImg');
const coverPreview = document.getElementById('coverPreview');
const capInfo = document.getElementById('capacityInfo');
const encodeBtn = document.getElementById('encodeBtn');
const encodeStatus = document.getElementById('encodeStatus');

coverInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];

  if (!file) return;

  encodeBtn.disabled = true;
  coverImgEl = null;
  encodeStatus.className = 'status';

  try {
    coverImgEl = await loadImage(file);

    coverPreview.src = coverImgEl.src;
    coverPreview.style.display = 'block';

    const maxBytes = Math.max(
      0,
      Math.floor(
        (coverImgEl.naturalWidth * coverImgEl.naturalHeight * 3) / 8
      ) - strToBytes(DELIM).length
    );

    capInfo.textContent =
      `Image: ${coverImgEl.naturalWidth} × ${coverImgEl.naturalHeight} — Maximum message size: ${(maxBytes / 1024).toFixed(2)} KB`;

    encodeBtn.disabled = false;

  } catch (error) {
    encodeStatus.className = 'status err';
    encodeStatus.textContent = '❌ ' + error.message;
  }
});

encodeBtn.addEventListener('click', () => {
  encodeStatus.className = 'status';

  try {
    if (!coverImgEl) {
      throw new Error('Please load an image first.');
    }

    const message = document.getElementById('secretMsg').value;

    if (!message.trim()) {
      throw new Error('Message cannot be empty.');
    }

    const { canvas, data } = imageToData(coverImgEl);

    const encoded = encodeMessage(data, message);

    canvas.getContext('2d').putImageData(encoded, 0, 0);

    canvas.toBlob((blob) => {
      if (!blob) {
        encodeStatus.className = 'status err';
        encodeStatus.textContent = '❌ Failed to create image.';
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = 'stego_output.png';

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000);

      encodeStatus.className = 'status ok';
      encodeStatus.textContent = '✅ Message successfully hidden! PNG downloaded.';

    }, 'image/png');

  } catch (error) {
    encodeStatus.className = 'status err';
    encodeStatus.textContent = '❌ ' + error.message;
  }
});

// DECODING

let stegoImgEl = null;

const stegoInput = document.getElementById('stegoImg');
const stegoPreview = document.getElementById('stegoPreview');
const decodeBtn = document.getElementById('decodeBtn');
const decodeStatus = document.getElementById('decodeStatus');

stegoInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];

  if (!file) return;

  decodeBtn.disabled = true;
  stegoImgEl = null;
  decodeStatus.className = 'status';

  try {
    stegoImgEl = await loadImage(file);

    stegoPreview.src = stegoImgEl.src;
    stegoPreview.style.display = 'block';

    decodeBtn.disabled = false;

  } catch (error) {
    decodeStatus.className = 'status err';
    decodeStatus.textContent = '❌ ' + error.message;
  }
});

decodeBtn.addEventListener('click', () => {
  decodeStatus.className = 'status';

  try {
    if (!stegoImgEl) {
      throw new Error('Please load an image first.');
    }

    const { data } = imageToData(stegoImgEl);
    const message = decodeMessage(data);

    decodeStatus.className = 'status ok';

    const heading = document.createElement('strong');
    heading.textContent = '✅ Hidden message:';

    const pre = document.createElement('pre');
    pre.style.whiteSpace = 'pre-wrap';
    pre.style.margin = '8px 0 0';
    pre.textContent = message;

    decodeStatus.replaceChildren(heading, pre);

  } catch (error) {
    decodeStatus.className = 'status err';
    decodeStatus.textContent = '❌ ' + error.message;
  }
});
