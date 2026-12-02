import { Button } from '@/components/atoms/Button/Button';
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

export function CartEmpty() {
  return (
    <div className="col-span-12 pt-4 py-6 flex justify-center" data-testid="cart-empty">
      <div className="w-full max-w-[466px] flex flex-col">
        <p className="heading-md text-center">Nothing in your bag yet</p>
        <p className="mt-2 text-lg text-secondary text-center">
          Add something you like and it will wait here.
        </p>
        <LocalizedClientLink href="/categories" className="mt-6">
          <Button className="w-full py-3 flex justify-center items-center">
            Start shopping
          </Button>
        </LocalizedClientLink>
      </div>
    </div>
  )
}
