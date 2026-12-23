# Story structure (measured beat map, adapted for VES)

Structure only. This adapts measurements taken across five high-retention
transcripts (challenge/tour formats with a live host) to VES narrated
explainers. No source wording, names, topics, titles, characters or
imagery is reused. Where this file and older script guidance disagree on
structure, this file wins; `scriptwriting.md` still owns promise, openings
and read-aloud revision, and `retention-engineering.md` owns the platform
evidence.

## What was measured

| Transcript | Last timestamp | Words | Words/min | Words/sentence | Numbers/min | Questions/min |
|---|---:|---:|---:|---:|---:|---:|
| 01 | 16:36 | 1,753 | 105.6 | not measurable | 4.46 | not measurable |
| 02 | 8:50 | 565 | 64.0 | 6.89 | 0.79 | 0.68 |
| 03 | 1:21:58 | 17,041 | 207.9 | 6.69 | 4.37 | 3.04 |
| 04 | 9:45 | 1,339 | 137.3 | 17.39 | 2.05 | 0.72 |
| 05 | 25:33 | 4,246 | 166.2 | 5.86 | 9.55 | 2.39 |
| **Mean** | — | — | **136.2** | **9.21*** | **4.24** | **1.71*** |

\*Sentence and question averages exclude Transcript 01. Median words/min
is 137.3.

Common pattern in all five: premise in the opening seconds (0:00 to
about 0:07), an immediate first stage/item/round, then a chain of
comparable blocks where each block's result or evaluation creates the
handoff to the next, and a payoff reserved for the final block.

### Limits of the measurements

- Duration is the start of the last timestamped caption, not a verified
  video end, so every per-minute rate is approximate.
- Transcript 01 has almost no terminal punctuation, so its sentence
  length and question rate are not recoverable; zero question marks does
  not prove there were no spoken questions.
- Transcript 05 repeats caption text back-to-back; adjacent duplicates
  were removed approximately, so its counts are estimates.
- Caption coverage is uneven (sparse in 02, very fast in 03), so
  words/min partly reflects caption density and editing, not speaking
  speed alone. Do not imitate the 64.0 figure as a delivery rate.
- Numbers/min counts digit tokens plus spelled-out number words; it can
  miss vague quantities and count non-numeric uses.
- Beat percentages use chapter-heading boundaries anchored to caption
  starts, not word-level timing. Long episodic structures do not
  literally compress; the map below is an editorial adaptation, not an
  average of chapter boundaries (chapter counts ran 3 to 11, runtimes
  8:50 to 81:58).

## Beat map for VES formats

Percentages are of total narration words. Seconds are approximate at
137–147 words/min; the actual VoiceStudio timing rules (one VES long-form
measured 1043 words in 424.6 s, ~147/min — a calibration example, not a
rule). The authoring brief generates this table per format.

| % | Function |
|---|---|
| 0–5% | **Hook.** Concrete surprising situation, stakes or claimed result. State the premise immediately — in every source it lands within the first seconds. No greeting or preamble. |
| 5–15% | **Central question** plus the minimum context needed to follow it. End on an open loop: what happens next, will it work. |
| 15–35% | **Block 1.** First causal steps, attempt or stage. Close on its result; that result opens the next block. |
| 35–55% | **Block 2.** Escalation — complication, constraint, reversal or higher stakes, only if the facts support it. Close on its result. |
| 55–75% | **Block 3.** The decisive attempt or stage moving toward the payoff. Keep anticipation open to the end of the block. |
| 75–90% | **Payoff.** The result or verdict, reserved for this final stretch. Qualify it if the evidence is uncertain. Early useful evidence still belongs up front; the *verdict* is what waits. |
| 90–100% | **Consequence.** Final implication in one or two short sentences. No unsupported twist; any call to action comes after the payoff. |

Short-form (95–130 words, 6–10 beats) compresses this to roughly: hook
beat 1, central question beat 2, one beat per causal block, payoff in the
last two beats, consequence in the final sentence. Long-form (900–1100
words, 38–54 beats) gives each block several beats; chapter payoffs still
apply inside blocks, but the main verdict stays in the 75–90% stretch.

## Delivery targets

- **Sentence length:** mean ~9.21 words where measurable (range
  5.86–17.39). Fast, reactive passages cluster at 5.9–6.9 with roughly
  half of sentences at 4 words or fewer; the explanatory source averages
  17.39. Prefer short sentences with an occasional longer explanatory
  one.
- **Numbers:** 0.79–9.55/min across sources. In practice a handful of
  sourced numbers per minute at most — only numbers that carry the
  story. Never invent a statistic to dramatize the hook.
- **Questions:** 0.68–3.04/min where measurable. A few genuine questions,
  above all in the opening seconds, are in-pattern; a question at every
  beat is not required by any source.
- **Point of view:** one guiding narrator voice for VES, with direct
  second-person address concentrated at the hook and close. Adapt to the
  story; do not copy a host persona.
- **Pacing:** median ~137 words/min is a drafting reference only. Time
  the actual VoiceStudio narration before locking anything.

## Soft warnings

Validation emits story-structure warnings (hook length/preamble, sentence
length, number/question density, payoff position, closing consequence)
into the brief and job card. They are advice, never blockers: a good
script that breaks a range for a reason should ship. Fix them in the
same project when they point at a real weakness.
