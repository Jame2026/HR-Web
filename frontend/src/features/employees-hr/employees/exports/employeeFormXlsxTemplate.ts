import reference from "./templates/employee-form-template.json";

const indexOf = (column: string) => [...column].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
const columnName = (index: number): string => index < 26 ? String.fromCharCode(65 + index) : columnName(Math.floor(index / 26) - 1) + String.fromCharCode(65 + index % 26);
const shiftReference = (value: string) => value.replace(/[A-Z]+/g, column => columnName(indexOf(column) + (indexOf(column) >= 2 ? 1 : 0)));
const headers = [...reference.headers.slice(0, 2), "Title", ...reference.headers.slice(2)];
const headerRowsXml = reference.headerRowsXml
  .replace(/r="([A-Z]+\d+)"/g, (_, cell: string) => `r="${shiftReference(cell)}"`)
  .replace(/(<c r="B([12])"[\s\S]*?<\/c>)/g, (_, cell: string, row: string) => `${cell}<c r="C${row}" s="${row === "1" ? "2" : "7"}" t="inlineStr"><is><t>${row === "2" ? "Title" : ""}</t></is></c>`);

const columns = [...reference.columnsXml.matchAll(/<col\b[^>]*\/>/g)].flatMap(([xml]) => {
  const min = Number(xml.match(/min="(\d+)"/)![1]);
  const max = Number(xml.match(/max="(\d+)"/)![1]);
  const range = (start: number, end: number) => ({ min: start, xml: xml.replace(/min="\d+"/, `min="${start}"`).replace(/max="\d+"/, `max="${end}"`) });
  if (max < 3) return [range(min, max)];
  if (min >= 3) return [range(min + 1, max + 1)];
  return [range(min, 2), range(4, max + 1)];
});
columns.push({ min: 3, xml: '<col min="3" max="3" width="12" customWidth="1"/>' });

/** Keep the supplied reference intact while inserting Title next to the English name. */
export default {
  ...reference,
  headers,
  headerRowsXml,
  columnsXml: reference.columnsXml.replace(/<col\b[^>]*\/>/g, "").replace("</cols>", `${columns.sort((a, b) => a.min - b.min).map(column => column.xml).join("")}</cols>`),
  groups: reference.groups.map(group => ({ ...group, ref: shiftReference(group.ref) })),
  dataStyles: [...reference.dataStyles.map(cell => ({ ...cell, ref: shiftReference(cell.ref) })), { ref: "C", style: "9" }],
};
