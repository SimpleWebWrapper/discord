Neutralino.init();

Neutralino.events.on("trayMenuItemClicked", (e) => {
    switch (e.detail.id) {
        case "SHOW":
            Neutralino.window.show();
            Neutralino.window.unminimize();
            break;
        case "QUIT":
            Neutralino.app.exit();
            break;
    }
});
Neutralino.events.on("windowClose", () => Neutralino.window.hide());

if (NL_OS != "Darwin") Neutralino.os.setTray({
    icon: "/resources/icon.png",
    menuItems: [
        { id: "SHOW", text: "Show" },
        { id: "SEP", text: "-" },
        { id: "QUIT", text: "Quit" }
    ]
});
