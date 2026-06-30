import Callout from "../../components/Callout";

const base = import.meta.env.BASE_URL;

function NumberBadge({ n }: { n: number }) {
  return (
    <div
      style={{
        width: "1.8vw",
        height: "1.8vw",
        borderRadius: "50%",
        background: "#C8A84B",
        color: "#1A2332",
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Barlow Condensed', sans-serif",
        fontWeight: 800,
        fontSize: "1.1vw",
      }}
    >
      {n}
    </div>
  );
}

export default function Slide04Interface() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 left-0 w-[0.6vw] h-full" style={{ background: "#1A2332" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#C8A84B" }} />

      <div className="absolute top-[5vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.6vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Interface</p>
        <h2 className="font-display font-800 text-[4.8vw] leading-none tracking-tight mb-[0.6vh]" style={{ color: "#1A2332" }}>Main Interface Overview</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[2.5vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1 relative rounded-[0.6vw] overflow-hidden border" style={{ borderColor: "#CCCAB8", height: "55vh" }}>
            <img
              src={`${base}screenshot-main.jpg`}
              crossOrigin="anonymous"
              alt="Detonex main interface"
              className="w-full"
              style={{ height: "100%", objectFit: "cover", objectPosition: "top" }}
            />
            <Callout number={1} top="5%"  left="28%" />
            <Callout number={2} top="14%" left="8%"  />
            <Callout number={3} top="45%" left="5%"  />
            <Callout number={4} top="22%" left="57%" />
            <Callout number={5} top="75%" left="12%" />
          </div>

          <div className="w-[30vw] flex flex-col gap-[1.6vh]">
            <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="flex items-center gap-[0.7vw] mb-[0.3vh]">
                <NumberBadge n={1} />
                <p className="font-display font-700 text-[2vw]" style={{ color: "#1A2332" }}>Toolbar</p>
              </div>
              <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>New · Open · Save · Print · Run · Compare · Export · Lab · Database</p>
            </div>
            <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="flex items-center gap-[0.7vw] mb-[0.3vh]">
                <NumberBadge n={2} />
                <p className="font-display font-700 text-[2vw]" style={{ color: "#1A2332" }}>MODE selector</p>
              </div>
              <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Simple / Advanced / Expert</p>
            </div>
            <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="flex items-center gap-[0.7vw] mb-[0.3vh]">
                <NumberBadge n={3} />
                <p className="font-display font-700 text-[2vw]" style={{ color: "#1A2332" }}>Left panel</p>
              </div>
              <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>PLATFORM grid — 7 tiles</p>
            </div>
            <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="flex items-center gap-[0.7vw] mb-[0.3vh]">
                <NumberBadge n={4} />
                <p className="font-display font-700 text-[2vw]" style={{ color: "#1A2332" }}>Right panel</p>
              </div>
              <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Design Objective + Constraints + Additional Notes</p>
            </div>
            <div className="p-[1.5vh_1.5vw] rounded-[0.5vw]" style={{ background: "#EDEAE3" }}>
              <div className="flex items-center gap-[0.7vw] mb-[0.3vh]">
                <NumberBadge n={5} />
                <p className="font-display font-700 text-[2vw]" style={{ color: "#1A2332" }}>Collapsible sections</p>
              </div>
              <p className="font-body text-[1.9vw]" style={{ color: "#4A5568" }}>Existing Composition · Advanced Physics · JWL · Ingredients</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
