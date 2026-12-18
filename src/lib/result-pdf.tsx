import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  Image,
  renderToBuffer,
} from "@react-pdf/renderer";
import { gradeBandFor, type Grade, GRADE_BANDS, gradeDistribution } from "@/utils/score-utils";

const GRADE_COLORS: Record<Grade, string> = {
  A: "#059669",
  B: "#2563eb",
  C: "#d97706",
  D: "#ea580c",
  E: "#c2410c",
  F: "#dc2626",
};

export type ResultPdfData = {
  school: {
    name: string;
    address: string | null;
    phone: string | null;
    website: string | null;
    motto: string | null;
    logoUrl: string | null;
    stampUrl: string | null;
    principalName: string | null;
  } | null;
  termLabel: string;
  results: Array<{
    studentName: string;
    admissionNo: string;
    className: string;
    totalInClass: number;
    sessionName: string;
    totalScore: number;
    average: number;
    rank: number;
    attendance: string;
    punctuality: string | null;
    neatness: string | null;
    conduct: string | null;
    remark: string;
    stampedAt: Date | null;
    formMasterName: string | null;
    formMasterId: string | null;
    nextTermDate: Date | string | null;
    photo: string | null;
    formMasterSignature: string | null;
    subjects: Array<{
      name: string;
      assignment1: number;
      assignment2: number;
      test1: number;
      test2: number;
      test3: number;
      exam: number;
      caTotal: number;
      total: number;
      grade: string;
    }>;
  }>;
};

const styles = StyleSheet.create({
  page: { padding: 28, fontFamily: "Helvetica", fontSize: 9, color: "#172033" },
  accentBarTop: { height: 2, backgroundColor: "#0f172a", marginTop: -28, marginBottom: 0, marginLeft: -28, marginRight: -28 },
  accentBarMid: { height: 2, backgroundColor: "#334155", marginTop: 0, marginBottom: 0, marginLeft: -28, marginRight: -28 },
  accentBarBot: { height: 2, backgroundColor: "#059669", marginTop: 0, marginBottom: 16, marginLeft: -28, marginRight: -28 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 14, paddingHorizontal: 10 },
  logoContainer: {
    width: 64,
    height: 64,
    border: "2 solid #cbd5e1",
    borderRadius: 12,
    marginRight: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  logo: { width: 56, height: 56 },
  schoolInfo: { flex: 1 },
  schoolName: { fontSize: 18, fontWeight: 700, textTransform: "uppercase", color: "#0f172a" },
  motto: { fontSize: 8, fontStyle: "italic", color: "#059669", marginTop: 2 },
  schoolDetails: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4, fontSize: 7, color: "#64748b" },
  studentPhotoContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    border: "2 solid #059669",
    marginLeft: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#ecfdf5",
  },
  studentPhoto: { width: 64, height: 64, borderRadius: 32 },
  studentInitials: { fontSize: 22, fontWeight: 700, color: "#059669" },
  gradeBadge: {
    width: 84,
    height: 84,
    borderRadius: 16,
    border: "2 solid #cbd5e1",
    marginLeft: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  gradeLetter: { fontSize: 30, fontWeight: 700 },
  gradePercent: { fontSize: 10, fontWeight: 700, color: "#64748b" },
  gradeLabel: { fontSize: 6, textTransform: "uppercase", letterSpacing: 2, fontWeight: 700, color: "#94a3b8" },
  nameBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#0f172a",
    padding: 8,
    marginHorizontal: -10,
    marginTop: 10,
    marginBottom: 12,
  },
  reportLabel: { fontSize: 6, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#94a3b8" },
  studentNameBar: { fontSize: 8, fontWeight: 700, textTransform: "uppercase", color: "#fff" },
  studentInfoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 10, paddingHorizontal: 4 },
  studentInfoItem: { flex: 1, minWidth: 100 },
  studentInfoLabel: { fontSize: 5, textTransform: "uppercase", letterSpacing: 1, color: "#64748b", marginBottom: 2 },
  studentInfoValue: { fontSize: 9, fontWeight: 700, color: "#1e293b" },
  tableSection: { marginBottom: 8 },
  gradeDistRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 4 },
  gradeDistLabel: { fontSize: 6, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#334155" },
  gradeDistItem: { fontSize: 8, fontWeight: 700 },
  gradeScaleRow: { fontSize: 5, color: "#64748b", marginBottom: 6 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0f172a",
    color: "#fff",
    padding: 6,
    fontSize: 7,
    fontWeight: 700,
  },
  tableRow: { flexDirection: "row", borderBottom: "1 solid #e2e8f0", paddingVertical: 5, paddingHorizontal: 5, fontSize: 8 },
  colSubject: { width: "26%" },
  colScore: { width: "7%", textAlign: "center" },
  colCATotal: { width: "8%", textAlign: "center", fontWeight: 700, color: "#059669", backgroundColor: "#ecfdf5" },
  colExam: { width: "8%", textAlign: "center", fontWeight: 700 },
  colTotal: { width: "10%", textAlign: "center", fontWeight: 700, backgroundColor: "#f8fafc" },
  colGrade: { width: "8%", textAlign: "center", fontWeight: 700 },
  summary: { flexDirection: "row", marginTop: 10, marginBottom: 10 },
  summaryItem: { flex: 1, border: "1.5 solid #cbd5e1", padding: 8, marginHorizontal: 3, borderRadius: 6 },
  summaryLabel: { fontSize: 5, textTransform: "uppercase", color: "#64748b" },
  summaryValue: { fontSize: 11, fontWeight: 700, marginTop: 3 },
  sectionTitle: { marginTop: 10, marginBottom: 4, fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#334155" },
  behaviorGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  behaviorItem: { flex: 1, minWidth: 90, border: "1.5 solid #cbd5e1", padding: 8, borderRadius: 6 },
  behaviorLabel: { fontSize: 5, color: "#64748b", marginBottom: 2 },
  behaviorValue: { fontSize: 10, fontWeight: 700, marginTop: 2 },
  remarksCard: { border: "1.5 solid #cbd5e1", padding: 10, minHeight: 45, borderRadius: 6 },
  remarksText: { fontSize: 8, lineHeight: 1.4, color: "#334155" },
  signatureArea: { flexDirection: "row", marginTop: 16, gap: 20 },
  signatureColumn: { flex: 1 },
  signatureLabel: { fontSize: 6, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#64748b", marginBottom: 4 },
  signatureLine: { borderTop: "2 solid #334155", height: 40, justifyContent: "center", alignItems: "center" },
  signatureName: { fontSize: 9, fontWeight: 700, color: "#1e293b" },
  signatureRole: { fontSize: 6, textTransform: "uppercase", color: "#64748b" },
  signaturePending: { fontSize: 6, fontStyle: "italic", color: "#f59e0b" },
  signatureImage: { width: 120, height: 40, maxWidth: "100%" },
  stampContainer: { flexDirection: "row", alignItems: "center", gap: 8 },
  stampImage: { width: 52, height: 52 },
  stampFallback: {
    width: 52,
    height: 52,
    borderRadius: 26,
    border: "1 dashed #334155",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
  stampText: { fontSize: 5, fontWeight: 700, textTransform: "uppercase", color: "#334155", textAlign: "center" },
  stampInfo: { flex: 1 },
  stampName: { fontSize: 9, fontWeight: 700, color: "#1e293b" },
  stampRole: { fontSize: 6, textTransform: "uppercase", color: "#64748b" },
  stampSealed: { fontSize: 6, fontWeight: 600, color: "#059669", marginTop: 2 },
  footer: { marginTop: 12, paddingTop: 6, borderTop: "1.5 solid #cbd5e1", textAlign: "center", fontSize: 6, color: "#64748b" },
});

function ResultPage({
  data,
  result,
}: {
  data: ResultPdfData;
  result: ResultPdfData["results"][number];
}) {
  const { grade: overallGrade } = gradeBandFor(result.average);
  const overallGradeColor = GRADE_COLORS[overallGrade];

  // Grade distribution for this student's subjects
  const totals = result.subjects.map((s) => s.total);
  const dist = gradeDistribution(totals).filter(({ count }) => count > 0);
  const gradeScale = GRADE_BANDS.map(({ grade, min, max }) => `${grade} ${min}-${max}`).join(" · ");

  return (
    <Page size="A4" style={styles.page}>
      <View style={styles.accentBarTop} />
      <View style={styles.accentBarMid} />
      <View style={styles.accentBarBot} />

      <View style={styles.header}>
        <View style={styles.logoContainer}>
          {data.school?.logoUrl ? (
            <Image src={data.school.logoUrl} style={styles.logo} />
          ) : (
            <Text style={styles.studentInitials}>S</Text>
          )}
        </View>

        <View style={styles.schoolInfo}>
          <Text style={styles.schoolName}>{data.school?.name ?? "School"}</Text>
          {data.school?.motto && <Text style={styles.motto}>&ldquo;{data.school.motto}&rdquo;</Text>}
          <View style={styles.schoolDetails}>
            {data.school?.address && <Text>📍 {data.school.address}</Text>}
            {data.school?.phone && <Text>📞 {data.school.phone}</Text>}
            {data.school?.website && <Text>🌐 {data.school.website}</Text>}
          </View>
        </View>

        <View style={styles.studentPhotoContainer}>
          {result.photo ? (
            <Image src={result.photo} style={styles.studentPhoto} />
          ) : (
            <Text style={styles.studentInitials}>{result.studentName?.charAt(0).toUpperCase() ?? "?"}</Text>
          )}
        </View>

        <View style={styles.gradeBadge}>
          <Text style={[styles.gradeLetter, { color: overallGradeColor }]}>{overallGrade}</Text>
          <Text style={styles.gradePercent}>{result.average.toFixed(1)}%</Text>
          <Text style={styles.gradeLabel}>Average</Text>
        </View>
      </View>

      <View style={styles.nameBar}>
        <Text style={styles.reportLabel}>Student Report Card</Text>
        <Text style={styles.studentNameBar}>{result.studentName}</Text>
      </View>

      <View style={styles.studentInfoGrid}>
        <View style={styles.studentInfoItem}>
          <Text style={styles.studentInfoLabel}>Class</Text>
          <Text style={styles.studentInfoValue}>{result.className}</Text>
        </View>
        <View style={styles.studentInfoItem}>
          <Text style={styles.studentInfoLabel}>Session</Text>
          <Text style={styles.studentInfoValue}>{result.sessionName || "—"}</Text>
        </View>
        <View style={styles.studentInfoItem}>
          <Text style={styles.studentInfoLabel}>Total in Class</Text>
          <Text style={styles.studentInfoValue}>{result.totalInClass ?? 0}</Text>
        </View>
        <View style={styles.studentInfoItem}>
          <Text style={styles.studentInfoLabel}>Admission No</Text>
          <Text style={styles.studentInfoValue}>{result.admissionNo}</Text>
        </View>
      </View>

      <View style={styles.tableSection}>
        {/* Grade Distribution */}
        <View style={styles.gradeDistRow}>
          <Text style={styles.gradeDistLabel}>Grades by subject</Text>
          {dist.length > 0 ? (
            dist.map(({ grade, count }) => (
              <Text key={grade} style={[styles.gradeDistItem, { color: GRADE_COLORS[grade as Grade] }]}>
                {grade} - {count}
              </Text>
            ))
          ) : (
            <Text style={{ ...styles.gradeDistItem, color: "#94a3b8" }}>No grades yet</Text>
          )}
        </View>

        {/* Grade Scale */}
        <Text style={styles.gradeScaleRow}>Scale: {gradeScale}</Text>

        {/* Academic Table */}
        <View style={styles.tableHeader}>
          <Text style={styles.colSubject}>Subject</Text>
          <Text style={styles.colScore}>Asgn 1</Text>
          <Text style={styles.colScore}>Asgn 2</Text>
          <Text style={styles.colScore}>Test 1</Text>
          <Text style={styles.colScore}>Test 2</Text>
          <Text style={styles.colScore}>Test 3</Text>
          <Text style={styles.colCATotal}>CA</Text>
          <Text style={styles.colExam}>Exam</Text>
          <Text style={styles.colTotal}>Total</Text>
          <Text style={styles.colGrade}>Grade</Text>
        </View>
        {result.subjects.map((subject, index) => {
          const grade = subject.grade || gradeBandFor(subject.total).grade;
          const gradeColor = GRADE_COLORS[grade as Grade];
          const caTotal = subject.caTotal ?? subject.assignment1 + subject.assignment2 + subject.test1 + subject.test2 + subject.test3;
          return (
            <View key={`${subject.name}-${index}`} style={styles.tableRow}>
              <Text style={styles.colSubject}>{subject.name}</Text>
              <Text style={styles.colScore}>{subject.assignment1}</Text>
              <Text style={styles.colScore}>{subject.assignment2}</Text>
              <Text style={styles.colScore}>{subject.test1}</Text>
              <Text style={styles.colScore}>{subject.test2}</Text>
              <Text style={styles.colScore}>{subject.test3}</Text>
              <Text style={styles.colCATotal}>{caTotal}</Text>
              <Text style={styles.colExam}>{subject.exam}</Text>
              <Text style={styles.colTotal}>{subject.total.toFixed(1)}</Text>
              <Text style={[styles.colGrade, { color: gradeColor }]}>{grade}</Text>
            </View>
          );
        })}
      </View>

      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Total Score</Text>
          <Text style={styles.summaryValue}>{result.totalScore.toFixed(1)}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Average / Grade</Text>
          <Text style={styles.summaryValue}>{result.average.toFixed(1)}% · {overallGrade}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Class Rank</Text>
          <Text style={styles.summaryValue}>#{result.rank}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Behavioural Assessment</Text>
      <View style={styles.behaviorGrid}>
        <View style={styles.behaviorItem}>
          <Text style={styles.behaviorLabel}>Punctuality</Text>
          <Text style={styles.behaviorValue}>{result.punctuality ?? "—"}/10</Text>
        </View>
        <View style={styles.behaviorItem}>
          <Text style={styles.behaviorLabel}>Neatness</Text>
          <Text style={styles.behaviorValue}>{result.neatness ?? "—"}/10</Text>
        </View>
        <View style={styles.behaviorItem}>
          <Text style={styles.behaviorLabel}>Conduct</Text>
          <Text style={styles.behaviorValue}>{result.conduct ?? "—"}/10</Text>
        </View>
        {result.attendance && (
          <View style={styles.behaviorItem}>
            <Text style={styles.behaviorLabel}>Days Present</Text>
            <Text style={styles.behaviorValue}>{result.attendance}</Text>
          </View>
        )}
      </View>

      <Text style={styles.sectionTitle}>Form Master&apos;s Remark</Text>
      <View style={styles.remarksCard}>
        <Text style={styles.remarksText}>{result.remark || "&mdash;"}</Text>
      </View>

      <View style={styles.signatureArea}>
        <View style={styles.signatureColumn}>
          <Text style={styles.signatureLabel}>Form Master&apos;s Signature</Text>
          <View style={styles.signatureLine}>
            {result.formMasterSignature ? (
              <Image src={result.formMasterSignature} style={styles.signatureImage} />
            ) : (
              <>
                <Text style={styles.signatureName}>{result.formMasterName ?? "Class Teacher"}</Text>
                <Text style={styles.signatureRole}>Form Master</Text>
                {!result.stampedAt && <Text style={styles.signaturePending}>Awaiting signature&hellip;</Text>}
              </>
            )}
          </View>
        </View>

        <View style={styles.signatureColumn}>
          <Text style={styles.signatureLabel}>Principal&apos;s Approval</Text>
          {result.stampedAt ? (
            <View style={styles.stampContainer}>
              {data.school?.stampUrl ? (
                <Image src={data.school.stampUrl} style={styles.stampImage} />
              ) : (
                <View style={styles.stampFallback}>
                  <Text style={styles.stampText}>{(data.school?.name ?? "Official").slice(0, 8)}</Text>
                </View>
              )}
              <View style={styles.stampInfo}>
                <Text style={styles.stampName}>{data.school?.principalName ?? "Principal"}</Text>
                <Text style={styles.stampRole}>Principal</Text>
                <Text style={styles.stampSealed}>✓ Officially Sealed</Text>
              </View>
            </View>
          ) : (
            <View style={styles.signatureLine}>
              <Text style={styles.signaturePending}>Pending principal seal&hellip;</Text>
            </View>
          )}
        </View>
      </View>

      <Text style={styles.footer}>
        Next Term Begins:{ " " }
        {result.nextTermDate
          ? (() => {
              try {
                return new Date(result.nextTermDate).toDateString();
              } catch {
                return "To Be Announced";
              }
            })()
          : "To Be Announced"}
        {"  ·  "}
        Official Result · {data.termLabel} · {data.school?.name ?? "School"}
      </Text>
    </Page>
  );
}

function createResultsPdfDocument(data: ResultPdfData) {
  return (
    <Document title={`Results ${data.termLabel}`}>
      {data.results.map((result, index) => (
        <ResultPage key={`${result.admissionNo}-${index}`} data={data} result={result} />
      ))}
    </Document>
  );
}

export async function renderResultsPdf(data: ResultPdfData) {
  return renderToBuffer(createResultsPdfDocument(data));
}