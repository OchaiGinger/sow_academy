export interface ScoreRow {
  studentId: string;
  name: string;
  admissionNo: string;
  assignment1: number;
  assignment2: number;
  test1: number;
  test2: number;
  test3: number;
  exam: number;
  dirty: boolean;
  hasSavedScore: boolean;
}

export interface ScoreRowWithTotals extends ScoreRow {
  total: number;
  grade: string;
  remark: string;
}

export const GRADE_BANDS = [
  { grade: "A*", min: 90, max: 100, remark: "Outstanding" },
  { grade: "A", min: 80, max: 89, remark: "Excellent" },
  { grade: "B", min: 70, max: 79, remark: "Very Good" },
  { grade: "C", min: 60, max: 69, remark: "Good" },
  { grade: "D", min: 50, max: 59, remark: "Satisfactory" },
  { grade: "E", min: 40, max: 49, remark: "Pass" },
  { grade: "F", min: 30, max: 39, remark: "Weak" },
  { grade: "G", min: 20, max: 29, remark: "Very Weak" },
  { grade: "U", min: 0, max: 19, remark: "Ungraded" },
] as const;

export type Grade = (typeof GRADE_BANDS)[number]["grade"];

export function gradeBandFor(total: number) {
  return GRADE_BANDS.find((band) => total >= band.min) ?? GRADE_BANDS.at(-1)!;
}

export function gradeDistribution(totals: number[]) {
  return GRADE_BANDS.map(({ grade, min, max }) => ({
    grade,
    min,
    max,
    count: totals.filter((total) => gradeBandFor(total).grade === grade).length,
  }));
}

export function computeGrade(total: number): { grade: string; remark: string } {
  const { grade, remark } = gradeBandFor(total);
  return { grade, remark };
}

// ─── Select options (0.5-step increments) ────────────────────────────────────

function makeOptions(max: number, step = 0.5): string[] {
  const opts: string[] = [];
  for (let v = 0; v <= max; v += step) {
    opts.push(v % 1 === 0 ? String(v) : v.toFixed(1));
  }
  return opts;
}

export const ASSIGNMENT_OPTS = makeOptions(5, 0.5); // 0 – 5
export const TEST_OPTS = makeOptions(10, 0.5); // 0 – 10
export const EXAM_OPTS = makeOptions(60, 0.5); // 0 – 60

// ─── Derived totals ───────────────────────────────────────────────────────────

export function withTotals(rows: ScoreRow[]): ScoreRowWithTotals[] {
  return rows.map((r) => {
    const total = r.assignment1 + r.assignment2 + r.test1 + r.test2 + r.test3 + r.exam;
    const { grade, remark } = computeGrade(total);
    return { ...r, total, grade, remark };
  });
}

// ─── Position map (sorted by total desc) ─────────────────────────────────────

export function buildPositionMap(
  rows: ScoreRowWithTotals[],
): Map<string, number> {
  const sorted = [...rows].sort((a, b) => b.total - a.total);
  return new Map(sorted.map((r, i) => [r.studentId, i + 1]));
}

// ─── Grade badge colour ───────────────────────────────────────────────────────

export function gradeColor(grade: string): string {
  if (grade === "A*")
    return "bg-emerald-500/20 text-emerald-300 border-emerald-600/40";
  if (grade === "A")
    return "bg-emerald-500/20 text-emerald-300 border-emerald-600/40";
  if (grade === "B")
    return "bg-sky-500/20 text-sky-300 border-sky-600/40";
  if (grade === "C")
    return "bg-yellow-500/20 text-yellow-300 border-yellow-600/40";
  if (grade === "D" || grade === "E")
    return "bg-orange-500/20 text-orange-300 border-orange-600/40";
  if (grade === "F" || grade === "G")
    return "bg-red-500/20 text-red-300 border-red-600/40";
  return "bg-red-500/20 text-red-300 border-red-600/40";
}

// ─── Ordinal suffix ───────────────────────────────────────────────────────────

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
