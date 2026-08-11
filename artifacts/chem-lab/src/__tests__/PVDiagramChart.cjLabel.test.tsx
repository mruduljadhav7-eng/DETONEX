import { describe, it, expect } from "vitest";
import React from "react";
import { render } from "@testing-library/react";
import { CJLabel, CHART_MARGIN } from "@/components/ballistics/PVDiagramChart";

/**
 * Regression tests for Task #866: the CJ annotation box on the P–V diagram
 * must never overlap the chart's top margin (Y-axis title/ticks live there),
 * and must flip sides sensibly when the CJ point is near a plot edge.
 *
 * CJLabel is rendered as a bare <svg> fragment with an explicit viewBox so we
 * can read back the actual pixel geometry of the rendered <rect> elements —
 * no real chart layout (ResponsiveContainer/recharts) is needed for this.
 */

function renderLabel(cx: number, cy: number, flipX = false) {
  const { container } = render(
    <svg>
      <CJLabel
        viewBox={{ cx, cy }}
        P_cj={33.596}
        D_m_s={8749}
        T_K={3814}
        V_cj={0.419}
        flipX={flipX}
      />
    </svg>,
  );
  const rects = container.querySelectorAll("rect");
  // rects[0] is the small square CJ marker; rects[1] is the annotation box.
  const marker = rects[0];
  const box = rects[1];
  return {
    boxY: Number(box.getAttribute("y")),
    boxX: Number(box.getAttribute("x")),
    boxW: Number(box.getAttribute("width")),
    boxH: Number(box.getAttribute("height")),
    markerX: Number(marker.getAttribute("x")),
  };
}

describe("CJLabel bounds-aware placement (Task #866)", () => {
  it("keeps the box fully below the chart's top margin when the CJ point is near the top of the plot (e.g. RDX)", () => {
    // CJ point close to the top of the plot -- the case from the bug report,
    // where P_cj_GPa sits near the P-axis maximum.
    const { boxY } = renderLabel(120, 25);
    expect(boxY).toBeGreaterThanOrEqual(CHART_MARGIN.top);
  });

  it("still places the box above the marker when there is enough headroom", () => {
    const cy = 200;
    const { boxY, boxH } = renderLabel(120, cy);
    // Box should sit above the marker (its bottom edge at or above cy) since
    // there is ample room, and still respect the top margin.
    expect(boxY + boxH).toBeLessThanOrEqual(cy);
    expect(boxY).toBeGreaterThanOrEqual(CHART_MARGIN.top);
  });

  it("never lets the box overlap the top margin across a range of realistic CJ heights", () => {
    // cy is a pixel y-position within the plot, so it can never be above the
    // chart's own top margin in practice -- exercise the range starting there.
    for (const cy of [CHART_MARGIN.top, 25, 40, 60, 100, 300]) {
      const { boxY } = renderLabel(150, cy);
      expect(boxY).toBeGreaterThanOrEqual(CHART_MARGIN.top);
    }
  });

  it("places the box to the right of the marker by default (flipX=false)", () => {
    const { boxX, markerX } = renderLabel(150, 200, false);
    expect(boxX).toBeGreaterThan(markerX);
  });

  it("flips the box to the left of the marker when flipX=true (CJ point near right edge)", () => {
    const { boxX, boxW, markerX } = renderLabel(150, 200, true);
    expect(boxX + boxW).toBeLessThan(markerX + 20);
    expect(boxX).toBeLessThan(markerX);
  });
});
