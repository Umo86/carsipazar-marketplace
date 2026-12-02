/**
 * Sample catalogue products for CarsiPazar, keyed by Pexels photo id.
 *
 * Each entry describes one master product. Titles and descriptions are written
 * from what the photograph shows (right object, colour and material), in British
 * English, with no brand names or logos visible in the photographs and no claims that cannot be seen in the photo.
 * Material values are indicative sample data for the listing filters, not
 * composition claims: no description states a fabric content.
 *
 * Prices are GBP in major units (18 = GBP 18.00), stored on offers.
 * `sale` is the percentage taken off in the sample sale price list.
 * `second` adds a second offer from another shop so "compare offers" has data.
 *
 * To edit: change a value here and re-run `catalogue.ts`. Products are looked up
 * by handle (`handle` if set, otherwise a slug of the title) and offers by
 * (seller, SKU).
 */
import type { ShopKey } from "./shops"

export type DepartmentHandle =
  | "women"
  | "men"
  | "boys"
  | "girls"
  | "baby"
  | "home"
  | "furniture"
  | "beauty"
  | "jewellery"
  | "gifts"
  | "sports"

export type SizeSet =
  | "clothing"
  | "shoes-w"
  | "shoes-m"
  | "kids-clothing"
  | "kids-shoes"
  | "baby-clothing"
  | "ring"
  | "one"

export const SIZE_SETS: Record<SizeSet, string[]> = {
  clothing: ["S", "M", "L", "XL"],
  "shoes-w": ["UK 4", "UK 5", "UK 6", "UK 7"],
  "shoes-m": ["UK 8", "UK 9", "UK 10", "UK 11"],
  "kids-clothing": ["2-3 years", "4-5 years", "6-7 years", "8-9 years"],
  "kids-shoes": ["UK 10", "UK 11", "UK 12"],
  "baby-clothing": ["0-3 months", "3-6 months", "6-12 months"],
  ring: ["UK N", "UK P", "UK R"],
  one: ["One size"],
}

export type ProductSpec = {
  pexels_id: number
  /** Optional fixed product handle. Defaults to a slug of the title; set when the title is reworded so the handle stays stable. */
  handle?: string
  /** Position within the department, 1-10, used for the SKU: CP-<DEPT>-<nnn>-<size>. */
  n: number
  department: DepartmentHandle
  /** Handle of a LEAF category inside the department (see category-tree.json). */
  category: string
  title: string
  description: string
  colour: string
  material: string
  sizes: SizeSet
  /** GBP, major units. */
  price: number
  /** Grams, per unit. */
  weight: number
  /** Shop that holds the main offer. */
  shop: ShopKey
  /** Optional second offer from a different shop. */
  second?: { shop: ShopKey; price: number }
  /** Optional sale: percent off the main offer (15-30). */
  sale?: number
}

export const px = (id: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`

export const COLOURS = [
  "Black",
  "White",
  "Grey",
  "Beige",
  "Brown",
  "Navy",
  "Blue",
  "Green",
  "Red",
  "Pink",
  "Purple",
  "Yellow",
  "Orange",
  "Gold",
  "Silver",
  "Multicolour",
]

export const MATERIALS = [
  "Cotton",
  "Wool",
  "Linen",
  "Leather",
  "Denim",
  "Satin",
  "Canvas",
  "Fabric",
  "Wood",
  "Metal",
  "Ceramic",
  "Glass",
  "Plastic",
  "Paper",
  "Wicker",
  "Cork",
  "Gold",
  "Silver",
  "Pearl",
]

export const SIZE_VALUES = [
  // Clothing
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  // UK shoe sizes
  "UK 3",
  "UK 4",
  "UK 5",
  "UK 6",
  "UK 7",
  "UK 8",
  "UK 9",
  "UK 10",
  "UK 11",
  "UK 12",
  // Ring sizes
  "UK N",
  "UK P",
  "UK R",
  // Kids and baby ages
  "0-3 months",
  "3-6 months",
  "6-12 months",
  "12-18 months",
  "18-24 months",
  "2-3 years",
  "4-5 years",
  "6-7 years",
  "8-9 years",
  "10-11 years",
  "12-13 years",
  "14-15 years",
  // Everything else
  "One size",
]

export const DEPARTMENT_CODES: Record<DepartmentHandle, string> = {
  women: "WOM",
  men: "MEN",
  boys: "BOY",
  girls: "GIR",
  baby: "BAB",
  home: "HOM",
  furniture: "FUR",
  beauty: "BEA",
  jewellery: "JEW",
  gifts: "GIF",
  sports: "SPO",
}

/** Banner photographs per department: [image, banner]. Plain Pexels URLs. */
export const DEPARTMENT_BANNERS: Record<DepartmentHandle, [number, number]> = {
  women: [10689371, 5490975],
  men: [14642652, 18953509],
  boys: [5693888, 5905436],
  girls: [7988714, 28907988],
  baby: [20692469, 4887156],
  home: [8584020, 26546549],
  furniture: [39828916, 6438762],
  beauty: [8101512, 6621461],
  jewellery: [12184920, 7679447],
  gifts: [29463054, 14669206],
  sports: [39190400, 28821063],
}

/**
 * Pictures for category groups that hold no products of their own (so the
 * automatic "first product in the group" picture does not exist). Group handle
 * -> Pexels photo id. The catalogue script falls back to these.
 */
export const GROUP_IMAGES: Record<string, number> = {
  "women-occasionwear": 8619007,
  "men-nightwear-and-underwear": 4440574,
  "boys-occasionwear": 28919276,
  "girls-occasionwear": 39256094,
  "baby-shop-by-age": 34121887,
  "home-garden-and-outdoor": 29666133,
  "beauty-mens-grooming": 9201296,
  "jewellery-jewellery-care-and-storage": 7585954,
  "sports-womens-sportswear": 39190400,
  "sports-mens-sportswear": 39190400,
}

export const PRODUCTS: Record<number, ProductSpec> = {
  // ---------------------------------------------------------------- Women
  8619007: {
    pexels_id: 8619007, n: 1, department: "women", category: "women-dresses",
    title: "Pink smocked summer dress with thin straps",
    description: "A short pink summer dress with thin shoulder straps and a smocked bodice. Light and easy to wear for warm days. Shown on a mannequin.",
    colour: "Pink", material: "Cotton", sizes: "clothing", price: 34, weight: 300, shop: "women",
  },
  12944791: {
    pexels_id: 12944791, n: 2, department: "women", category: "women-knitwear",
    title: "Red knitted crew-neck jumper with purple trim",
    description: "A red knitted jumper with a round neck and purple trim at the neck and cuffs. A warm layer for cooler days, shown on a wooden hanger.",
    colour: "Red", material: "Wool", sizes: "clothing", price: 42, weight: 450, shop: "women", sale: 20,
  },
  5424909: {
    pexels_id: 5424909, n: 3, department: "women", category: "women-coats-and-jackets",
    title: "Tan trench coat",
    description: "A tan trench coat with a wide collar and storm-flap shoulders, shown buttoned on a black hanger. The shirt beneath it is for display and not included. A smart outer layer for autumn and spring.",
    colour: "Beige", material: "Cotton", sizes: "clothing", price: 129, weight: 1400, shop: "women",
  },
  4109759: {
    pexels_id: 4109759, n: 4, department: "women", category: "women-jeans",
    title: "Blue denim jeans",
    description: "Classic blue denim jeans with back pockets, shown folded in a neat stack. An everyday pair that goes with almost anything.",
    colour: "Blue", material: "Denim", sizes: "clothing", price: 38, weight: 600, shop: "women",
  },
  17305436: {
    pexels_id: 17305436, n: 5, department: "women", category: "women-shirts-and-blouses",
    title: "White sleeveless blouse",
    description: "A plain white sleeveless blouse, shown on a wooden hanger in a bright shop. Easy to wear on its own or under a jacket.",
    colour: "White", material: "Cotton", sizes: "clothing", price: 26, weight: 180, shop: "women",
  },
  32498579: {
    pexels_id: 32498579, n: 6, department: "women", category: "women-boots",
    title: "Black leather Chelsea ankle boots with chunky heel",
    description: "Black leather ankle boots in the Chelsea style with a chunky heel. A sturdy everyday boot for walking and for dressing up.",
    colour: "Black", material: "Leather", sizes: "shoes-w", price: 85, weight: 1100, shop: "women", sale: 15,
  },
  11324547: {
    pexels_id: 11324547, n: 7, department: "women", category: "women-trainers",
    handle: "white-chunky-lace-up-trainers",
    title: "White and taupe chunky mesh trainers",
    description: "A pair of lace-up trainers in white and pale grey mesh with taupe panels and a thick, chunky sole, shown on a red background.",
    colour: "White", material: "Fabric", sizes: "shoes-w", price: 49, weight: 900, shop: "women",
  },
  36367484: {
    pexels_id: 36367484, n: 8, department: "women", category: "women-handbags",
    title: "Large leather tote handbag in taupe",
    description: "A large tote handbag in taupe leather with two carry handles. Roomy enough for daily essentials. A pale blue version is shown alongside it.",
    colour: "Beige", material: "Leather", sizes: "one", price: 59, weight: 700, shop: "women",
    second: { shop: "home", price: 62 },
  },
  11770736: {
    pexels_id: 11770736, n: 9, department: "women", category: "women-scarves-and-shawls",
    title: "Fringed scarf in orange and dusty pink",
    description: "Soft fringed scarves in orange and dusty pink, shown draped over a white wooden ladder. A simple way to add colour to a coat.",
    colour: "Orange", material: "Fabric", sizes: "one", price: 18, weight: 200, shop: "women",
    second: { shop: "home", price: 19.5 },
  },
  7235669: {
    pexels_id: 7235669, n: 10, department: "women", category: "women-pyjamas",
    title: "White satin camisole and floral shorts pyjama set",
    description: "A pyjama set of a white satin camisole and floral-print satin shorts. Shown laid flat on a gold satin bed with pink carnations.",
    colour: "White", material: "Satin", sizes: "clothing", price: 28, weight: 220, shop: "women",
  },

  // ------------------------------------------------------------------ Men
  4440574: {
    pexels_id: 4440574, n: 1, department: "men", category: "men-t-shirts-and-polos",
    title: "Plain t-shirts in white, olive, grey and black",
    description: "Plain short-sleeved t-shirts shown in four colours: white, olive, grey and black. Simple basics for layering or wearing on their own.",
    colour: "Multicolour", material: "Cotton", sizes: "clothing", price: 24, weight: 220, shop: "men",
  },
  28919276: {
    pexels_id: 28919276, n: 2, department: "men", category: "men-blazers",
    title: "Navy blue blazer",
    description: "A navy blue blazer on a hanger, with lapels and a tailored shape. Smart enough for the office or an evening out.",
    colour: "Navy", material: "Wool", sizes: "clothing", price: 89, weight: 900, shop: "men", sale: 15,
  },
  14642652: {
    pexels_id: 14642652, n: 3, department: "men", category: "men-jumpers-and-knitwear",
    title: "Chunky knitted jumper in cream and caramel",
    description: "A chunky knitted jumper, shown folded in a stack in cream, caramel and beige tones. A thick, warm layer for colder weather.",
    colour: "Beige", material: "Wool", sizes: "clothing", price: 45, weight: 650, shop: "men",
  },
  16008693: {
    pexels_id: 16008693, n: 4, department: "men", category: "men-coats-and-jackets",
    title: "Caramel brown textured coat",
    description: "A caramel brown coat with a soft, textured finish, shown on a hanger on a black arched rail. A warm layer for cooler days.",
    colour: "Brown", material: "Fabric", sizes: "clothing", price: 79, weight: 1000, shop: "men",
  },
  6924338: {
    pexels_id: 6924338, n: 5, department: "men", category: "men-jeans",
    title: "Light blue jeans",
    description: "Light blue jeans, shown folded with a black belt on a grey knitted blanket. A relaxed everyday pair.",
    colour: "Blue", material: "Denim", sizes: "clothing", price: 42, weight: 650, shop: "men",
  },
  15557045: {
    pexels_id: 15557045, n: 6, department: "men", category: "men-smart-shoes",
    title: "Black leather brogue lace-up shoes",
    description: "A pair of black leather brogues with lace-up fronts and decorative perforations. A dressy shoe for work, weddings and special occasions.",
    colour: "Black", material: "Leather", sizes: "shoes-m", price: 75, weight: 1200, shop: "men",
  },
  12739976: {
    pexels_id: 12739976, n: 7, department: "men", category: "men-trainers",
    handle: "white-chunky-trainers-with-pale-blue-detail",
    title: "White chunky trainers with pale blue stripe",
    description: "White chunky trainers with a pale blue stripe along the side, shown being worn outdoors. A comfortable pair for everyday walking.",
    colour: "White", material: "Fabric", sizes: "shoes-m", price: 55, weight: 1000, shop: "men", sale: 20,
    second: { shop: "sports", price: 52 },
  },
  7395291: {
    pexels_id: 7395291, n: 8, department: "men", category: "men-bags-and-luggage",
    title: "Burgundy leather backpack",
    description: "A burgundy leather backpack, shown on the floor beside a wooden desk. Roomy enough for a laptop and daily essentials.",
    colour: "Red", material: "Leather", sizes: "one", price: 79, weight: 850, shop: "men",
    second: { shop: "sports", price: 74 },
  },
  38053161: {
    pexels_id: 38053161, n: 9, department: "men", category: "men-belts",
    title: "Black textured leather belt with silver buckle",
    description: "A black belt with a textured finish and a silver-coloured buckle, shown coiled on a black glossy surface. A smart belt for jeans or trousers.",
    colour: "Black", material: "Leather", sizes: "clothing", price: 22, weight: 120, shop: "men",
  },
  130855: {
    pexels_id: 130855, n: 10, department: "men", category: "men-ties-and-pocket-squares",
    title: "Neckties in gold, orange, dark green and stripes",
    description: "A set of four neckties in gold, orange, dark green and a striped design, shown hanging against a lace curtain. A colourful choice for shirts and suits.",
    colour: "Multicolour", material: "Fabric", sizes: "one", price: 32, weight: 150, shop: "men",
  },

  // ----------------------------------------------------------------- Boys
  5693888: {
    pexels_id: 5693888, n: 1, department: "boys", category: "boys-sets-and-outfits",
    title: "Grey animal-print t-shirt and olive green shorts set",
    description: "A boys' outfit of a grey t-shirt with an animal print and a pair of olive green shorts. Easy summer clothes for play and school holidays.",
    colour: "Grey", material: "Cotton", sizes: "kids-clothing", price: 16, weight: 250, shop: "kids", sale: 25,
  },
  13822967: {
    pexels_id: 13822967, n: 2, department: "boys", category: "boys-shoes",
    handle: "tan-leather-childrens-lace-up-shoes",
    title: "Tan leather lace-up shoes with cream laces, children's",
    description: "A pair of tan leather lace-up shoes for children with long cream laces, shown untied on a white surface. Only the toe caps and laces are in the picture.",
    colour: "Brown", material: "Leather", sizes: "kids-shoes", price: 28, weight: 500, shop: "kids",
  },
  8423383: {
    pexels_id: 8423383, n: 3, department: "boys", category: "boys-school-bags",
    title: "Small mint green backpack",
    description: "A small backpack in pale mint green, shown standing on a classroom floor. A handy size for a packed lunch and books.",
    colour: "Green", material: "Fabric", sizes: "one", price: 15, weight: 300, shop: "kids",
  },
  5905436: {
    pexels_id: 5905436, n: 4, department: "boys", category: "boys-school-bags",
    title: "Koala-print school backpack",
    description: "A dark school backpack with a koala and leaf print and a pink trim, shown hanging on a wooden chair at a school desk.",
    colour: "Black", material: "Fabric", sizes: "one", price: 18, weight: 350, shop: "kids",
  },
  3661261: {
    pexels_id: 3661261, n: 5, department: "boys", category: "boys-2-to-4-years",
    title: "Small wooden dinosaur figures",
    description: "A set of small wooden dinosaur figures, shown standing on a white wooden floor. Simple toys for pretend play.",
    colour: "Beige", material: "Wood", sizes: "one", price: 12, weight: 250, shop: "kids",
  },
  15250000: {
    pexels_id: 15250000, n: 6, department: "boys", category: "boys-5-to-7-years",
    title: "Wooden toy train track with orange bridges",
    description: "A wooden toy train set with a track, orange arched bridges and a small train, built on a green board. A classic toy for building and play.",
    colour: "Orange", material: "Wood", sizes: "one", price: 34, weight: 1500, shop: "kids",
  },
  32720288: {
    pexels_id: 32720288, n: 7, department: "boys", category: "boys-2-to-4-years",
    title: "Pastel wooden toy train with peg holders",
    description: "A pastel wooden toy train with holders for pencils or pegs, shown on a cream blanket. A gentle toy for small hands.",
    colour: "Beige", material: "Wood", sizes: "one", price: 19, weight: 400, shop: "kids",
    second: { shop: "home", price: 21 },
  },
  10831693: {
    pexels_id: 10831693, n: 8, department: "boys", category: "boys-5-to-7-years",
    title: "Yellow wooden toy crane truck",
    description: "A single yellow wooden toy crane truck with a red CRANE label, a pale blue window and a pink siren light, shown on a dark wooden surface. Good for imaginative play.",
    colour: "Yellow", material: "Wood", sizes: "one", price: 16, weight: 300, shop: "kids",
  },
  14007163: {
    pexels_id: 14007163, n: 9, department: "boys", category: "boys-2-to-4-years",
    title: "Yellow toy construction trucks and diggers",
    description: "Yellow toy construction trucks and diggers, shown on a play mat. A set for little builders who like to dig and carry.",
    colour: "Yellow", material: "Plastic", sizes: "one", price: 22, weight: 800, shop: "kids",
  },
  3855449: {
    pexels_id: 3855449, n: 10, department: "boys", category: "boys-coats-and-jackets",
    title: "Olive green parka with fur-trim hood",
    description: "An olive green parka with a fur-trimmed hood, shown on a child walking through deep snow. A warm winter coat for cold days outdoors.",
    colour: "Green", material: "Fabric", sizes: "kids-clothing", price: 46, weight: 900, shop: "kids",
  },

  // ---------------------------------------------------------------- Girls
  7988714: {
    pexels_id: 7988714, n: 1, department: "girls", category: "girls-dresses",
    title: "White and pink floral short-sleeved girls' dress",
    description: "A girls' short-sleeved dress in white with a pink floral print. A light summer dress, shown laid flat with a pair of sunglasses.",
    colour: "White", material: "Cotton", sizes: "kids-clothing", price: 19, weight: 200, shop: "kids", sale: 20,
  },
  28907988: {
    pexels_id: 28907988, n: 2, department: "girls", category: "girls-coats-and-jackets",
    title: "White fluffy girls' jacket",
    description: "A soft, fluffy white jacket for girls, shown on a wooden hanger on a rail with pink and checked dresses. A cosy layer for cooler days.",
    colour: "White", material: "Fabric", sizes: "kids-clothing", price: 32, weight: 450, shop: "kids",
  },
  31241090: {
    pexels_id: 31241090, n: 3, department: "girls", category: "girls-shoes",
    title: "Pale pink ballet shoes",
    description: "A pair of pale pink ballet shoes, shown on green grass. Soft, flat shoes for dance practice and dressing up.",
    colour: "Pink", material: "Fabric", sizes: "kids-shoes", price: 14, weight: 150, shop: "kids",
  },
  39256094: {
    pexels_id: 39256094, n: 4, department: "girls", category: "girls-shoes",
    title: "Black Mary Jane shoes with bow detail",
    description: "A pair of black Mary Jane shoes for girls, with a strap and a bow detail. A smart shoe for school or special days.",
    colour: "Black", material: "Leather", sizes: "kids-shoes", price: 26, weight: 400, shop: "kids",
  },
  8654776: {
    pexels_id: 8654776, n: 5, department: "girls", category: "girls-sandals",
    title: "White embroidered flat sandals with straps",
    description: "White flat shoes with embroidery and straps, shown on a child sitting on a bench. Light and easy for summer days.",
    colour: "White", material: "Fabric", sizes: "kids-shoes", price: 18, weight: 250, shop: "kids",
  },
  4887162: {
    pexels_id: 4887162, n: 6, department: "girls", category: "girls-2-to-4-years",
    title: "Pink plush teddy bear and lamb",
    description: "A soft pink plush teddy bear and a pink plush lamb, shown sitting together in a white cot with pink bedding. Cuddly companions for bedtime and play.",
    colour: "Pink", material: "Fabric", sizes: "one", price: 14, weight: 250, shop: "kids",
  },
  27782856: {
    pexels_id: 27782856, n: 7, department: "girls", category: "girls-5-to-7-years",
    title: "Folk-style rag dolls with woven basket",
    description: "Folk-style rag dolls in bright patterned clothes, shown with a small woven basket. Soft dolls for imaginative play.",
    colour: "Multicolour", material: "Fabric", sizes: "one", price: 17, weight: 200, shop: "kids",
  },
  4887244: {
    pexels_id: 4887244, n: 8, department: "girls", category: "girls-bags",
    title: "Purple heart-print girls' school backpack",
    description: "A purple school backpack with a heart pattern, shown with a pink plush bear sitting in the top. A bright bag for school days.",
    colour: "Purple", material: "Fabric", sizes: "one", price: 19, weight: 350, shop: "kids",
  },
  8497487: {
    pexels_id: 8497487, n: 9, department: "girls", category: "girls-sets-and-outfits",
    title: "Light blue striped children's pyjamas",
    description: "A set of light blue striped pyjamas for children, shown on a child sitting on a bed. Comfortable nightwear for sleeping and lazy mornings.",
    colour: "Blue", material: "Cotton", sizes: "kids-clothing", price: 17, weight: 250, shop: "kids",
  },
  29997001: {
    pexels_id: 29997001, n: 10, department: "girls", category: "girls-8-to-10-years",
    title: "Floral-covered planner notebook with pen",
    description: "A notebook planner with a floral cover, shown with a pen on a bright yellow background. A cheerful place for school plans and ideas.",
    colour: "Yellow", material: "Paper", sizes: "one", price: 8, weight: 250, shop: "kids",
  },

  // ----------------------------------------------------------------- Baby
  34121887: {
    pexels_id: 34121887, n: 1, department: "baby", category: "baby-sets-and-outfits",
    title: "Black and white striped baby t-shirt and shorts set with beanie",
    description: "A baby outfit of a black and white striped t-shirt, shorts and a black beanie hat, with small high-top baby trainers. Shown laid flat.",
    colour: "Black", material: "Cotton", sizes: "baby-clothing", price: 22, weight: 200, shop: "kids",
  },
  29015875: {
    pexels_id: 29015875, n: 2, department: "baby", category: "baby-sleepsuits",
    title: "White baby sleepsuit with pink teddy-bear fleece gilet",
    description: "A white baby sleepsuit shown with a pink teddy-bear fleece gilet, hanging from a branch. A snug set for cooler days.",
    colour: "White", material: "Cotton", sizes: "baby-clothing", price: 24, weight: 250, shop: "kids",
  },
  28259749: {
    pexels_id: 28259749, n: 3, department: "baby", category: "baby-tops-and-trousers",
    title: "Baby knit polo top and animal-print trousers",
    description: "A baby outfit of a brown knitted polo top with cream stripes and animal-print trousers, shown together on a hanger.",
    colour: "Brown", material: "Cotton", sizes: "baby-clothing", price: 20, weight: 200, shop: "kids",
  },
  39462003: {
    pexels_id: 39462003, n: 4, department: "baby", category: "baby-knitwear",
    title: "White knitted baby booties",
    description: "A pair of white knitted booties for babies, shown on a wooden post. Soft and warm for little feet.",
    colour: "White", material: "Wool", sizes: "baby-clothing", price: 9, weight: 60, shop: "kids",
  },
  5769085: {
    pexels_id: 5769085, n: 5, department: "baby", category: "baby-socks-and-tights",
    title: "Pale pink baby shoes with flower",
    description: "A pair of pale pink baby shoes with a flower on the front, shown on leaves on the forest floor. Soft shoes for early steps.",
    colour: "Pink", material: "Fabric", sizes: "baby-clothing", price: 11, weight: 80, shop: "kids",
  },
  4886918: {
    pexels_id: 4886918, n: 6, department: "baby", category: "baby-blankets-and-throws",
    title: "Baby blankets in grey elephant print and pastels",
    description: "Folded baby blankets in a grey elephant print and pastel colours, stored in a wicker basket. Soft layers for the cot or pram.",
    colour: "Grey", material: "Cotton", sizes: "one", price: 22, weight: 400, shop: "kids", sale: 15,
  },
  4964298: {
    pexels_id: 4964298, n: 7, department: "baby", category: "baby-soft-toys",
    title: "Grey knitted elephant soft toy",
    description: "A grey knitted elephant soft toy, shown sitting on a stack of folded baby blankets on a wooden chair. A gentle first toy.",
    colour: "Grey", material: "Wool", sizes: "one", price: 13, weight: 150, shop: "kids",
    second: { shop: "home", price: 14.5 },
  },
  11066654: {
    pexels_id: 11066654, n: 8, department: "baby", category: "baby-pushchairs",
    title: "Olive yellow pram-style pushchair",
    description: "A pram-style pushchair with an olive yellow hood and carrycot-style seat, shown on grass in a park. A practical pushchair for walks.",
    colour: "Yellow", material: "Fabric", sizes: "one", price: 179, weight: 9000, shop: "kids",
  },
  3958952: {
    pexels_id: 3958952, n: 9, department: "baby", category: "baby-cots-and-cribs",
    handle: "brown-wooden-cot",
    title: "Brown wooden baby cot",
    description: "A brown wooden baby cot with slatted sides, shown in a nursery. Shown with an armchair, a knitted pouffe, a rug and a ceiling light, which are not included.",
    colour: "Brown", material: "Wood", sizes: "one", price: 249, weight: 18000, shop: "kids",
  },
  3875085: {
    pexels_id: 3875085, n: 10, department: "baby", category: "baby-cots-and-cribs",
    title: "White wooden baby crib with colourful mobile",
    description: "A white wooden baby crib with a colourful toy mobile hanging above it, shown in a bright room. The bed beside it is not included.",
    colour: "White", material: "Wood", sizes: "one", price: 219, weight: 16000, shop: "kids",
  },

  // ----------------------------------------------------------------- Home
  29307065: {
    pexels_id: 29307065, n: 1, department: "home", category: "home-duvet-sets",
    title: "White bedding set with blue embroidered trim",
    description: "White pillows and bedding with blue embroidered trim, shown on a bed. The white embroidered top lying on the bed is not included. A fresh, calm look for the bedroom.",
    colour: "White", material: "Cotton", sizes: "one", price: 49, weight: 1800, shop: "home",
  },
  37023122: {
    pexels_id: 37023122, n: 2, department: "home", category: "home-cushions",
    title: "Neutral geometric and woven cushions, pair",
    description: "Two neutral-toned cushions, one with a geometric pattern and one with a woven texture, shown against a beige wall.",
    colour: "Beige", material: "Fabric", sizes: "one", price: 24, weight: 700, shop: "home",
  },
  6053887: {
    pexels_id: 6053887, n: 3, department: "home", category: "home-table-lamps",
    title: "Table lamp with cream shade and brass-coloured stand",
    description: "A table lamp with a cream shade and a brass-coloured stand, shown on a small bedside table in front of floral wallpaper.",
    colour: "Beige", material: "Metal", sizes: "one", price: 36, weight: 1200, shop: "home",
  },
  7119222: {
    pexels_id: 7119222, n: 4, department: "home", category: "home-vases",
    title: "Textured ceramic vases in dusty pink and grey",
    description: "Two textured ceramic vases, one dusty pink and one grey, shown on a shelf against a rust-coloured backdrop.",
    colour: "Pink", material: "Ceramic", sizes: "one", price: 28, weight: 900, shop: "home",
  },
  8251788: {
    pexels_id: 8251788, n: 5, department: "home", category: "home-dinner-sets",
    title: "White ceramic bowl and plates set",
    description: "A white ceramic bowl with plates, stacked on a wooden tray on a light wooden table. Simple tableware for everyday meals.",
    colour: "White", material: "Ceramic", sizes: "one", price: 32, weight: 2500, shop: "home",
  },
  17428224: {
    pexels_id: 17428224, n: 6, department: "home", category: "home-towels",
    title: "Rolled white bath towels",
    description: "Rolled white towels, shown sitting in a white macrame hanging chair. Soft, plain towels for the bathroom.",
    colour: "White", material: "Cotton", sizes: "one", price: 18, weight: 700, shop: "home",
  },
  15896109: {
    pexels_id: 15896109, n: 7, department: "home", category: "home-rugs",
    title: "Traditional red and blue patterned rug",
    description: "A traditional rug with a red and blue pattern, shown on pale wooden flooring. Adds warmth and colour to a living room or hall.",
    colour: "Red", material: "Fabric", sizes: "one", price: 129, weight: 4500, shop: "home", sale: 30,
  },
  6724505: {
    pexels_id: 6724505, n: 8, department: "home", category: "home-candles-and-diffusers",
    title: "Amber glass candles and white ceramic oil burner",
    description: "Candles in amber ribbed glass and a white ceramic oil burner, shown on a marble surface with a small essential oil bottle.",
    colour: "Orange", material: "Glass", sizes: "one", price: 26, weight: 800, shop: "home",
    second: { shop: "beauty", price: 27.5 },
  },
  29149067: {
    pexels_id: 29149067, n: 9, department: "home", category: "home-mirrors",
    title: "Round sunburst wall mirrors with brass-coloured frames, set of three",
    description: "Three small round sunburst-style wall mirrors with brass-coloured frames, shown on a white wall beside a door.",
    colour: "Gold", material: "Metal", sizes: "one", price: 39, weight: 1500, shop: "home",
  },
  9475254: {
    pexels_id: 9475254, n: 10, department: "home", category: "home-cookware",
    title: "Wooden spoons, spatulas and tongs in a white jug",
    description: "A set of wooden spoons, spatulas and tongs, shown in a white jug on a kitchen worktop. Everyday tools for stirring, turning and serving.",
    colour: "Brown", material: "Wood", sizes: "one", price: 15, weight: 600, shop: "home",
  },

  // ------------------------------------------------------------ Furniture
  6758245: {
    pexels_id: 6758245, n: 1, department: "furniture", category: "furniture-sofas",
    handle: "grey-three-seater-sofa",
    title: "Grey three-seater sofa with cushions",
    description: "A grey three-seater sofa with grey and patterned scatter cushions. Shown with a marble coffee table and botanical wallpaper, which are not included.",
    colour: "Grey", material: "Fabric", sizes: "one", price: 899, weight: 45000, shop: "furniture", sale: 15,
  },
  7195580: {
    pexels_id: 7195580, n: 2, department: "furniture", category: "furniture-armchairs",
    handle: "cream-upholstered-armchair",
    title: "Cream upholstered armchair with wide arms",
    description: "A cream upholstered armchair with wide arms and a thick seat cushion, a comfortable corner seat. Shown with a glass coffee table and a display cabinet, which are not included.",
    colour: "Beige", material: "Fabric", sizes: "one", price: 349, weight: 18000, shop: "furniture", sale: 20,
  },
  30336909: {
    pexels_id: 30336909, n: 3, department: "furniture", category: "furniture-dining-sets",
    handle: "white-dining-table-with-four-beige-chairs",
    title: "White dining table with four beige chairs",
    description: "A white dining table on wooden legs with four beige upholstered chairs. The table and the four chairs are the items for sale; the drinks and tableware in the picture are not included.",
    colour: "White", material: "Wood", sizes: "one", price: 549, weight: 38000, shop: "furniture",
  },
  8583606: {
    pexels_id: 8583606, n: 4, department: "furniture", category: "furniture-beds",
    handle: "white-wooden-double-bed",
    title: "White double bed with panelled headboard",
    description: "A white wooden double bed frame with a panelled headboard. Shown made up with grey patterned bedding, bedside tables and lamps, which are not included.",
    colour: "White", material: "Wood", sizes: "one", price: 459, weight: 40000, shop: "furniture",
  },
  11112749: {
    pexels_id: 11112749, n: 5, department: "furniture", category: "furniture-sideboards",
    title: "Wooden cabinet with slatted doors and wicker drawers",
    description: "A wooden cabinet with two slatted doors and two wicker drawers underneath, standing on short square legs. Storage and a display surface for a living room or hallway.",
    colour: "Brown", material: "Wood", sizes: "one", price: 329, weight: 32000, shop: "furniture",
  },
  30440152: {
    pexels_id: 30440152, n: 6, department: "furniture", category: "furniture-coffee-tables",
    handle: "dark-wood-coffee-table",
    title: "Dark wood coffee table with angular black legs",
    description: "A low dark wood coffee table with angular black metal legs. Shown on a patterned rug in front of a cream sofa with a tray, which are not included.",
    colour: "Brown", material: "Wood", sizes: "one", price: 189, weight: 15000, shop: "furniture",
  },
  10567168: {
    pexels_id: 10567168, n: 7, department: "furniture", category: "furniture-desks",
    title: "Light wood desk with white legs",
    description: "A light wood desk with three drawers and slim white legs. Shown with a notebook, baskets and papers, which are not included. A simple desk for working from home.",
    colour: "Beige", material: "Wood", sizes: "one", price: 199, weight: 22000, shop: "furniture",
  },
  6135340: {
    pexels_id: 6135340, n: 8, department: "furniture", category: "furniture-shelves-and-bookcases",
    handle: "dark-blue-built-in-bookcase",
    title: "Dark blue bookcase with cupboard base",
    description: "A dark blue bookcase with open shelves above and panelled cupboards below. The books, floor lamp and tiled floor in the picture are not included.",
    colour: "Navy", material: "Wood", sizes: "one", price: 599, weight: 50000, shop: "furniture",
  },
  39247420: {
    pexels_id: 39247420, n: 9, department: "furniture", category: "furniture-bar-stools",
    title: "Tall wooden bar stool",
    description: "A tall wooden bar stool, shown in sunlight beside a black-framed window. A good height for a kitchen counter or breakfast bar.",
    colour: "Brown", material: "Wood", sizes: "one", price: 89, weight: 6000, shop: "furniture",
  },
  6580394: {
    pexels_id: 6580394, n: 10, department: "furniture", category: "furniture-wardrobes",
    title: "Fitted wardrobe with hanging rails, shelves and drawers",
    description: "A dark grey wardrobe interior with oak-coloured shelves, hanging rails and pull-out drawers, shown empty. Storage for a bedroom or dressing area.",
    colour: "Grey", material: "Wood", sizes: "one", price: 429, weight: 42000, shop: "furniture",
  },

  // --------------------------------------------------------------- Beauty
  6621462: {
    pexels_id: 6621462, n: 1, department: "beauty", category: "beauty-serums",
    title: "Amber glass pump and dropper bottles, set of three",
    description: "Three amber glass bottles in different sizes with pump and dropper tops, shown on a white textured surface.",
    colour: "Brown", material: "Glass", sizes: "one", price: 12, weight: 200, shop: "beauty",
  },
  8100691: {
    pexels_id: 8100691, n: 2, department: "beauty", category: "beauty-moisturisers",
    title: "Small dropper bottles and bamboo-lid jar set",
    description: "Small unlabelled dropper bottles and a jar with a bamboo lid, laid out on a cream linen cloth. Handy containers for creams and oils.",
    colour: "Beige", material: "Glass", sizes: "one", price: 14, weight: 220, shop: "beauty",
  },
  4735929: {
    pexels_id: 4735929, n: 3, department: "beauty", category: "beauty-womens-perfume",
    title: "Square glass perfume bottle with dark red cap",
    description: "A clear square glass perfume bottle with a dark red cap, shown on white marble.",
    colour: "Red", material: "Glass", sizes: "one", price: 38, weight: 250, shop: "beauty", sale: 25,
  },
  4735908: {
    pexels_id: 4735908, n: 4, department: "beauty", category: "beauty-gift-sets",
    title: "Two glass perfume bottles with red and gold caps",
    description: "Two glass perfume bottles, one with a dark red cap and one with a gold-coloured cap, shown on white marble. A pair that makes a neat gift.",
    colour: "Red", material: "Glass", sizes: "one", price: 52, weight: 500, shop: "beauty",
    second: { shop: "home", price: 54 },
  },
  34321279: {
    pexels_id: 34321279, n: 5, department: "beauty", category: "beauty-lips",
    title: "Assorted lipsticks in pink, red, plum and purple shades",
    description: "A group of lipsticks in black cases, in shades from pale pink and rose to red, magenta and purple, shown on a white background.",
    colour: "Pink", material: "Plastic", sizes: "one", price: 19, weight: 100, shop: "beauty",
  },
  1472098: {
    pexels_id: 1472098, n: 6, department: "beauty", category: "beauty-make-up-brushes",
    handle: "make-up-brush-set-with-wooden-handles",
    title: "Make-up brush set with wooden handles in a glass jar",
    description: "Make-up brushes with brown wooden handles, including a powder brush, a mascara spoolie and small detail brushes, shown standing in a glass jar.",
    colour: "Brown", material: "Wood", sizes: "one", price: 24, weight: 120, shop: "beauty",
  },
  7290613: {
    pexels_id: 7290613, n: 7, department: "beauty", category: "beauty-make-up-brushes",
    title: "Make-up brush set with purple and white handles",
    description: "A set of make-up brushes with purple and white handles, laid out on a white surface.",
    colour: "Purple", material: "Plastic", sizes: "one", price: 16, weight: 130, shop: "beauty",
  },
  7924190: {
    pexels_id: 7924190, n: 8, department: "beauty", category: "beauty-soaps-and-bath",
    title: "White and pink bath bombs, set of three",
    description: "Three white and pink bath bombs in a black tray with rose petals and a loofah. A simple treat for the bath.",
    colour: "Pink", material: "Paper", sizes: "one", price: 9.5, weight: 400, shop: "beauty",
    second: { shop: "home", price: 10.5 },
  },
  8015698: {
    pexels_id: 8015698, n: 9, department: "beauty", category: "beauty-body-care",
    title: "White pump bottles with natural sponge and wooden brush",
    description: "Two white pump bottles with a natural sponge and a wooden bath brush, shown on a soft pink background. A tidy set for the bathroom.",
    colour: "White", material: "Plastic", sizes: "one", price: 21, weight: 450, shop: "beauty",
  },
  8467959: {
    pexels_id: 8467959, n: 10, department: "beauty", category: "beauty-hair-tools",
    title: "Hair colouring brushes and comb set",
    description: "Three black hair colouring brushes and a comb, shown on a pale mint background. Useful for applying hair colour at home.",
    colour: "Black", material: "Plastic", sizes: "one", price: 7, weight: 100, shop: "beauty",
  },

  // ------------------------------------------------------------ Jewellery
  4735885: {
    pexels_id: 4735885, n: 1, department: "jewellery", category: "jewellery-necklaces",
    title: "Fine gold-coloured pendant necklaces, pair",
    description: "Two fine gold-coloured chain necklaces with small pendants, shown on white marble with a small white flower.",
    colour: "Gold", material: "Metal", sizes: "one", price: 32, weight: 20, shop: "jewellery",
    second: { shop: "home", price: 34 },
  },
  34501351: {
    pexels_id: 34501351, n: 2, department: "jewellery", category: "jewellery-earrings",
    title: "Hoop and stud earrings assortment with pearl bracelet",
    description: "An assortment of earrings and hoops with a pearl bracelet, laid out on white fabric.",
    colour: "Gold", material: "Metal", sizes: "one", price: 24, weight: 30, shop: "jewellery",
  },
  8398838: {
    pexels_id: 8398838, n: 3, department: "jewellery", category: "jewellery-rings",
    title: "Rose gold-coloured flower cocktail ring with clear stones",
    description: "A flower-style cocktail ring in a rose gold colour with clear stones, shown on a pale green background.",
    colour: "Gold", material: "Metal", sizes: "ring", price: 45, weight: 15, shop: "jewellery", sale: 20,
    second: { shop: "home", price: 47 },
  },
  38984019: {
    pexels_id: 38984019, n: 4, department: "jewellery", category: "jewellery-bracelets-and-bangles",
    title: "Silver-coloured open cuff bracelet",
    description: "A silver-coloured open cuff bracelet, shown resting on a dark wooden block against a dark background.",
    colour: "Silver", material: "Metal", sizes: "one", price: 29, weight: 40, shop: "jewellery",
  },
  7248760: {
    pexels_id: 7248760, n: 5, department: "jewellery", category: "jewellery-gold",
    title: "Gold-coloured rings and chain bracelets set",
    description: "A set of gold-coloured rings and chain bracelets, shown in a small cream dish on a white surface.",
    colour: "Gold", material: "Metal", sizes: "one", price: 39, weight: 35, shop: "jewellery",
  },
  9430429: {
    pexels_id: 9430429, n: 6, department: "jewellery", category: "jewellery-silver",
    title: "Silver-coloured rings and fine chain set",
    description: "Silver-coloured rings and a fine chain, shown on a pink surface with a shell.",
    colour: "Silver", material: "Metal", sizes: "one", price: 34, weight: 30, shop: "jewellery",
  },
  5058216: {
    pexels_id: 5058216, n: 7, department: "jewellery", category: "jewellery-womens-watches",
    title: "Minimalist analogue watch with white dial and brown leather strap",
    description: "A slim analogue wristwatch with a plain white dial, thin rose gold-coloured hands and a dark brown leather strap, shown on a wooden plank.",
    colour: "Brown", material: "Leather", sizes: "one", price: 35, weight: 60, shop: "jewellery",
  },
  4155252: {
    pexels_id: 4155252, n: 8, department: "jewellery", category: "jewellery-jewellery-sets",
    title: "Gold-coloured bangles, rings and chains set",
    description: "An assortment of gold-coloured bangles, rings and chains, shown on a cream surface with a wooden bowl.",
    colour: "Gold", material: "Metal", sizes: "one", price: 52, weight: 90, shop: "jewellery",
  },
  38999387: {
    pexels_id: 38999387, n: 9, department: "jewellery", category: "jewellery-chains",
    title: "Silver-coloured curb chain bracelet and necklace",
    description: "A silver-coloured curb-chain bracelet and necklace, shown on dark slate. A matching pair for everyday wear.",
    colour: "Silver", material: "Metal", sizes: "one", price: 36, weight: 70, shop: "jewellery",
  },
  36854160: {
    pexels_id: 36854160, n: 10, department: "jewellery", category: "jewellery-pearl",
    title: "Layered pearl necklace",
    description: "A necklace of layered pearl strands, shown on a cream display bust. A classic piece for dressing up.",
    colour: "White", material: "Pearl", sizes: "one", price: 48, weight: 60, shop: "jewellery",
    second: { shop: "home", price: 46 },
  },

  // ---------------------------------------------------------------- Gifts
  6832992: {
    pexels_id: 6832992, n: 1, department: "gifts", category: "gifts-cards-and-wrap",
    title: "Burgundy gift box with white ribbon",
    description: "A burgundy gift box tied with a white ribbon, shown on a wooden surface. Ready to fill and give.",
    colour: "Red", material: "Paper", sizes: "one", price: 6, weight: 200, shop: "home",
  },
  33629669: {
    pexels_id: 33629669, n: 2, department: "gifts", category: "gifts-cards-and-wrap",
    title: "Teal gift boxes with black ribbons, assorted sizes",
    description: "A stack of teal gift boxes in assorted sizes, each tied with a black ribbon, shown on a dark background. Ready to fill and give.",
    colour: "Blue", material: "Paper", sizes: "one", price: 14, weight: 150, shop: "home",
  },
  27393960: {
    pexels_id: 27393960, n: 3, department: "gifts", category: "gifts-gift-sets-and-hampers",
    title: "Wicker gift hamper with sweets",
    description: "A wicker hamper basket wrapped in cellophane with a gold ribbon, filled with sweets. Shown against a dark background.",
    colour: "Brown", material: "Wicker", sizes: "one", price: 45, weight: 1800, shop: "home", sale: 25,
  },
  7311450: {
    pexels_id: 7311450, n: 4, department: "gifts", category: "gifts-thank-you",
    title: "Pink and red tulips in a pink bucket",
    description: "Pink and red tulips in a pink bucket, sitting in a wicker basket with a small sign. A cheerful thank-you gift.",
    colour: "Pink", material: "Paper", sizes: "one", price: 16, weight: 900, shop: "home",
  },
  39277498: {
    pexels_id: 39277498, n: 5, department: "gifts", category: "gifts-gifts-for-the-home",
    title: "Purple glass candles with lavender, set of three",
    description: "Three purple candles in glass holders, shown on wooden slices with sprigs of lavender on a white fur.",
    colour: "Purple", material: "Glass", sizes: "one", price: 18, weight: 700, shop: "home",
  },
  38444667: {
    pexels_id: 38444667, n: 6, department: "gifts", category: "gifts-food-and-drink-gifts",
    title: "Assorted dark and white chocolate truffles in a gold box",
    description: "A gold box of assorted dark and white chocolate truffles. A sweet gift for birthdays and celebrations.",
    colour: "Gold", material: "Paper", sizes: "one", price: 14, weight: 250, shop: "home",
  },
  31046284: {
    pexels_id: 31046284, n: 7, department: "gifts", category: "gifts-under-10-pounds",
    title: "Plain brown ceramic mug",
    description: "A plain brown ceramic mug with a handle, shown on a wooden surface. A simple everyday mug.",
    colour: "Brown", material: "Ceramic", sizes: "one", price: 8, weight: 350, shop: "home",
  },
  7718794: {
    pexels_id: 7718794, n: 8, department: "gifts", category: "gifts-books-and-stationery",
    title: "Notebooks, ruler and dip pen stationery set",
    description: "A stationery set with notebooks, a ruler, ink pen nibs and a wooden box, shown laid out on a white-grey background.",
    colour: "Grey", material: "Paper", sizes: "one", price: 24, weight: 500, shop: "home",
  },
  6334537: {
    pexels_id: 6334537, n: 9, department: "gifts", category: "gifts-christmas",
    title: "Red gift box with silver ribbon",
    description: "A red gift box with a silver ribbon, shown beside a lit red candle and Christmas baubles. A festive present, ready to give.",
    colour: "Red", material: "Paper", sizes: "one", price: 12, weight: 300, shop: "home",
  },
  5485073: {
    pexels_id: 5485073, n: 10, department: "gifts", category: "gifts-gifts-for-couples",
    title: "Red gift box with metallic bow",
    description: "A red gift box topped with a metallic bow, shown from above on a white marble background.",
    colour: "Red", material: "Paper", sizes: "one", price: 7.5, weight: 200, shop: "home",
  },

  // --------------------------------------------------------------- Sports
  5488660: {
    pexels_id: 5488660, n: 1, department: "sports", category: "sports-training-shoes",
    title: "Maroon canvas lace-up trainers",
    description: "A pair of maroon canvas lace-up trainers with white laces and soles, shown on an orange and blue sports court surface. Light shoes for the gym or casual wear.",
    colour: "Red", material: "Canvas", sizes: "shoes-m", price: 44, weight: 800, shop: "sports", sale: 30,
  },
  6339731: {
    pexels_id: 6339731, n: 2, department: "sports", category: "sports-yoga-and-pilates",
    title: "Coral red yoga mat, rolled",
    description: "Rolled coral red exercise mats with black straps, shown on a grey floor with a pair of small red hand weights. Sold as one mat; the other mats and the weights are not included.",
    colour: "Red", material: "Plastic", sizes: "one", price: 22, weight: 1100, shop: "sports", sale: 20,
  },
  6752163: {
    pexels_id: 6752163, n: 3, department: "sports", category: "sports-yoga-and-pilates",
    title: "Cork yoga blocks, set of two",
    description: "Two cork yoga blocks in different sizes, stacked on a wooden deck in sunlight. Firm blocks that help with balance and reaching in poses.",
    colour: "Brown", material: "Cork", sizes: "one", price: 18, weight: 350, shop: "sports",
  },
  3931367: {
    pexels_id: 3931367, n: 4, department: "sports", category: "sports-gym-equipment",
    title: "Black hex dumbbells, pair",
    description: "A pair of black hex dumbbells with six-sided heads, shown on a blue-grey surface. They sit flat on the floor and do not roll.",
    colour: "Black", material: "Metal", sizes: "one", price: 34, weight: 6000, shop: "sports",
  },
  3737800: {
    pexels_id: 3737800, n: 5, department: "sports", category: "sports-water-bottles",
    title: "Aluminium sports water bottle with carabiner clip",
    description: "A white aluminium water bottle with a carabiner clip, shown held in hands on a white sheet, with a second black bottle beside it. Clips on to a bag.",
    colour: "White", material: "Metal", sizes: "one", price: 14, weight: 200, shop: "sports",
    second: { shop: "men", price: 15.5 },
  },
  21792470: {
    pexels_id: 21792470, n: 6, department: "sports", category: "sports-football",
    title: "Classic black and white football",
    description: "A classic black and white football on a worn grass pitch, with a second ball behind it. A ball for kickabouts and practice.",
    colour: "White", material: "Plastic", sizes: "one", price: 16, weight: 430, shop: "sports",
  },
  5739230: {
    pexels_id: 5739230, n: 7, department: "sports", category: "sports-fitness-accessories",
    handle: "tennis-balls",
    title: "Yellow tennis balls",
    description: "A pile of yellow felt tennis balls, shown close up. Balls for practice and friendly games.",
    colour: "Yellow", material: "Fabric", sizes: "one", price: 6, weight: 180, shop: "sports",
  },
  7869527: {
    pexels_id: 7869527, n: 8, department: "sports", category: "sports-bags",
    title: "Grey-blue zip-top duffel bag",
    description: "A grey-blue duffel bag with a zip opening and carry handles, shown being unzipped. Room for kit, shoes and a towel.",
    colour: "Grey", material: "Fabric", sizes: "one", price: 28, weight: 600, shop: "sports",
    second: { shop: "men", price: 30 },
  },
  12956080: {
    pexels_id: 12956080, n: 9, department: "sports", category: "sports-cycling",
    handle: "cycling-helmet",
    title: "Black and grey vented cycling helmet",
    description: "A black and grey cycling helmet with a vented shell and chin strap, shown hanging from a bicycle handlebar. The other helmets in the picture are not included.",
    colour: "Black", material: "Plastic", sizes: "one", price: 35, weight: 300, shop: "sports",
  },
  29266554: {
    pexels_id: 29266554, n: 10, department: "sports", category: "sports-fitness-accessories",
    title: "Swimming goggles with orange mirrored lenses",
    description: "Swimming goggles with orange mirrored lenses and a strap, shown on wet sand.",
    colour: "Orange", material: "Plastic", sizes: "one", price: 11, weight: 60, shop: "sports",
  },
}
