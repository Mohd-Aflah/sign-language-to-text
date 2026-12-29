// Reads the arrays in a NumPy .npz file. Copyright (c) 2026 Mohammed Aflah. MIT Licence.
import zlib from 'node:zlib';
const KINDS = { '|u1': Uint8Array, '|b1': Uint8Array, '<i2': Int16Array };
function array(bytes) {
  const start = 10 + bytes.readUInt16LE(8),
    header = bytes.toString('latin1', 10, start),
    kind = /'descr': '([^']+)'/.exec(header)[1];
  return new KINDS[kind](new Uint8Array(bytes.subarray(start)).buffer);
}
/** Follows the list at the end of the zip file, and unpacks every entry. */
export function readNpz(file) {
  const end = file.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1')),
    out = {};
  let at = file.readUInt32LE(end + 16);
  for (let n = file.readUInt16LE(end + 10); n > 0; n--) {
    const size = file.readUInt32LE(at + 20),
      nameSize = file.readUInt16LE(at + 28),
      local = file.readUInt32LE(at + 42),
      name = file.toString('utf8', at + 46, at + 46 + nameSize),
      data = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
    out[name.replace('.npy', '')] = array(zlib.inflateRawSync(file.subarray(data, data + size)));
    at += 46 + nameSize + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
  }
  return out;
}
