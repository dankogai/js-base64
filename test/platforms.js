/*
 * Loads the library the way platforms without atob, btoa, TextEncoder,
 * TextDecoder, Uint8Array.fromBase64 or Uint8Array.prototype.toBase64
 * would, and checks that every function returns what it returns with
 * them.  CI has all of these, so nothing else runs the fallbacks.
 *
 * node and bun only: it needs require.cache.
 *
 * use mocha to test me
 */
var assert = assert || require('assert');
var path = require.resolve('../base64.js');
// whoever loaded it first did so before anything could be extended
var native = require(path).Base64;

var apis = {
    atob: [globalThis, 'atob'],
    btoa: [globalThis, 'btoa'],
    TextEncoder: [globalThis, 'TextEncoder'],
    TextDecoder: [globalThis, 'TextDecoder'],
    fromBase64: [Uint8Array, 'fromBase64'],
    toBase64: [Uint8Array.prototype, 'toBase64']
};
// a fresh copy of the library, loaded while `missing` are taken away
var load = function (missing) {
    var cached = require.cache[path];
    var saved = missing.map(function (name) {
        var api = apis[name];
        var descriptor = Object.getOwnPropertyDescriptor(api[0], api[1]);
        delete api[0][api[1]];
        assert.equal(typeof api[0][api[1]], 'undefined', name + ' is still there');
        return descriptor;
    });
    try {
        delete require.cache[path];
        return require(path).Base64;
    } finally {
        missing.forEach(function (name, i) {
            if (saved[i]) Object.defineProperty(apis[name][0], apis[name][1], saved[i]);
        });
        require.cache[path] = cached;
    }
};
var platforms = [
    ['no Uint8Array.fromBase64 nor toBase64', ['fromBase64', 'toBase64']],
    ['no TextEncoder nor TextDecoder either',
        ['fromBase64', 'toBase64', 'TextEncoder', 'TextDecoder']],
    ['no atob nor btoa either',
        ['fromBase64', 'toBase64', 'atob', 'btoa']],
    ['nothing native',
        ['fromBase64', 'toBase64', 'atob', 'btoa', 'TextEncoder', 'TextDecoder']]
];

// ---- what to call them with.  The same every run.
var seed = 20261231;
var rnd = function (n) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return Math.floor(seed / 0x80000000 * n);
};
var pick = function (a) { return a[rnd(a.length)]; };
var repeat = function (s, n) { return new Array(n + 1).join(s); };
var i, j, l, s;

// text, lone surrogates and a BOM included
var units = [0x00, 0x0a, 0x20, 0x41, 0x7f, 0x80, 0xe9, 0x7ff, 0x800, 0x3042,
    0xd7ff, 0xd800, 0xdbff, 0xdc00, 0xdfff, 0xe000, 0xfeff, 0xfffd, 0xffff];
var texts = ['', 'dankogai', '\u5c0f\u98fc\u5f3e', '\ud83d\ude00', '\ufeffBOM',
    repeat('x', 100000), repeat('\u3042', 40000), repeat('\ud83d\ude00', 30000),
    repeat('\ud800', 30000)];
units.forEach(function (a) {
    texts.push(String.fromCharCode(a));
    units.forEach(function (b) {
        texts.push(String.fromCharCode(a, b), 'q' + String.fromCharCode(a, b) + 'q');
    });
});
for (i = 0; i < 3000; i++) {
    for (s = '', l = 1 + rnd(8), j = 0; j < l; j++) {
        s += String.fromCharCode(rnd(5) ? pick(units) : rnd(0x10000));
    }
    texts.push(s);
}

// every string of up to 3 of these, valid Base64 or not
var chars = ['A', 'Z', '9', '+', '/', '-', '_', '=', ' ', '\n', '*', '\v',
    '\u00a0', '\u00e9', '.'];
var b64s = [];
(function walk(s, depth) {
    b64s.push(s);
    if (depth) chars.forEach(function (c) { walk(s + c, depth - 1); });
})('', 3);
// Base64 of random bytes, most of them not UTF-8, in all the forms accepted
var bytes = [0x00, 0x41, 0x7f, 0x80, 0x8f, 0x90, 0x9f, 0xa0, 0xbb, 0xbf, 0xc0,
    0xc2, 0xe0, 0xed, 0xef, 0xf0, 0xf4, 0xf5, 0xfe, 0xff];
var u8as = [new Uint8Array(0), new Uint8Array(0x1000), new Uint8Array(0x1001),
    new Uint8Array(100000), new Uint8Array([1, 2, 3, 4, 5, 6, 7]).subarray(2, 5)];
for (i = 0; i < 5000; i++) {
    var u8a = new Uint8Array(rnd(13));
    for (j = 0; j < u8a.length; j++) u8a[j] = rnd(2) ? pick(bytes) : rnd(256);
    u8as.push(u8a);
    s = native.fromUint8Array(u8a, !rnd(2));
    if (!rnd(3)) s = s.replace(/=+$/, '');
    if (!rnd(5)) s = s.replace(/(.{3})/g, '$1\r\n');
    if (!rnd(10)) s += pick(['=', '==', 'A', '*', ' ']);
    b64s.push(s);
}
// a last character with bits that belong to no byte
'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('')
    .forEach(function (c) {
        b64s.push('Z' + c, 'Z' + c + '==', 'ZG' + c, 'ZG' + c + '=', 'AAAAZ' + c);
    });
b64s.push(repeat('A', 400000), repeat('A', 400001), repeat('=', 300000) + 'A',
    repeat(' ', 300000), '77u/YQ==', '77u/77u/YQ==', '//79AGEA');

// binary strings, a few with a character btoa cannot take
var bins = ['', '\0', '\xff', 'a\u0100', '\u0100', 'ab\u3042', '\ud800',
    repeat('x', 100001)];
for (i = 0; i < 3000; i++) {
    for (s = '', l = rnd(9), j = 0; j < l; j++) {
        s += String.fromCharCode(rnd(30) ? rnd(256) : 256 + rnd(0xff00));
    }
    bins.push(s);
}

// what is not a string, and what is not a Uint8Array
var others = [undefined, null, 0, 123, -1.5, NaN, true, false, {}, [],
    ['ZA=='], new String('ZA=='), Symbol.iterator];
var notU8as = [new Uint8ClampedArray([1, 2, 255]), new Int8Array([1, -1, 127]),
    new Uint16Array([1, 2, 255]), new Float32Array([1.5]),
    new DataView(new ArrayBuffer(3)), new ArrayBuffer(3), [1, 2, 3], 'abc',
    Buffer.from('dankogai')];

var one = function (a) { return a.map(function (v) { return [v]; }); };
var two = function (a, v) { return a.map(function (u) { return [u, v]; }); };
// encode and atob are left out of `others`: what they do with a value
// that is not a string is up to TextEncoder and atob where those exist
var calls = {
    encode: one(texts).concat(two(texts.slice(0, 400), true)),
    encodeURI: one(texts),
    utob: one(texts).concat(one(others)),
    decode: one(b64s).concat(one(others)),
    toUint8Array: one(b64s).concat(one(others)),
    isValid: one(b64s).concat(one(others)),
    atob: one(b64s),
    btou: one(b64s).concat(one(bins), one(others)),
    btoa: one(bins).concat(one(others)),
    fromUint8Array: one(u8as).concat(two(u8as, true), one(notU8as),
        two(notU8as, true), one(others))
};
// native atob and btoa throw a DOMException, the polyfills a TypeError
var anyError = { atob: true, btoa: true };

var outcome = function (B64, name, args) {
    try {
        var v = B64[name].apply(null, args);
        return v instanceof Uint8Array ? 'bytes ' + Array.prototype.join.call(v)
            : typeof v + ' ' + String(v);
    } catch (e) {
        return anyError[name] ? 'throws' : 'throws ' + e.name;
    }
};
var show = function (v) {
    var s = typeof v === 'string' ? JSON.stringify(v)
        : Object.prototype.toString.call(v) + ' ' + String(v);
    return s.length > 60 ? s.slice(0, 60) + '... (' + s.length + ')' : s;
};

describe('platforms', function () {
    this.timeout(20000);
    var expected = {};
    Object.keys(calls).forEach(function (name) {
        expected[name] = calls[name].map(function (args) {
            return outcome(native, name, args);
        });
    });
    platforms.forEach(function (platform) {
        describe(platform[0], function () {
            var B64 = load(platform[1]);
            it('really is without them', function () {
                if (platform[1].indexOf('atob') < 0) return;
                assert.strictEqual(B64.atob, B64.atobPolyfill);
                assert.strictEqual(B64.btoa, B64.btoaPolyfill);
            });
            Object.keys(calls).forEach(function (name) {
                it(name + ' agrees on ' + calls[name].length + ' calls', function () {
                    calls[name].forEach(function (args, i) {
                        var got = outcome(B64, name, args);
                        if (got === expected[name][i]) return;
                        assert.fail(name + '(' + args.map(show).join(', ') + ') '
                            + show(got) + ', but ' + show(expected[name][i])
                            + ' with everything native');
                    });
                });
            });
        });
    });
});
