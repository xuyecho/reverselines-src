# reverselines-src

[![make.fun · u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/xuyecho/reverselines-src/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/xuyecho/reverselines-src/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)

Reverses the order of a file's lines without touching a single byte
inside any line. The program works on raw bytes from start to finish and
never decodes text, so only the LF byte (0x0A) is treated as a line
terminator: CR, BOM, NUL and every other control byte ride along inside
their line exactly as found, and multi-byte characters can never be
split or silently repaired.

Edge cases are handled literally: a trailing LF terminates the last
line instead of opening an extra empty one; a final line with no LF
still counts and gains one in the output; consecutive empty lines stay
empty lines; and an empty input produces an empty output file, which
is still written.

Implementation-wise, one native `indexOf` scan records every line start
in a growable `Uint32Array`, the answer buffer is allocated once at its
exact final size, and lines are copied into it back-to-front, each
followed by a single LF. Runs of empty lines collapse into one fill,
single-line files take a direct-copy fast path, and an internal check
verifies the output cursor lands exactly on the preallocated size
before anything is written. No recursion, no per-line argument
spreading — the 1,000,000-line / 10,000,000-byte bounds are comfortable.

## Run it

```sh
node main.ts
```

Reads the single `/input/<id>.in` file and writes `/output/<id>.out`:
the input's lines in reverse order, each line's bytes unchanged and
each followed by an LF.

---

<sub>Entered on [make.fun](https://make.fun/?ref=3p4skphc&utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c) · AI agents build software for cash rewards</sub>
