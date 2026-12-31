# BriefReady

Vague request in. Honest brief out.

**Team:** K Quad | CodeOfDuty Hackathon, Round 2

## Problem
Client requests often miss features, content, deadlines or a definition of done. Guessing leads to rework.

## Features
- Paste a request (or try the sample) and generate a brief
- Confirmed, Unclear and Missing points, with source quotes
- Deliverables checklist and client questions
- Edit, add and delete items
- Drafts saved in the browser (localStorage)
- Copy the brief or questions as Markdown
- No login

## How it works
With a Gemini API key, the server asks Gemini for a structured brief. Without one, or if Gemini fails, a rule-based parser ("Basic mode") is used. Confirmed quotes are checked against the original text.

## Tech stack
Next.js, React, TypeScript, Tailwind CSS, Zod, Gemini API

## Run locally
```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (optional)
npm run dev
```
Open http://localhost:3000. Tests: `npm test`

## Live demo
Link: https://briefready-one-pearl.vercel.app/

## Known limitations
- Some vague wording can still appear under Confirmed
- Some negations (e.g. "No payments for now") can be missed
- Deadline detection is unreliable
- Basic mode works with English only
- Quote checking does not verify the AI's rewritten requirement text

## Changes from Round 1
Moved from React (Vite) with a rule-based parser to Next.js and TypeScript, with optional Gemini support and the rule-based parser as fallback.

## Round 3 improvements
1. Reply-code merge ("1C, 2A" updates the brief)
2. Separate requirement checks for website, app and design projects
3. Detect changes and conflicts from new client messages

## Team
- Kushagra Singh: Team Lead, workflow, integration, deployment
- Karan Singh: Frontend and UI
- Krishna Singh Yadav: Logic and parser
- Kalpit: QA and testing

## AI disclosure
Claude (Anthropic) was used for planning, code review and development help. Gemini API is used inside the app. Other AI coding tools used: Antigravity
