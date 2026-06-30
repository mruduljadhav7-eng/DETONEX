export default function Slide10RocketMissile() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[7vh] left-[5vw] right-[5vw]">
        <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase mb-[0.8vh]" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Platform Detail</p>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Rocket Motor &amp; Missile</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[4vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[3vw]">
          <div className="flex-1 rounded-[0.8vw] overflow-hidden">
            <div className="p-[2.5vh_2.5vw]" style={{ background: "#1A2332" }}>
              <p className="font-display font-800 text-[3.2vw] tracking-wide mb-[1vh]" style={{ color: "#C8A84B" }}>Rocket Motor</p>
              <p className="font-body text-[2.2vw] mb-[1.5vh]" style={{ color: "rgba(248,247,244,0.65)" }}>Solid rocket motors</p>
              <div className="w-full h-[0.15vh] mb-[1.5vh]" style={{ background: "rgba(200,168,75,0.3)" }} />
              <p className="font-body text-[2.2vw] leading-relaxed" style={{ color: "rgba(248,247,244,0.85)" }}>Grain geometry (BATES, end-burning), thrust curve, and Isp optimisation across the burn envelope.</p>
            </div>
          </div>
          <div className="flex-1 rounded-[0.8vw] overflow-hidden">
            <div className="p-[2.5vh_2.5vw]" style={{ background: "#243044" }}>
              <p className="font-display font-800 text-[3.2vw] tracking-wide mb-[1vh]" style={{ color: "#C8A84B" }}>Missile</p>
              <p className="font-body text-[2.2vw] mb-[1.5vh]" style={{ color: "rgba(248,247,244,0.65)" }}>Tactical and strategic missiles</p>
              <div className="w-full h-[0.15vh] mb-[1.5vh]" style={{ background: "rgba(200,168,75,0.3)" }} />
              <p className="font-body text-[2.2vw] leading-relaxed" style={{ color: "rgba(248,247,244,0.85)" }}>Boost-sustain propellant profile — optimises total impulse and burn time for multi-phase flight envelopes.</p>
            </div>
          </div>
        </div>

        <div className="mt-[3vh] flex gap-[2vw]">
          <div className="flex-1 p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
            <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Shared solver</p>
            <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Rocket motor solver with BATES grain modelling and chamber pressure integration.</p>
          </div>
          <div className="flex-1 p-[2vh_2vw] rounded-[0.6vw]" style={{ background: "#EDEAE3" }}>
            <p className="font-display font-700 text-[2.2vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Key outputs</p>
            <p className="font-body text-[2vw]" style={{ color: "#4A5568" }}>Isp (s) · Thrust (N) · Total impulse (N·s) · Burn time (s) · C* (m/s)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
