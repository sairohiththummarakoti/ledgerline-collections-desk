/* node test_import.js [path/to/ledgerline-data-room.zip]   (Node 22.2+) */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
require("./import.js");
const read = globalThis.RoomIO.read;
const entry = (name, bytes) => new File([bytes], name);

// Assemble a standard ZIP entirely in memory. Include both compression methods.
function zip(entries) {
  const files = [], directory = [];
  let offset = 0;
  for (const [filename, content, method = 8] of entries) {
    const name = Buffer.from(filename), data = Buffer.from(content);
    const body = method === 8 ? zlib.deflateRawSync(data) : data;
    const local = Buffer.alloc(30), index = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(zlib.crc32(data), 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    index.writeUInt32LE(0x02014b50);
    local.copy(index, 6, 4, 30);
    index.writeUInt32LE(offset, 42);
    files.push(local, name, body);
    directory.push(index, name);
    offset += local.length + name.length + body.length;
  }
  const end = Buffer.alloc(22), central = Buffer.concat(directory);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...files, central, end]);
}

async function run() {
  const csv = '\uFEFFInvoice ID,customerName,Details,Amount\r\n001,"O’Neil, LLP","Please ""hold"".\r\nPaid.",100.00\r\n\r\n002,,Pending,';
  const expected = [
    {invoice_id:"001", customer_name:"O’Neil, LLP", details:'Please "hold".\r\nPaid.', amount:"100.00"},
    {invoice_id:"002", customer_name:"", details:"Pending", amount:""}
  ];
  const full = zip([
    ["Ledgerline/Finance/INVOICES.CSV", csv],
    ["docs/templates/collections.md", "# Reminders", 0],
    ["docs/collections_policy.md", "# Policy"],
    ["Ledgerline/People/employees.csv", "unrelated"],
    ["__MACOSX/docs/collections_policy.md", "metadata"]
  ]);
  assert.deepEqual(await read([entry("DATA.ZIP", full)]), {
    invoices: expected, collections: "# Reminders", collections_policy: "# Policy"
  });
  const plain = entry("invoices.csv", csv);
  assert.deepEqual(await read([plain, entry("unrelated.csv", "skip")]), { invoices: expected });
  const reject = (file, re) => assert.rejects(read([file]), re);
  await assert.rejects(read([plain, plain]), /multiple copies/);
  await reject(entry("payments.csv", "a,a\n1,2"), /duplicate/);
  await reject(entry("tickets.csv", 'subject\n"broken'), /unclosed/);
  await reject(entry("contacts.csv", "x,y\na"), /column count/);
  await reject(entry("other.csv", "ignored"), /No matching/);
  await reject(entry("bad.zip", full.subarray(0, -1)), /invalid ZIP/);
  await reject(entry("bad.zip", zip([["customers.csv", "id", 12]])), /supported/);
  await reject({name:"huge.zip", size:33 * 1024 * 1024}, /32 MiB/);
  const corrupt = zip([["tickets.csv", "subject\nHello", 0]]);
  corrupt[30 + "tickets.csv".length] ^= 1;
  await reject(entry("bad.zip", corrupt), /checksum/);
  console.log("Importer checks passed (plain CSV, ZIP, data integrity and limits).");

  const archive = process.argv[2] || path.resolve(__dirname, "../upload/ledgerline-data-room.zip");
  if (!process.argv[2] && !fs.existsSync(archive)) {
    console.log("Optional real ZIP check skipped. Pass the original challenge ZIP as an argument.");
    return;
  }
  const room = await read([entry("data.zip", fs.readFileSync(archive))]);
  const counts = {customers:508, contacts:967, contracts:1757, invoices:6062, payments:5808, ar_aging:117, tickets:1041};
  assert.equal(Object.keys(room).length, 10);
  for (const [key, count] of Object.entries(counts)) assert.equal(room[key].length, count, key);
  for (const key of ["collections", "collections_policy", "processes"]) assert.ok(room[key].trim());
  assert.ok(room.ar_aging.every(r => r.invoice_id && r.customer_id && r.amount));
  console.log("Original Ledgerline archive verified. All seven record counts match. Three documents present.");
}
run().catch(err => { console.error(err); process.exitCode = 1; });
