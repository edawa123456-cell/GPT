"""Playwright against localhost:3493. All routes and bookings are simulated."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:3493'


def exercise(page, path):
    trips, requests, errors = [], [], []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def intercept(route):
        req = route.request
        if req.url == BASE + '/api/route-distance':
            trips.append(route)
        elif req.url == BASE + '/api/send-tow-request':
            requests.append(route)
        elif req.url.startswith(BASE + '/') and req.method == 'GET' and '/api/' not in req.url:
            route.continue_()
        else:
            route.abort()

    def resize(width):
        page.set_viewport_size({'width': width, 'height': 850})
        expect(page.locator('main.ttodDesktopRefresh')).to_have_count(int(width >= 1100))
        expect(page.locator('#booking')).to_have_count(1)

    page.route('**/*', intercept)
    page.goto(BASE + path)
    resize(1099)
    inputs = page.locator('#booking input')
    selects = page.locator('#booking select')
    submit = page.locator('#booking button[type=submit]')
    inputs.nth(0).fill('Example A')
    inputs.nth(1).fill('Example B')
    selects.nth(0).select_option('SUV')
    selects.nth(1).select_option('No')
    selects.nth(2).select_option('Schedule for later')
    page.locator('input[type=date]').fill('2099-10-23')
    page.locator('input[type=time]').fill('14:30')
    resize(1100)
    assert inputs.first.input_value() == 'Example A', 'pickup lost on resize'
    expect(inputs.nth(1)).to_have_value('Example B')
    expect(selects.nth(0)).to_have_value('SUV')
    expect(selects.nth(1)).to_have_value('No')
    expect(page.locator('input[type=date]')).to_have_value('2099-10-23')
    expect(page.locator('input[type=time]')).to_have_value('14:30')
    with page.expect_request(BASE + '/api/route-distance'):
        submit.click()
    resize(768)
    trips[0].fulfill(json={'exactMiles': 3.4, 'billedMiles': 4})
    price = page.locator('.quotePrice').inner_text()
    resize(1366)
    expect(page.locator('.quotePrice')).to_have_text(price)
    page.locator('.quoteArea .bookButton').click()
    details = ['Test Customer', '8175550123', 'Test SUV']
    for i, value in enumerate(details):
        inputs.nth(i).fill(value)
    consent = page.locator('input[type=checkbox]')
    consent.check()
    resize(390)
    for i, value in enumerate(details):
        expect(inputs.nth(i)).to_have_value(value)
    expect(consent).to_be_checked()
    with page.expect_request(BASE + '/api/send-tow-request'):
        submit.click()
    resize(1100)
    expect(submit).to_be_disabled()
    requests[0].fulfill(json={'success': True})
    receipt = page.get_by_text('Solicitud recibida' if path == '/es' else 'Tow request received', exact=False).first
    expect(receipt).to_be_visible()
    resize(1099)
    expect(receipt).to_be_visible()
    expect(page.locator('#booking')).to_contain_text('Test Customer')
    assert len(trips) == len(requests) == 1
    assert not errors, errors
    print(path, 'resize passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for path in ['/', '/es']:
        page = browser.new_page(service_workers='block', reduced_motion='reduce')
        page.set_default_timeout(4000)
        exercise(page, path)
        page.close()
    browser.close()
