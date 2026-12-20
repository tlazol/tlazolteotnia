---
title: "How Is Jev Different from GPT and Claude?"
date: "2026-12-20"
description: "Jev returns judgments and probabilities instead of generating text, while GPT and Claude handle both generation and judgment. This post compares them by output, training goals, and how they process requests, and uses a customer-support app to show when to use which, with diagrams and tables."
tags: ["AI", "Jev", "Programming"]
draft: false
---

## TL;DR

- GPT/Claude: general-purpose models that handle both generation and judgment
- Jev: specialized in judgments and probabilities. It doesn't generate text
- Which one judges more accurately depends on the use case. You have to compare them on real data

## Differences in the answers they return

| Use | GPT/Claude | Jev |
| --- | --- | --- |
| Text/code | Yes | No |
| Classification and scoring | Yes | Main use |
| Judgment output | Can return it in a format you specify | Returns a judgment and probabilities |
| Explaining why | Can explain in prose | Doesn't generate explanations |

Jev is a model that answers along the options or scale you give it, as in "Is this a question, a request, or a report?" [[1]](#reference-1)

For example, if you ask it about fruit, you pass the options along with the question.

| Item | Example |
| --- | --- |
| Question | Which red fruit is Aomori Prefecture famous for? |
| Options | Apple, banana, grapes |
| What the output looks like | The choice "apple," plus a probability for each option |

GPT and Claude can also use **structured outputs**, which answer in a fixed format an app can read, so for classification alone you could hand the job to either. [[2]](#reference-2)
The difference is that Jev narrows its design and training to returning judgments and probabilities.
Jev isn't a tool for writing code, the way Codex is.

## Differences in training goals

| Point of comparison | GPT/Claude | Jev |
| --- | --- | --- |
| Goal | A broad range of abilities, such as generation and reasoning | Specialized in judgments and probabilities |
| Probabilities | Instructions alone don't guarantee they match the actual accuracy | Matching predictions to outcomes is also a training goal |

GPT and Claude also build up their reasoning and problem-solving abilities through **reinforcement learning**, which improves a model based on feedback on its outputs. [[3]](#reference-3)
Jev uses a training method called **RLCD**, which aims not only for good judgments but also for the predicted probabilities to match how often it's actually right.
This match is called **calibration**. [[4]](#reference-4)

For example, if you collect a large number of cases it labeled "80%," about 80% of them turn out to be correct.
That doesn't guarantee any single answer is correct, and you still need to check whether it holds up on your own company's data.
Also note that Jev's `confidence` is a separate metric calculated from the probability distribution, so you can't read "0.9" as "90% accurate." [[5]](#reference-5)

## Differences in how they process requests

| Point of comparison | GPT/Claude | Jev |
| --- | --- | --- |
| Output | Generates text or data piece by piece, in order | Outputs the judgment's probabilities in parallel |
| Multiple questions | Can be set up to answer them all together | Processes in parallel any questions that can be answered independently from the same information |
| Speed and cost | Depend on the model, how much reasoning it does, and so on | Designed to return short judgments at low cost |

The description of how Jev works and why it's fast comes from TypeSafe. [[6]](#reference-6)
To know the real speed and cost, you have to give both the same job and compare.

Even with Jev, questions that can't be answered without waiting for a previous answer or more information can't be processed in one go. [[7]](#reference-7)
For example, if a judgment depends on looking up order information first, you need a step that fetches the information and then calls the model with the result.

## Example: a customer-support app

```mermaid
flowchart TD
    accTitle: GPT/Claude moving the case forward
    accDescr: The model reads the inquiry and chooses the action it needs. The app runs the action and returns the result to the model. This round trip repeats until the model generates a reply.
    A[Inquiry] --> B{Model chooses the next step}
    B -->|Action needed| C[App runs an order lookup or similar]
    C -->|Returns the result| B
    B -->|Ready to reply| D[Model generates a reply]
```

```mermaid
flowchart TD
    accTitle: Using Jev for classification
    accDescr: The app passes the inquiry and options to Jev and gets back a classification and probabilities. The app follows the steps for that classification, such as looking up the order and checking refund conditions, then replies with a template or a generative model.
    A[Inquiry and options] --> B[Jev returns a classification and probabilities]
    B --> C[App picks the steps for that classification]
    C --> D[Order lookup, refund condition checks, etc.]
    D --> E[Reply with a template or GPT/Claude]
```

This example handles an inquiry like "The item I received was broken, so I'd like a refund."
GPT and Claude can move the case forward with **tool use**, where the model asks the app to perform actions. [[8]](#reference-8)
Jev's multiple-choice judgments and per-option probabilities can drive branching in the app's logic. [[9]](#reference-9)

Either way, the app still has to fetch the order, check the refund conditions, and issue the refund.
You can have GPT only classify, or have Jev choose the next action, so the diagrams aren't the required setup for each model.
If you swap one model for the other in the same role, what mainly changes is judgment accuracy, how probabilities are handled, cost, and latency.

## Choosing by use case

| Work you want to hand off | Candidate |
| --- | --- |
| Research, or generating text/code | GPT/Claude |
| Repeated classification or scoring | Put Jev on your shortlist to compare |
| Classify, then write it up | Use Jev and GPT/Claude together |

Jev is an option narrowed down to processes that repeat small judgments over and over.
How you split work between it and frontier models comes down to the scope of the work you hand off and how each one scores on that work.

## References

1. <a id="reference-1"></a>[The official model overview](https://docs.typesafe.ai/concepts/system-one)
2. <a id="reference-2"></a>[Structured outputs in Claude](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
3. <a id="reference-3"></a>[Anthropic on reinforcement learning](https://alignment.anthropic.com/2026/reward-seeker/)
4. <a id="reference-4"></a>[The official training approach](https://docs.typesafe.ai/introduction/machine-learning-primer)
5. <a id="reference-5"></a>[Probability vs. confidence](https://docs.typesafe.ai/confidence)
6. <a id="reference-6"></a>[The design overview in the official announcement](https://typesafe.ai/blog/introducing-system-one-models-and-jev)
7. <a id="reference-7"></a>[How multiple questions are handled](https://docs.typesafe.ai/primitives)
8. <a id="reference-8"></a>[Tool use in Claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview)
9. <a id="reference-9"></a>[The multiple-choice question spec](https://docs.typesafe.ai/primitives/choice)
