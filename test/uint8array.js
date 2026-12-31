var assert = assert || require('assert');
var Base64 = Base64 || require('../base64.js').Base64;

describe('Uint8Array extensions', function () {
    // extends Uint8Array.prototype, runs fn, and puts everything back
    var extended = function (fn) {
        var names = ['toBase64', 'toBase64URI', 'toBase64URL'];
        var descriptors = names.map(function (name) {
            return Object.getOwnPropertyDescriptor(Uint8Array.prototype, name);
        });
        try {
            Base64.extendUint8Array();
            fn();
        } finally {
            names.forEach(function (name, i) {
                if (descriptors[i]) {
                    Object.defineProperty(Uint8Array.prototype, name, descriptors[i]);
                } else {
                    delete Uint8Array.prototype[name];
                }
            });
        }
    };
    it('keeps encoding after extending Uint8Array.prototype', function () {
        extended(function () {
            var bytes = new Uint8Array([0, 0, 63]);
            assert.equal(bytes.toBase64(), 'AAA/');
            assert.equal(bytes.toBase64(true), 'AAA_');
            assert.equal(bytes.toBase64URI(), 'AAA_');
            assert.equal(bytes.toBase64URL(), 'AAA_');
            assert.equal(Base64.fromUint8Array(bytes), 'AAA/');
            assert.equal(Base64.encode('a'), 'YQ==');
        });
    });
    // Uint8Array.prototype.toBase64 is standard since ES2026
    it('reads an options object as the standard toBase64 does', function () {
        var bytes = new Uint8Array([251, 255]);
        var samples = [[], [251], [251, 255], [251, 255, 254], [0, 0, 63, 255]]
            .map(function (a) { return new Uint8Array(a); });
        var options = [{}, { alphabet: 'base64' }, { alphabet: 'base64url' },
            { omitPadding: true }, { omitPadding: false }, { omitPadding: 1 },
            { alphabet: 'base64url', omitPadding: true },
            { alphabet: undefined, omitPadding: undefined }, [], function () { }];
        var standard = Uint8Array.prototype.toBase64;
        var want = standard && samples.map(function (u8a) {
            return options.map(function (o) { return standard.call(u8a, o); });
        });
        extended(function () {
            assert.equal(bytes.toBase64({}), '+/8=');
            assert.equal(bytes.toBase64({ alphabet: 'base64' }), '+/8=');
            assert.equal(bytes.toBase64({ alphabet: 'base64url' }), '-_8=');
            assert.equal(bytes.toBase64({ omitPadding: true }), '+/8');
            assert.equal(bytes.toBase64(
                { alphabet: 'base64url', omitPadding: true }), '-_8');
            assert.throws(function () {
                bytes.toBase64({ alphabet: 'base32' });
            }, TypeError);
            // not an object: the urlsafe flag as ever
            assert.equal(bytes.toBase64(), '+/8=');
            assert.equal(bytes.toBase64(false), '+/8=');
            assert.equal(bytes.toBase64(true), '-_8');
            if (!want) return;
            samples.forEach(function (u8a, i) {
                options.forEach(function (o, j) {
                    assert.equal(u8a.toBase64(o), want[i][j]);
                });
            });
        });
    });
});

// the same arguments are taken whether or not toBase64 is native
describe('fromUint8Array arguments', function () {
    var throws = function (v) {
        return function () {
            assert.throws(function () { Base64.fromUint8Array(v) }, TypeError);
            assert.throws(function () { Base64.fromUint8Array(v, true) }, TypeError);
        };
    };
    it('Uint8ClampedArray', function () {
        var clamped = new Uint8ClampedArray([1, 2, 255]);
        assert.equal(Base64.fromUint8Array(clamped), 'AQL/');
        assert.equal(Base64.fromUint8Array(clamped, true), 'AQL_');
    });
    it('Uint8ClampedArray on a part of a buffer', function () {
        var buffer = new Uint8Array([9, 9, 1, 2, 255, 9]).buffer;
        var clamped = new Uint8ClampedArray(buffer, 2, 3);
        assert.equal(Base64.fromUint8Array(clamped), 'AQL/');
    });
    it('Uint8Array on a part of a buffer', function () {
        var u8a = new Uint8Array([9, 9, 1, 2, 255, 9]).subarray(2, 5);
        assert.equal(Base64.fromUint8Array(u8a), 'AQL/');
    });
    if (typeof require === 'function') {
        it('Uint8Array of another realm', function () {
            var vm = require('vm');
            assert.equal(Base64.fromUint8Array(
                vm.runInNewContext('new Uint8Array([1, 2, 255])')), 'AQL/');
            assert.equal(Base64.fromUint8Array(
                vm.runInNewContext('new Uint8ClampedArray([1, 2, 255])')), 'AQL/');
        });
    }
    it('Int8Array throws', throws(new Int8Array([1, 2, 3])));
    it('Uint16Array throws', throws(new Uint16Array([1, 2, 255])));
    it('Float32Array throws', throws(new Float32Array([1.5])));
    it('DataView throws', throws(new DataView(new ArrayBuffer(3))));
    it('ArrayBuffer throws', throws(new ArrayBuffer(3)));
    it('Array throws', throws([1, 2, 255]));
    it('string throws', throws('abc'));
    it('undefined throws', throws(undefined));
    it('null throws', throws(null));
});

// round trips of inputs long enough to matter to an optimized decoder
describe('toUint8Array on long inputs', function () {
    var subjects = [['', Base64]];
    // test the fallback even if Uint8Array.fromBase64 is available
    if (typeof require === 'function' && typeof Uint8Array.fromBase64 === 'function') {
        var path = require.resolve('../base64.js');
        var cached = require.cache[path];
        var fromBase64 = Uint8Array.fromBase64;
        try {
            Uint8Array.fromBase64 = undefined;
            delete require.cache[path];
            subjects.push([' (fallback)', require(path).Base64]);
        } finally {
            Uint8Array.fromBase64 = fromBase64;
            require.cache[path] = cached;
        }
    }
    var fill = function (l, fn) {
        var u8a = new Uint8Array(l);
        for (var i = 0; i < l; i++) u8a[i] = fn(i);
        return u8a;
    };
    var ascii = function (i) { return 0x20 + i % 0x5f; };
    var binary = function (i) { return i * 131 + (i >> 8) * 17 & 0xff; };
    var roundtrip = function (B64, want) {
        var got = B64.toUint8Array(B64.fromUint8Array(want));
        assert.equal(got.length, want.length);
        assert.equal(got.buffer.byteLength, want.length);
        for (var i = 0; i < want.length; i++) {
            if (got[i] !== want[i]) assert.fail('differs at ' + i);
        }
    };
    subjects.forEach(function (subject) {
        var B64 = subject[1];
        [511, 512, 513, 1024, 1025, 4096, 70001].forEach(function (l) {
            var name = l + ' bytes' + subject[0];
            it('ASCII, ' + name, function () {
                roundtrip(B64, fill(l, ascii));
            });
            it('binary, ' + name, function () {
                roundtrip(B64, fill(l, binary));
            });
            it('ASCII but one byte, ' + name, function () {
                [0, 63, 64, 65, 127, 128, 129, l >> 1, l - 2, l - 1].forEach(function (p) {
                    [0x80, 0xBF, 0xC2, 0xC3, 0xFF].forEach(function (b) {
                        var u8a = fill(l, ascii);
                        u8a[p] = b;
                        roundtrip(B64, u8a);
                    });
                });
            });
            it('ASCII then binary, ' + name, function () {
                roundtrip(B64, fill(l, function (i) {
                    return i < l / 3 ? ascii(i) : binary(i);
                }));
            });
        });
        it('decode' + subject[0], function () {
            ['dankogai', '小飼弾', 'dankogai 小飼弾 '].forEach(function (s) {
                var str = new Array(1000).join(s);
                assert.equal(B64.decode(B64.encode(str)), str);
                assert.equal(B64.decode(B64.encode(str + '弾')), str + '弾');
            });
        });
    });
});
