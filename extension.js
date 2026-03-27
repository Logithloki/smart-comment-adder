const vscode = require('vscode');
const axios = require('axios');
const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '.env') });

const API_KEY = process.env.GROQ_API_KEY;
const MODEL = 'llama-3.3-70b-versatile';
const API_URL = 'https://api.groq.com/openai/v1/chat/completions';

function activate(context) {
  const disposable = vscode.commands.registerCommand('commentAdder.start', async function () {
    if (!API_KEY) {
      vscode.window.showErrorMessage('Smart Comment Adder: Missing GROQ_API_KEY in .env file. Get one free at https://console.groq.com');
      return;
    }

    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showErrorMessage('No active editor found! Open a file first.');
      return;
    }

    const selection = editor.selection;
    const selectedText = editor.document.getText(selection);

    if (!selectedText.trim()) {
      vscode.window.showErrorMessage('Please select some code first!');
      return;
    }

    const targetDocUri = editor.document.uri;
    const targetRange = new vscode.Range(selection.start, selection.end);

    const panel = vscode.window.createWebviewPanel(
      'commentAdder',
      'Smart Comment Adder',
      vscode.ViewColumn.Beside,
      {
        enableScripts: true,
        localResourceRoots: [vscode.Uri.file(path.join(context.extensionPath, 'node_modules'))]
      }
    );

    const toolkitUri = panel.webview.asWebviewUri(
      vscode.Uri.file(path.join(context.extensionPath, 'node_modules', '@vscode', 'webview-ui-toolkit', 'dist', 'toolkit.js'))
    );

    panel.webview.html = getWebviewContent(selectedText, toolkitUri);

    panel.webview.onDidReceiveMessage(async (message) => {
      if (message.command === 'generateComments') {
        try {
          const result = await generateComments(message.code);
          panel.webview.postMessage({ command: 'showResult', data: result });
        } catch (err) {
          panel.webview.postMessage({ command: 'showError', data: err.message });
        }
      }

      if (message.command === 'insertCode') {
        try {
          const doc = await vscode.workspace.openTextDocument(targetDocUri);
          const targetEditor = await vscode.window.showTextDocument(doc, vscode.ViewColumn.One);
          await targetEditor.edit(editBuilder => {
            editBuilder.replace(targetRange, message.data);
          });
          vscode.window.showInformationMessage('Comments inserted successfully!');
          panel.dispose();
        } catch (err) {
          vscode.window.showErrorMessage(`Failed to insert: ${err.message}`);
        }
      }
    });
  });

  context.subscriptions.push(disposable);
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getWebviewContent(code, toolkitUri) {
  const escapedCode = escapeHtml(code);
  return /*html*/ `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script type="module" src="${toolkitUri}"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
      padding: 24px;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      line-height: 1.5;
    }

    .header { margin-bottom: 20px; }
    .header h2 { font-size: 1.4em; margin-bottom: 4px; display: flex; align-items: center; gap: 8px; }
    .subtitle {
      color: var(--vscode-descriptionForeground);
      font-size: 0.85em;
    }

    .section-label {
      font-size: 0.8em;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: var(--vscode-descriptionForeground);
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    pre {
      background: var(--vscode-textCodeBlock-background);
      padding: 14px;
      border-radius: 6px;
      overflow-x: auto;
      font-family: var(--vscode-editor-font-family, 'Cascadia Code', Consolas, monospace);
      font-size: var(--vscode-editor-font-size, 13px);
      white-space: pre-wrap;
      word-wrap: break-word;
      border: 1px solid var(--vscode-widget-border);
      margin-bottom: 16px;
      max-height: 300px;
      overflow-y: auto;
    }

    .btn-row {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 16px 0;
    }

    .loading-row {
      display: none;
      align-items: center;
      gap: 10px;
      margin: 12px 0;
      color: var(--vscode-descriptionForeground);
      font-size: 0.9em;
    }
    .loading-row.visible { display: flex; }

    #output-section { display: none; margin-top: 8px; }
    #output-section.visible { display: block; }

    .error-msg {
      color: var(--vscode-errorForeground, #f44);
      font-size: 0.9em;
      margin-top: 8px;
      padding: 8px 12px;
      background: var(--vscode-inputValidation-errorBackground, rgba(255,0,0,0.1));
      border: 1px solid var(--vscode-inputValidation-errorBorder, #f44);
      border-radius: 4px;
      display: none;
    }
    .error-msg.visible { display: block; }

    .status-bar {
      margin-top: 16px;
      padding-top: 12px;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.8em;
      color: var(--vscode-descriptionForeground);
    }
  </style>
</head>
<body>

  <div class="header">
    <h2>
      Smart Comment Adder
      <vscode-badge appearance="secondary">Groq AI</vscode-badge>
    </h2>
    <p class="subtitle">Select code, generate AI comments, insert back into your editor</p>
  </div>

  <vscode-divider></vscode-divider>

  <vscode-panels activeid="tab-input">
    <vscode-panel-tab id="tab-input">SELECTED CODE</vscode-panel-tab>
    <vscode-panel-tab id="tab-output">
      OUTPUT
      <vscode-badge id="output-badge" style="display:none;">ready</vscode-badge>
    </vscode-panel-tab>

    <vscode-panel-view id="view-input">
      <div style="width:100%; padding: 12px 0;">
        <pre id="selected-code">${escapedCode}</pre>

        <div class="btn-row">
          <vscode-button id="gen-btn" onclick="generate()">
            Generate Comments
          </vscode-button>
        </div>

        <div class="loading-row" id="loading">
          <vscode-progress-ring></vscode-progress-ring>
          <span>Generating comments with Groq AI...</span>
        </div>
      </div>
    </vscode-panel-view>

    <vscode-panel-view id="view-output">
      <div style="width:100%; padding: 12px 0;">
        <div id="output-section">
          <div class="section-label">
            Commented Code
          </div>
          <pre id="output"></pre>

          <div class="btn-row">
            <vscode-button id="insert-btn" appearance="primary" onclick="insert()" disabled>
              Insert into Editor
            </vscode-button>
            <vscode-button id="regen-btn" appearance="secondary" onclick="generate()">
              Regenerate
            </vscode-button>
          </div>
        </div>

        <div id="empty-state" style="padding:20px 0; color: var(--vscode-descriptionForeground);">
          No output yet. Go to <strong>Selected Code</strong> tab and click <strong>Generate Comments</strong>.
        </div>
      </div>
    </vscode-panel-view>
  </vscode-panels>

  <div class="error-msg" id="error"></div>

  <div class="status-bar">
    <vscode-tag>v0.0.1</vscode-tag>
    <span>Powered by Groq (${MODEL})</span>
  </div>

  <script type="module">
    const vscode = acquireVsCodeApi();
    let generated = "";
    const originalCode = ${JSON.stringify(code)};

    const genBtn = document.getElementById("gen-btn");
    const insertBtn = document.getElementById("insert-btn");
    const regenBtn = document.getElementById("regen-btn");
    const loading = document.getElementById("loading");
    const outputSection = document.getElementById("output-section");
    const output = document.getElementById("output");
    const errorEl = document.getElementById("error");
    const emptyState = document.getElementById("empty-state");
    const outputBadge = document.getElementById("output-badge");
    const panels = document.querySelector("vscode-panels");

    window.generate = function () {
      genBtn.disabled = true;
      regenBtn.disabled = true;
      insertBtn.disabled = true;
      loading.classList.add("visible");
      errorEl.classList.remove("visible");
      outputBadge.style.display = "none";

      vscode.postMessage({ command: 'generateComments', code: originalCode });
    };

    window.insert = function () {
      if (!generated) return;
      vscode.postMessage({ command: 'insertCode', data: generated });
    };

    window.addEventListener('message', event => {
      const message = event.data;
      loading.classList.remove("visible");

      if (message.command === 'showResult') {
        generated = message.data;
        output.textContent = generated;
        genBtn.disabled = false;
        genBtn.textContent = "Regenerate";
        regenBtn.disabled = false;
        insertBtn.disabled = false;
        outputSection.style.display = "block";
        emptyState.style.display = "none";
        errorEl.classList.remove("visible");

        outputBadge.textContent = "ready";
        outputBadge.style.display = "inline-flex";

        panels.activeid = "tab-output";
      }

      if (message.command === 'showError') {
        genBtn.disabled = false;
        regenBtn.disabled = false;
        errorEl.textContent = message.data;
        errorEl.classList.add("visible");
      }
    });
  </script>
</body>
</html>`;
}

async function generateComments(code) {
  try {
    const response = await axios.post(API_URL, {
      model: MODEL,
      messages: [
        {
          role: 'system',
          content: 'You are a senior software engineer. You add clear, professional, and beginner-friendly comments to code. Return ONLY the commented code — no markdown fences, no explanations, no extra text.'
        },
        {
          role: 'user',
          content: `Add comments to this code. Do NOT change the logic or structure. Use inline comments where needed. Keep it clean and readable.\n\nCode:\n${code}`
        }
      ],
      temperature: 0.3
    }, {
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json'
      }
    });

    const text = response.data?.choices?.[0]?.message?.content;
    if (!text) {
      throw new Error('Groq returned an empty response.');
    }
    return text.replace(/^```[\w]*\n?/, '').replace(/\n?```$/, '').trim();

  } catch (error) {
    const msg = error.response?.data?.error?.message || error.message || 'Unknown API error';
    throw new Error(msg);
  }
}

function deactivate() {}

module.exports = { activate, deactivate };
