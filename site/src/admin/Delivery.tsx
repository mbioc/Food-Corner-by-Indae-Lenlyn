import { Zones } from './MenuManager'
import { Page } from './ui'

/** Delivery areas and rates: add, edit, switch off or delete them. */
export function Delivery() {
  return (
    <Page title="Delivery rates">
      <p className="-mt-3 mb-5 max-w-2xl text-ink-soft">
        These are the areas customers choose at checkout. Tap an area to change its name or fee, or to delete it. Switch one off to hide it from customers without deleting it.
      </p>
      <Zones />
    </Page>
  )
}
