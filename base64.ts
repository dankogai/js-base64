/**
 *  base64.ts
 *
 *  Licensed under the BSD 3-Clause License.
 *    http://opensource.org/licenses/BSD-3-Clause
 *
 *  References:
 *    http://en.wikipedia.org/wiki/Base64
 * 
 * @author Dan Kogai (https://github.com/dankogai)
 */
const version: string = '__VERSION__';
/**
 * @deprecated use lowercase `version`.
 */
const VERSION = version;
const _TD = typeof TextDecoder === 'function' ? new TextDecoder('utf-8', { ignoreBOM: true }) : undefined;
const _TE = typeof TextEncoder === 'function' ? new TextEncoder() : undefined;
const b64ch =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';
const b64chs: string[] = Array.prototype.slice.call(b64ch);
const b64tab = ((a) => {
    let tab: { [key: string]: number } = {};
    a.forEach((c, i) => tab[c] = i);
    return tab;
})(b64chs);
const _fromCC = String.fromCharCode.bind(String);
const _mkUriSafe = (src: string) => src
    .replace(/=/g, '').replace(/[+\/]/g, (m0) => m0 == '+' ? '-' : '_');
/**
 * polyfill version of `btoa`
 */
const btoaPolyfill = (bin: string) => {
    // console.log('polyfilled');
    // like btoa, convert the argument to a string
    bin = '' + bin;
    let u32, c0, c1, c2, asc = '';
    const pad = bin.length % 3;
    for (let i = 0; i < bin.length;) {
        if ((c0 = bin.charCodeAt(i++)) > 255 ||
            (c1 = bin.charCodeAt(i++)) > 255 ||
            (c2 = bin.charCodeAt(i++)) > 255)
            throw new TypeError('invalid character found');
        u32 = (c0 << 16) | (c1 << 8) | c2;
        asc += b64chs[u32 >> 18 & 63]
            + b64chs[u32 >> 12 & 63]
            + b64chs[u32 >> 6 & 63]
            + b64chs[u32 & 63];
    }
    return pad ? asc.slice(0, pad - 3) + "===".substring(pad) : asc;
};
/**
 * does what `window.btoa` of web browsers do.
 * @param {String} bin binary string
 * @returns {string} Base64-encoded string
 */
const _btoa = typeof btoa === 'function' ? (bin: string) => btoa(bin)
    : btoaPolyfill;
const _fromUint8Array: (u8a: Uint8Array) => string =
    typeof (Uint8Array.prototype as any).toBase64 === 'function' ? Function.prototype.call.bind((Uint8Array.prototype as any).toBase64)
        : (u8a) => {
            // cf. https://stackoverflow.com/questions/12710001/how-to-convert-uint8-array-to-base64-encoded-string/12713326#12713326
            const maxargs = 0x1000;
            let strs: string[] = [];
            for (let i = 0, l = u8a.length; i < l; i += maxargs) {
                strs.push(_fromCC.apply(null, u8a.subarray(i, i + maxargs) as unknown as number[]));
            }
            return _btoa(strs.join(''));
        };
// Native toBase64 takes nothing but a Uint8Array while the fallback took
// anything with .subarray, so check the argument here, on every platform.
// The tag is used instead of instanceof to accept arrays of other realms.
const _toString = Object.prototype.toString;
const _asUint8Array = (u8a: Uint8Array | Uint8ClampedArray): Uint8Array => {
    const tag = _toString.call(u8a);
    if (tag === '[object Uint8Array]') return u8a as Uint8Array;
    // the same bytes; ImageData.data of a canvas is one of these
    if (tag === '[object Uint8ClampedArray]')
        return new Uint8Array(u8a.buffer, u8a.byteOffset, u8a.length);
    throw new TypeError('Uint8Array expected');
};
/**
 * converts a Uint8Array to a Base64 string.
 * @param {boolean} [urlsafe] URL-and-filename-safe a la RFC4648 §5
 * @returns {string} Base64 string
 */
const fromUint8Array = (u8a: Uint8Array | Uint8ClampedArray, urlsafe = false) => {
    const asc = _fromUint8Array(_asUint8Array(u8a));
    return urlsafe ? _mkUriSafe(asc) : asc;
};
// This trick is found broken https://github.com/dankogai/js-base64/issues/130
// const utob = (src: string) => unescape(encodeURIComponent(src));
// reverting good old fationed regexp
const cb_utob = (c: string) => {
    if (c.length < 2) {
        var cc = c.charCodeAt(0);
        // a lone surrogate becomes U+FFFD, as TextEncoder does
        if (cc >= 0xD800 && cc <= 0xDFFF) cc = 0xFFFD;
        return cc < 0x80 ? c
            : cc < 0x800 ? (_fromCC(0xc0 | (cc >>> 6))
                + _fromCC(0x80 | (cc & 0x3f)))
                : (_fromCC(0xe0 | ((cc >>> 12) & 0x0f))
                    + _fromCC(0x80 | ((cc >>> 6) & 0x3f))
                    + _fromCC(0x80 | (cc & 0x3f)));
    } else {
        var cc = 0x10000
            + (c.charCodeAt(0) - 0xD800) * 0x400
            + (c.charCodeAt(1) - 0xDC00);
        return (_fromCC(0xf0 | ((cc >>> 18) & 0x07))
            + _fromCC(0x80 | ((cc >>> 12) & 0x3f))
            + _fromCC(0x80 | ((cc >>> 6) & 0x3f))
            + _fromCC(0x80 | (cc & 0x3f)));
    }
};
const re_utob = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[^\x00-\x7F]/g;
/**
 * @deprecated should have been internal use only.
 * @param {string} src UTF-8 string
 * @returns {string} UTF-16 string
 */
const utob = (u: string) => u.replace(re_utob, cb_utob);
//
const _encode = _TE
    ? (s: string) => _fromUint8Array(_TE.encode(s))
    : (s: string) => _btoa(utob(s));
/**
 * converts a UTF-8-encoded string to a Base64 string.
 * @param {boolean} [urlsafe] if `true` make the result URL-safe
 * @returns {string} Base64 string
 */
const encode = (src: string, urlsafe = false) => urlsafe
    ? _mkUriSafe(_encode(src))
    : _encode(src);
/**
 * converts a UTF-8-encoded string to URL-safe Base64 RFC4648 §5.
 * @returns {string} Base64 string
 */
const encodeURI = (src: string) => encode(src, true);
// This trick is found broken https://github.com/dankogai/js-base64/issues/130
// const btou = (src: string) => decodeURIComponent(escape(src));
// reverting good old fationed regexp
// Like TextDecoder, btou replaces each invalid UTF-8 sequence (overlong
// forms, UTF-8-encoded surrogates, code points above U+10FFFF, stray or
// truncated continuation bytes) with U+FFFD, consuming the maximal valid
// prefix of the sequence, instead of decoding it to a bogus code point.
// Only runs of the bytes 80 to FF are decoded.  A multi-byte sequence has
// no other byte in it, and the regexp skips ASCII far faster than a loop.
const re_btou = /[\x80-\xFF]+/g;
const cb_btou = (b: string) => {
    let u = '';
    for (let i = 0; i < b.length;) {
        const c0 = b.charCodeAt(i);
        const len = c0 >= 0xc2 && c0 <= 0xdf ? 2
            : c0 >= 0xe0 && c0 <= 0xef ? 3
            : c0 >= 0xf0 && c0 <= 0xf4 ? 4 : 0;
        if (!len) { u += '\uFFFD'; i++; continue; }
        // the second byte has a narrower range for E0, ED, F0 and F4
        const lo = c0 === 0xe0 ? 0xa0 : c0 === 0xf0 ? 0x90 : 0x80;
        const hi = c0 === 0xed ? 0x9f : c0 === 0xf4 ? 0x8f : 0xbf;
        let cp = c0 & (0x7f >> len), valid = 1;
        while (valid < len && i + valid < b.length) {
            const c = b.charCodeAt(i + valid);
            if (c < (valid === 1 ? lo : 0x80) || c > (valid === 1 ? hi : 0xbf)) break;
            cp = (cp << 6) | (c & 0x3f);
            valid++;
        }
        if (valid < len) { u += '\uFFFD'; i += valid; continue; }
        i += len;
        u += cp < 0x10000 ? _fromCC(cp)
            : _fromCC(((cp - 0x10000) >>> 10) + 0xd800,
                ((cp - 0x10000) & 0x3ff) + 0xdc00);
    }
    return u;
};
/**
 * @deprecated should have been internal use only.
 * @param {string} src UTF-16 string
 * @returns {string} UTF-8 string
 */
const btou = (b: string) => b.replace(re_btou, cb_btou);
/**
 * polyfill version of `atob`
 */
const atobPolyfill = (asc: string) => {
    // console.log('polyfilled');
    // like atob, convert the argument to a string
    asc = '' + asc;
    // like atob, skip ASCII whitespace only
    asc = asc.replace(/[\t\n\f\r ]+/g, '');
    // checked by hand: a regexp that matches the whole string overflows
    // the stack on large input (#200)
    const pad = asc.slice(-2) === '==' ? 2 : asc.slice(-1) === '=' ? 1 : 0;
    const len = asc.length - pad, rem = len & 3;
    if (rem === 1 || (pad && pad + rem !== 4)
        || /[^A-Za-z\d+\/]/.test(asc.slice(0, len)))
        throw new TypeError('malformed base64.');
    asc += '=='.slice(2 - (asc.length & 3));
    let u24, r1, r2;
    let binArray: string[] = []; // use array to avoid minor gc in loop
    for (let i = 0; i < asc.length;) {
        u24 = b64tab[asc.charAt(i++)] << 18
            | b64tab[asc.charAt(i++)] << 12
            | (r1 = b64tab[asc.charAt(i++)]) << 6
            | (r2 = b64tab[asc.charAt(i++)]);
        if (r1 === 64) {
            binArray.push(_fromCC(u24 >> 16 & 255));
        } else if (r2 === 64) {
            binArray.push(_fromCC(u24 >> 16 & 255, u24 >> 8 & 255));
        } else {
            binArray.push(_fromCC(u24 >> 16 & 255, u24 >> 8 & 255, u24 & 255));
        }
    }
    return binArray.join('');
};
/**
 * does what `window.atob` of web browsers do.
 * @param {String} asc Base64-encoded string
 * @returns {string} binary string
 */
const _atob = typeof atob === 'function' ? (asc: string) => atob(asc)
    : atobPolyfill;
const _atobTidied = _atob;
// Use slice's copy type without requiring generic typed-array syntax.
type Uint8ArrayBuffer = ReturnType<Uint8Array['slice']>;
//
const _toUint8Array: (a: string) => Uint8ArrayBuffer = typeof (Uint8Array as any).fromBase64 === 'function'
    ? (a) => (Uint8Array as any).fromBase64(a) : (a) => {
        const bin = _atobTidied(a), l = bin.length, u8a = new Uint8Array(l);
        for (let i = 0; i < l; i++) u8a[i] = bin.charCodeAt(i);
        return u8a as Uint8ArrayBuffer;
    };
/**
 * converts a Base64 string to a Uint8Array.
 */
const toUint8Array = (a: string): Uint8ArrayBuffer => _toUint8Array(_unURI(a));
//
const _decode = _TD
    ? (a: string) => _TD.decode(_toUint8Array(a))
    : (a: string) => btou(_atobTidied(a));
const _unURI = (a: string) => {
    // like atob, skip ASCII whitespace only; reject anything else
    // outside the (standard or URL-safe) alphabet instead of
    // silently stripping it (GHSA-x596-vp4f-f58g)
    const s = a.replace(/[\t\n\f\r ]+/g, '');
    // the padding is taken off by hand: /=+$/ takes quadratic time on a
    // long run of '=' that is not at the end
    const pad = s.slice(-2) === '==' ? 2 : s.slice(-1) === '=' ? 1 : 0;
    const data = pad ? s.slice(0, -pad) : s, rem = data.length & 3;
    // any '=' left in data, a third one at the end included, is rejected
    if (/[^A-Za-z0-9+\/\-_]/.test(data)
        || (/[+\/]/.test(data) && /[-_]/.test(data))
        || rem === 1 || (pad && pad + rem !== 4))
        throw new TypeError('malformed base64.');
    return data.replace(/[-_]/g, (m0) => m0 == '-' ? '+' : '/');
};
/**
 * converts a Base64 string to a UTF-8 string.
 * @param {String} src Base64 string.  Both normal and URL-safe are supported
 * @returns {string} UTF-8 string
 */
const decode = (src: string) => _decode(_unURI(src));
/**
 * check if a value is a valid Base64 string
 * @param {String} src a value to check
  */
const isValid = (src: unknown) => {
    if (typeof src !== 'string') return false;
    try { _unURI(src); return true; } catch { return false; }
};
//
const _noEnum = (v: (...args: any[]) => unknown) => {
    return {
        value: v, enumerable: false, writable: true, configurable: true
    };
};
/**
 * extend String.prototype with relevant methods
 */
const extendString = function () {
    const _add = (name: string, body: (arg?: any) => any) => Object.defineProperty(
        String.prototype, name, _noEnum(body)
    );
    _add('fromBase64', function (this: string) { return decode(this) });
    _add('toBase64', function (this: string, urlsafe: boolean) { return encode(this, urlsafe) });
    _add('toBase64URI', function (this: string) { return encode(this, true) });
    _add('toBase64URL', function (this: string) { return encode(this, true) });
    _add('toUint8Array', function (this: string) { return toUint8Array(this) });
};
/**
 * extend Uint8Array.prototype with relevant methods
 */
const extendUint8Array = function () {
    const _add = (name: string, body: (arg?: any) => any) => Object.defineProperty(
        Uint8Array.prototype, name, _noEnum(body)
    );
    // Uint8Array.prototype.toBase64 is standard now and takes an options
    // object, so an object is read like the standard method reads it.
    // Anything else keeps meaning `urlsafe`.
    _add('toBase64', function (this: Uint8Array, opts?: any) {
        if (Object(opts) !== opts) return fromUint8Array(this, opts);
        const alphabet = opts.alphabet === undefined ? 'base64' : opts.alphabet;
        if (alphabet !== 'base64' && alphabet !== 'base64url')
            throw new TypeError('alphabet must be "base64" or "base64url"');
        let asc = fromUint8Array(this);
        if (alphabet === 'base64url')
            asc = asc.replace(/[+\/]/g, (m0) => m0 == '+' ? '-' : '_');
        return opts.omitPadding ? asc.replace(/=/g, '') : asc;
    });
    _add('toBase64URI', function (this: Uint8Array) { return fromUint8Array(this, true) });
    _add('toBase64URL', function (this: Uint8Array) { return fromUint8Array(this, true) });
};
/**
 * extend Builtin prototypes with relevant methods
 */
const extendBuiltins = () => {
    extendString();
    extendUint8Array();
}
const gBase64 = {
    version: version,
    VERSION: VERSION,
    atob: _atob,
    atobPolyfill: atobPolyfill,
    btoa: _btoa,
    btoaPolyfill: btoaPolyfill,
    fromBase64: decode,
    toBase64: encode,
    encode: encode,
    encodeURI: encodeURI,
    encodeURL: encodeURI,
    utob: utob,
    btou: btou,
    decode: decode,
    isValid: isValid,
    fromUint8Array: fromUint8Array,
    toUint8Array: toUint8Array,
    extendString: extendString,
    extendUint8Array: extendUint8Array,
    extendBuiltins: extendBuiltins
}
export { version };
export { VERSION };
export { _atob as atob };
export { atobPolyfill };
export { _btoa as btoa };
export { btoaPolyfill }
export { decode as fromBase64 };
export { encode as toBase64 };
export { utob };
export { encode };
export { encodeURI };
export { encodeURI as encodeURL };
export { btou };
export { decode };
export { isValid };
export { fromUint8Array };
export { toUint8Array };
export { extendString };
export { extendUint8Array };
export { extendBuiltins };
// and finally,
export { gBase64 as Base64 };
