# EduPath — Learning Studio update (2.1.0)

## Testing the new branch in the existing Git checkout

Stop the running Vite and Node servers first, then run these commands from the EduPath repository (do not replace your private environment files):

```powershell
git status
git switch update/academic-learning-2026-12-30
git pull --ff-only
```

Restart the backend (`cd backend; npm start`) in one terminal and the frontend (`npm run dev`) from the root in another. Open `http://localhost:5000/` first: the running backend must report version **2.1.0**. If the frontend is still showing the old interface, open a fresh tab to the local Vite URL and hard-refresh. For local dev, ensure root `.env` uses `VITE_API_URL=http://localhost:5000`, if this variable is present. No dependency, database, or API-key migration is required.

- A responsive student workspace now includes a dark navigation bar, enrolled course cards, completion meters, next lessons, actual (not invented) assessment history, a monthly activity calendar and learning streak.
- Calendar dates use the student's local timezone and are derived from newly recorded lesson-completion events, persisted assessment attempts and the saved recent tutor questions. Older lesson completion dates cannot be recovered. Days with no recorded event are not proof of inactivity outside EduPath. The available history is bounded; no fictitious hours, attendance or leaderboard is inserted.
- Course generation requests concise batches and retries invalid AI output. Resource labels and encoded fallback URLs respect MongoDB schema limits, even for large multilingual input. If live AI access is unavailable, generation reports an error; it does not invent a completed AI course.
- The separate learning-path navigation has been removed. Course curriculum, actual completion and evidence-based revision are integrated; existing revision plans remain accessible from My Courses, and standalone low-score assessments can create a targeted revision plan.
- Assessments have three distinct visible steps: initial questions with confidence ratings, new transfer questions, and written reasoning/application. Hidden server keys and rubric criteria are not released before finishing. Self-reported confidence does not affect marks. A conservative score is the minimum of the three evidence scores, not a validated cheating detector or proof of mastery.
- Tutor voice starts in Automatic mode (matching browser voice or optional online Gemini speech); Online can also be selected explicitly. The selected tutor answer is sent to Gemini only when online playback is used. Generated audio has a manual play control so asynchronous autoplay restrictions do not block listening. Telugu/Hindi device voices depend on installation, and online playback requires the existing Gemini key with TTS access/quota. The Groq text-generation API alone does not enable Gemini speech. Backend `GEMINI_TTS_MODEL` remains optional.

Live database and provider responses must still be tested with your own environment. Automated tests use controlled fixtures and do not send credentials; historical records are preserved. Do not merge into main until local acceptance testing succeeds.

---

# EduPath — Assessment and Resource Reliability Upgrade

## What changed

- Students can generate a 5-, 8- or 10-question AI assessment using their selected topic and difficulty.
- Shared admin-created quizzes remain available. The server snapshots and randomizes question and option ordering, then withholds answer keys and explanations until completion.
- Stage 1 grades the initial assessment on the server; it creates three new applied multiple-choice questions on the same concepts, using initial outcomes as context. Stage 2 grades the follow-up. The working learning score is **min(initial percentage, follow-up percentage)**, a conservative heuristic rather than a validated mastery or integrity classifier. A follow-up below 70% or a drop of at least 25 percentage points is flagged for additional review, never as proof of cheating.
- The combined score updates topic averages from stored attempts, recommendations and learning-path generation. Existing topic-strength boundaries remain below 50% weak, 50–69% average and 70% or greater strong. Resources are recommended below 70%. Existing historical attempts remain available, but were not concept-verified.
- If AI is unavailable, retry or finish an existing quiz as unverified practice (not added to mastery history). A completed assessment is saved server-side with separate stage scores, answer reviews and a unique assessment-session ID.
- Admins can generate five-question drafts for review, publish shared quizzes, inspect AI-generated initial assessments and retire a quiz without deleting its historical records. Public registration is student-only; existing administrators can still log in.
- Learning-plan generation uses AI for activities, not URLs. The backend selects topic-matched catalogue pages, checks existing catalogue links for a reachable HTML response with a timeout and no arbitrary redirects, and constructs explicitly labelled topic/activity search URLs when a suitable direct link is unavailable. It also replaces old unmarked AI links for display with labelled search links, preserving tracker positions and completion flags. Existing new-format admin HTTPS links are marked as manual, not verified. A successful HTTP response is not proof that the page fully meets the learner's needs.
- Source-only ZIP omits dependencies, generated build files, secrets, database snapshots, server logs and uploaded PDFs.

## Run locally (Windows / VS Code)

1. Back up your existing project folder and MongoDB database. Extract this ZIP to a **new folder** rather than overwriting the only copy.
2. Open the extracted EduPath folder in VS Code. Install Node.js 22 LTS (22.12 or newer) or another supported Node version.
3. Copy root `.env.example` to root `.env`. For local development, set `VITE_API_URL=http://localhost:5000`. Keep the original deployed backend URL for a production build.
4. Copy `backend/.env.example` to `backend/.env`. Set your own `MONGODB_URI`, `JWT_SECRET` (at least 24 characters, random and private), and existing `GROQ_API_KEY` and/or `GEMINI_API_KEY`. Do not paste secrets into public source or chat. Rotate credentials included in the original ZIP and update them locally and in Render. Changing JWT_SECRET signs users out until they log in again.
5. In a terminal for the backend:

   ```powershell
   cd backend
   npm ci
   npm test
   npm start
   ```

6. In a second terminal at the root EduPath folder:

   ```powershell
   npm ci
   npm run dev
   ```

   Open the URL printed by Vite, usually http://localhost:5173.

Existing admins still log in. To create a new administrator without deleting records, set ADMIN_EMAIL, ADMIN_PASSWORD (at least 12 characters) and optionally ADMIN_NAME as temporary environment variables in the backend terminal, then run `npm run create-admin`. Remove the variables after use. Public registration creates students only. **Do not run npm run seed against your real database**: the old script deletes users and quizzes and is now explicitly guarded by ALLOW_DEMO_SEED.

## Manual acceptance testing (requires your own database and AI credentials)

- Log in as student; open Quizzes; generate a quiz with a topic, difficulty and count. Check that exactly the selected number of initial questions appear, then exactly three new verification questions.
- Finish both stages; verify that both percentages, conservative learning score and answer explanations appear. Check Dashboard / Learning Path for updated topic scores. A low follow-up should produce a review recommendation.
- Try an existing admin-created quiz: it should still work in the new two-stage flow.
- In developer tools, inspect pre-submission quiz responses; no answer keys or explanations should be transmitted.
- Disable AI credentials in a separate local test configuration; initial follow-up should fail cleanly; unverified practice should not change mastery history.
- Generate a learning plan for Database Management, Web Development and a custom topic; inspect links and fallback labels, mark a resource complete, reopen historical plans and submit the confidence prompt.
- Log in as admin; open Quiz Management; generate a draft, review the question text and key, save and start the resulting shared quiz as student. Retire one test quiz and verify existing history remains.
- Verify AI output factual correctness before using it in formal research.

## Deployment

Build locally first (`npm run build`). Merge the changes into a new Git branch, inspect the diff, and deploy backend and frontend together (the old single-stage endpoint is intentionally rejected). Update Render environment variables and Vercel's VITE_API_URL. This ZIP does not deploy anything automatically and no live DB was touched. Back up the DB first; MongoDB will create the new assessment collection and indexes on startup. Existing users/quizzes/plans remain in place. Existing stored plan resources without provenance metadata are rendered as topic-specific search results; older manual links without provenance are not distinguishable from generated links and may also be redirected to search.

## Verification and limitations

- Production frontend build completed with non-fatal bundle-size and mixed dynamic/static import warnings.
- Backend route load and automated tests cover AI JSON validation, answer redaction, shuffling, invalid submissions, conservative scoring, Mongoose schema validation, URL allowlisting, HTTP failure/search fallback, and a mocked HTTP two-stage workflow.
- No live model API, MongoDB Atlas, Vercel or Render was accessed; live tests and manual browser testing remain necessary. Mocked tests use synthetic results, not research findings.
- MCQ follow-up questions provide extra evidence, but learners can still use external help. Three questions are a small sample; the lower-score heuristic may underestimate proficiency. Do not make cheating accusations or publication novelty/accuracy claims based on this feature alone.
- Checked pages are checked at generation time only. Source availability and content can subsequently change. Search links are not verified individual resources. AI questions and explanations still need human evaluation.
- Session snapshots expire after 24 hours; abandoned attempts are not resumed automatically. The original admin-created question bank still exists and the administrator can review the AI initial questions. Review data from completed follow-ups is persisted in attempt records. Existing dependency versions were retained; a separate security/dependency audit is recommended before production.

## Academic UI and multilingual tutor update

- The public product name stays EduPath. Student and admin use a shared responsive sidebar layout, with a quieter green/slate palette, clear typography and accessible buttons.
- The AI tutor now covers all academic subjects when an online AI provider is available. New chats use a localized, subject-neutral empty state. Old conversations are kept. Assistant Markdown is rendered as safe React elements (not raw HTML).
- Listen detects the response script, uses matching English/Hindi/Telugu device voices, and gives an explicit error when a voice is unavailable. Enable **Online voice fallback** in the tutor to request Gemini speech only when a local voice is missing or fails. The existing backend `GEMINI_API_KEY` is required for online voice, and the model must be available to your account and quota. A valid Groq key alone still supports text tutoring. Online speech sends the selected answer to Gemini; it is not requested automatically.
- The earlier two-stage quizzes, server-side scoring, resource catalogue/search fallback, and admin review tools remain in place.
- No database migration, name change, JWT change, or new MongoDB cluster is required. Retain your existing private `backend/.env` (and root `.env`, if present). Never share these files.

### Local update

Extract this ZIP to a new folder, privately copy the existing `backend/.env` and optional root `.env` into the corresponding new directories. Open two terminals within the newly extracted EduPath directory:

Backend: `cd backend`, `npm ci`, `npm start`.

Frontend: `npm ci`, `npm run dev`.

Use your existing account and database. Check language selection, ask questions across subjects, click Listen in Hindi/Telugu, then test the optional online fallback if required. Do not seed or reset the database merely to install this update.

## Course studio and multi-evidence assessment

- Course library: students can generate a private curriculum and enroll in administrator-published courses. Curricula carry language, category, level and 3/5/8 lessons. Each lesson has an objective, AI teaching explanation and labelled resources. Preset topics are generation prompts, not fabricated existing courses.
- Administrators can generate draft shared courses, publish their own drafts, and add/edit/remove HTTPS resources on lessons. Manual links are labelled separately and never fetched by the server. AI course creation creates a new course rather than replacing existing manual content.
- Lesson completion is self-reported. Assessment evidence is based on latest recorded assessments for assessed lessons and displayed with the number assessed. These metrics must not be interpreted as equivalent. Existing MongoDB collections remain untouched; new Course and CourseProgress collections are created by MongoDB when used.
- New assessments collect per-item self-reported confidence (not used to penalize scores), three applied MCQs, then two written questions (reasoning and novel application), each with two rubric criteria. The conservative evidence score is the lowest of initial, follow-up and AI-assisted written scores; this is a proposed heuristic, not a validated mastery measure or cheating detector. Rubrics and answers are retained server-side until submission. Older two-stage sessions remain compatible. AI failure does not produce fabricated written grades; retry or use initial unverified practice.
- Course generation and written grading use the existing text AI provider keys. No new database or API key is needed for these features. Online voice remains optional and requires the existing Gemini key/model access when the browser voice is unavailable.
- Testing is simulated locally; validate real Groq responses, MongoDB persistence, multilingual voice, course links and grading against faculty before deployment/research conclusions. Review public Git history separately if historical logs or uploads contained private data; removing them from the new tree does not erase their history.

## Editorial interface update — existing installations
Switch to the updated branch and pull; restart the frontend and backend. Existing
`backend/.env`, MongoDB Atlas account, JWT and Groq/Gemini keys continue to work.
There is no database reset or mandatory additional key. MongoDB creates the
StudyDay collection and indexes when the updated backend runs.
 
- One sign-in form authenticates by registered email and password. The server
  reads the account role; only operator-created admin accounts can enter admin.
- Course resources prioritize editorially selected direct references. Choose
  **Find recommended links** inside a lesson for an on-demand Groq browser search.
  The service accepts only allowlisted education/video hosts, rejects redirects,
  and checks a page title or YouTube metadata for topical relevance. If lookup
  fails, the app does not invent a URL; use the lesson or admin-added resource.
  Groq browser search may incur usage or be unavailable for the current key/model;
  selected reference content may be in English and links may change over time.
- Learning time is an estimate of foreground activity in courses, assessments,
  tutor or revision; it starts recording with this update and does not include
  external websites or off-app study. Activity time uses UTC day buckets. It is
  not evidence of mastery. The existing scored assessments are separate.
- Community ranking is optional, anonymous and based on the current UTC week’s
  recorded app study time, not assessment scores. Students must opt in; no
  historical study hours or fake members are seeded. Students can opt out.
- Schedule lessons from a course's **Plan this lesson** date picker. Planned
  dates and completed lessons are stored in the existing course progress records.
  Old data remains intact.

### December 30 refinement
- Landing and authentication previews are screenshots of the actual application with synthetic demo account data; no generated illustrations are used. Course cards use typography and progress indicators instead of artwork.
- Course creation requires only topic, category, level and language. The server selects 3–10 lessons from the topic scope, with level-based fallback when the planner is unavailable. Standalone assessments require topic and difficulty; the server selects 5, 8 or 10 initial questions by difficulty, preserving the application and written verification stages.
- Course resources prioritize selected-language direct sources. Existing unrelated automatic links are suppressed for students; administrators can still edit them. If no appropriate regional resource is found, the interface explicitly labels optional other-language links. Video title/metadata does not guarantee audio language. Live discovery depends on provider and publisher availability.
- Community replaces the prior opt-in study-time ranking with a paginated list of all registered student accounts, ordered by their mean verified assessment score. Unassessed learners are included but unranked, ties share a rank, and peer names and emails are not disclosed. Scores from different difficulty levels are not standardized measures of ability.
- Dashboard agenda and calendar read saved dates from existing CourseProgress records. Activity and planned dates are distinct; no database migration or credential change is required.

### Existing student and resource coverage refinement
- The leaderboard now queries registered student display names and all valid stored quiz attempts, including pre-three-stage records. For a topic with no detailed attempt history, a retained topic summary contributes its attempt-weighted average. Detailed attempts take precedence to avoid double counting. Evidence counts distinguish three-stage, earlier, and profile-summary records; no score is invented for unassessed learners. Only display names and aggregate statistics are returned to authenticated students (no emails, passwords, raw IDs or answers).
- Resource discovery tries both supported Groq browser-search models using the existing key; candidate links are validated against allowed HTTPS publishers and topic/language metadata. A language-specific Wikipedia lookup supplies supplementary direct references without a new key. If a direct resource cannot be confirmed, every lesson exposes separate topic- and language-specific video/reading search links; these are explicitly search results, never presented as verified resources. Stored and administrator-curated resources remain intact.
- A reusable “Why EduPath?” learning guide was added to the homepage and student dashboard, with actionable navigation on the dashboard. No database migration, credential changes or deployment required.

### Lesson-specific resources and assessment generation
- Course generation now allocates unique, concept-specific catalogue links to lessons. Whole-course references appear separately rather than being copied to each lesson. The course view filters legacy automatic duplicates without deleting saved/manual resources. Direct discovery is strict about the current lesson; checked discoveries are cached on that lesson when possible, with a cross-lesson uniqueness guard. If no suitable distinct link can be confirmed, the lesson retains explicitly labelled searches for its own topic and language.
- Standalone and lesson assessment generation use batches of up to four questions. Each provider response is validated before accepting it, so malformed output falls through to another configured model; repeated or incomplete results are retried and never saved as partial quizzes. The existing three-stage assessment and score calculations are unchanged. Live generation still depends on configured provider access and quota.

### 24-hour tutor chat retention
- Chat history keeps at most the latest 100 messages, limited to a rolling 24 hours. Expired text is excluded from history responses, AI context and tutor activity counts. The open chat also removes expired messages and displays the retention limit.
- MongoDB creates a 24-hour TTL index on the existing ChatHistory collection's updatedAt field, deleting inactive conversation documents asynchronously, including while the backend is asleep. A startup and five-minute cleanup prunes expired messages inside active histories without refreshing their TTL. If the backend is offline, physical pruning of individual messages in an otherwise recent document waits until the backend resumes or the document expires; expired text is never returned by the updated API. New turns atomically prune old text before saving.
- No database reset or new credentials are required. The cleanup only affects chat history. Course progress, assessments, registration, study time and schedules are unaffected. Tutor-question counts derived from chat history are now limited to the last 24 hours; independently recorded study activity remains available.

### Prominent weak-topic detection
- The original topic-average thresholds (<50% weak, 50–69% needs practice, 70–100% strong) remain unchanged. The dashboard now presents weak-topic detection prominently and the student navigation includes a dedicated Weak topics view with real assessment-derived counts, filters and targeted practice/revision actions. No unassessed topic is classified as weak.
- Completed assessments report their updated topic classification and save it independently of optional resource lookup success. Historical profile summaries remain authoritative; recorded assessment activity fills missing summaries for display only, without rewriting old records. Practice-only attempts are not counted.
- Revision plans can be targeted to an assessed topic, using the authenticated account ID. Existing saved plans and student records are not migrated or deleted.

## Weighted learning score (current version)

The current three-stage scoring method supersedes the earlier minimum-stage
heuristic documented above. `weighted-30-30-40-v1` rounds
`0.30 × concept + 0.30 × application + 0.40 × written reasoning`
to a whole percentage. Student confidence is self-reported and not included
in the mark. A topic is weak below 50%, needs practice from 50–69% or when
strong-topic evidence is missing, and strong at an average of at least 70%
only when the most recent complete three-stage attempt has at least 50%
in both application and written reasoning. Earlier quizzes without all
three recorded scores keep their original marks but alone cannot establish
strong understanding. The overall dashboard score averages complete
three-stage assessments from the available activity history; the topic
averages and leaderboard include earlier records (labelled accordingly).

Existing attempt records are not migrated or overwritten: the API derives
weighted scores on read from the recorded three-stage marks and exposes
the original recorded score separately. New attempts store the weighted
score and method identifier. Course evidence, revision selection and
leaderboard use the same projection; older saved revision plans stay intact.
These weights and thresholds are design heuristics requiring empirical
validation, not a demonstrated mastery classifier or cheating detector.
