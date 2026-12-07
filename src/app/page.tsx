import { StockShieldWorkspace } from "@/components/StockShieldWorkspace";
import { PRESET_SCENARIOS } from "@/data/presets";
import { SKUS } from "@/data/skus";
import { runSimulationAndOptimize } from "@/lib/engine/knapsack";

export default function Home() {
  const initialPreset = PRESET_SCENARIOS[1];
  const initialSimulation = runSimulationAndOptimize({
    skus: SKUS,
    shocks: initialPreset.shocks,
    serviceLevel: initialPreset.serviceLevel,
    budgetInr: initialPreset.budgetInr,
  });

  return <StockShieldWorkspace initialSimulation={initialSimulation} />;
}
