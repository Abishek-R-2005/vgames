# Art and sound credits

The title artwork, rigged characters, environment geometry, chart illustration, textures, UI emblems, musical compositions and effects were made for this project. The game runs with local assets and uses no external media requests.

| Asset | Origin and use |
| --- | --- |
| Anchorage title illustration | Created for this project with the built-in image generation tool. Optimised at `frontend/public/assets/anchorage.webp`. Used in the main menu and introductory story. |
| Five playable pirates | Original articulated models in `frontend/src/game/pirate.ts`. Meshes form separate limbs, clothes, accessories and headwear so the controller can animate them in real time. |
| Ship, island and cave | Original Babylon.js meshes, including shaped hull sections, sails, rigging, deck furniture, tropical foliage, rock formations, elemental chests and a treasure vault. Character and environmental meshes are generated locally. |
| Wood, canvas, sand and stone | Original deterministic texture maps. Rebuild with `scripts/make_textures.py`, Pillow and NumPy. |
| Map and interface drawings | Original vector charts, compass rose and interface illustrations in the project. |
| Music and sound effects | Original browser-synthesised themes and sound design in `frontend/src/audio.ts`. No sampled or third-party recordings. |
| Introduction voice-over | Five English story lines rendered locally with the Windows Hazel narrator and encoded as mono MP3 in `frontend/public/assets/prologue`. Playback uses the bundled recordings. |
| Cinzel, Cormorant Garamond and Inter | Bundled through Fontsource under the SIL Open Font License 1.1. Original copyright notices and licence texts are in `frontend/public/licenses`. |
| Babylon.js | Apache 2.0. Included in `frontend/public/licenses/Babylon-Apache-2.0.txt`. |

### Title art prompt

Use case: stylized-concept. Asset: panoramic 16:9 main menu background artwork for an original, premium pirate expedition game. Cinematic painterly realism, film-quality maritime matte painting, tactile canvas and wood, seawater alive with small rolling waves. An imposing abandoned 17th-century wooden three-masted pirate galleon with worn deep umber sails, incredibly intricate rigging, bowsprit pointing left, warm cabin windows at its high stern. Ship occupies right half, viewed from low across a deep teal tropical cove, anchored near precipitous lush karst cliffs in the far right background, a few birds, dusk mist. Dramatic shafts of honey-amber sunset break through towering storm clouds behind sails and illuminate the rippling water in warm gold and turquoise. LEFT third is open dark ocean and shadowy headland, generous negative space for an interface. Cinematic composition, wide lens, horizon in lower third, warm light against indigo and dark sea-green, beautiful luxurious atmospheric fantasy adventure cover. No typography, no borders, no UI, no watermark.


