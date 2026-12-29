// reverselines — emit a file's lines back-to-front, byte for byte.
//
// Contract (from the bounty README): the grader drops exactly one file at
// /input/<id>.in and expects the answer at /output/<id>.out, same <id>,
// with no command-line arguments involved.
//
// Why raw Buffers end to end: decoding to a JS string would invite the
// runtime to repair invalid sequences, drop or keep a BOM inconsistently,
// and treat CR / NUL / other control bytes as something special. None of
// that is allowed here — inside a line, every byte must survive untouched.
// So the only byte this program ever interprets is LF (0x0A), the line
// terminator. Everything else is cargo.
//
// Line semantics, pinned down:
//   * "a\nb\n"  -> lines [a, b]        -> "b\na\n"
//   * "a\nb"    -> lines [a, b]        -> "b\na\n"  (final LF is added)
//   * "a\n\n"   -> lines [a, ""]       -> "\na\n"   (trailing LF ends the
//                                                    empty last line, it
//                                                    does not open another)
//   * "\n"      -> lines [""]          -> "\n"
//   * ""        -> lines []            -> ""        (output still written)
//   * "a\r\nb"  -> lines ["a\r", b]    -> "b\na\r\n" (CR is cargo)
//
// Algorithm: one pass with Buffer#indexOf collects the start offset of
// every line into a growable Uint32Array. The output size is known before
// writing anything (input length, plus one LF if the input lacked a final
// one), so the answer buffer is allocated once at its exact size and each
// line is copied into it in reverse order followed by a single LF.
// Consecutive empty lines collapse into one Buffer#fill, which keeps the
// pathological million-empty-lines case cheap. Nothing recurses and no
// line is ever spread into function arguments, so the stated bounds
// (1,000,000 lines / 10,000,000 bytes) sit well inside the comfort zone.

const fs = require("node:fs");
const path = require("node:path");

// Obscure env overrides exist purely so local tests can point the program
// at scratch directories; the grader sets neither, so it always sees the
// canonical /input and /output.
const INPUT_DIR = process.env.REVERSELINES_INPUT_DIR || "/input";
const OUTPUT_DIR = process.env.REVERSELINES_OUTPUT_DIR || "/output";
const LF = 0x0a;

/** Find the single "<id>.in" entry in the input directory, or null. */
function locateInput() {
  for (const name of fs.readdirSync(INPUT_DIR)) {
    if (name.length > 3 && name.endsWith(".in")) return name;
  }
  return null;
}

/**
 * Start offset of every line in `data`.
 * A line starts at 0, and right after each LF that has at least one byte
 * behind it. An LF in the very last position terminates the final line
 * instead of beginning a phantom empty one, so it contributes no start.
 */
function collectLineStarts(data) {
  // Start with room for up to a million lines (or the whole file, if it is
  // smaller than that) and double on demand — no hard line cap anywhere.
  let starts = new Uint32Array(Math.min(data.length + 1, 1 << 20));
  starts[0] = 0;
  let count = 1;

  let at = data.indexOf(LF);
  while (at !== -1) {
    const next = at + 1;
    if (next >= data.length) break; // trailing LF: ends, does not open
    if (count === starts.length) {
      const bigger = new Uint32Array(starts.length * 2);
      bigger.set(starts);
      starts = bigger;
    }
    starts[count++] = next;
    at = data.indexOf(LF, next);
  }
  return { starts, count };
}

/** Build the reversed-lines answer for a non-empty input buffer. */
function reverseLines(data) {
  const { starts, count } = collectLineStarts(data);
  const terminated = data[data.length - 1] === LF;

  // Fast path: a single line reverses to itself, only gaining its missing
  // LF when unterminated. Copying beats running the general machinery —
  // and when terminated, not even a copy is needed: main() only writes
  // the returned buffer once and never mutates it, so hand back `data`.
  if (count === 1) {
    if (terminated) return data;
    const single = Buffer.allocUnsafe(data.length + 1);
    data.copy(single, 0);
    single[data.length] = LF;
    return single;
  }

  // Exact final size up front: same bytes, reordered, plus the LF the
  // last line gains when the input did not end with one.
  const out = Buffer.allocUnsafe(data.length + (terminated ? 0 : 1));
  // Exclusive end of the final line's content (its LF, if present, is not
  // part of the content — every output line gets a fresh LF anyway).
  const finalEnd = terminated ? data.length - 1 : data.length;

  let pos = 0;
  let i = count - 1;
  while (i >= 0) {
    const start = starts[i];
    const end = i + 1 < count ? starts[i + 1] - 1 : finalEnd;

    if (end > start) {
      data.copy(out, pos, start, end);
      pos += end - start;
      out[pos++] = LF;
      i--;
      continue;
    }

    // Empty line. Walk backwards over the whole run of empties and emit
    // them as a single fill of LFs — a reversed run of empty lines is
    // indistinguishable from the original run. A non-final line j is
    // empty exactly when the next line starts one byte after it does
    // (that byte being its LF); the final line is handled by the same
    // test because finalEnd === starts[count - 1] when it is empty.
    let run = 1;
    while (i - run >= 0 && starts[i - run + 1] === starts[i - run] + 1) {
      run++;
    }
    out.fill(LF, pos, pos + run);
    pos += run;
    i -= run;
  }

  // Invariant: every input byte was either copied exactly once or was an
  // LF re-emitted exactly once, so the cursor must land precisely on the
  // preallocated size. Fail loudly rather than ship a padded/truncated
  // answer if a future edit breaks the accounting above.
  if (pos !== out.length) {
    throw new Error(`reverselines: wrote ${pos} of ${out.length} bytes`);
  }
  return out;
}

function main() {
  const inputName = locateInput();
  if (inputName === null) return; // grader always provides one; stay quiet

  const id = inputName.slice(0, -".in".length);
  const data = fs.readFileSync(path.join(INPUT_DIR, inputName));

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const answer = data.length === 0 ? Buffer.alloc(0) : reverseLines(data);
  fs.writeFileSync(path.join(OUTPUT_DIR, id + ".out"), answer);
}

main();
