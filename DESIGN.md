---
name: pastelrain
description: Dark pastel blue, pastel rain, and one huge pink mark.
colors:
  night: '#2c3a66'
  dusk: '#4b5f98'
  cloud: '#f4f6ff'
  pink: '#f6cfe0'
  lilac: '#d5cdf6'
  mint: '#c9efe2'
  butter: '#fbecc4'
  sky: '#c4dcfa'
typography:
  display:
    fontFamily: 'Shippori Mincho, ui-serif, Georgia, serif'
    fontSize: 'min(36cqw, 72cqh)'
    fontWeight: 600
    lineHeight: 1
    letterSpacing: '-0.025em'
  body:
    fontFamily: 'Zen Kaku Gothic New, ui-sans-serif, system-ui, sans-serif'
    fontSize: 'clamp(1.125rem, 1.8cqw, 1.75rem)'
    fontWeight: 500
    lineHeight: 1.4
  heading:
    fontFamily: 'Shippori Mincho, ui-serif, Georgia, serif'
    fontSize: 'clamp(1.625rem, 2cqw, 2.125rem)'
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: '-0.025em'
  prose:
    fontFamily: 'Zen Kaku Gothic New, ui-sans-serif, system-ui, sans-serif'
    fontSize: 'clamp(0.9375rem, 1.05cqw, 1.125rem)'
    fontWeight: 500
    lineHeight: 1.6
  note:
    fontFamily: 'Zen Kaku Gothic New, ui-sans-serif, system-ui, sans-serif'
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.375
  label:
    fontFamily: 'Zen Kaku Gothic New, ui-sans-serif, system-ui, sans-serif'
    fontSize: '13px'
    fontWeight: 700
rounded:
  bubble: '8px'
  glass: '6px'
  control: '9999px'
components:
  motion-switch:
    textColor: '{colors.cloud}'
    rounded: '{rounded.control}'
    size: '44px'
  tooltip:
    backgroundColor: '{colors.night}'
    textColor: '{colors.cloud}'
    typography: '{typography.label}'
    rounded: '{rounded.bubble}'
    padding: '6px 12px'
  notice:
    backgroundColor: '{colors.night}'
    textColor: '{colors.cloud}'
    typography: '{typography.note}'
    rounded: '{rounded.bubble}'
    padding: '12px 16px'
  action:
    textColor: '{colors.cloud}'
    height: '44px'
    padding: '0 6px'
---

# Design System: pastelrain

## Overview

**Creative North Star: "Someone in the Rain"**

The site takes its own name at its word. It is dark pastel blue, it is raining, and the rain is pastel. The sky is a slow vertical fade under a still paper grain, and everything on it is either soft light or falling water.

Colour stays milky: no pure white, no black, no neon. One huge pink mark carries the brand, and the text beside it is small, quiet and near-white. Whatever moves, moves like weather. Reduced motion keeps the character and camera still.

The not-found and error pages are the same rain with nobody in it: her umbrella, left open on the wet floor.

**Key Characteristics:**

- Dark pastel blue ground with paper grain, heavier at the top
- Pastel rain in five tints
- One oversized pink mark
- Small near-white text, set straight on the sky
- Thin drawn line icons
- Complete in HTML before any 3D loads

## Colors

Milky pastels over a dark pastel blue.

### Primary

- **Pink** (#f6cfe0): the mark “Re:” and the umbrella's handle.

### Secondary

- **Lilac** (#d5cdf6), **Mint** (#c9efe2), **Butter** (#fbecc4) and **Sky** (#c4dcfa): with Pink, the five tints of the rain. Pink and Mint are also the film on the wet plastic.

### Neutral

- **Night** (#2c3a66): the top of the sky, the page behind it, and the ground of tooltips and notes.
- **Dusk** (#4b5f98): the bottom of the sky.
- **Cloud** (#f4f6ff): text, icons and focus rings, and the light on wet plastic.

### Named Rules

**The Rain Carries The Colour Rule.** Lilac, mint, butter and sky belong to things that fall, shine or are worn. Text and controls use Cloud, and an action under the pointer turns a pastel; only the mark and the words behind the sections, 横顔, 腕前, 作品, 足跡 and “light fades to rain”, none of which has to be read, are in Pink.

**The Milky Rule.** No pure white and no pure black. The lightest value is Cloud and the darkest ground is Night.

## Typography

**Display Font:** Shippori Mincho (Georgia as fallback). **Body Font:** Zen Kaku Gothic New (system sans as fallback).

A sharp Mincho for the mark against a soft, round-shouldered gothic for everything read.

### Hierarchy

- **Display** (600, `min(36cqw, 72cqh)`, 1, -0.025em; 56cqw on tall screens): the mark only, with kerning off so the scene can redraw it exactly.
- **Body** (500, `clamp(1.125rem, 1.8cqw, 1.75rem)`, 1.4; 1.0625rem on tall screens): the line of introduction.
- **Heading** (600, `clamp(1.625rem, 2cqw, 2.125rem)`, 1.2, -0.025em): a section's heading, in the display font.
- **Prose** (500, `clamp(0.9375rem, 1.05cqw, 1.125rem)`, 1.6): a section's paragraphs.
- **Note** (400, 14px, 1.375): the one-off notice.
- **Label** (700, 13px): the tooltip.

### Named Rules

**The One Giant Rule.** A screen has at most one oversized element. In the opening it is “Re:”, and on the not-found and error pages their number; everything else stays at reading size.

## Layout

The opening is one `--screen` tall (the viewport with a phone's toolbar showing) and is its own size container. Its text is placed and sized in `cqw` and `cqh`. About is at least as tall and grows with its text, so it sizes in `cqw` only and switches on the `upright:` media query, at the same ratio as `tall:`. So does Skills, which also has `beside:`, from 50rem wide when it isn't upright, where there is room for a second pane. Projects is exactly one stage tall over the live scene. Its `compact:` variant, upright or lower than 37.5rem, has no room for the summaries.

- **Wide:** the mark at 5.5cqw from the left and 12cqh from the top; the line at 8cqh from the bottom, on the mark's optical left edge (7.2cqw); the girl right of the middle.
- **Tall** (container aspect ratio up to 9/10, the `tall:` variant): the line first, then the mark (7cqw, 8cqh), then the girl below it.
- **About:** wide, her shoulders and head fill the left with her centre at 27% and the slip of glass starts at 54%, 26% of the width (20rem to 30rem), centred, or from 56px down on screens under 30rem high, below the top bar. Upright, she fills the screen down to her skirt and the slip lies at the foot, 16px from the edges.
- **Skills:** wide, she is there from her cap to her tail, centred on 27% again with the tail ending before the slip at 54%. The slip is 22% of the width (up to 20rem) and an open category's pane up to 16rem beside it. Upright, she stands above the slip, which lies at the foot and grows upward as a category opens. The title stands on the slip and is as wide as it.
- **Projects:** she stands in the middle, all of her in view, and the cards circle her, tilted so that the nearest is the lowest. The front card is at least 360px wide (240px on `compact:` screens) and its foot stays on the screen. The title is at the top left, 5.5cqw in and 9% down, or 16px from both edges on `compact:` screens. Lying still, the cards are in two columns with her between them, or on `compact:` screens in a row at the foot that scrolls sideways.
- **Experience:** wide, she walks a little right of the middle, whole under her umbrella, with floor below her, and the jobs hang on either side of her from 30% and 37% down: the newest on the left (up to 24rem), the older on the right (up to 19.5rem). They grow downward as they open. Upright, she fills the upper two thirds and the jobs lie at the foot, up to 30rem wide, and grow upward. The title is where Projects' is. Both fade in as they scroll onto the screen, so that neither shows behind Safari's clear toolbar before its section does. Behind that toolbar every section goes on in the colour its scene ends in.
- **Contact:** she stands in the middle, wide from her waist up, upright down to her skirt, the canopy across the top, tilted there so that its rim clears the top bar. “light fades” is left of her head and “to rain” right of it, a little lower; upright each half is in two lines beside her head. At the foot are “Say hi” at the left and the links at the right (5.5cqw in, or 16px under 40rem wide), in two columns of two, and the small print in the middle, which goes below them on low screens under 40rem wide. On phones held upright all three are rows from the left edge: “Say hi”, the links and the small print, the last two in the same two columns, half the screen each.
- **Not found and error:** one screen that doesn't scroll. Wide, “404” or “500” is at the top left (`min(33cqw, 83cqh - 8.5rem)`, 5.5cqw in and 10cqh down), the umbrella lies right of the middle, 11cqh from the foot, and the text is at the bottom left. Upright they are in a column, 7cqw in: the number, the umbrella in what room is left, the text.
- **Top bar:** “Résumé” and the motion switch, 8px from the top right corner, 16px from 768px up (8px from the top on screens under 30rem high). Under 22.5rem wide “Résumé” loses its icon, and under 20rem (a folded phone), where it would lie on her white cap, it is the icon alone. Titles beside it take the room it leaves (upright up to 2.75rem, 41.5px on a 390px phone), so that no section's title runs under it.

## Elevation & Depth

The page reads as things floating a little way off a sheet of paper. Three devices give the depth, all soft and none with a hard edge:

- **Cast shadow:** the girl, the umbrella and the mark drop a wide, blurred, blue-black shadow down and to the right, as if lit from the upper left. The clear plastic casts a third as much.
- **Drifting focus:** patches of the mark go out of focus and come back, slowly and at random, never all of it at once. Patches of mist do the same to what is seen through the plastic.
- **Near and far:** the raindrops nearest the camera are large, faint and out of focus.

Faint, slow shadows also drift over the sky. Controls and text stay flat and sharp.

The sky carries a still, monochrome grain of one CSS pixel, skewed to dark specks. It deviates by 8.6 of 255 levels at the top and thins to 2.6 by 60% of the way down.

### Named Rules

**The Weather Rule.** Depth comes from soft cast shadow and from focus, as it would through rain. Controls and text have neither.

## Shapes

Things are round or falling: a circular control, gently rounded bubbles (8px), streaks with soft ends. Glass is cut almost square (6px). Icons are one 1.8 stroke with round caps and joins, in a 24-unit box. There are no borders and no dividers but the dashed lines on the slips of glass; the glass's lit edges are light, not an outline.

## Components

### Résumé link

“Résumé” in Cloud (700, 15px) before a download icon, 44px tall, left of the motion switch. Hover turns it Mint and drops the icon a little; keyboard focus draws the switch's rings. Nothing is laid behind the two.

### Motion switch

A thin drawn umbrella: open in full motion, furled in reduced motion. No ground, a 44px round hit area, in Cloud. Keyboard focus draws a 2px Cloud ring with a 2px Night outline outside it. Hover or focus shows its tooltip.

### Tooltip and notice

Night bubbles with Cloud text, 8px below the switch and aligned to its right edge. The tooltip fades in (150ms). The notice drops in from 6px above (300ms), stays for 8 seconds and shows once.

### Rain splash

A window on a rainy day (`src/components/rain-scene/glass.tsx`), with the pink “Re:” and three falling strokes beside “Loading the rain…”. The view behind it, a tiny copy of the scene's first frame, starts under a 40px blur and a Night tint and clears to 10px as the scene loads, while a thin Pink line under the loading text, as wide as it, fills by the same measure; specks and a few fat drops rest on the glass and some run down it. A soft Night patch behind the loading line and the link keeps them above 4.5:1 once her pale sleeves show. When the scene is ready, the last of the blur, the tint and the drops go (740ms) while the pink mark travels and grows into the hero title. After twelve seconds, on failure, or on “Continue to site”, it reveals the rendered still instead. Reduced motion has no running drops, and replaces the clearing and title travel with a short fade (180ms).

### About's slip

A small slip of glass (`.pr-slip`): the heading, a paragraph and a row of two actions. It is fogged (an 18px blur under a 70% Night tint) except for a 7px polished rim, through which the scene shows almost sharp, a little brighter and richer. A dashed line in half-strength Cloud follows the fog's edge, and another sits above the actions. It is lit from the upper left, with a sheen across it, and drops a soft shadow down and to the right. Upright the tint is 82%, over her white apron. Its text measures at least 4.8:1, hover colours included.

Glass needs something behind it. Upright that is her apron. Wide, it is a word: 横顔 (yokogao, “side face”, how a person's profile is titled in Japanese), set vertically in the display font in Pink, half dimmed, crossed by the glass's right edge: bare on one side of it and fogged on the other, which is what makes the glass read as glass. Upright it stands small beside her head, half tucked behind it. It is decoration, hidden from screen readers. Soft lights gather around it (`src/components/rain-scene/lights.ts`), like street lamps through wet air: a few wide washes and a dozen small discs in the rain's five tints, drifting slowly. They are added to the sky, and they fall on the word too, so the two read as one; painted over the sky, the pastels turned grey. Upright they are half as strong.

### Skills' menu

The same glass, its tint 76% when not upright, since the soft lights drift right behind its text (5.1:1 at the worst), holding five categories in the display font (600, `clamp(1.0625rem, 1.5cqw, 1.375rem)`), 44px rows with dashed lines between them and a small chevron at the right. Its title, “Skills”, is outside it: in Butter (700, -0.04em), as wide as the slip and standing on its top edge, the foot of the letters behind the glass. All are closed at first, and one is open at a time. The open one's name turns a pastel: Sky, Mint, Pink, Butter and Lilac, from the top.

- **With room beside it:** pointing at a category opens its skills on a second pane, 8px to the right and level with its row, but never past the slip's ends. The pane fades and slides in from the slip (200ms), glides from one category to the next (250ms), and goes at once when the pointer leaves. A click or Enter opens it too, and Escape closes it.
- **Without:** a tap unfolds the skills under the name (300ms), and another folds them.

A skill is its one-colour logo and its name in Cloud (500, 15px). They are labels, not links. Without JavaScript every category is open. Behind the glass stands 腕前 (udemae, “skill”, written with the character for “arm”), where 横顔 stood; upright it is at the top left, across from her head.

### Projects' cards

The same glass, its tint 87%, since she and the other cards pass behind it (5.1:1 at the worst). From the top: the number and the year (700), the 16:9 picture, the title in the display font (600), the summary, a dashed line, then the kind and “Read more” with an arrow. All of it is sized from the card's width. The card is a link to the project's site, or to its GitHub repo if it isn't live: hover turns its title a pastel (Sky, Pink, Mint, Butter and Lilac, in order), and keyboard focus draws a 2px Cloud line along the fog's edge. “Read more” is its own link, to the GitHub repo: under the pointer it turns the same pastel instead of the title, and its arrow is nudged. “Projects” is in Butter (700, `clamp(2.75rem, 5.4cqw, 6rem)`, -0.04em), straight on the sky.

The ring goes round once in 48s, wide enough behind her to clear her tail. It eases to a stop when the mouse moves over it and goes on when the mouse leaves. A drag turns the front card along with the pointer, and it glides on when let go. The cards are fixed to the ring and face outward, like a carousel's: they turn away at the sides, and from behind the picture shows mirrored and faint through the glass. They dim slightly at the back. Text fades out as its card turns away, and before it would show through her or a nearer card. On either side of her stands one character of 作品 (sakuhin, “works”).

Over a card the mouse becomes a raindrop (the user asked for a label in place of the cursor): a pill in the card's pastel with Night text (700, 15px, lower case), its square corner where the pointer is. It says where the link goes: “visit site” or “view on GitHub”. It springs out of its point (250ms), leans as it moves, and hangs to the left near the right edge of the screen. In reduced motion it only fades. While the ring is dragged the cursor is a closed hand.

### Experience's jobs

The same glass, its tint 82% (5.8:1 at the worst): a slip for each job with the company in the display font (600, 28px; 24px upright) and Skills' chevron, his role and the dates (700, 14px), and a line on what he worked on, left out upright. Pointing at a slip unfolds what he did there under a dashed line (300ms) and turns the company's name a pastel, Pink for the newest and Mint for the older; it folds when the pointer leaves, unless a click kept it. A tap anywhere on a closed slip opens it, a tap on its name closes it, and Enter and Escape do the same from the keyboard. In the list the products' names are in the slip's pastel (700, 15px). Without JavaScript both are open. Between her and the older job stands 足跡 (ashiato, “footprints”), set vertically.

### Contact's footer

No glass: the text lies straight on the scene, which sinks into Night towards the foot and behind the links at the right (86%; the links and the small print measure at least 5.3:1 over the moving scene, hover colours included). “Say hi” is the email link, in Butter (700, -0.04em) at the size of the other sections' titles (`clamp(2.75rem, 5.4cqw, 6rem)`; `min(3.25rem, 13cqw)` on phones), with a thin half-strength line under it so that it reads as a link on a phone, and the arrow of Projects' “Read more” after it; hover turns both Pink and nudges the arrow. The address isn't written out. The other contacts are their names, each with the same arrow (700, 16px, in Cloud, in rows 36px high; under the pointer Sky, Butter, Lilac and Pink in order), set flush right. All three share a last baseline where they stand side by side. The small print (500, 13px, centred) names the site and the character's owner.

Behind her stands his line “light fades to rain”, in the display font in Pink, half dimmed like the Japanese words before it. The soft lights are out here.

### Not found and error

The opening's layout without the girl. The number is the mark, in Pink, drifting in and out of focus; her clear umbrella lies open on its side on the wet floor, on two ribs and its hook, and rolls a few degrees in the wind as the rain falls around it, the soft lights behind. The text is straight on the scene: the heading (“Nothing here but rain.” or “The rain got in.”), a line, and the actions, which are About's: “Back to the start” after an arrow, in Pink under the pointer, and on the error page “Try again” before it, in Mint. Behind the text the scene sinks into Night (72%; at least 4.7:1 over the moving scene). Until the scene is ready, in reduced motion and if it fails, a cut-out picture of the umbrella lies in the same place.

### Button and link

About's actions are plain bold text in Cloud, in one row under the slip's dashed line, 44px tall: “Say hello” after an envelope at the left, “Download résumé” before its icon at the right. Under 320px wide they stack. They are links, not buttons: hover turns the text and icon a pastel, Pink for the first and Mint for the second, with nothing behind them, and the icon tips or drops a little; keyboard focus draws a 2px Cloud line around them.

### The rain scene (signature)

A girl under a clear umbrella (`src/components/rain-scene/scene.ts`). She turns to look at the visitor (1.9s) and back to the rain (2.4s), both on `cubic-bezier(0.6, 0, 0.2, 1)`. The canvas takes over the moving title at its landing point; its shadows and drifting focus return over 350ms. The still stays after a failed or skipped load until full motion is enabled. Reduced motion uses that same image and only moves a sparse 2D drizzle.

One scroll, swipe or key press plays the way to About and back (1.9s, `cubic-bezier(0.5, 0, 0.2, 1)`), on the same model without a cut: the rain thins out, the umbrella lifts out of her hand and out of the frame, and she turns around while the camera closes in and moves her aside for the text. The mark melts out of focus, and 横顔 comes into focus as she shows her face. Her hand is already on its way to her hair, so she arrives shy, with no pause (then a 12s loop).

The next scroll plays on to Skills the same way: the camera backs off while she turns her left side to us and leans back, her tail sweeping around in front and her hand coming to hang over it, still looking at the visitor (then a 4s loop). 横顔 melts away and 腕前 comes up.

Another plays on to Projects: she turns to face us and straightens up, a hand at her chin, while the camera moves her to the middle and the cards come round from behind her on both sides (then a 4s loop). 腕前 melts away and 作品 comes up.

The next scroll plays on to Experience: the cards go back round behind her, the camera backs off and rises, and the rain sets in again. The umbrella comes down into her hand from above the frame as she turns her back to us and walks away, the umbrella straight up and the camera behind her as in a third-person game (the user's requests), on a loop of one stride. The floor is wet: drops leave rings on it, though none under the umbrella, and her prints stay behind her and dry. 作品 melts away and 足跡 comes up.

The last one plays on to Contact: the soft lights go out and the floor dries as she stops, turns to face us and puts a hand on her hip, still under the umbrella in the rain, while the camera closes in on her. Now and then she looks away (then a 12.5s loop). 足跡 melts away and “light fades to rain” comes up. In reduced motion the page scrolls normally, and one still dissolves into the sky and the other out of it.

## Do's and Don'ts

### Do:

- **Do** take colours from `src/components/rain-scene/pastel.ts`; it is the only source.
- **Do** keep text in Cloud on the Night to Dusk ground (10.2:1 at the top, 5.7:1 at the bottom).
- **Do** make every section readable in plain HTML before its scene loads, and if it never does.
- **Do** keep the character and camera still in reduced motion, through `useCalm`.
- **Do** size a section from its own container (`cqw`, `cqh`) and `--screen`, never from viewport units.

### Don't:

- **Don't** put grain on text, the mark or the girl; it belongs to the sky.
- **Don't** add glow (the soft lights behind the sections after the opening are the exception), neon or hard-edged shadows, and don't blur anything that has to be read; only the mark is big enough to lose focus.
- **Don't** add a site nav; the user decided against one.
- **Don't** draw Rezaa as a figure in the art.
