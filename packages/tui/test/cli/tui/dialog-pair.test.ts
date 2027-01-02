import { describe, expect, test } from "bun:test"
import { buildPairView } from "../../../src/component/dialog-pair"

describe("DialogPair.buildPairView", () => {
  test("detects device pairing via experimental.devices.p2pPairing and uses reachable URLs in QR payload with loopback fallback", () => {
    const code = "ABEiM0RVZneImaq7zN3u_w"
    const loopback = buildPairView(
      { urls: ["http://127.0.0.1:4096"], experimental: { devices: { p2pPairing: true } } },
      { code, expires_in: 300, experimental: { id: "pair_1" } },
    )
    expect(loopback.devices).toBe(true)
    expect(loopback.code).toBe(code)
    expect(loopback.links).toEqual([`http://127.0.0.1:4096/auth/connect/${code}`])
    expect(loopback.qrPayload).toBe(JSON.stringify({ code, urls: ["http://127.0.0.1:4096"] }))

    const mixed = buildPairView(
      { urls: ["http://127.0.0.1:4096", "http://192.168.1.20:4096"], experimental: { devices: { p2pPairing: true } } },
      { code, expires_in: 300, experimental: { id: "pair_2" } },
    )
    expect(mixed.devices).toBe(true)
    expect(mixed.qrPayload).toBe(JSON.stringify({ code, urls: ["http://192.168.1.20:4096"] }))
  })

  test("omits default relays and includes custom relays in QR payload", () => {
    const code = "ABEiM0RVZneImaq7zN3u_w"
    const pairing = { code, expires_in: 300, experimental: { id: "pair_1" } }
    const def = buildPairView(
      {
        urls: ["http://127.0.0.1:4096"],
        experimental: { devices: { p2pPairing: true, relays: ["wss://p2p.anoma.ly/ws/"] } },
      },
      pairing,
    )
    expect(def.qrPayload).toBe(JSON.stringify({ code, urls: ["http://127.0.0.1:4096"] }))

    const custom = buildPairView(
      {
        urls: ["http://127.0.0.1:4096"],
        experimental: { devices: { p2pPairing: true, relays: ["wss://relay.example.com/ws"] } },
      },
      pairing,
    )
    expect(custom.qrPayload).toBe(
      JSON.stringify({ code, urls: ["http://127.0.0.1:4096"], relays: ["wss://relay.example.com/ws"] }),
    )
  })

  test("emits QR payload when urls is empty and p2pPairing is true", () => {
    const code = "ABEiM0RVZneImaq7zN3u_w"
    const view = buildPairView(
      { urls: [], experimental: { devices: { p2pPairing: true, relays: ["wss://relay.example.com/ws"] } } },
      { code, expires_in: 300, experimental: { id: "pair_1" } },
    )
    expect(view.qrPayload).toBe(JSON.stringify({ code, relays: ["wss://relay.example.com/ws"] }))
  })

  test("preserves legacy pairing view when p2pPairing is not true and skips loopback QR URLs", () => {
    const code = "ABEiM0RVZneImaq7zN3u_w"
    const legacy = buildPairView(
      {
        urls: ["http://127.0.0.1:4096"],
        experimental: { devices: { p2pPairing: false, relays: ["wss://relay.example.com/ws"] } },
      },
      { code, expires_in: 300, experimental: { id: "pair_1" } },
    )
    expect(legacy.devices).toBe(false)
    expect(legacy.loopback).toBe(true)
    expect(legacy.localhost).toBe(`http://localhost:4096/auth/connect/${code}`)
    expect(legacy.qrPayload).toBeUndefined()

    const mixed = buildPairView(
      { urls: ["http://127.0.0.1:4096", "http://192.168.1.20:4096"], experimental: { devices: { p2pPairing: false } } },
      { code, expires_in: 300, experimental: { id: "pair_2" } },
    )
    expect(mixed.qrPayload).toBe(`http://192.168.1.20:4096/auth/connect/${code}`)
  })

  test("treats experimental.p2pPublished as authoritative over server.info p2pPairing", () => {
    const code = "ABEiM0RVZneImaq7zN3u_w"
    const offline = buildPairView(
      { urls: ["http://127.0.0.1:4096"], experimental: { devices: { p2pPairing: true } } },
      { code, expires_in: 300, experimental: { id: "pair_1", p2pPublished: false } },
    )
    expect(offline.devices).toBe(false)
    expect(offline.relayUnavailable).toBe(true)
    expect(offline.qrPayload).toBeUndefined()

    const recovered = buildPairView(
      { urls: ["http://127.0.0.1:4096"], experimental: { devices: { p2pPairing: false } } },
      { code, expires_in: 300, experimental: { id: "pair_2", p2pPublished: true } },
    )
    expect(recovered.devices).toBe(true)
    expect(recovered.relayUnavailable).toBe(false)
    expect(recovered.qrPayload).toBe(JSON.stringify({ code, urls: ["http://127.0.0.1:4096"] }))
  })
})
