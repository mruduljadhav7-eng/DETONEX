import Callout from "../../components/Callout";

const base = import.meta.env.BASE_URL;

export default function Slide06ChooseMode() {
  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: "#F8F7F4" }}>
      <div className="absolute top-0 right-0 w-[0.6vw] h-full" style={{ background: "#C8A84B" }} />
      <div className="absolute bottom-0 left-0 w-full h-[0.5vh]" style={{ background: "#1A2332" }} />

      <div className="absolute top-[6vh] left-[6vw] right-[6vw]">
        <div className="flex items-center gap-[1.5vw] mb-[0.6vh]">
          <div className="w-[3.2vw] h-[3.2vw] rounded-full flex items-center justify-center font-display font-800 text-[1.8vw]" style={{ background: "#C8A84B", color: "#1A2332" }}>1</div>
          <p className="font-display font-600 text-[1.8vw] tracking-widest uppercase" style={{ color: "#C8A84B", letterSpacing: "0.2em" }}>Step 1</p>
        </div>
        <h2 className="font-display font-800 text-[5vw] leading-none tracking-tight mb-[0.8vh]" style={{ color: "#1A2332" }}>Choose Your Mode</h2>
        <div className="w-[5vw] h-[0.4vh] mb-[3vh]" style={{ background: "#C8A84B" }} />

        <div className="flex gap-[2.5vw]">
          <div className="flex-1 flex flex-col">
            <div className="relative rounded-[0.6vw] border" style={{ borderColor: "#CCCAB8" }}>
              <div className="overflow-hidden rounded-[0.6vw]">
                <img
                  src={`${base}screenshot-main.jpg`}
                  crossOrigin="anonymous"
                  alt="MODE selector"
                  className="w-full"
                  style={{ height: "28vh", objectFit: "cover", objectPosition: "top center" }}
                />
              </div>
              <Callout number={1} top="22%" left="3%" direction="right" label="MODE selector bar" lineWidth="4vw" />
              <Callout number={2} top="58%" left="3%" direction="right" label="Active platform grid" lineWidth="4vw" />
            </div>
            <div className="p-[1.5vh_1.5vw] rounded-b-[0.5vw] mt-[0.2vh]" style={{ background: "#EDEAE3" }}>
              <p className="font-body text-[2vw] font-600" style={{ color: "#4A5568" }}>MODE tab — top of the main window</p>
            </div>
          </div>

          <div className="flex-1 flex flex-col gap-[2vh]">
            <div className="p-[2vh_2vw] rounded-[0.6vw] border-l-[0.5vw]" style={{ background: "#EDEAE3", borderColor: "#4A5568" }}>
              <p className="font-display font-800 text-[2.8vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Simple</p>
              <p className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>Curated inputs, guided workflow. Best for initial screening.</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw] border-l-[0.5vw]" style={{ background: "#1A2332", borderColor: "#C8A84B" }}>
              <p className="font-display font-800 text-[2.8vw] mb-[0.4vh]" style={{ color: "#C8A84B" }}>Advanced</p>
              <p className="font-body text-[2.2vw]" style={{ color: "rgba(248,247,244,0.8)" }}>Full physics settings exposed, calibration tools hidden. Recommended starting point.</p>
            </div>
            <div className="p-[2vh_2vw] rounded-[0.6vw] border-l-[0.5vw]" style={{ background: "#EDEAE3", borderColor: "#243044" }}>
              <p className="font-display font-800 text-[2.8vw] mb-[0.4vh]" style={{ color: "#1A2332" }}>Expert</p>
              <p className="font-body text-[2.2vw]" style={{ color: "#4A5568" }}>All parameters unlocked, including calibration coefficients.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
