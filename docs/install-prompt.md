# Install with a prompt

If your assistant can run commands on your computer, it can install rental-finder for you. Copy a prompt below, paste it into a new conversation, and approve the steps it asks about. The prompts are written to work in any coding assistant: they tell it how to work out where its own skills live instead of assuming one product.

Using an assistant that takes an uploaded zip instead (the Claude apps, Gemini, Perplexity, Microsoft Copilot)? Follow its guide in [Using rental-finder in your assistant](platforms.md).

## Install

````text
Install the agent skill "rental-finder" from https://github.com/brettyandell/rental-finder for yourself, on this computer.

1. Work out which folder YOU load personal skills from (a skill is a folder containing SKILL.md). Use your own documentation or settings, not a guess. Common ones:
   - Claude Code: ~/.claude/skills
   - ChatGPT desktop app, Codex: ~/.agents/skills (xAI's documentation says Grok Build reads it too)
   - Gemini CLI: ~/.gemini/skills (it also reads ~/.agents/skills)
   - Antigravity: ~/.gemini/config/skills
   - GitHub Copilot: ~/.copilot/skills
   ~ means my home folder (%USERPROFILE% on Windows). From here on, write your skills folder as a full absolute path, never starting with ~: a quoted ~ is not expanded. If you cannot load skills from a folder at all, stop and tell me.
2. Clone the repository into a temporary folder. If git is not installed, download the repository's ZIP from GitHub instead and unzip it.
3. From the repository folder, run its installer, passing your skills folder:
   - Windows: powershell -ExecutionPolicy Bypass -File .\install.ps1 -Destination "<full path of your skills folder>"
   - macOS or Linux: bash ./install.sh "<full path of your skills folder>"
   Use only these installers. Do not use sudo or administrator rights, and do not change any other settings.
4. Check that <your skills folder>/rental-finder/SKILL.md exists. If Node.js 18 or later is installed, build the sample report into a temporary folder and confirm it writes index.html, widget.html and summary.html:
   node "<your skills folder>/rental-finder/scripts/build-report.mjs" "<your skills folder>/rental-finder/assets/report-sample.json" --out "<a temporary folder>"
   If Node.js is missing, say so; the search still works and the report can be made from assets/report-viewer.html.
5. Delete only the temporary folders you created in steps 2 and 4. Show me their full paths first if you are not certain they are the ones you made.
6. Tell me, in a few lines: where you installed it; whether you can operate a web browser (click, type and read pages), which the skill needs to read live prices; and how you can show me an HTML file (inside the chat, in a side panel, or by giving me a file to open).
7. Tell me whether I need to start a new conversation before the skill appears.
````

## Check it works

Paste this into a new conversation after installing:

````text
Use the rental-finder skill to show me its sample report: build it from assets/report-sample.json in the skill folder into a new temporary folder (pass --out), not into the skill folder, and show me the summary card. Then tell me which steps of a real search you can and cannot do here (open booking sites, read prices, run the scripts, show HTML).
````

## Update

````text
Update the agent skill "rental-finder" from https://github.com/brettyandell/rental-finder. Find the folder where it is installed for you (the one containing rental-finder/SKILL.md) and write it as a full path. Clone the repository into a temporary folder and, from the repository folder, run its installer with that skills folder: on Windows, powershell -ExecutionPolicy Bypass -File .\install.ps1 -Destination "<skills folder>"; on macOS or Linux, bash ./install.sh "<skills folder>". Use only this installer. Do not use sudo or administrator rights, and do not change any other settings. Then delete only the temporary folder you created and tell me the version the installer printed.
````

## Remove

````text
Remove the agent skill "rental-finder" from this computer. Find every skills folder you load from that contains a rental-finder folder with a SKILL.md in it, show me the full paths, and delete only those rental-finder folders after I confirm. Do not delete anything else.
````
