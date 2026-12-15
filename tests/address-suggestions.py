"""Run with Python Playwright on localhost:3493. Build with a dummy
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY. All provider responses are simulated.
"""
import os
from playwright.sync_api import sync_playwright, expect

BASE = 'http://127.0.0.1:3493'
MOCK = """
window.requests = [];
window.google = {maps:{importLibrary:async () => ({
  AutocompleteSessionToken: class {},
  AutocompleteSuggestion:{fetchAutocompleteSuggestions: req =>
    new Promise((resolve, reject) => requests.push({
      req, reject, finish: (suffixes = [' Street']) => resolve({suggestions:
        suffixes.map(s => ({placePrediction:{text:req.input + s}}))
      })
    }))}
})}};
"""


def intercept(route):
    req = route.request
    if req.url == BASE + '/api/route-distance':
        return route.fulfill(json={'exactMiles': 3.4, 'billedMiles': 4})
    if req.url.startswith(BASE + '/') and req.method == 'GET':
        return route.continue_()
    return route.abort()


def exercise(page, path, roadside):
    page.goto(BASE + path)
    field = page.locator('#roadside-location' if roadside else '#booking input').first
    options = page.locator('.addressSuggestion')
    field.fill('First')
    page.wait_for_function('requests.length === 1')
    page.wait_for_timeout(400)
    assert page.evaluate('requests.length') == 1
    field.fill('')
    page.evaluate('requests[0].finish()')
    page.wait_for_timeout(350)
    expect(options).to_have_count(0)
    field.fill('Second')
    page.wait_for_function('requests.length === 2')
    field.fill('Third')
    page.wait_for_function('requests.length === 3')
    page.evaluate('requests[2].finish()')
    expect(options).to_have_text('Third Street')
    page.evaluate("requests[1].reject(new Error('late'))")
    page.wait_for_timeout(100)
    expect(options).to_have_text('Third Street')
    options.click()
    expect(field).to_have_value('Third Street')
    page.wait_for_timeout(400)
    assert page.evaluate('requests.length') == 3
    expect(options).to_have_count(0)
    field.fill('Fourth')
    page.wait_for_function('requests.length === 4')
    page.evaluate("requests[3].reject(new Error('unavailable'))")
    message = ('No pudimos obtener sugerencias' if roadside else 'No se pudieron cargar las sugerencias') if path.startswith('/es') else ('Could not fetch suggestions' if roadside else 'Google address suggestions could not load')
    expect(page.get_by_text(message, exact=False)).to_be_visible()
    if not roadside:
        page.locator('#booking input').nth(1).fill('Last')
        page.wait_for_function('requests.length === 5')
        page.locator('#booking button[type=submit]').click()
        expect(page.locator('.quotePrice')).to_be_visible()
        page.evaluate('requests[4].finish()')
        page.wait_for_timeout(350)
        expect(options).to_have_count(0)
    assert page.evaluate("requests.every(r => r.req.language === 'en')")
    assert page.evaluate('requests[1].req.sessionToken === requests[2].req.sessionToken')
    assert page.evaluate('requests[2].req.sessionToken !== requests[3].req.sessionToken')


def keyboard(page, path, roadside):
    page.goto(BASE + path)
    page.evaluate("document.addEventListener('submit', e => {e.preventDefault(); window.didSubmit = true})")
    ids = ['roadside-location'] if roadside else ['tow-pickup', 'tow-destination']
    for index, name in enumerate(ids):
        field = page.locator('#' + name)
        label = page.locator('label[for="' + name + '"]').inner_text()
        expect(field).to_have_accessible_name(label)
        expect(field).to_have_attribute('role', 'combobox')
        expect(field).to_have_attribute('aria-expanded', 'false')
        options = page.get_by_role('option').and_(page.locator('.addressSuggestion'))
        for offset, action in enumerate(['Escape', 'Tab', 'Enter']):
            count = index * 3 + offset + 1
            typed = 'Sample' + str(count)
            field.fill(typed)
            page.wait_for_function('n => requests.length === n', arg=count)
            page.evaluate("requests.at(-1).finish([' Street', ' Drive'])")
            expect(options).to_have_count(2)
            expect(page.get_by_role('listbox', name=label)).to_have_id(field.get_attribute('aria-controls'))
            expect(field).to_have_attribute('aria-expanded', 'true')
            for key, pos in [('ArrowUp', 1), ('ArrowUp', 0), ('ArrowDown', 1)]:
                field.press(key)
                expect(field).to_be_focused()
                expect(options.nth(pos)).to_have_attribute('aria-selected', 'true')
                expect(options.nth(pos)).to_have_id(field.get_attribute('aria-activedescendant'))
            field.press(action)
            expect(field).to_have_value(typed + (' Drive' if action == 'Enter' else ''))
            expect(field).to_have_attribute('aria-expanded', 'false')
            expect(options).to_have_count(0)
            assert field.get_attribute('aria-activedescendant') is None
            assert field.get_attribute('aria-controls') is None
            if action == 'Tab':
                expect(field).not_to_be_focused()
            else:
                expect(field).to_be_focused()
            assert not page.evaluate('window.didSubmit')
        page.wait_for_timeout(350)
        assert page.evaluate('requests.length') == (index + 1) * 3
        assert page.evaluate("requests.every(r => r.req.language === 'en')")


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
        for width, agent in [(390, 'Mozilla/5.0 (iPhone) Mobile'), (1366, 'Mozilla/5.0 Desktop')]:
            page = browser.new_page(viewport={'width': width, 'height': 844},
                                    user_agent=agent, service_workers='block')
            page.set_default_timeout(4000)
            page.route('**/*', intercept)
            page.add_init_script(MOCK)
            for prefix in ['', '/es']:
                for roadside in [False, True]:
                    path = prefix + ('/roadside-assistance' if roadside else '') or '/'
                    keyboard(page, path, roadside)
                    exercise(page, path, roadside)
                    print(width, path, 'passed', flush=True)
            page.close()
        browser.close()
