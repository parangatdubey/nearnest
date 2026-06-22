"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getParentDashboard, getStudentUnitDetail, explainUnit, getUnitPayments, markPaymentPaid, getUnitStayLogs } from "@/lib/api";
import { formatDateTime, getStatusTone, getTrustBand } from "@/lib/governance";

export default function ParentDashboardPage() {
  const router = useRouter();
  const [role, setRole] = useState("");
  const [userName, setUserName] = useState("");
  const [occupant, setOccupant] = useState(null);
  const [unitDetail, setUnitDetail] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [payments, setPayments] = useState([]);
  const [stayLogs, setStayLogs] = useState([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentForm, setPaymentForm] = useState({ month: "", amount: "", proofUrl: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [complaintFilter, setComplaintFilter] = useState("all"); 

  useEffect(() => {
    const storedRole = localStorage.getItem("role");
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    setRole(storedRole);
    setUserName(user.name || "Guardian");
  }, []);

  function Countdown({ ms }) {
    const [remaining, setRemaining] = useState(Number(ms || 0));
    useEffect(() => { setRemaining(Number(ms || 0)); }, [ms]);
    useEffect(() => {
      if (ms == null) return undefined;
      const id = window.setInterval(() => setRemaining((current) => current - 1000), 1000);
      return () => window.clearInterval(id);
    }, [ms]);
    if (ms == null) return null;
    if (remaining <= 0) return <span className="signal-chip signal-danger text-[10px]">Breached</span>;
    const totalSeconds = Math.floor(remaining / 1000);
    const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
    const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
    return <span className="signal-chip signal-warning text-[10px]">{`${hours}:${minutes} left`}</span>;
  }

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const dashRes = await getParentDashboard();
      setOccupant(dashRes.occupant);
      
      if (dashRes.occupant?.unitId) {
        const [detail, pays, logs] = await Promise.all([
          getStudentUnitDetail(dashRes.occupant.unitId),
          getUnitPayments(dashRes.occupant.unitId).catch(() => []),
          getUnitStayLogs(dashRes.occupant.unitId).catch(() => [])
        ]);
        setUnitDetail(detail);
        setPayments(pays);
        setStayLogs(logs);
        if (detail?.discovery?.rent) {
          setPaymentForm(f => ({ ...f, amount: detail.discovery.rent }));
        }
      }
    } catch (err) {
      setError(err.message || "Failed to load dashboard data. Assuming session expiration.");
      if (err.message?.includes("401")) {
        setTimeout(() => router.push("/login?reason=session-expired"), 2000);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [router]);

  async function handleExplain() {
    if (!occupant?.unitId) return;
    try {
      const payload = await explainUnit(occupant.unitId);
      setExplanation(payload);
    } catch (err) {
      setError("Unable to explain trust score.");
    }
  }

  async function handleMarkPaid() {
    if (!paymentForm.month || !paymentForm.amount) {
      setError("Month and amount are required.");
      return;
    }
    setLoading(true);
    try {
      await markPaymentPaid({
        unitId: occupant.unitId,
        month: paymentForm.month,
        amount: Number(paymentForm.amount),
        proofUrl: paymentForm.proofUrl
      });
      setShowPaymentModal(false);
      await loadData();
    } catch (err) {
      setError(err.message || "Failed to mark as paid.");
    } finally {
      setLoading(false);
    }
  }

  const statusLabels = {
    PENDING: "Outstanding",
    PAID: "Awaiting Verification",
    VERIFIED: "Settled"
  };

  const trustScore = unitDetail?.trustSignals?.trustScore || 0;
  const trust = getTrustBand(trustScore);
  const status = unitDetail?.transparency?.visibleToStudents ? "visible" : "at_risk";

  const allComplaints = useMemo(() => {
    return unitDetail?.transparency?.ownComplaintHistory || [];
  }, [unitDetail]);

  const metrics = useMemo(() => {
    const resolved = allComplaints.filter(c => c.resolved).length;
    const open = allComplaints.filter(c => !c.resolved).length;
    const breached = allComplaints.filter(c => c.slaStatus === "late" || c.slaStatus === "sla_breached").length;
    return { total: allComplaints.length, resolved, open, breached };
  }, [allComplaints]);

  const filteredComplaints = useMemo(() => {
    if (complaintFilter === "active") return allComplaints.filter(c => !c.resolved);
    if (complaintFilter === "resolved") return allComplaints.filter(c => c.resolved);
    return allComplaints;
  }, [allComplaints, complaintFilter]);

  if (loading) return <div className="pageShell grid place-items-center"><p className="animate-pulse">Loading integrated guardian dashboard...</p></div>;
  if (error) return <div className="pageShell grid place-items-center"><div className="status-banner error">{error}</div></div>;

  return (
    <div className="pageShell grid gap-8 pb-20">
      <header className="mb-6 text-center fade-in-up">
        <h1 className="hero-heading text-gradient" style={{ fontSize: "2.5rem" }}>Guardian Command Center</h1>
        <p className="mt-3 text-lg" style={{ color: "var(--text-muted)" }}>
          Welcome back, {userName}. Monitoring transparency for your child.
        </p>
      </header>

      {/* Identity & Discovery Header */}
      <section className="glass-panel-strong blueprint-border p-8">
        <div className="grid gap-8 lg:grid-cols-[1.5fr,1fr]">
          <div className="flex flex-col justify-between">
            <div>
              <div className="eyebrow">Student Identity</div>
              <h2 className="text-3xl font-bold text-white mt-4">{occupant?.student?.name}</h2>
              <div className="mt-4 flex flex-wrap gap-3">
                <span className="signal-chip signal-info font-mono">{occupant?.publicId}</span>
                <span className={`signal-chip ${getStatusTone(status)}`}>{status === "visible" ? "Approved & Verified" : "Under Review"}</span>
                <span className="signal-chip bg-white/5 border border-white/10 text-slate-400">Since {occupant?.startDate ? new Date(occupant.startDate).toLocaleDateString() : "N/A"}</span>
              </div>
            </div>
            
            <div className="mt-8 pt-8 soft-divider grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Location</p>
                <p className="font-semibold text-slate-300 mt-1">Unit {occupant?.unitId} • Room {occupant?.roomNumber}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-slate-500">Region</p>
                <p className="font-semibold text-slate-300 mt-1">{occupant?.unit?.corridor?.name || "Main Corridor"}</p>
              </div>
            </div>
          </div>

          <div className="rounded-[32px] border border-white/10 bg-white/5 p-6 flex flex-col justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-slate-500">Current Trust Score</p>
              <div className="flex items-baseline gap-2 mt-2">
                <strong className="text-5xl text-white">{trustScore}</strong>
                <span className={`text-sm font-semibold ${trust.tone.replace('signal-', 'text-')}`}>{trust.label}</span>
              </div>
              <div className="mt-6 trust-track h-2 bg-white/5 overflow-hidden rounded-full">
                <div className={`trust-fill h-full ${trust.fillClass} transition-all duration-1000`} style={{ width: `${trustScore}%` }} />
              </div>
            </div>
            <button className="btn-secondary w-full mt-8" onClick={handleExplain}>
              Explain Trust Signals
            </button>
          </div>
        </div>
      </section>

      {/* Integrated Unit Details & Logic */}
      <div className="grid gap-6 lg:grid-cols-2">
        
        {/* Trust Signals & Breakdown */}
        <article className="glass-panel p-6">
          <div className="eyebrow">Governance Transparency</div>
          <h3 className="section-title mt-4">Active Trust Breakdown</h3>
          <div className="mt-6 grid gap-3">
            {unitDetail?.transparency?.visibilityReasons?.map((reason, idx) => (
              <div key={idx} className="p-4 rounded-2xl border border-white/10 bg-black/20 text-sm leading-relaxed text-slate-300">
                {reason}
              </div>
            )) || (
              <p className="text-sm text-slate-500">Fetching live transparency signals...</p>
            )}
            {explanation?.visibilityReasons?.map((note, idx) => (
              <div key={`exp-${idx}`} className="p-4 rounded-2xl border border-sky-300/20 bg-sky-300/10 text-sm leading-relaxed text-sky-200">
                {note}
              </div>
            ))}
          </div>
        </article>

        {/* Evidence & Media */}
        <article className="glass-panel p-6">
          <div className="eyebrow">Evidence Layer</div>
          <h3 className="section-title mt-4">Photos & Proof</h3>
          <div className="mt-6 grid gap-3 overflow-y-auto max-h-[300px] pr-2 custom-scrollbar">
            {unitDetail?.discovery?.media?.length > 0 ? (
              unitDetail.discovery.media.map((item) => (
                <div key={item.id} className="p-4 rounded-2xl border border-white/10 bg-white/5">
                  <div className="flex items-center justify-between mb-2">
                    <span className="signal-chip signal-info text-[10px]">{item.type}</span>
                    <span className="text-[10px] text-slate-500">{formatDateTime(item.createdAt)}</span>
                  </div>
                  <p className="text-xs text-slate-400 break-all">{item.publicUrl || "Evidence file securely attached."}</p>
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-slate-500">No active evidence records.</div>
            )}
          </div>
        </article>
      </div>

      {/* Rent Payments section */}
      <section className="glass-panel p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="eyebrow">Financial Transparency</div>
            <h3 className="section-title mt-2">Rent Payment Tracking</h3>
          </div>
          <button className="btn-primary" onClick={() => setShowPaymentModal(true)}>
            Report New Payment
          </button>
        </div>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10">
                <th className="pb-4 text-[10px] uppercase tracking-widest text-slate-500">Month</th>
                <th className="pb-4 text-[10px] uppercase tracking-widest text-slate-500">Amount</th>
                <th className="pb-4 text-[10px] uppercase tracking-widest text-slate-500">Status</th>
                <th className="pb-4 text-[10px] uppercase tracking-widest text-slate-500">Paid By</th>
                <th className="pb-4 text-[10px] uppercase tracking-widest text-slate-500">Last Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-500">No payment history found.</td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-4 font-mono text-sm text-slate-300">{p.month}</td>
                    <td className="py-4 text-sm text-slate-300">${p.amount}</td>
                    <td className="py-4">
                      <span className={`signal-chip ${p.status === 'VERIFIED' ? 'signal-success' : p.status === 'PAID' ? 'signal-warning' : 'bg-white/5'}`}>
                        {statusLabels[p.status] || p.status}
                      </span>
                    </td>
                    <td className="py-4 text-xs text-slate-400 capitalize">{p.paidBy || "N/A"}</td>
                    <td className="py-4 text-xs text-slate-500">{formatDateTime(p.updatedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 backdrop-blur-sm p-4">
          <div className="glass-panel-strong blueprint-border max-w-md w-full p-8">
            <h3 className="text-2xl font-bold text-white mb-6">Report Rent Payment</h3>
            <div className="grid gap-4">
              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-widest text-slate-500">Month (YYYY-MM)</span>
                <input 
                  type="month" 
                  className="input-shell" 
                  value={paymentForm.month} 
                  onChange={e => setPaymentForm({...paymentForm, month: e.target.value})}
                />
              </label>
              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-widest text-slate-500">Amount Paid ($)</span>
                <input 
                  type="number" 
                  className="input-shell" 
                  value={paymentForm.amount} 
                  onChange={e => setPaymentForm({...paymentForm, amount: e.target.value})}
                />
              </label>
              <label className="grid gap-2">
                <span className="text-xs uppercase tracking-widest text-slate-500">Proof URL (Optional)</span>
                <input 
                  type="url" 
                  className="input-shell" 
                  placeholder="https://..."
                  value={paymentForm.proofUrl} 
                  onChange={e => setPaymentForm({...paymentForm, proofUrl: e.target.value})}
                />
              </label>
              <div className="flex gap-4 mt-6">
                <button className="btn-primary flex-1" onClick={handleMarkPaid}>Confirm Payment</button>
                <button className="btn-secondary" onClick={() => setShowPaymentModal(false)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Integrated Complaint Command Center */}
      <section className="glass-panel p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="eyebrow">Governance Stream</div>
            <h3 className="section-title mt-2">Child's Unit Incident Monitoring</h3>
          </div>
          
          <div className="flex items-center gap-2 p-1 bg-white/5 rounded-2xl border border-white/10">
            {["all", "active", "resolved"].map((f) => (
              <button
                key={f}
                onClick={() => setComplaintFilter(f)}
                className={`px-4 py-1.5 rounded-xl text-xs font-medium transition-all ${
                  complaintFilter === f ? "bg-white/10 text-white shadow-sm" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Local Metrics Tiles */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="metric-tile">
            <p>Total Issues</p>
            <strong>{metrics.total}</strong>
            <span>All time history</span>
          </div>
          <div className="metric-tile">
            <p>Active</p>
            <strong className="text-orange-400">{metrics.open}</strong>
            <span>Impacting trust now</span>
          </div>
          <div className="metric-tile">
            <p>Resolved</p>
            <strong className="text-emerald-400">{metrics.resolved}</strong>
            <span>Verified fixes</span>
          </div>
          <div className="metric-tile">
            <p>Breached</p>
            <strong className="text-rose-400">{metrics.breached}</strong>
            <span>SLA violations</span>
          </div>
        </div>

        <div className="mt-8 grid gap-4 overflow-y-auto max-h-[600px] pr-2 custom-scrollbar">
          {filteredComplaints.length === 0 ? (
            <div className="text-center py-20 border border-dashed border-white/10 rounded-[32px] text-slate-500">
              No complaint records found for the selected view.
            </div>
          ) : (
            filteredComplaints.map((complaint) => (
              <article key={complaint.id} className="rounded-[28px] border border-white/10 bg-white/5 p-6 hover:bg-white/[0.07] transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap gap-2">
                    <span className={`signal-chip ${getStatusTone(complaint.slaStatus)}`}>{complaint.slaStatus || "Open"}</span>
                    <span className="signal-chip signal-info">Severity {complaint.severity}</span>
                    {complaint.incidentType ? <span className="signal-chip signal-warning">{complaint.incidentType}</span> : null}
                  </div>
                  {!complaint.resolved ? (
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] uppercase tracking-widest text-slate-500">SLA Timer</span>
                      <Countdown ms={complaint.slaCountdownMs} />
                    </div>
                  ) : (
                    <span className="signal-chip signal-success">Resolved {formatDateTime(complaint.resolvedAt)}</span>
                  )}
                </div>

                <p className="mt-5 text-base leading-7 text-slate-200">{complaint.message || "No description provided."}</p>

                <div className="mt-6 pt-6 border-t border-white/5 grid gap-4 md:grid-cols-2">
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.5)]" />
                    <span className="text-xs text-slate-400">Created: {formatDateTime(complaint.createdAt)}</span>
                  </div>
                  <div className="flex items-center gap-3 md:justify-end">
                    <span className="text-[10px] uppercase tracking-widest text-slate-500">Trust Impact:</span>
                    <span className="text-xs font-mono text-white bg-white/5 px-2 py-1 rounded-lg border border-white/10">
                      {complaint.trustImpactHint ?? "Calculated by Governance Engine"}
                    </span>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Guest Activity Monitoring */}
      <section className="glass-panel p-8">
        <div className="eyebrow">Visitor Transparency</div>
        <h3 className="section-title mt-2">Child's Unit Stay Logs</h3>
        
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {!stayLogs || stayLogs.length === 0 ? (
            <div className="col-span-full text-center py-10 text-slate-500 border border-dashed border-white/10 rounded-[32px]">
              No visitor activity recorded for this occupancy.
            </div>
          ) : (
            stayLogs.map((log) => (
              <div key={log.id} className="p-5 rounded-[24px] border border-white/10 bg-white/5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className={`signal-chip ${log.status === 'ACTIVE' ? 'signal-success' : 'bg-white/5'}`}>
                      {log.status === 'ACTIVE' ? 'On Site' : 'Completed'}
                    </span>
                    <span className="text-[10px] text-slate-500">{new Date(log.startDate).toLocaleDateString()}</span>
                  </div>
                  <h4 className="text-white font-semibold">{log.guestNameRaw}</h4>
                  <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-widest">{log.guestPhone || "No contact info"}</p>
                </div>
                <div className="mt-4 pt-4 border-t border-white/5 text-[11px] text-slate-400">
                  Stay: {new Date(log.startDate).toLocaleDateString()} — {new Date(log.endDate).toLocaleDateString()}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Footer Disclaimer */}
      <footer className="mt-4 text-center">
        <p className="text-xs text-slate-600 bg-white/5 inline-block px-4 py-2 rounded-full border border-white/5">
          Guardian Command Center • Read-Only Governance Access • NearNest Safety Network
        </p>
      </footer>
    </div>
  );
}
