'use strict';
/**
 * kitpages.js - the pages the kit itself draws for every app (sheets, sheet.js, where the GPU renderer runs the
 * screen; drawn into the page where it doesn't):
 *
 *   safeSheet(o)        safe mode (safeboot.js): what failed, where, the error, a setting it names; Try normal start
 *                       again, Reset settings to defaults (pressed twice), Log as QR.
 *                       o = { title, fails, last: { step, error, at }, setting, tryAgain(), reset(), qr() -> sheet }
 *   historySheet(st)    Settings history: who changed what and when (old -> new), Only my changes, Go back to
 *                       before this (pressed twice; undoable, it is in the history itself)
 *   banner(cv, t, o)    the red "Stopped by Stop all" strip over an app's page; o = { by, resume() }
 */
const { withAlpha } = require('./canvas');
const { list, pill, word } = require('./sheet');
const G = require('./gauges');

const W = 1600, TOP = 46, BOTTOM = 512, CONFIRM_MS = 5000;
const RED = '#e5332a';
const two = (n) => (n < 10 ? '0' : '') + n;
const when = (ms) => { const d = new Date(ms); return d.getDate() + '.' + two(d.getMonth() + 1) + '. ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
/* the kit's own wording in the three languages (sheet.js word()); the keys (step, who) stay as they are */
const stepWord = (a) => word(a[0], a[1], a[2]);
const STEPS = { start: ['while starting', '启动过程中', '起動中'], background: ['in its background work', '后台工作中', 'バックグラウンド処理中'], screen: ['drawing its first screen', '绘制首个界面时', '最初の画面の描画中'], running: ['soon after starting', '启动后不久', '起動直後'] };
const WHO = { user: ['You', '你', 'あなた'], app: ['The app', '应用', 'アプリ'], rollback: ['Went back', '已回退', '元に戻した'], reset: ['Reset to defaults', '已重置为默认值', '既定値にリセット'], safe: ['Safe mode reset', '安全模式重置', 'セーフモードでリセット'] };

function wrap(r, s, size, w, max) {
    const words = String(s).split(/\s+/), out = [];
    let line = '';
    words.forEach((wd) => {
        const tryLine = line ? line + ' ' + wd : wd;
        if (r.textWidth(tryLine, size) > w && line) { out.push(line); line = wd; } else line = tryLine;
    });
    if (line) out.push(line);
    if (out.length > max) { out.length = max; out[max - 1] += ' ...'; }
    return out;
}

/* ---------------- safe mode ---------------- */
function safeSheet(o) {
    let armed = 0, note = null;
    const actions = () => [
        { key: 'try', label: word('Try normal start again', '重试正常启动', '通常起動を再試行'), primary: true, run: () => { note = word('Starting normally ...', '正在正常启动……', '通常起動しています…'); return o.tryAgain(); } },
        {
            key: 'reset', label: armed && Date.now() - armed < CONFIRM_MS ? word('Press again: reset all settings', '再按一次：重置所有设置', 'もう一度押して全設定をリセット') : word('Reset settings to defaults', '将设置重置为默认值', '設定を既定値に戻す'), color: RED,
            run: () => {
                if (!armed || Date.now() - armed > CONFIRM_MS) { armed = Date.now(); note = word('Press again within 5 s to reset. Your settings now are kept in Settings history.', '请在 5 秒内再次按下以重置。 当前设置会保存在设置历史中。', '5 秒以内にもう一度押すとリセットします。 現在の設定は設定履歴に保存されます。'); return null; }
                armed = 0;
                const n = o.reset();
                note = word('Settings reset to defaults (' + n + ' changed; the old ones are in Settings history). Now Try normal start again.', '设置已重置为默认值（更改了 ' + n + ' 项；旧值在设置历史中）。 现在请重试正常启动。', '設定を既定値に戻しました（' + n + ' 件変更。 元の値は設定履歴にあります）。 通常起動を再試行してください。');
                return null;
            },
        },
        { key: 'qr', label: word('Log as QR', '生成二维码日志', 'QR ログ'), run: () => { const c = o.qr && o.qr(); if (c) sh.child = c; return null; } },
    ];
    const sh = {
        title: word('Safe mode', '安全模式', 'セーフモード'), focus: 0, controller: false, child: null,
        draw(r, t) {
            if (this.child) {
                return (this.child.draw(r, t) || []).map((q) => Object.assign({}, q, { act: () => Promise.resolve(q.act && q.act()).then((v) => { if (v === 'close') this.child = null; return null; }) }));
            }
            r.clear(t.bg);
            const last = o.last || {};
            // left: what happened
            const x = 40, y = TOP + 8, w = 980, h = BOTTOM - y - 4;
            r.roundRect(x, y, w, h, 18, withAlpha('#ffffff', 0.05));
            r.roundRect(x, y, 8, h, 4, RED);
            r.text(word('SAFE MODE', '安全模式', 'セーフモード'), x + 40, y + 58, 44, RED, { font: 'bold', spacing: 3 });
            wrap(r, word((o.title || 'The app') + ' failed to start ' + (o.fails || 2) + ' times in a row, so it started with the basics only.',
                (o.title || '应用') + ' 连续 ' + (o.fails || 2) + ' 次启动失败，因此仅以基本功能启动。',
                (o.title || 'アプリ') + ' は ' + (o.fails || 2) + ' 回連続で起動に失敗したため、基本機能のみで起動しました。'), 26, w - 80, 2)
                .forEach((l, i) => r.text(l, x + 40, y + 102 + i * 34, 26, t.text));
            const rows = [
                [word('WHERE IT FAILED', '失败位置', '失敗した場所'), STEPS[last.step] ? stepWord(STEPS[last.step]) : (last.step || word('not known', '未知', '不明'))],
                [word('WHEN', '时间', '日時'), last.at ? when(last.at) : '--'],
                [word('A SETTING IT NAMES', '涉及的设置', '関連する設定'), o.setting || word('none', '无', 'なし')],
            ];
            rows.forEach((rw, i) => {
                const tx = x + 40 + i * 310;
                r.text(rw[0], tx, y + 196, 18, t.dim, { font: 'bold', spacing: 1.5 });
                r.text(String(rw[1]), tx, y + 230, 26, i === 2 && o.setting ? t.warn : t.text, { font: 'bold' });
            });
            r.text(word('THE ERROR', '错误', 'エラー'), x + 40, y + 284, 18, t.dim, { font: 'bold', spacing: 1.5 });
            wrap(r, last.error || word('none was caught (it stopped or hung)', '未捕获到错误（应用停止或卡住）', 'エラーは捕捉されませんでした（停止または応答なし）'), 22, w - 80, 3).forEach((l, i) => r.text(l, x + 40, y + 316 + i * 30, 22, t.warn));
            r.text(word('Nothing runs in the background now, and your saved settings are untouched until you choose.', '目前后台没有运行任何内容；在你选择前，已保存的设置不会被更改。', '現在バックグラウンド処理はなく、選択するまで保存済みの設定は変更されません。'), x + 40, y + h - 24, 20, t.dim);
            // right: what to do
            const ax = x + w + 24, aw = W - 40 - ax, targets = [];
            r.text(word('WHAT YOU CAN DO', '你可以做什么', 'できること'), ax, y + 30, 18, t.dim, { font: 'bold', spacing: 1.5 });
            actions().forEach((a, i) => {
                const by = y + 52 + i * 86;
                pill(r, t, ax, by, aw, 66, a.label, this.controller ? i === this.focus : !!a.primary, { color: a.color });
                targets.push({ x: ax, y: by, w: aw, h: 66, act: () => a.run() });
            });
            if (note) wrap(r, note, 20, aw, 3).forEach((l, i) => r.text(l, ax, y + 334 + i * 28, 20, t.text));
            return targets;
        },
        move(d) { if (this.child) return this.child.move(d); this.controller = true; this.focus = Math.max(0, Math.min(2, this.focus + d)); },
        press() {
            if (this.child) return Promise.resolve(this.child.press()).then((v) => { if (v === 'close') this.child = null; return null; });
            this.controller = true;
            return actions()[this.focus].run();
        },
        back() {
            if (this.child) return Promise.resolve(this.child.back()).then((v) => { if (v === 'close') this.child = null; return null; });
            return null;        // (safe mode stays until the user chooses)
        },
    };
    return sh;
}

/** The safe page's frame (its tab and the SAFE MODE badge), drawn after safeSheet's draw where it is the app's page. */
function safeFrame(cv, t, title) { G.frame(cv, t, [title || word('Safe mode', '安全模式', 'セーフモード')], 0, [{ text: word('SAFE MODE', '安全模式', 'セーフモード'), color: RED }]); }

/* ---------------- Settings history ---------------- */
function valueText(settings, key, v) {
    const s = settings.item && settings.item(key);
    if (v === undefined) return word('(none)', '（无）', '（なし）');
    if (!s) return String(v);
    if (s.type === 'choice') { const op = (s.options || []).find((x) => x[0] === v); return op ? op[1] : String(v); }
    if (s.type === 'bool') return v ? word('On', '开启', 'オン') : word('Off', '关闭', 'オフ');
    if (s.type === 'number' && settings.numberText) return settings.numberText(s, v);
    return String(v);
}
function changeText(settings, c) {
    const s = settings.item && settings.item(c.key);
    return (s ? s.label : c.key) + word(': ', '：', '：') + valueText(settings, c.key, c.from) + word(' > ', ' → ', ' → ') + valueText(settings, c.key, c.to);
}

function historySheet(settings) {
    let mine = false, armed = -1, armedAt = 0, note = null;
    const shown = () => settings.history().map((e, i) => ({ e, i })).filter((x) => !mine || x.e.by === 'user');
    const sh = {
        title: word('Settings history', '设置历史', '設定履歴'), focus: 0, controller: false,
        rows() {
            const out = [{ label: word('Only my changes', '仅我的更改', '自分の変更のみ'), kind: 'toggle', on: mine }];
            shown().forEach((x) => {
                const e = x.e, more = e.changes.length > 1 ? word(' (+' + (e.changes.length - 1) + ' more)', '（另有 ' + (e.changes.length - 1) + ' 项）', '（他 ' + (e.changes.length - 1) + ' 件）') : '';
                const live = armed === x.i && Date.now() - armedAt < CONFIRM_MS;
                out.push({ label: when(e.at) + '   ' + (WHO[e.by] ? stepWord(WHO[e.by]) : e.by) + word(':  ', '：', '：') + changeText(settings, e.changes[0]) + more,
                    value: live ? word('Press again to go back', '再按一次以回退', 'もう一度押して元に戻す') : word('Go back to before this', '回退到此更改之前', 'この変更の前に戻す'), color: live ? RED : null });
            });
            return out;
        },
        draw(r, t) {
            r.clear(t.bg);
            const rows = this.rows();
            this.focus = Math.min(this.focus, rows.length - 1);
            r.text(note || (rows.length > 1 ? word('The last ' + (rows.length - 1) + ' changes, newest first. Going back is kept here too, so it can be undone.',
                '最近 ' + (rows.length - 1) + ' 条更改，最新的在前。回退操作也会记录在这里，可以撤销。',
                '直近 ' + (rows.length - 1) + ' 件の変更を新しい順に表示しています。元に戻す操作もここに残るので、取り消せます。')
                : word('No changes yet. Every change to a setting is kept here, with what it was before.',
                    '尚无更改。每次设置更改都会连同更改前的值一起保存在这里。',
                    'まだ変更はありません。設定の変更はすべて、変更前の値とともにここに保存されます。')), 44, TOP + 38, 22, note ? t.warn : t.dim);
            const targets = [];
            const bw = 150, bx = W - 40 - bw, by = TOP + 8;
            pill(r, t, bx, by, bw, 46, word('Done', '完成', '完了'), this.controller && this.focus === -1);
            targets.push({ x: bx - 10, y: by - 6, w: bw + 20, h: 58, act: () => 'close' });
            list(r, t, 'kit-history', rows, this.focus, TOP + 74, this.controller)
                .forEach((q) => targets.push(Object.assign(q, { act: () => { this.focus = q.i; return this.choose(); } })));
            return targets;
        },
        choose() {
            if (this.focus === 0) { mine = !mine; armed = -1; return null; }
            const x = shown()[this.focus - 1];
            if (!x) return null;
            if (armed !== x.i || Date.now() - armedAt > CONFIRM_MS) { armed = x.i; armedAt = Date.now(); note = null; return null; }
            armed = -1;
            const n = settings.restore(x.i).length;
            note = n ? word('Back to how it was before that change (' + n + ' setting' + (n === 1 ? '' : 's') + '). This is at the top now, so it can be undone.',
                '已回退到该更改之前的状态（' + n + ' 项设置）。该操作现在位于顶部，可以撤销。',
                'その変更前の状態に戻しました（設定 ' + n + ' 件）。この操作は先頭にあり、取り消せます。')
                : word('Nothing to change: the settings are already like that.', '无需更改：设置已经是该状态。', '変更はありません：設定はすでにその状態です。');
            this.focus = 1;
            return null;
        },
        move(d) { this.controller = true; this.focus = Math.max(-1, Math.min(this.rows().length - 1, this.focus + d)); },
        press() { this.controller = true; return this.focus === -1 ? 'close' : this.choose(); },
        back() { return 'close'; },
        top() { return this.focus === -1; },
        scroll(dy) { const st = list.scroll['kit-history']; if (st) { st.y += dy; st.drag = true; } },
        release() { const st = list.scroll['kit-history']; if (st) st.drag = false; },
    };
    return sh;
}

/* ---------------- Stop all banner ---------------- */
function banner(cv, t, o) {
    const x = 24, y = 50, w = W - 48, h = 56;
    cv.roundRect(x, y, w, h, 12, withAlpha(RED, 0.94));
    cv.text(word('STOPPED BY STOP ALL' + (o && o.by ? '  (from ' + o.by + ')' : ''), '已被“全部停止”停止' + (o && o.by ? '（来自 ' + o.by + '）' : ''), '「すべて停止」により停止' + (o && o.by ? '（' + o.by + ' より）' : '')), x + 24, y + 36, 24, '#ffffff', { font: 'bold', spacing: 2 });
    cv.text(word('Nothing is sent to the car.  Tap here to resume', '不会向车辆发送任何内容。点按此处恢复', '車両には何も送信されません。ここをタップして再開'), x + w - 24, y + 36, 22, '#ffffff', { align: 'right' });
    if (o && o.resume && cv.target) cv.target(x, y, w, h, () => o.resume(), 'kit-panic-resume', 12);
}

/**
 * The kit's own settings rows, for mgu.js and the emulator alike: Stop all (red, pressed twice) at the top, Settings
 * history at the bottom. o = { panic (panic.js Panic), saved: () => the Settings whose history is shown }.
 * Returns { first: () => [stop row], rows: () => [history row] } (ctx.kitFirstRows / ctx.kitRows).
 */
function kitRows(o) {
    let stopArmed = 0;
    const panic = o.panic;
    const stopRow = {
        // Getters: the runtime language can change while the app stays open; labels must follow it.
        get label() { return word('Stop all', '全部停止', 'すべて停止'); }, color: RED,
        value: () => (panic.on ? word('On (from ' + panic.by + '): press to resume', '已开启（来自 ' + panic.by + '）：按下以恢复', 'オン（' + panic.by + ' より）：押して再開') : Date.now() - stopArmed < 5000 ? word('Press again to stop every app', '再次按下以停止所有应用', 'もう一度押すとすべてのアプリを停止') : word('Stops every app\'s work on the car', '停止所有应用在车辆上的工作', 'すべてのアプリの車両に対する処理を停止します')),
        open: () => {
            if (panic.on) { panic.set(false); return null; }
            if (Date.now() - stopArmed > 5000) { stopArmed = Date.now(); return null; }
            stopArmed = 0;
            panic.set(true);
            return null;
        },
    };
    const historyRow = { get label() { return word('Settings history', '设置历史', '設定履歴'); }, value: () => o.saved().history().length + word(' changes kept', ' 条更改已保存', ' 件の変更を保存'), open: () => historySheet(o.saved()) };
    return { first: () => [stopRow], rows: () => [historyRow] };
}

module.exports = { safeSheet, safeFrame, historySheet, banner, valueText, changeText, kitRows };
