---
title: "Tips for Getting GPT to Write Your English Emails"
published: false
description: "What I learned getting GPT to write emails in English for me: a basic prompt that asks for \"as short and concise as possible,\" handing it the context so it can write a reply, and finishing by having GPT check its own draft for anything rude."
tags: ai, chatgpt, writing, productivity
canonical_url: https://0rga.org/en/blog/gpt-english-email-tips
cover_image: https://0rga.org/images/og/en/gpt-english-email-tips.png
---

GPT is handy, isn't it? I can't do without it anymore. I especially lean on the thing it's best at: writing. The other day I had to write some emails in English, so I put GPT to work. Here are a few things I picked up along the way, in case they help.

Note: Never put personal or sensitive information into GPT. Mask it carefully before you use it.  
Note: The messages below are only examples.

## The basic prompt

This is the prompt I ended up using most for the first email in a conversation. I wrote my prompts in Japanese, my first language, so what you see here is a translation.

```
I want to send the text below to Mr. Smith (not his real name)
as a business email, so please polish it.
Please write it in English.
Make it as short and concise as possible.

Text:
Hello, Mr. Smith

Please tell me about your company's services.

Thank you.
```

The reason I ask for "as short and concise as possible" is that otherwise I can't check the result myself. Look how different the email is with and without that instruction.

### Without the instruction
![A long English email GPT wrote without being asked to keep it short, shown next to its Japanese translation](https://0rga.org/images/blog/gpt-english-email-tips-01.png)

### With the instruction
![A short English email GPT wrote after being asked to keep it concise, shown next to its Japanese translation](https://0rga.org/images/blog/gpt-english-email-tips-02.png)

AI hallucinates, which means it will confidently tell you things that aren't true. So you can't take its output at face value, and in the end a person has to check and fix it. That's why I want the text to be as short as possible.

## When you're replying

For replies, I don't use the prompt above. Say Mr. Smith writes back with something like this:

```
Hi there

OK! I can loop in one of our account executives here via the email.
Please let me know your thoughts.
(Sure! I can bring someone who knows the service well into this email thread. What would you like to do?)
```

The answer is obviously yes. But if you drop a reply like that into the earlier prompt, it doesn't work well. Maybe GPT struggles without the surrounding context, but it rarely writes what I actually meant. On the other hand, if I write out the full context myself and ask GPT to translate that, the result comes out stiff. So I just let GPT come up with the whole message.

```
Mr. Smith sent me this email:
"OK! I can loop in one of our account executives here via the email.Please let me know your thoughts."
Please write a business email that says, roughly,
"In that case, please bring that person in."
Please write it in English.
Make it as short and concise as possible.
```

And it comes back with something nice.

![An English reply GPT wrote asking to add the account executive, shown next to its Japanese translation](https://0rga.org/images/blog/gpt-english-email-tips-03.png)

It fits the context, too. Whatever you can hand off, you should.

## Have GPT check the draft

Finally, have GPT check the email GPT just wrote.
I don't know what counts as rude to native English speakers, so that's what I ask it to focus on.

```
Please check the text below as a business email.
Is there anything in it that comes across as disrespectful?

Text:
Dear Mr. Smith,

Thank you for your message.

Please go ahead and include the account executive in our conversation.

Best regards,
[Your Name]
```

It will usually give you a slightly revised version too. From there, run both versions through something like DeepL, stitch the good parts together, and build an English email you're comfortable sending.

## I can't do without it now

I had a strong image of GPT as something that churns out nonsense, but I found it's perfectly usable as long as you give it the context. On a personal level, it's also been great English practice, and it's made writing emails in English much less daunting, so I'm glad I gave it a try. I'll keep using it.

---

**Related posts**

- [Tired of endless back-and-forth questions with AI](https://0rga.org/en/blog/tired-of-ai-questions)
- [Trying to put the image in my head into words for an image AI](https://0rga.org/en/blog/give-the-ai-precise-instructions)
