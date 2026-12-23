"""Split narration at whitespace without losing or changing spoken words.

Language-neutral: Spanish accents, ñ and ¿¡ pass through untouched;
only whitespace is a cut point, so a word is never split or folded.
"""
import re


def split_text(text, max_chars):
    if max_chars <= 0:
        raise ValueError('max_chars must be positive')
    remaining=str(text).replace('\r\n','\n').strip()
    if not remaining:
        return []
    result=[]
    while len(remaining)>max_chars:
        boundaries=[m for m in re.finditer(r'\s+',remaining) if m.start()<=max_chars]
        if not boundaries:
            raise ValueError('A narration word exceeds the maximum segment length')
        sentence=[m for m in boundaries if re.search(r'[.!?…]["\'”»)]?$',remaining[:m.start()])]
        cut=(sentence or boundaries)[-1]
        chunk=remaining[:cut.start()].strip()
        if not chunk:
            raise ValueError('Unable to split narration safely')
        result.append(chunk)
        remaining=remaining[cut.end():].lstrip()
    if remaining:
        result.append(remaining)
    return result


def split_lines(text, max_chars):
    """Keep explicit script lines as separate synthesis units."""
    chunks=[]
    for line in str(text).splitlines():
        if line.strip():
            chunks.extend(split_text(line, max_chars))
    return chunks
