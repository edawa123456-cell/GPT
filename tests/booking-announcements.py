"""Playwright against localhost:3493. No provider traffic or actual submissions."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:3493'


def exercise(page, site, path, after_hours, verify=True, snap=lambda: None, keyboard=False):
    roadside = 'roadside' in path
    es = path.startswith('/es')
    attempts = []

    def activate(control):
        if keyboard:
            control.press('Enter')
        else:
            control.click()


    def intercept(route):
        req = route.request
        if req.url == site + '/api/route-distance':
            return route.fulfill(json={'exactMiles': 10, 'billedMiles': 10})
        if req.url == site + '/api/roadside-quote':
            return route.fulfill(json={'base': 65, 'travel': 15, 'total': 80, 'miles': 12})
        if req.url in [site + '/api/send-tow-request', site + '/api/send-roadside-request']:
            attempts.append(req.url)
            if len(attempts) == 1:
                return route.fulfill(status=502, json={'error': 'simulated'})
            return route.fulfill(json={'success': True, 'afterHoursRequest': after_hours})
        if req.url.startswith(site + '/') and req.method == 'GET' and '/api/' not in req.url:
            return route.continue_()
        return route.abort()

    page.route('**/*', intercept)
    page.add_init_script('window.google = {maps:{importLibrary:async () => ({AutocompleteSuggestion:{fetchAutocompleteSuggestions:async()=>({suggestions:[]})}})}}')
    page.goto(site + path)
    live = page.locator('.srOnly[role=status]')
    if verify:
        expect(live).to_have_text('')
        expect(live).to_have_attribute('aria-live', 'polite')
        expect(live).to_have_attribute('aria-atomic', 'true')
        assert live.evaluate("el => el.closest('[lang]').lang") == ('es' if es else 'en')
        live.evaluate('el => window.originalStatus = el')
    if roadside:
        page.locator('.roadsideChoice').first.click()
        page.locator('#roadside-type').select_option('sedan_suv')
        page.locator('#roadside-location').fill('Example A')
        activate(page.locator('button.primary[type=button]'))
        if keyboard:
            expect(page.locator('#roadside-name')).to_be_focused()
        expect(page.locator('#roadside-request strong').filter(has_text='$80')).to_be_visible()
        if verify:
            expect(live).to_have_text(('Precio total' if es else 'Total price') + ': $80')
        snap()
        fields = ['roadside-name', 'roadside-phone', 'roadside-vehicle']
        submit = page.locator('#roadside-request button[type=submit]')
    else:
        page.locator('#tow-pickup').fill('Example A')
        page.locator('#tow-destination').fill('Example B')
        submit = page.locator('#booking button[type=submit]')
        activate(submit)
        price = page.locator('.quotePrice')
        first = price.inner_text()
        book = page.locator('.quoteArea .bookButton')
        if keyboard:
            expect(book).to_be_focused()
        for changed in [False, True]:
            if changed:
                if keyboard:
                    page.locator('#tow-vehicle').focus()
                page.locator('#tow-vehicle').select_option('SUV')
                expect(price).not_to_have_text(first)
            if verify:
                expect(live).to_have_text(('Precio de tu servicio' if es else 'Your tow price') + ': ' + price.inner_text())
        snap()
        if keyboard:
            expect(page.locator('#tow-vehicle')).to_be_focused()
            book.press('Space')
            expect(page.locator('#booking .stepTitle')).to_be_focused()
            page.keyboard.press('Tab')
            expect(page.locator('#tow-name')).to_be_focused()
            page.locator('#booking form > button.bookButton').press('Enter')
            if page.viewport_size['width'] >= 1100:
                expect(page.locator('#tow-pickup')).to_be_focused()
            else:
                expect(book).to_be_focused()
        activate(book)
        if keyboard:
            expect(page.locator('#booking .stepTitle')).to_be_focused()
        fields = ['tow-name', 'tow-phone', 'tow-model']
    for field, text in zip(fields, ['Test Customer', '8175550123', 'Test SUV']):
        page.locator('#' + field).fill(text)
    activate(submit)
    expect(page.locator('.errorBox')).to_be_visible()
    if keyboard:
        expect(submit).to_be_focused()
    if verify:
        expect(live).to_have_text(('Precio total: $80' if es else 'Total price: $80') if roadside else '')
    activate(submit)
    receipt = page.locator('.confirmation')
    expect(receipt).to_be_visible()
    if verify:
        expected = receipt.locator('p').first.inner_text()
        if not roadside:
            expected = receipt.locator('h2').inner_text() + '. ' + expected
        expect(live).to_have_text(expected)
        assert live.evaluate('el => el === window.originalStatus')
        assert 'Test Customer' not in live.inner_text()
    snap()
    if keyboard:
        expect(receipt.locator('h2')).to_be_focused()
    activate(receipt.locator('button'))
    if keyboard:
        expect(page.locator('input[name=roadside-service]' if roadside else '#tow-pickup').first).to_be_focused()
    if verify:
        expect(live).to_have_text('')
    assert len(attempts) == 2


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        for width in [390, 1366]:
            for path in ['/', '/es', '/roadside-assistance', '/es/roadside-assistance']:
                page = browser.new_page(viewport={'width': width, 'height': 844},
                                        service_workers='block', reduced_motion='reduce')
                page.set_default_timeout(4000)
                exercise(page, BASE, path, width == 390)
                page.close()
                page = browser.new_page(viewport={'width': width, 'height': 844},
                                        service_workers='block', reduced_motion='reduce')
                page.set_default_timeout(4000)
                exercise(page, BASE, path, width == 390, keyboard=True)
                print(width, path, 'passed', flush=True)
                page.close()
        browser.close()
