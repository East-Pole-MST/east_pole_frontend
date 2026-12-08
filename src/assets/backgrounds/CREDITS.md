# Example background photos

These photos ship with the app as example document backgrounds. They are from
[Unsplash](https://unsplash.com) and free to use under the
[Unsplash License](https://unsplash.com/license). They were downloaded through
[Lorem Picsum](https://picsum.photos), cropped to 1920 × 1280, and compressed.
Each has a 480 × 320 thumbnail (`*-thumb.jpg`) for the picker.

| File | Photo | Photographer |
| --- | --- | --- |
| `coastal-pines.jpg` | https://unsplash.com/photos/6J--NXulQCs | Paul Jarvis |
| `calm-sea.jpg` | https://unsplash.com/photos/gkT4FfgHO5o | Paul Jarvis |
| `golden-meadow.jpg` | https://unsplash.com/photos/D76DklsG-5U | Kenneth Thewissen |
| `dunes-at-dusk.jpg` | https://unsplash.com/photos/yNGQ830uFB4 | Tim de Groot |
| `fjord.jpg` | https://unsplash.com/photos/-oWyJoSqBRM | Alexey Topolyanskiy |
| `green-highlands.jpg` | https://unsplash.com/photos/Kt5hRENuotI | Andrew Ridley |

To add one, put the photo and its thumbnail here and add an entry to
`STOCK_BACKGROUNDS` in `src/documents/backgrounds.js`. Its `id` is stored in
`documents.background_image` as `stock:<id>`, so never rename an id that is in use.
