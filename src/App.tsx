import { useState } from "react";
import { Dashboard } from "./components/Dashboard";
import {
  ChartLine,
  Cog,
  FileBox,
  Globe,
  Play,
  Settings,
  Trophy,
} from "lucide-react";
import { cl } from "./util";
import { Problems } from "./components/Problems";
import { Launcher } from "./components/launcher/Launcher";
import { SettingsDialog } from "./components/dialog/SettingsDialog";
import { Statistics } from "./components/stats/StatsMain";

const PAGES = [
  {
    name: "DASHBOARD",
    icon: <Globe />,
    component: <Dashboard />,
  },
  {
    name: "LAUNCH",
    icon: <Play />,
    component: <Launcher />,
  },
  {
    name: "STATISTICS",
    icon: <ChartLine />,
    component: <Statistics />,
  },
  {
    name: "LEADERBOARD",
    icon: <Trophy />,
    component: <></>,
  },
  {
    name: "PROBLEMS",
    icon: <FileBox />,
    component: <Problems />,
  },
  {
    name: "ALGORITHM",
    icon: <Cog />,
    component: <></>,
  },
];

const DEFAULT_PAGE = PAGES[0];

function App() {
  const [currentPage, setCurrentPage] = useState(DEFAULT_PAGE);

  return (
    <main className="w-screen h-screen min-w-0 grid grid-cols-[15%_minmax(0,1fr)] bg-gray-950">
      <SettingsDialog />
      <div className="w-full h-full bg-gray-900 border-r border-gray-800 shadow-2xl flex flex-col items-center justify-start gap-1 px-1">
        <h3 className="text-gray-100 text-lg font-semibold w-full text-center py-4">
          GRAPH COLORING
        </h3>
        <hr className="w-full border-gray-700" />
        {PAGES.map((page, index) => (
          <button
            className={cl(
              "flex gap-2 px-4 py-2 justify-between border-b rounded border-gray-800/70 w-full cursor-pointer",
              page === currentPage
                ? "text-gray-200 bg-gray-700/30"
                : "text-gray-400",
            )}
            onClick={() => setCurrentPage(PAGES[index])}
          >
            {page.icon} <p className="w-full">{page.name.toUpperCase()}</p>
          </button>
        ))}
        <div className="w-full flex flex-row-reverse gap-2 mt-auto p-2">
          <button
            className="border border-gray-800 rounded p-2 aspect-square hover:bg-gray-800/50 cursor-pointer"
            onClick={() => SettingsDialog.upsert()}
          >
            <Settings className="text-gray-500" />
          </button>
        </div>
      </div>
      {currentPage.component}
    </main>
  );
}

export default App;
