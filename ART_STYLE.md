# Art direction for event scenes

**Every event is a sculpted miniature.** Make the world look like something a visitor could pick up. A machine, a city and a crowd share the same light, materials and scale of detail. Start with what the viewer should understand from a single paused frame.

## Shape, light and materials

- Give important parts a clear silhouette. Thicken a beam, cable or hand enough to read at the opening scale. Round the edges that catch the light and keep the joints precise.
- Choose the source of light before placing shadows. Use light and colour to draw the eye to the action and reveal the carved shapes.
- Use stylised, physically based materials (PBR) and one bounce of global illumination. Keep the carved shapes and clear colours of the miniature. Remove oil-paint flecks, brush strokes and generic surface noise. Give each visible texture a physical cause.
- Separate the action, the landmark and the distance. Use a quieter setting as the subject grows more complex. At [the Bastille](src/events/1789-french-revolution/Scene.tsx), the crowd leads the eye through the gates to the fortress. The roofs behind it fade into blue haze.
- Leave air around moving pieces. Check both ends of a motion and the fully exploded view. In [the steam engine](src/events/1712-steam-engine/Scene.tsx), the dark beam swings against open sky. In [ARPANET](src/events/1969-internet/Scene.tsx), follow the honey-coloured cable between the two machines and check that labels clear the hardware.

The engine and computers in the [original miniature study](docs/art-direction.png) are references for light and materials. Keep titles and explanations in the page UI. Check mechanisms, geography and clothing against the event sources.

## Materials · Scale and light response

Use [the Bastille](src/events/1789-french-revolution/architecture.ts) as the reference. At opening scale, the masonry courses describe the curve of the towers. Near the cannon, the bronze catches a soft reflection of the courtyard, wood grain follows the wheel and the sleeves show a fine weave.

![Sunlit limestone, slate roofs and the crowd at the Bastille](src/events/1789-french-revolution/poster.webp)

- **Choose the exposed surface.** Set `material` on [SurfaceLook](src/scene/Surface.tsx). Use `enamel` for painted metal, `iron` for exposed cool metal, `bronze` for warm alloys and `foil` for creased insulation. Tint the metal to match the object. Give glass a smooth reflection. Keep skin, leaves and small facial marks simple and matte.
- **Work at the scale of the object.** The [texture library](src/scene/textures.ts) generates repeating colour, normal and roughness maps. Set `tile` in model units and check both the nearest camera and the timeline card. Use `oak` with `grain: 'v'` along timber. Use `linen` for fine cloth and `matting` for woven strips. Follow a bend with the UVs. Keep seams and pores quieter than the silhouettes.
- **Model the larger forms.** Cut real openings, shape the folds, bevel a rim and recess the inscription. Leave individually modelled blocks free of extra courses. Let smaller surface relief catch the moving light. Preserve readable artwork on flags, printed pages, maps, screens and murals.
- **Check the response as the camera moves.** Highlights travel across bronze and glass. Broad light describes the tilt of rough masonry and cloth. Keep the darkest side legible without making it glow. Reserve emission for sources, signals and the selection response.

## Lighting · Sunlight, air and local colour

The [Roman Senate](src/events/49-bce-fall-of-roman-republic/HallLight.tsx) shows how the light should work indoors. Golden light comes through three high windows. Dust catches the light, the bars break up the patches on the floor, and cooler shadows give the folds of a white toga depth.

![Warm window light reaches the Senate floor while the open foreground stays clear.](src/events/49-bce-fall-of-roman-republic/poster.webp)

- **Trace the light back to its source.** Identify the sun, moon, opening, lamp or flame that lights the subject. Check that the lit edges, reflections and cast shadows agree with it. In a cutaway, remove the shadow of any roof or wall that has been cut away. Avoid invisible blockers that darken an entire foreground.
- **Keep the shaded side readable.** Start with one main shadow direction. Add soft sky light and colour reflected by the ground, water or walls. Keep contact shadows close to feet, furniture and machinery. Check faces, tools and labels at the brightest and darkest moments.
- **Show shafts where the air catches light.** In a dusty room, cut actual openings and use [WindowLight](src/scene/WindowLight.tsx) with the same window dimensions and sun as the masonry. In mist, line up a searchlight with its housing and the patch it illuminates, as in [Berlin](src/events/1989-berlin-wall/Searchlight.tsx). Check from another angle that people can pass in front of the beam. Leave clear air and space free of decorative rays.
- **Build the indirect light from the setting.** Define [lighting](src/scene/lighting.ts) once outside the component. Place the probe volume around the action and the reflection capture in open space. Use the actual colours and bounds of the main static reflectors. Leave gaps for streets, doors and cutaways. Use `windowWall` with the same openings as the visible wall. A ray that misses the scenery sees the sky. A hit returns one diffuse bounce. Moving pieces receive this light and cast their own direct shadows.
- **Match the sources to the story.** Use `later` and a continuous `phase` for a moving sun. [Daylight](src/scene/Daylight.tsx) samples the same clock for the sun and the probe field. A small local reflection map represents the surroundings at one time. Switch settings when the location, visible architecture or weather changes. Keep the hemisphere fill restrained.
- **Connect changes to the story.** A morning shadow can shorten at noon. A furnace can flicker, a signal can travel, and a rocket plume can light the pad. Attach short-range lights and [halos](src/scene/Glow.tsx) to the emitting parts. Keep their colour and timing together. Pause, scrub backwards and check reduced motion, including when a source disappears or a machine comes apart.

### Choices by setting

| Setting | Material and lighting cues |
| --- | --- |
| Uruk | Raking sunlight reveals the pressed clay. A woven mat and timber bench return warm light to the tablet. |
| Great Pyramid | Pale limestone casing, a block-built core and granite chambers. Match the plateau and stone reflectors to the cutaway or exterior. |
| Syene and Alexandria | Keep the rays parallel at every moment. They slant only in the first step, while the morning sun climbs to noon, and stay vertical from then on as the model bends. The sun is wider than the distance between the rods, so that parallel rays can leave it. Sand returns diffuse light. |
| Roman Senate | Veined marble, painted plaster and fine cloth. Match the moving window light to the changing sun. Keep the cut side open. |
| Polynesian voyages | Timber hulls and a woven sail. The moon and the glint on the sea share a direction. Cloud cover softens both. |
| Printing press | Daylight through timber-framed windows, warm boards, dull type metal, dark ink and fibrous paper. The furnace lights its immediate surroundings. |
| Steam engine | Distinguish fired brick, timber, iron and warm metal. Keep the fire at the boiler when the assembly separates. |
| Bastille | Sun and reflected courtyard light change together through the day. Wear on the paving stays subtle beneath the crowd. |
| Apollo 11 | Switch from launch-pad daylight to space, grey dust under an airless sky and finally the blue Pacific. Let gold insulation, white paint and parachute fabric respond differently. |
| ARPANET | Separate enamel housings, rubber leads and paper. Keep the signal visible over the equipment, drafting surface and globe. |
| Berlin | Cool night light on concrete and asphalt, local amber lamps, screen light and a moving searchlight. Remove the wall's bounce when it comes down. |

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

Use [drape](src/scene/character.ts) for sleeves, coats and skirts. Each row sets the height, half-width, half-depth, strength of the folds and optional values for forward offset and shade. Darken the recessed row beneath a rolled cuff or inside a deep fold. Follow the bend of the elbow or let a hem trail behind a moving figure. See [the print shop](src/events/1454-printing-press/figure.ts) for a border that follows the pleats.

Use [sculpt](src/scene/sculpt.ts) on the finished character geometry to soften the light across rounded limbs while keeping the edges of folds crisp. For a fixed pose, place the hands on the object first, then work back through the elbows to the shoulders. See how [the helmsman](src/events/1250-polynesian-voyages/canoe.ts) grips the steering paddle. For moving figures, turn the shoulders about the waist and let the head turn independently.

## Building the next scene

1. Pass the event props through [SceneFrame](src/scene/SceneFrame.tsx). It supplies the shared miniature lighting and sky. Configure the camera, lighting, fill, haze and shadow bounds for the subject. Keep the main action in the middle: the timeline shows a tall, narrow slice from the centre of the opening frame. Leave quiet ground along the bottom edge, which the timeline stretches down to the date.
2. Build repeated shapes with [Kit](src/scene/kit.ts) and `BuiltMany`. Use [Surface](src/scene/Surface.tsx) for shared [materials](src/scene/Materials.tsx) and lighting. Use `Part` for selectable objects. Mark one or two well-separated parts with `hotspot` to show a button at `labelAt`, or supply `hotspot={[x, y, z]}` for a separate anchor. Test the silhouette, hover, selection and motion before adding more detail.
3. Reuse costly, immutable geometry with [cachedModel](src/scene/model.ts). Keep the camera, playback, selections and simulation state local to each visit. Reuse generated maps and the small scene reflection capture. Avoid large texture downloads and chains of full-screen effects.
4. Run `npm run dev`, open the event with `?poster` appended to its URL and click **Save poster**. Use a wide desktop window. Save the WebP as `src/events/<slug>/poster.webp`. Repeat whenever the opening frame changes. The export includes extra scenery for responsive cropping. Leave it uncropped.
5. In the event directory, run `cwebp -resize 960 480 -q 76 poster.webp -o thumbnail.webp` for the timeline. Check that the subject is recognisable in a slice 80 pixels wide.
6. Check the production build with `npm run build` and `npm run preview`. Open the timeline without touching a marker. Its network requests should include only thumbnails for scenes, with no scene code or full posters. Click an event, return and repeat. Check the time to the preview separately from the time until the scene responds to a drag. Also open the URL directly and check a phone-sized viewport with reduced motion.

## Current opening frames

These are the small images displayed during startup. The site crops them to match the live camera.

| c. 3200 BCE · Birth of writing | c. 2580 BCE · Great Pyramid | c. 240 BCE · Size of the Earth |
| --- | --- | --- |
| ![Clay tablet with a barley sign and three measures of grain](src/events/3200-bce-birth-of-writing/poster.webp) | ![Cutaway of the Great Pyramid](src/events/2580-bce-great-pyramid/poster.webp) | ![A large golden sun behind a curved strip of Egypt with two upright rods](src/events/240-bce-size-of-the-earth/poster.webp) |

| 49–27 BCE · Fall of the Roman Republic | c. 1250–1300 · Polynesian voyages | 1454 · Printing press |
| --- | --- | --- |
| ![The Senate waits for Caesar](src/events/49-bce-fall-of-roman-republic/poster.webp) | ![A double-hulled waka under the stars](src/events/1250-polynesian-voyages/poster.webp) | ![Gutenberg's workshop with a freshly printed sheet](src/events/1454-printing-press/poster.webp) |

| 1712 · Steam engine | 1789 · French Revolution | 1969 · Moon landing |
| --- | --- | --- |
| ![Steam engine](src/events/1712-steam-engine/poster.webp) | ![The Bastille](src/events/1789-french-revolution/poster.webp) | ![Apollo 11 on the launch pad in Florida](src/events/1969-moon-landing/poster.webp) |

| 1969 · Internet | 1989 · Fall of the Berlin Wall |
| --- | --- |
| ![ARPANET](src/events/1969-internet/poster.webp) | ![A televised announcement beside the painted Wall and a closed checkpoint](src/events/1989-berlin-wall/poster.webp) |
