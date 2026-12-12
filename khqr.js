// KHQR helpers for the Pink Bunny $0.01 test (8 Dec 2026).
// KHQR = EMVCo QR: a list of Tag(2) Length(2) Value. Tag 63 (CRC) is always last.
// Works in the browser (window.KHQR) and in Node (require).
(function (root) {
  'use strict';

  // CRC-16/CCITT-FALSE: poly 0x1021, start 0xFFFF. Check value of "123456789" = 29B1.
  function crc16(str) {
    var bytes = utf8(str), crc = 0xFFFF;
    for (var i = 0; i < bytes.length; i++) {
      crc ^= bytes[i] << 8;
      for (var b = 0; b < 8; b++) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
        crc &= 0xFFFF;
      }
    }
    return ('0000' + crc.toString(16).toUpperCase()).slice(-4);
  }

  function utf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    return Buffer.from(str, 'utf8');
  }

  // Length in KHQR counts characters (the spec writes lengths of the value as text).
  function parse(str) {
    var out = [], i = 0;
    while (i < str.length) {
      var tag = str.substr(i, 2), len = parseInt(str.substr(i + 2, 2), 10);
      if (!/^\d\d$/.test(tag) || isNaN(len)) throw new Error('Not a KHQR: bad field at position ' + i);
      var value = str.substr(i + 4, len);
      if (value.length !== len) throw new Error('Not a KHQR: field ' + tag + ' is cut short');
      out.push({ tag: tag, value: value });
      i += 4 + len;
    }
    return out;
  }

  function field(tag, value) {
    value = String(value);
    if (value.length > 99) throw new Error('Field ' + tag + ' is too long');
    return tag + ('0' + value.length).slice(-2) + value;
  }

  function build(fields) {
    var body = fields.filter(function (f) { return f.tag !== '63'; })
      .map(function (f) { return field(f.tag, f.value); }).join('') + '6304';
    return body + crc16(body);
  }

  function crcOk(str) {
    if (str.length < 8 || str.substr(str.length - 8, 4) !== '6304') return false;
    return crc16(str.slice(0, -4)) === str.slice(-4).toUpperCase();
  }

  function get(fields, tag) {
    for (var i = 0; i < fields.length; i++) if (fields[i].tag === tag) return fields[i].value;
    return null;
  }

  // What a person needs to see from a KHQR.
  function describe(str) {
    var f = parse(str), acct = null, kind = null;
    ['29', '30'].forEach(function (t) {
      var v = get(f, t);
      if (v && !acct) {
        var sub = parse(v);
        acct = { bakongId: get(sub, '00'), info: get(sub, '01'), bank: get(sub, '02') };
        kind = t === '29' ? 'Individual' : 'Merchant';
      }
    });
    var cur = get(f, '53');
    return {
      crcOk: crcOk(str),
      dynamic: get(f, '01') === '12',
      kind: kind,
      bakongId: acct && acct.bakongId,
      accountInfo: acct && acct.info,
      bank: acct && acct.bank,
      name: get(f, '59'),
      city: get(f, '60'),
      currency: cur === '840' ? 'USD' : cur === '116' ? 'KHR' : cur,
      amount: get(f, '54'),
      fields: f
    };
  }

  // Turn a shop's own (static) KHQR into a one-time QR for an exact amount.
  // Keeps the bank's account fields exactly as they are; changes only:
  // 01 -> 12 (dynamic), 53 currency, 54 amount, 99 created/expires time, 63 CRC.
  // style (bank apps differ in what they accept; all four pass the National Bank SDK check):
  //   'expiry'  = 01:12 + 99 {00 created, 01 expires}   (the SDK's own way)
  //   'created' = 01:12 + 99 {00 created}               (older apps)
  //   'notime'  = 01:12, no 99
  //   'static'  = 01:11 (like the bank's own QR) + amount, no 99
  function makeDynamic(staticStr, amount, currency, minutes, nowMs, style) {
    style = style || 'expiry';
    if (style === 'original') { // the bank's own QR, unchanged (control test)
      var o = describe(staticStr);
      return { qr: staticStr, createdMs: nowMs || Date.now(), expiresMs: (nowMs || Date.now()) + (minutes || 10) * 60000, amount: 'any', currency: o.currency, style: style };
    }
    var f = parse(staticStr).filter(function (x) {
      return ['01', '53', '54', '99', '63'].indexOf(x.tag) < 0;
    });
    var cur = currency === 'KHR' ? '116' : '840';
    var amt = currency === 'KHR' ? String(Math.round(Number(amount))) : Number(amount).toFixed(2);
    if (!(Number(amt) > 0)) throw new Error('Amount must be more than 0');
    var now = nowMs || Date.now(), exp = Math.round(now + (minutes || 10) * 60000);
    f.push({ tag: '01', value: style === 'static' ? '11' : '12' }, { tag: '53', value: cur }, { tag: '54', value: amt });
    if (style === 'expiry') f.push({ tag: '99', value: field('00', String(now)) + field('01', String(exp)) });
    if (style === 'created') f.push({ tag: '99', value: field('00', String(now)) });
    f.sort(function (a, b) { return Number(a.tag) - Number(b.tag); }); // 00 stays first
    return { qr: build(f), createdMs: now, expiresMs: exp, amount: amt, currency: currency === 'KHR' ? 'KHR' : 'USD', style: style };
  }

  var api = { crc16: crc16, parse: parse, build: build, crcOk: crcOk, describe: describe, makeDynamic: makeDynamic };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KHQR = api;
})(this);
