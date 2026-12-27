function spreadsheetSafe(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  // Prefix formula-like cells so spreadsheet software treats them as text.
  return /^\s*[=+\-@]/.test(text) ? "'" + text : text;
}

export function quoteCsvCell(value) {
  return '"' + spreadsheetSafe(value).replace(/"/g, '""') + '"';
}

export function serializeCsvRows(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((row) => (Array.isArray(row) ? row : []).map(quoteCsvCell).join(","))
    .join("\r\n");
}

export function downloadCsv(csv, filename = "export.csv") {
  if (typeof document === "undefined" || typeof URL === "undefined" || typeof Blob === "undefined") {
    throw new Error("CSV export is not available in this environment.");
  }
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  let link = null;
  try {
    link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
  } finally {
    if (link && link.parentNode) link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
