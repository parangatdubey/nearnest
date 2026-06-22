"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import DawnChat from "@/components/dawn/DawnChat";
import DawnRobotIcon from "@/components/dawn/DawnRobotIcon";

export default function DawnLauncher() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const unitMatch = pathname?.match(/^\/unit\/(\d+)(?:\/|$)/);
  const corridorMatch = pathname?.match(/^\/corridor\/(\d+)(?:\/|$)/);
  const currentUnitId = unitMatch ? Number(unitMatch[1]) : null;
  const currentCorridorId = corridorMatch ? Number(corridorMatch[1]) : null;

  return (
    <>
      <DawnChat
        open={open}
        onClose={() => setOpen(false)}
        pageContext={{
          unitId: currentUnitId,
          corridorId: currentCorridorId,
        }}
      />
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="fixed bottom-[24px] right-[24px] z-50 animate-dawn-breathe grid h-16 w-16 place-items-center rounded-full border border-black/10 transition-all duration-300 hover:scale-[1.05]"
        style={{
          background: "linear-gradient(135deg, var(--accent-mint), var(--accent-cyan), #d9fff4)",
          boxShadow: "0 12px 40px rgba(0, 0, 0, 0.2)",
        }}
        aria-label="Open Dawn Assistant"
      >
        <div className="h-8 w-8" style={{ color: "var(--text-inverse)" }}>
          <DawnRobotIcon />
        </div>
      </button>
    </>
  );
}
