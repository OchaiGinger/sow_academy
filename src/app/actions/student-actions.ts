"use server";

import { db } from "@/lib/prisma";
import { studentSchema } from "@/lib/zodSchemas";
import { revalidatePath, updateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { createStudentResultSerial } from "@/lib/result-access";
import { generateStudentAdmissionNo } from "@/lib/student-serial";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { invalidateAllResultPdfs } from "@/lib/result-pdf-r2";

export async function createStudent(rawInput: unknown) {
  const result = studentSchema.safeParse(rawInput);
  if (!result.success)
    return { success: false, error: result.error.issues[0].message };

  const {
    name,
    email,
    phone,
    classId,
    dateOfBirth,
    gender,
    guardianName,
    guardianPhone,
    address,
    photo,
  } = result.data;

  try {
    const existing = await db.user.findUnique({ 
      where: { email },
      include: { studentProfile: true }
    });

    // If user exists but has no student profile (orphan), create the student profile
    if (existing && !existing.studentProfile) {
      const admissionNo = await generateStudentAdmissionNo();

      // Update user role and phone if needed
      await db.user.update({
        where: { id: existing.id },
        data: { role: "STUDENT", phone: phone || existing.phone },
      });

      // Create student profile for existing user
      await db.student.create({
        data: {
          userId: existing.id,
          admissionNo,
          resultSerial: createStudentResultSerial(),
          classId,
          dateOfBirth,
          gender,
          guardianName,
          guardianPhone,
          address,
          photo: photo || null,
        },
      });

      revalidatePath("/admin/students");
      revalidatePath("/admin/id-cards");
      updateTag(CACHE_TAGS.studentRecords);
      return { success: true, admissionNo, message: "Student profile created for existing user." };
    }

    // If user exists AND has student profile, it's a true duplicate
    if (existing) {
      return { success: false, error: "Email already exists." };
    }

    // Normal flow: create new user and student profile
    const admissionNo = await generateStudentAdmissionNo();

    const user = await auth.api.signUpEmail({
      headers: await headers(),
      body: {
        email,
        password: admissionNo,
        name,
      },
    });

    if (!user) throw new Error("Failed to create auth user");

    await db.$transaction([
      db.user.update({
        where: { id: user.user.id },
        data: { role: "STUDENT", phone },
      }),
      db.student.create({
        data: {
          userId: user.user.id,
          admissionNo,
          resultSerial: createStudentResultSerial(),
          classId,
          dateOfBirth,
          gender,
          guardianName,
          guardianPhone,
          address,
          photo: photo || null,
        },
      }),
    ]);

    revalidatePath("/admin/students");
    revalidatePath("/admin/id-cards");
    updateTag(CACHE_TAGS.studentRecords);
    return { success: true, admissionNo };
  } catch (error: unknown) {
    console.error("CREATE_STUDENT_ERROR:", error);
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    )
      return { success: false, error: "Email already exists." };
    return { success: false, error: "Failed to register student." };
  }
}

export async function deleteStudent(id: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "ADMIN")
    return { success: false, error: "Only an admin can delete students." };

  try {
    const student = await db.student.findUnique({
      where: { id },
      select: { userId: true, admissionNo: true },
    });

    if (!student) return { success: true };

    // Removing only the Student row would leave the User (and its credential
    // Account) behind, which permanently blocks re-using that email address.
    await db.$transaction([
      db.user.delete({ where: { id: student.userId } }),
    ]);
    await invalidateAllResultPdfs();

    revalidatePath("/admin/students");
    revalidatePath("/admin/id-cards");
    updateTag(CACHE_TAGS.studentRecords);
    return { success: true, admissionNo: student.admissionNo };
  } catch (error) {
    console.error("DELETE_STUDENT_ERROR:", error);
    return { success: false, error: "Failed to delete student." };
  }
}

export async function updateStudent(studentId: string, rawInput: unknown) {
  const result = studentSchema.safeParse(rawInput);
  if (!result.success)
    return { success: false, error: result.error.issues[0].message };

  const {
    name,
    email,
    phone,
    classId,
    dateOfBirth,
    gender,
    guardianName,
    guardianPhone,
    address,
    photo,
  } = result.data;

  try {
    const currentStudent = await db.student.findUnique({
      where: { id: studentId },
      select: { userId: true },
    });

    if (!currentStudent)
      return { success: false, error: "Student profile not found." };

    await db.$transaction([
      db.user.update({
        where: { id: currentStudent.userId },
        data: { name, email, phone },
      }),
      db.student.update({
        where: { id: studentId },
        data: {
          classId,
          dateOfBirth,
          gender,
          guardianName,
          guardianPhone,
          address,
          photo: photo || null,
        },
      }),
    ]);
    await invalidateAllResultPdfs();

    revalidatePath("/admin/students");
    revalidatePath("/admin/id-cards");
    revalidatePath("/teacher/scores");
    revalidatePath("/teacher/scores/[classSubjectId]", "page");
    updateTag(CACHE_TAGS.studentRecords);
    return { success: true, message: "Student record updated successfully." };
  } catch (error: unknown) {
    console.error("UPDATE_STUDENT_ERROR:", error);
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    )
      return { success: false, error: "Email is already in use." };
    return { success: false, error: "Failed to update student records." };
  }
}

export async function updateStudentSubjects(studentId: string, rawClassSubjectIds: unknown) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session || (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")) {
    return { success: false, error: "Only an administrator can update student subjects." };
  }
  if (!Array.isArray(rawClassSubjectIds) || rawClassSubjectIds.some((id) => typeof id !== "string")) {
    return { success: false, error: "Invalid subject selection." };
  }

  const classSubjectIds = [...new Set(rawClassSubjectIds as string[])];

  try {
    await db.$transaction(async (tx) => {
      const student = await tx.student.findUnique({
        where: { id: studentId },
        select: { classId: true },
      });
      if (!student) throw new Error("Student not found.");

      const electiveOfferings = await tx.classSubject.findMany({
        where: { classId: student.classId, isElective: true },
        select: { id: true },
      });
      const allowedIds = new Set(electiveOfferings.map((offering) => offering.id));
      if (classSubjectIds.some((id) => !allowedIds.has(id))) {
        throw new Error("Selected electives must belong to the student's current class.");
      }

      const existing = await tx.studentClassSubject.findMany({
        where: { studentId, classSubjectId: { in: electiveOfferings.map((offering) => offering.id) } },
        select: { id: true, classSubjectId: true },
      });
      const removed = existing.filter((enrollment) => !classSubjectIds.includes(enrollment.classSubjectId));
      if (removed.length > 0) {
        const scoreCount = await tx.score.count({
          where: { studentId, classSubjectId: { in: removed.map((enrollment) => enrollment.classSubjectId) } },
        });
        if (scoreCount > 0) {
          throw new Error("A subject cannot be unchecked after scores have been recorded for it.");
        }
        await tx.studentClassSubject.deleteMany({ where: { id: { in: removed.map((enrollment) => enrollment.id) } } });
      }

      await tx.studentClassSubject.createMany({
        data: classSubjectIds.map((classSubjectId) => ({ studentId, classSubjectId })),
        skipDuplicates: true,
      });
    });

    revalidatePath("/admin/students");
    revalidatePath("/admin/subjects");
    revalidatePath("/student");
    revalidatePath("/teacher/scores");
    updateTag(CACHE_TAGS.studentRecords);
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to update student subjects." };
  }
}
