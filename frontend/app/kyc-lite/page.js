"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function KYCPage() {
  const router = useRouter();
  const [status, setStatus] = useState("loading");
  const [type, setType] = useState("aadhaar");
  const [documentNumber, setDocumentNumber] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function checkStatus() {
      try {
        const res = await fetch("/api/kyc/status", {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
        });
        if (res.ok) {
          const data = await res.json();
          if (data.kycStatus === "pending" || data.kycStatus === "verified") {
            setStatus("done");
            return;
          }
        }
        setStatus("form");
      } catch (err) {
        setStatus("form");
      }
    }
    checkStatus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/kyc/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ type, documentNumber })
      });

      if (!res.ok) throw new Error("Failed to submit KYC");

      setStatus("done");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (status === "loading") {
    return <div className="grid place-items-center p-12"><div className="surface-panel h-32 w-full max-w-xl animate-pulse" /></div>;
  }

  if (status === "done") {
    return (
      <div className="mx-auto max-w-xl p-6 lg:p-10">
        <section className="glass-panel text-center p-10">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/20 text-emerald-400">
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="page-title mt-6">Verification Pending</h1>
          <p className="subtle-copy mt-4">Your identity documents have been submitted and are under review. You can safely continue browsing.</p>
          <button onClick={() => router.back()} className="btn-primary mt-8">
            Continue Browsing
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl p-6 lg:p-10">
      <section className="glass-panel p-8">
        <div className="eyebrow">Progressive Verification</div>
        <h1 className="page-title mt-4">KYC Details</h1>
        <p className="subtle-copy mt-2">Please verify your identity before booking or shortlisting this property.</p>
        
        {error && <div className="status-banner error mt-4">{error}</div>}

        <form onSubmit={handleSubmit} className="mt-8 grid gap-5">
          <div>
            <label className="text-sm font-medium text-slate-300">Document Type</label>
            <select 
              className="mt-2 block w-full rounded-[12px] border border-white/10 bg-white/5 p-3 text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              value={type}
              onChange={e => setType(e.target.value)}
            >
              <option value="aadhaar" className="bg-slate-900">Aadhaar Card</option>
              <option value="pan" className="bg-slate-900">PAN Card</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-slate-300">Document Number</label>
            <input 
              required
              type="text" 
              className="mt-2 block w-full rounded-[12px] border border-white/10 bg-white/5 p-3 text-white placeholder:text-white/20 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              placeholder={`Enter your ${type.toUpperCase()} number`}
              value={documentNumber}
              onChange={e => setDocumentNumber(e.target.value)}
            />
          </div>
          
          <div className="mt-4 flex gap-3">
            <button type="button" onClick={() => router.back()} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary flex-1">
              {submitting ? "Verifying..." : "Submit ID"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
