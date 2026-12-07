"use client";

import { useMemo, useState } from "react";
import { SKUS } from "@/data/skus";
import type { SimulationSummary, SkuCategory, SkuItem, SupplierId } from "@/lib/types";

interface SkuCatalogTabProps {
  simulation: SimulationSummary;
  onInspectSku: (skuId: string) => void;
}

const SUPPLIERS: readonly ("ALL" | SupplierId)[] = [
  "ALL",
  "SUP-CHAKAN",
  "SUP-PCMC",
  "SUP-TALEGAON",
  "SUP-IMPORT",
];

const CATEGORIES: readonly ("ALL" | SkuCategory)[] = [
  "ALL",
  "Fasteners",
  "Bearings",
  "Gaskets",
  "Sensors",
  "Housings",
];

function CatalogRow({
  sku,
  simulation,
  onInspectSku,
}: {
  sku: SkuItem;
  simulation: SimulationSummary;
  onInspectSku: (skuId: string) => void;
}) {
  const m = simulation.metricsMap[sku.id];
  const sim = simulation.skuResults[sku.id];
  const cls = simulation.abcXyzMap[sku.id]?.combined ?? "—";
  const riskPct = Math.round((sim?.stockoutProbBefore ?? 0) * 100);

  return (
    <tr className="border-b border-slate-100 hover:bg-slate-50">
      <td className="py-2 pr-3 font-semibold text-slate-900">
        {sku.id} · {sku.name}
      </td>
      <td className="py-2 pr-3">
        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">{cls}</span>
      </td>
      <td className="py-2 pr-3">{sku.supplierId}</td>
      <td className="py-2 pr-3">{sku.currentStock.toLocaleString("en-IN")}</td>
      <td className="py-2 pr-3">{m?.daysOfCover ?? 0}d</td>
      <td className="py-2 pr-3">{m?.reorderPoint.toLocaleString("en-IN") ?? 0}</td>
      <td className="py-2 pr-3">₹{(sku.lineStopCostPerDayInr / 100000).toFixed(1)}L/d</td>
      <td className="py-2 pr-3">
        <span className={riskPct > 50 ? "font-bold text-rose-700" : riskPct > 5 ? "font-semibold text-amber-700" : "text-emerald-700"}>
          {riskPct}%
        </span>
      </td>
      <td className="py-2">
        <button
          type="button"
          onClick={() => onInspectSku(sku.id)}
          className="rounded border border-[#4f46e5] px-2 py-1 text-[11px] font-semibold text-[#4f46e5] hover:bg-[#4f46e5] hover:text-white"
        >
          Inspect Chart
        </button>
      </td>
    </tr>
  );
}

function CatalogFilters({
  supplier,
  onSupplierChange,
  category,
  onCategoryChange,
  onlyAtRisk,
  onAtRiskChange,
}: {
  supplier: "ALL" | SupplierId;
  onSupplierChange: (v: "ALL" | SupplierId) => void;
  category: "ALL" | SkuCategory;
  onCategoryChange: (v: "ALL" | SkuCategory) => void;
  onlyAtRisk: boolean;
  onAtRiskChange: (v: boolean) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <label htmlFor="cat-supplier" className="sr-only">Filter by supplier</label>
      <select
        id="cat-supplier"
        value={supplier}
        onChange={(e) => onSupplierChange(e.target.value as "ALL" | SupplierId)}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
      >
        {SUPPLIERS.map((s) => (
          <option key={s} value={s}>{s === "ALL" ? "All Suppliers" : s}</option>
        ))}
      </select>
      <label htmlFor="cat-category" className="sr-only">Filter by category</label>
      <select
        id="cat-category"
        value={category}
        onChange={(e) => onCategoryChange(e.target.value as "ALL" | SkuCategory)}
        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
      >
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>{c === "ALL" ? "All Categories" : c}</option>
        ))}
      </select>
      <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
        <input
          type="checkbox"
          checked={onlyAtRisk}
          onChange={(e) => onAtRiskChange(e.target.checked)}
          className="accent-[#4f46e5]"
        />
        At-Risk Only
      </label>
    </div>
  );
}

export function SkuCatalogTab({ simulation, onInspectSku }: SkuCatalogTabProps) {
  const [supplier, setSupplier] = useState<"ALL" | SupplierId>("ALL");
  const [category, setCategory] = useState<"ALL" | SkuCategory>("ALL");
  const [onlyAtRisk, setOnlyAtRisk] = useState(false);

  const filtered = useMemo(
    () =>
      SKUS.filter((s) => {
        if (supplier !== "ALL" && s.supplierId !== supplier) return false;
        if (category !== "ALL" && s.category !== category) return false;
        if (onlyAtRisk && (simulation.skuResults[s.id]?.stockoutProbBefore ?? 0) <= 0.05) return false;
        return true;
      }),
    [supplier, category, onlyAtRisk, simulation]
  );

  return (
    <section aria-label="Full 32-SKU Catalog and Supplier Exposure" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">32-SKU Catalog & Supplier Exposure ({filtered.length} shown)</h2>
          <p className="text-xs text-slate-600">Filter by supplier, category, or risk status under the active disruption</p>
        </div>
        <CatalogFilters
          supplier={supplier}
          onSupplierChange={setSupplier}
          category={category}
          onCategoryChange={setCategory}
          onlyAtRisk={onlyAtRisk}
          onAtRiskChange={setOnlyAtRisk}
        />
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-800">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2 pr-3">SKU & Component</th>
              <th className="py-2 pr-3">Class</th>
              <th className="py-2 pr-3">Supplier</th>
              <th className="py-2 pr-3">Stock</th>
              <th className="py-2 pr-3">Cover</th>
              <th className="py-2 pr-3">ROP</th>
              <th className="py-2 pr-3">Line-Stop</th>
              <th className="py-2 pr-3">Risk</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((sku) => (
              <CatalogRow key={sku.id} sku={sku} simulation={simulation} onInspectSku={onInspectSku} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
