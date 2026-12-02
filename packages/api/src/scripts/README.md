# Custom CLI Script

A custom CLI script is a function to execute through Medusa's CLI tool. This is useful when creating custom Medusa tooling to run as a CLI tool.

> Learn more about custom CLI scripts in [this documentation](https://docs.medusajs.com/learn/fundamentals/custom-cli-scripts).

## How to Create a Custom CLI Script?

To create a custom CLI script, create a TypeScript or JavaScript file under the `src/scripts` directory. The file must default export a function.

For example, create the file `src/scripts/my-script.ts` with the following content:

```ts title="src/scripts/my-script.ts"
import { 
  ExecArgs,
} from "@medusajs/framework/types"

export default async function myScript ({
  container
}: ExecArgs) {
  const productModuleService = container.resolve("product")

  const [, count] = await productModuleService.listAndCountProducts()

  console.log(`You have ${count} product(s)`)
}
```

The function receives as a parameter an object having a `container` property, which is an instance of the Medusa Container. Use it to resolve resources in your Medusa application.

---

## How to Run Custom CLI Script?

To run the custom CLI script, run the `exec` command:

```bash
npx medusa exec ./src/scripts/my-script.ts
```

---

## Custom CLI Script Arguments

Your script can accept arguments from the command line. Arguments are passed to the function's object parameter in the `args` property.

For example:

```ts
import { ExecArgs } from "@medusajs/framework/types"

export default async function myScript ({
  args
}: ExecArgs) {
  console.log(`The arguments you passed: ${args}`)
}
```

Then, pass the arguments in the `exec` command after the file path:

```bash
npx medusa exec ./src/scripts/my-script.ts arg1 arg2
```

---

# Catalogue script (`catalogue.ts`)

Replaces the footwear demo data with the department-store catalogue: 11 departments,
54 groups, 347 categories, Colour / Size / Material attributes, 8 sample shops and
110 sample products with GBP offers and Pexels photographs. Data lives in
`data/` (`category-tree.json`, `shops.ts`, `products.ts`; products are keyed by
Pexels photo id).

Run it on a database that is in the state "seed.ts then uk-gbp.ts" (or already
catalogued: it is idempotent and creates nothing on a second run):

```bash
cd packages/api
CATALOGUE_SELLER_PASSWORD='choose-a-password' bunx medusa exec ./src/scripts/catalogue.ts
```

* `CATALOGUE_SELLER_PASSWORD` is the password for `shop1@carsipazar.test` ...
  `shop8@carsipazar.test`. If unset, a random password is generated per shop and
  never printed.
* `STOREFRONT_REVALIDATE_URL` and `STOREFRONT_REVALIDATE_SECRET` (the variables the
  revalidate subscriber uses, same `.env`) make the script POST the storefront cache
  tags at the end. If they are unset it prints the curl command instead.
* The script refuses to remove the demo data if any order references the demo
  sellers or products.

After the run (needed because `medusa exec` is a separate process from the API):

1. Restart the API process (it caches the sales-channel stock-location list in
   memory; until then `/store/offers` reports 0 stock).
2. If `/store/offers` is empty or stale, rebuild the index through the running API:
   `POST /admin/index/sync` with `{"strategy":"full"}` (admin bearer token).
3. Verify:

```bash
packages/api/src/scripts/check-catalogue.sh https://api.example.com pk_publishable_key
```

(needs `curl` and `jq`; prints PASS/FAIL per check, exit code 1 on any failure).
Locally: `./check-catalogue.sh http://127.0.0.1:9000 $(/home/claude/tools/mercur-stack.sh status | sed -n 's/^publishable key: //p')`.
