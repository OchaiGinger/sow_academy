const SESSION_LABEL = "2025/2026";

export type SchoolBranding = {
  name: string;
  email: string;
  logoUrl: string | null;
};

export type StudentForCard = {
  id: string;
  admissionNo: string;
  photo: string | null;
  user: { name: string; email: string };
  class: { name: string; level: string; arm: string } | null;
};

const CODE39: Record<string, string> = {
  "0": "nnnwwnwnn", "1": "wnnwnnnnw", "2": "nnwwnnnnw", "3": "wnwwnnnnn",
  "4": "nnnwwnnnw", "5": "wnnwwnnnn", "6": "nnwwwnnnn", "7": "nnnwnnwnw",
  "8": "wnnwnnwnn", "9": "nnwwnnwnn", A: "wnnnnwnnw", B: "nnwnnwnnw",
  C: "wnwnnwnnn", D: "nnnnwwnnw", E: "wnnnwwnnn", F: "nnwnwwnnn",
  G: "nnnnnwwnw", H: "wnnnnwwnn", I: "nnwnnwwnn", J: "nnnnwwwnn",
  K: "wnnnnnnww", L: "nnwnnnnww", M: "wnwnnnnwn", N: "nnnnwnnww",
  O: "wnnnwnnwn", P: "nnwnwnnwn", Q: "nnnnnnwww", R: "wnnnnnwwn",
  S: "nnwnnnwwn", T: "nnnnwnwwn", U: "wwnnnnnnw", V: "nwwnnnnnw",
  W: "wwwnnnnnn", X: "nwnnwnnnw", Y: "wwnnwnnnn", Z: "nwwnwnnnn",
  "-": "nwnnnnwnw", ".": "wwnnnnwnn", " ": "nwwnnnwnn", "*": "nwnnwnwnn",
  $: "nwnwnwnnn", "/": "nwnwnnnwn", "+": "nwnnnwnwn", "%": "nnnwnwnwn",
};

function Code39({ value }: { value: string }) {
  const clean = value
    .toUpperCase()
    .split("")
    .map((character) => (CODE39[character] && character !== "*" ? character : "-"))
    .join("");
  const text = `*${clean}*`;
  const bars: { x: number; w: number }[] = [];
  let x = 0;

  for (const character of text) {
    const pattern = CODE39[character];
    for (let index = 0; index < 9; index++) {
      const width = pattern[index] === "w" ? 3 : 1;
      if (index % 2 === 0) bars.push({ x, w: width });
      x += width;
    }
    x += 1;
  }

  const total = x - 1;
  const quiet = 10;

  return (
    <svg
      viewBox={`${-quiet} 0 ${total + quiet * 2} 1`}
      preserveAspectRatio="none"
      aria-label={`Barcode for ${clean}`}
      role="img"
    >
      {bars.map((bar, index) => (
        <rect key={index} x={bar.x} y={0} width={bar.w} height={1} fill="#0b1f1c" />
      ))}
    </svg>
  );
}

export const CARD_CSS = `
.idc-card{position:relative;width:85.6mm;height:54mm;box-sizing:border-box;border-radius:3mm;overflow:hidden;background:#fff;border:0.25mm solid #0f3d3e;display:flex;flex-direction:column;font-family:"Inter",system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:#10231f;break-inside:avoid;page-break-inside:avoid;text-align:left}
.idc-mark{position:absolute;left:0;right:0;top:11mm;bottom:0;display:flex;align-items:center;justify-content:center;z-index:0;pointer-events:none}
.idc-mark img{width:34mm;height:34mm;object-fit:contain;opacity:.09;filter:grayscale(1)}
.idc-mark i{font-style:normal;font-weight:900;font-size:60pt;color:#0f3d3e;opacity:.06;line-height:1}
.idc-head,.idc-body,.idc-foot{position:relative;z-index:1}
.idc-head{height:11mm;flex:none;background:#0f3d3e;color:#fff;display:flex;align-items:center;gap:2.5mm;padding:0 4mm}
.idc-crest{width:7mm;height:7mm;flex:none;border-radius:50%;background:#e0a526;color:#0f3d3e;font-weight:800;font-size:9pt;display:flex;align-items:center;justify-content:center;overflow:hidden}
.idc-crest img{width:100%;height:100%;object-fit:contain;background:#fff;display:block}
.idc-school{font-weight:800;font-size:9.5pt;letter-spacing:.02em;line-height:1.1}
.idc-sub{font-size:5.5pt;opacity:.8;letter-spacing:.06em;margin-top:.3mm}
.idc-body{flex:1;min-height:0;display:flex;gap:4mm;padding:3mm 4mm 0}
.idc-photo{width:20mm;height:24mm;flex:none;border-radius:1.5mm;border:0.4mm solid #e0a526;background:#e8efed;color:#0f3d3e;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:16pt;overflow:hidden}
.idc-photo img{width:100%;height:100%;object-fit:cover;display:block}
.idc-info{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:1.4mm}
.idc-row{display:flex;gap:3mm}
.idc-field{min-width:0}
.idc-name{font-weight:800;font-size:10pt;line-height:1.15;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-transform:capitalize}
.idc-field{display:flex;flex-direction:column;line-height:1.2}
.idc-field small{font-size:5.5pt;color:#5b716c}
.idc-field b{font-size:8pt;font-weight:650}
.idc-field.idc-email b{font-size:6.5pt;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
.idc-foot{height:12mm;flex:none;padding:1.5mm 4mm 2mm;display:flex;align-items:flex-end;gap:3mm}
.idc-barcode{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:.4mm}
.idc-barcode svg{width:100%;height:6mm;display:block}
.idc-barcode span{font-size:5.5pt;letter-spacing:.15em;font-family:ui-monospace,Menlo,Consolas,monospace}
.idc-session{font-size:6pt;font-weight:700;color:#0f3d3e;background:#f6e3b0;border-radius:1mm;padding:.8mm 1.6mm;white-space:nowrap}

.idc-sheet{display:grid;grid-template-columns:repeat(2,85.6mm);justify-content:center;align-content:start;column-gap:6mm;background:#fff}
.idc-sheet[data-per="8"]{row-gap:7mm;padding:10mm 0}
.idc-sheet[data-per="10"]{row-gap:2mm;padding:8mm 0}
.idc-sheet:not(:last-child){break-after:page;page-break-after:always}
`;

export const PRINT_PAGE_STYLE = `
@page{size:A4 portrait;margin:0}
html,body{margin:0;padding:0;background:#fff}
*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;box-sizing:border-box}
${CARD_CSS}
`;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function IdCard({
  student,
  school,
  logo,
  sessionLabel = SESSION_LABEL,
}: {
  student: StudentForCard;
  school: SchoolBranding;
  logo?: string;
  sessionLabel?: string;
}) {
  return (
    <div className="idc-card">
      <div className="idc-mark" aria-hidden>
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" />
        ) : (
          <i>{school.name.charAt(0)}</i>
        )}
      </div>
      <div className="idc-head">
        <div className="idc-crest">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" />
          ) : (
            school.name.charAt(0)
          )}
        </div>
        <div>
          <div className="idc-school">{school.name}</div>
          <div className="idc-sub">{school.email || "Student identity card"}</div>
        </div>
      </div>

      <div className="idc-body">
        <div className="idc-photo">
          {student.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={student.photo} alt={`${student.user.name} passport`} />
          ) : (
            initials(student.user.name)
          )}
        </div>
        <div className="idc-info">
          <div className="idc-name">{student.user.name.toLowerCase()}</div>
          <div className="idc-row">
            <div className="idc-field">
              <small>Class</small>
              <b>{student.class?.name ?? "Not assigned"}</b>
            </div>
            <div className="idc-field">
              <small>Admission no.</small>
              <b>{student.admissionNo}</b>
            </div>
          </div>
          <div className="idc-field idc-email">
            <small>Email</small>
            <b>{student.user.email}</b>
          </div>
        </div>
      </div>

      <div className="idc-foot">
        <div className="idc-barcode">
          <Code39 value={student.admissionNo} />
          <span>{student.admissionNo}</span>
        </div>
        <div className="idc-session">{sessionLabel}</div>
      </div>
    </div>
  );
}
