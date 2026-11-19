// @vitest-environment node
import { describe, expect, it } from "vitest";
import { importDate, parseCsv, previewWorkbook } from "@/domain/recruiting-import";
function zip(files: Record<string, string>) {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const n = Buffer.from(name),
      v = Buffer.from(content);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50);
    head.writeUInt32LE(v.length, 18);
    head.writeUInt32LE(v.length, 22);
    head.writeUInt16LE(n.length, 26);
    const directory = Buffer.alloc(46);
    directory.writeUInt32LE(0x02014b50);
    directory.writeUInt32LE(v.length, 20);
    directory.writeUInt32LE(v.length, 24);
    directory.writeUInt16LE(n.length, 28);
    directory.writeUInt32LE(offset, 42);
    parts.push(head, n, v);
    central.push(directory, n);
    offset += head.length + n.length + v.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(Buffer.concat(central).length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...central, end]);
}
describe("recruiting source import", () => {
  it("handles quoted CSV fields, commas, and line breaks without dropping source notes", () => {
    expect(parseCsv('Name,Firm,Notes\r\n"Alex, Jr.",Example,"Line 1\nLine 2"')).toEqual([["Name", "Firm", "Notes"], ["Alex, Jr.", "Example", "Line 1\nLine 2"]]);
    const p = previewWorkbook("contacts.csv", Buffer.from("Name,Firm,Email,Notes\nAlex,Example,alex@example.com,Existing connection"));
    expect(p.rows[1]).toMatchObject({
      kind: "contact",
      mapped: {
        name: "Alex",
        firm: "Example",
        email: "alex@example.com",
        notes: "Existing connection"
      }
    });
  });
  it("keeps application rows and unknown source rows separate", () => {
    const p = previewWorkbook("applications.csv", Buffer.from("Firm,Program,Deadline\nExample,Summer Analyst,2027-01-15\n,,Mystery note"));
    expect(p.rows[1].kind).toBe("application");
    expect(p.rows[2].values.Deadline).toBe("Mystery note");
  });
  it("reads all XLSX sheets using relationships and shared/inline strings", () => {
    const b = zip({
      "xl/workbook.xml": '<workbook><sheets><sheet name="Networking" r:id="rId1"/><sheet name="Applications" r:id="rId2"/></sheets></workbook>',
      "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>',
      "xl/sharedStrings.xml": '<sst><si><t>Firm</t></si><si><t>Name</t></si><si><t>Example &amp; Co</t></si><si><t>Alex</t></si></sst>',
      "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c></row></sheetData></worksheet>',
      "xl/worksheets/sheet2.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Firm</t></is></c><c r="B1" t="inlineStr"><is><t>Program</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>Example</t></is></c><c r="B2" t="inlineStr"><is><t>Summer Analyst</t></is></c></row></sheetData></worksheet>'
    });
    const p = previewWorkbook("test.xlsx", b);
    expect(p.sheets).toEqual(["Networking", "Applications"]);
    expect(p.rows.find(r => r.kind === "contact")?.mapped).toMatchObject({
      firm: "Example & Co",
      name: "Alex"
    });
    expect(p.rows.filter(r => r.kind === "application")).toHaveLength(1);
  });
  it("rejects damaged ZIPs and leaves ambiguous dates unguessed", () => {
    expect(() => previewWorkbook("bad.xlsx", Buffer.from("bad"))).toThrow();
    expect(importDate("Jan sometime")).toBe("");
    expect(importDate("1/5/2027")).toBe("2027-01-05");
  });
});
