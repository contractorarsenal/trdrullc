# Trader U mobile report, 2026-12-12

**Everything here was simulated** in desktop Chrome with phone sizes, touch, a throttled processor and a throttled network, against a local server. **Nothing was tested on a physical phone or inside the real Instagram app.** Safari's engine was not tested.

## Before and after (390 x 664, about an iPhone inside Instagram)

| | Before | After |
| --- | --- | --- |
| Card area height | 179 px | 270 px |
| $299 button on first screen | yes | yes |
| Says what Trader U is above the headline | no | yes |
| Page length | 14.4 screens | about 12 screens |
| Pricing section | 2,786 px | about 2,090 px |
| Calls section | 1,495 px | about 915 px |
| Tap targets under 44 px | 9 | 0 |

## Speed (local server, simulated)

| Connection and phone | Page and button visible | 3D cards moving | Downloaded |
| --- | --- | --- | --- |
| Slow 4G, mid-range (CPU 4x slower) | 0.5 s | 2.2 s | 342 KB |
| 3G, mid-range | 0.7 s | 4.3 s | 342 KB |
| Slow 4G, weak phone (CPU 6x slower) | 0.6 s | 2.2 s | 342 KB |

- Lighthouse mobile: 100 performance, 100 accessibility, largest paint 0.8 s, layout shift 0.001, blocking time 70 ms.
- Animation: 60 frames per second idle and scrolling (CPU 4x slower). Nothing is drawn while the cards are off screen.

## Checked

17 sizes from 320 x 568 to 440 x 956: button on the first screen, no sideways scrolling, targets 44 px or larger. Also: bottom bar hide rules, form above the keyboard, notch and home indicator spacing, autoplay refused, swiping on the cards, pulling the popup down, no script errors.

The keyboard, safe areas and autoplay refusal were imitated; confirm them on a real iPhone.

## Test on a real iPhone, in Instagram

1. Open the bio link: is the button visible without scrolling?
2. Swipe up starting on the cards: does the page scroll smoothly?
3. Scroll: does the bottom bar appear and stay clear of Instagram's own bar?
4. Open Contact Support and type: does the field stay above the keyboard?
5. Play a video with sound and full screen, then close it.
6. Tap Join: does Whop open, and can you pay (including Apple Pay)?
