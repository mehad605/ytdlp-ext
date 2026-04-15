# YT-DLP Clip Helper ⬇️

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Version](https://img.shields.io/badge/Version-1.0.0-blue.svg)](#)
[![Built with JavaScript](https://img.shields.io/badge/Built%20with-JavaScript-F7DF1E.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)

A powerful browser extension designed to streamline the process of downloading specific segments from YouTube videos using `yt-dlp`. Stop manually calculating timestamps—just click, clip, and copy.

---

## ✨ Features

- **🎯 Precise Clipping**: Set start and end points directly on the YouTube player.
- **📋 Instant Commands**: Automatically generates and copies the full `yt-dlp` command to your clipboard.
- **🚀 Floating Widget**: A draggable UI overlay on YouTube for quick access without opening the extension popup.
- **⚙️ Advanced Options**: 
  - Choose video quality (up to 4K).
  - Select audio-only formats (MP3, AAC).
  - Configure FPS and file formats (MP4, MKV, WebM).
  - Customizable save locations with smart directory templates.
- **⌨️ Keyboard First**: Full support for configurable hotkeys for a seamless workflow.
- **📁 Organized Downloads**: Automatically organizes files into folders by uploader and video title.

---

## 🛠️ How It Works

This extension leverages the `--download-sections` feature of `yt-dlp`. Instead of downloading the entire video and cutting it later, it instructs `yt-dlp` to fetch only the requested range (supported by most servers), saving bandwidth and time.

Generated commands use a smart template:
```bash
yt-dlp --download-sections "*START-STOP" -f "format" -o "path/%(uploader)s/%(title)s/%(title)s_%(section_start)s.%(ext)s" "URL"
```

---

## 🚀 Installation

### 1. Prerequisites
Ensure you have the following installed on your system:
- [**yt-dlp**](https://github.com/yt-dlp/yt-dlp): The core engine for downloading.
- [**FFmpeg**](https://ffmpeg.org/): Required for merging video and audio streams or converting formats.

### 2. Extension Setup
Currently, this extension is in development and can be installed as an **unpacked extension**:

1. Download or clone this repository to your local machine.
2. Open your browser (Chrome, Brave, Edge, or any Chromium-based browser).
3. Navigate to `chrome://extensions`.
4. Enable **Developer mode** (usually a toggle in the top right).
5. Click **Load unpacked** and select the folder containing this project.
6. Open any YouTube video and start clipping!

---

## ⌨️ Default Keyboard Shortcuts

| Action | Shortcut |
| :--- | :--- |
| **Set Start Time** | `Alt + B` |
| **Stop & Copy Command** | `Alt + M` |
| **Stop & Open Options** | `Ctrl + Alt + M` |

> [!TIP]
> You can rebind these shortcuts to any combination you prefer by clicking the ✏️ icon in the extension popup.

---

## ⚙️ Configuration

Through the popup or the "Stop & Save with Options" dialog, you can customize:
- **Save Location**: Relative or absolute paths (e.g., `~/Videos/Clips`).
- **Video Quality**: From 360p to 2160p (4K).
- **Audio Quality**: Bitrates up to 320k.
- **Format**: MP4, MKV, WebM, or Audio-only (MP3/AAC).

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  Made with ❤️ for the video hoarding community.
</p>
