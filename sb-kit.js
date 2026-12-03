/**
 * SB-KIT — bộ dùng chung cho các trang con của Second Brain.
 *
 * Các trang con chạy trong iframe nên không thấy window.xtdb của trang cha.
 * Bộ này tự nối lại: lấy token từ localStorage (chung origin với trang cha),
 * gọi Apps Script, và đọc danh mục tài liệu đã được trang cha tải về.
 *
 * NGUYÊN TẮC: không bịa. Chưa có dữ liệu thì nói "chưa có", không dựng số mẫu.
 */
(function (w) {
  var API = 'https://script.google.com/macros/s/AKfycbx_C_aw12o-KwRuOqxtQpnrLpmNzUbBbjQiWeMhWlDeBguRSm54DR3zUGXt1IiFKxFF/exec';

  function token() { try { return localStorage.getItem('xt_token') || ''; } catch (e) { return ''; } }

  function get(params) {
    var u = new URL(API);
    u.searchParams.set('token', token());
    Object.keys(params).forEach(function (k) { u.searchParams.set(k, params[k]); });
    return fetch(u.toString()).then(function (r) { return r.json(); });
  }
  function post(payload) {
    payload = Object.assign({ token: token() }, payload);
    return fetch(API, { method: 'POST', body: JSON.stringify(payload) }).then(function (r) { return r.json(); });
  }

  /** Ghép nội dung bị chẻ ra nhiều cột text · text2 … text20 */
  function ghepText(f) {
    if (!f) return '';
    var s = String(f.text || '');
    for (var i = 2; i <= 20; i++) { var p = f['text' + i]; if (!p) break; s += String(p); }
    return s;
  }

  /** Danh mục tài liệu ổ D — trang cha đã tải sẵn vào localStorage */
  function docs() {
    try { return JSON.parse(localStorage.getItem('xtmk-drive-files') || '[]') || []; } catch (e) { return []; }
  }

  /** Tải lại danh mục từ Sheet nếu bộ nhớ đệm trống */
  function ensureDocs() {
    var d = docs();
    if (d.length) return Promise.resolve(d);
    if (!token()) return Promise.resolve([]);
    return get({ action: 'read', collection: 'files' }).then(function (r) {
      var rows = (r && r.rows) || [];
      try { localStorage.setItem('xtmk-drive-files', JSON.stringify(rows)); } catch (e) { }
      return rows;
    }).catch(function () { return []; });
  }

  /** Đọc một bản ghi trạng thái (mỗi module một gói JSON, id = 'state') */
  function loadState(coll) {
    if (!token()) return Promise.resolve(null);
    return get({ action: 'read', collection: coll }).then(function (r) {
      var rows = (r && r.rows) || [];
      for (var i = 0; i < rows.length; i++) if (rows[i].id === 'state') {
        try { return JSON.parse(rows[i].json); } catch (e) { return null; }
      }
      return null;
    }).catch(function () { return null; });
  }

  function saveState(coll, obj) {
    if (!token()) return Promise.reject(new Error('Chưa có token kết nối'));
    return post({ action: 'replace', collection: coll, rows: [{ id: 'state', json: JSON.stringify(obj) }] });
  }

  /* ---------------------------------------------------------------
   * Phân biệt SKILL và TRI THỨC — hai thứ khác nhau, đừng gộp.
   *   Skill   = CÁCH LÀM. Công thức bảo AI làm việc gì, theo bước nào.
   *   Tri thức = NGUYÊN LIỆU. Hiểu biết về doanh nghiệp: khách là ai,
   *              họ nói gì, quy trình nào chạy được, số nào là thật.
   * Hồ tri thức nuôi skill. Không có tri thức thì skill chạy ra nội dung
   * chung chung, ai dùng cũng ra giống nhau.
   * ------------------------------------------------------------- */
  function laSkill(f) {
    if (!f) return false;
    if (String(f.folder || '') === '06_AI') return true;
    return /\.skill$|^SKILL\.md$/i.test(String(f.name || ''));
  }

  // File cấu hình và mã nguồn: không phải tri thức, cũng không phải skill.
  var CAU_HINH = /^(CLAUDE|AGENTS|README|Me\.example|MindMirror Home|\.gitignore)/i;

  function laTriThuc(f) {
    if (!f || laSkill(f)) return false;
    if (String(f.rieng) === '1') return false;      // riêng tư thì không lên web
    if (!ghepText(f).trim()) return false;          // không có chữ thì đọc gì
    if (CAU_HINH.test(String(f.name || ''))) return false;
    if (String(f.type || '') === 'Mã nguồn') return false;
    return true;
  }

  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };

  /** Khối báo "chưa có dữ liệu" — dùng thay cho việc dựng số mẫu */
  function trong(tieuDe, loiKhuyen) {
    return '<div class="sb-empty"><b>' + esc(tieuDe) + '</b>' +
      (loiKhuyen ? '<p>' + esc(loiKhuyen) + '</p>' : '') + '</div>';
  }

  w.SB = { API: API, token: token, get: get, post: post, docs: docs, ensureDocs: ensureDocs, ghepText: ghepText, loadState: loadState, saveState: saveState, esc: esc, trong: trong, laSkill: laSkill, laTriThuc: laTriThuc };
})(window);
