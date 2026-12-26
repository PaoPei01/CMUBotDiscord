"use client";

import { useState } from "react";
import type { FAQImportResult } from "@campus-qa/database";

import type { AdminLang } from "../lib/i18n";

type CsvImportFormProps = {
  lang: AdminLang;
  requiredHeaders: string[];
};

type ImportResponse =
  | {
      result: FAQImportResult;
    }
  | {
      error: string;
    };

type SummaryKey = Exclude<keyof FAQImportResult, "dryRun" | "validationErrors">;

function getSummaryLabels(lang: AdminLang): Array<[SummaryKey, string]> {
  if (lang === "th") {
    return [
      ["totalRows", "จำนวนแถวทั้งหมด"],
      ["createdFaqs", "สร้าง FAQ ใหม่"],
      ["updatedFaqs", "อัปเดต FAQ เดิม"],
      ["skippedRows", "ข้ามแถว"],
      ["createdSources", "สร้างแหล่งอ้างอิงใหม่"],
      ["updatedSources", "อัปเดตแหล่งอ้างอิง"],
      ["aliasesImported", "Aliases ที่นำเข้า"],
      ["keywordsImported", "Keywords ที่นำเข้า"],
      ["relatedFaqLinksImported", "ลิงก์ที่เกี่ยวข้อง"]
    ];
  }
  return [
    ["totalRows", "Total rows"],
    ["createdFaqs", "Created FAQs"],
    ["updatedFaqs", "Updated FAQs"],
    ["skippedRows", "Skipped rows"],
    ["createdSources", "Created sources"],
    ["updatedSources", "Updated sources"],
    ["aliasesImported", "Aliases"],
    ["keywordsImported", "Keywords"],
    ["relatedFaqLinksImported", "Related links"]
  ];
}

async function postCsv(endpoint: string, file: File): Promise<FAQImportResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(endpoint, {
    body: formData,
    method: "POST"
  });
  const payload = (await response.json()) as ImportResponse;

  if (!response.ok || "error" in payload) {
    throw new Error("error" in payload ? payload.error : "CSV import request failed");
  }

  return payload.result;
}

function SummaryTable({ lang, result }: { lang: AdminLang; result: FAQImportResult }) {
  return (
    <div className="table-wrap">
      <table>
        <tbody>
          {getSummaryLabels(lang).map(([key, label]) => (
            <tr key={key}>
              <th>{label}</th>
              <td>{result[key]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ValidationErrors({ lang, result }: { lang: AdminLang; result: FAQImportResult }) {
  const isTh = lang === "th";
  if (result.validationErrors.length === 0) {
    return (
      <p className="message message-success">
        {isTh ? "ไม่พบข้อผิดพลาดในไฟล์ CSV" : "No validation errors found."}
      </p>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{isTh ? "แถว" : "Row"}</th>
            <th>FAQ ID</th>
            <th>{isTh ? "คอลัมน์" : "Field"}</th>
            <th>{isTh ? "ข้อผิดพลาด" : "Error"}</th>
          </tr>
        </thead>
        <tbody>
          {result.validationErrors.map((error) => (
            <tr key={`${error.rowNumber}-${error.field}-${error.error}`}>
              <td>{error.rowNumber}</td>
              <td>{error.faqId ?? "-"}</td>
              <td>{error.field}</td>
              <td>{error.error}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CsvImportForm({ lang, requiredHeaders }: CsvImportFormProps) {
  const isTh = lang === "th";
  const [file, setFile] = useState<File | null>(null);
  const [dryRunResult, setDryRunResult] = useState<FAQImportResult | null>(null);
  const [commitResult, setCommitResult] = useState<FAQImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<"commit" | "dry-run" | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  async function runImport(mode: "commit" | "dry-run") {
    if (!file) {
      setError(isTh ? "กรุณาเลือกไฟล์ CSV ก่อนครับ" : "Choose a CSV file first.");
      return;
    }

    setError(null);
    setLoading(mode);

    try {
      const result = await postCsv(
        mode === "dry-run" ? "/api/import/faqs/dry-run" : "/api/import/faqs/commit",
        file
      );

      if (mode === "dry-run") {
        setDryRunResult(result);
        setCommitResult(null);
        setConfirmed(false);
      } else {
        setCommitResult(result);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : isTh
            ? "นำเข้าไม่สำเร็จ"
            : "Import failed"
      );
    } finally {
      setLoading(null);
    }
  }

  const canCommit =
    dryRunResult !== null &&
    dryRunResult.validationErrors.length === 0 &&
    confirmed &&
    loading === null;

  function updateSelectedFile(event: React.ChangeEvent<HTMLInputElement>): void {
    const target = event.currentTarget as unknown as {
      files?: ArrayLike<File> | null;
    };
    setFile(target.files?.[0] ?? null);
    setDryRunResult(null);
    setCommitResult(null);
    setConfirmed(false);
  }

  function updateConfirmed(event: React.ChangeEvent<HTMLInputElement>): void {
    const target = event.currentTarget as unknown as {
      checked?: boolean;
    };
    setConfirmed(Boolean(target.checked));
  }

  return (
    <>
      <section className="panel section-gap">
        <h2>{isTh ? "คอลัมน์ CSV ที่จำเป็น" : "Required CSV headers"}</h2>
        <div className="header-list">
          {requiredHeaders.map((header) => (
            <span className="header-chip" key={header}>
              {header}
            </span>
          ))}
        </div>
      </section>

      <section className="panel section-gap">
        <div className="field">
          <label className="field">
            {isTh ? "ไฟล์ CSV" : "CSV file"}
            <input accept=".csv,text/csv" onChange={updateSelectedFile} type="file" />
          </label>
          <label className="checkbox-row" style={{ marginTop: 12 }}>
            <input
              checked={confirmed}
              disabled={!dryRunResult || dryRunResult.validationErrors.length > 0}
              onChange={updateConfirmed}
              type="checkbox"
            />
            <span>
              {isTh
                ? "ฉันตรวจสอบผลทดสอบ (Dry-run) แล้ว และยืนยันนำเข้าไฟล์ CSV นี้เข้าสู่คลัง FAQ จริง"
                : "I reviewed the dry-run summary and want to import this CSV into production FAQ tables."}
            </span>
          </label>
        </div>
        <div className="actions">
          <button
            className="button button-secondary"
            disabled={loading !== null}
            onClick={() => void runImport("dry-run")}
            type="button"
          >
            {loading === "dry-run"
              ? isTh
                ? "กำลังตรวจสอบ..."
                : "Validating..."
              : isTh
                ? "ทดสอบไฟล์ (Dry-run)"
                : "Dry-run preview"}
          </button>
          <button
            className="button"
            disabled={!canCommit}
            onClick={() => void runImport("commit")}
            type="button"
          >
            {loading === "commit"
              ? isTh
                ? "กำลังนำเข้า..."
                : "Importing..."
              : isTh
                ? "ยืนยันนำเข้าข้อมูล"
                : "Confirm import"}
          </button>
        </div>
        {error ? <p className="message message-error section-gap">{error}</p> : null}
        {!canCommit && dryRunResult ? (
          <p className="muted" style={{ marginTop: 10 }}>
            {isTh
              ? "กรุณาแก้ไขข้อผิดพลาดให้หมด (หรือติ๊กยืนยัน) ก่อนกดนำเข้า"
              : "Fix validation errors before confirming import."}
          </p>
        ) : null}
      </section>

      {dryRunResult ? (
        <section className="panel section-gap">
          <h2>{isTh ? "ผลทดสอบไฟล์ (Dry-run preview)" : "Dry-run preview"}</h2>
          <SummaryTable lang={lang} result={dryRunResult} />
          <div className="section-gap">
            <h3 style={{ fontSize: 15, margin: "0 0 10px" }}>
              {isTh ? "รายการข้อผิดพลาด" : "Validation errors"}
            </h3>
            <ValidationErrors lang={lang} result={dryRunResult} />
          </div>
        </section>
      ) : null}

      {commitResult ? (
        <section className="panel section-gap">
          <h2>{isTh ? "สรุปผลการนำเข้า" : "Import summary"}</h2>
          <p className="message message-success">
            {isTh ? "นำเข้าไฟล์ CSV เสร็จสมบูรณ์" : "CSV import completed."}
          </p>
          <SummaryTable lang={lang} result={commitResult} />
        </section>
      ) : null}
    </>
  );
}
