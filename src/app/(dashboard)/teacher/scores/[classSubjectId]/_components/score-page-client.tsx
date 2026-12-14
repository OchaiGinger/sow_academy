"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { upsertScores } from "@/app/actions/score-actions";
import { buildPositionMap, withTotals } from "@/utils/score-utils";
import ResultSheetPreview from "./result-sheet-preview";
import { ScoreTable } from "./score-table";
import type { getStudentsWithScores } from "@/app/actions/score-actions";

type FullPageData = NonNullable<
  Awaited<ReturnType<typeof getStudentsWithScores>>
>;
type ScoreField =
  | "assignment1"
  | "assignment2"
  | "test1"
  | "test2"
  | "test3"
  | "exam";
type ScoreDraft = Record<ScoreField, number>;

interface Props {
  classSubject: FullPageData["classSubject"];
  currentTerm: FullPageData["currentTerm"];
  students: FullPageData["students"];
  classSubjectId: string;
  termId: string;
  openWindows: Set<string>;
}

const SCORE_FIELDS: ScoreField[] = [
  "assignment1",
  "assignment2",
  "test1",
  "test2",
  "test3",
  "exam",
];

export function ScorePageClient({
  classSubject,
  currentTerm,
  students,
  classSubjectId,
  termId,
  openWindows,
}: Props) {
  const router = useRouter();
  const [editedScores, setEditedScores] = useState<Record<string, ScoreDraft>>(
    {},
  );
  const [isSaving, setIsSaving] = useState(false);

  const rows = useMemo(
    () =>
      withTotals(
        students.map((student) => {
          const score = student.scores[0];
          const draft = editedScores[student.id];
          return {
            studentId: student.id,
            name: student.user.name,
            admissionNo: student.admissionNo,
            assignment1: draft?.assignment1 ?? score?.assignment1 ?? 0,
            assignment2: draft?.assignment2 ?? score?.assignment2 ?? 0,
            test1: draft?.test1 ?? score?.test1 ?? 0,
            test2: draft?.test2 ?? score?.test2 ?? 0,
            test3: draft?.test3 ?? score?.test3 ?? 0,
            exam: draft?.exam ?? score?.exam ?? 0,
            dirty: Boolean(draft),
            hasSavedScore: Boolean(score),
          };
        }),
      ),
    [students, editedScores],
  );

  const changedRows = rows.filter((row) => row.dirty);
  const positionMap = buildPositionMap(rows);
  const savedIds = new Set(
    rows.filter((row) => row.hasSavedScore).map((row) => row.studentId),
  );

  function handleUpdate(studentId: string, field: ScoreField, value: number) {
    const student = students.find((item) => item.id === studentId);
    if (!student) return;

    const savedScore = student.scores[0];
    const base: ScoreDraft = {
      assignment1: savedScore?.assignment1 ?? 0,
      assignment2: savedScore?.assignment2 ?? 0,
      test1: savedScore?.test1 ?? 0,
      test2: savedScore?.test2 ?? 0,
      test3: savedScore?.test3 ?? 0,
      exam: savedScore?.exam ?? 0,
    };

    setEditedScores((current) => {
      const draft = { ...base, ...current[studentId], [field]: value };
      const unchanged = SCORE_FIELDS.every((scoreField) => draft[scoreField] === base[scoreField]);
      if (unchanged) {
        if (!current[studentId]) return current;
        const next = { ...current };
        delete next[studentId];
        return next;
      }

      return { ...current, [studentId]: draft };
    });
  }

  async function saveAllChanges() {
    if (changedRows.length === 0 || isSaving) return;

    setIsSaving(true);
    try {
      await upsertScores(
        changedRows.map((row) => ({
          studentId: row.studentId,
          classSubjectId,
          termId,
          assignment1: row.assignment1,
          assignment2: row.assignment2,
          test1: row.test1,
          test2: row.test2,
          test3: row.test3,
          exam: row.exam,
        })),
      );
      setEditedScores({});
      toast.success(`Saved scores for ${changedRows.length} student${changedRows.length === 1 ? "" : "s"}.`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save scores.");
    } finally {
      setIsSaving(false);
    }
  }

  const termLabel = currentTerm.name
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <div className="min-h-full space-y-4 rounded-xl border-2 border-black bg-white p-3 text-black sm:p-6">
      <div className="flex flex-col gap-4 rounded-xl border-2 border-black bg-black p-4 text-white sm:flex-row sm:items-center sm:p-5">
        <Link
          href="/teacher/scores"
          className="inline-flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-lg border-2 border-white px-4 py-2 text-sm font-black text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to subjects
        </Link>
        <div className="min-w-0 sm:border-l-2 sm:border-white/40 sm:pl-5">
          <h2 className="break-words text-2xl font-black leading-tight text-white sm:text-3xl">
            {classSubject.subject.name}
          </h2>
          <p className="mt-1 text-sm font-bold text-white sm:text-base">
            {classSubject.class.name} <span aria-hidden="true">·</span> {termLabel} Term <span aria-hidden="true">·</span> {currentTerm.session.name}
          </p>
        </div>
      </div>

      {openWindows.size === 0 && (
        <div className="rounded-lg border-2 border-black bg-gray-100 px-4 py-3 text-sm font-bold text-black">
          ⚠️ No score entry windows are currently open. Contact your admin.
        </div>
      )}

      <ResultSheetPreview rows={rows} />

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="text-lg font-black text-black">Edit class scores</h3>
            <p className="text-sm font-semibold text-gray-700">
              Changes are saved together in one request.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={changedRows.length === 0 || isSaving}
              onClick={() => setEditedScores({})}
              className="border-2 border-black font-bold text-black"
            >
              Discard changes
            </Button>
            <Button
              type="button"
              disabled={changedRows.length === 0 || openWindows.size === 0 || isSaving}
              onClick={saveAllChanges}
              className="border-2 border-black bg-black font-bold text-white hover:bg-gray-800"
            >
              {isSaving
                ? "Saving…"
                : `Save ${changedRows.length} student${changedRows.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </div>

        <ScoreTable
          rows={rows}
          positionMap={positionMap}
          savedIds={savedIds}
          openWindows={openWindows}
          onUpdate={handleUpdate}
        />
      </section>
    </div>
  );
}
