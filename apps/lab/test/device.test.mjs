// The device's name a round's Check numbers carry, and how a version and a count of triangles are said.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { trianglesOf } from '../src/frame/frames.ts'
import { deviceName } from '../src/rounds/device.ts'
import { shipCommand, versionLabel } from '../src/rounds/versions.ts'

const MAC_WEBKIT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)'
const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1'
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'

test('the device is named with what drew the lab on it', () => {
  assert.equal(deviceName({ agent: MAC_WEBKIT, app: true, touches: 0 }), 'Mac · control center')
  assert.equal(deviceName({ agent: IPHONE_SAFARI, app: false, touches: 5 }), 'iPhone · Safari')
  assert.equal(deviceName({ agent: MAC_CHROME, app: false, touches: 0 }), 'Mac · Chrome')
  // An iPad says it is a Mac; its touch screen gives it away.
  assert.equal(deviceName({ agent: MAC_WEBKIT, app: true, touches: 5 }), 'iPad · control center')
})

test('a version says whether it is on brgv.io, and how it ships', () => {
  assert.equal(versionLabel({ number: 1, shipping: 'shipped' }), 'v1 · on brgv.io')
  assert.equal(versionLabel({ number: 2, shipping: 'not shipped' }), 'v2 · not shipped')
  assert.equal(versionLabel({ number: 3, shipping: 'shipping' }), 'v3 · shipping')
  assert.equal(shipCommand('dunes', 2), 'brgv world ship dunes 2')
})

test('triangles are counted in thousands and millions', () => {
  assert.equal(trianglesOf(207_016), '207 k triangles')
  assert.equal(trianglesOf(1_200_000), '1.2 M triangles')
  assert.equal(trianglesOf(2_000_000), '2 M triangles')
  assert.equal(trianglesOf(2), '2 triangles')
})
