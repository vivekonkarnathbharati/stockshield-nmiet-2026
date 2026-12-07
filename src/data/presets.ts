import type { PresetScenario } from "@/lib/types";

export const PRESET_SCENARIOS: readonly PresetScenario[] = [
  {
    id: "chakan-delay",
    label: "Chakan Foundry Delay",
    badge: "+12d Supply",
    description:
      "Furnace breakdown at Chakan Foundry delays fasteners and cast housings by 12 days.",
    budgetInr: 150000,
    serviceLevel: 95,
    sampleMessage:
      "Chakan Foundry ka furnace breakdown ho gaya hai, Brake Caliper Bolt aur Casting Housing dispatch 12 din late hoga.",
    shocks: [
      {
        targetType: "supplier",
        targetId: "SUP-CHAKAN",
        delayDays: 12,
        demandMultiplier: 1,
        evidenceQuote: "Chakan Foundry",
      },
    ],
  },
  {
    id: "festive-oem-surge",
    label: "Festive OEM Surge",
    badge: "+35% Demand",
    description:
      "Pune Motors increases Q4 vehicle assembly schedule by 35% while Chakan Foundry is delayed.",
    budgetInr: 150000,
    serviceLevel: 95,
    sampleMessage:
      "Chakan Foundry dispatch 10 days late due to tooling maintenance. Also Pune Motors called — next month orders are 35% extra.",
    shocks: [
      {
        targetType: "supplier",
        targetId: "SUP-CHAKAN",
        delayDays: 10,
        demandMultiplier: 1,
        evidenceQuote: "Chakan Foundry dispatch 10 days late",
      },
      {
        targetType: "customer",
        targetId: "CUST-PUNE-MOTORS",
        delayDays: 0,
        demandMultiplier: 1.35,
        evidenceQuote: "Pune Motors called — next month orders are 35% extra",
      },
    ],
  },
  {
    id: "port-customs-hold",
    label: "Port Customs Hold",
    badge: "+18d Imports",
    description:
      "Nhava Sheva customs inspection holds all imported sensors and EV modules by 18 days.",
    budgetInr: 180000,
    serviceLevel: 95,
    sampleMessage:
      "Urgent Customs Notice: Nhava Sheva port inspection hold on all imported Pressure Sensors and ABS Modules. Expect an 18-day delay.",
    shocks: [
      {
        targetType: "supplier",
        targetId: "SUP-IMPORT",
        delayDays: 18,
        demandMultiplier: 1,
        evidenceQuote: "18-day delay",
      },
    ],
  },
  {
    id: "working-capital-crunch",
    label: "Working Capital Crunch",
    badge: "₹90K Budget",
    description:
      "Combined foundry + import delays with purchasing budget tightened by 40% to ₹90,000.",
    budgetInr: 90000,
    serviceLevel: 95,
    sampleMessage:
      "Chakan Foundry delayed 8 days and imported sensors delayed 10 days; finance capped this week's PO budget at 90k.",
    shocks: [
      {
        targetType: "supplier",
        targetId: "SUP-CHAKAN",
        delayDays: 8,
        demandMultiplier: 1,
        evidenceQuote: "Chakan Foundry delayed 8 days",
      },
      {
        targetType: "supplier",
        targetId: "SUP-IMPORT",
        delayDays: 10,
        demandMultiplier: 1,
        evidenceQuote: "imported sensors delayed 10 days",
      },
    ],
  },
];
