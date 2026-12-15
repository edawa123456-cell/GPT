"""Run with Python Playwright against a local production build on port 3493.
Start with npm run start -- -H 127.0.0.1 -p 3493. No external services used.
"""
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect


BASE = 'http://127.0.0.1:3493'


def local_only(route):
    request = route.request
    if (request.url.startswith(BASE + '/') and request.method == 'GET'
            and not urlsplit(request.url).path.startswith('/api/')):
        return route.continue_()
    return route.abort()


# Deliberately ignore cancellation so a late completion exercises the UI guard.
MOCK = """
const original = window.fetch.bind(window);
window.trips = [];
window.sent = [];
window.fetch = (url, options) => {
  if (url === '/api/route-distance') {
    return new Promise((resolve, reject) => {
      trips.push({signal: options.signal, reject,
        finish: miles => resolve(Response.json({exactMiles:miles, billedMiles:Math.ceil(miles)}))});
    });
  }
  if (url === '/api/send-tow-request') {
    sent.push(JSON.parse(options.body));
    return Promise.resolve(Response.json({success:true}));
  }
  return original(url, options);
};
"""


def exercise(page, path):
    page.goto(BASE + path)
    fields = page.locator('#booking input')
    submit = page.locator('#booking button[type=submit]')
    quote = page.locator('.quoteArea')
    fields.nth(0).fill('Example A')
    fields.nth(1).fill('Example B')
    submit.click()
    page.wait_for_function('trips.length === 1')
    fields.nth(1).fill('Example C')
    assert page.evaluate('trips[0].signal.aborted')
    expect(submit).to_be_enabled()
    submit.click()
    page.wait_for_function('trips.length === 2')
    fields.nth(0).fill('Example D')
    assert page.evaluate('trips[1].signal.aborted')
    submit.click()
    page.wait_for_function('trips.length === 3')
    page.evaluate("trips[1].reject(new Error('stale error'))")
    page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
    expect(submit).to_be_disabled()
    expect(page.locator('#booking .errorBox')).to_have_count(0)
    expect(quote).to_have_count(0)
    page.evaluate('trips[2].finish(17.6)')
    expect(quote).to_contain_text('17.6')
    price = page.locator('.quotePrice').inner_text().strip()
    page.evaluate('trips[0].finish(3.4)')
    page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
    expect(quote).to_contain_text('17.6')
    quote.locator('.bookButton').click()
    for i, value in enumerate(['Test', '8175550123', 'Test Sedan']):
        fields.nth(i).fill(value)
    submit.click()
    page.wait_for_function('sent.length === 1')
    booking = page.evaluate('sent[0]')
    assert (booking['pickup'], booking['destination']) == ('Example D', 'Example C')
    assert booking['miles'] == 17.6 and price == '$' + str(booking['total'])


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        for width, agent in [(390, 'Mozilla/5.0 (iPhone) Mobile'), (1366, 'Mozilla/5.0 Desktop')]:
            page = browser.new_page(viewport={'width': width, 'height': 844},
                                    user_agent=agent, service_workers='block')
            page.route('**/*', local_only)
            page.add_init_script(MOCK)
            for path in ['/', '/es']:
                exercise(page, path)
                print(width, path, 'passed', flush=True)
            page.close()
        browser.close()
