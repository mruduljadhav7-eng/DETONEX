export default function SlideNewWhyPractical() {
  const items: { title: string; body: string }[] = [
    { title: "One-Click Formatted Reports", body: "Preview and download a formatted PDF report straight from the workflow — no separate report-writing step." },
    { title: "Works Without Line of Sight to the Internet", body: "Every module runs locally, so programme data never has to leave the workstation, even mid-simulation." },
    { title: "Compliance Runs in the Background", body: "IM screening happens automatically as part of every formulation run — not a separate certification step to remember." },
    { title: "Purpose-Built Physics per Platform", body: "Small Arms, Artillery, Rocket Motor, Missile, Mortar, Gas Generator, and Pyrotechnic each get physics tuned to how that platform actually operates." },
    { title: "Constraints and Notes, Captured Where They Belong", body: "Constraints and Additional Notes fields hold real-world limits — material availability, process limits, target specs — against the formulation itself." },
    { title: "Two Optimisation Modes, Not One", body: "A multi-objective sweep (Bayesian, Genetic, Grid) for open-ended exploration, plus a Pro mode that works backward from up to three target properties." },
    { title: "One Tool Instead of Six", body: "Composition, thermochemistry, detonics, interior ballistics, and shelf-life in a single pass — replacing the stack of point-tools teams cobble together today." },
    { title: "No Side Calculations Required", body: "Sensitivity and shelf-life figures come out of the same run as the rest of the formulation — nothing to look up or compute separately afterward." },
    { title: "An Indian Team That Understands the Mission", body: "Detonex is built by an Indian company incubated at DIAT-DRDO, staying close to how Indian defence requirements actually evolve." },
    { title: "Compare Two Candidates Side by Side", body: "See composition, predicted performance, and sensitivity for two formulations in one view, with an exportable comparison." },
    { title: "A Sovereign Platform, Not Just a Compliant One", body: "No formulation data ever leaves Indian hands, and every seat purchased is a concrete contribution to Make in India / Atmanirbhar Bharat." },
  ];

  const left = items.slice(0, 6);
  const right = items.slice(6);

  function Row({ index, title, body }: { index: number; title: string; body: string }) {
    return (
      <div style={{ display: "flex", gap: "0.8vw", alignItems: "flex-start" }}>
        <div
          style={{
            fontFamily: "var(--font-display-family)",
            fontSize: "1.4vw",
            fontWeight: 800,
            color: "#C8A84B",
            width: "1.9vw",
            flexShrink: 0,
            lineHeight: 1.4,
          }}
        >
          {String(index).padStart(2, "0")}
        </div>
        <div>
          <div style={{ fontFamily: "var(--font-display-family)", fontSize: "1.55vw", fontWeight: 700, color: "#1A2332", lineHeight: 1.15, marginBottom: "0.2vh" }}>
            {title}
          </div>
          <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.25vw", fontWeight: 400, color: "#4A5568", lineHeight: 1.2 }}>
            {body}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 right-0" style={{ height: "0.5vh", background: "#C8A84B" }} />

      <div className="relative h-full flex flex-col" style={{ paddingLeft: "7vw", paddingRight: "7vw", paddingTop: "4.5vh", paddingBottom: "3.5vh" }}>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "2vw", fontWeight: 700, color: "#C8A84B", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.8vh" }}>
          Section 6 — Conclusion
        </div>
        <div style={{ fontFamily: "var(--font-display-family)", fontSize: "4.2vw", fontWeight: 800, color: "#1A2332", lineHeight: 1, letterSpacing: "-0.01em", marginBottom: "1.2vh" }}>
          Why Engineers Choose Detonex
        </div>
        <div style={{ fontFamily: "var(--font-body-family)", fontSize: "1.8vw", fontWeight: 400, color: "#4A5568", marginBottom: "1.8vh" }}>
          Beyond the competitive case — how Detonex changes the engineer&apos;s day-to-day workflow
        </div>

        <div style={{ display: "flex", gap: "4vw", flex: 1 }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {left.map((it, i) => (
              <Row key={i} index={i + 1} title={it.title} body={it.body} />
            ))}
          </div>
          <div style={{ width: "0.15vw", background: "#EDEAE3" }} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            {right.map((it, i) => (
              <Row key={i} index={i + 7} title={it.title} body={it.body} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
