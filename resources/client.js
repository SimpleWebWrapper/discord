Neutralino.init();

const SINGLE_INSTANCE_LOCK = NL_PATH + '/process.lock';
let hasSingleLock = false;
let singleLockFileId = undefined;

async function getPidFromSingleInstance() {
    let exists = false;

    try {
        exists = (await Neutralino.filesystem.getStats(SINGLE_INSTANCE_LOCK)).isFile;
    } catch (error) {
        if (error.code !== 'NE_FS_NOPATHE') throw error;
    }

    let lockPid;

    if (exists) {
        try {
            lockPid = await Neutralino.filesystem.readFile(SINGLE_INSTANCE_LOCK)

            let invalidLock = false;
            if (isNaN(lockPid) || !Number.isInteger(parseInt(lockPid))) {
                invalidLock = true
            } else {
                const pidInt = parseInt(lockPid);
                if (NL_OS === 'Windows') {
                    const result = await Neutralino.os.execCommand('powershell.exe Get-Process -id ' + pidInt);

                    invalidLock = result.exitCode !== 0;
                } else {
                    const result = await Neutralino.os.execCommand('ps -p ' + pidInt + ' --no-headers');

                    invalidLock = result.exitCode !== 0 || result.stdOut?.trim() == '';
                }
            }

            if (invalidLock) {
                try {
                    await removeSingleInstanceLock();
                } finally {
                    lockPid = undefined;
                }
            }
        } catch (error) {
            exit(1, error);
        }
    }

    return lockPid;
}

async function requestSingleInstanceLock() {
    const myPid = NL_PID + '';
    let lockPid = await getPidFromSingleInstance()

    if (!lockPid) {
        try {
            Neutralino.events.on('openedFile', (evt) => {
                alert(JSON.stringify(evt))
            })
            await Neutralino.filesystem.appendFile(SINGLE_INSTANCE_LOCK, myPid)
            singleLockFileId = await Neutralino.filesystem.openFile(SINGLE_INSTANCE_LOCK)
        } catch (error) {
            exit(1, error);
        }
    } else if (lockPid !== myPid) {
        exit(2, lockPid);
    }

    hasSingleLock = true;
}
async function removeSingleInstanceLock() {
    if (singleLockFileId !== undefined) {
        try {
            await Neutralino.filesystem.updateOpenedFile(singleLockFileId, 'close');
        } catch (error) { }
        singleLockFileId = undefined;
    }

    try {
        await Neutralino.filesystem.remove(SINGLE_INSTANCE_LOCK);
    } catch (error) {
        console.error(error);
    }
}
async function exit(reason = 0, ...errorArgs) {
    const hadSingleLock = hasSingleLock;
    if (reason) {
        Neutralino.os.setTray({ menuItems: [] })
        Neutralino.window.hide();
        await Neutralino.os.showMessageBox('Error',
            reason === 1
                ? typeof errorArgs[0] === 'string' ? errorArgs[0] : (errorArgs[0]?.message ?? 'Unknown error')
                : 'Another instance (PID: ' + (errorArgs[0] || '?') + ') is already open'
        );
    }
    if (hadSingleLock) await removeSingleInstanceLock();
    Neutralino.app.exit(reason ? 1 : 0);
    throw new Error("Exited process!");
}

requestSingleInstanceLock();

Neutralino.events.on("trayMenuItemClicked", (e) => {
    switch (e.detail.id) {
        case "SHOW":
            Neutralino.window.show();
            Neutralino.window.unminimize();
            break;
        case "QUIT":
            exit();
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
