/* SB.taiLen — khối tải file dùng chung cho các trang Second Brain.
 *
 * Vì sao tách riêng: trang DNA đã có sẵn cách làm này (chọn nhóm → thả file →
 * danh sách → lưu). Chép đi chép lại cho Hồ tri thức, Kho skill, Khách hàng,
 * Tài chính thì sửa một lỗi phải sửa bốn chỗ. Gom về một file.
 *
 * Mỗi tài liệu là MỘT DÒNG riêng trên Sheet, nội dung dài chẻ ra text·text2…
 * Ô Sheet chỉ chứa 50.000 ký tự nên không được gộp tất cả vào một gói.
 *
 * Dùng:
 *   SB.taiLen({ noi:'#khoTep', bang:'tep_tri_thuc', nhom:['Khoá học','Sách','Ghi chép'] })
 *   nhom bỏ trống thì không có hàng chọn, mọi file vào chung một chỗ.
 */
(function (w) {
  'use strict';
  var O = 45000, TRAN_O = 20;
  var NEN = /\.(docx?|pdf|xlsx?|pptx?|zip|rar)$/i;

  function cheRaCot(chu) {
    var o = {}, s = String(chu || ''), i = 0;
    while (s.length && i < TRAN_O) { o[i ? 'text' + (i + 1) : 'text'] = s.slice(0, O); s = s.slice(O); i++; }
    return o;
  }
  function slug(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  }
  function soVn(n) { return Number(n).toLocaleString('vi-VN'); }

  function gan(c) {
    var noi = typeof c.noi === 'string' ? document.querySelector(c.noi) : c.noi;
    if (!noi) return null;
    var BANG = c.bang, NHOM = c.nhom || null;
    var KHO = [], NH = NHOM ? NHOM[0] : '';

    noi.innerHTML =
      (NHOM ? '<div class="tl-nhom"></div>' : '') +
      '<div class="tl-hop">' +
        '<button type="button" class="tl-nut">⬆ Tải file lên</button>' +
        '<span class="tl-phu"></span>' +
        '<input type="file" class="tl-inp" accept=".md,.markdown,.txt,.csv,.json,text/plain" multiple hidden>' +
      '</div>' +
      '<ul class="tl-ds"></ul>' +
      '<div class="tl-bar"><button type="button" class="tl-luu">Lưu lên Sheet</button><span class="tl-st"></span></div>';

    var $n = function (s) { return noi.querySelector(s); };
    var eNhom = $n('.tl-nhom'), eHop = $n('.tl-hop'), eInp = $n('.tl-inp'),
        eDs = $n('.tl-ds'), eSt = $n('.tl-st'), ePhu = $n('.tl-phu'), eLuu = $n('.tl-luu');

    function veNhom() {
      if (!eNhom) return;
      var ds = NHOM.slice();
      KHO.forEach(function (r) { if (r.nhom && ds.indexOf(r.nhom) < 0) ds.push(r.nhom); });
      if (ds.indexOf(NH) < 0) NH = ds[0];
      eNhom.innerHTML = ds.map(function (p) {
        var n = KHO.filter(function (r) { return r.nhom === p; }).length;
        return '<button type="button" data-n="' + SB.esc(p) + '" class="' + (p === NH ? 'chon' : '') + '">'
          + SB.esc(p) + (n ? '<span class="so">' + n + '</span>' : '') + '</button>';
      }).join('');
    }

    function veDs() {
      var ds = NHOM ? KHO.filter(function (r) { return r.nhom === NH; }) : KHO;
      ePhu.textContent = 'Thả file vào đây hoặc bấm nút. Nhận .md .txt .csv .json, nhiều file một lúc.'
        + (NHOM ? '  File vào ' + NH + '.' : '');
      eDs.innerHTML = ds.length ? ds.map(function (r) {
        return '<li data-id="' + SB.esc(r.id) + '"><span class="tl-ten">' + SB.esc(r.name) + '</span>'
          + '<span class="tl-meta">' + soVn(SB.ghepText(r).length) + ' ký tự · ' + SB.esc(r.updated || '') + '</span>'
          + '<button type="button" data-act="xem">Xem</button>'
          + '<button type="button" data-act="xoa" class="xoa">Xoá</button></li>';
      }).join('') : '<li class="tl-trong">Chưa có file nào' + (NHOM ? ' trong ' + SB.esc(NH) : '') + '.</li>';
    }
    function veHet() { veNhom(); veDs(); }

    function nhan(ds) {
      var tep = Array.prototype.slice.call(ds || []);
      if (!tep.length) return;
      var bo = tep.filter(function (t) { return NEN.test(t.name); });
      var doc = tep.filter(function (t) { return !NEN.test(t.name); });
      Promise.all(doc.map(function (t) {
        return new Promise(function (res) {
          var r = new FileReader();
          r.onload = function () { res({ ten: t.name, chu: String(r.result).replace(/\r\n/g, '\n').trim() }); };
          r.onerror = function () { res(null); };
          r.readAsText(t, 'utf-8');
        });
      })).then(function (kq) {
        var hom = new Date().toISOString().slice(0, 10), them = 0;
        kq.filter(function (x) { return x && x.chu; }).forEach(function (x) {
          var id = slug(BANG) + '_' + slug(NH || 'chung') + '_' + slug(x.ten);
          KHO = KHO.filter(function (r) { return r.id !== id; });   // cùng tên thì ghi đè
          KHO.push(Object.assign({ id: id, nhom: NH, name: x.ten, updated: hom }, cheRaCot(x.chu)));
          them++;
        });
        veHet();
        var s = them + ' file đã đọc. Bấm Lưu để ghi lên Sheet.';
        if (bo.length) s += '  ·  Bỏ qua ' + bo.length + ' file .docx/.pdf/.xlsx — chưa đọc được định dạng nén.';
        eSt.textContent = s;
      });
    }

    if (eNhom) eNhom.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-n]'); if (!b) return;
      NH = b.dataset.n; veHet(); eSt.textContent = '';
    });
    $n('.tl-nut').addEventListener('click', function () { eInp.click(); });
    eInp.addEventListener('change', function () { nhan(eInp.files); eInp.value = ''; });
    ['dragenter', 'dragover'].forEach(function (s) {
      eHop.addEventListener(s, function (e) { e.preventDefault(); eHop.classList.add('keo'); });
    });
    ['dragleave', 'drop'].forEach(function (s) {
      eHop.addEventListener(s, function (e) { e.preventDefault(); eHop.classList.remove('keo'); });
    });
    eHop.addEventListener('drop', function (e) { nhan(e.dataTransfer.files); });

    eDs.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]'); if (!b) return;
      var li = b.closest('li'), id = li.dataset.id;
      var r = KHO.filter(function (x) { return x.id === id; })[0]; if (!r) return;
      if (b.dataset.act === 'xoa') {
        KHO = KHO.filter(function (x) { return x.id !== id; });
        veHet(); eSt.textContent = 'Đã bỏ khỏi danh sách. Bấm Lưu để ghi lại.'; return;
      }
      var dangMo = li.nextElementSibling && li.nextElementSibling.classList.contains('tl-xem');
      eDs.querySelectorAll('.tl-xem').forEach(function (x) { x.remove(); });
      if (dangMo) return;
      var d = document.createElement('div');
      d.className = 'tl-xem'; d.textContent = SB.ghepText(r);
      li.insertAdjacentElement('afterend', d);
    });

    eLuu.addEventListener('click', function () {
      eLuu.disabled = true; eSt.textContent = 'Đang lưu…';
      SB.post({ action: 'replace', collection: BANG, rows: KHO })
        .then(function (r) {
          eSt.textContent = (r && r.ok)
            ? 'Đã lưu ' + KHO.length + ' file lúc ' + new Date().toLocaleTimeString('vi-VN')
            : 'Lỗi: ' + ((r && r.error) || 'không rõ');
        })
        .catch(function (e) { eSt.textContent = 'Lỗi: ' + e.message; })
        .then(function () { eLuu.disabled = false; });
    });

    SB.get({ action: 'read', collection: BANG }).then(function (r) {
      KHO = ((r && r.rows) || []).filter(function (x) { return x && x.id; });
      veHet();
      eSt.textContent = KHO.length ? KHO.length + ' file đã lưu.' : '';
    }).catch(function () { veHet(); });

    return { lay: function () { return KHO; } };
  }

  w.SB = w.SB || {};
  w.SB.taiLen = gan;
})(window);
