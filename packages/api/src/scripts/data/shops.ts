/**
 * Sample shops for the CarsiPazar catalogue. All fictional, invented names
 * (checked with a web search: no matching UK shop found on 2 Dec 2026).
 * Every description ends with "Sample shop for demonstration.".
 */
export type ShopKey =
  | "women"
  | "men"
  | "kids"
  | "home"
  | "furniture"
  | "beauty"
  | "jewellery"
  | "sports"

export type ShopSpec = {
  key: ShopKey
  email: string
  name: string
  description: string
  first_name: string
  last_name: string
  address: {
    address_1: string
    city: string
    postal_code: string
    country_code: "gb"
  }
  /** Delivery options as [label, code, amount in GBP, lead-time text]. */
  shipping: { name: string; label: string; code: string; description: string; amount: number }[]
  /** Which department banner is used for the shop banner (see MEDIA.banners). */
  banner_department: string
}

const STD_EXPRESS = [
  { name: "Standard delivery", label: "Standard", code: "standard", description: "Delivered in 2-4 working days.", amount: 3.95 },
  { name: "Express delivery", label: "Express", code: "express", description: "Delivered next working day.", amount: 6.95 },
]

const FURNITURE = [
  { name: "Standard delivery", label: "Standard", code: "standard", description: "Delivered in 5-10 working days.", amount: 29 },
  { name: "Express delivery", label: "Express", code: "express", description: "Delivered in 2-4 working days.", amount: 49 },
]

export const SHOPS: ShopSpec[] = [
  {
    key: "women",
    email: "shop1@carsipazar.test",
    name: "Marlowe Lane Womenswear",
    description: "Dresses, knitwear, coats and everyday accessories for women. Sample shop for demonstration.",
    first_name: "Marlowe",
    last_name: "Lane",
    address: { address_1: "14 Chapel Market", city: "London", postal_code: "N1 9EZ", country_code: "gb" },
    shipping: STD_EXPRESS,
    banner_department: "women",
  },
  {
    key: "men",
    email: "shop2@carsipazar.test",
    name: "Harcourt Street Menswear",
    description: "Shirts, knitwear, jackets, shoes and accessories for men. Sample shop for demonstration.",
    first_name: "Harcourt",
    last_name: "Street",
    address: { address_1: "52 Walworth Road", city: "London", postal_code: "SE17 1JL", country_code: "gb" },
    shipping: STD_EXPRESS,
    banner_department: "men",
  },
  {
    key: "kids",
    email: "shop3@carsipazar.test",
    name: "Little Birch Kids",
    description: "Clothes, shoes, school bags, toys and nursery bits for babies and children. Sample shop for demonstration.",
    first_name: "Little",
    last_name: "Birch",
    address: { address_1: "8 Stoke Newington Church Street", city: "London", postal_code: "N16 0LU", country_code: "gb" },
    shipping: STD_EXPRESS,
    banner_department: "baby",
  },
  {
    key: "home",
    email: "shop4@carsipazar.test",
    name: "Thistle & Twine Home and Gifts",
    description: "Homeware, candles, tableware and gift ideas for every occasion. Sample shop for demonstration.",
    first_name: "Thistle",
    last_name: "Twine",
    address: { address_1: "31 Lordship Lane", city: "London", postal_code: "SE22 8EW", country_code: "gb" },
    shipping: STD_EXPRESS,
    banner_department: "home",
  },
  {
    key: "furniture",
    email: "shop5@carsipazar.test",
    name: "Ketterley Furniture",
    description: "Sofas, beds, tables, storage and office furniture, delivered to your door. Sample shop for demonstration.",
    first_name: "Ketterley",
    last_name: "Furniture",
    address: { address_1: "Unit 6, Hythe Road Trading Estate", city: "London", postal_code: "NW10 6RJ", country_code: "gb" },
    shipping: FURNITURE,
    banner_department: "furniture",
  },
  {
    key: "beauty",
    email: "shop6@carsipazar.test",
    name: "Penhallow Beauty",
    description: "Skincare, make-up, fragrance and bath and body essentials. Sample shop for demonstration.",
    first_name: "Penhallow",
    last_name: "Beauty",
    address: { address_1: "19 Green Lanes", city: "London", postal_code: "N4 1AG", country_code: "gb" },
    shipping: STD_EXPRESS,
    banner_department: "beauty",
  },
  {
    key: "jewellery",
    email: "shop7@carsipazar.test",
    name: "Ashdown Jewellers",
    description: "Necklaces, rings, bracelets, earrings and watches for everyday and special days. Sample shop for demonstration.",
    first_name: "Ashdown",
    last_name: "Jewellers",
    address: { address_1: "3 Hatton Garden", city: "London", postal_code: "EC1N 8AN", country_code: "gb" },
    shipping: STD_EXPRESS,
    banner_department: "jewellery",
  },
  {
    key: "sports",
    email: "shop8@carsipazar.test",
    name: "Tarnside Sports",
    description: "Trainers, yoga and gym kit, balls and outdoor accessories. Sample shop for demonstration.",
    first_name: "Tarnside",
    last_name: "Sports",
    address: { address_1: "27 Lower Clapton Road", city: "London", postal_code: "E5 0PD", country_code: "gb" },
    shipping: STD_EXPRESS,
    banner_department: "sports",
  },
]
