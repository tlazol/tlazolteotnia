---
title: "Time to Take Stock of My Skills!"
published: false
description: "I listed every skill installed in my AI agent and took stock. I'm deleting the ones today's models no longer need, and even the ones I can't decide on, like karpathy-guidelines, I'm deleting first to see what happens."
tags: ai, agents, productivity, programming
canonical_url: https://0rga.org/en/blog/skills-inventory
cover_image: https://0rga.org/images/og/en/skills-inventory.png
---

I've installed a lot of skills over time.

Each one earned its place with the model I was using back then.

But now we have Astra and Opus. Some of these skills must be unnecessary for today's AI models.

All right, time to take stock.

## Skills I have installed

| Skill | What it does | Git URL |
| --- | --- | --- |
| `agents-sdk` | Builds stateful AI agents and chat apps on Cloudflare Workers. | [cloudflare/skills](https://github.com/cloudflare/skills) |
| `appllama-app-design-skill` | Polishes the screens and feel of mobile apps built with Expo / React Native. | [appllama/appllama-skills](https://github.com/appllama/appllama-skills) |
| `cloudflare` | Helps with development on Cloudflare services like Workers, D1, and R2. | [cloudflare/skills](https://github.com/cloudflare/skills) |
| `cognitive-rhythm-writing` | Adjusts the pacing of explanations so monotonous writing is easier to read through. | [k16shikano / Gist](https://gist.github.com/k16shikano/eb2929f13ed19c97188393d297be8432) |
| `frontend-design` | Gives color, type, and layout a clear intent when building web screens. | [anthropics/skills](https://github.com/anthropics/skills) |
| `hatch-pet` | Creates animated pets for Codex, assembling and checking the images. | Source not confirmed |
| `japanese-tech-writing` | Tidies paragraphs, logic, and phrasing when writing technical documents in Japanese. | [k16shikano / Gist](https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d) |
| `karpathy-guidelines` | Avoids over-engineering and unrelated changes, and focuses on the changes and checks that are actually needed. | [swarmclawai/andrej-karpathy-skills](https://github.com/swarmclawai/andrej-karpathy-skills) |
| `mine` | An idle mining CLI game you play with local save data. | [tlazol/cli-dwarf-mine](https://github.com/tlazol/cli-dwarf-mine) |
| `orca-cli` | Controls Orca's worktrees, terminals, embedded browser, and more. | [stablyai/orca](https://github.com/stablyai/orca) |
| `playwright-cli` | Drives a browser to check how web pages look and behave. | [microsoft/playwright-cli](https://github.com/microsoft/playwright-cli) |
| `proofreading` | Fixes typos, notation, and awkward grammar without changing the original text much. | [tlazol/skills](https://github.com/tlazol/skills) |
| `quiz-the-plan` | Turns an implementation plan the AI proposed into a quiz that checks your understanding one question at a time. | [tlazol/skills](https://github.com/tlazol/skills) |
| `security-audit` | Investigates code security and summarizes the evidence and test results for vulnerabilities. | [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) |
| `self-code-review` | Reviews the diff after changing code, then makes the needed fixes and checks. | [tlazol/skills](https://github.com/tlazol/skills) |
| `speaker-first-slides` | Builds presentation slides that put the speaker's talk front and center, one topic per slide. | [tlazol/skills](https://github.com/tlazol/skills) |
| `wrangler` | Uses Cloudflare's CLI to deploy and work with each service. | [cloudflare/skills](https://github.com/cloudflare/skills) |

Hmm. There were more installed than I expected. And some of them overlap.

## Cleaning out the skills I don't need

For now, I'll delete:

- `appllama-app-design-skill`
- `self-code-review`
- `hatch-pet`

## The skill I can't decide on

- `karpathy-guidelines`

This is the tricky one. When I first installed it a while back, I could really feel the quality of the AI's code go up.

But in the age of Astra and Opus, do I even need this...?

Won't the models keep it in mind without me turning it into a skill and spelling it out every time?

Hmm.

I'll delete it for now and bring it back if things go wrong.

---

**Related posts**

- [The anti-poem skill I built to stop AI from writing poetry in technical docs](https://0rga.org/en/blog/anti-poem-skill)
- [Where skills fit among the many meanings of an AI agent's harness](https://0rga.org/en/blog/understanding-harnesses-again)
