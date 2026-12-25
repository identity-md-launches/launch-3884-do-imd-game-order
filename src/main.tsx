import { createRoot } from "react-dom/client";
import "./fonts.css";
import "./styles.css";
import { Game } from "./game/game";
import { App } from "./ui/App";

createRoot(document.getElementById("root")!).render(<App game={new Game()} />);
