// CRC32 table
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c;
  }
  return table;
})();

function crc32(buf: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  path: string;
  data: Uint8Array;
}

export function createZip(entries: ZipEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const fileRecords: {
    entry: ZipEntry;
    offset: number;
    crc: number;
    nameBuf: Uint8Array;
  }[] = [];

  let totalLocalSize = 0;
  for (const entry of entries) {
    const nameBuf = encoder.encode(entry.path);
    const crc = crc32(entry.data);
    fileRecords.push({
      entry,
      offset: totalLocalSize,
      crc,
      nameBuf,
    });
    // 30 bytes local header + name length + data length
    totalLocalSize += 30 + nameBuf.length + entry.data.length;
  }

  let totalCdSize = 0;
  for (const rec of fileRecords) {
    // 46 bytes central directory header + name length
    totalCdSize += 46 + rec.nameBuf.length;
  }

  const endCdSize = 22;
  const out = new Uint8Array(totalLocalSize + totalCdSize + endCdSize);
  const view = new DataView(out.buffer);

  // Write local file headers and data
  let pos = 0;
  for (const rec of fileRecords) {
    view.setUint32(pos, 0x04034b50, true); // Local file header signature
    view.setUint16(pos + 4, 20, true); // Version needed (2.0)
    view.setUint16(pos + 6, 0, true); // General purpose bit flag
    view.setUint16(pos + 8, 0, true); // Compression method (0 = store)
    view.setUint16(pos + 10, 0, true); // File last mod time
    view.setUint16(pos + 12, 0, true); // File last mod date
    view.setUint32(pos + 14, rec.crc, true); // CRC-32
    view.setUint32(pos + 18, rec.entry.data.length, true); // Compressed size
    view.setUint32(pos + 22, rec.entry.data.length, true); // Uncompressed size
    view.setUint16(pos + 26, rec.nameBuf.length, true); // File name length
    view.setUint16(pos + 28, 0, true); // Extra field length
    pos += 30;

    out.set(rec.nameBuf, pos);
    pos += rec.nameBuf.length;

    out.set(rec.entry.data, pos);
    pos += rec.entry.data.length;
  }

  const cdOffset = pos;

  // Write central directory headers
  for (const rec of fileRecords) {
    view.setUint32(pos, 0x02014b50, true); // Central directory header signature
    view.setUint16(pos + 4, 20, true); // Version made by
    view.setUint16(pos + 6, 20, true); // Version needed
    view.setUint16(pos + 8, 0, true); // General purpose bit flag
    view.setUint16(pos + 10, 0, true); // Compression method (0 = store)
    view.setUint16(pos + 12, 0, true); // File last mod time
    view.setUint16(pos + 14, 0, true); // File last mod date
    view.setUint32(pos + 16, rec.crc, true); // CRC-32
    view.setUint32(pos + 20, rec.entry.data.length, true); // Compressed size
    view.setUint32(pos + 24, rec.entry.data.length, true); // Uncompressed size
    view.setUint16(pos + 28, rec.nameBuf.length, true); // File name length
    view.setUint16(pos + 30, 0, true); // Extra field length
    view.setUint16(pos + 32, 0, true); // File comment length
    view.setUint16(pos + 34, 0, true); // Disk number start
    view.setUint16(pos + 36, 0, true); // Internal file attributes
    view.setUint32(pos + 38, 0, true); // External file attributes
    view.setUint32(pos + 42, rec.offset, true); // Relative offset of local header
    pos += 46;

    out.set(rec.nameBuf, pos);
    pos += rec.nameBuf.length;
  }

  // End of central directory record
  view.setUint32(pos, 0x06054b50, true); // EOCD signature
  view.setUint16(pos + 4, 0, true); // Number of this disk
  view.setUint16(pos + 6, 0, true); // Disk where CD starts
  view.setUint16(pos + 8, fileRecords.length, true); // Number of CD records on this disk
  view.setUint16(pos + 10, fileRecords.length, true); // Total number of CD records
  view.setUint32(pos + 12, totalCdSize, true); // Size of central directory
  view.setUint32(pos + 16, cdOffset, true); // Offset of CD start
  view.setUint16(pos + 20, 0, true); // Comment length

  return out;
}

async function inflateEntry(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  writer.write(data as any);
  writer.close();
  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const res = await reader.read();
    if (res.done) break;
    if (res.value) chunks.push(res.value);
  }
  const out = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

export async function parseZipEntries(buffer: ArrayBuffer | Uint8Array): Promise<Record<string, Uint8Array>> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const entries: Record<string, Uint8Array> = {};
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = 0;

  while (pos < bytes.length - 30) {
    const sig = view.getUint32(pos, true);
    if (sig !== 0x04034b50) {
      break;
    }
    const compression = view.getUint16(pos + 8, true);
    const compSize = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);

    const nameBuf = bytes.subarray(pos + 30, pos + 30 + nameLen);
    const name = new TextDecoder().decode(nameBuf);
    const dataOffset = pos + 30 + nameLen + extraLen;
    const compData = bytes.subarray(dataOffset, dataOffset + compSize);

    if (compression === 0) {
      entries[name] = compData;
    } else if (compression === 8 && typeof DecompressionStream !== "undefined") {
      try {
        entries[name] = await inflateEntry(compData);
      } catch (_e) {
        // Skip unparseable
      }
    }
    pos = dataOffset + compSize;
  }
  return entries;
}

