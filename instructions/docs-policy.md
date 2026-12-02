---
name: docs-policy
title: Docs policy
summary: code wins over docs that describe it; plans and research go to the tracker, not the repo.
dev: on
nontech: on
---
## Docs policy

- When the code and a doc that describes it disagree, follow the code and name the stale doc.
- When the code conflicts with an ADR or a contract, stop and ask: the code may have drifted.
- Plans, designs, research and status belong in the tracker, not the repo. Filing them there is still the user's call.
- In the repo, write only what the code can't show: an ADR (one decision each), a glossary term, a contract, a human procedure.
- Don't write docs that describe how the code works.
- A direct request from the user wins, including running a skill whose job is to write such a file (such as `/research`); `/docs-audit` sorts it out later.
