# Installing the dashboard on the office laptop

No typing commands. Everything is **double-click**. Takes about 15 minutes, and the office laptop needs
internet during the install.

**How it works:** the office laptop runs the dashboard. Staff open it in a browser, on the laptop itself or on
any computer or phone on the same office Wi-Fi.

---

## On your own Mac (2 minutes)

1. In the project folder, double-click **`pack-for-office.command`**.
   (The first time, macOS may block it. Right-click it → **Open** → **Open**.)
2. It makes **`nios-dashboard.zip`** on your Desktop. Copy it to a **pen drive**.

> The zip contains the staff password and the Google key. Don't send it on WhatsApp or email, and delete it from
> the pen drive after installing.

---

## On the office laptop (Windows)

### 1. Install Node.js (one time)

1. Open **<https://nodejs.org>** and click the big **LTS** download button.
2. Open the downloaded file and click **Next** on every screen, then **Install**, then **Finish**.
   You don't need to tick anything extra.

### 2. Copy the dashboard

1. Copy `nios-dashboard.zip` from the pen drive to the laptop, for example to **Documents**.
2. Right-click it → **Extract All…** → **Extract**.
3. Open the extracted folder until you see files like `install-windows.bat` and `start-dashboard.bat`.

### 3. Install

1. Double-click **`install-windows.bat`**.
   - If a blue **"Windows protected your PC"** box appears: click **More info** → **Run anyway**.
   - If it says Node.js is not installed: do step 1, then double-click `install-windows.bat` again.
2. A black window opens and does everything by itself. It may ask you:
   - **"Staff password"**, only if the zip had no password. Type the password staff will use and press Enter.
   - **"Start the dashboard automatically every time this laptop starts?"** Press **Enter** for yes.
     Recommended.
3. Wait 3–5 minutes. When it says **All done!**, the dashboard starts and opens in the browser.
4. Log in with the staff password. Press any key to close the install window.

You now have a **NIOS Dashboard** icon on the Desktop.

### 4. Allow other computers (one time)

The first time the dashboard starts, Windows asks *"Allow Node.js to communicate on networks?"*.
Tick **Private networks** and click **Allow access**.

---

## Every day

- **Starting it:** it starts by itself when the laptop turns on, if you said yes during the install.
  Otherwise, double-click **NIOS Dashboard** on the Desktop. The browser opens by itself.
- **A black window stays open. Don't close it**, just minimise it. Closing it stops the dashboard.
- **On the laptop:** open **<http://localhost:3000>** in the browser.
- **On other computers or phones (same Wi-Fi):** look in the black window for the line
  `Network: http://192.168.x.x:3000` and open that address on the other device.

**Keep the laptop awake.** Go to *Settings → System → Power* and set "When plugged in, put my device to sleep
after" to **Never**, and keep it on charge. If the laptop sleeps, nobody can open the dashboard.

---

## Installing an update

1. On your Mac, double-click `pack-for-office.command` again and copy the new zip to the pen drive.
2. On the office laptop, **close the black dashboard window**.
3. Extract the new zip **over the old folder**: choose the same place and click **Replace the files**.
4. Double-click **`install-windows.bat`** again. It updates everything and starts the dashboard.

Students are not affected. They are in the Google Sheet.

---

## Mac instead of Windows?

Same steps, with these differences:

- Node.js: download the **macOS Installer** from nodejs.org.
- Extract: double-click the zip.
- Install: double-click **`install-mac.command`**. The first time, right-click → **Open** → **Open**.
- Start: double-click **`start-dashboard.command`**.

---

## Something went wrong?

| What you see | What to do |
| --- | --- |
| "Node.js is not installed yet" | Install Node.js (step 1), then double-click `install-windows.bat` again. If it still says so, restart the laptop and try again. |
| "Download failed" | No internet. Connect to Wi-Fi (or a phone hotspot) and double-click `install-windows.bat` again. |
| "The dashboard is running. Close its window" | Close the black **NIOS Dashboard** window, then run the installer again. |
| "The dashboard isn't installed yet" | Double-click `install-windows.bat` first. |
| "Port 3000 is in use" | The dashboard is already running in another black window. Use that one, or restart the laptop. |
| Browser says "This site can't be reached" | The dashboard isn't running. Double-click **NIOS Dashboard** on the Desktop. |
| Other computers can't open it | Same Wi-Fi? Laptop awake? Firewall allowed (step 4)? The `192.168…` address can change after the router restarts. Check the black window for the new one. |
| "Wrong password" | Use the staff password. After 5 wrong tries, login is locked for 15 minutes. |
| Overview says **"Demo mode"** | The Google Sheet isn't connected, so students are saved only on this laptop. Ask the developer to connect it (see [SETUP.md](SETUP.md) section 2), then pack and install again. |

**Changing the staff password:** ask the developer. They change it on their Mac, pack, and you install the
update. Everyone is logged out and must use the new password.
