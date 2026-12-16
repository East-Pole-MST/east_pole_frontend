// documents.background_image: "stock:<id>", "upload:<path>" or null.
import calmSea from '../assets/backgrounds/calm-sea.jpg';
import calmSeaThumb from '../assets/backgrounds/calm-sea-thumb.jpg';
import coastalPines from '../assets/backgrounds/coastal-pines.jpg';
import coastalPinesThumb from '../assets/backgrounds/coastal-pines-thumb.jpg';
import dunesAtDusk from '../assets/backgrounds/dunes-at-dusk.jpg';
import dunesAtDuskThumb from '../assets/backgrounds/dunes-at-dusk-thumb.jpg';
import fjord from '../assets/backgrounds/fjord.jpg';
import fjordThumb from '../assets/backgrounds/fjord-thumb.jpg';
import goldenMeadow from '../assets/backgrounds/golden-meadow.jpg';
import goldenMeadowThumb from '../assets/backgrounds/golden-meadow-thumb.jpg';
import greenHighlands from '../assets/backgrounds/green-highlands.jpg';
import greenHighlandsThumb from '../assets/backgrounds/green-highlands-thumb.jpg';

// Ids are stored in the database: never rename one in use.
export const STOCK_BACKGROUNDS = [
  { id: 'coastal-pines', name: 'Coastal pines', src: coastalPines, thumb: coastalPinesThumb, author: 'Paul Jarvis' },
  { id: 'calm-sea', name: 'Calm sea', src: calmSea, thumb: calmSeaThumb, author: 'Paul Jarvis' },
  { id: 'golden-meadow', name: 'Golden meadow', src: goldenMeadow, thumb: goldenMeadowThumb, author: 'Kenneth Thewissen' },
  { id: 'dunes-at-dusk', name: 'Dunes at dusk', src: dunesAtDusk, thumb: dunesAtDuskThumb, author: 'Tim de Groot' },
  { id: 'fjord', name: 'Fjord', src: fjord, thumb: fjordThumb, author: 'Alexey Topolyanskiy' },
  { id: 'green-highlands', name: 'Green highlands', src: greenHighlands, thumb: greenHighlandsThumb, author: 'Andrew Ridley' },
];

export const stockBackground = (id) => `stock:${id}`;
export const uploadBackground = (path) => `upload:${path}`;

export function parseBackground(value) {
  if (typeof value !== 'string') return null;
  if (value.startsWith('stock:')) {
    const image = STOCK_BACKGROUNDS.find((stock) => stock.id === value.slice('stock:'.length));
    return image ? { kind: 'stock', image } : null;
  }
  if (value.startsWith('upload:')) {
    return { kind: 'upload', path: value.slice('upload:'.length) };
  }
  return null;
}
