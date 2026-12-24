# The fall of the Roman Republic: design

Status: approved on 23 December 2026, with one change: the scene shows the stabbing itself, with the dagger and a little blood.

## What this is

A fifth event for the timeline, covering 49 to 27 BCE. Its scene shows one morning: the killing of Julius Caesar in Rome on 15 March 44 BCE, the Ides of March.

**The question a visitor should be able to answer afterwards:** why did killing Caesar fail to save the Republic?

**Decided with the project owner:** Rome and Caesar as the subject, the Ides of March as the scene, and an assassination the visitor sees happen.

### Goals

- Show what a text cannot: where everyone stood, who was kept outside, and how the room emptied.
- Correct the common picture. Caesar was not killed in the Forum, and "Et tu, Brute?" is Shakespeare.
- Say where the ancient accounts disagree.

### Not included

- Other places, such as the Rubicon, the funeral in the Forum or Philippi. The text covers them.
- Branching stories, sound and spoken dialogue.
- Changes to the French Revolution scene.

### It would fail if

- the stabbing was hidden, or turned into gore
- it looked like the Bastille scene in togas
- it presented a guessed interior as fact

## Timeline entry

```json
{
  "slug": "49-bce-fall-of-roman-republic",
  "title": "The fall of the Roman Republic",
  "summary": "Caesar takes power in a civil war. Senators kill him to save the Republic, but new wars end with one man, Augustus, ruling Rome.",
  "start": "-49",
  "end": "-27",
  "importance": 1,
  "category": "politics",
  "place": "Rome, Italy",
  "sceneType": "living-scene"
}
```

The dates are whole years on purpose. Rome's calendar had drifted from the seasons before Caesar's reform took effect in 45 BCE, so an exact day in 49 BCE would look more precise than it is.

## Approaches

| | What you see | Trade-off |
| --- | --- | --- |
| **1. Cutaway hall (proposed)** | The hall from the side, like a stage. Roof and near wall are gone. Antony is visible outside the door while the plot unfolds inside. | One picture holds the whole story. The interior has to be reconstructed. |
| 2. Outside the hall | The portico and the doors. People go in, then rush out. | The gentlest version and the least work, but the key moment is hidden and little is explained. |
| 3. The whole theatre complex | Theatre, gardens and hall from above | The best sense of Rome, but the people become too small to follow and it is the most to build. |

## The scene

The [shared sculpted miniature style](../../../ART_STYLE.md) applies to the hall and the carved figures.

```text
        far wall, with stepped benches
  +-------------------------------------+
  |  = = = = = = = = = = = = = = = = =  |     o   o   o   o
  |                                     |
  | [Pompey]  (chair)    open floor    door   Antony + Trebonius
  |                                     |
  |  - - - - - one low bench - - - - -  |     o   o   o   o
  +. . . . . . . . . . . . . . . . . . .+     portico, garden and
        near wall, cut away                   theatre in the haze
                    ^
                 camera
```

- Caesar walks from right to left, towards the chair and the statue. The senators later flee from left to right, out past Antony. The two directions tell the story even without text.
- Sunlight falls through the open roof onto the chair and statue. Soft shadows separate the figures on the benches.
- The strongest colour belongs to Caesar's purple toga. The senators wear warm whites with a purple stripe.

### Steps

| | Time | Title | What moves | Text (draft) |
| --- | --- | --- | --- | --- |
| 1 | Morning | The Senate waits | Senators take their seats. The chair stays empty. | The Senate meets in a hall in Pompey's theatre complex. Caesar, now dictator for life, is late. More than sixty men are in a plot to kill him. |
| 2 | About 11 am | Caesar arrives | Caesar enters. Antony is stopped at the door. | Bad omens nearly kept him at home, until Decimus Brutus, one of the plotters, talked him round. He carries an unread note that reveals the plot. |
| 3 | | The petition | The conspirators form a loose ring around the chair. | Tillius Cimber asks Caesar to pardon his exiled brother. Others crowd in to support him. Then Cimber pulls at Caesar's toga: the signal. |
| 4 | | The attack | Casca strikes first. The dagger stays in Caesar's body. More close in, Caesar covers his head and sinks by the statue. Other senators rise and back away. | The conspirators draw daggers. Caesar is stabbed 23 times and falls by the statue of Pompey, the rival he had defeated. |
| 5 | | The hall empties | Senators stream out, then the conspirators. Caesar lies alone by the statue. | Brutus tries to speak, but the senators flee. The killers wanted the Republic back. Instead came civil wars, and in 27 BCE Caesar's heir became Augustus, Rome's first emperor. |

Proposed lengths: 10, 12, 12, 9 and 15 seconds.

### Showing the violence

- The ring stays open towards the camera, so the first blow is clearly visible. The dagger stays in Caesar's body.
- A little blood: a stain that spreads on the toga, and a small pool at the foot of the statue. No spray, no open wounds and no close-up of the face.
- Caesar pulls the toga over his head before he falls, as Suetonius and Plutarch both describe. He then lies covered at the foot of the statue.
- The text states the death plainly.

### Things to select

| Id | Title | What the text covers |
| --- | --- | --- |
| `caesar` | Julius Caesar | His power by 44 BCE, and why it alarmed senators |
| `conspirators` | The conspirators | More than sixty, led by Marcus Brutus, Decimus Brutus and Cassius. Many had been pardoned by Caesar. |
| `senators` | The other senators | They did not know, and ran |
| `statue` | Statue of Pompey | Caesar's former ally, then his enemy in the civil war |
| `antony` | Mark Antony | Kept talking outside. Plutarch names two different men in two books: Trebonius and Decimus Brutus. |
| `hall` | Pompey's hall | Why the Senate met here, and that it was later walled up |

### Article sections

1. **Why they killed him:** civil war, dictatorship for life, fear of a king
2. **Why it failed:** no plan for the day after, Antony, Octavian, Philippi, Actium, Augustus
3. **What we don't know:** his last words, who stopped Antony, how the hall looked
4. **About this scene:** reduced numbers, reconstructed interior, a handful of attackers standing in for more than sixty

## How it is built

New files in `src/events/49-bce-fall-of-roman-republic/`:

| File | Job |
| --- | --- |
| `Scene.tsx` | Frame, clock, steps and selectable parts |
| `hall.ts` | Geometry for hall, benches, statue, chair and portico, made with `Kit` |
| `story.ts` | Where each person is at any point in the story |
| `Senators.tsx` | Draws the figures with instancing |
| `details.json`, `poster.webp` | Text and opening frame |

- **Movement is a pure function of the story position.** `story.ts` takes a person and a position such as `2.4` and returns place, direction and whether they sit. Dragging backwards, pausing and jumping then all show the right picture. The Bastille crowd walks live instead, which only snaps to the right place while paused.
- **The Paris figures are not reused.** Their coats, hats and routes through two gates are fixed in the code. Togas also hide the legs, so these figures need fewer parts. The Paris code stays untouched.
- **About 160 figures:** 24 conspirators, 130 other senators, a few attendants, and Caesar, Antony and Trebonius drawn as individuals.
- **No new packages or downloaded models.**
- Reduced motion, the poster and the text fallback work as in the other scenes.

Also update the event lists in `README.md`, `IMPLEMENTATION.md` and `ART_STYLE.md`. The style guide says to keep injuries off screen, so it needs a line about this exception.

## Sources

| Claim | Support |
| --- | --- |
| More than sixty conspirators, 23 wounds, left home at about the end of the fifth hour, the unread note | [Suetonius, Julius 80-89](https://lexundria.com/suet_jul/80-89/r) |
| Omens, Decimus Brutus, the petition, the statue, the senators' flight, Decimus Brutus detaining Antony | [Plutarch, Caesar 60-69](https://lexundria.com/plut_caes/60-69/prr) |
| Trebonius detaining Antony | [Plutarch, Brutus](http://classics.mit.edu/Plutarch/m_brutus.html) |
| Where the hall was, and why the Senate used it | [Curia of Pompey, Wikipedia](https://en.wikipedia.org/wiki/Curia_of_Pompey) |

Points to handle with care:

- **Last words.** Suetonius says Caesar was silent, and adds that some report "You too, my child?" in Greek. Plutarch has him shout at Casca. The scene quotes none of these as fact.
- **The interior.** Sources describe the hall differently, and I found no measurements of it. The plan, seating, door and position of the statue are our reconstruction, and the page says so.
- **11 am** is our reading of "the end of the fifth hour", which is when Caesar left home. That is why it says "about".
- **Still to source while writing:** Caesar's purple toga and special chair, the pardons, and the events from 44 to 27 BCE. Anything that cannot be sourced is dropped.

## Done when

- `npm run typecheck` and `npm run build` pass, and the new page is generated
- all five steps play, and dragging in both directions shows the right scene
- all six parts can be selected, by pointer and from the text
- the first blow and the dagger are clearly visible from the opening camera angle
- it runs at 60 frames per second on a normal laptop, and works at phone size and with reduced motion
- the timeline shows the event between the pyramid and the steam engine, and previous and next links work
- the French Revolution scene is unchanged
