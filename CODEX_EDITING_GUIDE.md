# Codex Editing Guide: DropZone BD

This guide explains how to use **ChatGPT/OpenAI Codex** (or similar AI code editors) to modify this website. Because DropZone BD is a **full-stack application** (React frontend + Node.js backend + Database), it is organized into specific folders rather than a single file.

---

## 1. Getting Started with Codex

To give Codex the best context for editing, you should provide the **folder map** and the **schema** first. This helps the AI understand how the data flows from the database to the screen.

| Action | What to tell Codex | Why it matters |
|---|---|---|
| **Step 1: Context** | "I am working on a full-stack React/TypeScript app. Here is the folder structure and the database schema." | Sets the foundation for all future edits. |
| **Step 2: Upload** | Upload `START_HERE.md` and `drizzle/schema.ts`. | These are the most important files for the AI to read first. |
| **Step 3: Instructions** | "I want to [change a button color / add a new page / edit the rules]." | Be specific about which part of the site you want to change. |

---

## 2. Where to Find Files

When Codex asks which files you need to edit, use this table as a reference:

| If you want to edit... | Look in this folder | Key File(s) |
|---|---|---|
| **Colors, Fonts, Layout** | `client/src/` | `index.css`, `App.tsx` |
| **A Specific Page** | `client/src/pages/` | `Home.tsx`, `Tournaments.tsx`, etc. |
| **Database Tables** | `drizzle/` | `schema.ts` |
| **Server Logic / APIs** | `server/` | `routers.ts`, `db.ts` |
| **Shared Types** | `shared/` | `types.ts` |

---

## 3. The Editing Workflow

Follow these three steps when asking Codex to make a change:

1.  **Describe the Change:** "Change the primary gold color to a bright red across the whole site."
2.  **Request the Code:** Codex will provide the updated code for specific files (e.g., `index.css`).
3.  **Apply the Edit:** Copy the code provided by Codex and replace the content of that file in your local project folder.

> **Important:** After making any change to the database (`schema.ts`), you must run the migration commands listed in `BEGINNER_LAUNCH_GUIDE.md` to update the actual database.

---

## 4. Required Files for Codex

When starting a new session with Codex, always provide these three files first:
1.  **`START_HERE.md`**: Provides the overall project purpose and stack.
2.  **`drizzle/schema.ts`**: Defines the data structure.
3.  **`client/src/App.tsx`**: Shows how the pages are connected.

For more advanced deployment or hosting questions, refer to the `BEGINNER_LAUNCH_GUIDE.md` included in this package.
