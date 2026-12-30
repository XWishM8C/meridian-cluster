'use strict';
/* page-words.js - the centre page's settings words in the language chosen in the settings, and the words a start waited
 * for kept in a form the page can draw again when the language changes.
 *
 * English, Simplified Chinese and Japanese. English is what the source tree and the bench see; a package built with a
 * language already carries translated settings labels, so localizeSettings() sets every label and option from the
 * setting's KEY and option VALUE, never from the English text it may be replacing. */
const { tr } = require('./words');

/* the cluster's content modes (the "content" setting): contentWord() names one for the cluster's toast, so the
 * mode words live here once and the setting's options are the same table. [English, 中文, 日本語] */
const CONTENT = {
  auto: ['Auto', '自动', '自動'],
  nav: ['Navigation', '导航', 'ナビ'],
  audio: ['Audio', '音频', 'オーディオ'],
};

/* settings: labels by setting key, option texts by option value, units by setting key. [English, 中文, 日本語] */
const SETTINGS = {
  language: { label: ['Cluster language', '仪表盘语言', 'メーターの言語'], options: {
    auto: ['Auto (follow the app)', '自动（跟随应用）', '自動（アプリに合わせる）'],
    'zh-CN': ['简体中文', '简体中文', '简体中文'],
    'ja-JP': ['日本語', '日本語', '日本語'],
    en: ['English', 'English', 'English'],
  } },
  opening: { label: ['Opening animation', '开场动画', 'オープニングアニメーション'], options: {
    light: ['One light', '一线光', '一筋の光'],
    red: ['Red line', '红线', 'レッドライン'],
    road: ['Night road', '夜路', 'ナイトロード'],
  } },
  autostart: { label: ['Start with the car', '随车辆启动', '車両の起動に合わせて開始'], options: {
    on: ['On', '开启', 'オン'],
    off: ['Off: press Start theme', '关闭：需手动启动主题', 'オフ：「テーマを開始」を押して開始'],
  } },
  modes: { label: ['Show the theme in', '主题显示模式', 'テーマを表示するモード'], options: {
    all: ['Every drive mode', '所有驾驶模式', 'すべての走行モード'],
    sport: ['Sport only', '仅 Sport', 'Sport のみ'],
    calm: ['Every mode except Sport', '除 Sport 外的所有模式', 'Sport 以外のすべてのモード'],
  } },
  palette: { label: ['Theme colors', '主题配色', 'テーマ配色'], options: {
    copper: ['Copper', '固定铜棕', '固定カッパー'],
    mode: ['Follow the drive mode', '跟随驾驶模式', '走行モードに追従'],
    sport: ['Sport red', '固定运动红', '固定スポーツレッド'],
    eco: ['ECO ice blue', '固定冰蓝', '固定アイスブルー'],
  } },
  unit_speed: { label: ['Speed in', '车速单位', '速度の単位'], options: {
    us: ['mph', 'mph', 'mph'], metric: ['km/h', 'km/h', 'km/h'],
  } },
  unit_distance: { label: ['Distance in', '距离单位', '距離の単位'], options: {
    us: ['Miles', '英里', 'マイル'], metric: ['Kilometers', '公里', 'キロメートル'],
  } },
  distanceMode: { label: ['Lower left distance', '左下角里程', '左下の距離'], options: {
    odo: ['Odometer', '总里程', '総走行距離'],
    bc: ['Since refueling', '本次加油', '今回の給油以降'],
    drive: ['Current drive', '本次行驶', '今回の走行'],
  } },
  unit_temp: { label: ['Temperature in', '温度单位', '温度の単位'], options: {
    us: ['Fahrenheit', '华氏度', '華氏'], metric: ['Celsius', '摄氏度', '摂氏'],
  } },
  unit_fuel: { label: ['Fuel use in', '油耗单位', '燃費の単位'], options: {
    us: ['mpg', 'mpg', 'mpg'], metric: ['l/100 km', 'l/100 km', 'l/100 km'],
  } },
  speed: { label: ['Speed shown', '显示车速', '表示する速度'], options: {
    bmw: ['As BMW shows it: a little above the true speed', '按 BMW 显示：略高于实际车速', 'BMW の表示どおり：実速度より少し高め'],
    true: ['True speed', '实际车速', '実速度'],
  } },
  clock: { label: ['Clock', '时钟', '時計'], options: {
    '12h': ['12-hour (2:35)', '12 小时制（2:35）', '12 時間制（2:35）'],
    '24h': ['24-hour (14:35)', '24 小时制（14:35）', '24 時間制（14:35）'],
  } },
  map: { label: ['Phone map', '手机地图', 'スマートフォンの地図'], options: {
    on: ['On: connect the phone map', '开启：接入手机地图', 'オン：スマートフォンの地図を接続'],
    off: ['Off', '关闭', 'オフ'],
  } },
  turns: { label: ['Turn card', '转向卡片', 'ターンカード'], options: { on: ['On', '开启', 'オン'], off: ['Off', '关闭', 'オフ'] } },
  signStyle: { label: ['Speed limit sign', '限速牌样式', '制限速度標識'], options: {
    auto: ['Automatic', '自动', '自動'],
    circle: ['Circle', '圆形', '円形'],
    rect: ['Rectangle', '长方形', '長方形'],
  } },
  cold: { label: ['Rev limit while the oil is cold', '冷机油转速限制', 'オイル低温時の回転数制限'], options: { on: ['On', '开启', 'オン'], off: ['Off', '关闭', 'オフ'] } },
  messages: { label: ['Room for BMW\'s messages', '为 BMW 提示留出空间', 'BMW メッセージ用の余白'], options: {
    on: ['On: the foot line opens for them', '开启：有提示时展开底部栏', 'オン：メッセージがあると下部バーを開く'],
    off: ['Off', '关闭', 'オフ'],
  } },
  tank_l: { label: ['Fuel tank', '油箱容量', '燃料タンク容量'], unit: ['liters', '升', 'リットル'] },
  left_cards: { label: ['Left card', '左上角卡片', '左上カード'], options: {
    off: ['Off', '不显示', '非表示'],
    performance: ['Performance', '性能', 'パフォーマンス'],
    tyres: ['Tyres', '胎压', 'タイヤ'],
    daily: ['Performance + Tyres', '性能 + 胎压', 'パフォーマンス + タイヤ'],
    all_off: ['Performance + Tyres + Off', '性能 + 胎压 + 不显示', 'パフォーマンス + タイヤ + 非表示'],
  } },
  scroll: { label: ['Scroll long text', '长文字滚动', '長い文字をスクロール'], options: {
    on: ['On', '开启', 'オン'],
    off: ['Off', '关闭', 'オフ'],
  } },
  content: { label: ['Cluster content', '仪表盘内容', 'メーターの表示内容'], options: CONTENT },
  lyrics: { label: ['Live lyrics', '实时歌词', 'ライブ歌詞'], options: {
    off: ['Off', '关闭', 'オフ'],
    on: ['On: show text sent by the player', '开启：显示播放器发送的文字', 'オン：プレーヤーが送る文字を表示'],
  } },
  wheel: { label: ['Steering-wheel roller', '方向盘滚轮', 'ハンドルのローラー'], options: {
    content: ['Switch content', '切换内容', '内容を切り替え'],
    native: ['BMW\'s own lists', '原车列表', '車両のリスト'],
  } },
};

/** A content mode's name in the language chosen now (for the cluster's toast: tr('Content: ', '内容：', '表示内容：') + contentWord(mode)). */
function contentWord(value) { const w = CONTENT[value]; return w ? tr(w[0], w[1], w[2]) : String(value); }

/** Put the language chosen now into a settings schema (in place): labels, option texts and units. */
function localizeSettings(schema) {
  (schema || []).forEach((s) => {
    const w = SETTINGS[s.key];
    if (!w) return;
    if (w.label) s.label = tr(w.label[0], w.label[1], w.label[2]);
    if (w.unit && s.unit !== undefined) s.unit = tr(w.unit[0], w.unit[1], w.unit[2]);
    if (w.options) (s.options || []).forEach((o) => { const t = w.options[o[0]]; if (t) o[1] = tr(t[0], t[1], t[2]); });
  });
}

/* the car's value kinds as the page names them (feed.report()) */
const KINDS = {
  speed: ['车速', '車速'], revs: ['转速', '回転数'], 'oil and water': ['油温与水温', 'オイル・水温'], outside: ['车外温度', '外気温'],
  range: ['续航里程', '航続距離'], 'fuel use': ['油耗', '燃費'], 'car on or off': ['车辆开关状态', '車両のオン・オフ'], 'drive mode': ['驾驶模式', '走行モード'],
  'cruise control': ['定速巡航', 'クルーズコントロール'], 'speed limit': ['限速', '制限速度'], 'BMW messages': ['BMW 提示', 'BMW メッセージ'], arrival: ['到达时间', '到着時刻'],
  tires: ['胎压', 'タイヤ空気圧'], doors: ['车门', 'ドア'], volume: ['音量', '音量'], 'next limit': ['下一限速', '次の制限速度'], 'trip computer': ['行程电脑', 'トリップコンピューター'],
};
/** One value kind from feed.report() in the language chosen now. */
function kindWord(name) { const w = KINDS[name]; return w ? tr(name, w[0], w[1]) : name; }

/* What a start waited for, and the parts of a start's time: the reasons model.why() and main.js give, the reasons
 * Start itself names, and the rival theme. Start keeps one of these as ENGLISH, whatever language it arrived in, and
 * draws it in the language chosen now - so the page's "Last start" follows a language change. model.why()'s zh/ja
 * wording below must stay its own (model.js). */
const WAITS = [
  ['the head unit', '车机', 'ヘッドユニット'],
  ['the app\'s own start', '应用自身启动', 'アプリ自身の起動'],
  ['the cluster', '仪表盘', 'メーター'],
  ['the car is off', '车辆已关闭', '車両はオフです'],
  ['the car is off, and the cluster went dark a moment ago', '车辆已关闭，仪表盘刚刚熄灭', '車両はオフで、メーターが先ほど消灯しました'],
  ['a door is open', '有车门打开', 'ドアが開いています'],
  ['you have just got in', '你刚进入车辆', '搭乗したばかりです'],
  ['the cluster went dark a moment ago', '仪表盘刚刚熄灭', 'メーターが先ほど消灯しました'],
  ['no speed from the car', '车辆未提供车速', '車両から車速を受信していません'],
  ['only in Sport', '仅在 Sport 模式下显示', 'Sport モードのみ表示'],
  ['not in Sport', 'Sport 模式下不显示', 'Sport モードでは表示しません'],
  ['the cluster renderer has paused it', '仪表盘渲染器已暂停主题', 'メーター描画がテーマを一時停止しています'],
  ['no cluster renderer', '没有仪表盘渲染器', 'メーター描画がありません'],
  ['the cluster renderer is too old', '仪表盘渲染器版本过旧', 'メーター描画が古すぎます'],
  ['asking who else is on the cluster', '正在确认是否还有其他主题', '他のテーマがメーターを使っていないか確認中'],
];
const RIVAL = [' is on the cluster', ' 正在占用仪表盘', ' がメーターを使用中'];

/** The English (canonical) form of a start's wait word, whichever of the three languages it was said in. */
function waitCanon(text) {
  const s = String(text);
  for (let i = 0; i < WAITS.length; i++) { const w = WAITS[i]; if (s === w[0] || s === w[1] || s === w[2]) return w[0]; }
  if (s.slice(-RIVAL[1].length) === RIVAL[1]) return s.slice(0, -RIVAL[1].length) + RIVAL[0];
  if (s.slice(-RIVAL[2].length) === RIVAL[2]) return s.slice(0, -RIVAL[2].length) + RIVAL[0];
  return s;
}
/** A start's wait word in the language chosen now. Text that is none of the known words is kept as it came. */
function waitWord(text) {
  const s = waitCanon(text);
  for (let i = 0; i < WAITS.length; i++) { const w = WAITS[i]; if (s === w[0]) return tr(w[0], w[1], w[2]); }
  if (s.slice(-RIVAL[0].length) === RIVAL[0]) { const id = s.slice(0, -RIVAL[0].length); return tr(id + RIVAL[0], id + RIVAL[1], id + RIVAL[2]); }
  return s;
}

module.exports = { localizeSettings, contentWord, kindWord, waitCanon, waitWord };
