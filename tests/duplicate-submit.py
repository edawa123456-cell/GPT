"""Run with Python Playwright against localhost:3493. No provider traffic."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:3493'


def exercise(page, path, roadside):
    attempts = []

    def intercept(route):
        req = route.request
        if req.url == BASE + '/api/route-distance':
            return route.fulfill(json={'exactMiles': 3.4, 'billedMiles': 4})
        if req.url == BASE + '/api/roadside-quote':
            return route.fulfill(json={'base': 65, 'travel': 15, 'total': 80, 'miles': 12})
        if req.url in [BASE + '/api/send-tow-request', BASE + '/api/send-roadside-request']:
            attempts.append(req.headers.get('idempotency-key'))
            if len(attempts) == 1:
                return route.abort()
            return route.fulfill(json={'success': True})
        if req.url.startswith(BASE + '/') and req.method == 'GET' and '/api/' not in req.url:
            return route.continue_()
        return route.abort()

    page.route('**/*', intercept)
    page.goto(BASE + path)
    if roadside:
        page.locator('.roadsideChoice').first.click()
        page.locator('#roadside-type').select_option('sedan_suv')
        page.locator('#roadside-location').fill('Example pickup')
        page.locator('button.primary[type=button]').click()
        fields = [page.locator('#roadside-' + k) for k in ('name', 'phone', 'vehicle')]
        submit = page.locator('button[type=submit]')
        receipt = page.locator('.confirmation')
    else:
        inputs = page.locator('#booking input')
        inputs.nth(0).fill('Example pickup')
        inputs.nth(1).fill('Example destination')
        submit = page.locator('#booking button[type=submit]')
        submit.click()
        page.locator('.quoteArea .bookButton').click()
        fields = [inputs.nth(i) for i in range(3)]
        receipt = page.get_by_text('Solicitud recibida' if path == '/es' else 'Tow request received', exact=False).first
    for field, value in zip(fields, ['Test Customer', '8175550123', 'Test SUV']):
        field.fill(value)
    expect(submit).to_be_enabled()
    with page.expect_event('requestfailed', predicate=lambda req: '/api/send-' in req.url):
        submit.evaluate("""button => {
            const form = button.form;
            form.requestSubmit();
            form.requestSubmit();
        }""")
    expect(submit).to_be_enabled()
    assert len(attempts) == 1 and attempts[0], attempts
    submit.click()
    expect(receipt).to_be_visible()
    assert attempts == [attempts[0], attempts[0]]
    print(path, page.viewport_size['width'], 'passed')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width in [390, 1366]:
        for path in ['/', '/es', '/roadside-assistance', '/es/roadside-assistance']:
            page = browser.new_page(viewport={'width': width, 'height': 844}, service_workers='block', reduced_motion='reduce')
            page.set_default_timeout(5000)
            exercise(page, path, 'roadside' in path)
            page.close()
    browser.close()
