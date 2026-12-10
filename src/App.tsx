import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { GamsProvider, useGams } from "./lib/store";
import { allowedTabs, Shell } from "./components/Shell";
import Dashboard from "./pages/Dashboard";
import CheckIn from "./pages/CheckIn";
import Roster from "./pages/Roster";
import Leave from "./pages/Leave";
import Audit from "./pages/Audit";
import type { TabId } from "./types";

const PAGES: Record<TabId, () => React.JSX.Element> = {
  dashboard: Dashboard,
  checkin: CheckIn,
  roster: Roster,
  leave: Leave,
  audit: Audit,
};

function Console() {
  const { role } = useGams();
  const [tab, setTab] = useState<TabId>("dashboard");
  const reduce = useReducedMotion();

  useEffect(() => {
    const allowed = allowedTabs(role);
    if (!allowed.includes(tab)) {
      setTab(allowed[0] ?? "checkin");
    }
  }, [role, tab]);

  const Page = PAGES[tab] ?? CheckIn;

  return (
    <Shell tab={tab} onTab={setTab}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          initial={reduce ? false : { y: 10, opacity: 1 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 1 } : { y: -6, opacity: 1 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] as const }}
        >
          <Page />
        </motion.div>
      </AnimatePresence>
    </Shell>
  );
}

export default function App() {
  return (
    <GamsProvider>
      <Console />
    </GamsProvider>
  );
}