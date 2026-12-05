import { describe, expect, test } from "bun:test"
import {
  findInsecureViews,
  findMissingSearchPathFunctions,
} from "./securityCheck"

describe("findInsecureViews", () => {
  test("passes when all views set security_invoker=true", () => {
    expect(
      findInsecureViews([
        { view_name: "vw_offer_cards", reloptions: ["security_invoker=true"] },
        { view_name: "vw_bag_totals", reloptions: ["security_invoker=true"] },
      ]),
    ).toEqual([])
  })

  test("flags views with null or missing security_invoker", () => {
    expect(
      findInsecureViews([
        { view_name: "vw_ok", reloptions: ["security_invoker=true"] },
        { view_name: "vw_null", reloptions: null },
        { view_name: "vw_false", reloptions: ["security_invoker=false"] },
      ]),
    ).toEqual(["vw_null", "vw_false"])
  })
})

describe("findMissingSearchPathFunctions", () => {
  test("passes when all SECURITY DEFINER functions pin search_path", () => {
    expect(
      findMissingSearchPathFunctions([
        { proname: "init_payment_attempt", proconfig: ['search_path=""'] },
        { proname: "add_to_bag", proconfig: ["search_path=public"] },
      ]),
    ).toEqual([])
  })

  test("flags functions with null proconfig or no search_path entry", () => {
    expect(
      findMissingSearchPathFunctions([
        { proname: "fn_ok", proconfig: ['search_path=""'] },
        { proname: "fn_null", proconfig: null },
        { proname: "fn_other", proconfig: ["statement_timeout=5000"] },
      ]),
    ).toEqual(["fn_null", "fn_other"])
  })
})
