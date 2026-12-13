# AI Prompt & Conversation History (`prompts/`)

This directory preserves unedited AI conversation exports used during the **EventPass — Event Ticket Booking System (Incubyte TDD Kata)** project.

## Included AI Session Files

1. **`antigravity-session-transcript.jsonl`**
   - **Tool:** Google Antigravity IDE Coding Assistant
   - **Session ID:** `96090eec-8b6d-4d3e-b847-776c2ef91c65`
   - **Format:** Original unedited JSONL (`transcript_full.jsonl`)
   - **Coverage:** Full main development session (initial inspection, Prisma root-cause fix, Phases 1–10 TDD implementation, GitHub co-author trailer fix, README `My AI Usage` update, and final AI history audit up to the snapshot timestamp).
   - **Important completeness note:** Because this file is copied while the Antigravity session is still active, the final assistant message written *after* the copy command executes is not yet inside the snapshot. To include the literal final reply after closing/finishing the chat, run:
     ```powershell
     Copy-Item "C:\Users\bdeep\.gemini\antigravity\brain\96090eec-8b6d-4d3e-b847-776c2ef91c65\.system_generated\logs\transcript_full.jsonl" "D:\event-ticket-booking\prompts\antigravity-session-transcript.jsonl"
     ```

2. **`antigravity-browser-qa-subagent-transcript.jsonl`**
   - **Tool:** Google Antigravity Browser Subagent (`browser`)
   - **Session ID:** `f2b2a304-00d0-4674-8a22-89db6cbfb916`
   - **Format:** Original unedited JSONL (`transcript_full.jsonl`)
   - **Coverage:** Complete Phase 9 live end-to-end browser QA walkthrough against `http://localhost:5173`, `http://localhost:5000`, and PostgreSQL 16 (31/31 JSONL records, including final `PLANNER_RESPONSE`).

## External AI Sessions

3. **ChatGPT Sessions (Planning, Prompt Authoring, Co-Author Review, Documentation Drafting)**
   - **Tool:** OpenAI ChatGPT (`chatgpt.com`)
   - **Status:** ChatGPT conversations were used during project planning, prompt authoring, co-author review, and documentation drafting, but their complete exports are not included in this repository (these conversations reside in OpenAI ChatGPT rather than local `.gemini` logs and were not locally recoverable by Antigravity).
   - **Reference:** Unedited ChatGPT conversation exports (for example, via ChatGPT **Settings → Data Controls → Export data**) are not bundled here.
