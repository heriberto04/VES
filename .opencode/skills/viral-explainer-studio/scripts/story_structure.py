"""Story structure for VES scripts: measured beat map + soft warnings.

Adapted from a story bible measured across five high-retention transcripts
(challenge/tour formats). Structure only: no source wording, names, topics,
titles, characters or imagery is reused. The map is scaled to VES explainer
formats (short 95-130 words, long-form 900-1100 words) and narrated delivery
instead of a live host. See references/story-structure.md for the
measurements and their limits.

Everything here is advisory. ``script_warnings`` never blocks a job; it
returns notes the authoring agent can act on in the same project.
"""
import re

# (start_pct, end_pct, name, function) — recommended map from the bible,
# compressing the multi-block escalation into three causal blocks.
BLOCKS = (
    (0, 5, 'Hook',
     'Concrete surprising situation, stakes or claimed result. State the '
     'premise immediately in the first sentence — the 5% is a '
     'ceiling for establishing stakes, not permission to delay. '
     'No greeting or preamble.'),
    (5, 15, 'Central question',
     'The central question plus the minimum context needed to follow it. '
     'End the section on an open loop: what happens next, will it work.'),
    (15, 35, 'Block 1 — first causal steps',
     'First causal steps, attempt or stage. Close on its result; that '
     'result opens the next block.'),
    (35, 55, 'Block 2 — escalation',
     'Complication, constraint, reversal or higher stakes, only if the '
     'facts support it. Close on its result.'),
    (55, 75, 'Block 3 — decisive step',
     'The decisive attempt or stage moving toward the payoff. Keep '
     'anticipation open to the end of the block.'),
    (75, 90, 'Payoff',
     'The result or verdict, reserved for this final stretch. Qualify it '
     'if the evidence is uncertain.'),
    (90, 100, 'Consequence',
     'Final consequence or implication in one or two short sentences. '
     'No unsupported twist; any call to action comes after this.'),
)

FORMATS = {
    'short-form': {'words': (95, 130), 'beats': (6, 10), 'typical_beats': 8},
    'long-form': {'words': (900, 1100), 'beats': (38, 54),
                  'typical_beats': 46},
}

# Delivery reference rates. The bible median is ~137 words/min; the real
# VoiceStudio timing rules (one VES long-form measured 1043 words in
# 424.6 s, ~147/min), so seconds below are a 137-147/min range, not a rule.
WPM_RANGE = (137, 147)

DELIVERY = [
    'Short sentences: aim for a mean near 9 words per sentence (fast '
    'passages 6-7), with an occasional longer explanatory sentence. '
    'Captions and retention both prefer it.',
    'Numbers only when they carry the story, and sourced: a handful per '
    'minute at most. Never invent a statistic to dramatize the hook.',
    'A few genuine questions, concentrated in the hook and close. A '
    'question at every beat is not required and reads as filler.',
    'One guiding narrator voice; direct second-person address ("you") '
    'concentrated at the hook and the close, not a copied persona.',
    'Premise in the opening seconds, payoff reserved for the final '
    'block, each block closing on a result that opens the next.',
    'Close on the consequence in one or two short sentences. No '
    'unsupported twist; any call to action comes after the payoff.',
    'Pacing reference ~137 words/min (measured median); calibrate to the '
    'actual VoiceStudio narration timing, which is what counts.',
]


def _span(total_range, start_pct, end_pct):
    lo, hi = total_range
    return (round(lo * start_pct / 100), round(hi * end_pct / 100))


def beat_map(fmt):
    """Beat map scaled to words, approximate seconds and beat share."""
    spec = FORMATS[fmt]
    words = spec['words']
    seconds = (words[0] / WPM_RANGE[1] * 60, words[1] / WPM_RANGE[0] * 60)
    rows = []
    for start, end, name, function in BLOCKS:
        w_lo, w_hi = _span(words, start, end)
        s_lo, s_hi = _span(seconds, start, end)
        typical = spec['typical_beats']
        b_lo = max(round(typical * start / 100), 1)
        b_hi = max(round(typical * end / 100), b_lo)
        rows.append({
            'block': name,
            'percent': f'{start}-{end}%',
            'words': f'{w_lo}-{w_hi}' if w_lo != w_hi else f'~{w_hi}',
            'seconds': f'~{s_lo}-{s_hi}s' if s_lo != s_hi else f'~{s_hi}s',
            'beats': (f'beats ~{b_lo}-{b_hi} of ~{typical} '
                      f'({spec["beats"][0]}-{spec["beats"][1]} allowed)'),
            'function': function,
        })
    return rows


def structure_requirements(fmt):
    """Brief-ready story structure block for one format."""
    return {
        'reference': 'references/story-structure.md',
        'note': ('Measured structure adapted to narrated explainers. '
                 'Percentages and word ranges are cumulative positions in '
                 'the narration; seconds are '
                 'approximate at 137-147 words/min — real VoiceStudio '
                 'timing rules.'),
        'beatMap': beat_map(fmt),
        'delivery': list(DELIVERY),
    }


_NUMBER_WORDS = {
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven',
    'eight', 'nine', 'ten', 'eleven', 'twelve', 'twenty', 'thirty',
    'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety', 'hundred',
    'thousand', 'million', 'billion', 'half', 'double', 'twice',
}
_PREAMBLE = re.compile(
    r'^(welcome|in this video|today we|hello|hi everyone|let\'s talk about)\b',
    re.IGNORECASE)
_CTA = re.compile(r'\b(subscribe|like and|follow for|comment below)\b',
                  re.IGNORECASE)


def _sentences(text):
    return [s.strip() for s in re.split(r'[.!?]+', text) if s.strip()]


def _words(text):
    return text.split()


def script_warnings(script, fmt):
    """Soft story-structure warnings for an authored script. Never raises.

    Returns a list of plain-language notes. An empty list means the script
    sits inside the measured ranges; warnings are advice for the authoring
    agent, not validation errors.
    """
    warnings = []
    units = [u for u in (script.get('sections') or script.get('scenes') or [])
             if isinstance(u, dict) and isinstance(u.get('narration'), str)]
    narration = ' '.join(' '.join(u['narration'].split()) for u in units)
    total = len(_words(narration))
    if not total:
        return warnings
    minutes = total / 140.0

    # Hook / premise in the first beat.
    first = units[0]['narration'].strip() if units else ''
    if _PREAMBLE.search(first):
        warnings.append(
            'Story structure: the opening starts with preamble; state the '
            'premise in the first sentence instead.')
    hook = (script.get('retention') or {}).get('hook') or ''
    first_sentence = _sentences(first)[0] if _sentences(first) else first
    if len(_words(hook or first_sentence)) > 25:
        warnings.append(
            'Story structure: the hook runs long; the premise should land '
            'in the first seconds (first ~5% of the narration).')

    # Sentence length.
    sentences = _sentences(narration)
    if sentences:
        mean = total / len(sentences)
        if mean > 14:
            warnings.append(
                f'Story structure: sentences average {mean:.1f} words; '
                'measured scripts cluster near 9 (fast passages 6-7). '
                'Split long sentences where the meaning allows.')
        long_share = sum(1 for s in sentences if len(_words(s)) > 25)
        if long_share / len(sentences) > 0.25:
            warnings.append(
                'Story structure: over a quarter of sentences exceed 25 '
                'words; captions and retention prefer shorter lines.')

    # Number density.
    tokens = re.findall(r"[A-Za-z']+|\d[\d,.]*", narration.lower())
    numbers = sum(1 for t in tokens
                  if t[0].isdigit() or t in _NUMBER_WORDS)
    if minutes and numbers / minutes > 6:
        warnings.append(
            f'Story structure: ~{numbers / minutes:.1f} numbers per '
            'minute; keep only sourced numbers that carry the story '
            '(a handful per minute at most).')

    # Question density.
    questions = narration.count('?')
    if minutes and questions / minutes > 3.5:
        warnings.append(
            f'Story structure: ~{questions / minutes:.1f} questions per '
            'minute; a few genuine questions, mainly in the hook, read '
            'better than one at every beat.')

    # Payoff position: reserved for the final stretch (75-90%).
    payoff = (script.get('retention') or {}).get('payoff') or ''
    if payoff:
        start = narration.find(' '.join(payoff.split()))
        if start >= 0:
            pct = len(_words(narration[:start])) / total * 100
            if pct < 55:
                warnings.append(
                    f'Story structure: the payoff lands at ~{pct:.0f}% of '
                    'the narration; reserve the verdict for the final '
                    'block (75-90%) and let earlier blocks close on '
                    'results that open the next.')

    # Closing consequence.
    last = units[-1]['narration'].strip() if units else ''
    if last and len(_words(last)) < 8:
        warnings.append(
            'Story structure: the closing beat is very short; end on the '
            'consequence in one or two short sentences.')
    elif last and _CTA.search(last) and len(_sentences(last)) <= 1:
        warnings.append(
            'Story structure: the script ends on a call to action; put '
            'the consequence first and any CTA after the payoff.')
    return warnings
