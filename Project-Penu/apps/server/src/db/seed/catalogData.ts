/**
 * Sample catalogue for the university demo. All names, descriptions and artwork are original
 * (no Temu product data or images are used). Prices are in cents.
 */
export interface CategorySeed { name: string; icon: string; children?: { name: string; icon: string }[] }
export interface ProductSeed { title: string; emoji: string; price: number; tags: string[]; options?: Record<string, string[]>; sub?: string }

export const CATEGORIES: CategorySeed[] = [
  { name: "Women's Clothing", icon: 'shirt', children: [{ name: 'Dresses', icon: 'shirt' }, { name: 'Tops & Tees', icon: 'shirt' }] },
  { name: "Men's Clothing", icon: 'shirt', children: [{ name: 'Hoodies & Sweatshirts', icon: 'shirt' }, { name: 'Shirts', icon: 'shirt' }] },
  { name: 'Home & Kitchen', icon: 'house', children: [{ name: 'Kitchen Gadgets', icon: 'cooking-pot' }, { name: 'Home Decor', icon: 'sprout' }] },
  { name: 'Electronics', icon: 'headphones', children: [{ name: 'Phone Accessories', icon: 'smartphone' }, { name: 'Audio', icon: 'headphones' }] },
  { name: 'Beauty & Health', icon: 'sparkles' },
  { name: 'Shoes', icon: 'footprints' },
  { name: 'Jewelry & Accessories', icon: 'gem' },
  { name: 'Bags & Luggage', icon: 'shopping-bag' },
  { name: 'Toys & Games', icon: 'baby' },
  { name: 'Sports & Outdoors', icon: 'volleyball' },
  { name: 'Pet Supplies', icon: 'dog' },
  { name: 'Office & School', icon: 'pen-line' },
  { name: 'Automotive', icon: 'car' },
  { name: 'Baby & Maternity', icon: 'baby' },
  { name: 'Tools & Home Improvement', icon: 'wrench' },
  { name: 'Patio & Garden', icon: 'flower' },
];

const SIZES = ['S', 'M', 'L', 'XL'];
const SHOE = ['6', '7', '8', '9', '10', '11'];

export const PRODUCTS: Record<string, ProductSeed[]> = {
  "Women's Clothing": [
    { sub: 'Dresses', title: "Women's Floral Print Puff Sleeve Midi Dress, Casual Square Neck Summer Dress", emoji: 'shirt', price: 1599, tags: ['dress', 'floral', 'summer'], options: { Color: ['Pink', 'Blue', 'White'], Size: SIZES } },
    { sub: 'Dresses', title: "Elegant Solid Color Wrap V-Neck Maxi Dress With Belt For Women", emoji: 'shirt', price: 2199, tags: ['dress', 'maxi', 'elegant'], options: { Color: ['Black', 'Burgundy', 'Green'], Size: SIZES } },
    { sub: 'Tops & Tees', title: "Women's Casual Crew Neck Short Sleeve T-Shirt, Loose Fit Basic Tee", emoji: 'shirt', price: 599, tags: ['t-shirt', 'basic', 'cotton'], options: { Color: ['White', 'Black', 'Lavender', 'Sage'], Size: SIZES } },
    { sub: 'Tops & Tees', title: "Ribbed Knit Long Sleeve Crop Top, Slim Fit Stretchy Women's Top", emoji: 'shirt', price: 799, tags: ['crop top', 'knit'], options: { Color: ['Cream', 'Brown', 'Black'], Size: SIZES } },
    { title: "Women's High Waist Wide Leg Jeans, Stretch Denim Casual Pants", emoji: 'shirt', price: 2299, tags: ['jeans', 'denim', 'wide leg'], options: { Color: ['Light Blue', 'Dark Blue'], Size: ['24', '26', '28', '30'] } },
    { title: "Cozy Oversized Cable Knit Cardigan Sweater, Button Front Women's Knitwear", emoji: 'ribbon', price: 1899, tags: ['cardigan', 'sweater', 'winter'], options: { Color: ['Oatmeal', 'Grey', 'Rose'], Size: SIZES } },
    { title: "Women's Quilted Puffer Vest, Lightweight Warm Stand Collar Gilet", emoji: 'shirt', price: 2499, tags: ['vest', 'puffer', 'winter'], options: { Color: ['Black', 'Khaki'], Size: SIZES } },
    { title: "Seamless High Waist Yoga Leggings, Tummy Control Workout Pants", emoji: 'shirt', price: 999, tags: ['leggings', 'yoga', 'activewear'], options: { Color: ['Black', 'Navy', 'Plum'], Size: SIZES } },
  ],
  "Men's Clothing": [
    { sub: 'Hoodies & Sweatshirts', title: "Men's Fleece Pullover Hoodie With Kangaroo Pocket, Casual Solid Sweatshirt", emoji: 'shirt', price: 1699, tags: ['hoodie', 'fleece', 'casual'], options: { Color: ['Grey', 'Black', 'Navy', 'Olive'], Size: SIZES } },
    { sub: 'Hoodies & Sweatshirts', title: "Men's Quarter Zip Sweatshirt, Long Sleeve Stand Collar Pullover", emoji: 'shirt', price: 1999, tags: ['sweatshirt', 'zip'], options: { Color: ['Charcoal', 'Burgundy'], Size: SIZES } },
    { sub: 'Shirts', title: "Men's Casual Button Down Oxford Shirt, Long Sleeve Regular Fit", emoji: 'shirt', price: 1499, tags: ['shirt', 'oxford', 'office'], options: { Color: ['White', 'Sky Blue', 'Pink'], Size: SIZES } },
    { sub: 'Shirts', title: "Men's Hawaiian Print Short Sleeve Shirt, Tropical Beach Camp Collar", emoji: 'shirt', price: 1199, tags: ['shirt', 'hawaiian', 'summer'], options: { Color: ['Palm Green', 'Sunset Orange'], Size: SIZES } },
    { title: "Men's Slim Fit Stretch Chino Pants, Flat Front Casual Trousers", emoji: 'shirt', price: 2099, tags: ['chinos', 'pants'], options: { Color: ['Khaki', 'Navy', 'Black'], Size: ['30', '32', '34', '36'] } },
    { title: "Men's Quick Dry Athletic Shorts With Zipper Pockets, Running Gym Shorts", emoji: 'shirt', price: 899, tags: ['shorts', 'gym', 'running'], options: { Color: ['Black', 'Grey', 'Blue'], Size: SIZES } },
    { title: "Men's Thermal Waffle Knit Henley, Long Sleeve Base Layer Top", emoji: 'shirt', price: 1299, tags: ['henley', 'thermal'], options: { Color: ['Oatmeal', 'Forest'], Size: SIZES } },
  ],
  'Home & Kitchen': [
    { sub: 'Kitchen Gadgets', title: 'Multifunctional Vegetable Chopper, 12-in-1 Mandoline Slicer With Container', emoji: 'salad', price: 1899, tags: ['kitchen', 'chopper', 'slicer'], options: { Color: ['Green', 'Grey'] } },
    { sub: 'Kitchen Gadgets', title: 'Silicone Cooking Utensils Set, 12pcs Heat Resistant Spatula Spoon Set With Holder', emoji: 'cooking-pot', price: 1599, tags: ['utensils', 'silicone', 'cooking'], options: { Color: ['Black', 'Khaki', 'Mint'] } },
    { sub: 'Kitchen Gadgets', title: 'Digital Kitchen Food Scale, 5kg Precision Baking Scale With Tare Function', emoji: 'scale', price: 999, tags: ['scale', 'baking'] },
    { sub: 'Kitchen Gadgets', title: 'Stainless Steel Insulated Water Bottle, 32oz Leak Proof Vacuum Flask', emoji: 'glass-water', price: 1299, tags: ['bottle', 'insulated', 'hydration'], options: { Color: ['Black', 'Sky', 'Coral', 'White'] } },
    { sub: 'Home Decor', title: 'LED Fairy String Lights, 33ft USB Powered Warm White Decorative Lights', emoji: 'sparkles', price: 699, tags: ['lights', 'decor', 'led'], options: { Length: ['10m', '20m'] } },
    { sub: 'Home Decor', title: 'Artificial Potted Plant, Faux Eucalyptus In Ceramic Pot For Desk Decor', emoji: 'sprout', price: 899, tags: ['plant', 'decor', 'faux'] },
    { sub: 'Home Decor', title: 'Boho Woven Throw Pillow Covers, 2pcs Tufted Cushion Cases 18x18', emoji: 'sofa', price: 1099, tags: ['pillow', 'boho', 'decor'], options: { Color: ['Cream', 'Terracotta', 'Mustard'] } },
    { title: 'Soft Microfiber Bed Sheet Set, 4pcs Deep Pocket Wrinkle Resistant Sheets', emoji: 'bed-double', price: 2599, tags: ['bedding', 'sheets'], options: { Color: ['White', 'Grey', 'Blush'], Size: ['Twin', 'Queen', 'King'] } },
    { title: 'Collapsible Laundry Basket With Handles, Large Fabric Storage Hamper', emoji: 'washing-machine', price: 1199, tags: ['laundry', 'storage'], options: { Color: ['Beige', 'Grey'] } },
    { title: 'Reusable Silicone Food Storage Bags, 10pcs Leakproof Freezer Bags', emoji: 'package', price: 899, tags: ['storage', 'eco', 'kitchen'] },
  ],
  Electronics: [
    { sub: 'Audio', title: 'Wireless Earbuds Bluetooth 5.3, Touch Control In-Ear Headphones With Charging Case', emoji: 'headphones', price: 1999, tags: ['earbuds', 'bluetooth', 'audio'], options: { Color: ['White', 'Black'] } },
    { sub: 'Audio', title: 'Portable Bluetooth Speaker, Waterproof Mini Speaker With Deep Bass & RGB Light', emoji: 'speaker', price: 2499, tags: ['speaker', 'bluetooth', 'waterproof'], options: { Color: ['Black', 'Blue', 'Red'] } },
    { sub: 'Audio', title: 'Over-Ear Wireless Headphones, Foldable Noise Isolating Headset 40H Playtime', emoji: 'headphones', price: 3299, tags: ['headphones', 'wireless'], options: { Color: ['Black', 'Silver', 'Pink'] } },
    { sub: 'Phone Accessories', title: '3-in-1 Fast Charging Cable, 6ft Braided USB-C Lightning Micro Cord', emoji: 'plug', price: 599, tags: ['cable', 'charging', 'usb-c'], options: { Length: ['3ft', '6ft'] } },
    { sub: 'Phone Accessories', title: 'Magnetic Car Phone Holder, 360° Rotation Dashboard Mount', emoji: 'smartphone', price: 899, tags: ['phone holder', 'car', 'magnetic'] },
    { sub: 'Phone Accessories', title: '10000mAh Slim Power Bank, 20W Fast Charge Portable Charger With LED Display', emoji: 'battery', price: 1799, tags: ['power bank', 'charger'], options: { Color: ['White', 'Black'] } },
    { title: 'Smart Fitness Watch, Heart Rate Sleep Tracker Waterproof Activity Band', emoji: 'watch', price: 2999, tags: ['smartwatch', 'fitness', 'tracker'], options: { Color: ['Black', 'Rose Gold', 'Silver'] } },
    { title: 'Mini Projector, 1080P Supported Portable Home Theater Movie Projector', emoji: 'projector', price: 5999, tags: ['projector', 'home theater'] },
    { title: 'Wireless Ergonomic Mouse, Rechargeable Silent Click 2.4G Mouse', emoji: 'mouse', price: 1099, tags: ['mouse', 'computer', 'wireless'], options: { Color: ['Black', 'White', 'Lilac'] } },
    { title: 'RGB Mechanical Gaming Keyboard, Compact 68 Keys Hot Swappable', emoji: 'keyboard', price: 3499, tags: ['keyboard', 'gaming', 'rgb'], options: { Switch: ['Red', 'Blue', 'Brown'] } },
  ],
  'Beauty & Health': [
    { title: 'Hydrating Hyaluronic Acid Face Serum, 30ml Plumping Skincare Essence', emoji: 'droplets', price: 899, tags: ['serum', 'skincare'] },
    { title: '18 Color Eyeshadow Palette, Matte & Shimmer Highly Pigmented Makeup', emoji: 'palette', price: 799, tags: ['makeup', 'eyeshadow'], options: { Palette: ['Nude', 'Sunset', 'Berry'] } },
    { title: 'Velvet Matte Liquid Lipstick Set, 6pcs Long Lasting Waterproof Lip Gloss', emoji: 'sparkles', price: 699, tags: ['lipstick', 'makeup'] },
    { title: 'Ionic Hair Dryer Brush, One-Step Volumizer Hot Air Styler', emoji: 'wind', price: 2799, tags: ['hair', 'styling', 'dryer'], options: { Color: ['Pink', 'Black'] } },
    { title: 'Electric Facial Cleansing Brush, Waterproof Silicone Face Scrubber', emoji: 'droplets', price: 1299, tags: ['face brush', 'skincare'] },
    { title: 'Makeup Brush Set, 14pcs Premium Synthetic Foundation Blending Brushes', emoji: 'brush', price: 999, tags: ['brushes', 'makeup'], options: { Color: ['Rose Gold', 'Black'] } },
    { title: 'Aromatherapy Essential Oil Set, 8 Pure Oils For Diffuser', emoji: 'leaf', price: 1199, tags: ['essential oils', 'wellness'] },
    { title: 'Reusable Jade Roller & Gua Sha Set, Facial Massage Tool', emoji: 'sparkles', price: 799, tags: ['gua sha', 'massage', 'skincare'] },
  ],
  Shoes: [
    { title: "Women's Breathable Mesh Running Sneakers, Lightweight Lace Up Walking Shoes", emoji: 'footprints', price: 2499, tags: ['sneakers', 'running', 'women'], options: { Color: ['White', 'Pink', 'Black'], Size: SHOE } },
    { title: "Men's Casual Canvas Low Top Sneakers, Classic Lace Up Skate Shoes", emoji: 'footprints', price: 1999, tags: ['sneakers', 'canvas', 'men'], options: { Color: ['White', 'Black', 'Navy'], Size: SHOE } },
    { title: "Women's Chunky Platform Ankle Boots, Side Zip Lug Sole Booties", emoji: 'footprints', price: 3299, tags: ['boots', 'platform', 'winter'], options: { Color: ['Black', 'Brown'], Size: SHOE } },
    { title: 'Unisex Cloud Slides, Thick Sole Non-Slip Pillow Slippers', emoji: 'footprints', price: 899, tags: ['slides', 'slippers'], options: { Color: ['Cream', 'Black', 'Lilac', 'Sage'], Size: SHOE } },
    { title: "Men's Waterproof Hiking Boots, Anti-Slip Outdoor Trekking Shoes", emoji: 'footprints', price: 4299, tags: ['hiking', 'boots', 'outdoor'], options: { Color: ['Brown', 'Grey'], Size: SHOE } },
    { title: "Women's Pointed Toe Block Heel Pumps, Comfortable Office Dress Shoes", emoji: 'footprints', price: 2699, tags: ['heels', 'pumps', 'office'], options: { Color: ['Nude', 'Black', 'Red'], Size: SHOE } },
    { title: 'Kids Light Up Sneakers, Flashing LED Breathable Shoes For Boys & Girls', emoji: 'footprints', price: 1799, tags: ['kids', 'sneakers', 'led'], options: { Color: ['Pink', 'Blue'], Size: ['11K', '12K', '13K', '1Y', '2Y'] } },
  ],
  'Jewelry & Accessories': [
    { title: '18K Gold Plated Layered Necklace Set, Dainty Paperclip Chain Pendant', emoji: 'gem', price: 999, tags: ['necklace', 'gold', 'jewelry'] },
    { title: 'Sterling Silver Cubic Zirconia Stud Earrings, Hypoallergenic Studs', emoji: 'gem', price: 1199, tags: ['earrings', 'silver'], options: { Size: ['4mm', '6mm', '8mm'] } },
    { title: 'Polarized Retro Square Sunglasses, UV400 Protection Unisex', emoji: 'glasses', price: 799, tags: ['sunglasses', 'uv400'], options: { Color: ['Black', 'Tortoise', 'Clear'] } },
    { title: 'Minimalist Quartz Watch, Ultra Thin Mesh Band Wristwatch', emoji: 'watch', price: 1999, tags: ['watch', 'minimalist'], options: { Color: ['Gold', 'Silver', 'Rose'] } },
    { title: 'Claw Hair Clips Set, 6pcs Matte Nonslip Large Jaw Clips', emoji: 'crown', price: 499, tags: ['hair clips', 'accessories'] },
    { title: 'Adjustable Stackable Rings Set, 10pcs Vintage Knuckle Rings', emoji: 'gem', price: 599, tags: ['rings', 'jewelry'], options: { Color: ['Gold', 'Silver'] } },
    { title: 'Winter Knit Beanie & Touchscreen Gloves Set, Warm Fleece Lined', emoji: 'hand', price: 899, tags: ['beanie', 'gloves', 'winter'], options: { Color: ['Black', 'Grey', 'Pink'] } },
  ],
  'Bags & Luggage': [
    { title: 'Large Capacity Travel Backpack, Water Resistant 15.6" Laptop Bag With USB Port', emoji: 'graduation-cap', price: 2799, tags: ['backpack', 'travel', 'laptop'], options: { Color: ['Black', 'Grey', 'Navy'] } },
    { title: "Women's Crossbody Bag, Mini Vegan Leather Shoulder Purse", emoji: 'shopping-bag', price: 1499, tags: ['crossbody', 'purse'], options: { Color: ['Black', 'Tan', 'White'] } },
    { title: 'Packing Cubes Set, 8pcs Lightweight Luggage Organizers', emoji: 'luggage', price: 1599, tags: ['packing cubes', 'travel'], options: { Color: ['Grey', 'Teal', 'Pink'] } },
    { title: 'Canvas Tote Bag With Zipper, Large Reusable Shopping Bag', emoji: 'shopping-bag', price: 999, tags: ['tote', 'canvas'], options: { Color: ['Natural', 'Black'] } },
    { title: 'Hardshell Carry-On Suitcase, 20" Spinner Luggage With TSA Lock', emoji: 'luggage', price: 5999, tags: ['suitcase', 'luggage'], options: { Color: ['Silver', 'Sage', 'Black'] } },
    { title: "Men's Slim RFID Blocking Wallet, Minimalist Front Pocket Card Holder", emoji: 'shopping-bag', price: 799, tags: ['wallet', 'rfid'], options: { Color: ['Black', 'Brown'] } },
  ],
  'Toys & Games': [
    { title: 'Magnetic Building Tiles, 60pcs STEM Construction Toy Set For Kids', emoji: 'toy-brick', price: 2499, tags: ['magnetic tiles', 'stem', 'kids'] },
    { title: 'Plush Stuffed Animal Pillow, 16" Soft Cuddly Bear Toy', emoji: 'baby', price: 1199, tags: ['plush', 'teddy bear'], options: { Color: ['Brown', 'Cream'] } },
    { title: '1000 Piece Jigsaw Puzzle For Adults, Colorful Landscape Puzzle', emoji: 'puzzle', price: 999, tags: ['puzzle', 'family'] },
    { title: 'Remote Control Stunt Car, 360° Rotating 4WD RC Car With Lights', emoji: 'car', price: 2299, tags: ['rc car', 'toy'], options: { Color: ['Red', 'Blue'] } },
    { title: 'Fidget Toys Pack, 24pcs Sensory Stress Relief Toys Party Favors', emoji: 'volleyball', price: 899, tags: ['fidget', 'sensory'] },
    { title: 'Kids Art Set, 150pcs Drawing & Painting Kit In Portable Case', emoji: 'brush', price: 1599, tags: ['art', 'kids', 'drawing'] },
    { title: 'Family Board Game Night Bundle, Strategy Card Game For 2-6 Players', emoji: 'dices', price: 1899, tags: ['board game', 'family'] },
  ],
  'Sports & Outdoors': [
    { title: 'Non-Slip Yoga Mat, 6mm Thick Exercise Mat With Carrying Strap', emoji: 'dumbbell', price: 1599, tags: ['yoga mat', 'fitness'], options: { Color: ['Purple', 'Teal', 'Black'] } },
    { title: 'Adjustable Resistance Bands Set, 5 Tube Workout Bands With Handles', emoji: 'dumbbell', price: 1299, tags: ['resistance bands', 'fitness'] },
    { title: 'Camping Lantern, Rechargeable LED Collapsible Tent Light', emoji: 'tent', price: 1399, tags: ['camping', 'lantern'] },
    { title: 'Speed Jump Rope, Tangle-Free Ball Bearing Skipping Rope', emoji: 'dumbbell', price: 599, tags: ['jump rope', 'cardio'] },
    { title: 'Insulated Hiking Hydration Backpack, 2L Water Bladder Daypack', emoji: 'graduation-cap', price: 2199, tags: ['hiking', 'hydration'], options: { Color: ['Blue', 'Black'] } },
    { title: 'Official Size Soccer Ball, Size 5 Match Training Football', emoji: 'volleyball', price: 1499, tags: ['soccer', 'ball'] },
    { title: 'Bike Phone Mount & LED Light Set, USB Rechargeable Cycling Kit', emoji: 'bike', price: 1199, tags: ['cycling', 'bike'] },
  ],
  'Pet Supplies': [
    { title: 'Orthopedic Calming Dog Bed, Round Plush Donut Cuddler', emoji: 'dog', price: 2299, tags: ['dog bed', 'pet'], options: { Size: ['S', 'M', 'L'] } },
    { title: 'Interactive Cat Feather Toy Wand Set, 10pcs With Bell Refills', emoji: 'cat', price: 699, tags: ['cat toy', 'pet'] },
    { title: 'Automatic Pet Water Fountain, 2.5L Quiet Filtered Drinking Bowl', emoji: 'cup-soda', price: 2499, tags: ['water fountain', 'pet'] },
    { title: 'No Pull Dog Harness, Reflective Adjustable Vest With Handle', emoji: 'dog', price: 1399, tags: ['harness', 'dog'], options: { Color: ['Red', 'Black', 'Blue'], Size: ['S', 'M', 'L'] } },
    { title: 'Pet Grooming Glove, Gentle Deshedding Brush For Cats & Dogs', emoji: 'hand', price: 599, tags: ['grooming', 'pet'] },
  ],
  'Office & School': [
    { title: 'Aesthetic Gel Pens Set, 12pcs 0.5mm Quick Dry Colorful Ink', emoji: 'pen-line', price: 499, tags: ['pens', 'stationery'] },
    { title: 'A5 Dotted Bullet Journal, Hardcover 160gsm Thick Paper Notebook', emoji: 'notebook', price: 899, tags: ['notebook', 'journal'], options: { Color: ['Sage', 'Black', 'Blush'] } },
    { title: 'Adjustable Aluminum Laptop Stand, Ergonomic Portable Riser', emoji: 'laptop', price: 1899, tags: ['laptop stand', 'desk'], options: { Color: ['Silver', 'Space Grey'] } },
    { title: 'Desk Organizer With Drawer, Multi-Compartment Pen Holder', emoji: 'folder', price: 1299, tags: ['organizer', 'desk'], options: { Color: ['White', 'Black'] } },
    { title: 'Sticky Notes Bundle, 1200 Sheets Pastel Self-Stick Pads', emoji: 'notebook', price: 599, tags: ['sticky notes', 'office'] },
    { title: 'LED Desk Lamp With Wireless Charger, Dimmable Eye-Care Lamp', emoji: 'lightbulb', price: 2499, tags: ['desk lamp', 'led'] },
  ],
  Automotive: [
    { title: 'Car Seat Gap Filler, 2pcs PU Leather Console Side Organizer', emoji: 'car', price: 999, tags: ['car', 'organizer'], options: { Color: ['Black', 'Beige'] } },
    { title: 'Portable Tire Inflator, Digital Cordless Air Compressor', emoji: 'circle-gauge', price: 3499, tags: ['tire inflator', 'car'] },
    { title: 'Car Vacuum Cleaner, Handheld Cordless High Power Mini Vacuum', emoji: 'brush', price: 2299, tags: ['car vacuum', 'cleaning'] },
    { title: 'Microfiber Car Wash Kit, 9pcs Cleaning Towels & Mitt Set', emoji: 'spray-can', price: 1299, tags: ['car wash', 'microfiber'] },
    { title: 'Dash Cam Front 1080P, Wide Angle Night Vision Car Camera', emoji: 'camera', price: 3999, tags: ['dash cam', 'car'] },
  ],
  'Baby & Maternity': [
    { title: 'Organic Cotton Baby Muslin Swaddle Blankets, 3pcs Breathable Wraps', emoji: 'baby', price: 1699, tags: ['swaddle', 'baby'] },
    { title: 'Silicone Baby Feeding Set, Suction Bowl Plate Spoon & Bib', emoji: 'baby', price: 1499, tags: ['feeding', 'baby'], options: { Color: ['Sage', 'Peach', 'Grey'] } },
    { title: 'Baby Teething Toys, 4pcs BPA Free Soft Silicone Teethers', emoji: 'baby', price: 799, tags: ['teether', 'baby'] },
    { title: 'Maternity Support Pillow, U-Shaped Full Body Pregnancy Pillow', emoji: 'heart', price: 3299, tags: ['maternity', 'pillow'] },
    { title: 'Baby Monitor Night Light, White Noise Machine Sound Soother', emoji: 'moon', price: 1999, tags: ['white noise', 'nursery'] },
  ],
  'Tools & Home Improvement': [
    { title: 'Cordless Electric Screwdriver Set, 47pcs Rechargeable Precision Kit', emoji: 'wrench', price: 2499, tags: ['screwdriver', 'tools'] },
    { title: 'Motion Sensor LED Closet Lights, 3pcs Rechargeable Under Cabinet Lights', emoji: 'lightbulb', price: 1599, tags: ['motion light', 'led'] },
    { title: 'Digital Laser Tape Measure, 131ft Distance Meter', emoji: 'ruler', price: 1999, tags: ['laser measure', 'tools'] },
    { title: 'Household Tool Kit, 108pcs Basic Home Repair Set With Case', emoji: 'tool-case', price: 2999, tags: ['tool kit', 'repair'] },
    { title: 'Smart Wi-Fi Plug, 4pcs Voice Control Outlet With Timer', emoji: 'plug', price: 2199, tags: ['smart plug', 'smart home'] },
  ],
  'Patio & Garden': [
    { title: 'Solar Garden Pathway Lights, 8pcs Waterproof Outdoor Stake Lights', emoji: 'flower', price: 2299, tags: ['solar lights', 'garden'] },
    { title: 'Self-Watering Planters, 3pcs Indoor Plastic Plant Pots', emoji: 'sprout', price: 1299, tags: ['planter', 'garden'], options: { Color: ['White', 'Terracotta'] } },
    { title: 'Expandable Garden Hose, 50ft Leakproof With 10 Pattern Nozzle', emoji: 'spray-can', price: 2599, tags: ['hose', 'garden'] },
    { title: 'Bird Feeder Hanging, Squirrel Proof Outdoor Wild Bird Feeder', emoji: 'bird', price: 1499, tags: ['bird feeder', 'outdoor'] },
    { title: 'Gardening Tool Set, 10pcs Aluminum Hand Tools With Tote', emoji: 'sprout', price: 1999, tags: ['gardening', 'tools'] },
  ],
};

export const SELLERS = [
  { name: 'Lin Mei', email: 'seller1@temo.test', storeName: 'Sunrise Apparel Co.', description: 'Trendy, affordable fashion shipped from our partner factory. New styles every week.' },
  { name: 'Omar Haddad', email: 'seller2@temo.test', storeName: 'HomeNest Living', description: 'Clever home, kitchen and garden essentials that make everyday life easier.' },
  { name: 'Grace Okafor', email: 'seller3@temo.test', storeName: 'VoltEdge Electronics', description: 'Gadgets, audio and accessories with a 1-year quality promise.' },
  { name: 'Diego Ramos', email: 'seller4@temo.test', storeName: 'GlowUp Beauty Lab', description: 'Skincare, makeup tools and wellness picks loved by thousands.' },
  { name: 'Aiko Tanaka', email: 'seller5@temo.test', storeName: 'PlayPals & Pets', description: 'Toys, baby care and pet supplies chosen for fun and safety.' },
  { name: 'Samir Khan', email: 'seller6@temo.test', storeName: 'Trailhead Outfitters', description: 'Shoes, bags, sports and outdoor gear built to go further.' },
];

/** Which seller owns which top-level category. */
export const CATEGORY_SELLER: Record<string, number> = {
  "Women's Clothing": 0, "Men's Clothing": 0, 'Jewelry & Accessories': 0,
  'Home & Kitchen': 1, 'Patio & Garden': 1, 'Tools & Home Improvement': 1,
  Electronics: 2, Automotive: 2, 'Office & School': 2,
  'Beauty & Health': 3,
  'Toys & Games': 4, 'Pet Supplies': 4, 'Baby & Maternity': 4,
  Shoes: 5, 'Bags & Luggage': 5, 'Sports & Outdoors': 5,
};

export const REVIEW_SNIPPETS: Record<number, string[]> = {
  5: ['Absolutely love it! Exactly as pictured and arrived earlier than expected.', 'Great quality for the price. Already ordered a second one.', 'Exceeded my expectations, would definitely recommend to friends.', 'Perfect! Packaging was neat and the item works great.', 'Super happy with this purchase, five stars all the way.'],
  4: ['Really good value. Minor flaw but nothing that bothers me.', 'Nice product, took a little longer to arrive but worth the wait.', 'Good quality overall, fits as described.', 'Pretty much what I expected for the price. Happy with it.'],
  3: ['It is okay. Does the job but feels a bit cheap.', 'Average quality, color slightly different from the photos.', 'Decent for the price, not amazing.'],
  2: ['Smaller than I expected. Returned one of them.', 'Quality could be better, started wearing out quickly.'],
  1: ['Did not work as described, had to request a refund.'],
};

export const FIRST_NAMES = ['Ava', 'Noah', 'Mia', 'Liam', 'Zara', 'Ethan', 'Sofia', 'Lucas', 'Aisha', 'Mateo', 'Hana', 'Leo', 'Nora', 'Ali', 'Ivy', 'Yusuf', 'Chloe', 'Arjun', 'Elena', 'Omar', 'Layla', 'Kai', 'Fatima', 'Ben', 'Sara', 'Ryan', 'Maya', 'Hamza', 'Emma', 'Daniel'];
export const LAST_INITIALS = 'ABCDEFGHJKLMNPRSTW'.split('');
export const CITIES = [['Austin', 'TX'], ['Seattle', 'WA'], ['Chicago', 'IL'], ['Denver', 'CO'], ['Miami', 'FL'], ['Boston', 'MA'], ['Phoenix', 'AZ'], ['Atlanta', 'GA']];
