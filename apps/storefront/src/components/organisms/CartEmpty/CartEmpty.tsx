import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

export function CartEmpty() {
  return (
    <div className="col-span-12 py-10" data-testid="cart-empty">
      <p className="heading-md">Nothing in your bag yet</p>
      <p className="mt-2 text-soft">Add something you like and it will wait here.</p>
      <LocalizedClientLink href="/categories" className="btn btn-primary mt-6">
        Start shopping
      </LocalizedClientLink>
    </div>
  )
}
