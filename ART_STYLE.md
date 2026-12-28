# Art direction for event scenes

**Every event is a sculpted miniature.** Make the world look like something a visitor could pick up. A machine, a city and a crowd share the same light, materials and scale of detail. Start with what the viewer should understand from a single paused frame.

## Shape, light and materials

- Give important parts a clear silhouette. Thicken a beam, cable or hand enough to read at the opening scale. Round the edges that catch the light and keep the joints precise.
- Start with warm sunlight from above and to the left, soft fill and a little shadow where objects touch the ground. Move the sun when its direction explains the event, as in [the size of the Earth](src/events/240-bce-size-of-the-earth/Scene.tsx).
- Keep skin, cloth, masonry and wood matte. Reserve broad highlights for metal, enamel and glass. A few grain lines, tile seams or bands of colour can identify a material. Leave large areas quiet and avoid an all-over brush texture.
- Separate the action, the landmark and the distance. Use a quieter setting as the subject grows more complex. At [the Bastille](src/events/1789-french-revolution/Scene.tsx), the crowd leads the eye through the gates to the fortress. The roofs behind it fade into blue haze.
- Leave air around moving pieces. Check both ends of a motion and the fully exploded view. In [the steam engine](src/events/1712-steam-engine/Scene.tsx), the dark beam swings against open sky. In [ARPANET](src/events/1969-internet/Scene.tsx), follow the honey-coloured cable between the two machines and check that labels clear the hardware.

The engine and computers in the [original miniature study](docs/art-direction.png) are references for light and materials. Keep titles and explanations in the page UI. Check mechanisms, geography and clothing against the event sources.

## People · Carved characters

The approved character study shows the same shapes in Rome and Paris. Use it for proportions, silhouettes and poses. The live figures use the same miniature materials as their surroundings.

![Caesar raises a hand to refuse a petition. Below, Parisians lean into the effort of moving a cannon.](docs/carved-characters.png)

- **Proportions.** Start with an adult about four heads tall. Give the head a distinct jaw, the torso a broad taper and the feet enough weight to anchor the pose. Try a short, wide figure next to a tall, narrow one.
- **Face.** Cut a wedge nose into the profile. Give each eye one dark, tapered stroke that wraps onto the side of the face. Tilt the stroke for expression. Keep the mouth to a short dash. Omit eyeballs, pupils, separate eyebrows, lips and skin detail.
- **Hair and clothing.** Shape the hair as one swept mass with one or two locks. Vary hairlines and jaw shapes across a crowd. Make cloth fall in two or three broad folds. Let a border follow the fold. Use a few large leaves for a wreath.
- **Gesture.** Give the hands a palm and a thumb. Make the action legible before adding facial features. In [the Roman Senate](src/events/49-bce-fall-of-roman-republic/Scene.tsx), Caesar leans back with his palm raised. Cimber bows and reaches towards him. Leave space between the two hands. Check the pose in profile, from behind and at phone size.
- **Crowds.** Vary builds, skin tones, head turns and posture. Group people by what they are doing. Reserve a strong colour or characteristic shape for someone the viewer needs to follow, such as Caesar's purple toga and green wreath.
- **Violence.** Convey consequences through movement, smoke and clear text. Keep injuries off screen. The [approved Ides of March sequence](docs/superpowers/specs/2026-12-23-fall-of-roman-republic-design.md) allows the first blow, a small stain and a pool at the statue. Avoid close-ups of injuries.

Use [carvedHead](src/scene/character.ts) for the shared profiles. It faces +z with its origin at ear height. Scale it with the figure. Use [Surface](src/scene/Surface.tsx) with vertex colours enabled so the facial marks stay dark even on a figure with white hair. See [the senators](src/events/49-bce-fall-of-roman-republic/Figures.tsx) for instancing several profiles in a crowd.

Use [drape](src/scene/character.ts) for sleeves, coats and skirts. Each row sets the height, half-width, half-depth, strength of the folds and an optional forward offset. Follow the bend of the elbow or let a hem trail behind a moving figure. See [the print shop](src/events/1454-printing-press/figure.ts) for a border that follows the pleats.

Choose a [finish](src/scene/finishes.ts) where the material helps explain the object. Use `stone` for courses of masonry, `plaster` for unbroken walls, `clay` for fine earthen grain and `cloth` for woven surfaces. On timber, pair `wood` with `grain: 'v'` so the grain follows the length of a beam. Use `metal` for a brushed surface and set `gloss` separately to control its reflection. Keep skin matte and facial marks clear.

## Building the next scene

1. Pass the event props through [SceneFrame](src/scene/SceneFrame.tsx). It supplies the shared miniature lighting and sky. Configure the camera, sun, haze and shadow bounds for the subject. Keep the main action in the middle and leave space above the caption fade.
2. Build repeated shapes with [Kit](src/scene/kit.ts) and `BuiltMany`. Use `Surface` for shared lighting and [finishes](src/scene/finishes.ts) for small tiled patterns. Use `Part` for selectable objects. Mark one or two well-separated parts with `hotspot` to show a button at `labelAt`, or supply `hotspot={[x, y, z]}` for a separate anchor. Test the silhouette, hover, selection and motion before adding more detail.
3. Reuse costly, immutable geometry with [cachedModel](src/scene/model.ts). Keep the camera, playback, selections and simulation state local to each visit. Avoid large texture downloads, environment maps and chains of full-screen effects.
4. Run `npm run dev`, open the event with `?poster` appended to its URL and click **Save poster**. Use a wide desktop window. Save the WebP as `src/events/<slug>/poster.webp`. Repeat whenever the opening frame changes. The export includes extra scenery for responsive cropping. Leave it uncropped.
5. In the event directory, run `cwebp -resize 216 108 -q 82 poster.webp -o thumbnail.webp` for the timeline. Check the subject at card size.
6. Check the production build with `npm run build` and `npm run preview`. Open the timeline without touching a marker. Its network requests should include only thumbnails for scenes, with no scene code or full posters. Click an event, return and repeat. Check the time to the preview separately from the time until the scene responds to a drag. Also open the URL directly and check a phone-sized viewport with reduced motion.

## Current opening frames

These are the small images displayed during startup. The site crops them to match the live camera.

| c. 3200 BCE · Birth of writing | c. 2580 BCE · Great Pyramid | c. 240 BCE · Size of the Earth |
| --- | --- | --- |
| ![Clay tablet with a barley sign and three measures of grain](src/events/3200-bce-birth-of-writing/poster.webp) | ![Cutaway of the Great Pyramid](src/events/2580-bce-great-pyramid/poster.webp) | ![A curved strip of Egypt with two upright rods](src/events/240-bce-size-of-the-earth/poster.webp) |

| 49–27 BCE · Fall of the Roman Republic | c. 1250–1300 · Polynesian voyages | 1454 · Printing press |
| --- | --- | --- |
| ![The Senate waits for Caesar](src/events/49-bce-fall-of-roman-republic/poster.webp) | ![A double-hulled waka under the stars](src/events/1250-polynesian-voyages/poster.webp) | ![Gutenberg's workshop with a freshly printed sheet](src/events/1454-printing-press/poster.webp) |

| 1712 · Steam engine | 1789 · French Revolution | 1969 · Moon landing |
| --- | --- | --- |
| ![Steam engine](src/events/1712-steam-engine/poster.webp) | ![The Bastille](src/events/1789-french-revolution/poster.webp) | ![Apollo 11 on the launch pad in Florida](src/events/1969-moon-landing/poster.webp) |

| 1969 · Internet | 1989 · Fall of the Berlin Wall |
| --- | --- |
| ![ARPANET](src/events/1969-internet/poster.webp) | ![A televised announcement beside the painted Wall and a closed checkpoint](src/events/1989-berlin-wall/poster.webp) |
