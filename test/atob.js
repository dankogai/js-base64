/*
 * use mocha to test me
 * http://visionmedia.github.com/mocha/
 */
var assert = assert || require("assert");
var Base64 = Base64 || require('../base64.js').Base64;
var is = function (a, e, m) {
    return function () {
        assert.equal(a, e, m)
    }
};

describe('atob', function () {

    describe('basic', function () {
        it('d',    is(Base64.btoa('d'),    'ZA=='));
        it('da',   is(Base64.btoa('da'),   'ZGE='));
        it('dan',  is(Base64.btoa('dan'),  'ZGFu'));
        it('ZA==', is(Base64.atob('ZA=='), 'd'   ));
        it('ZGE=', is(Base64.atob('ZGE='), 'da'  ));
        it('ZGFu', is(Base64.atob('ZGFu'), 'dan' ));
    });

    describe('whitespace', function () {
        it('Z A==', is(Base64.atob('ZA =='), 'd'   ));
        it('ZG E=', is(Base64.atob('ZG E='), 'da'  ));
        it('ZGF u', is(Base64.atob('ZGF u'), 'dan' ));
    });

    describe('null', function () {
        it('\\0',       is(Base64.btoa('\0'),     'AA=='));
        it('\\0\\0',    is(Base64.btoa('\0\0'),   'AAA='));
        it('\\0\\0\\0', is(Base64.btoa('\0\0\0'), 'AAAA'));
        it('AA==',      is(Base64.atob('AA=='), '\0'    ));
        it('AAA=',      is(Base64.atob('AAA='), '\0\0'  ));
        it('AAAA',      is(Base64.atob('AAAA'), '\0\0\0'));
    });

    describe('binary', function () {
        var pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
        var pngBinary = '\x89\x50\x4e\x47\x0d\x0a\x1a\x0a\x00\x00\x00\x0d\x49\x48\x44\x52\x00\x00\x00\x01\x00\x00\x00\x01\x08\x04\x00\x00\x00\xb5\x1c\x0c\x02\x00\x00\x00\x0b\x49\x44\x41\x54\x78\xda\x63\x64\x60\x00\x00\x00\x06\x00\x02\x30\x81\xd0\x2f\x00\x00\x00\x00\x49\x45\x4e\x44\xae\x42\x60\x82';
        it('.btoa', is(Base64.btoa(pngBinary), pngBase64));
        it('.atob', is(Base64.atob(pngBase64), pngBinary));
        it('.btoaPolyfill', is(Base64.btoaPolyfill(pngBinary), pngBase64));
        it('.atobPolyfill', is(Base64.atobPolyfill(pngBase64), pngBinary));
    });

    describe('atobPolyfill', function () {
        var throws = function (asc) {
            return function () {
                assert.throws(function () { Base64.atobPolyfill(asc) }, TypeError);
            };
        };
        it('ZA==',  is(Base64.atobPolyfill('ZA=='),  'd'  ));
        it('ZGE=',  is(Base64.atobPolyfill('ZGE='),  'da' ));
        it('ZGFu',  is(Base64.atobPolyfill('ZGFu'),  'dan'));
        it('ZA',    is(Base64.atobPolyfill('ZA'),    'd'  ));
        it('ZGE',   is(Base64.atobPolyfill('ZGE'),   'da' ));
        it('ZG E=', is(Base64.atobPolyfill('ZG E='), 'da' ));
        it('(empty)', is(Base64.atobPolyfill(''),    ''   ));
        it('Z throws',     throws('Z'));
        it('ZA= throws',   throws('ZA='));
        it('ZGE== throws', throws('ZGE=='));
        it('ZGFu= throws', throws('ZGFu='));
        it('= throws',     throws('='));
        it('Z=A= throws',  throws('Z=A='));
        it('ZGF- throws',  throws('ZGF-'));
        it('ASCII whitespace', is(Base64.atobPolyfill('\tZ\nG\fE\r= '), 'da'));
        // like atob, it converts its argument to a string
        it('1234', is(Base64.atobPolyfill(1234), '\xd7m\xf8'));
        it('null', is(Base64.atobPolyfill(null), '\x9e\xe9e'));
        it('true', is(Base64.atobPolyfill(true), '\xb6\xbb\x9e'));
        it('ZG\\u00a0E= throws', throws('ZG E='));
        it('ZG\\vE= throws',     throws('ZG\vE='));
        it('ZG\\u3000E= throws', throws('ZG　E='));
        // https://github.com/dankogai/js-base64/issues/200
        it('8,000,000 characters', function () {
            var bin = Base64.atobPolyfill(new Array(2e6 + 1).join('AAAA'));
            assert.ok(bin === new Array(6e6 + 1).join('\0'));
        });
        it('8,000,001 characters throw', throws(new Array(2e6 + 1).join('AAAA') + 'A'));
        it('a bad character after 8,000,000 throws', throws(new Array(2e6 + 1).join('AAAA') + '*A=='));
    });

    // like btoa, it converts its argument to a string
    describe('btoaPolyfill', function () {
        it('123',       is(Base64.btoaPolyfill(123),       'MTIz'));
        it('0',         is(Base64.btoaPolyfill(0),         'MA=='));
        it('true',      is(Base64.btoaPolyfill(true),      'dHJ1ZQ=='));
        it('null',      is(Base64.btoaPolyfill(null),      'bnVsbA=='));
        it('undefined', is(Base64.btoaPolyfill(undefined), 'dW5kZWZpbmVk'));
        it('a character above U+00FF throws', function () {
            assert.throws(function () { Base64.btoaPolyfill('a\u0100') }, TypeError);
        });
    });

    // GHSA-x596-vp4f-f58g: invalid characters are rejected, not stripped
    describe('strict', function () {
        var throws = function (fn, asc) {
            return function () {
                assert.throws(function () { fn(asc) }, TypeError);
            };
        };
        var bad = ['!!!aGVsbG8=!!!', 'aGVsbG8$%^', 'aGVs\x0bbG8=',
                   'aGVsbG8===', 'aGV=sbG8', '5bCP6aO85by+-'];
        bad.forEach(function (asc) {
            it('decode ' + JSON.stringify(asc) + ' throws',
               throws(Base64.decode, asc));
            it('toUint8Array ' + JSON.stringify(asc) + ' throws',
               throws(Base64.toUint8Array, asc));
            it('isValid ' + JSON.stringify(asc) + ' is false',
               is(Base64.isValid(asc), false));
        });
        // native atob throws a DOMException, not a TypeError
        var atobThrows = function (asc) {
            return function () {
                assert.throws(function () { Base64.atob(asc) });
            };
        };
        it("atob('-_-_') throws", atobThrows('-_-_'));
        it("atob('aGVsbG8$%^') throws", atobThrows('aGVsbG8$%^'));
        // /=+$/ took a minute on this
        it('a long run of = is rejected quickly', function () {
            var asc = new Array(1e6 + 1).join('=') + 'A';
            assert.equal(Base64.isValid(asc), false);
            assert.throws(function () { Base64.decode(asc) }, TypeError);
            assert.throws(function () { Base64.toUint8Array(asc) }, TypeError);
        });
        it("isValid('Z A=') is false", is(Base64.isValid('Z A='), false));
        it("isValid('Z A==') is true", is(Base64.isValid('Z A=='), true));
        it('decode URL-safe', is(Base64.decode('5bCP6aO85by-'), '小飼弾'));
        it('decode ASCII whitespace', is(Base64.decode('\tZG\nE= '), 'da'));
    });

});
