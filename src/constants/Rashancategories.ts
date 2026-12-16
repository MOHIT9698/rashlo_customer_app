// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

// Drives which quantity options make sense: kg/g, L/ml, or packs/pieces
export type UnitType = 'weight' | 'volume' | 'count';

export interface CategoryItem {
  id: string;
  name: string;
  hindiName?: string;
  icon: string;               // emoji, used whenever there is no photo (or the photo fails to load)
  image?: string;             // optional product photo URL — fill these in as you source photos

  hasBrandOptions: boolean;   // false = normally bought loose/unbranded, so the brand step is skipped
  commonBrands?: string[];

  unitType: UnitType;
  unitLabel: string;
  quantityOptions: string[];
  defaultQuantity: string;

  popular?: boolean;
  notes?: string;             // developer-facing, never shown to customers
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  image?: string;
  section: string;
  items: CategoryItem[];
}

export const categorySections = [
  'Everyday Staples',
  'Fresh Fruits & Vegetables',
  'Breakfast & Dairy',
  'Snacks & More',
  'Drinks & Instant Food',
  'Home & Personal',
  'Baby, Health & Pets',
] as const;

// ---------------------------------------------------------------------------
// Helpers — keep the data below short and consistent
// ---------------------------------------------------------------------------

const LOOSE = 'Local / Loose';

interface Opts {
  hindi?: string;
  popular?: boolean;
  notes?: string;
  image?: string;
}

function build(
  id: string,
  name: string,
  icon: string,
  brands: string[] | null,
  unitType: UnitType,
  unitLabel: string,
  qty: string[],
  def: string,
  o: Opts
): CategoryItem {
  const hasBrands = !!brands && brands.length > 0;
  return {
    id,
    name,
    hindiName: o.hindi,
    icon,
    image: o.image,
    hasBrandOptions: hasBrands,
    commonBrands: hasBrands ? brands! : undefined,
    unitType,
    unitLabel,
    quantityOptions: qty,
    defaultQuantity: def,
    popular: o.popular,
    notes: o.notes,
  };
}

// brands = null means "usually loose / unbranded, skip the brand step"
const weight = (id: string, name: string, icon: string, brands: string[] | null, qty: string[], def: string, o: Opts = {}) =>
  build(id, name, icon, brands, 'weight', qty.some((q) => q.endsWith('kg')) ? 'kg' : 'g', qty, def, o);

const volume = (id: string, name: string, icon: string, brands: string[] | null, qty: string[], def: string, o: Opts = {}) =>
  build(id, name, icon, brands, 'volume', qty.some((q) => q.endsWith('L')) ? 'L' : 'ml', qty, def, o);

const count = (id: string, name: string, icon: string, brands: string[] | null, qty: string[], def: string, o: Opts = {}) =>
  build(id, name, icon, brands, 'count', 'pcs', qty, def, o);

// Shared quantity sets
const KG_BIG = ['1kg', '2kg', '5kg', '10kg'];
const KG_STD = ['500g', '1kg', '2kg', '5kg'];
const KG_SMALL = ['500g', '1kg', '2kg'];
const G_SPICE = ['50g', '100g', '200g', '500g'];
const G_RARE = ['10g', '25g', '50g', '100g'];
const G_NUTS = ['100g', '250g', '500g', '1kg'];
const L_OIL = ['500ml', '1L', '2L', '5L'];
const PACKS = ['1 pack', '2 packs', '4 packs', '6 packs'];

// Shared brand sets
const SPICE_BRANDS = ['MDH', 'Everest', 'Catch', 'Badshah', 'Tata Sampann', 'Aachi', 'Eastern', 'Sakthi', 'Patanjali', LOOSE];
const DAL_BRANDS = ['Tata Sampann', 'Fortune', 'Rajdhani', 'Aashirvaad', 'Patanjali', '24 Mantra Organic', LOOSE];
const ATTA_BRANDS = ['Aashirvaad', 'Pillsbury', 'Fortune Chakki Fresh', 'Patanjali', 'Annapurna', 'Nature Fresh', 'Rajdhani', 'Shakti Bhog', '24 Mantra Organic', LOOSE];
const RICE_BRANDS = ['India Gate', 'Daawat', 'Kohinoor', 'Fortune', 'Lal Qilla', 'Aeroplane', 'Tata Sampann', LOOSE];
const DAIRY_BRANDS = ['Amul', 'Mother Dairy', 'Verka', 'Vita', 'Nandini', 'Aavin', 'Gowardhan', 'Heritage', 'Parag', 'Saras', 'Milky Mist', LOOSE];
const NUT_BRANDS = [LOOSE, 'Happilo', 'Nutraj', 'Tata Sampann', 'Farmley', 'Vedaka'];

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export const categories: Category[] = [
  // ======================= EVERYDAY STAPLES =======================
  {
    id: 'atta',
    name: 'Atta',
    icon: '🌾',
    color: '#F3E6D0',
    section: 'Everyday Staples',
    items: [
      weight('wheat-atta', 'Wheat Atta', '🌾', ATTA_BRANDS, KG_BIG, '5kg', {
        hindi: 'Gehun Atta',
        popular: true,
        notes: 'Highest-volume staple; most families order 5kg or 10kg at once.',
      }),
      weight('multigrain-atta', 'Multigrain Atta', '🌾', ['Aashirvaad Multigrain', 'Pillsbury Multigrain', 'Fortune Multi Fit', 'Patanjali Multigrain'], ['1kg', '2kg', '5kg'], '2kg'),
      weight('besan', 'Besan (Gram Flour)', '🌾', ['Rajdhani', 'Patanjali', 'Fortune', LOOSE], KG_SMALL, '1kg', { hindi: 'Besan' }),
      weight('maida', 'Maida (Refined Flour)', '🌾', null, KG_SMALL, '1kg', { hindi: 'Maida', notes: 'Almost always loose — brand step skipped.' }),
      weight('sooji-rava', 'Sooji / Rava (Semolina)', '🌾', ['Aashirvaad', 'Patanjali', LOOSE], ['500g', '1kg'], '500g', { hindi: 'Sooji' }),
      weight('bajra-atta', 'Bajra Atta', '🌾', null, KG_SMALL, '1kg', { hindi: 'Bajra Atta', notes: 'Seasonal and regional, usually loose.' }),
      weight('jowar-atta', 'Jowar Atta', '🌾', null, KG_SMALL, '1kg', { hindi: 'Jowar Atta' }),
      weight('ragi-atta', 'Ragi Atta', '🌾', null, KG_SMALL, '1kg', { hindi: 'Ragi Atta' }),
      weight('makki-atta', 'Makki Atta (Corn Flour)', '🌽', null, KG_SMALL, '1kg', { hindi: 'Makke ka Atta', notes: 'Winter favourite in Haryana and Punjab.' }),
      weight('rice-flour', 'Rice Flour', '🌾', null, ['500g', '1kg'], '500g', { hindi: 'Chawal ka Atta' }),
    ],
  },

  {
    id: 'rice',
    name: 'Rice & Grains',
    icon: '🍚',
    color: '#F7F1E1',
    section: 'Everyday Staples',
    items: [
      weight('basmati-rice', 'Basmati Rice', '🍚', RICE_BRANDS, KG_BIG, '5kg', { hindi: 'Basmati Chawal', popular: true }),
      weight('sella-basmati', 'Sella (Parboiled) Basmati', '🍚', ['India Gate', 'Daawat', 'Kohinoor', LOOSE], KG_BIG, '5kg'),
      weight('regular-rice', 'Regular Rice', '🍚', ['Fortune', 'Kohinoor', LOOSE], KG_BIG, '5kg', { hindi: 'Chawal' }),
      weight('sona-masoori', 'Sona Masoori Rice', '🍚', ['India Gate', 'Fortune', 'Tata Sampann', LOOSE], KG_BIG, '5kg'),
      weight('idli-rice', 'Idli Rice', '🍚', [LOOSE, 'Tata Sampann'], KG_STD, '1kg'),
      weight('brown-rice', 'Brown Rice', '🍚', ['Daawat', 'Fortune', LOOSE], ['500g', '1kg', '2kg'], '1kg'),
      weight('poha', 'Poha (Flattened Rice)', '🍚', null, ['500g', '1kg', '2kg'], '500g', { hindi: 'Poha' }),
      weight('daliya', 'Daliya (Broken Wheat)', '🌾', null, KG_SMALL, '500g', { hindi: 'Daliya' }),
      weight('sabudana', 'Sabudana (Sago)', '⚪', null, ['250g', '500g', '1kg'], '500g', { hindi: 'Sabudana' }),
    ],
  },

  {
    id: 'dal',
    name: 'Dal & Pulses',
    icon: '🫘',
    color: '#F5E8CF',
    section: 'Everyday Staples',
    items: [
      weight('toor-dal', 'Toor / Arhar Dal', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Arhar Dal', popular: true }),
      weight('moong-dal', 'Moong Dal (Yellow)', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Moong Dal', popular: true }),
      weight('moong-chilka', 'Moong Dal (Green, with skin)', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Moong Chilka' }),
      weight('masoor-dal', 'Masoor Dal', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Masoor Dal' }),
      weight('chana-dal', 'Chana Dal', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Chana Dal' }),
      weight('urad-dal', 'Urad Dal (Split)', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Urad Dal' }),
      weight('urad-whole', 'Urad Dal (Whole, Black)', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Kali Urad' }),
      weight('kabuli-chana', 'Kabuli Chana (Chickpeas)', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Chole' }),
      weight('kala-chana', 'Kala Chana', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Kala Chana' }),
      weight('rajma', 'Rajma (Kidney Beans)', '🫘', DAL_BRANDS, KG_STD, '1kg', { hindi: 'Rajma' }),
      weight('lobia', 'Lobia (Black-eyed Peas)', '🫘', null, KG_SMALL, '500g', { hindi: 'Lobia' }),
      weight('dry-peas', 'Dried Green Peas', '🟢', null, KG_SMALL, '500g', { hindi: 'Sukhi Matar' }),
      weight('soya-chunks', 'Soya Chunks', '🫘', ['Nutrela', 'Patanjali', LOOSE], ['200g', '500g', '1kg'], '200g', { hindi: 'Soya Badi' }),
    ],
  },

  {
    id: 'oil',
    name: 'Oil & Ghee',
    icon: '🛢️',
    color: '#FCEBD0',
    section: 'Everyday Staples',
    items: [
      volume('mustard-oil', 'Mustard Oil', '🛢️', ['Fortune', 'Dhara', 'Patanjali', 'Emami Healthy and Tasty', 'P Mark', 'Kachi Ghani', 'Engine', LOOSE], L_OIL, '1L', { hindi: 'Sarson ka Tel', popular: true }),
      volume('sunflower-oil', 'Sunflower Oil', '🛢️', ['Fortune', 'Sundrop', 'Saffola', 'Gemini', 'Freedom'], L_OIL, '1L', { popular: true }),
      volume('groundnut-oil', 'Groundnut Oil', '🛢️', ['Fortune', 'Dhara', 'Gokul', 'Postman'], L_OIL, '1L', { hindi: 'Mungfali Tel' }),
      volume('soybean-oil', 'Soybean Oil', '🛢️', ['Fortune', 'Sundrop', 'Ruchi Gold', 'Nature Fresh'], L_OIL, '1L'),
      volume('rice-bran-oil', 'Rice Bran Oil', '🛢️', ['Fortune', 'Patanjali', 'Dhara'], ['500ml', '1L', '5L'], '1L'),
      volume('olive-oil', 'Olive Oil', '🫒', ['Figaro', 'Del Monte', 'Saffola'], ['250ml', '500ml', '1L'], '500ml'),
      volume('coconut-oil', 'Coconut Oil', '🥥', ['Parachute', 'Fortune', 'Patanjali'], ['200ml', '500ml', '1L'], '500ml'),
      volume('ghee', 'Ghee', '🧈', ['Amul', 'Patanjali', 'Mother Dairy', 'Nestle Everyday', 'Gowardhan', 'Nandini', 'Aashirvaad Svasti', 'GRB', 'Local / Homemade'], ['200ml', '500ml', '1L'], '500ml', {
        hindi: 'Ghee',
        notes: 'Some regional tins are labelled in kg. Consider a unit toggle later.',
      }),
      volume('vanaspati', 'Vanaspati (Dalda)', '🧈', ['Dalda', 'Gagan', LOOSE], ['500ml', '1L', '2L'], '1L'),
    ],
  },

  {
    id: 'spices',
    name: 'Spices',
    icon: '🌶️',
    color: '#FBE1DE',
    section: 'Everyday Staples',
    items: [
      weight('turmeric-powder', 'Turmeric Powder', '🌶️', SPICE_BRANDS, G_SPICE, '100g', { hindi: 'Haldi', popular: true }),
      weight('red-chilli-powder', 'Red Chilli Powder', '🌶️', SPICE_BRANDS, G_SPICE, '100g', { hindi: 'Lal Mirch', popular: true }),
      weight('coriander-powder', 'Coriander Powder', '🌿', SPICE_BRANDS, G_SPICE, '100g', { hindi: 'Dhaniya Powder' }),
      weight('garam-masala', 'Garam Masala', '🌶️', SPICE_BRANDS, ['50g', '100g', '200g'], '100g'),
      weight('cumin-seeds', 'Cumin Seeds', '🌿', SPICE_BRANDS, ['50g', '100g', '250g'], '100g', { hindi: 'Jeera' }),
      weight('mustard-seeds', 'Mustard Seeds', '🌿', null, ['50g', '100g', '250g'], '100g', { hindi: 'Rai' }),
      weight('black-pepper', 'Black Pepper', '⚫', ['MDH', 'Everest', LOOSE], ['50g', '100g'], '50g', { hindi: 'Kali Mirch' }),
      weight('kashmiri-chilli', 'Kashmiri Chilli Powder', '🌶️', SPICE_BRANDS, G_SPICE, '100g', { hindi: 'Kashmiri Mirch' }),
      weight('amchur', 'Dry Mango Powder', '🥭', SPICE_BRANDS, ['50g', '100g', '200g'], '100g', { hindi: 'Amchur' }),
      weight('hing', 'Asafoetida', '🌿', ['LG', 'Vandevi', 'Patanjali'], G_RARE, '25g', { hindi: 'Hing' }),
      weight('ajwain', 'Carom Seeds', '🌿', SPICE_BRANDS, ['50g', '100g', '200g'], '50g', { hindi: 'Ajwain' }),
      weight('fennel-seeds', 'Fennel Seeds', '🌿', SPICE_BRANDS, ['50g', '100g', '250g'], '100g', { hindi: 'Saunf' }),
      weight('green-cardamom', 'Green Cardamom', '🌿', SPICE_BRANDS, G_RARE, '25g', { hindi: 'Elaichi' }),
      weight('cloves', 'Cloves', '🌿', SPICE_BRANDS, G_RARE, '25g', { hindi: 'Laung' }),
      weight('cinnamon', 'Cinnamon', '🌿', SPICE_BRANDS, ['25g', '50g', '100g'], '50g', { hindi: 'Dalchini' }),
      weight('bay-leaf', 'Bay Leaf', '🍃', SPICE_BRANDS, ['25g', '50g', '100g'], '25g', { hindi: 'Tej Patta' }),
      weight('kasuri-methi', 'Kasuri Methi', '🍃', SPICE_BRANDS, ['25g', '50g', '100g'], '50g'),
      weight('chaat-masala', 'Chaat Masala', '🌶️', SPICE_BRANDS, ['50g', '100g', '200g'], '100g'),
      weight('sabzi-masala', 'Sabzi Masala', '🌶️', SPICE_BRANDS, ['50g', '100g', '200g'], '100g'),
      weight('chole-masala', 'Chole Masala', '🌶️', SPICE_BRANDS, ['50g', '100g', '200g'], '100g'),
      weight('kitchen-king', 'Kitchen King Masala', '🌶️', ['MDH', 'Everest', 'Catch'], ['50g', '100g', '200g'], '100g'),
      weight('pav-bhaji-masala', 'Pav Bhaji Masala', '🍛', ['Everest', 'MDH', 'Catch', 'Badshah'], ['50g', '100g'], '100g'),
      weight('biryani-masala', 'Biryani Masala', '🍛', ['Everest', 'MDH', 'Shan', 'Aachi'], ['50g', '100g'], '50g'),
      weight('sambhar-masala', 'Sambhar Masala', '🍛', ['MTR', 'Everest', 'Aachi', 'Eastern', 'Sakthi'], ['50g', '100g', '200g'], '100g'),
      weight('red-chilli-whole', 'Whole Red Chilli', '🌶️', SPICE_BRANDS, G_SPICE, '100g', { hindi: 'Sabut Lal Mirch' }),
    ],
  },

  {
    id: 'salt',
    name: 'Salt',
    icon: '🧂',
    color: '#EFE9DC',
    section: 'Everyday Staples',
    items: [
      weight('iodised-salt', 'Iodised Salt', '🧂', ['Tata', 'Annapurna', 'Aashirvaad', 'Catch', 'Patanjali', 'Nirma Shudh'], ['500g', '1kg', '2kg'], '1kg', { hindi: 'Namak', popular: true }),
      weight('rock-salt', 'Rock Salt', '🧂', ['Catch', 'Patanjali', LOOSE], ['500g', '1kg'], '500g', { hindi: 'Sendha Namak', notes: 'Used for fasting days.' }),
      weight('black-salt', 'Black Salt', '🧂', ['Catch', 'Patanjali', LOOSE], ['100g', '200g', '500g'], '200g', { hindi: 'Kala Namak' }),
    ],
  },

  {
    id: 'sugar',
    name: 'Sugar & Jaggery',
    icon: '🍬',
    color: '#F5EFE3',
    section: 'Everyday Staples',
    items: [
      weight('white-sugar', 'Sugar', '🍬', ['Madhur', 'Dhampur', 'Uttam', 'Trust', LOOSE], ['1kg', '2kg', '5kg', '10kg'], '5kg', { hindi: 'Chini', popular: true }),
      weight('brown-sugar', 'Brown Sugar', '🍬', ['Madhur', 'Dhampur', LOOSE], ['500g', '1kg'], '500g'),
      weight('jaggery', 'Jaggery', '🟤', [LOOSE, 'Patanjali'], KG_STD, '1kg', { hindi: 'Gud' }),
      weight('mishri', 'Mishri (Rock Sugar)', '🍬', null, ['250g', '500g', '1kg'], '500g', { hindi: 'Mishri' }),
      weight('bura-sugar', 'Powdered Sugar', '🍬', null, ['500g', '1kg'], '500g', { hindi: 'Bura' }),
    ],
  },

  // ======================= BREAKFAST & DAIRY =======================
  // ======================= FRESH FRUITS & VEGETABLES =======================
  {
    id: 'fruits-vegetables',
    name: 'Fruits & Vegetables',
    icon: '🥬',
    color: '#E3F2D9',
    section: 'Fresh Fruits & Vegetables',
    items: [
      weight('onion', 'Onion', '🧅', null, KG_STD, '1kg', { hindi: 'Pyaz', popular: true }),
      weight('potato', 'Potato', '🥔', null, KG_STD, '2kg', { hindi: 'Aloo', popular: true }),
      weight('tomato', 'Tomato', '🍅', null, KG_SMALL, '1kg', { hindi: 'Tamatar', popular: true }),
      weight('ginger', 'Ginger', '🫚', null, ['100g', '250g', '500g'], '250g', { hindi: 'Adrak' }),
      weight('garlic', 'Garlic', '🧄', null, ['100g', '250g', '500g'], '250g', { hindi: 'Lehsun' }),
      weight('green-chilli', 'Green Chilli', '🌶️', null, ['100g', '250g', '500g'], '100g', { hindi: 'Hari Mirch' }),
      count('lemon', 'Lemon', '🍋', null, ['4 pcs', '6 pcs', '12 pcs'], '6 pcs', { hindi: 'Nimbu' }),
      count('coriander-leaves', 'Coriander Leaves', '🌿', null, ['1 bunch', '2 bunches'], '1 bunch', { hindi: 'Hara Dhaniya' }),
      weight('carrot', 'Carrot', '🥕', null, KG_SMALL, '500g', { hindi: 'Gajar' }),
      count('cauliflower', 'Cauliflower', '🥦', null, ['1 pc', '2 pcs'], '1 pc', { hindi: 'Gobhi' }),
      count('banana', 'Banana', '🍌', null, ['6 pcs', '12 pcs'], '12 pcs', { hindi: 'Kela' }),
      weight('apple', 'Apple', '🍎', null, KG_SMALL, '1kg', { hindi: 'Seb' }),
    ],
  },

  {
    id: 'tea-coffee',
    name: 'Tea & Coffee',
    icon: '☕',
    color: '#E6DED3',
    section: 'Breakfast & Dairy',
    items: [
      weight('tea-leaf', 'Tea Powder', '🍵', ['Tata Tea', 'Red Label', 'Taj Mahal', 'Wagh Bakri', 'Society', 'Brooke Bond', 'Tata Tea Gold', 'Lipton', 'Girnar', LOOSE], ['100g', '250g', '500g', '1kg'], '250g', { hindi: 'Chai Patti', popular: true }),
      count('green-tea', 'Green Tea (Bags)', '🍵', ['Lipton', 'Tetley', 'Organic India', 'Twinings'], ['25 bags', '50 bags', '100 bags'], '25 bags'),
      weight('instant-coffee', 'Instant Coffee', '☕', ['Nescafe', 'Bru', 'Continental', 'Sunrise', 'Davidoff', 'Sleepy Owl'], ['50g', '100g', '200g'], '100g'),
      weight('filter-coffee', 'Filter Coffee Powder', '☕', ['Bru', 'Continental', LOOSE], ['100g', '250g', '500g'], '250g'),
      weight('chai-masala', 'Chai Masala', '🌿', ['Everest', 'MDH', 'Catch'], ['25g', '50g', '100g'], '50g'),
      count('tea-bags', 'Tea Bags', '🍵', ['Tata Tea', 'Red Label', 'Lipton', 'Taj Mahal', 'Tetley'], ['25 bags', '50 bags', '100 bags'], '25 bags'),
    ],
  },

  {
    id: 'milk-dairy',
    name: 'Milk & Dairy',
    icon: '🥛',
    color: '#EAF2F8',
    section: 'Breakfast & Dairy',
    items: [
      volume('milk', 'Milk', '🥛', DAIRY_BRANDS, ['500ml', '1L', '2L'], '1L', { hindi: 'Doodh', popular: true }),
      weight('paneer', 'Paneer', '🧀', DAIRY_BRANDS, ['200g', '500g', '1kg'], '200g'),
      weight('curd', 'Curd', '🥣', DAIRY_BRANDS, ['200g', '400g', '1kg'], '400g', { hindi: 'Dahi' }),
      volume('buttermilk', 'Buttermilk', '🥛', ['Amul', 'Mother Dairy', 'Verka'], ['200ml', '500ml', '1L'], '500ml', { hindi: 'Chaas' }),
      weight('butter', 'Butter', '🧈', ['Amul', 'Mother Dairy', 'Britannia', 'Nandini'], ['100g', '200g', '500g'], '100g', { hindi: 'Makhan' }),
      weight('cheese', 'Cheese', '🧀', ['Amul', 'Britannia', 'Mother Dairy', 'Go Cheese', 'Milky Mist'], ['100g', '200g', '400g'], '200g'),
      count('eggs', 'Eggs', '🥚', null, ['6 pcs', '12 pcs', '30 pcs'], '12 pcs', { hindi: 'Anda', popular: true }),
      weight('milk-powder', 'Milk Powder', '🥛', ['Amul', 'Nestle Everyday'], ['200g', '500g', '1kg'], '500g'),
      volume('fresh-cream', 'Fresh Cream', '🥛', ['Amul', 'Mother Dairy', 'Nestle Everyday', 'Milky Mist'], ['200ml', '250ml', '1L'], '250ml', { hindi: 'Malai' }),
    ],
  },

  {
    id: 'bread',
    name: 'Bread & Bakery',
    icon: '🍞',
    color: '#F6E9D8',
    section: 'Breakfast & Dairy',
    items: [
      count('white-bread', 'White Bread', '🍞', ['Britannia', 'Modern', 'Harvest Gold', 'English Oven', 'Wibs', 'Local Bakery'], ['1 pack', '2 packs', '3 packs'], '1 pack', { popular: true }),
      count('brown-bread', 'Brown Bread', '🍞', ['Britannia', 'Modern', 'Harvest Gold', 'English Oven'], ['1 pack', '2 packs'], '1 pack'),
      count('pav', 'Pav', '🥖', ['Britannia', 'Modern', 'Local Bakery'], ['6 pcs', '12 pcs'], '6 pcs'),
      count('burger-buns', 'Burger Buns', '🍔', ['Britannia', 'Modern', 'Local Bakery'], ['4 pcs', '6 pcs'], '6 pcs'),
      count('rusk', 'Rusk (Toast)', '🍞', ['Britannia', 'Parle', 'Local Bakery'], ['1 pack', '2 packs', '4 packs'], '1 pack'),
      count('cake-rusk', 'Cake Rusk', '🍞', ['Britannia', 'Local Bakery'], ['1 pack', '2 packs'], '1 pack'),
    ],
  },

  {
    id: 'breakfast',
    name: 'Breakfast',
    icon: '🥣',
    color: '#FDF1DE',
    section: 'Breakfast & Dairy',
    items: [
      weight('cornflakes', 'Cornflakes', '🥣', ["Kellogg's", "Bagrry's", 'Saffola'], ['250g', '500g', '875g'], '500g'),
      weight('oats', 'Oats', '🥣', ['Quaker', 'Saffola', "Kellogg's", "Bagrry's"], ['400g', '1kg'], '400g'),
      weight('muesli', 'Muesli', '🥣', ["Kellogg's", 'Saffola', "Bagrry's"], ['250g', '500g'], '500g'),
      weight('vermicelli', 'Vermicelli', '🍜', ['Bambino', 'Anil', 'MTR', 'Roasted Seviyan', LOOSE], ['200g', '500g'], '200g', { hindi: 'Seviyan' }),
      weight('custard-powder', 'Custard Powder', '🍮', ['Weikfield', 'Brown & Polson'], ['100g', '200g', '500g'], '200g'),
      weight('chocos', 'Chocos', '🥣', ["Kellogg's Chocos", 'Saffola', "Bagrry's"], ['250g', '375g', '700g'], '375g'),
    ],
  },

  // ======================= SNACKS & MORE =======================
  {
    id: 'biscuits-cookies',
    name: 'Biscuits & Cookies',
    icon: '🍪',
    color: '#F2E2C8',
    section: 'Snacks & More',
    items: [
      count('glucose-biscuits', 'Glucose Biscuits', '🍪', ['Parle-G', 'Britannia Tiger', 'Priyagold', 'Sunfeast', 'Parle-G Gold'], PACKS, '2 packs', { popular: true }),
      count('marie-biscuits', 'Marie Biscuits', '🍪', ['Britannia Marie Gold', 'Parle Marie', 'Sunfeast Marie Light'], PACKS, '1 pack'),
      count('cream-biscuits', 'Cream Biscuits', '🍪', ['Oreo', 'Britannia Bourbon', 'Parle Hide & Seek', 'Sunfeast Dark Fantasy'], PACKS, '1 pack'),
      count('cookies', 'Cookies', '🍪', ['Britannia Good Day', 'Unibic', "Sunfeast Mom's Magic", 'Parle Hide & Seek', 'Cremica'], PACKS, '1 pack'),
      count('digestive-biscuits', 'Digestive Biscuits', '🍪', ['Britannia NutriChoice', 'Sunfeast Farmlite', "McVitie's"], ['1 pack', '2 packs'], '1 pack'),
      count('salted-crackers', 'Salted Crackers', '🍘', ['Parle Monaco', 'Britannia 50-50', 'Parle Krackjack'], PACKS, '1 pack'),
    ],
  },

  {
    id: 'snacks',
    name: 'Snacks',
    icon: '🍟',
    color: '#FBE6D4',
    section: 'Snacks & More',
    items: [
      count('instant-noodles', 'Instant Noodles', '🍜', ['Maggi', 'Yippee', 'Top Ramen', 'Knorr', "Ching's Secret", 'Wai Wai', 'Sunfeast Yippee'], ['1 pack', '2 packs', '6 packs', '12 packs'], '2 packs', { popular: true }),
      count('potato-chips', 'Potato Chips', '🍟', ["Lay's", 'Uncle Chipps', 'Bingo', 'Balaji', 'Pringles', "Haldiram's"], ['1 pack', '2 packs', '5 packs'], '2 packs'),
      count('corn-puffs', 'Corn Puffs', '🍿', ['Kurkure', 'Cheetos', 'Bingo Mad Angles'], ['1 pack', '2 packs', '5 packs'], '2 packs'),
      weight('bhujia-namkeen', 'Bhujia & Namkeen', '🥨', ["Haldiram's", 'Bikaji', 'Bikano', 'Balaji', 'Bikanervala', LOOSE], ['200g', '400g', '1kg'], '400g'),
      weight('roasted-chana', 'Roasted Chana', '🥜', null, ['200g', '500g'], '200g', { hindi: 'Bhuna Chana' }),
      count('popcorn', 'Popcorn', '🍿', ['ACT II', LOOSE], ['1 pack', '3 packs'], '1 pack'),
      weight('pasta', 'Pasta / Macaroni', '🍝', ['Maggi', 'Del Monte', LOOSE], ['200g', '500g', '1kg'], '500g'),
      count('nachos', 'Nachos', '🌽', ['Doritos', 'Cornitos', 'Bingo'], PACKS, '2 packs'),
      count('khakhra', 'Khakhra', '🫓', ['Induben', 'Tasty Khakhra', LOOSE], PACKS, '1 pack'),
    ],
  },

  {
    id: 'dry-fruits',
    name: 'Dry Fruits',
    icon: '🥜',
    color: '#F1E4D0',
    section: 'Snacks & More',
    items: [
      weight('almonds', 'Almonds', '🥜', NUT_BRANDS, G_NUTS, '250g', { hindi: 'Badam', popular: true }),
      weight('cashews', 'Cashews', '🥜', NUT_BRANDS, G_NUTS, '250g', { hindi: 'Kaju' }),
      weight('raisins', 'Raisins', '🍇', NUT_BRANDS, G_NUTS, '250g', { hindi: 'Kishmish' }),
      weight('walnuts', 'Walnut Kernels', '🥜', NUT_BRANDS, G_NUTS, '250g', { hindi: 'Akhrot' }),
      weight('pistachios', 'Pistachios', '🥜', NUT_BRANDS, G_NUTS, '250g', { hindi: 'Pista' }),
      weight('dates', 'Dates', '🌴', NUT_BRANDS, G_NUTS, '500g', { hindi: 'Khajoor' }),
      weight('figs', 'Dried Figs', '🥜', NUT_BRANDS, G_NUTS, '250g', { hindi: 'Anjeer' }),
      weight('makhana', 'Makhana (Fox Nuts)', '⚪', NUT_BRANDS, ['100g', '250g', '500g'], '250g'),
      weight('peanuts', 'Peanuts', '🥜', null, ['250g', '500g', '1kg'], '500g', { hindi: 'Moongfali' }),
      weight('mixed-dry-fruits', 'Mixed Dry Fruits', '🥜', NUT_BRANDS, G_NUTS, '250g'),
    ],
  },

  {
    id: 'sauces-spreads',
    name: 'Sauces & Spreads',
    icon: '🍯',
    color: '#F8E3D8',
    section: 'Snacks & More',
    items: [
      weight('tomato-ketchup', 'Tomato Ketchup', '🍅', ['Kissan', 'Maggi', 'Del Monte', 'Veeba', 'Heinz', 'Cremica'], ['200g', '500g', '1kg'], '500g', { popular: true }),
      volume('soya-sauce', 'Soya Sauce', '🍶', ["Ching's", 'Veeba', LOOSE], ['100ml', '200ml', '500ml'], '200ml'),
      weight('chilli-sauce', 'Chilli Sauce', '🌶️', ["Ching's Secret", 'Maggi', 'Veeba'], ['100g', '200g', '500g'], '200g'),
      weight('mayonnaise', 'Mayonnaise', '🥫', ['Veeba', 'Funfoods', 'Dr. Oetker'], ['250g', '500g'], '250g'),
      weight('jam', 'Fruit Jam', '🍓', ['Kissan', "Mala's", 'Tops', 'Cremica'], ['200g', '500g'], '500g'),
      weight('peanut-butter', 'Peanut Butter', '🥜', ['Sundrop', 'Pintola', 'MyFitness'], ['200g', '400g', '1kg'], '400g'),
      weight('honey', 'Honey', '🍯', ['Dabur', 'Patanjali', 'Saffola', 'Apis', 'Zandu'], ['100g', '250g', '500g'], '250g', { hindi: 'Shahad' }),
      volume('vinegar', 'Vinegar', '🍶', ['Tops', LOOSE], ['200ml', '500ml'], '500ml', { hindi: 'Sirka' }),
      weight('schezwan-sauce', 'Schezwan Sauce', '🌶️', ["Ching's Secret", 'Maggi', 'Veeba', 'Funfoods'], ['200g', '250g', '1kg'], '250g'),
    ],
  },

  {
    id: 'pickles-papad',
    name: 'Pickles & Papad',
    icon: '🥒',
    color: '#E9F0DC',
    section: 'Snacks & More',
    items: [
      weight('mango-pickle', 'Mango Pickle', '🥭', ["Mother's Recipe", 'Priya', 'Patanjali', "Nilon's", 'Bedekar', 'Local / Homemade'], ['200g', '500g', '1kg'], '500g', { hindi: 'Aam ka Achar' }),
      weight('mixed-pickle', 'Mixed Pickle', '🥒', ["Mother's Recipe", 'Priya', 'Patanjali', 'Local / Homemade'], ['200g', '500g', '1kg'], '500g', { hindi: 'Mixed Achar' }),
      weight('lime-pickle', 'Lime Pickle', '🍋', ["Mother's Recipe", 'Priya', 'Patanjali', 'Local / Homemade'], ['200g', '500g', '1kg'], '500g', { hindi: 'Nimbu ka Achar' }),
      weight('papad', 'Papad', '🫓', ['Lijjat', "Haldiram's", 'Bikaji', 'Ganesh', LOOSE], ['200g', '500g'], '200g'),
    ],
  },

  // ======================= HOME & PERSONAL =======================
  // ======================= DRINKS & INSTANT FOOD =======================
  {
    id: 'beverages',
    name: 'Cold Drinks & Juices',
    icon: '🥤',
    color: '#E3F0FA',
    section: 'Drinks & Instant Food',
    items: [
      volume('cold-drink', 'Cold Drink', '🥤', ['Coca-Cola', 'Pepsi', 'Thums Up', 'Sprite', 'Limca', 'Fanta', 'Mountain Dew', '7Up', 'Campa Cola'], ['250ml', '750ml', '1.25L', '2.25L'], '2.25L', { popular: true }),
      volume('fruit-juice', 'Fruit Juice', '🧃', ['Real', 'Tropicana', 'Paper Boat', 'B Natural', 'Maaza', 'Frooti', 'Slice'], ['200ml', '600ml', '1L'], '1L'),
      weight('health-drink', 'Health Drink', '🥛', ['Bournvita', 'Horlicks', 'Boost', 'Complan', 'Protinex', 'Milo'], ['200g', '500g', '1kg'], '500g'),
      count('energy-drink', 'Energy Drink', '⚡', ['Red Bull', 'Monster', 'Sting', 'Hell'], ['1 can', '4 cans', '6 cans'], '1 can'),
      volume('packaged-water', 'Packaged Water', '💧', ['Bisleri', 'Kinley', 'Aquafina', 'Bailley', 'Himalayan'], ['500ml', '1L', '2L', '5L', '20L'], '1L'),
      volume('squash-sharbat', 'Squash & Sharbat', '🍹', ['Rooh Afza', 'Rasna', 'Kissan', 'Tang', 'Dabur Hajmola'], ['500ml', '750ml', '1L'], '750ml'),
      volume('soda', 'Soda', '🫧', ['Kinley', 'Bisleri', 'Schweppes', 'Duke'], ['600ml', '750ml', '1.25L'], '750ml'),
      volume('lassi-milkshake', 'Lassi & Milkshake', '🥤', ['Amul Kool', 'Amul Lassi', 'Mother Dairy', 'Hershey\'s', 'Sofit'], ['180ml', '200ml', '1L'], '200ml'),
    ],
  },

  {
    id: 'instant-food',
    name: 'Instant & Ready to Cook',
    icon: '🍜',
    color: '#FDEBD3',
    section: 'Drinks & Instant Food',
    items: [
      count('ready-to-eat', 'Ready to Eat Meals', '🍛', ['MTR', "Haldiram's", 'Gits', 'ITC Kitchens of India', 'Tata Sampann'], PACKS, '2 packs'),
      count('instant-soup', 'Instant Soup', '🍲', ['Knorr', 'Maggi', "Ching's Secret"], PACKS, '2 packs'),
      count('cup-noodles', 'Cup Noodles', '🍜', ['Maggi', 'Yippee', "Ching's Secret", 'Knorr'], ['1 cup', '2 cups', '4 cups'], '2 cups'),
      weight('idli-dosa-mix', 'Idli / Dosa Mix', '🥞', ['MTR', 'Gits', 'iD Fresh', 'Aashirvaad'], ['200g', '500g', '1kg'], '500g'),
      weight('gulab-jamun-mix', 'Gulab Jamun Mix', '🍡', ['Gits', 'MTR', "Haldiram's", 'Aashirvaad'], ['100g', '200g', '500g'], '200g'),
      weight('poha-upma-mix', 'Poha / Upma Mix', '🥣', ['MTR', 'Saffola', "Haldiram's", 'Gits'], ['160g', '500g'], '160g'),
      weight('baking-soda', 'Baking Soda', '🧁', ['Weikfield', 'Dr. Oetker', 'Tata', LOOSE], ['100g', '200g'], '100g', { hindi: 'Meetha Soda' }),
      weight('baking-powder', 'Baking Powder', '🧁', ['Weikfield', 'Dr. Oetker', 'Bakersville'], ['50g', '100g'], '100g'),
      weight('cocoa-powder', 'Cocoa Powder', '🍫', ["Hershey's", 'Cadbury', 'Weikfield', 'Bakersville'], ['50g', '150g', '250g'], '150g'),
      weight('cornflour', 'Cornflour', '🌽', ['Weikfield', 'Brown & Polson', LOOSE], ['100g', '500g'], '100g'),
    ],
  },

  {
    id: 'frozen',
    name: 'Frozen & Ice Cream',
    icon: '🍨',
    color: '#E1F1F8',
    section: 'Drinks & Instant Food',
    items: [
      volume('ice-cream', 'Ice Cream', '🍨', ['Amul', "Kwality Wall's", 'Mother Dairy', 'Vadilal', 'Havmor', 'Baskin Robbins', 'Cream Bell'], ['100ml', '500ml', '700ml', '1L'], '700ml', { popular: true }),
      weight('frozen-peas', 'Frozen Peas', '🫛', ['Safal', 'McCain', 'Sumeru', LOOSE], ['200g', '500g', '1kg'], '500g', { hindi: 'Matar' }),
      weight('french-fries', 'French Fries', '🍟', ['McCain', 'Safal', 'Sumeru'], ['420g', '750g', '1.5kg'], '420g'),
      weight('frozen-snacks', 'Frozen Snacks', '🍗', ['McCain', 'Sumeru', 'ITC Master Chef', 'Godrej Yummiez', 'Prasuma'], ['250g', '400g', '1kg'], '400g', { notes: 'Nuggets, tikki, momos and the like.' }),
      count('frozen-paratha', 'Frozen Paratha', '🫓', ["Haldiram's", 'Sumeru', 'iD Fresh', 'ITC Master Chef'], PACKS, '1 pack'),
    ],
  },

  {
    id: 'chocolates-sweets',
    name: 'Chocolates & Sweets',
    icon: '🍫',
    color: '#F6E3E8',
    section: 'Snacks & More',
    items: [
      count('chocolate-bar', 'Chocolate Bar', '🍫', ['Cadbury Dairy Milk', 'KitKat', '5 Star', 'Munch', 'Perk', 'Amul', 'Snickers', 'Galaxy'], ['1 pc', '2 pcs', '5 pcs'], '2 pcs', { popular: true }),
      count('premium-chocolate', 'Premium Chocolate', '🍫', ['Cadbury Silk', 'Amul Dark', 'Bournville', 'Lindt', 'Ferrero Rocher'], ['1 pc', '2 pcs', '1 box'], '1 pc'),
      count('toffee-candy', 'Toffee & Candy', '🍬', ['Alpenliebe', 'Eclairs', 'Pulse', 'Mango Bite', 'Kopiko', 'Melody'], ['1 pack', '2 packs'], '1 pack'),
      count('mints-gum', 'Mints & Chewing Gum', '🍬', ['Center Fresh', 'Mentos', 'Happydent', 'Polo', 'Orbit'], ['1 pack', '2 packs', '5 packs'], '2 packs'),
      weight('mithai-tin', 'Rasgulla / Gulab Jamun Tin', '🍡', ["Haldiram's", 'Bikano', 'Bikaji', 'Gits'], ['500g', '1kg'], '1kg'),
      weight('soan-papdi', 'Soan Papdi', '🍰', ["Haldiram's", 'Bikano', 'Bikaji', LOOSE], ['250g', '500g', '1kg'], '500g'),
      weight('chikki', 'Chikki', '🥜', ["Haldiram's", 'Maganlal', LOOSE], ['100g', '200g', '500g'], '200g', { hindi: 'Gajak / Chikki' }),
    ],
  },

  {
    id: 'household',
    name: 'Cleaning & Household',
    icon: '🧼',
    color: '#E4F1F2',
    section: 'Home & Personal',
    items: [
      weight('detergent-powder', 'Detergent Powder', '🧺', ['Surf Excel', 'Ariel', 'Tide', 'Wheel', 'Rin', 'Ghadi', 'Nirma', 'Henko', 'Fena'], ['500g', '1kg', '2kg', '4kg'], '1kg', { popular: true }),
      volume('detergent-liquid', 'Liquid Detergent', '🧴', ['Surf Excel', 'Ariel', 'Tide', 'Rin', 'Wheel', 'Genteel'], ['500ml', '1L', '2L'], '1L'),
      count('dishwash-bar', 'Dishwash Bar', '🧼', ['Vim', 'Exo', 'Pril', 'Pitambari', 'Nirma'], ['1 pc', '3 pcs', '6 pcs'], '3 pcs'),
      volume('dishwash-liquid', 'Dishwash Liquid', '🧴', ['Vim', 'Pril', 'Exo'], ['250ml', '500ml', '1L'], '500ml'),
      volume('floor-cleaner', 'Floor Cleaner', '🧹', ['Lizol', 'Domex', 'Mr Muscle', 'Harpic', 'Godrej Protekt'], ['500ml', '1L', '2L'], '1L'),
      volume('toilet-cleaner', 'Toilet Cleaner', '🚽', ['Harpic', 'Domex'], ['500ml', '1L'], '500ml'),
      volume('phenyl', 'Phenyl', '🧴', null, ['500ml', '1L', '5L'], '1L'),
      count('detergent-bar', 'Detergent Bar', '🧼', ['Rin', 'Wheel', 'Surf Excel', 'Nirma', 'Ghadi'], ['1 pc', '4 pcs', '6 pcs'], '4 pcs'),
      volume('fabric-conditioner', 'Fabric Conditioner', '🧴', ['Comfort', 'Surf Excel Matic', 'Lenor'], ['200ml', '860ml', '2L'], '860ml'),
      volume('glass-cleaner', 'Glass Cleaner', '🧴', ['Colin', 'Mr Muscle', 'Godrej Protekt'], ['250ml', '500ml'], '500ml'),
      volume('handwash', 'Handwash', '🧼', ['Dettol', 'Lifebuoy', 'Savlon'], ['200ml', '500ml', '1L'], '200ml'),
      count('garbage-bags', 'Garbage Bags', '🛍️', null, ['1 pack', '3 packs'], '1 pack'),
      count('agarbatti', 'Agarbatti (Incense)', '🪔', ['Cycle', 'Mangaldeep', 'Zed Black', 'Patanjali', 'Hem', 'Moksh'], ['1 pack', '3 packs', '6 packs'], '1 pack'),
      count('matchbox', 'Matchbox', '🔥', ['Ship', 'Homelite'], ['1 pack', '5 packs'], '1 pack'),
    ],
  },

  {
    id: 'personal-care',
    name: 'Personal Care',
    icon: '🧴',
    color: '#F3E4EE',
    section: 'Home & Personal',
    items: [
      count('bathing-soap', 'Bathing Soap', '🧼', ['Lux', 'Lifebuoy', 'Dettol', 'Dove', 'Santoor', 'Cinthol', 'Pears', 'Godrej No.1', 'Vivel', 'Medimix', 'Mysore Sandal', 'Hamam', 'Patanjali'], ['1 pc', '3 pcs', '6 pcs'], '3 pcs', { popular: true }),
      volume('shampoo', 'Shampoo', '🧴', ['Clinic Plus', 'Head & Shoulders', 'Pantene', 'Dove', 'Sunsilk', 'Tresemme', "L'Oreal", 'Himalaya', 'Meera', 'Patanjali'], ['80ml', '180ml', '340ml', '650ml'], '180ml'),
      weight('toothpaste', 'Toothpaste', '🪥', ['Colgate', 'Pepsodent', 'Dabur Red', 'Closeup', 'Patanjali Dant Kanti', 'Sensodyne', 'Vicco', 'Meswak', 'Himalaya'], ['100g', '200g', '300g'], '200g', { popular: true }),
      count('toothbrush', 'Toothbrush', '🪥', ['Colgate', 'Oral-B', LOOSE], ['1 pc', '2 pcs', '4 pcs'], '1 pc'),
      volume('hair-oil', 'Hair Oil', '🧴', ['Parachute', 'Dabur Amla', 'Bajaj Almond Drops', 'Navratna', 'Kesh King', 'Hair & Care', 'Indulekha', 'Patanjali'], ['100ml', '200ml', '500ml'], '200ml'),
      weight('talcum-powder', 'Talcum Powder', '🧴', ['Ponds', 'Nycil', 'Navratna', 'Yardley', 'Cinthol', LOOSE], ['100g', '200g'], '100g'),
      count('sanitary-pads', 'Sanitary Pads', '🩷', ['Whisper', 'Stayfree', 'Sofy', 'Carefree', 'Nua'], ['1 pack', '2 packs', '3 packs'], '1 pack'),
      weight('face-wash', 'Face Wash', '🧴', ['Himalaya', 'Garnier', 'Nivea', 'Ponds', 'Mamaearth', 'Clean & Clear', 'Lakme'], ['50g', '100g'], '100g'),
      volume('deodorant', 'Deodorant', '🧴', ['Fogg', 'Axe', 'Nivea', 'Park Avenue', 'Wild Stone', 'Engage'], ['120ml', '150ml'], '150ml'),
      weight('shaving-cream', 'Shaving Cream / Foam', '🪒', ['Gillette', 'Old Spice', 'Park Avenue', 'Nivea Men'], ['70g', '200g', '418g'], '70g'),
      count('razor', 'Razor & Blades', '🪒', ['Gillette', 'Laser', 'Supermax', 'Bombay Shaving Co'], ['1 pc', '1 pack', '2 packs'], '1 pack'),
      volume('body-lotion', 'Body Lotion', '🧴', ['Vaseline', 'Nivea', 'Parachute Advansed', 'Himalaya', 'Ponds'], ['100ml', '200ml', '400ml'], '200ml'),
      weight('cold-cream', 'Cold Cream', '🧴', ['Ponds', 'Boroplus', 'Nivea', 'Himalaya', 'Lakme'], ['50g', '100g', '200g'], '100g'),
      count('hair-dye', 'Hair Colour', '🧴', ['Godrej Expert', 'Garnier', 'Indica', "L'Oreal", 'Streax'], ['1 pack', '2 packs'], '1 pack'),
      volume('mouthwash', 'Mouthwash', '🧴', ['Listerine', 'Colgate Plax', 'Himalaya'], ['250ml', '500ml'], '250ml'),
    ],
  },
  {
    id: 'pooja',
    name: 'Pooja Needs',
    icon: '🪔',
    color: '#FBEFD9',
    section: 'Home & Personal',
    items: [
      count('diya', 'Diya', '🪔', null, ['6 pcs', '12 pcs', '24 pcs'], '12 pcs'),
      weight('camphor', 'Camphor', '🪔', ['Mangaldeep', 'Patanjali', 'Cycle', LOOSE], ['20g', '50g', '100g'], '50g', { hindi: 'Kapoor' }),
      count('dhoop', 'Dhoop Sticks', '🪔', ['Cycle', 'Zed Black', 'Mangaldeep', 'Hem'], ['1 pack', '2 packs'], '1 pack'),
      count('cotton-wicks', 'Cotton Wicks', '🪔', null, ['1 pack', '2 packs'], '1 pack', { hindi: 'Rui Batti' }),
      weight('roli-kumkum', 'Roli / Kumkum', '🙏', null, ['10g', '25g', '50g'], '25g'),
      weight('havan-samagri', 'Havan Samagri', '🔥', ['Patanjali', 'Mangaldeep', LOOSE], ['100g', '250g', '500g'], '250g'),
    ],
  },

  {
    id: 'home-utility',
    name: 'Home Needs',
    icon: '💡',
    color: '#ECEFF3',
    section: 'Home & Personal',
    items: [
      count('mosquito-repellent', 'Mosquito Repellent', '🦟', ['Good Knight', 'All Out', 'Mortein', 'Maxo'], ['1 refill', '2 refills', '1 machine + refill'], '1 refill', { popular: true }),
      count('mosquito-coil', 'Mosquito Coil', '🦟', ['Good Knight', 'Mortein', 'Tortoise', 'Maxo'], ['1 pack', '2 packs'], '1 pack'),
      volume('insect-spray', 'Insect Spray', '🪳', ['HIT', 'Mortein', 'Baygon', 'Good Knight'], ['200ml', '400ml', '625ml'], '400ml'),
      count('batteries', 'Batteries', '🔋', ['Duracell', 'Eveready', 'Panasonic', 'Nippo'], ['2 pcs', '4 pcs', '10 pcs'], '4 pcs'),
      count('led-bulb', 'LED Bulb', '💡', ['Philips', 'Syska', 'Wipro', 'Havells', 'Bajaj', 'Eveready'], ['1 pc', '2 pcs', '4 pcs'], '1 pc'),
      count('aluminium-foil', 'Aluminium Foil', '🌯', ['Freshwrapp', 'Hindalco', 'Ezee'], ['9m', '18m', '72m'], '18m'),
      count('cling-wrap', 'Cling Wrap', '🌯', ['Freshwrapp', 'Ezee'], ['30m', '100m'], '30m'),
      count('tissue-napkins', 'Tissue & Napkins', '🧻', ['Origami', 'Premier', 'Selpak', 'Paseo'], ['1 pack', '2 packs', '4 packs'], '1 pack'),
      count('toilet-roll', 'Toilet Roll', '🧻', ['Origami', 'Premier', 'Selpak', 'Paseo'], ['4 rolls', '6 rolls', '10 rolls'], '4 rolls'),
      count('scrub-pad', 'Scrub Pad', '🧽', ['Scotch-Brite', 'Gala', 'Vim', 'Spontex'], ['1 pc', '3 pcs', '6 pcs'], '3 pcs'),
      count('air-freshener', 'Air Freshener', '🌸', ['Odonil', 'Godrej aer', 'Ambi Pur', 'Air Wick'], ['1 pc', '2 pcs', '1 spray'], '1 pc'),
    ],
  },

  // ======================= BABY, HEALTH & PETS =======================
  {
    id: 'baby-care',
    name: 'Baby Care',
    icon: '🍼',
    color: '#FCE8EF',
    section: 'Baby, Health & Pets',
    items: [
      count('diapers', 'Diapers', '👶', ['Pampers', 'Huggies', 'MamyPoko', 'Himalaya', 'Teddyy'], ['1 pack', '2 packs', '1 jumbo pack'], '1 pack', { notes: 'Size goes in the note: S / M / L / XL.' }),
      count('baby-wipes', 'Baby Wipes', '👶', ['Himalaya', "Johnson's", 'Mee Mee', 'Pampers', 'Mamaearth'], ['1 pack', '2 packs', '3 packs'], '1 pack'),
      weight('baby-food', 'Baby Food', '🥣', ['Cerelac', 'Nestle Lactogen', 'Farex', 'Slurrp Farm'], ['300g', '400g', '1kg'], '300g'),
      count('baby-soap', 'Baby Soap', '👶', ["Johnson's", 'Himalaya', 'Sebamed', 'Mamaearth'], ['1 pc', '3 pcs'], '1 pc'),
      volume('baby-oil', 'Baby Oil', '👶', ["Johnson's", 'Himalaya', 'Dabur Lal Tail', 'Mamaearth'], ['100ml', '200ml', '500ml'], '200ml'),
      weight('baby-powder', 'Baby Powder', '👶', ["Johnson's", 'Himalaya', 'Mamaearth'], ['100g', '200g', '400g'], '200g'),
    ],
  },

  {
    id: 'health-wellness',
    name: 'Health & Wellness',
    icon: '💊',
    color: '#E8F0FB',
    section: 'Baby, Health & Pets',
    items: [
      weight('chyawanprash', 'Chyawanprash', '🫙', ['Dabur', 'Patanjali', 'Baidyanath', 'Zandu'], ['500g', '1kg'], '1kg'),
      weight('glucose-powder', 'Glucose Powder', '⚡', ['Glucon-D', 'Dabur Glucose', 'Patanjali'], ['125g', '500g', '1kg'], '500g'),
      count('ors', 'ORS / Electrolyte', '💧', ['Electral', 'ORSL', 'Enerzal'], ['1 pack', '5 packs', '10 packs'], '5 packs'),
      weight('pain-balm', 'Pain Balm', '🫙', ['Zandu', 'Amrutanjan', 'Vicks', 'Iodex', 'Moov'], ['8g', '25g', '50g'], '25g'),
      volume('antiseptic-liquid', 'Antiseptic Liquid', '🧴', ['Dettol', 'Savlon'], ['125ml', '250ml', '550ml'], '250ml'),
      count('bandage', 'Bandage Strips', '🩹', ['Band-Aid', 'Hansaplast'], ['1 pack', '2 packs'], '1 pack'),
      count('digestive', 'Digestive / Antacid', '💊', ['Eno', 'Hajmola', 'Pudin Hara', 'Digene'], ['1 pack', '6 sachets', '1 bottle'], '1 pack'),
      count('cough-drops', 'Cough Drops & Vapour Rub', '🍬', ['Vicks', 'Strepsils', 'Halls', 'Honitus'], ['1 pack', '2 packs'], '1 pack'),
      volume('hand-sanitizer', 'Hand Sanitizer', '🧴', ['Dettol', 'Lifebuoy', 'Savlon', 'Himalaya'], ['50ml', '200ml', '500ml'], '200ml'),
    ],
  },

  {
    id: 'pet-care',
    name: 'Pet Care',
    icon: '🐾',
    color: '#F2EBE1',
    section: 'Baby, Health & Pets',
    items: [
      weight('dog-food', 'Dog Food', '🐶', ['Pedigree', 'Drools', 'Royal Canin', 'Purepet'], ['400g', '1.2kg', '3kg', '10kg'], '1.2kg'),
      weight('cat-food', 'Cat Food', '🐱', ['Whiskas', 'Me-O', 'Drools', 'Purepet'], ['400g', '1.2kg', '3kg'], '1.2kg'),
      count('pet-treats', 'Pet Treats', '🦴', ['Pedigree Dentastix', 'Drools', 'Chip Chops', 'Gnawlers'], ['1 pack', '2 packs'], '1 pack'),
    ],
  },
];

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

export function getCategoryById(id: string): Category | undefined {
  return categories.find((c) => c.id === id);
}

export function getItemById(itemId: string): CategoryItem | undefined {
  for (const category of categories) {
    const found = category.items.find((i) => i.id === itemId);
    if (found) return found;
  }
  return undefined;
}

export function getCategoryOfItem(itemId: string): Category | undefined {
  return categories.find((c) => c.items.some((i) => i.id === itemId));
}

export function getCategoriesBySection(section: string): Category[] {
  return categories.filter((c) => c.section === section);
}

export function getTotalItemCount(): number {
  return categories.reduce((sum, c) => sum + c.items.length, 0);
}