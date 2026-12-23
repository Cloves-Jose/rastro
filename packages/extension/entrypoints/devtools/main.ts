import { browser } from "wxt/browser";

browser.devtools.panels.elements.createSidebarPane(browser.i18n.getMessage("paneTitle"), (pane) => {
    pane.setPage("/pane.html");
});
