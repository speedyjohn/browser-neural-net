# Browser Neural Net

A small neural network learns to read handwritten digits while you watch. It starts as noise, and after half a minute it gets about nine of ten digits right. Every neuron is on the screen, with a picture of what it wants to see.

![The network learns, somebody draws a 3, and two answers explain themselves](docs/demo.gif)

- **Draw a digit** - the network answers while you draw, even in the middle of its training
- **0 to 9 under the paper** - tell it what you drew. It takes a short lesson and keeps your digit in its book
- **Click a neuron** - see what it looks for, which answers it speaks for and which digits excite it most. You can also switch it off
- **Click an answer** - the squares on the paper show what speaks for it (black) and against it (magenta)
- **Still wrong** - digits it can't read yet. Pick one and ask the answers why
- **4, 8, 16, 32** - the number of hidden neurons. The old curves stay, so you can compare
- **One by one** - slow enough to follow every single digit

| Key | |
|---|---|
| `Space` | pause |
| `0` - `9` | put such a digit on the paper |
| `Esc` | close the neuron, or clear the paper |

## Running it

You need Node 22+.

```bash
npm install
npm run dev
```

Tests: `npm test`. There is no server, `npm run build` makes a static site.

## How it works

The paper has 14 x 14 squares, so there are 196 numbers going in. Each hidden neuron multiplies them with its own 196 weights and adds them up. If the sum is above zero it passes it on, otherwise it stays silent. The ten answers do the same with the hidden neurons. No library is involved, [network.ts](src/network.ts) is the whole network, learning included.

To learn, it looks at ten digits, compares its answers with the right ones and moves every weight a little in the direction that would have helped. The score comes from 1,000 other digits that it never learns from.

Some details:

- the weights of a neuron are pulled a little towards their neighbours. Without that it reads just as well, but the pictures look like noise. With it you can see strokes
- an answer can be explained exactly. Once you leave out the silent neurons, only sums are left, so every square has a clear share in the result
- the digits it learned from are scaled and centred by their weight. Your drawing goes through the same steps, that is why it jumps a little when you finish
- a lesson about one digit damages the others. So your digit comes with nine ordinary ones, and some revision follows

It is TypeScript and not Python, because the network learns in the browser, between two frames. Only the script that packs the digits, [pack_digits.py](tools/pack_digits.py), is Python.

## Limits

- it knows digits and nothing else. Draw a house and it will still name a number, sometimes with great confidence
- between 82% and 93% is all you get, depending on the number of neurons. Bigger networks do much better, but you couldn't look at them
- some of the 1,000 test digits may come from people whose other digits it has seen
- everything is lost when you close the page
- if the system asks for reduced motion, the digits on the paper don't change by themselves

## Sources

The digits are 6,000 of the [MNIST database](https://en.wikipedia.org/wiki/MNIST_database) by Yann LeCun, Corinna Cortes and Christopher Burges, made smaller. MNIST is available under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), and so is `public/digits.bin`. They were taken from the npm package [mnist](https://github.com/cazala/mnist) (MIT). The fonts are Hanken Grotesk, Newsreader and IBM Plex Mono (OFL).
