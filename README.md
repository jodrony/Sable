<div align="center">

# S A B L E

**Minimalist Personal Finance & Expense Tracker for Web and Android**

![Version 1.2.0](https://img.shields.io/badge/Version-1.2.0-D6B48C?style=flat-square&labelColor=101012)
![Platform Web & Android APK](https://img.shields.io/badge/Platform-Web%20%C2%B7%20Android%20APK-94A3B8?style=flat-square&labelColor=101012)
![License MIT](https://img.shields.io/badge/License-MIT-7FA68A?style=flat-square&labelColor=101012)

[Live Web App](https://sable-tan.vercel.app) · [Latest Android APK](https://github.com/jodrony/Sable/releases/latest)

</div>

---

## Overview

SABLE is an obsidian-inspired personal finance utility crafted with the quiet restraint of anodized hardware, bringing crisp typography and distraction-free clarity to everyday spending. Built around instant UPI vs. Cash tracking and a zero-clutter daily spend rhythm, it keeps your Spendable balance, daily feed, and Net Worth effortless to check in seconds.

## Key Features

- **UPI & Cash Tracking**: Instant split logging, Spendable/Net Worth tracking, and a focused *Spent Today* feed.
- **Saved Items**: Quick-access drawer with optional categories (`Food`, `Travel`, `Bills`, `Daily`, or custom tags) for one-tap repeat entries.
- **Appearance & Atmosphere Studio**: `Dark`, `Light`, and `System` themes, 6 anodized mineral accent palettes, a 4-stage local-time **Dynamic Atmosphere** (`Morning Mist`, `Daylight`, `Evening Dusk`, `Night`), 5 multi-stop preset gradients, and a Live Mini-Preview sandbox.
- **Motion & Tactile Haptics**: Three motion profiles (`Fluid Mode` with spring physics & rolling digits, `Reduced Motion`, `Motion Off`) paired with native Android tactile feedback (`@capacitor/haptics`).
- **Privacy-First Architecture**: Financial records sync privately to your Firebase account, while visual preferences remain isolated locally on-device.

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React + Vite |
| Motion & UI | Motion (Framer Motion) + Lucide |
| Mobile Runtime | Capacitor 8 (Android) |
| Backend & Sync | Firebase / Firestore |
| Hosting & CI/CD | Vercel + GitHub Actions |

## Screenshots

Drop mobile screenshots into `docs/screenshots/` to render them side by side below:

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/dashboard-dark.png" alt="SABLE Dashboard" width="240" />
      <br />
      <sub><strong>Dashboard</strong></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/preferences-preview.png" alt="Preferences Live Mini-Preview" width="240" />
      <br />
      <sub><strong>Preferences Preview</strong></sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/atmosphere-gradient.png" alt="Atmosphere & Gradient Modes" width="240" />
      <br />
      <sub><strong>Atmosphere & Gradient</strong></sub>
    </td>
  </tr>
</table>

## Local Development & Android Build

```bash
# Clone the repository
git clone https://github.com/jodrony/Sable.git
cd Sable

# Install dependencies
npm install

# Start the local development server
npm run dev

# Build for production and sync Android assets
npm run build
npx cap sync android
```

## Creator & License

Built by **[Rony Biswas](https://github.com/jodrony)** — check out other projects like **[MechKit](https://mechkit.vercel.app)**.

Licensed under the [MIT License](LICENSE).
