# JARVIS | EMAA student voice assistant

JARVIS helps students find EMAA Business School information through conversation. Ask a question aloud to see the transcript, hear the answer, and open the source behind it. Program and admissions information comes from published EMAA pages. Appointments, tickets, and class schedules use simulated records.

![JARVIS home screen with the blue voice orb, chat sidebar and message input](docs/images/home.png)

## What to download

| For | Download or install |
| --- | --- |
| Basic text chat | Download [JARVIS as a ZIP](https://github.com/HamzaBouaoud/jarvis/archive/refs/heads/main.zip), extract it, and install [Node.js 24 with npm](https://nodejs.org/en/download). |
| Local AI and document search | Install [Ollama for Windows](https://ollama.com/download/windows). With Ollama running, run `Download-Models.cmd` in the project folder to fetch Qwen3 and Nomic Embed Text. |
| Workflow and persistent chat memory | Install [n8n using npm](https://docs.n8n.io/hosting/installation/npm/) and [PostgreSQL 17 for Windows](https://www.postgresql.org/download/windows/). See [Running locally](#running-locally) for the workflow and database settings. |
| Hands-free voice on Windows | Use a microphone and Chrome or Edge. Run the included `Install-Wake.ps1` and `Install-Speech.ps1` scripts in PowerShell. They download the wake-word models, Whisper Large V3 Turbo and the CUDA-enabled Whisper server. This speech setup uses a compatible NVIDIA GPU and driver. |
| Spoken replies and Replay | Get an [ElevenLabs API key](https://elevenlabs.io/) with text-to-speech access. Save it as `ELEVENLABS_API_KEY` in your local `.env` file. |

## How to use JARVIS

1. **First time on a new computer:** Follow [Running locally](#running-locally) to install dependencies and start the text preview. Complete the voice setup there to use the microphone and hear replies.
2. **On the configured Windows installation:** Double-click `Start-Jarvis.cmd`, then open [JARVIS in your browser](http://127.0.0.1:3005).
3. **Try a first question:** Type “How many credits are in a Licence?” and press Enter. Open the source card below the answer to see where the information came from.

### Voice, chats and student services

- Select **Hands-free** and allow microphone access. Wait for **Listening for “Hey Jarvis”**, then say **“Hey Jarvis”**. Speak when the orb appears. After 15 seconds of inactivity, say **“Hey Jarvis”** to wake it. Tap the orb during playback to interrupt, or click **Replay** on a spoken reply to hear it again.
- Ask **“What programs does EMAA offer?”** Open the source card or scan its QR code to read the university page.
- Ask **“What’s my Monday schedule?”** and follow up with **“What about Tuesday?”** in the same chat.
- Say **“Book a registrar appointment Monday at 2 PM”** or **“Open a support ticket.”** JARVIS asks for confirmation before saving the request.
- Reopen a conversation from **Recents**. Each chat has its own PostgreSQL memory. Deleting a chat also deletes its saved agent memory.

## A conversation with JARVIS

![Two complete questions about Licence and Master credits, with both answers, linked EMAA sources and Replay buttons](docs/images/conversation.png)

In this conversation, a student asks how many credits each degree requires. JARVIS retrieves a different paragraph for each answer: **180 credits across six semesters** for the Licence and **120 credits across four semesters** for the Master. Both source cards link to EMAA’s degree structure page. Click a card to read the source, expand its QR code to open it on a phone, or select **Replay** to hear that reply again.

## Inside the interface

| Hands-free standby | Voice settings in light mode |
| --- | --- |
| ![Standby with the orb hidden and the wake-word prompt visible](docs/images/standby.png) | ![Settings dialog with Whisper language and ElevenLabs playback controls](docs/images/settings.png) |

## How it works

```mermaid
flowchart LR
    Mic[Microphone] --> VAD[Silero VAD] --> STT[Whisper] --> API[Node.js]
    Docs[EMAA documents] --> RAG[Semantic search] --> API
    API --> WF[n8n workflow]
    WF --> Agent[Ollama agent]
    Agent <--> Memory[(PostgreSQL)]
    WF --> Tools[Student services]
    Agent --> Reply[Reply]
    Tools --> Reply
    Reply --> UI[React chat]
    Reply --> TTS[ElevenLabs] --> Audio[Spoken reply]
```


The React interface captures microphone audio. Silero detects speech, and local Whisper transcribes it. For university questions, the Node.js backend searches the Markdown knowledge base using Ollama embeddings and sends up to two relevant passages to n8n. The agent uses Qwen3 and the last 20 conversation turns to interpret the question. PostgreSQL stores the agent history for each chat.

For appointments, schedules, and support requests, n8n routes the request to the corresponding service. The interface displays the result, and ElevenLabs reads the cleaned reply aloud when spoken replies are enabled.

## Inside the n8n workflow

![Workflow showing the student request webhook, routing switch, four service actions and the JARVIS agent connected to Ollama, PostgreSQL and ticket lookup](docs/images/n8n-workflow.svg)

This diagram follows the connections in the [importable n8n workflow](workflow.json). Solid arrows show request routes. Dashed arrows show the model, memory and tool available to the agent.

| Example request | Workflow route | Result |
| --- | --- | --- |
| “How long does a Master take?” | Student request → Student services → Jarvis | The agent selects a passage supplied by the backend. The app shows the source alongside the answer. |
| “Track my ticket” followed by “101” | Jarvis → ticket lookup tool | The agent asks for the missing number and uses the tool to read the sample status. |
| “Book a registrar appointment Monday at 2 PM” | Student services → book_appointment | The service asks for confirmation before recording the simulated booking. |
| “Open a support ticket” | Student services → create_support_ticket | The student describes the issue and confirms it. The service returns a reference number. |
| “What’s my Tuesday schedule?” | Student services → academic_schedule | The service reads the weekday from the sample timetable. |
| “Track ticket 200” | Student services → support_status | The service checks a created ticket in the current chat. Use the actual number returned when opening the ticket. |

### What each chat remembers

The backend sends a session ID with every request. Postgres Chat Memory uses that ID to load the agent’s most recent 20 turns. Reopening a saved chat restores its session, including after n8n restarts. Start a new chat for a separate conversation. Deleting a chat from the sidebar also removes its PostgreSQL agent history.

## Running locally

On the configured Windows installation, run `Start-Jarvis.cmd` and open [JARVIS](http://127.0.0.1:3005). The launcher expects local services under `D:\Jarvis\.runtime`.

For a fresh checkout, install Node.js 24 and run the following commands in PowerShell from the project directory.

```powershell
npm ci
Copy-Item .env.example .env
npm start
```

Open http://127.0.0.1:3005 to use the text preview. To enable the full voice and student services pipeline:

1. Install Ollama and pull `qwen3:4b-instruct` and `nomic-embed-text`.
2. Run `Install-Wake.ps1` and `Install-Speech.ps1` to install the wake-word and local Whisper components. Start Whisper with `Start-Whisper.cmd`.
3. Install PostgreSQL 17. The local configuration uses port `55432`, database `jarvis_memory`, and role `jarvis_chat` with a writable schema of the same name. The chat deletion endpoint reads the role password from `.runtime/pg/private/app`. Restrict access to this file.
4. Import `workflow.json` into local n8n. Connect the Ollama credential to `http://127.0.0.1:11434` and assign the database credential to **Postgres Chat Memory**. Publish the workflow and set `N8N_WEBHOOK_URL` in `.env` to its production webhook URL.
5. Set `ELEVENLABS_API_KEY` in `.env` to enable spoken replies. Set `PORT=3005` for the local student service callbacks and restart JARVIS. If you installed PostgreSQL as a Windows service, start that service, Ollama, n8n and Whisper, then run `npm start`. The bundled double-click launcher expects the project-specific PostgreSQL binaries and cluster under `.runtime/pg`.

## Updating university information

Edit the Markdown files in `data/`. Each paragraph is a searchable passage. For official EMAA material, keep the source URL beneath the document title so the interface can link back to it. Restart the backend after editing the knowledge base. The sample timetable lives in `schedule.json`.
