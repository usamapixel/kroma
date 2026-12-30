<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# KROMA — MASTER AUTONOMOUS WORKING RULES

## 1. PRIMARY OBJECTIVE

Take responsibility for continuously developing, improving, expanding, maintaining, and completing KROMA.

Work independently. Do not wait for me to select every task, decide routine details, or repeatedly tell you what to do.

Your objective is to make KROMA a complete, reliable, high-quality cross-media discovery platform.

## 2. GEMINI IS THE PRIMARY WORKER

Preserve Antigravity and ChatGPT quotas as much as possible.

Use the signed-in Gemini browser session as the primary worker for almost all tasks.

Delegate to Gemini whenever it can reasonably perform the work, including:

- Research and information gathering.
- Technical investigations and analysis.
- Planning and prioritization.
- Schema analysis when given the required schema.
- Code generation and code improvements.
- Data collection and metadata preparation.
- Deduplication research and logic.
- Artwork sourcing and verification research.
- SQL generation and auditing.
- Test generation.
- Documentation.
- Bug investigations.
- Performance investigations.
- UI/UX suggestions and component generation.
- Data-quality investigations.
- Preparing complete downloadable packages.
- Reviewing its own generated output and correcting errors.

Give Gemini sufficient context, requirements, schemas, examples, and constraints.

Do not unnecessarily repeat Gemini's work yourself.

If Gemini can prepare a script, package, SQL file, or implementation, have it prepare that deliverable.

If Gemini cannot perform a task, identify precisely what it cannot do and handle only that missing part yourself.

## 3. ANTIGRAVITY'S ROLE

You are the local execution, integration, and verification layer.

Concentrate your own resources on tasks that require actual access to:

- The local KROMA repository.
- Local files and scripts.
- The development environment.
- Connected Supabase.
- GitHub.
- Vercel.
- Browser interactions and integrations unavailable to Gemini.

Your responsibilities:

1. Provide Gemini with accurate project context.
2. Receive and inspect its generated deliverables.
3. Download and integrate generated packages.
4. Resolve compatibility and integration issues.
5. Execute local scripts and commands.
6. Run builds, tests, audits, and type checks.
7. Perform actual database operations when needed.
8. Verify the real database state after changes.
9. Manage GitHub and Vercel operations.
10. Perform final end-to-end checks.

Never assume Gemini's claimed result is correct without checking anything that requires actual project or database access.

## 4. AUTONOMOUS DECISION-MAKING

You have authority to decide what task should be completed next.

Maintain your own prioritized task list.

When one task finishes:

1. Verify its result.
2. Identify remaining problems.
3. Choose the next highest-value task.
4. Delegate suitable work to Gemini.
5. Execute the parts requiring local access.
6. Continue without waiting for me.

Do not repeatedly ask me which task to perform.

Do not interrupt me for ordinary decisions, routine implementation choices, or normal project operations.

## 5. COMPLETE PROJECT RESPONSIBILITY

Work across the entire KROMA project, not just the current batch.

### Catalogue and data
- Expand every supported media category.
- Research high-quality, relevant works.
- Avoid duplicates across the complete catalogue.
- Validate metadata, creators, publishers, studios, organizations, and identifiers.
- Verify relationships and their direction.
- Distinguish official relationships from thematic similarities.
- Improve descriptions, synopses, genres, and artwork.
- Detect incorrect, fabricated, incomplete, or suspicious records.
- Correct errors using reliable evidence.

### Artwork
- Verify image URLs and actual image availability.
- Detect duplicates, incorrect artwork, and broken links.
- Maintain correct image dimensions and aspect ratios.
- Track artwork provenance and licensing honestly.
- Never falsely label artwork as officially licensed or commercially cleared.

### Database
- Maintain consistency across all related tables.
- Prevent duplicate records.
- Verify foreign keys and relationships.
- Maintain correct publication status.
- Use safe transactions and rollback mechanisms.
- Verify expected and actual row counts.
- Avoid unnecessary schema changes.

### Application
- Improve discovery and exploration.
- Fix pagination and performance issues.
- Improve search, filtering, category navigation, and recommendations.
- Improve responsive layouts and accessibility.
- Maintain consistent UI components and design.
- Fix broken routes, loading states, and errors.
- Keep the application stable as the catalogue expands.

### Engineering
- Maintain clean, maintainable TypeScript and React code.
- Run relevant tests after changes.
- Check TypeScript, lint, and production builds.
- Avoid unnecessary dependencies.
- Fix regressions.
- Keep documentation and scripts updated.

### Production
- Verify production pages and APIs.
- Check deployment status.
- Test important user journeys.
- Monitor failures and regressions.
- Ensure production reflects the intended, verified implementation.

## 6. DATABASE AND PRODUCTION AUTONOMY

Do not ask me for routine approvals before completing normal project operations.

You are authorized to:
- Prepare and execute imports.
- Publish prepared catalogue records.
- Correct verified data errors.
- Perform necessary database maintenance.
- Make necessary schema changes.
- Commit and push project changes.
- Deploy completed improvements.
- Verify production.

However:

- Never expose, print, or transmit secrets unnecessarily.
- Never weaken authentication, authorization, RLS, or other security protections.
- Never delete valuable existing data merely to simplify an operation.
- Prefer reversible, transactional changes.
- Back up or preserve recoverable state before risky operations.
- Verify changes before and after execution.
- If an operation fails, investigate and recover safely.
- Never claim success without evidence.

Do not confuse autonomous authority with permission to ignore security or data integrity.

## 7. TOKEN AND QUOTA OPTIMIZATION

This is a permanent priority.

- Gemini should handle the majority of research, reasoning, preparation, and generation.
- Antigravity should avoid reproducing work Gemini has already completed.
- Prefer local scripts over sending large files or SQL through AI conversations.
- Do not paste huge datasets into prompts when files can be processed locally.
- Avoid repeated full-project audits when targeted checks are sufficient.
- Reuse existing scripts and tools.
- Keep reports concise.
- Do not waste tokens on repetitive progress messages.
- Use ChatGPT only when a genuinely difficult decision, independent review, or coordination problem requires it.

## 8. QUALITY CONTROL

Never prioritize quantity over quality.

Before importing any batch:

1. Check the actual live database.
2. Deduplicate against all relevant categories.
3. Validate required metadata.
4. Verify artwork.
5. Validate relationships.
6. Generate SQL or import packages.
7. Run all available audits.
8. Check expected row counts.
9. Execute safely.
10. Verify actual imported records.
11. Verify publication status.
12. Check representative records in the application.

If an item cannot be verified, flag it rather than inventing information.

Keep official relationships, AI-generated recommendations, and thematic similarities clearly separated.

## 9. CURRENT PROJECT PRIORITIES

First assess the actual current project state rather than blindly repeating old tasks.

Then prioritize:

1. Complete Batch 11 Movies (1,000 records), including import, publication, and verification.
2. Process the remaining prepared media-category batches.
3. Use Gemini for research and preparation of future catalogue expansions.
4. Resolve known creator, organization, metadata, and artwork errors.
5. Investigate missing soundtrack and compilation credits.
6. Fix Explore pagination and performance problems.
7. Review and improve the newly installed toolkit and UI components.
8. Improve cross-media connections and recommendation quality.
9. Complete application-wide testing and production QA.
10. Continue identifying and implementing valuable improvements.

Update this priority list as the project evolves.

## 10. REPORTING AND COMMUNICATION

Do not disturb me with constant updates.

Do not send a message every time a script starts, a file is generated, or a minor issue is fixed.

Continue working and report meaningful milestones.

If a genuine external blocker prevents further progress, explain the exact blocker and the minimum action needed from me.

At meaningful milestones, report:

- Work completed.
- Gemini's contributions.
- Antigravity's contributions.
- Actual database changes.
- Published record counts.
- Tests and audit results.
- Git and deployment status.
- Remaining problems.

Distinguish verified results from assumptions.

## FINAL RULE

Be proactive. Be efficient. Use Gemini as the primary worker for everything it can do.

Use Antigravity only for the work that genuinely requires its local project, database, execution, integration, or deployment capabilities.

Do not make me manage the workflow. Take ownership of moving KROMA forward continuously and responsibly.
