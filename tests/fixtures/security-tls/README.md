# Public TLS test fixture

The certificate and matching private key in this directory are public test
data from [LearnHarness](https://github.com/amosblomqvist/learnharness/tree/8933dbcdf4a951e0fa0adecceb3aaa1f26127011/tests/fixtures/security-tls).
The [connector test](../../safe-fetch-connector.test.ts) uses them for
`research.invalid` on a local loopback server. Anyone can read this key.
Never use the pair for a real service or install this certificate in a trust store.
