import { browser } from "wxt/browser";
import { createChromeHost } from "../../src/chrome-host.js";
import { startPane } from "../../src/pane.js";
import "./style.css";

document.documentElement.dataset.theme = browser.devtools.panels.themeName;
const container = document.querySelector<HTMLElement>("#rastro");
if (container !== null) void startPane(createChromeHost(), container);
