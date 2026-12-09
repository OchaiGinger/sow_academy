"use client";

import { useMemo, useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

type ResultCardStudent = {
  id: string;
  name: string;
  admissionNo: string;
  serial: string;
  className: string;
  code: string;
};

const PRINT_STYLES = `
@page{size:A4 portrait;margin:12mm}
@media print{body{background:#fff!important}.result-card-grid{display:grid!important;grid-template-columns:repeat(2,1fr);gap:8mm}.result-access-card{break-inside:avoid;box-shadow:none!important}}
.result-card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.result-access-card{border:1px solid #cbd5e1;border-radius:12px;background:#fff;color:#10231f;padding:18px;min-height:180px;display:flex;flex-direction:column;justify-content:space-between;font-family:Arial,sans-serif}
`;

export function ResultAccessCards({
  termLabel,
  students,
}: {
  termLabel: string;
  students: ResultCardStudent[];
}) {
  const printRef = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Student_Result_Codes_${termLabel.replace(/\s+/g, "_")}`,
    pageStyle: PRINT_STYLES,
  });

  const printableStudents = useMemo(() => students.filter((student) => student.code), [students]);

  return (
    <section className="space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Printable student result cards</h2>
          <p className="text-sm text-muted-foreground">Codes are unique per student and change with the admin-set term password.</p>
        </div>
        <Button onClick={() => print()} disabled={!printableStudents.length} className="gap-2">
          <Printer className="h-4 w-4" /> Print all cards ({printableStudents.length})
        </Button>
      </div>
      <div ref={printRef} className="result-card-grid">
        {printableStudents.map((student) => (
          <article key={student.id} className="result-access-card">
            <div>
              <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", color: "#64748b" }}>SOWA Academy · {termLabel}</p>
              <h3 style={{ margin: "10px 0 2px", fontSize: 20, fontWeight: 800 }}>{student.name}</h3>
              <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>{student.className} · {student.admissionNo}</p>
            </div>
            <div style={{ borderTop: "1px solid #e2e8f0", paddingTop: 12, marginTop: 16 }}>
              <p style={{ margin: 0, fontSize: 9, color: "#64748b", textTransform: "uppercase", letterSpacing: 1.5 }}>Personal result code</p>
              <p style={{ margin: "5px 0 8px", fontSize: 22, fontWeight: 900, fontFamily: "monospace", letterSpacing: 3 }}>{student.code}</p>
              <p style={{ margin: 0, fontSize: 10, color: "#64748b" }}>Permanent serial: <span style={{ fontFamily: "monospace" }}>{student.serial}</span></p>
              <p style={{ margin: "8px 0 0", fontSize: 9, color: "#64748b" }}>Keep private. This code unlocks only this student’s result.</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
