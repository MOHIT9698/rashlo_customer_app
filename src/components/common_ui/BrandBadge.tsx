import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { typography } from '@/constants/theme';

/**
 * A round badge for a brand: its initials on a colour picked from the name, so every brand
 * keeps the same look everywhere. (Real brand logos are trademarks: drop licensed logo files
 * into a lookup here when you have them.)
 *
 * kind="custom" is a brand the customer typed in; kind="loose" is "Local / Loose".
 */
const PALETTE = [
  ['#E8F3E8', '#2E7D32'],
  ['#FFF1E0', '#D84315'],
  ['#E7F0FB', '#1565C0'],
  ['#FCE8EC', '#C2185B'],
  ['#F1EAFB', '#6A1B9A'],
  ['#FFF8DC', '#9A7000'],
  ['#E5F6F6', '#00796B'],
  ['#FBE9E7', '#BF360C'],
] as const;

function hash(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

export function brandInitials(name: string) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export const isLooseBrand = (name?: string | null) => !!name && /loose/i.test(name);

/**
 * Signature colours of well-known brands, so a brand's tile looks like its pack on the shelf.
 * Matched on the parent brand (first word), e.g. "Britannia Marie Gold" → Britannia.
 */
const BRAND_COLORS: Record<string, string> = {
  aashirvaad: '#8B1E3F', amul: '#D7262E', annapurna: '#E2731D', ariel: '#0B5FA5', bajaj: '#1C7C3A',
  bingo: '#F2A900', britannia: '#C8102E', brown: '#1D4F91', bru: '#7A1F1F', catch: '#D71920',
  cheetos: '#F47B20', cinthol: '#0072BC', clinic: '#D6246E', closeup: '#E2231A', colgate: '#D2010D',
  continental: '#5B3A1E', cycle: '#7B2D8E', dabur: '#0A7A3D', del: '#C8102E', dettol: '#00843D',
  dhara: '#E4002B', domex: '#0057B8', dove: '#1C3F94', dr: '#C8102E', english: '#B5121B',
  everest: '#C8102E', exo: '#00A651', figaro: '#5C7F2C', fortune: '#E2231A', freedom: '#F7A600',
  funfoods: '#E4002B', garnier: '#00843D', gemini: '#E4002B', ghadi: '#0072BC', gokul: '#0057B8',
  harpic: '#1F3F9A', harvest: '#D4A017', head: '#0A4DA2', himalaya: '#00703C', homelite: '#E35205',
  kissan: '#E4002B', knorr: '#00843D', kurkure: '#F37021', lg: '#A50034', lifebuoy: '#D2010D',
  lipton: '#FFC20E', lizol: '#5E2D91', lux: '#A3195B', maggi: '#E31E24', mangaldeep: '#7B2D26',
  mdh: '#C8102E', modern: '#E4002B', mother: '#0072BC', mr: '#00843D', myfitness: '#5A2D82',
  nature: '#4CAF50', navratna: '#D71920', nescafe: '#5C3317', nestle: '#0072BC', nivea: '#00136F',
  oreo: '#0057A6', organic: '#4E7D2C', pantene: '#BF9B30', parachute: '#0072BC', parle: '#E4002B',
  'parle-g': '#E4A000', patanjali: '#D46A00', pears: '#C26A1B', pepsodent: '#0072BC', pillsbury: '#1E4B9B',
  pintola: '#7B3F00', postman: '#C8102E', pril: '#00843D', priyagold: '#D4A017', rin: '#0057B8',
  ruchi: '#E2731D', saffola: '#2E8B57', santoor: '#E35205', savlon: '#00843D', sensodyne: '#004B87',
  ship: '#0057B8', sofy: '#E5007E', stayfree: '#E5007E', sundrop: '#F2A900', sunfeast: '#E4002B',
  sunrise: '#E35205', sunsilk: '#D6246E', surf: '#0057B8', tata: '#00539B', tetley: '#00843D',
  tide: '#F37021', top: '#E4002B', twinings: '#1A1A1A', vandevi: '#7B2D8E', veeba: '#E4002B',
  verka: '#0072BC', vim: '#7AB51D', weikfield: '#C8102E', wheel: '#00A651', whisper: '#5A2D82',
  yippee: '#F2A900', zed: '#1A1A1A', vita: '#00843D', 'coca-cola': '#E4002B', pepsi: '#004B93',
  thums: '#C8102E', sprite: '#00A650', limca: '#7AB51D', fanta: '#F58220', mountain: '#1B8E2D',
  '7up': '#00A650', campa: '#C8102E', real: '#E35205', tropicana: '#F37021', paper: '#2E7D9A',
  maaza: '#F2A900', frooti: '#7AB51D', slice: '#F2A900', bournvita: '#5C2D91', horlicks: '#0057B8',
  boost: '#E4002B', complan: '#0072BC', protinex: '#0B5FA5', milo: '#00843D', 'red': '#C8102E',
  monster: '#1A1A1A', sting: '#E4002B', bisleri: '#00A3E0', kinley: '#0072BC', aquafina: '#0072BC',
  rooh: '#C8102E', rasna: '#F37021', tang: '#F37021', mtr: '#C8102E', "haldiram's": '#E4002B',
  gits: '#C8102E', itc: '#1D4F91', "ching's": '#E4002B', "kwality": '#0072BC', vadilal: '#E4002B',
  havmor: '#C8102E', baskin: '#E5007E', cream: '#0072BC', safal: '#00843D', mccain: '#FFB81C',
  sumeru: '#00843D', godrej: '#5A2D82', prasuma: '#C8102E', cadbury: '#4B1E8C', kitkat: '#D71920',
  '5': '#F2A900', munch: '#D71920', perk: '#F2A900', snickers: '#5C3317', galaxy: '#5C3317',
  bournville: '#5C1A1A', lindt: '#1D2C5E', ferrero: '#5C3317', alpenliebe: '#E4002B', eclairs: '#5C2D91',
  pulse: '#00843D', mango: '#F2A900', kopiko: '#5C3317', melody: '#5C3317', center: '#00A651',
  mentos: '#0057B8', happydent: '#0072BC', polo: '#00843D', orbit: '#0057B8', bikano: '#E4002B',
  bikaji: '#C8102E', maganlal: '#7B3F00', good: '#5A2D82', all: '#0057B8', mortein: '#E4002B',
  maxo: '#00843D', tortoise: '#00843D', hit: '#E4002B', baygon: '#F2A900', duracell: '#1A1A1A',
  eveready: '#E4002B', panasonic: '#0057B8', nippo: '#E4002B', philips: '#0B5ED7', syska: '#E4002B',
  wipro: '#00843D', havells: '#C8102E', freshwrapp: '#0072BC', hindalco: '#C8102E', ezee: '#0072BC',
  origami: '#E5007E', premier: '#0057B8', selpak: '#E4002B', paseo: '#00843D', 'scotch-brite': '#00843D',
  gala: '#E4002B', spontex: '#F2A900', odonil: '#5A2D82', ambi: '#00843D', air: '#5A2D82',
  pampers: '#00A3AD', huggies: '#E4002B', mamypoko: '#F37021', teddyy: '#0072BC', "johnson's": '#E4002B',
  mee: '#0072BC', mamaearth: '#00A3AD', cerelac: '#0072BC', farex: '#E4002B', slurrp: '#F2A900',
  sebamed: '#00539B', baidyanath: '#C8102E', zandu: '#E4002B', 'glucon-d': '#0072BC', electral: '#F37021',
  orsl: '#00843D', enerzal: '#0072BC', amrutanjan: '#E4002B', vicks: '#00843D', iodex: '#0072BC',
  moov: '#E4002B', 'band-aid': '#C8102E', hansaplast: '#0072BC', eno: '#0072BC', hajmola: '#E4002B',
  pudin: '#00843D', digene: '#00843D', strepsils: '#E4002B', halls: '#00843D', honitus: '#F2A900',
  pedigree: '#FFB81C', drools: '#E4002B', royal: '#C8102E', purepet: '#0072BC', whiskas: '#5A2D82',
  'me-o': '#E4002B', chip: '#C8102E', gnawlers: '#00843D', fogg: '#1A1A1A', axe: '#1A1A1A',
  park: '#1D2C5E', wild: '#1A1A1A', engage: '#E5007E', gillette: '#0057B8', old: '#C8102E',
  laser: '#0057B8', supermax: '#0057B8', bombay: '#1A1A1A', vaseline: '#0057B8', boroplus: '#00843D',
  lakme: '#1A1A1A', indica: '#5A2D82', "l'oreal": '#1A1A1A', streax: '#E5007E', listerine: '#0057B8',
  comfort: '#5A2D82', lenor: '#00A3AD', colin: '#0072BC', doritos: '#E4002B', cornitos: '#F2A900',
  induben: '#E4002B', heinz: '#C8102E', cremica: '#E4002B', nirma: '#0072BC', henko: '#0057B8',
  fena: '#00843D', vicco: '#F2A900', meswak: '#00843D', 'godrej no.1': '#E5007E', vivel: '#5A2D82',
  medimix: '#00843D', mysore: '#C26A1B', hamam: '#00843D', tresemme: '#1A1A1A', meera: '#5A2D82',
  kesh: '#00843D', hair: '#00843D', indulekha: '#00843D', clean: '#00A3E0', carefree: '#00A3E0',
  nua: '#E5007E', apis: '#F2A900', rajdhani: '#C8102E', shakti: '#E4002B', '24': '#00843D',
  lal: '#C8102E', aeroplane: '#0072BC', india: '#8B1E3F', daawat: '#C8102E', kohinoor: '#C8102E',
  nandini: '#0072BC', aavin: '#0072BC', gowardhan: '#0057B8', heritage: '#E4002B', parag: '#0072BC',
  saras: '#0072BC', milky: '#0057B8', happilo: '#E4002B', nutraj: '#5C3317', farmley: '#00843D',
  vedaka: '#C26A1B', aachi: '#E4002B', eastern: '#E4002B', sakthi: '#E4002B', badshah: '#E4002B',
  shan: '#00843D', brooke: '#C8102E', girnar: '#00843D', davidoff: '#1A1A1A', sleepy: '#1A1A1A',
  wai: '#E4002B', "lay's": '#FFC72C', uncle: '#0072BC', balaji: '#E4002B', bikanervala: '#C8102E',
  pringles: '#E4002B', "kellogg's": '#D71920', "bagrry's": '#00843D', quaker: '#C8102E', bambino: '#E4002B',
  anil: '#E4002B', "hershey's": '#3E2A1E', bakersville: '#C26A1B', sofit: '#00843D', schweppes: '#F2A900',
  duke: '#0072BC', himalayan: '#0072BC', bailley: '#0072BC', hell: '#1A1A1A', 'b': '#7AB51D',
  unibic: '#E4002B', "mcvitie's": '#C8102E', "mother's": '#E4002B', priya: '#C8102E', "nilon's": '#E4002B',
  bedekar: '#C8102E', lijjat: '#E4002B', ganesh: '#E4002B', dalda: '#00843D', gagan: '#E4002B',
  emami: '#E4002B', 'p': '#E4002B', kachi: '#F2A900', engine: '#E4002B', grb: '#F2A900',
  madhur: '#0072BC', dhampur: '#00843D', uttam: '#0072BC', trust: '#00843D', society: '#C8102E',
  wagh: '#E4002B', taj: '#C8102E', nutrela: '#00843D', hem: '#E4002B', moksh: '#5A2D82',
  go: '#F2A900', wibs: '#E4002B', tops: '#E4002B', "mala's": '#C8102E', ponds: '#E5007E',
  nycil: '#0072BC', 'oral-b': '#0057B8', yardley: '#5A2D82', 'act': '#E4002B', tasty: '#E4002B',
  'id': '#1A1A1A', genteel: '#5A2D82', pitambari: '#E4002B',
};

function brandColor(name: string): string | undefined {
  const key = name.toLowerCase().trim();
  const first = key.split(/[\s.&]+/)[0];
  return BRAND_COLORS[key] ?? BRAND_COLORS[first];
}

export default function BrandBadge({
  name,
  size = 40,
  kind = 'listed',
}: {
  name: string;
  size?: number;
  kind?: 'listed' | 'custom';
}) {
  // A rounded-square "logo tile", like an app icon or a pack front.
  const box = { width: size, height: size, borderRadius: size * 0.3 };

  if (kind === 'custom') {
    return (
      <View style={[styles.badge, box, { backgroundColor: '#F1F3F5', borderColor: '#E2E5E9' }]}>
        <Ionicons name="create-outline" size={size * 0.48} color="#6B7280" />
      </View>
    );
  }
  if (isLooseBrand(name)) {
    return (
      <View style={[styles.badge, box, { backgroundColor: '#FFF3E0', borderColor: '#FFD3C2' }]}>
        <Ionicons name="storefront-outline" size={size * 0.48} color="#F4511E" />
      </View>
    );
  }
  const known = brandColor(name);
  const [bg, fg] = known ? [known, '#FFFFFF'] : PALETTE[hash(name) % PALETTE.length];
  return (
    <View style={[styles.badge, box, { backgroundColor: bg, borderColor: known ? 'rgba(0,0,0,0.08)' : fg + '33' }]}>
      {/* soft gloss across the top half, so the tile reads as a logo rather than a flat circle */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: size / 2,
          borderTopLeftRadius: size * 0.3,
          borderTopRightRadius: size * 0.3,
          backgroundColor: 'rgba(255,255,255,0.14)',
        }}
      />
      <Text
        style={[styles.text, { color: fg, fontSize: size * 0.36, fontStyle: known ? 'italic' : 'normal' }]}
        numberOfLines={1}
      >
        {brandInitials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent', overflow: 'hidden' },
  text: { fontFamily: typography.extraBold, letterSpacing: 0.3 },
});
