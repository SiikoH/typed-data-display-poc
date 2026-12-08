'use strict';
// Harmless-by-design EIP-712 requests (Permit2). Nothing runs unless the URL carries ?demo=1.
(function () {
  if (new URLSearchParams(location.search).get('demo') !== '1') return;
  document.getElementById('off').hidden = true;
  document.getElementById('ctl').hidden = false;
  document.getElementById('origin').textContent = location.origin;

  var PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
  var SPENDER = '0x000000000000000000000000000000000000dEaD';
  var TOKENS = ['0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2'];
  var EXPIRED = '1';                 // 1970-01-01T00:00:01Z
  var NONCE = '281474976710655';     // 2^48 - 1, never a live Permit2 nonce in practice
  var DOMAIN_T = [{name: 'name', type: 'string'}, {name: 'chainId', type: 'uint256'}, {name: 'verifyingContract', type: 'address'}];
  var PD = [{name: 'token', type: 'address'}, {name: 'amount', type: 'uint160'}, {name: 'expiration', type: 'uint48'}, {name: 'nonce', type: 'uint48'}];
  var DOMAIN = {name: 'Permit2', chainId: 1, verifyingContract: PERMIT2};

  function details(token, junk) {
    var d = {token: token, amount: '0', expiration: EXPIRED, nonce: NONCE};
    if (junk) d.junk = '@@JUNK@@';   // key with no EIP-712 type: ignored by the hash
    return d;
  }
  function single(junk) {
    return {types: {EIP712Domain: DOMAIN_T,
      PermitSingle: [{name: 'details', type: 'PermitDetails'}, {name: 'spender', type: 'address'}, {name: 'sigDeadline', type: 'uint256'}],
      PermitDetails: PD}, primaryType: 'PermitSingle', domain: DOMAIN,
      message: {details: details(TOKENS[0], junk), spender: SPENDER, sigDeadline: EXPIRED}};
  }
  function batch(junk) {
    return {types: {EIP712Domain: DOMAIN_T,
      PermitBatch: [{name: 'details', type: 'PermitDetails[]'}, {name: 'spender', type: 'address'}, {name: 'sigDeadline', type: 'uint256'}],
      PermitDetails: PD}, primaryType: 'PermitBatch', domain: DOMAIN,
      message: {details: [details(TOKENS[0], junk), details(TOKENS[1], false)], spender: SPENDER, sigDeadline: EXPIRED}};
  }
  function nest(kind, depth) {
    return kind === 'obj' ? '{"j":'.repeat(depth) + '1' + '}'.repeat(depth) : '['.repeat(depth) + '1' + ']'.repeat(depth);
  }
  function build(name) {
    var p = name.split('_'), td = p[0] === 'single' ? single(p[1] !== 'control') : batch(p[1] !== 'control');
    var s = JSON.stringify(td);
    if (p[1] === 'obj2500') s = s.replace('"@@JUNK@@"', nest('obj', 2500));
    if (p[1] === 'arr8000') s = s.replace('"@@JUNK@@"', nest('arr', 8000));
    return s;
  }
  window.__build = build;

  var out = document.getElementById('out');
  function log(o) { out.textContent = JSON.stringify(o, null, 1) + '\n' + out.textContent; }

  document.getElementById('b-connect').onclick = function () {
    window.__cr = undefined;
    if (!window.ethereum) { log({error: 'no injected wallet'}); return; }
    ethereum.request({method: 'eth_requestAccounts'})
      .then(function (a) { window.__cr = a; log({connected: a}); })
      .catch(function (e) { window.__cr = 'ERR ' + (e.message || e); log({connect_error: String(e.message || e)}); });
  };
  Array.prototype.forEach.call(document.querySelectorAll('button[data-case]'), function (b) {
    b.onclick = function () {
      var name = b.getAttribute('data-case'), s = build(name);
      window.__r = undefined;
      ethereum.request({method: 'eth_accounts'}).then(function (a) {
        log({sent: name, account: a[0], request_chars: s.length});
        return ethereum.request({method: 'eth_signTypedData_v4', params: [a[0], s]});
      }).then(function (sig) { window.__r = {ok: sig, case: name}; log({case: name, signature: sig}); })
        .catch(function (e) { window.__r = {err: String(e.message || e), code: e.code, case: name}; log({case: name, error: String(e.message || e)}); });
    };
  });
})();
