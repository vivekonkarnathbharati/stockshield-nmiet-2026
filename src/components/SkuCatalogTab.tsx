"use client";

import { memo, useMemo, useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { SAMPLE_SKU_CSV, type CsvImportSummary } from "@/lib/engine/csvImport";
import type { SimulationSummary, SkuCategory, SkuItem } from "@/lib/types";

interface SkuCatalogTabProps {
  skus: readonly SkuItem[];
  isCustomCatalog: boolean;
  csvError: string | null;
  csvSummary: CsvImportSummary | null;
  onImportCsvText: (text: string) => void;
  onResetCatalog: () => void;
  simulation: SimulationSummary;
  onInspectSku: (skuId: string) => void;
}

type SortKey = "risk" | "cover" | "stopCost";
const CATEGORIES: readonly ("ALL" | SkuCategory)[] = ["ALL", "Fasteners", "Bearings", "Gaskets", "Sensors", "Housings"];

function downloadSampleCsv() {
  const blob = new Blob([SAMPLE_SKU_CSV], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "stockshield-sample-skus.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function CatalogRow({ sku, simulation, onInspectSku }: { sku: SkuItem; simulation: SimulationSummary; onInspectSku: (skuId: string) => void }) {
  const m = simulation.metricsMap[sku.id];
  const sim = simulation.skuResults[sku.id];
  const cls = simulation.abcXyzMap[sku.id]?.combined ?? "—";
  const riskPct = Math.round((sim?.stockoutProbBefore ?? 0) * 100);

  return (
    <tr className="border-b border-slate-100 hover:bg-slate-50">
      <td className="py-2 pr-3 font-semibold text-slate-900">{sku.id} · {sku.name}</td>
      <td className="py-2 pr-3"><span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">{cls}</span></td>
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
        <button type="button" onClick={() => onInspectSku(sku.id)} className="rounded border border-[#4f46e5] px-2 py-1 text-[11px] font-semibold text-[#4f46e5] hover:bg-[#4f46e5] hover:text-white">
          Inspect Chart
        </button>
      </td>
    </tr>
  );
}

function CsvToolbar({ isCustomCatalog, onImportCsvText, onResetCatalog }: { isCustomCatalog: boolean; onImportCsvText: (text: string) => void; onResetCatalog: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#4f46e5] px-3 py-1.5 font-semibold text-white focus-within:ring-2 focus-within:ring-[#4f46e5] focus-within:ring-offset-2 hover:bg-[#4338ca]">
        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
        Import StockShield CSV
        <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void f.text().then(onImportCsvText); }} />
      </label>
      <button type="button" onClick={downloadSampleCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50">
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        Sample CSV
      </button>
      {isCustomCatalog && (
        <button type="button" onClick={onResetCatalog} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-200">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset 32 Pune SKUs
        </button>
      )}
    </div>
  );
}

function CatalogFilters({
  search, onSearchChange, sortBy, onSortChange, supplier, onSupplierChange, suppliers, category, onCategoryChange, onlyAtRisk, onAtRiskChange,
}: {
  search: string; onSearchChange: (v: string) => void;
  sortBy: SortKey; onSortChange: (v: SortKey) => void;
  supplier: string; onSupplierChange: (v: string) => void;
  suppliers: readonly string[];
  category: "ALL" | SkuCategory; onCategoryChange: (v: "ALL" | SkuCategory) => void;
  onlyAtRisk: boolean; onAtRiskChange: (v: boolean) => void;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="cat-search" className="sr-only">Search SKU or component</label>
        <input id="cat-search" type="search" value={search} onChange={(e) => onSearchChange(e.target.value)} placeholder="Search SKU ID or name..." className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs" />
        <label htmlFor="cat-sort" className="sr-only">Sort SKUs</label>
        <select id="cat-sort" value={sortBy} onChange={(e) => onSortChange(e.target.value as SortKey)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium">
          <option value="risk">Sort: Highest Risk</option>
          <option value="cover">Sort: Lowest Cover</option>
          <option value="stopCost">Sort: Highest Line-Stop Cost</option>
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="cat-supplier" className="sr-only">Filter by supplier</label>
        <select id="cat-supplier" value={supplier} onChange={(e) => onSupplierChange(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium">
          {suppliers.map((s) => (<option key={s} value={s}>{s === "ALL" ? "All Suppliers" : s}</option>))}
        </select>
        <label htmlFor="cat-category" className="sr-only">Filter by category</label>
        <select id="cat-category" value={category} onChange={(e) => onCategoryChange(e.target.value as "ALL" | SkuCategory)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium">
          {CATEGORIES.map((c) => (<option key={c} value={c}>{c === "ALL" ? "All Categories" : c}</option>))}
        </select>
        <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
          <input type="checkbox" checked={onlyAtRisk} onChange={(e) => onAtRiskChange(e.target.checked)} className="accent-[#4f46e5]" />
          At-Risk Only
        </label>
      </div>
    </div>
  );
}

export const SkuCatalogTab = memo(function SkuCatalogTab(props: SkuCatalogTabProps) {
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("risk");
  const [supplier, setSupplier] = useState<string>("ALL");
  const [category, setCategory] = useState<"ALL" | SkuCategory>("ALL");
  const [onlyAtRisk, setOnlyAtRisk] = useState(false);

  const suppliers = useMemo(
    () => ["ALL", ...Array.from(new Set(props.skus.map((s) => s.supplierId)))],
    [props.skus]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return props.skus
      .filter((s) => {
        if (q && !s.id.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q)) return false;
        if (supplier !== "ALL" && s.supplierId !== supplier) return false;
        if (category !== "ALL" && s.category !== category) return false;
        if (onlyAtRisk && (props.simulation.skuResults[s.id]?.stockoutProbBefore ?? 0) <= 0.05) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "cover") return (props.simulation.metricsMap[a.id]?.daysOfCover ?? 0) - (props.simulation.metricsMap[b.id]?.daysOfCover ?? 0);
        if (sortBy === "stopCost") return b.lineStopCostPerDayInr - a.lineStopCostPerDayInr;
        return (props.simulation.skuResults[b.id]?.stockoutProbBefore ?? 0) - (props.simulation.skuResults[a.id]?.stockoutProbBefore ?? 0);
      });
  }, [props.skus, props.simulation, search, sortBy, supplier, category, onlyAtRisk]);

  return (
    <section aria-label="Full 32-SKU Catalog and Supplier Exposure" className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">{props.skus.length}-SKU Catalog & Supplier Exposure ({filtered.length} shown)</h2>
          <p className="text-xs text-slate-600">Import a StockShield-format inventory CSV (max 40 SKUs) or search/filter the active catalog</p>
        </div>
        <CsvToolbar isCustomCatalog={props.isCustomCatalog} onImportCsvText={props.onImportCsvText} onResetCatalog={props.onResetCatalog} />
      </div>
      {props.csvSummary && (
        <p role="status" className="mt-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
          Custom inventory loaded: {props.csvSummary.validCount} of {props.csvSummary.rowsDetected} rows valid · {props.csvSummary.suppliersCount} suppliers identified.
          {props.csvSummary.rejectedReasons.length > 0 ? ` Skipped: ${props.csvSummary.rejectedReasons[0]}` : ""}
        </p>
      )}
      {props.csvError && <p role="alert" className="mt-2 text-xs font-medium text-rose-700">{props.csvError}</p>}
      <CatalogFilters search={search} onSearchChange={setSearch} sortBy={sortBy} onSortChange={setSortBy} supplier={supplier} onSupplierChange={setSupplier} suppliers={suppliers} category={category} onCategoryChange={setCategory} onlyAtRisk={onlyAtRisk} onAtRiskChange={setOnlyAtRisk} />
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-800">
          <thead className="border-b border-slate-200 text-slate-500">
            <tr>
              <th className="py-2 pr-3">SKU & Component</th><th className="py-2 pr-3">Class</th><th className="py-2 pr-3">Supplier</th>
              <th className="py-2 pr-3">Stock</th><th className="py-2 pr-3">Cover</th><th className="py-2 pr-3">ROP</th>
              <th className="py-2 pr-3">Line-Stop</th><th className="py-2 pr-3">Risk</th><th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody>{filtered.map((sku) => (<CatalogRow key={sku.id} sku={sku} simulation={props.simulation} onInspectSku={props.onInspectSku} />))}</tbody>
        </table>
      </div>
    </section>
  );
});
