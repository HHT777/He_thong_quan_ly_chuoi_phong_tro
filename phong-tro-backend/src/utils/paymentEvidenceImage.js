const { inflateSync } = require("node:zlib");

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 16_000_000;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const depthByColor = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const validSize = (width, height) => width > 0 && height > 0 && width * height <= MAX_PIXELS;
const crcTable = Array.from({ length: 256 }, (_, byte) => {
  for (let i = 0; i < 8; i++) byte = (byte >>> 1) ^ ((byte & 1) ? 0xedb88320 : 0);
  return byte >>> 0;
});
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}

function validPng(bytes) {
  let width, height, depth, color, interlace, palette;
  const data = [];
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const end = offset + 12 + length;
    if (end > bytes.length || crc32(bytes.subarray(offset + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) return false;
    const type = bytes.toString("latin1", offset + 4, offset + 8);
    const chunk = bytes.subarray(offset + 8, end - 4);
    if (offset === 8) {
      if (type !== "IHDR" || length !== 13) return false;
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      [depth, color, , , interlace] = chunk.subarray(8);
      if (!validSize(width, height) || !depthByColor[color]?.includes(depth) || chunk[10] || chunk[11] || interlace > 1) return false;
    } else if (type === "IHDR") return false;
    else if (type === "PLTE") {
      if (palette || data.length || !length || length % 3 || length > 768) return false;
      palette = true;
    } else if (type === "IDAT") data.push(chunk);
    else if (type === "IEND") {
      if (length || end !== bytes.length || !data.length || (color === 3 && !palette)) return false;
      const passes = interlace ? [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]] : [[0, 0, 1, 1]];
      const rows = passes.map(([x, y, dx, dy]) => {
        const columns = Math.ceil((width - x) / dx);
        return [columns > 0 ? Math.max(0, Math.ceil((height - y) / dy)) : 0, 1 + Math.ceil(columns * channels[color] * depth / 8)];
      });
      const size = rows.reduce((total, [count, stride]) => total + count * stride, 0);
      const raw = inflateSync(Buffer.concat(data), { maxOutputLength: size });
      if (raw.length !== size) return false;
      let row = 0;
      for (const [count, stride] of rows) {
        for (let y = 0; y < count; y++, row += stride) if (raw[row] > 4) return false;
      }
      return true;
    } else if (!/^[a-z][A-Za-z]{3}$/.test(type)) return false;
    offset = end;
  }
  return false;
}

function validJpeg(bytes) {
  let frame = false, scan = false, quantization = false, huffman = false;
  let offset = 2;
  while (offset + 1 < bytes.length) {
    if (bytes[offset++] !== 255) return false;
    while (bytes[offset] === 255) offset++;
    const marker = bytes[offset++];
    if (marker === 217) return scan && offset === bytes.length;
    if (offset + 2 > bytes.length || marker < 192 || (marker >= 208 && marker <= 216)) return false;
    const length = bytes.readUInt16BE(offset);
    const end = offset + length;
    if (length < 2 || end > bytes.length) return false;
    if ([192, 193, 194].includes(marker)) {
      if (frame || length < 11 || length !== 8 + 3 * bytes[offset + 7] || !validSize(bytes.readUInt16BE(offset + 5), bytes.readUInt16BE(offset + 3))) return false;
      frame = true;
    } else if (marker === 219) quantization = length >= 67;
    else if (marker === 196) huffman = length >= 20;
    offset = end;
    if (marker !== 218) continue;
    if (!frame || !quantization || !huffman || length < 8 || length !== 6 + 2 * bytes[end - length + 2]) return false;
    while (offset + 1 < bytes.length) {
      if (bytes[offset] !== 255) offset++;
      else if (bytes[offset + 1] === 0 || (bytes[offset + 1] >= 208 && bytes[offset + 1] <= 215)) offset += 2;
      else break;
    }
    if (offset === end) return false;
    scan = true;
  }
  return false;
}

function imageMime(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 12 || bytes.length > MAX_BYTES) return null;
  try {
    if (bytes.subarray(0, 8).equals(PNG_SIGNATURE) && validPng(bytes)) return "image/png";
    if (bytes[0] === 255 && bytes[1] === 216 && validJpeg(bytes)) return "image/jpeg";
  } catch {
    // A broken compressed stream is invalid input.
  }
  return null;
}

module.exports = { imageMime, MAX_BYTES };
