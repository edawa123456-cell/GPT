"""Run with Python Playwright. Verify the layout boundary without a server."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

APP = Path(__file__).resolve().parents[1] / "app"

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page()
    page.route("**/*", lambda route: route.abort())
    # Parse with the browser so a misplaced closing brace or an unguarded
    # override at the bottom of either file fails even without sample markup.
    for filename in ("desktop.css", "blue-preview.css"):
        boundaries = page.evaluate("""text => {
            const sheet = new CSSStyleSheet();
            sheet.replaceSync(text);
            return [...sheet.cssRules].map(rule =>
                rule instanceof CSSMediaRule && rule.cssRules.length
                    ? rule.conditionText : rule.cssText.slice(0, 80));
        }""", (APP / filename).read_text())
        assert boundaries == ["(min-width: 1100px)"], (filename, boundaries)

    # The only desktop-class rules in the shared sheet are narrow-screen
    # fallbacks for the initial server render.
    leaked = page.evaluate("""text => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(text);
        function check(rules) {
            return [...rules].flatMap(rule => {
                if (rule.conditionText === '(max-width: 1099px)') return [];
                if (rule.cssRules && !rule.selectorText) return check(rule.cssRules);
                return rule.selectorText?.includes('.ttodDesktop') ? [rule.selectorText] : [];
            });
        }
        return check(sheet.cssRules);
    }""", (APP / "globals.css").read_text())
    assert not leaked, leaked
    browser.close()
