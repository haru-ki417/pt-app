"""スマホ幅のブラウザーで開き、練習・2つ選ぶ問題・範囲・模擬試験・暗記表・引き継ぎ・オフライン起動まで通るか確かめる。

使い方: pip install playwright && playwright install chromium
        python3 tests/smoke.py            （CHROME_PATH で使うブラウザーを指定できる）
"""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
handler = functools.partial(Quiet, directory=ROOT)
server = socketserver.TCPServer(("127.0.0.1", 0), handler)
port = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://localhost:{port}/"

failed = []
def check(cond, msg):
    print(("  OK  " if cond else "  NG  ") + msg)
    if not cond: failed.append(msg)

# 文字切れ（欄からのはみ出し）と、ことばのまとまりの途中の改行を探す
LAYOUT = """(sel)=>{const root=document.querySelector(sel),bad=[],mid=[];
 root.querySelectorAll('td,th,li,p,h2,h3,h4,.gl,td.ax div,.what,.age,label,.sh-sub').forEach(e=>{if(e.scrollWidth>e.clientWidth+1)bad.push('はみ出し:'+e.textContent.trim().slice(0,20))});
 root.querySelectorAll('.jp:not(.loose)').forEach(s=>{if(s.getClientRects().length>1)bad.push('分断:'+s.textContent)});
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
 while(n=w.nextNode()){const pe=n.parentNode;if(pe.closest('.jp,script,style'))continue;if(getComputedStyle(pe).writingMode.startsWith('vertical'))continue;
   const t=n.nodeValue;if(!/[\u3040-\u9fff]/.test(t)||t.trim().length<2)continue;
   const r=document.createRange();let top=null;
   for(let i=0;i<t.length;i++){r.setStart(n,i);r.setEnd(n,i+1);const rc=r.getClientRects()[0];if(!rc||!rc.width)continue;if(top!==null&&rc.top>top+3)mid.push(t.slice(Math.max(0,i-4),i)+'｜'+t.slice(i,i+4));top=rc.top;}}
 return {bad,mid};}"""

def answer_current(page, correct=True):
    """いま表示中の問題に答える（correct=True なら正解を選ぶ）"""
    q = page.evaluate("({a:set[idx].a})")
    a = q["a"] if isinstance(q["a"], list) else [q["a"]]
    if not correct:
        n = page.locator("#quiz .choice").count()
        a = [i for i in range(n) if i not in a][:len(a)]
    for i in a:
        page.click(f'#quiz .choice[data-i="{i}"]')
    if len(a) == 2:
        page.click("#go2")

with sync_playwright() as p:
    opts = {"executable_path": os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}
    browser = p.chromium.launch(**opts)
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    page.goto(url)
    check(page.locator(".fbox").count() == page.evaluate("FIELDS.length"), "学習ホームに全分野が並ぶ")
    check("あと" in page.inner_text(".count"), "試験までの残り日数が出る")
    page.evaluate("navigator.serviceWorker.ready")
    time.sleep(1)

    # 今日の学習
    page.click("text=今日の学習を始める")
    n = int(page.locator("#quiz .meta > span >> nth=1").inner_text().split("/")[1])
    check(n >= 5, f"今日の学習が始まる（{n}問）")
    for i in range(n):
        answer_current(page, correct=(i % 3 != 0))
        check(page.locator("#quiz .exp").count() == 1, f"{i+1}問目に答えると解説が出る") if i < 2 else None
        page.click("#nx")
    check(page.locator("#quiz .score").count() == 1, "最後まで解くと結果が出る")
    check(page.evaluate("S.day[today()]") == n, "今日解いた数が記録される")
    page.click("#quiz >> text=戻る")

    # 2つ選ぶ問題
    page.evaluate("set=[Q.find(q=>Array.isArray(q.a))];idx=0;correct=0;missed=[];hits=[];go('quiz');render()")
    check(page.locator("#go2").is_disabled(), "2つ選ぶ問題は1つ選んだだけでは解答できない")
    a = page.evaluate("set[0].a")
    page.click(f'#quiz .choice[data-i="{a[0]}"]')
    check(page.locator("#go2").is_disabled(), "1つ目を選んでもまだ押せない")
    page.click(f'#quiz .choice[data-i="{a[1]}"]')
    page.click("#go2")
    check("正解" in page.inner_text("#fb .v"), "2つとも正しく選ぶと正解になる")
    check(page.locator("#quiz .choice.ok").count() == 2, "正解の2つが示される")

    # 実地・ドリル・分野別
    page.click(".tab[data-v=home]")
    page.click("text=実地（症例）10問")
    check(page.locator("#quiz .tag", has_text="実地").count() == 1, "実地問題に「実地」の印が付く")
    page.click("#quiz >> text=やめる")
    page.click("text=暗記ドリル10問")
    check(page.locator("#quiz .tag", has_text="ドリル").count() == 1, "暗記ドリルが出る")
    answer_current(page)
    check(page.locator("#quiz .choice.ok").count() == 1, "ドリルで正解が示される")
    page.click("#quiz >> text=やめる")
    page.click(".fbox >> nth=0 >> .fbtn >> nth=0")
    check(page.locator("#quiz .meta").inner_text().startswith("解剖学"), "分野別の練習が開く")
    page.click("#quiz >> text=やめる")

    # 図の問題
    page.click("text=図の問題10問")
    check(page.locator("#quiz .fig svg").count() == 1, "図の問題で図が表示される")
    answer_current(page)
    check(page.locator("#quiz .exp").count() == 1, "図の問題に答えると解説が出る")
    page.click("#quiz >> text=やめる")

    # 間違い・チェック
    wr = page.evaluate("cntWr(lists({}))")
    check(wr > 0, "間違えた問題が数えられる")
    page.click("#home .cnt >> nth=1")
    m = int(page.locator("#quiz .meta > span >> nth=1").inner_text().split("/")[1])
    check(m == min(20, wr), "間違いだけで解ける")
    page.click("#quiz .mark")
    check(page.evaluate("Object.keys(S.mk).length") == 1, "☆ でチェックが付く")
    page.click("#quiz >> text=やめる")

    # 範囲
    page.click(".tab[data-v=topics]")
    check(page.locator(".trow").count() == page.evaluate("TOPICS.length"), "範囲に全項目が並ぶ")
    page.click(".trow >> nth=3")
    check(page.locator("#topic h3", has_text="要点").count() == 1, "項目を開くと要点が出る")
    page.click("#topic >> text=この項目を10問")
    answer_current(page)
    check(page.locator("#quiz .exp").count() == 1, "項目別の練習で解ける")

    # 模擬試験（本番形式）
    page.click(".tab[data-v=mockhome]")
    page.click("text=本番形式 100問")
    check(page.locator(".mhead").inner_text().startswith("問 1/100"), "本番形式の模試が100問で始まる")
    order = page.evaluate("S.cur.qs.map(x=>{const q=mq(x);return q.x?'J':FIELD[q.f].kind})")
    check(order[:20] == ["J"] * 20 and order[20:50] == ["pt"] * 30 and order[50:] == ["base"] * 50, "実地20→理学療法30→専門基礎50の順")
    ids = page.evaluate("S.cur.qs.filter(x=>x.kid!==undefined).map(x=>x.kid)")
    check(len(ids) == len(set(ids)), "模試の中で同じ問題が重ならない")
    check("2:4" in page.inner_text("#mtime") or "2:3" in page.inner_text("#mtime"), "残り時間が2時間40分から始まる")
    # 全問に正解を入れる（2つ選ぶ問題も）
    for i in range(100):
        a = page.evaluate("(()=>{const q=mq(S.cur.qs[S.cur.idx]);return q.a})()")
        for k in (a if isinstance(a, list) else [a]):
            page.evaluate(f"mockPick({k})")
        if i < 99: page.evaluate("mockGo(S.cur.idx+1)")
    page.reload()
    page.click(".tab[data-v=mockhome]")
    check(page.locator("text=続きから").count() == 1, "閉じても模試の続きから再開できる")
    page.click("text=続きから")
    page.click("text=問題の一覧・提出")
    page.click("#msub"); page.click("#msub")
    check(page.locator("#mock .score").inner_text().startswith("140"), "全問正解で 140/140点（一般80点＋実地20問×3点）")
    check(page.locator("details.rev").count() == 100, "100問の見直しが出る")
    check(page.locator("#mock .badge", has_text="合格基準に到達").count() == 1, "合格判定が出る")
    page.click("text=模試のページへ")
    check(page.locator(".trend i").count() == 1, "模試の記録が残る")
    # ハーフ：未解答で提出すると不合格
    page.click("text=ハーフ 50問")
    check(page.locator(".mhead").inner_text().startswith("問 1/50"), "ハーフの模試が50問で始まる")
    page.click("text=問題の一覧・提出"); page.click("#msub"); page.click("#msub")
    check(page.locator("#mock .score").inner_text().startswith("0"), "未解答で提出すると0点")

    # 暗記表
    page.click(".tab[data-v=memo]")
    for i in range(7):
        page.click(f"#memo .subtabs button >> nth={i}")
        check(page.locator("#memo .card").count() >= 1, f"暗記表のタブ {i+1} が出る")
        r = page.evaluate(LAYOUT, "#memo")
        check(not r["bad"] and not r["mid"], f"暗記表のタブ {i+1} で文字切れ・途中の改行がない " + " ".join(r["bad"][:5] + r["mid"][:5]))

    # 印刷用の暗記表
    check(page.locator("#memo a.printlink").count() == 1, "暗記表に印刷用へのリンクがある")
    pp = ctx.new_page(); perr = []
    pp.on("pageerror", lambda e: perr.append(str(e)))
    pp.goto(url + "print.html")
    check(pp.locator("#paper .sheet").count() == 7, "印刷用の暗記表が7枚出る")
    check(pp.locator(".ruler td.bar").count() == 9, "髄節の物差しに脊髄の反射が9本並ぶ")
    check(pp.locator(".gantt .gb").count() == pp.evaluate("DEV_RF.length"), "反射の時期の棒がすべて出る")
    rows = pp.evaluate("ROM.length"); check(pp.locator(".rom td.deg").count() == rows, "ROMがすべての運動で出る")
    pp.check("#mode input[value=red]")
    check("m-red" in pp.evaluate("document.body.className"), "赤シート用に切り替えられる")
    pp.check("#mode input[value=blank]")
    check(pp.evaluate("getComputedStyle(document.querySelector('.ans')).color") == "rgba(0, 0, 0, 0)", "書き込み用では答えが見えない")
    pp.uncheck("#sheets input[value=mus]")
    check(pp.locator("#paper .sheet").count() == 6 and pp.locator("#s-mus").count() == 0, "印刷する表を選べる")
    pp.reload()
    check(pp.locator("#paper .sheet").count() == 6 and "m-blank" in pp.evaluate("document.body.className"), "印刷の設定が残る")
    check(pp.evaluate("localStorage.getItem('ptkokushi_v1')") == page.evaluate("localStorage.getItem('ptkokushi_v1')"), "印刷の設定で成績が変わらない")
    # 文字切れ・ことばの途中の改行がないか（印刷と同じ A4 の幅で、3つの見せ方×チェック欄あり・なし）
    pp.check("#sheets input[value=mus]")
    pp.set_viewport_size({"width": 1000, "height": 1200}); pp.emulate_media(media="print")
    for form in ["study", "app"]:
        for mode in ["plain", "red", "blank"]:
            for chk in [True, False]:
                pp.evaluate(f"P.form='{form}';P.mode='{mode}';P.chk={str(chk).lower()};render()")
                r = pp.evaluate(LAYOUT, "#paper")
                check(not r["bad"] and not r["mid"], f"印刷（{form}・{mode}・チェック欄{'あり' if chk else 'なし'}）で文字切れ・途中の改行がない " + " ".join(r["bad"][:5] + r["mid"][:5]))
    check(pp.locator("#paper .sheet.app").count() == 7 and pp.locator("#paper .app td").count() > 300, "アプリと同じ形でも7枚の表が出る")
    pp.evaluate("P.form='study';render()")
    pp.emulate_media(media="screen")
    check(not perr, "印刷用の暗記表でエラーが出ない " + "; ".join(perr))
    pp.close()

    # 推定得点
    page.click(".tab[data-v=home]")
    check("/280" in page.inner_text("#home") or "あと" in page.inner_text("#home"), "推定得点（280点満点）か、あと何問かが出る")

    # 設定：試験日と引き継ぎ
    page.click("#home >> text=設定・記録の引き継ぎ")
    page.fill("#exd", "2028-02-20"); page.click("#exs")
    check("2028/02/20" in page.inner_text(".count"), "試験日を変えられる")
    page.click("#home >> text=設定・記録の引き継ぎ")
    page.click("#bk")
    code = page.input_value("#bkt")
    check(len(code) > 100, "引き継ぎ用のコードができる")
    before = page.evaluate("Object.keys(S.st).length")
    page.click("#rs"); page.click("#rs")
    check(page.evaluate("Object.keys(S.st).length") == 0, "記録をリセットできる")
    page.click("#home >> text=設定・記録の引き継ぎ")
    page.fill("#bkt", "こわれたコード"); page.click("#rd")
    check("読み込めませんでした" in page.inner_text("#bkm"), "こわれたコードは読み込まない")
    page.fill("#bkt", code); page.click("#rd")
    check(page.evaluate("Object.keys(S.st).length") == 0, "1 回押しただけでは記録を置き換えない")
    check(f"{before}問" in page.inner_text("#bkm"), "読み込む前にコードの記録の件数を見せる")
    page.click("#rd")
    check(page.evaluate("Object.keys(S.st).length") == before, "コードを貼ると記録が戻る")
    with page.expect_download() as dl:
        page.click("#fl")
    check(dl.value.suggested_filename.startswith("pt-kokushi-record-"), "記録をファイルに保存できる")
    check(page.evaluate("JSON.parse(localStorage.getItem('ptkokushi_v1')).exam") == "2028-02-20", "試験日も引き継がれる")

    ctx.set_offline(True)
    server.shutdown()
    page.reload()
    check(page.locator(".fbox").count() == page.evaluate("FIELDS.length"), "オフラインでも開ける")
    page.click("text=ミックス10問")
    check(page.locator("#quiz .qtext").count() == 1, "オフラインでも問題が出る")

    check(not errors, "スクリプトのエラーがない" + (f": {errors}" if errors else ""))
    browser.close()

print("\n失敗 %d 件" % len(failed) if failed else "\nすべて OK")
sys.exit(1 if failed else 0)
