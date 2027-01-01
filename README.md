# Timeline of the World

A website that shows the history of the entire world on one zoomable timeline. Every important event opens into its own interactive 3D scene, built to explain that event.

> **Status:** first prototype. The timeline and twelve events are built.

## Run it

You need Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Add `?demo=true` to the address of the timeline to see it filled with a few hundred generated events. This works in development only.

## The idea

You start with all of history on one screen. Zoom in, and eras split into centuries, centuries into years, years into days. More events appear the closer you get. Zoom out, and they fold back into the big picture.

Click an event and you enter a 3D scene you can move around in and interact with. The scene takes whatever form explains the event best:

- **The birth of writing:** press a mark into clay for each measure of barley, trace the grain sign and try to read another storekeeper’s tablet.
- **The Great Pyramid of Giza** opens into a cutaway. Follow a light from the north entrance through the passages to three chambers.
- **The size of the Earth:** two rods, one noon. Bend the ground and watch a shadow appear in Alexandria, then turn its angle into the size of the planet.
- **The Terracotta Army:** brush the earth off a buried soldier and watch his paint flake away. Give him back his colours, build him up from coils of clay and choose his face. Then find him among 6,000 others.
- **The fall of the Roman Republic** follows Caesar into the Senate on the Ides of March.
- **The Polynesian voyages:** take the helm of a double-hulled canoe. Steer by a star, hold your course by the swell when clouds roll in and follow seabirds towards Aotearoa.
- **The printing press:** step into Gutenberg's workshop and set your own words in metal type. Ink them, pull the bar and watch mirror writing turn into a readable page.
- **The French Revolution:** the storming of the Bastille plays out in front of you.
- **The steam engine:** the machine comes apart into an exploded view. Hover over a part to see what it does, or run the engine and watch steam being made and turned into motion.
- **The Moon landing** follows Apollo 11 from the launch pad in Florida to the Moon and back. Guide Eagle down the last two metres, follow the first bootprints and take the lander apart. Trace Columbia’s return to Earth and watch the capsule splash down in the Pacific.
- **The internet:** two teleprinters in California replay the first message, letter by letter, until the crash. Then the view pulls back to the whole Earth, and the network grows from one line to today's cables and satellites.
- **The fall of the Berlin Wall:** follow the news from a televised press conference to a crowded checkpoint, then compare the same street with and without the Wall.

## The timeline

- **Seamless zoom.** Zooming is continuous, with no page loads and no fixed steps such as a "century view" or "year view".
- **Detail follows zoom.** Each event has an importance level that decides when it appears. Zoomed out, you see only the turning points. Zoomed in, you also see the smaller events around them.
- **Always oriented.** The time axis relabels itself as you zoom, so you can tell where you are and how much time is on screen.
- **Moments and periods.** Some events happen on a single day, others last for centuries. The timeline shows both.

## The event scenes

Each event has a dedicated scene that combines three things:

1. **A 3D visualization** that is animated and can be explored.
2. **Interaction** that reveals something, such as hovering over a part, starting a process or stepping through a sequence.
3. **Text** that says what happened, when, where and why it matters.

Every scene is told in **steps**. They sit below the scene on a small timeline of their own, with a play button. You can let the story run, jump to a step or drag along the track.

From every event you can move on to the **previous and next event** in history.

We expect most scenes to fall into one of three types:

| Type | Best for | What you see | Example |
| --- | --- | --- | --- |
| **Living scene** | Battles, revolutions, discoveries | A place and moment brought to life, with points of interest to click | Storming of the Bastille, 1789 |
| **Exploded view** | Machines and inventions | An object that comes apart, with details on each part and a running mode | Steam engine, 18th century |
| **Live diagram** | Systems and ideas | A process in motion that you can follow step by step | The internet, from 1969 |

A scene can mix types. The steam engine, for example, is both an exploded view and a live diagram of how it runs.

### Interface

The interface is a model-maker's bench. Miniatures hang on a grey wall, and a white folding rule measures them.

- **The rule is time.** On the timeline it carries the dates and ends today. On an event page it carries the steps of the story, with the previous and next events at its ends.
- **Pictures flow into their dates.** Each event shows a slice of its opening frame. The ground of the picture runs down to the moment, or the years, it belongs to. Pictures get wider as you zoom in, and open when you point at them.
- **Events come before the scale.** Every event has a peg on the upper edge of the rule, in the colour of its picture and as long as the event lasted, with its year below. The scale runs along the lower edge in grey.
- **The scenes bring the colour.** The interface is white, grey and black. Red is only "you are here".
- **One typeface, Archivo.** Its width follows the space: narrow letters for a slice, wide ones for an open picture.

### Art direction

Every scene is a sculpted miniature. People have carved profiles, expressive poses and simple painted features. Each event opens with a small image of its first frame while the interactive scene starts.

See the [art style guide](ART_STYLE.md) for the approved artwork, examples from the scenes and instructions for making the next one.

## A typical visit

1. You see the whole timeline and zoom in on the 18th century.
2. The steam engine and the French Revolution come into view, with smaller events around them.
3. You click the steam engine. The timeline gives way to its 3D scene.
4. You pull the engine apart, hover over the cylinder and read what it does.
5. You start the engine. The steam condenses, leaves a vacuum, and air pressure drives the piston down.
6. You move on to the next event, or return to the same spot on the timeline.

## Principles

- **The visualization explains.** A scene should teach something that text alone could not. If it is only decoration, it needs a rethink.
- **Each event has its own composition.** Choose the viewpoint and interactions that best explain the subject.
- **Accurate, and honest about uncertainty.** Facts have sources. Where dates are approximate or historians disagree, we say so.
- **The whole world.** The selection of events covers all regions and cultures, not only European and American history.
- **Smooth throughout.** Zooming must feel fluid, so 3D scenes load only when they are needed.

## Open questions

- **Where does history begin?** The prototype starts with the first written records, around 3200 BCE. Should we later go back to the first humans, or the formation of the Earth?
- **How do we choose events?** Who decides what is included and how important it is?
- **What happens to events without a scene?** Do they show text only, or stay hidden until their scene is ready?
- **How do we show violent events?** Battles and revolutions need a visual style that suits the subject and the audience.
- **Who is it for?** Curious adults, students and classrooms would each need a different tone and depth.
- **Does it need to work on phones?** Hovering does not exist on touchscreens, and 3D performance is more limited.
- **Which languages do we support?**
