import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  Image,
  renderToBuffer,
} from "@react-pdf/renderer";
import { gradeBandFor, type Grade } from "@/utils/score-utils";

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
    subjects: Array<{
      name: string;
      assignment1: number;
      assignment2: number;
      test1: number;
      test2: number;
      test3: number;
      exam: number;
      total: number;
      grade: string;
    }>;
  }>;
};

const styles = StyleSheet.create({
  page: { padding: 24, fontFamily: "Helvetica", fontSize: 8, color: "#172033" },
  accentBar: { height: 3, backgroundColor: "#0f172a", marginTop: -24, marginBottom: 16, marginLeft: -24, marginRight: -24 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 12, paddingHorizontal: 8 },
  logoContainer: {
    width: 56,
    height: 56,
    border: "1 solid #cbd5e1",
    borderRadius: 8,
    marginRight: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  logo: { width: 48, height: 48 },
  schoolInfo: { flex: 1 },
  schoolName: { fontSize: 14, fontWeight: 700, textTransform: "uppercase", color: "#0f172a" },
  motto: { fontSize: 7, fontStyle: "italic", color: "#059669", marginTop: 2 },
  schoolDetails: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4, fontSize: 6, color: "#64748b" },
  studentPhotoContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    border: "1 solid #cbd5e1",
    marginLeft: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f1f5f9",
  },
  studentPhoto: { width: 56, height: 56, borderRadius: 28 },
  studentInitials: { fontSize: 18, fontWeight: 700, color: "#64748b" },
  gradeBadge: {
    width: 72,
    height: 72,
    borderRadius: 12,
    border: "1 solid #cbd5e1",
    marginLeft: 16,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
  gradeLetter: { fontSize: 24, fontWeight: 700 },
  gradePercent: { fontSize: 8, fontWeight: 700, color: "#64748b" },
  gradeLabel: { fontSize: 5, textTransform: "uppercase", letterSpacing: 2, fontWeight: 700, color: "#94a3b8" },
  nameBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#0f172a",
    padding: 6,
    marginHorizontal: -8,
    marginTop: 8,
    marginBottom: 12,
  },
  reportLabel: { fontSize: 6, fontWeight: 700, textTransform: "uppercase", letterSpacing: 2, color: "#94a3b8" },
  studentNameBar: { fontSize: 7, fontWeight: 700, textTransform: "uppercase", color: "#fff" },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0f172a",
    color: "#fff",
    padding: 4,
    fontSize: 7,
    fontWeight: 700,
  },
  tableRow: { flexDirection: "row", borderBottom: "0.5 solid #e2e8f0", paddingVertical: 3, paddingHorizontal: 4, fontSize: 7 },
  colSubject: { width: "25%" },
  colScore: { width: "10%", textAlign: "right" },
  colTotal: { width: "11%", textAlign: "right", fontWeight: 700 },
  summary: { flexDirection: "row", marginTop: 10, marginBottom: 10 },
  summaryItem: { flex: 1, border: "0.5 solid #cbd5e1", padding: 6, marginHorizontal: 2 },
  summaryLabel: { fontSize: 5, textTransform: "uppercase", color: "#64748b" },
  summaryValue: { fontSize: 9, fontWeight: 700, marginTop: 2 },
  sectionTitle: { marginTop: 8, marginBottom: 4, fontSize: 6, fontWeight: 700, textTransform: "uppercase", color: "#334155" },
  behaviorGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  behaviorItem: { flex: 1, minWidth: 80, border: "0.5 solid #cbd5e1", padding: 6 },
  behaviorLabel: { fontSize: 5, color: "#64748b" },
  behaviorValue: { fontSize: 8, fontWeight: 700, marginTop: 2 },
  remarksCard: { border: "0.5 solid #cbd5e1", padding: 8, minHeight: 40 },
  remarksText: { fontSize: 7, lineHeight: 1.3, color: "#334155" },
  signatureArea: { flexDirection: "row", marginTop: 16, gap: 16 },
  signatureColumn: { flex: 1 },
  signatureLabel: { fontSize: 6, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1, color: "#64748b", marginBottom: 4 },
  signatureLine: { borderTop: "1 solid #334155", height: 32, justifyContent: "center" },
  signatureName: { fontSize: 8, fontWeight: 700, color: "#1e293b" },
  signatureRole: { fontSize: 6, textTransform: "uppercase", color: "#64748b" },
  signaturePending: { fontSize: 6, fontStyle: "italic", color: "#f59e0b" },
  stampContainer: { flexDirection: "row", alignItems: "center", gap: 8 },
  stampImage: { width: 48, height: 48 },
  stampFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    border: "1 dashed #334155",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f8fafc",
  },
  stampText: { fontSize: 4, fontWeight: 700, textTransform: "uppercase", color: "#334155", textAlign: "center" },
  stampInfo: { flex: 1 },
  stampName: { fontSize: 8, fontWeight: 700, color: "#1e293b" },
  stampRole: { fontSize: 6, textTransform: "uppercase", color: "#64748b" },
  stampSealed: { fontSize: 6, fontWeight: 600, color: "#059669", marginTop: 2 },
  footer: { marginTop: 12, paddingTop: 6, borderTop: "0.5 solid #cbd5e1", textAlign: "center", fontSize: 6, color: "#64748b" },
});

function ResultPage({
  data,
  result,
}: {
  data: ResultPdfData;
  result: ResultPdfData["results"][number];
}) {
  const { grade } = gradeBandFor(result.average);
  const gradeColor = GRADE_COLORS[grade];

  return (
    <Page size="A4" style={styles.page}>
      <View style={styles.accentBar} />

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
          <Text style={[styles.gradeLetter, { color: gradeColor }]}>{grade}</Text>
          <Text style={styles.gradePercent}>{result.average.toFixed(1)}%</Text>
          <Text style={styles.gradeLabel}>Average</Text>
        </View>
      </View>

      <View style={styles.nameBar}>
        <Text style={styles.reportLabel}>Student Report Card</Text>
        <Text style={styles.studentNameBar}>{result.studentName}</Text>
      </View>

      <View style={styles.tableHeader}>
        <Text style={styles.colSubject}>Subject</Text>
        <Text style={styles.colScore}>A1</Text>
        <Text style={styles.colScore}>A2</Text>
        <Text style={styles.colScore}>T1</Text>
        <Text style={styles.colScore}>T2</Text>
        <Text style={styles.colScore}>T3</Text>
        <Text style={styles.colScore}>Exam</Text>
        <Text style={styles.colTotal}>Total</Text>
      </View>
      {result.subjects.map((subject, index) => (
        <View key={`${subject.name}-${index}`} style={styles.tableRow}>
          <Text style={styles.colSubject}>{subject.name}</Text>
          <Text style={styles.colScore}>{subject.assignment1}</Text>
          <Text style={styles.colScore}>{subject.assignment2}</Text>
          <Text style={styles.colScore}>{subject.test1}</Text>
          <Text style={styles.colScore}>{subject.test2}</Text>
          <Text style={styles.colScore}>{subject.test3}</Text>
          <Text style={styles.colScore}>{subject.exam}</Text>
          <Text style={styles.colTotal}>{subject.total.toFixed(1)}</Text>
        </View>
      ))}

      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Total Score</Text>
          <Text style={styles.summaryValue}>{result.totalScore.toFixed(1)}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Average / Grade</Text>
          <Text style={styles.summaryValue}>{result.average.toFixed(1)}% · {grade}</Text>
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
        <Text style={styles.remarksText}>{result.remark || "—"}</Text>
      </View>

      <View style={styles.signatureArea}>
        <View style={styles.signatureColumn}>
          <Text style={styles.signatureLabel}>Form Master&apos;s Signature</Text>
          <View style={styles.signatureLine}>
            <Text style={styles.signatureName}>{result.formMasterName ?? "Class Teacher"}</Text>
            <Text style={styles.signatureRole}>Form Master</Text>
            {!result.stampedAt && <Text style={styles.signaturePending}>Awaiting signature…</Text>}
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
              <Text style={styles.signaturePending}>Pending principal seal…</Text>
            </View>
          )}
        </View>
      </View>

      <Text style={styles.footer}>
        Next Term Begins:{" "}
        {result.nextTermDate
          ? new Date(result.nextTermDate).toDateString()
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