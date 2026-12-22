/* Offline Ledgerline reader. No extraction to disk or remote requests. */
(() => {
  "use strict";
  const MiB = 1024 * 1024;
  const allowed = /^(?:(invoices|ar_aging|customers|contacts|tickets|payments|contracts)\.csv|(collections_policy|collections|processes)\.md)$/i;
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  const retry = "Extract the ZIP and select its CSV and Markdown files together.";
  const check = (ok, msg = "Incomplete or invalid ZIP. " + retry) => {
    if (!ok) throw new Error(msg);
  };

  function parseCSV(text, filename) {
    // Keep IDs, money and dates as strings. Only headers are normalized.
    let headers, row = [], field = "", quoted = false, closed = false;
    const records = [];
    function endField() {
      row.push(field);
      field = "";
      closed = false;
      check(row.length <= 256, filename + " has too many columns.");
    }
    function endRow() {
      endField();
      const fields = row;
      row = [];
      if (fields.every(v => !v.trim())) return;
      if (!headers) {
        headers = fields.map(h => h.trim().replace(/([a-z0-9])([A-Z])/g, "$1_$2")
          .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""));
        check(headers.every(Boolean) && new Set(headers).size === headers.length,
          filename + " has blank or duplicate column names.");
        return;
      }
      check(fields.length === headers.length,
        filename + " has an inconsistent column count at data record " + (records.length + 1) + ".");
      check(records.length < 100000 && (records.length + 1) * headers.length <= 1500000,
        filename + " contains too many rows or cells.");
      const record = {};
      headers.forEach((h, i) => { record[h] = fields[i]; });
      records.push(record);
    }
    text = text.replace(/^\uFEFF/, "");
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') field += c;
        else if (text[i + 1] === '"') { field += '"'; i++; }
        else { quoted = false; closed = true; }
      } else if (c === ",") endField();
      else if (c === "\r" || c === "\n") {
        endRow();
        if (c === "\r" && text[i + 1] === "\n") i++;
      } else if (closed) {
        check(c === " " || c === "\t", filename + " has text after a closing quote.");
      } else if (!field && c === '"') quoted = true;
      else field += c;
      if (field.length > MiB) throw new Error(filename + " contains a field over 1 MiB.");
    }
    check(!quoted, filename + " has an unclosed quote.");
    if (field || closed || row.length) endRow();
    check(headers, filename + " has no header.");
    return records;
  }

  const crcTable = Uint32Array.from({length: 256}, (_, n) => {
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
    return n;
  });
  function crc32(bytes) {
    let n = -1;
    for (const b of bytes) n = (n >>> 8) ^ crcTable[(n ^ b) & 255];
    return (n ^ -1) >>> 0;
  }

  async function inflate(packed, size) {
    let stream;
    try { stream = new DecompressionStream("deflate-raw"); }
    catch { throw new Error("This browser cannot open a compressed ZIP. " + retry); }
    const reader = new Blob([packed]).stream().pipeThrough(stream).getReader();
    const result = new Uint8Array(size);
    let offset = 0;
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        if (offset + value.byteLength > size) {
          await reader.cancel();
          throw new Error();
        }
        result.set(value, offset);
        offset += value.byteLength;
      }
    } catch { throw new Error("ZIP decompression failed. " + retry); }
    check(offset === size);
    return result;
  }

  // Use the central directory so archives with streaming data descriptors work.
  async function readZip(file, take) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const view = new DataView(bytes.buffer);
    const u16 = i => view.getUint16(i, true), u32 = i => view.getUint32(i, true);
    const start = Math.max(0, bytes.length - 65557);
    let end = bytes.length - 22;
    while (end >= start && (u32(end) !== 0x06054b50 || end + 22 + u16(end + 20) !== bytes.length)) end--;
    check(end >= start);
    const count = u16(end + 10), directory = u32(end + 16);
    check(!u32(end + 4) && count === u16(end + 8) && count <= 1024,
      "Expected a single standard ZIP with at most 1,024 entries. " + retry);
    check(directory + u32(end + 12) === end);
    let p = directory;
    for (let i = 0; i < count; i++) {
      check(p + 46 <= end && u32(p) === 0x02014b50);
      const flags = u16(p + 8), method = u16(p + 10), checksum = u32(p + 16);
      const packedSize = u32(p + 20), size = u32(p + 24), local = u32(p + 42);
      const nameEnd = p + 46 + u16(p + 28);
      const next = nameEnd + u16(p + 30) + u16(p + 32);
      check(next <= end);
      const path = new TextDecoder().decode(bytes.subarray(p + 46, nameEnd));
      await take(path, size, async () => {
        check(!(flags & 1) && (method === 0 || method === 8),
          "Only unencrypted ZIPs with stored or deflated files are supported. " + retry);
        check(local + 30 <= directory && u32(local) === 0x04034b50 && u16(local + 8) === method);
        const data = local + 30 + u16(local + 26) + u16(local + 28);
        check(data + packedSize <= directory);
        const packed = bytes.subarray(data, data + packedSize);
        const raw = method === 0 ? packed : await inflate(packed, size);
        check(raw.length === size && crc32(raw) === checksum, "File checksum failed. Download a fresh ZIP.");
        return raw;
      });
      p = next;
    }
    check(p === end);
  }

  async function read(files) {
    const result = {};
    let expanded = 0, archives = 0;
    async function take(path, size, getBytes) {
      const parts = path.replace(/\\/g, "/").split("/");
      const filename = parts.pop().toLowerCase();
      if (parts.includes("__MACOSX") || parts.includes("..") || !allowed.test(filename)) return;
      const key = filename.split(".")[0];
      check(!(key in result), "Found multiple copies of " + filename + ". Select one data room.");
      expanded += size;
      check(size <= 16 * MiB && expanded <= 48 * MiB, "Import exceeds 16 MiB per file or 48 MiB in total.");
      const bytes = await getBytes();
      let text;
      try { text = utf8.decode(bytes); }
      catch { throw new Error(filename + " must be UTF-8 encoded."); }
      result[key] = filename.endsWith(".csv") ? parseCSV(text, filename) : text;
    }
    const list = Array.from(files || []);
    check(list.length <= 1024, "Select only the Ledgerline folder or ZIP.");
    for (const file of list) {
      if (/\.zip$/i.test(file.name)) {
        check(++archives <= 1 && file.size <= 32 * MiB, "Select one ZIP, up to 32 MiB.");
        await readZip(file, take);
      } else {
        await take(file.webkitRelativePath || file.name, file.size, async () => new Uint8Array(await file.arrayBuffer()));
      }
    }
    check(Object.keys(result).length, "No matching Ledgerline files found. Select the data room ZIP or its CSV files.");
    return result;
  }
  globalThis.RoomIO = Object.freeze({ read });
})();
