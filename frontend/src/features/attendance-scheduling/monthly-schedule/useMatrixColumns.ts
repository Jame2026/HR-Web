import { useRecordColumns } from "../attendance-logs/components/requestAppearance";
import type { requestColumns } from "../attendance-logs/components/recordAppearance";

type MatrixColumn = typeof requestColumns["attendance-schedule"][number];

// Keep the frozen cells aligned with their headers when optional columns disappear.
export function useMatrixColumns() {
  const { columnProps, headingText } = useRecordColumns();
  const numberWidth = columnProps("No.").hidden ? 0 : 48;
  const positionWidth = columnProps("Position").hidden ? 0 : 170;
  const employeeLeft = 40 + numberWidth;
  const positionLeft = employeeLeft + 210;
  const left: Partial<Record<MatrixColumn, number>> = {
    "No.": 40, Employee: employeeLeft, Position: positionLeft, HRS: positionLeft + positionWidth,
  };
  function matrixColumn(name: MatrixColumn) {
    const props = columnProps(name);
    return { ...props, style: { ...props.style, left: left[name], overflowWrap: "anywhere" as const } };
  }
  return { matrixColumn, headingText };
}
