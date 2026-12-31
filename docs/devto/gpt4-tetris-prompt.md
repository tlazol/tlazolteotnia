---
title: "The Prompts I Used to Get GPT-4 to Build a Tetris-Style Puzzle Game"
published: false
description: "I had GPT-4 build a Tetris-style puzzle game without writing a single line of code myself. Here are the prompts I sent to start the conversation, to handle errors and new features, and to change the design, plus the trick of asking it to \"write about 50 lines first.\""
tags: ai, chatgpt, javascript, gamedev
canonical_url: https://0rga.org/en/blog/gpt4-tetris-prompt
cover_image: https://0rga.org/images/og/en/gpt4-tetris-prompt.png
---

GPT is all the rage right now. Miss this wave, and the rest of your career as an engineer might look pretty bleak.

I kept seeing people on Twitter and elsewhere build amazing things with GPT, so I wanted to program with GPT myself too. I tried all sorts of things, including the Fukatsu prompt system and goal-seek prompts (two prompt templates that are popular in Japan), and this time I finally got output I was fairly happy with, so I'm sharing what I learned.

I tried a lot of approaches, but in the end, what worked best for me was simply "asking GPT very carefully and politely."

## What I made

![The play screen of the Tetris-style puzzle game GPT-4 built, with the score and level labels in Japanese](https://0rga.org/images/blog/gpt4-tetris-prompt-01.png)

[Here](https://tlazol.github.io/tetris-built-with-gpt/) is the game I had GPT build this time ([source code](https://github.com/tlazol/tetris-built-with-gpt)).

I didn't write a single line of code. It's the result of nothing more than copying and pasting the right things, over and over.

For fully generated code, I think it's plenty good.

## Pair programming with GPT

I think the start of the conversation matters most with GPT, so I tried all sorts of prompts. When I opened the conversation like the one below, my odds of getting a good result were high.

Below are excerpts from my conversation with GPT. I talked to GPT in Japanese, my first language, so the conversation and the code comments you see here are translations.

### Starting the conversation

#### Me

```
You are a professional front-end engineer.
I'm a professional front-end engineer too.
We're going to pair program.
I'll be the navigator and you'll be the driver.
Let's build the best program we can based on the spec below.
Say OK when you're ready.

Spec:
Build it with HTML, CSS and JavaScript
What we're building is Tetris
It's controlled with the arrow keys on the keyboard
The Tetris blocks sparkle and have a colorful animation
It shows a score, and points are added based on how many rows you clear at once
```

#### GPT

```
OK, I'm ready.
Let's get the project started.

First, let's create the HTML file
and build the basic structure for the game area and the score display.
```

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Tetris</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <div class="game-container">
      <div class="score">Score: <span id="score">0</span></div>
      <canvas id="game-board" width="320" height="640"></canvas>
    </div>
    <script src="tetris.js"></script>
  </body>
</html>
```

```
Next, let's create the CSS file (styles.css)
and set the styles for the Tetris game area and the score display.
```

```css
body {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  background-color: #f0f0f0;
  margin: 0;
  font-family: Arial, sans-serif;
}

.game-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  background-color: #ffffff;
  padding: 20px;
  border-radius: 5px;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
}

.score {
  font-size: 1.5rem;
  margin-bottom: 10px;
}

canvas {
  border: 1px solid #000;
}
```

```
That gives us the basic HTML and CSS structure.
Next, let's create the JavaScript file (tetris.js)
and implement the Tetris logic.

First, let's define the variables and functions we need
for the basic Tetris features, such as drawing the game board,
moving the blocks and calculating the score.
We'll also use the requestAnimationFrame function
to build the sparkly, colorful animation.

The full implementation would be long, so here is some pseudocode.
```

```javascript
// Define variables (canvas, context, block size, game board, current block, score, etc.)
// Also define variables for the sparkle animation

// Define the block shapes and colors

// Set up keyboard event listeners (move left/right, rotate, move down)

// Define the draw function
// Clear the canvas
// Dra...
```

#### Me

```
Thanks. I think the HTML and CSS are good as they are.
The JavaScript will be long too, but let's implement it together.
I'm the navigator and you're the driver.
Let's start by writing the first 50 lines or so.
```

#### GPT

```
Understood. I'll write the first 50 or so lines of JavaScript.
```

```javascript
// Define variables
const canvas = document.getElementById("game-board");
const ctx = canvas.getContext("2d");
const blockSize = 32;
const numRows = canvas.height / blockSize;
const numCols = canvas.width / blockSize;
let gameBoard = Array.from({ length: numRows }, () => Array(numCols).fill(0));
let currentBlock = null;
let score = 0;

// Define the block shapes and colors
const blocks = [
  // I
  {
    shape: [[1, 1, 1, 1]],
    color: "cyan",
  },
  // O
  {
    shape: [
      [1, 1],
      [1, 1],
    ],
    color: "yellow",
  },
  // T
  {
    shape: [
      [0, 1, 0],
      [1, 1, 1],
    ],
    color: "purple",
  },
  // S
  {
    shape: [
      [0, 1, 1],
      [1, 1, 0],
    ],
    color: "green",
  },
  // Z
  {
    shape: [
      [1, 1, 0],
      [0, 1, 1],
    ],
    color: "red",
  },
  // J
  {
    shape: [
      [1, 0, 0],
      [1, 1, 1],
    ],
    color: "blue",
  },
  // L
  {
    shape: [
      [0, 0, 1],
      [1, 1, 1],
    ],
    color: "orange",
  },
];

// Function that creates a block
function createBlock() {
  const block = blocks[Math.floor(Math.random() * blocks.length)];
  return {
    x: Math.floor(numCols / 2) - Math.ceil(block.shape[0].length / 2),
    y: 0,
    shape: block.shape,
    color: block.color,
  };
}

currentBlock = createBlock();
```

```
So far we have the variable definitions, the block shapes and colors,
and a function that creates blocks.
Next, let's implement the keyboard event listeners
and the draw function.
```

#### Me

```
Looks great.
OK, let's write the next 50 lines or so.
```

#### GPT

```
Got it. I'll write the next 50 or so lines.
```

```javascript
// Function that draws a block
function drawBlock(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * blockSize, y * blockSize, blockSize, blockSize);
  ctx.strokeStyle = "black";
  ctx.lineWidth = 2;
  ctx.strokeRect(x * blockSize, y * blockSize, blockSize, blockSize);
}

// Function that draws the whole game board
function drawGameBoard() {
  for (let y = 0; y < numRows; y++) {
    for (let x = 0; x < numCols; x++) {
      if (gameBoard[y][x]) {
        drawBlock(x, y, gameBoard[y][x]);
      }
    }
  }
}

// Function that draws the current block
function drawCurrentBlock() {
  for (let y = 0; y < currentBlock.shape.length; y++) {
    for (let x = 0; x < currentBlock.shape[y].length; x++) {
      if (currentBlock.shape[y][x]) {
        drawBlock(currentBlock.x + x, currentBlock.y + y, currentBlock.color);
      }
    }
  }
}

// Set up the keyboard event listener
document.addEventListener("keydown", (event) => {
  const key = event.key;
  if (key === "ArrowLeft") {
    // Move left
  } else if (key === "ArrowRight") {
    // Move right
  } else if (key === "ArrowUp") {
    // Rotate
  } else if (key === "ArrowDown") {
    // Move down
  }
});

// Draw function
function draw() {
  // Clear the canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw the whole game board
  drawGameBoard();

  // Draw the current block
  drawCurrentBlock();

  // On to the next frame
  requestAnimationFrame(draw);
}

// Start the game
draw();
```

```
That gives us drawing for the blocks and the game board,
the keyboard event listener and the draw function.
Next, let's move on to moving and rotating blocks,
handling completed rows, calculating the score and so on.
```

### When an error came up

#### Me

```
After adding the code above, I got this error:
tetris.js:269 Uncaught ReferenceError: Cannot access 'particlesArray' before initialization
Let's fix it.
```

#### GPT

```
Sorry, it looks like an error occurred. I'll fix the code.
```

```javascript
// Array of particles
const particlesArray = [];

// Particle class
class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.size = Math.random() * 5 + 1;
    this.speedX = Math.random() * 3 - 1.5;
    this.speedY = Math.random() * 3 - 1.5;
  }

  update() {
    this.x += this.speedX;
    this.y += this.speedY;
    this.size -= 0.1;
  }

  draw() {
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
}
```

```
I moved the particlesArray definition
above the Particle class definition.
That should fix the error.
Please run it again together with the other parts you changed.
```

### When adding to the spec

#### Me

```
Could we add an animation
that makes the blocks blink all the time?
```

#### GPT

```
Yes, we can add an animation
that makes the blocks blink all the time.
Let's update the drawBlock function to add a blinking effect.
```

```javascript
// Update the function that draws a block
function drawBlock(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x * blockSize, y * blockSize, blockSize, blockSize);
  ctx.strokeStyle = "black";
  ctx.strokeRect(x * blockSize, y * blockSize, blockSize, blockSize);

  // Add a gradient
  const gradient = ctx.createLinearGradient(
    x * blockSize,
    y * blockSize,
    (x + 1) * blockSize,
    (y + 1) * blockSize,
  );
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "#ffffff");
  ctx.fillStyle = gradient;
  ctx.fillRect(
    x * blockSize + 2,
    y * blockSize + 2,
    blockSize - 4,
    blockSize - 4,
  );

  // Add the blinking animation
  const blink = 0.5 + 0.5 * Math.sin(performance.now() / 300);
  ctx.fillStyle = `rgba(255, 255, 255, ${blink})`;
  ctx.fillRect(
    x * blockSize + 2,
    y * blockSize + 2,
    blockSize - 4,
    blockSize - 4,
  );
}
```

```
With this change, the blocks always have a blinking animation.
It uses performance.now() to get the current animation time
and the Math.sin function to adjust the opacity of the blinking overlay.
If you want to change how fast the blocks blink,
adjust the argument of performance.now().
```

### When something didn't work right

#### Me

```
I ran it, but it looks like
the game doesn't end even when the blocks stack all the way to the top.
```

#### GPT

```
Sorry, there seems to be a problem with detecting game over.
Let's fix the detectGameOver function like this.
```

```javascript
// Function that detects game over
function detectGameOver() {
  for (let x = 0; x < numCols; x++) {
    if (gameBoard[0][x] !== 0) {
      return true;
    }
  }
  return false;
}
```

```
With this fix, the game should end
once the blocks stack all the way to the top.
The detectGameOver function
checks the top row of the game board,
and if there's a block there,
it decides the game is over.
```

### When changing the design

#### Me

```
Please change the CSS to a dark theme overall.
```

#### GPT

```
To switch everything to a dark theme,
I'll make the following CSS and HTML changes.

Set the dark theme background and text colors in index.html.
```

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="styles.css" />
    <title>Tetris</title>
  </head>
  <body>
    <div class="container">
      <h1>Tetris</h1>
      <canvas id="gameCanvas" width="320" height="640"></canvas>
      <div class="score">
        <h2>Score</h2>
        <p id="score">0</p>
      </div>
    </div>
    <script src="tetris.js"></script>
  </body>
</html>
```

```
Update styles.css as follows
to apply the dark theme styles.
```

```css
body {
  background-color: #222;
  color: #f0f0f0;
  font-family: Arial, sans-serif;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  margin: 0;
}

.container {
  display: flex;
  flex-direction: column;
  align-items: center;
}

h1 {
  font-size: 48px;
  margin-bottom: 10px;
}

canvas {
  border: 1px solid #f0f0f0;
}

.score {
  margin-top: 20px;
}

h2 {
  font-size: 24px;
  margin-bottom: 5px;
}
```

```
With this change, the background becomes dark gray
and the text becomes light gray.
A light gray border also appears around the canvas.
That makes the whole thing a dark theme.
You can tweak the colors and styles further as needed.
```

![The Tetris-style game after switching to the dark theme](https://0rga.org/images/blog/gpt4-tetris-prompt-01.png)

## What I thought after having GPT build it

First, the thing that really worked for me this time was the instruction "start by writing about 50 lines."
Until now, GPT's replies were so long that the source code often got cut off partway, and even when I said "keep going," the parts often didn't connect.
With this way of asking, the code didn't get cut off, and it gave me source code where each part properly connected to the next.

Part of me feels I spent a few hours having GPT build something I could have written myself in an hour. Still, I'm amazed that anyone with some knowledge can now produce something like this. I think it could be a wonderful tool, especially for people who have always felt they missed out on trying programming.

Honestly, right now it feels a lot like I'm programming while babysitting GPT. But I'm sure it will evolve quickly, and a time will come when "there's no way the code GPT wrote has a bug."

It made me feel once again that I should learn how to make the most of GPT while I can.

---

**Related posts**

- [Getting GPT to write my English emails](https://0rga.org/en/blog/gpt-english-email-tips)
- [Designing with GPT-6.1 Sol, then letting GPT-6 Luna run the dev loop](https://0rga.org/en/blog/gpt-sol-luna-coding-workflow)
