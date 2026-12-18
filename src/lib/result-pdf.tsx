import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { gradeBandFor } from "@/utils/score-utils";

export type ResultPdfData = {
  school: {
    name: string;
    address: string | null;
    phone: string | null;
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
    punctuality: string;
    neatness: string;
    conduct: string;
    remark: string;
    stampedAt: Date | null;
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
  page: { padding: 32, fontFamily: "Helvetica", fontSize: 9, color: "#172033" },
  header: { borderBottom: "2 solid #0f172a", paddingBottom: 10, marginBottom: 14 },
  schoolName: { fontSize: 18, fontWeight: 700, textTransform: "uppercase" },
  schoolDetails: { marginTop: 4, color: "#64748b", fontSize: 8 },
  reportTitle: { marginTop: 10, fontSize: 10, fontWeight: 700, color: "#047857" },
  studentRow: { flexDirection: "row", flexWrap: "wrap", marginBottom: 12 },
  info: { width: "50%", paddingVertical: 4 },
  label: { color: "#64748b", fontSize: 7, textTransform: "uppercase" },
  value: { marginTop: 2, fontWeight: 700 },
  summary: { flexDirection: "row", marginTop: 10, marginBottom: 14 },
  summaryItem: { flexGrow: 1, border: "1 solid #cbd5e1", padding: 8 },
  tableHeader: { flexDirection: "row", backgroundColor: "#0f172a", color: "#fff", padding: 6 },
  tableRow: { flexDirection: "row", borderBottom: "1 solid #e2e8f0", paddingVertical: 5, paddingHorizontal: 6 },
  subject: { width: "27%" },
  score: { width: "10%", textAlign: "right" },
  total: { width: "11%", textAlign: "right", fontWeight: 700 },
  sectionTitle: { marginTop: 12, marginBottom: 5, fontSize: 8, fontWeight: 700, textTransform: "uppercase" },
  remarks: { border: "1 solid #cbd5e1", padding: 8, minHeight: 36, lineHeight: 1.4 },
  stamp: { marginTop: 16, alignSelf: "flex-end", border: "1 solid #047857", color: "#047857", padding: 8, fontSize: 8, fontWeight: 700, textTransform: "uppercase" },
  footer: { position: "absolute", bottom: 24, left: 32, right: 32, textAlign: "center", fontSize: 7, color: "#64748b" },
});

function ResultPage({
  data,
  result,
}: {
  data: ResultPdfData;
  result: ResultPdfData["results"][number];
}) {
  const grade = gradeBandFor(result.average);

  return (
    <Page size="A4" style={styles.page}>
      <View style={styles.header}>
        <Text style={styles.schoolName}>{data.school?.name ?? "School"}</Text>
        <Text style={styles.schoolDetails}>
          {[data.school?.address, data.school?.phone].filter(Boolean).join(" · ")}
        </Text>
        <Text style={styles.reportTitle}>STUDENT REPORT CARD · {data.termLabel}</Text>
      </View>

      <View style={styles.studentRow}>
        <View style={styles.info}>
          <Text style={styles.label}>Student</Text>
          <Text style={styles.value}>{result.studentName}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.label}>Admission number</Text>
          <Text style={styles.value}>{result.admissionNo}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.label}>Class</Text>
          <Text style={styles.value}>{result.className}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.label}>Attendance</Text>
          <Text style={styles.value}>{result.attendance || "—"}</Text>
        </View>
      </View>

      <View style={styles.tableHeader}>
        <Text style={styles.subject}>Subject</Text>
        <Text style={styles.score}>A1</Text>
        <Text style={styles.score}>A2</Text>
        <Text style={styles.score}>T1</Text>
        <Text style={styles.score}>T2</Text>
        <Text style={styles.score}>T3</Text>
        <Text style={styles.score}>Exam</Text>
        <Text style={styles.total}>Total</Text>
      </View>
      {result.subjects.map((subject, index) => (
        <View key={`${subject.name}-${index}`} style={styles.tableRow}>
          <Text style={styles.subject}>{subject.name}</Text>
          <Text style={styles.score}>{subject.assignment1}</Text>
          <Text style={styles.score}>{subject.assignment2}</Text>
          <Text style={styles.score}>{subject.test1}</Text>
          <Text style={styles.score}>{subject.test2}</Text>
          <Text style={styles.score}>{subject.test3}</Text>
          <Text style={styles.score}>{subject.exam}</Text>
          <Text style={styles.total}>{subject.total.toFixed(1)}</Text>
        </View>
      ))}

      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.label}>Total score</Text>
          <Text style={styles.value}>{result.totalScore.toFixed(1)}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.label}>Average / Grade</Text>
          <Text style={styles.value}>{result.average.toFixed(1)}% · {grade.grade}</Text>
        </View>
        <View style={styles.summaryItem}>
          <Text style={styles.label}>Class rank</Text>
          <Text style={styles.value}>#{result.rank}</Text>
        </View>
      </View>

      <View style={styles.studentRow}>
        <View style={styles.info}>
          <Text style={styles.label}>Punctuality</Text>
          <Text style={styles.value}>{result.punctuality || "—"}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.label}>Neatness</Text>
          <Text style={styles.value}>{result.neatness || "—"}</Text>
        </View>
        <View style={styles.info}>
          <Text style={styles.label}>Conduct</Text>
          <Text style={styles.value}>{result.conduct || "—"}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Form master&apos;s remark</Text>
      <Text style={styles.remarks}>{result.remark || "No remark recorded."}</Text>

      <Text style={styles.stamp}>
        Approved and stamped{result.stampedAt ? ` · ${result.stampedAt.toLocaleDateString()}` : ""}
        {data.school?.principalName ? ` · ${data.school.principalName}` : ""}
      </Text>
      <Text style={styles.footer}>
        Official result · {data.termLabel} · {data.school?.name ?? "School"}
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
