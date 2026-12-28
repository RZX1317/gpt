"""Run with Python and Playwright. Optionally pass the original HTML for comparison."""
import json
import shutil
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
PAGES = ["整体运行总览", "业务体系", "岗位与人员", "流程与关联关系", "运行评价", "主动运营与规划"]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def screens(page):
    results = {}
    for name in PAGES:
        page.locator("#nav").get_by_text(name, exact=True).click()
        expect(page.locator("h1")).to_have_text(name)
        tabs = page.locator(".ops-subhead .tabs button")
        for tab in tabs.all_inner_texts() or [""]:
            if tab:
                tabs.get_by_text(tab, exact=True).click()
                expect(page.locator(".ops-subhead .tabs button.active")).to_have_text(tab)
            results[name, tab] = page.locator("#main").inner_text()
    assert len(results) == 16
    return results


def edit_and_restore(page):
    def open_graph():
        page.locator("#nav").get_by_text("流程与关联关系").click()
        assert page.locator("[data-node-id]").count() > 0

    open_graph()
    page.locator(".texttool").click()
    note = page.get_by_label("自由文本", exact=True).last
    note.fill("测试交接说明")
    note.blur()
    page.reload()
    open_graph()
    expect(note).to_have_value("测试交接说明")
    page.locator("#nav").get_by_text("运行评价").click()
    page.get_by_text("保存评价快照", exact=True).click()
    with page.expect_download() as download:
        page.get_by_text("导出数据", exact=True).click()
    path = download.value.path()
    data = json.loads(path.read_text())
    assert len(data["snapshots"]) == 1 and data["schema"] == "overlay-v3"
    page.evaluate("localStorage.clear()")
    page.reload()
    page.once("dialog", lambda d: d.accept())
    page.locator("#importer").set_input_files(path)
    expect(page.locator("#toast")).to_have_text("导入成功")
    open_graph()
    expect(note).to_have_value("测试交接说明")


def run():
    handler = partial(Handler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        errors = []
        page = browser.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(3500)
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        actual = screens(page)
        if len(sys.argv) > 1:
            original = browser.new_page()
            original.route("http://localhost/reference", lambda r: r.fulfill(path=sys.argv[1]))
            original.goto("http://localhost/reference")
            for key, value in screens(original).items():
                assert actual[key] == value, key
            print("Original text matched on all 16 views")
        edit_and_restore(page)
        assert not errors, errors
        browser.close()
        server.shutdown()
        print("Passed navigation, canvas persistence, snapshot, export and restore")


if __name__ == "__main__":
    run()
