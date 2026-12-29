---
title: "Using LangChain + TypeScript to Get ChatGPT to Answer What It Doesn't Know (with Source Code)"
published: false
description: "Notes on using LangChain and TypeScript to get ChatGPT to answer questions about things it doesn't know. I try two approaches, with source code: letting it search Google through SerpAPI, and storing pages collected with Puppeteer in Pinecone so it can answer from them."
tags: langchain, typescript, ai, chatgpt
canonical_url: https://0rga.org/en/blog/langchain-typescript-chatgpt-search
cover_image: https://0rga.org/images/og/en/langchain-typescript-chatgpt-search.png
---

When you talk with ChatGPT, it often tells you, "Please note that my knowledge only goes up to 2021." [LangChain](https://github.com/hwchase17/langchainjs) is something that can fix that.

Put simply, LangChain is a way to give an LLM extra knowledge. Let's play around with it.

The test question will be "What is the address of [Mobility Resort Motegi](https://www.mr-motegi.jp/)?" I stayed there recently and loved it, so it's fresh in my mind. I highly recommend it. If I remember right, it was renamed from "Twin Ring Motegi" in 2022, so ChatGPT shouldn't know the new name. For the record, the address is `120-1 Hiyama, Motegi, Haga District, Tochigi 321-3597`.

I asked every question below in Japanese, my first language, so the questions, answers and scraped page text you see here are translations.

## First, just ask GPT-4

```
Q. What is the address of Mobility Resort Motegi?

A. Please note that my knowledge only goes up to 2021. As of then, Mobility Resort Motegi was located at 1 Shimo-Onuki, Okunakayamada, Tokai Village, Kita-Ibaraki District, Ibaraki Prefecture. However, the address may have changed since, so please check the official website or the latest information.
```

Way off. It isn't even in Ibaraki; it's in Tochigi. If you don't know, just say you don't know.

## Next, just ask through LangChain

First, here's an excerpt of this project's package.json. Feel free to use it.

```json
{
  "dependencies": {
    "@pinecone-database/pinecone": "^0.0.12",
    "dotenv": "^16.0.3",
    "langchain": "^0.0.39",
    "puppeteer": "^19.8.3",
    "serpapi": "^1.1.1"
  },
  "devDependencies": {
    "@tsconfig/recommended": "^1.0.2",
    "@types/js-yaml": "^4",
    "@types/node": "^18.15.5",
    "@typescript-eslint/eslint-plugin": "^5.51.0",
    "@typescript-eslint/parser": "^5.51.0",
    "eslint": "^8.33.0",
    "eslint-config-airbnb-base": "^15.0.0",
    "eslint-config-prettier": "^8.6.0",
    "eslint-plugin-import": "^2.27.5",
    "eslint-plugin-prettier": "^4.2.1",
    "prettier": "^2.8.3",
    "tsx": "^3.12.3",
    "typescript": "^4.9.5"
  }
}
```

Here's the code that just asks the question. Simply using LangChain makes it simpler than calling the OpenAI API directly, which is nice.

```js
import * as dotenv from "dotenv"
import { OpenAI } from "langchain"

dotenv.config()

const model = new OpenAI()

const input = 'What is the address of Mobility Resort Motegi?'

const res = await model.call(input)

console.log(input)
console.log(res)
```
```
What is the address of Mobility Resort Motegi?

It is 2 Mishima, Motegi Town, Mikawawan City, Aichi Prefecture.
```

It made one up too. So let's use LangChain to give it some extra knowledge.

## Letting it search Google with SerpAPI

LangChain has a feature called Agents. Roughly speaking, they're tools ChatGPT can use, and it can get extra knowledge through them.

- [Tools](https://js.langchain.com/docs/modules/agents/tools/)

One of those tools is SerpAPI. SerpAPI is a service that scrapes Google search results for you. Scraping means collecting data and processing it. In other words, ChatGPT becomes able to search Google.

```js
import * as dotenv from "dotenv"
import { OpenAI } from "langchain/llms"
import { SerpAPI } from "langchain/tools"
import { initializeAgentExecutor } from "langchain/agents"

dotenv.config()

const model = new OpenAI()
const tools = [new SerpAPI()]

const executor = await initializeAgentExecutor(tools, model, 'zero-shot-react-description')

const input = 'What is the address of Mobility Resort Motegi?'
const result = await executor.call({ input })

console.log(input)
console.log(result)
```
```
What is the address of Mobility Resort Motegi?

{
  output: '120-1 Hiyama, Motegi, Haga District, Tochigi 321-3597',
  intermediateSteps: [
    {
      action: [Object],
      observation: 'Access information for Mobility Resort Motegi. We list many ways to get here, including by car or motorcycle, train and bus ... Address. 120-1 Hiyama, Motegi, Haga District, Tochigi 321-3597 ...'
    }
  ]
}
```

And it got it right. I'm glad it actually did its googling.

## Extending its knowledge with a database

LangChain also has a feature called Indexes. Put simply, it lets you keep your own database and use the knowledge in it.

It also has a feature that scrapes data from the web using Puppeteer, so I'll use that this time.

- [Webpages, with Puppeteer](https://js.langchain.com/docs/modules/indexes/document_loaders/examples/web_loaders/web_puppeteer)

There seem to be plenty of databases to choose from, but this time I tried a vector database called [Pinecone](https://www.pinecone.io/). I don't fully understand vector databases yet.

```
## GPT-4

A vector database is a database that stores information in a special format.
This special format is called a "vector," and it is expressed as a list of numbers.
Vector databases use vectors to help you search information efficiently
and find similar information.

For example, imagine a toy box.
Inside the box are lots of toys.
A vector database can express a toy's features as a list of numbers.
For example, the toy's size, color, shape and so on.
Using this list, you can sort toys efficiently
and find toys that are similar to each other.

In this way, a vector database expresses information as lists of numbers (vectors)
and can search, classify and judge similarity efficiently.
```

Thank you, GPT-4.

### Storing data in Pinecone

```js
import * as dotenv from "dotenv"
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter'
import { OpenAIEmbeddings } from 'langchain/embeddings'
// eslint-disable-next-line import/no-extraneous-dependencies
import { PineconeClient } from '@pinecone-database/pinecone'
import { PineconeStore } from 'langchain/vectorstores'
import { PuppeteerWebBaseLoader } from 'langchain/document_loaders'

dotenv.config()

const loader = new PuppeteerWebBaseLoader('https://www.mr-motegi.jp/access_m/', {
  launchOptions: {
    headless: true
  },
  gotoOptions: {
    waitUntil: 'domcontentloaded'
  },
  async evaluate(page) {
    const result = await page.evaluate(() => document.querySelector('.lig-content')?.innerText)
    return result
  }
})

const docs = await loader.load()

const textSplitter = new RecursiveCharacterTextSplitter({
  separators: ['\n'],
  chunkSize: 800,
  chunkOverlap: 200
})

const documents = await textSplitter.splitDocuments(docs)
console.log(documents)

const client = new PineconeClient()
await client.init({
  apiKey: process.env.PINECONE_API_KEY as string,
  environment: process.env.PINECONE_ENVIRONMENT as string
})
console.log('pinecone client end', client)

const pineconeIndex = client.Index(process.env.PINECONE_INDEX as string)
console.log('pineconeIndex end', pineconeIndex)

console.log('PineconeStore start')
await PineconeStore.fromDocuments(
  documents,
  new OpenAIEmbeddings(),
  {
    pineconeIndex
  }
)
console.log('PineconeStore end')
```

The code above scrapes the address information from Mobility Resort Motegi's [access page](https://www.mr-motegi.jp/access_m/), does some fiddling with the result, and stores it in Pinecone's vector database.

To be honest, I understand what the code does, but not why it needs to do it. I'm getting by on copy and paste.

Here's GPT-4's explanation of it:

```
## GPT-4

This source code does the following.

Import the modules it needs.
Load the environment variables.
Use PuppeteerWebBaseLoader to fetch content from the given URL.
  The browser starts in headless mode.
  Wait until the DOM has loaded.
  Get the innerText of the .lig-content element from the page.
Split the fetched content with a text splitter.
  Split on line breaks.
  The chunk size is 800 and the overlap size is 200.
Print the split documents to the console.
Initialize PineconeClient and set the API key and environment.
Get the Pinecone index.
Use PineconeStore to create a vector store from the documents.
  Vectorize the documents with OpenAIEmbeddings.
  Specify the Pinecone index.
```

Whatever the details, the address information should now be stored in Pinecone.

### Answering with the data stored in Pinecone

```js
import * as dotenv from "dotenv"
import { OpenAI } from 'langchain/llms'
import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter'
import { OpenAIEmbeddings } from 'langchain/embeddings'
// eslint-disable-next-line import/no-extraneous-dependencies
import { PineconeClient } from '@pinecone-database/pinecone'
import { PineconeStore } from 'langchain/vectorstores'
import { VectorDBQAChain } from 'langchain/chains'

dotenv.config()

export const run = async () => {
  const client = new PineconeClient()
  await client.init({
    apiKey: process.env.PINECONE_API_KEY as string,
    environment: process.env.PINECONE_ENVIRONMENT as string,
  })

  const pineconeIndex = client.Index(process.env.PINECONE_INDEX as string)

  const vectorStore = await PineconeStore.fromExistingIndex(
    new OpenAIEmbeddings(),
    { pineconeIndex }
  )

  const model = new OpenAI()
  const chain = VectorDBQAChain.fromLLM(model, vectorStore, {
    k: 1,
    returnSourceDocuments: true,
  })

  const input = 'What is the address of Mobility Resort Motegi?'
  const response = await chain.call({
    query: input,
  })

  console.log(input)
  console.log(response)
}

run()
```
```
What is the address of Mobility Resort Motegi?
{
  text: ' 120-1 Hiyama, Motegi, Haga District, Tochigi 321-3597',
  sourceDocuments: [
    Document {
      pageContent: 'Access\n' +
        '\n' +
        'Location\n' +
        '\n' +
        'Address\n' +
        '\n' +
        '321-3597\n' +
        '120-1 Hiyama, Motegi, Haga District, Tochigi\n' +
        '\n' +
        'Contact\n' +
        '\n' +
        'TEL: 0285-64-0001 (main line)\n' +
        '\n' +
        'View on Google Maps\n' +
        '\n' +
        'Please note\n' +
        '\n' +
        'When coming here, set your destination to "Mobility Resort Motegi South Gate or North Gate."\n' +
        '* If you enter "Mobility Resort Motegi," you may be guided to the area around Prefectural Route 291, which runs beneath the grounds of Mobility Resort Motegi. (You cannot enter from Prefectural Route 291.)\n' +
        '\n' +
        'When it is crowded with races and events\n' +
        '\n' +
        'Traffic is expected to be heavy on race and event days.\n' +
        '▼Races and events expected to be crowded\n' +
        '\n' +
        'Races\n' +
        '\n' +
        'MotoGP™, SUPER GT, Super Formula, Honda Racing THANKS DAY\n' +
        '\n' +
        'Events\n' +
        '\n' +
        'Golden Week, the summer fireworks festival, the Obon holidays\n' +
        '\n' +
        'Please check the annual calendar for each race and event date.\n' +
        '\n' +
        'Detours when it is crowded are here (PDF: 880KB)\n' +
        'Coming by car or motorcycle\n' +
        'From the Tokyo area\n' +
        'From the Kanagawa area\n' +
        'From the Chiba area\n' +
        'From the Saitama area\n' +
        'From the Ibaraki area\n' +
        'From the Gunma area\n' +
        'From the Fukushima area\n' +
        '\n' +
        'For parking, see the fees and tickets page and the park map page.\n' +
        '\n' +
        'Coming by train\n' +
        'From the Tokyo area\n' +
        'From the Sendai area\n' +
        'Coming by bus\n' +
        'From JR Utsunomiya Station and Motegi Station\n' +
        'From JR Mito Station\n' +
        'Recommendation\n' +
        '\n' +
        'Pick Up',
      metadata: [Object]
    }
  ]
}
```

This one got it right too.

## Wrapping up

Used as is, ChatGPT can have outdated information or be fairly ordinary, but LangChain lets you give it a lot more expertise in one go, which gets me really excited. I think I'll be playing with LangChain for a while.

---

**Related posts**

- [Getting GPT to write my English emails](https://0rga.org/en/blog/gpt-english-email-tips)
- [Working with AI agents when the context isn't written down](https://0rga.org/en/blog/ai-agents-without-ssot)
