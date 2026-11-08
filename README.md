# 🎮 VIDUIT LAUNCHER v1.0.0 (PC Edition)

<div align="center">

![VIDUIT Launcher Logo](src/renderer/assets/logo.png)

### **The Ultimate High-Performance Minecraft PC Launcher**
*Ultra-low latency, 600+ FPS Engine, 3D Skin/Cape Studio, and Zero Restrictions.*

[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20Linux%20%7C%20macOS-blue.svg)](#)
[![Electron](https://img.shields.io/badge/Electron-45.0.0-47848F.svg)](https://www.electronjs.org/)
[![Minecraft](https://img.shields.io/badge/Minecraft-1.7.10%20--%20Latest%20Snapshots-green.svg)](https://www.minecraft.net/)
[![License](https://img.shields.io/badge/License-ISC-purple.svg)](#)

</div>

---

## 🚀 Overview

**VIDUIT Launcher** is a modern, ultra-optimized desktop Minecraft launcher built with Electron and Node.js. Engineered from the ground up for competitive and casual PC players alike, VIDUIT removes all artificial paywalls and account restrictions while delivering unprecedented framerates through its built-in **Apex FPS Optimization Engine**.

Equipped with a refractive glassmorphic user interface, an interactive Three.js 3D character studio, authentic Minecraft audio feedback, and seamless multiplayer skin synchronization, VIDUIT provides the definitive Minecraft PC experience.

---

## 📥 Direct Downloads (v1.0.0 Official Release)

| Package | Platform | Format | Direct Download Link | Size |
| :--- | :--- | :--- | :--- | :--- |
| **Windows Installer (Recommended)** | Windows 10 / 11 (64-bit) | `.exe` Setup | [⬇️ **Download Setup.exe**](https://github.com/viduitlabsin-futurelabs/VIDUIT_LAUNCHER/releases/download/v1.0.0/VIDUIT_LAUNCHER_v1.0.0_Setup.exe) | ~178 MB |
| **Portable ZIP Package** | Windows 10 / 11 (64-bit) | `.zip` Portable | [⬇️ **Download Portable.zip**](https://github.com/viduitlabsin-futurelabs/VIDUIT_LAUNCHER/releases/download/v1.0.0/VIDUIT_LAUUUUNCHER-v1.0.0-Windows-x64.zip) | ~175 MB |

> **Installation Note**: Run `VIDUIT_LAUNCHER_v1.0.0_Setup.exe` to install to `%LOCALAPPDATA%\VIDUIT_LAUNCHER` with a Desktop shortcut automatically created. Alternatively, extract the portable `.zip` anywhere and launch `VIDUIT_LAUNCHER.exe`.

---

## ✨ Key Features

### ⚡ 1. Apex Client & FPS Optimization Engine (600+ FPS)
- **Generational ZGC (Java 21+)**: Enables ultra-low pause times ($< 1\text{ ms}$) to completely eradicate micro-stutters and sudden frame-drops during heavy chunk loading.
- **Apex G1GC Ultra**: Custom-tuned GC flags for older Java versions (Java 17/8) ensuring maximum heap efficiency.
- **Hardware-Level Profiles**: Switch between *Generational ZGC*, *Esports PvP Unlimited*, *Potato PC 2GB*, and *Cinematic Shaders*.
- **Direct Engine Config**: Automatically tunes `options.txt` (render distances, mipmap levels, fast graphics, particle culling) to unlock maximum performance right out of the box.

### 🎨 2. 3D Skin, Cape & Elytra Studio
- **Authentic 3D Steve/Alex Rendering**: Powered by Three.js and skinview3d with real-time mouse drag rotation and 180° camera flips.
- **Legendary Cape Vault**: 200+ built-in legendary Minecraft capes (Minecon 2011–2016, OptiFine series, Vanilla, Migrator, Cherry Blossom, TikTok, Twitch, Realms).
- **Slim Aerodynamic Elytra**: Authentic paper-thin 3D Elytra wings that dynamically bind to your equipped cape texture.
- **Local Custom Uploads**: Upload any custom `.png` skin or cape without format restrictions.

### 🌐 3. Universal Multiplayer Server Sync
- **Remote Player Visibility**: Solves the cracked multiplayer skin visibility problem.
- **1-Click Command Sync**: Built-in `[ 📋 Copy Multiplayer Server Command ]` button that copies `/skin url <URL>` to your clipboard. Simply paste into server chat (`T` $\rightarrow$ `Ctrl+V` $\rightarrow$ `Enter`) on cracked servers (Pika, Jartex, Aternos, Minemen) so every player in the lobby sees your skin and cape.
- **CustomSkinLoader Integration**: Pre-configured multi-registry backend (LocalSkin, Ely.by, OptiFine, Mojang).

### 🕹️ 4. Offline & Cracked Freedom
- **Instant Account Switching**: Create and switch between multiple cracked/offline accounts in 1 click.
- **No Microsoft Auth Wall**: Play completely offline or on offline-mode / LAN servers with full skin and cape persistence across game sessions.

### 📦 5. Version & Mod Management
- **Full Version Support**: Download and launch any official release, snapshot, beta, or alpha.
- **1-Click Mod Loaders**: Native automated installation for **Fabric**, **Forge**, **NeoForge**, and **Quilt**.
- **Integrated Content Hub**: Search, download, and manage Modpacks, Mods, Resource Packs, and Shaders directly within the launcher.

### 🎵 6. Authentic Minecraft Audio Feedback
- **Tactile Block Placement**: Synthesized Minecraft block place impact and crunch sounds trigger whenever buttons or tabs are tapped.
- **EXP Orb Pickup Chime**: Authentic `random.orb` ascending chime sound plays on system toasts and notifications.

### 💎 7. Refractive Glassmorphism UI
- **Cyber-Glass Aesthetics**: Frosted acrylic backdrop blur, refractive borders, glowing neon accents, and smooth physics-based sliding glider pills across all segmented tabs.

---

## 🛠️ Architecture & Tech Stack

```
VIDUIT_LAUNCHER/
├── main.js                     # Electron main process (IPC, process management)
├── preload.js                  # Context bridge exposing safe IPC API to renderer
├── package.json                # Project manifest and dependencies
├── scripts/
│   ├── build_standalone.js     # Standalone portable distribution packager
│   └── build_windows_installer.js # Standalone C# .NET single-file installer builder
└── src/
    ├── main/                   # Backend engines
    │   ├── accounts.js         # Offline accounts & credential persistence
    │   ├── launcher.js         # Minecraft launch orchestration engine
    │   ├── fps_optimizer.js    # JVM arguments builder & options.txt tuner
    │   ├── skin_sync.js        # Universal skin & cape in-game sync generator
    │   ├── versions.js         # Mojang version manifest fetcher & parser
    │   ├── mods.js             # Modpack & loader engine
    │   └── java_detector.js    # Multi-version Java runtime scanner
    └── renderer/               # Frontend interface
        ├── index.html          # Main UI view screens
        ├── css/
        │   └── main.css        # Refractive glassmorphic styling
        └── js/
            ├── app.js          # Core UI controller & event binder
            ├── audio.js        # Web Audio API Minecraft sound synthesizer
            ├── notifications.js# Glassmorphic toast notification system
            └── skin_viewer.js  # Three.js 3D avatar & elytra renderer
```

---

## 💻 Installation & Development

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [Git](https://git-scm.com/)
- [Java Runtime Environment (JRE)](https://adoptium.net/) (Java 8, 17, or 21 depending on the Minecraft version)

### Setup & Run Locally
```bash
# Clone the repository
git clone https://github.com/viduitlabsin-futurelabs/VIDUIT_LAUNCHER.git
cd VIDUIT_LAUNCHER

# Install dependencies
npm install

# Start the launcher in development mode
npm start
```

### Packaging Windows Releases
```bash
# 1. Build portable standalone Windows distribution
node scripts/build_standalone.js

# 2. Compile standalone single-file Windows installer (.exe)
node scripts/build_windows_installer.js
```
The compiled output will be generated inside the `dist/` directory:
- `dist/VIDUIT_LAUNCHER_v1.0.0_Setup.exe`
- `dist/VIDUIT_LAUUUUNCHER-v1.0.0-Windows-x64.zip`

---

## 📜 Keyboard & Navigation Shortcuts

| Action | Control |
| :--- | :--- |
| **Play Active Version** | `Enter` / Click "PLAY" |
| **Rotate 3D Avatar** | Click & Drag Mouse |
| **Quick Flip Player View** | "Rotate Front / Back" Button |
| **Copy Server Skin Command** | "Copy Multiplayer Server Command" |
| **Switch Mod Loaders** | Click Fabric / Forge / Quilt Pills |

---

## 🤝 Contributing
Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/viduitlabsin-futurelabs/VIDUIT_LAUNCHER/issues).

---

## ⚖️ License & Disclaimer
This project is licensed under the **ISC License**.

*Minecraft is a registered trademark of Mojang AB / Microsoft Corporation. VIDUIT Launcher is an independent open-source client utility and is not affiliated with, endorsed by, or associated with Mojang AB or Microsoft.*
