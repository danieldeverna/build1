import { inflateRawSync } from "node:zlib";
import { createHash } from "node:crypto";
export type ImportRow = {
  sheet: string;
  row: number;
  kind: "contact" | "application" | "firm" | "review" | "header";
  values: Record<string, string>;
  mapped: Record<string, string>;
  warning: string;
};
export type ImportPreview = {
  name: string;
  fingerprint: string;
  rows: ImportRow[];
  sheets: string[];
};
const aliases: Record<string, string> = {
  name: "name",
  fullname: "name",
  contact: "name",
  contactname: "name",
  person: "name",
  firstname: "firstName",
  lastname: "lastName",
  company: "firm",
  firm: "firm",
  bank: "firm",
  organization: "firm",
  employer: "firm",
  companyname: "firm",
  firmname: "firm",
  email: "email",
  emailaddress: "email",
  contactemail: "email",
  industry: "industry",
  sector: "industry",
  category: "industry",
  type: "industry",
  group: "group",
  coverage: "group",
  coveragegroup: "group",
  productgroup: "group",
  division: "group",
  team: "group",
  businessunit: "group",
  title: "role",
  role: "role",
  position: "role",
  jobtitle: "role",
  seniority: "role",
  office: "office",
  location: "office",
  city: "office",
  linkedin: "profileUrl",
  linkedinurl: "profileUrl",
  linkedinprofile: "profileUrl",
  status: "stage",
  connectionstatus: "stage",
  applicationstatus: "stage",
  notes: "notes",
  note: "notes",
  comments: "notes",
  connection: "notes",
  relationship: "notes",
  background: "background",
  deadline: "deadline",
  applicationdeadline: "deadline",
  duedate: "deadline",
  program: "program",
  application: "program",
  programname: "program",
  opportunity: "program",
  link: "url",
  url: "url",
  applicationlink: "url",
  posting: "url",
  website: "website",
  cycle: "cycle",
  year: "cycle",
  internshipyear: "cycle",
  priority: "priority",
  followupdate: "nextDate",
  nextaction: "nextStep"
};
const cleanHeader = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
function entity(s: string) {
  return s.replace(/&#x([0-9a-f]+);|&#(\d+);|&(amp|lt|gt|quot|apos);/gi, (_, hex, dec, named) => hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ({
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'"
  } as Record<string, string>)[named.toLowerCase()]);
}
function attr(s: string, key: string) {
  return entity(new RegExp(`\\b${key}=["']([^"']*)["']`).exec(s)?.[1] ?? "");
}
function xmlText(s: string) {
  return [...s.matchAll(/<(?:\w+:)?t\b[^>]*>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m => entity(m[1])).join("");
}

// Read the ZIP central directory so data descriptors and normal Office compression are supported.
export function unzipWorkbook(input: Buffer) {
  if (input.length > 15_000_000) throw new Error("Workbook must be under 15 MB.");
  let end = -1;
  for (let i = input.length - 22; i >= Math.max(0, input.length - 65_557); i--) if (input.readUInt32LE(i) === 0x06054b50) {
    end = i;
    break;
  }
  if (end < 0) throw new Error("That file is not a valid XLSX workbook.");
  const entries = input.readUInt16LE(end + 10);
  let offset = input.readUInt32LE(end + 16);
  let expanded = 0;
  const files = new Map<string, string>();
  if (entries > 5000) throw new Error("Workbook has too many archive entries.");
  for (let i = 0; i < entries; i++) {
    if (offset + 46 > input.length || input.readUInt32LE(offset) !== 0x02014b50) throw new Error("Workbook archive is damaged.");
    const flags = input.readUInt16LE(offset + 8),
      compression = input.readUInt16LE(offset + 10),
      size = input.readUInt32LE(offset + 20),
      uncompressed = input.readUInt32LE(offset + 24),
      nameLength = input.readUInt16LE(offset + 28),
      extra = input.readUInt16LE(offset + 30),
      comment = input.readUInt16LE(offset + 32),
      local = input.readUInt32LE(offset + 42);
    const name = input.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    offset += 46 + nameLength + extra + comment;
    if (flags & 1) throw new Error("Open and save a copy without password protection before importing.");
    if (!name.endsWith(".xml") && !name.endsWith(".rels")) continue;
    expanded += uncompressed;
    if (expanded > 60_000_000 || uncompressed > 30_000_000) throw new Error("Expanded workbook is too large.");
    if (local + 30 > input.length || input.readUInt32LE(local) !== 0x04034b50) throw new Error("Workbook archive entry is damaged.");
    const start = local + 30 + input.readUInt16LE(local + 26) + input.readUInt16LE(local + 28);
    if (start + size > input.length) throw new Error("Workbook archive is truncated.");
    const compressed = input.subarray(start, start + size);
    const data = compression === 0 ? compressed : compression === 8 ? inflateRawSync(compressed, {
      maxOutputLength: 30_000_000
    }) : null;
    if (!data) throw new Error("Unsupported workbook compression.");
    if (data.length !== uncompressed) throw new Error("Workbook archive size does not match its directory.");
    files.set(name, data.toString("utf8"));
  }
  return files;
}
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted) throw new Error("CSV has an unclosed quoted field.");
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
function stageSheet(sheet: string, raw: {
  row: number;
  cells: Record<string, string>;
}[]): ImportRow[] {
  let headers: Record<string, string> = {};
  let seenHeader = false;
  return raw.filter(r => Object.values(r.cells).some(v => v.trim())).map(r => {
    const recognized = Object.values(r.cells).map(v => aliases[cleanHeader(v)]).filter(Boolean);
    const isHeader = recognized.length >= 2 && recognized.some(v => ["firm", "name", "email", "firstName", "program", "role"].includes(v));
    if (isHeader) {
      headers = Object.fromEntries(Object.entries(r.cells).map(([c, v]) => [c, v]));
      seenHeader = true;
      return {
        sheet,
        row: r.row,
        kind: "header" as const,
        values: r.cells,
        mapped: {},
        warning: "Header retained in source"
      };
    }
    const values: Record<string, string> = {};
    const mapped: Record<string, string> = {};
    for (const [column, value] of Object.entries(r.cells)) {
      const key = headers[column] || column;
      values[key] = value;
      const field = aliases[cleanHeader(key)];
      if (field && value.trim()) mapped[field] = mapped[field] ? `${mapped[field]} | ${value.trim()}` : value.trim();
    }
    if (!mapped.name && (mapped.firstName || mapped.lastName)) mapped.name = [mapped.firstName, mapped.lastName].filter(Boolean).join(" ");
    const appSheet = /appli|internship|opportunit/i.test(sheet);
    const kind = !seenHeader ? "review" : mapped.name ? "contact" : mapped.firm && (mapped.program || mapped.deadline || appSheet && mapped.role) ? "application" : mapped.firm ? "firm" : "review";
    return {
      sheet,
      row: r.row,
      kind,
      values,
      mapped,
      warning: kind === "review" ? "No reliable contact, application, or firm mapping. Source is retained for review." : kind === "contact" && !mapped.firm ? "Firm is missing. Choose a firm before importing this contact." : ""
    };
  });
}
export function previewWorkbook(name: string, input: Buffer): ImportPreview {
  const fingerprint = createHash("sha256").update(input).digest("hex");
  if (name.toLowerCase().endsWith(".csv")) {
    const matrix = parseCsv(input.toString("utf8").replace(/^\uFEFF/, ""));
    return {
      name,
      fingerprint,
      sheets: ["CSV"],
      rows: stageSheet("CSV", matrix.map((cells, i) => ({
        row: i + 1,
        cells: Object.fromEntries(cells.map((c, j) => [String(j + 1), c]))
      })))
    };
  }
  if (!name.toLowerCase().endsWith(".xlsx")) throw new Error("Choose an XLSX workbook or CSV file.");
  const files = unzipWorkbook(input);
  const strings = [...(files.get("xl/sharedStrings.xml") ?? "").matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => xmlText(m[1]));
  const rels = new Map([...(files.get("xl/_rels/workbook.xml.rels") ?? "").matchAll(/<Relationship\b([^>]*)\/?\s*>/g)].map(m => [attr(m[1], "Id"), attr(m[1], "Target")]));
  const sheets = [...(files.get("xl/workbook.xml") ?? "").matchAll(/<sheet\b([^>]*)\/?\s*>/g)].map(m => ({
    name: attr(m[1], "name"),
    target: rels.get(attr(m[1], "r:id")) ?? ""
  }));
  const rows: ImportRow[] = [];
  let cellCount = 0;
  for (const sheet of sheets) {
    let target = sheet.target.replace(/^\//, "");
    if (!target.startsWith("xl/")) target = "xl/" + target.replace(/^\.\//, "");
    const xml = files.get(target);
    if (!xml) throw new Error(`Could not read worksheet ${sheet.name}.`);
    const matrix = [...xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)].map((r, i) => ({
      row: Number(attr(r[1], "r")) || i + 1,
      cells: Object.fromEntries([...r[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(c => {
        if (++cellCount > 200_000) throw new Error("Workbook has too many cells.");
        const content = c[2] ?? "";
        const v = entity(/<v\b[^>]*>([\s\S]*?)<\/v>/.exec(content)?.[1] ?? "");
        const type = attr(c[1], "t");
        let value = type === "s" ? strings[Number(v)] ?? "" : type === "inlineStr" ? xmlText(content) : v;
        const formula = /<f\b[^>]*>([\s\S]*?)<\/f>/.exec(content)?.[1];
        if (formula && !value) value = `[Formula without cached value: ${entity(formula)}]`;
        return [attr(c[1], "r").replace(/\d/g, ""), value];
      }))
    }));
    // A vertically merged firm or industry cell explicitly applies to its covered rows.
    for(const merged of xml.matchAll(/<mergeCell\b([^>]*)\/?\s*>/g)) {
      const range=/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(attr(merged[1],"ref"));
      if(!range||range[1]!==range[3])continue;
      const start=Number(range[2]),end=Number(range[4]);
      if(end-start>15_000)throw new Error("Merged range is too large.");
      const value=matrix.find(r=>r.row===start)?.cells[range[1]];
      if(value)for(const row of matrix)if(row.row>start&&row.row<=end&&!row.cells[range[1]]?.trim())row.cells[range[1]]=value;
    }
    const relationships = files.get(target.replace(/([^/]+)$/, "_rels/$1.rels")) ?? "";
    const links = new Map([...relationships.matchAll(/<Relationship\b([^>]*)\/?\s*>/g)].map(m => [attr(m[1], "Id"), attr(m[1], "Target")]));
    const headings = matrix.find(r => Object.values(r.cells).filter(v => aliases[cleanHeader(v)]).length >= 2)?.cells ?? {};
    for (const h of xml.matchAll(/<hyperlink\b([^>]*)\/?\s*>/g)) {
      const reference = attr(h[1], "ref");
      const url = links.get(attr(h[1], "r:id"));
      if (!url || !/^https?:\/\//i.test(url)) continue;
      const column = reference.replace(/\d.*$/, "");
      const row = matrix.find(r => r.row === Number(reference.replace(/^[A-Z]+/, "").split(":")[0]));
      if (!row) continue;
      const field = aliases[cleanHeader(headings[column] ?? "")];
      if (["profileUrl", "url", "website"].includes(field)) row.cells[column] = url;else row.cells[`Source link ${reference}`] = url;
    }
    rows.push(...stageSheet(sheet.name, matrix));
  }
  if (rows.length > 15_000) throw new Error("Import at most 15,000 populated rows at a time.");
  return {
    name,
    fingerprint,
    sheets: sheets.map(s => s.name),
    rows
  };
}
export function importDate(value: string | undefined) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d{5}(?:\.\d+)?$/.test(value)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(value)) * 86_400_000);
    return d.toISOString().slice(0, 10);
  }
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
  return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : "";
}
