/*
 * regression test for the re_utob low-surrogate range typo (issue #181)
 * and for lone surrogates in utob
 *
 * use mocha to test me
 */
var assert = assert || require("assert");
var Base64 = Base64 || require('../base64.js').Base64;

// The pure-JS UTF-8 path (utob/btou) is used when TextEncoder is absent.
// The buggy range [\uDC00-\uDFFFF] also matched a high surrogate followed
// by the literal 'F', swallowing the 'F' into a bogus 4-byte sequence.
describe('re_utob low surrogate range (#181)', function () {
    it("lone high surrogate + 'F' keeps the 'F'", function () {
        assert.equal(Base64.utob('\uD800F'), '\xEF\xBF\xBDF');
    });
    it("lone high surrogate DBFF + 'F' keeps the 'F'", function () {
        assert.equal(Base64.utob('\uDBFFF'), '\xEF\xBF\xBDF');
    });
});

// Like TextEncoder, utob encodes a lone surrogate as U+FFFD (EF BF BD),
// since UTF-8 cannot encode U+D800 to U+DFFF (RFC 3629, section 3).
describe('utob lone surrogates', function () {
    var is = function (s, bin, b64) {
        return function () {
            assert.equal(Base64.utob(s), bin);
            assert.equal(Base64.btoa(Base64.utob(s)), b64);
        };
    };
    it('U+D800 alone', is('\uD800', '\xEF\xBF\xBD', '77+9'));
    it('U+DBFF alone', is('\uDBFF', '\xEF\xBF\xBD', '77+9'));
    it('U+DC00 alone', is('\uDC00', '\xEF\xBF\xBD', '77+9'));
    it('U+DFFF alone', is('\uDFFF', '\xEF\xBF\xBD', '77+9'));
    it('a\\uDFFFb', is('a\uDFFFb', 'a\xEF\xBF\xBDb', 'Ye+/vWI='));
    it('low then high', is('\uDC00\uD800',
        '\xEF\xBF\xBD\xEF\xBF\xBD', '77+977+9'));
    it('high before a pair', is('\uD800\uD83D\uDE00',
        '\xEF\xBF\xBD\xF0\x9F\x98\x80', '77+98J+YgA=='));
    it('U+D7FF', is('\uD7FF', '\xED\x9F\xBF', '7Z+/'));
    it('U+E000', is('\uE000', '\xEE\x80\x80', '7oCA'));
    it('U+10000', is('\uD800\uDC00', '\xF0\x90\x80\x80', '8JCAgA=='));
    it('U+10FFFF', is('\uDBFF\uDFFF', '\xF4\x8F\xBF\xBF', '9I+/vw=='));
});

// Like TextDecoder, btou replaces invalid UTF-8 sequences with U+FFFD
// instead of decoding overlong forms, encoded surrogates, or code
// points above U+10FFFF to bogus code points.
describe('btou invalid UTF-8', function () {
    var is = function (bin, s) {
        return function () { assert.equal(Base64.btou(bin), s); };
    };
    it('overlong NUL', is('\xC0\x80', '\uFFFD\uFFFD'));
    it('overlong 3-byte', is('\xE0\x80\x80', '\uFFFD\uFFFD\uFFFD'));
    it('encoded surrogate', is('\xED\xA0\x80', '\uFFFD\uFFFD\uFFFD'));
    it('above U+10FFFF', is('\xF4\x90\x80\x80', '\uFFFD\uFFFD\uFFFD\uFFFD'));
    it('invalid lead byte', is('\xF5\x80\x80\x80', '\uFFFD\uFFFD\uFFFD\uFFFD'));
    it('stray continuation byte', is('\x80', '\uFFFD'));
    it('truncated sequence', is('\xE2\x82', '\uFFFD'));
    it('bad continuation keeps the next char', is('a\xC3(b', 'a\uFFFD(b'));
    it('valid sequences still decode', is('\xC3\xA9\xE2\x82\xAC\xF0\x9F\x98\x80', '\u00E9\u20AC\uD83D\uDE00'));
});
