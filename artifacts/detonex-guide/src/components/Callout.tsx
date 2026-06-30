interface CalloutProps {
  number: number;
  label?: string;
  top: string;
  left: string;
  direction?: "right" | "left";
  dark?: boolean;
  lineWidth?: string;
}

export default function Callout({
  number,
  label,
  top,
  left,
  direction = "right",
  dark = false,
  lineWidth = "3vw",
}: CalloutProps) {
  const gold = "#C8A84B";
  const navy = "#1A2332";
  const labelColor = dark ? "rgba(248,247,244,0.9)" : navy;

  const badge = (
    <div
      style={{
        width: "2.1vw",
        height: "2.1vw",
        borderRadius: "50%",
        background: gold,
        color: navy,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "var(--font-display, 'Barlow Condensed', sans-serif)",
        fontWeight: 800,
        fontSize: "1.2vw",
        boxShadow: "0 0.2vw 0.8vw rgba(0,0,0,0.28)",
      }}
    >
      {number}
    </div>
  );

  const line = label ? (
    <div
      style={{
        width: lineWidth,
        height: 0,
        borderTop: `0.15vw dashed ${gold}`,
        flexShrink: 0,
      }}
    />
  ) : null;

  const text = label ? (
    <span
      style={{
        fontFamily: "var(--font-body, 'Source Sans 3', sans-serif)",
        fontWeight: 600,
        fontSize: "1.35vw",
        color: labelColor,
        whiteSpace: "nowrap",
        textShadow: dark ? "none" : "0 0.1vw 0.4vw rgba(248,247,244,0.9)",
        background: dark ? "rgba(26,35,50,0.75)" : "rgba(248,247,244,0.82)",
        padding: "0.2vh 0.5vw",
        borderRadius: "0.25vw",
      }}
    >
      {label}
    </span>
  ) : null;

  return (
    <div
      style={{
        position: "absolute",
        top,
        left,
        transform: "translateY(-50%)",
        display: "flex",
        alignItems: "center",
        gap: "0.4vw",
        pointerEvents: "none",
        zIndex: 10,
      }}
    >
      {direction === "right" && (
        <>
          {badge}
          {line}
          {text}
        </>
      )}
      {direction === "left" && (
        <>
          {text}
          {line}
          {badge}
        </>
      )}
    </div>
  );
}
