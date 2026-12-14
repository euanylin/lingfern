# Applied Linguistics Research Skill Pack for Writing

This browser adaptation uses Euan’s [upstream commit 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a). The upstream material retains its original terms. The Lingfern licence does not relicense it.

To reproduce the source, run `python3 scripts/build_skill_pack.py` in a clean checkout of that commit, then `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`. The installer SHA-256 is `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`.

- The 13 entries use the installer’s skill names and descriptions. Their browser instructions replace local shell commands with task guidance and the review dimensions from `scripts/decisions.py` (`TASKS`). Keep the existing Lingfern registration order to preserve saved skill IDs.
- The references combine project guidance with `AXES`, `CONTRASTS` and the section and paired abstract checks from `scripts/writing_rules.py`. The model applies them to supplied text. The browser runs no Python checks.
- The journal files represent the five partial rule sets in `payload/journals/*.json`. Keep each rule’s category, source, date, applicability and verification status when updating. A snapshot cannot establish current compliance.
