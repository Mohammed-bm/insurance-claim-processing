import { jsPDF } from "jspdf";
import JSZip from "jszip";

const pick = <T,>(items: T[]): T =>
  items[Math.floor(Math.random() * items.length)];

const rnd = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const money = (value: number) => `INR ${value.toLocaleString("en-IN")}`;

const dateText = (date: Date) =>
  date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const dateOffset = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

type ClaimData = {
  id: string;
  patient: string;
  dob: Date;
  gender: string;
  age: number;
  phone: string;
  address: string;
  insurer: string;
  policy: string;
  member: string;
  plan: string;
  sumInsured: number;
  hospital: string;
  hospitalAddress: string;
  hospitalPhone: string;
  uhid: string;
  doctor: string;
  specialty: string;
  admission: Date;
  discharge: Date;
  diagnosis: string;
  icd: string;
  procedure: string;
  followUp: number;
  hospitalBillNo: string;
  pharmacyBillNo: string;
  pharmacy: string;
  pharmacyAddress: string;
  hospitalItems: { description: string; qty: number; rate: number; amount: number }[];
  pharmacyItems: { medicine: string; qty: number; rate: number; amount: number }[];
  hospitalTotal: number;
  pharmacyTotal: number;
  total: number;
};

export type SampleClaim = {
  id: string;
  name: string;
  bytes: Uint8Array;
};

function makeData(): ClaimData {
  const firstNames = [
    "Aarav", "Vihaan", "Ananya", "Diya", "Rohan",
    "Meera", "Karthik", "Sneha", "Arjun", "Priya",
    "Rahul", "Kavya", "Aditya", "Ishita", "Nikhil",
  ];

  const surnames = [
    "Sharma", "Reddy", "Khan", "Iyer", "Nair",
    "Patel", "Rao", "Gupta", "Verma", "Das",
  ];

  const hospitals = [
    ["Sunrise Multispecialty Hospital", "Banjara Hills, Hyderabad, Telangana"],
    ["Lakeview General Hospital", "Madhapur, Hyderabad, Telangana"],
    ["City Care Medical Centre", "Kukatpally, Hyderabad, Telangana"],
    ["Green Valley Hospitals", "Gachibowli, Hyderabad, Telangana"],
  ];

  const diagnoses = [
    ["Acute appendicitis", "K35.8", "Laparoscopic appendectomy", "General Surgery"],
    ["Dengue fever", "A90", "Supportive treatment and IV fluids", "General Medicine"],
    ["Community-acquired pneumonia", "J18.9", "IV antibiotics and respiratory support", "Pulmonology"],
    ["Fracture of radius", "S52.5", "Closed reduction and casting", "Orthopaedics"],
    ["Acute gastroenteritis", "A09", "IV rehydration and monitoring", "General Medicine"],
    ["Cholelithiasis", "K80.2", "Laparoscopic cholecystectomy", "General Surgery"],
  ];

  const [diagnosis, icd, procedure, specialty] = pick(diagnoses);
  const [hospital, hospitalAddress] = pick(hospitals);

  const discharge = dateOffset(new Date(), -rnd(2, 25));
  const admission = dateOffset(discharge, -rnd(2, 6));
  const dob = new Date(
    rnd(1955, 2002),
    rnd(0, 11),
    rnd(1, 28),
  );

  const age = Math.floor(
    (discharge.getTime() - dob.getTime()) / 31557600000,
  );

  const hospitalItems = [
    { description: "Room and accommodation charges", qty: rnd(2, 6), rate: rnd(3000, 5500) },
    { description: "Consultant and surgeon fees", qty: 1, rate: rnd(12000, 26000) },
    { description: "Operation theatre / procedure charges", qty: 1, rate: rnd(7000, 16000) },
    { description: "Anaesthesia charges", qty: 1, rate: rnd(3000, 8000) },
    { description: "Laboratory and investigations", qty: 1, rate: rnd(2500, 6500) },
    { description: "Nursing and medical consumables", qty: 1, rate: rnd(4000, 8500) },
  ].map(item => ({
    ...item,
    amount: item.qty * item.rate,
  }));

  const pharmacyItems = [
    { medicine: "Ceftriaxone 1g injection", qty: 6, rate: 85 },
    { medicine: "Pantoprazole 40mg tablets", qty: 10, rate: 12.5 },
    { medicine: "Paracetamol 650mg tablets", qty: 15, rate: 2.8 },
    { medicine: "Metronidazole 400mg tablets", qty: 15, rate: 3.4 },
    { medicine: "Tramadol 50mg tablets", qty: 6, rate: 14 },
  ].map(item => ({
    ...item,
    amount: Math.round(item.qty * item.rate * 100) / 100,
  }));

  const hospitalTotal = hospitalItems.reduce((sum, item) => sum + item.amount, 0);
  const pharmacyTotal = pharmacyItems.reduce((sum, item) => sum + item.amount, 0);

  const id = `CLM-${new Date().getFullYear()}-${rnd(100000, 999999)}`;

  return {
    id,
    patient: `${pick(firstNames)} ${pick(surnames)}`,
    dob,
    gender: pick(["Male", "Female"]),
    age,
    phone: `9${rnd(100000000, 999999999)}`,
    address: pick([
      "Hyderabad, Telangana",
      "Secunderabad, Telangana",
      "Miyapur, Hyderabad, Telangana",
      "Kondapur, Hyderabad, Telangana",
    ]),
    insurer: pick([
      "BlueCrest Health Insurance Ltd.",
      "Apex Health Insurance Ltd.",
      "SecureLife Health Insurance Ltd.",
      "WellCare Insurance Services Ltd.",
    ]),
    policy: `POL-${rnd(10000000, 99999999)}`,
    member: `MEM-${rnd(1000000, 9999999)}`,
    plan: pick(["Family Floater Gold", "Individual Health Plus", "Premium Health Cover"]),
    sumInsured: pick([300000, 500000, 750000, 1000000]),
    hospital,
    hospitalAddress,
    hospitalPhone: `040-${rnd(20000000, 29999999)}`,
    uhid: `UHID-${rnd(100000, 999999)}`,
    doctor: `Dr. ${pick(["Arvind Reddy", "S. Menon", "K. Sharma", "A. Fernandes", "R. Iyer"])}`,
    specialty,
    admission,
    discharge,
    diagnosis,
    icd,
    procedure,
    followUp: pick([7, 10, 14]),
    hospitalBillNo: `HOSP-${rnd(100000, 999999)}`,
    pharmacyBillNo: `PHR-${rnd(100000, 999999)}`,
    pharmacy: "Mediplus Pharmacy",
    pharmacyAddress: "Hyderabad, Telangana",
    hospitalItems,
    pharmacyItems,
    hospitalTotal,
    pharmacyTotal,
    total: hospitalTotal + pharmacyTotal,
  };
}

function createDocument(title: string, data: ClaimData) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = 48;

  doc.setProperties({
    title,
    subject: `Synthetic insurance claim ${data.id}`,
    author: "Insurance Claims Demo",
  });

  doc.setFillColor(14, 107, 98);
  doc.rect(0, 0, pageWidth, 35, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(data.insurer, margin, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(title, margin, 24);
  doc.text(`Claim reference: ${data.id}`, pageWidth - margin, 24, {
    align: "right",
  });

  doc.setTextColor(35, 48, 55);

  const section = (heading: string) => {
    if (y > 255) {
      doc.addPage();
      y = 20;
    }

    doc.setFillColor(231, 243, 241);
    doc.rect(margin, y - 5, pageWidth - margin * 2, 10, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(14, 107, 98);
    doc.text(heading.toUpperCase(), margin + 2, y + 1);

    doc.setTextColor(35, 48, 55);
    y += 12;
  };

  const line = (label: string, value: string | number) => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(100, 110, 115);
    doc.text(label, margin, y);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(35, 48, 55);

    const valueLines = doc.splitTextToSize(
      String(value),
      pageWidth - margin * 2 - 55,
    );

    doc.text(valueLines, margin + 55, y);
    y += Math.max(8, valueLines.length * 5 + 2);
  };

  const paragraph = (text: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const lines = doc.splitTextToSize(text, pageWidth - margin * 2);
    doc.text(lines, margin, y);
    y += lines.length * 5 + 5;
  };

  const table = (
    headers: string[],
    rows: (string | number)[][],
    widths: number[],
  ) => {
    const rowHeight = 9;
    const startX = margin;

    const drawHeader = () => {
      doc.setFillColor(14, 107, 98);
      doc.rect(startX, y - 5, pageWidth - margin * 2, rowHeight, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(255, 255, 255);

      let x = startX + 2;
      headers.forEach((header, index) => {
        doc.text(header, x, y);
        x += widths[index];
      });

      y += rowHeight;
    };

    drawHeader();

    rows.forEach(row => {
      if (y > 265) {
        doc.addPage();
        y = 20;
        drawHeader();
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(35, 48, 55);

      let x = startX + 2;
      row.forEach((value, index) => {
        const text = doc.splitTextToSize(
          String(value),
          widths[index] - 4,
        );
        doc.text(text[0] ?? "", x, y);
        x += widths[index];
      });

      doc.setDrawColor(225, 230, 232);
      doc.line(startX, y + 3, pageWidth - margin, y + 3);
      y += rowHeight;
    });
  };

  const finish = () => {
    const pages = doc.getNumberOfPages();

    for (let page = 1; page <= pages; page++) {
      doc.setPage(page);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(120, 130, 135);
      doc.text(
        "SYNTHETIC SAMPLE DOCUMENT - NOT VALID FOR ACTUAL INSURANCE CLAIMS",
        margin,
        287,
      );
      doc.text(`Page ${page} of ${pages}`, pageWidth - margin, 287, {
        align: "right",
      });
    }

    return doc;
  };

  return { doc, section, line, paragraph, table, finish, getY: () => y };
}

function patientDetails(
  section: (heading: string) => void,
  line: (label: string, value: string | number) => void,
  d: ClaimData,
) {
  section("Patient and member details");
  line("Patient name", d.patient);
  line("Date of birth", dateText(d.dob));
  line("Age / Gender", `${d.age} years / ${d.gender}`);
  line("Member ID", d.member);
  line("Policy number", d.policy);
  line("Insurance plan", d.plan);
  line("Contact number", d.phone);
  line("Address", d.address);
}

function makeClaimForm(d: ClaimData) {
  const p = createDocument("Health Insurance Claim Form", d);
  const { section, line, paragraph } = p;

  section("Claim information");
  line("Claim number", d.id);
  line("Claim type", "Hospitalisation - Reimbursement");
  line("Claim submission date", dateText(d.discharge));
  line("Claim status", "Submitted for AI assessment");

  patientDetails(section, line, d);

  section("Hospitalisation details");
  line("Hospital", d.hospital);
  line("Hospital address", d.hospitalAddress);
  line("UHID / Patient number", d.uhid);
  line("Admission date", dateText(d.admission));
  line("Discharge date", dateText(d.discharge));
  line("Treating doctor", d.doctor);
  line("Diagnosis", `${d.diagnosis} (${d.icd})`);
  line("Treatment / procedure", d.procedure);

  section("Claimed expenses");
  line("Hospital bill amount", money(d.hospitalTotal));
  line("Pharmacy bill amount", money(d.pharmacyTotal));
  line("Total amount claimed", money(d.total));
  line("Available sum insured", money(d.sumInsured));

  section("Declaration");
  paragraph(
    "I declare that the information in this sample claim is provided for demonstration and software testing purposes. The accompanying documents represent the supporting records for this synthetic insurance claim.",
  );

  return p.finish();
}

function makeDischargeSummary(d: ClaimData) {
  const p = createDocument("Hospital Discharge Summary", d);
  const { section, line, paragraph } = p;

  section("Hospital information");
  line("Hospital", d.hospital);
  line("Address", d.hospitalAddress);
  line("Hospital phone", d.hospitalPhone);

  section("Patient information");
  line("Patient name", d.patient);
  line("UHID", d.uhid);
  line("Age / Gender", `${d.age} years / ${d.gender}`);
  line("Policy number", d.policy);
  line("Member ID", d.member);

  section("Admission and discharge");
  line("Admission date", dateText(d.admission));
  line("Discharge date", dateText(d.discharge));
  line("Attending consultant", d.doctor);
  line("Department", d.specialty);
  line("Final diagnosis", `${d.diagnosis} (${d.icd})`);
  line("Procedure / treatment", d.procedure);

  section("Clinical summary");
  paragraph(
    `${d.patient} was admitted to ${d.hospital} for evaluation and treatment of ${d.diagnosis}. The patient received appropriate clinical assessment, investigations and treatment under the supervision of ${d.doctor}.`,
  );

  section("Hospital course");
  paragraph(
    `The patient was monitored during the inpatient stay from ${dateText(d.admission)} to ${dateText(d.discharge)}. Treatment was provided as per the clinical condition. The patient showed satisfactory clinical improvement.`,
  );

  section("Condition at discharge");
  line("Discharge condition", "Stable");
  line("Discharge disposition", "Discharged home");
  line("Follow-up", `Review after ${d.followUp} days`);

  section("Discharge advice");
  paragraph(
    "Continue prescribed medicines as advised. Maintain adequate hydration and nutrition. Attend the scheduled follow-up appointment. Seek medical attention if symptoms worsen or new symptoms develop.",
  );

  line("Treating consultant", d.doctor);
  line("Department", d.specialty);

  return p.finish();
}

function makeHospitalBill(d: ClaimData) {
  const p = createDocument("Hospital Final Inpatient Bill", d);
  const { section, line, table } = p;

  section("Hospital details");
  line("Hospital name", d.hospital);
  line("Address", d.hospitalAddress);
  line("Phone", d.hospitalPhone);
  line("Invoice number", d.hospitalBillNo);
  line("Invoice date", dateText(d.discharge));

  section("Patient and policy details");
  line("Patient", d.patient);
  line("UHID", d.uhid);
  line("Policy number", d.policy);
  line("Member ID", d.member);
  line("Admission", dateText(d.admission));
  line("Discharge", dateText(d.discharge));
  line("Consultant", d.doctor);

  section("Itemised inpatient charges");

  table(
    ["Description", "Qty", "Rate (INR)", "Amount (INR)"],
    d.hospitalItems.map(item => [
      item.description,
      item.qty,
      item.rate.toLocaleString("en-IN"),
      item.amount.toLocaleString("en-IN"),
    ]),
    [92, 20, 35, 35],
  );

  section("Bill summary");
  line("Gross hospital charges", money(d.hospitalTotal));
  line("Discount", money(0));
  line("Net amount payable", money(d.hospitalTotal));
  line("Amount claimed", money(d.hospitalTotal));

  return p.finish();
}

function makeMemberCard(d: ClaimData) {
  const p = createDocument("Health Insurance Member ID Card", d);
  const { doc, section, line, paragraph } = p;

  section("Insurance membership card");

  doc.setFillColor(14, 107, 98);
  doc.roundedRect(18, 72, 174, 88, 5, 5, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text(d.insurer, 25, 84);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(d.plan, 25, 93);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(d.patient, 25, 111);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Member ID: ${d.member}`, 25, 122);
  doc.text(`Policy: ${d.policy}`, 25, 131);
  doc.text(`Sum insured: ${money(d.sumInsured)}`, 25, 140);
  doc.text("Synthetic demonstration card", 25, 151);

  p.getY();

  section("Member details");
  line("Member name", d.patient);
  line("Date of birth", dateText(d.dob));
  line("Gender", d.gender);
  line("Member ID", d.member);
  line("Policy number", d.policy);
  line("Plan", d.plan);
  line("Sum insured", money(d.sumInsured));
  line("Insurer", d.insurer);

  section("Policy validity");
  line("Policy start date", `01 Jan ${d.discharge.getFullYear()}`);
  line("Policy end date", `31 Dec ${d.discharge.getFullYear()}`);

  section("Hospitalisation reference");
  line("Claim number", d.id);
  line("Hospital", d.hospital);

  paragraph(
    "This is a synthetic insurance membership card generated for software demonstration and AI document extraction testing. It is not an active insurance card.",
  );

  return p.finish();
}

function makePharmacyBill(d: ClaimData) {
  const p = createDocument("Pharmacy Tax Invoice", d);
  const { section, line, table } = p;

  section("Pharmacy information");
  line("Pharmacy", d.pharmacy);
  line("Address", d.pharmacyAddress);
  line("Invoice number", d.pharmacyBillNo);
  line("Invoice date", dateText(d.discharge));

  section("Patient and prescription details");
  line("Patient name", d.patient);
  line("Prescribed by", d.doctor);
  line("Hospital", d.hospital);
  line("UHID", d.uhid);
  line("Policy number", d.policy);
  line("Claim reference", d.id);

  section("Medicine details");

  table(
    ["Medicine / Description", "Qty", "Rate (INR)", "Amount (INR)"],
    d.pharmacyItems.map(item => [
      item.medicine,
      item.qty,
      item.rate.toFixed(2),
      item.amount.toFixed(2),
    ]),
    [92, 20, 35, 35],
  );

  section("Invoice summary");
  line("Subtotal", money(d.pharmacyTotal));
  line("Tax / adjustments", money(0));
  line("Grand total", money(d.pharmacyTotal));
  line("Payment status", "Paid");

  return p.finish();
}

export async function makeClaim(): Promise<SampleClaim> {
  const data = makeData();
  const zip = new JSZip();

  const documents = [
    {
      name: "01_Health_Insurance_Claim_Form.pdf",
      pdf: makeClaimForm(data),
    },
    {
      name: "02_Hospital_Discharge_Summary.pdf",
      pdf: makeDischargeSummary(data),
    },
    {
      name: "03_Hospital_Itemized_Bill.pdf",
      pdf: makeHospitalBill(data),
    },
    {
      name: "04_Insurance_Member_ID_Card.pdf",
      pdf: makeMemberCard(data),
    },
    {
      name: "05_Pharmacy_Bill.pdf",
      pdf: makePharmacyBill(data),
    },
  ];

  for (const document of documents) {
    zip.file(document.name, document.pdf.output("arraybuffer"));
  }

  const bytes = await zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  return {
    id: data.id,
    name: `sample_claim_${data.id}.zip`,
    bytes,
  };
}
