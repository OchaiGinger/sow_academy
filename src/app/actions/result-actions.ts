"use server";

import { db } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  createResultAccessToken,
  generateStudentResultCode,
  resultCodesMatch,
} from "@/lib/result-access";
import { invalidateTermResultPdfs, studentResultPdfKey } from "@/lib/result-pdf-r2";

export async function getStudentReportData(studentId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "STUDENT") return null;

  const ownStudent = await db.student.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!ownStudent || ownStudent.id !== studentId) return null;

  const currentTerm = await db.term.findFirst({ where: { isCurrent: true } });
  if (!currentTerm) return null;

  const student = await db.student.findUnique({
    where: { id: studentId },
    include: {
      user: { select: { name: true, image: true } },
      scores: {
        where: { termId: currentTerm.id },
        include: { classSubject: { include: { subject: true } } },
      },
    },
  });

  return {
    student,
    term: currentTerm.name,
  };
}

export async function verifyResultCode(
  termId: string,
  classId: string,
  enteredCode: string,
) {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session || session.user.role !== "STUDENT") {
      return { success: false, error: "Please sign in as the student." };
    }

    const student = await db.student.findUnique({
      where: { userId: session.user.id },
      select: { id: true, classId: true, resultSerial: true, admissionNo: true },
    });
    if (!student || student.classId !== classId) {
      return { success: false, error: "Invalid result access details." };
    }

    const classPassword = await db.termCardPassword.findUnique({
      where: { termId_classId: { termId, classId: student.classId } },
      select: { password: true },
    });
    if (!classPassword) {
      return { success: false, error: "This result has not been released." };
    }

    const expectedCode = generateStudentResultCode(
      classPassword.password,
      termId,
      student.resultSerial,
    );
    if (!resultCodesMatch(expectedCode, enteredCode)) {
      return { success: false, error: "Invalid student result code." };
    }

    // Signed authorization is specific to this student and term.
    const token = createResultAccessToken(student.id, termId, classPassword.password);
    const cookieStore = await cookies();
    const fiveDays = 60 * 60 * 24 * 5;
    cookieStore.set(`result_verified_${termId}`, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: fiveDays,
      sameSite: "lax",
    });
    cookieStore.set("sow_result_last_term", termId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: fiveDays,
      sameSite: "lax",
    });

    // Return direct PDF URL from Cloudflare Workers subdomain (R2)
    const publicBase =
      process.env.NEXT_PUBLIC_PDF_URL || "https://sow-academy.caudel.workers.dev";
    const objectKey = studentResultPdfKey(termId, student.id);
    const pdfUrl = `${publicBase.replace(/\/$/, "")}/results/${objectKey}`;

    return { success: true, pdfUrl, fileName: `Result_${student.admissionNo.replace(/[^a-zA-Z0-9_-]+/g, "_")}.pdf` };
  } catch (error) {
    console.error("[verifyResultCode]", error);
    return { success: false, error: "An unexpected error occurred." };
  }
}

export async function bulkStampResults(classId: string, termId: string) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return { success: false, error: "Unauthorized.", count: 0 };
  }

  if (session.user.role !== "PRINCIPAL") {
    return {
      success: false,
      error: "Unauthorized: Only the Principal can apply the school seal.",
      count: 0,
    };
  }

  try {
    const result = await db.$transaction(async (tx) => {
      const stamped = await tx.termResult.updateMany({
        where: {
          termId,
          isApproved: true,
          isStamped: false,
          student: { classId },
        },
        data: {
          isStamped: true,
          stampedBy: session.user.id,
          stampedAt: new Date(),
        },
      });
      if (stamped.count > 0) {
        await invalidateTermResultPdfs(termId);
      }
      return stamped;
    });

    revalidatePath("/principal/stamping");
    return { success: true, count: result.count };
  } catch (error) {
    console.error("[bulkStampResults]", error);
    return {
      success: false,
      error: "Failed to apply official stamp.",
      count: 0,
    };
  }
}
