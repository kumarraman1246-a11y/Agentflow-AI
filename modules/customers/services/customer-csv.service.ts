export interface CsvCustomerRow {
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  notes?: string;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    const next = line[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }

  fields.push(current.trim());
  return fields;
}

function escapeCsvField(value: string | null | undefined): string {
  const str = value ?? "";
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Parses a CSV string with a header row (name, email, phone, company, notes).
 */
export function parseCustomerCsv(csvText: string): CsvCustomerRow[] {
  const lines = csvText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error("CSV must include a header row and at least one data row.");
  }

  const headers = parseCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const nameIdx = headers.findIndex((h) => h === "name" || h === "full_name" || h === "fullname");
  if (nameIdx === -1) {
    throw new Error('CSV header must include a "name" column.');
  }

  const emailIdx = headers.indexOf("email");
  const phoneIdx = headers.indexOf("phone");
  const companyIdx = headers.indexOf("company");
  const notesIdx = headers.indexOf("notes");

  const rows: CsvCustomerRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvLine(lines[i]!);
    const name = cols[nameIdx]?.trim();
    if (!name) continue;

    rows.push({
      name: name.slice(0, 150),
      email: emailIdx >= 0 && cols[emailIdx] ? cols[emailIdx]!.slice(0, 255) : undefined,
      phone: phoneIdx >= 0 && cols[phoneIdx] ? cols[phoneIdx]!.slice(0, 20) : undefined,
      company: companyIdx >= 0 && cols[companyIdx] ? cols[companyIdx]!.slice(0, 150) : undefined,
      notes: notesIdx >= 0 && cols[notesIdx] ? cols[notesIdx]!.slice(0, 5000) : undefined,
    });
  }

  if (rows.length === 0) {
    throw new Error("No valid customer rows found in CSV.");
  }

  return rows;
}

/**
 * Serializes customer records into an RFC-4180 CSV string.
 */
export function serializeCustomersToCsv(
  customers: Array<{
    name: string;
    email?: string | null;
    phone?: string | null;
    company?: string | null;
    notes?: string | null;
  }>,
): string {
  const header = "name,email,phone,company,notes";
  const rows = customers.map((c) =>
    [
      escapeCsvField(c.name),
      escapeCsvField(c.email),
      escapeCsvField(c.phone),
      escapeCsvField(c.company),
      escapeCsvField(c.notes),
    ].join(","),
  );
  return [header, ...rows].join("\n");
}
