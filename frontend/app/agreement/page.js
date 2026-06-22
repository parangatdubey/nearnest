"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function AgreementContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tenantId = searchParams.get("tenantId") || "1";
  const landlordId = searchParams.get("landlordId") || "1";
  const unitId = searchParams.get("unitId") || "1";
  
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [signed, setSigned] = useState(false);

  const handleSign = async () => {
    setSubmitting(true);
    setError("");

    try {
      const createRes = await fetch("/api/agreement/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ tenantId, landlordId, unitId })
      });

      if (!createRes.ok) throw new Error("Failed to create agreement draft");
      const { agreement } = await createRes.json();

      const signRes = await fetch("/api/agreement/sign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ agreementId: agreement.id })
      });

      if (!signRes.ok) throw new Error("Failed to sign agreement");

      setSigned(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (signed) {
    return (
      <div className="mx-auto max-w-xl p-6 lg:p-10">
        <section className="glass-panel text-center p-10">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/20 text-emerald-400">
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className="page-title mt-6">Agreement Signed</h1>
          <p className="subtle-copy mt-4">Your housing agreement has been digitally signed and recorded in our governance ledger.</p>
          <button onClick={() => router.push("/profile")} className="btn-primary mt-8">
            View Dashboard
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl p-6 lg:p-10">
      <section className="glass-panel p-8">
        <div className="eyebrow">Digital Execution</div>
        <h1 className="page-title mt-4">Housing Agreement</h1>
        <p className="subtle-copy mt-2 mb-8">Please review the standard governance guidelines before proceeding.</p>

        {error && <div className="status-banner error mb-4">{error}</div>}

        <div className="rounded-[16px] border border-white/10 bg-black/40 p-6 font-mono text-sm leading-relaxed text-slate-300 max-h-96 overflow-y-auto">
          <h2 className="text-white text-lg mb-4">Standard NearNest Lodging Agreement</h2>
          <p className="mb-4 text-emerald-400">UNIT #{unitId} | TENANT #{tenantId} | LANDLORD #{landlordId}</p>
          <p className="mb-4">1. TERMS OF OCCUPANCY</p>
          <p className="mb-4 text-slate-400 pl-4">The occupant agrees to abide by the structural and operational baselines established by the corridor administration. Any false declarations by either party will be heavily penalized under the trust framework.</p>
          <p className="mb-4">2. RENT AND DEPOSIT</p>
          <p className="mb-4 text-slate-400 pl-4">Payment structure and verification follow the established schedules. Immediate suspensions result from defaults or unresolved SLAs.</p>
          <p className="mb-4">3. GOVERNANCE MANDATE</p>
          <p className="pl-4 text-slate-400">By signing this, you enter into a dynamically verified trust pool, where quality of housing directly impacts platform visibility.</p>
        </div>
        
        <div className="mt-8 flex gap-4">
          <button onClick={() => router.back()} disabled={submitting} className="btn-secondary flex-1">
            Decline
          </button>
          <button onClick={handleSign} disabled={submitting} className="btn-primary flex-1">
            {submitting ? "Processing..." : "Accept & Sign"}
          </button>
        </div>
      </section>
    </div>
  );
}

export default function AgreementPage() {
  return (
    <Suspense fallback={<div className="grid place-items-center p-12"><div className="surface-panel h-32 w-full max-w-xl animate-pulse" /></div>}>
      <AgreementContent />
    </Suspense>
  );
}
