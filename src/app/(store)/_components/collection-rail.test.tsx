import { expect, test } from "bun:test"
import { render } from "@testing-library/react"
import { CollectionRail } from "./collection-rail"

test("an empty rail has no collection link", () => {
  const { container } = render(
    <CollectionRail
      slug='empty'
      title='Empty'
      offers={[]}
      shownCount={0}
      totalCount={0}
    />,
  )
  expect(container.querySelector("a")).toBeNull()
})
