
import { useRef, useState } from "react";
import "./App.css";

const MAGIC = [83, 84, 71, 49]; // STG1

function encodeMessage(image, message) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  ctx.drawImage(image, 0, 0);

  const imageData = ctx.getImageData(
    0, 0, canvas.width, canvas.height
  );

  const messageBytes = new TextEncoder().encode(message);

  // Header: 4-byte magic + 4-byte message length
  const header = new Uint8Array(8 + messageBytes.length);
  header.set(MAGIC, 0);

  const length = messageBytes.length;
  header[4] = (length >>> 24) & 255;
  header[5] = (length >>> 16) & 255;
  header[6] = (length >>> 8) & 255;
  header[7] = length & 255;
  header.set(messageBytes, 8);

  const pixels = imageData.data;
  const capacity = Math.floor((pixels.length / 4) * 3);

  if (header.length * 8 > capacity) {
    throw new Error("Message is too large for this image. Use a larger image or shorter message.");
  }

  let bitIndex = 0;

  for (let i = 0; i < pixels.length && bitIndex < header.length * 8; i++) {
    if (i % 4 === 3) continue;

    const byte = header[Math.floor(bitIndex / 8)];
    const bit = (byte >> (7 - (bitIndex % 8))) & 1;

    pixels[i] = (pixels[i] & 254) | bit;
    bitIndex++;
  }

  ctx.putImageData(imageData, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not create the encoded image."));
    }, "image/png");
  });
}

function decodeMessage(image) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  ctx.drawImage(image, 0, 0);

  const pixels = ctx.getImageData(
    0, 0, canvas.width, canvas.height
  ).data;

  let bitIndex = 0;

  function readByte() {
    let value = 0;

    for (let bit = 0; bit < 8; bit++) {
      while (bitIndex % 4 === 3) bitIndex++;

      const pixel = pixels[bitIndex++];
      value = (value << 1) | (pixel & 1);
    }

    return value;
  }

  const magic = Array.from({ length: 4 }, readByte);

  if (!MAGIC.every((value, i) => magic[i] === value)) {
    throw new Error("No Stegano Studio message was found in this image.");
  }

  const length =
    (readByte() * 16777216) +
    (readByte() * 65536) +
    (readByte() * 256) +
    readByte();

  const maxCapacity = Math.floor((pixels.length / 4) * 3);
  if (length > Math.floor(maxCapacity / 8) - 8) {
    throw new Error("Invalid or corrupted hidden message.");
  }

  const bytes = new Uint8Array(length);

  for (let i = 0; i < length; i++) {
    bytes[i] = readByte();
  }

  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Unable to load image."));
    };

    image.src = url;
  });
}

function App() {
  const [activeTab, setActiveTab] = useState("hide");
  const [imageFile, setImageFile] = useState(null);
  const [message, setMessage] = useState("");
  const [extracted, setExtracted] = useState("");
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const inputRef = useRef(null);

  function resetMessages() {
    setError("");
    setSuccess("");
  }

  function handleFile(file) {
    if (!file) return;

    resetMessages();
    setImageFile(file);
    setExtracted("");

    if (preview) URL.revokeObjectURL(preview);

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    setPreview(URL.createObjectURL(file));
  }

  async function handleEncode() {
    if (!imageFile || !message.trim()) {
      setError("Please select an image and enter a message.");
      return;
    }

    setLoading(true);
    resetMessages();

    try {
      const image = await loadImage(imageFile);
      const blob = await encodeMessage(image, message);

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "stegano-secret.png";
      link.click();

      URL.revokeObjectURL(url);

      setSuccess("Your secret message has been embedded successfully!");
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDecode() {
    if (!imageFile) {
      setError("Please upload an encoded image first.");
      return;
    }

    setLoading(true);
    resetMessages();
    setExtracted("");

    try {
      const image = await loadImage(imageFile);
      const result = decodeMessage(image);

      setExtracted(result);
      setSuccess("Secret message extracted successfully!");
    } catch (err) {
      setError(err.message || "Unable to extract message.");
    } finally {
      setLoading(false);
    }
  }

  function copyMessage() {
    navigator.clipboard.writeText(extracted);
    setSuccess("Message copied to clipboard!");
  }

  function switchTab(tab) {
    setActiveTab(tab);
    setImageFile(null);
    setExtracted("");
    setPreview("");
    setMessage("");
    resetMessages();

    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="app">
      <nav className="navbar">
        <a href="#" className="logo">
          <span className="logo-icon">◈</span>
          STEGANO<span>STUDIO</span>
        </a>

        <div className="nav-right">
          <span className="online-dot"></span>
          LOCAL PROCESSING
        </div>
      </nav>

      <main className="container">
        <section className="hero">
          <div className="hero-tag">◆ SECURE YOUR SECRETS</div>

          <h1>
            Hide in <span>Plain Sight.</span>
          </h1>

          <p>
            Embed secret messages inside ordinary images.
            No uploads, no servers, just privacy.
          </p>
        </section>

        <section className="workspace">
          <div className="tabs">
            <button
              className={activeTab === "hide" ? "tab active" : "tab"}
              onClick={() => switchTab("hide")}
            >
              ◈ Hide Message
            </button>

            <button
              className={activeTab === "extract" ? "tab active" : "tab"}
              onClick={() => switchTab("extract")}
            >
              ◎ Extract Message
            </button>
          </div>

          <div className="workspace-body">
            <div className="section-heading">
              <div>
                <h2>
                  {activeTab === "hide"
                    ? "Encode your message"
                    : "Decode your image"}
                </h2>

                <p>
                  {activeTab === "hide"
                    ? "Select an image and enter your secret message."
                    : "Upload an encoded PNG to reveal its hidden message."}
                </p>
              </div>

              <span className="step-badge">
                STEP {activeTab === "hide" ? "01" : "02"}
              </span>
            </div>

            <div
              className="upload-box"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFile(e.dataTransfer.files[0]);
              }}
            >
              {preview ? (
                <div className="preview-area">
                  <img src={preview} alt="Selected image" />
                  <div>
                    <strong>{imageFile?.name}</strong>
                    <p>Click to change image</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="upload-icon">⇧</div>
                  <h3>Drop your image here</h3>
                  <p>or click to browse files</p>
                  <span>PNG, JPG, WEBP supported</span>
                </>
              )}

              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => handleFile(e.target.files[0])}
              />
            </div>

            {activeTab === "hide" && (
              <div className="message-area">
                <div className="field-header">
                  <label>YOUR SECRET MESSAGE</label>
                  <span>{new TextEncoder().encode(message).length} bytes</span>
                </div>

                <textarea
                  placeholder="Type your secret message here..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={100000}
                />

                <button
                  className="primary-btn"
                  onClick={handleEncode}
                  disabled={loading}
                >
                  {loading ? "Processing..." : "◈  Encode & Download PNG"}
                </button>
              </div>
            )}

            {activeTab === "extract" && (
              <div className="message-area">
                <label>EXTRACTED MESSAGE</label>

                <div className="result-box">
                  {extracted || "Your extracted message will appear here..."}
                </div>

                <div className="button-row">
                  <button
                    className="primary-btn"
                    onClick={handleDecode}
                    disabled={loading}
                  >
                    {loading ? "Processing..." : "◎  Extract Message"}
                  </button>

                  <button
                    className="secondary-btn"
                    onClick={copyMessage}
                    disabled={!extracted}
                  >
                    Copy
                  </button>
                </div>
              </div>
            )}

            {error && <div className="alert error">⚠ {error}</div>}
            {success && <div className="alert success">✓ {success}</div>}
          </div>
        </section>

        <section className="features">
          <div className="feature-card">
            <span>🔒</span>
            <h3>100% Private</h3>
            <p>Your images never leave your browser.</p>
          </div>

          <div className="feature-card">
            <span>⚡</span>
            <h3>Instant Encoding</h3>
            <p>Hide and extract messages in seconds.</p>
          </div>

          <div className="feature-card">
            <span>◈</span>
            <h3>LSB Technology</h3>
            <p>Uses pixel-level bit manipulation.</p>
          </div>
        </section>

        <footer>
          <p>STEGANO STUDIO © 2026</p>
          <p>BUILT FOR PRIVACY · POWERED BY REACT</p>
        </footer>
      </main>
    </div>
  );
}

export default App;
