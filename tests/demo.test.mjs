import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from 'vite'

const base = process.env.PREVIEW_BASE ?? '/EnRouteDixonSupportTool/'
const roster = {
  aal: ['AAL123', '140', '247', 'KABQ', 'KATL./.MHZ.J4-20.EIC..KABQ'],
  n84: ['N84KT', '090', '528', 'KATL', 'KABQ./.KGLH..SQS..IGB..KATL'],
  n573: ['N573MD', '100', '573', 'KCBM', 'KJAN./.MHZ.V245.IGB..KCBM'],
  dal: ['DAL452', '160', '315', 'KIAH', 'KJAN./.MHZ..HEZ..KIAH'],
  n61: ['N61CF', '070', '186', 'KJAN', 'KMLU./.V18.MHZ..KJAN'],
  skw: ['SKW381', '150', '693', 'KHOU', 'KLIT./.MEI.V18..MHZ..MCB..KHOU'],
  n73: ['N73PW', '120', '402', 'KKCI', 'KHOU./.MCB.V9..MHZ..SQS..KKCI'],
  fft: ['FFT782', '170', '851', 'KABQ', 'KLIT./.IGB.J52.SQS..GLH..KABQ'],
}
let browser, server, origin
before(async () => {
  server = await preview({ base, preview: { host: '127.0.0.1', port: 0, open: false } })
  origin = 'http://127.0.0.1:' + server.httpServer.address().port
  browser = await chromium.launch(
    process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' },
  )
})
after(async () => {
  await browser?.close()
  if (server) await new Promise((resolve) => server.httpServer.close(resolve))
})

for (const [width, height] of [
  [1280, 720],
  [1920, 1080],
]) {
  test(`production classroom sequence at ${width}×${height}`, async () => {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
    try {
      const page = await context.newPage()
      const issues = [],
        external = [],
        missing = []
      page.on('response', (response) => {
        if (response.status() >= 400) missing.push(response.url())
      })
      page.on('pageerror', (e) => issues.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') issues.push(m.text())
      })
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url())
        if (url.origin !== origin || !url.pathname.startsWith(base)) {
          external.push(route.request().url())
          return route.abort()
        }
        return route.continue()
      })
      const frozen = new Date('2026-01-01T00:00:00Z')
      await page.clock.install({ time: frozen })
      await page.clock.pauseAt(new Date(frozen.getTime() + 1000))
      await page.goto(origin + base)
      await page.evaluate(() => document.fonts.ready)
      const btn = (n) => page.getByRole('button', { name: n, exact: true })
      const scope = (id) => page.locator('[data-track="' + id + '"]')
      const row = (id) => page.locator('[data-row="' + id + '"]')
      const dlg = page.getByRole('dialog')
      const timer = page.locator('.timer')
      const pos = (id) => scope(id).getAttribute('transform')
      const next = () => btn('Next event').click()
      const label = (n) => page.locator('[data-alert="' + n + '"]')
      const css = (el, prop) => el.evaluate((e, p) => getComputedStyle(e)[p], prop)
      const dir = 'screenshots/' + width + 'x' + height
      await mkdir(dir, { recursive: true })
      const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png' })
      async function checkRoster(departed) {
        const expectedCount = departed ? 8 : 7
        assert.equal(await page.locator('[data-track]').count(), expectedCount)
        assert.equal(await page.locator('[data-row]').count(), expectedCount)
        for (const [id, [call, altitude, cid, destination, filedRoute]] of Object.entries(roster)) {
          if (id === 'n573' && !departed) continue
          const block = scope(id).locator('.block-lines > text')
          assert.deepEqual(await block.allTextContents(), [call, altitude, cid, destination])
          assert.equal(await row(id).locator('td').nth(5).textContent(), altitude)
          assert.equal(await row(id).locator('.cid').textContent(), cid)
          assert.ok((await row(id).locator('td').nth(1).textContent()).includes(call))
          assert.equal(await row(id).locator('.route').textContent(), filedRoute)
          assert.ok(filedRoute.endsWith(destination))
        }
      }
      async function checkFit() {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        const bad = await page.locator('.acl-window td,.acl-window th,.tool').evaluateAll((nodes) =>
          nodes
            .filter((e) => {
              if (!e.textContent.trim()) return false
              const range = document.createRange()
              range.selectNodeContents(e)
              return (
                range.getBoundingClientRect().right > e.getBoundingClientRect().right + 1.5 ||
                range.getBoundingClientRect().right > innerWidth
              )
            })
            .map((e) => e.textContent),
        )
        assert.deepEqual(bad, [])
        const overlaps = await page.locator('.radar .block-lines').evaluateAll((blocks) => {
          const bounds = blocks.map((block) => block.getBoundingClientRect())
          const pairs = []
          for (const [i, first] of bounds.entries()) {
            for (let j = i + 1; j < bounds.length; j++) {
              const second = bounds[j]
              if (
                first.left < second.right &&
                second.left < first.right &&
                first.top < second.bottom &&
                second.top < first.bottom
              ) {
                pairs.push([
                  blocks[i].firstElementChild.textContent,
                  blocks[j].firstElementChild.textContent,
                ])
              }
            }
          }
          return pairs
        })
        assert.deepEqual(overlaps, [])
        assert.ok(await row('aal').locator('.route').isVisible())
      }
      async function checkPopup() {
        const p = await dlg.boundingBox(),
          a = await page.locator('.edst').boundingBox()
        assert.ok(
          p.x >= a.x &&
            p.y >= a.y &&
            p.x + p.width <= a.x + a.width &&
            p.y + p.height <= a.y + a.height,
        )
        assert.equal(await css(dlg, 'borderTopLeftRadius'), '0px')
        assert.equal(
          await css(dlg.locator('.dialog-title'), 'backgroundColor'),
          'rgb(83, 225, 182)',
        )
      }
      async function dismissPaths(kind) {
        await checkPopup()
        await checkFit()
        await btn('NO').click()
        assert.equal(await dlg.count(), 0)
        assert.equal(await label(kind).count(), 1)
        assert.equal(await css(label(kind), 'color'), 'rgb(198, 92, 255)')
        assert.equal(await label(kind).evaluate((e) => e === document.activeElement), true)
        await page.keyboard.press('Enter')
        await page.keyboard.press('Escape')
        assert.equal(await dlg.count(), 0)
        await label(kind).click()
        await btn('Close dialog').click()
        assert.equal(await dlg.count(), 0)
        await label(kind).click()
      }
      assert.equal(await page.title(), 'En Route Dixon Support Tool')
      assert.equal(
        await page.getByRole('heading', { level: 1 }).textContent(),
        'Enhancing En Route Air Traffic Control Through Artificial Intelligence',
      )
      assert.equal(await page.getByText('En Route Dixon Support Tool', { exact: true }).count(), 1)
      await page.clock.runFor(4000)
      assert.equal(await scope('aal').count(), 0)
      await shot('00-introduction')
      await btn('Start demo').click()
      assert.equal(await page.locator('.state').textContent(), 'Running')
      const speed = btn('2× speed')
      assert.equal(await speed.getAttribute('aria-pressed'), 'false')
      const originPos = await pos('aal')
      assert.equal(await scope('aal').count(), 1)
      assert.equal(await scope('dal').count(), 1)
      assert.equal(await scope('n573').count(), 0)
      assert.equal(await label('pvd').count(), 0)
      assert.deepEqual(await page.locator('thead th').allTextContents(), [
        'RYA',
        'Flight ID',
        'PA',
        '',
        'Type',
        'Alt.',
        'Code',
        'Hdg/Spd',
        'Route',
      ])
      await checkFit()
      await checkRoster(false)
      assert.equal(await page.locator('.radar .military text tspan').last().textContent(), '80B180')
      await shot('01-initial')
      assert.ok(
        await page.evaluate(
          () =>
            document.fonts.check('14px ScopeMono') &&
            [...document.fonts].some((f) => f.family === 'ScopeMono' && f.status === 'loaded'),
        ),
      )
      const sep = page.getByRole('separator')
      await sep.focus()
      await page.keyboard.press('ArrowRight')
      assert.equal(await sep.getAttribute('aria-valuenow'), '47')
      await page.keyboard.press('ArrowLeft')
      await page.clock.runFor(2999)
      assert.equal(await pos('aal'), originPos)
      await page.clock.runFor(1)
      const moving = await pos('aal')
      assert.notEqual(moving, originPos)
      await btn('Pause').click()
      await page.clock.runFor(6000)
      assert.equal(await pos('aal'), moving)
      await speed.click()
      assert.equal(await speed.getAttribute('aria-pressed'), 'true')
      await page.clock.runFor(2000)
      assert.equal(await pos('aal'), moving)
      await btn('Resume').click()
      await page.clock.runFor(13500)
      assert.equal(await timer.textContent(), '00:30 / 03:00')
      assert.equal(await dlg.count(), 0)
      assert.equal(
        await row('aal').getByRole('button', { name: '[PVD 67]', exact: true }).count(),
        1,
      )
      const pvdApproach = await pos('aal')
      await page.clock.runFor(6000)
      assert.equal(await dlg.count(), 0)
      assert.equal(await timer.textContent(), '00:42 / 03:00')
      assert.notEqual(await pos('aal'), pvdApproach)
      await speed.click()
      assert.equal(await speed.getAttribute('aria-pressed'), 'false')
      await label('pvd').click()
      const dalBefore = await pos('dal')
      await page.clock.runFor(33000)
      assert.equal(await timer.textContent(), '01:15 / 03:00')
      assert.notEqual(await pos('dal'), dalBefore)
      assert.equal(await label('moa').count(), 1)
      assert.match(await dlg.textContent(), /Send PVD to 67\?/)
      await dismissPaths('pvd')
      assert.equal(await scope('aal').locator('.p-marker').count(), 0)
      await btn('YES').click()
      assert.equal(await row('aal').locator('.sent').textContent(), '[PVD 67]')
      assert.equal(await css(row('aal').locator('.sent'), 'color'), 'rgb(255, 255, 0)')
      const p = scope('aal').locator('.p-marker')
      assert.equal(await p.textContent(), 'P')
      const pBox = await p.boundingBox(),
        callBox = await scope('aal').locator('.block-call').boundingBox()
      assert.ok(Math.abs(pBox.x + pBox.width / 2 - (callBox.x + callBox.width / 2)) < 2)
      assert.ok(pBox.y < callBox.y)
      await shot('02-pvd-sent')
      assert.equal(await scope('aal').locator('.p-marker').count(), 1)
      await checkRoster(true)
      await checkFit()
      assert.equal(await dlg.count(), 0)
      await label('moa').click()
      assert.match(await dlg.textContent(), /MERIDIAN 1 WEST, ACTIVE MOA/)
      assert.match(await dlg.textContent(), /MHZ\.\.SQS\.\.IGB\.\.KCBM/)
      await sep.focus()
      await page.keyboard.press('End')
      await checkPopup()
      await checkFit()
      for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowLeft')
      await shot('03-moa-dialog')
      await dismissPaths('moa')
      assert.equal(await row('n573').locator('.route').textContent(), 'KJAN./.MHZ.V245.IGB..KCBM')
      assert.equal(await label('handoff').count(), 0)
      const oldPos = await pos('n573')
      await btn('YES').click()
      assert.equal(await pos('n573'), oldPos)
      assert.equal(await label('moa').count(), 0)
      const route = row('n573').locator('.route')
      assert.equal(await route.textContent(), 'KJAN./.[MHZ..SQS..IGB]..KCBM')
      assert.equal(await route.locator('.amendment').textContent(), '[MHZ..SQS..IGB]')
      assert.equal(await css(route.locator('.amendment'), 'color'), 'rgb(0, 221, 229)')
      assert.equal(await css(route, 'color'), 'rgb(230, 233, 223)')
      await checkFit()
      await shot('04-moa-amended')
      const amendment = route.getByRole('button', { name: '[MHZ..SQS..IGB]', exact: true })
      await amendment.click()
      assert.equal(await dlg.getAttribute('class'), 'dialog route-dialog')
      assert.equal(await dlg.locator('.dialog-id').textContent(), '573 N573MD')
      assert.equal(await dlg.getByText('Send/Acknowledge Route').count(), 1)
      const routeBox = await amendment.boundingBox()
      const dialogBox = await dlg.boundingBox()
      assert.ok(dialogBox.x <= routeBox.x && dialogBox.x + dialogBox.width >= routeBox.x)
      assert.ok(dialogBox.y >= routeBox.y + routeBox.height)
      await shot('06-route-acknowledgment')
      await page.clock.runFor(3000)
      assert.equal(await timer.textContent(), '01:18 / 03:00')
      assert.notEqual(await pos('n573'), oldPos)
      await btn('Cancel').click()
      assert.equal(await dlg.count(), 0)
      assert.equal(await amendment.evaluate((el) => el === document.activeElement), true)
      assert.equal(await route.textContent(), 'KJAN./.[MHZ..SQS..IGB]..KCBM')
      const rotation = () => scope('n573').locator('.target-symbol').getAttribute('transform')
      const originalHeading = await rotation()
      await page.clock.runFor(3000)
      assert.equal(await rotation(), originalHeading)
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      assert.equal(await dlg.count(), 0)
      await amendment.click()
      const coordinates = (id) => scope(id).evaluate((target) => {
        const { e, f } = target.transform.baseVal.getItem(0).matrix
        return [e, f]
      })
      const startReroute = await coordinates('n573')
      const startDal = await coordinates('dal')
      const beforeAcknowledgment = await pos('n573')
      await btn('OK').click()
      assert.equal(await dlg.count(), 0)
      assert.equal(await pos('n573'), beforeAcknowledgment)
      assert.equal(await rotation(), originalHeading)
      assert.equal(await route.textContent(), 'KJAN./.MHZ..SQS..IGB..KCBM')
      assert.equal(await amendment.count(), 0)
      assert.equal(await css(route, 'color'), 'rgb(230, 233, 223)')
      await page.clock.runFor(3000)
      assert.notEqual(await pos('n573'), beforeAcknowledgment)
      assert.notEqual(await rotation(), originalHeading)
      const [x, y] = await coordinates('n573')
      const [dalX, dalY] = await coordinates('dal')
      const rerouteStep = Math.hypot(x - startReroute[0], y - startReroute[1])
      const dalStep = Math.hypot(dalX - startDal[0], dalY - startDal[1])
      assert.ok(Math.abs(rerouteStep - dalStep) < 0.1)
      assert.ok(y < startReroute[1])
      await shot('07-route-finalized')
      await next()
      assert.equal(await timer.textContent(), '02:15 / 03:00')
      assert.equal(await dlg.count(), 0)
      await label('handoff').click()
      assert.match(await dlg.textContent(), /Initiate handoff to H40\?/)
      await dismissPaths('handoff')
      const dal = scope('dal')
      assert.equal(await dal.locator('.cid-line').textContent(), '315')
      assert.equal(await dal.locator('.r-marker').count(), 0)
      assert.equal(await dal.locator('.destination').textContent(), 'KIAH')
      await btn('YES').click()
      assert.equal(await label('handoff').count(), 0)
      assert.equal(await dal.locator('.cid-line').textContent(), '3150-H40')
      assert.deepEqual(await dal.locator('.block-lines > text').allTextContents(), [
        'DAL452',
        '160',
        '3150-H40',
        'KIAH',
      ])
      await checkFit()
      const r = dal.locator('.r-marker'),
        cid = dal.locator('.cid-line')
      assert.equal(await row('dal').evaluate((e) => document.activeElement === e), true)
      assert.equal(await r.textContent(), 'R')
      assert.equal(await r.getAttribute('y'), await cid.getAttribute('y'))
      const rb = await r.boundingBox(),
        cb = await cid.boundingBox(),
        dest = await dal.locator('.destination').boundingBox()
      assert.ok(rb.x + rb.width < cb.x && dest.y > cb.y && Math.abs(dest.x - cb.x) < 1)
      assert.equal(await page.locator('svg .r-marker').count(), 1)
      assert.equal(await page.locator('svg .p-marker').count(), 1)
      const handPos = await pos('dal')
      await shot('05-handoff-initiated')
      await page.clock.runFor(45000)
      assert.notEqual(await pos('dal'), handPos)
      assert.equal(await timer.textContent(), '03:00 / 03:00')
      const [, finalY] = await coordinates('n573')
      assert.ok(finalY < y && finalY > 308)
      await checkFit()
      assert.equal(await page.locator('.state').textContent(), 'Complete')
      assert.equal(await cid.textContent(), '3150-H40')
      assert.equal(
        await page.locator('[data-track]').count(),
        await page.locator('[data-row]').count(),
      )
      await btn('Reset').click()
      assert.equal(await speed.getAttribute('aria-pressed'), 'false')
      assert.equal(await pos('aal'), originPos)
      assert.equal(await scope('n573').count(), 0)
      assert.equal(
        await page.locator('.r-marker,.p-marker,.sent,.notice,.dialog,.amendment').count(),
        0,
      )
      await checkRoster(false)
      assert.equal(await timer.textContent(), '00:00 / 03:00')
      await page.clock.runFor(9000)
      assert.equal(await pos('aal'), originPos)
      await btn('Start').click()
      await page.clock.runFor(60000)
      await checkRoster(true)
      assert.equal(await rotation(), originalHeading)
      assert.deepEqual(issues, [])
      assert.deepEqual(external, [])
      assert.deepEqual(missing, [])
    } finally {
      await context.close()
    }
  })
}

test('native full screen enters and exits from presenter control', async () => {
  // macOS Chrome grants native fullscreen in a visible browser window.
  const visible = process.platform === 'darwin'
  const native = visible
    ? await chromium.launch({
        headless: false,
        ...(process.env.CHROME_BIN
          ? { executablePath: process.env.CHROME_BIN }
          : { channel: 'chrome' }),
      })
    : browser
  const page = await native.newPage({ viewport: null })
  page.setDefaultTimeout(8000)
  try {
    await page.goto(origin + base)
    await page.bringToFront()
    await page.getByRole('button', { name: 'Start demo', exact: true }).click()
    await page.getByRole('button', { name: 'Full screen', exact: true }).click()
    const exit = page.getByRole('button', { name: 'Exit full screen', exact: true })
    await exit.waitFor()
    assert.ok(await page.evaluate(() => !!document.fullscreenElement))
    await exit.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Full screen', exact: true }).waitFor()
    assert.equal(await page.evaluate(() => document.fullscreenElement), null)
  } finally {
    await page.close()
    if (visible) await native.close()
  }
})
