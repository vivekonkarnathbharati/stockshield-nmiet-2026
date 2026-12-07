import type { CustomerId, SkuCategory, SkuItem, SupplierId } from "@/lib/types";

export const SUPPLIER_NAMES: Record<SupplierId, string> = {
  "SUP-CHAKAN": "Chakan Foundry & Forgings",
  "SUP-PCMC": "PCMC Precision Bearings",
  "SUP-TALEGAON": "Talegaon Elastomers & Seals",
  "SUP-IMPORT": "Nhava Sheva Global Imports",
};

export const CUSTOMER_NAMES: Record<CustomerId, string> = {
  "CUST-PUNE-MOTORS": "Pune Motors OEM",
  "CUST-BAJAJ-TIER1": "Bajaj Tier-1 Assemblies",
  "CUST-CHAKAN-EV": "Chakan EV Powertrain",
};

type RawRow = [
  string, string, SkuCategory, SupplierId, boolean, CustomerId[],
  number, number, number, number, number, number, number, number, number, number
];

const RAW_SKUS: RawRow[] = [
  ["SKU-001", "Brake Caliper Bolt M10", "Fasteners", "SUP-CHAKAN", false, ["CUST-PUNE-MOTORS", "CUST-BAJAJ-TIER1"], 40, 0.2, 500, 1000000, 500, 55, 4, 9500, 3000, 12],
  ["SKU-002", "Hub Flange Lock Nut", "Fasteners", "SUP-CHAKAN", false, ["CUST-PUNE-MOTORS"], 28, 0.2, 450, 750000, 420, 45, 4, 8200, 2500, 14],
  ["SKU-003", "Axle Stud High-Tensile", "Fasteners", "SUP-CHAKAN", false, ["CUST-PUNE-MOTORS", "CUST-CHAKAN-EV"], 55, 0.2, 500, 850000, 320, 40, 5, 7800, 2000, 12],
  ["SKU-004", "Cylinder Head Dowel Pin", "Fasteners", "SUP-CHAKAN", false, ["CUST-BAJAJ-TIER1"], 35, 0.2, 400, 600000, 380, 35, 4, 12500, 0, 0],
  ["SKU-005", "Casting Brake Housing", "Housings", "SUP-CHAKAN", false, ["CUST-PUNE-MOTORS"], 620, 0.22, 900, 900000, 48, 8, 6, 1150, 300, 14],
  ["SKU-006", "Differential Carrier Case", "Housings", "SUP-CHAKAN", false, ["CUST-PUNE-MOTORS", "CUST-CHAKAN-EV"], 1450, 0.22, 1100, 950000, 26, 5, 7, 880, 0, 0],
  ["SKU-007", "Chassis Mounting Bracket", "Housings", "SUP-BAJAJ" as SupplierId, false, ["CUST-BAJAJ-TIER1"], 340, 0.2, 650, 400000, 65, 10, 5, 2200, 0, 0].map((v, i) => (i === 3 ? "SUP-CHAKAN" : v)) as RawRow,
  ["SKU-008", "Gearbox Bell Housing", "Housings", "SUP-CHAKAN", false, ["CUST-PUNE-MOTORS"], 1850, 0.22, 1200, 800000, 20, 4, 6, 680, 120, 15],
  ["SKU-009", "Deep Groove Ball Bearing", "Bearings", "SUP-PCMC", false, ["CUST-PUNE-MOTORS", "CUST-CHAKAN-EV"], 850, 0.2, 800, 700000, 32, 6, 5, 1100, 200, 10],
  ["SKU-010", "Tapered Roller Bearing", "Bearings", "SUP-PCMC", false, ["CUST-PUNE-MOTORS"], 1120, 0.2, 850, 650000, 24, 5, 6, 860, 0, 0],
  ["SKU-011", "Clutch Release Bearing", "Bearings", "SUP-PCMC", false, ["CUST-BAJAJ-TIER1"], 640, 0.2, 700, 500000, 40, 7, 5, 1450, 0, 0],
  ["SKU-012", "Needle Thrust Bearing", "Bearings", "SUP-PCMC", false, ["CUST-CHAKAN-EV"], 490, 0.2, 600, 450000, 55, 12, 5, 1950, 0, 0],
  ["SKU-013", "Alternator Rotor Bearing", "Bearings", "SUP-PCMC", false, ["CUST-PUNE-MOTORS"], 390, 0.18, 550, 350000, 60, 9, 4, 2100, 0, 0],
  ["SKU-014", "Steering Column Bearing", "Bearings", "SUP-PCMC", false, ["CUST-BAJAJ-TIER1"], 520, 0.2, 650, 420000, 38, 6, 5, 1350, 0, 0],
  ["SKU-015", "Viton Manifold Gasket", "Gaskets", "SUP-TALEGAON", false, ["CUST-PUNE-MOTORS"], 65, 0.18, 400, 550000, 210, 28, 3, 7200, 0, 0],
  ["SKU-016", "Crankshaft Oil Seal", "Gaskets", "SUP-TALEGAON", false, ["CUST-PUNE-MOTORS", "CUST-BAJAJ-TIER1"], 95, 0.18, 450, 600000, 160, 22, 4, 5600, 0, 0],
  ["SKU-017", "EPDM Coolant O-Ring", "Gaskets", "SUP-TALEGAON", false, ["CUST-CHAKAN-EV"], 22, 0.18, 350, 480000, 340, 45, 3, 11800, 0, 0],
  ["SKU-018", "Exhaust Flange Gasket", "Gaskets", "SUP-TALEGAON", false, ["CUST-PUNE-MOTORS"], 115, 0.18, 450, 380000, 120, 18, 4, 4300, 0, 0],
  ["SKU-019", "Battery Pack Thermal Pad", "Gaskets", "SUP-TALEGAON", false, ["CUST-CHAKAN-EV"], 185, 0.2, 500, 720000, 90, 20, 5, 3200, 0, 0],
  ["SKU-020", "Valve Cover Seal Kit", "Gaskets", "SUP-TALEGAON", false, ["CUST-BAJAJ-TIER1"], 140, 0.18, 450, 320000, 105, 14, 4, 3600, 0, 0],
  ["SKU-021", "Rail Pressure Sensor", "Sensors", "SUP-IMPORT", true, ["CUST-PUNE-MOTORS"], 2000, 0.24, 1500, 920000, 14, 4, 8, 310, 0, 0],
  ["SKU-022", "ABS Wheel Speed Sensor", "Sensors", "SUP-IMPORT", true, ["CUST-PUNE-MOTORS", "CUST-CHAKAN-EV"], 1350, 0.24, 1300, 880000, 22, 5, 8, 480, 100, 12],
  ["SKU-023", "EVBMS Temp Thermistor", "Sensors", "SUP-IMPORT", true, ["CUST-CHAKAN-EV"], 780, 0.22, 1100, 760000, 36, 9, 7, 820, 0, 0],
  ["SKU-024", "Crank Position Hall Sensor", "Sensors", "SUP-IMPORT", true, ["CUST-BAJAJ-TIER1"], 1150, 0.24, 1200, 680000, 18, 4, 8, 590, 0, 0],
  ["SKU-025", "CAN-Bus Transceiver IC", "Sensors", "SUP-IMPORT", true, ["CUST-CHAKAN-EV", "CUST-PUNE-MOTORS"], 460, 0.25, 1400, 960000, 48, 14, 9, 1050, 200, 14],
  ["SKU-026", "Throttle Body Potentiometer", "Sensors", "SUP-IMPORT", true, ["CUST-BAJAJ-TIER1"], 940, 0.22, 1100, 520000, 20, 4, 7, 680, 0, 0],
  ["SKU-027", "M8 Flange Hex Bolt", "Fasteners", "SUP-PCMC", false, ["CUST-BAJAJ-TIER1", "CUST-CHAKAN-EV"], 18, 0.18, 350, 420000, 620, 70, 3, 21000, 0, 0],
  ["SKU-028", "Circlip Retaining Ring", "Fasteners", "SUP-PCMC", false, ["CUST-PUNE-MOTORS"], 12, 0.18, 300, 310000, 540, 65, 3, 19000, 0, 0],
  ["SKU-029", "E-Motor Stator End Cap", "Housings", "SUP-IMPORT", true, ["CUST-CHAKAN-EV"], 2400, 0.24, 1600, 840000, 11, 3, 9, 360, 0, 0],
  ["SKU-030", "Subframe Rubber Bush", "Gaskets", "SUP-TALEGAON", false, ["CUST-PUNE-MOTORS"], 155, 0.18, 450, 410000, 115, 16, 4, 4100, 0, 0],
  ["SKU-031", "Torque Converter Housing", "Housings", "SUP-CHAKAN", false, ["CUST-PUNE-MOTORS"], 2150, 0.22, 1300, 780000, 15, 3, 6, 460, 0, 0],
  ["SKU-032", "Copper Crush Washer 14mm", "Fasteners", "SUP-TALEGAON", false, ["CUST-PUNE-MOTORS", "CUST-BAJAJ-TIER1"], 9, 0.16, 300, 290000, 780, 80, 3, 26000, 0, 0],
];

export const SKUS: readonly SkuItem[] = RAW_SKUS.map((r) => ({
  id: r[0],
  name: r[1],
  category: r[2],
  supplierId: r[3],
  isImported: r[4],
  customerIds: r[5],
  unitCostInr: r[6],
  holdingCostPct: r[7],
  orderCostInr: r[8],
  lineStopCostPerDayInr: r[9],
  dailyDemandMean: r[10],
  dailyDemandStd: r[11],
  baseLeadTimeDays: r[12],
  currentStock: r[13],
  onOrderQty: r[14],
  onOrderEtaDays: r[15],
}));
