const HYPARQUET = "https://cdn.jsdelivr.net/npm/hyparquet@1.14.0/src/hyparquet.js";
const files = new Map();
let library = null;

function plain(value) {
  if (typeof value === "bigint") return Number(value);
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, item] of Object.entries(value)) out[key] = plain(item);
    return out;
  }
  return value;
}

async function loadLibrary() {
  if (!library) library = import(HYPARQUET);
  return library;
}

async function open(path) {
  const url = new URL(path, document.baseURI).href;
  let entry = files.get(url);
  if (!entry) {
    const { asyncBufferFromUrl, parquetMetadataAsync } = await loadLibrary();
    const head = await fetch(url, { method: "HEAD" });
    if (!head.ok) throw new Error("fetch head failed " + head.status);
    const length = Number(head.headers.get("content-length"));
    if (!Number.isFinite(length)) throw new Error("missing content length");
    let buffer;
    if (head.headers.get("content-encoding")) {
      const res = await fetch(url);
      if (!res.ok) throw new Error("fetch failed " + res.status);
      buffer = await res.arrayBuffer();
    } else {
      buffer = await asyncBufferFromUrl({ url, byteLength: length });
    }
    entry = { buffer, metadata: await parquetMetadataAsync(buffer) };
    files.set(url, entry);
  }
  return entry;
}

export async function getMetadata(path) {
  return (await open(path)).metadata;
}

export function rowRange(metadata, column, value) {
  let rowStart = -1, rowEnd = -1, offset = 0;
  for (const group of metadata.row_groups) {
    const field = group.columns.find((c) => c.meta_data.path_in_schema.join(".") === column);
    const stats = field && field.meta_data.statistics;
    if (!stats || stats.min_value == null || stats.max_value == null ||
        value >= Number(stats.min_value) && value <= Number(stats.max_value)) {
      if (rowStart < 0) rowStart = offset;
      rowEnd = offset + Number(group.num_rows);
    }
    offset += Number(group.num_rows);
  }
  return { rowStart: Math.max(0, rowStart), rowEnd: rowEnd < 0 ? offset : rowEnd };
}

export async function readParquet(path, columns, range) {
  const entry = await open(path);
  const { parquetReadObjects } = await loadLibrary();
  const options = { file: entry.buffer, metadata: entry.metadata };
  if (columns) options.columns = columns;
  if (range) {
    if (range.rowStart != null) options.rowStart = range.rowStart;
    if (range.rowEnd != null) options.rowEnd = range.rowEnd;
  }
  return plain(await parquetReadObjects(options));
}
