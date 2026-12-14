"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  gradeColor,
  buildPositionMap,
  gradeDistribution,
  type ScoreRowWithTotals,
} from "@/utils/score-utils";
import { ChevronRight } from "lucide-react";
import type { getStudentsWithScores } from "@/app/actions/score-actions";

type FullPageData = NonNullable<
  Awaited<ReturnType<typeof getStudentsWithScores>>
>;

interface ResultSheetPreviewProps {
  rows: ScoreRowWithTotals[];
  students: FullPageData["students"];
  onStudentClick?: (student: FullPageData["students"][number]) => void;
}

export default function ResultSheetPreview({
  rows = [],
  students,
  onStudentClick,
}: ResultSheetPreviewProps) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const positionMap = buildPositionMap(safeRows);
  const sorted = [...safeRows].sort(
    (a, b) =>
      (positionMap.get(a.studentId) ?? 99) -
      (positionMap.get(b.studentId) ?? 99),
  );

  const scoredRows = safeRows.filter((row) => row.hasSavedScore);
  const gradeCounts = gradeDistribution(scoredRows.map((row) => row.total));
  const avg = scoredRows.length
    ? scoredRows.reduce((sum, row) => sum + row.total, 0) / scoredRows.length
    : 0;

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Class Avg" value={avg.toFixed(1)} />
        <StatCard label="Students with scores" value={String(scoredRows.length)} />
        <div className="rounded-lg border-2 border-black bg-white p-3 text-center shadow-sm">
          <div className="text-xs font-black uppercase tracking-wide text-black">
            Grade Count
          </div>
          <div className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-sm font-bold text-black">
            {gradeCounts.filter(({ count }) => count > 0).length > 0 ? (
              gradeCounts
                .filter(({ count }) => count > 0)
                .map(({ grade, count }) => (
                  <span key={grade}>{grade} - {count}</span>
                ))
            ) : (
              <span>—</span>
            )}
          </div>
        </div>
      </div>
      <p className="text-center text-xs font-semibold text-black">
        Grading: {gradeCounts.map(({ grade, min, max }) => `${grade} ${min}-${max}`).join(" · ")}
      </p>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border-2 border-black bg-white shadow-sm">
        <div className="grid grid-cols-[2rem_1fr_4rem_3.5rem_1rem] gap-2 border-b-2 border-black bg-gray-100 px-3 py-3 text-xs font-black uppercase tracking-wide text-black sm:grid-cols-[2.5rem_1fr_5rem_4rem_1rem]">
          <span>Pos</span>
          <span>Student</span>
          <span className="text-center">Total</span>
          <span className="text-center">Grade</span>
          <span />
        </div>

        <div className="divide-y divide-gray-300">
          {sorted.length === 0 ? (
            <div className="p-8 text-center text-sm font-bold text-black">
              No records yet. Tap a student to enter scores.
            </div>
          ) : (
            sorted.map((row) => {
              const student = students.find((s) => s.id === row.studentId);
              const displayedGrade = row.hasSavedScore ? row.grade : "—";
              return (
                <button
                  key={row.studentId}
                  onClick={() => student && onStudentClick?.(student)}
                  className="grid w-full grid-cols-[2rem_1fr_4rem_3.5rem_1rem] items-center gap-2 px-3 py-4 text-left text-black transition-colors hover:bg-gray-100 sm:grid-cols-[2.5rem_1fr_5rem_4rem_1rem]"
                >
                  <span className="text-sm font-black text-black">
                    {positionMap.get(row.studentId) ?? "-"}
                  </span>
                  <span className="truncate text-sm font-bold text-black sm:text-base">
                    {row?.name ?? "Unknown"}
                  </span>
                  <span className="text-sm font-black text-black text-center">
                    {(row?.total ?? 0).toFixed(1)}
                  </span>
                  <div className="flex justify-center">
                    <Badge
                      className={cn(
                        row.hasSavedScore ? gradeColor(row.grade) : "border-black bg-white text-black",
                        "border-black bg-white px-1.5 py-0 text-xs font-black text-black",
                      )}
                    >
                      {displayedGrade}
                    </Badge>
                  </div>
                  <ChevronRight className="h-4 w-4 text-black" />
                </button>
              );
            })
          )}
        </div>
      </div>

      {onStudentClick && sorted.length > 0 && (
        <p className="text-center text-xs font-bold text-black">
          Tap a student to enter or edit their scores
        </p>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border-2 border-black bg-white p-3 text-center shadow-sm">
      <div className="text-2xl font-black text-black">{value}</div>
      <div className="text-xs font-black uppercase tracking-wide text-black">{label}</div>
    </div>
  );
}
