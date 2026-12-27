"use client";

import { useState } from "react";
import { ApiError, apiBlob } from "@/lib/client/api";
import { download } from "@/lib/client/download";
import { useToast } from "@/components/ui/feedback";
import { DownloadIcon } from "@/components/ui/icons";
import { Button, Card, Notice } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

const t = en.dataExport;
const p = en.dataExportPdfs;

export function ExportData() {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);

  const [busyPdfs, setBusyPdfs] = useState(false);

  const fetchAndSave = async (path: string, fallbackName: string, done: string, failed: string, setLoading: (b: boolean) => void) => {
    setLoading(true);
    setStatus(null);
    try {
      const { blob, filename } = await apiBlob(path, { method: "POST" });
      download(blob, filename ?? fallbackName);
      setStatus({ tone: "ok", text: done });
      toast({ tone: "ok", title: t.savedTitle, description: filename ?? fallbackName });
    } catch (e) {
      setStatus({ tone: "danger", text: e instanceof ApiError ? e.message : failed });
    }
    setLoading(false);
  };
  const run = () => fetchAndSave("/api/account/export", t.fallbackName, t.done, t.failed, setBusy);
  const runPdfs = () => fetchAndSave("/api/account/export/pdfs", p.fallbackName, p.done, p.failed, setBusyPdfs);

  return (
    // The buttons stay siblings of the heading: the keyboard test walks from one to the other.
    <Card className="space-y-4" role="group" aria-labelledby="export-data-title">
      <h3 id="export-data-title" className="font-serif text-xl font-semibold text-ink">
        {t.title}
      </h3>
      <p>{t.body}</p>
      <Button variant="secondary" onClick={run} loading={busy} disabled={busyPdfs}>
        <DownloadIcon />
        {busy ? t.working : t.button}
      </Button>
      <p>{p.body}</p>
      <Button variant="secondary" onClick={runPdfs} loading={busyPdfs} disabled={busy}>
        <DownloadIcon />
        {busyPdfs ? p.working : p.button}
      </Button>
      {/* Errors are announced here; success is announced once, by the toast, so its
          inline copy is visible but not live. */}
      <div role="status" aria-live="polite">
        {status?.tone === "danger" ? <Notice tone="danger">{status.text}</Notice> : null}
      </div>
      {status?.tone === "ok" ? <Notice tone="ok">{status.text}</Notice> : null}
    </Card>
  );
}
