# Smart Comment Adder

A VS Code extension that uses AI to automatically generate clear, professional comments for your code. Select any code, and the extension sends it to the Groq API (LLaMA 3.3 70B) to produce beginner-friendly inline comments — then inserts them back into your editor.

## Features

- **AI-Powered Comments** — Uses Groq's LLaMA 3.3 70B model to generate context-aware code comments
- **Webview UI** — Built with the [@vscode/webview-ui-toolkit](https://github.com/microsoft/vscode-webview-ui-toolkit) for a native VS Code look and feel
- **Tabbed Interface** — View your selected code and the commented output in separate tabs
- **Right-Click Support** — Select code, right-click, and choose "Smart Comment Adder: Add Comments" from the context menu
- **Command Palette** — Also accessible via `Ctrl+Shift+P` → "Smart Comment Adder: Add Comments"
- **One-Click Insert** — Replace your original selection with the commented version in one click
- **Regenerate** — Not happy with the result? Hit Regenerate for a new version

## Requirements

- **Node.js** 18+
- A free **Groq API key** — get one at [console.groq.com](https://console.groq.com)

## Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/smart-comment-adder.git
   cd smart-comment-adder
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the project root (see `.env.example`):
   ```
   GROQ_API_KEY=your_groq_api_key_here
   ```

4. Open the project in VS Code and press **F5** to launch the Extension Development Host.

5. In the new VS Code window:
   - Select some code in any file
   - Right-click → **Smart Comment Adder: Add Comments**, or
   - `Ctrl+Shift+P` → **Smart Comment Adder: Add Comments**

## How It Works

1. You select code in the editor
2. The extension captures the selection and opens a webview panel
3. Click **Generate Comments** — the code is sent to the Groq API
4. The AI returns your code with professional inline comments added
5. Click **Insert into Editor** to replace the original selection

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Extension | VS Code Extension API (JavaScript) |
| UI | [@vscode/webview-ui-toolkit](https://github.com/microsoft/vscode-webview-ui-toolkit) |
| AI Model | LLaMA 3.3 70B via [Groq API](https://groq.com) |
| HTTP | Axios |
| Config | dotenv |

## Project Structure

```
smart-comment-adder/
├── extension.js          # Main extension logic (activate, webview, API calls)
├── package.json          # Extension manifest and dependencies
├── .env                  # API key (not committed — see .env.example)
├── .env.example          # Template for environment variables
├── .gitignore            # Git ignore rules
├── .vscodeignore         # Files excluded from VSIX packaging
├── jsconfig.json         # JavaScript project config
├── eslint.config.mjs     # ESLint configuration
├── .vscode/
│   └── launch.json       # F5 debug launch config
└── test/
    └── extension.test.js # Test suite
```

## License

MIT
