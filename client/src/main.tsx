import { installLocalApi } from "./lib/localApi";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

installLocalApi();

createRoot(document.getElementById("root")!).render(<App />);
