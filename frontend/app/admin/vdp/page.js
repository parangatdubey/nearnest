"use client";

import { useState, useMemo } from "react";
import useSWR, { useSWRConfig } from "swr";
import { getAdminVDPUsers, verifyAdminKYC, flagAdminUser } from "@/lib/api";
import { getRoleClass, getStatusTone, formatDateTime } from "@/lib/governance";

function UserDetailModal({ user, onClose, onRefresh }) {
  const [flagging, setFlagging] = useState(false);
  const [flagReason, setFlagReason] = useState(user.flagReason || "");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");

  const handleVerify = async () => {
    setVerifying(true);
    setError("");
    try {
      await verifyAdminKYC(user.userId);
      onRefresh();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setVerifying(false);
    }
  };

  const handleFlagChange = async (targetFlagged) => {
    setFlagging(true);
    setError("");
    try {
      await flagAdminUser({
        userId: user.userId,
        flagged: targetFlagged,
        reason: flagReason
      });
      onRefresh();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setFlagging(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="glass-panel modal-content max-w-2xl w-full p-8 relative overflow-hidden">
        <button onClick={onClose} className="absolute top-4 right-4 text-white/40 hover:text-white">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="eyebrow">User Insight</div>
        <h2 className="page-title mt-4">{user.name}</h2>
        <p className="subtle-copy">{user.email}</p>

        {error && <div className="status-banner error mt-4">{error}</div>}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section>
            <h3 className="text-sm font-bold text-white/60 uppercase tracking-widest">Onboarding Status</h3>
            <div className="mt-4 grid gap-3">
              <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-white/40 text-sm">Role</span>
                <span className={getRoleClass(user.role)}>{user.role}</span>
              </div>
              <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-white/40 text-sm">KYC</span>
                <span className={`signal-chip ${getStatusTone(user.kycStatus)}`}>{user.kycStatus}</span>
              </div>
              <div className="flex justify-between p-3 rounded-xl bg-white/5 border border-white/10">
                <span className="text-white/40 text-sm">Agreement</span>
                <span className={`signal-chip ${getStatusTone(user.agreementStatus)}`}>{user.agreementStatus}</span>
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-sm font-bold text-white/60 uppercase tracking-widest">Document Registry</h3>
            <div className="mt-4 grid gap-3">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-white/40 text-xs uppercase">{user.kyc?.type || "Identity"}</p>
                <div className="mt-1 font-mono text-white">{user.kyc?.documentNumber || "Not Provided"}</div>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10">
                <p className="text-white/40 text-xs uppercase">Assigned Unit</p>
                <div className="mt-1 text-white">#{user.assignedUnit || "None"}</div>
              </div>
            </div>
          </section>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10">
          <h3 className="text-sm font-bold text-white/60 mb-4">Risk Management</h3>
          <textarea
            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white placeholder:text-white/20 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            placeholder="Reason for flagging/unflagging..."
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
          />

          <div className="mt-6 flex flex-wrap gap-3">
            {user.kycStatus === "pending" && (
              <button 
                disabled={verifying}
                onClick={handleVerify}
                className="btn-primary"
              >
                {verifying ? "Verifying..." : "Verify KYC"}
              </button>
            )}
            
            {!user.flagged ? (
              <button 
                disabled={flagging}
                onClick={() => handleFlagChange(true)}
                className="signal-chip signal-danger px-6 py-2 rounded-xl"
              >
                {flagging ? "Processing..." : "Flag User"}
              </button>
            ) : (
              <button 
                disabled={flagging}
                onClick={() => handleFlagChange(false)}
                className="signal-chip signal-success px-6 py-2 rounded-xl"
              >
                {flagging ? "Processing..." : "Unflag User"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VDPAdminPage() {
  const { mutate } = useSWRConfig();
  const [page, setPage] = useState(1);
  const [filterRole, setFilterRole] = useState("");
  const [filterKYC, setFilterKYC] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);

  const queryParams = new URLSearchParams({
    page,
    role: filterRole,
    kycStatus: filterKYC,
    status: filterStatus
  }).toString();

  const { data, error, isLoading } = useSWR(`/admin/vdp-users?${queryParams}`, () => getAdminVDPUsers(queryParams));

  const totalPages = data?.totalPages || 1;

  const handleRefresh = () => {
    mutate((key) => typeof key === 'string' && key.startsWith('/admin/vdp-users'));
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Flagged": return "signal-danger";
      case "Active Tenant": return "signal-success";
      case "Awaiting Agreement":
      case "Agreement Pending":
      case "KYC Pending": return "signal-warning";
      default: return "signal-info";
    }
  };

  return (
    <div className="grid gap-6 p-6 lg:p-10">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="eyebrow">Governance Control</div>
          <h1 className="page-title mt-2">VDP Monitoring</h1>
        </div>
      </header>

      <section className="glass-panel p-6 flex flex-wrap gap-4 items-end">
        <div className="flex-1 min-w-[240px]">
          <label className="text-[11px] uppercase tracking-widest text-white/40 mb-2 block">Search Pool</label>
          <input 
            type="text"
            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            placeholder="Search name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="w-40">
          <label className="text-[11px] uppercase tracking-widest text-white/40 mb-2 block">Role</label>
          <select 
            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none"
            value={filterRole}
            onChange={(e) => { setFilterRole(e.target.value); setPage(1); }}
          >
            <option value="" className="bg-slate-900">All Roles</option>
            <option value="student" className="bg-slate-900">Student</option>
            <option value="landlord" className="bg-slate-900">Landlord</option>
          </select>
        </div>
        <div className="w-48">
          <label className="text-[11px] uppercase tracking-widest text-white/40 mb-2 block">Status</label>
          <select 
            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:outline-none"
            value={filterStatus}
            onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
          >
            <option value="" className="bg-slate-900">All Statuses</option>
            <option value="flagged" className="bg-slate-900 text-red-400">Flagged</option>
            <option value="active tenant" className="bg-slate-900 text-emerald-400">Active Tenant</option>
            <option value="kyc pending" className="bg-slate-900 text-amber-400">KYC Pending</option>
          </select>
        </div>
      </section>

      {error && <div className="status-banner error">{error.message}</div>}

      <div className="glass-panel overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <th className="p-4 text-[11px] uppercase tracking-widest text-white/40">User</th>
                <th className="p-4 text-[11px] uppercase tracking-widest text-white/40">Role</th>
                <th className="p-4 text-[11px] uppercase tracking-widest text-white/40">Onboarding</th>
                <th className="p-4 text-[11px] uppercase tracking-widest text-white/40">Latest Signal</th>
                <th className="p-4 text-[11px] uppercase tracking-widest text-white/40">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse border-b border-white/5">
                    <td colSpan={5} className="p-6"><div className="h-6 bg-white/5 rounded-full w-full" /></td>
                  </tr>
                ))
              ) : data?.data?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-12 text-center text-white/20 italic">No users found in demand pool matching these filters.</td>
                </tr>
              ) : (
                data?.data?.map((user) => (
                  <tr 
                    key={user.userId} 
                    onClick={() => setSelectedUser(user)}
                    className="border-b border-white/5 hover:bg-white/5 cursor-pointer transition-colors"
                  >
                    <td className="p-4">
                      <div className="font-bold text-white">{user.name}</div>
                      <div className="text-xs text-white/40">{user.email}</div>
                    </td>
                    <td className="p-4">
                      <span className={getRoleClass(user.role)}>{user.role}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-white/30 uppercase w-12">KYC</span>
                          <div className={`h-1.5 w-12 rounded-full overflow-hidden bg-white/10`}>
                            <div className={`h-full ${user.kycStatus === 'verified' ? 'bg-emerald-400' : user.kycStatus === 'pending' ? 'bg-amber-400' : 'bg-transparent'}`} style={{ width: '100%' }} />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-white/30 uppercase w-12">AGR</span>
                          <div className={`h-1.5 w-12 rounded-full overflow-hidden bg-white/10`}>
                            <div className={`h-full ${user.agreementStatus === 'signed' ? 'bg-emerald-400' : user.agreementStatus === 'pending' ? 'bg-amber-400' : 'bg-transparent'}`} style={{ width: '100%' }} />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-white text-sm">{formatDateTime(user.lastActivity)}</div>
                      <div className="text-white/40 text-[10px] uppercase">Last Trace</div>
                    </td>
                    <td className="p-4">
                      <span className={`signal-chip ${getStatusColor(user.derivedStatus)}`}>
                        {user.derivedStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-white/10 bg-white/5 flex items-center justify-between">
          <div className="text-sm text-white/40">
            Showing Page {page} of {totalPages}
          </div>
          <div className="flex gap-2">
            <button 
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white disabled:opacity-30"
            >
              Previous
            </button>
            <button 
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {selectedUser && (
        <UserDetailModal 
          user={selectedUser} 
          onClose={() => setSelectedUser(null)} 
          onRefresh={handleRefresh}
        />
      )}
    </div>
  );
}
