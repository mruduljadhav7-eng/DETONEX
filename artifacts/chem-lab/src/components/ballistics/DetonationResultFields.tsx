import type { DetonationResult } from "@workspace/shared-types";
import { conditionDisplayRows, detonationDisplayRows, type SubmittedConditions } from "@/lib/result-display";

export function DetonationResultFields({ result, submittedConditions }: {
  result: Readonly<Partial<DetonationResult>>;
  submittedConditions?: Readonly<SubmittedConditions>;
}) {
  return (
    <section aria-label="Reactant result properties" className="space-y-3">
      <div className="border border-border/30 rounded-xl overflow-x-auto">
        <h3 className="px-3 py-2 text-sm font-semibold">Reactant result properties</h3>
        <table className="w-full text-sm">
          <thead><tr>{["Property", "Value", "Unit", "Availability"].map(h => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr></thead>
          <tbody>{detonationDisplayRows(result).map(field => (
            <tr key={field.label} className="border-t border-border/20">
              <th scope="row" className="px-3 py-2 text-left font-normal">{field.label}</th>
              <td className="px-3 py-2 font-mono">{field.value}</td>
              <td className="px-3 py-2">{field.unit}</td>
              <td className="px-3 py-2 text-muted-foreground">{field.state}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="border border-border/30 rounded-xl overflow-x-auto">
        <h3 className="px-3 py-2 text-sm font-semibold">Submitted conditions and returned conditions</h3>
        <p className="px-3 pb-2 text-xs text-muted-foreground">Submitted values describe the captured request; returned values do not establish their origin or how the solver used them.</p>
        <table className="w-full text-sm">
          <tbody>{conditionDisplayRows(result, submittedConditions).map(([label, value]) => (
            <tr key={label} className="border-t border-border/20">
              <th scope="row" className="px-3 py-2 text-left font-normal">{label}</th>
              <td className="px-3 py-2 font-mono">{value}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
