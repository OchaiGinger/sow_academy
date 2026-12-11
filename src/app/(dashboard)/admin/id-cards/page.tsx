import { IdCardsClient } from "./_components/id-cards-client";
import {
  getCachedIdCardStudentCount,
  getCachedIdCardStudentPage,
  getCachedSchoolBranding,
  ID_CARD_STUDENT_PAGE_SIZE,
} from "@/lib/cached-queries";

export default async function AdminIdCardsPage() {
  const [studentCount, school] = await Promise.all([
    getCachedIdCardStudentCount(),
    getCachedSchoolBranding(),
  ]);
  const studentPages = await Promise.all(
    Array.from(
      { length: Math.ceil(studentCount / ID_CARD_STUDENT_PAGE_SIZE) },
      (_, page) => getCachedIdCardStudentPage(page),
    ),
  );
  const students = studentPages.flat();

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-text-primary">
            Student ID Cards
          </h1>
          <p className="text-text-tertiary italic text-sm">
            Print ID cards for all students. 2 cards per A4 page.
          </p>
        </div>
        <div className="text-xs text-text-tertiary">
          Total: <span className="font-bold text-text-primary">{students.length}</span> students
        </div>
      </div>

      <IdCardsClient
        students={students}
        school={{
          name: school?.name ?? "SOWA Academy",
          email: school?.email ?? "",
          logoUrl: school?.logoUrl ?? null,
        }}
      />
    </div>
  );
}
