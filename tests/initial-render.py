"""Run with Playwright against a local production build on port 3493."""
import os
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:3493'
DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605.1.15'
ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) Mobile Safari/537.36'


def intercept(route):
    req = route.request
    if req.method == 'GET' and req.url.startswith((BASE + '/_next/', BASE + '/tow-truck-')) and req.resource_type != 'script':
        return route.continue_()
    if req.url.startswith(BASE + '/') and req.resource_type == 'document':
        return route.continue_()
    return route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width, agent, hint in [(390, ANDROID, False), (768, DESKTOP, False),
                               (1099, DESKTOP, True), (1100, ANDROID, True),
                               (1366, DESKTOP, False)]:
        page = browser.new_page(user_agent=agent, viewport={'width': width, 'height': 844},
                                java_script_enabled=False)
        if hint:
            page.set_extra_http_headers({'Sec-CH-Viewport-Width': str(width)})
        page.route('**/*', intercept)
        for path in ['/', '/es', '/pricing', '/es/pricing', '/roadside-assistance', '/es/roadside-assistance']:
            assert page.goto(BASE + path).status == 200
            assert page.locator('.ttodDesktopNav').first.is_visible() == (width >= 1100), (width, path)
            assert page.locator('.siteMenu').first.is_visible() == (width < 1100), (width, path)
            if path in ['/', '/es']:
                assert page.locator('#booking').count() == 1
                assert page.locator('#booking').bounding_box()['y'] < 844, (width, path)
                assert page.locator('svg').evaluate_all(
                    'icons => icons.every(i => i.getBoundingClientRect().width < 64)'
                ), (width, path)
        page.close()
        print(width, 'initial layout passed')
    browser.close()
