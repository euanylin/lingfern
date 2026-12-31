---
title: "Reading and listening objectives and assessment criteria"
description: "Trace a teaching unit from its target skill to eligible material, evidence and scoring. Learn which conclusions the coverage figures support."
---

Run `node scripts/teaching-coverage.mjs` for a list of 36 groups of reading and listening objectives by level. In the [evidence for each cell](../../../docs/teaching-coverage-matrix.json), look up the unit ID followed by `-R` or `-L` for the source, scoring conditions and evidence of transfer to a different work. Materials and counts reflect the inputs in that record.

Reading passages and listening material stay in English. Instructions for A1–A2 follow the interface language when a translation is available. Instructions for B1–C2 are in English. Navigation and buttons follow the interface language at every level. The same rules apply when you reopen saved exercises.

Beginners should be able to follow the instructions without relying on their first language. Advanced tasks ask learners to identify qualifications, attribution, viewpoints and unresolved disagreements. When more than one interpretation is reasonable, state the scoring criteria or accept an open response.

## From teaching units to exercises {#从单元到练习}

Set up reading and listening separately on [Today](https://lingfern.com/today). You can select several topics and question types. If you pick only one text or clip, follow the prompt to add another from a different work, or return to automatic selection. Two excerpts from one work cannot show whether a learner can apply a skill to another work.

To review a question, first check the unit objective and scoring criteria. Then check the [practice and test rules](../../../docs/README.zh-CN.md#readme-practice). Practice includes hints and lets learners request AI feedback after submission. Tests offer neither hints nor AI assistance while the test is in progress. Coverage counts describe verified combinations of tasks and materials. They cannot establish a learner’s proficiency or learning outcomes.

## Materials and the limits of the evidence {#材料与证据边界}

The course is free for learners aged 16 and over. Donations do not affect access. Learners choose levels to suit their goals. Activity records do not decay. There are no required streaks, rankings or level locks. Keeping answers, retrying offline and leaving an exercise take priority over animations and decoration.

The pool of sources is finite and overlaps across objectives. Different excerpts, skills and text windows may draw on the same original work. When checking whether a task offers a new context, use work identifiers and exposure records across objectives. Stop generation if material is insufficient. Keep source holds and rights restrictions in place. Report playback, complete decoding and ASR agreement separately, with the scope of each check.

## Criteria for including longer materials {#长材料准入边界}

The table helps editors select material. Length alone cannot establish difficulty and does not affect scoring. A short text can support an advanced objective. Claims about comprehension across texts require evidence from more than one text.

| Objective | Reading length in words | Listening duration in seconds |
| --- | --- | --- |
| A1 | 10–80 | 5–35 |
| A2 | 50–180 | 20–75 |
| B1 | 150–400 | 45–150 |
| B2 | 300–750 | 90–240 |
| C1 | 500–1,200 | 120–360 |
| C2 | 700–1,800 or multiple texts | 180–480 or multiple clips |

The [long listening checklist](../../../content/corpus/long-listening-admission.json) records the conditions for using each clip. Different cuts of the same work count as one source. Published clips must retain attribution, modification notes, applicable share-alike terms and territorial restrictions.

The [long listening eligibility tests](../../../tests/spokenLongAdmission.test.ts) check the match between work, recording and clip. Accepting a long source does not establish that it supports a particular question type.

## Local verification {#本地核验}

Install dependencies as described in the [development guide](../../../docs/development.md) and run the commands from the project root. The checks use the materials and packages in the repository. Reports record hashes for source material and generator inputs. The scripts create `private/corpus` and preserve existing reports. Choose a fresh filename for each run, using lowercase letters, digits and hyphens for the stem.

| Scope of validation | Command |
| --- | --- |
| Sample by level and skill to check length, duration, question types and scoring | `node scripts/check-starting-points.mjs` |
| With all packages installed, also check whether the same objective can be practised on a different work | `node scripts/check-starting-points.mjs --installed --output=private/corpus/starting-point-installed.json` |
| Count coverage under different learning history conditions | `node scripts/check-starting-points.mjs --coverage --coverage-output=private/corpus/teaching-sample.json` |

The sample report defaults to `private/corpus/starting-point-verification.json`. Use `--output=private/corpus/starting-point-<name>.json` to save it elsewhere. Run the coverage count separately and use `--coverage-output` to specify a new file.

In the coverage report, `rows` summarises results under standard conditions, while `verifiedPairs` lists only pairs of exercises generated from different works for the same objective and checked for correct scoring.

If no topic, interest or review objective is set, B1–C2 reading exercises and listening exercises that use local recordings first look for two works the learner has never encountered. Reading groups texts by topics matched to source hashes, or by source series for unlabelled material. Listening looks up the catalogue topic by the hash of the installed package. Each package outside the catalogue enters the draw separately. If choices are limited, the generator can use unseen excerpts from familiar works.

When choosing the first item from a mix of topics, travel, everyday life, language, food, the environment and sport each receive one extra chance in the draw. When other topics outnumber the available topics in these six categories by at least two to one, each of the six present gets another chance. The second item comes from a different work that supports the same objective. Topic weights no longer apply. Automatic downloads start only when there is too little local material. Without stated interests, each eligible topic has the same chance of being chosen. Source labels guide sampling and cannot establish what each excerpt is about.

If automatic listening practice or topic-based automatic reading practice cannot find a suitable second work, some question types can fall back to paired gap fills. For short texts, the generator tries to retain complete table and matching questions within the response limits for both the text and the exercise set. After installing more material, count a restored exercise as transfer across packages only after checking both works, the question type, the recording’s source and the output for the requested question type. An explicit question type selection prevents a switch to gap fills.

## What the evidence supports {#证据与结论限制}

Counts, candidate locations and cached ASR alignment cannot replace checks of the exact source text or transcript, technical quality, scoring and applicable offline recovery.

Evidence from rule-based tasks describes performance on the listed objectives under the stated conditions. CEFR estimates, exam scores, θ, standard errors and learning outcomes require independent measurement evidence. Inferring proficiency also requires a calibrated item bank, representative responses, algorithm comparisons and evidence that the interpretation is valid. See the Council of Europe’s [level descriptions](https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions), [descriptors](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) and [evidence for linking exams to levels](https://www.coe.int/en/web/common-european-framework-reference-languages/relating-examinations-to-the-cefr). The [release acceptance criteria](../../../docs/release-runbook.md#acceptance-boundaries) describe the scope and conditions of product checks.
