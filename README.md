# JARVIS | EMAA student voice assistant

JARVIS helps students find EMAA Business School information through conversation. Ask a question aloud to see the transcript, hear the answer, and open the source behind it. Program and admissions information comes from published EMAA pages. Appointments, tickets, and class schedules use simulated records.

![JARVIS home screen with the blue voice orb, chat sidebar and message input](docs/images/home.png)

## Using JARVIS

- Select **Hands-free** and allow microphone access. Wait for **Listening for “Hey Jarvis”**, then say **“Hey Jarvis”**. Speak when the orb appears. After 15 seconds of inactivity, say **“Hey Jarvis”** to wake it. Tap the orb during playback to interrupt, or click **Replay** on a spoken reply to hear it again.
- Ask **“What programs does EMAA offer?”** Open the source card or scan its QR code to read the university page.
- Ask **“What’s my Monday schedule?”** and follow up with **“What about Tuesday?”** in the same chat.
- Say **“Book a registrar appointment Monday at 2 PM”** or **“Open a support ticket.”** JARVIS asks for confirmation before saving the request.
- Reopen a conversation from **Recents**. Each chat has its own PostgreSQL memory. Deleting a chat also deletes its saved agent memory.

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

## Running locally

On the configured Windows installation, run `Start-Jarvis.cmd` and open [JARVIS](http://127.0.0.1:3005). The launcher expects local services under `D:\Jarvis\.runtime`.

For a fresh checkout, install Node.js 24 and run the following commands in PowerShell from the project directory.

```powershell
npm ci
Copy-Item .env.example .env
npm start
```

This starts the text preview. To enable the full voice and student services pipeline:

1. Install Ollama and pull `qwen3:4b-instruct` and `nomic-embed-text`.
2. Run `Install-Wake.ps1` and `Install-Speech.ps1` to install the wake-word and local Whisper components. Start Whisper with `Start-Whisper.cmd`.
3. Install PostgreSQL 17. The local configuration uses port `55432`, database `jarvis_memory`, and role `jarvis_chat` with a writable schema of the same name. The chat deletion endpoint reads the role password from `.runtime/pg/private/app`. Restrict access to this file.
4. Import `workflow.json` into local n8n. Connect the Ollama credential to `http://127.0.0.1:11434` and assign the database credential to **Postgres Chat Memory**. Publish the workflow and set `N8N_WEBHOOK_URL` in `.env` to its production webhook URL.
5. Set `ELEVENLABS_API_KEY` in `.env` to enable spoken replies. Set `PORT=3005` for the local student service callbacks and restart JARVIS.

## Updating university information

Edit the Markdown files in `data/`. Each paragraph is a searchable passage. For official EMAA material, keep the source URL beneath the document title so the interface can link back to it. Restart the backend after editing the knowledge base. The sample timetable lives in `schedule.json`.
