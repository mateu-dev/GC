import type { JSX } from "react";
import { Chart } from "react-chartjs-2";
import { useApi } from "../../util";
import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  type ChartData,
  type Point,
} from "chart.js";

ChartJS.register(
  LinearScale,
  CategoryScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
);

export function Statistics(): JSX.Element {
  const [colorCount] = useApi<ChartData<"line", Point[]>>(
    "/api/analytics/colorcount",
    { datasets: [] },
  );

  const [optimums] = useApi<ChartData<"line", Point[]>>(
    "/api/analytics/optimum",
    { datasets: [] },
  );

  return (
    <div className="w-full h-full min-h-0 grid grid-rows-[45px_minmax(0,1fr)]">
      <div className="flex p-2 border-b border-gray-900">
        <button className="border-r border-gray-900 px-1 grid place-items-center text-gray-600">
          <div className=" hover:bg-gray-900/40 px-4 py-0.5 rounded cursor-pointer">
            ALL
          </div>
        </button>
        <button className="border-r border-gray-900 px-1 grid place-items-center text-gray-600">
          <div className=" hover:bg-gray-900/40 px-4 py-0.5 rounded cursor-pointer">
            GREEDY
          </div>
        </button>
        <button className="border-r border-gray-900 px-1 grid place-items-center text-gray-600">
          <div className=" hover:bg-gray-900/40 px-4 py-0.5 rounded cursor-pointer">
            NAIVE
          </div>
        </button>
        <button className="border-r border-gray-900 px-1 grid place-items-center text-gray-600">
          <div className=" hover:bg-gray-900/40 px-4 py-0.5 rounded cursor-pointer">
            RANDOM
          </div>
        </button>
      </div>
      <div className="w-full h-full min-h-0 grid grid-cols-2 grid-rows-2">
        <div className="relative w-full h-full min-h-0">
          {colorCount && (
            <Chart
              type="line"
              data={colorCount}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  title: {
                    display: true,
                    text: "Mean colors by tabu length",
                  },
                },
                scales: {
                  x: {
                    type: "linear",
                    title: {
                      display: true,
                      text: "Tabu length",
                    },
                  },
                  y: {
                    title: {
                      display: true,
                      text: "Mean colors",
                    },
                  },
                },
              }}
            />
          )}
        </div>
        <div>
                    {optimums && (
            <Chart
              type="line"
              data={optimums}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  title: {
                    display: true,
                    text: "Optimums reached by tabu length",
                  },
                },
                scales: {
                  x: {
                    type: "linear",
                    title: {
                      display: true,
                      text: "Tabu length",
                    },
                  },
                  y: {
                    title: {
                      display: true,
                      text: "Optimum count",
                    },
                  },
                },
              }}
            />
          )}
        </div>
        <div></div>
      </div>
    </div>
  );
}
