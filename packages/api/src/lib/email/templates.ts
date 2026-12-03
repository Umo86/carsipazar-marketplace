import { EmailBuilder } from "./layout"
import { Lang, money } from "./format"

export type EmailContent = { subject: string; html: string; text: string }

export type ShopOrder = {
  shopName: string
  orderNo: string
  lines: Array<{ title: string; variant?: string | null; qty: number; lineTotal: number }>
  deliveryName?: string | null
  delivery: number
  itemsTotal: number
  discount: number
  total: number
  currency: string
}

export type Address = { name: string; lines: string[] }
export type Tracking = { number: string; url?: string | null }

const T = {
  en: {
    footer: ["CarsiPazar, independent shops in one bag.", "You are getting this email because of an order or account on carsipazar.co.uk."],
    footerAccount: ["CarsiPazar, independent shops in one bag.", "You are getting this email because of an account on carsipazar.co.uk."],
    footerInvite: ["CarsiPazar, independent shops in one bag.", "You are getting this email because a shop on carsipazar.co.uk invited you."],
    hello: (n?: string) => (n ? `Hello ${n},` : "Hello,"),
    qty: (q: number) => `quantity ${q}`,
    items: "Items",
    delivery: "Delivery",
    deliveryNamed: (n: string) => `Delivery (${n})`,
    discount: "Discount",
    shopTotal: "Shop total",
    orderTotal: "Order total",
    customer: "Customer",
    commissionNote: "The amount shown is the order total before CarsiPazar's commission.",
    total: "Total",
    order: (no: string) => `Order ${no}`,
    deliverTo: "Delivery address",
    // Order confirmation
    confSubject: (nos: string) => `Thank you for your order ${nos}`,
    confHeading: "Thank you for your order",
    confIntro: (n: number) =>
      n > 1
        ? `We have received your order. It comes from ${n} shops, so it has ${n} order numbers and may arrive in separate parcels.`
        : "We have received your order.",
    confNext: "We will email you when each shop has sent your items.",
    confFrom: (shop: string, no: string) => `From ${shop}, order ${no}`,
    confView: "View your order",
    confGuest: "You checked out as a guest. Keep this email: it lists your order numbers.",
    // Seller new order
    newSubject: (no: string) => `New order ${no}`,
    newHeading: (shop: string) => `New order for ${shop}`,
    newIntro: (no: string) => `You have a new order, ${no}. Please check it and send the items.`,
    newOpen: "Open the order",
    // Dispatched
    dispSubject: (shop: string, no: string) => `${shop} has sent your order ${no}`,
    dispHeading: "Your order is on its way",
    dispIntro: (shop: string, no: string) => `${shop} has sent the items from order ${no}.`,
    dispTracking: "Tracking",
    dispTrackLink: "Track your parcel",
    dispNoTracking: "The shop has not added a tracking number.",
    // Tracking added later
    trackSubject: (no: string) => `Tracking for your order ${no}`,
    trackHeading: "Tracking details",
    trackIntro: (shop: string, no: string) => `${shop} has added tracking for order ${no}.`,
    // Cancelled
    cancSubject: (no: string) => `Order ${no} has been cancelled`,
    cancHeading: "Your order has been cancelled",
    cancIntro: (shop: string, no: string) => `Order ${no} from ${shop} has been cancelled.`,
    cancMoney: "You will not be charged for a cancelled order. If a payment for it was already taken, it will be refunded to the way you paid.",
    cancShopSubject: (no: string) => `Order ${no} was cancelled`,
    cancShopHeading: (no: string) => `Order ${no} was cancelled`,
    cancShopIntro: (shop: string, no: string) => `Order ${no} for ${shop} has been cancelled. Please do not send it.`,
    // Password reset
    resetSubject: "Reset your CarsiPazar password",
    resetHeading: "Reset your password",
    resetIntro: {
      customer: "Someone asked to reset the password for your CarsiPazar account. If it was you, choose a new password with the button below.",
      seller: "Someone asked to reset the password for your CarsiPazar seller account. If it was you, choose a new password with the button below.",
      admin: "Someone asked to reset the password for your CarsiPazar admin account. If it was you, choose a new password with the button below.",
    },
    resetButton: "Choose a new password",
    resetExpiry: "The link works once and for 15 minutes.",
    resetIgnore: "If you did not ask for this, you can ignore this email. Your password stays the same.",
    // Invite
    inviteSubject: (shop: string) => `You are invited to ${shop} on CarsiPazar`,
    inviteHeading: "You are invited",
    inviteIntro: (shop: string) => `You have been invited to help run ${shop} on CarsiPazar.`,
    inviteButton: "Accept the invitation",
    inviteExpiry: (d: string) => `The invitation is valid until ${d}.`,
    inviteIgnore: "If you were not expecting this, you can ignore this email.",
    // Approved
    apprSubject: "Your shop is approved",
    apprHeading: (shop: string) => `${shop} is approved`,
    apprIntro: "Your shop on CarsiPazar has been approved. You can now sign in to the seller panel to finish your shop and add products.",
    apprButton: "Open the seller panel",
  },
  tr: {
    footer: ["CarsiPazar: bağımsız mağazalar tek sepette.", "Bu e-postayı carsipazar.co.uk'taki bir sipariş veya hesap nedeniyle alıyorsunuz."],
    footerAccount: ["CarsiPazar: bağımsız mağazalar tek sepette.", "Bu e-postayı carsipazar.co.uk'taki bir hesap nedeniyle alıyorsunuz."],
    footerInvite: ["CarsiPazar: bağımsız mağazalar tek sepette.", "Bu e-postayı carsipazar.co.uk'taki bir mağaza sizi davet ettiği için alıyorsunuz."],
    hello: (n?: string) => (n ? `Merhaba ${n},` : "Merhaba,"),
    qty: (q: number) => `${q} adet`,
    items: "Ürünler",
    delivery: "Teslimat",
    deliveryNamed: (n: string) => `Teslimat (${n})`,
    discount: "İndirim",
    shopTotal: "Mağaza toplamı",
    orderTotal: "Sipariş toplamı",
    customer: "Müşteri",
    commissionNote: "Gösterilen tutar, CarsiPazar komisyonu düşülmeden önceki sipariş toplamıdır.",
    total: "Toplam",
    order: (no: string) => `Sipariş ${no}`,
    deliverTo: "Teslimat adresi",
    confSubject: (nos: string) => `Siparişiniz için teşekkür ederiz (${nos})`,
    confHeading: "Siparişiniz için teşekkür ederiz",
    confIntro: (n: number) =>
      n > 1
        ? `Siparişinizi aldık. Siparişiniz ${n} farklı mağazadan geliyor; bu nedenle ${n} ayrı sipariş numarası var ve ürünleriniz ayrı paketlerle gelebilir.`
        : "Siparişinizi aldık.",
    confNext: "Her mağaza ürünlerinizi gönderdiğinde size e-postayla haber vereceğiz.",
    confFrom: (shop: string, no: string) => `${shop}, ${no} numaralı sipariş`,
    confView: "Siparişinizi görüntüleyin",
    confGuest: "Misafir olarak alışveriş yaptınız. Sipariş numaralarınız bu e-postada; lütfen saklayın.",
    newSubject: (no: string) => `Yeni sipariş ${no}`,
    newHeading: (shop: string) => `${shop} için yeni sipariş`,
    newIntro: (no: string) => `Yeni bir siparişiniz var: ${no}. Lütfen kontrol edip ürünleri gönderin.`,
    newOpen: "Siparişi açın",
    dispSubject: (shop: string, no: string) => `${shop}, ${no} numaralı siparişinizi kargoya verdi`,
    dispHeading: "Siparişiniz yolda",
    dispIntro: (shop: string, no: string) => `${shop}, ${no} numaralı siparişinizdeki ürünleri gönderdi.`,
    dispTracking: "Kargo takibi",
    dispTrackLink: "Paketinizi takip edin",
    dispNoTracking: "Mağaza henüz bir kargo takip numarası eklemedi.",
    trackSubject: (no: string) => `${no} numaralı siparişinizin kargo takibi`,
    trackHeading: "Kargo takip bilgileri",
    trackIntro: (shop: string, no: string) => `${shop}, ${no} numaralı sipariş için takip bilgisi ekledi.`,
    cancSubject: (no: string) => `${no} numaralı sipariş iptal edildi`,
    cancHeading: "Siparişiniz iptal edildi",
    cancIntro: (shop: string, no: string) => `${shop} mağazasından verdiğiniz ${no} numaralı sipariş iptal edildi.`,
    cancMoney: "İptal edilen sipariş için sizden ücret alınmayacak. Ödeme daha önce alındıysa, ödeme yaptığınız yönteme iade edilecek.",
    cancShopSubject: (no: string) => `${no} numaralı sipariş iptal edildi`,
    cancShopHeading: (no: string) => `${no} numaralı sipariş iptal edildi`,
    cancShopIntro: (shop: string, no: string) => `${shop} için ${no} numaralı sipariş iptal edildi. Lütfen göndermeyin.`,
    resetSubject: "CarsiPazar şifrenizi sıfırlayın",
    resetHeading: "Şifrenizi sıfırlayın",
    resetIntro: {
      customer: "CarsiPazar hesabınız için şifre sıfırlama istendi. Bu isteği siz yaptıysanız aşağıdaki düğmeyle yeni bir şifre belirleyin.",
      seller: "CarsiPazar satıcı hesabınız için şifre sıfırlama istendi. Bu isteği siz yaptıysanız aşağıdaki düğmeyle yeni bir şifre belirleyin.",
      admin: "CarsiPazar yönetici hesabınız için şifre sıfırlama istendi. Bu isteği siz yaptıysanız aşağıdaki düğmeyle yeni bir şifre belirleyin.",
    },
    resetButton: "Yeni şifre belirleyin",
    resetExpiry: "Bu bağlantı yalnızca bir kez kullanılabilir ve 15 dakika geçerlidir.",
    resetIgnore: "Bu isteği siz yapmadıysanız bu e-postayı dikkate almayın. Şifreniz değişmez.",
    inviteSubject: (shop: string) => `CarsiPazar'da ${shop} ekibine davet edildiniz`,
    inviteHeading: "Davet edildiniz",
    inviteIntro: (shop: string) => `CarsiPazar'daki ${shop} mağazasının ekibine katılmaya davet edildiniz.`,
    inviteButton: "Daveti kabul edin",
    inviteExpiry: (d: string) => `Davet ${d} tarihine kadar geçerlidir.`,
    inviteIgnore: "Bu daveti beklemiyorsanız bu e-postayı dikkate almayın.",
    apprSubject: "Mağazanız onaylandı",
    apprHeading: (shop: string) => `${shop} onaylandı`,
    apprIntro: "CarsiPazar'daki mağazanız onaylandı. Mağazanızı tamamlamak ve ürün eklemek için satıcı paneline giriş yapabilirsiniz.",
    apprButton: "Satıcı panelini açın",
  },
}

export const strings = (lang: Lang) => T[lang] ?? T.en

function shopBlock(b: EmailBuilder, s: ReturnType<typeof strings>, lang: Lang, shop: ShopOrder, heading?: string, totalLabel?: string) {
  if (heading) b.subheading(heading)
  b.rows([
    ...shop.lines.map((l) => ({
      left: l.title,
      sub: [l.variant && l.variant !== l.title ? l.variant : null, s.qty(l.qty)].filter(Boolean).join(", "),
      right: money(l.lineTotal, shop.currency, lang),
    })),
    ...(shop.discount > 0 ? [{ left: s.discount, right: money(-shop.discount, shop.currency, lang) }] : []),
    { left: shop.deliveryName ? s.deliveryNamed(shop.deliveryName) : s.delivery, right: money(shop.delivery, shop.currency, lang) },
    { left: totalLabel ?? s.shopTotal, right: money(shop.total, shop.currency, lang), bold: true },
  ])
}

export function orderConfirmation(p: {
  lang: Lang
  firstName?: string
  shops: ShopOrder[]
  grandTotal: number
  currency: string
  address?: Address | null
  accountUrl?: string | null
}): EmailContent {
  const s = strings(p.lang)
  const nos = p.shops.map((x) => x.orderNo).filter(Boolean).join(", ")
  const b = new EmailBuilder()
  b.heading(s.confHeading).para(s.hello(p.firstName)).para(s.confIntro(p.shops.length))
  for (const shop of p.shops) {
    b.divider()
    shopBlock(b, s, p.lang, shop, s.confFrom(shop.shopName, shop.orderNo))
  }
  b.divider().rows([{ left: s.total, right: money(p.grandTotal, p.currency, p.lang), bold: true }])
  if (p.address) b.subheading(s.deliverTo).lines([p.address.name, ...p.address.lines].filter(Boolean))
  b.para(s.confNext)
  if (p.accountUrl) b.button(s.confView, p.accountUrl)
  else b.para(s.confGuest, { soft: true })
  return b.render({ lang: p.lang, subject: s.confSubject(nos), preheader: s.confIntro(p.shops.length), footer: s.footer })
}

export type Buyer = { name?: string | null; email?: string | null; phone?: string | null }

export function sellerNewOrder(p: { lang: Lang; shop: ShopOrder; address?: Address | null; buyer?: Buyer | null; orderUrl: string }): EmailContent {
  const s = strings(p.lang)
  const b = new EmailBuilder()
  b.heading(s.newHeading(p.shop.shopName)).para(s.newIntro(p.shop.orderNo))
  shopBlock(b, s, p.lang, p.shop, s.order(p.shop.orderNo), s.orderTotal)
  b.para(s.commissionNote, { soft: true, small: true })
  if (p.address) b.subheading(s.deliverTo).lines([p.address.name, ...p.address.lines].filter(Boolean))
  const contact = [p.buyer?.name, p.buyer?.email, p.buyer?.phone].map((x) => (x || "").trim()).filter(Boolean)
  if (contact.length) b.subheading(s.customer).lines(contact)
  b.button(s.newOpen, p.orderUrl)
  return b.render({ lang: p.lang, subject: s.newSubject(p.shop.orderNo), preheader: s.newIntro(p.shop.orderNo), footer: s.footerAccount })
}

export function dispatched(p: {
  lang: Lang
  firstName?: string
  shopName: string
  orderNo: string
  items: Array<{ title: string; qty: number }>
  tracking: Tracking[]
  accountUrl?: string | null
  trackingOnly?: boolean
}): EmailContent {
  const s = strings(p.lang)
  const b = new EmailBuilder()
  b.heading(p.trackingOnly ? s.trackHeading : s.dispHeading)
    .para(s.hello(p.firstName))
    .para(p.trackingOnly ? s.trackIntro(p.shopName, p.orderNo) : s.dispIntro(p.shopName, p.orderNo))
  if (p.items.length) b.lines(p.items.map((i) => `${i.title} × ${i.qty}`))
  if (p.tracking.length) {
    b.subheading(s.dispTracking)
    for (const t of p.tracking) {
      b.lines([t.number])
      if (t.url && /^https?:\/\//i.test(t.url)) b.button(s.dispTrackLink, t.url)
    }
  } else {
    b.para(s.dispNoTracking, { soft: true })
  }
  if (p.accountUrl) b.button(s.confView, p.accountUrl)
  const subject = p.trackingOnly ? s.trackSubject(p.orderNo) : s.dispSubject(p.shopName, p.orderNo)
  return b.render({ lang: p.lang, subject, preheader: s.dispIntro(p.shopName, p.orderNo), footer: s.footer })
}

export function orderCanceledShopper(p: { lang: Lang; firstName?: string; shopName: string; orderNo: string; accountUrl?: string | null }): EmailContent {
  const s = strings(p.lang)
  const b = new EmailBuilder()
  b.heading(s.cancHeading).para(s.hello(p.firstName)).para(s.cancIntro(p.shopName, p.orderNo)).para(s.cancMoney)
  if (p.accountUrl) b.button(s.confView, p.accountUrl)
  return b.render({ lang: p.lang, subject: s.cancSubject(p.orderNo), preheader: s.cancIntro(p.shopName, p.orderNo), footer: s.footer })
}

export function orderCanceledShop(p: { lang: Lang; shopName: string; orderNo: string; orderUrl: string }): EmailContent {
  const s = strings(p.lang)
  const b = new EmailBuilder()
  b.heading(s.cancShopHeading(p.orderNo)).para(s.cancShopIntro(p.shopName, p.orderNo)).button(s.newOpen, p.orderUrl)
  return b.render({ lang: p.lang, subject: s.cancShopSubject(p.orderNo), footer: s.footerAccount })
}

export function passwordReset(p: { lang: Lang; audience: "customer" | "seller" | "admin"; url: string }): EmailContent {
  const s = strings(p.lang)
  const b = new EmailBuilder()
  b.heading(s.resetHeading).para(s.resetIntro[p.audience]).button(s.resetButton, p.url).para(s.resetExpiry, { soft: true }).para(s.resetIgnore, { soft: true })
  return b.render({ lang: p.lang, subject: s.resetSubject, preheader: s.resetExpiry, footer: s.footerAccount })
}

export function memberInvite(p: { lang: Lang; shopName: string; url: string; expires?: string | null }): EmailContent {
  const s = strings(p.lang)
  const b = new EmailBuilder()
  b.heading(s.inviteHeading).para(s.inviteIntro(p.shopName)).button(s.inviteButton, p.url)
  if (p.expires) b.para(s.inviteExpiry(p.expires), { soft: true })
  b.para(s.inviteIgnore, { soft: true })
  return b.render({ lang: p.lang, subject: s.inviteSubject(p.shopName), footer: s.footerInvite })
}

export function sellerApproved(p: { lang: Lang; shopName: string; url: string }): EmailContent {
  const s = strings(p.lang)
  const b = new EmailBuilder()
  b.heading(s.apprHeading(p.shopName)).para(s.apprIntro).button(s.apprButton, p.url)
  return b.render({ lang: p.lang, subject: s.apprSubject, footer: s.footerAccount })
}
